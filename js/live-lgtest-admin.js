/* 教师工作台「修为境界 → 灵根测试」管理、数据可视化与心理健康关怀看板（2026-12-27 阶段 439）
 * 仅挂载于具备修为境界的本科课程（《习近平经济思想概论》《政治经济学》）：
 *   1. 按班一键开启／关闭首课「灵根测试」（默认关闭，新学期新班按需开启）；
 *   2. 4 张 KPI 指标卡 + 4 幅原生高清 SVG 可视化图表（灵根五品分布、基础×心境四象限散点、四大宗门实力与分院均衡对比、性格色彩四脉环形图）；
 *   3. 「需特殊关照学生」置顶关怀卡（🔴重点关照 / 🟡建议留意，可记录私密跟进状态与教师备忘，严格仅教师可见）+ 一键「投屏脱敏」保护；
 *   4. 全班逐生明细检索、详情展开、重测重置、一键导出多工作表 Excel 分析表。
 */
(function () {
  'use strict';
  if (window.ClassLiveLinggenAdmin) return;

  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const sidKey = (v) => String(v == null ? '' : v).trim().toUpperCase();

  const TIERS = [
    { tier: 0, name: '伪灵根',     short: '伪灵根', range: '0-39',   color: '#8a725c', bg: '#f6efe8', effort: '★★★★★ 高度投入' },
    { tier: 1, name: '下品三灵根', short: '下品',   range: '40-59',  color: '#a36b28', bg: '#fbf2e4', effort: '★★★★☆ 稳步加力' },
    { tier: 2, name: '中品双灵根', short: '中品',   range: '60-74',  color: '#1e7858', bg: '#eaf6f0', effort: '★★★☆☆ 保持节奏' },
    { tier: 3, name: '上品单灵根', short: '上品',   range: '75-89',  color: '#4b3f9e', bg: '#efedfb', effort: '★★☆☆☆ 精进思辨' },
    { tier: 4, name: '天灵根',     short: '天灵根', range: '90-100', color: '#b47b12', bg: '#fdf6df', effort: '★★☆☆☆ 戒骄戒躁' },
  ];

  const COLORS = {
    red:    { key: 'red',    name: '笃行红脉', sect: 'fengxia', color: '#b8462a', soft: '#fbeee9' },
    blue:   { key: 'blue',   name: '明察蓝脉', sect: 'xuanyue', color: '#4b3f9e', soft: '#eeecfa' },
    green:  { key: 'green',  name: '润物绿脉', sect: 'lingxi',  color: '#1f7a4c', soft: '#e9f6ef' },
    yellow: { key: 'yellow', name: '破局黄脉', sect: 'xinglan', color: '#1d5f9a', soft: '#e8f1fa' },
  };

  const SECTS = [
    { key: 'fengxia', name: '枫霞谷', mark: '枫', color: '#b8462a', soft: '#fbeee9' },
    { key: 'xuanyue', name: '玄月宗', mark: '月', color: '#4b3f9e', soft: '#eeecfa' },
    { key: 'lingxi',  name: '灵犀山', mark: '犀', color: '#1f7a4c', soft: '#e9f6ef' },
    { key: 'xinglan', name: '星澜宫', mark: '澜', color: '#1d5f9a', soft: '#e8f1fa' },
  ];
  const sectByKey = (k) => SECTS.find((s) => s.key === k) || SECTS[0];

  const MH_META = {
    care:   { label: '重点关照', badge: '🔴 重点关照', color: '#c4312b', bg: '#fdecea', border: '#efb3ae' },
    watch:  { label: '建议留意', badge: '🟡 建议留意', color: '#a86b07', bg: '#fef6e4', border: '#edd291' },
    normal: { label: '心境平稳', badge: '🟢 心境平稳', color: '#1b724d', bg: '#e9f7f0', border: '#a8dbc2' },
  };

  const CARE_STATUS_OPTS = [
    { val: '',          label: '待跟进' },
    { val: 'following', label: '已纳入重点关注' },
    { val: 'talked',    label: '已谈心沟通' },
    { val: 'watching',  label: '持续观察中' },
    { val: 'resolved',  label: '状态已平稳' },
  ];
  const careStatusLabel = (v) => (CARE_STATUS_OPTS.find((o) => o.val === (v || '')) || CARE_STATUS_OPTS[0]).label;

  const MH_ITEM_LABELS = [
    '情绪低落与兴趣减退',
    '紧张焦虑与反复担忧',
    '睡眠困难与精力透支',
    '社交孤单与求助顾虑',
    '学业压力与适应畏难',
    '过度自责与无助感',
  ];
  const MH_FREQ_LABELS = ['几乎没有', '有几天', '一半以上日子', '几乎每天'];

  const maskName = (name, masked) => {
    const s = String(name || '');
    if (!masked || !s) return s;
    return s.slice(0, 1) + '*'.repeat(Math.max(1, s.length - 1));
  };
  const maskSid = (sid, masked) => {
    const s = String(sid || '');
    if (!masked || s.length <= 4) return s;
    return s.slice(0, 2) + '****' + s.slice(-2);
  };
  const fmtTime = (iso) => {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).format(d);
  };

  // ---------------- 原生 SVG 图表生成器 ----------------
  function svgTierBars(rows) {
    const counts = [0, 0, 0, 0, 0];
    rows.forEach((r) => { const t = Math.max(0, Math.min(4, Number(r.lg_tier) || 0)); counts[t] += 1; });
    const total = rows.length || 1;
    const maxC = Math.max(1, ...counts);
    const W = 440;
    const H = 238;
    const padL = 86;
    const padR = 78;
    const barW = W - padL - padR;
    const rowH = 35;
    const startY = 34;

    // 标出前两档「伪灵根 + 下品」需重点筑基虚线框（顶部留足标签空间，与数据字完全分离）
    let body = `<rect x="4" y="6" width="${W - 8}" height="${startY + rowH * 2 - 4}" rx="10" fill="#fff7ee" stroke="#e4b784" stroke-dasharray="4 3"/>`;
    body += `<text x="${W - 14}" y="22" text-anchor="end" font-size="11" font-weight="800" fill="#a25a1a">⚠ 前四周重点筑基区（伪灵根＋下品）</text>`;

    TIERS.forEach((t, i) => {
      const y = startY + i * rowH + 6;
      const c = counts[i];
      const pct = rows.length ? Math.round((c / total) * 100) : 0;
      const w = rows.length ? Math.max(c ? 8 : 0, Math.round((c / maxC) * barW)) : 0;
      body += `
        <text x="${padL - 10}" y="${y + 15}" text-anchor="end" font-size="12.5" font-weight="700" fill="#213832">${esc(t.name)}</text>
        <rect x="${padL}" y="${y + 3}" width="${barW}" height="16" rx="8" fill="#efeae0"/>
        <rect x="${padL}" y="${y + 3}" width="${w}" height="16" rx="8" fill="${t.color}"/>
        <text x="${padL + barW + 8}" y="${y + 15}" font-size="12" font-weight="800" fill="#243a34">${c} 人 (${pct}%)</text>`;
    });

    return `<svg viewBox="0 0 ${W} ${H}" class="tw-lgt-svg" role="img" aria-label="灵根五品等级分布图">${body}</svg>`;
  }

  function svgQuadrantScatter(rows, masked) {
    if (masked) {
      return `<div class="tw-lgt-mask-box"><b>🔒 已开启投屏脱敏</b><p>基础水平 × 心理健康四象限散点图已隐藏，关闭右上角“投屏脱敏”后即可查看个体坐标与关照标记。</p></div>`;
    }
    const W = 440;
    const H = 238;
    const L = 44;
    const R = 16;
    const T = 16;
    const B = 32;
    const PW = W - L - R;
    const PH = H - T - B;
    const xOf = (score) => L + 12 + (Math.max(0, Math.min(100, Number(score) || 0)) / 100) * (PW - 24);
    const yOf = (mh) => T + 22 + ((100 - Math.max(0, Math.min(100, Number(mh) || 0))) / 100) * (PH - 40);
    const xCut = xOf(60);
    const yCut = yOf(72);

    let g = `
      <rect x="${L}" y="${T}" width="${xCut - L}" height="${yCut - T}" fill="#fdf9ef"/>
      <rect x="${xCut}" y="${T}" width="${L + PW - xCut}" height="${yCut - T}" fill="#eef8f2"/>
      <rect x="${L}" y="${yCut}" width="${xCut - L}" height="${T + PH - yCut}" fill="#fdeeee"/>
      <rect x="${xCut}" y="${yCut}" width="${L + PW - xCut}" height="${T + PH - yCut}" fill="#fef7e6"/>
      <rect x="${L}" y="${T}" width="${PW}" height="${PH}" fill="none" stroke="#d5cec0"/>
      <line x1="${xCut}" y1="${T}" x2="${xCut}" y2="${T + PH}" stroke="#c2b7a0" stroke-dasharray="4 3"/>
      <line x1="${L}" y1="${yCut}" x2="${L + PW}" y2="${yCut}" stroke="#c2b7a0" stroke-dasharray="4 3"/>
      <text x="${L + 7}" y="${T + 13}" font-size="10.5" font-weight="700" fill="#8b6930" opacity="0.85">基础待补 · 心境平稳</text>
      <text x="${L + PW - 7}" y="${T + 13}" text-anchor="end" font-size="10.5" font-weight="700" fill="#1e6f4f" opacity="0.85">双优领航</text>
      <text x="${L + 7}" y="${T + PH - 6}" font-size="10.5" font-weight="800" fill="#bc2d27" opacity="0.88">⚠ 基础薄弱 × 重点关照</text>
      <text x="${L + PW - 7}" y="${T + PH - 6}" text-anchor="end" font-size="10.5" font-weight="700" fill="#9d640d" opacity="0.85">基础良好 · 隐性承压</text>
      <text x="${L + PW / 2}" y="${H - 6}" text-anchor="middle" font-size="11" fill="#4f635d">先修基础得分（0 → 100 分，虚线 60 分）</text>
      <text x="14" y="${T + PH / 2}" text-anchor="middle" font-size="11" fill="#4f635d" transform="rotate(-90 14 ${T + PH / 2})">心境健康指数</text>
      <text x="${L - 5}" y="${T + 8}" text-anchor="end" font-size="10" fill="#6f807a">100</text>
      <text x="${L - 5}" y="${yCut + 3}" text-anchor="end" font-size="10" fill="#6f807a">72</text>
      <text x="${L - 5}" y="${T + PH}" text-anchor="end" font-size="10" fill="#6f807a">0</text>
      <text x="${xCut}" y="${T + PH + 13}" text-anchor="middle" font-size="10" fill="#6f807a">60</text>
      <text x="${L + PW - 4}" y="${T + PH + 13}" text-anchor="end" font-size="10" fill="#6f807a">100</text>`;

    // 轻微确定性抖动，避免完全重合的同分学生互相盖住（点位避开上下象限标签区）
    rows.forEach((r, idx) => {
      const jx = ((idx * 17) % 9 - 4) * 1.4;
      const jy = ((idx * 13) % 7 - 3) * 1.4;
      const cx = Math.max(L + 10, Math.min(L + PW - 10, xOf(r.base_score) + jx));
      const cy = Math.max(T + 22, Math.min(T + PH - 18, yOf(r.mh_score) + jy));
      const meta = MH_META[r.mh_level] || MH_META.normal;
      const sec = sectByKey(r.assigned_sect);
      const tip = `${r.name || ''} (${r.sid}) · ${r.lg_name} ${r.base_score}分 · 心境指数 ${r.mh_score} (${meta.label}) · ${sec.name}`;
      if (r.mh_level === 'care') {
        g += `<circle cx="${cx}" cy="${cy}" r="9.5" fill="rgba(196,49,43,.18)" stroke="rgba(196,49,43,.45)" stroke-width="1"/>`;
      }
      g += `<circle cx="${cx}" cy="${cy}" r="${r.mh_level === 'care' ? 5.8 : 4.8}" fill="${meta.color}" stroke="#fff" stroke-width="1.5" data-lgt-dot="${esc(r.sid)}" style="cursor:pointer;"><title>${esc(tip)}</title></circle>`;
    });

    if (!rows.length) {
      g += `<text x="${L + PW / 2}" y="${T + PH / 2}" text-anchor="middle" font-size="12.5" fill="#70847d">暂无已测学生数据</text>`;
    }

    return `<svg viewBox="0 0 ${W} ${H}" class="tw-lgt-svg" role="img" aria-label="基础水平与心理健康四象限散点图">${g}</svg>`;
  }

  function svgSectBalance(sects) {
    const list = SECTS.map((meta) => ({
      ...meta,
      ...((sects || []).find((x) => x.key === meta.key) || { hist_points: 0, hist_members: 0, class_assigned: 0, class_high_tier: 0, class_balanced_in: 0 }),
    }));
    const maxPts = Math.max(100, ...list.map((s) => Number(s.hist_points) || 0));
    const maxCls = Math.max(3, ...list.map((s) => Number(s.class_assigned) || 0));
    const W = 440;
    const H = 224;
    const colW = W / 4;

    let body = `<text x="12" y="15" font-size="10.5" font-weight="700" fill="#526760">浅色条＝本课程历届累计修为 · 深色条＝本班分入人数（星标＝高灵根尖子）</text>`;

    list.forEach((s, i) => {
      const cx = i * colW + colW / 2;
      const baseY = 172;
      const maxH = 120;
      const hHist = Math.max(6, Math.round(((Number(s.hist_points) || 0) / maxPts) * maxH));
      const hCls = Number(s.class_assigned) > 0 ? Math.max(10, Math.round((Number(s.class_assigned) / maxCls) * maxH)) : 4;
      const hHi = Number(s.class_high_tier) > 0 ? Math.max(8, Math.round((Number(s.class_high_tier) / maxCls) * maxH)) : 0;

      body += `
        <rect x="${cx - 30}" y="${baseY - hHist}" width="24" height="${hHist}" rx="5" fill="${s.color}" opacity="0.28"/>
        <text x="${cx - 18}" y="${baseY - hHist - 5}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#4f635c">${Math.round(Number(s.hist_points) || 0)}</text>
        <rect x="${cx + 2}" y="${baseY - hCls}" width="26" height="${hCls}" rx="5" fill="${s.color}" opacity="0.72"/>
        ${hHi ? `<rect x="${cx + 2}" y="${baseY - hHi}" width="26" height="${hHi}" rx="5" fill="${s.color}"/>` : ''}
        <text x="${cx + 15}" y="${baseY - hCls - 5}" text-anchor="middle" font-size="11.5" font-weight="800" fill="${s.color}">${Number(s.class_assigned) || 0}人</text>
        <line x1="${cx - 38}" y1="${baseY}" x2="${cx + 38}" y2="${baseY}" stroke="#dcd5c7"/>
        <text x="${cx}" y="${baseY + 17}" text-anchor="middle" font-size="13" font-weight="800" fill="${s.color}">${esc(s.name)}</text>
        <text x="${cx}" y="${baseY + 32}" text-anchor="middle" font-size="10.5" fill="#4f635d">★高灵根 ${Number(s.class_high_tier) || 0} · 调剂 ${Number(s.class_balanced_in) || 0}</text>`;
    });

    return `<svg viewBox="0 0 ${W} ${H}" class="tw-lgt-svg" role="img" aria-label="四大宗门实力与分院均衡对比图">${body}</svg>`;
  }

  function svgColorDonut(rows) {
    const keys = ['red', 'blue', 'green', 'yellow'];
    const counts = { red: 0, blue: 0, green: 0, yellow: 0 };
    rows.forEach((r) => { if (r.color_primary in counts) counts[r.color_primary] += 1; });
    const total = rows.length;
    const W = 440;
    const H = 224;
    const cx = 112;
    const cy = 112;
    const R = 74;
    const rIn = 44;
    const C = 2 * Math.PI * ((R + rIn) / 2);
    const strokeW = R - rIn;

    let arcs = `<circle cx="${cx}" cy="${cy}" r="${(R + rIn) / 2}" fill="none" stroke="#eee8db" stroke-width="${strokeW}"/>`;
    let offset = 0;
    if (total > 0) {
      keys.forEach((k) => {
        const cnt = counts[k];
        if (!cnt) return;
        const len = (cnt / total) * C;
        arcs += `<circle cx="${cx}" cy="${cy}" r="${(R + rIn) / 2}" fill="none" stroke="${COLORS[k].color}" stroke-width="${strokeW}" stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${-offset}" transform="rotate(-90 ${cx} ${cy})"/>`;
        offset += len;
      });
    }
    arcs += `<text x="${cx}" y="${cy - 4}" text-anchor="middle" font-size="22" font-weight="900" fill="#173830">${total}</text>`;
    arcs += `<text x="${cx}" y="${cy + 15}" text-anchor="middle" font-size="11.5" font-weight="700" fill="#5a6f68">已测学生</text>`;

    let legend = '';
    keys.forEach((k, i) => {
      const m = COLORS[k];
      const sec = sectByKey(m.sect);
      const cnt = counts[k];
      const pct = total ? Math.round((cnt / total) * 100) : 0;
      const y = 44 + i * 42;
      legend += `
        <rect x="218" y="${y}" width="14" height="14" rx="4" fill="${m.color}"/>
        <text x="240" y="${y + 12}" font-size="13.5" font-weight="800" fill="#1e352f">${esc(m.name)} <tspan font-size="11.5" font-weight="600" fill="#5d726b">→ ${esc(sec.name)}</tspan></text>
        <text x="240" y="${y + 29}" font-size="12" font-weight="700" fill="${m.color}">${cnt} 人（${pct}%）</text>`;
    });

    return `<svg viewBox="0 0 ${W} ${H}" class="tw-lgt-svg" role="img" aria-label="性格色彩四脉分布环形图">${arcs}${legend}</svg>`;
  }

  // ---------------- Excel 多工作表导出 ----------------
  function buildExcelHtml(data, courseTitle) {
    const rows = data.rows || [];
    const roster = Array.isArray(data.roster) ? data.roster : [];
    const bySid = new Map(rows.map((r) => [sidKey(r.sid), r]));
    const careRows = rows.filter((r) => r.mh_level === 'care' || r.mh_level === 'watch');
    const sects = data.sects || [];

    const cell = (v) => `<td>${esc(v)}</td>`;
    const sheet1Rows = careRows.map((r, i) => `<tr>${[
      i + 1, r.sid, r.name || '', (MH_META[r.mh_level] || {}).label || '', r.mh_score,
      (Array.isArray(r.mh_flags) ? r.mh_flags : []).join('、') || '—',
      `${r.lg_name}（${r.base_score}分）`,
      sectByKey(r.assigned_sect).name,
      careStatusLabel(r.teacher_care_status),
      r.teacher_note || '',
    ].map(cell).join('')}</tr>`).join('');

    const allList = roster.length
      ? roster.map((p) => ({ sid: sidKey(p.sid), name: p.name || '', row: bySid.get(sidKey(p.sid)) || null }))
      : rows.map((r) => ({ sid: sidKey(r.sid), name: r.name || '', row: r }));

    const sheet2Rows = allList.map((item, i) => {
      const r = item.row;
      if (!r) {
        return `<tr>${[i + 1, item.sid, item.name, '未测试', '', '', '', '', '', '', '', '', ''].map(cell).join('')}</tr>`;
      }
      const sec = sectByKey(r.assigned_sect);
      const pref = sectByKey(r.preferred_sect);
      const mh = MH_META[r.mh_level] || MH_META.normal;
      return `<tr>${[
        i + 1, r.sid, r.name || item.name, '已完成',
        r.base_score, `${r.base_correct}/${r.base_total}`, r.lg_name,
        (COLORS[r.color_primary] || {}).name || '',
        sec.name, r.balanced ? `实力调剂（原倾向${pref.name}）` : '性格直选',
        mh.label, r.mh_score, (Array.isArray(r.mh_flags) ? r.mh_flags : []).join('、'),
        careStatusLabel(r.teacher_care_status), r.teacher_note || '', fmtTime(r.created_at),
      ].map(cell).join('')}</tr>`;
    }).join('');

    const sheet3Rows = SECTS.map((meta) => {
      const s = sects.find((x) => x.key === meta.key) || {};
      return `<tr>${[
        meta.name, Math.round(Number(s.hist_points) || 0), Number(s.hist_members) || 0,
        Number(s.class_assigned) || 0, Number(s.class_high_tier) || 0, Number(s.class_balanced_in) || 0,
      ].map(cell).join('')}</tr>`;
    }).join('');

    return `<!doctype html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><style>table{border-collapse:collapse;font-family:"Microsoft YaHei",sans-serif;font-size:12px;}th,td{border:1px solid #bbb;padding:5px 8px;mso-number-format:"\\@";}th{background:#e7f2ed;font-weight:bold;}</style></head>
<body>
<h3>${esc(courseTitle)} · ${esc(data.class_name || '')} · 一、需重点关照与留意学生清单（共 ${careRows.length} 人 · 仅教师私密留存）</h3>
<table><thead><tr><th>#</th><th>学号</th><th>姓名</th><th>心境等级</th><th>心境指数</th><th>触发信号</th><th>灵根与先修分</th><th>所属宗门</th><th>跟进状态</th><th>教师关怀备忘</th></tr></thead><tbody>${sheet1Rows || '<tr><td colspan="10">本班暂无重点关照或建议留意记录</td></tr>'}</tbody></table>
<h3>二、全班灵根测试与宗门分院明细（已测 ${rows.length} / 名单 ${allList.length} 人）</h3>
<table><thead><tr><th>#</th><th>学号</th><th>姓名</th><th>状态</th><th>先修得分</th><th>答对题数</th><th>灵根等级</th><th>主导性格脉</th><th>分配宗门</th><th>分院方式</th><th>心境等级</th><th>心境指数</th><th>心理关注信号</th><th>跟进状态</th><th>教师备忘</th><th>测试时间</th></tr></thead><tbody>${sheet2Rows}</tbody></table>
<h3>三、四大宗门实力与分院帽均衡统计</h3>
<table><thead><tr><th>宗门</th><th>历届累计宗门分</th><th>历届弟子数</th><th>本班分入人数</th><th>其中高灵根（上品＋天灵根）</th><th>其中实力调剂入宗</th></tr></thead><tbody>${sheet3Rows}</tbody></table>
</body></html>`;
  }

  // ---------------- 主挂载入口 ----------------
  function mount(host) {
    const root = host.$('[data-lgt-root]');
    const badgeEl = host.$('[data-rm-lgtest-badge]');
    if (!root) return null;

    let data = null;
    let loading = false;
    let errText = '';
    let toastText = '';
    let toastTimer = 0;
    let filter = 'all'; // 'all' | 'care' | 'watch' | 'weak' | 'balanced' | 'pending' | sectKey
    let search = '';
    let masked = false;
    let expandedSid = '';
    let lastClassId = '';
    let activeNow = false;

    const flash = (msg) => {
      toastText = msg || '';
      clearTimeout(toastTimer);
      const el = root.querySelector('[data-lgt-toast]');
      if (el) { el.textContent = toastText; el.hidden = !toastText; }
      if (toastText) toastTimer = setTimeout(() => { toastText = ''; const e2 = root.querySelector('[data-lgt-toast]'); if (e2) e2.hidden = true; }, 3200);
    };

    const updateTabBadge = () => {
      if (!badgeEl) return;
      const rows = (data && data.rows) || [];
      const careCnt = rows.filter((r) => r.mh_level === 'care').length;
      if (careCnt > 0) {
        badgeEl.textContent = `${careCnt} 关照`;
        badgeEl.hidden = false;
        badgeEl.classList.add('is-care');
      } else if (data && data.enabled) {
        badgeEl.textContent = '已开';
        badgeEl.hidden = false;
        badgeEl.classList.remove('is-care');
      } else {
        badgeEl.hidden = true;
      }
    };

    async function fetchData(quiet) {
      const k = host.getKlass();
      if (!k) { data = null; updateTabBadge(); render(); return; }
      const cid = String(k.id);
      lastClassId = cid;
      if (!quiet) { loading = true; errText = ''; render(); }
      try {
        let res = await host.backend.rpc('ck_lgtest_teacher_data', { p_class: Number(k.id) || k.id });
        if (Array.isArray(res)) res = res[0];
        if (!res || res.status !== 'ok') {
          errText = '读取本班灵根测试数据失败，请刷新重试。';
          loading = false;
          render();
          return;
        }
        data = res;
        errText = '';
      } catch (err) {
        const missing = /PGRST202|42883|Could not find the function|未知的后台函数|42703/i.test(`${(err && err.code) || ''} ${(err && err.message) || err || ''}`);
        errText = missing
          ? '后台尚未执行阶段 439 SQL 迁移脚本（tools/cloudbase-pg-20261227-灵根测试与宗门分院.sql），执行后即可启用本板块。'
          : `读取灵根测试数据失败：${(err && err.message) || err}`;
      }
      loading = false;
      updateTabBadge();
      render();
    }

    async function toggleEnabled() {
      const k = host.getKlass();
      if (!k || !data) return;
      const next = !data.enabled;
      const btn = root.querySelector('[data-lgt-toggle]');
      if (btn) btn.disabled = true;
      try {
        let res = await host.backend.rpc('ck_lgtest_set_enabled', { p_class: Number(k.id) || k.id, p_enabled: next });
        if (Array.isArray(res)) res = res[0];
        if (res && res.status === 'ok') {
          data.enabled = Boolean(res.enabled);
          host.patchKlass({ linggen_test_enabled: data.enabled });
          updateTabBadge();
          render();
          flash(data.enabled
            ? '已开启本班「灵根测试」：尚未测试的正式学生首次登录将自动进入测灵台并分院。'
            : '已关闭本班「灵根测试」：新登录学生将不再弹出测灵台，已有分析数据完整保留。');
        }
      } catch (err) {
        flash(`切换开关失败：${(err && err.message) || err}`);
        if (btn) btn.disabled = false;
      }
    }

    async function saveCare(sid, statusVal, noteVal) {
      const k = host.getKlass();
      if (!k || !data) return;
      try {
        let res = await host.backend.rpc('ck_lgtest_teacher_care', {
          p_class: Number(k.id) || k.id,
          p_sid: sid,
          p_status: statusVal,
          p_note: noteVal,
        });
        if (Array.isArray(res)) res = res[0];
        if (res && res.status === 'ok') {
          const row = (data.rows || []).find((r) => sidKey(r.sid) === sidKey(sid));
          if (row) {
            row.teacher_care_status = res.teacher_care_status || '';
            row.teacher_note = res.teacher_note || '';
            row.updated_at = res.updated_at || row.updated_at;
          }
          render();
          flash('已保存对该同学的私密关怀记录（仅教师可见）。');
        }
      } catch (err) {
        flash(`保存失败：${(err && err.message) || err}`);
      }
    }

    async function resetStudent(sid, name) {
      const k = host.getKlass();
      if (!k || !data) return;
      const ok = await host.confirm({
        eyebrow: '灵根测试 · 重置个别记录',
        title: `重置 ${name || sid} 的灵根测试记录？`,
        tone: 'warn',
        message: '重置后，该同学下次登录时会重新进入测灵台并重新分配宗门（若其当前修为与境界仍为 0，原宗门绑定也会同步清除）。',
        cancelText: '取消',
        okText: '确认重置',
      });
      if (!ok) return;
      try {
        let res = await host.backend.rpc('ck_lgtest_reset_student', { p_class: Number(k.id) || k.id, p_sid: sid });
        if (Array.isArray(res)) res = res[0];
        if (res && res.status === 'ok') {
          await fetchData(true);
          flash(`已重置 ${name || sid} 的测试记录。`);
        }
      } catch (err) {
        flash(`重置失败：${(err && err.message) || err}`);
      }
    }

    function buildMergedList() {
      const rows = (data && data.rows) || [];
      const roster = (data && Array.isArray(data.roster) && data.roster.length ? data.roster : host.getRoster()) || [];
      const bySid = new Map(rows.map((r) => [sidKey(r.sid), r]));
      const seen = new Set();
      const out = [];
      roster.forEach((p) => {
        const s = sidKey(p.sid);
        if (!s || seen.has(s)) return;
        seen.add(s);
        out.push({ sid: s, name: p.name || '', row: bySid.get(s) || null });
      });
      rows.forEach((r) => {
        const s = sidKey(r.sid);
        if (!s || seen.has(s)) return;
        seen.add(s);
        out.push({ sid: s, name: r.name || '', row: r });
      });
      return out;
    }

    function render() {
      const k = host.getKlass();
      if (!k) {
        root.innerHTML = '<div class="tw-lgt-empty">请先选择一个班级，再管理该班的「灵根测试与宗门分院」。</div>';
        return;
      }
      if (loading && !data) {
        root.innerHTML = '<div class="tw-lgt-empty">正在读取本班灵根测试与宗门均衡数据……</div>';
        return;
      }
      if (errText && !data) {
        root.innerHTML = `<div class="tw-lgt-err">${esc(errText)}</div>`;
        return;
      }
      if (!data) {
        root.innerHTML = '<div class="tw-lgt-empty">正在准备灵根测试看板……</div>';
        return;
      }

      const rows = data.rows || [];
      const merged = buildMergedList();
      const totalRoster = merged.length;
      const tested = rows.length;
      const pctDone = totalRoster ? Math.round((tested / totalRoster) * 100) : 0;
      const avgBase = tested ? (rows.reduce((a, r) => a + (Number(r.base_score) || 0), 0) / tested).toFixed(1) : '—';
      const weakCnt = rows.filter((r) => Number(r.lg_tier) <= 1).length;
      const careRows = rows.filter((r) => r.mh_level === 'care');
      const watchRows = rows.filter((r) => r.mh_level === 'watch');
      const priorityRows = careRows.concat(watchRows);
      const balancedCnt = rows.filter((r) => Boolean(r.balanced)).length;
      const sectCounts = (data.sects || []).map((s) => Number(s.class_assigned) || 0);
      const spread = sectCounts.length ? (Math.max(...sectCounts) - Math.min(...sectCounts)) : 0;

      // 筛选明细表
      const kw = search.trim().toLowerCase();
      const filtered = merged.filter((item) => {
        const r = item.row;
        if (filter === 'care' && (!r || r.mh_level !== 'care')) return false;
        if (filter === 'watch' && (!r || r.mh_level !== 'watch')) return false;
        if (filter === 'weak' && (!r || Number(r.lg_tier) > 1)) return false;
        if (filter === 'balanced' && (!r || !r.balanced)) return false;
        if (filter === 'pending' && r) return false;
        if (['fengxia', 'xuanyue', 'lingxi', 'xinglan'].includes(filter) && (!r || r.assigned_sect !== filter)) return false;
        if (kw) {
          const hay = `${item.sid} ${item.name} ${r ? `${r.lg_name} ${sectByKey(r.assigned_sect).name}` : ''}`.toLowerCase();
          if (!hay.includes(kw)) return false;
        }
        return true;
      });

      const careSection = masked
        ? `<section class="tw-lgt-care-box is-masked">
             <div class="tw-lgt-sec-head">
               <h4>🔒 需特殊关照学生（投屏脱敏中）</h4>
               <span class="tw-lgt-sub">当前已隐藏具体姓名、心理标记与私密备忘，确保投屏安全；关闭右上角「投屏脱敏」即可恢复查看。</span>
             </div>
           </section>`
        : `<section class="tw-lgt-care-box${careRows.length ? ' has-care' : ''}">
             <div class="tw-lgt-sec-head">
               <h4>❤️ 需特殊关照与留意学生清单 <small>严格仅教师可见 · 建议开学初私下温和交流，切勿在公开场合提及测试标记</small></h4>
               <span class="tw-lgt-care-sum">🔴 重点关照 <b>${careRows.length}</b> 人 · 🟡 建议留意 <b>${watchRows.length}</b> 人</span>
             </div>
             ${priorityRows.length ? `<div class="tw-lgt-care-grid">${priorityRows.map((r) => {
               const mh = MH_META[r.mh_level] || MH_META.watch;
               const tier = TIERS[Math.max(0, Math.min(4, Number(r.lg_tier) || 0))] || TIERS[0];
               const sec = sectByKey(r.assigned_sect);
               const flags = Array.isArray(r.mh_flags) ? r.mh_flags : [];
               const dual = Number(r.lg_tier) <= 1;
               return `
                 <article class="tw-lgt-care-card is-${esc(r.mh_level)}" data-lgt-care-card="${esc(r.sid)}">
                   <div class="tw-lgt-care-top">
                     <div>
                       <span class="tw-lgt-mh-pill" style="background:${mh.bg};color:${mh.color};border-color:${mh.border};">${mh.badge}</span>
                       ${dual ? '<span class="tw-lgt-dual-pill">⚠ 双重关注：基础薄弱＋心理承压</span>' : ''}
                       <strong>${esc(r.name || '')}</strong>
                       <small>${esc(r.sid)} · ${esc(tier.name)}（${r.base_score}分）· ${esc(sec.name)}</small>
                     </div>
                     <span class="tw-lgt-mh-idx" style="color:${mh.color};">心境指数 <b>${r.mh_score}</b></span>
                   </div>
                   <div class="tw-lgt-flags">
                     ${flags.length ? flags.map((f) => `<span>${esc(f)}</span>`).join('') : '<span>综合自察分偏低，建议温和留意适应节奏</span>'}
                   </div>
                   <div class="tw-lgt-care-form">
                     <select data-lgt-care-status aria-label="关怀跟进状态">
                       ${CARE_STATUS_OPTS.map((o) => `<option value="${esc(o.val)}"${(r.teacher_care_status || '') === o.val ? ' selected' : ''}>${esc(o.label)}</option>`).join('')}
                     </select>
                     <input type="text" data-lgt-care-note value="${esc(r.teacher_note || '')}" maxlength="500" placeholder="记录私下谈心要点、学业帮扶或关注备忘（绝不对学生公开）">
                     <button type="button" class="tw-secondary" data-lgt-care-save="${esc(r.sid)}">保存</button>
                   </div>
                 </article>`;
             }).join('')}</div>`
             : `<p class="tw-lgt-care-ok">${tested ? '✓ 目前已完成测试的同学均心境平稳，暂未检出需重点关照或留意的预警信号。' : '尚无学生完成测试；开启本班灵根测试并有同学完成后，系统会自动在此标出需要特殊关照的学生。'}</p>`}
           </section>`;

      const tableRows = filtered.map((item, idx) => {
        const r = item.row;
        const showName = maskName(item.name, masked);
        const showSid = maskSid(item.sid, masked);
        if (!r) {
          return `<tr class="is-pending">
            <td>${idx + 1}</td><td>${esc(showSid)}</td><td><b>${esc(showName)}</b></td>
            <td colspan="5"><span class="tw-lgt-pend-tag">尚未完成首课灵根测试</span></td>
            <td>—</td><td>—</td>
          </tr>`;
        }
        const tier = TIERS[Math.max(0, Math.min(4, Number(r.lg_tier) || 0))] || TIERS[0];
        const col = COLORS[r.color_primary] || COLORS.red;
        const sec = sectByKey(r.assigned_sect);
        const pref = sectByKey(r.preferred_sect);
        const mh = MH_META[r.mh_level] || MH_META.normal;
        const isOpen = expandedSid === item.sid;
        const itemsArr = (r.mh_detail && Array.isArray(r.mh_detail.items)) ? r.mh_detail.items : [];

        let tr = `<tr data-lgt-row="${esc(item.sid)}" class="${!masked && r.mh_level === 'care' ? 'is-care-row' : ''}">
          <td>${idx + 1}</td>
          <td>${esc(showSid)}</td>
          <td><b>${esc(showName)}</b></td>
          <td><span class="tw-lgt-tier-tag" style="background:${tier.bg};color:${tier.color};">${esc(tier.name)}</span> <small>${r.base_score}分 (${r.base_correct}/${r.base_total})</small></td>
          <td><span class="tw-lgt-eff">${esc(tier.effort)}</span></td>
          <td><span class="tw-lgt-col-dot" style="background:${col.color};"></span>${esc(col.name)}</td>
          <td><span class="tw-lgt-sect-tag" style="background:${sec.soft};color:${sec.color};">${esc(sec.mark)} ${esc(sec.name)}</span>${r.balanced ? ` <em class="tw-lgt-bal-tag" title="性格主脉原倾向${esc(pref.name)}，分院帽综合强弱均衡调剂入${esc(sec.name)}">调剂</em>` : ''}</td>
          <td>${masked ? '<span class="tw-lgt-muted">脱敏隐藏</span>' : `<span class="tw-lgt-mh-pill" style="background:${mh.bg};color:${mh.color};border-color:${mh.border};">${mh.badge} · ${r.mh_score}</span>`}</td>
          <td>${masked ? '—' : `<span class="tw-lgt-st-tag${r.teacher_care_status ? ' is-set' : ''}">${esc(careStatusLabel(r.teacher_care_status))}</span>`}</td>
          <td class="tw-lgt-ops">
            <span class="tw-lgt-ops-in">
              <button type="button" class="tw-link" data-lgt-expand="${esc(item.sid)}">${isOpen ? '收起' : '详情'}</button>
              <button type="button" class="tw-link is-danger" data-lgt-reset="${esc(item.sid)}" data-lgt-rname="${esc(item.name)}">重测</button>
            </span>
          </td>
        </tr>`;

        if (isOpen) {
          const cs = r.color_scores || {};
          tr += `<tr class="tw-lgt-detail-row"><td colspan="10"><div class="tw-lgt-detail">
            <div class="tw-lgt-detail-col">
              <h5>分院帽判词与性格四脉</h5>
              <p>${esc(r.sort_reason || '—')}</p>
              <div class="tw-lgt-mini-cols">
                ${['red', 'blue', 'green', 'yellow'].map((ck) => `<span style="background:${COLORS[ck].soft};color:${COLORS[ck].color};">${esc(COLORS[ck].name)}：<b>${Number(cs[ck]) || 0}</b>/6</span>`).join('')}
              </div>
              <small class="tw-lgt-muted">测试完成时间：${fmtTime(r.created_at)}</small>
            </div>
            <div class="tw-lgt-detail-col">
              <h5>心境自察 6 项明细${masked ? '（已投屏脱敏）' : ''}</h5>
              ${masked ? '<p class="tw-lgt-muted">关闭投屏脱敏后查看逐项频度与教师备忘。</p>' : `
                <ul class="tw-lgt-mh-bars">
                  ${MH_ITEM_LABELS.map((lbl, i) => {
                    const v = Number(itemsArr[i]) || 0;
                    const cls = v >= 3 ? 'is-hi' : v === 2 ? 'is-mid' : '';
                    return `<li class="${cls}"><span>${esc(lbl)}</span><b>${esc(MH_FREQ_LABELS[v] || '—')} (${v}/3)</b></li>`;
                  }).join('')}
                </ul>
                <div class="tw-lgt-care-form" data-lgt-care-card="${esc(item.sid)}">
                  <select data-lgt-care-status>
                    ${CARE_STATUS_OPTS.map((o) => `<option value="${esc(o.val)}"${(r.teacher_care_status || '') === o.val ? ' selected' : ''}>${esc(o.label)}</option>`).join('')}
                  </select>
                  <input type="text" data-lgt-care-note value="${esc(r.teacher_note || '')}" maxlength="500" placeholder="教师私密备忘（绝不对学生公开）">
                  <button type="button" class="tw-secondary" data-lgt-care-save="${esc(item.sid)}">保存</button>
                </div>`}
            </div>
          </div></td></tr>`;
        }
        return tr;
      }).join('');

      root.innerHTML = `
        <section class="tw-lgt-ctrl">
          <div class="tw-lgt-ctrl-main">
            <div class="tw-lgt-switch-row">
              <button type="button" class="tw-lgt-switch${data.enabled ? ' is-on' : ''}" data-lgt-toggle aria-pressed="${data.enabled ? 'true' : 'false'}">
                <span class="tw-lgt-knob" aria-hidden="true"></span>
                <b>本班首课灵根测试：${data.enabled ? '已开启' : '未开启'}</b>
              </button>
              <span class="tw-lgt-pill ${data.enabled ? 'is-on' : ''}">${data.enabled ? '新生首次登录自动弹出 · 不可跳过 · 完成后永不再现' : '适合在新学期新建班级第一堂课前开启'}</span>
            </div>
            <p class="tw-lgt-desc">结合本课程教材与修炼场／灵田浅显先修题（定灵根五品与建议努力度）、性格色彩测验（哈利波特分院帽式强弱均衡分宗）与心境自察（仅教师可见的心理关照预警）。</p>
          </div>
          <div class="tw-lgt-ctrl-acts">
            <button type="button" class="tw-secondary${masked ? ' is-mask-on' : ''}" data-lgt-mask>${masked ? '🔓 关闭投屏脱敏' : '🔒 投屏脱敏'}</button>
            <button type="button" class="tw-secondary" data-lgt-refresh>刷新数据</button>
            <button type="button" class="tw-primary" data-lgt-export>导出分析表（Excel）</button>
          </div>
        </section>
        <p class="tw-lgt-toast" data-lgt-toast role="status"${toastText ? '' : ' hidden'}>${esc(toastText)}</p>

        <section class="tw-lgt-kpis">
          <button type="button" class="tw-lgt-kpi" data-lgt-filter="all">
            <small>完成进度</small>
            <strong>${tested}<em> / ${totalRoster} 人</em></strong>
            <span class="tw-lgt-kpi-bar"><i style="width:${pctDone}%"></i></span>
            <span>完成率 ${pctDone}%（未测 ${Math.max(0, totalRoster - tested)} 人）</span>
          </button>
          <button type="button" class="tw-lgt-kpi" data-lgt-filter="weak">
            <small>先修基础与薄弱提醒</small>
            <strong>${avgBase}<em> 分均分</em></strong>
            <span class="tw-lgt-kpi-note is-warn">伪灵根＋下品三灵根：<b>${weakCnt} 人</b>（${tested ? Math.round((weakCnt / tested) * 100) : 0}%）</span>
          </button>
          <button type="button" class="tw-lgt-kpi${careRows.length && !masked ? ' is-alert' : ''}" data-lgt-filter="care">
            <small>心理健康关照（仅教师可见）</small>
            <strong>${masked ? '已脱敏' : `${careRows.length}<em> 人重点关照</em>`}</strong>
            <span class="tw-lgt-kpi-note">${masked ? '关闭投屏脱敏后查看详情' : `🟡 建议留意 ${watchRows.length} 人 · 🟢 心境平稳 ${Math.max(0, tested - priorityRows.length)} 人`}</span>
          </button>
          <button type="button" class="tw-lgt-kpi" data-lgt-filter="balanced">
            <small>分院帽宗门强弱均衡</small>
            <strong>${balancedCnt}<em> 人强弱调剂</em></strong>
            <span class="tw-lgt-kpi-note">本班四宗人数极差：<b>${spread} 人</b> · 高灵根自动补强弱宗</span>
          </button>
        </section>

        <section class="tw-lgt-charts">
          <article class="tw-lgt-chart-card">
            <header><h5>① 灵根五品等级分布</h5><small>区分学期初努力程度与重点夯实人群</small></header>
            ${svgTierBars(rows)}
          </article>
          <article class="tw-lgt-chart-card">
            <header><h5>② 先修基础 × 心理健康四象限</h5><small>点击圆点定位学生 · 识别双重关注人群</small></header>
            ${svgQuadrantScatter(rows, masked)}
          </article>
          <article class="tw-lgt-chart-card">
            <header><h5>③ 四大宗门实力与分院均衡对比</h5><small>历届宗门分 vs 本班新分人数与高灵根补强</small></header>
            ${svgSectBalance(data.sects)}
          </article>
          <article class="tw-lgt-chart-card">
            <header><h5>④ 性格色彩四脉分布</h5><small>红·枫霞 / 蓝·玄月 / 绿·灵犀 / 黄·星澜</small></header>
            ${svgColorDonut(rows)}
          </article>
        </section>

        ${careSection}

        <section class="tw-lgt-table-sec">
          <div class="tw-lgt-bar">
            <div class="tw-lgt-chips">
              ${[
                ['all', `全部 (${totalRoster})`],
                ['care', `🔴 重点关照 (${careRows.length})`],
                ['watch', `🟡 建议留意 (${watchRows.length})`],
                ['weak', `伪灵根与下品 (${weakCnt})`],
                ['balanced', `实力调剂 (${balancedCnt})`],
                ['pending', `未测试 (${Math.max(0, totalRoster - tested)})`],
                ...SECTS.map((s) => [s.key, `${s.name} (${rows.filter((r) => r.assigned_sect === s.key).length})`]),
              ].map(([fk, lbl]) => `<button type="button" class="tw-lgt-chip${filter === fk ? ' is-on' : ''}" data-lgt-filter="${fk}">${esc(lbl)}</button>`).join('')}
            </div>
            <input type="search" class="tw-lgt-search" data-lgt-search value="${esc(search)}" placeholder="按学号、姓名或灵根查找">
          </div>
          <div class="tw-scroll">
            <table class="tw-table tw-lgt-table">
              <thead><tr>
                <th>#</th><th>学号</th><th>姓名</th><th>先修得分与灵根</th><th>建议努力度</th><th>性格主脉</th><th>分院宗门</th><th>心境状态</th><th>关怀跟进</th><th>操作</th>
              </tr></thead>
              <tbody>${tableRows || '<tr><td colspan="10" class="tw-lgt-empty-td">当前筛选条件下暂无学生记录</td></tr>'}</tbody>
            </table>
          </div>
        </section>`;
    }

    root.addEventListener('click', (event) => {
      const t = event.target;
      if (t.closest('[data-lgt-toggle]')) { toggleEnabled(); return; }
      if (t.closest('[data-lgt-mask]')) { masked = !masked; render(); return; }
      if (t.closest('[data-lgt-refresh]')) { fetchData(false); return; }
      if (t.closest('[data-lgt-export]')) {
        if (!data) return;
        const htmlDoc = buildExcelHtml(data, host.course.title || host.course.slug);
        const fname = host.safeName(`${host.course.title || host.course.slug}-${data.class_name || '班级'}-灵根测试与心理关怀分析.xls`);
        host.download(fname, '\ufeff' + htmlDoc, 'application/vnd.ms-excel;charset=utf-8');
        flash('已导出灵根测试与心理关怀分析表（Excel 三工作表）。');
        return;
      }
      const fBtn = t.closest('[data-lgt-filter]');
      if (fBtn) { filter = fBtn.dataset.lgtFilter || 'all'; render(); return; }
      const saveBtn = t.closest('[data-lgt-care-save]');
      if (saveBtn) {
        const sid = saveBtn.dataset.lgtCareSave;
        const box = saveBtn.closest('[data-lgt-care-card]');
        const stEl = box && box.querySelector('[data-lgt-care-status]');
        const ntEl = box && box.querySelector('[data-lgt-care-note]');
        saveCare(sid, stEl ? stEl.value : '', ntEl ? ntEl.value : '');
        return;
      }
      const expBtn = t.closest('[data-lgt-expand]');
      if (expBtn) {
        const sid = expBtn.dataset.lgtExpand;
        expandedSid = expandedSid === sid ? '' : sid;
        render();
        return;
      }
      const rstBtn = t.closest('[data-lgt-reset]');
      if (rstBtn) {
        resetStudent(rstBtn.dataset.lgtReset, rstBtn.dataset.lgtRname);
        return;
      }
      const dot = t.closest('[data-lgt-dot]');
      if (dot) {
        const sid = dot.getAttribute('data-lgt-dot');
        if (sid) {
          filter = 'all';
          search = '';
          expandedSid = sid;
          render();
          const rowEl = root.querySelector(`[data-lgt-row="${CSS.escape(sid)}"]`);
          if (rowEl && rowEl.scrollIntoView) rowEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }
    });

    root.addEventListener('input', (event) => {
      if (event.target.matches('[data-lgt-search]')) {
        search = event.target.value;
        const pos = event.target.selectionStart;
        render();
        const inp = root.querySelector('[data-lgt-search]');
        if (inp) { inp.focus(); try { inp.setSelectionRange(pos, pos); } catch (e) { /* 忽略 */ } }
      }
    });

    window.addEventListener('classlive:rm-subtab', (event) => {
      const tab = event && event.detail && event.detail.tab;
      activeNow = tab === 'linggen';
      if (activeNow) fetchData(false);
    });
    const realmTabBtn = host.$('[data-tab="realm"]');
    if (realmTabBtn) {
      realmTabBtn.addEventListener('click', () => {
        if (activeNow) fetchData(false);
      });
    }

    return {
      onClassChange() {
        const k = host.getKlass();
        if (!k || String(k.id) !== lastClassId) {
          data = null;
          expandedSid = '';
          filter = 'all';
          search = '';
        }
        // 切换班级时静默拉取一次，让子页签徽标立刻显示本班是否已开／需关照人数
        if (k) fetchData(!activeNow);
        else { updateTabBadge(); render(); }
      },
      refresh: () => fetchData(false),
    };
  }

  window.ClassLiveLinggenAdmin = { mount };
})();
