/* 《习近平经济思想概论》额外可发布作业：出题／答题攻防战（2026-12-19 阶段 414）
 * 共用客户端引擎，支持三种界面：
 *   1. 学生端（/xjp-economy/cases/qb01.html，[data-qb-app="student"]）：四阶段全流程、结构化出题＋实时预览、乱序互攻答题＋举报废题、揭晓战报与复盘
 *   2. 课堂完整版（/teacher/xjp-economy/qb01.html，[data-qb-app="teacher"]）：实时对阵状态、最终题目与结果列表、快速审核、全屏投屏复盘（隐去学号，翻页笔支持）
 *   3. 教师工作台「攻防战」面板（window.ClassLiveQBattle.teacherRoom）：流程与分组、废题审核队列、Excel／Word 导出、可选一键发放修为
 */
(function () {
  'use strict';
  if (window.ClassLiveQBattle) return;

  const QB_SVG = {
    play: '<svg class="qb-ico" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M4.2 2.8a.9.9 0 0 1 1.36-.77l8.2 5.2a.9.9 0 0 1 0 1.54l-8.2 5.2A.9.9 0 0 1 4.2 13.2V2.8Z"/></svg>',
    pause: '<svg class="qb-ico" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><rect x="3.5" y="2.5" width="3.3" height="11" rx="1.1"/><rect x="9.2" y="2.5" width="3.3" height="11" rx="1.1"/></svg>',
    replay: '<svg class="qb-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7.5a5 5 0 1 1 1.2 3.3"/><path d="M3 3.5v4h4"/></svg>',
    vol: '<svg class="qb-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 6.2h2.6l3.4-2.8v9.2L5.1 9.8H2.5a.8.8 0 0 1-.8-.8V7a.8.8 0 0 1 .8-.8Z"/><path d="M11 5.5a3.5 3.5 0 0 1 0 5"/><path d="M12.9 3.8a6 6 0 0 1 0 8.4"/></svg>',
    mute: '<svg class="qb-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 6.2h2.6l3.4-2.8v9.2L5.1 9.8H2.5a.8.8 0 0 1-.8-.8V7a.8.8 0 0 1 .8-.8Z"/><path d="m11 6 3.5 4M14.5 6 11 10"/></svg>',
    screen: '<svg class="qb-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="1.8" y="2.6" width="12.4" height="8.6" rx="1.8"/><path d="M5.5 13.4h5M8 11.2v2.2"/></svg>',
    spark: '<svg class="qb-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 1.8 9.6 6.4 14.2 8 9.6 9.6 8 14.2 6.4 9.6 1.8 8l4.6-1.6L8 1.8Z"/></svg>',
    close: '<svg class="qb-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>',
    chevD: '<svg class="qb-ico qb-ico-sm" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg>',
    sliders: '<svg class="qb-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M2.5 4.5h11M2.5 8h11M2.5 11.5h11"/><circle cx="5.5" cy="4.5" r="1.4" fill="currentColor"/><circle cx="10.5" cy="8" r="1.4" fill="currentColor"/><circle cx="6.8" cy="11.5" r="1.4" fill="currentColor"/></svg>',
    trophy: '<svg class="qb-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 2.5h7v4a3.5 3.5 0 0 1-7 0v-4Z"/><path d="M4.5 4H2.3a.8.8 0 0 0-.8.8v.6A2.6 2.6 0 0 0 4.1 8H4.5M11.5 4h2.2a.8.8 0 0 1 .8.8v.6A2.6 2.6 0 0 1 11.9 8h-.4"/><path d="M8 10v3.2M5.5 13.2h5"/></svg>',
    scale: '<svg class="qb-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2.2v11.3M4.5 13.5h7M3 5h10"/><path d="m3 5-1.6 3.8a2.2 2.2 0 0 0 3.2 0L3 5Zm10 0-1.6 3.8a2.2 2.2 0 0 0 3.2 0L13 5Z"/></svg>',
    shield: '<svg class="qb-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 1.8 13.2 4v3.8c0 3.2-2.2 5.4-5.2 6.4-3-1-5.2-3.2-5.2-6.4V4L8 1.8Z"/></svg>',
    check: '<svg class="qb-ico qb-ico-sm" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3.5 8.5 3 3 6-6.5"/></svg>',
    cross: '<svg class="qb-ico qb-ico-sm" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m4.2 4.2 7.6 7.6M11.8 4.2l-7.6 7.6"/></svg>',
    eye: '<svg class="qb-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1.6 8s2.4-4.2 6.4-4.2S14.4 8 14.4 8s-2.4 4.2-6.4 4.2S1.6 8 1.6 8Z"/><circle cx="8" cy="8" r="2"/></svg>',
    gavel: '<svg class="qb-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m8.8 2.8 4.4 4.4-2.1 2.1-4.4-4.4 2.1-2.1Z"/><path d="M7.6 7.4 2.5 12.5M9.5 13.5h4.5"/></svg>',
    clock: '<svg class="qb-ico qb-ico-sm" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="8" r="5.8"/><path d="M8 4.8V8l2.2 1.4"/></svg>',
    flag: '<svg class="qb-ico qb-ico-sm" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 2.5v11.2"/><path d="M3.5 3.2h8.2l-1.5 2.8 1.5 2.8H3.5"/></svg>',
    alert: '<svg class="qb-ico qb-ico-sm" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2.4 14 13H2L8 2.4Z"/><path d="M8 6.4v3.1M8 11.4h.01"/></svg>',
    lock: '<svg class="qb-ico qb-ico-sm" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.2" y="7.2" width="9.6" height="6.4" rx="1.6"/><path d="M5.4 7.2V5.2a2.6 2.6 0 0 1 5.2 0v2"/></svg>',
    pen: '<svg class="qb-ico qb-ico-sm" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m10.8 2.6 2.6 2.6-7.2 7.2-3.2.7.7-3.2 7.1-7.3Z"/></svg>',
    book: '<svg class="qb-ico qb-ico-sm" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 3.4h4.3A1.7 1.7 0 0 1 8.5 5v8.2a1.4 1.4 0 0 0-1.4-1H2.5V3.4Zm11 0H9.2A1.7 1.7 0 0 0 7.5 5v8.2a1.4 1.4 0 0 1 1.4-1h4.6V3.4Z"/></svg>',
  };
  const QB_CREST = {
    a: '/img/qb/crest-a.png',
    b: '/img/qb/crest-b.png',
  };
  const crestImgHtml = (team, size = 34, cls = '') => (QB_CREST[team]
    ? `<img class="qb-crest ${cls}" src="${QB_CREST[team]}" width="${size}" height="${size}" alt="" aria-hidden="true">`
    : '');

  const LETTERS = ['A', 'B', 'C', 'D'];
  const TEAM_META = {
    a: { short: 'A 组', name: 'A 组 · 青岚队', castle: '青岚堡', cls: 'is-a' },
    b: { short: 'B 组', name: 'B 组 · 赤霞队', castle: '赤霞关', cls: 'is-b' },
  };
  const DEFAULT_STAGE_PLAN = { lobby: 8, authoring: 22, answering: 20, voting: 6, revealed: 16 };
  const PHASE_STEPS = [
    { id: 'lobby', no: '1', label: '集结分组', sub: '建议 8 分钟 · 演示与均分' },
    { id: 'authoring', no: '2', label: 'AI 辅助出题', sub: '建议 22 分钟 · 试测写解析' },
    { id: 'answering', no: '3', label: '互攻答题', sub: '建议 20 分钟 · 答题与切屏试点' },
    { id: 'voting', no: '4', label: '废题投票', sub: '建议 6 分钟 · 全班投票＋师裁' },
    { id: 'revealed', no: '5', label: '计分复盘', sub: '建议 16 分钟 · 确认后揭晓' },
  ];
  const RULING_META = {
    veto_keep: { label: '老师一票否决（保留有效）', cls: 'is-gold' },
    veto_void: { label: '老师一票否决（判废剔除）', cls: 'is-bad' },
    vote_keep: { label: '全班投票保留 · 师裁确认', cls: 'is-ok' },
    vote_void: { label: '全班投票判废 · 师裁确认', cls: 'is-bad' },
    teacher_keep: { label: '老师人工核准有效', cls: 'is-ok' },
    teacher_void: { label: '老师人工判废剔除', cls: 'is-bad' },
    fix_answer: { label: '老师更正答案并保留', cls: 'is-gold' },
  };
  const REASON_LABEL = {
    hidden: '切出标签页／退至后台',
    blur: '切换窗口／失焦',
    pagehide: '离开或关闭页面',
  };
  const fmtDur = (sec) => {
    const s = Math.max(0, Math.round(Number(sec) || 0));
    if (s < 60) return `${s} 秒`;
    const m = Math.floor(s / 60);
    const r = s % 60;
    return r ? `${m} 分 ${r} 秒` : `${m} 分钟`;
  };
  const fmtClock = (iso) => {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(d);
  };

  // 全端统一的云端校准倒计时引擎（自动抵消学生手机时钟偏差）
  let clockOffsetMs = 0;
  let globalTickId = 0;
  function syncClock(serverNowIso) {
    if (!serverNowIso) return;
    const ms = Date.parse(serverNowIso);
    if (!Number.isNaN(ms)) clockOffsetMs = ms - Date.now();
  }
  function formatCountdown(endsIso) {
    if (!endsIso) return null;
    const endMs = Date.parse(endsIso);
    if (Number.isNaN(endMs)) return null;
    const remSec = Math.ceil((endMs - (Date.now() + clockOffsetMs)) / 1000);
    if (remSec <= 0) return { text: '00:00（时间到）', cls: 'is-over', sec: 0 };
    const m = Math.floor(remSec / 60);
    const s = remSec % 60;
    const mmss = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    const cls = remSec <= 60 ? 'is-urgent' : remSec <= 180 ? 'is-warn' : '';
    return { text: mmss, cls, sec: remSec };
  }
  function timerBadgeHtml(endsIso, prefix = '本环节剩余', extraCls = '') {
    const info = formatCountdown(endsIso);
    const label = prefix ? `${esc(prefix)} ` : '';
    if (!info) return `<span class="qb-timer ${extraCls}" data-qb-timer="" data-qb-tprefix="${esc(prefix)}" style="opacity:.7;">${QB_SVG.clock}<span data-qb-timer-txt>${label}未计时</span></span>`;
    return `<span class="qb-timer ${info.cls} ${extraCls}" data-qb-timer="${esc(endsIso)}" data-qb-tprefix="${esc(prefix)}">${QB_SVG.clock}<span data-qb-timer-txt>${label}${info.text}</span></span>`;
  }
  function ensureGlobalTicker() {
    if (globalTickId) return;
    globalTickId = setInterval(() => {
      document.querySelectorAll('[data-qb-timer]').forEach((el) => {
        const ends = el.getAttribute('data-qb-timer');
        if (!ends) return;
        const prefix = el.getAttribute('data-qb-tprefix');
        const info = formatCountdown(ends);
        if (!info) return;
        const txtEl = el.querySelector('[data-qb-timer-txt]') || el;
        txtEl.textContent = prefix ? `${prefix} ${info.text}` : info.text;
        el.classList.remove('is-warn', 'is-urgent', 'is-over');
        if (info.cls) el.classList.add(info.cls);
      });
    }, 1000);
  }
  ensureGlobalTicker();
  const FLAG_TAGS = [
    { id: 'wrong_key', label: '标准答案疑似有误' },
    { id: 'off_topic', label: '超纲或与本课无关' },
    { id: 'ambiguous', label: '表述歧义·多解或无解' },
    { id: 'low_effort', label: '明显凑数或抄袭' },
  ];
  const FLAG_LABEL = Object.fromEntries(FLAG_TAGS.map((t) => [t.id, t.label]).concat([['other', '其他问题']]));
  const STATUS_META = {
    active: { label: '有效计分', cls: 'is-ok' },
    pending: { label: '待人工审核', cls: 'is-warn' },
    void: { label: '已判废题', cls: 'is-bad' },
    returned: { label: '已退回修改', cls: 'is-warn' },
  };

  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const one = (v) => (Array.isArray(v) ? v[0] : v) || {};
  const loadLS = (k, fb) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : fb; } catch (e) { return fb; } };
  const saveLS = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 忽略 */ } };
  const teamLabel = (t, full = true) => (TEAM_META[t] ? (full ? TEAM_META[t].name : TEAM_META[t].short) : '待分组');
  const teamCls = (t) => (TEAM_META[t] ? TEAM_META[t].cls : '');
  const oppTeam = (t) => (t === 'a' ? 'b' : t === 'b' ? 'a' : '');
  const nonSpaceLen = (s) => String(s || '').replace(/\s+/g, '').length;
  const fmtNum = (n, suffix = '') => (n == null || n === '' || Number.isNaN(Number(n)) ? '—' : `${Number(n)}${suffix}`);
  const fmtTime = (iso) => {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }).format(d);
  };
  const errMsg = (e) => {
    const raw = String((e && e.message) || e || '');
    if (/PGRST202|42883|Could not find the function|does not exist|未知的后台函数/.test(raw)) {
      return '后台尚未执行攻防战数据库脚本（cloudbase-pg-20261219-出题攻防战.sql），请先在云开发控制台执行后再试。';
    }
    return raw || '操作失败，请检查网络后重试';
  };
  const askConfirm = async (opts) => {
    if (window.ClassLive && typeof window.ClassLive.confirm === 'function') return window.ClassLive.confirm(opts);
    return window.confirm(opts.title || opts.message || '确认执行此操作？');
  };

  const chapterFullLabel = (ch) => `${ch.cn || ''} ${ch.title || ''}`.trim();
  const summarizeChapters = (allowed, allChapters) => {
    if (!Array.isArray(allowed) || !allowed.length) return `全部章节（共 ${(allChapters || []).length || 15} 章＋跨章综合）`;
    const shorts = allowed.map((s) => (s === '跨章综合' ? '跨章综合' : String(s).split(/\s+/)[0]));
    return shorts.length <= 6 ? `${shorts.join('、')}（共 ${allowed.length} 项）` : `${shorts[0]}—${shorts[shorts.length - 1]}（共 ${allowed.length} 项）`;
  };

  function chapterOptionsHtml(chapters, selected, allowed) {
    const allowedSet = Array.isArray(allowed) && allowed.length ? new Set(allowed) : null;
    const allLabels = (chapters && chapters.length ? chapters : []).map(chapterFullLabel);
    const cross = '跨章综合';
    const items = allowedSet
      ? [...allLabels.filter((l) => allowedSet.has(l)), ...(allowedSet.has(cross) ? [cross] : [])]
      : [...allLabels, cross];
    // 若数据库里存在自定义的限定章节名也一并保留
    if (allowedSet) {
      allowed.forEach((lbl) => { if (!items.includes(lbl)) items.push(lbl); });
    }
    const list = items.map((label) => `<option value="${esc(label)}"${selected === label ? ' selected' : ''}>${esc(label)}</option>`);
    return `<option value="">请选择关联教材章节（限本学期范围）……</option>${list.join('')}`;
  }

  // 可复用章节范围勾选器：发布弹窗与教师工作台参数设置共用
  function mountChapterPicker(host, chapters, initialAllowed, classUnits) {
    if (!host) return { get: () => [], set: () => {} };
    const list = (chapters || []).map((ch) => ({ id: ch.id, cn: ch.cn, label: chapterFullLabel(ch) }));
    const first8 = list.slice(0, 8).map((c) => c.label);
    const allLabels = list.map((c) => c.label);
    const classLabels = Array.isArray(classUnits) && classUnits.length
      ? list.filter((c) => classUnits.includes(c.id)).map((c) => c.label)
      : [];
    const defaultSel = Array.isArray(initialAllowed) && initialAllowed.length
      ? initialAllowed
      : (classLabels.length ? classLabels : first8);
    const picked = new Set(defaultSel);

    host.innerHTML = `<div class="qb-chap-box">
      <div class="qb-chap-head">
        <strong style="font-size:13px;">本学期可选出题章节范围 <small data-qb-chap-cnt style="font-weight:500;color:var(--qb-muted);"></small></strong>
        <div class="qb-chap-presets">
          <button type="button" class="qb-btn is-sm" data-qb-cpreset="first8">前八章（默认）</button>
          ${classLabels.length && classLabels.length !== allLabels.length ? `<button type="button" class="qb-btn is-sm" data-qb-cpreset="class">同步本班上课范围（${classLabels.length} 章）</button>` : ''}
          <button type="button" class="qb-btn is-sm" data-qb-cpreset="all">全部章节</button>
        </div>
      </div>
      <div class="qb-chap-grid">
        ${list.map((c) => `<label><input type="checkbox" value="${esc(c.label)}"${picked.has(c.label) ? ' checked' : ''}><span>${esc(c.cn)} ${esc(c.label.slice(c.cn.length).trim())}</span></label>`).join('')}
        <label><input type="checkbox" value="跨章综合"${picked.has('跨章综合') ? ' checked' : ''}><span>跨章综合（允许跨章结合）</span></label>
      </div>
    </div>`;

    const boxes = () => Array.from(host.querySelectorAll('input[type="checkbox"]'));
    const syncCount = () => {
      const checked = boxes().filter((b) => b.checked).map((b) => b.value);
      const cntEl = host.querySelector('[data-qb-chap-cnt]');
      if (cntEl) cntEl.textContent = checked.length ? `· 已选 ${summarizeChapters(checked, chapters)}` : '· 未选表示不限（全部章节）';
    };
    host.addEventListener('change', syncCount);
    host.addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-qb-cpreset]');
      if (!btn) return;
      const preset = btn.dataset.qbCpreset;
      const target = preset === 'first8' ? new Set(first8)
        : preset === 'class' ? new Set(classLabels)
          : new Set([...allLabels, '跨章综合']);
      boxes().forEach((b) => { b.checked = target.has(b.value); });
      syncCount();
    });
    syncCount();
    return {
      get: () => boxes().filter((b) => b.checked).map((b) => b.value),
      set: (arr) => {
        const s = new Set(Array.isArray(arr) && arr.length ? arr : first8);
        boxes().forEach((b) => { b.checked = s.has(b.value); });
        syncCount();
      },
    };
  }

  // 「向新演武场」手绘山水建筑全景横幅＋阵营景泰蓝徽章 HUD（学生页顶部，双堡状态锚定于实景）
  function cityArenaHeroHtml(d) {
    const c = d.counts || {};
    const ph = d.phase || 'lobby';
    const stepMeta = PHASE_STEPS.find((s) => s.id === ph) || { no: '1', label: ph };
    const isA = d.team === 'a';
    const isB = d.team === 'b';
    const aStat = ph === 'authoring' ? `已出 ${c.q_a || 0}/${c.team_a || 0} 题`
      : ph === 'answering' || ph === 'voting' ? `已交 ${c.sub_a || 0}/${c.team_a || 0} 人`
        : ph === 'revealed' && d.summary ? `${fmtNum(d.summary.avg_pct_a, ' 分')}` : `${c.team_a || 0} 人在阵`;
    const bStat = ph === 'authoring' ? `已出 ${c.q_b || 0}/${c.team_b || 0} 题`
      : ph === 'answering' || ph === 'voting' ? `已交 ${c.sub_b || 0}/${c.team_b || 0} 人`
        : ph === 'revealed' && d.summary ? `${fmtNum(d.summary.avg_pct_b, ' 分')}` : `${c.team_b || 0} 人在阵`;
    return `<section class="qb-city-hero" aria-label="向新演武场实时态势">
      <img class="qb-city-art" src="/img/qb/arena-banner.jpg" alt="" aria-hidden="true">
      <div class="qb-city-veil" aria-hidden="true"></div>
      <div class="qb-city-top">
        <div class="qb-city-brand">
          ${d.team ? crestImgHtml(d.team, 46, 'is-hero-emblem') : '<span class="qb-city-emblem" aria-hidden="true">演</span>'}
          <div class="qb-city-heading">
            <span class="qb-city-sub">${esc(d.courseTitle || '习近平经济思想概论')} · 向新演武场</span>
            <h1 class="qb-city-title">${esc(d.room_name || '出题／答题攻防战')}</h1>
          </div>
        </div>
        <div class="qb-city-right">
          <span class="qb-city-user${isA ? ' is-a' : isB ? ' is-b' : ''}">
            <i class="qb-team-dot" aria-hidden="true"></i>
            <b>${esc(d.name || '同学')}</b>
            <em>${esc(teamLabel(d.team, true))}</em>
          </span>
          <a class="qb-city-back" href="/">返回课堂</a>
        </div>
      </div>
      <div class="qb-city-dock">
        <div class="qb-fort-plaque is-a${isA ? ' is-mine' : ''}">
          ${crestImgHtml('a', 42, 'is-dock')}
          <div>
            <small>青岚堡 · A 组${isA ? '（本阵）' : ''}</small>
            <b data-qb-live-a>${esc(aStat)}</b>
          </div>
        </div>
        <div class="qb-round-seal">
          <span class="qb-round-no">第 ${esc(stepMeta.no)} 幕</span>
          <strong class="qb-round-name">${esc(stepMeta.label)}</strong>
          ${d.stage_ends_at ? `<span class="qb-round-sep" aria-hidden="true"></span>${timerBadgeHtml(d.stage_ends_at, '', 'is-bare')}` : ''}
        </div>
        <div class="qb-fort-plaque is-b${isB ? ' is-mine' : ''}">
          <div>
            <small>赤霞关 · B 组${isB ? '（本阵）' : ''}</small>
            <b data-qb-live-b>${esc(bStat)}</b>
          </div>
          ${crestImgHtml('b', 42, 'is-dock')}
        </div>
      </div>
    </section>`;
  }

  // 投票票数拔河进度条（学生端与教师端共用）
  function voteTugHtml(votes, showTeamSplit = false) {
    const v = votes || { void: 0, keep: 0, total: 0 };
    const vn = Number(v.void) || 0;
    const kn = Number(v.keep) || 0;
    const tot = vn + kn;
    const vPct = tot ? Math.round((vn * 100) / tot) : 50;
    const kPct = tot ? 100 - vPct : 50;
    return `<div class="qb-vote-meter">
      <div class="qb-vote-labels">
        <span class="is-void">✕ 投「废题」<b>${vn}</b> 票${tot ? ` (${vPct}%)` : ''}</span>
        <span class="is-tot">已投票 ${tot} 人</span>
        <span class="is-keep">✓ 投「有效」<b>${kn}</b> 票${tot ? ` (${kPct}%)` : ''}</span>
      </div>
      <div class="qb-vote-track">
        <span class="is-void" style="width:${tot ? vPct : 50}%"></span>
        <span class="is-keep" style="width:${tot ? kPct : 50}%"></span>
      </div>
      ${showTeamSplit && tot > 0 ? `<div class="qb-vote-split">
        <span>青岚队(A)：废 <b>${v.void_a || 0}</b> / 留 <b>${v.keep_a || 0}</b></span>
        <span>赤霞队(B)：废 <b>${v.void_b || 0}</b> / 留 <b>${v.keep_b || 0}</b></span>
      </div>` : ''}
    </div>`;
  }

  function rulingBadgeHtml(src) {
    const meta = RULING_META[src];
    if (!meta) return '';
    return `<span class="qb-chip ${meta.cls}">${src && src.startsWith('veto_') ? `${QB_SVG.gavel} ` : ''}${esc(meta.label)}</span>`;
  }

  // 切屏监控汇总与表格（工作台与课堂完整版共用）
  function focusMonitorHtml(b, filterMode = 'all', isCompact = false) {
    const fs = b.focus_summary || { total_switches: 0, switched_students: 0, away_now_count: 0, total_away_sec: 0 };
    const members = (b.members || []).slice().sort((a, x) =>
      Number(Boolean(x.currently_away)) - Number(Boolean(a.currently_away))
      || (Number(x.switch_count) || 0) - (Number(a.switch_count) || 0)
      || (Number(x.away_seconds) || 0) - (Number(a.away_seconds) || 0)
      || a.sid.localeCompare(x.sid));
    const list = members.filter((m) => {
      if (filterMode === 'switched') return (Number(m.switch_count) || 0) > 0;
      if (filterMode === 'away') return Boolean(m.currently_away);
      return true;
    });
    const maxSingle = members.reduce((mx, m) => Math.max(mx, ...(m.focus_logs || []).map((l) => Number(l.duration_sec) || 0)), 0);
    return `<div class="qb-focus-panel">
      <div class="qb-focus-kpis">
        <div class="qb-hud-pill"><span class="qb-hud-ico is-rust">次</span><div><small>累计切屏总次数</small><b>${fs.total_switches || 0} 次</b></div></div>
        <div class="qb-hud-pill"><span class="qb-hud-ico is-amber">人</span><div><small>触发切屏人数</small><b>${fs.switched_students || 0} / ${members.length} 人</b></div></div>
        <div class="qb-hud-pill${fs.away_now_count > 0 ? ' is-alert' : ''}"><span class="qb-hud-ico ${fs.away_now_count > 0 ? 'is-rust' : 'is-jade'}">态</span><div><small>当前正在离页</small><b>${fs.away_now_count || 0} 人</b></div></div>
        <div class="qb-hud-pill"><span class="qb-hud-ico is-jade">时</span><div><small>累计离页时长</small><b>${fmtDur(fs.total_away_sec || 0)}</b></div></div>
        ${!isCompact ? `<div class="qb-hud-pill"><span class="qb-hud-ico is-gold">峰</span><div><small>最长单次离页</small><b>${fmtDur(maxSingle)}</b></div></div>` : ''}
      </div>
      <p class="qb-focus-note">${QB_SVG.eye} <b>线上考试防作弊试点说明：</b>仅在「互攻答题」阶段且交卷前，当学生切出浏览器标签页、切到其他应用窗口或锁屏退至后台时自动记录起止时间与离页秒数（同一次切换自动去重，交卷后自动停止记录）。</p>
      ${!isCompact ? `<div class="qb-toolbar" style="margin-bottom:10px;">
        <button type="button" class="qb-btn is-sm${filterMode === 'all' ? ' is-primary' : ''}" data-qb-ffilter="all">全部同学 (${members.length})</button>
        <button type="button" class="qb-btn is-sm${filterMode === 'switched' ? ' is-primary' : ''}" data-qb-ffilter="switched">有切屏记录 (${members.filter((m) => (m.switch_count || 0) > 0).length})</button>
        <button type="button" class="qb-btn is-sm${filterMode === 'away' ? ' is-danger' : ''}" data-qb-ffilter="away"><i class="qb-live-dot" aria-hidden="true"></i>当前离页中 (${members.filter((m) => m.currently_away).length})</button>
      </div>` : ''}
      ${list.length ? `<div class="qb-table-wrap"><table class="qb-table">
        <thead><tr><th>组别</th><th>姓名</th><th>学号</th><th>答题状态</th><th>切屏次数</th><th>累计离页</th><th>最近切屏</th><th>切屏时间明细</th></tr></thead>
        <tbody>${list.map((m) => {
          const sw = Number(m.switch_count) || 0;
          const logs = Array.isArray(m.focus_logs) ? m.focus_logs : [];
          return `<tr class="${m.currently_away ? 'is-away-row' : sw >= 3 ? 'is-warn-row' : ''}">
            <td><span class="qb-chip ${teamCls(m.team)}">${teamLabel(m.team, false)}</span></td>
            <td><b>${esc(m.name)}</b></td>
            <td>${esc(m.sid)}</td>
            <td>${m.currently_away ? '<span class="qb-chip is-bad"><i class="qb-live-dot" aria-hidden="true"></i>当前离页中</span>' : m.answered ? '<span class="qb-chip is-ok">已交卷</span>' : '<span class="qb-chip is-a">答题在页</span>'}</td>
            <td><b style="color:${sw > 0 ? 'var(--qb-b)' : 'var(--qb-ok)'};">${sw} 次</b></td>
            <td>${sw > 0 ? `<b>${fmtDur(m.away_seconds)}</b>` : '0 秒'}</td>
            <td>${m.last_switch_at ? fmtClock(m.last_switch_at) : '—'}</td>
            <td style="white-space:normal;min-width:210px;">${logs.length ? `<details class="qb-flog-det"><summary>展开 ${logs.length} 条记录</summary><ul>${logs.map((l) => `<li>${fmtClock(l.left_at)} → ${l.back_at ? fmtClock(l.back_at) : '<b style="color:var(--qb-b);">尚未返回</b>'} · <b>${fmtDur(l.duration_sec)}</b> · ${esc(REASON_LABEL[l.reason] || l.reason || '切屏')}</li>`).join('')}</ul></details>` : '<span style="color:var(--qb-muted);">无离页记录</span>'}</td>
          </tr>`;
        }).join('')}</tbody>
      </table></div>` : '<p style="color:var(--qb-muted);margin:8px 0 0;">当前筛选下暂无切屏监控记录。</p>'}
    </div>`;
  }

  function stepperHtml(phase, stagePlan) {
    const plan = { ...DEFAULT_STAGE_PLAN, ...(stagePlan || {}) };
    const idx = Math.max(0, PHASE_STEPS.findIndex((s) => s.id === phase));
    return `<ol class="qb-stepper" aria-label="攻防战阶段进度">${PHASE_STEPS.map((s, i) => {
      const cls = i < idx ? 'is-done' : i === idx ? 'is-now' : '';
      const mins = Number(plan[s.id]);
      const subText = mins > 0 ? `约 ${mins} 分钟` : s.sub;
      return `<li class="qb-step ${cls}"><b>${i < idx ? QB_SVG.check : s.no}</b><div><span>${esc(s.label)}</span><small>${esc(subText)}</small></div></li>`;
    }).join('')}</ol>`;
  }

  // 公开透明的计分与胜负方案（面向学生全程公开，含公式与公平说明）
  function scoringSchemeHtml(openDefault, pts = 5, thr = 3, allowedChapters = [], allChapters = []) {
    const scopeTxt = summarizeChapters(allowedChapters, allChapters);
    return `<details class="qb-scheme"${openDefault ? ' open' : ''}>
      <summary class="qb-scheme-summary">
        <span>${QB_SVG.scale} <b>公平计分与胜负方案</b> · 每题 ${pts} 分折算百分制 · <b>均分更低者败</b> · 举报 ≥${thr} 次进投票 · ${esc(scopeTxt)}</span>
        <span class="qb-chip is-gold">展开 / 收起细则</span>
      </summary>
      <div class="qb-scheme-grid">
        <div class="qb-scheme-item">
          <h4>① 每题基础分与百分制折算（消除双方题数不等）</h4>
          <span class="qb-scheme-formula">原始分 = 答对题数 k × ${pts} 分 ｜ 百分制 = (k ÷ 对方有效题总数 M) × 100</span>
          默认作答对方组全部有效题。即使 A／B 两组有效题数不同（如 18 题 vs 15 题），全部答对均记 100.0 分，消除题量差异。
        </div>
        <div class="qb-scheme-item">
          <h4>② 组内均分口径（消除人数不等与缺交影响）</h4>
          <span class="qb-scheme-formula">本组答题均分 = 本组所有「已交卷」同学百分制得分的算术平均</span>
          分组后晚进入的同学自动补入人数较少一组；未交卷同学单独记录，<b>不拉低队友均分</b>，保证两队公平竞争。
        </div>
        <div class="qb-scheme-item">
          <h4>③ 攻防胜负判定（反向压分制 · 允许用 AI）</h4>
          <span class="qb-scheme-formula">若 B 组均分 ＜ A 组均分 → A 组胜出；若 A 组均分 ＜ B 组均分 → B 组胜出</span>
          出题与答题均可借助 AI。哪组被压得均分更低，说明对方出的题更能难倒 AI 与对手，对方组得分获胜！
        </div>
        <div class="qb-scheme-item">
          <h4>④ 限定范围与举报废题审核闸门</h4>
          <span class="qb-scheme-formula">本学期出题范围：${esc(scopeTxt)}</span>
          答题时若遇超纲、错答或歧义题可点「举报废题」。被不同对手举报满 <b>${thr} 次</b>将自动挂起，<b>未经老师人工审核通过绝不计入 M 与最终均分</b>；审核后分数自动重算。
        </div>
      </div>
    </details>`;
  }

  function victoryBannerHtml(summary, myTeam) {
    const w = (summary && summary.winner) || 'none';
    const pa = summary && summary.avg_pct_a != null ? Number(summary.avg_pct_a) : null;
    const pb = summary && summary.avg_pct_b != null ? Number(summary.avg_pct_b) : null;
    const diff = pa != null && pb != null ? Math.abs(Math.round((pa - pb) * 10) / 10) : null;
    let cls = '';
    let headline = '攻防战已揭晓';
    let detail = '尚缺有效题目或交卷记录，暂无法判定双方胜负。';
    if (w === 'a') {
      cls = '';
      headline = 'A 组 · 青岚队 获胜！';
      detail = `B 组答 A 组题均分 ${pb} 分，低于 A 组答 B 组题均分 ${pa} 分（压低 ${diff} 分）—— A 组题库更具杀伤力！`;
    } else if (w === 'b') {
      cls = 'is-b';
      headline = 'B 组 · 赤霞队 获胜！';
      detail = `A 组答 B 组题均分 ${pa} 分，低于 B 组答 A 组题均分 ${pb} 分（压低 ${diff} 分）—— B 组题库更具杀伤力！`;
    } else if (w === 'tie') {
      cls = 'is-tie';
      headline = '势均力敌 · 双方打平！';
      detail = `双方答题均分同为 ${pa} 分，出题与破题旗鼓相当！`;
    }
    const mineNote = myTeam && (w === 'a' || w === 'b')
      ? (myTeam === w ? ' 恭喜你所在的队伍赢得本场攻防战！' : ' 虽败犹荣，复盘对手神题收获更大！')
      : '';
    const excl = (Number(summary && summary.pending_count) || 0) + (Number(summary && summary.void_count) || 0);
    return `<section class="qb-victory ${cls}">
      <p class="qb-victory-kicker">FINAL RESULT · 攻防胜负揭晓</p>
      <h2>${esc(headline)}</h2>
      <p>${esc(detail + mineNote)}</p>
      ${excl > 0 ? `<p style="margin-top:8px;font-size:12.5px;opacity:.82;">※ 公平计分提示：本次有 ${excl} 道待审／已判废题目未计入均分与总题数。</p>` : ''}
    </section>`;
  }

  function duelScoreboardHtml(result, counts, phase) {
    const r = result || {};
    const c = counts || {};
    const win = phase === 'revealed' ? r.winner : '';
    const pts = Number(r.points_per_q) || 5;
    const teamCard = (side) => {
      const isA = side === 'a';
      const meta = TEAM_META[side];
      const totalMem = Number(isA ? c.team_a : c.team_b) || 0;
      const qCnt = Number(isA ? (r.active_a != null ? r.active_a : c.q_a) : (r.active_b != null ? r.active_b : c.q_b)) || 0;
      const subCnt = Number(isA ? (r.submitted_a != null ? r.submitted_a : c.sub_a) : (r.submitted_b != null ? r.submitted_b : c.sub_b)) || 0;
      const avgPct = isA ? r.avg_pct_a : r.avg_pct_b;
      const avgRaw = isA ? r.avg_raw_a : r.avg_raw_b;
      const maxRaw = isA ? r.max_raw_a : r.max_raw_b;
      const oppActive = Number(isA ? r.active_b : r.active_a) || 0;
      const pctBar = totalMem ? Math.min(100, Math.round(((phase === 'authoring' ? qCnt : subCnt) * 100) / totalMem)) : 0;
      const showScore = phase === 'revealed' || (avgPct != null && c._teacher);
      return `<article class="qb-team-box ${meta.cls}${win === side ? ' is-win' : ''}">
        <div class="qb-team-head">
          <span class="qb-team-name">${crestImgHtml(side, 32, 'is-inline')}${esc(meta.name)}${win === side ? ` <span class="qb-chip is-gold">${QB_SVG.trophy} 胜队</span>` : ''}</span>
          <span class="qb-chip">${totalMem} 人</span>
        </div>
        ${showScore ? `
          <div class="qb-score-big">${fmtNum(avgPct)}<small>分（百分制答题均分）</small></div>
          <div class="qb-score-sub">原始均分 ${fmtNum(avgRaw)} / ${maxRaw != null ? maxRaw : oppActive * pts}（每题 ${pts} 分 · 答对方 ${oppActive} 道有效题 · 已交卷 ${subCnt} 人）</div>
        ` : `
          <div class="qb-score-sub" style="margin-top:4px;">
            ${phase === 'lobby' ? `已分入本组 <b>${totalMem}</b> 人，等候老师开启出题` :
              phase === 'authoring' ? `已提交题目 <b>${qCnt}</b> / ${totalMem} 人` :
              `已交卷 <b>${subCnt}</b> / ${totalMem} 人 · 本组有效题库 ${qCnt} 题`}
          </div>
          ${phase !== 'lobby' ? `<div class="qb-prog"><i style="width:${pctBar}%"></i></div>` : ''}
        `}
        <div class="qb-score-sub" style="margin-top:8px;">本组出题有效题库：<b>${qCnt} 题</b>${c._teacher ? ` · 本组已交卷：<b>${subCnt} 人</b>` : ''}</div>
      </article>`;
    };
    return `<div class="qb-duel-bar">${teamCard('a')}${teamCard('b')}</div>`;
  }

  function distBarsHtml(options, answer, dist, myChoice, hideAnswer) {
    const arr = Array.isArray(dist) ? dist : [0, 0, 0, 0];
    const total = arr.reduce((s, n) => s + (Number(n) || 0), 0);
    return `<div class="qb-dist-list">${(options || []).map((opt, idx) => {
      const cnt = Number(arr[idx]) || 0;
      const pct = total ? Math.round((cnt * 100) / total) : 0;
      const isRight = !hideAnswer && Number(answer) === idx;
      const isMine = myChoice != null && Number(myChoice) === idx;
      const cls = isRight ? 'is-right' : (isMine && !hideAnswer ? 'is-wrong-mine' : '');
      return `<div class="qb-dist-row ${cls}">
        <span class="qb-dist-fill" style="width:${pct}%"></span>
        <span class="qb-dist-text"><b>${LETTERS[idx]}.</b><span>${esc(opt)}</span>
          ${isRight ? '<span class="qb-chip is-ok">✓ 标准答案</span>' : ''}
          ${isMine ? `<span class="qb-chip ${isRight ? 'is-ok' : 'is-bad'}">你的选择</span>` : ''}
        </span>
        <span class="qb-dist-stat">${total ? `${cnt} 人 (${pct}%)` : '0 人'}</span>
      </div>`;
    }).join('')}</div>`;
  }

  // 错题复盘排序：严格按错误人数由多到少（wrong DESC → 错误率高/正答率低 → 作答人数多 → id）
  function sortForReview(list) {
    return (list || []).slice().sort((a, b) => {
      const sa = a.stats || a;
      const sb = b.stats || b;
      const wa = Number(sa.wrong) || 0;
      const wb = Number(sb.wrong) || 0;
      if (wb !== wa) return wb - wa;
      const aa = sa.accuracy == null ? 999 : Number(sa.accuracy);
      const ab = sb.accuracy == null ? 999 : Number(sb.accuracy);
      if (aa !== ab) return aa - ab;
      const na = Number(sa.answered) || 0;
      const nb = Number(sb.answered) || 0;
      if (nb !== na) return nb - na;
      return Number(a.id || 0) - Number(b.id || 0);
    });
  }

  function topTrapOf(q) {
    const dist = (q.stats && q.stats.dist) || q.dist || [0, 0, 0, 0];
    let bestIdx = -1;
    let bestCnt = 0;
    dist.forEach((cnt, idx) => {
      const n = Number(cnt) || 0;
      if (idx !== Number(q.answer) && n > bestCnt) { bestCnt = n; bestIdx = idx; }
    });
    return bestIdx >= 0 ? { idx: bestIdx, letter: LETTERS[bestIdx], count: bestCnt } : null;
  }

  function wrongRateText(stats) {
    const ans = Number(stats && stats.answered) || 0;
    const wrong = Number(stats && stats.wrong) || 0;
    if (!ans) return '暂无作答';
    const rate = Math.round((wrong * 1000) / ans) / 10;
    return `错 ${wrong} / ${ans} 人（错误率 ${rate}%）`;
  }

  function reviewCardHtml(q, rankIdx, opts = {}) {
    const stats = q.stats || { answered: 0, right: 0, wrong: 0, accuracy: null, dist: [0, 0, 0, 0] };
    const trap = topTrapOf(q);
    const hideSensitive = Boolean(opts.hideSensitive);
    const team = q.team || opts.fallbackTeam || '';
    const openProjBtn = opts.projHref
      ? `<a class="qb-btn is-sm is-gold" href="${esc(opts.projHref)}" target="_blank" rel="noopener">${QB_SVG.screen} 大屏复盘本题 ↗</a>`
      : opts.projIndex != null
        ? `<button type="button" class="qb-btn is-sm is-gold" data-qb-proj-at="${opts.projIndex}">${QB_SVG.screen} 从本题全屏复盘</button>`
        : '';
    return `<article class="qb-q-card" data-qb-revq="${q.id}">
      <div class="qb-review-head">
        <div class="qb-review-author">
          <span class="qb-review-rank">复盘第 ${rankIdx + 1} 题 · ${esc(wrongRateText(stats))}</span>
          <span class="qb-team-pill ${teamCls(team)}"><i aria-hidden="true"></i>${esc(teamLabel(team, true))}</span>
          <span>出题人：<b>${esc(q.author_name || '同学')}</b>${!hideSensitive && q.author_sid ? `<small style="color:var(--qb-muted);font-weight:500;">（${esc(q.author_sid)}）</small>` : ''}</span>
        </div>
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          <span class="qb-chip">${esc(q.chapter || '')}</span>
          ${openProjBtn}
        </div>
      </div>
      <p class="qb-q-stem">${esc(q.stem)}</p>
      ${distBarsHtml(q.options, q.answer, stats.dist, opts.myChoice != null ? opts.myChoice : null, false)}
      ${trap ? `<div class="qb-trap-pill">${QB_SVG.alert} 头号陷阱项：${trap.letter} 项（误导了 ${trap.count} 位对手）</div>` : ''}
      <div class="qb-explain-box">
        <p><b>✓ 标准答案 ${LETTERS[q.answer] || '—'} · 权威解析：</b>${esc(q.explain)}</p>
        ${q.review_note ? `<p style="color:var(--qb-warn);"><b>教师审核说明：</b>${esc(q.review_note)}</p>` : ''}
      </div>
      ${q.ai_note ? `<div class="qb-ai-note"><b>出题人 AI 试测笔记：</b>${esc(q.ai_note)}</div>` : ''}
    </article>`;
  }

  function honorsHtml(topAuthors, topSolvers) {
    const authors = (topAuthors || []).slice(0, 3);
    const solvers = (topSolvers || []).slice(0, 3);
    return `<div class="qb-two-col">
      <section class="qb-card" style="margin:0;">
        <h2>坑 AI 出题王 Top 3</h2>
        <p style="margin:-4px 0 12px;font-size:12.5px;color:var(--qb-muted);">按有效题对手正答率由低到高排名（最能难倒 AI 与对手）</p>
        ${authors.length ? `<ol class="qb-rank-list">${authors.map((a, i) => `
          <li class="qb-rank-item">
            <div style="display:flex;gap:10px;min-width:0;flex:1;">
              <span class="qb-rank-no">${i + 1}</span>
              <div style="min-width:0;flex:1;">
                <div style="font-weight:700;font-size:14px;">${esc(a.author_name || '匿名')} <span class="qb-chip ${teamCls(a.team)}">${teamLabel(a.team, false)}</span></div>
                <div class="qb-rank-stem" title="${esc(a.stem)}">${esc(a.stem)}</div>
              </div>
            </div>
            <div style="text-align:right;flex:none;">
              <b style="color:var(--qb-b);font-size:14px;">正答率 ${fmtNum(a.accuracy, '%')}</b>
              <div style="font-size:11.5px;color:var(--qb-muted);">坑倒 ${a.wrong || 0}/${a.answered || 0} 人</div>
            </div>
          </li>`).join('')}</ol>` : '<p style="color:var(--qb-muted);font-size:13.5px;">暂无已作答的有效题目。</p>'}
      </section>
      <section class="qb-card" style="margin:0;">
        <h2>破题高手 Top 3</h2>
        <p style="margin:-4px 0 12px;font-size:12.5px;color:var(--qb-muted);">按对方有效题百分制得分由高到低、交卷先后排名</p>
        ${solvers.length ? `<ol class="qb-rank-list">${solvers.map((s, i) => `
          <li class="qb-rank-item">
            <div style="display:flex;gap:10px;align-items:center;">
              <span class="qb-rank-no">${i + 1}</span>
              <div>
                <div style="font-weight:700;font-size:14px;">${esc(s.name || '匿名')} <span class="qb-chip ${teamCls(s.team)}">${teamLabel(s.team, false)}</span></div>
                <div style="font-size:12px;color:var(--qb-muted);">答对 ${s.correct}/${s.total} 题 · 原始分 ${fmtNum(s.raw)}</div>
              </div>
            </div>
            <b style="color:var(--qb-a);font-size:16px;font-variant-numeric:tabular-nums;">${fmtNum(s.pct)} 分</b>
          </li>`).join('')}</ol>` : '<p style="color:var(--qb-muted);font-size:13.5px;">暂无交卷记录。</p>'}
      </section>
    </div>`;
  }

  /* ========================================================================
   *  模式一：学生端（/xjp-economy/cases/qb01.html）
   * ======================================================================== */
  function initStudent(host, config) {
    let backend = null;
    try { backend = window.ClassLive && window.ClassLive.create(config); } catch (e) { console.error(e); }
    if (!backend) {
      host.innerHTML = `<div class="qb-card"><h2>课堂后台尚未开通</h2><p>请返回首页重新进入或联系任课教师。</p><a class="qb-btn" href="/">← 返回我的课堂</a></div>`;
      return;
    }

    const params = new URLSearchParams(location.search);
    const previewRoom = Number(params.get('preview')) || 0;
    const urlRoom = Number(params.get('room')) || 0;
    const unit = config.unit || 'qb01';
    const last = loadLS('classlive-student', {});
    const own = loadLS(`classlive-student:${config.course}:${unit}`, null);
    const identity = (last.course === config.course && last.chapter === unit) || !(own && own.classroom) ? last : own;
    const roomId = previewRoom || urlRoom || Number(identity.classroom) || 0;
    const chapters = config.chapters || [];

    const st = {
      data: null,
      renderedKey: '',
      draftKey: '',
      ansDraftKey: '',
      localAnswers: {},
      reviewFilter: 'all',
      flagTargetId: null,
      flagTag: 'wrong_key',
      pollTimer: 0,
      busy: false,
    };

    const renderFatal = (title, text) => {
      host.innerHTML = `<div class="qb-topbar">
        <div class="qb-brand"><span class="qb-seal">攻</span><div class="qb-brand-text"><p class="qb-kicker">${esc(config.courseTitle || '习近平经济思想概论')}</p><h1>出题／答题攻防战</h1></div></div>
        <div class="qb-topbar-right"><a class="qb-back" href="/">← 返回我的课堂</a></div>
      </div>
      <div class="qb-card" style="text-align:center;padding:36px 20px;">
        <h2>${esc(title)}</h2>
        <p style="color:var(--qb-muted);max-width:500px;margin:8px auto 18px;">${esc(text)}</p>
        <a class="qb-btn is-primary" href="/">返回首页「我的课堂」</a>
      </div>`;
    };

    if (!roomId) {
      renderFatal('请从「我的课堂」进入本作业', '未能识别当前攻防战课堂编号，请回到首页登录后点击「出题／答题攻防战」卡片进入。');
      return;
    }
    try { localStorage.setItem(`qb-auto-entered:${roomId}`, String(Date.now())); } catch (e) { /* 忽略 */ }

    const syncLiveCounts = (d) => {
      syncClock(d.server_now);
      const c = d.counts || {};
      host.querySelectorAll('[data-qb-live-joined]').forEach((el) => { el.textContent = String(c.joined || 0); });
      host.querySelectorAll('[data-qb-live-qa]').forEach((el) => { el.textContent = `${c.q_a || 0} / ${c.team_a || 0}`; });
      host.querySelectorAll('[data-qb-live-qb]').forEach((el) => { el.textContent = `${c.q_b || 0} / ${c.team_b || 0}`; });
      host.querySelectorAll('[data-qb-live-sa]').forEach((el) => { el.textContent = `${c.sub_a || 0} / ${c.team_a || 0}`; });
      host.querySelectorAll('[data-qb-live-sb]').forEach((el) => { el.textContent = `${c.sub_b || 0} / ${c.team_b || 0}`; });
      host.querySelectorAll('[data-qb-timer]').forEach((el) => {
        el.setAttribute('data-qb-timer', d.stage_ends_at || '');
        const prefix = el.getAttribute('data-qb-tprefix') || '本环节剩余';
        const info = formatCountdown(d.stage_ends_at);
        if (!info) { el.textContent = `⏱ ${prefix}：未计时`; el.style.opacity = '.7'; el.classList.remove('is-warn', 'is-urgent', 'is-over'); }
        else { el.textContent = `⏱ ${prefix} ${info.text}`; el.style.opacity = ''; el.classList.remove('is-warn', 'is-urgent', 'is-over'); if (info.cls) el.classList.add(info.cls); }
      });
    };

    const stateSignature = (d) => {
      const oppSig = (d.opp_questions || []).map((q) => `${q.id}:${q.is_pending ? 1 : 0}:${q.my_flag ? q.my_flag.tag : ''}`).join(',');
      const voteSig = (d.vote_questions || []).map((q) => `${q.id}:${q.status}:${q.ruling_source || ''}:${q.my_vote || ''}:${(q.votes && q.votes.void) || 0}/${(q.votes && q.votes.keep) || 0}`).join(',');
      const mq = d.my_question ? `${d.my_question.id}:${d.my_question.status}:${d.my_question.review_note || ''}` : 'none';
      const ms = d.my_submission && d.my_submission.submitted ? 'sub' : 'open';
      return [d.phase, d.team || '', mq, ms, oppSig, voteSig, (d.summary && d.summary.recalc_at) || '', d.topic_note || '', JSON.stringify(d.allowed_chapters || [])].join('|');
    };

    // 互攻答题阶段切屏／离页监控器（线上考试防作弊试运行：严格仅在 answering 且未交卷、非预览态启用）
    let awaySince = 0;
    let awayReason = '';
    let blurDebounce = 0;
    const isFocusMonitoring = () => Boolean(
      st.data && !st.data.preview && st.data.phase === 'answering'
      && !(st.data.my_submission && st.data.my_submission.submitted)
    );
    const sendFocus = (evType, reason, durSec = 0) => {
      backend.rpc('ck_qb_focus_log', {
        p_classroom: roomId,
        p_event: evType,
        p_reason: reason,
        p_duration_sec: durSec,
      }).catch(() => {});
    };
    const markFocusLeave = (reason) => {
      if (!isFocusMonitoring() || awaySince) return;
      awaySince = Date.now();
      awayReason = reason || 'hidden';
      sendFocus('leave', awayReason, 0);
    };
    const markFocusReturn = () => {
      clearTimeout(blurDebounce);
      if (!awaySince) return;
      const dur = Math.max(1, Math.min(7200, Math.round((Date.now() - awaySince) / 1000)));
      const rsn = awayReason || 'hidden';
      awaySince = 0;
      awayReason = '';
      if (st.data && !st.data.preview && st.data.phase === 'answering') {
        sendFocus('return', rsn, dur);
      }
    };
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) markFocusLeave('hidden');
      else markFocusReturn();
    });
    window.addEventListener('blur', () => {
      if (!isFocusMonitoring()) return;
      clearTimeout(blurDebounce);
      blurDebounce = setTimeout(() => {
        if (!document.hasFocus()) markFocusLeave(document.hidden ? 'hidden' : 'blur');
      }, 220);
    });
    window.addEventListener('focus', () => markFocusReturn());
    window.addEventListener('pagehide', () => { if (!awaySince) markFocusLeave('pagehide'); });

    function renderStudentFull(d) {
      syncClock(d.server_now);
      st.data = d;
      st.draftKey = `qb-draft:${roomId}:${d.sid || 'me'}`;
      st.ansDraftKey = `qb-ans:${roomId}:${d.sid || 'me'}`;
      st.localAnswers = loadLS(st.ansDraftKey, {});

      const c = d.counts || {};
      const headerHtml = cityArenaHeroHtml({ ...d, courseTitle: config.courseTitle || '习近平经济思想概论' });

      const previewBanner = d.preview
        ? `<div class="qb-banner is-info"><div><b>学生测试版预览：</b>你正以教师身份预览学生界面，界面实时同步当前阶段，提交动作不会写入真实学生成绩。</div></div>` : '';
      const topicBanner = d.topic_note
        ? `<div class="qb-banner is-info"><div><b>本次出题范围与要求：</b>${esc(d.topic_note)}${d.deadline ? `　<span class="qb-chip">截止 ${esc(fmtTime(d.deadline))}</span>` : ''}</div></div>` : '';

      let bodyHtml = '';
      if (d.phase === 'lobby') {
        bodyHtml = `<section class="qb-card" style="text-align:center;padding:34px 20px;">
          <p class="qb-kicker">WAITING ROOM · 集结候场</p>
          <h2 style="font-size:21px;margin-bottom:8px;">${d.team ? `你已被随机分入「${esc(teamLabel(d.team, true))}」` : '你已签到在线，正在等候老师随机分组'}</h2>
          <p style="color:var(--qb-muted);max-width:560px;margin:0 auto 18px;">
            当前已有 <b data-qb-live-joined style="color:var(--qb-a);font-size:17px;">${c.joined || 0}</b> 位同学进入本次攻防战。
            ${d.team ? `A 组 ${c.team_a || 0} 人 · B 组 ${c.team_b || 0} 人。老师点击「开启出题」后，本页将自动切换至出题工作台，无需刷新。` : '老师点击随机分组后，系统将自动把在线同学均分至 A／B 两组并开启出题（迟到同学进入时也会自动补入人数较少的一组）。'}
          </p>
          <button type="button" class="qb-btn" data-qb-refresh>↻ 立即刷新状态</button>
        </section>`;
      } else if (d.phase === 'authoring') {
        const savedQ = d.my_question;
        const draft = savedQ || loadLS(st.draftKey, { chapter: '', stem: '', options: ['', '', '', ''], answer: 0, explain: '', ai_note: '' });
        const opts = Array.isArray(draft.options) && draft.options.length === 4 ? draft.options : ['', '', '', ''];
        const ansIdx = Number.isInteger(Number(draft.answer)) ? Number(draft.answer) : 0;
        const retAlert = savedQ && savedQ.status === 'returned'
          ? `<div class="qb-banner is-warn"><div><b>${QB_SVG.alert} 老师退回了你的题目，请修改后重新提交：</b>${esc(savedQ.review_note || '请优化题干、选项或解析。')}</div></div>` : '';
        const voidAlert = savedQ && savedQ.status === 'void'
          ? `<div class="qb-banner is-bad"><div><b>本题已被老师判为废题：</b>${esc(savedQ.review_note || '')}</div></div>` : '';

        bodyHtml = `
          <div class="qb-banner is-ok" style="align-items:center;">
            <div><b>出题进度：</b>A 组（青岚队）已出 <b data-qb-live-qa>${c.q_a || 0} / ${c.team_a || 0}</b> 题　·　B 组（赤霞队）已出 <b data-qb-live-qb>${c.q_b || 0} / ${c.team_b || 0}</b> 题<br>
            <small style="opacity:.85;">为防泄题，双方出题互不可见；在老师切换至「互攻答题」前，你随时可以修改并重新保存自己的题目。</small></div>
            ${savedQ && savedQ.status === 'active' ? '<span class="qb-chip is-ok">✓ 已提交有效题</span>' : '<span class="qb-chip is-warn">尚未提交</span>'}
          </div>
          ${retAlert}${voidAlert}
          <div class="qb-author-grid">
            <form class="qb-card" data-qb-author-form novalidate>
              <h2>设计我的「坑 AI」选择题（1 题 · ${d.points_per_q || 5} 分）</h2>
              <div class="qb-field">
                <label class="qb-lbl" for="qb-chap"><span>① 关联教材章节（必填）</span><small class="is-ok">${esc(summarizeChapters(d.allowed_chapters, chapters))}</small></label>
                <select id="qb-chap" name="chapter" class="qb-select" required>${chapterOptionsHtml(chapters, draft.chapter || '', d.allowed_chapters)}</select>
              </div>
              <div class="qb-field">
                <label class="qb-lbl" for="qb-stem"><span>② 选择题题干（10—800 字）</span><small data-qb-stem-len>${nonSpaceLen(draft.stem)} 字</small></label>
                <textarea id="qb-stem" name="stem" class="qb-textarea" rows="4" maxlength="800" placeholder="例如：围绕新发展理念、有效市场与有为政府、新质生产力等核心概念设计情景辨析题……">${esc(draft.stem || '')}</textarea>
              </div>
              <div class="qb-field">
                <label class="qb-lbl"><span>③ 四个选项（勾选左侧单选圈设为标准答案）</span><small>A—D 不可留空或重复</small></label>
                <div class="qb-opt-edit-list">${LETTERS.map((L, idx) => `
                  <div class="qb-opt-edit${ansIdx === idx ? ' is-key' : ''}" data-qb-opt-row="${idx}">
                    <label class="qb-key-pick"><input type="radio" name="answer" value="${idx}"${ansIdx === idx ? ' checked' : ''}><span>${L} 项${ansIdx === idx ? '（答案）' : ''}</span></label>
                    <input type="text" class="qb-input" name="opt_${idx}" maxlength="260" placeholder="填写选项 ${L} 内容……" value="${esc(opts[idx] || '')}">
                  </div>`).join('')}
                </div>
              </div>
              <div class="qb-field">
                <label class="qb-lbl" for="qb-exp"><span>④ 权威解析（必填，至少 20 字）</span><small data-qb-exp-len class="${nonSpaceLen(draft.explain) >= 20 ? 'is-ok' : ''}">${nonSpaceLen(draft.explain)} / 20+ 字</small></label>
                <textarea id="qb-exp" name="explain" class="qb-textarea" rows="4" maxlength="1200" placeholder="写明为什么正确答案成立（可引用教材表述或政策原话），并说明至少一个强干扰项为什么错……">${esc(draft.explain || '')}</textarea>
              </div>
              <div class="qb-field">
                <label class="qb-lbl" for="qb-ai"><span>⑤ AI 试测笔记（选填，有机会上大屏展示！）</span><small>记录你怎样把 AI 难倒</small></label>
                <textarea id="qb-ai" name="ai_note" class="qb-textarea" rows="2" maxlength="600" placeholder="例如：用 DeepSeek / 豆包实测时，AI 误选了 C，因为它忽略了题干中的限定条件……">${esc(draft.ai_note || '')}</textarea>
              </div>
              <p data-qb-author-msg role="status" style="margin:0 0 12px;font-size:13.5px;font-weight:600;color:var(--qb-a);"></p>
              <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
                <button type="submit" class="qb-btn is-primary" data-qb-author-submit>${savedQ ? '保存修改并更新题目' : '提交我的题目'}</button>
                <span style="font-size:12px;color:var(--qb-muted);">草稿自动缓存在本机，防误刷新丢失</span>
              </div>
            </form>
            <aside class="qb-preview-box">
              <div class="qb-card" style="margin-bottom:0;">
                <p class="qb-kicker">LIVE PREVIEW · 对手看到的样子</p>
                <div data-qb-preview></div>
                <div class="qb-tips">
                  <strong>如何出出「坑 AI 神题」？</strong>
                  <ul>
                    <li><b>概念微差辨析：</b>把教材里高度相近的两个提法（如“制度型开放”与“要素型开放”）放进具体经济场景。</li>
                    <li><b>因果倒置陷阱：</b>写出听起来很“正确”但因果顺序或主次关系反了的干扰项（AI 极易被高频词带偏）。</li>
                    <li><b>边界条件限定：</b>结合具体案例数据或阶段特征，避免空泛套话；同时确保解析严谨，防止被对手举报成废题！</li>
                  </ul>
                </div>
              </div>
            </aside>
          </div>`;
      } else if (d.phase === 'answering') {
        const opp = oppTeam(d.team);
        const oppQs = d.opp_questions || [];
        const submitted = Boolean(d.my_submission && d.my_submission.submitted);
        const doneCount = oppQs.filter((q) => st.localAnswers[String(q.id)] != null).length;
        const pts = d.points_per_q || 5;

        if (submitted) {
          bodyHtml = `
            <div class="qb-banner is-ok">
              <div><b>你已交卷锁定！</b>提交时间：${esc(fmtTime(d.my_submission.submitted_at))}。
              当前交卷进度：A 组 <b data-qb-live-sa>${c.sub_a || 0} / ${c.team_a || 0}</b> 人 · B 组 <b data-qb-live-sb>${c.sub_b || 0} / ${c.team_b || 0}</b> 人。<br>
              <small>为防止泄题，个人成绩与标准答案将在老师审核完争议题并点击「揭晓结果」后统一公布（本页会自动更新）。</small></div>
              <button type="button" class="qb-btn is-sm" data-qb-refresh>↻ 刷新</button>
            </div>
            <section class="qb-card">
              <h2>已提交作答回执（共 ${oppQs.length} 题）</h2>
              <p style="color:var(--qb-muted);font-size:13.5px;margin-top:-4px;">你在答题中仍可通过下方记录核对已选内容；揭晓后将展示逐题对错、权威解析与你的出题杀伤战报。</p>
              <div class="qb-q-list">${oppQs.map((q, i) => {
                const chosenCanonical = d.my_submission.answers ? d.my_submission.answers[String(q.id)] : null;
                const dispIdx = Array.isArray(q.opt_order) ? q.opt_order.indexOf(Number(chosenCanonical)) : -1;
                return `<div class="qb-q-card" style="padding:13px 16px;">
                  <div class="qb-q-head"><div class="qb-q-meta"><span class="qb-q-no">第 ${i + 1} 题</span><span class="qb-chip">${esc(q.chapter)}</span>${q.is_pending ? '<span class="qb-chip is-warn">老师复核中</span>' : ''}</div>
                  <span class="qb-chip is-a">已选：${dispIdx >= 0 ? LETTERS[dispIdx] : '—'}</span></div>
                  <p class="qb-q-stem" style="font-size:14.5px;margin:0;">${esc(q.stem)}</p>
                </div>`;
              }).join('')}</div>
            </section>`;
        } else {
          bodyHtml = `
            <div class="qb-banner is-info" style="align-items:center;">
              <div><b>正在攻克「${esc(teamLabel(opp, true))}」题库（共 ${oppQs.length} 题 · 每题 ${pts} 分 · 折算百分制）</b><br>
              <small>本阶段可使用 AI 辅助思考；题目顺序与选项顺序均为个人独立乱序。遇到错答、超纲或歧义题，请点右上角「${QB_SVG.flag} 举报废题」。<span style="color:var(--qb-warn);font-weight:600;">（切屏监控试点运行中：离页次数与时长仅供线上考试防作弊测试，不影响本局使用 AI）</span></small></div>
              <span class="qb-chip">A 组已交 <b data-qb-live-sa>${c.sub_a || 0}/${c.team_a || 0}</b> · B 组已交 <b data-qb-live-sb>${c.sub_b || 0}/${c.team_b || 0}</b></span>
            </div>
            ${oppQs.length ? `<div class="qb-q-list">${oppQs.map((q, i) => {
              const picked = st.localAnswers[String(q.id)];
              const flagged = Boolean(q.my_flag);
              return `<article class="qb-q-card${q.is_pending ? ' is-pending' : ''}" data-qb-q="${q.id}">
                <div class="qb-q-head">
                  <div class="qb-q-meta">
                    <span class="qb-q-no">第 ${i + 1} / ${oppQs.length} 题</span>
                    <span class="qb-chip">${esc(q.chapter || '本课内容')}</span>
                    ${q.is_pending ? '<span class="qb-chip is-warn" title="已有同学举报，正待老师人工审核；若判废将自动不计分">⏳ 已入老师复核队列 · 请照常作答</span>' : ''}
                  </div>
                  <button type="button" class="qb-btn is-sm ${flagged ? 'is-danger' : ''}" data-qb-flag-open="${q.id}">
                    ${flagged ? `${QB_SVG.flag} 已举报（${esc(FLAG_LABEL[q.my_flag.tag] || '已反馈')}）· 修改/撤回` : `${QB_SVG.flag} 举报废题`}
                  </button>
                </div>
                <p class="qb-q-stem">${esc(q.stem)}</p>
                <div class="qb-choices">${(q.options || []).map((optText, dispIdx) => {
                  const canonical = Array.isArray(q.opt_order) ? Number(q.opt_order[dispIdx]) : dispIdx;
                  const on = picked != null && Number(picked) === canonical;
                  return `<button type="button" class="qb-choice${on ? ' is-picked' : ''}" data-qb-pick="${q.id}:${canonical}" aria-pressed="${on}">
                    <span class="qb-choice-letter">${LETTERS[dispIdx]}</span><span>${esc(optText)}</span>
                  </button>`;
                }).join('')}</div>
              </article>`;
            }).join('')}</div>
            <div class="qb-submit-bar">
              <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;"><b data-qb-ans-prog>已作答 ${doneCount} / ${oppQs.length} 题</b>${d.stage_ends_at ? timerBadgeHtml(d.stage_ends_at, '剩余') : ''} <small style="color:var(--qb-muted);">全部作答完毕后即可交卷（每人限交一次）</small></div>
              <button type="button" class="qb-btn is-primary" data-qb-submit-ans>确认交卷（锁定答案）</button>
            </div>` : '<div class="qb-card"><p style="color:var(--qb-muted);">对方组暂无可作答的有效题目，请等待老师安排。</p></div>'}`;
        }
        if (d.my_question) {
          bodyHtml += `<details class="qb-rules" style="margin-top:16px;"><summary><span>查看我出的题目（只读）</span><span class="qb-chip ${(STATUS_META[d.my_question.status] || {}).cls || ''}">${esc((STATUS_META[d.my_question.status] || {}).label || d.my_question.status)}</span></summary>
            <div class="qb-rules-body"><p style="margin:0 0 6px;color:var(--qb-ink);font-weight:600;">${esc(d.my_question.stem)}</p>
            <p style="margin:0;">标准答案：<b>${LETTERS[d.my_question.answer] || '—'}</b> · 解析：${esc(d.my_question.explain)}</p></div></details>`;
        }
      } else if (d.phase === 'voting') {
        const vqs = d.vote_questions || [];
        const openVqs = vqs.filter((q) => q.status === 'pending');
        bodyHtml = `
          <div class="qb-banner is-warn" style="align-items:center;">
            <div><b>${QB_SVG.scale} 全班废题投票评议席（待裁决 ${openVqs.length} 题 · 全部确认后再统计最终分数）</b><br>
            <small>所有同学答卷均已锁定！请全班共同审阅下方被举报的争议题（已匿名隐藏出题人与队伍以保公正），投票决定该题是否为「废题」。<b>老师拥有最终裁决与一票否决权</b>，全部争议题确认完毕后立刻统一计分揭晓！</small></div>
            <button type="button" class="qb-btn is-sm" data-qb-refresh>↻ 刷新票数</button>
          </div>
          ${vqs.length ? `<div class="qb-q-list">${vqs.map((q, i) => {
            const isOpen = q.status === 'pending';
            const mv = q.my_vote || '';
            const reasons = Array.isArray(q.flag_reasons) ? q.flag_reasons : [];
            return `<article class="qb-q-card qb-vote-card${isOpen ? ' is-pending' : q.status === 'void' ? ' is-void' : ''}" data-qb-vq="${q.id}">
              <div class="qb-q-head">
                <div class="qb-q-meta">
                  <span class="qb-q-no">争议题 #${i + 1}</span>
                  <span class="qb-chip">${esc(q.chapter || '本课内容')}</span>
                  <span class="qb-chip is-bad">${QB_SVG.flag} 被举报 ${q.flag_count || 0} 次</span>
                  ${isOpen ? `<span class="qb-chip is-warn">${QB_SVG.scale} 正在投票中</span>` : rulingBadgeHtml(q.ruling_source) || `<span class="qb-chip ${(STATUS_META[q.status] || {}).cls || ''}">${esc((STATUS_META[q.status] || {}).label || q.status)}</span>`}
                </div>
                <span style="font-size:12.5px;color:var(--qb-muted);">出题人与组别已匿名</span>
              </div>
              <p class="qb-q-stem">${esc(q.stem)}</p>
              <div class="qb-choices">${(q.options || []).map((opt, oi) => `
                <div class="qb-choice${Number(q.answer) === oi ? ' is-right' : ''}" style="cursor:default;">
                  <span class="qb-choice-letter">${LETTERS[oi]}</span>
                  <span>${esc(opt)}${Number(q.answer) === oi ? ' <span class="qb-chip is-ok">作者设定的答案</span>' : ''}</span>
                </div>`).join('')}
              </div>
              <div class="qb-explain-box">
                <p><b>作者权威解析：</b>${esc(q.explain)}</p>
                ${q.review_note && !isOpen ? `<p style="color:var(--qb-warn);"><b>最终裁决说明：</b>${esc(q.review_note)}</p>` : ''}
              </div>
              ${reasons.length ? `<div class="qb-flags-box"><b>${QB_SVG.flag} 对手举报理由（${reasons.length} 条）：</b><ul>${reasons.map((r) => `<li>[${esc(FLAG_LABEL[r.tag] || r.tag)}]${r.reason ? `：${esc(r.reason)}` : ''}</li>`).join('')}</ul></div>` : ''}
              ${voteTugHtml(q.votes, false)}
              ${isOpen ? `<div class="qb-vote-acts">
                <button type="button" class="qb-btn qb-vote-btn is-void${mv === 'void' ? ' is-picked' : ''}" data-qb-vote="${q.id}:void">${mv === 'void' ? '✓ 已投：判定废题（剔除）' : '✕ 投「废题」（剔除不计分）'}</button>
                <button type="button" class="qb-btn qb-vote-btn is-keep${mv === 'keep' ? ' is-picked' : ''}" data-qb-vote="${q.id}:keep">${mv === 'keep' ? '✓ 已投：保留有效（计分）' : '✓ 投「有效」（保留计分）'}</button>
              </div>` : `<div class="qb-vote-locked">${QB_SVG.lock} 老师已完成最终裁决：<b>${q.status === 'void' ? '已判为废题（剔除不计分）' : '已确认有效（计入最终均分）'}</b></div>`}
            </article>`;
          }).join('')}</div>` : `<section class="qb-card" style="text-align:center;padding:34px 20px;">
            <h2 style="margin-bottom:6px;">本场无待审争议题</h2>
            <p style="color:var(--qb-muted);margin:0;">全部题目均无争议，正等待老师点击「统计并揭晓最终分数」，本页将自动切换至战报！</p>
          </section>`}`;
      } else if (d.phase === 'revealed') {
        const sum = d.summary || {};
        const sub = d.my_submission;
        const myCard = d.my_q_card;
        const honors = d.honors || {};
        const revAll = sortForReview(d.my_review || []);
        const oppSide = oppTeam(d.team);
        const revFiltered = revAll.filter((q) => {
          if (st.reviewFilter === 'wrong') return q.status === 'active' && q.my_choice != null && Number(q.my_choice) !== Number(q.answer);
          if (st.reviewFilter === 'right') return q.status === 'active' && q.my_choice != null && Number(q.my_choice) === Number(q.answer);
          return true;
        });

        bodyHtml = `
          ${victoryBannerHtml(sum, d.team)}
          ${duelScoreboardHtml(sum, c, 'revealed')}
          <div class="qb-two-col">
            <section class="qb-card" style="margin:0;">
              <h2>我的答题战绩</h2>
              ${sub && sub.submitted ? `
                <div class="qb-score-big" style="color:var(--qb-a);">${fmtNum(sub.pct)}<small>分（百分制）</small></div>
                <p style="margin:6px 0 0;font-size:13.5px;color:var(--qb-muted);">答对 <b>${sub.correct} / ${sub.active_total}</b> 道有效题 · 原始分 <b>${fmtNum(sub.raw)} / ${(sub.active_total || 0) * (sum.points_per_q || 5)}</b></p>
              ` : '<p style="color:var(--qb-muted);font-size:14px;">你在答题阶段未提交答卷（不计入本组答题均分）。</p>'}
            </section>
            <section class="qb-card" style="margin:0;">
              <h2>我出题的杀伤战报</h2>
              ${myCard ? `
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
                  <span class="qb-chip ${(STATUS_META[myCard.status] || {}).cls || ''}">${esc((STATUS_META[myCard.status] || {}).label || myCard.status)}</span>
                  <span style="font-size:13.5px;font-weight:700;color:var(--qb-b);">坑倒 ${myCard.stats.wrong || 0} / ${myCard.stats.answered || 0} 位对手（正答率 ${fmtNum(myCard.stats.accuracy, '%')}）</span>
                </div>
                <p style="margin:0 0 8px;font-size:13.5px;font-weight:600;">${esc(myCard.stem)}</p>
                ${distBarsHtml(myCard.options, myCard.answer, myCard.stats.dist, null, false)}
                ${myCard.review_note ? `<p style="margin:6px 0 0;font-size:12.5px;color:var(--qb-warn);">教师审核备注：${esc(myCard.review_note)}</p>` : ''}
              ` : '<p style="color:var(--qb-muted);font-size:14px;">你在出题阶段未提交题目。</p>'}
            </section>
          </div>
          ${honorsHtml(honors.top_authors, honors.top_solvers)}
          <section class="qb-card">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:12px;">
              <div><h2 style="margin:0;">错题复盘与逐题解析（按全班答错人数从多到少 · 共 ${revAll.length} 题）</h2>
              <p style="margin:3px 0 0;font-size:12.5px;color:var(--qb-muted);">与教室大屏复盘顺序保持一致，每题标明对手出题队伍与作者。</p></div>
              <div style="display:flex;gap:6px;">
                <button type="button" class="qb-btn is-sm${st.reviewFilter === 'all' ? ' is-primary' : ''}" data-qb-rev-filter="all">全部 (${revAll.length})</button>
                <button type="button" class="qb-btn is-sm${st.reviewFilter === 'wrong' ? ' is-primary' : ''}" data-qb-rev-filter="wrong">我答错的</button>
                <button type="button" class="qb-btn is-sm${st.reviewFilter === 'right' ? ' is-primary' : ''}" data-qb-rev-filter="right">我答对的</button>
              </div>
            </div>
            <div class="qb-q-list">${revFiltered.length ? revFiltered.map((q, i) => {
              const sm = STATUS_META[q.status] || { label: q.status, cls: '' };
              const excl = q.status !== 'active';
              const trap = topTrapOf(q);
              return `<article class="qb-q-card${excl ? ' is-void' : ''}">
                <div class="qb-q-head">
                  <div class="qb-q-meta">
                    <span class="qb-review-rank" style="${excl ? 'background:var(--qb-muted);' : ''}">${excl ? '未计分' : `复盘 #${i + 1} · ${wrongRateText(q.stats)}`}</span>
                    <span class="qb-chip ${teamCls(oppSide)}">${esc(teamLabel(oppSide, true))}</span>
                    <span class="qb-chip">出题人：<b>${esc(q.author_name || '同学')}</b></span>
                    <span class="qb-chip">${esc(q.chapter || '')}</span>
                    ${excl ? `<span class="qb-chip ${sm.cls}">${esc(sm.label)}（不计入均分）</span>` : ''}
                  </div>
                  <span style="font-size:12.5px;color:var(--qb-muted);">正答率 <b>${fmtNum(q.stats && q.stats.accuracy, '%')}</b></span>
                </div>
                <p class="qb-q-stem">${esc(q.stem)}</p>
                ${distBarsHtml(q.options, q.answer, q.stats && q.stats.dist, q.my_choice, false)}
                ${!excl && trap ? `<div class="qb-trap-pill">${QB_SVG.alert} 头号陷阱项：${trap.letter} 项（误导了 ${trap.count} 人）</div>` : ''}
                <div class="qb-explain-box">
                  <p><b>权威解析：</b>${esc(q.explain)}</p>
                  ${q.review_note ? `<p style="color:var(--qb-warn);"><b>教师审核说明：</b>${esc(q.review_note)}</p>` : ''}
                </div>
                ${q.ai_note ? `<div class="qb-ai-note"><b>出题人 AI 试测笔记：</b>${esc(q.ai_note)}</div>` : ''}
              </article>`;
            }).join('') : '<p style="color:var(--qb-muted);">当前筛选下没有题目。</p>'}</div>
          </section>`;
      }

      host.innerHTML = `${headerHtml}${stepperHtml(d.phase, d.stage_plan)}${scoringSchemeHtml(d.phase === 'lobby' || d.phase === 'revealed', d.points_per_q, d.flag_threshold, d.allowed_chapters, chapters)}${previewBanner}${topicBanner}${bodyHtml}
        <dialog class="qb-modal" data-qb-flag-dialog aria-label="举报废题">
          <div class="qb-modal-inner">
            <h3>${QB_SVG.flag} 举报争议／废题</h3>
            <p style="margin:0 0 8px;font-size:13px;color:var(--qb-muted);">若本题存在错答、超纲或歧义，请选择原因提交。累计满 ${d.flag_threshold || 3} 位同学举报后，本题将自动挂起交老师人工审核，未审核通过前绝不计入均分。</p>
            <div class="qb-tag-grid">${FLAG_TAGS.map((t) => `<button type="button" class="qb-tag-opt" data-qb-ftag="${t.id}">${esc(t.label)}</button>`).join('')}</div>
            <div class="qb-field"><label class="qb-lbl" for="qb-flag-reason"><span>补充说明（选填，最多 200 字）</span></label>
              <textarea id="qb-flag-reason" class="qb-textarea" rows="2" maxlength="200" data-qb-flag-reason placeholder="例如：选项 B 与 C 均符合教材原文，存在双解……"></textarea></div>
            <p data-qb-flag-msg style="margin:0 0 10px;font-size:13px;color:var(--qb-b);"></p>
            <div style="display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;">
              <button type="button" class="qb-btn is-danger" data-qb-flag-withdraw hidden>撤回我的举报</button>
              <button type="button" class="qb-btn" data-qb-flag-cancel>取消</button>
              <button type="button" class="qb-btn is-primary" data-qb-flag-submit>提交举报</button>
            </div>
          </div>
        </dialog>`;

      if (d.phase === 'authoring') wireAuthoringForm(d);
    }

    function wireAuthoringForm(d) {
      const form = host.querySelector('[data-qb-author-form]');
      const prev = host.querySelector('[data-qb-preview]');
      if (!form || !prev) return;
      const readDraft = () => ({
        chapter: form.elements.chapter.value,
        stem: form.elements.stem.value,
        options: [0, 1, 2, 3].map((i) => form.elements[`opt_${i}`].value),
        answer: Number((form.querySelector('input[name="answer"]:checked') || { value: 0 }).value),
        explain: form.elements.explain.value,
        ai_note: form.elements.ai_note.value,
      });
      const paintPreview = () => {
        const cur = readDraft();
        saveLS(st.draftKey, cur);
        const sl = form.querySelector('[data-qb-stem-len]');
        const el = form.querySelector('[data-qb-exp-len]');
        const sn = nonSpaceLen(cur.stem);
        const en = nonSpaceLen(cur.explain);
        if (sl) { sl.textContent = `${sn} 字`; sl.className = sn >= 10 ? 'is-ok' : ''; }
        if (el) { el.textContent = `${en} / 20+ 字`; el.className = en >= 20 ? 'is-ok' : 'is-bad'; }
        form.querySelectorAll('[data-qb-opt-row]').forEach((row) => {
          const i = Number(row.dataset.qbOptRow);
          const isKey = cur.answer === i;
          row.classList.toggle('is-key', isKey);
          const sp = row.querySelector('.qb-key-pick span');
          if (sp) sp.textContent = `${LETTERS[i]} 项${isKey ? '（答案）' : ''}`;
        });
        prev.innerHTML = `<div class="qb-q-meta" style="margin-bottom:8px;"><span class="qb-q-no">预览</span><span class="qb-chip">${esc(cur.chapter || '未选章节')}</span></div>
          <p class="qb-q-stem" style="font-size:14.5px;">${esc(cur.stem.trim() || '（在此实时预览你的选择题题干……）')}</p>
          <div class="qb-choices">${cur.options.map((txt, idx) => `<div class="qb-choice${cur.answer === idx ? ' is-right' : ''}" style="cursor:default;padding:8px 11px;font-size:13.5px;">
            <span class="qb-choice-letter">${LETTERS[idx]}</span><span>${esc(txt.trim() || `选项 ${LETTERS[idx]} 预览`)}</span></div>`).join('')}</div>`;
      };
      form.addEventListener('input', paintPreview);
      form.addEventListener('change', paintPreview);
      paintPreview();

      form.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const msg = form.querySelector('[data-qb-author-msg]');
        const btn = form.querySelector('[data-qb-author-submit]');
        const cur = readDraft();
        if (!cur.chapter) { msg.style.color = 'var(--qb-b)'; msg.textContent = '请先选择关联教材章节。'; return; }
        if (nonSpaceLen(cur.stem) < 10) { msg.style.color = 'var(--qb-b)'; msg.textContent = '题干至少需要 10 个字。'; return; }
        if (cur.options.some((o) => !o.trim())) { msg.style.color = 'var(--qb-b)'; msg.textContent = '请把 A、B、C、D 四个选项填写完整。'; return; }
        if (new Set(cur.options.map((o) => o.trim().toLowerCase())).size < 4) { msg.style.color = 'var(--qb-b)'; msg.textContent = '四个选项内容不能重复。'; return; }
        if (nonSpaceLen(cur.explain) < 20) { msg.style.color = 'var(--qb-b)'; msg.textContent = '权威解析至少需要 20 字（不含空格）。'; return; }
        if (d.preview) {
          msg.style.color = 'var(--qb-ok)';
          msg.textContent = '✓ 学生测试版校验通过（预览模式不写入数据库）。';
          return;
        }
        btn.disabled = true;
        msg.style.color = 'var(--qb-muted)';
        msg.textContent = '正在提交保存……';
        try {
          const res = one(await backend.rpc('ck_qb_save_question', {
            p_classroom: roomId,
            p_stem: cur.stem,
            p_options: cur.options,
            p_answer: cur.answer,
            p_chapter: cur.chapter,
            p_explain: cur.explain,
            p_ai_note: cur.ai_note,
          }));
          if (res.status === 'ok') {
            msg.style.color = 'var(--qb-ok)';
            msg.textContent = `✓ 已成功保存（${fmtTime(new Date().toISOString())}），互攻答题开始前仍可随时修改。`;
            st.renderedKey = '';
            await poll(true);
          } else {
            msg.style.color = 'var(--qb-b)';
            msg.textContent = res.message || `未能保存（${res.status || '错误'}）`;
          }
        } catch (e) {
          msg.style.color = 'var(--qb-b)';
          msg.textContent = errMsg(e);
        } finally {
          btn.disabled = false;
        }
      });
    }

    host.addEventListener('click', async (ev) => {
      const refBtn = ev.target.closest('[data-qb-refresh]');
      if (refBtn) { st.renderedKey = ''; await poll(true); return; }

      const pickBtn = ev.target.closest('[data-qb-pick]');
      if (pickBtn && st.data && st.data.phase === 'answering') {
        const [qid, canon] = pickBtn.dataset.qbPick.split(':');
        st.localAnswers[qid] = Number(canon);
        saveLS(st.ansDraftKey, st.localAnswers);
        const card = pickBtn.closest('[data-qb-q]');
        if (card) {
          card.querySelectorAll('[data-qb-pick]').forEach((b) => {
            const on = b === pickBtn;
            b.classList.toggle('is-picked', on);
            b.setAttribute('aria-pressed', String(on));
          });
        }
        const oppQs = st.data.opp_questions || [];
        const done = oppQs.filter((q) => st.localAnswers[String(q.id)] != null).length;
        const prog = host.querySelector('[data-qb-ans-prog]');
        if (prog) prog.textContent = `已作答 ${done} / ${oppQs.length} 题`;
        return;
      }

      const subBtn = ev.target.closest('[data-qb-submit-ans]');
      if (subBtn && st.data && st.data.phase === 'answering') {
        const oppQs = st.data.opp_questions || [];
        const missingIdx = oppQs.findIndex((q) => st.localAnswers[String(q.id)] == null);
        if (missingIdx >= 0) {
          const target = host.querySelector(`[data-qb-q="${oppQs[missingIdx].id}"]`);
          if (target) target.scrollIntoView({ behavior: 'smooth', block: 'center' });
          await askConfirm({ eyebrow: '尚未答完', title: `第 ${missingIdx + 1} 题还未作答`, tone: 'amber', icon: 'warn', message: '请完成全部对方题目后再确认交卷。', cancelText: '', okText: '去补答' });
          return;
        }
        const ok = await askConfirm({
          eyebrow: '确认交卷',
          title: `确认提交全部 ${oppQs.length} 道题的答案？`,
          tone: 'teal',
          icon: 'check',
          items: [
            { kind: 'warn', head: '交卷后不可修改', body: '每人仅有一次交卷机会，提交后立即锁定。' },
            { kind: 'safe', head: '统一揭晓成绩', body: '老师审核争议题并揭晓结果后，即可查看得分、解析与你的出题战报。' },
          ],
          cancelText: '再检查一下',
          okText: '确认交卷',
        });
        if (!ok) return;
        subBtn.disabled = true;
        subBtn.textContent = '正在交卷……';
        try {
          const res = one(await backend.rpc('ck_qb_submit_answers', { p_classroom: roomId, p_answers: st.localAnswers }));
          if (res.status === 'ok') {
            st.renderedKey = '';
            await poll(true);
          } else {
            subBtn.disabled = false;
            subBtn.textContent = '确认交卷（锁定答案）';
            await askConfirm({ eyebrow: '未能交卷', title: res.message || '交卷未成功', tone: 'danger', icon: 'warn', message: '将自动刷新最新题库状态，请核对后再交。', cancelText: '', okText: '知道了' });
            st.renderedKey = '';
            await poll(true);
          }
        } catch (e) {
          subBtn.disabled = false;
          subBtn.textContent = '确认交卷（锁定答案）';
          await askConfirm({ eyebrow: '网络异常', title: '提交失败', tone: 'danger', icon: 'warn', message: errMsg(e), cancelText: '', okText: '知道了' });
        }
        return;
      }

      const flagOpen = ev.target.closest('[data-qb-flag-open]');
      if (flagOpen && st.data) {
        const qid = Number(flagOpen.dataset.qbFlagOpen);
        const q = (st.data.opp_questions || []).find((x) => Number(x.id) === qid);
        const dlg = host.querySelector('[data-qb-flag-dialog]');
        if (!dlg || !q) return;
        st.flagTargetId = qid;
        st.flagTag = (q.my_flag && q.my_flag.tag) || 'wrong_key';
        dlg.querySelectorAll('[data-qb-ftag]').forEach((b) => b.classList.toggle('is-on', b.dataset.qbFtag === st.flagTag));
        dlg.querySelector('[data-qb-flag-reason]').value = (q.my_flag && q.my_flag.reason) || '';
        dlg.querySelector('[data-qb-flag-withdraw]').hidden = !q.my_flag;
        dlg.querySelector('[data-qb-flag-msg]').textContent = '';
        if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
        return;
      }

      const ftagBtn = ev.target.closest('[data-qb-ftag]');
      if (ftagBtn) {
        st.flagTag = ftagBtn.dataset.qbFtag;
        const dlg = ftagBtn.closest('[data-qb-flag-dialog]');
        if (dlg) dlg.querySelectorAll('[data-qb-ftag]').forEach((b) => b.classList.toggle('is-on', b === ftagBtn));
        return;
      }

      if (ev.target.closest('[data-qb-flag-cancel]')) {
        const dlg = host.querySelector('[data-qb-flag-dialog]');
        if (dlg && dlg.open) dlg.close();
        return;
      }

      const flagAct = ev.target.closest('[data-qb-flag-submit], [data-qb-flag-withdraw]');
      if (flagAct && st.flagTargetId) {
        const withdraw = flagAct.hasAttribute('data-qb-flag-withdraw');
        const dlg = host.querySelector('[data-qb-flag-dialog]');
        const msg = dlg.querySelector('[data-qb-flag-msg]');
        const reason = dlg.querySelector('[data-qb-flag-reason]').value.trim();
        flagAct.disabled = true;
        try {
          const res = one(await backend.rpc('ck_qb_flag', {
            p_classroom: roomId,
            p_question_id: st.flagTargetId,
            p_tag: st.flagTag,
            p_reason: reason,
            p_withdraw: withdraw,
          }));
          if (res.status === 'ok') {
            if (dlg.open) dlg.close();
            st.renderedKey = '';
            await poll(true);
          } else {
            msg.textContent = res.message || '操作失败';
          }
        } catch (e) {
          msg.textContent = errMsg(e);
        } finally {
          flagAct.disabled = false;
        }
        return;
      }

      const revF = ev.target.closest('[data-qb-rev-filter]');
      if (revF && st.data) {
        st.reviewFilter = revF.dataset.qbRevFilter;
        renderStudentFull(st.data);
        return;
      }

      const voteBtn = ev.target.closest('[data-qb-vote]');
      if (voteBtn && st.data && st.data.phase === 'voting') {
        const [qidStr, vt] = voteBtn.dataset.qbVote.split(':');
        voteBtn.disabled = true;
        try {
          const res = one(await backend.rpc('ck_qb_vote', { p_classroom: roomId, p_question_id: Number(qidStr), p_vote: vt }));
          if (res.status === 'ok') {
            st.renderedKey = '';
            await poll(true);
          } else {
            voteBtn.disabled = false;
            await askConfirm({ eyebrow: '投票提示', title: res.message || '未能提交投票', tone: 'amber', icon: 'warn', message: '请稍后刷新查看最新投票状态。', cancelText: '', okText: '知道了' });
          }
        } catch (e) {
          voteBtn.disabled = false;
          await askConfirm({ eyebrow: '网络异常', title: '投票失败', tone: 'danger', icon: 'warn', message: errMsg(e), cancelText: '', okText: '知道了' });
        }
      }
    });

    async function poll(force) {
      clearTimeout(st.pollTimer);
      try {
        await backend.ensureAnonymous();
        const d = one(await backend.rpc('ck_qb_state', { p_classroom: roomId }));
        if (d.status === 'login') { renderFatal('请先登录课堂', '本设备登录状态已失效或尚未进入本作业课堂，请返回首页「我的课堂」重新点开。'); return; }
        if (d.status === 'audit') { renderFatal('旁听同学暂不参与分组计分', '攻防战仅面向本班点名册正式同学分组计分。'); return; }
        if (d.status === 'closed') { renderFatal('课程暂停开放', '任课教师暂时关闭了学生端登录，恢复后请刷新。'); return; }
        if (d.status !== 'ok') { renderFatal('未找到攻防战作业', d.message || '该课堂不存在或不是攻防战作业。'); return; }
        const sig = stateSignature(d);
        if (force || sig !== st.renderedKey) {
          st.renderedKey = sig;
          renderStudentFull(d);
        } else {
          st.data = d;
          syncLiveCounts(d);
        }
      } catch (e) {
        if (!st.data) renderFatal('连接攻防战失败', errMsg(e));
      }
      st.pollTimer = setTimeout(() => poll(false), document.hidden ? 15000 : 5000);
    }

    poll(true);
  }

  /* ========================================================================
   *  交互式「玩法演示模式」（纯本机沙盒，零数据库读写；含 12 步自然人声语音讲解＋向新之城式金色镂空框选导览）
   * ======================================================================== */
  const DEMO_STEPS = [
    { no: '1', label: '随机均分演练' },
    { no: '2', label: '真实出题页精讲' },
    { no: '3', label: '答题与举报废题' },
    { no: '4', label: '公平计分实验室' },
    { no: '5', label: '揭晓与复盘预览' },
  ];
  const DEMO_ALLOWED_CHAPS = [
    '第一章 以经济建设为中心扎实推进中国式现代化',
    '第二章 加强党对经济工作的全面领导',
    '第三章 坚持以人民为中心的发展思想',
    '第四章 坚持和完善社会主义基本经济制度',
    '第五章 加快构建新发展格局',
    '第六章 深入实施区域协调发展战略',
    '第七章 推进高水平对外开放',
    '第八章 推动高质量发展',
  ];
  const DEMO_OUT_CHAP = '第九章 坚持创新驱动发展（超出本学期前八章范围！）';
  const DEMO_TOUR = [
    {
      code: '01', page: 0, spot: '[data-spot="scheme"]', tag: '看这里：透明计分与限定前八章',
      title: '公开计分方案与反向压分规则',
      inst: '向全班指出四宫格计分规则：允许用 AI，每题 5 分并折算百分制，哪组均分更低、对方组获胜！',
      why: '一开始把公式和限定前八章摊在明面上，大一同学能立刻理解“为什么出题要难倒 AI”。',
      script: '欢迎进入出题答题攻防战玩法演示！先看金色框选区的公开计分方案：这场比赛全程允许使用 AI，每道有效题基础五分，并同步折算百分制；最终看哪组答题均分更低，说明对方出的题更能难倒 AI，对方组就获胜！',
    },
    {
      code: '02', page: 0, spot: '[data-spot="group-box"]', tag: '点框内按钮：演示随机均分与迟到补组',
      title: '一键随机均分与迟到自动补组',
      inst: '直接点击金色框里的「演示一键随机均分」，再点「模拟迟到同学进入」，现场看系统自动补入人少一组。',
      why: '无需手动点名分队；晚来同学自动进人少一组，保证双方规模均衡。',
      script: '再看分组公平性。点击金色框里的随机均分按钮，系统会把已到场的同学瞬间均分为青岚队和赤霞队。就算有同学迟到进入，点击模拟迟到按钮，也会自动补入人数较少的一组，保持两边均衡。',
    },
    {
      code: '03', page: 1, presetAuthor: 'good', spot: '[data-spot="author-chap-stem"]', tag: '第①②项：必选前八章＋写具体情景题干',
      title: '学生出题页 ①②：选限定章节、写情景题干',
      inst: '这就是学生端真实出题界面！带大家看第①项下拉框（仅列本学期前八章）和第②项题干框（10—800 字，可直接点进去改字演示）。',
      why: '把具体经济情景、政策辨析放进题干，比空泛背诵定义更能难倒大模型，也更符合课程考查要求。',
      script: '现在进入最关键的二十二分钟出题环节！眼前就是同学们在手机和电脑上看到的真实出题页面。先看金色框里的第一项和第二项：第一步，必须在下拉框里选择本学期限定的前八章之一，不能超纲；第二步，在题干框里输入十到八百字的题目，建议结合具体经济情景或政策案例来提问，右上角会实时统计字数。',
    },
    {
      code: '04', page: 1, presetAuthor: 'good', spot: '[data-spot="author-opts"]', tag: '第③项：填满 A–D 并点左侧圆圈设标准答案',
      title: '学生出题页 ③：写四个选项、勾选标准答案',
      inst: '强调两点：A—D 四个输入框都要填满且不可重复；一定要点中左侧圆圈指定正确答案（选中后整行亮绿）！老师可现场点一下别的圆圈演示切换。',
      why: '大一同学最容易忘记勾选正确选项圆圈，或写出含糊重复项；强干扰项正是让 AI 顺着高频词选错的关键战场。',
      script: '再看第三项，四个选项编辑区。A、B、C、D 四个框全部都要填满，而且不能写重复内容；最关键的是左侧的圆形单选框，一定要点中你设定的标准答案，选中后整行会亮起绿色标记。这里也是难倒 AI 的核心战场：可以设计一个听起来像高频套话、实则偷换概念的强干扰项，把 AI 带偏。',
    },
    {
      code: '05', page: 1, presetAuthor: 'good', spot: '[data-spot="author-exp-ai"]', tag: '第④⑤项：必填 ≥20 字权威解析＋选填 AI 笔记',
      title: '学生出题页 ④⑤：写权威解析与 AI 试测笔记',
      inst: '指明第④项权威解析必须满 20 字（右上角变绿才算达标），要写清正误依据；第⑤项 AI 试测笔记虽选填，但写清 AI 翻车过程有机会上大屏展播！',
      why: '严谨的权威解析是护城河——答题期若被对手质疑，老师全靠你的解析判断题目是否有效。',
      script: '接着看第四项和第五项。第四项权威解析是必填项，去掉空格必须不少于二十字，要依据教材写清正确答案为什么成立、强干扰项错在哪里，这样对手举报质疑时，老师也能凭解析判定你的题有效。第五项 AI 试测笔记是选填项，记下你用 DeepSeek 或豆包试测时 AI 是怎么翻车的，复盘时有机会登上教室大屏展播！',
    },
    {
      code: '06', page: 1, presetAuthor: 'good', spot: '[data-spot="author-preview"]', tag: '右侧实时预览：核对对手视角再提交',
      title: '实时预览与提交：核对对手视角、随时可改',
      inst: '向学生展示右侧「对手看到的样子」：不含答案、解析和姓名；确认无误点左下角「提交我的题目」，草稿会自动缓存在本机，切换答题前都能随时回来修改！',
      why: '让同学心里有底：出题期双方完全互不可见，交完还能反复打磨，误刷新也不丢字。',
      script: '全部填完后，先看右侧金色框里的实时预览区，这就是对手答题时实际看到的样子，系统不会泄露你设定的答案、解析和姓名。核对无误后，点左下角提交我的题目即可；系统还会自动在本机保存草稿防止误刷新丢失，在老师切换到答题阶段前，随时可以回来修改并重新保存。',
    },
    {
      code: '07', page: 1, presetAuthor: 'bad', spot: '[data-spot="author-submit"]', tag: '反面示例：超纲或解析不足会当场红框拦截',
      title: '反面示例实测：系统自动拦截与废题红线',
      inst: '页面已自动填入反面示例并触发校验！看红框拦截提示：超纲选第九章、解析仅 7 字不足 20 字都直接拒收；也可点顶部按钮在「好题」与「反面示例」间随时切换对比。',
      why: '把真实报错当堂演示一遍，能大幅减少大一同学出超纲题、凑数题或空泛水题的概率。',
      script: '最后来看反面示例的真实校验效果！现在表单里填了一道超纲选第九章、解析只有七个字的凑数题，点击提交后，下方红框会当场拦截拒收并逐条提示错误。即使强行凑够字数交上去，答题阶段一旦被对手举报判废，同样不计成绩，所以千万不要出超纲题和水题！',
    },
    {
      code: '08', page: 2, spot: '[data-spot="shuffle-bar"]', tag: '点框内按钮：体验选项独立乱序防抄',
      title: '20 分钟互攻答题：独立乱序与现场试答',
      inst: '点「切换另一位同学视角」演示 A/B/C/D 自动重排；也可以直接点下方选项带全班口头试答！',
      why: '每人题序与选项顺序均按学号独立乱序，互相报字母无效，鼓励借助 AI 但独立判断。',
      script: '接下来进入二十分钟的互攻答题阶段。注意金色框里的切换视角按钮：每位同学看到的题目顺序和 A、B、C、D 选项顺序都独立随机打乱，互相报字母完全没用，大家可以借助 AI，但一定要结合教材自己核验真伪！',
    },
    {
      code: '09', page: 2, spot: '[data-spot="flag-zone"]', tag: '连续点击 3 次：触发满 3 人自动挂起',
      title: '举报废题闸门：满 3 人自动挂起待审',
      inst: '在金色框里连续点击「模拟对手举报」到 3/3，演示争议题立刻挂起为「待人工审核（暂不计入均分）」。',
      why: '同学共同把关题目质量，同时把最终裁决权留给老师，避免恶意刷举报。',
      script: '如果答题时遇到答案有误、超纲或表述歧义的题怎么办？看下方金色框，点击举报废题。只要被三位不同对手举报，这道题就会自动挂起为待人工审核，未经老师审核通过，绝不计入有效题数和最终均分！',
    },
    {
      code: '10', page: 3, spot: '[data-spot="score-lab"]', tag: '拖动滑块试算：人数题数不等照样公平',
      title: '公平计分实验室：人数与题数不等算给你看',
      inst: '点上方三个场景预设或现场拖动滑块，展示百分制折算如何消除有效题数差异，且未交卷不拉低队友均分。',
      why: '大一学生最关心“我们组题少或有人缺交会不会吃亏”，现场试算 15 秒就能打消全部顾虑。',
      script: '如果两组人数不一样、有效题数不一样、甚至有人没交卷，算分还公平吗？看这个公平计分实验室：无论双方有效题有多少道，都会统一折算百分制；而且只算实际交卷同学的平均分，未交卷者绝不拉低队友均分。老师可以现场拖动滑块试算。',
    },
    {
      code: '11', page: 4, spot: '[data-spot="battle-report"]', tag: '看这里：个人出题杀伤战报与荣誉榜',
      title: '揭晓战报：出题杀伤力与荣誉激励',
      inst: '向学生展示揭晓后每人能看到「我的题坑倒了多少对手」以及 Top 3 坑 AI 出题王／破题高手榜单。',
      why: '把抽象得分变成看得见的成就感，激发全班认真打磨高区分度选择题。',
      script: '结果揭晓后，每位同学不仅能看到自己的答题得分，还会收到专属的出题杀伤战报，看看自己出的题一共坑倒了多少位对手；最难的题目还会登上坑 AI 出题王荣誉榜，老师也可以按需一键发放修为奖励！',
    },
    {
      code: '12', page: 4, spot: '[data-spot="debrief-cta"]', tag: '最后 17 分钟：从错最多的第 1 题开始复盘',
      title: '全班错题复盘环节与正式开赛',
      inst: '预告最后 17 分钟大屏会从答错最多的第 1 题讲起、标注出题队伍与作者，点右下角即可退出开始正式课堂！',
      why: '把游戏胜负落回到教材重难点辨析与 AI 批判性使用，形成完整教学闭环。',
      script: '最后十七分钟进入全班错题复盘环节。教室大屏会从答错人数最多的第一题开始逐题讲评，醒目标注出题队伍、出题人姓名和头号陷阱项，还会展播作者的 AI 翻车实录。准备好了吗？现在就扫码进入正式对决吧！',
    },
  ];
  const DEMO_BASE_ROSTER = ['张明远', '李思涵', '王景行', '陈若水', '刘知礼', '赵书瑶'];
  const DEMO_LATE_POOL = ['孙晚来', '周后至', '吴补位', '郑新进'];
  const DEMO_GOOD_Q = {
    chapter: '第八章 推动高质量发展',
    stem: '关于“两重”“两新”与超长期特别国债的协同作用，下列哪项表述准确区分了其与传统短期强刺激的本质差异？',
    options: [
      '核心目标在于短期内快速拉高地方政府基建投资增速，不涉及体制机制配套',
      '坚持“项目建设与配套改革相结合”，统筹硬投资与软建设以培育高质量发展后劲',
      '资金完全由商业银行市场化募集，不纳入中央财政跨周期预算安排',
      '“两新”仅指新兴产业企业采购设备，不包含居民耐用消费品以旧换新',
    ],
    answer: 1,
    explain: '依据教材第八章精神，“两重”强调硬投资与软建设同步发力，“两新”兼顾大规模设备更新与消费品以旧换新，旨在通过跨周期工具打通供需堵点，而非单纯追求短期增速。',
    ai_note: '实测 AI 在未给限定语境时误选 A，因为它把特别国债简单套用成了传统短期基建刺激。',
  };
  const DEMO_BAD_Q = {
    chapter: DEMO_OUT_CHAP,
    stem: '新质生产力很重要，下面哪个说法最棒？',
    options: ['非常好', '非常棒', '都很重要', '以上全对'],
    answer: 0,
    explain: '我觉得 A 最好。',
    ai_note: '',
  };
  const DEMO_ANS_QS = [
    {
      id: 'dq1',
      chapter: '第四章 坚持和完善社会主义基本经济制度',
      stem: '在平台经济“二选一”反垄断治理中，下列哪项最能体现“有效市场与有为政府更好结合”的制度边界？',
      options: [
        '政府直接替代平台制定全部商家佣金标准',
        '通过明晰反垄断规则防止资本无序扩张，同时保护平台合法创新激励',
        '放任头部平台排他协议以尽快实现自然垄断规模效应',
        '对所有大型互联网平台一律拆分以消除网络外部性',
      ],
      answer: 1,
      explain: '反垄断旨在维护公平竞争的市场秩序，既不能放任垄断，也不应由政府越位替代市场定价。',
      flawed: false,
    },
    {
      id: 'dq2',
      chapter: '第一章 以经济建设为中心扎实推进中国式现代化',
      stem: '【反面示例·争议题】中国式现代化是人口规模巨大的现代化，因此所有城市都必须无限扩张常住人口。此说法是否正确？',
      options: ['完全正确，人口越多越好', '说法存在明显歧义与逻辑错误', '仅沿海城市适用', '以上都对'],
      answer: 0,
      explain: '该题标准答案与教材原意相反，正是「举报废题」机制要拦截的典型争议题。',
      flawed: true,
    },
  ];
  const DEMO_PERMS = [[0, 1, 2, 3], [2, 0, 3, 1], [3, 2, 1, 0]];

  function createDemoController(parentEl) {
    let dlg = parentEl.querySelector('[data-qb-demo-dialog]');
    if (!dlg) {
      dlg = document.createElement('dialog');
      dlg.className = 'qb-demo';
      dlg.setAttribute('data-qb-demo-dialog', '');
      dlg.setAttribute('aria-label', '出题／答题攻防战玩法演示模式');
      parentEl.appendChild(dlg);
    }

    const cloneDraft = (q) => ({
      chapter: q.chapter,
      stem: q.stem,
      options: q.options.slice(),
      answer: q.answer,
      explain: q.explain,
      ai_note: q.ai_note || '',
    });
    const validateDemoDraft = (d) => {
      const errs = [];
      const chapOk = DEMO_ALLOWED_CHAPS.includes(d.chapter);
      if (!chapOk) errs.push('① 所选章节超出本学期限定范围（仅允许第一至八章），服务端将直接拒收。');
      const sLen = nonSpaceLen(d.stem);
      if (sLen < 10) errs.push(`② 题干去空格仅 ${sLen} 字，必须至少 10 字。`);
      const trimmedOpts = (d.options || []).map((x) => String(x || '').trim());
      if (trimmedOpts.some((x) => !x)) errs.push('③ A—D 四个选项不可留空。');
      else if (new Set(trimmedOpts).size < 4) errs.push('③ A—D 四个选项不可出现重复内容。');
      if (!Number.isInteger(Number(d.answer)) || d.answer < 0 || d.answer > 3) errs.push('③ 请点击左侧单选圈指定标准答案。');
      const eLen = nonSpaceLen(d.explain);
      if (eLen < 20) errs.push(`④ 权威解析去空格仅 ${eLen} 字，必须至少 20 字才可通过系统校验。`);
      return { ok: errs.length === 0, errs, chapOk, sLen, eLen };
    };
    const renderDemoOpponentPreview = (d) => `
      <div class="qb-q-meta" style="margin-bottom:8px;">
        <span class="qb-q-no">对手抽到的题</span>
        <span class="qb-chip ${DEMO_ALLOWED_CHAPS.includes(d.chapter) ? 'is-ok' : 'is-bad'}">${esc(d.chapter || '未选章节')}</span>
        <span class="qb-chip">5 分</span>
      </div>
      <p class="qb-q-stem" style="font-size:15px;">${esc(d.stem || '（题干将实时显示在这里）')}</p>
      <div class="qb-choices">${LETTERS.map((L, idx) => `
        <div class="qb-choice" style="cursor:default;pointer-events:none;">
          <span class="qb-choice-letter">${L}</span>
          <span>${esc((d.options && d.options[idx]) || `（选项 ${L}）`)}</span>
        </div>`).join('')}
      </div>
      <p style="margin:10px 0 0;font-size:12px;color:var(--qb-muted);line-height:1.55;">${QB_SVG.lock} <b>防泄题说明：</b>对手答题时只看到题干和按人独立乱序后的 A—D 选项，<b>看不到你勾选的标准答案、权威解析与姓名</b>。</p>`;

    const freshState = () => ({
      step: 0,
      guided: true,
      tourIdx: 0,
      autoGuide: true,
      rate: 1.0,
      muted: false,
      speaking: false,
      curSec: 0,
      durSec: 0,
      audioBlocked: false,
      grouped: false,
      teamA: [],
      teamB: [],
      lateIdx: 0,
      authorMode: 'good',
      authorDraft: cloneDraft(DEMO_GOOD_Q),
      authorCheck: null,
      permIdx: 0,
      picks: {},
      showTrapHint: false,
      demoFlags: 0,
      demoModState: 'auto',
      lab: { activeA: 28, activeB: 24, kA: 19, kB: 15, subA: 26, totA: 32, subB: 25, totB: 29, voidB: 2 },
    });
    let ds = freshState();

    // 语音播放器（严格锁定微软预录自然人声 AAC .m4a，带请求序号防并发竞态，绝不静默退回机械音）
    const audio = new Audio();
    audio.preload = 'auto';
    let autoTimer = 0;
    let rafSpot = 0;
    let playSeq = 0;
    let retriedOnce = false;
    let activeClipSrc = '';

    const fmtMMSS = (sec) => {
      const s = Math.max(0, Math.floor(Number(sec) || 0));
      return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
    };

    function updateSpeechUI() {
      const playBtn = dlg.querySelector('[data-speech-play]');
      const fill = dlg.querySelector('[data-speech-fill]');
      const timeEl = dlg.querySelector('[data-speech-time]');
      const tipEl = dlg.querySelector('[data-speech-tip]');
      if (playBtn) playBtn.innerHTML = ds.speaking ? `${QB_SVG.pause}<span>暂停</span>` : `${QB_SVG.play}<span>播放讲解</span>`;
      const pct = ds.durSec > 0 ? Math.min(100, Math.round((ds.curSec * 100) / ds.durSec)) : (ds.speaking ? 50 : 0);
      if (fill) fill.style.width = `${pct}%`;
      if (timeEl) timeEl.textContent = ds.durSec > 0 ? `${fmtMMSS(ds.curSec)} / ${fmtMMSS(ds.durSec)}` : (ds.speaking ? '播报中……' : '准备就绪');
      if (tipEl) tipEl.textContent = ds.audioBlocked ? '浏览器拦截了自动发声，点「播放讲解」开启语音' : (ds.audioError || '');
    }

    function stopSpeech() {
      playSeq += 1;
      clearTimeout(autoTimer);
      try { audio.pause(); } catch (e) { /* 忽略 */ }
      try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (e) { /* 忽略 */ }
      ds.speaking = false;
      ds.audioBlocked = false;
      ds.audioError = '';
      updateSpeechUI();
    }

    function onSpeechFinished(seq) {
      if (seq !== playSeq) return;
      ds.speaking = false;
      ds.curSec = ds.durSec;
      updateSpeechUI();
      if (dlg.open && ds.guided && ds.autoGuide && ds.tourIdx < DEMO_TOUR.length - 1) {
        clearTimeout(autoTimer);
        autoTimer = setTimeout(() => {
          if (seq === playSeq && dlg.open && ds.guided && ds.autoGuide && ds.tourIdx < DEMO_TOUR.length - 1) {
            goTour(ds.tourIdx + 1, true);
          }
        }, 1000);
      }
    }

    audio.addEventListener('loadedmetadata', () => { ds.durSec = audio.duration || 0; updateSpeechUI(); });
    audio.addEventListener('timeupdate', () => { ds.curSec = audio.currentTime || 0; ds.durSec = audio.duration || ds.durSec; updateSpeechUI(); });
    audio.addEventListener('ended', () => { onSpeechFinished(playSeq); });
    audio.addEventListener('error', () => {
      if (!dlg.open || !ds.guided || ds.muted || !activeClipSrc) return;
      const item = DEMO_TOUR[ds.tourIdx];
      if (!item) return;
      const seq = playSeq;
      if (!retriedOnce) {
        retriedOnce = true;
        const freshUrl = `/audio/qb-demo/${item.code}.m4a?v=4&r=${Date.now()}`;
        activeClipSrc = freshUrl;
        audio.src = freshUrl;
        audio.playbackRate = ds.rate;
        const p = audio.play();
        if (p && typeof p.then === 'function') {
          p.then(() => { if (seq !== playSeq) return; ds.speaking = true; ds.audioError = ''; updateSpeechUI(); })
            .catch((err) => {
              if (seq !== playSeq || (err && err.name === 'AbortError')) return;
              ds.speaking = false;
              ds.audioError = '网络波动暂未加载到人声音频，点「重听」重试或展开下方解说词';
              updateSpeechUI();
            });
        }
      } else {
        ds.speaking = false;
        ds.audioError = '网络波动暂未加载到人声音频，点「重听」重试或展开下方解说词';
        updateSpeechUI();
      }
    });

    function playTourClip(restart = true) {
      clearTimeout(autoTimer);
      if (!ds.guided) return;
      const item = DEMO_TOUR[ds.tourIdx];
      if (!item) return;
      if (ds.muted) { stopSpeech(); return; }
      const seq = ++playSeq;
      retriedOnce = false;
      ds.audioError = '';
      try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (e) { /* 忽略 */ }
      const src = `/audio/qb-demo/${item.code}.m4a?v=4`;
      if (restart || activeClipSrc !== src) {
        try { audio.pause(); } catch (e) { /* 忽略 */ }
        activeClipSrc = src;
        audio.src = src;
        audio.currentTime = 0;
        ds.curSec = 0;
        ds.durSec = 0;
      }
      audio.playbackRate = ds.rate;
      audio.muted = ds.muted;
      const p = audio.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          if (seq !== playSeq) return;
          ds.speaking = true;
          ds.audioBlocked = false;
          ds.audioError = '';
          updateSpeechUI();
        }).catch((err) => {
          if (seq !== playSeq) return;
          if (err && err.name === 'AbortError') return;
          ds.speaking = false;
          if (err && err.name === 'NotAllowedError') {
            ds.audioBlocked = true;
          } else {
            ds.audioError = '音频加载受阻，请点「重听」或展开下方解说词';
          }
          updateSpeechUI();
        });
      }
    }

    function positionSpotlight(allowScroll = false) {
      cancelAnimationFrame(rafSpot);
      rafSpot = requestAnimationFrame(() => {
        const layer = dlg.querySelector('[data-qb-spot-layer]');
        const canvasWrap = dlg.querySelector('[data-demo-canvas]');
        const stageEl = dlg.querySelector('[data-demo-stage]');
        if (!layer || !canvasWrap || !ds.guided) { if (layer) layer.hidden = true; return; }
        const item = DEMO_TOUR[ds.tourIdx];
        const target = item ? dlg.querySelector(item.spot) : null;
        if (!target) { layer.hidden = true; return; }
        if (allowScroll && stageEl) {
          const sr0 = stageEl.getBoundingClientRect();
          const tr0 = target.getBoundingClientRect();
          const targetTopInScroll = tr0.top - sr0.top + stageEl.scrollTop;
          const desired = tr0.height >= sr0.height - 68
            ? Math.max(0, targetTopInScroll - 56)
            : Math.max(0, targetTopInScroll - Math.max(56, (sr0.height - tr0.height) / 2));
          stageEl.scrollTop = desired;
        }
        const cr = canvasWrap.getBoundingClientRect();
        const r = target.getBoundingClientRect();
        const cw = cr.width;
        const ch = cr.height;
        const pad = 8;
        const x1 = Math.max(10, Math.min(cw - 10, r.left - cr.left - pad));
        const y1 = Math.max(10, Math.min(ch - 10, r.top - cr.top - pad));
        const x2 = Math.max(x1, Math.min(cw - 10, r.right - cr.left + pad));
        const y2 = Math.max(y1, Math.min(ch - 10, r.bottom - cr.top + pad));
        const w = Math.max(0, x2 - x1);
        const h = Math.max(0, y2 - y1);

        layer.hidden = false;
        const hole = layer.querySelector('[data-spot-hole]');
        const out = layer.querySelector('[data-spot-outline]');
        const tag = layer.querySelector('[data-spot-tag]');
        [hole, out].forEach((el) => {
          if (!el) return;
          el.setAttribute('x', String(Math.round(x1)));
          el.setAttribute('y', String(Math.round(y1)));
          el.setAttribute('width', String(Math.round(w)));
          el.setAttribute('height', String(Math.round(h)));
        });
        if (tag) {
          const tagTextEl = tag.querySelector('[data-spot-tag-text]');
          if (tagTextEl) tagTextEl.textContent = item.tag;
          else tag.textContent = item.tag;
          const tagHalf = Math.min(200, Math.max(120, (tag.offsetWidth || 240) / 2));
          const cx = Math.max(tagHalf + 12, Math.min(cw - tagHalf - 12, x1 + w / 2));
          const placeBelow = y1 < 54 && (y2 + 46 < ch);
          const placeInside = y1 < 54 && !placeBelow;
          tag.classList.toggle('is-below', placeBelow);
          tag.classList.toggle('is-inside', placeInside);
          tag.style.left = `${Math.round(cx)}px`;
          tag.style.top = `${Math.round(placeInside ? y1 + 12 : placeBelow ? y2 + 11 : y1 - 11)}px`;
        }
      });
    }

    function goTour(idx, autoPlay = true) {
      ds.tourIdx = Math.max(0, Math.min(DEMO_TOUR.length - 1, Number(idx) || 0));
      ds.guided = true;
      const item = DEMO_TOUR[ds.tourIdx];
      ds.step = item.page;
      if (item.presetAuthor === 'good') {
        if (ds.authorMode !== 'good') {
          ds.authorMode = 'good';
          ds.authorDraft = cloneDraft(DEMO_GOOD_Q);
        }
        ds.authorCheck = item.code === '06' ? validateDemoDraft(ds.authorDraft) : null;
      } else if (item.presetAuthor === 'bad') {
        ds.authorMode = 'bad';
        ds.authorDraft = cloneDraft(DEMO_BAD_Q);
        ds.authorCheck = validateDemoDraft(ds.authorDraft);
      }
      paint(true);
      if (autoPlay && !ds.muted) playTourClip(true);
      else stopSpeech();
    }

    function paint(allowScroll = false) {
      dlg.classList.toggle('is-guided', ds.guided);
      let body = '';
      if (ds.step === 0) {
        const waiting = DEMO_BASE_ROSTER;
        body = `
          <div data-spot="scheme">${scoringSchemeHtml(true, 5, 3, ['第一章', '第二章', '第三章', '第四章', '第五章', '第六章', '第七章', '第八章'], [])}</div>
          <section class="qb-card" data-spot="group-box">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
              <div><h2 style="margin:0;">① 现场演示：在线集结、随机均分与迟到自动补组</h2>
              <p style="margin:4px 0 0;font-size:13.5px;color:var(--qb-muted);">以下均为虚拟示例姓名，点击按钮直观演示系统如何保证双方人数均衡。</p></div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <button type="button" class="qb-btn is-primary" data-demo-act="shuffle">${ds.grouped ? '重新随机均分' : '演示一键随机均分（6 人）'}</button>
                <button type="button" class="qb-btn is-gold" data-demo-act="late"${!ds.grouped || ds.lateIdx >= DEMO_LATE_POOL.length ? ' disabled' : ''}>＋ 模拟迟到同学进入</button>
              </div>
            </div>
            ${!ds.grouped ? `<div class="qb-banner is-info" style="margin-bottom:0;"><div><b>当前候场区（6 位虚拟同学已扫码进入）：</b>点击右上角「演示一键随机均分」，看系统瞬间打乱分进青岚队与赤霞队。
              <div class="qb-demo-roster">${waiting.map((n) => `<span class="qb-demo-stu">${esc(n)}</span>`).join('')}</div></div></div>` : `
              <div class="qb-duel-bar" style="margin-bottom:0;">
                <div class="qb-team-box is-a">
                  <div class="qb-team-head"><span class="qb-team-name">A 组 · 青岚队</span><span class="qb-chip is-a">${ds.teamA.length} 人</span></div>
                  <div class="qb-demo-roster">${ds.teamA.map((s) => `<span class="qb-demo-stu${s.late ? ' is-late' : ''}">${esc(s.name)}${s.late ? ' <span class="qb-chip is-gold">迟到自动补入</span>' : ''}</span>`).join('')}</div>
                </div>
                <div class="qb-team-box is-b">
                  <div class="qb-team-head"><span class="qb-team-name">B 组 · 赤霞队</span><span class="qb-chip is-b">${ds.teamB.length} 人</span></div>
                  <div class="qb-demo-roster">${ds.teamB.map((s) => `<span class="qb-demo-stu${s.late ? ' is-late' : ''}">${esc(s.name)}${s.late ? ' <span class="qb-chip is-gold">迟到自动补入</span>' : ''}</span>`).join('')}</div>
                </div>
              </div>`}
          </section>`;
      } else if (ds.step === 1) {
        const isGood = ds.authorMode === 'good';
        const d = ds.authorDraft;
        const v = validateDemoDraft(d);
        const showCheck = ds.authorCheck;
        const chapBad = !v.chapOk;
        const stemBad = v.sLen < 10;
        const expBad = v.eLen < 20;
        const chapOpts = [
          `<option value="">— 请选择本章（限定前八章） —</option>`,
          ...DEMO_ALLOWED_CHAPS.map((c) => `<option value="${esc(c)}"${d.chapter === c ? ' selected' : ''}>${esc(c)}</option>`),
          ...(d.chapter === DEMO_OUT_CHAP ? [`<option value="${esc(DEMO_OUT_CHAP)}" selected>${esc(DEMO_OUT_CHAP)}</option>`] : []),
        ].join('');
        body = `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:14px;">
            <span class="qb-chip ${showCheck ? (showCheck.ok ? 'is-ok' : 'is-bad') : 'is-a'}" style="font-size:14px;">${showCheck ? (showCheck.ok ? '✓ 校验通过 · 已模拟提交' : '✕ 校验未通过 · 已当场拦截') : '与学生端完全一致的真实出题页面（可直接点击填写演示）'}</span>
            <div style="display:flex;gap:8px;flex-wrap:wrap;" data-spot="author-toggle">
              <button type="button" class="qb-btn is-sm ${isGood ? 'is-primary' : ''}" data-demo-author="good">填入高质量「坑 AI」范例</button>
              <button type="button" class="qb-btn is-sm ${!isGood ? 'is-danger' : ''}" data-demo-author="bad">填入反面示例（看系统拦截）</button>
            </div>
          </div>
          <div class="qb-author-grid">
            <form class="qb-card" data-demo-author-form novalidate style="margin:0;">
              <h2>设计我的「坑 AI」选择题（1 题 · 5 分）</h2>
              <div class="qb-spot-group" data-spot="author-chap-stem">
                <div class="qb-field">
                  <label class="qb-lbl" for="demo-qb-chap">
                    <span>① 关联教材章节（必填）</span>
                    <small class="${chapBad ? 'is-bad' : 'is-ok'}" data-demo-chap-hint>${chapBad ? '✕ 超出本学期前八章范围！' : '限定前八章（第 1—8 章）'}</small>
                  </label>
                  <select id="demo-qb-chap" class="qb-select${chapBad ? ' is-field-err' : ''}" data-demo-field="chapter">${chapOpts}</select>
                </div>
                <div class="qb-field" style="margin-bottom:0;">
                  <label class="qb-lbl" for="demo-qb-stem">
                    <span>② 选择题题干（10—800 字）</span>
                    <small class="${stemBad ? 'is-bad' : 'is-ok'}" data-demo-stem-len>${v.sLen} 字</small>
                  </label>
                  <textarea id="demo-qb-stem" class="qb-textarea${stemBad ? ' is-field-err' : ''}" rows="3" maxlength="800" data-demo-field="stem" placeholder="围绕核心概念设计情景辨析题……">${esc(d.stem)}</textarea>
                </div>
              </div>
              <div class="qb-spot-group" data-spot="author-opts">
                <div class="qb-field" style="margin-bottom:0;">
                  <label class="qb-lbl"><span>③ 四个选项（勾选左侧单选圈设为标准答案）</span><small>A—D 不可留空或重复</small></label>
                  <div class="qb-opt-edit-list">${LETTERS.map((L, idx) => `
                    <div class="qb-opt-edit${d.answer === idx ? ' is-key' : ''}" data-demo-opt-row="${idx}">
                      <label class="qb-key-pick"><input type="radio" name="demo_answer" value="${idx}" data-demo-ans="${idx}"${d.answer === idx ? ' checked' : ''}><span>${L} 项${d.answer === idx ? '（答案）' : ''}</span></label>
                      <input type="text" class="qb-input" maxlength="260" data-demo-opt="${idx}" placeholder="填写选项 ${L} 内容……" value="${esc(d.options[idx] || '')}">
                    </div>`).join('')}
                  </div>
                </div>
              </div>
              <div class="qb-spot-group" data-spot="author-exp-ai">
                <div class="qb-field">
                  <label class="qb-lbl" for="demo-qb-exp">
                    <span>④ 权威解析（必填，至少 20 字）</span>
                    <small class="${expBad ? 'is-bad' : 'is-ok'}" data-demo-exp-len>${v.eLen} / 20+ 字${expBad ? '（不足！）' : ' ✓'}</small>
                  </label>
                  <textarea id="demo-qb-exp" class="qb-textarea${expBad ? ' is-field-err' : ''}" rows="3" maxlength="1200" data-demo-field="explain" placeholder="写明正确答案依据与强干扰项为何错误……">${esc(d.explain)}</textarea>
                </div>
                <div class="qb-field" style="margin-bottom:0;">
                  <label class="qb-lbl" for="demo-qb-ai"><span>⑤ AI 试测笔记（选填，有机会上大屏展示！）</span><small>记录你怎样把 AI 难倒</small></label>
                  <textarea id="demo-qb-ai" class="qb-textarea" rows="2" maxlength="600" data-demo-field="ai_note" placeholder="例如：用 DeepSeek / 豆包实测时，AI 误选了 A……">${esc(d.ai_note)}</textarea>
                </div>
              </div>
              <div class="qb-spot-group" data-spot="author-submit">
                <div data-demo-val-box>
                  ${showCheck ? (showCheck.ok
                    ? `<div class="qb-banner is-ok" style="margin-bottom:10px;"><div><b>✓ 全部必填项校验通过！模拟提交成功</b><br><small>正式课堂中，题目会立即加密入库，出题期对手完全不可见；切换「互攻答题」前随时可以回来修改并重新保存。</small></div></div>`
                    : `<div class="qb-banner is-bad" style="margin-bottom:10px;"><div><b>✕ 提交被系统当场拦截，请修改后再提交：</b><ul style="margin:6px 0 0;padding-left:18px;">${showCheck.errs.map((e) => `<li>${esc(e)}</li>`).join('')}</ul></div></div>`)
                    : `<p style="margin:0 0 10px;font-size:12.5px;color:var(--qb-muted);">点击下方按钮现场测试系统校验（纯本地沙盒，不会写入真实课堂）。</p>`}
                </div>
                <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
                  <button type="submit" class="qb-btn is-primary" data-demo-author-submit>${isGood ? '提交我的题目（演示校验）' : '试着提交反面示例（看拦截效果）'}</button>
                  <span style="font-size:12px;color:var(--qb-muted);">草稿自动缓存在本机，防误刷新丢失</span>
                </div>
              </div>
            </form>
            <aside class="qb-preview-box">
              <div class="qb-card" data-spot="author-preview" style="margin-bottom:12px;">
                <p class="qb-kicker">LIVE PREVIEW · 对手看到的样子</p>
                <div data-demo-preview>${renderDemoOpponentPreview(d)}</div>
                <div class="qb-tips">
                  <strong>如何出出「坑 AI 神题」？</strong>
                  <ul>
                    <li><b>概念微差辨析：</b>把教材里高度相近的两个提法（如“制度型开放”与“要素型开放”）放进具体经济场景。</li>
                    <li><b>因果倒置陷阱：</b>写出听起来很“正确”但因果顺序或主次关系反了的干扰项（AI 极易被高频词带偏）。</li>
                    <li><b>边界条件限定：</b>结合具体案例数据或阶段特征，避免空泛套话；同时确保解析严谨，防止被对手举报成废题！</li>
                  </ul>
                </div>
              </div>
              <div class="qb-card" style="margin:0;${isGood ? 'border-color:var(--qb-a-border);background:#f5fbf9;' : 'border-color:var(--qb-b-border);background:#fef6f5;'}">
                <h3 style="margin:0 0 4px;font-size:15px;">${isGood ? '当前范例逐项体检（5/5 合格）' : '为什么反面示例绝对拿不到分？'}</h3>
                <ul class="qb-demo-checklist">
                  <li class="${v.chapOk ? 'is-ok' : 'is-bad'}"><span>${v.chapOk ? '✓' : '✕'}</span><span><b>① 章节范围：</b>${v.chapOk ? '紧扣本学期前八章，合规有效' : '选了第九章超纲，服务端直接拒收'}</span></li>
                  <li class="${v.sLen >= 10 ? 'is-ok' : 'is-bad'}"><span>${v.sLen >= 10 ? '✓' : '✕'}</span><span><b>② 情景题干：</b>${isGood ? '具体政策辨析场景，避免泛泛而谈' : '空泛主观、毫无辨析依据，极易被举报'}</span></li>
                  <li class="${d.options.every((x) => x.trim()) && new Set(d.options.map((x) => x.trim())).size === 4 ? 'is-ok' : 'is-bad'}"><span>${isGood ? '✓' : '✕'}</span><span><b>③ 选项与答案：</b>${isGood ? '四项互斥清晰，A 项精准狙击 AI 惯性思维' : '选项敷衍雷同，无法区分真懂与瞎蒙'}</span></li>
                  <li class="${v.eLen >= 20 ? 'is-ok' : 'is-bad'}"><span>${v.eLen >= 20 ? '✓' : '✕'}</span><span><b>④ 权威解析：</b>${v.eLen >= 20 ? `共 ${v.eLen} 字（≥20 字），对手质疑也能稳过复核` : `仅 ${v.eLen} 字（不足 20 字底线），表单直接拦回`}</span></li>
                  <li class="is-ok"><span>${d.ai_note.trim() ? '★' : '○'}</span><span><b>⑤ AI 试测笔记：</b>${d.ai_note.trim() ? '已记录 AI 翻车过程，有机会上大屏展播' : '未填写（选填项；填了更容易在复盘环节出彩）'}</span></li>
                </ul>
              </div>
            </aside>
          </div>`;
      } else if (ds.step === 2) {
        const perm = DEMO_PERMS[ds.permIdx % DEMO_PERMS.length];
        const q2Pending = ds.demoModState === 'auto' && ds.demoFlags >= 3;
        const q2Status = ds.demoModState === 'approved' ? 'active' : ds.demoModState === 'voided' ? 'void' : (q2Pending ? 'pending' : 'active');
        body = `<section class="qb-card">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:12px;" data-spot="shuffle-bar">
            <div><h2 style="margin:0;">③ 现场体验：互攻答题、选项乱序防抄 & 举报废题演示（建议 20 分钟）</h2>
            <p style="margin:4px 0 0;font-size:13.5px;color:var(--qb-muted);">可直接点击选项邀请全班口头抢答，并点击「切换视角」与「模拟举报」演示两大公平机制。</p></div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="qb-btn" data-demo-act="shuffle_opts">切换另一位同学视角（第 ${(ds.permIdx % 3) + 1} 种选项乱序）</button>
              <button type="button" class="qb-btn is-gold" data-demo-act="toggle_hint">${ds.showTrapHint ? '隐藏第 1 题点评' : '揭晓第 1 题点评'}</button>
            </div>
          </div>
          <div class="qb-q-list">
            ${DEMO_ANS_QS.map((q, qi) => {
              const picked = ds.picks[q.id];
              const isFlawed = q.flawed;
              const statusMeta = STATUS_META[isFlawed ? q2Status : 'active'];
              return `<article class="qb-q-card${isFlawed && q2Status === 'pending' ? ' is-pending' : isFlawed && q2Status === 'void' ? ' is-void' : ''}"${isFlawed ? ' data-spot="flag-zone"' : ''}>
                <div class="qb-q-head">
                  <div class="qb-q-meta">
                    <span class="qb-q-no">示例题 ${qi + 1}</span>
                    <span class="qb-chip">${esc(q.chapter)}</span>
                    ${isFlawed ? `<span class="qb-chip ${statusMeta.cls}">${esc(statusMeta.label)}${q2Status === 'pending' ? '（暂不计入均分！）' : q2Status === 'void' ? '（已剔除）' : ''}</span>` : '<span class="qb-chip is-a">选项已按学号独立乱序</span>'}
                  </div>
                  ${isFlawed ? `<div style="display:flex;gap:6px;flex-wrap:wrap;">
                    <button type="button" class="qb-btn is-sm is-danger" data-demo-act="flag_inc">${QB_SVG.flag} 模拟对手举报（${ds.demoFlags} / 3）</button>
                    ${ds.demoFlags >= 3 ? `<button type="button" class="qb-btn is-sm is-ok" data-demo-act="mod_approve">✓ 演示审核通过</button>
                      <button type="button" class="qb-btn is-sm" data-demo-act="mod_void">✕ 演示判为废题</button>` : ''}
                  </div>` : '<span class="qb-chip">正常高质好题</span>'}
                </div>
                <p class="qb-q-stem">${esc(q.stem)}</p>
                <div class="qb-choices">${perm.map((canonIdx, dispIdx) => {
                  const on = picked === canonIdx;
                  const revealRight = !isFlawed && ds.showTrapHint && canonIdx === q.answer;
                  return `<button type="button" class="qb-choice${revealRight ? ' is-right' : on ? ' is-picked' : ''}" data-demo-pick="${q.id}:${canonIdx}">
                    <span class="qb-choice-letter">${LETTERS[dispIdx]}</span><span>${esc(q.options[canonIdx])}${revealRight ? ' <span class="qb-chip is-ok">✓ 正确答案</span>' : ''}</span>
                  </button>`;
                }).join('')}</div>
                ${!isFlawed && ds.showTrapHint ? `<div class="qb-explain-box"><p><b>现场讲解：</b>${esc(q.explain)}</p></div>` : ''}
                ${isFlawed && ds.demoFlags > 0 ? `<div class="qb-flags-box"><b>演示说明：</b>当前累计 ${ds.demoFlags} 位不同对手点击了「举报废题」。${ds.demoFlags < 3 ? `再有 ${3 - ds.demoFlags} 人举报即满 3 人，系统会自动挂起交老师审核！` : '已达到 3 人阈值！本题自动挂起为「待人工审核」，<b>未经老师人工审核通过绝不计入均分</b>；点击右上角可演示老师判废或放行。'}</div>` : ''}
              </article>`;
            }).join('')}
          </div>
        </section>`;
      } else if (ds.step === 3) {
        const L = ds.lab;
        const pts = 5;
        const kA = Math.min(L.kA, L.activeB);
        const kB = Math.min(L.kB, L.activeA);
        const pctA = L.activeB > 0 ? Math.round((kA * 1000) / L.activeB) / 10 : 0;
        const pctB = L.activeA > 0 ? Math.round((kB * 1000) / L.activeA) / 10 : 0;
        const rawA = Math.round(kA * pts * 10) / 10;
        const rawB = Math.round(kB * pts * 10) / 10;
        const win = pctB < pctA ? 'a' : pctA < pctB ? 'b' : 'tie';
        const diff = Math.abs(Math.round((pctA - pctB) * 10) / 10);
        body = `<div data-spot="score-lab">
          <section class="qb-victory ${win === 'b' ? 'is-b' : win === 'tie' ? 'is-tie' : ''}" style="padding:18px 22px;margin-bottom:14px;">
            <p class="qb-victory-kicker">INTERACTIVE SCORING LAB · 实时公平计分试算</p>
            <h2 style="font-size:22px;">${win === 'a' ? `A 组 · 青岚队 获胜！（把 B 组均分压低了 ${diff} 分）` : win === 'b' ? `B 组 · 赤霞队 获胜！（把 A 组均分压低了 ${diff} 分）` : '双方均分持平！'}</h2>
            <p>拖动下方滑块试试看：即便两组<b>总人数不同（${L.totA} vs ${L.totB}）</b>、<b>有效题数不同（${L.activeA} vs ${L.activeB}）</b>、且有未交卷同学，百分制均分照样绝对公平！</p>
          </section>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
            <button type="button" class="qb-btn is-sm is-primary" data-demo-preset="asym">示例 1：不对称人数／题数（A 胜）</button>
            <button type="button" class="qb-btn is-sm is-danger" data-demo-preset="flip">示例 2：B 组神题压低 A 组（B 反杀）</button>
            <button type="button" class="qb-btn is-sm is-gold" data-demo-preset="void_drop">示例 3：判废 2 道争议题后立即重算</button>
          </div>
          <div class="qb-lab-grid">
            <article class="qb-team-box is-a${win === 'a' ? ' is-win' : ''}">
              <div class="qb-team-head"><span class="qb-team-name">A 组 · 青岚队（答 B 组题）</span><span class="qb-chip is-a">总 ${L.totA} 人 · 交卷 ${L.subA} 人</span></div>
              <div class="qb-score-big">${pctA}<small>分（百分制均分）</small></div>
              <div class="qb-score-sub">计算过程：平均答对 ${kA} ÷ B 组有效 ${L.activeB} 题 × 100 = <b>${pctA} 分</b> ｜ 原始均分 ${rawA} / ${L.activeB * pts}（每题 5 分）</div>
              <div class="qb-score-sub" style="color:var(--qb-a);margin-top:4px;">✓ 未交卷 ${L.totA - L.subA} 人不计入分母，不拉低 A 组队友均分</div>
              <div class="qb-lab-ctrl">
                <label class="qb-lab-row"><span>B 组有效题总数 M</span><input type="range" min="5" max="35" value="${L.activeB}" data-demo-lab="activeB"><b>${L.activeB} 题</b></label>
                <label class="qb-lab-row"><span>A 组平均答对 k</span><input type="range" min="0" max="${L.activeB}" value="${kA}" data-demo-lab="kA"><b>${kA} 题</b></label>
              </div>
            </article>
            <article class="qb-team-box is-b${win === 'b' ? ' is-win' : ''}">
              <div class="qb-team-head"><span class="qb-team-name">B 组 · 赤霞队（答 A 组题）</span><span class="qb-chip is-b">总 ${L.totB} 人 · 交卷 ${L.subB} 人</span></div>
              <div class="qb-score-big">${pctB}<small>分（百分制均分）</small></div>
              <div class="qb-score-sub">计算过程：平均答对 ${kB} ÷ A 组有效 ${L.activeA} 题 × 100 = <b>${pctB} 分</b> ｜ 原始均分 ${rawB} / ${L.activeA * pts}（每题 5 分）</div>
              <div class="qb-score-sub" style="color:var(--qb-b);margin-top:4px;">✓ 未交卷 ${L.totB - L.subB} 人不计入分母；B 组另剔除废题 ${L.voidB} 道不计入 M</div>
              <div class="qb-lab-ctrl">
                <label class="qb-lab-row"><span>A 组有效题总数 M</span><input type="range" min="5" max="35" value="${L.activeA}" data-demo-lab="activeA"><b>${L.activeA} 题</b></label>
                <label class="qb-lab-row"><span>B 组平均答对 k</span><input type="range" min="0" max="${L.activeA}" value="${kB}" data-demo-lab="kB"><b>${kB} 题</b></label>
              </div>
            </article>
          </div>
        </div>`;
      } else {
        body = `
          <section class="qb-card">
            <h2 style="margin-bottom:4px;">⑤ 揭晓与错题复盘抢先看：同学们最后能收获什么？（建议 17 分钟）</h2>
            <p style="margin:0 0 14px;font-size:13.5px;color:var(--qb-muted);">揭晓后进入<b>「错题复盘环节」</b>：教室大屏将从<b>错误人数最多</b>的那道题开始逐题讲评，醒目标注<b>出题队伍与作者姓名</b>；每位同学也会收到个人答卷解析与出题杀伤战报！</p>
            <div class="qb-two-col" style="margin-bottom:14px;" data-spot="battle-report">
              <div class="qb-card" style="margin:0;background:#fdfbf7;">
                <h3>个人出题杀伤战报（示例）</h3>
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                  <span class="qb-chip is-ok">有效计分</span>
                  <b style="color:var(--qb-b);font-size:14px;">坑倒 20 / 25 位对手（对手正答率 20%）</b>
                </div>
                <p style="font-size:13.5px;font-weight:600;margin:0 0 8px;">${esc(DEMO_GOOD_Q.stem)}</p>
                ${distBarsHtml(DEMO_GOOD_Q.options, 1, [16, 5, 3, 1], null, false)}
              </div>
              <div style="display:grid;gap:12px;">
                ${honorsHtml(
                  [{ author_name: '张明远', team: 'a', stem: '关于“两重”“两新”与超长期特别国债的协同作用……', accuracy: 20, wrong: 20, answered: 25 },
                   { author_name: '陈若水', team: 'b', stem: '在平台经济“二选一”反垄断治理中……', accuracy: 28, wrong: 18, answered: 25 }],
                  [{ name: '李思涵', team: 'a', correct: 22, total: 24, raw: 110, pct: 91.7 },
                   { name: '刘知礼', team: 'b', correct: 25, total: 28, raw: 125, pct: 89.3 }]
                )}
              </div>
            </div>
            <div class="qb-banner is-ok" style="margin-bottom:0;align-items:center;" data-spot="debrief-cta">
              <div><b>错题复盘与课后沉淀：</b>大屏将按答错人数从多到少逐题复盘（醒目标注出题队伍与作者＋头号陷阱项＋AI 翻车笔记），全班有效题库一键导出 Word 复习汇编，胜队与 Top 3 还可由老师一键发修为！</div>
              <button type="button" class="qb-btn is-primary" data-demo-close>演示完毕，进入正式课堂</button>
            </div>
          </section>`;
      }

      const tour = DEMO_TOUR[ds.tourIdx];
      const tourPct = Math.round(((ds.tourIdx + 1) * 100) / DEMO_TOUR.length);
      const spotHtml = ds.guided && tour ? `
        <div class="qb-spot-layer" data-qb-spot-layer aria-hidden="true">
          <svg><defs><mask id="qbSpotMask"><rect width="100%" height="100%" fill="#fff"/><rect data-spot-hole fill="#000" rx="16"/></mask></defs>
            <rect class="qb-spot-dim" width="100%" height="100%" mask="url(#qbSpotMask)"/>
            <rect class="qb-spot-outline" data-spot-outline rx="16"/>
          </svg>
          <div class="qb-spot-tag" data-spot-tag><span class="qb-spot-dot" aria-hidden="true"></span><span data-spot-tag-text>${esc(tour.tag)}</span></div>
        </div>` : '';

      const coachRailHtml = ds.guided && tour ? `
        <aside class="qb-coach-rail" data-qb-coach aria-label="语音框选引导">
          <div class="qb-coach-progress" aria-hidden="true"><i style="width:${tourPct}%"></i></div>
          <div class="qb-coach-head">
            <span class="qb-coach-kicker">导览第 ${ds.tourIdx + 1} / ${DEMO_TOUR.length} 步</span>
            <button type="button" class="qb-coach-close-btn" data-demo-act="toggle_guide" title="关闭导览，进入全宽自由演示">${QB_SVG.close}<span>自由演示</span></button>
          </div>
          <div class="qb-coach-dots" role="navigation" aria-label="12 步导览快捷跳转">
            ${DEMO_TOUR.map((t, i) => `<button type="button" class="qb-coach-dot${i === ds.tourIdx ? ' is-now' : i < ds.tourIdx ? ' is-done' : ''}" data-tour-jump="${i}" title="第 ${i + 1} 步：${esc(t.title)}" aria-label="跳转到第 ${i + 1} 步"></button>`).join('')}
          </div>
          <div class="qb-coach-body">
            <h3 class="qb-coach-title">${esc(tour.title)}</h3>
            <div class="qb-coach-guide-box">
              <span class="qb-coach-micro">操作与讲解要点</span>
              <p class="qb-coach-inst">${esc(tour.inst)}</p>
            </div>
            <div class="qb-coach-why">
              <span class="qb-coach-micro is-gold">教学设计意图</span>
              <p>${esc(tour.why)}</p>
            </div>
            <div class="qb-speech-bar">
              <div class="qb-speech-ctrls">
                <button type="button" class="qb-speech-btn is-play" data-speech-play>${ds.speaking ? `${QB_SVG.pause}<span>暂停</span>` : `${QB_SVG.play}<span>播放讲解</span>`}</button>
                <button type="button" class="qb-speech-btn" data-speech-replay title="从头重听本步">${QB_SVG.replay}<span>重听</span></button>
                <button type="button" class="qb-speech-btn" data-speech-rate title="切换语音播报速度">${ds.rate.toFixed(2).replace(/\.00$/, '')}×</button>
                <button type="button" class="qb-speech-btn" data-speech-auto aria-pressed="${ds.autoGuide}" title="开启后播完本步语音自动移框到下一步">自动:${ds.autoGuide ? '开' : '关'}</button>
                <button type="button" class="qb-speech-btn is-icon" data-speech-mute title="${ds.muted ? '取消静音' : '静音'}" aria-label="${ds.muted ? '取消静音' : '静音'}">${ds.muted ? QB_SVG.mute : QB_SVG.vol}</button>
              </div>
              <div class="qb-speech-prog-row">
                <div class="qb-speech-prog"><i data-speech-fill style="width:0%"></i></div>
                <span class="qb-speech-time" data-speech-time>准备就绪</span>
              </div>
              <div data-speech-tip class="qb-speech-tip"></div>
            </div>
            <details class="qb-speech-script"><summary>查看本步解说词（静音也能照读）</summary><p>${esc(tour.script)}</p></details>
          </div>
          <div class="qb-coach-acts">
            <button type="button" class="qb-btn qb-coach-prev" data-tour-prev${ds.tourIdx <= 0 ? ' disabled' : ''}>← 上一步</button>
            <button type="button" class="qb-btn is-primary qb-coach-next" data-tour-next>${ds.tourIdx >= DEMO_TOUR.length - 1 ? '完成导览 · 自由演示' : '下一步并播放 →'}</button>
          </div>
        </aside>` : '';

      dlg.innerHTML = `<div class="qb-demo-shell">
        <header class="qb-demo-bar">
          <div class="qb-demo-brand">
            <span class="qb-demo-emblem" aria-hidden="true">演</span>
            <div class="qb-demo-titles">
              <strong>出题／答题攻防战 · 玩法演示模式</strong>
              <small>纯本机沙盒演练 · 真实学生视角与公平计分 · 绝不写入课堂后台</small>
            </div>
          </div>
          <div class="qb-demo-bar-acts">
            <button type="button" class="qb-demo-hbtn${ds.guided ? ' is-active' : ''}" data-demo-act="toggle_guide">${QB_SVG.spark}<span>${ds.guided ? '语音框选导览：开' : '开启语音框选导览'}</span></button>
            <button type="button" class="qb-demo-hbtn" data-demo-act="reset">${QB_SVG.replay}<span>重置</span></button>
            <button type="button" class="qb-demo-hbtn is-exit" data-demo-close>${QB_SVG.close}<span>退出（Esc）</span></button>
          </div>
        </header>
        <nav class="qb-demo-tabs" role="tablist" aria-label="玩法演示 5 个章节">
          ${DEMO_STEPS.map((s, i) => `<button type="button" class="qb-demo-tab${ds.step === i ? ' is-now' : i < ds.step ? ' is-done' : ''}" data-demo-step="${i}" role="tab" aria-selected="${ds.step === i}"><b>${i < ds.step ? QB_SVG.check : s.no}</b><span>${esc(s.label)}</span></button>`).join('')}
        </nav>
        <div class="qb-demo-workspace">
          <div class="qb-demo-canvas-wrap" data-demo-canvas>
            <div class="qb-demo-stage" data-demo-stage>${body}</div>
            ${spotHtml}
          </div>
          ${coachRailHtml}
        </div>
        ${!ds.guided ? `<footer class="qb-demo-foot">
          <span class="qb-demo-foot-info">自由演示第 ${ds.step + 1} / ${DEMO_STEPS.length} 页 · 所有按钮均可现场交互，绝不影响正式课堂</span>
          <div style="display:flex;gap:8px;align-items:center;">
            <button type="button" class="qb-btn is-sm" data-demo-act="toggle_guide">${QB_SVG.spark} 重新开启 12 步语音导览</button>
            <button type="button" class="qb-btn is-sm" data-demo-prev${ds.step <= 0 ? ' disabled' : ''}>← 上一页</button>
            <button type="button" class="qb-btn is-sm is-primary" data-demo-next${ds.step >= DEMO_STEPS.length - 1 ? ' disabled' : ''}>下一页 →</button>
          </div>
        </footer>` : ''}
      </div>`;

      const stage = dlg.querySelector('[data-demo-stage]');
      if (stage) stage.addEventListener('scroll', () => positionSpotlight(false), { passive: true });
      updateSpeechUI();
      if (ds.guided) positionSpotlight(allowScroll);
    }

    if (!dlg.dataset.wired) {
      dlg.dataset.wired = '1';
      dlg.addEventListener('close', () => stopSpeech());
      window.addEventListener('resize', () => { if (dlg.open && ds.guided) positionSpotlight(false); });
      dlg.addEventListener('input', (ev) => {
        if (ev.target.matches('[data-demo-lab]')) {
          const k = ev.target.dataset.demoLab;
          ds.lab[k] = Number(ev.target.value);
          if (ds.lab.kA > ds.lab.activeB) ds.lab.kA = ds.lab.activeB;
          if (ds.lab.kB > ds.lab.activeA) ds.lab.kB = ds.lab.activeA;
          paint(false);
          return;
        }
        if (ev.target.matches('[data-demo-field]')) {
          const f = ev.target.dataset.demoField;
          ds.authorDraft[f] = ev.target.value;
          const v = validateDemoDraft(ds.authorDraft);
          const sEl = dlg.querySelector('[data-demo-stem-len]');
          if (sEl) { sEl.textContent = `${v.sLen} 字`; sEl.className = v.sLen < 10 ? 'is-bad' : 'is-ok'; }
          const eEl = dlg.querySelector('[data-demo-exp-len]');
          if (eEl) { eEl.textContent = `${v.eLen} / 20+ 字${v.eLen < 20 ? '（不足！）' : ' ✓'}`; eEl.className = v.eLen < 20 ? 'is-bad' : 'is-ok'; }
          const pv = dlg.querySelector('[data-demo-preview]');
          if (pv) pv.innerHTML = renderDemoOpponentPreview(ds.authorDraft);
          return;
        }
        if (ev.target.matches('[data-demo-opt]')) {
          const idx = Number(ev.target.dataset.demoOpt);
          ds.authorDraft.options[idx] = ev.target.value;
          const pv = dlg.querySelector('[data-demo-preview]');
          if (pv) pv.innerHTML = renderDemoOpponentPreview(ds.authorDraft);
        }
      });
      dlg.addEventListener('change', (ev) => {
        if (ev.target.matches('[data-demo-field="chapter"]')) {
          ds.authorDraft.chapter = ev.target.value;
          ds.authorCheck = validateDemoDraft(ds.authorDraft);
          paint(false);
          return;
        }
        if (ev.target.matches('[data-demo-ans]')) {
          ds.authorDraft.answer = Number(ev.target.dataset.demoAns);
          paint(false);
        }
      });
      dlg.addEventListener('submit', (ev) => {
        if (!ev.target.matches('[data-demo-author-form]')) return;
        ev.preventDefault();
        ds.authorCheck = validateDemoDraft(ds.authorDraft);
        paint(false);
      });
      dlg.addEventListener('click', (ev) => {
        if (ev.target.closest('[data-demo-close]')) { stopSpeech(); dlg.close(); return; }
        if (ev.target.closest('[data-speech-play]')) {
          if (ds.speaking) {
            clearTimeout(autoTimer);
            try { audio.pause(); } catch (e) { /* 忽略 */ }
            try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (e) { /* 忽略 */ }
            ds.speaking = false;
            updateSpeechUI();
          } else {
            ds.muted = false;
            playTourClip(ds.curSec <= 0 || ds.curSec >= ds.durSec);
          }
          return;
        }
        if (ev.target.closest('[data-speech-replay]')) { ds.muted = false; playTourClip(true); return; }
        if (ev.target.closest('[data-speech-auto]')) { ds.autoGuide = !ds.autoGuide; paint(false); return; }
        if (ev.target.closest('[data-speech-rate]')) {
          const rates = [1.0, 1.15, 1.25];
          ds.rate = rates[(rates.indexOf(ds.rate) + 1) % rates.length];
          audio.playbackRate = ds.rate;
          paint(false);
          return;
        }
        if (ev.target.closest('[data-speech-mute]')) {
          ds.muted = !ds.muted;
          if (ds.muted) stopSpeech();
          else playTourClip(true);
          paint(false);
          return;
        }
        const jumpDot = ev.target.closest('[data-tour-jump]');
        if (jumpDot) { goTour(Number(jumpDot.dataset.tourJump) || 0, true); return; }
        if (ev.target.closest('[data-tour-prev]')) { goTour(ds.tourIdx - 1, true); return; }
        if (ev.target.closest('[data-tour-next]')) {
          if (ds.tourIdx >= DEMO_TOUR.length - 1) { ds.guided = false; stopSpeech(); paint(false); }
          else goTour(ds.tourIdx + 1, true);
          return;
        }
        const stBtn = ev.target.closest('[data-demo-step]');
        if (stBtn) {
          const pg = Number(stBtn.dataset.demoStep);
          if (ds.guided) {
            const firstIdx = DEMO_TOUR.findIndex((t) => t.page === pg);
            if (firstIdx >= 0) { goTour(firstIdx, true); return; }
          }
          ds.step = pg;
          paint(false);
          return;
        }
        if (ev.target.closest('[data-demo-prev]')) {
          if (ds.guided) goTour(ds.tourIdx - 1, true);
          else { ds.step = Math.max(0, ds.step - 1); paint(false); }
          return;
        }
        if (ev.target.closest('[data-demo-next]')) {
          if (ds.guided) goTour(ds.tourIdx + 1, true);
          else { ds.step = Math.min(DEMO_STEPS.length - 1, ds.step + 1); paint(false); }
          return;
        }
        const au = ev.target.closest('[data-demo-author]');
        if (au) {
          ds.authorMode = au.dataset.demoAuthor;
          ds.authorDraft = cloneDraft(ds.authorMode === 'good' ? DEMO_GOOD_Q : DEMO_BAD_Q);
          ds.authorCheck = ds.authorMode === 'bad' ? validateDemoDraft(ds.authorDraft) : null;
          paint(false);
          return;
        }
        const pk = ev.target.closest('[data-demo-pick]');
        if (pk) { const [qid, c] = pk.dataset.demoPick.split(':'); ds.picks[qid] = Number(c); paint(false); return; }
        const pr = ev.target.closest('[data-demo-preset]');
        if (pr) {
          const p = pr.dataset.demoPreset;
          if (p === 'asym') ds.lab = { activeA: 28, activeB: 24, kA: 19, kB: 15, subA: 26, totA: 32, subB: 25, totB: 29, voidB: 2 };
          else if (p === 'flip') ds.lab = { activeA: 28, activeB: 24, kA: 11, kB: 21, subA: 26, totA: 32, subB: 25, totB: 29, voidB: 0 };
          else if (p === 'void_drop') ds.lab = { activeA: 28, activeB: 22, kA: 19, kB: 18, subA: 26, totA: 32, subB: 25, totB: 29, voidB: 4 };
          paint(false);
          return;
        }
        const act = ev.target.closest('[data-demo-act]');
        if (act) {
          const a = act.dataset.demoAct;
          if (a === 'toggle_guide') {
            ds.guided = !ds.guided;
            if (ds.guided) {
              const idx = Math.max(0, DEMO_TOUR.findIndex((t) => t.page === ds.step));
              goTour(idx, true);
            } else {
              stopSpeech();
              paint(false);
            }
          } else if (a === 'reset') { stopSpeech(); ds = freshState(); paint(true); playTourClip(true); }
          else if (a === 'shuffle') {
            const arr = DEMO_BASE_ROSTER.slice();
            for (let i = arr.length - 1; i > 0; i -= 1) { const j = Math.floor(Math.random() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
            ds.teamA = arr.slice(0, 3).map((name) => ({ name, late: false }));
            ds.teamB = arr.slice(3).map((name) => ({ name, late: false }));
            ds.lateIdx = 0;
            ds.grouped = true;
            paint(false);
          } else if (a === 'late' && ds.grouped && ds.lateIdx < DEMO_LATE_POOL.length) {
            const name = DEMO_LATE_POOL[ds.lateIdx++];
            const target = ds.teamA.length <= ds.teamB.length ? ds.teamA : ds.teamB;
            target.push({ name, late: true });
            paint(false);
          } else if (a === 'shuffle_opts') { ds.permIdx += 1; paint(false); }
          else if (a === 'toggle_hint') { ds.showTrapHint = !ds.showTrapHint; paint(false); }
          else if (a === 'flag_inc') { ds.demoFlags = Math.min(3, ds.demoFlags + 1); ds.demoModState = 'auto'; paint(false); }
          else if (a === 'mod_approve') { ds.demoModState = 'approved'; paint(false); }
          else if (a === 'mod_void') { ds.demoModState = 'voided'; paint(false); }
        }
      });
      document.addEventListener('keydown', (ev) => {
        if (!dlg.open) return;
        if (ev.target && /^(INPUT|TEXTAREA|SELECT)$/.test(ev.target.tagName)) return;
        if (ev.key === 'ArrowRight' || ev.key === 'PageDown') {
          ev.preventDefault();
          if (ds.guided && ds.tourIdx < DEMO_TOUR.length - 1) goTour(ds.tourIdx + 1, true);
          else if (!ds.guided) { ds.step = Math.min(DEMO_STEPS.length - 1, ds.step + 1); paint(false); }
        } else if (ev.key === 'ArrowLeft' || ev.key === 'PageUp') {
          ev.preventDefault();
          if (ds.guided && ds.tourIdx > 0) goTour(ds.tourIdx - 1, true);
          else if (!ds.guided) { ds.step = Math.max(0, ds.step - 1); paint(false); }
        }
      });
    }

    return {
      open(startStep = 0) {
        ds.guided = true;
        const firstIdx = Math.max(0, DEMO_TOUR.findIndex((t) => t.page === (Number(startStep) || 0)));
        ds.tourIdx = firstIdx;
        ds.step = DEMO_TOUR[firstIdx].page;
        if (!dlg.open && typeof dlg.showModal === 'function') dlg.showModal();
        paint(true);
        playTourClip(true);
      },
    };
  }

  /* ========================================================================
   *  模式二：课堂完整版（/teacher/xjp-economy/qb01.html）＋全屏投屏复盘
   * ======================================================================== */
  function initTeacherScreen(host, config) {
    let backend = null;
    try { backend = window.ClassLive && window.ClassLive.create(config); } catch (e) { console.error(e); }
    if (!backend) {
      host.innerHTML = `<div class="qb-card"><h2>课堂后台未连接</h2></div>`;
      return;
    }

    const params = new URLSearchParams(location.search);
    let roomId = Number(params.get('room')) || 0;
    const classId = Number(params.get('class')) || 0;
    const autoDemo = params.get('demo') === '1';
    const autoReview = params.get('review') === '1';
    const autoFs = params.get('fs') === '1';
    const focusQid = Number(params.get('q')) || 0;
    const demoCtrl = createDemoController(document.body);
    let autoDemoOpened = false;
    let autoReviewOpened = false;
    let autoFsOpened = false;

    const projDlg = document.createElement('dialog');
    projDlg.className = 'qb-proj';
    projDlg.setAttribute('data-qb-proj-dialog', '');
    projDlg.setAttribute('aria-label', '出题／答题攻防战全屏指挥模式');
    document.body.appendChild(projDlg);

    const st = {
      board: null,
      entryOpen: true,
      filter: 'review',
      userPickedFilter: false,
      hideAnswers: true,
      userToggledHide: false,
      drawer: '',
      expandAll: false,
      expandedIds: new Set(),
      projOpen: false,
      projSlide: 0,
      projVoteIdx: 0,
      projRevealed: false,
      focusFilter: 'all',
      fixQid: null,
      timer: 0,
      statusMsg: '',
    };

    const reviewQueueOf = (b) => sortForReview((b && b.questions || []).filter((q) => q.status === 'active'));

    const setStatus = (text) => {
      st.statusMsg = text || '';
      const el = host.querySelector('[data-qb-tstatus]');
      if (el) { el.textContent = st.statusMsg; el.hidden = !st.statusMsg; }
      const fsEl = projDlg.querySelector('[data-qb-fs-status]');
      if (fsEl) fsEl.textContent = st.statusMsg;
    };

    function renderProjectionDialog(b) {
      const r = b.result || {};
      const cnt = b.counts || {};
      const plan = { ...DEFAULT_STAGE_PLAN, ...(b.stage_plan || {}) };
      const memA = (b.members || []).filter((m) => m.team === 'a');
      const memB = (b.members || []).filter((m) => m.team === 'b');
      const hasGroups = memA.length + memB.length >= 2;
      const qA = (b.questions || []).filter((q) => q.team === 'a' && (q.status === 'active' || q.status === 'pending')).length;
      const qB = (b.questions || []).filter((q) => q.team === 'b' && (q.status === 'active' || q.status === 'pending')).length;
      const subA = memA.filter((m) => m.answered).length;
      const subB = memB.filter((m) => m.answered).length;
      const pendingN = Number(r.pending_count) || 0;
      const reviewQs = reviewQueueOf(b);
      const totalSlides = 2 + reviewQs.length;
      const chapSummary = summarizeChapters(b.allowed_chapters, config.chapters || []);

      // 顶部 6 步全屏进度灯
      const fsIdx = !st.entryOpen ? 0 : b.phase === 'lobby' ? 1 : b.phase === 'authoring' ? 2 : b.phase === 'answering' ? 3 : b.phase === 'voting' ? 4 : 5;
      const fsSteps = [
        '① 开始游戏',
        `② 集结均分 (${plan.lobby}分)`,
        `③ AI出题 (${plan.authoring}分)`,
        `④ 互攻答题 (${plan.answering}分)`,
        `⑤ 废题投票 (${plan.voting || 6}分)`,
        `⑥ 计分复盘 (${plan.revealed}分)`,
      ];
      const stepsBarHtml = `<div class="qb-fs-steps">${fsSteps.map((lb, i) => `<span class="qb-fs-step${i < fsIdx ? ' is-done' : i === fsIdx ? ' is-now' : ''}">${esc(lb)}</span>`).join('')}</div>`;

      let stageHtml = '';
      let footLeft = '';
      let footRight = '';

      if (!st.entryOpen) {
        // 状态 A：尚未对学生开放 → 巨幅「开始游戏」按钮（一键开放并自动拉入全班学生端！）
        stageHtml = `<div class="qb-fs-hero">
          <p class="qb-kicker" style="color:#f5cf7b;">FULLSCREEN BATTLE · 全屏模式引导</p>
          <h2 class="qb-proj-title">${esc(b.room_name || '出题／答题攻防战')}</h2>
          <p class="qb-proj-sub">教师点击下方「开始游戏」后，学生端将自动弹出并进入本游戏；未自动进入的同学也可点击页面按钮直接进入。</p>
          <div class="qb-fs-pills">
            <span>限定范围：${esc(chapSummary)}</span>
            <span>全程允许使用 AI</span>
            <span>每题 ${b.points_per_q || 5} 分折算百分制</span>
            <span>对方答题均分更低 → 本组获胜</span>
          </div>
          <div class="qb-fs-cta-row">
            <button type="button" class="qb-fs-bigbtn" data-qb-fs-start>▶ 开始游戏（开放入口，学生端自动进入）</button>
            <button type="button" class="qb-fs-bigbtn is-ghost" data-qb-demo-open="0">${QB_SVG.spark} 先放 12 步玩法演示（自然人声＋真实出题页框选）</button>
          </div>
          <p data-qb-fs-status role="status" style="margin:14px 0 0;font-size:15px;color:#ffe399;min-height:1.4em;">${esc(st.statusMsg)}</p>
        </div>`;
        footLeft = '当前状态：待开放（学生端尚未进入） · 建议先用「玩法演示」向大一同学讲清如何出题，再点「开始游戏」';
      } else if (b.phase === 'lobby') {
        const presentNames = (b.members || []).map((m) => m.name).filter(Boolean);
        stageHtml = `<div class="qb-fs-hero" style="max-width:1120px;">
          <p class="qb-kicker" style="color:#8de3d7;">STEP 1 · 全班集结与随机均分</p>
          <h2 class="qb-proj-title">${hasGroups ? '已完成随机均分，随时可开启出题！' : '游戏已开启，正在等待全班自动进入……'}</h2>
          <p class="qb-proj-sub" style="margin-bottom:16px;">${hasGroups ? '迟到进入的同学将自动补入人数较少一组。确认无误后点击下方按钮开启 22 分钟 AI 辅助出题！' : '同学们打开网页会自动弹出进入；若未自动进入，请点击页面上的「进入出题／答题攻防战」按钮！'}</p>
          ${!hasGroups ? `
            <div class="qb-fs-counter"><strong>${cnt.joined_room || 0}</strong><span>人已进入本次攻防战</span></div>
            <p style="font-size:15px;color:rgba(249,245,236,.75);margin:0;">当前在线 ${cnt.online_now || 0} 人 · 本班点名册 ${cnt.roster || 0} 人（每 3 秒自动刷新）</p>
            ${presentNames.length ? `<div class="qb-fs-chips">${presentNames.map((n) => `<span>${esc(n)}</span>`).join('')}</div>` : ''}
          ` : `
            <div class="qb-proj-duel" style="text-align:left;margin-top:8px;">
              <div class="qb-proj-team">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;"><b style="font-size:21px;color:#8de3d7;">A 组 · 青岚队</b><span style="font-size:18px;font-weight:800;color:#ffe399;">${memA.length} 人</span></div>
                <div class="qb-fs-chips" style="justify-content:flex-start;margin:0;max-height:24vh;">${memA.map((m) => `<span>${esc(m.name)}</span>`).join('')}</div>
              </div>
              <div class="qb-proj-team">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;"><b style="font-size:21px;color:#ffb4a8;">B 组 · 赤霞队</b><span style="font-size:18px;font-weight:800;color:#ffe399;">${memB.length} 人</span></div>
                <div class="qb-fs-chips" style="justify-content:flex-start;margin:0;max-height:24vh;">${memB.map((m) => `<span>${esc(m.name)}</span>`).join('')}</div>
              </div>
            </div>
          `}
          <div class="qb-fs-cta-row">
            ${!hasGroups ? `
              <button type="button" class="qb-fs-bigbtn" data-qb-tact="group_room">第 1 步：一键随机均分 A／B 组（${cnt.joined_room || 0} 人）</button>
              <button type="button" class="qb-fs-bigbtn is-ghost" data-qb-tact="group_roster">按全班点名册均分（${cnt.roster || 0} 人）</button>
            ` : `
              <button type="button" class="qb-fs-bigbtn" data-qb-tstage="authoring">▶ 第 2 步：开启 AI 辅助出题（${plan.authoring} 分钟）</button>
              <button type="button" class="qb-fs-bigbtn is-ghost" data-qb-tact="group_room">重新随机均分</button>
              <button type="button" class="qb-fs-bigbtn is-ghost" data-qb-demo-open="1">${QB_SVG.spark} 播真实出题页示范</button>
            `}
          </div>
          <p data-qb-fs-status role="status" style="margin:12px 0 0;font-size:15px;color:#ffe399;min-height:1.4em;">${esc(st.statusMsg)}</p>
        </div>`;
        footLeft = '大屏已自动隐藏所有学号 · 迟到同学进入时将自动补入人数较少一组';
      } else if (b.phase === 'authoring') {
        const pctA = memA.length ? Math.min(100, Math.round((qA * 100) / memA.length)) : 0;
        const pctB = memB.length ? Math.min(100, Math.round((qB * 100) / memB.length)) : 0;
        const cd = formatCountdown(b.stage_ends_at);
        stageHtml = `<div style="max-width:1120px;width:100%;margin:0 auto;">
          <div class="qb-fs-clock">
            <p class="qb-kicker" style="color:#8de3d7;margin-bottom:4px;">STEP 2 · AI 辅助出题进行中（防泄题：双方互不可见）</p>
            <div class="qb-fs-clock-num${cd && cd.cls ? ' ' + cd.cls : ''}" data-qb-timer="${esc(b.stage_ends_at || '')}" data-qb-tprefix="">${cd ? esc(cd.text) : '未计时'}</div>
            <div style="display:flex;justify-content:center;gap:8px;flex-wrap:wrap;margin-top:8px;">
              <button type="button" class="qb-proj-close" data-qb-ttimer="ext:3">+3 分钟</button>
              <button type="button" class="qb-proj-close" data-qb-ttimer="ext:5">+5 分钟</button>
              <button type="button" class="qb-proj-close" data-qb-ttimer="set:${plan.authoring}">↻ 重置 ${plan.authoring} 分</button>
              <button type="button" class="qb-proj-close" data-qb-ttimer="clear">暂停计时</button>
            </div>
          </div>
          <div class="qb-proj-duel">
            <div class="qb-proj-team">
              <div style="display:flex;justify-content:space-between;align-items:baseline;"><b style="font-size:22px;color:#8de3d7;">A 组 · 青岚队</b><span style="font-size:28px;font-weight:900;color:#ffe399;">${qA} <small style="font-size:16px;opacity:.75;">/ ${memA.length} 题</small></span></div>
              <div class="qb-fs-prog-track"><div class="qb-fs-prog-fill" style="width:${pctA}%;"></div></div>
              <div style="font-size:14.5px;opacity:.8;">完成率 ${pctA}% · 切换答题前同学可随时修改保存</div>
            </div>
            <div class="qb-proj-team">
              <div style="display:flex;justify-content:space-between;align-items:baseline;"><b style="font-size:22px;color:#ffb4a8;">B 组 · 赤霞队</b><span style="font-size:28px;font-weight:900;color:#ffe399;">${qB} <small style="font-size:16px;opacity:.75;">/ ${memB.length} 题</small></span></div>
              <div class="qb-fs-prog-track"><div class="qb-fs-prog-fill is-b" style="width:${pctB}%;"></div></div>
              <div style="font-size:14.5px;opacity:.8;">完成率 ${pctB}% · 大屏隐藏题干与答案防止泄题</div>
            </div>
          </div>
          <div class="qb-fs-checklist">
            <span>① 选限定章节（${esc(chapSummary)}）</span>
            <span>② 写具体情景题干</span>
            <span>③ 填满 A—D 并点左侧圆圈设答案</span>
            <span>④ 写 ≥20 字权威解析</span>
            <span>⑤ 选填 AI 翻车笔记有机会上大屏</span>
          </div>
          <div class="qb-fs-cta-row">
            <button type="button" class="qb-fs-bigbtn" data-qb-tstage="answering">▶ 第 3 步：锁定出题，开始互攻答题（${plan.answering} 分钟）</button>
            <button type="button" class="qb-fs-bigbtn is-ghost" data-qb-demo-open="1">${QB_SVG.spark} 重播真实出题页示范</button>
          </div>
          <p data-qb-fs-status role="status" style="text-align:center;margin:10px 0 0;font-size:15px;color:#ffe399;min-height:1.4em;">${esc(st.statusMsg)}</p>
        </div>`;
        footLeft = '学生端同步显示倒计时与实时进度 · 如同学查阅章节教材，页底始终保留「进入攻防战」一键回战按钮';
      } else if (b.phase === 'answering') {
        const pctA = memA.length ? Math.min(100, Math.round((subA * 100) / memA.length)) : 0;
        const pctB = memB.length ? Math.min(100, Math.round((subB * 100) / memB.length)) : 0;
        const allSubmitted = (memA.length + memB.length) > 0 && (subA + subB) >= (memA.length + memB.length);
        const fsFocus = b.focus_summary || {};
        const cd = formatCountdown(b.stage_ends_at);
        stageHtml = `<div style="max-width:1120px;width:100%;margin:0 auto;">
          <div class="qb-fs-clock">
            <p class="qb-kicker" style="color:#ffb4a8;margin-bottom:4px;">STEP 3 · 互攻答题进行中（选项按人独立乱序 · 切屏监控试点运行中）</p>
            <div class="qb-fs-clock-num${cd && cd.cls ? ' ' + cd.cls : ''}" data-qb-timer="${esc(b.stage_ends_at || '')}" data-qb-tprefix="">${cd ? esc(cd.text) : '未计时'}</div>
            <div style="display:flex;justify-content:center;gap:8px;flex-wrap:wrap;margin-top:8px;">
              <button type="button" class="qb-proj-close" data-qb-ttimer="ext:3">+3 分钟</button>
              <button type="button" class="qb-proj-close" data-qb-ttimer="ext:5">+5 分钟</button>
              <button type="button" class="qb-proj-close" data-qb-ttimer="set:${plan.answering}">↻ 重置 ${plan.answering} 分</button>
              <button type="button" class="qb-proj-close" data-qb-ttimer="clear">暂停计时</button>
              <span class="qb-fs-step" style="border-color:rgba(255,198,120,.45);color:#ffe4a6;">${QB_SVG.eye} 切屏试点：${fsFocus.switched_students || 0} 人 / ${fsFocus.total_switches || 0} 次${fsFocus.away_now_count ? ` · <i class="qb-live-dot" aria-hidden="true"></i>${fsFocus.away_now_count} 人离页中` : ''}</span>
            </div>
          </div>
          <div class="qb-proj-duel">
            <div class="qb-proj-team">
              <div style="display:flex;justify-content:space-between;align-items:baseline;"><b style="font-size:22px;color:#8de3d7;">A 组 · 青岚堡 交卷</b><span style="font-size:28px;font-weight:900;color:#ffe399;">${subA} <small style="font-size:16px;opacity:.75;">/ ${memA.length} 人</small></span></div>
              <div class="qb-fs-prog-track"><div class="qb-fs-prog-fill" style="width:${pctA}%;"></div></div>
              <div style="font-size:14.5px;opacity:.8;">正在攻克 B 组 ${r.active_b || 0} 道有效题 · 交卷率 ${pctA}%</div>
            </div>
            <div class="qb-proj-team">
              <div style="display:flex;justify-content:space-between;align-items:baseline;"><b style="font-size:22px;color:#ffb4a8;">B 组 · 赤霞关 交卷</b><span style="font-size:28px;font-weight:900;color:#ffe399;">${subB} <small style="font-size:16px;opacity:.75;">/ ${memB.length} 人</small></span></div>
              <div class="qb-fs-prog-track"><div class="qb-fs-prog-fill is-b" style="width:${pctB}%;"></div></div>
              <div style="font-size:14.5px;opacity:.8;">正在攻克 A 组 ${r.active_a || 0} 道有效题 · 交卷率 ${pctB}%</div>
            </div>
          </div>
          ${pendingN > 0 ? `<div class="qb-fs-alert">
            <span>${QB_SVG.flag} 已有 <b>${pendingN} 道争议题</b>被举报满 ${b.flag_threshold || 3} 次挂起！等全班答完后，点击下方按钮统一进入<b>「全班废题投票＋老师一票否决」</b>环节。</span>
          </div>` : ''}
          <div class="qb-fs-cta-row">
            <button type="button" class="qb-fs-bigbtn" data-qb-tstage="voting">${QB_SVG.scale} 第 4 步：${allSubmitted ? '全员已交卷！进入废题投票审核' : `结束答题，进入废题投票审核（已交 ${subA + subB}/${memA.length + memB.length}）`}</button>
          </div>
          <p data-qb-fs-status role="status" style="text-align:center;margin:10px 0 0;font-size:15px;color:#ffe399;min-height:1.4em;">${esc(st.statusMsg)}</p>
        </div>`;
        footLeft = '全班答完后先进入废题投票审核，全部题目确认无误后再统一统计最终分数！';
      } else if (b.phase === 'voting') {
        const pendQs = (b.questions || []).filter((q) => q.status === 'pending');
        const cd = formatCountdown(b.stage_ends_at);
        if (pendQs.length > 0) {
          st.projVoteIdx = Math.max(0, Math.min(pendQs.length - 1, st.projVoteIdx));
          const vq = pendQs[st.projVoteIdx];
          const v = vq.votes || { void: 0, keep: 0, void_a: 0, keep_a: 0, void_b: 0, keep_b: 0, total: 0 };
          const vetoKeep = (v.void || 0) > (v.keep || 0);
          const vetoVoid = (v.keep || 0) > (v.void || 0);
          const reasons = Array.isArray(vq.flags) ? vq.flags : [];
          stageHtml = `<div class="qb-proj-qbox is-vote-court">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding-bottom:12px;border-bottom:1px solid var(--qb-line);">
              <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
                <span class="qb-review-rank is-vote" style="font-size:14.5px;padding:5px 14px;">${QB_SVG.scale} 废题投票 第 ${st.projVoteIdx + 1} / ${pendQs.length} 题</span>
                <span class="qb-chip">${esc(vq.chapter || '')}</span>
                <span class="qb-chip is-bad">${QB_SVG.flag} 被举报 ${vq.flag_count || 0} 次</span>
                <span class="qb-chip">投票中匿名隐藏作者与组别</span>
              </div>
              ${b.stage_ends_at ? timerBadgeHtml(b.stage_ends_at, '投票剩余') : ''}
            </div>
            <p class="qb-proj-qstem">${esc(vq.stem)}</p>
            <div class="qb-proj-opts">${(vq.options || []).map((opt, idx) => `
              <div class="qb-proj-opt${Number(vq.answer) === idx ? ' is-right' : ''}">
                <span><b>${LETTERS[idx]}.</b> ${esc(opt)}</span>
                ${Number(vq.answer) === idx ? '<span style="white-space:nowrap;font-size:14px;color:var(--qb-ok);">✓ 作者设定答案</span>' : ''}
              </div>`).join('')}</div>
            <div class="qb-explain-box" style="margin-top:12px;font-size:15.5px;"><p><b>作者解析：</b>${esc(vq.explain)}</p></div>
            ${reasons.length ? `<div class="qb-flags-box" style="margin-top:8px;"><b>${QB_SVG.flag} 举报理由：</b>${reasons.slice(0, 4).map((f) => `[${esc(FLAG_LABEL[f.tag] || f.tag)}]${f.reason ? esc(f.reason) : ''}`).join('； ')}</div>` : ''}
            ${voteTugHtml(v, true)}
            <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-top:14px;padding-top:12px;border-top:1px dashed var(--qb-line);">
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <button type="button" class="qb-btn ${vetoKeep ? 'is-gold' : 'is-ok'}" data-qb-mod="approve:${vq.id}">${vetoKeep ? `${QB_SVG.gavel} 老师一票否决：保留有效` : '✓ 确认有效（计入均分）'}</button>
                <button type="button" class="qb-btn is-danger" data-qb-mod="void:${vq.id}">${vetoVoid ? `${QB_SVG.gavel} 老师一票否决：判为废题` : '✕ 确认判废（剔除不计分）'}</button>
                <button type="button" class="qb-btn" data-qb-fix-open="${vq.id}">${QB_SVG.pen} 更正答案并保留</button>
              </div>
              <span style="font-size:13.5px;color:var(--qb-muted);">全班手机端实时投票中 · 裁决完全部 ${pendQs.length} 题后自动解锁最终计分</span>
            </div>
            <p data-qb-fs-status role="status" style="margin:8px 0 0;font-size:14px;color:var(--qb-a);min-height:1.2em;">${esc(st.statusMsg)}</p>
          </div>`;
          footLeft = `投票审题中：还剩 ${pendQs.length} 道争议题待老师裁决（全部确认后方可统计最终分数）`;
          footRight = pendQs.length > 1 ? `<div class="qb-proj-nav">
            <button type="button" class="qb-proj-close" data-qb-proj-vstep="-1"${st.projVoteIdx <= 0 ? ' disabled style="opacity:.4;"' : ''}>← 上一争议题</button>
            <button type="button" class="qb-proj-close" data-qb-proj-vstep="1"${st.projVoteIdx >= pendQs.length - 1 ? ' disabled style="opacity:.4;"' : ''}>下一争议题 →</button>
          </div>` : '';
        } else {
          stageHtml = `<div class="qb-fs-hero">
            <p class="qb-kicker" style="color:#8de3d7;">STEP 4 COMPLETE · 全部题目已确认无误</p>
            <h2 class="qb-proj-title">全部争议题已审核完毕！</h2>
            <p class="qb-proj-sub">当前有效题库：A 组 ${r.active_a || 0} 题 · B 组 ${r.active_b || 0} 题（已剔除废题 ${r.void_count || 0} 道）。点击下方按钮立即统计最终分数并大屏揭晓胜负！</p>
            ${cd ? `<div style="margin-bottom:14px;">${timerBadgeHtml(b.stage_ends_at, '本环节剩余', 'is-dark')}</div>` : ''}
            <div class="qb-fs-cta-row">
              <button type="button" class="qb-fs-bigbtn" data-qb-tstage="revealed">${QB_SVG.trophy} 第 5 步：统计并揭晓最终分数与复盘！</button>
            </div>
            <p data-qb-fs-status role="status" style="margin:14px 0 0;font-size:15px;color:#ffe399;min-height:1.4em;">${esc(st.statusMsg)}</p>
          </div>`;
          footLeft = '所有题目均已确认无误，点击上方金钮立即统一计算最终分数并向全班揭晓！';
        }
      } else {
        // 状态 E：已揭晓 → 胜负总览 / 荣誉榜 / 逐题错题复盘（从错最多的第 1 题开始！）
        st.projSlide = Math.max(0, Math.min(totalSlides - 1, st.projSlide));
        if (st.projSlide === 0) {
          const w = r.winner || 'none';
          const winText = w === 'a' ? 'A 组 · 青岚队 获胜！' : w === 'b' ? 'B 组 · 赤霞队 获胜！' : w === 'tie' ? '双方势均力敌 · 打平！' : '攻防战实时战报';
          const diff = r.avg_pct_a != null && r.avg_pct_b != null ? Math.abs(Math.round((Number(r.avg_pct_a) - Number(r.avg_pct_b)) * 10) / 10) : null;
          const subText = w === 'a' ? `A 组出题更难，将 B 组答题均分压低了 ${diff} 分`
            : w === 'b' ? `B 组出题更难，将 A 组答题均分压低了 ${diff} 分`
              : w === 'tie' ? `双方答题均分均为 ${r.avg_pct_a} 分` : '按对方有效题百分制均分定胜负（均分更低者败）';
          stageHtml = `<div style="text-align:center;">
            <p class="qb-kicker" style="color:#e9d8b3;">FINAL SHOWDOWN · 攻防总决战</p>
            <h2 class="qb-proj-title">${esc(winText)}</h2>
            <p class="qb-proj-sub">${esc(subText)}</p>
          </div>
          <div class="qb-proj-duel">
            <div class="qb-proj-team${w === 'a' ? ' is-win' : ''}">
              <div style="display:flex;align-items:center;gap:12px;font-size:21px;font-weight:800;color:#8de3d7;">${crestImgHtml('a', 46, 'is-fs')}<span>A 组 · 青岚队 ${w === 'a' ? '· 胜出' : ''}</span></div>
              <div class="qb-proj-num">${fmtNum(r.avg_pct_a)}<span style="font-size:22px;font-weight:600;opacity:.75;"> 分</span></div>
              <div style="font-size:16px;opacity:.85;">答 B 组 ${r.active_b || 0} 道有效题 · 原始均分 ${fmtNum(r.avg_raw_a)} / ${r.max_raw_a || 0} · 交卷 ${r.submitted_a || 0} 人</div>
            </div>
            <div class="qb-proj-team${w === 'b' ? ' is-win' : ''}">
              <div style="display:flex;align-items:center;gap:12px;font-size:21px;font-weight:800;color:#ffb4a8;">${crestImgHtml('b', 46, 'is-fs')}<span>B 组 · 赤霞队 ${w === 'b' ? '· 胜出' : ''}</span></div>
              <div class="qb-proj-num">${fmtNum(r.avg_pct_b)}<span style="font-size:22px;font-weight:600;opacity:.75;"> 分</span></div>
              <div style="font-size:16px;opacity:.85;">答 A 组 ${r.active_a || 0} 道有效题 · 原始均分 ${fmtNum(r.avg_raw_b)} / ${r.max_raw_b || 0} · 交卷 ${r.submitted_b || 0} 人</div>
            </div>
          </div>`;
        } else if (st.projSlide === 1) {
          const authors = (r.top_authors || []).slice(0, 3);
          const solvers = (r.top_solvers || []).slice(0, 3);
          stageHtml = `<h2 class="qb-proj-title" style="text-align:center;margin-bottom:24px;">攻防战荣誉榜</h2>
          <div class="qb-proj-duel">
            <div class="qb-proj-team">
              <h3 style="margin:0 0 16px;font-size:22px;color:#f5cf7b;">坑 AI 出题王 Top 3</h3>
              ${authors.length ? authors.map((a, i) => `<div style="display:flex;justify-content:space-between;align-items:center;padding:12px 14px;border-radius:12px;background:rgba(255,255,255,.08);margin-bottom:10px;">
                <div><b style="font-size:19px;">#${i + 1} ${esc(a.author_name)}</b> <span style="opacity:.75;font-size:14px;">（${teamLabel(a.team, true)} · ${esc(a.chapter)}）</span></div>
                <div style="text-align:right;"><b style="color:#ffaba0;font-size:19px;">错 ${a.wrong}/${a.answered} 人</b><div style="font-size:13px;opacity:.78;">正答率 ${fmtNum(a.accuracy, '%')}</div></div>
              </div>`).join('') : '<p style="opacity:.7;">暂无数据</p>'}
            </div>
            <div class="qb-proj-team">
              <h3 style="margin:0 0 16px;font-size:22px;color:#8de3d7;">破题高手 Top 3</h3>
              ${solvers.length ? solvers.map((s, i) => `<div style="display:flex;justify-content:space-between;align-items:center;padding:12px 14px;border-radius:12px;background:rgba(255,255,255,.08);margin-bottom:10px;">
                <div><b style="font-size:19px;">#${i + 1} ${esc(s.name)}</b> <span style="opacity:.75;font-size:14px;">（${teamLabel(s.team, true)}）</span></div>
                <div style="text-align:right;"><b style="color:#8de3d7;font-size:21px;">${fmtNum(s.pct)} 分</b><div style="font-size:13px;opacity:.78;">答对 ${s.correct}/${s.total} 题</div></div>
              </div>`).join('') : '<p style="opacity:.7;">暂无数据</p>'}
            </div>
          </div>
          ${reviewQs.length ? `<div style="text-align:center;margin-top:22px;"><button type="button" class="qb-fs-bigbtn" style="min-height:50px;font-size:18px;" data-qb-proj-next>开始错题复盘环节（从错误最多的第 1 题讲起 →）</button></div>` : ''}`;
        } else {
          const revIdx = st.projSlide - 2;
          const q = reviewQs[revIdx];
          const stats = q.stats || { answered: 0, right: 0, wrong: 0, accuracy: null, dist: [0, 0, 0, 0] };
          const dist = stats.dist || [0, 0, 0, 0];
          const ansTotal = dist.reduce((s, n) => s + (Number(n) || 0), 0);
          const trap = topTrapOf(q);
          stageHtml = `<div class="qb-proj-qbox">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding-bottom:12px;border-bottom:1px solid var(--qb-line);">
              <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
                <span class="qb-review-rank" style="font-size:14.5px;padding:5px 14px;">错题复盘 第 ${revIdx + 1} / ${reviewQs.length} 题${revIdx === 0 ? '（错误最多）' : ''}</span>
                <span class="qb-team-pill ${teamCls(q.team)}" style="font-size:14.5px;padding:5px 14px;"><i aria-hidden="true"></i>${esc(teamLabel(q.team, true))}</span>
                <span class="qb-chip" style="font-size:14.5px;padding:5px 12px;color:var(--qb-ink);">出题人：<b>${esc(q.author_name || '同学')}</b></span>
                <span class="qb-chip">${esc(q.chapter)}</span>
              </div>
              <span class="qb-chip is-bad" style="font-size:14.5px;padding:5px 13px;">${esc(wrongRateText(stats))}</span>
            </div>
            <p class="qb-proj-qstem">${esc(q.stem)}</p>
            <div class="qb-proj-opts">${(q.options || []).map((opt, idx) => {
              const isRight = st.projRevealed && Number(q.answer) === idx;
              const isTrap = st.projRevealed && trap && trap.idx === idx;
              const cntN = Number(dist[idx]) || 0;
              const pct = ansTotal ? Math.round((cntN * 100) / ansTotal) : 0;
              return `<div class="qb-proj-opt${isRight ? ' is-right' : isTrap ? ' is-trap' : ''}">
                <span><b>${LETTERS[idx]}.</b> ${esc(opt)}</span>
                ${st.projRevealed ? `<span style="white-space:nowrap;font-size:14px;color:${isRight ? 'var(--qb-ok)' : isTrap ? 'var(--qb-b)' : 'var(--qb-muted)'};">${isRight ? '✓ ' : isTrap ? '' : ''}${cntN} 人 (${pct}%)</span>` : ''}
              </div>`;
            }).join('')}</div>
            ${st.projRevealed ? `
              ${trap ? `<div class="qb-trap-pill" style="font-size:14.5px;margin-top:12px;">${QB_SVG.alert} 头号陷阱项：${trap.letter} 项（共误导了 ${trap.count} 位对手）</div>` : ''}
              <div class="qb-explain-box" style="margin-top:12px;font-size:16px;">
                <p><b>✓ 标准答案 ${LETTERS[q.answer]} · 权威解析：</b>${esc(q.explain)}</p>
              </div>
              ${q.ai_note ? `<div class="qb-ai-note" style="font-size:15px;"><b>出题人（${esc(teamLabel(q.team, false))} · ${esc(q.author_name)}）AI 翻车实录：</b>${esc(q.ai_note)}</div>` : ''}
            ` : `<div style="margin-top:18px;text-align:center;"><button type="button" class="qb-btn is-gold" style="font-size:16px;padding:11px 26px;" data-qb-proj-reveal>✦ 揭晓答案、误选分布与 AI 翻车笔记（空格 / →）</button></div>`}
          </div>`;
        }
        footLeft = `第 ${st.projSlide + 1} / ${totalSlides} 页${st.projSlide >= 2 ? ` · 错题复盘 ${st.projSlide - 1}/${reviewQs.length}` : ''} · 键盘 ← / → 或翻页笔切换`;
        footRight = `<div class="qb-proj-nav">
          <button type="button" class="qb-proj-close" data-qb-proj-prev${st.projSlide <= 0 ? ' disabled style="opacity:.4;"' : ''}>← 上一页</button>
          <button type="button" class="qb-proj-close" data-qb-proj-next${st.projSlide >= totalSlides - 1 && (st.projSlide < 2 || st.projRevealed) ? ' disabled style="opacity:.4;"' : ''}>下一页 →</button>
        </div>`;
      }

      return `<div class="qb-proj-wrap">
        <div>
          <div class="qb-proj-head">
            <span class="qb-proj-brand">${esc(config.courseTitle || '习近平经济思想概论')} · 攻防战全屏模式（已隐藏学号）</span>
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
              ${b.phase === 'revealed' && b.stage_ends_at ? timerBadgeHtml(b.stage_ends_at, '复盘剩余', 'is-dark') : ''}
              ${b.phase === 'revealed' && reviewQs.length && st.projSlide < 2 ? `<button type="button" class="qb-proj-close" data-qb-proj-at="0">直达错题复盘 #1</button>` : ''}
              <button type="button" class="qb-proj-close" data-qb-demo-open="0">${QB_SVG.spark} 玩法演示</button>
              <button type="button" class="qb-proj-close" data-qb-proj-close>✕ 退出全屏（Esc）</button>
            </div>
          </div>
          ${stepsBarHtml}
        </div>
        <div class="qb-proj-stage">${stageHtml}</div>
        <div class="qb-proj-foot">
          <span style="font-size:14px;opacity:.82;">${footLeft}</span>
          ${footRight}
        </div>
      </div>`;
    }

    function renderTeacherCard(q, idx, opts) {
      const isReview = Boolean(opts.isReview);
      const hideSensitive = Boolean(opts.hideSensitive);
      const phase = opts.phase || 'lobby';
      const stats = q.stats || { answered: 0, right: 0, wrong: 0, accuracy: null, dist: [0, 0, 0, 0] };
      const sm = STATUS_META[q.status] || { label: q.status, cls: '' };
      const flags = Array.isArray(q.flags) ? q.flags : [];
      const trap = topTrapOf(q);
      const isPending = q.status === 'pending';
      const expanded = isPending || st.expandAll || st.expandedIds.has(Number(q.id));
      const revIdx = opts.revIdx;
      const wrongCount = Number(stats.wrong) || 0;
      const rankTone = wrongCount >= 2 ? 'is-hot' : wrongCount === 1 ? 'is-mid' : 'is-calm';

      const digestParts = [];
      if (hideSensitive) {
        digestParts.push('投屏隐私已开启 · 标准答案、解析与学号已隐藏');
      } else {
        digestParts.push(`标准答案 <b>${LETTERS[q.answer] || '—'}</b>`);
        if (trap) digestParts.push(`头号陷阱 <b>${trap.letter} 项</b>（误导 ${trap.count} 人）`);
        if (q.ai_note) digestParts.push('含 AI 翻车笔记');
        if (!isReview) digestParts.push(`对手作答 ${stats.answered || 0} 人 · 正答率 ${fmtNum(stats.accuracy, '%')}`);
      }
      if (flags.length) digestParts.push(`<span style="color:var(--qb-b);font-weight:700;">${flags.length} 条举报</span>`);

      return `<article class="qb-t-qcard${isPending ? ' is-pending' : q.status === 'void' ? ' is-void' : ''}${expanded ? ' is-open' : ''}" ${isReview ? `data-qb-revq="${q.id}"` : `data-qb-tq="${q.id}"`}>
        <div class="qb-t-qhead">
          <div class="qb-t-qmeta">
            ${isReview
              ? `<span class="qb-t-rank ${rankTone}">复盘 #${idx + 1} · ${esc(wrongRateText(stats))}</span>`
              : `<span class="qb-q-no">#${idx + 1}</span>`}
            <span class="qb-team-pill is-sm ${teamCls(q.team)}"><i aria-hidden="true"></i>${esc(teamLabel(q.team, true))}</span>
            <span class="qb-t-author">出题人：<b>${esc(q.author_name || '同学')}</b>${!hideSensitive && q.author_sid ? `<small>（${esc(q.author_sid)}）</small>` : ''}</span>
            <span class="qb-chip">${esc(q.chapter || '未选章节')}</span>
            ${!isReview || q.status !== 'active' ? `<span class="qb-chip ${sm.cls}">${esc(sm.label)}</span>` : ''}
            ${rulingBadgeHtml(q.ruling_source)}
            ${q.flag_count > 0 ? `<span class="qb-chip is-bad">举报 ${q.flag_count}</span>` : ''}
            ${q.votes && q.votes.total > 0 ? `<span class="qb-chip is-gold">投票 废${q.votes.void}:留${q.votes.keep}</span>` : ''}
          </div>
          <div class="qb-t-qacts">
            ${revIdx != null && revIdx >= 0 ? `<button type="button" class="qb-btn is-sm is-gold" data-qb-proj-at="${revIdx}">${QB_SVG.screen}<span>从本题全屏复盘</span></button>` : ''}
            <button type="button" class="qb-t-expand-btn" data-qb-qtoggle="${q.id}" aria-expanded="${expanded}"><span>${expanded ? '收起详情' : '展开详情'}</span>${QB_SVG.chevD}</button>
          </div>
        </div>
        <p class="qb-t-stem">${esc(q.stem)}</p>
        ${!expanded ? `<div class="qb-t-digest">${digestParts.join('<span class="qb-t-sep" aria-hidden="true">·</span>')}</div>` : `
          <div class="qb-t-detail">
            ${distBarsHtml(q.options, q.answer, stats.dist, null, hideSensitive)}
            ${!hideSensitive && trap ? `<div class="qb-trap-pill">${QB_SVG.alert} 头号陷阱项：${trap.letter} 项（误导了 ${trap.count} 位对手）</div>` : ''}
            ${hideSensitive ? '<p class="qb-t-privacy-note">（投屏隐私已开启：标准答案、权威解析与学号已隐藏，关闭右上角「隐私防泄题」可查阅）</p>' : `
              <div class="qb-explain-box">
                <p><b>✓ 标准答案 ${LETTERS[q.answer] || '—'} · 权威解析：</b>${esc(q.explain)}</p>
                ${q.review_note ? `<p style="color:var(--qb-warn);"><b>裁决／审核说明：</b>${esc(q.review_note)}</p>` : ''}
              </div>
              ${q.ai_note ? `<div class="qb-ai-note"><b>AI 试测笔记：</b>${esc(q.ai_note)}</div>` : ''}
            `}
            ${flags.length ? `<div class="qb-flags-box">
              <b>${QB_SVG.flag} 学生举报明细（${flags.length} 条${isPending ? ' · 已挂起待投票裁决，确认前不计入均分' : ''}）：</b>
              <ul>${flags.map((f) => `<li><b>${esc(f.name || f.sid)}</b> [${esc(FLAG_LABEL[f.tag] || f.tag)}]${f.reason ? `：${esc(f.reason)}` : ''}</li>`).join('')}</ul>
            </div>` : ''}
            ${(isPending || (q.votes && q.votes.total > 0)) ? voteTugHtml(q.votes, true) : ''}
            <div class="qb-mod-bar">
              ${(() => {
                const v = q.votes || { void: 0, keep: 0 };
                const vetoKeep = (v.void || 0) > (v.keep || 0);
                const vetoVoid = (v.keep || 0) > (v.void || 0);
                return `
                  ${q.status !== 'active' ? `<button type="button" class="qb-btn is-sm ${vetoKeep ? 'is-gold' : 'is-ok'}" data-qb-mod="approve:${q.id}">${vetoKeep ? `${QB_SVG.gavel} 一票否决：保留有效` : '✓ 确认有效（计入均分）'}</button>` : ''}
                  ${q.status !== 'void' ? `<button type="button" class="qb-btn is-sm is-danger" data-qb-mod="void:${q.id}">${vetoVoid ? `${QB_SVG.gavel} 一票否决：判为废题` : '✕ 判为废题（剔除）'}</button>` : ''}
                  ${phase === 'voting' && q.status !== 'pending' ? `<button type="button" class="qb-btn is-sm" data-qb-mod="to_vote:${q.id}">${QB_SVG.scale} 送入全班投票</button>` : ''}
                  <button type="button" class="qb-btn is-sm" data-qb-fix-open="${q.id}">${QB_SVG.pen} 更正答案</button>
                  ${phase === 'authoring' && q.status !== 'returned' ? `<button type="button" class="qb-btn is-sm" data-qb-mod="return:${q.id}">↩ 退回修改</button>` : ''}`;
              })()}
            </div>
          </div>`}
      </article>`;
    }

    function renderTeacherView(b) {
      syncClock(b.server_now);
      st.board = b;
      const plan = { ...DEFAULT_STAGE_PLAN, ...(b.stage_plan || {}) };
      if (!st.userToggledHide) st.hideAnswers = b.phase === 'authoring' || b.phase === 'answering';
      if (!st.userPickedFilter) st.filter = b.phase === 'revealed' ? 'review' : b.phase === 'voting' ? 'pending' : 'all';
      const r = b.result || {};
      const cnt = b.counts || {};
      const fs = b.focus_summary || { total_switches: 0, switched_students: 0, away_now_count: 0, total_away_sec: 0 };
      const allQs = b.questions || [];
      const memA = (b.members || []).filter((m) => m.team === 'a');
      const memB = (b.members || []).filter((m) => m.team === 'b');
      const qA = allQs.filter((q) => q.team === 'a' && q.status === 'active').length;
      const qB = allQs.filter((q) => q.team === 'b' && q.status === 'active').length;
      const subA = memA.filter((m) => m.answered).length;
      const subB = memB.filter((m) => m.answered).length;
      const pendingN = Number(r.pending_count) || 0;
      const voidN = allQs.filter((q) => q.status === 'void' || q.status === 'returned').length;
      const reviewQs = reviewQueueOf(b);
      const revIdxMap = new Map(reviewQs.map((q, i) => [Number(q.id), i]));
      const qs = st.filter === 'review' ? reviewQs : allQs.filter((q) => {
        if (st.filter === 'pending') return q.status === 'pending';
        if (st.filter === 'a') return q.team === 'a';
        if (st.filter === 'b') return q.team === 'b';
        if (st.filter === 'void') return q.status === 'void' || q.status === 'returned';
        return true;
      });

      const phaseBadge = !st.entryOpen
        ? { label: '待开放', cls: 'is-warn' }
        : b.phase === 'lobby' ? { label: '集结分组', cls: 'is-a' }
          : b.phase === 'authoring' ? { label: 'AI 出题中', cls: 'is-a' }
            : b.phase === 'answering' ? { label: '互攻答题中', cls: 'is-b' }
              : b.phase === 'voting' ? { label: '废题投票中', cls: 'is-warn' }
                : { label: '已揭晓 · 复盘', cls: 'is-gold' };

      // 单行核心态势指标（不重复大屏巨幅横幅与双记分牌，一屏直览关键数据）
      let pulseMetricsHtml = '';
      if (!st.entryOpen) {
        pulseMetricsHtml = `<span class="qb-t-metric-note">学生端尚未开放 · 点击右上角<b>「进入全屏模式」</b>即可一键开始游戏并自动拉入全班</span>`;
      } else if (b.phase === 'revealed') {
        const w = r.winner || 'none';
        const pa = r.avg_pct_a != null ? Number(r.avg_pct_a) : null;
        const pb = r.avg_pct_b != null ? Number(r.avg_pct_b) : null;
        const diff = pa != null && pb != null ? Math.abs(Math.round((pa - pb) * 10) / 10) : null;
        const winText = w === 'a' ? 'A 组 · 青岚队 获胜' : w === 'b' ? 'B 组 · 赤霞队 获胜' : w === 'tie' ? '双方打平' : '暂未判定';
        pulseMetricsHtml = `
          <span class="qb-t-verdict ${w === 'b' ? 'is-b' : w === 'a' ? 'is-a' : 'is-gold'}">${QB_SVG.trophy}<span>${esc(winText)}</span></span>
          <span class="qb-t-stat"><b>A</b> ${fmtNum(pa, '分')}</span>
          <span class="qb-t-vs">vs</span>
          <span class="qb-t-stat"><b>B</b> ${fmtNum(pb, '分')}</span>
          ${diff != null && (w === 'a' || w === 'b') ? `<span class="qb-t-delta">压低 ${diff} 分</span>` : ''}`;
      } else if (b.phase === 'voting') {
        pulseMetricsHtml = `
          <span class="qb-t-stat">答卷已锁 <b>${subA + subB}/${memA.length + memB.length}</b></span>
          <span class="qb-t-stat ${pendingN > 0 ? 'is-b' : 'is-a'}">待裁争议题 <b>${pendingN}</b> 道</span>
          ${pendingN === 0
            ? `<button type="button" class="qb-btn is-sm is-gold" data-qb-tstage="revealed">${QB_SVG.trophy} 全部确认 · 统计并揭晓最终分</button>`
            : '<span class="qb-t-stat is-muted">全部裁决后自动解锁计分</span>'}`;
      } else if (b.phase === 'lobby') {
        pulseMetricsHtml = `
          <span class="qb-t-stat">在线 <b>${cnt.online_now || 0}</b> 人</span>
          <span class="qb-t-stat">已加入 <b>${cnt.joined_room || 0}</b> 人</span>
          <span class="qb-t-stat is-a">A 组 <b>${memA.length}</b> 人</span>
          <span class="qb-t-stat is-b">B 组 <b>${memB.length}</b> 人</span>`;
      } else if (b.phase === 'authoring') {
        pulseMetricsHtml = `
          <span class="qb-t-stat is-a">A 组出题 <b>${qA}/${memA.length}</b></span>
          <span class="qb-t-stat is-b">B 组出题 <b>${qB}/${memB.length}</b></span>
          <span class="qb-t-stat is-muted">在线 ${cnt.online_now || 0} 人</span>`;
      } else {
        pulseMetricsHtml = `
          <span class="qb-t-stat is-a">A 组交卷 <b>${subA}/${memA.length}</b></span>
          <span class="qb-t-stat is-b">B 组交卷 <b>${subB}/${memB.length}</b></span>
          <span class="qb-t-stat is-muted">有效题 A:${r.active_a || 0} / B:${r.active_b || 0}</span>`;
      }

      // 按需展开的互斥轻量抽屉（大屏已有控制项全部折叠收纳，不占默认首屏）
      let drawerHtml = '';
      if (st.drawer === 'controls') {
        drawerHtml = `<div class="qb-t-drawer" data-qb-drawer-panel="controls">
          <div class="qb-t-drawer-row">
            <span class="qb-t-drawer-lbl">流程与分组</span>
            <div class="qb-t-drawer-btns">
              ${b.phase === 'lobby' || b.phase === 'authoring' ? `<button type="button" class="qb-btn is-sm" data-qb-tact="group_room">随机均分已加入（${cnt.joined_room || 0} 人）</button>
                <button type="button" class="qb-btn is-sm" data-qb-tact="group_roster">按全班点名册均分（${cnt.roster || 0} 人）</button>` : ''}
              <button type="button" class="qb-btn is-sm ${b.phase === 'lobby' ? 'is-primary' : ''}" data-qb-tstage="authoring">② 开启 AI 出题（${plan.authoring}分）</button>
              <button type="button" class="qb-btn is-sm ${b.phase === 'authoring' ? 'is-primary' : ''}" data-qb-tstage="answering">③ 开启互攻答题（${plan.answering}分）</button>
              <button type="button" class="qb-btn is-sm ${b.phase === 'answering' ? 'is-primary' : ''}" data-qb-tstage="voting">④ 废题投票审核（${plan.voting || 6}分）</button>
              <button type="button" class="qb-btn is-sm ${b.phase === 'voting' && pendingN === 0 ? 'is-gold' : ''}" data-qb-tstage="revealed"${pendingN > 0 ? ' title="需先审核完所有争议题后再统计最终分"' : ''}>⑤ 统计并揭晓（${plan.revealed}分）${pendingN > 0 ? ` 待审 ${pendingN}` : ''}</button>
            </div>
          </div>
          <div class="qb-t-drawer-row">
            <span class="qb-t-drawer-lbl">倒计时调控</span>
            <div class="qb-t-drawer-btns">
              <button type="button" class="qb-btn is-sm" data-qb-ttimer="ext:3">+3 分钟</button>
              <button type="button" class="qb-btn is-sm" data-qb-ttimer="ext:5">+5 分钟</button>
              <button type="button" class="qb-btn is-sm" data-qb-ttimer="set:${plan[b.phase] || 10}">↻ 重置本环节（${plan[b.phase] || 10}分）</button>
              <button type="button" class="qb-btn is-sm" data-qb-ttimer="clear">暂停计时</button>
              <span class="qb-t-drawer-hint">提示：课上推进与倒计时建议直接使用右上角「进入全屏模式」大屏一步步引导</span>
            </div>
          </div>
        </div>`;
      } else if (st.drawer === 'focus') {
        drawerHtml = `<div class="qb-t-drawer" data-qb-drawer-panel="focus">${focusMonitorHtml(b, st.focusFilter, false)}</div>`;
      } else if (st.drawer === 'honors' && b.phase === 'revealed') {
        drawerHtml = `<div class="qb-t-drawer" data-qb-drawer-panel="honors">${honorsHtml(r.top_authors, r.top_solvers)}</div>`;
      } else if (st.drawer === 'rules') {
        const pts = b.points_per_q || 5;
        const thr = b.flag_threshold || 3;
        const scopeTxt = summarizeChapters(b.allowed_chapters, config.chapters || []);
        drawerHtml = `<div class="qb-t-drawer" data-qb-drawer-panel="rules">
          <div class="qb-scheme-grid" style="padding:0;">
            <div class="qb-scheme-item"><h4>① 百分制折算（消除题数差）</h4><span class="qb-scheme-formula">原始分 = 答对 k × ${pts} 分 ｜ 百分制 = (k ÷ 对方有效题 M) × 100</span></div>
            <div class="qb-scheme-item"><h4>② 组内均分口径（消除人数差）</h4><span class="qb-scheme-formula">按本组实际「已交卷」同学算术平均，未交卷不拉低队友均分</span></div>
            <div class="qb-scheme-item"><h4>③ 反向压分判定（允许用 AI）</h4><span class="qb-scheme-formula">均分更低一组败、对方胜出（说明对方题库更能难倒 AI）</span></div>
            <div class="qb-scheme-item"><h4>④ 废题投票与老师一票否决权</h4><span class="qb-scheme-formula">范围：${esc(scopeTxt)} ｜ 全员答完后投票＋师裁，全部确认后再算最终分</span></div>
          </div>
        </div>`;
      }

      host.innerHTML = `
        <header class="qb-t-head">
          <div class="qb-t-head-art" aria-hidden="true"></div>
          <div class="qb-brand">
            <span class="qb-t-crests" aria-hidden="true">${crestImgHtml('a', 34, 'is-pair')}${crestImgHtml('b', 34, 'is-pair')}</span>
            <div class="qb-brand-text">
              <p class="qb-kicker">${esc(config.courseTitle || '习近平经济思想概论')} · 向新演武场 · 课堂巡检与复盘索引</p>
              <h1>${esc(b.room_name || '出题／答题攻防战')}</h1>
            </div>
          </div>
          <div class="qb-t-head-acts">
            <button type="button" class="qb-btn" data-qb-demo-open="0">${QB_SVG.spark}<span>玩法演示</span></button>
            <button type="button" class="qb-btn is-gold" data-qb-proj-open>${QB_SVG.screen}<span>进入全屏模式</span></button>
            <a class="qb-back" href="/teacher/">返回工作台</a>
          </div>
        </header>

        <section class="qb-t-pulse" aria-label="本场实时态势">
          <div class="qb-t-pulse-main">
            <div class="qb-t-pulse-left">
              <span class="qb-t-phase ${phaseBadge.cls}"><i aria-hidden="true"></i>${esc(phaseBadge.label)}</span>
              ${b.stage_ends_at ? timerBadgeHtml(b.stage_ends_at, '剩余', 'is-compact') : ''}
            </div>
            <div class="qb-t-pulse-center">${pulseMetricsHtml}</div>
            <div class="qb-t-pulse-right">
              ${pendingN > 0 ? `<button type="button" class="qb-t-pill-btn is-urgent" data-qb-tfilter="pending">${QB_SVG.alert} 待裁 ${pendingN} 题</button>` : ''}
              <button type="button" class="qb-t-pill-btn${st.drawer === 'focus' ? ' is-on' : fs.away_now_count > 0 ? ' is-urgent' : ''}" data-qb-tdrawer="focus" title="线上考试防作弊试点：${fs.switched_students || 0} 位同学累计切屏 ${fs.total_switches || 0} 次">${QB_SVG.eye}<span>切屏 ${fs.switched_students || 0}/${fs.total_switches || 0}${fs.away_now_count > 0 ? ' <i class="qb-live-dot" aria-hidden="true"></i>' : ''}</span>${QB_SVG.chevD}</button>
              <label class="qb-t-privacy" title="开启后隐藏本页标准答案、解析与学生学号，防止切屏意外泄题">
                <input type="checkbox" data-qb-hide-ans${st.hideAnswers ? ' checked' : ''}>
                ${QB_SVG.shield}<span>隐私防泄题</span>
              </label>
              <button type="button" class="qb-t-pill-btn${st.drawer === 'controls' ? ' is-on' : ''}" data-qb-tdrawer="controls">${QB_SVG.sliders}<span>阶段与计时</span>${QB_SVG.chevD}</button>
              ${b.phase === 'revealed' ? `<button type="button" class="qb-t-pill-btn${st.drawer === 'honors' ? ' is-on' : ''}" data-qb-tdrawer="honors">${QB_SVG.trophy}<span>荣誉榜</span>${QB_SVG.chevD}</button>` : ''}
              <button type="button" class="qb-t-pill-btn${st.drawer === 'rules' ? ' is-on' : ''}" data-qb-tdrawer="rules">${QB_SVG.scale}<span>规则</span>${QB_SVG.chevD}</button>
            </div>
          </div>
          ${drawerHtml}
          <p class="qb-t-status" data-qb-tstatus role="status"${st.statusMsg ? '' : ' hidden'}>${esc(st.statusMsg)}</p>
        </section>

        ${pendingN > 0 ? `<div class="qb-t-alert">
          <div><b>${QB_SVG.scale} ${pendingN} 道争议题待全班投票与老师裁决：</b>${b.phase === 'voting' ? '学生端正在实时投票，老师可随时采纳或行使「一票否决权」；全部裁决后自动解锁最终计分！' : `已被 ≥${b.flag_threshold || 3} 位对手举报并自动挂起。全班答完后请先进入「废题投票审核」，全部确认后再统计最终分数。`}</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            ${b.phase === 'answering' ? `<button type="button" class="qb-btn is-sm is-primary" data-qb-tstage="voting">${QB_SVG.scale} 结束答题并开启全班投票</button>` : ''}
            <button type="button" class="qb-btn is-sm is-danger" data-qb-tfilter="pending">聚焦争议题（${pendingN}）</button>
          </div>
        </div>` : (b.phase === 'voting' ? `<div class="qb-t-alert is-ready">
          <div><b>全部争议题已审核确认无误！</b>当前有效题库 A 组 ${r.active_a || 0} 题 · B 组 ${r.active_b || 0} 题，可以立即统一统计最终分数并大屏揭晓！</div>
          <button type="button" class="qb-btn is-sm is-gold" data-qb-tstage="revealed">${QB_SVG.trophy} 统计并揭晓最终分数</button>
        </div>` : '')}

        <section class="qb-t-desk" aria-label="实时题库与错题复盘清单">
          <div class="qb-t-desk-bar">
            <div class="qb-t-filters" role="tablist">
              <button type="button" class="qb-t-ftab${st.filter === 'review' ? ' is-gold-on' : ''}" data-qb-tfilter="review">错题复盘环节（${reviewQs.length}）</button>
              <button type="button" class="qb-t-ftab${st.filter === 'all' ? ' is-on' : ''}" data-qb-tfilter="all">全部题目（${allQs.length}）</button>
              <button type="button" class="qb-t-ftab${st.filter === 'pending' ? ' is-on' : pendingN ? ' is-warn' : ''}" data-qb-tfilter="pending">待人工审核（${pendingN}）</button>
              <button type="button" class="qb-t-ftab${st.filter === 'a' ? ' is-on' : ''}" data-qb-tfilter="a">A 组（${allQs.filter((q) => q.team === 'a').length}）</button>
              <button type="button" class="qb-t-ftab${st.filter === 'b' ? ' is-on' : ''}" data-qb-tfilter="b">B 组（${allQs.filter((q) => q.team === 'b').length}）</button>
              <button type="button" class="qb-t-ftab${st.filter === 'void' ? ' is-on' : ''}" data-qb-tfilter="void">废题/退回（${voidN}）</button>
            </div>
            <div class="qb-t-desk-tools">
              <button type="button" class="qb-t-pill-btn${st.expandAll ? ' is-on' : ''}" data-qb-texpand-all>${st.expandAll ? '收起全部详情' : '展开全部详情'}</button>
            </div>
          </div>
          <div class="qb-t-qlist">${qs.length
            ? qs.map((q, i) => renderTeacherCard(q, i, {
              isReview: st.filter === 'review',
              hideSensitive: st.hideAnswers,
              phase: b.phase,
              revIdx: b.phase === 'revealed' && revIdxMap.has(Number(q.id)) ? revIdxMap.get(Number(q.id)) : -1,
            })).join('')
            : '<div class="qb-t-empty">当前筛选条件下暂无题目。</div>'}</div>
        </section>

        ${fixAnswerModalHtml()}`;

      if (st.projOpen) {
        projDlg.innerHTML = renderProjectionDialog(b);
        if (!projDlg.open && typeof projDlg.showModal === 'function') projDlg.showModal();
      }
    }

    function openProj(startSlide = 0) {
      if (!st.board) return;
      st.projOpen = true;
      st.projSlide = Math.max(0, Number(startSlide) || 0);
      st.projRevealed = false;
      projDlg.innerHTML = renderProjectionDialog(st.board);
      if (!projDlg.open && typeof projDlg.showModal === 'function') projDlg.showModal();
    }

    function stepProj(delta) {
      if (!st.board || !st.projOpen || st.board.phase !== 'revealed') return;
      const revN = reviewQueueOf(st.board).length;
      const totalSlides = 2 + revN;
      if (delta > 0 && st.projSlide >= 2 && !st.projRevealed) {
        st.projRevealed = true;
      } else {
        const next = Math.max(0, Math.min(totalSlides - 1, st.projSlide + delta));
        if (next !== st.projSlide) { st.projSlide = next; st.projRevealed = false; }
      }
      projDlg.innerHTML = renderProjectionDialog(st.board);
    }

    projDlg.addEventListener('close', () => { st.projOpen = false; });

    document.addEventListener('keydown', (ev) => {
      if (!st.projOpen || !projDlg.open) return;
      const demoOpen = document.querySelector('dialog.qb-demo[open]');
      if (demoOpen) return;
      if (st.board && st.board.phase === 'revealed') {
        if (ev.key === 'ArrowRight' || ev.key === 'PageDown' || ev.key === ' ') { ev.preventDefault(); stepProj(1); }
        else if (ev.key === 'ArrowLeft' || ev.key === 'PageUp') { ev.preventDefault(); stepProj(-1); }
      }
      if (ev.key === 'Escape') { st.projOpen = false; }
    });

    host.addEventListener('change', (ev) => {
      if (ev.target.matches('[data-qb-hide-ans]')) {
        st.hideAnswers = ev.target.checked;
        st.userToggledHide = true;
        if (st.board) renderTeacherView(st.board);
      }
    });

    async function handleTeacherControlClick(ev) {
      const demoOpenBtn = ev.target.closest('[data-qb-demo-open]');
      if (demoOpenBtn) {
        const step = Number(demoOpenBtn.dataset.qbDemoOpen || 0) || 0;
        demoCtrl.open(step);
        return;
      }
      if (ev.target.closest('[data-qb-proj-open]')) { openProj(0); return; }
      const projAt = ev.target.closest('[data-qb-proj-at]');
      if (projAt) { openProj(2 + (Number(projAt.dataset.qbProjAt) || 0)); return; }
      if (ev.target.closest('[data-qb-proj-close]')) {
        st.projOpen = false;
        if (projDlg.open) projDlg.close();
        return;
      }
      if (ev.target.closest('[data-qb-proj-prev]')) { stepProj(-1); return; }
      if (ev.target.closest('[data-qb-proj-next]')) { stepProj(1); return; }
      const vstepBtn = ev.target.closest('[data-qb-proj-vstep]');
      if (vstepBtn && st.board) {
        st.projVoteIdx = Math.max(0, st.projVoteIdx + (Number(vstepBtn.dataset.qbProjVstep) || 0));
        projDlg.innerHTML = renderProjectionDialog(st.board);
        return;
      }
      const ffBtn = ev.target.closest('[data-qb-ffilter]');
      if (ffBtn && st.board) {
        st.focusFilter = ffBtn.dataset.qbFfilter;
        renderTeacherView(st.board);
        return;
      }
      if (ev.target.closest('[data-qb-proj-reveal]')) {
        st.projRevealed = true;
        if (st.board) projDlg.innerHTML = renderProjectionDialog(st.board);
        return;
      }
      if (ev.target.closest('[data-qb-fs-start]')) {
        setStatus('正在开放学生端入口并启动集结倒计时……');
        try {
          try { await backend.rpc('ck_set_entry', { p_classroom: roomId, p_open: true }); } catch (e) { /* 旧后台无此函数时跳过 */ }
          const plan = { ...DEFAULT_STAGE_PLAN, ...((st.board && st.board.stage_plan) || {}) };
          await backend.rpc('ck_qb_stage', { p_classroom: roomId, p_phase: 'lobby', p_config: { timer_minutes: plan.lobby || 8 } });
          st.entryOpen = true;
          setStatus('游戏已开始！学生端将自动弹出进入，也可点击页面按钮直接进入。');
          await refreshBoard();
        } catch (e) { setStatus(errMsg(e)); }
        return;
      }
      const fBtn = ev.target.closest('[data-qb-tfilter]');
      if (fBtn && st.board) { st.filter = fBtn.dataset.qbTfilter; st.userPickedFilter = true; renderTeacherView(st.board); return; }

      const drBtn = ev.target.closest('[data-qb-tdrawer]');
      if (drBtn && st.board) {
        const key = drBtn.dataset.qbTdrawer;
        st.drawer = st.drawer === key ? '' : key;
        renderTeacherView(st.board);
        return;
      }

      const expAllBtn = ev.target.closest('[data-qb-texpand-all]');
      if (expAllBtn && st.board) {
        st.expandAll = !st.expandAll;
        if (!st.expandAll) st.expandedIds.clear();
        renderTeacherView(st.board);
        return;
      }

      const qTog = ev.target.closest('[data-qb-qtoggle]');
      if (qTog && st.board) {
        const qid = Number(qTog.dataset.qbQtoggle);
        if (st.expandAll) {
          st.expandAll = false;
          (st.board.questions || []).forEach((q) => { if (Number(q.id) !== qid) st.expandedIds.add(Number(q.id)); });
        } else if (st.expandedIds.has(qid)) {
          st.expandedIds.delete(qid);
        } else {
          st.expandedIds.add(qid);
        }
        renderTeacherView(st.board);
        return;
      }

      const actBtn = ev.target.closest('[data-qb-tact]');
      if (actBtn) {
        const scope = actBtn.dataset.qbTact === 'group_roster' ? 'roster' : 'room';
        setStatus('正在随机均分 A／B 组……');
        try {
          const res = one(await backend.rpc('ck_qb_group', { p_classroom: roomId, p_scope: scope }));
          setStatus(res.status === 'ok' ? `已完成随机分组：A 组 ${res.team_a} 人，B 组 ${res.team_b} 人。` : `人数不足（当前仅 ${res.count || 0} 人，至少需要 2 人）。`);
          await refreshBoard();
        } catch (e) { setStatus(errMsg(e)); }
        return;
      }

      const tmBtn = ev.target.closest('[data-qb-ttimer]');
      if (tmBtn && st.board) {
        const val = tmBtn.dataset.qbTtimer;
        const cfg = val === 'clear' ? { clear_timer: true }
          : val.startsWith('ext:') ? { extend_minutes: Number(val.slice(4)) }
            : { timer_minutes: Number(val.slice(4)) };
        setStatus('正在同步倒计时……');
        try {
          await backend.rpc('ck_qb_stage', { p_classroom: roomId, p_phase: st.board.phase, p_config: cfg });
          setStatus(val === 'clear' ? '已暂停本环节倒计时。' : '全班倒计时已更新同步。');
          await refreshBoard();
        } catch (e) { setStatus(errMsg(e)); }
        return;
      }

      const stgBtn = ev.target.closest('[data-qb-tstage]');
      if (stgBtn && st.board) {
        const nextPhase = stgBtn.dataset.qbTstage;
        if (nextPhase === 'voting' && st.board.phase === 'answering') {
          const mems = st.board.members || [];
          const unsub = mems.filter((m) => !m.answered).length;
          if (unsub > 0) {
            const ok = await askConfirm({
              eyebrow: '进入废题投票审核',
              title: `还有 ${unsub} 位同学尚未交卷，确认立即结束答题吗？`,
              tone: 'amber',
              icon: 'warn',
              message: '进入废题投票后，未交卷同学将停止作答，全班共同对争议题投票并由老师最终裁决。确定现在进入吗？',
              cancelText: '再等一下',
              okText: '确认进入废题投票',
            });
            if (!ok) return;
          }
        }
        if (nextPhase === 'revealed' && Number((st.board.result || {}).pending_count) > 0) {
          await askConfirm({
            eyebrow: '请先确认全部争议题',
            title: `还有 ${st.board.result.pending_count} 道争议题尚未裁决`,
            tone: 'amber',
            icon: 'warn',
            message: '按本场规则，必须先在「废题投票审核」中让全班投票并由老师确认所有争议题后，才能统一统计并揭晓最终分数！',
            cancelText: '',
            okText: '去审核争议题',
          });
          if (st.board.phase !== 'voting') {
            try { await backend.rpc('ck_qb_stage', { p_classroom: roomId, p_phase: 'voting' }); } catch (e) { /* 忽略 */ }
          }
          st.filter = 'pending';
          st.userPickedFilter = true;
          await refreshBoard();
          return;
        }
        setStatus('正在切换阶段……');
        try {
          const res = one(await backend.rpc('ck_qb_stage', { p_classroom: roomId, p_phase: nextPhase }));
          setStatus(res.status === 'ok' ? `已切换至「${(PHASE_STEPS.find((s) => s.id === nextPhase) || {}).label || nextPhase}」。` : (res.message || '切换失败'));
          if (res.status === 'ok' && nextPhase === 'voting') { st.projVoteIdx = 0; st.filter = 'pending'; st.userPickedFilter = false; }
          if (res.status === 'ok' && nextPhase === 'revealed') { st.projSlide = 0; st.projRevealed = false; st.filter = 'review'; st.userPickedFilter = false; }
          await refreshBoard();
        } catch (e) { setStatus(errMsg(e)); }
        return;
      }

      const handled = await handleModerationClick(ev, host, backend, st, refreshBoard, setStatus);
      if (handled) return;
    }

    host.addEventListener('click', handleTeacherControlClick);
    projDlg.addEventListener('click', handleTeacherControlClick);

    async function resolveRoom() {
      const rooms = await backend.fetchAll('classrooms', { course: config.course || 'xjp-economy' });
      if (!roomId) {
        const qbRooms = rooms.filter((r) => /^qb\d{2}$/.test(String(r.chapter || '')) && (!classId || String(r.class_id) === String(classId)))
          .sort((a, b) => Number(b.is_current) - Number(a.is_current) || Number(b.id) - Number(a.id));
        roomId = qbRooms[0] ? Number(qbRooms[0].id) : 0;
      }
      const matched = rooms.find((r) => Number(r.id) === Number(roomId));
      if (matched) st.entryOpen = matched.entry_open !== false;
      return roomId;
    }

    async function refreshBoard() {
      clearTimeout(st.timer);
      try {
        const sess = typeof backend.session === 'function' ? await backend.session() : null;
        if (!sess || sess.anonymous) {
          host.innerHTML = `<div class="qb-card" style="text-align:center;padding:42px 20px;"><h2>请先登录教师账号</h2><p style="color:var(--qb-muted);">课堂完整版需验证教师身份后查看实时题目与结果。</p><a class="qb-btn is-primary" href="/teacher/">前往教师工作台登录</a></div>`;
          return;
        }
        await resolveRoom();
        if (!roomId) {
          host.innerHTML = `<div class="qb-card" style="text-align:center;padding:42px 20px;"><h2>尚未发布「出题／答题攻防战」作业</h2><p style="color:var(--qb-muted);margin-bottom:18px;">可以先打开纯本机沙盒向全班演示玩法，或在教师工作台点击「发布攻防战作业」。</p><div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;"><button type="button" class="qb-btn is-gold" data-qb-demo-open="0">打开玩法演示模式</button><a class="qb-btn is-primary" href="/teacher/">前往教师工作台</a></div></div>`;
          if (autoDemo && !autoDemoOpened) { autoDemoOpened = true; demoCtrl.open(0); }
          return;
        }
        const b = one(await backend.rpc('ck_qb_teacher_board', { p_classroom: roomId }));
        if (b.status !== 'ok') { setStatus('读取攻防战数据失败'); return; }
        renderTeacherView(b);
        if (autoDemo && !autoDemoOpened) { autoDemoOpened = true; demoCtrl.open(0); }
        else if (autoReview && !autoReviewOpened) {
          autoReviewOpened = true;
          const rqs = reviewQueueOf(b);
          const idx = focusQid ? rqs.findIndex((q) => Number(q.id) === focusQid) : 0;
          openProj(2 + Math.max(0, idx));
        } else if (autoFs && !autoFsOpened) {
          autoFsOpened = true;
          openProj(0);
        }
      } catch (e) {
        if (!st.board) host.innerHTML = `<div class="qb-card"><h2>连接失败</h2><p style="color:var(--qb-b);">${esc(errMsg(e))}</p></div>`;
        else setStatus(errMsg(e));
      }
      st.timer = setTimeout(refreshBoard, document.hidden ? 15000 : (st.projOpen ? 3500 : 5000));
    }

    refreshBoard();
  }

  /* ========================================================================
   *  共用：教师题目审核卡片 & 修正答案弹窗
   * ======================================================================== */
  function teacherQuestionCardHtml(q, idx, phase, hideSensitive) {
    const sm = STATUS_META[q.status] || { label: q.status, cls: '' };
    const flags = Array.isArray(q.flags) ? q.flags : [];
    const stats = q.stats || { answered: 0, right: 0, wrong: 0, accuracy: null, dist: [0, 0, 0, 0] };
    return `<article class="qb-q-card${q.status === 'pending' ? ' is-pending' : q.status === 'void' ? ' is-void' : ''}" data-qb-tq="${q.id}">
      <div class="qb-q-head">
        <div class="qb-q-meta">
          <span class="qb-q-no">#${idx + 1}</span>
          <span class="qb-chip ${teamCls(q.team)}">${esc(teamLabel(q.team, false))}</span>
          <span class="qb-chip">${esc(q.chapter || '未选章节')}</span>
          <span class="qb-chip ${sm.cls}">${esc(sm.label)}</span>
          ${rulingBadgeHtml(q.ruling_source)}
          ${q.flag_count > 0 ? `<span class="qb-chip is-bad">${QB_SVG.flag} 被举报 ${q.flag_count} 次</span>` : ''}
          ${q.votes && q.votes.total > 0 ? `<span class="qb-chip is-gold">投票 废${q.votes.void}:留${q.votes.keep}</span>` : ''}
          <span class="qb-chip">出题人：${esc(q.author_name || '')}${hideSensitive ? '' : `（${esc(q.author_sid || '')}）`}</span>
        </div>
        <span style="font-size:12.5px;color:var(--qb-muted);">对手作答 <b>${stats.answered || 0}</b> 人 · 正答率 <b>${fmtNum(stats.accuracy, '%')}</b></span>
      </div>
      <p class="qb-q-stem">${esc(q.stem)}</p>
      ${distBarsHtml(q.options, q.answer, stats.dist, null, hideSensitive)}
      ${hideSensitive ? '<p style="margin:6px 0 0;font-size:12.5px;color:var(--qb-muted);">（已开启投屏隐私，标准答案与解析已隐藏）</p>' : `
        <div class="qb-explain-box">
          <p><b>标准答案 ${LETTERS[q.answer] || '—'} · 解析：</b>${esc(q.explain)}</p>
          ${q.review_note ? `<p style="color:var(--qb-warn);"><b>裁决／审核说明：</b>${esc(q.review_note)}</p>` : ''}
        </div>
        ${q.ai_note ? `<div class="qb-ai-note"><b>AI 试测笔记：</b>${esc(q.ai_note)}</div>` : ''}
      `}
      ${flags.length ? `<div class="qb-flags-box">
        <b>${QB_SVG.flag} 学生举报明细（${flags.length} 条${q.status === 'pending' ? ' · 已挂起待投票裁决，确认前不计入均分' : ''}）：</b>
        <ul>${flags.map((f) => `<li><b>${esc(f.name || f.sid)}</b> [${esc(FLAG_LABEL[f.tag] || f.tag)}]${f.reason ? `：${esc(f.reason)}` : ''}</li>`).join('')}</ul>
      </div>` : ''}
      ${(q.status === 'pending' || (q.votes && q.votes.total > 0)) ? voteTugHtml(q.votes, true) : ''}
      <div class="qb-mod-bar">
        ${(() => {
          const v = q.votes || { void: 0, keep: 0 };
          const vetoKeep = (v.void || 0) > (v.keep || 0);
          const vetoVoid = (v.keep || 0) > (v.void || 0);
          return `
            ${q.status !== 'active' ? `<button type="button" class="qb-btn is-sm ${vetoKeep ? 'is-gold' : 'is-ok'}" data-qb-mod="approve:${q.id}">${vetoKeep ? `${QB_SVG.gavel} 老师一票否决：保留有效` : '✓ 确认有效（计入均分）'}</button>` : ''}
            ${q.status !== 'void' ? `<button type="button" class="qb-btn is-sm is-danger" data-qb-mod="void:${q.id}">${vetoVoid ? `${QB_SVG.gavel} 老师一票否决：判为废题` : '✕ 判为废题（剔除）'}</button>` : ''}
            ${phase === 'voting' && q.status !== 'pending' ? `<button type="button" class="qb-btn is-sm" data-qb-mod="to_vote:${q.id}">${QB_SVG.scale} 送入全班投票</button>` : ''}
            <button type="button" class="qb-btn is-sm" data-qb-fix-open="${q.id}">${QB_SVG.pen} 更正答案</button>
            ${phase === 'authoring' && q.status !== 'returned' ? `<button type="button" class="qb-btn is-sm" data-qb-mod="return:${q.id}">↩ 退回修改</button>` : ''}`;
        })()}
      </div>
    </article>`;
  }

  function fixAnswerModalHtml() {
    return `<dialog class="qb-modal" data-qb-fix-dialog aria-label="更正标准答案">
      <div class="qb-modal-inner">
        <h3>${QB_SVG.pen} 更正标准答案并核准计分</h3>
        <p style="margin:0 0 10px;font-size:13px;color:var(--qb-muted);">确认后将把本题标记为「有效计分（人工核准）」并立即重算全班得分与双方均分。</p>
        <div class="qb-field"><label class="qb-lbl" for="qb-fix-ans"><span>正确选项</span></label>
          <select id="qb-fix-ans" class="qb-select" data-qb-fix-ans>${LETTERS.map((L, i) => `<option value="${i}">选项 ${L}</option>`).join('')}</select></div>
        <div class="qb-field"><label class="qb-lbl" for="qb-fix-note"><span>审核备注（学生可见）</span></label>
          <input id="qb-fix-note" type="text" class="qb-input" data-qb-fix-note maxlength="200" placeholder="例如：原标准答案标注有误，已更正为 B 项并重新计分"></div>
        <div style="display:flex;gap:8px;justify-content:flex-end;">
          <button type="button" class="qb-btn" data-qb-fix-cancel>取消</button>
          <button type="button" class="qb-btn is-primary" data-qb-fix-save>保存并重算全班分数</button>
        </div>
      </div>
    </dialog>`;
  }

  async function handleModerationClick(ev, root, backend, st, reloadFn, setStatus) {
    const modBtn = ev.target.closest('[data-qb-mod]');
    if (modBtn) {
      const [action, qidStr] = modBtn.dataset.qbMod.split(':');
      const qid = Number(qidStr);
      let note = '';
      if (action === 'void' || action === 'return') {
        const label = action === 'void' ? '判为废题（剔除不计分）' : '退回作者修改';
        if (window.ClassLive && typeof window.ClassLive.prompt === 'function') {
          const val = await window.ClassLive.prompt({
            eyebrow: '题目审核',
            title: `确认将本题「${label}」？`,
            tone: action === 'void' ? 'danger' : 'amber',
            icon: 'warn',
            inputLabel: '审核说明（选填，将展示给同学）',
            placeholder: action === 'void' ? '例如：题干存在歧义 / 超出本课范围，剔除不计分' : '例如：解析不足，请补充教材依据后重交',
            defaultValue: '',
            cancelText: '取消',
            okText: '确认执行',
          });
          if (val === null) return true;
          note = val;
        }
      }
      setStatus('正在保存审核并重算分数……');
      try {
        await backend.rpc('ck_qb_review', { p_question_id: qid, p_action: action, p_note: note });
        setStatus('审核完成，全班分数与双方均分已自动重算。');
        await reloadFn();
      } catch (e) { setStatus(errMsg(e)); }
      return true;
    }

    const fixOpen = ev.target.closest('[data-qb-fix-open]');
    if (fixOpen && st.board) {
      const qid = Number(fixOpen.dataset.qbFixOpen);
      const q = (st.board.questions || []).find((x) => Number(x.id) === qid);
      const dlg = root.querySelector('[data-qb-fix-dialog]');
      if (!dlg || !q) return true;
      st.fixQid = qid;
      dlg.querySelector('[data-qb-fix-ans]').value = String(q.answer);
      dlg.querySelector('[data-qb-fix-note]').value = q.review_note || '';
      if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
      return true;
    }

    if (ev.target.closest('[data-qb-fix-cancel]')) {
      const dlg = root.querySelector('[data-qb-fix-dialog]');
      if (dlg && dlg.open) dlg.close();
      return true;
    }

    if (ev.target.closest('[data-qb-fix-save]') && st.fixQid) {
      const dlg = root.querySelector('[data-qb-fix-dialog]');
      const ans = Number(dlg.querySelector('[data-qb-fix-ans]').value);
      const note = dlg.querySelector('[data-qb-fix-note]').value.trim();
      setStatus('正在更正标准答案并重算全班分数……');
      try {
        await backend.rpc('ck_qb_review', { p_question_id: st.fixQid, p_action: 'fix_answer', p_note: note, p_fix: { answer: ans } });
        if (dlg.open) dlg.close();
        setStatus('已更正答案并自动重算全班得分。');
        await reloadFn();
      } catch (e) { setStatus(errMsg(e)); }
      return true;
    }
    return false;
  }

  /* ========================================================================
   *  模式三：教师工作台「攻防战」标签页（teacherRoom）
   * ======================================================================== */
  const wb = {
    ctx: null,
    board: null,
    subtab: 'flow',
    qFilter: 'all',
    focusFilter: 'all',
    search: '',
    fixQid: null,
    wired: false,
    status: '',
  };

  function exportExcel(b, office) {
    if (!office || !office.xlsxBook) return;
    const r = b.result || {};
    const members = b.members || [];
    const qs = b.questions || [];
    const qBySid = new Map(qs.map((q) => [q.author_sid, q]));
    const winLabel = r.winner === 'a' ? 'A 组 · 青岚队 获胜' : r.winner === 'b' ? 'B 组 · 赤霞队 获胜' : r.winner === 'tie' ? '双方打平' : '暂未判定';

    const sheet1 = {
      name: '攻防总览',
      widths: [24, 38],
      rows: [
        ['项目', '数值／说明'],
        ['作业名称', b.room_name || '出题／答题攻防战'],
        ['当前阶段', (PHASE_STEPS.find((s) => s.id === b.phase) || {}).label || b.phase],
        ['攻防胜负', winLabel],
        ['每题基础分', r.points_per_q || b.points_per_q || 5],
        ['举报待审阈值', `${b.flag_threshold || 3} 人举报自动挂起`],
        ['A 组有效题库数', r.active_a || 0],
        ['B 组有效题库数', r.active_b || 0],
        ['待审核争议题数（不计分）', r.pending_count || 0],
        ['已判废题数（不计分）', r.void_count || 0],
        ['A 组答题均分（百分制）', r.avg_pct_a != null ? r.avg_pct_a : '—'],
        ['A 组原始均分', r.avg_raw_a != null ? `${r.avg_raw_a} / ${r.max_raw_a || 0}` : '—'],
        ['A 组交卷人数', r.submitted_a || 0],
        ['B 组答题均分（百分制）', r.avg_pct_b != null ? r.avg_pct_b : '—'],
        ['B 组原始均分', r.avg_raw_b != null ? `${r.avg_raw_b} / ${r.max_raw_b || 0}` : '—'],
        ['B 组交卷人数', r.submitted_b || 0],
      ],
    };

    const sheet2 = {
      name: '学生成绩明细',
      widths: [16, 12, 10, 12, 12, 12, 10, 10, 10, 12, 12, 18, 10, 14],
      rows: [
        ['学号', '姓名', '组别', '出题状态', '举报数', '题目正答率%', '是否交卷', '答对题数', '有效题总数', '原始分', '百分制得分', '交卷时间', '切屏次数', '累计离页(秒)'],
        ...members.map((m) => {
          const mq = qBySid.get(m.sid);
          const acc = mq && mq.stats && mq.stats.accuracy != null ? mq.stats.accuracy : '—';
          return [
            m.sid, m.name, teamLabel(m.team, false),
            m.question_status ? (STATUS_META[m.question_status] || {}).label || m.question_status : '未出题',
            m.question_flags || 0, acc,
            m.answered ? '已交卷' : '未交卷',
            m.answered ? m.correct : '—', m.answered ? m.active_total : '—',
            m.answered ? m.raw : '—', m.answered && m.pct != null ? m.pct : '—',
            m.submitted_at ? fmtTime(m.submitted_at) : '',
            m.switch_count || 0, m.away_seconds || 0,
          ];
        }),
      ],
    };

    const sheet3 = {
      name: '全班题目与举报明细',
      widths: [8, 10, 14, 12, 20, 12, 8, 12, 42, 26, 26, 26, 26, 10, 40, 28, 12],
      rows: [
        ['题号', '组别', '作者学号', '作者姓名', '关联章节', '审核状态', '举报数', '投票(废:留)', '题干', '选项A', '选项B', '选项C', '选项D', '标准答案', '权威解析', 'AI试测笔记', '对手正答率%'],
        ...qs.map((q, i) => [
          i + 1, teamLabel(q.team, false), q.author_sid, q.author_name, q.chapter,
          (STATUS_META[q.status] || {}).label || q.status, q.flag_count || 0,
          q.votes ? `${q.votes.void || 0}:${q.votes.keep || 0}` : '0:0',
          q.stem, (q.options || [])[0] || '', (q.options || [])[1] || '', (q.options || [])[2] || '', (q.options || [])[3] || '',
          LETTERS[q.answer] || '', q.explain, q.ai_note || '',
          q.stats && q.stats.accuracy != null ? q.stats.accuracy : '—',
        ]),
      ],
    };

    const focusRows = [];
    members.forEach((m) => {
      (m.focus_logs || []).forEach((l) => {
        focusRows.push([m.sid, m.name, teamLabel(m.team, false), fmtTime(l.left_at) + ' ' + fmtClock(l.left_at), l.back_at ? fmtClock(l.back_at) : '未返回', l.duration_sec || 0, REASON_LABEL[l.reason] || l.reason || '切屏']);
      });
    });
    const sheet4 = {
      name: '切屏监控明细',
      widths: [16, 12, 10, 22, 14, 12, 22],
      rows: [['学号', '姓名', '组别', '离开页面时间', '返回页面时间', '离页时长(秒)', '触发类型'], ...focusRows],
    };

    office.save(office.xlsxBook([sheet1, sheet2, sheet3, sheet4]), `${(b.room_name || '出题答题攻防战').replace(/\s+/g, '_')}_成绩与题库明细.xlsx`);
  }

  function exportWord(b, office) {
    if (!office || !office.docx) return;
    const r = b.result || {};
    const activeQs = sortForReview((b.questions || []).filter((q) => q.status === 'active'));
    const winLabel = r.winner === 'a' ? 'A 组（青岚队）获胜' : r.winner === 'b' ? 'B 组（赤霞队）获胜' : r.winner === 'tie' ? '双方打平' : '尚待判定';
    let xml = office.para(`习近平经济思想概论 · ${b.room_name || '出题／答题攻防战'}`, 'title')
      + office.para(`错题复盘与权威解析汇编（${winLabel}）`, 'subtitle')
      + office.table([
        ['阵营', '有效出题数', '交卷人数', '百分制答题均分', '原始均分'],
        ['A 组（青岚队）', `${r.active_a || 0} 题`, `${r.submitted_a || 0} 人`, fmtNum(r.avg_pct_a, ' 分'), `${fmtNum(r.avg_raw_a)} / ${r.max_raw_a || 0}`],
        ['B 组（赤霞队）', `${r.active_b || 0} 题`, `${r.submitted_b || 0} 人`, fmtNum(r.avg_pct_b, ' 分'), `${fmtNum(r.avg_raw_b)} / ${r.max_raw_b || 0}`],
      ], [2200, 1500, 1400, 2000, 1926])
      + office.para(`计分说明：每道有效题基础分 ${r.points_per_q || b.points_per_q || 5} 分，并同步折算百分制；组内均分按实际交卷同学计算，均分更低一组败、对方组获胜。本次共有 ${(Number(r.pending_count) || 0) + (Number(r.void_count) || 0)} 道待审／废题未计入均分。`, 'note');

    xml += office.para(`一、错题复盘清单（按错误人数从多到少排序 · 共 ${activeQs.length} 道有效题）`, 'h');
    activeQs.forEach((q, idx) => {
      const stats = q.stats || {};
      const trap = topTrapOf(q);
      xml += office.para([{ text: `【复盘第 ${idx + 1} 题】${wrongRateText(stats)} · ${teamLabel(q.team, true)} · 出题人：${q.author_name}（${q.chapter || ''}）`, bold: true }], 'plain');
      xml += office.para(q.stem, 'body');
      (q.options || []).forEach((opt, oi) => { xml += office.para(`${LETTERS[oi]}. ${opt}`, 'plain'); });
      xml += office.para([{ text: `标准答案：${LETTERS[q.answer]}`, bold: true }, { text: `${trap ? `（头号陷阱项：${trap.letter} 项，误导 ${trap.count} 人）` : ''}。权威解析：${q.explain}` }], 'body');
      if (q.ai_note) xml += office.para(`AI 试测笔记：${q.ai_note}`, 'note');
    });

    office.save(office.docx(xml), `${(b.room_name || '出题答题攻防战').replace(/\s+/g, '_')}_题目与解析集.docx`);
  }

  function renderWorkbenchPanel() {
    const panel = document.querySelector('[data-panel="qbattle"]');
    if (!panel || !wb.ctx) return;
    const b = wb.board;
    if (!b) {
      panel.innerHTML = `<div class="qb-wb"><p class="tw-hint" data-qb-wb-status>${esc(wb.status || '正在读取攻防战数据……')}</p></div>`;
      return;
    }
    syncClock(b.server_now);
    const plan = { ...DEFAULT_STAGE_PLAN, ...(b.stage_plan || {}) };
    const totalMins = (Number(plan.lobby) || 0) + (Number(plan.authoring) || 0) + (Number(plan.answering) || 0) + (Number(plan.voting) || 0) + (Number(plan.revealed) || 0);
    const r = b.result || {};
    const cnt = b.counts || {};
    const fs = b.focus_summary || { total_switches: 0, switched_students: 0, away_now_count: 0, total_away_sec: 0 };
    const pendingN = Number(r.pending_count) || 0;
    const members = b.members || [];
    const qs = b.questions || [];
    const memA = members.filter((m) => m.team === 'a');
    const memB = members.filter((m) => m.team === 'b');
    const liveCounts = {
      _teacher: true,
      team_a: memA.length, team_b: memB.length,
      q_a: qs.filter((q) => q.team === 'a' && q.status === 'active').length,
      q_b: qs.filter((q) => q.team === 'b' && q.status === 'active').length,
      sub_a: memA.filter((m) => m.answered).length,
      sub_b: memB.filter((m) => m.answered).length,
    };
    const screenUrl = `/teacher/${wb.ctx.course.slug}/${wb.ctx.room.chapter}.html?class=${encodeURIComponent(wb.ctx.klass.id)}&room=${encodeURIComponent(wb.ctx.room.id)}`;

    let subHtml = '';
    if (wb.subtab === 'flow') {
      subHtml = `
        <div class="qb-card" style="padding:16px 18px;">
          <h3>流程控制与参数设置</h3>
          <div class="qb-toolbar">
            ${b.phase === 'lobby' || b.phase === 'authoring' ? `
              <button type="button" class="qb-btn is-primary" data-qb-wb-group="room">按本作业已加入同学均分（${cnt.joined_room || 0} 人）</button>
              <button type="button" class="qb-btn" data-qb-wb-group="today">按今日在线同学均分（${cnt.joined_today || 0} 人）</button>
              <button type="button" class="qb-btn" data-qb-wb-group="roster">按全班点名册均分（${cnt.roster || 0} 人）</button>
            ` : ''}
            <button type="button" class="qb-btn ${b.phase === 'lobby' ? 'is-primary' : ''}" data-qb-wb-stage="authoring">② 开启出题</button>
            <button type="button" class="qb-btn ${b.phase === 'authoring' ? 'is-primary' : ''}" data-qb-wb-stage="answering">③ 开启互攻答题</button>
            <button type="button" class="qb-btn ${b.phase === 'answering' ? 'is-primary' : ''}" data-qb-wb-stage="voting">④ 废题投票审核</button>
            <button type="button" class="qb-btn ${b.phase === 'voting' && pendingN === 0 ? 'is-gold' : ''}" data-qb-wb-stage="revealed">${pendingN > 0 ? `⑤ 统计揭晓（待裁 ${pendingN} 题）` : '⑤ 统计并揭晓最终分'}</button>
            <a class="qb-btn" href="${esc(screenUrl)}&demo=1" target="_blank" rel="noopener" style="margin-left:auto;" title="在新标签页打开纯本机玩法演示模式（可安全投屏给全班看，不露学生名单）">${QB_SVG.spark} 玩法演示模式 ↗</a>
            <a class="qb-btn is-gold" href="${esc(screenUrl)}&fs=1" target="_blank" rel="noopener" title="打开大屏全屏指挥模式：一键开始游戏（自动拉入学生端）并分步引导出题、答题与错题复盘">${QB_SVG.screen} 进入全屏模式开始游戏 ↗</a>
          </div>
          <div class="qb-timer-bar">
            <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
              ${timerBadgeHtml(b.stage_ends_at, '当前环节倒计时')}
              <span style="font-size:12.5px;color:var(--qb-muted);">切换环节自动启表 · 合计 ${totalMins} 分钟（加约 5 分钟审题揭晓，适配 80 分钟两课时）</span>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" class="qb-btn is-sm" data-qb-wb-timer="ext:3">+3 分钟</button>
              <button type="button" class="qb-btn is-sm" data-qb-wb-timer="ext:5">+5 分钟</button>
              <button type="button" class="qb-btn is-sm" data-qb-wb-timer="set:${plan[b.phase] || 10}">↻ 重置本环节（${plan[b.phase] || 10}分）</button>
              <button type="button" class="qb-btn is-sm" data-qb-wb-timer="clear">暂停</button>
            </div>
          </div>
          <form data-qb-wb-cfg style="margin-top:10px;">
            <div style="display:grid;grid-template-columns:130px 150px minmax(220px,1fr) auto;gap:10px;align-items:end;">
              <label style="font-size:12.5px;font-weight:600;">每题基础分<input class="qb-input" type="number" name="points_per_q" min="1" max="20" value="${b.points_per_q || 5}"></label>
              <label style="font-size:12.5px;font-weight:600;">举报挂起阈值（人）<input class="qb-input" type="number" name="flag_threshold" min="2" max="10" value="${b.flag_threshold || 3}"></label>
              <label style="font-size:12.5px;font-weight:600;">本次出题范围与要求（学生页顶部可见）<input class="qb-input" type="text" name="topic_note" maxlength="300" value="${esc(b.topic_note || '')}" placeholder="例如：围绕前八章设计易让 AI 翻车的辨析题"></label>
              <button type="submit" class="qb-btn is-primary">保存设置</button>
            </div>
            <div class="qb-plan-grid is-5">
              <label style="font-size:12px;font-weight:600;">① 集结分组（分钟）<input class="qb-input" type="number" name="plan_lobby" min="0" max="60" value="${plan.lobby}"></label>
              <label style="font-size:12px;font-weight:600;">② AI 辅助出题（分钟）<input class="qb-input" type="number" name="plan_authoring" min="0" max="90" value="${plan.authoring}"></label>
              <label style="font-size:12px;font-weight:600;">③ 互攻答题（分钟）<input class="qb-input" type="number" name="plan_answering" min="0" max="90" value="${plan.answering}"></label>
              <label style="font-size:12px;font-weight:600;">④ 废题投票（分钟）<input class="qb-input" type="number" name="plan_voting" min="0" max="40" value="${plan.voting || 6}"></label>
              <label style="font-size:12px;font-weight:600;">⑤ 计分复盘（分钟）<input class="qb-input" type="number" name="plan_revealed" min="0" max="60" value="${plan.revealed}"></label>
            </div>
            <div data-qb-wb-chaps></div>
          </form>
        </div>

        ${duelScoreboardHtml(r, liveCounts, b.phase)}

        <div class="qb-card" style="padding:16px 18px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
            <h3 style="margin:0;">分组花名册与实时进度（已分组 ${members.length} 人 · 现在在线 ${cnt.online_now || 0} 人）</h3>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="qb-btn is-sm" data-qb-wb-copy="noq">复制未出题名单</button>
              <button type="button" class="qb-btn is-sm" data-qb-wb-copy="noa">复制未交卷名单</button>
              <button type="button" class="qb-btn is-sm" data-qb-wb-refresh>↻ 刷新</button>
            </div>
          </div>
          ${members.length ? `<div class="qb-table-wrap"><table class="qb-table">
            <thead><tr><th>组别</th><th>学号</th><th>姓名</th><th>在线</th><th>出题状态</th><th>答题交卷</th><th>百分制得分</th><th>调整分组</th></tr></thead>
            <tbody>${members.map((m) => {
              const sm = m.question_status ? (STATUS_META[m.question_status] || { label: m.question_status, cls: '' }) : null;
              return `<tr>
                <td><span class="qb-chip ${teamCls(m.team)}">${teamLabel(m.team, false)}</span></td>
                <td>${esc(m.sid)}</td>
                <td><b>${esc(m.name)}</b></td>
                <td><i class="qb-online-dot${m.online ? ' is-on' : ''}"></i>${m.online ? '在线' : '离线'}</td>
                <td>${sm ? `<span class="qb-chip ${sm.cls}">${esc(sm.label)}</span>${m.question_flags ? ` <small style="color:var(--qb-b);">${QB_SVG.flag} ${m.question_flags}</small>` : ''}` : '<span style="color:var(--qb-muted);">未出题</span>'}</td>
                <td>${m.answered ? `<span class="qb-chip is-ok">已交卷</span>` : '<span style="color:var(--qb-muted);">未交卷</span>'}</td>
                <td>${m.answered ? `<b>${fmtNum(m.pct, ' 分')}</b> <small style="color:var(--qb-muted);">(${m.correct}/${m.active_total})</small>` : '—'}</td>
                <td>${b.phase === 'lobby' || b.phase === 'authoring' ? `<button type="button" class="qb-btn is-sm" data-qb-wb-move="${esc(m.sid)}:${oppTeam(m.team)}">调至 ${teamLabel(oppTeam(m.team), false)}</button>` : '<span style="color:var(--qb-muted);font-size:12px;">已锁定</span>'}</td>
              </tr>`;
            }).join('')}</tbody>
          </table></div>` : '<p style="color:var(--qb-muted);">尚未完成分组。等待同学进入本作业后，点击上方「随机均分」即可。</p>'}
        </div>`;
    } else if (wb.subtab === 'review') {
      const kw = wb.search.trim().toLowerCase();
      const filtered = qs.filter((q) => {
        if (wb.qFilter === 'pending' && q.status !== 'pending') return false;
        if (wb.qFilter === 'a' && q.team !== 'a') return false;
        if (wb.qFilter === 'b' && q.team !== 'b') return false;
        if (wb.qFilter === 'void' && q.status !== 'void' && q.status !== 'returned') return false;
        if (kw && !`${q.stem} ${q.author_name} ${q.author_sid} ${q.chapter}`.toLowerCase().includes(kw)) return false;
        return true;
      });
      subHtml = `
        ${pendingN > 0 ? `<div class="qb-banner is-bad"><div><b>${QB_SVG.alert} 有 ${pendingN} 道被举报满 ${b.flag_threshold || 3} 次的待审核题目：</b>这些题目目前已被自动移出均分计算；请逐题核查，点击「审核通过」则恢复计分，点击「判为废题」则永久剔除。</div></div>` : ''}
        <div class="qb-toolbar">
          <button type="button" class="qb-btn is-sm${wb.qFilter === 'all' ? ' is-primary' : ''}" data-qb-wb-qf="all">全部 (${qs.length})</button>
          <button type="button" class="qb-btn is-sm${wb.qFilter === 'pending' ? ' is-primary' : pendingN ? ' is-danger' : ''}" data-qb-wb-qf="pending">${QB_SVG.alert} 待人工审核 (${pendingN})</button>
          <button type="button" class="qb-btn is-sm${wb.qFilter === 'a' ? ' is-primary' : ''}" data-qb-wb-qf="a">A 组 (${qs.filter((q) => q.team === 'a').length})</button>
          <button type="button" class="qb-btn is-sm${wb.qFilter === 'b' ? ' is-primary' : ''}" data-qb-wb-qf="b">B 组 (${qs.filter((q) => q.team === 'b').length})</button>
          <button type="button" class="qb-btn is-sm${wb.qFilter === 'void' ? ' is-primary' : ''}" data-qb-wb-qf="void">废题/退回</button>
          <input type="search" class="qb-input" style="max-width:240px;margin-left:auto;" data-qb-wb-search value="${esc(wb.search)}" placeholder="搜题干、姓名、学号或章节">
        </div>
        <div class="qb-q-list">${filtered.length ? filtered.map((q, i) => teacherQuestionCardHtml(q, i, b.phase, false)).join('') : '<p style="color:var(--qb-muted);">没有符合条件的题目。</p>'}</div>`;
    } else if (wb.subtab === 'focus') {
      subHtml = `<section class="qb-card" style="padding:18px 20px;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:12px;">
          <h3 style="margin:0;">${QB_SVG.eye} 互攻答题切屏／离页监控（线上考试防作弊试点）</h3>
          <button type="button" class="qb-btn is-sm" data-qb-wb-refresh>↻ 刷新监控</button>
        </div>
        ${focusMonitorHtml(b, wb.focusFilter, false)}
      </section>`;
    } else if (wb.subtab === 'debrief') {
      const reviewQs = sortForReview(qs.filter((q) => q.status === 'active'));
      subHtml = `
        <div class="qb-banner is-info" style="align-items:center;">
          <div><b>错题复盘环节（共 ${reviewQs.length} 道有效题）：</b>已按<b>答错人数从多到少</b>自动排好复盘顺序，每题均标注出题队伍与作者，点击右侧「大屏复盘本题」可直接在新标签页全屏投屏该题（自动隐藏学号）。</div>
          <a class="qb-btn is-gold" href="${esc(screenUrl)}&review=1" target="_blank" rel="noopener">${QB_SVG.screen} 从第 1 题全屏开始复盘 ↗</a>
        </div>
        <div class="qb-q-list">${reviewQs.length ? reviewQs.map((q, i) => reviewCardHtml(q, i, { hideSensitive: false, projHref: `${screenUrl}&review=1&q=${q.id}` })).join('') : '<p style="color:var(--qb-muted);">尚无有效题目可供复盘。</p>'}</div>`;
    } else if (wb.subtab === 'scores') {
      subHtml = `
        ${b.phase === 'revealed' ? victoryBannerHtml(r, '') : ''}
        ${duelScoreboardHtml(r, liveCounts, b.phase)}
        <div class="qb-toolbar">
          <button type="button" class="qb-btn is-primary" data-qb-wb-xlsx>导出 Excel 成绩、题库与切屏明细（4 页）</button>
          <button type="button" class="qb-btn is-gold" data-qb-wb-docx>导出 Word 精选题目与解析集</button>
          <button type="button" class="qb-btn" data-qb-wb-refresh>↻ 刷新重算</button>
        </div>
        ${honorsHtml(r.top_authors, r.top_solvers)}`;
    } else if (wb.subtab === 'award') {
      const log = b.award_log || {};
      subHtml = `<div class="qb-card">
        <h3>可选：一键发放修为奖励（与课程「修为境界」自动打通）</h3>
        <p style="font-size:13.5px;color:var(--qb-muted);margin-top:-2px;">本作业默认独立统计与导出，不自动干预周常修为；若希望给表现突出的同学发放额外修为，可在此一键记入 <code>ck_bonus（qbattle）</code>。系统自动按课堂去重，重复点击只更新不叠加。</p>
        <form data-qb-wb-award-form style="display:flex;gap:12px;flex-wrap:wrap;align-items:end;margin:14px 0;">
          <label style="font-size:13px;font-weight:600;">胜队完赛成员（有效出题＋交卷）<input class="qb-input" type="number" name="win_pts" min="0" max="30" value="${log.win_pts != null ? log.win_pts : 10}" style="width:120px;"></label>
          <label style="font-size:13px;font-weight:600;">Top 3 出题王 ／ Top 3 破题高手<input class="qb-input" type="number" name="mvp_pts" min="0" max="20" value="${log.mvp_pts != null ? log.mvp_pts : 5}" style="width:120px;"></label>
          <button type="submit" class="qb-btn is-gold"${b.phase !== 'revealed' ? ' disabled title="请先揭晓最终结果后再发放修为"' : ''}>一键发放攻防战修为</button>
        </form>
        ${b.phase !== 'revealed' ? '<p style="font-size:13px;color:var(--qb-warn);">提示：请先审核争议题并在「流程与分组」中点击「④ 揭晓最终结果」后再发放修为。</p>' : ''}
        ${log.awarded_at ? `<div class="qb-banner is-ok" style="margin-top:12px;"><div><b>已于 ${esc(fmtTime(log.awarded_at))} 发放修为：</b>共 ${log.count || 0} 位同学获奖（点「修为境界 → 结算」即可计入总修为）。</div></div>
          <div class="qb-table-wrap"><table class="qb-table"><thead><tr><th>学号</th><th>姓名</th><th>加分原因</th><th>发放修为</th></tr></thead>
          <tbody>${(log.items || []).map((it) => `<tr><td>${esc(it.sid)}</td><td><b>${esc(it.name)}</b></td><td>${esc(it.reason)}</td><td><b style="color:var(--qb-a);">+${it.points}</b></td></tr>`).join('')}</tbody></table></div>` : ''}
      </div>`;
    }

    panel.innerHTML = `<div class="qb-wb">
      ${stepperHtml(b.phase, b.stage_plan)}
      <div class="qb-wb-nav" role="tablist">
        <button type="button" class="qb-subtab" data-qb-wb-sub="flow" aria-selected="${wb.subtab === 'flow'}">流程与分组</button>
        <button type="button" class="qb-subtab" data-qb-wb-sub="review" aria-selected="${wb.subtab === 'review'}">题目与投票裁决${pendingN ? `<span class="qb-dot-cnt">${pendingN}</span>` : ''}</button>
        <button type="button" class="qb-subtab" data-qb-wb-sub="focus" aria-selected="${wb.subtab === 'focus'}">${QB_SVG.eye} 切屏监控（考试试点）${fs.switched_students ? `<span class="qb-dot-cnt">${fs.switched_students}</span>` : ''}</button>
        <button type="button" class="qb-subtab" data-qb-wb-sub="debrief" aria-selected="${wb.subtab === 'debrief'}">错题复盘</button>
        <button type="button" class="qb-subtab" data-qb-wb-sub="scores" aria-selected="${wb.subtab === 'scores'}">成绩与导出</button>
        <button type="button" class="qb-subtab" data-qb-wb-sub="award" aria-selected="${wb.subtab === 'award'}">发放修为（可选）</button>
      </div>
      <p class="tw-hint" data-qb-wb-status role="status" style="margin:0 0 12px;color:var(--qb-a);font-weight:600;">${esc(wb.status)}</p>
      ${subHtml}
      ${fixAnswerModalHtml()}
    </div>`;
    if (wb.subtab === 'flow') {
      const chapHost = panel.querySelector('[data-qb-wb-chaps]');
      const chList = (wb.ctx.course && wb.ctx.course.chapters) || [];
      const klassUnits = (wb.ctx.klass && wb.ctx.klass.units) || [];
      wb.chapPicker = mountChapterPicker(chapHost, chList, b.allowed_chapters, klassUnits);
    }
  }

  async function reloadWorkbench() {
    if (!wb.ctx || !wb.ctx.room) return;
    const rid = Number(wb.ctx.room.id);
    try {
      const b = one(await wb.ctx.backend.rpc('ck_qb_teacher_board', { p_classroom: rid }));
      if (b.status === 'ok') {
        wb.board = b;
        if (wb.status === '正在同步攻防战实时状态……') wb.status = '';
      } else {
        wb.status = '未读取到攻防战数据';
      }
    } catch (e) {
      wb.status = errMsg(e);
    }
    renderWorkbenchPanel();
  }

  function wireWorkbenchOnce() {
    if (wb.wired) return;
    const panel = document.querySelector('[data-panel="qbattle"]');
    if (!panel) return;
    wb.wired = true;

    const setWbStatus = (msg) => {
      wb.status = msg || '';
      const el = panel.querySelector('[data-qb-wb-status]');
      if (el) el.textContent = wb.status;
    };

    panel.addEventListener('input', (ev) => {
      if (ev.target.matches('[data-qb-wb-search]')) {
        wb.search = ev.target.value;
        renderWorkbenchPanel();
        const inp = panel.querySelector('[data-qb-wb-search]');
        if (inp) { inp.focus(); inp.setSelectionRange(wb.search.length, wb.search.length); }
      }
    });

    panel.addEventListener('submit', async (ev) => {
      if (!wb.ctx || !wb.ctx.room) return;
      const rid = Number(wb.ctx.room.id);
      if (ev.target.matches('[data-qb-wb-cfg]')) {
        ev.preventDefault();
        const f = ev.target;
        setWbStatus('正在保存参数设置……');
        try {
          await wb.ctx.backend.rpc('ck_qb_stage', {
            p_classroom: rid,
            p_phase: (wb.board && wb.board.phase) || 'lobby',
            p_config: {
              points_per_q: Number(f.elements.points_per_q.value) || 5,
              flag_threshold: Number(f.elements.flag_threshold.value) || 3,
              topic_note: f.elements.topic_note.value.trim(),
              allowed_chapters: wb.chapPicker ? wb.chapPicker.get() : [],
              stage_plan: {
                lobby: Math.max(0, Number(f.elements.plan_lobby.value) || 0),
                authoring: Math.max(0, Number(f.elements.plan_authoring.value) || 0),
                answering: Math.max(0, Number(f.elements.plan_answering.value) || 0),
                voting: Math.max(0, Number(f.elements.plan_voting ? f.elements.plan_voting.value : 6) || 0),
                revealed: Math.max(0, Number(f.elements.plan_revealed.value) || 0),
              },
            },
          });
          setWbStatus('参数设置已保存并同步重算。');
          await reloadWorkbench();
        } catch (e) { setWbStatus(errMsg(e)); }
      } else if (ev.target.matches('[data-qb-wb-award-form]')) {
        ev.preventDefault();
        const f = ev.target;
        const winPts = Number(f.elements.win_pts.value) || 0;
        const mvpPts = Number(f.elements.mvp_pts.value) || 0;
        const ok = await askConfirm({
          eyebrow: '可选修为发放',
          title: `确认发放本次攻防战修为？`,
          tone: 'teal',
          icon: 'check',
          message: `胜队有效出题且交卷成员 +${winPts}，Top 3 出题王／Top 3 破题高手各 +${mvpPts}（自动按本课堂去重，不会重复叠加）。`,
          cancelText: '暂不发放',
          okText: '确认发放',
        });
        if (!ok) return;
        setWbStatus('正在发放修为……');
        try {
          const res = one(await wb.ctx.backend.rpc('ck_qb_award', { p_classroom: rid, p_win_pts: winPts, p_mvp_pts: mvpPts }));
          setWbStatus(res.status === 'ok' ? `已成功为 ${res.count} 位同学发放攻防战修为！` : (res.message || '发放失败'));
          await reloadWorkbench();
        } catch (e) { setWbStatus(errMsg(e)); }
      }
    });

    panel.addEventListener('click', async (ev) => {
      if (!wb.ctx || !wb.ctx.room) return;
      const rid = Number(wb.ctx.room.id);

      const subBtn = ev.target.closest('[data-qb-wb-sub]');
      if (subBtn) { wb.subtab = subBtn.dataset.qbWbSub; renderWorkbenchPanel(); return; }

      const qfBtn = ev.target.closest('[data-qb-wb-qf]');
      if (qfBtn) { wb.qFilter = qfBtn.dataset.qbWbQf; renderWorkbenchPanel(); return; }

      const wbFf = ev.target.closest('[data-qb-ffilter]');
      if (wbFf) { wb.focusFilter = wbFf.dataset.qbFfilter; renderWorkbenchPanel(); return; }

      if (ev.target.closest('[data-qb-wb-refresh]')) { setWbStatus('正在刷新……'); await reloadWorkbench(); setWbStatus(`已刷新（${fmtTime(new Date().toISOString())}）`); return; }

      const grpBtn = ev.target.closest('[data-qb-wb-group]');
      if (grpBtn) {
        const scope = grpBtn.dataset.qbWbGroup;
        setWbStatus('正在随机均分 A／B 组……');
        try {
          const res = one(await wb.ctx.backend.rpc('ck_qb_group', { p_classroom: rid, p_scope: scope }));
          setWbStatus(res.status === 'ok' ? `随机分组完成：A 组 ${res.team_a} 人，B 组 ${res.team_b} 人。` : `人数不足（当前仅 ${res.count || 0} 人，至少需要 2 人）。`);
          await reloadWorkbench();
        } catch (e) { setWbStatus(errMsg(e)); }
        return;
      }

      const wbTm = ev.target.closest('[data-qb-wb-timer]');
      if (wbTm && wb.board) {
        const val = wbTm.dataset.qbWbTimer;
        const cfg = val === 'clear' ? { clear_timer: true }
          : val.startsWith('ext:') ? { extend_minutes: Number(val.slice(4)) }
            : { timer_minutes: Number(val.slice(4)) };
        setWbStatus('正在同步全班倒计时……');
        try {
          await wb.ctx.backend.rpc('ck_qb_stage', { p_classroom: rid, p_phase: wb.board.phase, p_config: cfg });
          setWbStatus(val === 'clear' ? '已暂停当前环节倒计时。' : '已更新并同步至学生端与大屏！');
          await reloadWorkbench();
        } catch (e) { setWbStatus(errMsg(e)); }
        return;
      }

      const stgBtn = ev.target.closest('[data-qb-wb-stage]');
      if (stgBtn && wb.board) {
        const nextPhase = stgBtn.dataset.qbWbStage;
        if (nextPhase === 'revealed' && Number((wb.board.result || {}).pending_count) > 0) {
          await askConfirm({
            eyebrow: '请先确认全部争议题',
            title: `还有 ${wb.board.result.pending_count} 道争议题尚未审核裁决`,
            tone: 'amber',
            icon: 'warn',
            message: '按本场规则，请先在「题目与投票裁决」中完成全班投票与老师最终裁决，待所有题目均确认无误后再统计最终分数！',
            cancelText: '',
            okText: '前往裁决争议题',
          });
          wb.subtab = 'review';
          wb.qFilter = 'pending';
          renderWorkbenchPanel();
          return;
        }
        setWbStatus('正在切换阶段……');
        try {
          const res = one(await wb.ctx.backend.rpc('ck_qb_stage', { p_classroom: rid, p_phase: nextPhase }));
          setWbStatus(res.status === 'ok' ? `已进入「${(PHASE_STEPS.find((s) => s.id === nextPhase) || {}).label || nextPhase}」。` : (res.message || '切换失败'));
          await reloadWorkbench();
        } catch (e) { setWbStatus(errMsg(e)); }
        return;
      }

      const moveBtn = ev.target.closest('[data-qb-wb-move]');
      if (moveBtn) {
        const [sid, team] = moveBtn.dataset.qbWbMove.split(':');
        setWbStatus('正在调整分组……');
        try {
          await wb.ctx.backend.rpc('ck_qb_move', { p_classroom: rid, p_sid: sid, p_team: team });
          setWbStatus(`已将 ${sid} 调整至 ${teamLabel(team, false)}。`);
          await reloadWorkbench();
        } catch (e) { setWbStatus(errMsg(e)); }
        return;
      }

      const copyBtn = ev.target.closest('[data-qb-wb-copy]');
      if (copyBtn && wb.board) {
        const kind = copyBtn.dataset.qbWbCopy;
        const list = (wb.board.members || []).filter((m) => (kind === 'noq' ? !m.question_status : !m.answered));
        const text = list.length ? list.map((m) => `${m.name}（${m.sid}，${teamLabel(m.team, false)}）`).join('、') : '全部已完成！';
        try { await navigator.clipboard.writeText(text); setWbStatus(`已复制${kind === 'noq' ? '未出题' : '未交卷'}名单（${list.length} 人）。`); }
        catch (e) { setWbStatus(text); }
        return;
      }

      if (ev.target.closest('[data-qb-wb-xlsx]') && wb.board) {
        exportExcel(wb.board, wb.ctx.office);
        setWbStatus('已导出 Excel 成绩与题库明细（3 个工作表）。');
        return;
      }

      if (ev.target.closest('[data-qb-wb-docx]') && wb.board) {
        exportWord(wb.board, wb.ctx.office);
        setWbStatus('已导出 Word 精选题目与解析集（.docx）。');
        return;
      }

      await handleModerationClick(ev, panel, wb.ctx.backend, wb, reloadWorkbench, setWbStatus);
    });
  }

  function teacherRoom(ctx) {
    const tab = document.querySelector('[data-tab="qbattle"]');
    const panel = document.querySelector('[data-panel="qbattle"]');
    if (!tab || !panel) return;
    const isBattle = Boolean(ctx && ctx.room && /^qb\d{2}$/.test(String(ctx.room.chapter || '')));
    tab.hidden = !isBattle;
    if (!isBattle) {
      if (tab.getAttribute('aria-selected') === 'true') {
        const first = document.querySelector('[data-tab="checkins"]');
        if (first) first.click();
      }
      wb.ctx = null;
      wb.board = null;
      return;
    }
    const changed = !wb.ctx || !wb.ctx.room || String(wb.ctx.room.id) !== String(ctx.room.id);
    wb.ctx = ctx;
    wireWorkbenchOnce();
    if (changed) {
      wb.board = null;
      wb.status = '正在同步攻防战实时状态……';
      renderWorkbenchPanel();
      reloadWorkbench();
    }
    tab.addEventListener('click', () => reloadWorkbench(), { once: true });
  }

  window.ClassLiveQBattle = { teacherRoom, reloadWorkbench, mountChapterPicker, openDemo: (step = 0) => createDemoController(document.body).open(step) };

  /* 自动启动独立页 */
  function boot() {
    const host = document.querySelector('[data-qb-app]');
    if (!host) return;
    const config = window.CLASS_LIVE_CONFIG || { provider: 'off' };
    if (host.dataset.qbApp === 'student') initStudent(host, config);
    else if (host.dataset.qbApp === 'teacher') initTeacherScreen(host, config);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();
