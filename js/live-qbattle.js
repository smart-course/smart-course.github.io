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
    stop: '<svg class="qb-ico qb-ico-sm" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><rect x="3.2" y="3.2" width="9.6" height="9.6" rx="1.8"/></svg>',
    chart: '<svg class="qb-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 13.2h11"/><rect x="3.5" y="7.8" width="2.2" height="5.4" rx=".5" fill="currentColor" stroke="none"/><rect x="6.9" y="4.8" width="2.2" height="8.4" rx=".5" fill="currentColor" stroke="none"/><rect x="10.3" y="2.8" width="2.2" height="10.4" rx=".5" fill="currentColor" stroke="none"/></svg>',
    trial: '<svg class="qb-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="3.2" width="12" height="9.6" rx="1.8"/><path d="M2 6.2h12M5.2 3.2 6.8 6.2M9.2 3.2l1.6 3M6.8 8.3l3 1.7-3 1.7V8.3Z"/></svg>',
  };
  const QB_CREST = {
    a: '/img/qb/crest-a.png',
    b: '/img/qb/crest-b.png',
  };
  const crestImgHtml = (team, size = 34, cls = '') => (QB_CREST[team]
    ? `<img class="qb-crest ${cls}" src="${QB_CREST[team]}" width="${size}" height="${size}" alt="" aria-hidden="true">`
    : '');
  const autoGrowTextarea = (el) => {
    if (!el || el.tagName !== 'TEXTAREA') return;
    el.style.height = 'auto';
    if (el.scrollHeight > 0) {
      el.style.height = `${el.scrollHeight + 2}px`;
    }
  };
  const autoGrowAll = (root) => {
    if (!root || !root.querySelectorAll) return;
    root.querySelectorAll('textarea[data-qb-autogrow]').forEach(autoGrowTextarea);
  };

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

  // 全端统一的云端校准倒计时引擎（支持精准暂停冻结剩余秒数与恢复继续，自动抵消学生手机时钟偏差）
  let clockOffsetMs = 0;
  let globalTickId = 0;
  function syncClock(serverNowIso) {
    if (!serverNowIso) return;
    const ms = Date.parse(serverNowIso);
    if (!Number.isNaN(ms)) clockOffsetMs = ms - Date.now();
  }
  function fmtSecMMSS(sec) {
    const s = Math.max(0, Math.round(Number(sec) || 0));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }
  function formatCountdown(endsIso, pausedRem = null) {
    if (endsIso) {
      const endMs = Date.parse(endsIso);
      if (!Number.isNaN(endMs)) {
        const remSec = Math.ceil((endMs - (Date.now() + clockOffsetMs)) / 1000);
        if (remSec <= 0) return { text: '00:00（时间到）', cls: 'is-over', sec: 0, paused: false };
        const cls = remSec <= 60 ? 'is-urgent' : remSec <= 180 ? 'is-warn' : '';
        return { text: fmtSecMMSS(remSec), cls, sec: remSec, paused: false };
      }
    }
    if (pausedRem != null && pausedRem !== '' && Number.isFinite(Number(pausedRem))) {
      const s = Math.max(0, Math.round(Number(pausedRem)));
      return { text: `已暂停 · ${fmtSecMMSS(s)}`, cls: 'is-paused', sec: s, paused: true };
    }
    return null;
  }
  function timerBadgeHtml(endsIso, prefix = '本环节剩余', extraCls = '', pausedRem = null) {
    const info = formatCountdown(endsIso, pausedRem);
    const label = prefix ? `${esc(prefix)} ` : '';
    if (!info) return `<span class="qb-timer ${extraCls}" data-qb-timer="" data-qb-tprefix="${esc(prefix)}" style="opacity:.7;">${QB_SVG.clock}<span data-qb-timer-txt>${label}未计时</span></span>`;
    if (info.paused) return `<span class="qb-timer is-paused ${extraCls}" data-qb-timer="" data-qb-paused-rem="${info.sec}" data-qb-tprefix="${esc(prefix)}">${QB_SVG.pause}<span data-qb-timer-txt>${label}${info.text}</span></span>`;
    return `<span class="qb-timer ${info.cls} ${extraCls}" data-qb-timer="${esc(endsIso)}" data-qb-tprefix="${esc(prefix)}">${QB_SVG.clock}<span data-qb-timer-txt>${label}${info.text}</span></span>`;
  }
  function timerToggleMeta(b, plan, localPausedRem) {
    const runningInfo = b && b.stage_ends_at ? formatCountdown(b.stage_ends_at, null) : null;
    if (runningInfo && runningInfo.sec > 0 && !b.paused && !b.ended_at) {
      return { act: 'pause', label: '暂停计时', icon: QB_SVG.pause, cls: '' };
    }
    const prem = (b && b.timer_paused_rem != null && Number(b.timer_paused_rem) > 0)
      ? Number(b.timer_paused_rem)
      : (localPausedRem != null && Number(localPausedRem) > 0 ? Number(localPausedRem) : null);
    if (prem != null) {
      return { act: 'resume', label: `继续计时（${fmtSecMMSS(prem)}）`, icon: QB_SVG.play, cls: 'is-gold', rem: prem };
    }
    const defMin = Number((plan && b && plan[b.phase]) || 10) || 10;
    return { act: `set:${defMin}`, label: `开始计时（${defMin}分）`, icon: QB_SVG.play, cls: 'is-primary' };
  }
  function ensureGlobalTicker() {
    if (globalTickId) return;
    globalTickId = setInterval(() => {
      document.querySelectorAll('[data-qb-timer]').forEach((el) => {
        const ends = el.getAttribute('data-qb-timer');
        if (!ends) return;
        const prefix = el.getAttribute('data-qb-tprefix');
        const info = formatCountdown(ends, null);
        if (!info) return;
        const txtEl = el.querySelector('[data-qb-timer-txt]') || el;
        txtEl.textContent = prefix ? `${prefix} ${info.text}` : info.text;
        el.classList.remove('is-warn', 'is-urgent', 'is-over', 'is-paused');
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

  // 「向新演武场」手游级紧凑顶栏 HUD（整合五幕灵石进度、双城实时战况条、倒计时幕印与一键玩法/计分天平入口）
  const SHORT_STEPS = [
    { id: 'lobby', no: '1', short: '集结' },
    { id: 'authoring', no: '2', short: '铸题' },
    { id: 'answering', no: '3', short: '破阵' },
    { id: 'voting', no: '4', short: '裁决' },
    { id: 'revealed', no: '5', short: '战报' },
  ];
  function cityArenaHeroHtml(d) {
    const c = d.counts || {};
    const ph = d.phase || 'lobby';
    const curIdx = Math.max(0, SHORT_STEPS.findIndex((s) => s.id === ph));
    const stepMeta = PHASE_STEPS.find((s) => s.id === ph) || { no: '1', label: ph };
    const isA = d.team === 'a';
    const isB = d.team === 'b';
    const totA = Number(c.team_a) || 0;
    const totB = Number(c.team_b) || 0;
    const aStat = ph === 'authoring' ? `铸题 ${c.q_a || 0}/${totA}`
      : ph === 'answering' || ph === 'voting' ? `封阵 ${c.sub_a || 0}/${totA}`
        : ph === 'revealed' && d.summary ? `${fmtNum(d.summary.avg_pct_a, ' 分')}` : `${totA} 人`;
    const bStat = ph === 'authoring' ? `铸题 ${c.q_b || 0}/${totB}`
      : ph === 'answering' || ph === 'voting' ? `封阵 ${c.sub_b || 0}/${totB}`
        : ph === 'revealed' && d.summary ? `${fmtNum(d.summary.avg_pct_b, ' 分')}` : `${totB} 人`;
    const aPct = ph === 'revealed' && d.summary && d.summary.avg_pct_a != null ? Math.max(0, Math.min(100, Number(d.summary.avg_pct_a)))
      : totA ? Math.min(100, Math.round((((ph === 'authoring' ? c.q_a : c.sub_a) || 0) * 100) / totA)) : 100;
    const bPct = ph === 'revealed' && d.summary && d.summary.avg_pct_b != null ? Math.max(0, Math.min(100, Number(d.summary.avg_pct_b)))
      : totB ? Math.min(100, Math.round((((ph === 'authoring' ? c.q_b : c.sub_b) || 0) * 100) / totB)) : 100;

    return `<section class="qb-city-hero is-game-hud" aria-label="向新演武场战局 HUD">
      <img class="qb-city-art" src="/img/qb/arena-banner.jpg" alt="" aria-hidden="true">
      <div class="qb-city-veil" aria-hidden="true"></div>
      <div class="qb-hud-top">
        <div class="qb-hud-left">
          <a class="qb-city-back" href="/" title="返回课堂首页">← 课堂</a>
          <div class="qb-hud-title-wrap">
            <h1 class="qb-city-title">${esc(d.room_name || '出题／答题攻防战')}</h1>
          </div>
        </div>
        <ol class="qb-hud-gems" aria-label="五幕进程">${SHORT_STEPS.map((s, i) => `
          <li class="qb-hud-gem${i < curIdx ? ' is-done' : i === curIdx ? ' is-now' : ''}">
            <b>${i < curIdx ? QB_SVG.check : s.no}</b><span>${esc(s.short)}</span>
          </li>`).join('')}</ol>
        <div class="qb-city-right">
          <button type="button" class="qb-city-demo" data-qb-demo-open="${ph === 'authoring' ? 1 : ph === 'answering' ? 2 : ph === 'revealed' ? 4 : 0}" title="12 步实景玩法演示">${QB_SVG.spark}<span>玩法演示</span></button>
          <button type="button" class="qb-hud-rule-btn" data-qb-rules-open title="查看反向压分天平与公平计分图解">${QB_SVG.scale}<span>计分天平</span></button>
          <span class="qb-city-user${isA ? ' is-a' : isB ? ' is-b' : ''}">
            <i class="qb-team-dot" aria-hidden="true"></i>
            <b>${esc(d.name || '同学')}</b>
            <em>${esc(d.team === 'a' ? '青岚' : d.team === 'b' ? '赤霞' : '候场')}</em>
          </span>
        </div>
      </div>
      <div class="qb-city-dock is-vs-dock">
        <div class="qb-fort-plaque is-a${isA ? ' is-mine' : ''}">
          ${crestImgHtml('a', 38, 'is-dock')}
          <div class="qb-fort-body">
            <div class="qb-fort-row"><small>青岚(A)${isA ? '·我方' : ''}</small><b data-qb-live-a>${esc(aStat)}</b></div>
            <div class="qb-fort-bar"><i style="width:${aPct}%"></i></div>
          </div>
        </div>
        <div class="qb-round-seal${d.ended_at ? ' is-ended' : d.paused ? ' is-paused' : ''}">
          <span class="qb-round-no">${d.ended_at ? '已收官' : d.paused ? '暂停中' : `第 ${esc(stepMeta.no)} 幕`}</span>
          <strong class="qb-round-name">${esc(stepMeta.label)}</strong>
          ${!d.ended_at && (d.stage_ends_at || d.timer_paused_rem != null) ? `<span class="qb-round-sep" aria-hidden="true"></span>${timerBadgeHtml(d.stage_ends_at, '', 'is-bare', d.timer_paused_rem)}` : ''}
        </div>
        <div class="qb-fort-plaque is-b${isB ? ' is-mine' : ''}">
          <div class="qb-fort-body">
            <div class="qb-fort-row"><b data-qb-live-b>${esc(bStat)}</b><small>${isB ? '我方·' : ''}赤霞(B)</small></div>
            <div class="qb-fort-bar is-b"><i style="width:${bPct}%"></i></div>
          </div>
          ${crestImgHtml('b', 38, 'is-dock')}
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

  // 游戏化计分图解卡片（4 枚极简法则徽章，一眼看懂百分制满盾与反向压分，彻底告别大段文字说明）
  function scoringCodexCardsHtml(pts = 5, thr = 3, allowedChapters = [], allChapters = []) {
    const scopeTxt = summarizeChapters(allowedChapters, allChapters);
    return `<div class="qb-codex-grid">
      <div class="qb-codex-tile">
        <span class="qb-codex-ico is-jade">盾</span>
        <div>
          <h4>满盾 100 · 消除题量差</h4>
          <code class="qb-codex-eq">个人分 = 答对 k ÷ 对方有效题 M × 100</code>
          <p>每题 ${pts} 分折算百分制；两边题多题少，全对皆为 <b>100 满盾</b>。</p>
        </div>
      </div>
      <div class="qb-codex-tile">
        <span class="qb-codex-ico is-gold">阵</span>
        <div>
          <h4>实交均分 · 缺交不坑队</h4>
          <code class="qb-codex-eq">阵营护盾 = 已交卷队员得分均值</code>
          <p>迟到自动补入人少一队；未交卷者不计入分母，<b>绝不拉低队友</b>。</p>
        </div>
      </div>
      <div class="qb-codex-tile">
        <span class="qb-codex-ico is-rust">攻</span>
        <div>
          <h4>反向压分 · 胜方 +50 修为</h4>
          <code class="qb-codex-eq">胜方全员 +50 ｜ 全场错最多作者 +100</code>
          <p>把对手均分压得<b>更低</b>即获胜（全员 <b>+50</b> 修为），头号神题作者再奖 <b>+100</b> 修为！</p>
        </div>
      </div>
      <div class="qb-codex-tile">
        <span class="qb-codex-ico is-amber">裁</span>
        <div>
          <h4>满 ${thr} 票挂起 · 废题零计分</h4>
          <code class="qb-codex-eq">范围：${esc(scopeTxt)}</code>
          <p>超纲或错题满 ${thr} 人举报即冻结，全班投票＋老师裁定通过才计入 M。</p>
        </div>
      </div>
    </div>`;
  }

  function scoringSchemeHtml(openDefault, pts = 5, thr = 3, allowedChapters = [], allChapters = []) {
    const scopeTxt = summarizeChapters(allowedChapters, allChapters);
    return `<details class="qb-scheme is-codex"${openDefault ? ' open' : ''}>
      <summary class="qb-scheme-summary">
        <span>${QB_SVG.scale} <b>胜负天平法则</b> · 满盾 100 折算 · <b>对手均分更低者胜</b> · ${esc(scopeTxt)}</span>
        <span class="qb-chip is-gold">图解</span>
      </summary>
      ${scoringCodexCardsHtml(pts, thr, allowedChapters, allChapters)}
    </details>`;
  }

  // 游戏化「双城 100 护盾斩击 ＋ 动态倾斜鎏金天平」均分对决舞台（学生战报 / 大屏总决战 / 计分沙盘共用）
  function shieldBalanceDuelHtml(summary, counts, opts = {}) {
    const r = summary || {};
    const c = counts || {};
    const isDark = Boolean(opts.isDark);
    const myTeam = opts.myTeam || '';
    const hideBanner = Boolean(opts.hideBanner);
    const w = r.winner || 'none';
    const pa = r.avg_pct_a != null ? Math.round(Number(r.avg_pct_a) * 10) / 10 : null;
    const pb = r.avg_pct_b != null ? Math.round(Number(r.avg_pct_b) * 10) / 10 : null;
    // 青岚题库对赤霞造成的压分杀伤 = 100 - 赤霞均分；赤霞题库对青岚造成的杀伤 = 100 - 青岚均分
    const dmgByA = pb != null ? Math.max(0, Math.round((100 - pb) * 10) / 10) : null;
    const dmgByB = pa != null ? Math.max(0, Math.round((100 - pa) * 10) / 10) : null;
    const diff = pa != null && pb != null ? Math.abs(Math.round((pa - pb) * 10) / 10) : null;
    // 天平倾斜角：哪方杀伤力更大（把对方压得更低），天平托盘向哪方沉下并亮金光
    const tiltDeg = (dmgByA != null && dmgByB != null)
      ? Math.max(-15, Math.min(15, Math.round((dmgByB - dmgByA) * 0.36 * 10) / 10))
      : 0;

    const actA = Number(r.active_a != null ? r.active_a : c.q_a) || 0;
    const actB = Number(r.active_b != null ? r.active_b : c.q_b) || 0;
    const subA = Number(r.submitted_a != null ? r.submitted_a : c.sub_a) || 0;
    const subB = Number(r.submitted_b != null ? r.submitted_b : c.sub_b) || 0;
    const totA = Number(c.team_a || subA) || 0;
    const totB = Number(c.team_b || subB) || 0;
    const pts = Number(r.points_per_q) || 5;
    const avgKA = r.avg_k_a != null ? Math.round(Number(r.avg_k_a) * 10) / 10
      : (pa != null && actB > 0 ? Math.round(((pa * actB) / 100) * 10) / 10 : null);
    const avgKB = r.avg_k_b != null ? Math.round(Number(r.avg_k_b) * 10) / 10
      : (pb != null && actA > 0 ? Math.round(((pb * actA) / 100) * 10) / 10 : null);
    const excl = (Number(r.pending_count) || 0) + (Number(r.void_count) || 0);

    const headline = w === 'a' ? '青岚堡 · A 组 破敌获胜！'
      : w === 'b' ? '赤霞关 · B 组 破敌获胜！'
        : w === 'tie' ? '双城势均力敌 · 平局！' : '双城护盾均分结算';
    const subTag = w === 'a' ? `青岚题库轰掉赤霞 ${dmgByA} 点护盾（比对手多压低 ${diff} 分）`
      : w === 'b' ? `赤霞题库轰掉青岚 ${dmgByB} 点护盾（比对手多压低 ${diff} 分）`
        : w === 'tie' && pa != null ? `双方护盾余量同为 ${pa} 分` : '满盾 100 折算 · 护盾被压得更低一方落败';
    const mineBadge = myTeam && (w === 'a' || w === 'b')
      ? `<span class="qb-duel-mine ${myTeam === w ? 'is-win' : 'is-lose'}">${myTeam === w ? '★ 我方阵营胜出' : '我方惜败 · 复盘再战'}</span>`
      : '';

    const shieldCard = (side) => {
      const isSideA = side === 'a';
      const meta = TEAM_META[side];
      const pct = isSideA ? pa : pb;
      const slashed = isSideA ? dmgByB : dmgByA;
      const oppAct = isSideA ? actB : actA;
      const myAct = isSideA ? actA : actB;
      const avgK = isSideA ? avgKA : avgKB;
      const subN = isSideA ? subA : subB;
      const totN = isSideA ? totA : totB;
      const isWin = w === side;
      const barPct = pct != null ? Math.max(0, Math.min(100, pct)) : 0;
      const slashPct = pct != null ? Math.max(0, 100 - barPct) : 0;
      return `<article class="qb-castle-card ${meta.cls}${isWin ? ' is-win' : ''}${isDark ? ' is-dark' : ''}">
        <div class="qb-castle-top">
          <div class="qb-castle-id">
            ${crestImgHtml(side, 42, 'is-castle')}
            <div>
              <strong>${esc(meta.castle)} · ${esc(meta.short)}</strong>
              <small>出题库 <b>${myAct}</b> 题 · 实交 <b>${subN}</b>${totN ? `/${totN}` : ''} 人</small>
            </div>
          </div>
          ${isWin ? `<span class="qb-win-seal">${QB_SVG.trophy} 胜方</span>` : `<span class="qb-castle-tag">${pct != null && w !== 'tie' && w !== 'none' ? '护盾受创' : '守阵'}</span>`}
        </div>
        <div class="qb-shield-readout">
          <div class="qb-shield-num"><b>${fmtNum(pct)}</b><span>/ 100 护盾均分</span></div>
          ${slashed != null ? `<span class="qb-slash-pill ${isSideA ? 'is-by-b' : 'is-by-a'}">受敌题削减 −${slashed}</span>` : ''}
        </div>
        <div class="qb-hp-track" aria-label="${esc(meta.short)}护盾余量 ${fmtNum(pct)}%">
          <i class="qb-hp-remain" style="width:${barPct}%"></i>
          ${slashPct > 0 ? `<i class="qb-hp-slashed" style="width:${slashPct}%"></i>` : ''}
        </div>
        <div class="qb-calc-pills" aria-label="均分计算过程">
          <span>人均答对 <b>${avgK != null ? avgK : '—'}</b> / ${oppAct} 题</span>
          <span class="qb-calc-arrow">→</span>
          <span><b>${avgK != null ? `${avgK}÷${oppAct}×100` : `每题${pts}分折算`}</b> = <b>${fmtNum(pct, '分')}</b></span>
        </div>
      </article>`;
    };

    const beamStroke = isDark ? '#f4d17b' : '#b68121';
    const pillarFill = isDark ? '#d9aa47' : '#9c6c17';
    const panWin = isDark ? '#ffe399' : '#d59a28';
    const panNorm = isDark ? 'rgba(255,255,255,.24)' : 'rgba(29,92,87,.22)';

    const scaleCenter = `<div class="qb-scale-center${isDark ? ' is-dark' : ''}">
      <svg class="qb-scale-svg" viewBox="0 0 196 150" role="img" aria-label="反向压分胜负天平">
        <ellipse cx="98" cy="140" rx="44" ry="6" fill="${isDark ? 'rgba(0,0,0,.35)' : 'rgba(24,52,44,.12)'}"/>
        <path d="M72 138 h52 l-8 -10 h-36 z" fill="${pillarFill}"/>
        <rect x="94.5" y="34" width="7" height="96" rx="3.5" fill="${pillarFill}"/>
        <g transform="translate(98, 38) rotate(${tiltDeg})">
          <line x1="-66" y1="0" x2="66" y2="0" stroke="${beamStroke}" stroke-width="4.5" stroke-linecap="round"/>
          <g transform="translate(-64, 0) rotate(${-tiltDeg})">
            <line x1="0" y1="0" x2="-21" y2="36" stroke="${beamStroke}" stroke-width="1.6"/>
            <line x1="0" y1="0" x2="21" y2="36" stroke="${beamStroke}" stroke-width="1.6"/>
            <path d="M-25 36 q25 14 50 0 z" fill="${w === 'a' ? panWin : panNorm}" stroke="${beamStroke}" stroke-width="1.8"/>
            <rect x="-25" y="15" width="50" height="17" rx="8.5" fill="${isDark ? 'rgba(13,38,34,.92)' : '#fffdf5'}" stroke="${isDark ? 'rgba(141,227,215,.45)' : '#b7d8ce'}" stroke-width="1.2"/>
            <text x="0" y="27" text-anchor="middle" font-size="10.8" font-weight="900" fill="${isDark ? '#8de3d7' : '#195e54'}">${dmgByA != null ? `攻 ${dmgByA}` : '青岚'}</text>
          </g>
          <g transform="translate(64, 0) rotate(${-tiltDeg})">
            <line x1="0" y1="0" x2="-21" y2="36" stroke="${beamStroke}" stroke-width="1.6"/>
            <line x1="0" y1="0" x2="21" y2="36" stroke="${beamStroke}" stroke-width="1.6"/>
            <path d="M-25 36 q25 14 50 0 z" fill="${w === 'b' ? panWin : panNorm}" stroke="${beamStroke}" stroke-width="1.8"/>
            <rect x="-25" y="15" width="50" height="17" rx="8.5" fill="${isDark ? 'rgba(42,20,18,.92)' : '#fffdf5'}" stroke="${isDark ? 'rgba(255,180,168,.45)' : '#e4b8b0'}" stroke-width="1.2"/>
            <text x="0" y="27" text-anchor="middle" font-size="10.8" font-weight="900" fill="${isDark ? '#ffb4a8' : '#a43629'}">${dmgByB != null ? `攻 ${dmgByB}` : '赤霞'}</text>
          </g>
        </g>
        <circle cx="98" cy="38" r="6.5" fill="#f7da88" stroke="${pillarFill}" stroke-width="2.2"/>
      </svg>
      <div class="qb-scale-caption">
        ${diff != null && (w === 'a' || w === 'b')
          ? `<b>${w === 'a' ? '青岚' : '赤霞'}压制 +${diff} 分</b>`
          : '<b>题库杀伤天平</b>'}
        <small>压低对手均分越多越重</small>
      </div>
    </div>`;

    return `<section class="qb-battle-stage${isDark ? ' is-dark' : ''} ${w === 'b' ? 'is-win-b' : w === 'a' ? 'is-win-a' : ''}" data-qb-shield-duel>
      ${!hideBanner ? `<div class="qb-stage-crest-head">
        <div class="qb-stage-verdict">
          <span class="qb-stage-kicker">ARENA VERDICT · 反向压分天平结算</span>
          <h2>${esc(headline)} ${mineBadge}</h2>
          <p>${esc(subTag)}${excl > 0 ? ` · 已剔除争议/废题 ${excl} 道` : ''}</p>
        </div>
      </div>` : ''}
      <div class="qb-shield-arena">
        ${shieldCard('a')}
        ${scaleCenter}
        ${shieldCard('b')}
      </div>
    </section>`;
  }

  // 攻防战修为奖励战利品横幅（胜方全员 +50 修为 ＋ 全场做错人数最多神题作者额外 +100 修为）
  function cultivationRewardBannerHtml(summary, awardLog, opts = {}) {
    const r = summary || {};
    const log = awardLog || r.award_rule || {};
    const isDark = Boolean(opts.isDark);
    const isStudent = Boolean(opts.isStudent);
    const myAward = opts.myAward || null;
    const winPts = log.win_pts != null ? Number(log.win_pts) : 50;
    const mvpPts = log.mvp_pts != null ? Number(log.mvp_pts) : 100;
    const w = r.winner || 'none';
    const mvp = r.mvp_author || log.mvp_author || ((r.top_authors && r.top_authors[0] && r.top_authors[0].wrong > 0) ? r.top_authors[0] : null);
    const winSideName = w === 'a' ? '青岚堡 · A 组' : w === 'b' ? '赤霞关 · B 组' : '';
    const settled = Boolean(log.awarded_at || (myAward && myAward.awarded));

    let personalHtml = '';
    if (isStudent) {
      const myPts = myAward ? Number(myAward.points) || 0 : 0;
      const tags = [];
      if (myAward && myAward.is_win && winPts > 0) tags.push(`胜方阵营 +${winPts}`);
      if (myAward && myAward.is_mvp && mvpPts > 0) tags.push(`全场错最多神题 +${mvpPts}`);
      personalHtml = `<div class="qb-reward-mine ${myPts > 0 ? 'is-earned' : 'is-none'}" data-qb-my-reward>
        <span class="qb-reward-mine-lbl">我的本局修为奖励</span>
        <strong>${myPts > 0 ? `+${myPts}` : '0'}<em>修为值</em></strong>
        <small>${myPts > 0 ? `${esc(tags.join(' ＋ ') || myAward.reason || '已记入修为')} · 自动入账` : '本局未触发修为加成'}</small>
      </div>`;
    }

    return `<section class="qb-reward-banner${isDark ? ' is-dark' : ''}${isStudent ? ' has-mine' : ''}" data-qb-reward-banner aria-label="本局修为奖励结算">
      <div class="qb-reward-pill is-team">
        <span class="qb-reward-orb is-gold">+${winPts}</span>
        <div class="qb-reward-txt">
          <div class="qb-reward-top"><b>胜方全员修为奖</b>${settled ? '<span class="qb-reward-tag">已自动结算</span>' : ''}</div>
          <p>${winSideName ? `<b>${esc(winSideName)}</b> 全体同学每人 <b>+${winPts} 修为值</b>` : (w === 'tie' ? '本局双方均分持平（无单方胜队加成）' : `胜出一方全体同学每人 +${winPts} 修为值`)}</p>
        </div>
      </div>
      <div class="qb-reward-pill is-mvp">
        <span class="qb-reward-orb is-rust">+${mvpPts}</span>
        <div class="qb-reward-txt">
          <div class="qb-reward-top"><b>全场最难神题首功奖</b><span class="qb-reward-tag is-hot">错人数最多</span></div>
          <p>${mvp && mvp.wrong > 0
            ? `<b>${esc(mvp.author_name || '同学')}</b>（${esc(teamLabel(mvp.team, false))} · 让对手做错 <b>${mvp.wrong}/${mvp.answered}</b> 人）额外 <b>+${mvpPts} 修为值</b>${w && mvp.team === w && winPts > 0 ? `（合计 +${winPts + mvpPts}）` : ''}`
            : `出的题让对方做错人数最多的同学额外 +${mvpPts} 修为值`}</p>
        </div>
      </div>
      ${personalHtml}
    </section>`;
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
        <p style="margin:-4px 0 12px;font-size:12.5px;color:var(--qb-muted);">按让对方做错人数从多到少排名（第 1 名额外奖励 +100 修为值）</p>
        ${authors.length ? `<ol class="qb-rank-list">${authors.map((a, i) => `
          <li class="qb-rank-item">
            <div style="display:flex;gap:10px;min-width:0;flex:1;">
              <span class="qb-rank-no">${i + 1}</span>
              <div style="min-width:0;flex:1;">
                <div style="font-weight:700;font-size:14px;display:flex;align-items:center;gap:6px;flex-wrap:wrap;"><span>${esc(a.author_name || '匿名')}</span><span class="qb-chip ${teamCls(a.team)}">${teamLabel(a.team, false)}</span>${i === 0 && (a.wrong || 0) > 0 ? '<span class="qb-chip is-gold">+100 修为 · 错最多</span>' : ''}</div>
                <div class="qb-rank-stem" title="${esc(a.stem)}">${esc(a.stem)}</div>
              </div>
            </div>
            <div style="text-align:right;flex:none;">
              <b style="color:var(--qb-b);font-size:14px;">错 ${a.wrong || 0}/${a.answered || 0} 人</b>
              <div style="font-size:11.5px;color:var(--qb-muted);">正答率 ${fmtNum(a.accuracy, '%')}</div>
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
   *  计分复盘数据可视化引擎（纯 SVG ＋ 语意条形图，适配大屏暗色投屏与亮色卡片双主题）
   * ======================================================================== */
  function computeScoreBuckets(members, fallbackBuckets) {
    if (Array.isArray(members) && members.length) {
      const a = [0, 0, 0, 0, 0];
      const b = [0, 0, 0, 0, 0];
      members.forEach((m) => {
        if (!m || !m.answered || m.pct == null) return;
        const p = Number(m.pct);
        const arr = m.team === 'a' ? a : m.team === 'b' ? b : null;
        if (!arr) return;
        if (p >= 90) arr[0] += 1;
        else if (p >= 80) arr[1] += 1;
        else if (p >= 70) arr[2] += 1;
        else if (p >= 60) arr[3] += 1;
        else arr[4] += 1;
      });
      return { a, b };
    }
    if (fallbackBuckets && Array.isArray(fallbackBuckets.a) && Array.isArray(fallbackBuckets.b)) {
      return {
        a: fallbackBuckets.a.map((n) => Number(n) || 0),
        b: fallbackBuckets.b.map((n) => Number(n) || 0),
      };
    }
    return { a: [0, 0, 0, 0, 0], b: [0, 0, 0, 0, 0] };
  }

  function renderScoreChartsHtml(data, opts = {}) {
    const isDark = Boolean(opts.isDark);
    const clickableJump = Boolean(opts.clickableJump);
    const r = (data && data.result) || {};
    const c = (data && data.counts) || {};
    const members = (data && data.members) || null;
    const questions = (data && data.questions) || null;
    const buckets = computeScoreBuckets(members, data && data.scoreBuckets);

    const teamA = members ? members.filter((m) => m.team === 'a').length : Number(c.team_a || r.submitted_a || 0);
    const teamB = members ? members.filter((m) => m.team === 'b').length : Number(c.team_b || r.submitted_b || 0);
    const subA = Number(r.submitted_a != null ? r.submitted_a : c.sub_a) || 0;
    const subB = Number(r.submitted_b != null ? r.submitted_b : c.sub_b) || 0;
    const avgA = r.avg_pct_a != null ? Number(r.avg_pct_a) : null;
    const avgB = r.avg_pct_b != null ? Number(r.avg_pct_b) : null;
    const supA = avgB != null ? Math.round((100 - avgB) * 10) / 10 : null;
    const supB = avgA != null ? Math.round((100 - avgA) * 10) / 10 : null;
    const subRateA = teamA > 0 ? Math.round((subA * 1000) / teamA) / 10 : 0;
    const subRateB = teamB > 0 ? Math.round((subB * 1000) / teamB) / 10 : 0;
    const totQA = questions ? questions.filter((q) => q.team === 'a').length : Number(r.active_a || c.q_a || 0);
    const totQB = questions ? questions.filter((q) => q.team === 'b').length : Number(r.active_b || c.q_b || 0);
    const actA = Number(r.active_a != null ? r.active_a : c.q_a) || 0;
    const actB = Number(r.active_b != null ? r.active_b : c.q_b) || 0;
    const keepRateA = totQA > 0 ? Math.round((actA * 1000) / totQA) / 10 : 0;
    const keepRateB = totQB > 0 ? Math.round((actB * 1000) / totQB) / 10 : 0;

    const maxAct = Math.max(1, actA, actB);
    const dims = [
      { label: '答题均分（百分制）', a: avgA, b: avgB, fmt: (v) => (v == null ? '—' : `${v} 分`) },
      { label: '出题压制力（100 − 对手均分）', a: supA, b: supB, fmt: (v) => (v == null ? '—' : `${v} 分`) },
      { label: '全员交卷率', a: subRateA, b: subRateB, fmt: (v) => `${v}%` },
      questions
        ? { label: '有效题库留存率', a: keepRateA, b: keepRateB, fmt: (v) => `${v}%` }
        : { label: '有效题库题量', a: Math.round((actA * 100) / maxAct), b: Math.round((actB * 100) / maxAct), fmt: (_, side) => `${side === 'a' ? actA : actB} 题` },
    ];

    const diff = avgA != null && avgB != null ? Math.abs(Math.round((avgA - avgB) * 10) / 10) : null;
    const marginNote = r.winner === 'a'
      ? `压制优势：A 组青岚队把 B 组压低 ${diff} 分`
      : r.winner === 'b'
        ? `压制优势：B 组赤霞队把 A 组压低 ${diff} 分`
        : r.winner === 'tie'
          ? '攻防均衡：双方答题均分持平'
          : '等待全班交卷与裁决完成后生成完整对比';

    // Card 2: 纯 SVG 个人得分分段双组柱状图
    const bandLabels = ['90–100', '80–89', '70–79', '60–69', '<60'];
    const totalSub = buckets.a.reduce((s, n) => s + n, 0) + buckets.b.reduce((s, n) => s + n, 0);
    const maxCnt = Math.max(2, ...buckets.a, ...buckets.b);
    const svgW = 460;
    const svgH = 228;
    const padL = 34;
    const padR = 14;
    const padT = 44;
    const padB = 34;
    const plotW = svgW - padL - padR;
    const plotH = svgH - padT - padB;
    const slotW = plotW / 5;
    const barW = Math.min(26, Math.floor(slotW * 0.31));
    const colA = isDark ? '#69d9c8' : '#1f6f66';
    const colB = isDark ? '#f19384' : '#be4c3c';
    const gridStroke = isDark ? 'rgba(255,255,255,.14)' : 'rgba(25,42,40,.10)';
    const txtColor = isDark ? 'rgba(249,245,236,.84)' : '#4c5f57';
    const valColorA = isDark ? '#98ece0' : '#16524b';
    const valColorB = isDark ? '#ffbfb5' : '#963226';
    const myPct = opts.myPct != null ? Number(opts.myPct) : null;
    const myBandIdx = myPct == null || Number.isNaN(myPct) ? -1
      : myPct >= 90 ? 0 : myPct >= 80 ? 1 : myPct >= 70 ? 2 : myPct >= 60 ? 3 : 4;

    const yTicks = [0, Math.ceil(maxCnt / 2), maxCnt];
    const gridLinesSvg = yTicks.map((tv) => {
      const y = padT + plotH - (tv / maxCnt) * plotH;
      return `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${svgW - padR}" y2="${y.toFixed(1)}" stroke="${gridStroke}" stroke-dasharray="${tv === 0 ? '' : '3 3'}"/>
        <text x="${padL - 7}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="11" fill="${txtColor}">${tv}</text>`;
    }).join('');

    const barsSvg = bandLabels.map((lbl, i) => {
      const cx = padL + slotW * i + slotW / 2;
      const va = buckets.a[i] || 0;
      const vb = buckets.b[i] || 0;
      const ha = va > 0 ? Math.max(6, (va / maxCnt) * plotH) : 0;
      const hb = vb > 0 ? Math.max(6, (vb / maxCnt) * plotH) : 0;
      const xa = cx - barW - 3;
      const xb = cx + 3;
      const ya = padT + plotH - ha;
      const yb = padT + plotH - hb;
      const isMine = myBandIdx === i;
      return `<g>
        ${isMine ? `<rect x="${(padL + slotW * i + 4).toFixed(1)}" y="${padT - 4}" width="${(slotW - 8).toFixed(1)}" height="${plotH + 8}" rx="8" fill="${isDark ? 'rgba(243,207,122,.14)' : 'rgba(218,168,62,.13)'}"/>` : ''}
        <rect x="${xa.toFixed(1)}" y="${ya.toFixed(1)}" width="${barW}" height="${ha.toFixed(1)}" rx="5" fill="${colA}"/>
        ${va > 0 ? `<text x="${(xa + barW / 2).toFixed(1)}" y="${(ya - 5).toFixed(1)}" text-anchor="middle" font-size="11.5" font-weight="800" fill="${valColorA}">${va}</text>` : ''}
        <rect x="${xb.toFixed(1)}" y="${yb.toFixed(1)}" width="${barW}" height="${hb.toFixed(1)}" rx="5" fill="${colB}"/>
        ${vb > 0 ? `<text x="${(xb + barW / 2).toFixed(1)}" y="${(yb - 5).toFixed(1)}" text-anchor="middle" font-size="11.5" font-weight="800" fill="${valColorB}">${vb}</text>` : ''}
        <text x="${cx.toFixed(1)}" y="${svgH - 12}" text-anchor="middle" font-size="12" font-weight="${isMine ? '800' : '600'}" fill="${isMine ? (isDark ? '#f5cf7b' : '#966614') : txtColor}">${lbl}${isMine ? ' ★' : ''}</text>
      </g>`;
    }).join('');

    const bucketSvg = `<svg class="qb-viz-svg" viewBox="0 0 ${svgW} ${svgH}" role="img" aria-label="全班个人得分分段双组柱状图">
      <g>
        <rect x="${svgW - 164}" y="5" width="10" height="10" rx="2.5" fill="${colA}"/>
        <text x="${svgW - 150}" y="14" font-size="11.5" font-weight="700" fill="${txtColor}">A 组青岚</text>
        <rect x="${svgW - 84}" y="5" width="10" height="10" rx="2.5" fill="${colB}"/>
        <text x="${svgW - 70}" y="14" font-size="11.5" font-weight="700" fill="${txtColor}">B 组赤霞</text>
      </g>
      ${gridLinesSvg}
      ${barsSvg}
    </svg>`;

    // Card 3: 坑 AI 题目难度龙虎榜（按错误率降序，支持点击直达大屏复盘该题！）
    let diffCardHtml = '';
    if (Array.isArray(questions)) {
      const revList = sortForReview(questions.filter((q) => q.status === 'active'));
      const maxBars = isDark ? 5 : 10;
      const shown = revList.slice(0, maxBars);
      const rowsHtml = shown.length ? shown.map((q, idx) => {
        const s = q.stats || { answered: 0, wrong: 0, accuracy: null };
        const ans = Number(s.answered) || 0;
        const wr = Number(s.wrong) || 0;
        const rate = ans > 0 ? Math.round((wr * 1000) / ans) / 10 : 0;
        const tierCls = rate >= 60 ? 'is-hard' : rate >= 30 ? 'is-mid' : 'is-easy';
        const shortChap = String(q.chapter || '').split(/\s+/)[0] || '';
        const stemShort = String(q.stem || '').slice(0, isDark ? 18 : 32) + (String(q.stem || '').length > (isDark ? 18 : 32) ? '…' : '');
        const inner = `
          <div class="qb-diff-top">
            <span class="qb-diff-meta">
              <b class="qb-diff-no">#${idx + 1}</b>
              <span class="qb-chip ${teamCls(q.team)}">${teamLabel(q.team, false)}</span>
              <strong>${esc(q.author_name || '同学')}</strong>
              ${shortChap ? `<span class="qb-diff-chap">${esc(shortChap)}</span>` : ''}
              <span class="qb-diff-stem">${esc(stemShort)}</span>
            </span>
            <span class="qb-diff-val ${tierCls}">${ans ? `错 ${wr}/${ans} · ${rate}%` : '暂未作答'}</span>
          </div>
          <div class="qb-diff-track"><i class="${tierCls}" style="width:${ans ? Math.max(4, Math.min(100, rate)) : 0}%"></i></div>`;
        if (clickableJump) {
          return `<button type="button" class="qb-diff-row is-jump" data-qb-proj-at="${idx}" title="点击直达第 ${idx + 1} 题全屏复盘：${esc(q.stem)}">${inner}</button>`;
        }
        return `<div class="qb-diff-row" title="${esc(q.stem)}">${inner}</div>`;
      }).join('') : '<p class="qb-viz-empty">暂无有效题目作答统计。</p>';

      diffCardHtml = `<section class="qb-viz-card is-wide${isDark ? ' is-dark' : ''}">
        <div class="qb-viz-head">
          <div>
            <h3>${QB_SVG.chart} 坑 AI 题目难度龙虎榜（错误率排行）</h3>
            <p>${clickableJump ? '按对手错误率降序排列 · 点击任意条目直达该题大屏复盘' : '按对手错误率降序排列（红 ≥60% 高难 · 橙 30–59% 进阶 · 青 ＜30% 基础）'}</p>
          </div>
          <div class="qb-viz-legend">
            <span><i class="is-hard"></i>≥60% 炼狱</span>
            <span><i class="is-mid"></i>30–59% 进阶</span>
            <span><i class="is-easy"></i>＜30% 基础</span>
          </div>
        </div>
        <div class="qb-diff-list">${rowsHtml}</div>
      </section>`;
    }

    return `<div class="qb-viz-grid${isDark ? ' is-dark' : ''}${diffCardHtml ? ' has-3' : ' has-2'}" data-qb-viz>
      <section class="qb-viz-card${isDark ? ' is-dark' : ''}">
        <div class="qb-viz-head">
          <div>
            <h3>${QB_SVG.scale} 阵营攻防四维对比</h3>
            <p>直观呈现得分、出题压制力与参与完赛率</p>
          </div>
        </div>
        <div class="qb-viz-dims">${dims.map((dm) => {
          const va = dm.a != null ? Math.max(0, Math.min(100, Number(dm.a))) : 0;
          const vb = dm.b != null ? Math.max(0, Math.min(100, Number(dm.b))) : 0;
          return `<div class="qb-dim-item">
            <div class="qb-dim-lbl"><span>${esc(dm.label)}</span><span class="qb-dim-nums"><b class="is-a">A ${esc(dm.fmt(dm.a, 'a'))}</b><em>vs</em><b class="is-b">B ${esc(dm.fmt(dm.b, 'b'))}</b></span></div>
            <div class="qb-dim-bars">
              <div class="qb-dim-track"><i class="is-a" style="width:${va}%"></i></div>
              <div class="qb-dim-track"><i class="is-b" style="width:${vb}%"></i></div>
            </div>
          </div>`;
        }).join('')}</div>
        <div class="qb-viz-foot-pill">${esc(marginNote)}</div>
      </section>
      <section class="qb-viz-card${isDark ? ' is-dark' : ''}">
        <div class="qb-viz-head">
          <div>
            <h3>${QB_SVG.chart} 全班个人得分分段分布</h3>
            <p>已交卷 ${totalSub} 人百分制得分双组对比${myBandIdx >= 0 ? ' · ★ 标出你所在分数段' : ''}</p>
          </div>
        </div>
        ${totalSub > 0 ? bucketSvg : '<p class="qb-viz-empty">暂无交卷成绩分布数据。</p>'}
      </section>
      ${diffCardHtml}
    </div>`;
  }

  /* ========================================================================
   *  全流程「试讲模式」纯本机模拟后端（零真实学生、零数据库写入，完整演练全部阶段！）
   * ======================================================================== */
  const TRIAL_STUDENTS = [
    { sid: '20260101', name: '林清远', team: 'a' },
    { sid: '20260102', name: '周明澈', team: 'a' },
    { sid: '20260103', name: '陈知行', team: 'a' },
    { sid: '20260104', name: '徐安澜', team: 'a' },
    { sid: '20260105', name: '赵景深', team: 'a' },
    { sid: '20260106', name: '许望舒', team: 'a' },
    { sid: '20260107', name: '沈思源', team: 'b' },
    { sid: '20260108', name: '吴若虚', team: 'b' },
    { sid: '20260109', name: '陆嘉禾', team: 'b' },
    { sid: '20260110', name: '郑书瑶', team: 'b' },
    { sid: '20260111', name: '孙言蹊', team: 'b' },
    { sid: '20260112', name: '韩启明', team: 'b' },
  ];
  const TRIAL_BANK = [
    {
      author_sid: '20260101', chapter: '第八章 推动高质量发展',
      stem: '关于“两重”“两新”与超长期特别国债的协同机制，下列哪项最准确地区分了其与传统短期强刺激的本质差异？',
      options: ['仅用于快速拉升地方基建投资增速，不涉及体制配套', '坚持项目建设与配套改革相结合，统筹硬投资与软建设以培育长期动能', '全部资金由商业银行市场化发行，不纳入中央财政预算', '“两新”只涵盖工业企业设备更新，不含居民消费品以旧换新'],
      answer: 1,
      explain: '依据第八章，“两重”“两新”强调跨周期制度建设与供需堵点疏通，硬投资与软建设同步推进，区别于单纯短期强刺激。',
      ai_note: 'DeepSeek 首次作答误选 A，把特别国债惯性等同于传统短期基建刺激。',
    },
    {
      author_sid: '20260102', chapter: '第七章 构建新发展格局',
      stem: '理解“以国内大循环为主体、国内国际双循环相互促进”的关键在于把握其战略基点。下列判断最准确的是？',
      options: ['以扩大内需为战略基点，同时把深化供给侧结构性改革与之有机结合', '国内大循环意味着逐步降低外贸依存度直至实现封闭自给自足', '把出口导向作为唯一主循环，国内市场仅作逆周期兜底', '先完全建成国内统一大市场后再重启高水平对外开放'],
      answer: 0,
      explain: '构建新发展格局必须坚持扩大内需这个战略基点，同时把实施扩大内需战略同深化供给侧结构性改革有机结合起来，且是开放的国内国际双循环。',
      ai_note: '实测某大模型在干扰项 D 上犹豫，误以为“先内后外”有时间先后顺序。',
    },
    {
      author_sid: '20260103', chapter: '第四章 坚持和完善社会主义基本经济制度',
      stem: '在推进“全国统一大市场”建设中，破除地方保护与市场分割应如何把握“有效市场”与“有为政府”的边界？',
      options: ['取消全部地方财政激励，由中央统一制定所有商品零售价', '以公平竞争审查和统一制度规则约束不当行政干预，让市场在资源配置中起决定性作用', '允许各省通过税收返还开展“招商引资内卷”以激发竞争', '国有企业与民营企业实行分轨监管规则以兼顾效率'],
      answer: 1,
      explain: '全国统一大市场核心在于统一基础制度规则与公平竞争审查，政府职责是“定规则、破壁垒、优服务”，而非替代市场定价或放任地方分割。',
      ai_note: 'AI 容易被 C 选项“激发竞争”的正面措辞误导。',
    },
    {
      author_sid: '20260104', chapter: '第三章 坚持以人民为中心的发展思想',
      stem: '扎实推动共同富裕要正确处理效率与公平的关系。下列关于初次分配、再分配、第三次分配协同作用的表述正确的是？',
      options: ['初次分配只讲效率不讲公平，公平目标全部交由再分配完成', '第三次分配通过行政强制摊派实现高收入群体财富转移', '构建初次分配、再分配、第三次分配协调配套的制度体系，兼顾做大蛋糕与分好蛋糕', '共同富裕要求在现阶段立即拉平地区与行业收入差距'],
      answer: 2,
      explain: '共同富裕强调在高质量发展中促进共同富裕，初次分配也要兼顾效率与公平，第三次分配坚持自愿原则，三者协调配套而非相互替代。',
      ai_note: 'A 选项是经典教科书误区，用 AI 简答模式测试时有一次漏看了“只讲效率”。',
    },
    {
      author_sid: '20260105', chapter: '第五章 全面深化改革开放',
      stem: '稳步扩大“制度型开放”与以往“商品和要素流动型开放”相比，最显著的跃升体现在？',
      options: ['单纯依靠下调关税税率扩大加工贸易出口规模', '由关税与要素准入转向规则、规制、管理、标准等深层次制度对接与主动塑造', '全面放弃国内监管标准以照搬单一发达国家规则', '只面向沿海自贸区试点，不向内陆与服务业延伸'],
      answer: 1,
      explain: '第五章明确指出，制度型开放重点在规则、规制、管理、标准等制度层面扩大开放，既主动对接国际高标准经贸规则，也坚持自主可控与安全底线。',
      ai_note: '把“主动塑造”与“照搬标准”放在一起，成功让 4 名对手与 AI 纠结。',
    },
    {
      author_sid: '20260106', chapter: '第一章 以经济建设为中心扎实推进中国式现代化',
      stem: '【试讲争议题示例 A】有人认为中国式现代化强调绿色发展，因此传统能源产业应当在“十五五”前全面立即退出市场。下列说法最符合教材的是？',
      options: ['完全正确，传统能源必须一步到位全部关停', '先立后破、通盘谋划，在确保能源安全前提下稳妥有序推进“双碳”目标', '只需发展煤炭即可，新能源尚不具备替代条件', '绿色转型只与环保部门有关，与经济高质量发展无关'],
      answer: 0,
      explain: '作者笔误把标准答案点成了 A，实际按教材第一章与绿色发展理念应坚持“先立后破”，正确答案应为 B 项。',
      ai_note: '本题专门用于试讲演示「废题投票」与「更正答案并保留 / 老师一票否决」！',
      disputed: 'fix',
    },
    {
      author_sid: '20260107', chapter: '第二章 加强党对经济工作的全面领导',
      stem: '在中央经济工作会议提出的“五个必须”规律性认识中，统筹高质量发展和高水平安全的实践要求是？',
      options: ['把发展与安全割裂开来，经济下行时先牺牲安全换增速', '坚持底线思维，以高质量发展促进高水平安全，以高水平安全保障高质量发展', '只要防范金融风险就无需关注产业链供应链自主可控', '安全目标高于一切，可以暂停一切对外科技合作'],
      answer: 1,
      explain: '发展是安全的基础，安全是发展的条件，必须把安全发展贯穿国家发展各领域全过程，实现高质量发展和高水平安全良性互动。',
      ai_note: '把四个看似政治正确的长句并列，测出部分同学没看清 D 选项的绝对化陷阱。',
    },
    {
      author_sid: '20260108', chapter: '第六章 完整准确全面贯彻新发展理念',
      stem: '贯彻新发展理念中关于区域协调发展的“比较优势”原则，下列理解最准确的是？',
      options: ['要求中西部与东部省份布局完全同构的高端制造与金融中心', '立足各地区主体功能定位与要素禀赋，在发展中促进相对平衡而非平均主义', '取消生态保护区财政转移支付以倒逼其加速工业化', '仅靠中心城市虹吸效应即可自然解决区域发展不平衡'],
      answer: 1,
      explain: '区域协调发展不是要求各地区达到同一经济总量，而是遵循客观经济规律，尊重主体功能区定位，发挥比较优势并完善区域利益补偿机制。',
      ai_note: 'AI 在简短提问下容易把“相对平衡”误解为“同构布局”。',
    },
    {
      author_sid: '20260109', chapter: '第八章 推动高质量发展',
      stem: '发展新质生产力强调“因地制宜”。下列对传统产业与新质生产力关系的认识正确的是？',
      options: ['发展新质生产力就是全面抛弃传统产业，只保留人工智能和量子计算', '忽视传统产业的转型升级，所有地市一哄而上建设同类算力中心', '防止一哄而上、泡沫化，运用新技术改造提升传统产业同样是培育新质生产力的重要路径', '新质生产力只取决于资本投入规模，与生产关系调整无关'],
      answer: 2,
      explain: '习近平总书记强调发展新质生产力不是忽视、放弃传统产业，要防止一哄而上、泡沫化，也不要搞一种模式，传统产业高端化、智能化、绿色化转型同样催生新质生产力。',
      ai_note: '用高频词“算力中心”做 B 选项诱饵，成功坑倒部分只扫关键词的同学。',
    },
    {
      author_sid: '20260110', chapter: '第四章 坚持和完善社会主义基本经济制度',
      stem: '关于“两个毫不动摇”与国有经济布局优化，下列哪项表述准确把握了国有企业与民营企业的协同定位？',
      options: ['国有经济应全面退出所有竞争性行业并让渡战略安全领域', '民营经济在国民经济中占主体地位，国有经济仅作补充', '坚持公有制为主体、多种所有制经济共同发展，推动国企做强做优做大与民企发展壮大相得益彰', '对国有企业和民营企业在要素获取和市场准入上实行差异化门槛'],
      answer: 2,
      explain: '社会主义基本经济制度坚持“两个毫不动摇”，既巩固和发展公有制经济，又鼓励、支持、引导非公有制经济发展，依法平等保护各类经营主体产权和合法权益。',
      ai_note: '故意在 A/B 中互换“主体”与“补充”概念，测试细读能力。',
    },
    {
      author_sid: '20260111', chapter: '第七章 构建新发展格局',
      stem: '加快建设现代化产业体系要坚持把发展经济的着力点放在实体经济上。下列做法最符合这一战略导向的是？',
      options: ['引导金融资本脱实向虚以追求短期虚拟资产高收益', '推进新型工业化，推动制造业高端化、智能化、绿色化发展并与现代服务业深度融合', '放弃基础原材料与装备制造，全面转向轻资产平台中介', '通过过度举债扩张低端过剩产能维持短期产值'],
      answer: 1,
      explain: '实体经济是一国经济的立身之本，要坚持把发展经济的着力点放在实体经济上，推进新型工业化，促进先进制造业与现代服务业深度融合。',
      ai_note: '经典辨析题，用来检验基础概念掌握情况。',
    },
    {
      author_sid: '20260112', chapter: '第五章 全面深化改革开放',
      stem: '【试讲争议题示例 B】对外开放越快越好，无需考虑产业链供应链安全与金融风险防控。下面哪个说法最合理？',
      options: ['对外开放确实越快越好', '看情况吧，感觉都挺重要', '开放和安全都很重要所以没法选', '以上说法都很棒'],
      answer: 1,
      explain: '凑数示例题：选项含糊不清且无教材明确唯一解，用于试讲演示全班投票判废。',
      ai_note: '本题专门用于试讲演示「全班废题投票 → 确认判废（剔除不计分）」！',
      disputed: 'void',
    },
  ];

  function createTrialEngine(config) {
    let state = null;
    const nowIso = () => new Date().toISOString();

    function freshTrial() {
      const allowed = (config && Array.isArray(config.chapters) && config.chapters.length
        ? config.chapters.slice(0, 8).map(chapterFullLabel)
        : DEMO_ALLOWED_CHAPS.slice());
      return {
        roomId: 999901,
        roomName: '【试讲模式】第 12 周 · 出题／答题攻防战',
        entryOpen: false,
        phase: 'lobby',
        paused: false,
        endedAt: null,
        pointsPerQ: 5,
        flagThreshold: 3,
        topicNote: '试讲模拟课堂（12 名虚拟同学 · 第一至八章范围 · 全程纯本机演练，绝不写入真实课堂）',
        allowedChapters: allowed,
        stagePlan: { ...DEFAULT_STAGE_PLAN },
        stageEndsAt: null,
        timerPausedRem: null,
        grouped: false,
        teams: {},
        names: {},
        questions: [],
        answers: [],
        focusLogs: [],
        awardLog: {},
      };
    }

    function ensureGrouped() {
      if (state.grouped) return;
      state.teams = {};
      state.names = {};
      TRIAL_STUDENTS.forEach((s) => {
        state.teams[s.sid] = s.team;
        state.names[s.sid] = s.name;
      });
      state.grouped = true;
    }

    function seedQuestions(limitPerTeam = 6) {
      ensureGrouped();
      const existing = new Set(state.questions.map((q) => q.author_sid));
      let aCnt = state.questions.filter((q) => q.team === 'a').length;
      let bCnt = state.questions.filter((q) => q.team === 'b').length;
      TRIAL_BANK.forEach((tpl, idx) => {
        if (existing.has(tpl.author_sid)) return;
        const stu = TRIAL_STUDENTS.find((s) => s.sid === tpl.author_sid);
        if (!stu) return;
        if (stu.team === 'a' && aCnt >= limitPerTeam) return;
        if (stu.team === 'b' && bCnt >= limitPerTeam) return;
        if (stu.team === 'a') aCnt += 1; else bCnt += 1;
        state.questions.push({
          id: 9001 + idx,
          author_sid: stu.sid,
          author_name: stu.name,
          team: stu.team,
          chapter: tpl.chapter,
          stem: tpl.stem,
          options: tpl.options.slice(),
          answer: tpl.answer,
          explain: tpl.explain,
          ai_note: tpl.ai_note || '',
          disputed: tpl.disputed || '',
          status: 'active',
          review_state: 'auto',
          ruling_source: '',
          review_note: '',
          flag_count: 0,
          flags: [],
          votes: [],
          created_at: nowIso(),
          updated_at: nowIso(),
        });
      });
    }

    function seedAnswersAndFocus(full = false) {
      seedQuestions(6);
      // 模拟有梯度、高区分度的个人得分与错题率分布（使可视化柱状图与难度龙虎榜饱满真实）
      const accMatrixA = [
        [1, 1, 1, 1, 1, 0], // 林清远答 B 组 6 题（第 6 题待判废，前 5 题全对 → 100 分）
        [1, 1, 1, 1, 1, 0], // 周明澈 → 100 / 83.3
        [1, 1, 1, 0, 1, 0], // 陈知行 → 80
        [1, 0, 1, 1, 1, 0], // 徐安澜 → 80
        [0, 1, 0, 1, 1, 0], // 赵景深 → 60
        [0, 1, 0, 0, 1, 0], // 许望舒 → 40
      ];
      const accMatrixB = [
        [1, 1, 1, 1, 1, 0], // 沈思源答 A 组 6 题 → 83.3/100
        [0, 1, 1, 1, 1, 0], // 吴若虚 → 80
        [0, 0, 1, 1, 1, 0], // 陆嘉禾 → 60
        [0, 0, 0, 1, 1, 0], // 郑书瑶 → 40
        [0, 1, 0, 0, 1, 0], // 孙言蹊 → 40
        [0, 0, 0, 1, 0, 0], // 韩启明 → 20
      ];
      const qA = state.questions.filter((q) => q.team === 'a');
      const qB = state.questions.filter((q) => q.team === 'b');
      const existingAns = new Set(state.answers.map((a) => a.sid));
      const limitEach = full ? 6 : 5;
      const pickWrong = (q, seed) => {
        const wrongs = [0, 1, 2, 3].filter((x) => x !== Number(q.answer));
        return wrongs[seed % wrongs.length];
      };
      TRIAL_STUDENTS.filter((s) => s.team === 'a').slice(0, limitEach).forEach((stu, si) => {
        if (existingAns.has(stu.sid)) return;
        const ansMap = {};
        qB.forEach((q, qi) => {
          const hit = accMatrixA[si][qi] === 1;
          ansMap[String(q.id)] = hit ? Number(q.answer) : pickWrong(q, si + qi);
        });
        state.answers.push({ sid: stu.sid, name: stu.name, team: 'a', answers: ansMap, submitted_at: new Date(Date.now() - (12 - si) * 28000).toISOString() });
      });
      TRIAL_STUDENTS.filter((s) => s.team === 'b').slice(0, limitEach).forEach((stu, si) => {
        if (existingAns.has(stu.sid)) return;
        const ansMap = {};
        qA.forEach((q, qi) => {
          const hit = accMatrixB[si][qi] === 1;
          // 对争议题 A（答案误标为 0，多数人实际选 1）让多数对手选 1
          if (q.disputed === 'fix') ansMap[String(q.id)] = si < 5 ? 1 : 0;
          else ansMap[String(q.id)] = hit ? Number(q.answer) : pickWrong(q, si === 0 ? 0 : (qi === 0 ? 0 : si + qi));
        });
        state.answers.push({ sid: stu.sid, name: stu.name, team: 'b', answers: ansMap, submitted_at: new Date(Date.now() - (10 - si) * 25000).toISOString() });
      });

      // 模拟 2 道被对手举报满 3 次挂起的争议题
      state.questions.forEach((q) => {
        if (q.disputed && q.review_state === 'auto' && q.flags.length === 0) {
          const opps = TRIAL_STUDENTS.filter((s) => s.team !== q.team).slice(0, 3);
          q.flags = opps.map((o, idx) => ({
            sid: o.sid,
            name: o.name,
            tag: q.disputed === 'fix' ? 'wrong_key' : 'ambiguous',
            reason: q.disputed === 'fix'
              ? (idx === 0 ? '标准答案明显标反了，教材强调先立后破应选 B' : 'B 项才是教材正确表述，建议更正答案')
              : (idx === 0 ? '四个选项表述都非常含糊，无法选出唯一正确答案' : '属于明显凑数题，建议判废剔除'),
            at: new Date(Date.now() - (5 - idx) * 40000).toISOString(),
          }));
          q.flag_count = q.flags.length;
          q.status = 'pending';
        }
      });

      // 模拟切屏监控样本（3 名同学，含 1 名在 answering 中“正在离页”）
      if (!state.focusLogs.length) {
        const t = Date.now();
        state.focusLogs = [
          { id: 1, sid: '20260107', name: '沈思源', team: 'b', reason: 'hidden', duration_sec: 16, left_at: new Date(t - 240000).toISOString(), back_at: new Date(t - 224000).toISOString() },
          { id: 2, sid: '20260107', name: '沈思源', team: 'b', reason: 'blur', duration_sec: 14, left_at: new Date(t - 150000).toISOString(), back_at: new Date(t - 136000).toISOString() },
          { id: 3, sid: '20260107', name: '沈思源', team: 'b', reason: 'hidden', duration_sec: 12, left_at: new Date(t - 70000).toISOString(), back_at: new Date(t - 58000).toISOString() },
          { id: 4, sid: '20260105', name: '赵景深', team: 'a', reason: 'hidden', duration_sec: 11, left_at: new Date(t - 180000).toISOString(), back_at: new Date(t - 169000).toISOString() },
          { id: 5, sid: '20260105', name: '赵景深', team: 'a', reason: 'blur', duration_sec: 8, left_at: new Date(t - 95000).toISOString(), back_at: new Date(t - 87000).toISOString() },
          { id: 6, sid: '20260112', name: '韩启明', team: 'b', reason: 'hidden', duration_sec: 0, left_at: new Date(t - 18000).toISOString(), back_at: null },
        ];
      }
    }

    function closeOpenFocus() {
      const now = nowIso();
      state.focusLogs.forEach((l) => {
        if (!l.back_at) {
          l.back_at = now;
          l.duration_sec = Math.max(1, Math.min(7200, Math.round((Date.now() - Date.parse(l.left_at)) / 1000)));
        }
      });
    }

    function seedVotes() {
      seedAnswersAndFocus(true);
      closeOpenFocus();
      state.questions.forEach((q) => {
        if (q.status !== 'pending' || q.votes.length > 0) return;
        if (q.disputed === 'void') {
          // 多数赞成判废（废 8 : 留 2）
          q.votes = TRIAL_STUDENTS.slice(0, 10).map((s, idx) => ({ sid: s.sid, team: s.team, vote: idx < 8 ? 'void' : 'keep' }));
        } else {
          // 存在分歧（废 6 : 留 4），方便老师演示「更正答案并保留」或「一票否决：保留有效」
          q.votes = TRIAL_STUDENTS.slice(0, 10).map((s, idx) => ({ sid: s.sid, team: s.team, vote: idx < 6 ? 'void' : 'keep' }));
        }
      });
    }

    function recalc() {
      const pts = state.pointsPerQ || 5;
      const actA = state.questions.filter((q) => q.team === 'a' && q.status === 'active');
      const actB = state.questions.filter((q) => q.team === 'b' && q.status === 'active');
      const qstats = {};
      state.questions.forEach((q) => {
        const dist = [0, 0, 0, 0];
        let right = 0; let answered = 0;
        state.answers.filter((a) => a.team !== q.team).forEach((a) => {
          const pick = a.answers && a.answers[String(q.id)];
          if (pick != null && /^[0-3]$/.test(String(pick))) {
            const p = Number(pick);
            dist[p] += 1;
            answered += 1;
            if (p === Number(q.answer)) right += 1;
          }
        });
        qstats[String(q.id)] = {
          answered, right, wrong: answered - right,
          accuracy: answered ? Math.round((right * 1000) / answered) / 10 : null,
          dist,
        };
      });
      state.answers.forEach((a) => {
        const opp = a.team === 'a' ? actB : actA;
        let correct = 0;
        opp.forEach((q) => { if (a.answers && Number(a.answers[String(q.id)]) === Number(q.answer)) correct += 1; });
        a.correct_count = correct;
        a.active_total = opp.length;
        a.raw_score = correct * pts;
        a.pct_score = opp.length ? Math.round((correct * 1000) / opp.length) / 10 : null;
      });
      const ansA = state.answers.filter((a) => a.team === 'a' && a.pct_score != null);
      const ansB = state.answers.filter((a) => a.team === 'b' && a.pct_score != null);
      const avg = (arr, fn) => (arr.length ? Math.round((arr.reduce((s, x) => s + fn(x), 0) * 10) / arr.length) / 10 : null);
      const avgPctA = avg(ansA, (x) => x.pct_score);
      const avgPctB = avg(ansB, (x) => x.pct_score);
      const winner = avgPctA == null || avgPctB == null ? 'none' : avgPctB < avgPctA ? 'a' : avgPctA < avgPctB ? 'b' : 'tie';
      const topAuthors = state.questions.filter((q) => q.status === 'active' && (qstats[String(q.id)]?.answered || 0) > 0)
        .map((q) => ({ id: q.id, author_sid: q.author_sid, author_name: q.author_name, team: q.team, chapter: q.chapter, stem: q.stem, ...qstats[String(q.id)] }))
        .sort((x, y) => y.wrong - x.wrong || (x.accuracy ?? 999) - (y.accuracy ?? 999) || y.answered - x.answered || x.id - y.id).slice(0, 5);
      const mvpAuthor = topAuthors[0] && topAuthors[0].wrong > 0 ? topAuthors[0] : null;
      const topSolvers = state.answers.filter((a) => a.pct_score != null)
        .map((a) => ({ sid: a.sid, name: a.name, team: a.team, pct: a.pct_score, raw: a.raw_score, correct: a.correct_count, total: a.active_total, submitted_at: a.submitted_at }))
        .sort((x, y) => y.pct - x.pct || x.submitted_at.localeCompare(y.submitted_at)).slice(0, 5);
      return {
        points_per_q: pts,
        active_a: actA.length,
        active_b: actB.length,
        pending_count: state.questions.filter((q) => q.status === 'pending').length,
        void_count: state.questions.filter((q) => q.status === 'void').length,
        submitted_a: ansA.length,
        submitted_b: ansB.length,
        avg_pct_a: avgPctA,
        avg_pct_b: avgPctB,
        avg_raw_a: avg(ansA, (x) => x.raw_score),
        avg_raw_b: avg(ansB, (x) => x.raw_score),
        max_raw_a: actB.length * pts,
        max_raw_b: actA.length * pts,
        winner,
        qstats,
        mvp_author: mvpAuthor,
        top_authors: topAuthors,
        top_solvers: topSolvers,
        recalc_at: nowIso(),
      };
    }

    function runTrialAward(customWinPts, customMvpPts) {
      const res = recalc();
      if (state.phase !== 'revealed') return { status: 'not_revealed', message: '请先揭晓结果后再发放修为' };
      const prev = state.awardLog || {};
      const winPts = Math.max(0, Math.min(200, Number(customWinPts != null ? customWinPts : (prev.win_pts != null ? prev.win_pts : 50))));
      const mvpPts = Math.max(0, Math.min(300, Number(customMvpPts != null ? customMvpPts : (prev.mvp_pts != null ? prev.mvp_pts : 100))));
      const acc = new Map();
      const addPts = (sid, name, pts, tag) => {
        if (!sid || !pts) return;
        const cur = acc.get(sid) || { sid, name: name || state.names[sid] || sid, points: 0, tags: [] };
        cur.points = Math.min(500, cur.points + pts);
        cur.tags.push(tag);
        acc.set(sid, cur);
      };
      if ((res.winner === 'a' || res.winner === 'b') && winPts > 0) {
        Object.entries(state.teams || {}).forEach(([sid, tm]) => {
          if (tm === res.winner) addPts(sid, state.names[sid], winPts, `攻防战胜方阵营（+${winPts}）`);
        });
      }
      if (mvpPts > 0 && res.mvp_author && res.mvp_author.author_sid && res.mvp_author.wrong > 0) {
        addPts(res.mvp_author.author_sid, res.mvp_author.author_name, mvpPts, `全场做错人数最多神题作者（错${res.mvp_author.wrong}人 · +${mvpPts}）`);
      }
      const items = Array.from(acc.values()).sort((x, y) => y.points - x.points || x.sid.localeCompare(y.sid))
        .map((it) => ({ sid: it.sid, name: it.name, points: it.points, reason: it.tags.join('＋') }));
      state.awardLog = {
        awarded_at: nowIso(),
        win_pts: winPts,
        mvp_pts: mvpPts,
        winner: res.winner,
        mvp_author: res.mvp_author,
        count: items.length,
        items,
      };
      return { status: 'ok', count: items.length, items, awarded_at: state.awardLog.awarded_at, award_log: state.awardLog };
    }

    function buildBoard() {
      const res = recalc();
      const ansActive = state.phase === 'answering' && !state.paused && !state.endedAt;
      const calcDur = (l) => (l.back_at ? (Number(l.duration_sec) || 0) : (ansActive ? Math.max(1, Math.min(7200, Math.round((Date.now() - Date.parse(l.left_at)) / 1000))) : (Number(l.duration_sec) || 0)));
      const members = state.grouped
        ? TRIAL_STUDENTS.map((s) => {
          const mq = state.questions.find((q) => q.author_sid === s.sid);
          const ma = state.answers.find((a) => a.sid === s.sid);
          const myLogs = state.focusLogs.filter((l) => l.sid === s.sid).map((l) => ({ ...l, duration_sec: calcDur(l) }));
          return {
            sid: s.sid, name: s.name, team: state.teams[s.sid] || s.team, online: true,
            question_id: mq ? mq.id : null, question_status: mq ? mq.status : null, question_flags: mq ? mq.flag_count : 0,
            answered: Boolean(ma), correct: ma ? ma.correct_count : null, active_total: ma ? ma.active_total : null,
            raw: ma ? ma.raw_score : null, pct: ma ? ma.pct_score : null, submitted_at: ma ? ma.submitted_at : null,
            switch_count: myLogs.length, away_seconds: myLogs.reduce((acc, l) => acc + l.duration_sec, 0),
            currently_away: ansActive && !ma && myLogs.some((l) => !l.back_at),
            last_switch_at: myLogs[0] ? myLogs[0].left_at : null, focus_logs: myLogs,
          };
        })
        : TRIAL_STUDENTS.map((s) => ({
          sid: s.sid, name: s.name, team: '', online: true, question_id: null, question_status: null, question_flags: 0,
          answered: false, correct: null, active_total: null, raw: null, pct: null, submitted_at: null,
          switch_count: 0, away_seconds: 0, currently_away: false, last_switch_at: null, focus_logs: [],
        }));
      const questions = state.questions.map((q) => {
        const vs = q.votes || [];
        return {
          ...q,
          votes: {
            void: vs.filter((v) => v.vote === 'void').length,
            keep: vs.filter((v) => v.vote === 'keep').length,
            void_a: vs.filter((v) => v.vote === 'void' && v.team === 'a').length,
            keep_a: vs.filter((v) => v.vote === 'keep' && v.team === 'a').length,
            void_b: vs.filter((v) => v.vote === 'void' && v.team === 'b').length,
            keep_b: vs.filter((v) => v.vote === 'keep' && v.team === 'b').length,
            total: vs.length,
          },
          stats: res.qstats[String(q.id)] || { answered: 0, right: 0, wrong: 0, accuracy: null, dist: [0, 0, 0, 0] },
        };
      });
      const focusSummary = {
        total_switches: state.focusLogs.length,
        switched_students: new Set(state.focusLogs.map((l) => l.sid)).size,
        away_now_count: ansActive ? new Set(state.focusLogs.filter((l) => !l.back_at).map((l) => l.sid)).size : 0,
        total_away_sec: state.focusLogs.reduce((acc, l) => acc + calcDur(l), 0),
      };
      return {
        status: 'ok', trial: true, classroom: state.roomId, room_name: state.roomName, course: (config && config.course) || 'xjp-economy',
        chapter: 'qb01', is_current: true, entry_open: state.entryOpen, submissions_open: !state.endedAt, deadline: null,
        phase: state.phase, paused: state.paused, ended_at: state.endedAt,
        points_per_q: state.pointsPerQ, flag_threshold: state.flagThreshold,
        topic_note: state.topicNote, allowed_chapters: state.allowedChapters,
        stage_ends_at: state.stageEndsAt, timer_paused_rem: state.timerPausedRem,
        stage_plan: { ...state.stagePlan }, server_now: nowIso(),
        counts: { joined_room: TRIAL_STUDENTS.length, joined_today: TRIAL_STUDENTS.length, online_now: TRIAL_STUDENTS.length, roster: TRIAL_STUDENTS.length },
        focus_summary: focusSummary, members, questions, result: res, award_log: state.awardLog,
      };
    }

    state = freshTrial();

    return {
      isTrial: true,
      reset() { state = freshTrial(); return buildBoard(); },
      getEntryOpen() { return state.entryOpen; },
      advanceSimData() {
        if (!state.entryOpen) { state.entryOpen = true; return '已开放试讲入口，12 名模拟学生全部在线候场。'; }
        if (state.phase === 'lobby') { ensureGrouped(); return '已完成 12 名模拟学生随机均分（青岚 6 人 vs 赤霞 6 人）。'; }
        if (state.phase === 'authoring') { seedQuestions(6); return '已模拟全班 12 / 12 道选择题全部提交完成！'; }
        if (state.phase === 'answering') { seedAnswersAndFocus(true); return '已模拟全班 12 / 12 人交卷完毕，并生成 3 人切屏监控与 2 道被举报争议题！'; }
        if (state.phase === 'voting') { seedVotes(); return '已模拟全班同学完成争议题投票，请老师确认裁决或行使一票否决权！'; }
        return '当前已处于揭晓复盘阶段，可自由翻阅数据可视化大屏与逐题错题复盘。';
      },
      async session() { return { anonymous: false, user: { email: 'trial@smart-course.cn' } }; },
      async fetchAll() { return [{ id: state.roomId, name: state.roomName, chapter: 'qb01', is_current: true, entry_open: state.entryOpen }]; },
      async rpc(name, params = {}) {
        if (name === 'ck_set_entry') {
          state.entryOpen = Boolean(params.p_open);
          return { status: 'ok', entry_open: state.entryOpen };
        }
        if (name === 'ck_qb_teacher_board') return buildBoard();
        if (name === 'ck_qb_group') {
          ensureGrouped();
          return { status: 'ok', team_a: 6, team_b: 6, count: 12 };
        }
        if (name === 'ck_qb_stage') {
          const nextPhase = String(params.p_phase || state.phase);
          const cfg = params.p_config || {};
          const gact = String(cfg.game_action || '').toLowerCase();
          const tact = String(cfg.timer_action || '').toLowerCase();

          if (gact === 'pause') {
            if (!state.paused) {
              if (state.stageEndsAt) state.timerPausedRem = Math.max(0, Math.ceil((Date.parse(state.stageEndsAt) - Date.now()) / 1000));
              state.stageEndsAt = null;
              state.paused = true;
            }
            closeOpenFocus();
          } else if (gact === 'resume') {
            state.paused = false;
            state.endedAt = null;
            if (state.timerPausedRem != null && state.timerPausedRem > 0) {
              state.stageEndsAt = new Date(Date.now() + state.timerPausedRem * 1000).toISOString();
            }
            state.timerPausedRem = null;
          } else if (gact === 'end') {
            state.endedAt = nowIso();
            state.paused = false;
            state.stageEndsAt = null;
            state.timerPausedRem = null;
            closeOpenFocus();
          } else if (gact === 'reopen') {
            state.endedAt = null;
            state.paused = false;
          } else if (tact === 'pause') {
            const rem = state.stageEndsAt
              ? Math.max(0, Math.ceil((Date.parse(state.stageEndsAt) - Date.now()) / 1000))
              : (state.timerPausedRem != null ? state.timerPausedRem : Math.max(0, Number(cfg.remaining_sec) || 0));
            state.timerPausedRem = rem;
            state.stageEndsAt = null;
          } else if (tact === 'resume') {
            const rem = Number(cfg.remaining_sec) > 0 ? Number(cfg.remaining_sec)
              : (state.timerPausedRem > 0 ? state.timerPausedRem : (state.stagePlan[state.phase] || 10) * 60);
            state.stageEndsAt = new Date(Date.now() + rem * 1000).toISOString();
            state.timerPausedRem = null;
            state.paused = false;
          } else if (cfg.clear_timer) {
            if (state.stageEndsAt) state.timerPausedRem = Math.max(0, Math.ceil((Date.parse(state.stageEndsAt) - Date.now()) / 1000));
            state.stageEndsAt = null;
          } else if (cfg.extend_minutes != null) {
            const ext = Number(cfg.extend_minutes) || 0;
            if (state.timerPausedRem != null && !state.stageEndsAt) {
              state.timerPausedRem = Math.max(0, Math.min(7200, state.timerPausedRem + ext * 60));
            } else {
              const baseMs = Math.max(state.stageEndsAt ? Date.parse(state.stageEndsAt) : Date.now(), Date.now());
              state.stageEndsAt = new Date(baseMs + ext * 60000).toISOString();
            }
          } else if (cfg.timer_minutes != null) {
            const mins = Math.max(0, Math.min(120, Number(cfg.timer_minutes) || 0));
            state.stageEndsAt = mins > 0 ? new Date(Date.now() + mins * 60000).toISOString() : null;
            state.timerPausedRem = null;
          } else if (nextPhase !== state.phase) {
            if (nextPhase === 'revealed') {
              const pend = state.questions.filter((q) => q.status === 'pending').length;
              if (pend > 0) return { status: 'pending_review', pending_count: pend, message: `还有 ${pend} 道争议题尚未审核裁决！请先完成废题投票与老师确认。` };
            }
            if (nextPhase === 'authoring') seedQuestions(5);
            else if (nextPhase === 'answering') seedAnswersAndFocus(false);
            else if (nextPhase === 'voting') seedVotes();
            state.phase = nextPhase;
            state.paused = false;
            state.endedAt = null;
            const mins = Number(state.stagePlan[nextPhase]) || 0;
            state.stageEndsAt = mins > 0 ? new Date(Date.now() + mins * 60000).toISOString() : null;
            state.timerPausedRem = null;
            if (nextPhase === 'revealed') runTrialAward(null, null);
          }
          return { status: 'ok', phase: state.phase, paused: state.paused, ended_at: state.endedAt, stage_ends_at: state.stageEndsAt, timer_paused_rem: state.timerPausedRem, award_log: state.awardLog };
        }
        if (name === 'ck_qb_award') {
          return runTrialAward(params.p_win_pts, params.p_mvp_pts);
        }
        if (name === 'ck_qb_review') {
          const q = state.questions.find((x) => Number(x.id) === Number(params.p_question_id));
          if (!q) return { status: 'not_found' };
          const act = String(params.p_action || '');
          const note = String(params.p_note || '').trim();
          const vn = (q.votes || []).filter((v) => v.vote === 'void').length;
          const kn = (q.votes || []).filter((v) => v.vote === 'keep').length;
          if (act === 'approve') {
            q.status = 'active'; q.review_state = 'approved';
            q.ruling_source = vn > kn ? 'veto_keep' : (kn > 0 ? 'vote_keep' : 'teacher_keep');
            q.review_note = note || (vn > kn ? '老师行使一票否决权：经核验教材依据充分，保留为有效题。' : '老师已确认有效。');
          } else if (act === 'void') {
            q.status = 'void'; q.review_state = 'voided';
            q.ruling_source = kn > vn ? 'veto_void' : (vn > 0 ? 'vote_void' : 'teacher_void');
            q.review_note = note || '经全班投票与老师确认，判为废题剔除不计分。';
          } else if (act === 'fix_answer') {
            if (params.p_fix && params.p_fix.answer != null) q.answer = Number(params.p_fix.answer);
            q.status = 'active'; q.review_state = 'approved'; q.ruling_source = 'fix_answer';
            q.review_note = note || `已更正标准答案为 ${LETTERS[q.answer] || 'B'} 项并自动重算全班得分。`;
          } else if (act === 'to_vote') {
            q.status = 'pending'; q.review_state = 'auto'; q.ruling_source = '';
          } else if (act === 'return') {
            q.status = 'returned'; q.review_state = 'returned'; q.review_note = note;
          }
          if (state.phase === 'revealed') runTrialAward(null, null);
          return { status: 'ok', question_id: q.id, action: act };
        }
        return { status: 'ok' };
      },
    };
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
      authorPane: 'edit',
      ansIdx: 0,
      ansOverview: false,
      voteIdx: 0,
      revTab: 'overview',
      reviewFilter: 'all',
      rulePreset: 'asym',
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
    const demoCtrl = createDemoController(document.body, { studentMode: true });

    const syncLiveCounts = (d) => {
      syncClock(d.server_now);
      const c = d.counts || {};
      const ph = d.phase || 'lobby';
      const aStat = ph === 'authoring' ? `铸题 ${c.q_a || 0}/${c.team_a || 0}`
        : ph === 'answering' || ph === 'voting' ? `封阵 ${c.sub_a || 0}/${c.team_a || 0}`
          : ph === 'revealed' && d.summary ? `${fmtNum(d.summary.avg_pct_a, ' 分')}` : `${c.team_a || 0} 人`;
      const bStat = ph === 'authoring' ? `铸题 ${c.q_b || 0}/${c.team_b || 0}`
        : ph === 'answering' || ph === 'voting' ? `封阵 ${c.sub_b || 0}/${c.team_b || 0}`
          : ph === 'revealed' && d.summary ? `${fmtNum(d.summary.avg_pct_b, ' 分')}` : `${c.team_b || 0} 人`;
      host.querySelectorAll('[data-qb-live-a]').forEach((el) => { el.textContent = aStat; });
      host.querySelectorAll('[data-qb-live-b]').forEach((el) => { el.textContent = bStat; });
      host.querySelectorAll('[data-qb-live-joined]').forEach((el) => { el.textContent = String(c.joined || 0); });
      host.querySelectorAll('[data-qb-live-qa]').forEach((el) => { el.textContent = `${c.q_a || 0} / ${c.team_a || 0}`; });
      host.querySelectorAll('[data-qb-live-qb]').forEach((el) => { el.textContent = `${c.q_b || 0} / ${c.team_b || 0}`; });
      host.querySelectorAll('[data-qb-live-sa]').forEach((el) => { el.textContent = `${c.sub_a || 0} / ${c.team_a || 0}`; });
      host.querySelectorAll('[data-qb-live-sb]').forEach((el) => { el.textContent = `${c.sub_b || 0} / ${c.team_b || 0}`; });
      host.querySelectorAll('[data-qb-timer]').forEach((el) => {
        const prefix = el.getAttribute('data-qb-tprefix') || '';
        const info = formatCountdown(d.stage_ends_at, d.timer_paused_rem);
        const txtEl = el.querySelector('[data-qb-timer-txt]') || el;
        el.classList.remove('is-warn', 'is-urgent', 'is-over', 'is-paused');
        if (!info) {
          el.setAttribute('data-qb-timer', '');
          txtEl.textContent = prefix ? `${prefix} 未计时` : '未计时';
          el.style.opacity = '.7';
        } else if (info.paused) {
          el.setAttribute('data-qb-timer', '');
          el.setAttribute('data-qb-paused-rem', String(info.sec));
          txtEl.textContent = prefix ? `${prefix} ${info.text}` : info.text;
          el.style.opacity = '';
          el.classList.add('is-paused');
        } else {
          el.setAttribute('data-qb-timer', d.stage_ends_at || '');
          el.removeAttribute('data-qb-paused-rem');
          txtEl.textContent = prefix ? `${prefix} ${info.text}` : info.text;
          el.style.opacity = '';
          if (info.cls) el.classList.add(info.cls);
        }
      });
    };

    const stateSignature = (d) => {
      const oppSig = (d.opp_questions || []).map((q) => `${q.id}:${q.is_pending ? 1 : 0}:${q.my_flag ? q.my_flag.tag : ''}`).join(',');
      const voteSig = (d.vote_questions || []).map((q) => `${q.id}:${q.status}:${q.ruling_source || ''}:${q.my_vote || ''}:${(q.votes && q.votes.void) || 0}/${(q.votes && q.votes.keep) || 0}`).join(',');
      const mq = d.my_question ? `${d.my_question.id}:${d.my_question.status}:${d.my_question.review_note || ''}` : 'none';
      const ms = d.my_submission && d.my_submission.submitted ? 'sub' : 'open';
      const awSig = d.my_award ? `${d.my_award.points}:${d.my_award.awarded_at || ''}` : '';
      return [
        d.phase, d.paused ? 1 : 0, d.ended_at || '', d.timer_paused_rem ?? '', d.stage_ends_at ? 1 : 0,
        d.team || '', mq, ms, oppSig, voteSig, (d.summary && d.summary.recalc_at) || '', awSig, d.topic_note || '', JSON.stringify(d.allowed_chapters || []),
      ].join('|');
    };

    // 互攻答题阶段切屏／离页监控器（线上考试防作弊试运行：严格仅在 answering 且未交卷、未暂停、未结束、非预览态启用）
    let awaySince = 0;
    let awayReason = '';
    let blurDebounce = 0;
    const isFocusMonitoring = () => Boolean(
      st.data && !st.data.preview && !st.data.paused && !st.data.ended_at && st.data.phase === 'answering'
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
      const isPaused = Boolean(d.paused);
      const isEnded = Boolean(d.ended_at);
      const isLocked = isPaused || isEnded;
      if (isLocked) { awaySince = 0; awayReason = ''; }
      const headerHtml = cityArenaHeroHtml({ ...d, courseTitle: config.courseTitle || '习近平经济思想概论' });

      const gameStateBanner = isEnded
        ? `<div class="qb-game-toast is-ended" data-qb-ended-banner><span class="qb-toast-txt">${QB_SVG.stop} <b>本局已收官</b>（${esc(fmtTime(d.ended_at))}）· 封阵停止提交，战报与图表可自由翻阅</span><button type="button" class="qb-btn is-sm" data-qb-demo-open="4">${QB_SVG.spark} 玩法回顾</button></div>`
        : isPaused
          ? `<div class="qb-game-toast is-paused" data-qb-pause-banner><span class="qb-toast-txt">${QB_SVG.pause} <b>老师已暂停战局</b>${d.timer_paused_rem != null ? `（冻结剩余 <b>${fmtSecMMSS(d.timer_paused_rem)}</b>）` : ''} · 草稿已安全封存于本机，恢复后立即续战</span><button type="button" class="qb-btn is-sm is-gold" data-qb-demo-open="${d.phase === 'authoring' ? 1 : d.phase === 'answering' ? 2 : 0}">${QB_SVG.spark} 看玩法</button></div>`
          : '';
      const previewBanner = d.preview
        ? `<div class="qb-game-toast is-preview"><span class="qb-toast-txt">${QB_SVG.eye} <b>教师预览态</b> · 同步当前战局，提交动作不记入真实成绩</span></div>` : '';
      const scopeShort = summarizeChapters(d.allowed_chapters, chapters);

      let bodyHtml = '';
      if (d.phase === 'lobby') {
        const myMeta = TEAM_META[d.team];
        bodyHtml = `<section class="qb-lobby-stage">
          <div class="qb-lobby-medallion ${d.team ? `is-${d.team}` : ''}">
            ${d.team ? crestImgHtml(d.team, 76, 'is-lobby-crest') : '<span class="qb-lobby-wait-orb">演</span>'}
          </div>
          <p class="qb-kicker">MATCHMAKING CAMP · 演武集结</p>
          <h2 class="qb-lobby-title">${myMeta ? `已入阵 · ${esc(myMeta.castle)}（${esc(myMeta.short)}）` : '已入演武场 · 等候随机分阵'}</h2>
          <div class="qb-lobby-pills">
            <span>同袍在线 <b data-qb-live-joined>${c.joined || 0}</b> 人</span>
            ${d.team ? `<span class="is-a">青岚 ${c.team_a || 0} 人</span><span class="is-b">赤霞 ${c.team_b || 0} 人</span>` : '<span>迟到自动补入人少一阵</span>'}
            <span>范围：${esc(scopeShort)}</span>
          </div>
          ${d.topic_note ? `<p class="qb-lobby-note">${esc(d.topic_note)}</p>` : `<p class="qb-lobby-note">每人借助 AI 铸造 1 道选择题攻打敌阵；把对手答题均分压得更低的一方获胜！</p>`}
          <div class="qb-lobby-actions">
            <button type="button" class="qb-btn is-gold" data-qb-demo-open="0">${QB_SVG.spark} 3 分钟互动玩法向导</button>
            <button type="button" class="qb-btn" data-qb-rules-open>${QB_SVG.scale} 反向压分天平图解</button>
            <button type="button" class="qb-btn" data-qb-refresh title="立即同步最新分组状态">↻ 同步</button>
          </div>
        </section>`;
      } else if (d.phase === 'authoring') {
        const savedQ = d.my_question;
        const draft = savedQ || loadLS(st.draftKey, { chapter: '', stem: '', options: ['', '', '', ''], answer: 0, explain: '', ai_note: '' });
        const opts = Array.isArray(draft.options) && draft.options.length === 4 ? draft.options : ['', '', '', ''];
        const ansIdx = Number.isInteger(Number(draft.answer)) ? Number(draft.answer) : 0;
        const retAlert = savedQ && savedQ.status === 'returned'
          ? `<div class="qb-game-toast is-paused" style="margin-bottom:12px;"><span class="qb-toast-txt">${QB_SVG.alert} <b>老师退回重铸：</b>${esc(savedQ.review_note || '请优化题干、选项或解析后重新入库')}</span></div>` : '';
        const voidAlert = savedQ && savedQ.status === 'void'
          ? `<div class="qb-game-toast is-ended" style="margin-bottom:12px;"><span class="qb-toast-txt"><b>本题已判废：</b>${esc(savedQ.review_note || '')}</span></div>` : '';

        bodyHtml = `
          ${retAlert}${voidAlert}
          <div class="qb-forge-tabs" role="tablist">
            <button type="button" class="qb-forge-tab${st.authorPane !== 'preview' ? ' is-on' : ''}" data-qb-author-pane="edit">${QB_SVG.pen} 铸造神题卡牌</button>
            <button type="button" class="qb-forge-tab${st.authorPane === 'preview' ? ' is-on' : ''}" data-qb-author-pane="preview">${QB_SVG.eye} 敌方视角卡牌预览</button>
          </div>
          <div class="qb-author-grid is-forge-layout" data-qb-pane-mode="${esc(st.authorPane)}">
            <form class="qb-card qb-forge-desk" data-qb-author-form novalidate>
              <div class="qb-forge-head">
                <div class="qb-forge-title">
                  <span class="qb-forge-badge">铸题工坊 · ${d.points_per_q || 5} 分/题</span>
                  ${savedQ && savedQ.status === 'active'
                    ? '<span class="qb-chip is-ok">✓ 已加密入库（破阵前可改）</span>'
                    : '<span class="qb-chip is-warn">待铸成入库</span>'}
                </div>
                <button type="button" class="qb-btn is-sm is-gold" data-qb-demo-open="1">${QB_SVG.spark} 神题范例</button>
              </div>
              ${d.topic_note ? `<div class="qb-forge-note">${esc(d.topic_note)}</div>` : ''}
              <div class="qb-field">
                <label class="qb-lbl" for="qb-chap"><span>章节领域</span><small class="is-ok">${esc(scopeShort)}</small></label>
                <select id="qb-chap" name="chapter" class="qb-select" required>${chapterOptionsHtml(chapters, draft.chapter || '', d.allowed_chapters)}</select>
              </div>
              <div class="qb-field">
                <label class="qb-lbl" for="qb-stem"><span>情景题干</span><small data-qb-stem-len>${nonSpaceLen(draft.stem)} 字（10—800）</small></label>
                <textarea id="qb-stem" name="stem" class="qb-textarea" rows="3" maxlength="800" data-qb-autogrow placeholder="结合具体经济情景或政策辨析设问，避开 AI 一眼能搜到的纯定义背诵……">${esc(draft.stem || '')}</textarea>
              </div>
              <div class="qb-field">
                <label class="qb-lbl"><span>四枚选项（点击左侧字母圆章设为标准答案）</span><small>四项互斥不留空</small></label>
                <div class="qb-opt-edit-list is-medal-list">${LETTERS.map((L, idx) => `
                  <div class="qb-opt-edit is-medal-row${ansIdx === idx ? ' is-key' : ''}" data-qb-opt-row="${idx}">
                    <label class="qb-medal-pick" title="点击将 ${L} 设为标准答案">
                      <input type="radio" name="answer" value="${idx}"${ansIdx === idx ? ' checked' : ''}>
                      <b class="qb-medal-orb">${L}</b>
                      <em class="qb-medal-tag">${ansIdx === idx ? '答案' : '设为答案'}</em>
                    </label>
                    <textarea class="qb-input qb-opt-textarea" name="opt_${idx}" rows="2" maxlength="260" data-qb-autogrow placeholder="输入选项 ${L}（可设高频词强干扰项诱使 AI 翻车）……">${esc(opts[idx] || '')}</textarea>
                  </div>`).join('')}
                </div>
              </div>
              <div class="qb-field">
                <label class="qb-lbl" for="qb-exp"><span>护题解析（防被举报判废）</span><small data-qb-exp-len class="${nonSpaceLen(draft.explain) >= 20 ? 'is-ok' : ''}">${nonSpaceLen(draft.explain)} / 20+ 字</small></label>
                <textarea id="qb-exp" name="explain" class="qb-textarea" rows="3" maxlength="1200" data-qb-autogrow placeholder="写清教材依据与干扰项错因（≥20 字），对手质疑时老师凭此核准你的题有效……">${esc(draft.explain || '')}</textarea>
              </div>
              <details class="qb-ai-fold"${draft.ai_note ? ' open' : ''}>
                <summary>${QB_SVG.spark} <span>附加「AI 翻车实录」笔记（选填 · 复盘有机会登大屏）</span></summary>
                <div style="padding-top:8px;">
                  <textarea id="qb-ai" name="ai_note" class="qb-textarea" rows="2" maxlength="600" data-qb-autogrow placeholder="记录你用 DeepSeek / 豆包实测时 AI 选错了哪项、踩了什么陷阱……">${esc(draft.ai_note || '')}</textarea>
                </div>
              </details>
              <p data-qb-author-msg role="status" style="margin:10px 0;font-size:13.5px;font-weight:700;color:var(--qb-a);min-height:1.2em;"></p>
              <div class="qb-forge-foot">
                <button type="submit" class="qb-btn is-primary qb-forge-submit" data-qb-author-submit${isLocked ? ' disabled' : ''}>${isEnded ? '本局已收官' : isPaused ? '暂停中（草稿已存）' : (savedQ ? '✦ 更新神题卡牌' : '✦ 铸成神题并入库')}</button>
                <span class="qb-forge-autosave">本机实时自动存档</span>
              </div>
            </form>
            <aside class="qb-preview-box qb-card-showcase">
              <div class="qb-battle-card-preview">
                <div class="qb-bcard-frame">
                  <div class="qb-bcard-top">
                    <span class="qb-bcard-rarity">敌方抽卡视角</span>
                    <span class="qb-bcard-fog">${QB_SVG.lock} 答案与姓名迷雾隐藏</span>
                  </div>
                  <div data-qb-preview></div>
                </div>
                <div class="qb-mini-secrets">
                  <span><b>微差辨析</b> 相近概念入情景</span>
                  <span><b>因果倒置</b> 高频套话做诱饵</span>
                  <span><b>解析扎实</b> 稳过废题裁决关</span>
                </div>
              </div>
            </aside>
          </div>`;
      } else if (d.phase === 'answering') {
        const opp = oppTeam(d.team);
        const oppQs = d.opp_questions || [];
        const submitted = Boolean(d.my_submission && d.my_submission.submitted);
        const doneCount = oppQs.filter((q) => st.localAnswers[String(q.id)] != null).length;

        if (submitted) {
          const totA = Number(c.team_a) || 0;
          const totB = Number(c.team_b) || 0;
          const pA = totA ? Math.min(100, Math.round(((c.sub_a || 0) * 100) / totA)) : 0;
          const pB = totB ? Math.min(100, Math.round(((c.sub_b || 0) * 100) / totB)) : 0;
          bodyHtml = `
            <section class="qb-sealed-stage">
              <div class="qb-sealed-crest">${QB_SVG.check}</div>
              <p class="qb-kicker">SEALED & LOCKED · 破阵答卷已封存</p>
              <h2>已成功封阵交卷！（共 ${oppQs.length} 题）</h2>
              <p class="qb-sealed-sub">提交于 ${esc(fmtTime(d.my_submission.submitted_at))} · 待全员封阵并完成争议题裁决后即刻开榜揭晓</p>
              <div class="qb-sealed-meters">
                <div class="qb-smeter is-a">
                  <div><span>青岚堡封阵</span><b data-qb-live-sa>${c.sub_a || 0} / ${totA}</b></div>
                  <div class="qb-hp-track"><i class="qb-hp-remain" style="width:${pA}%"></i></div>
                </div>
                <div class="qb-smeter is-b">
                  <div><span>赤霞关封阵</span><b data-qb-live-sb>${c.sub_b || 0} / ${totB}</b></div>
                  <div class="qb-hp-track"><i class="qb-hp-remain" style="width:${pB}%"></i></div>
                </div>
              </div>
              <div class="qb-receipt-chips">
                ${oppQs.map((q, i) => {
                  const chosenCanonical = d.my_submission.answers ? d.my_submission.answers[String(q.id)] : null;
                  const dispIdx = Array.isArray(q.opt_order) ? q.opt_order.indexOf(Number(chosenCanonical)) : -1;
                  return `<span class="qb-receipt-pill" title="${esc(q.stem)}"><b>#${i + 1}</b> 选 ${dispIdx >= 0 ? LETTERS[dispIdx] : '—'}${q.is_pending ? ' · 复核中' : ''}</span>`;
                }).join('')}
              </div>
              <button type="button" class="qb-btn is-sm" data-qb-refresh>↻ 刷新战况</button>
            </section>`;
        } else if (!oppQs.length) {
          bodyHtml = `<section class="qb-lobby-stage"><h2>敌阵尚无有效题目</h2><p class="qb-lobby-note">请稍候老师调度。</p></section>`;
        } else {
          st.ansIdx = Math.max(0, Math.min(oppQs.length - 1, st.ansIdx));
          const renderBattleCard = (q, i) => {
            const picked = st.localAnswers[String(q.id)];
            const flagged = Boolean(q.my_flag);
            return `<article class="qb-duel-card${q.is_pending ? ' is-pending' : ''}" data-qb-q="${q.id}">
              <div class="qb-duel-card-top">
                <div class="qb-q-meta">
                  <span class="qb-duel-idx">敌阵卡牌 ${i + 1} / ${oppQs.length}</span>
                  <span class="qb-chip">${esc(q.chapter || '本课内容')}</span>
                  ${q.is_pending ? '<span class="qb-chip is-warn">复核队列中·照常作答</span>' : ''}
                </div>
                <button type="button" class="qb-flag-pill ${flagged ? 'is-on' : ''}" data-qb-flag-open="${q.id}"${isLocked ? ' disabled' : ''}>
                  ${QB_SVG.flag}<span>${flagged ? '已存疑举报' : '存疑举报'}</span>
                </button>
              </div>
              <p class="qb-duel-stem">${esc(q.stem)}</p>
              <div class="qb-duel-options">${(q.options || []).map((optText, dispIdx) => {
                const canonical = Array.isArray(q.opt_order) ? Number(q.opt_order[dispIdx]) : dispIdx;
                const on = picked != null && Number(picked) === canonical;
                return `<button type="button" class="qb-choice qb-duel-opt${on ? ' is-picked' : ''}" data-qb-pick="${q.id}:${canonical}" aria-pressed="${on}"${isLocked ? ' disabled' : ''}>
                  <span class="qb-choice-letter">${LETTERS[dispIdx]}</span><span class="qb-duel-opt-txt">${esc(optText)}</span>
                </button>`;
              }).join('')}</div>
              ${!st.ansOverview ? `<div class="qb-duel-card-nav">
                <button type="button" class="qb-btn is-sm" data-qb-ans-step="-1"${i <= 0 ? ' disabled' : ''}>← 上一卡</button>
                <span class="qb-duel-hint">可用 AI 辅助研判 · 离页自动计入防作弊试点</span>
                <button type="button" class="qb-btn is-sm" data-qb-ans-step="1"${i >= oppQs.length - 1 ? ' disabled' : ''}>下一卡 →</button>
              </div>` : ''}
            </article>`;
          };

          const progressPct = oppQs.length ? Math.round((doneCount * 100) / oppQs.length) : 0;
          const allDone = doneCount >= oppQs.length;
          bodyHtml = `
            <div class="qb-deck-bar">
              <div class="qb-deck-Left">
                <span class="qb-deck-attack-tag">破阵目标：${esc(TEAM_META[opp] ? TEAM_META[opp].castle : '敌方')}题库</span>
                <div class="qb-rune-strip" role="tablist" aria-label="题号切换">
                  ${oppQs.map((q, i) => {
                    const isDone = st.localAnswers[String(q.id)] != null;
                    const isCur = !st.ansOverview && i === st.ansIdx;
                    const isFlg = Boolean(q.my_flag);
                    return `<button type="button" class="qb-rune${isCur ? ' is-cur' : ''}${isDone ? ' is-done' : ''}${isFlg ? ' is-flag' : ''}" data-qb-ans-jump="${i}" title="第 ${i + 1} 题">${i + 1}</button>`;
                  }).join('')}
                </div>
              </div>
              <div class="qb-deck-tools">
                <button type="button" class="qb-btn is-sm" data-qb-ans-mode>${st.ansOverview ? '单卡破阵模式' : `全卷速览 (${oppQs.length})`}</button>
              </div>
            </div>
            ${st.ansOverview
              ? `<div class="qb-q-list">${oppQs.map((q, i) => renderBattleCard(q, i)).join('')}</div>`
              : renderBattleCard(oppQs[st.ansIdx], st.ansIdx)}
            <div class="qb-submit-bar is-game-dock">
              <div class="qb-dock-prog">
                <div class="qb-dock-prog-top">
                  <b data-qb-ans-prog>已破 ${doneCount} / ${oppQs.length} 阵</b>
                  ${!isEnded && (d.stage_ends_at || d.timer_paused_rem != null) ? timerBadgeHtml(d.stage_ends_at, '', 'is-compact', d.timer_paused_rem) : ''}
                </div>
                <div class="qb-dock-track"><i data-qb-ans-bar style="width:${progressPct}%"></i></div>
              </div>
              <button type="button" class="qb-btn ${allDone && !isLocked ? 'is-gold' : 'is-primary'} qb-dock-submit" data-qb-submit-ans${isLocked ? ' disabled' : ''}>
                ${isEnded ? '本局已收官' : isPaused ? '暂停封锁中' : allDone ? '✦ 全阵已破 · 立即封阵交卷' : '确认交卷（锁定）'}
              </button>
            </div>`;
        }
      } else if (d.phase === 'voting') {
        const vqs = d.vote_questions || [];
        const openVqs = vqs.filter((q) => q.status === 'pending');
        if (!vqs.length) {
          bodyHtml = `<section class="qb-lobby-stage">
            <div class="qb-sealed-crest">${QB_SVG.scale}</div>
            <h2>本局零争议题 · 静候天平开榜</h2>
            <p class="qb-lobby-note">全部卡牌均合规有效，老师点击揭晓后本页将自动切换至胜负战报！</p>
          </section>`;
        } else {
          st.voteIdx = Math.max(0, Math.min(vqs.length - 1, st.voteIdx));
          const q = vqs[st.voteIdx];
          const isOpen = q.status === 'pending';
          const mv = q.my_vote || '';
          const reasons = Array.isArray(q.flag_reasons) ? q.flag_reasons : [];
          bodyHtml = `
            <div class="qb-deck-bar">
              <div class="qb-deck-Left">
                <span class="qb-deck-attack-tag">${QB_SVG.scale} 废题裁决席（待裁 ${openVqs.length} 题 · 匿名评审）</span>
                ${vqs.length > 1 ? `<div class="qb-rune-strip">${vqs.map((vq, idx) => `<button type="button" class="qb-rune${idx === st.voteIdx ? ' is-cur' : ''}${vq.my_vote ? ' is-done' : ''}" data-qb-vote-jump="${idx}">#${idx + 1}</button>`).join('')}</div>` : ''}
              </div>
              <button type="button" class="qb-btn is-sm" data-qb-refresh>↻ 同步票数</button>
            </div>
            <article class="qb-duel-card qb-vote-card${isOpen ? ' is-pending' : q.status === 'void' ? ' is-void' : ''}" data-qb-vq="${q.id}">
              <div class="qb-duel-card-top">
                <div class="qb-q-meta">
                  <span class="qb-duel-idx">争议卡牌 #${st.voteIdx + 1} / ${vqs.length}</span>
                  <span class="qb-chip">${esc(q.chapter || '本课内容')}</span>
                  <span class="qb-chip is-bad">${QB_SVG.flag} ${q.flag_count || 0} 人举报</span>
                  ${isOpen ? `<span class="qb-chip is-warn">全班投票中</span>` : rulingBadgeHtml(q.ruling_source) || `<span class="qb-chip ${(STATUS_META[q.status] || {}).cls || ''}">${esc((STATUS_META[q.status] || {}).label || q.status)}</span>`}
                </div>
                <span style="font-size:12px;color:var(--qb-muted);">老师拥有一票否决权</span>
              </div>
              <p class="qb-duel-stem">${esc(q.stem)}</p>
              <div class="qb-duel-options">${(q.options || []).map((opt, oi) => `
                <div class="qb-choice qb-duel-opt${Number(q.answer) === oi ? ' is-right' : ''}" style="cursor:default;">
                  <span class="qb-choice-letter">${LETTERS[oi]}</span>
                  <span class="qb-duel-opt-txt">${esc(opt)}${Number(q.answer) === oi ? ' <span class="qb-chip is-ok">作者设定答案</span>' : ''}</span>
                </div>`).join('')}
              </div>
              <div class="qb-tribunal-notes">
                <div class="qb-explain-box"><p><b>作者护题解析：</b>${esc(q.explain)}</p>${q.review_note && !isOpen ? `<p style="color:var(--qb-warn);"><b>师裁结果：</b>${esc(q.review_note)}</p>` : ''}</div>
                ${reasons.length ? `<div class="qb-flags-box"><b>${QB_SVG.flag} 质疑理由：</b>${reasons.slice(0, 3).map((r) => `[${esc(FLAG_LABEL[r.tag] || r.tag)}]${r.reason ? ` ${esc(r.reason)}` : ''}`).join('； ')}</div>` : ''}
              </div>
              ${voteTugHtml(q.votes, false)}
              ${isOpen ? `<div class="qb-vote-acts">
                <button type="button" class="qb-btn qb-vote-btn is-void${mv === 'void' ? ' is-picked' : ''}" data-qb-vote="${q.id}:void"${isLocked ? ' disabled' : ''}>${mv === 'void' ? '✓ 已投：判为废题（剔除）' : '✕ 判为废题（剔除不计分）'}</button>
                <button type="button" class="qb-btn qb-vote-btn is-keep${mv === 'keep' ? ' is-picked' : ''}" data-qb-vote="${q.id}:keep"${isLocked ? ' disabled' : ''}>${mv === 'keep' ? '✓ 已投：保留有效（计分）' : '✓ 保留有效（计入均分）'}</button>
              </div>` : `<div class="qb-vote-locked">${QB_SVG.lock} 最终裁定：<b>${q.status === 'void' ? '判为废题（已剔除）' : '确认有效（计入均分）'}</b></div>`}
            </article>`;
        }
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

        let revSubHtml = '';
        if (st.revTab === 'honors') {
          revSubHtml = honorsHtml(honors.top_authors, honors.top_solvers);
        } else if (st.revTab === 'debrief') {
          revSubHtml = `<section class="qb-card" style="margin-bottom:0;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:14px;">
              <div><h2 style="margin:0;">敌阵卡牌逐题复盘（按全班错题人数降序 · ${revAll.length} 题）</h2></div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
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
                    <span class="qb-review-rank" style="${excl ? 'background:var(--qb-muted);' : ''}">${excl ? '已剔除' : `复盘 #${i + 1} · ${wrongRateText(q.stats)}`}</span>
                    <span class="qb-chip ${teamCls(oppSide)}">${esc(teamLabel(oppSide, false))} · ${esc(q.author_name || '同学')}</span>
                    <span class="qb-chip">${esc(q.chapter || '')}</span>
                    ${excl ? `<span class="qb-chip ${sm.cls}">${esc(sm.label)}</span>` : ''}
                  </div>
                </div>
                <p class="qb-q-stem">${esc(q.stem)}</p>
                ${distBarsHtml(q.options, q.answer, q.stats && q.stats.dist, q.my_choice, false)}
                ${!excl && trap ? `<div class="qb-trap-pill">${QB_SVG.alert} 头号陷阱：${trap.letter} 项（误导 ${trap.count} 人）</div>` : ''}
                <div class="qb-explain-box">
                  <p><b>权威解析：</b>${esc(q.explain)}</p>
                  ${q.review_note ? `<p style="color:var(--qb-warn);"><b>师裁备注：</b>${esc(q.review_note)}</p>` : ''}
                </div>
                ${q.ai_note ? `<div class="qb-ai-note"><b>AI 翻车实录：</b>${esc(q.ai_note)}</div>` : ''}
              </article>`;
            }).join('') : '<p style="color:var(--qb-muted);">当前筛选下没有题目。</p>'}</div>
          </section>`;
        } else {
          // 默认页签：个人攻防双勋章 ＋ 阵营四维对比与全班分数段柱状图
          const killRate = myCard && myCard.stats && myCard.stats.answered > 0
            ? Math.round(((myCard.stats.wrong || 0) * 1000) / myCard.stats.answered) / 10
            : null;
          revSubHtml = `
            <div class="qb-my-medals">
              <article class="qb-medal-card is-atk">
                <div class="qb-medal-head">
                  <span class="qb-codex-ico is-jade">破</span>
                  <div>
                    <small>我的破阵得分（百分制）</small>
                    ${sub && sub.submitted
                      ? `<strong>${fmtNum(sub.pct)}<em>分</em></strong>`
                      : '<strong class="is-muted">未封阵</strong>'}
                  </div>
                </div>
                <p class="qb-medal-meta">${sub && sub.submitted
                  ? `攻克敌阵 <b>${sub.correct} / ${sub.active_total}</b> 题 · 折算 <code>${sub.correct}÷${sub.active_total}×100</code>（原始分 ${fmtNum(sub.raw)}）`
                  : '未提交答卷（按规则不计入本阵分母，不拖累队友均分）'}</p>
              </article>
              <article class="qb-medal-card is-def">
                <div class="qb-medal-head">
                  <span class="qb-codex-ico is-rust">铸</span>
                  <div>
                    <small>我铸造的神题杀伤力</small>
                    ${myCard
                      ? `<strong>${killRate != null ? `${killRate}%` : '—'}<em>迷魂率</em></strong>`
                      : '<strong class="is-muted">未铸题</strong>'}
                  </div>
                  ${myCard ? `<span class="qb-chip ${(STATUS_META[myCard.status] || {}).cls || ''}" style="margin-left:auto;">${esc((STATUS_META[myCard.status] || {}).label || myCard.status)}</span>` : ''}
                </div>
                ${myCard
                  ? `<p class="qb-medal-meta">成功坑倒 <b>${myCard.stats.wrong || 0} / ${myCard.stats.answered || 0}</b> 位对手 · 「${esc(String(myCard.stem || '').slice(0, 34))}${String(myCard.stem || '').length > 34 ? '…' : ''}」</p>`
                  : '<p class="qb-medal-meta">本局未提交题目卡牌。</p>'}
              </article>
            </div>
            ${renderScoreChartsHtml({ result: sum, counts: c, scoreBuckets: sum.score_buckets }, { isDark: false, isStudent: true, myPct: sub && sub.submitted ? sub.pct : null })}`;
        }

        bodyHtml = `
          ${shieldBalanceDuelHtml(sum, c, { isDark: false, myTeam: d.team })}
          ${cultivationRewardBannerHtml(sum, sum.award_rule, { isDark: false, isStudent: true, myAward: d.my_award })}
          <nav class="qb-game-subtabs" role="tablist" aria-label="战报分页">
            <button type="button" class="qb-gsub-btn${st.revTab === 'overview' ? ' is-on' : ''}" data-qb-rev-tab="overview">${QB_SVG.chart}<span>战绩与态势图</span></button>
            <button type="button" class="qb-gsub-btn${st.revTab === 'honors' ? ' is-on' : ''}" data-qb-rev-tab="honors">${QB_SVG.trophy}<span>荣耀殿堂</span></button>
            <button type="button" class="qb-gsub-btn${st.revTab === 'debrief' ? ' is-on' : ''}" data-qb-rev-tab="debrief">${QB_SVG.book}<span>错题复盘 (${revAll.length})</span></button>
          </nav>
          ${revSubHtml}`;
      }

      // 「计分天平」一键互动图解弹窗（内置 3 档秒切试算，零文字墙即可彻底玩懂反向压分！）
      const rp = st.rulePreset === 'flip'
        ? { active_a: 20, active_b: 16, submitted_a: 25, submitted_b: 24, avg_pct_a: 48.0, avg_pct_b: 76.5, winner: 'b', void_count: 0 }
        : st.rulePreset === 'void'
          ? { active_a: 20, active_b: 14, submitted_a: 25, submitted_b: 24, avg_pct_a: 78.6, avg_pct_b: 65.0, winner: 'a', void_count: 2 }
          : { active_a: 20, active_b: 16, submitted_a: 25, submitted_b: 24, avg_pct_a: 75.0, avg_pct_b: 55.0, winner: 'a', void_count: 0 };

      host.innerHTML = `${headerHtml}${gameStateBanner}${previewBanner}${bodyHtml}
        <dialog class="qb-modal qb-rules-modal" data-qb-rules-dialog aria-label="反向压分与公平计分天平图解">
          <div class="qb-modal-inner is-wide-modal">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px;">
              <h3 style="margin:0;">${QB_SVG.scale} 胜负天平 · 反向压分一图秒懂</h3>
              <button type="button" class="qb-btn is-sm" data-qb-rules-close>${QB_SVG.close} 关闭</button>
            </div>
            ${scoringCodexCardsHtml(d.points_per_q || 5, d.flag_threshold || 3, d.allowed_chapters, chapters)}
            <div class="qb-mini-sim">
              <div class="qb-mini-sim-bar">
                <span><b>点选情境看天平如何倾斜：</b>（人数不同 28 vs 25、题数不同照样公平！）</span>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                  <button type="button" class="qb-btn is-sm${st.rulePreset === 'asym' ? ' is-primary' : ''}" data-qb-rule-preset="asym">青岚神题胜出</button>
                  <button type="button" class="qb-btn is-sm${st.rulePreset === 'flip' ? ' is-danger' : ''}" data-qb-rule-preset="flip">赤霞反杀破盾</button>
                  <button type="button" class="qb-btn is-sm${st.rulePreset === 'void' ? ' is-gold' : ''}" data-qb-rule-preset="void">剔除 2 道废题</button>
                </div>
              </div>
              ${shieldBalanceDuelHtml(rp, { team_a: 28, team_b: 25 }, { hideBanner: true })}
            </div>
          </div>
        </dialog>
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
        if (sl) { sl.textContent = `${sn} 字（10—800）`; sl.className = sn >= 10 ? 'is-ok' : ''; }
        if (el) { el.textContent = `${en} / 20+ 字`; el.className = en >= 20 ? 'is-ok' : 'is-bad'; }
        form.querySelectorAll('[data-qb-opt-row]').forEach((row) => {
          const i = Number(row.dataset.qbOptRow);
          const isKey = cur.answer === i;
          row.classList.toggle('is-key', isKey);
          const tag = row.querySelector('.qb-medal-tag');
          if (tag) tag.textContent = isKey ? '答案' : '设为答案';
        });
        prev.innerHTML = `<div class="qb-q-meta" style="margin-bottom:10px;"><span class="qb-chip">${esc(cur.chapter || '未选章节')}</span><span class="qb-chip is-gold">${d.points_per_q || 5} 分卡牌</span></div>
          <p class="qb-q-stem" style="font-size:15.5px;margin:0 0 12px;">${esc(cur.stem.trim() || '（在此实时预览你的神题卡牌题干……）')}</p>
          <div class="qb-choices">${cur.options.map((txt, idx) => `<div class="qb-choice" style="cursor:default;padding:9px 12px;font-size:14px;">
            <span class="qb-choice-letter">${LETTERS[idx]}</span><span>${esc(txt.trim() || `选项 ${LETTERS[idx]}（对手端将独立乱序）`)}</span></div>`).join('')}</div>`;
      };
      form.addEventListener('input', (ev) => {
        if (ev.target && ev.target.matches && ev.target.matches('textarea[data-qb-autogrow]')) {
          autoGrowTextarea(ev.target);
        }
        paintPreview();
      });
      form.addEventListener('change', paintPreview);
      const aiFold = form.querySelector('.qb-ai-fold');
      if (aiFold) aiFold.addEventListener('toggle', () => { if (aiFold.open) requestAnimationFrame(() => autoGrowAll(form)); });
      paintPreview();
      autoGrowAll(form);
      requestAnimationFrame(() => autoGrowAll(form));
      if (!form._qbResizeWired) {
        form._qbResizeWired = true;
        const onWinResize = () => {
          if (!form.isConnected) { window.removeEventListener('resize', onWinResize); return; }
          autoGrowAll(form);
        };
        window.addEventListener('resize', onWinResize, { passive: true });
      }

      form.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const msg = form.querySelector('[data-qb-author-msg]');
        const btn = form.querySelector('[data-qb-author-submit]');
        if (st.data && (st.data.paused || st.data.ended_at)) {
          msg.style.color = 'var(--qb-warn)';
          msg.textContent = st.data.ended_at ? '本场攻防战已结束，无法再提交题目。' : '老师已暂停本场攻防战，草稿已保存在本机，待恢复后即可提交。';
          return;
        }
        const cur = readDraft();
        const normOpts = cur.options.map((o) => o.replace(/\r?\n+/g, ' ').trim());
        if (!cur.chapter) { msg.style.color = 'var(--qb-b)'; msg.textContent = '请先选择关联教材章节。'; return; }
        if (nonSpaceLen(cur.stem) < 10) { msg.style.color = 'var(--qb-b)'; msg.textContent = '题干至少需要 10 个字。'; return; }
        if (normOpts.some((o) => !o)) { msg.style.color = 'var(--qb-b)'; msg.textContent = '请把 A、B、C、D 四个选项填写完整。'; return; }
        if (new Set(normOpts.map((o) => o.toLowerCase())).size < 4) { msg.style.color = 'var(--qb-b)'; msg.textContent = '四个选项内容不能重复。'; return; }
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
            p_options: normOpts,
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
      const demoOpenBtn = ev.target.closest('[data-qb-demo-open]');
      if (demoOpenBtn) {
        demoCtrl.open(Number(demoOpenBtn.dataset.qbDemoOpen || 0) || 0);
        return;
      }

      if (ev.target.closest('[data-qb-rules-open]')) {
        const dlg = host.querySelector('[data-qb-rules-dialog]');
        if (dlg) { if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', ''); }
        return;
      }
      if (ev.target.closest('[data-qb-rules-close]')) {
        const dlg = host.querySelector('[data-qb-rules-dialog]');
        if (dlg && dlg.open) dlg.close();
        return;
      }
      const rulePre = ev.target.closest('[data-qb-rule-preset]');
      if (rulePre && st.data) {
        st.rulePreset = rulePre.dataset.qbRulePreset;
        renderStudentFull(st.data);
        const dlg = host.querySelector('[data-qb-rules-dialog]');
        if (dlg && !dlg.open) { if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', ''); }
        return;
      }

      const paneBtn = ev.target.closest('[data-qb-author-pane]');
      if (paneBtn) {
        st.authorPane = paneBtn.dataset.qbAuthorPane;
        host.querySelectorAll('[data-qb-author-pane]').forEach((b) => b.classList.toggle('is-on', b === paneBtn));
        const grid = host.querySelector('[data-qb-pane-mode]');
        if (grid) grid.setAttribute('data-qb-pane-mode', st.authorPane);
        if (st.authorPane !== 'preview') requestAnimationFrame(() => autoGrowAll(host));
        return;
      }

      const ansJump = ev.target.closest('[data-qb-ans-jump]');
      if (ansJump && st.data) {
        st.ansIdx = Number(ansJump.dataset.qbAnsJump) || 0;
        st.ansOverview = false;
        renderStudentFull(st.data);
        return;
      }
      const ansStep = ev.target.closest('[data-qb-ans-step]');
      if (ansStep && st.data) {
        const oppQs = st.data.opp_questions || [];
        st.ansIdx = Math.max(0, Math.min(oppQs.length - 1, st.ansIdx + (Number(ansStep.dataset.qbAnsStep) || 0)));
        renderStudentFull(st.data);
        return;
      }
      if (ev.target.closest('[data-qb-ans-mode]') && st.data) {
        st.ansOverview = !st.ansOverview;
        renderStudentFull(st.data);
        return;
      }
      const voteJump = ev.target.closest('[data-qb-vote-jump]');
      if (voteJump && st.data) {
        st.voteIdx = Number(voteJump.dataset.qbVoteJump) || 0;
        renderStudentFull(st.data);
        return;
      }
      const revTabBtn = ev.target.closest('[data-qb-rev-tab]');
      if (revTabBtn && st.data) {
        st.revTab = revTabBtn.dataset.qbRevTab;
        renderStudentFull(st.data);
        return;
      }

      const refBtn = ev.target.closest('[data-qb-refresh]');
      if (refBtn) { st.renderedKey = ''; await poll(true); return; }

      const pickBtn = ev.target.closest('[data-qb-pick]');
      if (pickBtn && st.data && st.data.phase === 'answering') {
        if (st.data.paused || st.data.ended_at) return;
        const [qid, canon] = pickBtn.dataset.qbPick.split(':');
        const wasEmpty = st.localAnswers[qid] == null;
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
        if (prog) prog.textContent = `已破 ${done} / ${oppQs.length} 阵`;
        const bar = host.querySelector('[data-qb-ans-bar]');
        if (bar && oppQs.length) bar.style.width = `${Math.round((done * 100) / oppQs.length)}%`;
        // 单卡破阵模式下，首次点选选项后丝滑自动切入下一张未答卡牌
        if (!st.ansOverview && wasEmpty && oppQs.length > 1) {
          const nextUnanswered = oppQs.findIndex((q, idx) => idx > st.ansIdx && st.localAnswers[String(q.id)] == null);
          const fallbackUnanswered = nextUnanswered >= 0 ? nextUnanswered : oppQs.findIndex((q) => st.localAnswers[String(q.id)] == null);
          if (fallbackUnanswered >= 0 && fallbackUnanswered !== st.ansIdx) {
            setTimeout(() => {
              if (st.data && st.data.phase === 'answering' && !st.ansOverview) {
                st.ansIdx = fallbackUnanswered;
                renderStudentFull(st.data);
              }
            }, 220);
          } else {
            renderStudentFull(st.data);
          }
        }
        return;
      }

      const subBtn = ev.target.closest('[data-qb-submit-ans]');
      if (subBtn && st.data && st.data.phase === 'answering') {
        if (st.data.paused || st.data.ended_at) return;
        const oppQs = st.data.opp_questions || [];
        const missingIdx = oppQs.findIndex((q) => st.localAnswers[String(q.id)] == null);
        if (missingIdx >= 0) {
          if (!st.ansOverview) {
            st.ansIdx = missingIdx;
            renderStudentFull(st.data);
          } else {
            const target = host.querySelector(`[data-qb-q="${oppQs[missingIdx].id}"]`);
            if (target) target.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
          await askConfirm({ eyebrow: '尚有敌阵未破', title: `第 ${missingIdx + 1} 张卡牌还未作答`, tone: 'amber', icon: 'warn', message: '已为你定位到该题，全部完成后即可封阵交卷。', cancelText: '', okText: '立即作答' });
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
        if (st.data.paused || st.data.ended_at) return;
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
        if (st.data.paused || st.data.ended_at) return;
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
      code: '11', page: 4, spot: '[data-spot="battle-report"]', tag: '看这里：胜方全员 +50 修为 · 神题首功 +100 修为',
      title: '揭晓战报：出题杀伤力与修为重奖',
      inst: '向学生展示揭晓后自动发放修为：胜出一方全体同学各 +50 修为值，出的题让对方做错人数最多的同学额外获 +100 修为值（叠加可达 +150）！',
      why: '把抽象得分与实打实的课程修为挂钩，极大激发全班认真打磨高区分度选择题。',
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

  function createDemoController(parentEl, opts = {}) {
    const studentMode = Boolean(opts && opts.studentMode);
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
      muted: studentMode,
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
      if (timeEl) timeEl.textContent = ds.durSec > 0 ? `${fmtMMSS(ds.curSec)} / ${fmtMMSS(ds.durSec)}` : (ds.speaking ? '播报中……' : (ds.muted && studentMode ? '已默认静音（课堂防外放）' : '准备就绪'));
      if (tipEl) tipEl.textContent = ds.audioBlocked ? '浏览器拦截了自动发声，点「播放讲解」开启语音' : (ds.audioError || (ds.muted && studentMode ? '戴耳机或课下自习可点「播放讲解」收听自然人声；静音也能看右侧要点与解说词' : ''));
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
                  <textarea id="demo-qb-stem" class="qb-textarea${stemBad ? ' is-field-err' : ''}" rows="3" maxlength="800" data-demo-field="stem" data-qb-autogrow placeholder="围绕核心概念设计情景辨析题……">${esc(d.stem)}</textarea>
                </div>
              </div>
              <div class="qb-spot-group" data-spot="author-opts">
                <div class="qb-field" style="margin-bottom:0;">
                  <label class="qb-lbl"><span>③ 四个选项（勾选左侧单选圈设为标准答案）</span><small>A—D 不可留空或重复</small></label>
                  <div class="qb-opt-edit-list">${LETTERS.map((L, idx) => `
                    <div class="qb-opt-edit${d.answer === idx ? ' is-key' : ''}" data-demo-opt-row="${idx}">
                      <label class="qb-key-pick"><input type="radio" name="demo_answer" value="${idx}" data-demo-ans="${idx}"${d.answer === idx ? ' checked' : ''}><span>${L} 项${d.answer === idx ? '（答案）' : ''}</span></label>
                      <textarea class="qb-input qb-opt-textarea" rows="2" maxlength="260" data-demo-opt="${idx}" data-qb-autogrow placeholder="填写选项 ${L} 内容……">${esc(d.options[idx] || '')}</textarea>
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
                  <textarea id="demo-qb-exp" class="qb-textarea${expBad ? ' is-field-err' : ''}" rows="3" maxlength="1200" data-demo-field="explain" data-qb-autogrow placeholder="写明正确答案依据与强干扰项为何错误……">${esc(d.explain)}</textarea>
                </div>
                <div class="qb-field" style="margin-bottom:0;">
                  <label class="qb-lbl" for="demo-qb-ai"><span>⑤ AI 试测笔记（选填，有机会上大屏展示！）</span><small>记录你怎样把 AI 难倒</small></label>
                  <textarea id="demo-qb-ai" class="qb-textarea" rows="2" maxlength="600" data-demo-field="ai_note" data-qb-autogrow placeholder="例如：用 DeepSeek / 豆包实测时，AI 误选了 A……">${esc(d.ai_note)}</textarea>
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
        const win = pctB < pctA ? 'a' : pctA < pctB ? 'b' : 'tie';
        body = `<div data-spot="score-lab">
          ${shieldBalanceDuelHtml(
            {
              winner: win,
              avg_pct_a: pctA,
              avg_pct_b: pctB,
              active_a: L.activeA,
              active_b: L.activeB,
              submitted_a: L.subA,
              submitted_b: L.subB,
              void_count: L.voidB,
              points_per_q: pts,
              avg_k_a: kA,
              avg_k_b: kB,
            },
            { team_a: L.totA, team_b: L.totB }
          )}
          <div class="qb-lab-dock">
            <div class="qb-lab-presets">
              <span class="qb-lab-hint">拖动滑块或点选战局，实时观察天平倾斜（人数 ${L.totA} vs ${L.totB}、题量不同照样公平）：</span>
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <button type="button" class="qb-btn is-sm is-primary" data-demo-preset="asym">战局 1：不对称人数／题量（青岚胜）</button>
                <button type="button" class="qb-btn is-sm is-danger" data-demo-preset="flip">战局 2：赤霞神题反杀破盾</button>
                <button type="button" class="qb-btn is-sm is-gold" data-demo-preset="void_drop">战局 3：剔除 2 道废题即刻重算</button>
              </div>
            </div>
            <div class="qb-lab-grid is-compact-lab">
              <div class="qb-lab-ctrl-card is-a">
                <div class="qb-lab-card-head"><b>青岚堡(A) 破阵滑块</b><small>总 ${L.totA} 人 · 实交 ${L.subA} 人（缺交 ${L.totA - L.subA} 人不计分母）</small></div>
                <label class="qb-lab-row"><span>敌阵有效题 M</span><input type="range" min="5" max="35" value="${L.activeB}" data-demo-lab="activeB"><b>${L.activeB} 题</b></label>
                <label class="qb-lab-row"><span>青岚人均答对 k</span><input type="range" min="0" max="${L.activeB}" value="${kA}" data-demo-lab="kA"><b>${kA} 题</b></label>
              </div>
              <div class="qb-lab-ctrl-card is-b">
                <div class="qb-lab-card-head"><b>赤霞关(B) 破阵滑块</b><small>总 ${L.totB} 人 · 实交 ${L.subB} 人${L.voidB ? ` · 已剔除废题 ${L.voidB} 道` : ''}</small></div>
                <label class="qb-lab-row"><span>敌阵有效题 M</span><input type="range" min="5" max="35" value="${L.activeA}" data-demo-lab="activeA"><b>${L.activeA} 题</b></label>
                <label class="qb-lab-row"><span>赤霞人均答对 k</span><input type="range" min="0" max="${L.activeA}" value="${kB}" data-demo-lab="kB"><b>${kB} 题</b></label>
              </div>
            </div>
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
              <button type="button" class="qb-btn is-primary" data-demo-close>${studentMode ? '演示完毕，返回攻防战' : '演示完毕，进入正式课堂'}</button>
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
              <strong>出题／答题攻防战 · ${studentMode ? '同学自学玩法演示' : '玩法演示模式'}</strong>
              <small>${studentMode ? '12 步实景图文向导＋自然人声（默认静音防外放）· 纯本机沙盒不影响当前作答' : '纯本机沙盒演练 · 真实学生视角与公平计分 · 绝不写入课堂后台'}</small>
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
      autoGrowAll(dlg);
      requestAnimationFrame(() => {
        autoGrowAll(dlg);
        if (ds.guided) positionSpotlight(allowScroll);
      });
      updateSpeechUI();
      if (ds.guided) positionSpotlight(allowScroll);
    }

    if (!dlg.dataset.wired) {
      dlg.dataset.wired = '1';
      dlg.addEventListener('close', () => stopSpeech());
      window.addEventListener('resize', () => {
        if (!dlg.open) return;
        autoGrowAll(dlg);
        if (ds.guided) positionSpotlight(false);
      });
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
          if (ev.target.matches('textarea[data-qb-autogrow]')) autoGrowTextarea(ev.target);
          const f = ev.target.dataset.demoField;
          ds.authorDraft[f] = ev.target.value;
          const v = validateDemoDraft(ds.authorDraft);
          const sEl = dlg.querySelector('[data-demo-stem-len]');
          if (sEl) { sEl.textContent = `${v.sLen} 字`; sEl.className = v.sLen < 10 ? 'is-bad' : 'is-ok'; }
          const eEl = dlg.querySelector('[data-demo-exp-len]');
          if (eEl) { eEl.textContent = `${v.eLen} / 20+ 字${v.eLen < 20 ? '（不足！）' : ' ✓'}`; eEl.className = v.eLen < 20 ? 'is-bad' : 'is-ok'; }
          const pv = dlg.querySelector('[data-demo-preview]');
          if (pv) pv.innerHTML = renderDemoOpponentPreview(ds.authorDraft);
          if (ds.guided) positionSpotlight(false);
          return;
        }
        if (ev.target.matches('[data-demo-opt]')) {
          autoGrowTextarea(ev.target);
          const idx = Number(ev.target.dataset.demoOpt);
          ds.authorDraft.options[idx] = ev.target.value;
          const pv = dlg.querySelector('[data-demo-preview]');
          if (pv) pv.innerHTML = renderDemoOpponentPreview(ds.authorDraft);
          if (ds.guided) positionSpotlight(false);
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
        if (studentMode) ds.muted = true;
        const firstIdx = Math.max(0, DEMO_TOUR.findIndex((t) => t.page === (Number(startStep) || 0)));
        ds.tourIdx = firstIdx;
        ds.step = DEMO_TOUR[firstIdx].page;
        if (!dlg.open && typeof dlg.showModal === 'function') dlg.showModal();
        paint(true);
        if (!ds.muted) playTourClip(true);
      },
    };
  }

  /* ========================================================================
   *  模式二：课堂完整版（/teacher/xjp-economy/qb01.html）＋全屏投屏复盘
   * ======================================================================== */
  function initTeacherScreen(host, config) {
    let realBackend = null;
    try { realBackend = window.ClassLive && window.ClassLive.create(config); } catch (e) { console.error(e); }

    const params = new URLSearchParams(location.search);
    let roomId = Number(params.get('room')) || 0;
    const classId = Number(params.get('class')) || 0;
    const autoDemo = params.get('demo') === '1';
    const autoReview = params.get('review') === '1';
    const autoFs = params.get('fs') === '1';
    const autoTrial = params.get('trial') === '1';
    const focusQid = Number(params.get('q')) || 0;
    const demoCtrl = createDemoController(document.body);
    const trialEngine = createTrialEngine(config);
    let autoDemoOpened = false;
    let autoReviewOpened = false;
    let autoFsOpened = false;

    if (!realBackend && !autoTrial) {
      host.innerHTML = `<div class="qb-card" style="text-align:center;padding:36px 20px;"><h2>课堂后台未连接</h2><p style="color:var(--qb-muted);margin-bottom:16px;">你仍可启动纯本机「试讲模式」完整演练出题、答题、废题投票与复盘可视化全流程。</p><button type="button" class="qb-btn is-gold" data-qb-trial-toggle="on">${QB_SVG.trial} 启动全流程试讲模式</button></div>`;
    }

    const projDlg = document.createElement('dialog');
    projDlg.className = 'qb-proj';
    projDlg.setAttribute('data-qb-proj-dialog', '');
    projDlg.setAttribute('aria-label', '出题／答题攻防战全屏指挥模式');
    document.body.appendChild(projDlg);

    const st = {
      board: null,
      trialMode: autoTrial,
      entryOpen: !autoTrial,
      localPausedRem: null,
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
      statusMsg: autoTrial ? '已进入全流程试讲模式（12 名模拟学生 · 纯本机演练，绝不写入真实课堂）。' : '',
    };
    const activeBackend = () => (st.trialMode ? trialEngine : realBackend);
    const activeRoomId = () => (st.trialMode ? 999901 : roomId);

    const reviewQueueOf = (b) => sortForReview((b && b.questions || []).filter((q) => q.status === 'active'));

    const setStatus = (text) => {
      st.statusMsg = text || '';
      const el = host.querySelector('[data-qb-tstatus]');
      if (el) { el.textContent = st.statusMsg; el.hidden = !st.statusMsg; }
      const fsEl = projDlg.querySelector('[data-qb-fs-status]');
      if (fsEl) fsEl.textContent = st.statusMsg;
    };

    const trialRibbonHtml = (isDark = false) => (st.trialMode ? `<div class="qb-trial-bar${isDark ? ' is-dark' : ''}" data-qb-trial-bar>
      <div class="qb-trial-info">${QB_SVG.trial}<span><b>试讲模式</b> · 12 名虚拟同学全流程演练（纯本机模拟，绝不写入真实课堂）</span></div>
      <div class="qb-trial-acts">
        <button type="button" class="${isDark ? 'qb-proj-close is-gold-lite' : 'qb-btn is-sm is-gold'}" data-qb-trial-seed>${QB_SVG.spark} 补齐本步进度</button>
        <button type="button" class="${isDark ? 'qb-proj-close' : 'qb-btn is-sm'}" data-qb-trial-reset>${QB_SVG.replay} 重置试讲</button>
        <button type="button" class="${isDark ? 'qb-proj-close' : 'qb-btn is-sm'}" data-qb-trial-toggle="off">✕ 退出试讲</button>
      </div>
    </div>` : '');

    const gameCtrlBtnsHtml = (b, isDark = false) => {
      if (!st.entryOpen && !b.ended_at) return '';
      const cls = isDark ? 'qb-proj-close' : 'qb-btn is-sm';
      if (b.ended_at) {
        return `<button type="button" class="${cls} ${isDark ? 'is-gold-lite' : 'is-primary'}" data-qb-game-act="reopen">${QB_SVG.replay} 重新开启游戏</button>`;
      }
      return `${b.paused
        ? `<button type="button" class="${cls} ${isDark ? 'is-gold-lite' : 'is-gold'}" data-qb-game-act="resume">${QB_SVG.play} 继续游戏</button>`
        : `<button type="button" class="${cls}" data-qb-game-act="pause">${QB_SVG.pause} 暂停游戏</button>`}
        <button type="button" class="${cls} ${isDark ? 'is-danger-lite' : 'is-danger'}" data-qb-game-act="end">${QB_SVG.stop} 结束游戏</button>`;
    };

    function renderProjectionDialog(b) {
      const r = b.result || {};
      const cnt = b.counts || {};
      const plan = { ...DEFAULT_STAGE_PLAN, ...(b.stage_plan || {}) };
      const pausedRem = b.timer_paused_rem != null ? b.timer_paused_rem : st.localPausedRem;
      const tMeta = timerToggleMeta(b, plan, st.localPausedRem);
      const memA = (b.members || []).filter((m) => m.team === 'a');
      const memB = (b.members || []).filter((m) => m.team === 'b');
      const hasGroups = memA.length + memB.length >= 2;
      const qA = (b.questions || []).filter((q) => q.team === 'a' && (q.status === 'active' || q.status === 'pending')).length;
      const qB = (b.questions || []).filter((q) => q.team === 'b' && (q.status === 'active' || q.status === 'pending')).length;
      const subA = memA.filter((m) => m.answered).length;
      const subB = memB.filter((m) => m.answered).length;
      const pendingN = Number(r.pending_count) || 0;
      const reviewQs = reviewQueueOf(b);
      const totalSlides = 3 + reviewQs.length;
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
      const fsStateAlertHtml = b.ended_at
        ? `<div class="qb-fs-state-bar is-ended" data-qb-fs-ended>${QB_SVG.stop}<span><b>本场攻防战已结束</b>（结束于 ${esc(fmtTime(b.ended_at))}）· 学生提交已关闭，全部成绩、图表与复盘记录已完整保留</span><button type="button" class="qb-proj-close is-gold-lite" data-qb-game-act="reopen">${QB_SVG.replay} 重新开启</button></div>`
        : b.paused
          ? `<div class="qb-fs-state-bar is-paused" data-qb-fs-paused>${QB_SVG.pause}<span><b>游戏已暂停</b>${pausedRem != null ? `（计时冻结于剩余 ${fmtSecMMSS(pausedRem)}）` : ''} · 全班学生页已同步显示暂停提示并冻结提交与切屏统计</span><button type="button" class="qb-proj-close is-gold-lite" data-qb-game-act="resume">${QB_SVG.play} 立即继续游戏</button></div>`
          : '';

      let stageHtml = '';
      let footLeft = '';
      let footRight = '';

      if (!st.entryOpen) {
        // 状态 A：尚未对学生开放 → 巨幅「开始游戏」按钮（一键开放并自动拉入全班学生端！）
        stageHtml = `<div class="qb-fs-hero">
          <p class="qb-kicker" style="color:#f5cf7b;">FULLSCREEN BATTLE · ${st.trialMode ? '全流程试讲演练' : '全屏模式引导'}</p>
          <h2 class="qb-proj-title">${esc(b.room_name || '出题／答题攻防战')}</h2>
          <p class="qb-proj-sub">${st.trialMode ? '已载入 12 名虚拟学生与 12 道教材情景选择题（含 2 道争议题与切屏样本），点击「开始试讲」即可从头到尾走完全部环节！' : '教师点击下方「开始游戏」后，学生端将自动弹出并进入本游戏；未自动进入的同学也可点击页面按钮直接进入。'}</p>
          <div class="qb-fs-pills">
            <span>限定范围：${esc(chapSummary)}</span>
            <span>全程允许使用 AI</span>
            <span>每题 ${b.points_per_q || 5} 分折算百分制</span>
            <span>对方答题均分更低 → 本组获胜</span>
          </div>
          <div class="qb-fs-cta-row">
            <button type="button" class="qb-fs-bigbtn" data-qb-fs-start>▶ ${st.trialMode ? '开始试讲（载入 12 名模拟学生）' : '开始游戏（开放入口，学生端自动进入）'}</button>
            <button type="button" class="qb-fs-bigbtn is-ghost" data-qb-demo-open="0">${QB_SVG.spark} 先放 12 步玩法演示</button>
            ${!st.trialMode ? `<button type="button" class="qb-fs-bigbtn is-ghost" data-qb-trial-toggle="on">${QB_SVG.trial} 切换全流程试讲模式</button>` : ''}
          </div>
          <p data-qb-fs-status role="status" style="margin:14px 0 0;font-size:15px;color:#ffe399;min-height:1.4em;">${esc(st.statusMsg)}</p>
        </div>`;
        footLeft = st.trialMode ? '试讲模式：零真实学生即可完整演练所有按钮与大屏效果 · 绝不写入正式课堂' : '当前状态：待开放（学生端尚未进入） · 建议先用「玩法演示」讲清规则，再点「开始游戏」';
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
        const cd = formatCountdown(b.stage_ends_at, pausedRem);
        stageHtml = `<div style="max-width:1120px;width:100%;margin:0 auto;">
          <div class="qb-fs-clock">
            <p class="qb-kicker" style="color:#8de3d7;margin-bottom:4px;">STEP 2 · AI 辅助出题进行中（防泄题：双方互不可见）</p>
            <div class="qb-fs-clock-num${cd && cd.cls ? ' ' + cd.cls : ''}" data-qb-timer="${esc(b.stage_ends_at || '')}" data-qb-tprefix=""><span data-qb-timer-txt>${cd ? esc(cd.text) : '未计时'}</span></div>
            <div style="display:flex;justify-content:center;gap:8px;flex-wrap:wrap;margin-top:8px;">
              <button type="button" class="qb-proj-close" data-qb-ttimer="ext:3">+3 分钟</button>
              <button type="button" class="qb-proj-close" data-qb-ttimer="ext:5">+5 分钟</button>
              <button type="button" class="qb-proj-close" data-qb-ttimer="set:${plan.authoring}">↻ 重置 ${plan.authoring} 分</button>
              <button type="button" class="qb-proj-close${tMeta.act === 'resume' ? ' is-gold-lite' : ''}" data-qb-ttimer="${esc(tMeta.act)}">${tMeta.icon} ${esc(tMeta.label)}</button>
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
        footLeft = '学生端同步显示倒计时与实时进度 · 暂停计时后点「继续计时」可从冻结秒数精准续播';
      } else if (b.phase === 'answering') {
        const pctA = memA.length ? Math.min(100, Math.round((subA * 100) / memA.length)) : 0;
        const pctB = memB.length ? Math.min(100, Math.round((subB * 100) / memB.length)) : 0;
        const allSubmitted = (memA.length + memB.length) > 0 && (subA + subB) >= (memA.length + memB.length);
        const fsFocus = b.focus_summary || {};
        const cd = formatCountdown(b.stage_ends_at, pausedRem);
        stageHtml = `<div style="max-width:1120px;width:100%;margin:0 auto;">
          <div class="qb-fs-clock">
            <p class="qb-kicker" style="color:#ffb4a8;margin-bottom:4px;">STEP 3 · 互攻答题进行中（选项按人独立乱序 · 切屏监控试点运行中）</p>
            <div class="qb-fs-clock-num${cd && cd.cls ? ' ' + cd.cls : ''}" data-qb-timer="${esc(b.stage_ends_at || '')}" data-qb-tprefix=""><span data-qb-timer-txt>${cd ? esc(cd.text) : '未计时'}</span></div>
            <div style="display:flex;justify-content:center;gap:8px;flex-wrap:wrap;margin-top:8px;">
              <button type="button" class="qb-proj-close" data-qb-ttimer="ext:3">+3 分钟</button>
              <button type="button" class="qb-proj-close" data-qb-ttimer="ext:5">+5 分钟</button>
              <button type="button" class="qb-proj-close" data-qb-ttimer="set:${plan.answering}">↻ 重置 ${plan.answering} 分</button>
              <button type="button" class="qb-proj-close${tMeta.act === 'resume' ? ' is-gold-lite' : ''}" data-qb-ttimer="${esc(tMeta.act)}">${tMeta.icon} ${esc(tMeta.label)}</button>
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
        const cd = formatCountdown(b.stage_ends_at, pausedRem);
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
              <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
                ${cd ? timerBadgeHtml(b.stage_ends_at, '投票剩余', '', pausedRem) : ''}
                <button type="button" class="qb-btn is-sm${tMeta.act === 'resume' ? ' is-gold' : ''}" data-qb-ttimer="${esc(tMeta.act)}">${tMeta.icon} ${esc(tMeta.label)}</button>
              </div>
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
            ${cd ? `<div style="margin-bottom:14px;">${timerBadgeHtml(b.stage_ends_at, '本环节剩余', 'is-dark', pausedRem)}</div>` : ''}
            <div class="qb-fs-cta-row">
              <button type="button" class="qb-fs-bigbtn" data-qb-tstage="revealed">${QB_SVG.trophy} 第 5 步：统计并揭晓最终分数与复盘！</button>
            </div>
            <p data-qb-fs-status role="status" style="margin:14px 0 0;font-size:15px;color:#ffe399;min-height:1.4em;">${esc(st.statusMsg)}</p>
          </div>`;
          footLeft = '所有题目均已确认无误，点击上方金钮立即统一计算最终分数并向全班揭晓！';
        }
      } else {
        // 状态 E：已揭晓 → Slide 0 胜负总览 / Slide 1 数据复盘可视化大屏 / Slide 2 荣誉榜 / Slide 3+ 逐题错题复盘
        st.projSlide = Math.max(0, Math.min(totalSlides - 1, st.projSlide));
        if (st.projSlide === 0) {
          stageHtml = `<div class="qb-fs-duel-wrap">
            ${shieldBalanceDuelHtml(r, { team_a: memA.length, team_b: memB.length, sub_a: subA, sub_b: subB }, { isDark: true })}
            ${cultivationRewardBannerHtml(r, b.award_log, { isDark: true })}
            <div style="display:flex;justify-content:center;gap:12px;flex-wrap:wrap;margin-top:16px;">
              <button type="button" class="qb-fs-bigbtn" style="min-height:48px;font-size:17px;" data-qb-proj-next>${QB_SVG.chart} 下一页：数据可视化复盘洞察 →</button>
              ${reviewQs.length ? `<button type="button" class="qb-fs-bigbtn is-ghost" style="min-height:48px;font-size:16px;" data-qb-proj-at="0">直达错题复盘第 1 题</button>` : ''}
            </div>
          </div>`;
        } else if (st.projSlide === 1) {
          stageHtml = `<div class="qb-fs-viz-wrap">
            <div style="text-align:center;margin-bottom:10px;">
              <p class="qb-kicker" style="color:#f5cf7b;margin-bottom:1px;">DATA INSIGHTS · 计分与复盘数据可视化</p>
              <h2 class="qb-proj-title" style="font-size:clamp(24px,2.6vw,34px);margin-bottom:0;">全场战况全景洞察</h2>
            </div>
            ${renderScoreChartsHtml({ result: r, members: b.members, questions: b.questions, counts: cnt }, { isDark: true, clickableJump: true })}
          </div>`;
        } else if (st.projSlide === 2) {
          const authors = (r.top_authors || []).slice(0, 3);
          const solvers = (r.top_solvers || []).slice(0, 3);
          stageHtml = `<h2 class="qb-proj-title" style="text-align:center;margin-bottom:24px;">攻防战荣誉榜</h2>
          <div class="qb-proj-duel">
            <div class="qb-proj-team">
              <h3 style="margin:0 0 16px;font-size:22px;color:#f5cf7b;">坑 AI 出题王 Top 3</h3>
              ${authors.length ? authors.map((a, i) => `<div style="display:flex;justify-content:space-between;align-items:center;padding:12px 14px;border-radius:12px;background:rgba(255,255,255,.08);margin-bottom:10px;">
                <div><b style="font-size:19px;">#${i + 1} ${esc(a.author_name)}</b> <span style="opacity:.75;font-size:14px;">（${teamLabel(a.team, true)} · ${esc(a.chapter)}）</span>${i === 0 && (a.wrong || 0) > 0 ? ' <span class="qb-chip is-gold">+100 修为 · 全场错最多</span>' : ''}</div>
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
          const revIdx = st.projSlide - 3;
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
                ${st.projRevealed ? `<span class="qb-proj-opt-fill${isRight ? ' is-right' : isTrap ? ' is-trap' : ''}" style="width:${pct}%"></span>` : ''}
                <span class="qb-proj-opt-txt"><b>${LETTERS[idx]}.</b> ${esc(opt)}</span>
                ${st.projRevealed ? `<span class="qb-proj-opt-stat" style="color:${isRight ? 'var(--qb-ok)' : isTrap ? 'var(--qb-b)' : 'var(--qb-muted)'};">${isRight ? '✓ 答案 · ' : isTrap ? `${QB_SVG.alert} 陷阱 · ` : ''}${cntN} 人 (${pct}%)</span>` : ''}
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
        const slideTag = st.projSlide === 0 ? '胜负总览' : st.projSlide === 1 ? '数据可视化洞察' : st.projSlide === 2 ? '荣誉榜' : `错题复盘 ${st.projSlide - 2}/${reviewQs.length}`;
        footLeft = `第 ${st.projSlide + 1} / ${totalSlides} 页 · ${slideTag} · 键盘 ← / → 或翻页笔切换`;
        footRight = `<div class="qb-proj-nav">
          <button type="button" class="qb-proj-close" data-qb-proj-prev${st.projSlide <= 0 ? ' disabled style="opacity:.4;"' : ''}>← 上一页</button>
          <button type="button" class="qb-proj-close" data-qb-proj-next${st.projSlide >= totalSlides - 1 && (st.projSlide < 3 || st.projRevealed) ? ' disabled style="opacity:.4;"' : ''}>下一页 →</button>
        </div>`;
      }

      return `<div class="qb-proj-wrap">
        <div>
          <div class="qb-proj-head">
            <span class="qb-proj-brand">${esc(config.courseTitle || '习近平经济思想概论')} · ${st.trialMode ? '攻防战试讲全屏演练' : '攻防战全屏模式（已隐藏学号）'}</span>
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
              ${b.phase === 'revealed' && !b.ended_at && (b.stage_ends_at || pausedRem != null) ? timerBadgeHtml(b.stage_ends_at, '复盘剩余', 'is-dark', pausedRem) : ''}
              ${b.phase === 'revealed' && !b.ended_at ? `<button type="button" class="qb-proj-close${tMeta.act === 'resume' ? ' is-gold-lite' : ''}" data-qb-ttimer="${esc(tMeta.act)}">${tMeta.icon} ${esc(tMeta.label)}</button>` : ''}
              ${b.phase === 'revealed' && st.projSlide !== 1 ? `<button type="button" class="qb-proj-close" data-qb-proj-slide="1">${QB_SVG.chart} 数据图表</button>` : ''}
              ${b.phase === 'revealed' && reviewQs.length && st.projSlide < 3 ? `<button type="button" class="qb-proj-close" data-qb-proj-at="0">错题复盘 #1</button>` : ''}
              ${gameCtrlBtnsHtml(b, true)}
              <button type="button" class="qb-proj-close" data-qb-demo-open="0">${QB_SVG.spark} 玩法演示</button>
              <button type="button" class="qb-proj-close" data-qb-proj-close>✕ 退出全屏（Esc）</button>
            </div>
          </div>
          ${stepsBarHtml}
          ${trialRibbonHtml(true)}
          ${fsStateAlertHtml}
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

      const phaseBadge = b.ended_at
        ? { label: '已结束', cls: 'is-b' }
        : b.paused
          ? { label: '暂停中', cls: 'is-warn' }
          : !st.entryOpen
            ? { label: '待开放', cls: 'is-warn' }
            : b.phase === 'lobby' ? { label: '集结分组', cls: 'is-a' }
              : b.phase === 'authoring' ? { label: 'AI 出题中', cls: 'is-a' }
                : b.phase === 'answering' ? { label: '互攻答题中', cls: 'is-b' }
                  : b.phase === 'voting' ? { label: '废题投票中', cls: 'is-warn' }
                    : { label: '已揭晓 · 复盘', cls: 'is-gold' };
      const pausedRem = b.timer_paused_rem != null ? b.timer_paused_rem : st.localPausedRem;
      const tMeta = timerToggleMeta(b, plan, st.localPausedRem);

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
            <span class="qb-t-drawer-lbl">倒计时与控场</span>
            <div class="qb-t-drawer-btns">
              <button type="button" class="qb-btn is-sm" data-qb-ttimer="ext:3">+3 分钟</button>
              <button type="button" class="qb-btn is-sm" data-qb-ttimer="ext:5">+5 分钟</button>
              <button type="button" class="qb-btn is-sm" data-qb-ttimer="set:${plan[b.phase] || 10}">↻ 重置本环节（${plan[b.phase] || 10}分）</button>
              <button type="button" class="qb-btn is-sm ${tMeta.cls}" data-qb-ttimer="${esc(tMeta.act)}">${tMeta.icon} ${esc(tMeta.label)}</button>
              ${gameCtrlBtnsHtml(b, false)}
              <span class="qb-t-drawer-hint">提示：暂停计时后会冻结剩余秒数，点「继续计时」即可精准续播</span>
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
            <div class="qb-scheme-item"><h4>③ 反向压分与修为奖励</h4><span class="qb-scheme-formula">胜出一方全体同学各 +50 修为 ｜ 出的题让对方做错人数最多的同学额外 +100 修为</span></div>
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
            <button type="button" class="qb-btn ${st.trialMode ? 'is-danger' : ''}" data-qb-trial-toggle="${st.trialMode ? 'off' : 'on'}" title="无需真实学生，纯本机完整演练从开始游戏、出题、答题、废题投票到可视化复盘全流程">${QB_SVG.trial}<span>${st.trialMode ? '退出试讲' : '试讲模式'}</span></button>
            <button type="button" class="qb-btn" data-qb-demo-open="0">${QB_SVG.spark}<span>玩法演示</span></button>
            <button type="button" class="qb-btn is-gold" data-qb-proj-open>${QB_SVG.screen}<span>进入全屏模式</span></button>
            <a class="qb-back" href="/teacher/">返回工作台</a>
          </div>
        </header>

        ${trialRibbonHtml(false)}
        ${b.ended_at ? `<div class="qb-banner qb-ended-banner" data-qb-ended-banner><div><b>${QB_SVG.stop} 本场出题／答题攻防战已结束</b>（结束时间：${esc(fmtTime(b.ended_at))}）· 学生端提交已锁定，全部成绩、数据可视化与错题复盘均已完整保留。</div><button type="button" class="qb-btn is-sm is-primary" data-qb-game-act="reopen">${QB_SVG.replay} 重新开启游戏</button></div>`
          : b.paused ? `<div class="qb-banner qb-pause-banner" data-qb-pause-banner><div><b>${QB_SVG.pause} 游戏已暂停</b>${pausedRem != null ? `（倒计时已冻结于剩余 <b>${fmtSecMMSS(pausedRem)}</b>）` : ''} · 全班学生页同步冻结提交与切屏统计。</div><button type="button" class="qb-btn is-sm is-gold" data-qb-game-act="resume">${QB_SVG.play} 立即继续游戏</button></div>` : ''}

        <section class="qb-t-pulse" aria-label="本场实时态势">
          <div class="qb-t-pulse-main">
            <div class="qb-t-pulse-left">
              <span class="qb-t-phase ${phaseBadge.cls}"><i aria-hidden="true"></i>${esc(phaseBadge.label)}</span>
              ${!b.ended_at && (b.stage_ends_at || pausedRem != null) ? timerBadgeHtml(b.stage_ends_at, '剩余', 'is-compact', pausedRem) : ''}
              ${st.entryOpen && !b.ended_at ? `<button type="button" class="qb-t-pill-btn${tMeta.act === 'resume' ? ' is-gold-on' : ''}" data-qb-ttimer="${esc(tMeta.act)}" title="暂停／继续当前环节倒计时">${tMeta.icon}<span>${esc(tMeta.label)}</span></button>` : ''}
            </div>
            <div class="qb-t-pulse-center">${pulseMetricsHtml}</div>
            <div class="qb-t-pulse-right">
              ${st.entryOpen ? (b.ended_at
                ? `<button type="button" class="qb-t-pill-btn is-on" data-qb-game-act="reopen">${QB_SVG.replay}<span>重新开启</span></button>`
                : `${b.paused
                  ? `<button type="button" class="qb-t-pill-btn is-gold-on" data-qb-game-act="resume">${QB_SVG.play}<span>继续游戏</span></button>`
                  : `<button type="button" class="qb-t-pill-btn" data-qb-game-act="pause">${QB_SVG.pause}<span>暂停游戏</span></button>`}
                  <button type="button" class="qb-t-pill-btn is-urgent" data-qb-game-act="end">${QB_SVG.stop}<span>结束游戏</span></button>`) : ''}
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

        ${b.phase === 'revealed' ? `<details class="qb-viz-fold" open>
          <summary class="qb-viz-fold-sum"><span>${QB_SVG.chart} <b>计分复盘数据可视化洞察</b> · 阵营攻防对比 · 全班分数段分布 · 坑 AI 题目错误率龙虎榜</span><span class="qb-chip is-gold">展开 / 收起图表</span></summary>
          <div class="qb-viz-fold-body">${renderScoreChartsHtml({ result: r, members: b.members, questions: b.questions, counts: cnt }, { isDark: false, clickableJump: true })}</div>
        </details>` : ''}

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
      const totalSlides = 3 + revN;
      if (delta > 0 && st.projSlide >= 3 && !st.projRevealed) {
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
      const trialTog = ev.target.closest('[data-qb-trial-toggle]');
      if (trialTog) {
        const turnOn = trialTog.dataset.qbTrialToggle === 'on';
        st.trialMode = turnOn;
        st.localPausedRem = null;
        st.projSlide = 0;
        st.projRevealed = false;
        st.projVoteIdx = 0;
        if (turnOn) {
          st.entryOpen = trialEngine.getEntryOpen();
          setStatus('已切换至全流程试讲模式（12 名模拟学生 · 纯本机演练，绝不写入真实课堂）。');
        } else {
          setStatus('已退出试讲模式，正在切回真实课堂……');
          st.board = null;
        }
        await refreshBoard();
        return;
      }
      if (ev.target.closest('[data-qb-trial-seed]') && st.trialMode) {
        const tip = trialEngine.advanceSimData();
        st.entryOpen = trialEngine.getEntryOpen();
        setStatus(tip);
        await refreshBoard();
        return;
      }
      if (ev.target.closest('[data-qb-trial-reset]') && st.trialMode) {
        trialEngine.reset();
        st.entryOpen = false;
        st.localPausedRem = null;
        st.projSlide = 0;
        st.projRevealed = false;
        st.projVoteIdx = 0;
        setStatus('试讲模式已重置为初始待开赛状态，可从头完整走一遍！');
        await refreshBoard();
        return;
      }
      const demoOpenBtn = ev.target.closest('[data-qb-demo-open]');
      if (demoOpenBtn) {
        const step = Number(demoOpenBtn.dataset.qbDemoOpen || 0) || 0;
        demoCtrl.open(step);
        return;
      }
      if (ev.target.closest('[data-qb-proj-open]')) { openProj(0); return; }
      const projSlideBtn = ev.target.closest('[data-qb-proj-slide]');
      if (projSlideBtn) { openProj(Number(projSlideBtn.dataset.qbProjSlide) || 0); return; }
      const projAt = ev.target.closest('[data-qb-proj-at]');
      if (projAt) { openProj(3 + (Number(projAt.dataset.qbProjAt) || 0)); return; }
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
        setStatus(st.trialMode ? '正在启动试讲模式并载入 12 名模拟学生……' : '正在开放学生端入口并启动集结倒计时……');
        try {
          const bk = activeBackend();
          const rid = activeRoomId();
          try { await bk.rpc('ck_set_entry', { p_classroom: rid, p_open: true }); } catch (e) { /* 旧后台无此函数时跳过 */ }
          const plan = { ...DEFAULT_STAGE_PLAN, ...((st.board && st.board.stage_plan) || {}) };
          await bk.rpc('ck_qb_stage', { p_classroom: rid, p_phase: 'lobby', p_config: { timer_minutes: plan.lobby || 8 } });
          st.entryOpen = true;
          st.localPausedRem = null;
          setStatus(st.trialMode ? '试讲已开始！12 名虚拟学生已全部在线，请点「一键随机均分」。' : '游戏已开始！学生端将自动弹出进入，也可点击页面按钮直接进入。');
          await refreshBoard();
        } catch (e) { setStatus(errMsg(e)); }
        return;
      }
      const gameActBtn = ev.target.closest('[data-qb-game-act]');
      if (gameActBtn && st.board) {
        const act = gameActBtn.dataset.qbGameAct;
        const bk = activeBackend();
        const rid = activeRoomId();
        if (act === 'end') {
          const ok = await askConfirm({
            eyebrow: '结束本场攻防战',
            title: '确认结束本场「出题／答题攻防战」？',
            tone: 'danger',
            icon: 'warn',
            items: [
              { kind: 'warn', head: '立即停止学生提交与投票', body: '学生端将显示「游戏已结束」，不可再提交题目、交卷或投票，切屏监控同步关闭。' },
              { kind: 'safe', head: '完整保留成绩、图表与复盘', body: '已提交的题目、分数、数据可视化图表与 Excel/Word 导出均可随时查阅，必要时也可重新开启。' },
            ],
            cancelText: '再等等',
            okText: '确认结束游戏',
          });
          if (!ok) return;
        } else if (act === 'reopen') {
          const ok = await askConfirm({
            eyebrow: '重新开启攻防战',
            title: '确认重新开启本场攻防战？',
            tone: 'teal',
            icon: 'check',
            message: '重新开启后，将解除结束锁定并恢复当前阶段的操作权限。',
            cancelText: '取消',
            okText: '确认重新开启',
          });
          if (!ok) return;
        }
        const cfg = { game_action: act };
        if (act === 'pause') {
          const curCd = formatCountdown(st.board.stage_ends_at, st.board.timer_paused_rem ?? st.localPausedRem);
          if (curCd && curCd.sec > 0) { st.localPausedRem = curCd.sec; cfg.remaining_sec = curCd.sec; }
        } else if (act === 'resume') {
          const rem = Number(st.board.timer_paused_rem || st.localPausedRem || 0);
          if (rem > 0) cfg.remaining_sec = rem;
          st.localPausedRem = null;
        } else if (act === 'end') {
          st.localPausedRem = null;
        }
        setStatus(act === 'pause' ? '正在暂停游戏并冻结倒计时……' : act === 'resume' ? '正在恢复游戏与倒计时……' : act === 'end' ? '正在结束本场攻防战……' : '正在重新开启游戏……');
        try {
          await bk.rpc('ck_qb_stage', { p_classroom: rid, p_phase: st.board.phase, p_config: cfg });
          setStatus(act === 'pause' ? '游戏已暂停，全班计时已冻结；随时点「继续游戏」恢复。' : act === 'resume' ? '游戏已恢复继续，倒计时已从冻结秒数精准续播！' : act === 'end' ? '本场攻防战已结束，成绩与复盘记录已完整保留。' : '本场攻防战已重新开启！');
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
          const res = one(await activeBackend().rpc('ck_qb_group', { p_classroom: activeRoomId(), p_scope: scope }));
          setStatus(res.status === 'ok' ? `已完成随机分组：A 组 ${res.team_a} 人，B 组 ${res.team_b} 人。` : `人数不足（当前仅 ${res.count || 0} 人，至少需要 2 人）。`);
          await refreshBoard();
        } catch (e) { setStatus(errMsg(e)); }
        return;
      }

      const tmBtn = ev.target.closest('[data-qb-ttimer]');
      if (tmBtn && st.board) {
        const val = tmBtn.dataset.qbTtimer;
        const plan = { ...DEFAULT_STAGE_PLAN, ...(st.board.stage_plan || {}) };
        let cfg = {};
        let doneMsg = '全班倒计时已更新同步。';
        if (val === 'pause' || val === 'clear') {
          const curCd = formatCountdown(st.board.stage_ends_at, st.board.timer_paused_rem ?? st.localPausedRem);
          const remSec = curCd && curCd.sec > 0 ? curCd.sec : 0;
          st.localPausedRem = remSec > 0 ? remSec : null;
          cfg = { timer_action: 'pause', remaining_sec: remSec, clear_timer: true };
          doneMsg = remSec > 0 ? `已暂停倒计时（冻结于剩余 ${fmtSecMMSS(remSec)}），再次点击「继续计时」即可续播。` : '已暂停本环节倒计时。';
        } else if (val === 'resume') {
          const remSec = Number(st.board.timer_paused_rem || st.localPausedRem || (plan[st.board.phase] || 10) * 60);
          st.localPausedRem = null;
          cfg = { timer_action: 'resume', remaining_sec: remSec, timer_minutes: Math.max(1, Math.ceil(remSec / 60)) };
          doneMsg = `已恢复继续倒计时（剩余 ${fmtSecMMSS(remSec)}）！`;
        } else if (val.startsWith('ext:')) {
          const mins = Number(val.slice(4));
          if (st.localPausedRem != null && !st.board.stage_ends_at) st.localPausedRem = Math.max(0, st.localPausedRem + mins * 60);
          cfg = { extend_minutes: mins };
          doneMsg = `倒计时已延长 +${mins} 分钟。`;
        } else {
          st.localPausedRem = null;
          cfg = { timer_minutes: Number(val.slice(4)) };
          doneMsg = `已重新开启 ${Number(val.slice(4))} 分钟倒计时。`;
        }
        setStatus('正在同步倒计时……');
        try {
          await activeBackend().rpc('ck_qb_stage', { p_classroom: activeRoomId(), p_phase: st.board.phase, p_config: cfg });
          setStatus(doneMsg);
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
            try { await activeBackend().rpc('ck_qb_stage', { p_classroom: activeRoomId(), p_phase: 'voting' }); } catch (e) { /* 忽略 */ }
          }
          st.filter = 'pending';
          st.userPickedFilter = true;
          await refreshBoard();
          return;
        }
        setStatus('正在切换阶段……');
        try {
          st.localPausedRem = null;
          const res = one(await activeBackend().rpc('ck_qb_stage', { p_classroom: activeRoomId(), p_phase: nextPhase }));
          setStatus(res.status === 'ok' ? `已切换至「${(PHASE_STEPS.find((s) => s.id === nextPhase) || {}).label || nextPhase}」。` : (res.message || '切换失败'));
          if (res.status === 'ok' && nextPhase === 'voting') { st.projVoteIdx = 0; st.filter = 'pending'; st.userPickedFilter = false; }
          if (res.status === 'ok' && nextPhase === 'revealed') { st.projSlide = 0; st.projRevealed = false; st.filter = 'review'; st.userPickedFilter = false; }
          await refreshBoard();
        } catch (e) { setStatus(errMsg(e)); }
        return;
      }

      const handled = await handleModerationClick(ev, host, activeBackend(), st, refreshBoard, setStatus);
      if (handled) return;
    }

    host.addEventListener('click', handleTeacherControlClick);
    projDlg.addEventListener('click', handleTeacherControlClick);

    async function resolveRoom() {
      if (st.trialMode) { st.entryOpen = trialEngine.getEntryOpen(); return 999901; }
      const rooms = await realBackend.fetchAll('classrooms', { course: config.course || 'xjp-economy' });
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
        if (!st.trialMode) {
          if (!realBackend) return;
          const sess = typeof realBackend.session === 'function' ? await realBackend.session() : null;
          if (!sess || sess.anonymous) {
            host.innerHTML = `<div class="qb-card" style="text-align:center;padding:42px 20px;"><h2>请先登录教师账号</h2><p style="color:var(--qb-muted);margin-bottom:18px;">课堂完整版需验证教师身份后查看实时题目与结果；无需登录也可直接启动本机「试讲模式」演练全流程。</p><div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;"><button type="button" class="qb-btn is-gold" data-qb-trial-toggle="on">${QB_SVG.trial} 启动全流程试讲模式</button><a class="qb-btn is-primary" href="/teacher/">前往教师工作台登录</a></div></div>`;
            return;
          }
          await resolveRoom();
          if (!roomId) {
            host.innerHTML = `<div class="qb-card" style="text-align:center;padding:42px 20px;"><h2>尚未发布「出题／答题攻防战」作业</h2><p style="color:var(--qb-muted);margin-bottom:18px;">无需学生进入即可开启「试讲模式」完整走完出题、答题、废题投票与可视化复盘全流程，也可先放玩法演示或去工作台发布。</p><div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;"><button type="button" class="qb-btn is-gold" data-qb-trial-toggle="on">${QB_SVG.trial} 启动全流程试讲模式</button><button type="button" class="qb-btn" data-qb-demo-open="0">${QB_SVG.spark} 打开玩法演示模式</button><a class="qb-btn is-primary" href="/teacher/">前往教师工作台</a></div></div>`;
            if (autoDemo && !autoDemoOpened) { autoDemoOpened = true; demoCtrl.open(0); }
            return;
          }
        }
        const b = one(await activeBackend().rpc('ck_qb_teacher_board', { p_classroom: activeRoomId() }));
        if (b.status !== 'ok') { setStatus('读取攻防战数据失败'); return; }
        if (b.stage_ends_at) st.localPausedRem = null;
        else if (b.timer_paused_rem != null) st.localPausedRem = Number(b.timer_paused_rem);
        renderTeacherView(b);
        if (autoDemo && !autoDemoOpened) { autoDemoOpened = true; demoCtrl.open(0); }
        else if (autoReview && !autoReviewOpened) {
          autoReviewOpened = true;
          const rqs = reviewQueueOf(b);
          const idx = focusQid ? rqs.findIndex((q) => Number(q.id) === focusQid) : 0;
          openProj(3 + Math.max(0, idx));
        } else if (autoFs && !autoFsOpened) {
          autoFsOpened = true;
          openProj(0);
        }
      } catch (e) {
        if (!st.board) host.innerHTML = `<div class="qb-card"><h2>连接失败</h2><p style="color:var(--qb-b);">${esc(errMsg(e))}</p></div>`;
        else setStatus(errMsg(e));
      }
      if (!st.trialMode) {
        st.timer = setTimeout(refreshBoard, document.hidden ? 15000 : (st.projOpen ? 3500 : 5000));
      }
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
    localPausedRem: null,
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
    const wbPausedRem = b.timer_paused_rem != null ? b.timer_paused_rem : wb.localPausedRem;
    const wbTMeta = timerToggleMeta(b, plan, wb.localPausedRem);
    const wbStateBanner = b.ended_at
      ? `<div class="qb-banner qb-ended-banner" data-qb-wb-ended><div><b>${QB_SVG.stop} 本场攻防战已结束</b>（结束于 ${esc(fmtTime(b.ended_at))}）· 学生提交已关闭，全部成绩、数据可视化图表与导出均已完整保留。</div><button type="button" class="qb-btn is-sm is-primary" data-qb-wb-game-act="reopen">${QB_SVG.replay} 重新开启游戏</button></div>`
      : b.paused
        ? `<div class="qb-banner qb-pause-banner" data-qb-wb-paused><div><b>${QB_SVG.pause} 游戏已暂停</b>${wbPausedRem != null ? `（计时冻结于剩余 <b>${fmtSecMMSS(wbPausedRem)}</b>）` : ''} · 全班学生端提交与切屏统计已同步暂停。</div><button type="button" class="qb-btn is-sm is-gold" data-qb-wb-game-act="resume">${QB_SVG.play} 立即继续游戏</button></div>`
        : '';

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
            ${b.ended_at
              ? `<button type="button" class="qb-btn is-primary" data-qb-wb-game-act="reopen">${QB_SVG.replay} 重新开启</button>`
              : `${b.paused
                ? `<button type="button" class="qb-btn is-gold" data-qb-wb-game-act="resume">${QB_SVG.play} 继续游戏</button>`
                : `<button type="button" class="qb-btn" data-qb-wb-game-act="pause">${QB_SVG.pause} 暂停游戏</button>`}
                <button type="button" class="qb-btn is-danger" data-qb-wb-game-act="end">${QB_SVG.stop} 结束游戏</button>`}
            <a class="qb-btn" href="${esc(screenUrl)}&trial=1&fs=1" target="_blank" rel="noopener" style="margin-left:auto;" title="无需学生进入，纯本机模拟 12 名虚拟学生完整演练全部环节">${QB_SVG.trial} 全流程试讲 ↗</a>
            <a class="qb-btn" href="${esc(screenUrl)}&demo=1" target="_blank" rel="noopener" title="在新标签页打开纯本机玩法演示模式（可安全投屏给全班看，不露学生名单）">${QB_SVG.spark} 玩法演示 ↗</a>
            <a class="qb-btn is-gold" href="${esc(screenUrl)}&fs=1" target="_blank" rel="noopener" title="打开大屏全屏指挥模式：一键开始游戏（自动拉入学生端）并分步引导出题、答题与错题复盘">${QB_SVG.screen} 全屏模式 ↗</a>
          </div>
          <div class="qb-timer-bar">
            <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
              ${timerBadgeHtml(b.stage_ends_at, '当前环节倒计时', '', wbPausedRem)}
              <span style="font-size:12.5px;color:var(--qb-muted);">切换环节自动启表 · 暂停后点「继续计时」从冻结秒数精准续播 · 合计 ${totalMins} 分钟</span>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" class="qb-btn is-sm" data-qb-wb-timer="ext:3">+3 分钟</button>
              <button type="button" class="qb-btn is-sm" data-qb-wb-timer="ext:5">+5 分钟</button>
              <button type="button" class="qb-btn is-sm" data-qb-wb-timer="set:${plan[b.phase] || 10}">↻ 重置本环节（${plan[b.phase] || 10}分）</button>
              <button type="button" class="qb-btn is-sm ${wbTMeta.cls}" data-qb-wb-timer="${esc(wbTMeta.act)}">${wbTMeta.icon} ${esc(wbTMeta.label)}</button>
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
        ${renderScoreChartsHtml({ result: r, members, questions: qs, counts: liveCounts }, { isDark: false, clickableJump: false })}
        <div class="qb-q-list">${reviewQs.length ? reviewQs.map((q, i) => reviewCardHtml(q, i, { hideSensitive: false, projHref: `${screenUrl}&review=1&q=${q.id}` })).join('') : '<p style="color:var(--qb-muted);">尚无有效题目可供复盘。</p>'}</div>`;
    } else if (wb.subtab === 'scores') {
      subHtml = `
        ${b.phase === 'revealed'
          ? `${shieldBalanceDuelHtml(r, liveCounts, { isDark: false })}${cultivationRewardBannerHtml(r, b.award_log, { isDark: false })}`
          : duelScoreboardHtml(r, liveCounts, b.phase)}
        ${renderScoreChartsHtml({ result: r, members, questions: qs, counts: liveCounts }, { isDark: false, clickableJump: false })}
        <div class="qb-toolbar">
          <button type="button" class="qb-btn is-primary" data-qb-wb-xlsx>导出 Excel 成绩、题库与切屏明细（4 页）</button>
          <button type="button" class="qb-btn is-gold" data-qb-wb-docx>导出 Word 精选题目与解析集</button>
          <button type="button" class="qb-btn" data-qb-wb-refresh>↻ 刷新重算</button>
        </div>
        ${honorsHtml(r.top_authors, r.top_solvers)}`;
    } else if (wb.subtab === 'award') {
      const log = b.award_log || {};
      subHtml = `<div class="qb-card">
        <h3>攻防战修为奖励（揭晓时自动结算 · 与「修为境界」打通）</h3>
        <p style="font-size:13.5px;color:var(--qb-muted);margin-top:-2px;">进入「统计并揭晓最终分」时，系统已自动按默认规则记入 <code>ck_bonus（qbattle）</code>：<b>胜出一方所有学生各 +50 修为值</b>，<b>出的题目让对方做错人数最多的那位同学额外 +100 修为值</b>（若同在胜方则合计 +150）。后续若更正争议题或需微调分值，可在此一键同步重算，自动按本课堂去重覆盖不重复叠加。</p>
        <form data-qb-wb-award-form style="display:flex;gap:12px;flex-wrap:wrap;align-items:end;margin:14px 0;">
          <label style="font-size:13px;font-weight:600;">胜出一方全体学生（每人修为）<input class="qb-input" type="number" name="win_pts" min="0" max="200" value="${log.win_pts != null ? log.win_pts : 50}" style="width:140px;"></label>
          <label style="font-size:13px;font-weight:600;">让对方做错人数最多作者（额外修为）<input class="qb-input" type="number" name="mvp_pts" min="0" max="300" value="${log.mvp_pts != null ? log.mvp_pts : 100}" style="width:150px;"></label>
          <button type="submit" class="qb-btn is-gold"${b.phase !== 'revealed' ? ' disabled title="请先揭晓最终结果后再同步修为"' : ''}>同步／重算攻防战修为</button>
        </form>
        ${b.phase !== 'revealed' ? '<p style="font-size:13px;color:var(--qb-warn);">提示：完成废题投票并点击「⑤ 统计并揭晓最终分」后，系统将自动发放上述修为奖励。</p>' : ''}
        ${log.awarded_at ? `<div class="qb-banner is-ok" style="margin-top:12px;"><div><b>已于 ${esc(fmtTime(log.awarded_at))} 自动结算修为：</b>共 <b>${log.count || 0}</b> 位同学获奖（胜方每人 +${log.win_pts != null ? log.win_pts : 50}，错最多神题作者额外 +${log.mvp_pts != null ? log.mvp_pts : 100}；在「修为境界 → 结算」即可汇总入总修为）。</div></div>
          <div class="qb-table-wrap"><table class="qb-table"><thead><tr><th>学号</th><th>姓名</th><th>加分原因</th><th>发放修为</th></tr></thead>
          <tbody>${(log.items || []).map((it) => `<tr><td>${esc(it.sid)}</td><td><b>${esc(it.name)}</b></td><td>${esc(it.reason)}</td><td><b style="color:var(--qb-a);">+${it.points}</b></td></tr>`).join('')}</tbody></table></div>` : ''}
      </div>`;
    }

    panel.innerHTML = `<div class="qb-wb">
      ${stepperHtml(b.phase, b.stage_plan)}
      ${wbStateBanner}
      <div class="qb-wb-nav" role="tablist">
        <button type="button" class="qb-subtab" data-qb-wb-sub="flow" aria-selected="${wb.subtab === 'flow'}">流程与分组</button>
        <button type="button" class="qb-subtab" data-qb-wb-sub="review" aria-selected="${wb.subtab === 'review'}">题目与投票裁决${pendingN ? `<span class="qb-dot-cnt">${pendingN}</span>` : ''}</button>
        <button type="button" class="qb-subtab" data-qb-wb-sub="focus" aria-selected="${wb.subtab === 'focus'}">${QB_SVG.eye} 切屏监控（考试试点）${fs.switched_students ? `<span class="qb-dot-cnt">${fs.switched_students}</span>` : ''}</button>
        <button type="button" class="qb-subtab" data-qb-wb-sub="debrief" aria-selected="${wb.subtab === 'debrief'}">错题复盘</button>
        <button type="button" class="qb-subtab" data-qb-wb-sub="scores" aria-selected="${wb.subtab === 'scores'}">成绩与导出</button>
        <button type="button" class="qb-subtab" data-qb-wb-sub="award" aria-selected="${wb.subtab === 'award'}">修为奖励${b.award_log && b.award_log.count ? `<span class="qb-dot-cnt">${b.award_log.count}</span>` : ''}</button>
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
        if (b.stage_ends_at) wb.localPausedRem = null;
        else if (b.timer_paused_rem != null) wb.localPausedRem = Number(b.timer_paused_rem);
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
        const winPts = Math.max(0, Math.min(200, Number(f.elements.win_pts.value) || 0));
        const mvpPts = Math.max(0, Math.min(300, Number(f.elements.mvp_pts.value) || 0));
        const ok = await askConfirm({
          eyebrow: '修为奖励同步重算',
          title: '确认同步／重算本次攻防战修为？',
          tone: 'teal',
          icon: 'check',
          message: `胜出一方所有学生各 +${winPts} 修为值，出的题目让对方做错人数最多的同学额外 +${mvpPts} 修为值（按本课堂幂等覆盖更新，绝不重复叠加）。`,
          cancelText: '取消',
          okText: '确认同步',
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

      const wbGameAct = ev.target.closest('[data-qb-wb-game-act]');
      if (wbGameAct && wb.board) {
        const act = wbGameAct.dataset.qbWbGameAct;
        if (act === 'end') {
          const ok = await askConfirm({
            eyebrow: '结束本场攻防战',
            title: '确认结束本场「出题／答题攻防战」？',
            tone: 'danger',
            icon: 'warn',
            items: [
              { kind: 'warn', head: '停止后续提交与投票', body: '学生端将显示「游戏已结束」，不可再提交题目、交卷或投票，切屏监控同步关闭。' },
              { kind: 'safe', head: '保留成绩与导出', body: '已生成的成绩、可视化图表与 Excel/Word 导出均不受影响，必要时也可重新开启。' },
            ],
            cancelText: '再等等',
            okText: '确认结束游戏',
          });
          if (!ok) return;
        } else if (act === 'reopen') {
          const ok = await askConfirm({
            eyebrow: '重新开启攻防战',
            title: '确认重新开启本场攻防战？',
            tone: 'teal',
            icon: 'check',
            message: '重新开启后将解除结束状态并恢复当前环节的操作权限。',
            cancelText: '取消',
            okText: '确认重新开启',
          });
          if (!ok) return;
        }
        const cfg = { game_action: act };
        if (act === 'pause') {
          const curCd = formatCountdown(wb.board.stage_ends_at, wb.board.timer_paused_rem ?? wb.localPausedRem);
          if (curCd && curCd.sec > 0) { wb.localPausedRem = curCd.sec; cfg.remaining_sec = curCd.sec; }
        } else if (act === 'resume') {
          const rem = Number(wb.board.timer_paused_rem || wb.localPausedRem || 0);
          if (rem > 0) cfg.remaining_sec = rem;
          wb.localPausedRem = null;
        } else if (act === 'end') {
          wb.localPausedRem = null;
        }
        setWbStatus(act === 'pause' ? '正在暂停游戏……' : act === 'resume' ? '正在继续游戏……' : act === 'end' ? '正在结束游戏……' : '正在重新开启……');
        try {
          await wb.ctx.backend.rpc('ck_qb_stage', { p_classroom: rid, p_phase: wb.board.phase, p_config: cfg });
          setWbStatus(act === 'pause' ? '游戏已暂停，全班计时已冻结。' : act === 'resume' ? '游戏已恢复继续，倒计时精准续播！' : act === 'end' ? '本场攻防战已结束。' : '本场攻防战已重新开启。');
          await reloadWorkbench();
        } catch (e) { setWbStatus(errMsg(e)); }
        return;
      }

      const wbTm = ev.target.closest('[data-qb-wb-timer]');
      if (wbTm && wb.board) {
        const val = wbTm.dataset.qbWbTimer;
        const plan = { ...DEFAULT_STAGE_PLAN, ...(wb.board.stage_plan || {}) };
        let cfg = {};
        let doneMsg = '已更新并同步至学生端与大屏！';
        if (val === 'pause' || val === 'clear') {
          const curCd = formatCountdown(wb.board.stage_ends_at, wb.board.timer_paused_rem ?? wb.localPausedRem);
          const remSec = curCd && curCd.sec > 0 ? curCd.sec : 0;
          wb.localPausedRem = remSec > 0 ? remSec : null;
          cfg = { timer_action: 'pause', remaining_sec: remSec, clear_timer: true };
          doneMsg = remSec > 0 ? `已暂停倒计时（剩余 ${fmtSecMMSS(remSec)}），再次点击「继续计时」即可续播。` : '已暂停当前环节倒计时。';
        } else if (val === 'resume') {
          const remSec = Number(wb.board.timer_paused_rem || wb.localPausedRem || (plan[wb.board.phase] || 10) * 60);
          wb.localPausedRem = null;
          cfg = { timer_action: 'resume', remaining_sec: remSec, timer_minutes: Math.max(1, Math.ceil(remSec / 60)) };
          doneMsg = `已继续倒计时（剩余 ${fmtSecMMSS(remSec)}）并同步至全班！`;
        } else if (val.startsWith('ext:')) {
          const mins = Number(val.slice(4));
          if (wb.localPausedRem != null && !wb.board.stage_ends_at) wb.localPausedRem = Math.max(0, wb.localPausedRem + mins * 60);
          cfg = { extend_minutes: mins };
          doneMsg = `倒计时已延长 +${mins} 分钟。`;
        } else {
          wb.localPausedRem = null;
          cfg = { timer_minutes: Number(val.slice(4)) };
          doneMsg = `已开启 ${Number(val.slice(4))} 分钟倒计时。`;
        }
        setWbStatus('正在同步全班倒计时……');
        try {
          await wb.ctx.backend.rpc('ck_qb_stage', { p_classroom: rid, p_phase: wb.board.phase, p_config: cfg });
          setWbStatus(doneMsg);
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
    if (!tab.dataset.qbClickWired) {
      tab.dataset.qbClickWired = '1';
      tab.addEventListener('click', () => { if (wb.ctx) reloadWorkbench(); });
    }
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
