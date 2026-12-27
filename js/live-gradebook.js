// 教师工作台：修为封榜暂停结算与赋分成绩系统（2026-12-21 阶段 420）
// 职责：
//   1. 修为增长暂停与封榜结算（一键立即暂停并结算 / 设定北京时刻定时自动封榜结算 / 解除暂停）；
//   2. 修为赋分制（默认前 1% = 100 分，档位比例与分值可调，支持档内线性插值与固定分，同分同排名同赋分）；
//   3. 期中考试真实成绩录入（表格行内、Excel 批量粘贴、Excel/CSV 导入、政经“期中考查”一键导入）与独立赋分制；
//   4. 平时成绩（过程成绩1 + 过程成绩2）与总评成绩（平时 40%–60% 可调 + 期末）合成，实时监控平时成绩优秀率（≥90 分 ≤ 60% 红线）与一键校准；
//   5. 一键导出对齐教务系统录入界面的 Excel（多工作表）与 CSV 成绩表。
(() => {
  'use strict';

  const BEIJING_OFFSET_MS = 8 * 3600 * 1000;

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const sidKey = (sid) => String(sid || '').replace(/\s+/g, '').toUpperCase();
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const roundTo = (n, mode) => (mode === 'dec1' ? Math.round(n * 10) / 10 : Math.round(n));
  const numText = (v, mode) => {
    if (v == null || !Number.isFinite(Number(v))) return '—';
    const n = Number(v);
    if (mode === 'dec1') return Number.isInteger(n) ? `${n}.0` : n.toFixed(1);
    return String(Math.round(n));
  };
  const pctText = (v) => `${(Math.round(v * 10) / 10).toFixed(1)}%`;

  function toMillis(v) {
    if (!v) return 0;
    if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
    const ms = Date.parse(String(v));
    return Number.isFinite(ms) ? ms : 0;
  }

  // 把时间戳格式化为北京时间（UTC+8），用于状态提示与 datetime-local 控件
  function bjParts(ms) {
    const d = new Date(ms + BEIJING_OFFSET_MS);
    const pad = (n) => String(n).padStart(2, '0');
    return {
      y: d.getUTCFullYear(),
      m: pad(d.getUTCMonth() + 1),
      d: pad(d.getUTCDate()),
      hh: pad(d.getUTCHours()),
      mm: pad(d.getUTCMinutes()),
    };
  }
  function fmtBj(v) {
    const ms = toMillis(v);
    if (!ms) return '';
    const p = bjParts(ms);
    return `${p.y}-${p.m}-${p.d} ${p.hh}:${p.mm}`;
  }
  function fmtBjShort(v) {
    const ms = toMillis(v);
    if (!ms) return '';
    const p = bjParts(ms);
    return `${Number(p.m)}月${Number(p.d)}日 ${p.hh}:${p.mm}`;
  }
  function toLocalInputValue(v) {
    const ms = toMillis(v);
    if (!ms) return '';
    const p = bjParts(ms);
    return `${p.y}-${p.m}-${p.d}T${p.hh}:${p.mm}`;
  }
  function parseLocalInputToIso(val) {
    const text = String(val || '').trim();
    const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(text);
    if (!m) return '';
    return `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:00+08:00`;
  }
  function countdownText(targetMs, nowMs) {
    const diff = Math.max(0, targetMs - nowMs);
    const mins = Math.ceil(diff / 60000);
    if (mins <= 1) return '不到 1 分钟';
    const days = Math.floor(mins / 1440);
    const hours = Math.floor((mins % 1440) / 60);
    const rem = mins % 60;
    return [days ? `${days} 天` : '', hours ? `${hours} 小时` : '', rem ? `${rem} 分钟` : ''].filter(Boolean).join(' ');
  }

  // ---------------- 赋分预设与默认配置 ----------------
  // 预设档位均经实测平衡：修为（前 1% 满分 100）与期中合成平时成绩时，均衡推荐档的 ≥90 优秀率自然落在 35%–45%，留足 ≤60% 安全余量
  const PRESETS = {
    realm: {
      balanced: {
        label: '均衡推荐（≥90 约 35%）',
        tiers: [
          { name: '卓越档', share: 1, max: 100, min: 100 },
          { name: '顶尖档', share: 9, max: 99, min: 95 },
          { name: '优秀档', share: 25, max: 94, min: 90 },
          { name: '良好档', share: 35, max: 89, min: 82 },
          { name: '中等档', share: 20, max: 81, min: 74 },
          { name: '基础档', share: 10, max: 73, min: 62 },
        ],
      },
      generous: {
        label: '宽松激励（≥90 约 50%）',
        tiers: [
          { name: '卓越档', share: 1, max: 100, min: 100 },
          { name: '顶尖档', share: 14, max: 99, min: 95 },
          { name: '优秀档', share: 35, max: 94, min: 90 },
          { name: '良好档', share: 30, max: 89, min: 82 },
          { name: '中等档', share: 15, max: 81, min: 74 },
          { name: '基础档', share: 5, max: 73, min: 65 },
        ],
      },
      strict: {
        label: '严格区分（≥90 约 20%）',
        tiers: [
          { name: '卓越档', share: 1, max: 100, min: 100 },
          { name: '顶尖档', share: 4, max: 99, min: 95 },
          { name: '优秀档', share: 15, max: 94, min: 90 },
          { name: '良好档', share: 35, max: 89, min: 80 },
          { name: '中等档', share: 30, max: 79, min: 70 },
          { name: '基础档', share: 15, max: 69, min: 60 },
        ],
      },
    },
    midterm: {
      balanced: {
        label: '均衡推荐（≥90 约 35%）',
        tiers: [
          { name: '卓越档', share: 2, max: 100, min: 98 },
          { name: '顶尖档', share: 13, max: 97, min: 93 },
          { name: '优秀档', share: 20, max: 92, min: 90 },
          { name: '良好档', share: 35, max: 89, min: 81 },
          { name: '中等档', share: 20, max: 80, min: 72 },
          { name: '基础档', share: 10, max: 71, min: 60 },
        ],
      },
      generous: {
        label: '宽松激励（≥90 约 50%）',
        tiers: [
          { name: '卓越档', share: 2, max: 100, min: 98 },
          { name: '顶尖档', share: 18, max: 97, min: 94 },
          { name: '优秀档', share: 30, max: 93, min: 90 },
          { name: '良好档', share: 30, max: 89, min: 82 },
          { name: '中等档', share: 15, max: 81, min: 74 },
          { name: '基础档', share: 5, max: 73, min: 65 },
        ],
      },
      strict: {
        label: '严格区分（≥90 约 20%）',
        tiers: [
          { name: '卓越档', share: 2, max: 100, min: 98 },
          { name: '顶尖档', share: 6, max: 97, min: 94 },
          { name: '优秀档', share: 12, max: 93, min: 90 },
          { name: '良好档', share: 35, max: 89, min: 80 },
          { name: '中等档', share: 30, max: 79, min: 70 },
          { name: '基础档', share: 15, max: 69, min: 60 },
        ],
      },
    },
  };

  const cloneTiers = (tiers) => tiers.map((t) => ({ name: String(t.name || ''), share: Number(t.share) || 0, max: Number(t.max) || 0, min: Number(t.min) || 0 }));

  function defaultGradebook() {
    return {
      version: 1,
      freeze: { active: false, mode: 'manual', cutoffAt: null, settledAt: null },
      weights: {
        regularPct: 50,         // 平时成绩占总评（建议 40–60%，默认 50%）
        realmInRegularPct: 50,  // 过程成绩 1（修为平时分）占平时成绩比例（默认 50%，其余为期中考试成绩）
        realmLabel: '修为平时分',
        midtermLabel: '期中考试成绩',
        roundMode: 'int',       // 'int' 四舍五入取整 | 'dec1' 保留 1 位小数
      },
      realmScale: {
        preset: 'balanced',
        mode: 'linear',         // 'linear' 档内线性插值 | 'fixed' 档内固定分
        zeroScore: 0,           // 0 修为同学默认分
        tiers: cloneTiers(PRESETS.realm.balanced.tiers),
      },
      midtermScale: {
        enabled: true,          // true 启用期中赋分制 | false 直接使用期中原始分
        preset: 'balanced',
        mode: 'linear',
        zeroScore: 0,
        tiers: cloneTiers(PRESETS.midterm.balanced.tiers),
      },
      midtermRaw: {},           // { SID: number }
      finalRaw: {},             // { SID: number }
      analysis: {
        scope: 'auto',          // 'auto' | 'total' | 'final' | 'regular'
        style: 'smart',         // 'smart' 结合本次成绩生成 | 'classic' 简洁通用范文
        texts: { content: '', answer: '', teaching: '', exam: '' },
      },
    };
  }

  function sanitizeTiers(rawTiers, fallback) {
    if (!Array.isArray(rawTiers) || !rawTiers.length) return cloneTiers(fallback);
    return rawTiers.slice(0, 12).map((t, i) => {
      const hi = clamp(Number(t && t.max) || 0, 0, 100);
      const lo = clamp(Number(t && t.min) || 0, 0, hi);
      return {
        name: String((t && t.name) || `第${i + 1}档`).slice(0, 16),
        share: clamp(Number(t && t.share) || 0, 0, 100),
        max: Math.round(hi * 10) / 10,
        min: Math.round(lo * 10) / 10,
      };
    });
  }

  function sanitizeScoreMap(raw) {
    const out = {};
    if (!raw || typeof raw !== 'object') return out;
    Object.entries(raw).forEach(([sid, v]) => {
      const key = sidKey(sid);
      const n = Number(v);
      if (key && v !== '' && v != null && Number.isFinite(n) && n >= 0 && n <= 100) {
        out[key] = Math.round(n * 10) / 10;
      }
    });
    return out;
  }

  function normalizeGradebook(raw, realmFrozenAt) {
    const base = defaultGradebook();
    const src = raw && typeof raw === 'object' ? raw : {};
    const f = src.freeze && typeof src.freeze === 'object' ? src.freeze : {};
    const cutoff = realmFrozenAt || f.cutoffAt || null;
    const active = Boolean(cutoff && (realmFrozenAt || f.active));
    const w = src.weights && typeof src.weights === 'object' ? src.weights : {};
    const regularPct = clamp(Math.round(Number(w.regularPct ?? base.weights.regularPct)), 0, 100);
    const realmInRegularPct = clamp(Math.round(Number(w.realmInRegularPct ?? base.weights.realmInRegularPct)), 0, 100);
    const rs = src.realmScale && typeof src.realmScale === 'object' ? src.realmScale : {};
    const ms = src.midtermScale && typeof src.midtermScale === 'object' ? src.midtermScale : {};
    return {
      version: 1,
      freeze: {
        active,
        mode: f.mode === 'schedule' ? 'schedule' : 'manual',
        cutoffAt: active ? String(cutoff) : null,
        settledAt: f.settledAt ? String(f.settledAt) : null,
      },
      weights: {
        regularPct,
        realmInRegularPct,
        realmLabel: String(w.realmLabel || base.weights.realmLabel).trim().slice(0, 20) || base.weights.realmLabel,
        midtermLabel: String(w.midtermLabel || base.weights.midtermLabel).trim().slice(0, 20) || base.weights.midtermLabel,
        roundMode: w.roundMode === 'dec1' ? 'dec1' : 'int',
      },
      realmScale: {
        preset: String(rs.preset || 'balanced'),
        mode: rs.mode === 'fixed' ? 'fixed' : 'linear',
        zeroScore: clamp(Number(rs.zeroScore ?? 0) || 0, 0, 100),
        tiers: sanitizeTiers(rs.tiers, base.realmScale.tiers),
      },
      midtermScale: {
        enabled: ms.enabled !== false,
        preset: String(ms.preset || 'balanced'),
        mode: ms.mode === 'fixed' ? 'fixed' : 'linear',
        zeroScore: clamp(Number(ms.zeroScore ?? 0) || 0, 0, 100),
        tiers: sanitizeTiers(ms.tiers, base.midtermScale.tiers),
      },
      midtermRaw: sanitizeScoreMap(src.midtermRaw),
      finalRaw: sanitizeScoreMap(src.finalRaw),
      analysis: (() => {
        const a = src.analysis && typeof src.analysis === 'object' ? src.analysis : {};
        const t = a.texts && typeof a.texts === 'object' ? a.texts : {};
        return {
          scope: ['auto', 'total', 'final', 'regular'].includes(a.scope) ? a.scope : 'auto',
          style: a.style === 'classic' ? 'classic' : 'smart',
          texts: {
            content: String(t.content || '').slice(0, 4000),
            answer: String(t.answer || '').slice(0, 4000),
            teaching: String(t.teaching || '').slice(0, 4000),
            exam: String(t.exam || '').slice(0, 4000),
          },
        };
      })(),
    };
  }

  // ---------------- 核心数学引擎：分段比例赋分 ----------------
  // 采用标准并列排名（同分同排名同赋分）+ 左端点累计比例 (rank - 1) / N * 100 < cumEnd：
  //   · 保证人数不足 100 人的教学班，第一名（含并列）必然稳落「前 1%」满分组；
  //   · 人数超过 100 人时自动按 ceil(N * 1%) 取人数，完全贴合“前 1% 得 100 分”；
  //   · 档内线性插值严格保序，既体现各档位分布又保留原始分差。
  function scaleSeries(entries, config, opts = {}) {
    const tiers = (config && config.tiers && config.tiers.length) ? config.tiers : PRESETS.realm.balanced.tiers;
    const mode = config && config.mode === 'fixed' ? 'fixed' : 'linear';
    const zeroScore = clamp(Number(config && config.zeroScore) || 0, 0, 100);
    const emptyLabel = opts.emptyLabel || '未参与/0分';

    const shareSum = tiers.reduce((s, t) => s + Math.max(0, Number(t.share) || 0), 0);
    const norm = shareSum > 0 ? shareSum : 100;
    let acc = 0;
    const bands = tiers.map((t, idx) => {
      const share = Math.max(0, Number(t.share) || 0);
      const from = acc;
      acc += (share / norm) * 100;
      return {
        idx,
        name: t.name || `第${idx + 1}档`,
        share,
        from,
        to: idx === tiers.length - 1 ? 100.0001 : acc,
        max: clamp(Number(t.max) || 0, 0, 100),
        min: clamp(Number(t.min) || 0, 0, clamp(Number(t.max) || 0, 0, 100)),
        count: 0,
      };
    });

    const active = entries.filter((e) => e.raw != null && Number.isFinite(Number(e.raw)) && Number(e.raw) > 0)
      .map((e) => ({ sid: e.sid, raw: Number(e.raw) }));
    active.sort((a, b) => b.raw - a.raw || a.sid.localeCompare(b.sid));

    const n = active.length;
    const result = new Map();
    const tierBuckets = bands.map(() => []);

    // 标准并列排名：分数相同者 rank 相同
    let prevRaw = null;
    let prevRank = 0;
    active.forEach((item, i) => {
      const rank = (prevRaw !== null && item.raw === prevRaw) ? prevRank : (i + 1);
      prevRaw = item.raw;
      prevRank = rank;
      const leftPct = n > 0 ? ((rank - 1) / n) * 100 : 100;
      const topPct = n > 0 ? (rank / n) * 100 : 100;
      const band = bands.find((b) => leftPct < b.to) || bands[bands.length - 1];
      band.count += 1;
      const info = { sid: item.sid, raw: item.raw, rank, topPct, leftPct, band };
      tierBuckets[band.idx].push(info);
    });

    // 各档内赋分
    tierBuckets.forEach((list, idx) => {
      if (!list.length) return;
      const band = bands[idx];
      const vMax = list[0].raw;
      const vMin = list[list.length - 1].raw;
      list.forEach((item) => {
        let score;
        if (mode === 'fixed' || band.max === band.min) {
          score = band.max;
        } else if (vMax === vMin) {
          score = idx === 0 ? band.max : (band.max + band.min) / 2;
        } else {
          score = band.min + ((item.raw - vMin) / (vMax - vMin)) * (band.max - band.min);
        }
        result.set(item.sid, {
          scaled: clamp(score, 0, 100),
          rank: item.rank,
          topPct: item.topPct,
          tierName: band.name,
          tierIdx: idx,
        });
      });
    });

    // 未参与 / 缺考 / 0 分条目
    entries.forEach((e) => {
      if (result.has(e.sid)) return;
      const hasZero = e.raw != null && Number.isFinite(Number(e.raw)) && Number(e.raw) === 0;
      result.set(e.sid, {
        scaled: e.raw == null && opts.blankIsZero ? 0 : zeroScore,
        rank: null,
        topPct: null,
        tierName: e.raw == null ? emptyLabel : (hasZero ? '0 分' : emptyLabel),
        tierIdx: -1,
      });
    });

    return { map: result, bands, activeCount: n, shareSum: Math.round(shareSum * 10) / 10 };
  }

  function bucketOf(scores) {
    const b = [0, 0, 0, 0, 0]; // [>=90, 80-89.9, 70-79.9, 60-69.9, <60]
    scores.forEach((s) => {
      if (s >= 90) b[0] += 1;
      else if (s >= 80) b[1] += 1;
      else if (s >= 70) b[2] += 1;
      else if (s >= 60) b[3] += 1;
      else b[4] += 1;
    });
    return b;
  }

  function levelOf(score) {
    if (score == null) return '';
    if (score >= 90) return '优秀';
    if (score >= 80) return '良好';
    if (score >= 70) return '中等';
    if (score >= 60) return '及格';
    return '不及格';
  }

  // 合并点名册与修为结果，计算全班所有学生的修为赋分、期中赋分、平时成绩、总评成绩与优秀率统计
  function computeGradebook(students, gb) {
    const mode = gb.weights.roundMode;
    const wReg = clamp(Number(gb.weights.regularPct) || 0, 0, 100);
    const wFin = 100 - wReg;
    const w1 = clamp(Number(gb.weights.realmInRegularPct) || 0, 0, 100);
    const w2 = 100 - w1;

    const realmScaled = scaleSeries(
      students.map((s) => ({ sid: s.sid, raw: Number(s.points) || 0 })),
      gb.realmScale,
      { emptyLabel: '0 修为' }
    );

    const midtermEntries = students.map((s) => ({
      sid: s.sid,
      raw: Object.prototype.hasOwnProperty.call(gb.midtermRaw, s.sid) ? Number(gb.midtermRaw[s.sid]) : null,
    }));
    const midtermScaled = scaleSeries(midtermEntries, gb.midtermScale, { emptyLabel: '未录/缺考', blankIsZero: true });

    const rows = students.map((s, idx) => {
      const rInfo = realmScaled.map.get(s.sid);
      const mInfo = midtermScaled.map.get(s.sid);
      const mRaw = Object.prototype.hasOwnProperty.call(gb.midtermRaw, s.sid) ? Number(gb.midtermRaw[s.sid]) : null;
      const fRaw = Object.prototype.hasOwnProperty.call(gb.finalRaw, s.sid) ? Number(gb.finalRaw[s.sid]) : null;

      const realmScore = roundTo(rInfo.scaled, mode);
      const midtermScore = gb.midtermScale.enabled
        ? roundTo(mInfo.scaled, mode)
        : (mRaw == null ? 0 : roundTo(mRaw, mode));

      const regularScore = roundTo((realmScore * w1 + midtermScore * w2) / 100, mode);
      const finalScore = fRaw == null ? null : roundTo(fRaw, mode);
      const totalScore = finalScore == null ? null : roundTo((regularScore * wReg + finalScore * wFin) / 100, mode);

      return {
        rosterNo: s.rosterNo || (idx + 1),
        sid: s.sid,
        name: s.name || '',
        className: s.className || '',
        realmTitle: s.title || '',
        realmLevel: Number(s.realm) || 0,
        realmPoints: Number(s.points) || 0,
        realmRank: rInfo.rank,
        realmTopPct: rInfo.topPct,
        realmTierName: rInfo.tierName,
        realmScore,
        midtermRaw: mRaw,
        midtermRank: mInfo.rank,
        midtermTopPct: mInfo.topPct,
        midtermTierName: gb.midtermScale.enabled ? mInfo.tierName : (mRaw == null ? '未录/缺考' : '原始分'),
        midtermScore,
        regularScore,
        isExcellent: regularScore >= 90,
        finalRaw: fRaw,
        finalScore,
        totalScore,
        totalLevel: levelOf(totalScore),
      };
    });

    const n = rows.length;
    const regScores = rows.map((r) => r.regularScore);
    const excCount = rows.filter((r) => r.isExcellent).length;
    const excRate = n ? (excCount / n) * 100 : 0;
    const maxAllowedExc = Math.floor(n * 0.6);
    const overBy = Math.max(0, excCount - maxAllowedExc);

    const midEntered = rows.filter((r) => r.midtermRaw != null);
    const finEntered = rows.filter((r) => r.finalRaw != null);
    const totEntered = rows.filter((r) => r.totalScore != null);
    const avg = (arr) => (arr.length ? Math.round((arr.reduce((s, x) => s + x, 0) / arr.length) * 10) / 10 : null);

    return {
      rows,
      n,
      weights: { wReg, wFin, w1, w2 },
      realmScaleMeta: realmScaled,
      midtermScaleMeta: midtermScaled,
      regular: {
        avg: avg(regScores),
        max: n ? Math.max(...regScores) : null,
        min: n ? Math.min(...regScores) : null,
        excellentCount: excCount,
        excellentRate: excRate,
        maxAllowed: maxAllowedExc,
        overCap: excRate > 60.0001,
        overBy,
        buckets: bucketOf(regScores),
      },
      midterm: {
        entered: midEntered.length,
        missing: n - midEntered.length,
        rawAvg: avg(midEntered.map((r) => r.midtermRaw)),
        scaledAvg: avg(rows.map((r) => r.midtermScore)),
      },
      final: {
        entered: finEntered.length,
        missing: n - finEntered.length,
        avg: avg(finEntered.map((r) => r.finalScore)),
      },
      total: {
        entered: totEntered.length,
        avg: avg(totEntered.map((r) => r.totalScore)),
        excellentRate: totEntered.length ? (totEntered.filter((r) => r.totalScore >= 90).length / totEntered.length) * 100 : null,
        passRate: totEntered.length ? (totEntered.filter((r) => r.totalScore >= 60).length / totEntered.length) * 100 : null,
        buckets: bucketOf(totEntered.map((r) => r.totalScore)),
      },
    };
  }

  // 一键校准：当平时成绩优秀率超过 60% 时，温和缩减 90 分以上档位比例（保留前 1% = 100 分且保持排名严格单调），直到优秀率 ≤ targetPct
  function calibrateToCap(students, gb, targetPct = 58) {
    const cur = computeGradebook(students, gb);
    if (cur.regular.excellentRate <= targetPct) {
      return { changed: false, gb, beforeRate: cur.regular.excellentRate, afterRate: cur.regular.excellentRate };
    }
    const next = JSON.parse(JSON.stringify(gb));
    const nudgeScale = (scale) => {
      const tiers = scale.tiers;
      // 寻找最后一个 >= 90 分的档位（不压缩第 0 档前 1% 满分档），每次把 3% 比例移到下一档（80–89 良好档）
      let hiIdx = -1;
      for (let i = tiers.length - 1; i >= 1; i -= 1) {
        if (tiers[i].max >= 90 && tiers[i].share > 1) { hiIdx = i; break; }
      }
      if (hiIdx >= 1 && hiIdx + 1 < tiers.length) {
        const move = Math.min(3, tiers[hiIdx].share - 1);
        tiers[hiIdx].share = Math.round((tiers[hiIdx].share - move) * 10) / 10;
        tiers[hiIdx + 1].share = Math.round((tiers[hiIdx + 1].share + move) * 10) / 10;
        scale.preset = 'custom';
        return true;
      }
      // 若高分档比例已经很小但仍因分值偏高超线，温和下调第 2 档起的上/下界 1 分
      let lowered = false;
      for (let i = 1; i < tiers.length; i += 1) {
        if (tiers[i].max >= 89) {
          tiers[i].max = Math.max(60, tiers[i].max - 1);
          tiers[i].min = Math.max(55, Math.min(tiers[i].min - 1, tiers[i].max));
          lowered = true;
        }
      }
      if (lowered) scale.preset = 'custom';
      return lowered;
    };

    let res = cur;
    for (let step = 0; step < 35 && res.regular.excellentRate > targetPct; step += 1) {
      let moved = false;
      if (next.weights.realmInRegularPct > 0) moved = nudgeScale(next.realmScale) || moved;
      if (next.weights.realmInRegularPct < 100 && next.midtermScale.enabled) moved = nudgeScale(next.midtermScale) || moved;
      if (!moved) break;
      res = computeGradebook(students, next);
    }
    return {
      changed: res.regular.excellentRate < cur.regular.excellentRate,
      gb: next,
      beforeRate: cur.regular.excellentRate,
      afterRate: res.regular.excellentRate,
    };
  }

  // 解析批量粘贴或上传的表格行，自动识别：学号+成绩 / 姓名+成绩 / 按点名册顺序单列成绩
  function parseBatchScores(matrix, roster) {
    const bySid = new Map();
    const byName = new Map();
    const dupNames = new Set();
    roster.forEach((p, idx) => {
      const k = sidKey(p.sid);
      bySid.set(k, { sid: k, name: p.name || '', no: idx + 1 });
      const nm = String(p.name || '').trim();
      if (nm) {
        if (byName.has(nm)) dupNames.add(nm);
        else byName.set(nm, k);
      }
    });
    const parseNum = (v) => {
      const s = String(v == null ? '' : v).trim().replace(/分$/, '');
      if (!s || /^[-—/]+$|^(缺考|未考|无|空)$/i.test(s)) return null;
      if (!/^\d+(\.\d+)?$/.test(s)) return undefined;
      const n = Number(s);
      return Number.isFinite(n) && n >= 0 && n <= 100 ? Math.round(n * 10) / 10 : undefined;
    };

    const cleanRows = matrix
      .map((row) => (Array.isArray(row) ? row : [row]).map((c) => String(c == null ? '' : c).trim()))
      .filter((row) => row.some((c) => c !== ''));
    if (!cleanRows.length) return { matched: [], invalid: [], unmatched: [], mode: 'empty' };

    // 判断表头：如果第一行带“学号/姓名/成绩/分数/期中/期末”且不含具体有效学号
    let start = 0;
    let sidCol = -1;
    let nameCol = -1;
    let scoreCol = -1;
    const head = cleanRows[0];
    const hasHeaderWords = head.some((c) => /学号|姓名|成绩|分数|期中|期末|得分/.test(c));
    if (hasHeaderWords) {
      start = 1;
      head.forEach((c, i) => {
        if (sidCol < 0 && /学号|sid|id/i.test(c)) sidCol = i;
        else if (nameCol < 0 && /姓名|名字|name/i.test(c)) nameCol = i;
        else if (/期中|期末|原始|成绩|分数|得分|score/i.test(c)) scoreCol = i;
      });
    }

    const dataRows = cleanRows.slice(start);
    const matched = [];
    const seen = new Set();
    const invalid = [];
    const unmatched = [];

    // 探测是否是单列按点名册顺序
    const singleCol = dataRows.every((r) => r.filter((c) => c !== '').length === 1) && sidCol < 0 && nameCol < 0;
    if (singleCol) {
      dataRows.forEach((r, i) => {
        const cell = r.find((c) => c !== '') || '';
        const val = parseNum(cell);
        if (i >= roster.length) { unmatched.push(`第 ${i + 1} 行：超出点名册人数（${cell}）`); return; }
        if (val === undefined) { invalid.push(`第 ${i + 1} 行“${cell}”不是 0—100 的有效分值`); return; }
        const p = roster[i];
        const k = sidKey(p.sid);
        matched.push({ sid: k, name: p.name || '', no: i + 1, score: val });
      });
      return { matched, invalid, unmatched, mode: 'order' };
    }

    // 多列：自动定位每一行的学号或姓名，以及最右侧有效分数
    dataRows.forEach((r, i) => {
      let sid = '';
      if (sidCol >= 0 && r[sidCol]) {
        const cand = sidKey(r[sidCol]);
        if (bySid.has(cand)) sid = cand;
      }
      if (!sid) {
        for (const c of r) {
          const cand = sidKey(c);
          if (cand && bySid.has(cand)) { sid = cand; break; }
        }
      }
      if (!sid && nameCol >= 0 && r[nameCol] && !dupNames.has(r[nameCol]) && byName.has(r[nameCol])) {
        sid = byName.get(r[nameCol]);
      }
      if (!sid) {
        for (const c of r) {
          if (c && !dupNames.has(c) && byName.has(c)) { sid = byName.get(c); break; }
        }
      }
      if (!sid) {
        unmatched.push(`第 ${i + 1 + start} 行未匹配到本班学号/姓名：${r.slice(0, 3).join(' ')}`);
        return;
      }
      let val = undefined;
      if (scoreCol >= 0 && scoreCol < r.length) {
        val = parseNum(r[scoreCol]);
      } else {
        for (let c = r.length - 1; c >= 0; c -= 1) {
          const cell = r[c];
          if (!cell || sidKey(cell) === sid) continue;
          const parsed = parseNum(cell);
          if (parsed !== undefined) { val = parsed; break; }
        }
      }
      if (val === undefined) {
        invalid.push(`${bySid.get(sid).name}（${sid}）：未识别到 0—100 的有效成绩`);
        return;
      }
      if (!seen.has(sid)) {
        seen.add(sid);
        matched.push({ ...bySid.get(sid), score: val });
      }
    });
    return { matched, invalid, unmatched, mode: 'match' };
  }

  // ---------------- 成绩分析引擎：考试成绩统计与 1–4 项智能文稿生成 ----------------
  const ANALYSIS_SECTIONS = [
    { key: 'content', title: '1. 考卷内容分析（可从考核重点、题型、题量、难易度、覆盖面等说明）' },
    { key: 'answer', title: '2. 学生答卷情况分析（可从学生较易得分、较难得分，学生的答卷与教师期望的差别等方面说明）' },
    { key: 'teaching', title: '3. 按教学大纲提高课堂教学质量的对策' },
    { key: 'exam', title: '4. 进一步提高命题质量的措施' },
  ];

  const CLASSIC_DRAFTS = {
    content: '本次考核紧扣课程教学大纲，围绕课程教学目标和重点内容展开，注重基础知识、基本理论与实际应用相结合。考核内容覆盖较为全面，重点突出，题量适当，难度与课程教学要求相匹配，能够兼顾对学生知识掌握程度和综合运用能力的考查。整体设计体现了课程的知识要求与能力培养导向，有助于了解学生的学习成效，为后续教学改进提供参考。',
    answer: '学生答卷反映出一定的知识积累和学习成效，能够运用所学基本概念、理论和方法回应考核要求。部分学生答题思路清晰，内容较为完整，能够结合具体问题展开分析，体现出较好的知识理解和应用能力。学生在知识整合、分析深度和表达规范性方面仍有进一步提升的空间，后续可通过有针对性的练习与反馈，促进知识巩固和能力提升。',
    teaching: '继续以教学大纲和课程教学目标为依据，优化教学内容与课堂组织，突出重点知识讲解，加强知识之间的联系。结合课程特点，灵活运用案例分析、课堂讨论和实践练习等方式，增强学生的课堂参与和学习主动性。通过随堂练习、作业讲评和个别答疑，及时了解学生的学习情况，注重因材施教，促进基础知识掌握与综合应用能力协调发展，持续提高课堂教学质量。',
    exam: '继续围绕课程教学目标完善命题设计，合理安排考核内容、题型结构和难度层次，兼顾知识覆盖、重点突出与能力考查。适当增加联系实际、注重理解和应用的考核内容，引导学生融会贯通，提升分析和解决问题的能力。进一步规范题目表述与评分标准，细化评分要点，加强试题审核和考后分析，将考核反馈融入教学改进，促进教、学、评有机衔接。',
  };

  function computeAnalysisStats(calc, scopePref) {
    const hasFinal = calc.final.entered > 0;
    const scope = (scopePref === 'auto' || !scopePref)
      ? (hasFinal ? 'total' : 'regular')
      : scopePref;
    const expectedCount = calc.n;
    const scores = [];
    calc.rows.forEach((r) => {
      if (scope === 'total' && r.totalScore != null) scores.push(r.totalScore);
      else if (scope === 'final' && r.finalScore != null) scores.push(r.finalScore);
      else if (scope === 'regular') scores.push(r.regularScore);
    });
    const actualCount = scores.length;
    const buckets = bucketOf(scores); // [>=90, 80-89, 70-79, 60-69, <60]
    const pcts = buckets.map((cnt) => (actualCount ? (cnt / actualCount) * 100 : 0));
    const avg = actualCount ? Math.round((scores.reduce((s, x) => s + x, 0) / actualCount) * 10) / 10 : null;
    const max = actualCount ? Math.max(...scores) : null;
    const min = actualCount ? Math.min(...scores) : null;
    const std = actualCount > 1
      ? Math.round(Math.sqrt(scores.reduce((s, x) => s + ((x - avg) ** 2), 0) / actualCount) * 10) / 10
      : 0;
    const passCount = actualCount - buckets[4];
    const passRate = actualCount ? (passCount / actualCount) * 100 : 0;
    const excRate = pcts[0];
    const goodRate = pcts[1];
    const failRate = pcts[4];
    const scopeLabel = scope === 'total' ? '总评成绩' : scope === 'final' ? '期末考试成绩' : '平时成绩';
    const sitLabel = scope === 'final' ? '期末考试情况' : scope === 'total' ? '总评成绩情况' : '平时成绩情况';
    return {
      scope, scopeLabel, sitLabel, hasFinal,
      expectedCount, actualCount, absentCount: Math.max(0, expectedCount - actualCount),
      buckets, pcts, avg, max, min, std,
      passCount, passRate, excRate, goodRate, failRate,
    };
  }

  function generateAnalysisDrafts(stats, ctx) {
    if (ctx.style === 'classic' || !stats.actualCount) {
      return { ...CLASSIC_DRAFTS };
    }
    const courseName = ctx.courseTitle ? `《${ctx.courseTitle}》` : '本课程';
    const pct2 = (v) => `${(Math.round(v * 100) / 100).toFixed(2)}%`;
    const excP = pct2(stats.excRate);
    const goodP = pct2(stats.goodRate);
    const passP = pct2(stats.passRate);
    const failP = pct2(stats.failRate);
    const excGoodP = pct2(stats.excRate + stats.goodRate);
    const failN = stats.buckets[4];

    // 根据真实成绩分布智能判断难易度、区分度与教学对策
    let diffDesc;
    let answerDiag;
    let teachFocus;
    let examFocus;

    if (stats.failRate >= 20 && stats.excRate >= 25) {
      diffDesc = `从${stats.scopeLabel}分布看，实考 ${stats.actualCount} 人，平均分 ${stats.avg} 分（最高 ${stats.max} 分、最低 ${stats.min} 分），标准差 ${stats.std}，整体呈现一定两极分化特征，试题在拔尖区分上较为充分，但基础题托底比例可进一步优化。`;
      answerDiag = `全班 [90, 100] 优秀段占 ${excP}，[80, 90) 良好段占 ${goodP}，及格率为 ${passP}，[0, 60) 不及格段 ${failN} 人（占 ${failP}）。高分段学生能够准确把握核心理论并结合材料展开深入分析，而部分基础薄弱学生在概念辨析与规范作答上失分明显，与教师预期存在一定分化。`;
      teachFocus = `针对成绩两极分化问题，加强分层引导与学情跟踪：课前通过预习清单夯实基础概念，课中以案例辨析和互动讨论带动后进学生参与，课后利用修炼场错题回温与个别答疑帮扶薄弱群体，缩小学习差距，全面提升教学实效。`;
      examFocus = `优化基础题、中等题与综合提高题的梯度配比，适当增加面向教学基本要求的基础巩固题，同时保持开放综合题的思辨深度；进一步细化评分要点与给分阶梯，加强考后小题得分率复盘，促进教、学、评有机衔接。`;
    } else if (stats.avg >= 86 && stats.excRate >= 45) {
      diffDesc = `从${stats.scopeLabel}分布看，实考 ${stats.actualCount} 人，平均分 ${stats.avg} 分（最高 ${stats.max} 分、最低 ${stats.min} 分），及格率达 ${passP}，优秀段占比 ${excP}，整体难度适中偏易，学生对核心知识点掌握较为扎实，高分段区分度仍有进一步提升空间。`;
      answerDiag = `全班 80 分以上比例达 ${excGoodP}（其中 [90, 100] 占 ${excP}、[80, 90) 占 ${goodP}），整体达成课程既定教学目标。多数学生对基本概念、核心论断及课堂重点案例得分率高，但在跨章节理论整合、复杂情境深度论证等高阶能力题上仍存在同质化作答现象。`;
      teachFocus = `在巩固课堂基础知识传授的同时，进一步提高教学高阶性与挑战度：围绕重点专题深化前沿现实案例研讨与思辨互动，强化理论逻辑推演与学术表达训练，引导学生从“掌握知识”向“融会贯通、独立分析”跃升。`;
      examFocus = `继续完善命题的难度梯度与区分度设计，在覆盖教学大纲核心要点的基础上，适度增加联系现实经济热点的综合辨析与开放应用题，细化高分段采分标准与论证深度要求，使考核结果更精准反映学生的能力层次。`;
    } else if (stats.avg < 72 || stats.failRate >= 25) {
      diffDesc = `从${stats.scopeLabel}分布看，实考 ${stats.actualCount} 人，平均分 ${stats.avg} 分（最高 ${stats.max} 分、最低 ${stats.min} 分），及格率 ${passP}，不及格 ${failN} 人（占 ${failP}），整体难度略偏高，综合应用与理论迁移环节对部分学生构成了较大挑战。`;
      answerDiag = `全班 [90, 100] 优秀段占 ${excP}，[80, 90) 良好段占 ${goodP}，不及格比例为 ${failP}。学生在识记类基础内容上表现相对平稳，但在材料信息提取、理论联系实际及条理化论证方面失分较多，审题精准度与核心框架掌握程度尚未完全达到教学预期。`;
      teachFocus = `围绕失分集中的重难点章节优化教学节奏，强化核心概念的结构化梳理与随堂即时反馈；增加课堂变式练习、典型错题剖析与课后分阶段巩固任务，注重因材施教，帮助基础薄弱学生及时查漏补缺，夯实学习成效。`;
      examFocus = `结合本班实际学情进一步校准试卷整体难度与题量控制，确保基础题与核心主干知识的权重合理；优化综合题的设问层次与情境引导，避免因题干理解偏差造成非知识性失分，加强试题审校与考后诊断反馈。`;
    } else {
      diffDesc = `从${stats.scopeLabel}分布看，实考 ${stats.actualCount} 人，平均分 ${stats.avg} 分（最高 ${stats.max} 分、最低 ${stats.min} 分），标准差 ${stats.std}，及格率 ${passP}，优秀段占 ${excP}、良好段占 ${goodP}，成绩分布较为合理，难易度与区分度总体符合课程考核要求。`;
      answerDiag = `全班 80 分以上学生占 ${excGoodP}，不及格 ${failN} 人（占 ${failP}），整体反映出较好的知识积累与学习成效。多数学生答题思路清晰，能够运用基本概念与理论回应考核要求，但在跨知识点整合、分析深度及论述规范性方面仍有进一步提升空间。`;
      teachFocus = `继续以教学大纲和课程教学目标为依据，优化课堂组织与专题讲授节奏，加强各章知识之间的内在逻辑衔接；灵活运用案例分析、课堂讨论与随堂诊断等方式激发学生主动思考，通过作业讲评与个别答疑促进基础掌握与综合能力协调发展。`;
      examFocus = `继续围绕课程教学目标完善命题设计，保持合理的题型结构、覆盖面与难度梯度，适当增加联系我国经济实践的理解应用型题目；进一步规范题目表述与评分细则，将考后分布分析与错题规律持续反哺课堂教学，促进教、学、评有机衔接。`;
    }

    return {
      content: `本次${courseName}考核紧扣课程教学大纲，围绕课程教学目标和重点内容展开，注重基础知识、基本理论与实际应用相结合，考核内容覆盖全面、重点突出、题量适当。${diffDesc}`,
      answer: `${answerDiag}后续可通过针对性讲评、错题复盘与专项练习，帮助学生进一步巩固薄弱环节、提升综合分析与规范表达能力。`,
      teaching: teachFocus,
      exam: examFocus,
    };
  }

  // ---------------- 工作台挂载实例 ----------------
  function mount(host) {
    const freezeBar = host.$('[data-rm-freeze-bar]');
    const subTabs = host.$('[data-rm-subtabs]');
    const detailPane = host.$('[data-rm-sub="detail"]');
    const gradePane = host.$('[data-rm-sub="grade"]');
    const analysisPane = host.$('[data-rm-sub="analysis"]');
    const linggenPane = host.$('[data-rm-sub="linggen"]');
    const gradeRoot = host.$('[data-gb-root]');
    const analysisRoot = host.$('[data-ga-root]');
    const pasteDialog = host.$('[data-gb-paste-dialog]');
    if (!freezeBar || !gradeRoot) return null;

    let activeSub = 'detail';       // 'detail' | 'grade' | 'analysis'
    let activeScaleTab = 'realm';   // 'realm' | 'midterm'
    let sortBy = 'roster';          // 'roster' | 'realm' | 'regular' | 'total'
    let searchText = '';
    let gb = defaultGradebook();
    let lastLoadedClassId = '';
    let saveTimer = 0;
    let syncNote = '';
    let syncTone = '';              // '' | 'ok' | 'warn'
    let scheduledTimer = 0;
    let autoSettlingFreeze = false;
    let pasteTarget = 'midterm';    // 'midterm' | 'final'
    let pendingPaste = null;

    const localKey = () => {
      const k = host.getKlass();
      return k ? `gradebook:${host.course.slug}:${k.id}` : '';
    };

    function loadForCurrentClass() {
      const k = host.getKlass();
      if (!k) { gb = defaultGradebook(); lastLoadedClassId = ''; return; }
      const id = String(k.id);
      if (id === lastLoadedClassId) return;
      lastLoadedClassId = id;
      let local = null;
      try {
        const txt = host.store.get(localKey());
        if (txt) local = JSON.parse(txt);
      } catch (e) { local = null; }
      // 云端优先；若云端尚无（例如尚未执行 SQL 迁移），回退本机暂存
      const raw = k.gradebook || local || null;
      gb = normalizeGradebook(raw, k.realm_frozen_at || (raw && raw.freeze && raw.freeze.active ? raw.freeze.cutoffAt : null));
      syncNote = k.gradebook ? '已从云端读取本班赋分配置' : local ? '已读取本机暂存配置' : '';
      syncTone = '';
    }

    function getFreezeState(nowMs = Date.now()) {
      loadForCurrentClass();
      const k = host.getKlass();
      const cutoffIso = (k && k.realm_frozen_at) || (gb.freeze.active ? gb.freeze.cutoffAt : null);
      const cutoffMs = toMillis(cutoffIso);
      const active = Boolean(cutoffMs > 0);
      const effective = active && nowMs >= cutoffMs;
      const settledMs = toMillis(gb.freeze.settledAt);
      const settledForFreeze = effective && settledMs >= cutoffMs;
      return {
        active,
        effective,
        scheduled: active && !effective,
        mode: gb.freeze.mode || 'manual',
        cutoffIso: active ? cutoffIso : null,
        cutoffMs,
        settledAt: gb.freeze.settledAt || null,
        settledForFreeze,
      };
    }

    async function persist(immediate) {
      const k = host.getKlass();
      if (!k) return;
      try { host.store.set(localKey(), JSON.stringify(gb)); } catch (e) { /* 忽略存储满 */ }
      const doSave = async () => {
        const curKlass = host.getKlass();
        if (!curKlass || String(curKlass.id) !== String(k.id)) return;
        const frozenAt = gb.freeze.active && gb.freeze.cutoffAt ? gb.freeze.cutoffAt : null;
        try {
          let saved = await host.backend.rpc('ck_set_class_gradebook', {
            p_class: Number(curKlass.id) || curKlass.id,
            p_gradebook: gb,
            p_frozen_at: frozenAt,
          });
          if (Array.isArray(saved)) saved = saved[0];
          host.patchKlass({ gradebook: gb, realm_frozen_at: frozenAt, ...(saved && typeof saved === 'object' ? saved : {}) });
          syncNote = `已同步云端（${fmtBj(Date.now()).slice(11)}）`;
          syncTone = 'ok';
        } catch (err) {
          const missing = /PGRST202|42883|Could not find the function|未知的后台函数|42703/i.test(`${(err && err.code) || ''} ${(err && err.message) || err || ''}`);
          syncNote = missing
            ? '已暂存本机（执行 tools/cloudbase-pg-20261221-修为封榜与赋分成绩.sql 后即可同步云端）'
            : `云端同步未成功（已暂存本机）：${(err && err.message) || err}`;
          syncTone = 'warn';
        }
        updateSyncHint();
      };
      clearTimeout(saveTimer);
      if (immediate) await doSave();
      else {
        syncNote = '正在保存……';
        syncTone = '';
        updateSyncHint();
        saveTimer = setTimeout(doSave, 700);
      }
    }

    function updateSyncHint() {
      const el = gradeRoot.querySelector('[data-gb-sync]');
      if (!el) return;
      el.textContent = syncNote;
      el.dataset.tone = syncTone;
    }

    // 汇总本班点名册 + 最新修为计算结果（始终按点名册顺序为基准）
    function rosterStudents() {
      const roster = host.getRoster() || [];
      const res = host.getRealmResult();
      const rowMap = new Map(((res && res.rows) || []).map((r) => [sidKey(r.sid), r]));
      if (roster.length) {
        return roster.map((p, i) => {
          const sid = sidKey(p.sid);
          const r = rowMap.get(sid);
          return {
            rosterNo: i + 1,
            sid,
            name: p.name || (r && r.name) || '',
            className: p.class || '',
            points: r ? Number(r.points) || 0 : 0,
            realm: r ? Number(r.realm) || 0 : 0,
            title: r ? r.title || '' : '炼气',
          };
        });
      }
      return ((res && res.rows) || []).filter((r) => r.inRoster !== false).map((r, i) => ({
        rosterNo: i + 1,
        sid: sidKey(r.sid),
        name: r.name || '',
        className: '',
        points: Number(r.points) || 0,
        realm: Number(r.realm) || 0,
        title: r.title || '炼气',
      }));
    }

    // ---------------- 子页签切换 ----------------
    function setSubTab(tab) {
      activeSub = tab === 'grade' ? 'grade' : tab === 'analysis' ? 'analysis' : tab === 'linggen' ? 'linggen' : 'detail';
      if (subTabs) {
        subTabs.querySelectorAll('[data-rm-subtab]').forEach((btn) => {
          const on = btn.dataset.rmSubtab === activeSub;
          btn.classList.toggle('is-active', on);
          btn.setAttribute('aria-selected', String(on));
        });
      }
      if (detailPane) detailPane.hidden = activeSub !== 'detail';
      if (gradePane) gradePane.hidden = activeSub !== 'grade';
      if (analysisPane) analysisPane.hidden = activeSub !== 'analysis';
      if (linggenPane) linggenPane.hidden = activeSub !== 'linggen';
      if (activeSub === 'grade') renderGradePanel();
      if (activeSub === 'analysis') renderAnalysisPanel();
      try { window.dispatchEvent(new CustomEvent('classlive:rm-subtab', { detail: { tab: activeSub } })); } catch (e) { /* 忽略 */ }
    }

    if (subTabs) {
      subTabs.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-rm-subtab]');
        if (!btn) return;
        setSubTab(btn.dataset.rmSubtab);
      });
    }

    // ---------------- 封榜暂停控制条 ----------------
    function renderFreezeBar() {
      const k = host.getKlass();
      if (!k) { freezeBar.hidden = true; return; }
      freezeBar.hidden = false;
      const fs = getFreezeState();
      const defaultNext = toLocalInputValue(Date.now() + 24 * 3600 * 1000).slice(0, 11) + '23:59';
      const inputVal = fs.cutoffIso ? toLocalInputValue(fs.cutoffIso) : defaultNext;

      if (fs.effective) {
        freezeBar.dataset.state = 'frozen';
        freezeBar.innerHTML = `<div class="tw-rm-freeze-info">
            <span class="tw-rm-fbadge is-frozen">🔒 已封榜暂停增长</span>
            <span class="tw-rm-ftext">截止时刻 <b>${esc(fmtBj(fs.cutoffIso))}</b>（北京时间）${fs.settledAt ? ` · 已于 ${esc(fmtBjShort(fs.settledAt))} 完成封榜结算` : ' · 正在按封榜时刻核对'}。此后的签到、作答、弹幕、修炼场与灵田不再计入本学期修为。</span>
          </div>
          <div class="tw-rm-freeze-ops">
            <button type="button" class="tw-secondary" data-freeze-recheck title="按封榜截止时刻重新核对并保存学生最终境界">按封榜时刻重核</button>
            ${activeSub === 'detail' ? '<button type="button" class="tw-primary" data-freeze-go-grade>前往成绩赋分 →</button>' : ''}
            <button type="button" class="tw-secondary is-ghost-warn" data-freeze-unlock>解除暂停</button>
          </div>`;
      } else if (fs.scheduled) {
        freezeBar.dataset.state = 'scheduled';
        freezeBar.innerHTML = `<div class="tw-rm-freeze-info">
            <span class="tw-rm-fbadge is-scheduled">⏱ 已设定时封榜</span>
            <span class="tw-rm-ftext">将于 <b>${esc(fmtBj(fs.cutoffIso))}</b>（还有 ${esc(countdownText(fs.cutoffMs, Date.now()))}）自动暂停所有学生修为增长并完成封榜结算。</span>
          </div>
          <div class="tw-rm-freeze-ops">
            <input type="datetime-local" class="tw-rm-finput" data-freeze-dt value="${esc(inputVal)}" aria-label="定时封榜时间">
            <button type="button" class="tw-secondary" data-freeze-schedule>更新时间</button>
            <button type="button" class="tw-primary" data-freeze-now>立即暂停并结算</button>
            <button type="button" class="tw-secondary is-ghost-warn" data-freeze-unlock>取消定时</button>
          </div>`;
      } else {
        freezeBar.dataset.state = 'open';
        freezeBar.innerHTML = `<div class="tw-rm-freeze-info">
            <span class="tw-rm-fbadge is-open">● 修为正常增长中</span>
            <span class="tw-rm-ftext">期末出分前可一键暂停全班修为增长并封榜结算，或设定截止时间到点自动封榜。</span>
          </div>
          <div class="tw-rm-freeze-ops">
            <button type="button" class="tw-primary tw-rm-fbtn" data-freeze-now>🔒 一键暂停修为增长并结算</button>
            <span class="tw-rm-fsep" aria-hidden="true">或定时</span>
            <input type="datetime-local" class="tw-rm-finput" data-freeze-dt value="${esc(inputVal)}" aria-label="定时封榜时间">
            <button type="button" class="tw-secondary" data-freeze-schedule>设定定时暂停</button>
          </div>`;
      }
    }

    async function triggerImmediateFreeze(customIso, mode = 'manual') {
      const iso = customIso || new Date().toISOString();
      const ms = toMillis(iso);
      const isPastOrNow = ms <= Date.now() + 2000;
      if (mode === 'manual' && !customIso) {
        const ok = await host.confirm({
          eyebrow: '修为封榜 · 一键暂停并结算',
          title: '立即暂停本班所有学生的修为增长并结算？',
          tone: 'teal',
          icon: 'lock',
          items: [
            { kind: 'safe', head: '立即定格最终修为', body: '按当前时刻（北京时间）汇总全部课堂、额外加分、修炼场与云间灵田记录，写入学生端最终境界与修为榜。' },
            { kind: 'info', head: '之后的新记录不再涨修为', body: '学生仍可进修炼场刷题复习期末，但封榜时刻之后的作答、弹幕和服丹不再增加本学期修为。' },
            { kind: 'warn', head: '可随时解除', body: '若后续仍需补课或加分，可随时点“解除暂停”恢复正常增长。' },
          ],
          cancelText: '先不暂停',
          okText: '确认暂停并封榜结算',
        });
        if (!ok) return;
      }

      gb.freeze = { active: true, mode, cutoffAt: iso, settledAt: null };
      await persist(true);
      renderFreezeBar();
      if (isPastOrNow) {
        const settled = await host.settleWithCutoff(ms);
        if (settled) {
          gb.freeze.settledAt = new Date().toISOString();
          await persist(true);
        }
        renderFreezeBar();
        updateSubtabBadge();
        if (activeSub === 'grade') renderGradePanel();
      }
    }

    async function handleScheduleClick() {
      const inp = freezeBar.querySelector('[data-freeze-dt]');
      const iso = parseLocalInputToIso(inp && inp.value);
      if (!iso) {
        await host.alert({ eyebrow: '定时封榜', title: '请选择完整的日期和时间', message: '请先选择要自动暂停修为增长的日期与时间（北京时间）。', tone: 'warn', icon: 'warn' });
        return;
      }
      const ms = toMillis(iso);
      const past = ms <= Date.now();
      const ok = await host.confirm({
        eyebrow: past ? '按历史时刻封榜结算' : '修为封榜 · 定时暂停',
        title: past ? `按 ${fmtBj(iso)} 立即回溯封榜并结算？` : `设定于 ${fmtBj(iso)} 自动暂停并封榜？`,
        tone: 'teal',
        icon: 'lock',
        message: past
          ? '所选时间早于当前时刻：确认后将立即生效，仅统计该时刻及之前的修为记录，并完成封榜结算。'
          : '到达设定时刻（北京时间）后，后台将自动截止修炼场与灵田修为统计，工作台将按该时刻自动完成最终封榜结算。学生端修为榜也会显示封榜倒计时提示。',
        cancelText: '取消',
        okText: past ? '确认按此时间封榜结算' : '确认设定定时封榜',
      });
      if (!ok) return;
      await triggerImmediateFreeze(iso, 'schedule');
    }

    async function handleUnlockFreeze() {
      const fs = getFreezeState();
      const ok = await host.confirm({
        eyebrow: fs.scheduled ? '取消定时封榜' : '解除修为暂停',
        title: fs.scheduled ? '取消已设定的定时封榜？' : '解除修为暂停，恢复正常增长？',
        tone: 'warn',
        icon: 'undo',
        message: fs.scheduled
          ? '取消后本班修为不会自动封榜，可随时重新设置或手动一键封榜。'
          : '解除暂停后，全班同学的课堂作答、弹幕、修炼场与灵田记录将重新纳入修为计算（已录入的期中、期末成绩与赋分配置不会丢失）。',
        cancelText: '保持当前状态',
        okText: fs.scheduled ? '确认取消定时' : '确认解除暂停',
      });
      if (!ok) return;
      gb.freeze = { active: false, mode: 'manual', cutoffAt: null, settledAt: null };
      await persist(true);
      renderFreezeBar();
      await host.refreshLive();
    }

    freezeBar.addEventListener('click', (e) => {
      if (e.target.closest('[data-freeze-now]')) triggerImmediateFreeze(null, 'manual');
      else if (e.target.closest('[data-freeze-schedule]')) handleScheduleClick();
      else if (e.target.closest('[data-freeze-unlock]')) handleUnlockFreeze();
      else if (e.target.closest('[data-freeze-go-grade]')) setSubTab('grade');
      else if (e.target.closest('[data-freeze-recheck]')) {
        const fs = getFreezeState();
        if (!fs.cutoffMs) return;
        host.settleWithCutoff(fs.cutoffMs).then(async (ok) => {
          if (ok) {
            gb.freeze.settledAt = new Date().toISOString();
            await persist(true);
            renderFreezeBar();
            if (activeSub === 'grade') renderGradePanel();
          }
        });
      }
    });

    // 定时封榜监控：打开工作台期间每 15 秒核查是否已到定时封榜时刻，到点自动完成封榜结算
    async function checkScheduledFreeze() {
      if (autoSettlingFreeze || !host.getKlass()) return false;
      const fs = getFreezeState();
      if (fs.effective && !fs.settledForFreeze) {
        autoSettlingFreeze = true;
        try {
          const ok = await host.settleWithCutoff(fs.cutoffMs, true);
          if (ok) {
            gb.freeze.settledAt = new Date().toISOString();
            await persist(true);
            renderFreezeBar();
            updateSubtabBadge();
            if (activeSub === 'grade') renderGradePanel();
          }
          return true;
        } finally {
          autoSettlingFreeze = false;
        }
      }
      if (fs.scheduled) renderFreezeBar();
      return false;
    }

    clearInterval(scheduledTimer);
    scheduledTimer = setInterval(() => {
      if (!document.hidden && host.getKlass()) checkScheduledFreeze();
    }, 15000);

    // ---------------- 子页签优秀率徽章 ----------------
    function updateSubtabBadge() {
      const badge = host.$('[data-rm-sub-badge]');
      if (!badge) return;
      const students = rosterStudents();
      if (!students.length) { badge.hidden = true; return; }
      const calc = computeGradebook(students, gb);
      badge.hidden = false;
      badge.textContent = calc.regular.overCap
        ? `平时优 ${pctText(calc.regular.excellentRate)} ⚠`
        : `平时优 ${pctText(calc.regular.excellentRate)}`;
      badge.className = `tw-rm-subbadge${calc.regular.overCap ? ' is-warn' : ' is-ok'}`;
    }

    // ---------------- 成绩赋分与导出主面板 ----------------
    function renderGaugeHtml(calc) {
      const r = calc.regular;
      const rate = clamp(r.excellentRate, 0, 100);
      const b = r.buckets;
      const maxB = Math.max(1, ...b);
      const labels = ['90–100', '80–89', '70–79', '60–69', '<60'];
      const tones = ['is-exc', 'is-good', 'is-mid', 'is-pass', 'is-low'];
      return `<div class="tw-gb-gauge-top">
          <div>
            <span class="tw-gb-kicker">平时成绩优秀率（≥ 90 分）</span>
            <div class="tw-gb-big ${r.overCap ? 'is-over' : 'is-ok'}">
              <b>${pctText(r.excellentRate)}</b>
              <small>${r.excellentCount} / ${calc.n} 人</small>
            </div>
          </div>
          <div class="tw-gb-gauge-badge ${r.overCap ? 'is-over' : 'is-ok'}">
            ${r.overCap
              ? `⚠ 超出 60% 上限（超出 ${r.overBy} 人）`
              : `✓ 符合 ≤ 60% 要求（上限 ${r.maxAllowed} 人）`}
          </div>
        </div>
        <div class="tw-gb-capbar" role="img" aria-label="平时成绩优秀率 ${pctText(r.excellentRate)}，红线上限 60%">
          <i class="${r.overCap ? 'is-over' : 'is-ok'}" style="width:${rate.toFixed(1)}%"></i>
          <b class="tw-gb-capline" style="left:60%" title="平时成绩优秀率上限 60%"><em>60% 上限</em></b>
        </div>
        <div class="tw-gb-stats-row">
          <span>平时均分 <b>${r.avg == null ? '—' : r.avg}</b></span>
          <span>最高 <b>${r.max == null ? '—' : r.max}</b></span>
          <span>最低 <b>${r.min == null ? '—' : r.min}</b></span>
          <span>期中已录 <b>${calc.midterm.entered}/${calc.n}</b></span>
          <span>期末已录 <b>${calc.final.entered}/${calc.n}</b></span>
        </div>
        <div class="tw-gb-hist">
          ${b.map((cnt, i) => `<div class="tw-gb-hbar ${tones[i]}">
            <span class="tw-gb-hcnt">${cnt}</span>
            <div class="tw-gb-htrack"><i style="height:${Math.round((cnt / maxB) * 100)}%"></i></div>
            <span class="tw-gb-hlab">${labels[i]}</span>
          </div>`).join('')}
        </div>
        ${r.overCap ? `<div class="tw-gb-cal-bar">
          <span>当前平时成绩 ≥ 90 分人数超过 60% 规范线，建议微调高分档比例或分值：</span>
          <button type="button" class="tw-primary" data-gb-calibrate>✨ 一键校准至 ≤ 58%</button>
        </div>` : ''}`;
    }

    function renderScaleEditorHtml(kind, calc) {
      const isRealm = kind === 'realm';
      const sc = isRealm ? gb.realmScale : gb.midtermScale;
      const meta = isRealm ? calc.realmScaleMeta : calc.midtermScaleMeta;
      const presets = PRESETS[kind];
      const sumOk = Math.abs(meta.shareSum - 100) < 0.05;
      let acc = 0;
      const rowsHtml = sc.tiers.map((t, idx) => {
        const from = Math.round(acc * 10) / 10;
        acc += Number(t.share) || 0;
        const to = Math.round(acc * 10) / 10;
        const band = meta.bands[idx];
        return `<tr data-tier-row="${idx}">
          <td><input type="text" class="tw-gb-tin is-name" data-tier-field="name" value="${esc(t.name)}" maxlength="16"></td>
          <td><div class="tw-gb-pct-in"><input type="number" class="tw-gb-tin is-num" data-tier-field="share" value="${t.share}" min="0" max="100" step="1"><span>%</span></div></td>
          <td class="tw-gb-cum">前 ${from}%–${to}%</td>
          <td><input type="number" class="tw-gb-tin is-num" data-tier-field="min" value="${t.min}" min="0" max="100" step="0.5" ${sc.mode === 'fixed' ? 'disabled title="固定分模式下以右侧分值为准"' : ''}></td>
          <td><input type="number" class="tw-gb-tin is-num" data-tier-field="max" value="${t.max}" min="0" max="100" step="0.5"></td>
          <td class="tw-gb-tcnt"><b>${band ? band.count : 0}</b> 人</td>
          <td><button type="button" class="tw-gb-tdel" data-tier-del="${idx}" ${sc.tiers.length <= 2 ? 'disabled' : ''} title="删除该档位">×</button></td>
        </tr>`;
      }).join('');

      return `<div class="tw-gb-scale-bar">
          ${!isRealm ? `<label class="tw-gb-toggle">
            <input type="checkbox" data-gb-mid-enable ${sc.enabled ? 'checked' : ''}>
            <span>期中考试启用赋分制<small>（关闭则直接使用录入的期中原始分）</small></span>
          </label>` : '<span class="tw-gb-scale-note">按本班修为值排名赋分（同分同排名同得分；前 1% 档满分 100，人数不足 100 人时第 1 名稳落前 1% 档）。</span>'}
          <div class="tw-gb-presets">
            <span>快捷方案：</span>
            ${Object.entries(presets).map(([key, p]) => `<button type="button" class="tw-gb-chip${sc.preset === key ? ' is-on' : ''}" data-gb-preset="${kind}:${key}">${esc(p.label)}</button>`).join('')}
          </div>
        </div>
        <div class="tw-gb-scale-opts${!isRealm && !sc.enabled ? ' is-dim' : ''}">
          <div class="tw-gb-seg">
            <span>档内计分：</span>
            <label><input type="radio" name="gb-mode-${kind}" value="linear" data-gb-scale-mode="${kind}" ${sc.mode === 'linear' ? 'checked' : ''}> 线性插值（推荐，保留同档分差）</label>
            <label><input type="radio" name="gb-mode-${kind}" value="fixed" data-gb-scale-mode="${kind}" ${sc.mode === 'fixed' ? 'checked' : ''}> 固定分值</label>
          </div>
          <label class="tw-gb-zero-in">${isRealm ? '0 修为得分' : '实考 0 分得分'}<input type="number" class="tw-gb-tin is-num" data-gb-zero="${kind}" value="${sc.zeroScore}" min="0" max="100" step="1"><span>分</span></label>
          <span class="tw-gb-sum ${sumOk ? 'is-ok' : 'is-warn'}" data-gb-tier-sum>档位比例合计：<b>${meta.shareSum}%</b>${sumOk ? ' ✓' : '（请调整为 100%）'}</span>
          <button type="button" class="tw-secondary tw-gb-add-tier" data-tier-add="${kind}">+ 新增档位</button>
        </div>
        <div class="tw-scroll tw-gb-tscroll${!isRealm && !sc.enabled ? ' is-dim' : ''}">
          <table class="tw-table compact tw-gb-ttable" data-tier-table="${kind}">
            <thead><tr><th>档位名称</th><th>本档占比</th><th>累计前%</th><th>${sc.mode === 'fixed' ? '（固定分）' : '最低分'}</th><th>${sc.mode === 'fixed' ? '本档分值' : '最高分'}</th><th>当前落入</th><th></th></tr></thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>`;
    }

    function sortedFilteredRows(calc) {
      const q = searchText.trim().toUpperCase();
      let list = calc.rows.filter((r) => !q || r.sid.includes(q) || r.name.toUpperCase().includes(q));
      if (sortBy === 'realm') list = list.slice().sort((a, b) => b.realmPoints - a.realmPoints || a.rosterNo - b.rosterNo);
      else if (sortBy === 'regular') list = list.slice().sort((a, b) => b.regularScore - a.regularScore || b.realmPoints - a.realmPoints || a.rosterNo - b.rosterNo);
      else if (sortBy === 'total') list = list.slice().sort((a, b) => (b.totalScore ?? -1) - (a.totalScore ?? -1) || b.regularScore - a.regularScore || a.rosterNo - b.rosterNo);
      return list;
    }

    function renderStudentTableRowsHtml(calc) {
      const mode = gb.weights.roundMode;
      const list = sortedFilteredRows(calc);
      if (!list.length) {
        return '<tr><td colspan="10" class="empty">没有符合条件的学生记录。</td></tr>';
      }
      return list.map((r) => `<tr data-gb-sid="${esc(r.sid)}">
        <td class="tw-gb-num">${r.rosterNo}</td>
        <td class="tw-nowrap">${esc(r.sid)}</td>
        <td class="tw-nowrap"><b>${esc(r.name)}</b></td>
        <td class="tw-nowrap" data-gb-cell="realmRaw">
          <span class="tw-gb-raw">${r.realmPoints}</span>
          <small class="tw-gb-sub">${r.realmRank ? `#${r.realmRank} · ${r.realmRank === 1 ? '榜首' : `前${Math.max(1, Math.round(r.realmTopPct))}%`} · ${esc(r.realmTierName)}` : esc(r.realmTierName)}</small>
        </td>
        <td class="tw-gb-num tw-gb-score" data-gb-cell="realmScore">${esc(numText(r.realmScore, mode))}</td>
        <td class="tw-gb-edit-cell">
          <input type="number" class="tw-gb-score-in" data-gb-mid-in="${esc(r.sid)}" value="${r.midtermRaw == null ? '' : r.midtermRaw}" min="0" max="100" step="0.5" placeholder="未录" aria-label="${esc(r.name)}期中原始成绩">
        </td>
        <td class="tw-gb-num" data-gb-cell="midtermScore">
          <span class="tw-gb-score">${esc(numText(r.midtermScore, mode))}</span>
          <small class="tw-gb-sub">${esc(r.midtermTierName)}</small>
        </td>
        <td class="tw-gb-num" data-gb-cell="regularScore">
          <span class="tw-gb-reg${r.isExcellent ? ' is-exc' : ''}">${esc(numText(r.regularScore, mode))}</span>
          ${r.isExcellent ? '<i class="tw-gb-exctag">优</i>' : ''}
        </td>
        <td class="tw-gb-edit-cell">
          <input type="number" class="tw-gb-score-in" data-gb-fin-in="${esc(r.sid)}" value="${r.finalRaw == null ? '' : r.finalRaw}" min="0" max="100" step="0.5" placeholder="选填" aria-label="${esc(r.name)}期末成绩">
        </td>
        <td class="tw-gb-num tw-gb-total" data-gb-cell="totalScore">
          ${r.totalScore == null ? '<span class="tw-gb-pend">待录期末</span>' : `<b>${esc(numText(r.totalScore, mode))}</b><small class="tw-gb-sub">${esc(r.totalLevel)}</small>`}
        </td>
      </tr>`).join('');
    }

    function renderFootHtml(calc) {
      return `<span>全班 <b>${calc.n}</b> 人</span>
        <span>平时均分 <b>${calc.regular.avg == null ? '—' : calc.regular.avg}</b></span>
        <span>平时优秀率 <b class="${calc.regular.overCap ? 'is-over' : 'is-ok'}">${pctText(calc.regular.excellentRate)}</b>（${calc.regular.excellentCount} 人）</span>
        <span>期中原始均分 <b>${calc.midterm.rawAvg == null ? '—' : calc.midterm.rawAvg}</b> → 赋分均分 <b>${calc.midterm.scaledAvg == null ? '—' : calc.midterm.scaledAvg}</b></span>
        <span>期末均分 <b>${calc.final.avg == null ? '—' : calc.final.avg}</b></span>
        <span>总评均分 <b>${calc.total.avg == null ? '—' : calc.total.avg}</b>${calc.total.passRate != null ? `（及格率 ${pctText(calc.total.passRate)}）` : ''}</span>`;
    }

    // 轻量原地更新：编辑行内期中/期末成绩时绝不重绘输入框，保证光标和 Tab/Enter 连续录入零中断
    function patchDerivedCells() {
      const students = rosterStudents();
      const calc = computeGradebook(students, gb);
      const mode = gb.weights.roundMode;
      const bySid = new Map(calc.rows.map((r) => [r.sid, r]));
      gradeRoot.querySelectorAll('tbody[data-gb-rows] tr[data-gb-sid]').forEach((tr) => {
        const r = bySid.get(tr.dataset.gbSid);
        if (!r) return;
        const cMid = tr.querySelector('[data-gb-cell="midtermScore"]');
        const cReg = tr.querySelector('[data-gb-cell="regularScore"]');
        const cTot = tr.querySelector('[data-gb-cell="totalScore"]');
        if (cMid) cMid.innerHTML = `<span class="tw-gb-score">${esc(numText(r.midtermScore, mode))}</span><small class="tw-gb-sub">${esc(r.midtermTierName)}</small>`;
        if (cReg) cReg.innerHTML = `<span class="tw-gb-reg${r.isExcellent ? ' is-exc' : ''}">${esc(numText(r.regularScore, mode))}</span>${r.isExcellent ? '<i class="tw-gb-exctag">优</i>' : ''}`;
        if (cTot) cTot.innerHTML = r.totalScore == null ? '<span class="tw-gb-pend">待录期末</span>' : `<b>${esc(numText(r.totalScore, mode))}</b><small class="tw-gb-sub">${esc(r.totalLevel)}</small>`;
      });
      // 同步更新档位表落入人数
      const meta = activeScaleTab === 'realm' ? calc.realmScaleMeta : calc.midtermScaleMeta;
      gradeRoot.querySelectorAll(`[data-tier-table="${activeScaleTab}"] tr[data-tier-row]`).forEach((tr) => {
        const idx = Number(tr.dataset.tierRow);
        const cntEl = tr.querySelector('.tw-gb-tcnt');
        if (cntEl && meta.bands[idx]) cntEl.innerHTML = `<b>${meta.bands[idx].count}</b> 人`;
      });
      const gauge = gradeRoot.querySelector('[data-gb-gauge]');
      if (gauge) gauge.innerHTML = renderGaugeHtml(calc);
      const foot = gradeRoot.querySelector('[data-gb-foot]');
      if (foot) foot.innerHTML = renderFootHtml(calc);
      updateSubtabBadge();
    }

    function renderGradePanel() {
      loadForCurrentClass();
      const students = rosterStudents();
      const calc = computeGradebook(students, gb);
      const w = gb.weights;
      const wFin = 100 - w.regularPct;
      const wMid = 100 - w.realmInRegularPct;
      const regWarn = w.regularPct < 40 || w.regularPct > 60;
      const hasExamImport = host.canImportExam && host.canImportExam();

      gradeRoot.innerHTML = `
        <div class="tw-gb-topgrid">
          <section class="tw-gb-card">
            <div class="tw-gb-card-head">
              <h4>总评与过程成绩比例<small>对齐教务系统百分制录入规则</small></h4>
              <span class="tw-gb-sync" data-gb-sync data-tone="${esc(syncTone)}">${esc(syncNote)}</span>
            </div>
            <div class="tw-gb-rule-box">
              <div class="tw-gb-rule-row">
                <div class="tw-gb-rule-main">
                  <span class="tw-gb-rlabel">平时成绩占总评</span>
                  <input type="range" min="0" max="100" step="5" value="${w.regularPct}" data-gb-w="regularPct-range" aria-label="平时成绩占比滑块">
                  <div class="tw-gb-pct-in"><input type="number" min="0" max="100" step="1" value="${w.regularPct}" data-gb-w="regularPct" class="tw-gb-tin is-num"><span>%</span></div>
                </div>
                <div class="tw-gb-rule-peer">期末成绩占总评 <b data-gb-w-fin>${wFin}%</b></div>
              </div>
              <p class="tw-gb-rhint${regWarn ? ' is-warn' : ''}">${regWarn ? '⚠ 教务规范一般建议平时成绩占总评 40%–60%，当前已超出常规区间（仍可按需保留）。' : '常规规范：平时成绩占课程总评 40%–60%，两项合计 100%（百分制）。'}</p>
              <div class="tw-gb-rule-row is-sub">
                <div class="tw-gb-rule-main">
                  <span class="tw-gb-rlabel">过程成绩 1</span>
                  <input type="text" class="tw-gb-tin is-label" value="${esc(w.realmLabel)}" maxlength="20" data-gb-w="realmLabel" aria-label="过程成绩1名称">
                  <div class="tw-gb-pct-in"><input type="number" min="0" max="100" step="5" value="${w.realmInRegularPct}" data-gb-w="realmInRegularPct" class="tw-gb-tin is-num"><span>%</span></div>
                </div>
                <div class="tw-gb-rule-main">
                  <span class="tw-gb-rlabel">过程成绩 2</span>
                  <input type="text" class="tw-gb-tin is-label" value="${esc(w.midtermLabel)}" maxlength="20" data-gb-w="midtermLabel" aria-label="过程成绩2名称">
                  <div class="tw-gb-pct-in"><input type="number" min="0" max="100" step="5" value="${wMid}" data-gb-w="midtermInRegularPct" class="tw-gb-tin is-num"><span>%</span></div>
                </div>
              </div>
              <div class="tw-gb-rule-foot">
                <div class="tw-gb-seg">
                  <span>分数取整：</span>
                  <label><input type="radio" name="gb-round" value="int" data-gb-w="roundMode" ${w.roundMode === 'int' ? 'checked' : ''}> 四舍五入取整（教务常用）</label>
                  <label><input type="radio" name="gb-round" value="dec1" data-gb-w="roundMode" ${w.roundMode === 'dec1' ? 'checked' : ''}> 保留 1 位小数</label>
                </div>
                ${calc.midterm.entered === 0 && wMid > 0 ? '<span class="tw-gb-rhint">提示：尚未录入期中成绩（若无期中可将过程成绩 2 比例设为 0%）。</span>' : ''}
              </div>
            </div>
          </section>
          <section class="tw-gb-card tw-gb-gauge-card" data-gb-gauge>
            ${renderGaugeHtml(calc)}
          </section>
        </div>

        <section class="tw-gb-card tw-gb-scale-card">
          <div class="tw-gb-card-head">
            <div class="tw-gb-stabs" role="tablist">
              <button type="button" role="tab" class="tw-gb-stab${activeScaleTab === 'realm' ? ' is-active' : ''}" data-gb-stab="realm" aria-selected="${activeScaleTab === 'realm'}">修为赋分方案<small>前 ${gb.realmScale.tiers[0] ? gb.realmScale.tiers[0].share : 1}% = ${gb.realmScale.tiers[0] ? gb.realmScale.tiers[0].max : 100} 分</small></button>
              <button type="button" role="tab" class="tw-gb-stab${activeScaleTab === 'midterm' ? ' is-active' : ''}" data-gb-stab="midterm" aria-selected="${activeScaleTab === 'midterm'}">期中考试赋分方案<small>${gb.midtermScale.enabled ? '赋分制' : '原始分直录'}</small></button>
            </div>
          </div>
          <div data-gb-scale-body>
            ${renderScaleEditorHtml(activeScaleTab, calc)}
          </div>
        </section>

        <section class="tw-gb-card tw-gb-list-card">
          <div class="tw-gb-toolbar">
            <div class="tw-gb-tleft">
              <h4>成绩录入与赋分总览</h4>
              <input type="search" class="tw-gb-search" data-gb-search value="${esc(searchText)}" placeholder="按学号或姓名查找">
              <select class="tw-gb-sort" data-gb-sort aria-label="排序方式">
                <option value="roster"${sortBy === 'roster' ? ' selected' : ''}>按点名册顺序（对齐教务系统）</option>
                <option value="realm"${sortBy === 'realm' ? ' selected' : ''}>按修为降序</option>
                <option value="regular"${sortBy === 'regular' ? ' selected' : ''}>按平时成绩降序</option>
                <option value="total"${sortBy === 'total' ? ' selected' : ''}>按总评成绩降序</option>
              </select>
            </div>
            <div class="tw-gb-tright">
              <button type="button" class="tw-secondary" data-gb-open-paste="midterm">批量粘贴期中</button>
              <button type="button" class="tw-secondary" data-gb-open-paste="final">批量粘贴期末</button>
              <label class="tw-secondary tw-gb-filebtn" title="上传含学号/姓名与成绩的 Excel (.xlsx) 或 CSV">导入期中 Excel/CSV<input type="file" accept=".xlsx,.csv" data-gb-file="midterm" hidden></label>
              ${hasExamImport ? '<button type="button" class="tw-secondary" data-gb-import-exam title="一键导入本班「期中考查」已批阅的分数">从期中考查导入</button>' : ''}
              <button type="button" class="tw-primary" data-gb-export="xlsx">⬇ 导出成绩（Excel）</button>
              <button type="button" class="tw-secondary" data-gb-export="csv">导出教务录入表（CSV）</button>
            </div>
          </div>
          <p class="tw-gb-tip">支持在表格内直接输入期中 / 期末原始分（按 <b>Enter</b> 跳至下一位同学），或从 Excel 复制整列 /「学号+成绩」批量粘贴；所有修改实时计算并自动保存。</p>
          <div class="tw-scroll tw-gb-scroll">
            <table class="tw-table tw-gb-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>学号</th>
                  <th>姓名</th>
                  <th>原始修为 · 排名</th>
                  <th title="过程成绩 1（占平时 ${w.realmInRegularPct}%）">${esc(w.realmLabel)}<small>${w.realmInRegularPct}%</small></th>
                  <th>期中原始分</th>
                  <th title="过程成绩 2（占平时 ${wMid}%）">${esc(w.midtermLabel)}<small>${wMid}%</small></th>
                  <th title="平时成绩占总评 ${w.regularPct}%，优秀率（≥90）一般不超过 60%">平时成绩<small>${w.regularPct}%</small></th>
                  <th>期末成绩<small>${wFin}%</small></th>
                  <th>总评成绩</th>
                </tr>
              </thead>
              <tbody data-gb-rows>${renderStudentTableRowsHtml(calc)}</tbody>
            </table>
          </div>
          <div class="tw-gb-foot" data-gb-foot>${renderFootHtml(calc)}</div>
        </section>`;
      updateSubtabBadge();
    }

    // ---------------- 面板事件委托 ----------------
    gradeRoot.addEventListener('click', async (e) => {
      const stab = e.target.closest('[data-gb-stab]');
      if (stab) {
        activeScaleTab = stab.dataset.gbStab === 'midterm' ? 'midterm' : 'realm';
        renderGradePanel();
        return;
      }
      const presetBtn = e.target.closest('[data-gb-preset]');
      if (presetBtn) {
        const [kind, key] = presetBtn.dataset.gbPreset.split(':');
        const p = PRESETS[kind] && PRESETS[kind][key];
        if (!p) return;
        const target = kind === 'realm' ? gb.realmScale : gb.midtermScale;
        target.preset = key;
        target.tiers = cloneTiers(p.tiers);
        persist(false);
        renderGradePanel();
        return;
      }
      const addTier = e.target.closest('[data-tier-add]');
      if (addTier) {
        const target = addTier.dataset.tierAdd === 'realm' ? gb.realmScale : gb.midtermScale;
        if (target.tiers.length >= 12) return;
        const last = target.tiers[target.tiers.length - 1] || { min: 60 };
        const hi = Math.max(0, Math.min(100, (Number(last.min) || 60) - 1));
        target.tiers.push({ name: `第${target.tiers.length + 1}档`, share: 0, max: hi, min: Math.max(0, hi - 5) });
        target.preset = 'custom';
        persist(false);
        renderGradePanel();
        return;
      }
      const delTier = e.target.closest('[data-tier-del]');
      if (delTier) {
        const idx = Number(delTier.dataset.tierDel);
        const target = activeScaleTab === 'realm' ? gb.realmScale : gb.midtermScale;
        if (target.tiers.length <= 2) return;
        target.tiers.splice(idx, 1);
        target.preset = 'custom';
        persist(false);
        renderGradePanel();
        return;
      }
      if (e.target.closest('[data-gb-calibrate]')) {
        const students = rosterStudents();
        const res = calibrateToCap(students, gb, 58);
        if (res.changed) {
          gb = res.gb;
          await persist(true);
          renderGradePanel();
          await host.alert({
            eyebrow: '平时成绩优秀率已校准',
            title: `平时优秀率已从 ${pctText(res.beforeRate)} 调至 ${pctText(res.afterRate)}`,
            message: '已温和微调高分档占比并完整保留「前 1% 满分 100」与全部学生排名顺序。你仍可在下方档位表中继续微调。',
            tone: 'teal',
            icon: 'check',
          });
        } else {
          await host.alert({
            eyebrow: '校准提示',
            title: '请手动微调赋分档位或期中成绩',
            message: '当前可能是因关闭了期中赋分（直接采用偏高的期中原始分）导致平时成绩优秀率偏高，建议开启「期中考试启用赋分制」或适当下调高分档比例。',
            tone: 'warn',
            icon: 'warn',
          });
        }
        return;
      }
      const pasteBtn = e.target.closest('[data-gb-open-paste]');
      if (pasteBtn) {
        openPasteDialog(pasteBtn.dataset.gbOpenPaste);
        return;
      }
      if (e.target.closest('[data-gb-import-exam]')) {
        const map = host.getExamScores ? host.getExamScores() : {};
        const count = Object.keys(map).length;
        if (!count) {
          await host.alert({ eyebrow: '导入期中考查成绩', title: '尚未在「期中考查」批阅打分', message: '请先在「期中考查」标签批阅学生作业并保存分数，或直接用表格录入 / 批量粘贴。', tone: 'warn', icon: 'warn' });
          return;
        }
        const ok = await host.confirm({
          eyebrow: '从「期中考查」导入',
          title: `导入 ${count} 位同学的期中考查得分？`,
          tone: 'teal',
          icon: 'check',
          message: '将用本班「期中考查」中已打分的原始成绩填入“期中原始分”列，并立即按当前期中赋分方案重新计算平时与总评成绩。',
          cancelText: '取消',
          okText: '确认导入',
        });
        if (!ok) return;
        Object.entries(map).forEach(([sid, sc]) => { gb.midtermRaw[sidKey(sid)] = sc; });
        await persist(true);
        renderGradePanel();
        return;
      }
      const expBtn = e.target.closest('[data-gb-export]');
      if (expBtn) {
        exportGrades(expBtn.dataset.gbExport);
      }
    });

    gradeRoot.addEventListener('input', (e) => {
      const t = e.target;
      if (t.matches('[data-gb-search]')) {
        searchText = t.value;
        const students = rosterStudents();
        const calc = computeGradebook(students, gb);
        const tbody = gradeRoot.querySelector('[data-gb-rows]');
        if (tbody) tbody.innerHTML = renderStudentTableRowsHtml(calc);
        return;
      }
      if (t.matches('[data-gb-mid-in]')) {
        const sid = sidKey(t.dataset.gbMidIn);
        const raw = t.value.trim();
        if (raw === '') delete gb.midtermRaw[sid];
        else {
          const n = Number(raw);
          if (Number.isFinite(n) && n >= 0 && n <= 100) gb.midtermRaw[sid] = Math.round(n * 10) / 10;
        }
        patchDerivedCells();
        persist(false);
        return;
      }
      if (t.matches('[data-gb-fin-in]')) {
        const sid = sidKey(t.dataset.gbFinIn);
        const raw = t.value.trim();
        if (raw === '') delete gb.finalRaw[sid];
        else {
          const n = Number(raw);
          if (Number.isFinite(n) && n >= 0 && n <= 100) gb.finalRaw[sid] = Math.round(n * 10) / 10;
        }
        patchDerivedCells();
        persist(false);
        return;
      }
      if (t.matches('[data-gb-w="regularPct-range"]')) {
        const v = clamp(Math.round(Number(t.value) || 0), 0, 100);
        gb.weights.regularPct = v;
        const numIn = gradeRoot.querySelector('[data-gb-w="regularPct"]');
        if (numIn) numIn.value = String(v);
        const peer = gradeRoot.querySelector('[data-gb-w-fin]');
        if (peer) peer.textContent = `${100 - v}%`;
        patchDerivedCells();
        persist(false);
      }
    });

    gradeRoot.addEventListener('change', async (e) => {
      const t = e.target;
      if (t.matches('[data-gb-sort]')) {
        sortBy = t.value;
        renderGradePanel();
        return;
      }
      if (t.matches('[data-gb-w]')) {
        const field = t.dataset.gbW;
        if (field === 'regularPct' || field === 'regularPct-range') {
          gb.weights.regularPct = clamp(Math.round(Number(t.value) || 0), 0, 100);
        } else if (field === 'realmInRegularPct') {
          gb.weights.realmInRegularPct = clamp(Math.round(Number(t.value) || 0), 0, 100);
        } else if (field === 'midtermInRegularPct') {
          gb.weights.realmInRegularPct = 100 - clamp(Math.round(Number(t.value) || 0), 0, 100);
        } else if (field === 'realmLabel') {
          gb.weights.realmLabel = t.value.trim().slice(0, 20) || '修为平时分';
        } else if (field === 'midtermLabel') {
          gb.weights.midtermLabel = t.value.trim().slice(0, 20) || '期中考试成绩';
        } else if (field === 'roundMode') {
          gb.weights.roundMode = t.value === 'dec1' ? 'dec1' : 'int';
        }
        persist(false);
        renderGradePanel();
        return;
      }
      if (t.matches('[data-gb-mid-enable]')) {
        gb.midtermScale.enabled = Boolean(t.checked);
        persist(false);
        renderGradePanel();
        return;
      }
      if (t.matches('[data-gb-scale-mode]')) {
        const sc = t.dataset.gbScaleMode === 'realm' ? gb.realmScale : gb.midtermScale;
        sc.mode = t.value === 'fixed' ? 'fixed' : 'linear';
        persist(false);
        renderGradePanel();
        return;
      }
      if (t.matches('[data-gb-zero]')) {
        const sc = t.dataset.gbZero === 'realm' ? gb.realmScale : gb.midtermScale;
        sc.zeroScore = clamp(Number(t.value) || 0, 0, 100);
        persist(false);
        renderGradePanel();
        return;
      }
      if (t.matches('[data-tier-field]')) {
        const tr = t.closest('tr[data-tier-row]');
        const table = t.closest('[data-tier-table]');
        if (!tr || !table) return;
        const sc = table.dataset.tierTable === 'realm' ? gb.realmScale : gb.midtermScale;
        const idx = Number(tr.dataset.tierRow);
        const tier = sc.tiers[idx];
        if (!tier) return;
        const field = t.dataset.tierField;
        if (field === 'name') tier.name = t.value.trim().slice(0, 16) || `第${idx + 1}档`;
        else if (field === 'share') tier.share = clamp(Math.round((Number(t.value) || 0) * 10) / 10, 0, 100);
        else if (field === 'max') {
          tier.max = clamp(Math.round((Number(t.value) || 0) * 10) / 10, 0, 100);
          if (tier.min > tier.max) tier.min = tier.max;
        } else if (field === 'min') {
          tier.min = clamp(Math.round((Number(t.value) || 0) * 10) / 10, 0, tier.max);
        }
        sc.preset = 'custom';
        persist(false);
        renderGradePanel();
        return;
      }
      if (t.matches('[data-gb-file]')) {
        const file = t.files && t.files[0];
        const kind = t.dataset.gbFile || 'midterm';
        t.value = '';
        if (!file) return;
        try {
          const rows = /\.csv$/i.test(file.name)
            ? await host.readCsv(file)
            : await host.readXlsx(await file.arrayBuffer());
          openPasteDialog(kind, rows, file.name);
        } catch (err) {
          await host.alert({ eyebrow: '导入成绩失败', title: `无法识别 ${file.name}`, message: String((err && err.message) || err) + '（请上传 .xlsx 或 .csv 文件）', tone: 'warn', icon: 'warn' });
        }
      }
    });

    // Enter 键自动跳至下一行同类输入框（类 Excel 连续录分体验）
    gradeRoot.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      const inp = e.target;
      const attr = inp.hasAttribute('data-gb-mid-in') ? 'data-gb-mid-in'
        : inp.hasAttribute('data-gb-fin-in') ? 'data-gb-fin-in' : '';
      if (!attr) return;
      e.preventDefault();
      const all = Array.from(gradeRoot.querySelectorAll(`input[${attr}]`));
      const next = all[all.indexOf(inp) + 1];
      if (next) { next.focus(); next.select(); }
    });

    // ---------------- 批量粘贴 / 导入预览弹窗 ----------------
    function openPasteDialog(target, preMatrix, sourceName) {
      if (!pasteDialog) return;
      pasteTarget = target === 'final' ? 'final' : 'midterm';
      const titleEl = pasteDialog.querySelector('[data-gb-paste-title]');
      const area = pasteDialog.querySelector('[data-gb-paste-text]');
      const sel = pasteDialog.querySelector('[data-gb-paste-target]');
      if (titleEl) titleEl.textContent = sourceName ? `导入成绩预览 · ${sourceName}` : '批量粘贴成绩（支持直接从 Excel / WPS 复制）';
      if (sel) sel.value = pasteTarget;
      if (area) {
        area.value = preMatrix ? preMatrix.map((r) => r.join('\t')).join('\n') : '';
      }
      updatePastePreview(preMatrix || null);
      if (!pasteDialog.open) {
        if (typeof pasteDialog.showModal === 'function') pasteDialog.showModal();
        else pasteDialog.setAttribute('open', '');
      }
      if (area && !preMatrix) area.focus();
    }

    function updatePastePreview(matrixOverride) {
      if (!pasteDialog) return;
      const area = pasteDialog.querySelector('[data-gb-paste-text]');
      const box = pasteDialog.querySelector('[data-gb-paste-preview]');
      const okBtn = pasteDialog.querySelector('[data-gb-paste-apply]');
      const matrix = matrixOverride || String((area && area.value) || '').split(/\r?\n/).map((line) => line.split(/\t|[,，]/));
      const roster = rosterStudents();
      const res = parseBatchScores(matrix, roster);
      pendingPaste = res;
      if (okBtn) okBtn.disabled = !res.matched.length;
      if (!box) return;
      if (!res.matched.length && !res.invalid.length && !res.unmatched.length) {
        box.innerHTML = '<p class="tw-hint">提示：可直接粘贴「学号 + 成绩」两列、含表头的整张表，或按点名册顺序复制的一列成绩。</p>';
        return;
      }
      const modeTip = res.mode === 'order' ? '按点名册顺序逐行匹配' : '按学号 / 姓名智能匹配';
      box.innerHTML = `<p class="tw-gb-pstat">已识别 <b>${res.matched.length}</b> 位同学成绩（${modeTip}）`
        + `${res.invalid.length ? ` · <span class="is-warn">${res.invalid.length} 处数值异常</span>` : ''}`
        + `${res.unmatched.length ? ` · <span class="is-warn">${res.unmatched.length} 行未匹配</span>` : ''}。</p>`
        + (res.matched.length ? `<table class="tw-table compact"><thead><tr><th>#</th><th>学号</th><th>姓名</th><th>识别分值</th></tr></thead><tbody>
          ${res.matched.slice(0, 6).map((m) => `<tr><td>${m.no}</td><td>${esc(m.sid)}</td><td>${esc(m.name)}</td><td><b>${m.score == null ? '清空' : m.score}</b></td></tr>`).join('')}
          ${res.matched.length > 6 ? `<tr><td colspan="4" class="empty">……其余 ${res.matched.length - 6} 位同学</td></tr>` : ''}</tbody></table>` : '')
        + (res.invalid.length || res.unmatched.length ? `<p class="tw-gb-perr">${esc([...res.invalid, ...res.unmatched].slice(0, 4).join('；'))}</p>` : '');
    }

    if (pasteDialog) {
      pasteDialog.addEventListener('input', (e) => {
        if (e.target.matches('[data-gb-paste-text]')) updatePastePreview(null);
      });
      pasteDialog.addEventListener('change', (e) => {
        if (e.target.matches('[data-gb-paste-target]')) pasteTarget = e.target.value === 'final' ? 'final' : 'midterm';
      });
      pasteDialog.addEventListener('click', async (e) => {
        if (e.target.closest('[data-gb-paste-close]')) {
          if (typeof pasteDialog.close === 'function') pasteDialog.close();
          else pasteDialog.removeAttribute('open');
          return;
        }
        if (e.target.closest('[data-gb-paste-apply]')) {
          if (!pendingPaste || !pendingPaste.matched.length) return;
          const map = pasteTarget === 'final' ? gb.finalRaw : gb.midtermRaw;
          pendingPaste.matched.forEach((m) => {
            if (m.score == null) delete map[m.sid];
            else map[m.sid] = m.score;
          });
          if (typeof pasteDialog.close === 'function') pasteDialog.close();
          else pasteDialog.removeAttribute('open');
          await persist(true);
          renderGradePanel();
        }
      });
    }

    // ---------------- 一键导出成绩（Excel 多表 + CSV，精确对齐教务系统截图） ----------------
    function buildExportData() {
      const students = rosterStudents();
      const calc = computeGradebook(students, gb);
      const w = gb.weights;
      const wFin = 100 - w.regularPct;
      const wMid = 100 - w.realmInRegularPct;
      const fs = getFreezeState();
      const className = (host.getKlass() && host.getKlass().name) || '本班';

      // Sheet 1：教务系统录入表（按点名册顺序，一比一对应教务系统截图的分项与过程成绩）
      const registrarHead = [
        '序号',
        '学号',
        '姓名',
        '行政班',
        `过程成绩1：${w.realmLabel}（占平时${w.realmInRegularPct}%）`,
        `过程成绩2：${w.midtermLabel}（占平时${wMid}%）`,
        `平时成绩（占总评${w.regularPct}%）`,
        `期末成绩（占总评${wFin}%）`,
        '总评成绩（百分制）',
      ];
      const registrarRows = [
        registrarHead,
        ...calc.rows.map((r) => [
          r.rosterNo,
          r.sid,
          r.name,
          r.className,
          r.realmScore,
          r.midtermScore,
          r.regularScore,
          r.finalScore == null ? '' : r.finalScore,
          r.totalScore == null ? '' : r.totalScore,
        ]),
      ];

      // Sheet 2：赋分核算明细表（完整留档）
      const detailHead = [
        '序号', '学号', '姓名', '行政班', '境界',
        '原始修为值', '修为排名', '修为前%', '修为档位', `${w.realmLabel}（赋分）`,
        '期中原始分', '期中排名', '期中前%', '期中档位', `${w.midtermLabel}（最终）`,
        '平时成绩', '平时是否优秀（≥90）', '期末成绩', '总评成绩', '总评等级',
      ];
      const detailRows = [
        detailHead,
        ...calc.rows.map((r) => [
          r.rosterNo, r.sid, r.name, r.className, r.realmTitle,
          r.realmPoints, r.realmRank || '', r.realmTopPct ? `${Math.max(1, Math.round(r.realmTopPct))}%` : '', r.realmTierName, r.realmScore,
          r.midtermRaw == null ? '' : r.midtermRaw, r.midtermRank || '', r.midtermTopPct ? `${Math.max(1, Math.round(r.midtermTopPct))}%` : '', r.midtermTierName, r.midtermScore,
          r.regularScore, r.isExcellent ? '是' : '否',
          r.finalScore == null ? '' : r.finalScore,
          r.totalScore == null ? '' : r.totalScore,
          r.totalLevel,
        ]),
      ];

      // Sheet 3：赋分规则与分布统计
      const b = calc.regular.buckets;
      const pctOf = (cnt) => (calc.n ? `${((cnt / calc.n) * 100).toFixed(1)}%` : '0.0%');
      const summaryRows = [
        ['项目', '说明 / 数值', '备注'],
        ['课程与班级', `${host.course.title} · ${className}`, `导出时间：${fmtBj(Date.now())}`],
        ['修为封榜状态', fs.effective ? `已封榜（截止 ${fmtBj(fs.cutoffIso)}）` : fs.scheduled ? `定时封榜（${fmtBj(fs.cutoffIso)}）` : '未封榜（按当前实时修为）', fs.settledAt ? `结算时间：${fmtBj(fs.settledAt)}` : ''],
        ['总评计算规则', `百分制：平时成绩 ${w.regularPct}% + 期末成绩 ${wFin}%`, w.roundMode === 'int' ? '四舍五入取整' : '保留 1 位小数'],
        ['平时成绩构成', `${w.realmLabel} ${w.realmInRegularPct}% + ${w.midtermLabel} ${wMid}%`, '对应教务系统两项过程成绩'],
        ['点名册人数', calc.n, `期中已录 ${calc.midterm.entered} 人；期末已录 ${calc.final.entered} 人`],
        ['平时成绩均分', calc.regular.avg == null ? '—' : calc.regular.avg, `最高 ${calc.regular.max ?? '—'} / 最低 ${calc.regular.min ?? '—'}`],
        ['平时成绩优秀率（≥90 分）', `${calc.regular.excellentCount} 人（${pctText(calc.regular.excellentRate)}）`, calc.regular.overCap ? '⚠ 超出 60% 上限' : '✓ 符合 ≤ 60% 要求'],
        ['平时 90–100 分', `${b[0]} 人`, pctOf(b[0])],
        ['平时 80–89 分', `${b[1]} 人`, pctOf(b[1])],
        ['平时 70–79 分', `${b[2]} 人`, pctOf(b[2])],
        ['平时 60–69 分', `${b[3]} 人`, pctOf(b[3])],
        ['平时 60 分以下', `${b[4]} 人`, pctOf(b[4])],
        ['', '', ''],
        ['修为赋分各档规则', `模式：${gb.realmScale.mode === 'linear' ? '档内线性插值' : '档内固定分'}`, `0 修为计 ${gb.realmScale.zeroScore} 分`],
        ...gb.realmScale.tiers.map((t, i) => [t.name, `占比 ${t.share}% · ${t.min}–${t.max} 分`, `实际落入 ${calc.realmScaleMeta.bands[i] ? calc.realmScaleMeta.bands[i].count : 0} 人`]),
        ['', '', ''],
        ['期中赋分各档规则', gb.midtermScale.enabled ? `赋分制（${gb.midtermScale.mode === 'linear' ? '档内线性插值' : '档内固定分'}）` : '关闭赋分（直接使用原始分）', '未录/缺考计 0 分'],
        ...(gb.midtermScale.enabled ? gb.midtermScale.tiers.map((t, i) => [t.name, `占比 ${t.share}% · ${t.min}–${t.max} 分`, `实际落入 ${calc.midtermScaleMeta.bands[i] ? calc.midtermScaleMeta.bands[i].count : 0} 人`]) : []),
      ];

      return { registrarRows, detailRows, summaryRows, className };
    }

    function exportGrades(kind) {
      const data = buildExportData();
      const stamp = window.ClassLive.today();
      const base = `${host.course.title}_${host.safeName(data.className)}_成绩汇总_${stamp}`;
      if (kind === 'xlsx' && window.ClassLive && window.ClassLive.office && window.ClassLive.office.xlsxBook) {
        const blob = window.ClassLive.office.xlsxBook([
          { name: '教务系统录入表', rows: data.registrarRows, widths: [7, 16, 12, 16, 26, 26, 20, 20, 20] },
          { name: '赋分核算明细表', rows: data.detailRows, widths: [7, 16, 12, 16, 12, 12, 10, 10, 12, 16, 12, 10, 10, 12, 16, 12, 16, 12, 12, 10] },
          { name: '规则与分布统计', rows: data.summaryRows, widths: [24, 38, 34] },
        ]);
        window.ClassLive.office.save(blob, `${base}.xlsx`);
        return;
      }
      host.download(`${base}_教务录入表.csv`, host.csv(data.registrarRows));
    }

    // ---------------- 成绩分析板块（对齐教务系统考试分析表 + 虚化默认文稿 Tab 转真） ----------------
    let currentAnalysisDrafts = { ...CLASSIC_DRAFTS };
    let analysisToastText = '';

    function syncTextareaHeight(ta) {
      if (!ta) return;
      const editor = ta.closest('.tw-ga-editor');
      const ghost = editor ? editor.querySelector('.tw-ga-ghost') : null;
      const ghostH = ghost ? ghost.scrollHeight : 0;
      ta.style.height = 'auto';
      ta.style.height = `${Math.max(108, ghostH + 4, ta.scrollHeight)}px`;
    }

    function updateAnalysisFieldState(key, flash) {
      if (!analysisRoot) return;
      const field = analysisRoot.querySelector(`[data-ga-field="${key}"]`);
      if (!field) return;
      const realVal = String((gb.analysis && gb.analysis.texts && gb.analysis.texts[key]) || '');
      const isGhost = realVal.trim() === '';
      field.classList.toggle('is-ghost', isGhost);
      field.classList.toggle('is-real', !isGhost);
      if (flash) {
        field.classList.remove('is-flash');
        void field.offsetWidth;
        field.classList.add('is-flash');
      }
      const badge = field.querySelector('[data-ga-state-badge]');
      if (badge) {
        badge.innerHTML = isGhost
          ? '<button type="button" class="tw-ga-tabhint" data-ga-accept="' + key + '" title="聚焦输入框按 Tab 键，或直接点这里一键转为真实文字">虚化默认文稿 · 按 <kbd>Tab</kbd> 转为真实文字</button>'
          : '<span class="tw-ga-realbadge">✓ 已转为真实文字</span><button type="button" class="tw-ga-mini" data-ga-copy-one="' + key + '">复制</button><button type="button" class="tw-ga-mini is-reset" data-ga-reset-one="' + key + '">恢复虚化</button>';
      }
      const ta = field.querySelector('textarea');
      syncTextareaHeight(ta);
    }

    function renderAnalysisPanel() {
      if (!analysisRoot) return;
      loadForCurrentClass();
      const students = rosterStudents();
      const calc = computeGradebook(students, gb);
      const a = gb.analysis;
      const stats = computeAnalysisStats(calc, a.scope);
      const drafts = generateAnalysisDrafts(stats, {
        style: a.style,
        courseTitle: host.course.title,
      });
      currentAnalysisDrafts = drafts;

      const w = gb.weights;
      const wFin = 100 - w.regularPct;
      const wMid = 100 - w.realmInRegularPct;
      const pct2 = (v) => `${(Math.round(v * 100) / 100).toFixed(2)}%`;
      const realCount = ANALYSIS_SECTIONS.filter((s) => String(a.texts[s.key] || '').trim() !== '').length;

      analysisRoot.innerHTML = `
        <section class="tw-gb-card tw-ga-ctrl">
          <div class="tw-ga-ctrl-row">
            <div class="tw-ga-ctrl-left">
              <h4>成绩分析报告<small>一键生成教务系统同款考试成绩统计与 1–4 项分析文稿</small></h4>
              <div class="tw-ga-pills" role="group" aria-label="统计口径">
                <button type="button" class="tw-gb-chip${stats.scope === 'total' ? ' is-on' : ''}" data-ga-scope="total"${!stats.hasFinal ? ' title="录入期末成绩后自动计算总评"' : ''}>总评成绩${stats.hasFinal ? '' : '（待录期末）'}</button>
                <button type="button" class="tw-gb-chip${stats.scope === 'final' ? ' is-on' : ''}" data-ga-scope="final"${!stats.hasFinal ? ' title="录入期末成绩后可统计期末卷面"' : ''}>期末考试成绩</button>
                <button type="button" class="tw-gb-chip${stats.scope === 'regular' ? ' is-on' : ''}" data-ga-scope="regular">平时成绩</button>
              </div>
              <div class="tw-ga-pills" role="group" aria-label="默认分析风格">
                <button type="button" class="tw-gb-chip${a.style === 'smart' ? ' is-on' : ''}" data-ga-style="smart">✨ 结合本次成绩生成</button>
                <button type="button" class="tw-gb-chip${a.style === 'classic' ? ' is-on' : ''}" data-ga-style="classic">简洁通用范文（同截图）</button>
              </div>
            </div>
            <div class="tw-ga-ctrl-ops">
              <button type="button" class="tw-secondary" data-ga-regen title="按当前最新成绩重新生成 1–4 项默认分析文稿">↻ 一键按成绩生成</button>
              <button type="button" class="tw-primary" data-ga-accept-all>${realCount === 4 ? '✓ 4 项均已转为真实文字' : `↵ 全部转为真实文字（余 ${4 - realCount} 项）`}</button>
              <button type="button" class="tw-secondary" data-ga-copy-all>复制 1–4 项文本</button>
              <button type="button" class="tw-secondary" data-ga-export-docx>⬇ 导出成绩分析（Word）</button>
            </div>
          </div>
          <p class="tw-ga-tip">下方 1–4 项默认展示<strong>虚化的智能建议文稿</strong>：点击任意输入框后按键盘 <kbd>Tab</kbd> 键（或点右上角标签），即可<strong>一键转化为真实文字</strong>并自由修改；已转真的段落再按 <kbd>Tab</kbd> 会顺次跳到下一项。${analysisToastText ? `<span class="tw-ga-toast" data-ga-toast>${esc(analysisToastText)}</span>` : '<span class="tw-ga-toast" data-ga-toast></span>'}</p>
        </section>

        <section class="tw-gb-card tw-ga-sheet-card">
          ${!stats.actualCount ? `<div class="tw-ga-empty-warn">当前所选口径「${esc(stats.scopeLabel)}」暂无已录入成绩。请先在「成绩赋分与导出」录入期末成绩，或切换到「平时成绩」立即生成分析。</div>` : ''}
          <div class="tw-scroll">
            <table class="tw-ga-sheet">
              <tbody>
                <tr>
                  <th class="tw-ga-th-side">成绩构成</th>
                  <td colspan="5" class="tw-ga-td-left">平时成绩：<b>${w.regularPct}%</b>，百分制（${esc(w.realmLabel)} ${w.realmInRegularPct}% + ${esc(w.midtermLabel)} ${wMid}%）；期末成绩：<b>${wFin}%</b>，百分制</td>
                </tr>
                <tr>
                  <th colspan="6" class="tw-ga-th-banner">考试成绩统计（${esc(stats.scopeLabel)}）</th>
                </tr>
                <tr class="tw-ga-tr-sub">
                  <th class="tw-ga-th-side">分数段</th>
                  <th>[90, 100]</th>
                  <th>[80, 90)</th>
                  <th>[70, 80)</th>
                  <th>[60, 70)</th>
                  <th>[0, 60)</th>
                </tr>
                <tr>
                  <th class="tw-ga-th-side">人数</th>
                  ${stats.buckets.map((cnt) => `<td class="tw-ga-td-num">${cnt}</td>`).join('')}
                </tr>
                <tr>
                  <th class="tw-ga-th-side">百分比</th>
                  ${stats.pcts.map((p) => `<td class="tw-ga-td-num">${pct2(p)}</td>`).join('')}
                </tr>
                <tr>
                  <th class="tw-ga-th-side">${esc(stats.sitLabel)}</th>
                  <td colspan="5" class="tw-ga-td-left tw-ga-sit">
                    <span>应考人数：<b>${stats.expectedCount}</b></span>
                    <span>实考人数：<b>${stats.actualCount}</b>${stats.absentCount ? `<small>（未录/缺考 ${stats.absentCount}）</small>` : ''}</span>
                    <span>平均分：<b>${stats.avg == null ? '—' : stats.avg}</b></span>
                    <span>最高得分数：<b>${stats.max == null ? '—' : stats.max}</b></span>
                    <span>最低得分数：<b>${stats.min == null ? '—' : stats.min}</b></span>
                    <span>及格率：<b>${stats.actualCount ? pct2(stats.passRate) : '—'}</b></span>
                    <span>标准差：<b>${stats.actualCount ? stats.std : '—'}</b></span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="tw-ga-sections">
            ${ANALYSIS_SECTIONS.map((sec) => {
              const realVal = String(a.texts[sec.key] || '');
              const isGhost = realVal.trim() === '';
              return `<div class="tw-ga-field ${isGhost ? 'is-ghost' : 'is-real'}" data-ga-field="${sec.key}">
                <div class="tw-ga-fhead">
                  <label for="ga-ta-${sec.key}">${esc(sec.title)}</label>
                  <div class="tw-ga-fops" data-ga-state-badge>
                    ${isGhost
                      ? `<button type="button" class="tw-ga-tabhint" data-ga-accept="${sec.key}" title="聚焦输入框按 Tab 键，或直接点这里一键转为真实文字">虚化默认文稿 · 按 <kbd>Tab</kbd> 转为真实文字</button>`
                      : `<span class="tw-ga-realbadge">✓ 已转为真实文字</span><button type="button" class="tw-ga-mini" data-ga-copy-one="${sec.key}">复制</button><button type="button" class="tw-ga-mini is-reset" data-ga-reset-one="${sec.key}">恢复虚化</button>`}
                  </div>
                </div>
                <div class="tw-ga-editor">
                  <div class="tw-ga-ghost" aria-hidden="true">${esc(drafts[sec.key])}</div>
                  <textarea id="ga-ta-${sec.key}" class="tw-ga-ta" data-ga-ta="${sec.key}" rows="4" aria-label="${esc(sec.title)}">${esc(realVal)}</textarea>
                </div>
              </div>`;
            }).join('')}
          </div>
        </section>`;

      analysisRoot.querySelectorAll('textarea[data-ga-ta]').forEach(syncTextareaHeight);
    }

    function flashAnalysisToast(msg) {
      analysisToastText = msg;
      const el = analysisRoot && analysisRoot.querySelector('[data-ga-toast]');
      if (el) el.textContent = msg;
      setTimeout(() => {
        if (analysisToastText === msg) {
          analysisToastText = '';
          const cur = analysisRoot && analysisRoot.querySelector('[data-ga-toast]');
          if (cur) cur.textContent = '';
        }
      }, 3600);
    }

    function acceptGhostSection(key, focusAfter) {
      if (!currentAnalysisDrafts[key]) return false;
      gb.analysis.texts[key] = currentAnalysisDrafts[key];
      const ta = analysisRoot && analysisRoot.querySelector(`textarea[data-ga-ta="${key}"]`);
      if (ta) {
        ta.value = gb.analysis.texts[key];
        if (focusAfter) {
          ta.focus();
          ta.setSelectionRange(ta.value.length, ta.value.length);
        }
      }
      updateAnalysisFieldState(key, true);
      const acceptAllBtn = analysisRoot && analysisRoot.querySelector('[data-ga-accept-all]');
      if (acceptAllBtn) {
        const realCount = ANALYSIS_SECTIONS.filter((s) => String(gb.analysis.texts[s.key] || '').trim() !== '').length;
        acceptAllBtn.textContent = realCount === 4 ? '✓ 4 项均已转为真实文字' : `↵ 全部转为真实文字（余 ${4 - realCount} 项）`;
      }
      persist(false);
      return true;
    }

    async function copyTextSafe(text) {
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(text);
          return true;
        }
      } catch (e) { /* 回退 execCommand */ }
      const tmp = document.createElement('textarea');
      tmp.value = text;
      tmp.style.position = 'fixed';
      tmp.style.opacity = '0';
      document.body.appendChild(tmp);
      tmp.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      tmp.remove();
      return ok;
    }

    function exportAnalysisDocx() {
      const office = window.ClassLive && window.ClassLive.office;
      if (!office || !office.docx) return;
      const students = rosterStudents();
      const calc = computeGradebook(students, gb);
      const stats = computeAnalysisStats(calc, gb.analysis.scope);
      const drafts = generateAnalysisDrafts(stats, { style: gb.analysis.style, courseTitle: host.course.title });
      const w = gb.weights;
      const wFin = 100 - w.regularPct;
      const wMid = 100 - w.realmInRegularPct;
      const pct2 = (v) => `${(Math.round(v * 100) / 100).toFixed(2)}%`;
      const className = (host.getKlass() && host.getKlass().name) || '本班';

      const blocks = [
        office.para(`${host.course.title} 考试成绩分析表`, 'title'),
        office.para(`教学班：${className}　　统计口径：${stats.scopeLabel}　　生成日期：${window.ClassLive.today()}`, 'subtitle'),
        office.para(`成绩构成：平时成绩 ${w.regularPct}%（百分制，其中${w.realmLabel} ${w.realmInRegularPct}%、${w.midtermLabel} ${wMid}%）；期末成绩 ${wFin}%（百分制）。`, 'plain'),
        office.para(`${stats.sitLabel}：应考人数 ${stats.expectedCount} 人，实考人数 ${stats.actualCount} 人，平均分 ${stats.avg ?? '—'} 分，最高得分数 ${stats.max ?? '—'} 分，最低得分数 ${stats.min ?? '—'} 分，及格率 ${stats.actualCount ? pct2(stats.passRate) : '—'}，标准差 ${stats.actualCount ? stats.std : '—'}。`, 'plain'),
        office.table([
          ['分数段', '[90, 100]', '[80, 90)', '[70, 80)', '[60, 70)', '[0, 60)'],
          ['人数', ...stats.buckets.map(String)],
          ['百分比', ...stats.pcts.map(pct2)],
        ], [1526, 1500, 1500, 1500, 1500, 1500], { head: true }),
      ];

      ANALYSIS_SECTIONS.forEach((sec) => {
        const txt = String(gb.analysis.texts[sec.key] || '').trim() || drafts[sec.key];
        blocks.push(office.para(sec.title, 'h'));
        txt.split(/\n+/).filter(Boolean).forEach((p) => blocks.push(office.para(p.trim(), 'body')));
      });

      const blob = office.docx(blocks);
      office.save(blob, `${host.course.title}_${host.safeName(className)}_考试成绩分析_${window.ClassLive.today()}.docx`);
    }

    if (analysisRoot) {
      analysisRoot.addEventListener('keydown', (e) => {
        if (e.key !== 'Tab' || e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) return;
        const ta = e.target.closest('textarea[data-ga-ta]');
        if (!ta) return;
        const key = ta.dataset.gaTa;
        // 核心交互：仅当该项仍处于“虚化默认文稿”（空值）时，按 Tab 一键转为真实文字；已是真实文字时正常切换焦点
        if (ta.value.trim() === '') {
          e.preventDefault();
          acceptGhostSection(key, true);
          flashAnalysisToast(`已将第 ${ANALYSIS_SECTIONS.findIndex((s) => s.key === key) + 1} 项转为真实文字，可直接编辑。`);
        }
      });

      analysisRoot.addEventListener('input', (e) => {
        const ta = e.target.closest('textarea[data-ga-ta]');
        if (!ta) return;
        const key = ta.dataset.gaTa;
        gb.analysis.texts[key] = ta.value;
        updateAnalysisFieldState(key, false);
        persist(false);
      });

      analysisRoot.addEventListener('click', async (e) => {
        const scopeBtn = e.target.closest('[data-ga-scope]');
        if (scopeBtn) {
          gb.analysis.scope = scopeBtn.dataset.gaScope;
          persist(false);
          renderAnalysisPanel();
          return;
        }
        const styleBtn = e.target.closest('[data-ga-style]');
        if (styleBtn) {
          gb.analysis.style = styleBtn.dataset.gaStyle === 'classic' ? 'classic' : 'smart';
          persist(false);
          renderAnalysisPanel();
          return;
        }
        const acceptBtn = e.target.closest('[data-ga-accept]');
        if (acceptBtn) {
          const key = acceptBtn.dataset.gaAccept;
          acceptGhostSection(key, true);
          flashAnalysisToast(`已将第 ${ANALYSIS_SECTIONS.findIndex((s) => s.key === key) + 1} 项转为真实文字。`);
          return;
        }
        if (e.target.closest('[data-ga-accept-all]')) {
          let n = 0;
          ANALYSIS_SECTIONS.forEach((sec) => {
            if (String(gb.analysis.texts[sec.key] || '').trim() === '') {
              gb.analysis.texts[sec.key] = currentAnalysisDrafts[sec.key];
              n += 1;
            }
          });
          await persist(true);
          renderAnalysisPanel();
          flashAnalysisToast(n ? `已一键将全部 ${n} 项虚化文稿转为真实文字。` : '全部 4 项均已是真实文字。');
          return;
        }
        if (e.target.closest('[data-ga-regen]')) {
          const hasReal = ANALYSIS_SECTIONS.some((sec) => String(gb.analysis.texts[sec.key] || '').trim() !== '');
          if (hasReal) {
            const ok = await host.confirm({
              eyebrow: '一键按当前成绩重新生成',
              title: '将 1–4 项重置为根据最新成绩生成的虚化默认文稿？',
              tone: 'teal',
              icon: 'undo',
              message: '确认后将清空已手动转真的内容，按最新成绩重新生成 4 段虚化文稿（再按 Tab 即可一键转为真实文字）。点“取消”则仅刷新尚未转真的虚化段落。',
              cancelText: '仅刷新虚化项',
              okText: '全部按最新成绩重置',
            });
            if (ok) gb.analysis.texts = { content: '', answer: '', teaching: '', exam: '' };
          }
          await persist(true);
          renderAnalysisPanel();
          flashAnalysisToast('已根据当前成绩更新分析内容。');
          return;
        }
        const resetOne = e.target.closest('[data-ga-reset-one]');
        if (resetOne) {
          const key = resetOne.dataset.gaResetOne;
          gb.analysis.texts[key] = '';
          const ta = analysisRoot.querySelector(`textarea[data-ga-ta="${key}"]`);
          if (ta) ta.value = '';
          updateAnalysisFieldState(key, false);
          persist(false);
          flashAnalysisToast('已恢复为虚化默认文稿，按 Tab 可重新转真。');
          return;
        }
        const copyOne = e.target.closest('[data-ga-copy-one]');
        if (copyOne) {
          const key = copyOne.dataset.gaCopyOne;
          const txt = String(gb.analysis.texts[key] || '').trim() || currentAnalysisDrafts[key];
          const ok = await copyTextSafe(txt);
          flashAnalysisToast(ok ? '已复制该段内容，可直接粘贴至教务系统。' : '复制失败，请手动选中复制。');
          return;
        }
        if (e.target.closest('[data-ga-copy-all]')) {
          const joined = ANALYSIS_SECTIONS.map((sec) => {
            const body = String(gb.analysis.texts[sec.key] || '').trim() || currentAnalysisDrafts[sec.key];
            return `${sec.title}\n${body}`;
          }).join('\n\n');
          const ok = await copyTextSafe(joined);
          flashAnalysisToast(ok ? '已复制全部 4 项分析内容（可直接粘贴到教务系统）。' : '复制失败，请手动选中复制。');
          return;
        }
        if (e.target.closest('[data-ga-export-docx]')) {
          exportAnalysisDocx();
          flashAnalysisToast('已导出考试成绩分析表（Word 文档）。');
        }
      });
    }

    // ---------------- 公开给 live-teacher.js 调用的接口 ----------------
    return {
      onClassChange() {
        lastLoadedClassId = '';
        loadForCurrentClass();
        renderFreezeBar();
        updateSubtabBadge();
        if (activeSub === 'grade') renderGradePanel();
        if (activeSub === 'analysis') renderAnalysisPanel();
      },
      onRealmUpdated() {
        loadForCurrentClass();
        renderFreezeBar();
        updateSubtabBadge();
        if (activeSub === 'grade') renderGradePanel();
        if (activeSub === 'analysis') renderAnalysisPanel();
      },
      getFreezeState,
      checkScheduledFreeze,
      setSubTab,
      buildExportData,
      getGradebook: () => gb,
    };
  }

  window.ClassLiveGradebook = {
    mount,
    PRESETS,
    defaultGradebook,
    normalizeGradebook,
    scaleSeries,
    computeGradebook,
    calibrateToCap,
    parseBatchScores,
    computeAnalysisStats,
    generateAnalysisDrafts,
    fmtBj,
  };
})();
