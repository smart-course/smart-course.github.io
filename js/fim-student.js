/* 研究生课程（《金融机构与市场》《金融伦理与项目实操》，kind＝session-html）学生页控制台与作答脚本（课次页、案例阅读页、讲义页、期中大厅共用）。
 * 2026-12-23（阶段 424）升级：学生页左下角控制台对齐本科课程（.clp-panel.clp-v2 形态与交互），
 *   不带任何修仙相关内容（无修为榜、灵根、修炼场、宗门、法宝、修为境界称号、距下一境界、修为说明），
 *   完整保留正常课堂互动与学习功能：
 *     · 头部：点名册编号（ck_my_roster_no）、姓名、学号·班级·课堂、字号三档调节（live-readable.js）、请假（live-leave.js）、悬停自动展开与点击固定（setupFold）；
 *     · 弹幕与表情：40 字弹幕发送（5 秒冷却）、表情盘（live-stickers.js）、我发过的弹幕列表与撤回（ck_my_danmaku / ck_withdraw_my_danmaku）、师赞提示；
 *     · 作答进度：已递交 X/Y 题、进度条、跳到下一道未递交的题、附页一键回到本次课页面；
 *     · 匿名建议箱：课程共建／课程疑问／纯唠嗑三标签提交、未读红点提醒、“我提过的建议”历史与师生往来回复（ck_my_feedback_history / ck_my_feedback_threads / ck_answer_feedback）；
 *     · 我的笔记：由 live-snotes.js 自动挂载面板入口（.sn-panelrow）及右下角“笔记”抽屉（支持四色划线、批注、板块＋笔记、云同步与 Word/Markdown/PDF 导出）；
 *     · 答题计时（fim-timer.js）、本堂作业递交情况、课后“这堂课感觉怎么样”与页尾建议箱照常保留。
 */
(function () {
  'use strict';
  const config = window.CLASS_LIVE_CONFIG;
  if (!config || config.provider === 'off' || !window.ClassLive) return;
  const params = new URLSearchParams(location.search);
  const previewRoom = Number(params.get('preview')) || 0;
  const PREVIEW = previewRoom > 0;        // 教师工作台“学生测试版”
  if (!PREVIEW && /staticrypt_pwd=/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search);
  let backend;
  try { backend = window.ClassLive.create(config); } catch (error) { console.warn('[课堂后台] 未启用：', error.message); return; }
  const Live = window.ClassLive;

  const STORE = 'classlive-student';
  const load = (key, fallback) => { try { const v = JSON.parse(localStorage.getItem(key) || 'null'); return v == null ? fallback : v; } catch (error) { return fallback; } };
  const save = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch (error) { /* 忽略 */ } };
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const esc = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const timeNow = () => new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false });
  const unit = config.unit;
  const QUESTIONS = config.questions || [];
  const TOTAL = Number(config.total) || QUESTIONS.length;
  const HERE = location.pathname.split('/').pop() || `${unit}.html`;
  const HUB = `${unit}.html`;
  const keyed = (url) => (window.FimKey ? window.FimKey.href(url) : url);

  // ---------- 课堂身份（首页登录时记在本机；同 live-student.js 的规则）
  const lastIdentity = PREVIEW ? {} : load(STORE, {});
  const unitIdentity = PREVIEW ? null : load(`${STORE}:${config.course}:${unit}`, null);
  const identity = PREVIEW ? { name: '王不凡', sid: 'WBF0001', class_name: '教师测试', group_name: '', classroom: previewRoom, course: config.course, chapter: unit, code: '' }
    : (lastIdentity.course === config.course && lastIdentity.chapter === unit) || !(unitIdentity && unitIdentity.classroom) ? lastIdentity : unitIdentity;
  const viewFlag = PREVIEW ? null : load(`classlive-view:${config.course}:${unit}`, null);
  const viewing = Boolean(viewFlag && (!identity.joined_at || Number(viewFlag.at) > Number(identity.joined_at)));
  const joined = !viewing && Boolean(identity.classroom && identity.name && identity.sid && identity.course === config.course && identity.chapter === unit);
  const AUDIT = joined && !PREVIEW && Boolean(identity.audit);
  const LOCAL_ONLY = PREVIEW || AUDIT;
  const joinUrl = () => '/' + (identity.code ? `?join=${encodeURIComponent(identity.code)}` : '');
  const room = Number(identity.classroom) || 0;
  const who = joined ? `${config.course}:${room}:${identity.sid}` : `${config.course}:guest`;
  const LOCKED_KEY = `fim-locked:${who}`;
  const DRAFT_KEY = `fim-draft:${who}`;
  const locked = load(LOCKED_KEY, {});
  const drafts = load(DRAFT_KEY, {});
  let stops = [];
  let closed = false;
  let relogin = false;

  const stampOf = (at) => {
    const ms = Date.parse(at);
    return Number.isNaN(ms) ? '' : new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(ms)).replace(/\//g, '-');
  };
  const notReady = (problem) => /PGRST202|42883|Could not find the function|does not exist|未知的后台函数/i.test(
    `${(problem && problem.code) || ''} ${(problem && problem.message) || problem || ''}`
  );

  // ---------- 页面级样式（横幅、页尾作业递交汇总、课后心情、计时器）
  const pageStyle = document.createElement('style');
  pageStyle.textContent = `
  .fim-banner { position: sticky; top: 0; z-index: 2147481000; padding: 9px 16px; background: #b65b34; color: #fff; font: 700 15px/1.5 "PingFang SC","Microsoft YaHei",sans-serif; text-align: center; }
  .fim-banner a { display: inline-block; margin: 0 3px; padding: 0 10px; border: 1px solid rgba(255,233,196,.6); border-radius: 999px; background: rgba(255,255,255,.14); color: #fff; text-decoration: none; }
  .fim-banner a:hover { background: rgba(255,255,255,.26); }
  .fim-subm { padding: 18px 20px; border: 1px solid #e2d6c3; border-radius: 14px; background: #fffdf8; }
  .fim-subm h3 { margin: 0 0 6px; font-size: 19px; }
  .fim-subm ul { margin: 8px 0 0; padding: 0; list-style: none; }
  .fim-subm li { display: flex; gap: 10px; padding: 6px 0; border-top: 1px dashed #e2d6c3; font-size: 15px; }
  .fim-subm li a { flex: 1 1 auto; min-width: 0; color: #1d5d58; }
  .fim-subm li small { flex: 0 0 auto; color: #8a8478; white-space: nowrap; }
  .fim-mood { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
  .fim-mood button { display: inline-flex; align-items: center; gap: 6px; min-height: 42px; padding: 0 16px; border: 1.5px solid #e2d6c3; border-radius: 999px; background: #fff; color: #26302d; font: 600 15.5px/1 inherit; cursor: pointer; }
  .fim-mood button.is-on { border-color: #1d5d58; background: #e3efec; color: #1d5d58; }
  .fim-mood button[disabled] { cursor: default; }
  .fim-mood button[disabled]:not(.is-on) { opacity: .55; }
  .fim-mood.is-done [data-mood-state] { color: #1d5d58; font-weight: 700; }
  ${window.FimTimer ? window.FimTimer.CSS : ''}
  @media print { .clp-panel, .fim-banner { display: none !important; } }
  `;
  document.head.appendChild(pageStyle);

  // ---------- 学生控制台样式（对齐本科 .clp-panel.clp-v2，采用清爽青绿学术配色，不含任何修仙元素）
  const panelStyle = document.createElement('style');
  panelStyle.dataset.readable = 'panel';
  panelStyle.textContent = `
  .clp-panel { position: fixed; z-index: 90; left: 16px; bottom: 18px; box-sizing: border-box; color: #201c18;
    font: 14px/1.5 -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif; }
  .clp-panel *, .clp-panel *::before, .clp-panel *::after { box-sizing: border-box; }
  .clp-panel.clp-v2 { --clp-head-bg: linear-gradient(135deg, #e7f6f1, #b6e0d2 68%, #93ccb9); --clp-head-ink: #143931; --clp-head-sub: #2f5e53; --clp-link: #1d5d58;
    --clp-accent: #1f6f61; --clp-accent-ink: #fff; --clp-border: #bddbd0; --clp-shadow: 0 18px 40px rgba(20,56,46,.18);
    --clp-bar: linear-gradient(90deg, #3ba389, #1f6f61); --clp-track: rgba(16,60,48,.13); --clp-input-border: #a3d2c3; --clp-ring: rgba(31,111,97,.18);
    display: flex; flex-direction: column; width: min(368px, calc(100vw - 32px)); max-height: calc(100vh - 36px); max-height: calc(100dvh - 36px); padding: 0; overflow: hidden;
    border: 1px solid var(--clp-border); border-radius: 16px; background: #fffcf6; box-shadow: var(--clp-shadow); }
  .clp-v2 .clp-head { position: relative; flex: 0 0 auto; padding: 10px 14px 8px; background: var(--clp-head-bg); color: var(--clp-head-ink); }
  .clp-v2 .clp-who { display: flex; flex-wrap: wrap; justify-content: flex-start; align-items: center; gap: 6px 7px; }
  .clp-no { display: inline-block; margin: 0; padding: 1px 8px; border-radius: 999px; color: #fff; background: #1d5d58; font-size: 12.5px; font-weight: 800; flex: 0 0 auto; }
  .clp-no[hidden] { display: none; }
  .clp-v2 .clp-name { flex: 1 1 1.2em; max-width: max-content; min-width: 0; overflow: hidden; font-size: 17px; font-weight: 800; white-space: nowrap; text-overflow: ellipsis; }
  .clp-audit-tag { margin-left: 4px; padding: 0 7px; border: 1px solid #6e8780; border-radius: 999px; color: #2b4942; background: rgba(255,255,255,.65); font-size: 12px; font-weight: 800; line-height: 1.6; }
  .clp-v2 .clp-links { display: flex; flex: 0 1 auto; flex-wrap: wrap; justify-content: flex-end; gap: 5px; min-width: 0; max-width: 100%; margin-left: auto; }
  .clp-link { display: inline-flex; align-items: center; gap: 4px; padding: 3px 10px 3px 8px; border: 1px solid var(--clp-chip-line, rgba(29,93,88,.3)); border-radius: 999px;
    background: var(--clp-chip-bg, rgba(255,255,255,.58)); color: var(--clp-chip-ink, #1d5d58); font: inherit; font-size: 12.5px; font-weight: 700; line-height: 1.35;
    text-decoration: none; cursor: pointer; white-space: nowrap; transition: background-color .15s ease, border-color .15s ease, transform .15s ease, box-shadow .15s ease; }
  .clp-link:hover { background: var(--clp-chip-bg-hover, rgba(255,255,255,.88)); border-color: var(--clp-chip-line-hover, rgba(29,93,88,.55)); transform: translateY(-1px); box-shadow: 0 3px 8px rgba(24,52,44,.1); }
  .clp-link:active { transform: none; box-shadow: none; }
  .clp-link:focus-visible { outline: 2px solid var(--clp-chip-ink, #1d5d58); outline-offset: 2px; }
  .clp-v2 .clp-head .clp-link { padding: 2px 8px 2px 6px; gap: 3px; font-size: 12px; }
  .clp-link[data-cl-font]::before, .clp-link[data-cl-leave]::before, .clp-link[data-cl-fold]::before, .clp-link[data-cl-switch]::before {
    content: ''; flex: none; width: 1.08em; height: 1.08em; background: currentColor; -webkit-mask: var(--clp-ico) center / contain no-repeat; mask: var(--clp-ico) center / contain no-repeat; transition: transform .2s ease; }
  .clp-link[data-cl-font] { --clp-ico: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M3.5 19 8.5 6l5 13M5.3 14.5h6.4'/%3E%3Cpath d='m14.5 19 3.25-8 3.25 8M15.7 16h4.1'/%3E%3C/svg%3E"); }
  .clp-link[data-cl-leave] { --clp-ico: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Crect x='3.5' y='5' width='17' height='15.5' rx='2.5'/%3E%3Cpath d='M3.5 10h17M8 3v4M16 3v4'/%3E%3C/svg%3E"); }
  .clp-link[data-cl-fold] { --clp-ico: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E"); }
  .clp-panel.is-folded .clp-link[data-cl-fold]::before { transform: rotate(180deg); }
  .clp-link[data-cl-switch] { --clp-ico: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='2.1' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M14 4h3.5A2.5 2.5 0 0 1 20 6.5v11a2.5 2.5 0 0 1-2.5 2.5H14'/%3E%3Cpath d='m10 16-4-4 4-4M6 12h10'/%3E%3C/svg%3E"); }
  .clp-v2 .clp-sub { display: flex; align-items: center; gap: 8px; margin-top: 3px; color: var(--clp-head-sub); font-size: 12.5px; }
  .clp-v2 .clp-sub > span { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .clp-v2 .clp-body { flex: 1 1 auto; min-height: 0; overflow: auto; }
  .clp-panel.is-folded .clp-body { display: none; }
  .clp-v2 .clp-sec { padding: 10px 14px; }
  .clp-v2 .clp-sec[hidden] { display: none; }
  .clp-v2 .clp-sec + .clp-sec { border-top: 1px dashed rgba(70,51,34,.16); }
  .clp-v2 .clp-sec-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 4px 8px; margin-bottom: 6px; }
  .clp-v2 .clp-sec-title, .clp-v2 .clp-count { font-size: 15px; font-weight: 800; white-space: nowrap; }
  .clp-v2 .clp-sec-note { color: #7e756a; font-size: 12px; }
  .clp-v2 .clp-sec-note[data-state=ok] { color: #1d6b57; font-weight: 700; }
  .clp-audit p { margin: 0; padding: 8px 10px; border-radius: 10px; background: #f2efe8; color: #4a4038; font-size: 13px; line-height: 1.6; }
  .clp-relogin { margin: 0 0 8px; padding: 8px 10px; border: 1.5px solid #e2a08a; border-radius: 8px; background: #fff1ec; color: #7a2a14; font-size: 13px; line-height: 1.55; }
  .clp-relogin[hidden] { display: none; }
  .clp-relogin a { display: inline-block; margin-left: 4px; color: #a4492d; font-weight: 800; }
  .clp-v2 .clp-danmaku { display: flex; gap: 8px; margin: 0; padding: 0; border: 0; }
  .clp-v2 .clp-dm-field { display: flex; flex: 1 1 auto; min-width: 0; border-radius: 12px; }
  .clp-v2 .clp-danmaku input { flex: 1 1 auto; min-width: 0; height: 40px; padding: 0 12px; border: 1.5px solid var(--clp-input-border); border-radius: 12px; background: #fff; font: inherit; font-size: 15px; color: #201c18; }
  .clp-v2 .clp-danmaku input:focus { outline: none; border-color: #1f6f61; box-shadow: 0 0 0 3px var(--clp-ring); }
  .clp-v2 .clp-danmaku button { flex: 0 0 auto; min-width: 72px; height: 40px; padding: 0 14px; border: 0; border-radius: 12px; color: var(--clp-accent-ink); background: var(--clp-accent); font: 800 15px/1 inherit; cursor: pointer; }
  .clp-v2 .clp-danmaku button[disabled] { opacity: .55; cursor: default; }
  .clp-v2 .clp-dm-meta { display: flex; justify-content: space-between; gap: 10px; margin-top: 5px; color: #8a7f74; font-size: 12px; }
  .clp-hint { margin: 0; color: #6d6259; font-size: 12.5px; line-height: 1.5; }
  .clp-hint[data-state=ok] { color: #1d6b57; font-weight: 700; }
  .clp-hint[data-state=error] { color: #a4492d; font-weight: 700; }
  .clp-stk-open { display: inline-flex; align-items: center; gap: 3px; margin-left: auto; padding: 1px 11px 1px 3px; border: 1.5px solid rgba(184,134,43,.58); border-radius: 999px;
    background: linear-gradient(180deg, #fff8e1, #f6e2a8); color: #5a3a00; font: 800 13px/1.2 inherit; cursor: pointer; }
  .clp-stk-open img { width: 24px; height: 24px; }
  .clp-stk-open[aria-expanded="true"] { background: #f2c64f; border-color: #b8801a; }
  .clp-stk-box { margin: 8px 0 4px; padding: 8px 6px 6px; border: 1.5px solid rgba(184,134,43,.45); border-radius: 12px; background: #fffaf0; }
  .clp-stk-box[hidden] { display: none; }
  .clp-stk-head { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 2px 8px; margin: 0 4px 6px; color: #8a7f74; font-size: 12px; }
  .clp-stk-tabs { display: inline-flex; flex-wrap: wrap; gap: 5px; }
  .clp-stk-tab { padding: 2px 11px; border: 1.5px solid rgba(184,134,43,.5); border-radius: 999px; background: #fff; color: #8a5a1a; font: 800 12px/1.5 inherit; cursor: pointer; }
  .clp-stk-tab[aria-selected="true"] { background: #f2c64f; border-color: #b8801a; color: #3e2400; }
  .clp-stk-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(88px, 1fr)); gap: 4px; max-height: 320px; overflow-y: auto; overscroll-behavior: contain; }
  .clp-stk { display: grid; justify-items: center; min-width: 0; padding: 4px 1px 3px; border: 1px solid transparent; border-radius: 10px; background: none; color: #4a3f36;
    font: 700 11.5px/1.25 inherit; cursor: pointer; }
  .clp-stk:hover, .clp-stk:focus-visible { border-color: rgba(184,134,43,.65); background: #fff; outline: 0; }
  .clp-stk-img { width: 74px; height: 74px; }
  .clp-stk span { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .clp-stk-grid.is-cooling .clp-stk { opacity: .45; cursor: default; }
  .clp-stk-in { width: 44px; height: 44px; margin: -8px 1px; vertical-align: middle; }
  .clp-v2 .clp-progress { margin: 0; border-top: 1px dashed rgba(70,51,34,.16); }
  .clp-v2 .clp-prog { height: 7px; margin: 0; border-radius: 999px; background: #ece4d6; overflow: hidden; }
  .clp-v2 .clp-prog[hidden] { display: none; }
  .clp-v2 .clp-prog i { display: block; width: 0; height: 100%; border-radius: 999px; background: var(--clp-bar); transition: width .35s ease; }
  .clp-tools { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 8px; }
  .clp-tools:empty { display: none; }
  .clp-tools button { height: 34px; padding: 0 12px; border: 1px solid rgba(31,111,97,.42); border-radius: 10px; color: #1d5d58; background: #fff; font: 700 13.5px/1 inherit; white-space: nowrap; cursor: pointer; }
  .clp-tools button.is-main { flex: 1 1 auto; border-color: #1f6f61; color: #fff; background: #1f6f61; font-size: 14px; }
  .clp-tools button[disabled] { opacity: .55; cursor: default; }
  .clp-tools button[hidden] { display: none; }
  .clp-note-warn { margin: 8px 0 0; padding: 7px 10px; border-radius: 8px; background: #f7e6da; color: #8a3f22; font-size: 13px; }
  .clp-note-warn a { color: #8a3f22; font-weight: 700; }
  .clp-v2 .clp-fbrow { padding: 0 14px 10px; }
  .clp-v2 .clp-progress[hidden] + .clp-fbrow { padding-top: 10px; border-top: 1px dashed rgba(70,51,34,.16); }
  .clp-fbbtn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; width: 100%; min-width: 0; min-height: 34px; padding: 3px 12px; border: 1px solid #9dbbe6; border-radius: 10px;
    color: #1f4f93; background: linear-gradient(180deg, #f4f8ff, #dfeafa); box-shadow: inset 0 1px 0 rgba(255,255,255,.9);
    font: 800 12.5px/1.4 inherit; white-space: nowrap; overflow: hidden; cursor: pointer; transition: border-color .15s, background .15s; }
  .clp-fbbtn small { min-width: 0; overflow: hidden; text-overflow: ellipsis; color: #4b6f9f; font-size: 11.5px; font-weight: 700; }
  .clp-fbbtn:hover, .clp-fbbtn:focus-visible { border-color: #3f7cd2; background: linear-gradient(180deg, #eaf2ff, #d2e2f8); outline: none; }
  .clp-fbbtn svg { width: 15px; height: 15px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
  .clp-fbbtn-ico { position: relative; display: inline-flex; flex: 0 0 auto; }
  .clp-fbbtn-dot { position: absolute; top: -8px; right: -10px; min-width: 17px; height: 17px; padding: 0 4px; border-radius: 999px; background: #e0352b;
    color: #fff; font-style: normal; font-size: 11px; font-weight: 800; line-height: 17px; text-align: center; box-shadow: 0 0 0 2px #fff, 0 2px 6px rgba(224,53,43,.4); }
  .clp-fbbtn-dot[hidden] { display: none; }
  .clp-fbbtn.has-unread { border-color: #e3a29b; }
  .clp-fbbtn.has-unread .clp-fbbtn-ico { margin-right: 5px; }
  .clp-fbbtn.has-unread small { color: #c2322a; }
  .clp-v2 .clp-foot { position: relative; padding: 8px 14px 10px; border-top: 1px solid rgba(70,51,34,.12); }
  .clp-mydm { margin: 0; }
  .clp-mydm[hidden] { display: none; }
  .clp-mydm summary { cursor: pointer; color: #1d5d58; font-size: 13px; font-weight: 700; }
  .clp-mydm-list { display: grid; gap: 5px; max-height: 190px; margin: 6px 0 0; padding: 0; overflow: auto; list-style: none; }
  .clp-mydm-list li { display: flex; gap: 6px; align-items: flex-start; padding: 5px 7px; border-radius: 6px; background: rgba(70,51,34,.05); font-size: 13px; line-height: 1.45; }
  .clp-mydm-list li > span { flex: 1 1 auto; min-width: 0; overflow-wrap: anywhere; }
  .clp-mydm-list b { margin-right: 4px; padding: 0 5px; border-radius: 4px; color: #1d5d58; background: #e4efeb; font-size: 11.5px; }
  .clp-mydm-list em { display: block; color: #6d6259; font-size: 11.5px; font-style: normal; }
  .clp-mydm-list button { flex: 0 0 auto; padding: 2px 7px; border: 1px solid rgba(164,73,45,.4); border-radius: 5px; color: #a4492d; background: #fff; font: inherit; font-size: 12px; cursor: pointer; }
  .clp-mydm-list button.is-confirm { color: #fff; background: #a4492d; }
  .clp-mydm-list button[disabled] { opacity: .6; cursor: default; }
  .clp-v2 .clp-out { display: flex; justify-content: flex-end; gap: 8px; margin-top: 7px; padding-top: 7px; border-top: 1px dashed rgba(70,51,34,.15); }
  .clp-v2 .clp-mydm[hidden] ~ .clp-out { margin-top: 0; padding-top: 0; border-top: 0; }
  .clp-v2 .clp-out .clp-link { --clp-chip-ink: #5d6a65; --clp-chip-bg: rgba(93,106,101,.08); --clp-chip-line: rgba(93,106,101,.28); --clp-chip-bg-hover: rgba(93,106,101,.15); --clp-chip-line-hover: rgba(93,106,101,.48); font-size: 12.5px; }
  .clp-v2 .clp-out .clp-hub-link { --clp-chip-ink: #1d5d58; --clp-chip-bg: rgba(29,93,88,.08); --clp-chip-line: rgba(29,93,88,.32); --clp-chip-bg-hover: rgba(29,93,88,.15); --clp-chip-line-hover: rgba(29,93,88,.55); }
  .clp-v2 .clp-mini { display: none; position: relative; place-items: center; width: 46px; height: 46px; padding: 0; border: 1.5px solid #1b5c50; border-radius: 50%;
    color: #f4fffb; background: radial-gradient(circle at 35% 30%, #8cdbc3, #2f967d 56%, #1d6b58); box-shadow: 0 6px 16px rgba(16,52,44,.25);
    font: 800 18px/1 -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif; text-shadow: 0 1px 1px rgba(10,50,40,.5); cursor: pointer; }
  .clp-mini-fb { position: absolute; top: -6px; right: -8px; min-width: 18px; height: 18px; padding: 0 4px; border-radius: 999px; background: #e0352b; color: #fff;
    font: 800 11px/18px -apple-system, "PingFang SC", sans-serif; font-style: normal; text-align: center; text-shadow: none; box-shadow: 0 0 0 2px #fff; }
  .clp-mini-fb[hidden] { display: none; }
  .clp-head-fb { display: inline-flex; align-items: center; gap: 3px; margin: 0 2px 0 4px; padding: 1px 8px 1px 6px; border: 0; border-radius: 999px; background: #e0352b; color: #fff;
    font: 800 12px/1.6 inherit; cursor: pointer; box-shadow: 0 1px 4px rgba(224,53,43,.35); }
  .clp-head-fb svg { width: 13px; height: 13px; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; }
  .clp-head-fb[hidden], .clp-panel:not(.is-folded) .clp-head-fb { display: none; }
  .clp-font-pop { position: absolute; z-index: 6; top: 46px; right: 10px; display: flex; align-items: center; gap: 6px; padding: 8px 10px;
    border: 1px solid rgba(29,93,88,.24); border-radius: 12px; background: #fffdf8; color: #26302d; box-shadow: 0 10px 28px rgba(0,0,0,.18); font-size: 13.5px; font-weight: 800; }
  .clp-font-pop[hidden] { display: none; }
  .clp-font-pop button { min-width: 46px; height: 32px; padding: 0 10px; border: 1px solid #cdd8d4; border-radius: 999px; background: #fff; color: #26302d; font: 800 13.5px/1 inherit; cursor: pointer; }
  .clp-font-pop button[data-font="0"] { font-size: 13px; }
  .clp-font-pop button[data-font="1"] { font-size: 15px; }
  .clp-font-pop button[data-font="2"] { font-size: 17px; }
  .clp-font-pop button.is-on { border-color: #1d5d58; background: #1d5d58; color: #fff; }
  @media (min-width: 701px) {
    .clp-panel.clp-v2.is-folded { width: 280px; }
    .clp-v2.is-folded .clp-head { padding: 8px 14px 7px; }
    .clp-v2.is-folded .clp-sub, .clp-v2.is-folded [data-cl-font], .clp-v2.is-folded [data-cl-leave], .clp-v2.is-folded .clp-font-pop { display: none; }
  }
  @media (max-width: 700px), (orientation: landscape) and (max-height: 520px) {
    .clp-panel { left: 10px; bottom: 12px; }
    .clp-panel:not(.is-folded) { bottom: 8px !important; max-height: calc(100vh - 16px) !important; max-height: calc(100dvh - 16px) !important; }
    .clp-panel.clp-v2.is-folded { width: auto; max-height: none; padding: 0; border: 0; background: none; box-shadow: none; overflow: visible; }
    .clp-panel.clp-v2.is-folded > :not(.clp-mini) { display: none; }
    .clp-panel.clp-v2.is-folded > .clp-mini { display: grid; }
  }
  .clp-panel.clp-v2.is-folded.clp-bubble { width: auto; max-height: none; padding: 0; border: 0; background: none; box-shadow: none; overflow: visible; }
  .clp-panel.clp-v2.is-folded.clp-bubble > :not(.clp-mini) { display: none; }
  .clp-panel.clp-v2.is-folded.clp-bubble > .clp-mini { display: grid; }
  .clp-fbr { box-sizing: border-box; width: min(560px, calc(100vw - 24px)); max-height: calc(100dvh - 32px); padding: 0; border: 0; border-radius: 18px; background: #fffdf8; color: #2a2118; box-shadow: 0 24px 60px rgba(40,24,8,.32); }
  .clp-fbr::backdrop { background: rgba(20,14,8,.45); }
  .clp-fbr-inner { display: grid; gap: 14px; max-height: calc(100dvh - 32px); overflow: auto; padding: 22px 22px 18px; box-sizing: border-box; }
  .clp-fbr h2 { margin: 0; font-size: 20px; line-height: 1.4; color: #1d5d58; }
  .clp-fbr-note { margin: -6px 0 0; color: #7a6f63; font-size: 13px; line-height: 1.6; }
  .clp-fbr-item { display: grid; gap: 10px; padding: 14px; border: 1px solid rgba(70,51,34,.14); border-radius: 14px; background: #fff; }
  .clp-fbr-mine { display: flex; flex-wrap: wrap; gap: 4px 10px; align-items: baseline; margin: 0; font-weight: 800; font-size: 14px; color: #6d6259; }
  .clp-fbr-mine small { font-weight: 400; color: #8a7f74; }
  .clp-fbr-item blockquote { margin: 0; padding: 8px 12px; border-left: 3px solid #c9b48a; border-radius: 0 8px 8px 0; background: #faf5ea; font-size: 15px; line-height: 1.75; white-space: pre-wrap; }
  .clp-fbr-chat { display: grid; gap: 8px; }
  .clp-fbr-bubble { max-width: 86%; padding: 8px 12px; border-radius: 14px; font-size: 15px; line-height: 1.7; white-space: pre-wrap; overflow-wrap: anywhere; }
  .clp-fbr-bubble b { display: block; font-size: 12px; opacity: .75; }
  .clp-fbr-bubble small { display: block; margin-top: 2px; font-size: 11px; opacity: .7; }
  .clp-fbr-bubble.is-teacher { justify-self: start; border-bottom-left-radius: 4px; background: #e4efeb; color: #173f3b; }
  .clp-fbr-bubble.is-teacher.is-new { box-shadow: 0 0 0 2px rgba(35,101,95,.35); }
  .clp-fbr-bubble.is-me { justify-self: end; border-bottom-right-radius: 4px; background: #f5e7df; color: #5a2a17; }
  .clp-fbr-form { display: grid; grid-template-columns: 1fr auto; gap: 8px; align-items: end; }
  .clp-fbr-form textarea { box-sizing: border-box; width: 100%; min-height: 64px; padding: 8px 10px; border: 1px solid rgba(70,51,34,.25); border-radius: 10px; font: inherit; font-size: 15px; resize: vertical; }
  .clp-fbr-form button, .clp-fbr-close { min-height: 44px; padding: 0 18px; border: 0; border-radius: 12px; background: #1d5d58; color: #fff; font: inherit; font-weight: 800; cursor: pointer; }
  .clp-fbr-form button[disabled] { opacity: .55; cursor: default; }
  .clp-fbr-status { grid-column: 1 / -1; min-height: 1em; margin: 0; color: #1d5d58; font-size: 13px; }
  .clp-fbr-status.is-error { color: #a4492d; }
  .clp-fbr-tools { grid-column: 1 / -1; display: flex; align-items: center; gap: 8px; }
  .clp-fbr-tools:empty { display: none; }
  .clp-fbr-form .stk-tray, .clp-fbr-form .stk-preview { grid-column: 1 / -1; margin-top: 0; }
  .clp-fbr-item blockquote .stk-inline, .clp-fbr-bubble .stk-inline { width: 3em; height: 3em; }
  .clp-fbr-close { justify-self: end; min-width: 120px; background: #6d6259; }
  .clp-zan { position: fixed; z-index: 2147483001; left: 50%; top: 42%; display: grid; justify-items: center; gap: 12px; transform: translate(-50%, -50%); pointer-events: none; }
  .clp-zan-seal { display: grid; place-items: center; width: 112px; height: 112px; border: 5px solid #c8281e; border-radius: 14px; color: #c8281e; background: rgba(255,244,224,.94);
    box-shadow: inset 0 0 0 4px rgba(255,244,224,.94), inset 0 0 0 7px #c8281e, 0 14px 34px rgba(0,0,0,.28); font: 700 40px/1.05 "Kaiti SC", STKaiti, KaiTi, serif; text-align: center;
    animation: clp-zan-stamp 2.8s ease-out forwards; }
  .clp-zan-text { max-width: min(86vw, 380px); padding: 8px 14px; border-radius: 10px; background: rgba(32,28,24,.9); color: #fff4e0; text-align: center;
    font: 800 14.5px/1.55 -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif; animation: clp-zan-fade 2.8s ease-out forwards; }
  .clp-zan-text small { display: block; color: #e6c98e; font-weight: 700; font-size: 12.5px; }
  @keyframes clp-zan-stamp { 0% { transform: scale(2.4) rotate(-26deg); opacity: 0; } 16% { transform: scale(.9) rotate(-14deg); opacity: 1; } 24% { transform: scale(1.05) rotate(-14deg); }
    30%, 82% { transform: scale(1) rotate(-14deg); opacity: 1; } 100% { transform: scale(1) rotate(-14deg); opacity: 0; } }
  @keyframes clp-zan-fade { 0%, 14% { opacity: 0; transform: translateY(8px); } 28%, 82% { opacity: 1; transform: none; } 100% { opacity: 0; } }
  `;
  document.head.appendChild(panelStyle);

  // ---------- 顶部提示：没登录、只查看、教师测试、旁听
  function banner(html) {
    let bar = $('.fim-banner');
    if (!html) { if (bar) bar.remove(); return; }
    if (!bar) { bar = document.createElement('div'); bar.className = 'fim-banner'; document.body.insertBefore(bar, document.body.firstChild); }
    bar.innerHTML = html;
  }
  function paintBanner() {
    if (PREVIEW) banner('教师测试页：身份是“王不凡”，作答只保存在这台设备上，不交到后台。');
    else if (relogin) banner(`请回“我的课堂”重新进入本次课：要核对身份（点名册＋个人密码）。<a href="${joinUrl()}">去“我的课堂”</a>`);
    else if (viewing) banner('这是以前的课堂：可以查看，不能递交。');
    else if (!joined) banner('还没有进入课堂：请在<a href="/">首页</a>用姓名、学号和个人密码登录，从“我的课堂”进入本次课，才能递交。');
    else if (AUDIT) banner('你是旁听：可以看内容、做题，“递交”只在这台设备上锁定答案，不交给老师。');
    else if (closed) banner('本课堂已结束提交：可以查看，不能再递交。');
    else banner('');
  }

  // ---------- 题目作答与锁定
  const boxes = new Map();
  const readValue = (box) => {
    const el = box.el;
    if (box.type === 'single' || box.type === 'judge') { const on = $('input:checked', el); return on ? Number(on.value) : null; }
    if (box.type === 'multi') { const on = $$('input:checked', el).map((i) => Number(i.value)).sort((a, b) => a - b); return on.length ? on : null; }
    if (box.type === 'num') {
      const raw = $('.fq-num', el).value.trim();
      const tidy = raw.replace(/[０-９．]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xFEE0)).replace(/[－−–—]/g, '-').replace(/[％%\s,，]/g, '');
      return raw ? (Number.isFinite(Number(tidy)) && tidy !== '' ? tidy : raw) : null;
    }
    const text = $('.fq-text', el).value.trim();
    return text || null;
  };
  const writeValue = (box, value) => {
    const el = box.el;
    if (value == null) return;
    if (box.type === 'single' || box.type === 'judge') $$('input', el).forEach((i) => { i.checked = Number(i.value) === Number(value); });
    else if (box.type === 'multi') $$('input', el).forEach((i) => { i.checked = Array.isArray(value) && value.map(Number).includes(Number(i.value)); });
    else if (box.type === 'num') $('.fq-num', el).value = String(value);
    else $('.fq-text', el).value = String(value);
  };
  const paintOptions = (box) => $$('.fq-opt', box.el).forEach((label) => label.classList.toggle('is-on', $('input', label).checked));
  const problemOf = (box, value) => {
    if (value == null) return box.type === 'text' ? '先写下你的回答' : box.type === 'num' ? '先填上数' : '先选好答案';
    if (box.type === 'num' && !Number.isFinite(Number(value))) return '请填数字（亏损填负数，如 -900）';
    if (box.type === 'text' && String(value).length < box.min) return `至少写${box.min}个字（现在${String(value).length}个字）`;
    return '';
  };

  function paintBox(key) {
    const box = boxes.get(key);
    if (!box) return;
    const el = box.el;
    const foot = $('[data-fq-foot]', el);
    const done = locked[key];
    const stopped = !done && Live.isStopped(stops, key);
    el.classList.toggle('is-locked', Boolean(done));
    $$('input, textarea', el).forEach((input) => { input.disabled = Boolean(done) || !joined || viewing; });
    paintOptions(box);
    if (done) {
      foot.innerHTML = `<span class="fq-state is-ok">已递交${done.at ? ` ${esc(stampOf(done.at))}` : ''}${done.far ? '（在别的设备上递交的，这里不显示内容）' : ''}${LOCAL_ONLY ? '（只在本机）' : ''}</span>`;
      return;
    }
    if (!joined || viewing) { foot.innerHTML = '<span class="fq-state">登录本课堂以后才能作答和递交</span>'; return; }
    if (stopped) { foot.innerHTML = '<span class="fq-state is-bad">老师已停止递交这道题</span>'; return; }
    if (closed && !LOCAL_ONLY) { foot.innerHTML = '<span class="fq-state is-bad">本课堂已结束提交</span>'; return; }
    if (!$('.fq-send', foot)) {
      foot.innerHTML = `<button type="button" class="fq-send">递交</button><span class="fq-state" data-fq-state>递交后不能修改</span>${box.type === 'text' ? '<span class="fq-count" data-fq-count></span>' : ''}`;
    }
    const count = $('[data-fq-count]', foot);
    if (count) count.textContent = `${$('.fq-text', el).value.trim().length}字`;
  }

  let confirming = null;
  function resetConfirm() {
    if (!confirming) return;
    clearTimeout(confirming.timer);
    const box = boxes.get(confirming.key);
    const button = box && $('.fq-send', box.el);
    if (button) { button.classList.remove('is-confirm'); button.textContent = '递交'; }
    confirming = null;
  }
  const setState = (box, text, bad) => { const s = $('[data-fq-state]', box.el); if (s) { s.textContent = text; s.className = `fq-state${bad ? ' is-bad' : ''}`; } };

  function lock(key, value, at, far) {
    locked[key] = { v: value, at: at || new Date().toISOString(), ...(far ? { far: true } : {}) };
    save(LOCKED_KEY, locked);
    if (drafts[key] !== undefined) { delete drafts[key]; save(DRAFT_KEY, drafts); }
    paintBox(key);
    paintAll();
    document.dispatchEvent(new CustomEvent('fim:submitted', { detail: { key } }));
  }

  async function submit(key) {
    const box = boxes.get(key);
    const value = readValue(box);
    const problem = problemOf(box, value);
    if (problem) { resetConfirm(); setState(box, problem, true); return; }
    const button = $('.fq-send', box.el);
    if (!confirming || confirming.key !== key) {
      resetConfirm();
      button.classList.add('is-confirm');
      button.textContent = '确认递交？';
      setState(box, '再点一次确认；递交后不能修改', false);
      confirming = { key, timer: setTimeout(resetConfirm, 4000) };
      return;
    }
    resetConfirm();
    if (LOCAL_ONLY) { lock(key, value); return; }
    button.disabled = true;
    button.textContent = '正在递交……';
    try {
      const res = await backend.rpc('ck_submit_answer', { p_classroom: room, p_unit: unit, p_name: identity.name, p_sid: identity.sid,
        p_class: identity.class_name || '', p_group: identity.group_name || '', p_key: key, p_value: value, p_total: TOTAL });
      const row = Array.isArray(res) ? res[0] : res;
      if (row && row.accepted === false) lock(key, null, '', true);
      else lock(key, value);
      if (row && Array.isArray(row.keys)) syncKeys(row.keys.map((k) => ({ key: k })));
    } catch (error) {
      button.disabled = false;
      button.textContent = '递交';
      const text = String((error && error.message) || error || '');
      if (/重新登录/.test(text)) { relogin = true; paintBanner(); paintAll(); setState(box, '请回“我的课堂”重新进入后再递交（已写的内容留在本机）', true); }
      else if (/停止递交/.test(text)) { await loadStops(); }
      else if (/截止/.test(text)) setState(box, '已过递交截止时间', true);
      else if (Live.isClosedError(error)) { closed = true; paintBanner(); paintAll(); }
      else setState(box, '没有递交成功，请检查网络后再点一次', true);
    }
  }

  function setupBoxes() {
    $$('.fq[data-fq]').forEach((el) => {
      const key = el.dataset.fq;
      const box = { el, type: el.dataset.type, min: Number(el.dataset.min) || 0 };
      boxes.set(key, box);
      if (locked[key] && locked[key].v != null) writeValue(box, locked[key].v);
      else if (drafts[key] !== undefined) writeValue(box, drafts[key]);
      let timer = 0;
      const remember = () => {
        if (locked[key]) return;
        clearTimeout(timer);
        timer = setTimeout(() => { const v = readValue(box); if (v == null) delete drafts[key]; else drafts[key] = v; save(DRAFT_KEY, drafts); }, 300);
        paintOptions(box);
        if (confirming && confirming.key === key) resetConfirm();
        const count = $('[data-fq-count]', el);
        if (count) count.textContent = `${$('.fq-text', el).value.trim().length}字`;
        const s = $('[data-fq-state]', el);
        if (s && s.classList.contains('is-bad')) setState(box, '递交后不能修改', false);
      };
      el.addEventListener('input', remember);
      el.addEventListener('change', remember);
      el.addEventListener('click', (event) => { if (event.target.closest('.fq-send')) submit(key); });
      ['keydown', 'keyup', 'keypress'].forEach((type) => el.addEventListener(type, (event) => event.stopPropagation()));
      paintBox(key);
    });
  }

  // ---------- 进度跳转与匿名建议箱辅助
  const doneCount = () => QUESTIONS.filter((q) => locked[q.key]).length;
  const nextOpen = () => QUESTIONS.find((q) => !locked[q.key] && !Live.isStopped(stops, q.key));
  const anchorOf = (q) => `q-${q.key.replace(/\./g, '-')}`;
  function goTo(q) {
    if (q.page !== HERE) { location.href = keyed(`${q.page}#${anchorOf(q)}`); return; }
    const el = document.getElementById(anchorOf(q));
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.classList.remove('is-flash'); void el.offsetWidth; el.classList.add('is-flash');
  }

  const FBX = Live.feedbackBox || null;
  const FBT = FBX ? FBX.texts(false, true) : null;
  const sessionNo = String(config.session || '01').padStart(2, '0');
  const sessionLabel = (no) => (!no || no === '00' ? '' : `第${Number(no) || no}次课`);
  const fbStk = (text) => (Live.stickers ? Live.stickers.html(text, null, 'stk-inline') : esc(text));
  function fbStkAttach(root, formSel, toolsSel) {
    if (!Live.stickers || !Live.stickers.attach) return;
    root.querySelectorAll(formSel).forEach((form) => {
      const tools = form.querySelector(toolsSel);
      const area = form.querySelector('textarea');
      if (tools && area) Live.stickers.attach(area, { host: tools, after: tools });
    });
  }
  function feedbackStyle() {
    if (!FBX || document.querySelector('style[data-fim-fb]')) return;
    const css = document.createElement('style');
    css.dataset.fimFb = '';
    css.textContent = FBX.css;
    document.head.appendChild(css);
  }
  async function sendFeedback(kind, text) {
    try {
      await backend.rpc('ck_submit_feedback', { p_classroom: room, p_case: sessionNo, p_text: text, p_kind: kind });
    } catch (error) {
      const message = String((error && error.message) || error || '');
      throw Object.assign(new Error(message), { userMessage: /重新登录|进入课堂/.test(message) ? '请回“我的课堂”重新进入后再提交。' : '没有提交成功，请稍后再试。' });
    }
    const name = (FBT.kinds.find((k) => k.key === kind) || {}).name || '';
    return `已匿名提交到“${name}”，谢谢。还可以再写一条，记得先选标签。`;
  }

  // ---------- 学生控制台（对齐本科 .clp-panel.clp-v2，无修仙项）
  let panel = null;
  let fbBadge = null;
  let scheduleLikes = null;

  function fontChoices() {
    const R = window.ClassReadable;
    if (!R) return '';
    return `<div class="clp-font-pop" data-cl-font-choices hidden role="group" aria-label="字号"><span>字号</span>${R.LEVELS.map((name, i) =>
      `<button type="button" data-font="${i}" class="${R.level() === i ? 'is-on' : ''}" aria-pressed="${R.level() === i}">${esc(name)}</button>`).join('')}</div>`;
  }

  function setupPanel() {
    if (!joined && !PREVIEW) return;
    panel = document.createElement('aside');
    panel.className = 'clp-panel clp-v2 is-grad';
    panel.setAttribute('data-ix', '');
    panel.setAttribute('aria-label', '学生课堂控制台');
    const FOLD_KEY = !TOTAL ? 'fim-panel-folded-mid' : HERE === HUB ? 'fim-panel-folded' : 'fim-panel-folded-sub';
    const miniChar = String(identity.name || '课').trim().slice(0, 1) || '课';
    const DM_HINT = '投屏可见 · 老师能看到发送人 · 请文明发言';
    const showProgressSec = TOTAL > 0 || HERE !== HUB;
    panel.innerHTML = `
      <button type="button" class="clp-mini" data-cl-mini aria-label="展开课堂控制台"><span data-cl-mini-ch>${esc(miniChar)}</span><i class="clp-mini-fb" data-cl-mini-fb hidden></i></button>
      <div class="clp-head">
        <div class="clp-who">
          <b class="clp-no" data-cl-no title="你在点名册上的编号" hidden></b>
          <strong class="clp-name">${esc(identity.name)}</strong>
          <button type="button" class="clp-head-fb" data-cl-head-fb hidden title="老师回复了你的匿名建议，点开看看"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5.5" width="18" height="13" rx="2.2"/><path d="m3.8 7.2 8.2 6 8.2-6"/></svg><b data-cl-head-fb-n>1</b></button>
          ${AUDIT ? '<b class="clp-audit-tag" title="点名册外、老师允许旁听">旁听</b>' : ''}
          <span class="clp-links">
            ${window.ClassReadable ? '<button type="button" class="clp-link" data-cl-font aria-haspopup="true" aria-expanded="false" title="调整页面字号（标准、大、特大）">字号</button>' : ''}
            ${PREVIEW || AUDIT || !window.ClassLeave ? '' : '<button type="button" class="clp-link" data-cl-leave title="选择请假日期、写明原因，老师在加入名单里能看到">请假</button>'}
            <button type="button" class="clp-link" data-cl-fold>收起</button>
          </span>
        </div>
        <div class="clp-sub"><span>${[identity.sid, identity.class_name, identity.group_name, identity.classroom_name].filter(Boolean).map(esc).join(' · ')}</span></div>
      </div>
      <div class="clp-body">
        ${AUDIT ? '<section class="clp-sec clp-audit"><p>你是旁听：可以看内容、做题，“递交”只在这台设备上锁定答案，不交给老师。</p></section>' : ''}
        <section class="clp-sec"${AUDIT ? ' hidden' : ''}>
          <div class="clp-relogin" data-cl-relogin hidden><b>请回“我的课堂”重新进入</b>：本课堂要核对身份（点名册＋个人密码），核对通过后才能递交作答、发弹幕。<a href="${joinUrl()}" data-cl-relogin-link>去“我的课堂” →</a></div>
          <div class="clp-dm-wrap">
            <div class="clp-sec-head"><span class="clp-sec-title">发弹幕</span>${Live.stickers ? `<button type="button" class="clp-stk-open" data-cl-stk-open aria-expanded="false" title="表情包：点一个就发到投屏上"><img src="${Live.stickers.uri('miaoa')}" alt="" width="24" height="24">表情</button>` : ''}</div>
            <form class="clp-danmaku" data-cl-danmaku>
              <span class="clp-dm-field"><input type="text" maxlength="40" placeholder="说点什么，发到投屏上…" aria-label="弹幕内容" autocomplete="off"></span>
              <button type="submit">发送</button>
            </form>
            ${Live.stickers ? '<div class="clp-stk-box" data-cl-stk hidden><div class="clp-stk-head"><span class="clp-stk-tabs" data-cl-stk-tabs role="tablist" aria-label="表情包"></span><span>点一个就发出去</span></div><div class="clp-stk-grid" data-cl-stk-grid></div></div>' : ''}
            <div class="clp-dm-meta"><p class="clp-hint" data-cl-dm-state>${DM_HINT}</p><span data-cl-dm-len>0/40</span></div>
          </div>
        </section>
        <section class="clp-sec clp-progress"${showProgressSec ? '' : ' hidden'}>
          ${TOTAL ? '<div class="clp-sec-head"><span class="clp-count" data-cl-count></span><span class="clp-sec-note" data-cl-count-note>每题点下方“递交”，递交后不能修改</span></div><div class="clp-prog"><i data-cl-prog></i></div>' : ''}
          <div class="clp-tools">
            ${TOTAL ? '<button type="button" class="is-main" data-next>下一道未递交 ↓</button>' : ''}
            ${HERE === HUB ? '' : '<button type="button" data-hub>← 回到本次课页面</button>'}
          </div>
          <div data-note></div>
        </section>
        ${AUDIT || !FBX ? '' : '<div class="clp-fbrow"><button type="button" class="clp-fbbtn" data-cl-fb-open title="匿名建议箱：写建议、提疑问，也能看到以前写过的和老师的回复"><span class="clp-fbbtn-ico"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5.5" width="18" height="13" rx="2.2"/><path d="m3.8 7.2 8.2 6 8.2-6"/></svg><i class="clp-fbbtn-dot" data-fb-unread hidden></i></span><b>匿名建议箱</b><small data-fb-sub>写建议 · 提疑问 · 看回复</small></button></div>'}
        <div class="clp-foot">
          <details class="clp-mydm" data-cl-mydm${AUDIT ? ' hidden' : ''}>
            <summary>我发过的弹幕<span data-cl-mydm-count></span></summary>
            <ul class="clp-mydm-list" data-cl-mydm-list></ul>
            <p class="clp-hint" data-cl-mydm-state></p>
          </details>
          ${PREVIEW ? '' : '<div class="clp-out"><a class="clp-link clp-hub-link" href="/" title="回到首页的“我的课堂”">我的课堂</a><button type="button" class="clp-link" data-cl-switch title="退出这台设备上的登录（公用电脑用完务必注销）">注销登录</button></div>'}
        </div>
      </div>
      ${fontChoices()}`;
    document.body.appendChild(panel);
    ['keydown', 'keyup', 'keypress', 'click'].forEach((type) => panel.addEventListener(type, (event) => event.stopPropagation()));

    // 正文左边距不足时，收起态自动缩成小圆钮，避免遮挡正文
    const dodge = () => {
      if (!panel) return;
      const main = $('main.fim-wrap, main, .page, article') || document.body;
      const r = main.getBoundingClientRect();
      panel.classList.toggle('clp-bubble', r.left < 306 && window.innerWidth > 700);
    };
    window.addEventListener('resize', dodge);

    // 字号菜单
    const R = window.ClassReadable;
    const fontBox = $('[data-cl-font-choices]', panel);
    const fontToggle = $('[data-cl-font]', panel);
    if (R && fontBox && fontToggle) {
      const paintFont = () => $$('[data-font]', fontBox).forEach((btn) => {
        const on = Number(btn.dataset.font) === R.level();
        btn.classList.toggle('is-on', on);
        btn.setAttribute('aria-pressed', String(on));
      });
      fontBox.addEventListener('click', (event) => {
        const btn = event.target.closest('[data-font]');
        if (!btn) return;
        R.set(Number(btn.dataset.font));
        paintFont();
        dodge();
      });
      R.onChange(paintFont);
      const showFont = (open) => { fontBox.hidden = !open; fontToggle.setAttribute('aria-expanded', String(open)); };
      fontToggle.addEventListener('click', (event) => { event.stopPropagation(); showFont(fontBox.hidden); });
      document.addEventListener('click', (event) => { if (!fontBox.hidden && !fontBox.contains(event.target) && event.target !== fontToggle) showFont(false); });
      document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && !fontBox.hidden) showFont(false); });
    }

    // 请假
    const leaveBtn = $('[data-cl-leave]', panel);
    if (leaveBtn) leaveBtn.addEventListener('click', () => {
      if (window.ClassLeave && backend) window.ClassLeave.open({ backend, identity });
    });

    // 收起 / 展开（鼠标移入展开按钮或圆钮 150ms 自动预览，移开 400ms 自动收回，点击固定）
    const fold = $('[data-cl-fold]', panel);
    const mini = $('[data-cl-mini]', panel);
    const showFold = (value) => { panel.classList.toggle('is-folded', value); if (fold) fold.textContent = value ? '展开' : '收起'; dodge(); };
    const HOVER = { open: 150, close: 400, pad: 12, guard: 800 };
    let peek = false, hoverTimer = 0, leaveTimer = 0, skipHover = false, pointer = null, peekAt = 0, peekSpot = null, guardHit = false;
    const inZone = () => {
      if (!pointer) return false;
      const r = panel.getBoundingClientRect();
      return pointer.x >= r.left - HOVER.pad && pointer.x <= r.right + HOVER.pad && pointer.y >= r.top - HOVER.pad && pointer.y <= r.bottom + HOVER.pad;
    };
    function onMove(event) {
      if (event.pointerType && event.pointerType !== 'mouse') return;
      pointer = { x: event.clientX, y: event.clientY };
      if (!peek) return;
      if (inZone()) { clearTimeout(leaveTimer); leaveTimer = 0; } else if (!leaveTimer) armLeave();
    }
    function onOut() { pointer = null; if (peek && !leaveTimer) armLeave(); }
    const watch = (on) => {
      document.removeEventListener('pointermove', onMove, true);
      document.documentElement.removeEventListener('mouseleave', onOut);
      clearTimeout(leaveTimer); leaveTimer = 0;
      if (!on) return;
      document.addEventListener('pointermove', onMove, true);
      document.documentElement.addEventListener('mouseleave', onOut);
    };
    const endPeek = () => { peek = false; guardHit = false; watch(false); };
    function armLeave() {
      clearTimeout(leaveTimer);
      leaveTimer = setTimeout(() => {
        leaveTimer = 0;
        if (!peek || inZone()) return;
        const a = document.activeElement;
        const typing = Boolean(a && panel.contains(a) && a.matches('input, textarea, select'));
        endPeek();
        if (!typing) showFold(true);
      }, HOVER.close);
    }
    const setFolded = (value) => { endPeek(); showFold(value); save(FOLD_KEY, value); };
    const startPeek = (button) => {
      if (peek || !panel.classList.contains('is-folded')) return;
      const r = button.getBoundingClientRect();
      peekSpot = { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
      peekAt = Date.now();
      peek = true;
      showFold(false);
      watch(true);
    };
    const inSpot = (event) => Boolean(peekSpot) && Date.now() - peekAt <= HOVER.guard
      && event.clientX >= peekSpot.left && event.clientX <= peekSpot.right && event.clientY >= peekSpot.top && event.clientY <= peekSpot.bottom;
    [fold, mini].filter(Boolean).forEach((button) => {
      button.addEventListener('pointerenter', (event) => {
        if (event.pointerType !== 'mouse') return;
        pointer = { x: event.clientX, y: event.clientY };
        if (skipHover || peek || !panel.classList.contains('is-folded')) return;
        clearTimeout(hoverTimer);
        hoverTimer = setTimeout(() => { if (!skipHover && panel.classList.contains('is-folded') && button.matches(':hover')) startPeek(button); }, HOVER.open);
      });
      button.addEventListener('pointerleave', () => clearTimeout(hoverTimer));
    });
    panel.addEventListener('pointerleave', (event) => { if (event.pointerType === 'mouse') skipHover = false; });
    panel.addEventListener('pointerdown', (event) => {
      if (!peek) return;
      if (inSpot(event)) { guardHit = true; return; }
      endPeek();
    }, true);
    panel.addEventListener('click', (event) => {
      if (!guardHit) return;
      guardHit = false;
      event.preventDefault();
      event.stopPropagation();
      setFolded(false);
    }, true);
    panel.addEventListener('focusin', (event) => { if (peek && event.target.matches && event.target.matches('input, textarea, select')) endPeek(); });
    panel.addEventListener('input', () => { if (peek) endPeek(); });
    if (fold) fold.addEventListener('click', () => {
      clearTimeout(hoverTimer);
      const folded = panel.classList.contains('is-folded');
      if (!folded) skipHover = true;
      setFolded(!folded);
    });
    if (mini) mini.addEventListener('click', () => { clearTimeout(hoverTimer); setFolded(false); });
    const savedFold = load(FOLD_KEY, null);
    setFolded(savedFold === null ? (!TOTAL || HERE !== HUB || window.innerWidth < 700 || window.innerHeight < 500) : Boolean(savedFold));

    // 作答导航与注销登录
    const nextBtn = $('[data-next]', panel);
    if (nextBtn) nextBtn.addEventListener('click', () => { const q = nextOpen(); if (q) goTo(q); });
    const hubBtn = $('[data-hub]', panel);
    if (hubBtn) hubBtn.addEventListener('click', () => { location.href = keyed(HUB); });

    const switchBtn = $('[data-cl-switch]', panel);
    if (switchBtn) switchBtn.addEventListener('click', async () => {
      const ok = Live.confirm
        ? await Live.confirm({
          eyebrow: '账号登录',
          title: '注销这台设备上的登录？',
          tone: 'warn',
          icon: 'logout',
          items: [
            { kind: 'fold', head: '下次需重新输入信息', body: '注销后，这台设备再次进入需要重新输入姓名、学号和个人密码。' },
            { kind: 'safe', head: '公用电脑用完请务必注销', body: '已经递交到云端的作答、弹幕和笔记会完整保留。' },
          ],
          cancelText: '留在本页',
          okText: '确认注销',
          okIcon: 'logout',
        })
        : window.confirm('退出这台设备上的登录？下次进入要重新输入姓名、学号和个人密码（公用电脑用完一定要退出）。');
      if (!ok) return;
      try { await backend.rpc('ck_logout', {}); } catch (error) { /* 忽略 */ }
      try { window.dispatchEvent(new CustomEvent('classlive:signout')); } catch (error) { /* 忽略 */ }
      try {
        save(STORE, { code: identity.code });
        Object.keys(localStorage).filter((k) => k.startsWith(`${STORE}:`)).forEach((k) => localStorage.removeItem(k));
      } catch (error) { /* 忽略 */ }
      try { if (backend.signOutStudent) await backend.signOutStudent(); } catch (error) { /* 忽略 */ }
      location.href = joinUrl();
    });

    // ---------- 弹幕与表情包
    const dmForm = $('[data-cl-danmaku]', panel);
    const dmInput = dmForm && $('input', dmForm);
    const dmButton = dmForm && $('button', dmForm);
    const dmState = $('[data-cl-dm-state]', panel);
    const dmLen = $('[data-cl-dm-len]', panel);
    const mydm = $('[data-cl-mydm]', panel);
    const mydmList = mydm && $('[data-cl-mydm-list]', mydm);
    const mydmCount = mydm && $('[data-cl-mydm-count]', mydm);
    const mydmState = mydm && $('[data-cl-mydm-state]', mydm);
    const MY_STATUS = { new: '已发送', shown: '已上屏', hidden: '老师已隐藏' };
    const plainDm = (text) => (Live.stickers ? Live.stickers.plain(text) : String(text == null ? '' : text));
    const COOLDOWN = 5;
    let cooling = 0;
    let sentMine = false;
    const dmButtons = dmButton ? [{ button: dmButton, ready: () => !relogin }] : [];
    const showCooling = () => dmButtons.forEach(({ button, ready }) => {
      button.textContent = cooling > 0 ? `${cooling}s` : '发送';
      button.disabled = cooling > 0 || !ready();
    });
    const cool = () => {
      cooling = COOLDOWN;
      showCooling();
      const tick = setInterval(() => {
        cooling -= 1;
        showCooling();
        if (cooling <= 0) clearInterval(tick);
      }, 1000);
    };
    const dmProblem = (problem) => {
      const msg = String((problem && problem.message) || problem || '');
      if (/重新登录/.test(msg)) { relogin = true; paintBanner(); paintAll(); return '请回“我的课堂”重新进入后再发弹幕。'; }
      if (Live.isClosedError(problem)) return '现在不能发弹幕：老师未开放弹幕，或发送太快（每 5 秒一条）。';
      return '发送失败：请检查网络后再试。';
    };

    const sayMine = (text, kind) => { if (mydmState) { mydmState.textContent = text; mydmState.dataset.state = kind || ''; } };
    const setMineCount = () => { if (mydmCount && mydmList) { const n = mydmList.children.length; mydmCount.textContent = n ? `（${n}）` : ''; } };
    function mineItem(row) {
      const li = document.createElement('li');
      const body = document.createElement('span');
      if (Live.stickers) Live.stickers.fill(body, String(row.text || ''), 'clp-stk-in');
      else body.appendChild(document.createTextNode(String(row.text || '')));
      const meta = document.createElement('em');
      const at = row.ts ? new Date(Number(row.ts)).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }) : '';
      meta.textContent = [row.liked ? '「师赞」老师点赞' : '', MY_STATUS[row.status] || '', at].filter(Boolean).join(' · ');
      body.appendChild(meta);
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = '删除';
      let timer = 0;
      const reset = () => { remove.classList.remove('is-confirm'); remove.textContent = '删除'; };
      remove.addEventListener('click', async () => {
        if (!remove.classList.contains('is-confirm')) {
          remove.classList.add('is-confirm');
          remove.textContent = '确认删除？';
          clearTimeout(timer);
          timer = setTimeout(reset, 3000);
          return;
        }
        clearTimeout(timer);
        remove.disabled = true;
        remove.textContent = '正在删除…';
        try {
          const done = await backend.rpc('ck_withdraw_my_danmaku', { p_id: Number(row.id) || row.id });
          li.remove();
          setMineCount();
          sayMine(done === false ? '这条弹幕已经不在了（可能已被老师删除）。' : '已删除，投屏上几秒内会撤下；老师的记录里仍会保留。', 'ok');
        } catch (problem) {
          remove.disabled = false;
          reset();
          sayMine(notReady(problem) ? '这个功能还没开通，请告诉老师。' : '删除失败：请检查网络后再试。', 'error');
        }
      });
      li.append(body, remove);
      return li;
    }
    async function loadMyDanmaku(quiet) {
      if (!mydm || !mydmList || (quiet && !mydm.open)) return;
      try {
        const rows = (await backend.rpc('ck_my_danmaku', { p_classroom: room })) || [];
        mydmList.replaceChildren(...rows.map(mineItem));
        setMineCount();
        sayMine(rows.length ? '只列出你这次登录后在本课堂发的弹幕。删除后投屏上会撤下，但老师的记录里仍会保留，请文明发言。' : '你在本课堂还没有发过弹幕。');
      } catch (problem) {
        sayMine(notReady(problem) ? '这个功能还没开通，请告诉老师。' : '读取失败：请检查网络后再试。', 'error');
      }
    }
    if (mydm) mydm.addEventListener('toggle', () => { if (mydm.open) loadMyDanmaku(); });

    async function sendDanmaku(text) {
      const doc = { course: config.course, classroom: room, name: identity.name, sid: identity.sid, text };
      if (PREVIEW) await backend.rpc('ck_test_danmaku', { p_classroom: previewRoom, p_text: text, p_color: null, p_gift: null });
      else await backend.add('danmaku', doc);
      cool();
      sentMine = true;
      if (scheduleLikes) scheduleLikes(12000);
      loadMyDanmaku(true);
    }

    if (dmForm && dmInput && dmButton) {
      const showLen = () => { if (dmLen) dmLen.textContent = `${dmInput.value.length}/40`; };
      dmInput.addEventListener('input', showLen);
      dmForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        const text = dmInput.value.replace(/\s+/g, ' ').trim().slice(0, 40);
        if (!text || cooling > 0) return;
        dmButton.disabled = true;
        try {
          await sendDanmaku(text);
          dmInput.value = '';
          showLen();
          dmState.textContent = `已发送（${timeNow()}）。若老师开启了审核，通过后才会上屏。`;
          dmState.dataset.state = 'ok';
        } catch (problem) {
          showCooling();
          dmState.dataset.state = 'error';
          dmState.textContent = dmProblem(problem);
        }
      });
    }

    const stkOpen = $('[data-cl-stk-open]', panel);
    const stkBox = $('[data-cl-stk]', panel);
    if (stkOpen && stkBox && Live.stickers) {
      const St = Live.stickers;
      const grid = $('[data-cl-stk-grid]', stkBox);
      const tabsBox = $('[data-cl-stk-tabs]', stkBox);
      const sets = St.sets && St.sets.length ? St.sets : [{ id: '', name: '表情' }];
      const cells = new Map();
      let built = false, shown = null;
      const cellsFor = (id) => {
        if (!cells.has(id)) {
          cells.set(id, St.list.filter((s) => !id || s.set === id).map((sticker) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'clp-stk';
            btn.dataset.stk = sticker.key;
            btn.title = `${sticker.name}：${sticker.tip}`;
            btn.setAttribute('aria-label', `发送表情：${sticker.name}`);
            const pic = St.img(sticker.key, 0, 'clp-stk-img');
            if (sticker.gif) pic.loading = 'lazy';
            btn.appendChild(pic);
            const label = document.createElement('span');
            label.textContent = sticker.name;
            btn.appendChild(label);
            return btn;
          }));
        }
        return cells.get(id);
      };
      const showSet = (id) => {
        shown = id;
        grid.replaceChildren(...cellsFor(id));
        grid.scrollTop = 0;
        if (tabsBox) $$('[data-stk-set]', tabsBox).forEach((tab) => tab.setAttribute('aria-selected', String(tab.dataset.stkSet === id)));
      };
      const buildStickers = () => {
        if (built) return;
        built = true;
        if (tabsBox && sets.length > 1) {
          sets.forEach((set) => {
            const tab = document.createElement('button');
            tab.type = 'button';
            tab.className = 'clp-stk-tab';
            tab.dataset.stkSet = set.id;
            tab.setAttribute('role', 'tab');
            tab.textContent = set.name;
            tabsBox.appendChild(tab);
          });
          tabsBox.addEventListener('click', (event) => {
            const tab = event.target.closest('[data-stk-set]');
            if (!tab || tab.dataset.stkSet === shown) return;
            showSet(tab.dataset.stkSet);
            if (St.keepSet) St.keepSet(tab.dataset.stkSet);
          });
        }
        showSet(St.lastSet && sets.length > 1 ? St.lastSet() : sets[0].id);
      };
      const toggleStk = (open) => { stkBox.hidden = !open; stkOpen.setAttribute('aria-expanded', String(open)); if (open) buildStickers(); };
      stkOpen.addEventListener('click', () => toggleStk(stkBox.hidden));
      dmButtons.push({ button: { set textContent(v) { /* 忽略 */ }, set disabled(v) { grid.classList.toggle('is-cooling', cooling > 0); } }, ready: () => true });
      grid.addEventListener('click', async (event) => {
        const btn = event.target.closest('[data-stk]');
        const sticker = btn && St.list.find((item) => item.key === btn.dataset.stk);
        if (!sticker) return;
        if (cooling > 0) { dmState.dataset.state = ''; dmState.textContent = `发得太快了，再等 ${cooling} 秒。`; return; }
        grid.classList.add('is-cooling');
        try {
          await sendDanmaku(St.token(sticker.key));
          dmState.dataset.state = 'ok';
          dmState.textContent = `已发送表情「${sticker.name}」（${timeNow()}）。若老师开启了审核，通过后才会上屏。`;
          toggleStk(false);
        } catch (problem) {
          grid.classList.remove('is-cooling');
          dmState.dataset.state = 'error';
          dmState.textContent = dmProblem(problem);
        }
      });
    }

    // 老师在投屏上点赞（盖「师赞」朱印，无修为文字）或删除无效弹幕通知
    const likedKey = `classlive-liked:${room}`;
    const likedStored = load(likedKey, null);
    let likedSeen = new Set(Array.isArray(likedStored) ? likedStored : []);
    let likesPrimed = Array.isArray(likedStored);
    let likeTimer = 0;
    let removedAt = 0;
    function stampZan(row, more) {
      const box = document.createElement('div');
      box.className = 'clp-zan';
      box.setAttribute('role', 'status');
      const text = plainDm(String(row.text || '').trim());
      box.innerHTML = '<div class="clp-zan-seal" aria-hidden="true">师<br>赞</div><div class="clp-zan-text"></div>';
      const cap = $('.clp-zan-text', box);
      cap.textContent = `老师赞了你的弹幕「${text.length > 18 ? `${text.slice(0, 18)}…` : text}」${more > 1 ? `等 ${more} 条` : ''}！`;
      const note = document.createElement('small');
      note.textContent = '感谢你的课堂互动发言';
      cap.appendChild(note);
      document.body.appendChild(box);
      setTimeout(() => box.remove(), 3000);
    }
    async function checkLikes() {
      if (document.hidden || relogin || AUDIT || !room) return;
      try {
        const rows = (await backend.rpc('ck_my_danmaku', { p_classroom: room })) || [];
        if (rows.length) sentMine = true;
        const likedIds = rows.filter((r) => r.liked).map((r) => String(r.id));
        const fresh = rows.filter((r) => r.liked && !likedSeen.has(String(r.id)));
        if (likesPrimed && fresh.length) {
          stampZan(fresh[0], fresh.length);
          if (mydm && mydm.open) loadMyDanmaku(true);
        }
        likedSeen = new Set(likedIds);
        likesPrimed = true;
        save(likedKey, likedIds);
      } catch (problem) { /* 忽略 */ }
    }
    async function checkRemoved() {
      if (LOCAL_ONLY || document.hidden || relogin || Date.now() - removedAt < 20000) return;
      removedAt = Date.now();
      try {
        const got = await backend.rpc('ck_my_danmaku_removed', { p_classroom: room });
        const list = (got && got.removed) || [];
        if (!list.length) return;
        const quote = (row) => {
          const text = plainDm(String(row.text || '').trim());
          return `“${text.length > 18 ? `${text.slice(0, 18)}…` : text}”`;
        };
        const many = `${list.slice(0, 3).map(quote).join('、')}${list.length > 3 ? ' 等' : ''}`;
        const msg = list.length === 1 ? `老师删除了你发的弹幕${quote(list[0])}，请注意课堂文明发言。` : `老师删除了你发的 ${list.length} 条弹幕（${many}），请注意课堂文明发言。`;
        if (Live.alert) await Live.alert({ eyebrow: '课堂发言提醒', title: '弹幕已被老师移除', message: msg, tone: 'warn', icon: 'warn' });
        if (mydm && mydm.open) loadMyDanmaku(true);
      } catch (problem) { /* 忽略 */ }
    }
    async function likeLoop() { await checkLikes(); await checkRemoved(); scheduleLikes(sentMine ? 12000 : 45000); }
    scheduleLikes = (ms) => { if (AUDIT) return; clearTimeout(likeTimer); likeTimer = setTimeout(likeLoop, ms); };
    if (!AUDIT && room) {
      scheduleLikes(15000);
      document.addEventListener('visibilitychange', () => { if (!document.hidden && likesPrimed) scheduleLikes(400); });
    }

    // ---------- 匿名建议箱对话框（含未读红点与“我提过的建议”师生对话）
    const fbOpen = $('[data-cl-fb-open]', panel);
    if (fbOpen && FBX) {
      let dialog = null, unseen = [];
      const dot = $('[data-fb-unread]', fbOpen), sub = $('[data-fb-sub]', fbOpen);
      const SUB_DEFAULT = sub ? sub.textContent : '写建议 · 提疑问 · 看回复';
      const setUnread = (n) => {
        n = Math.max(0, Number(n) || 0);
        if (dot) { dot.textContent = n > 99 ? '99+' : String(n); dot.hidden = n <= 0; }
        if (sub) sub.textContent = n > 0 ? '老师回复了你 · 点开看看' : SUB_DEFAULT;
        fbOpen.classList.toggle('has-unread', n > 0);
        const miniDot = $('[data-cl-mini-fb]', panel), headBtn = $('[data-cl-head-fb]', panel);
        if (miniDot) { miniDot.textContent = n > 99 ? '99+' : String(n); miniDot.hidden = n <= 0; }
        if (headBtn) { $('[data-cl-head-fb-n]', headBtn).textContent = n > 99 ? '99+' : String(n); headBtn.hidden = n <= 0; }
        fbOpen.title = n > 0 ? `匿名建议箱：老师有 ${n} 条新回复，点开看看` : '匿名建议箱：写建议、提疑问，也能看到以前写过的和老师的回复';
      };
      const countUnread = (items) => items.reduce((sum, f) => sum + (Array.isArray(f.replies) ? f.replies.filter((r) => r.by_teacher && !r.seen).length : 0), 0);
      let unreadAt = 0;
      async function refreshUnread() {
        if (LOCAL_ONLY || !room) return;
        unreadAt = Date.now();
        try {
          const got = await backend.rpc('ck_my_feedback_history', { p_classroom: room });
          const row = Array.isArray(got) ? got[0] : got;
          if (row && row.status === 'ok') setUnread(countUnread(Array.isArray(row.items) ? row.items : []));
        } catch (problem) { /* 忽略 */ }
      }
      fbBadge = { set: setUnread, refresh: refreshUnread };
      const headFb = $('[data-cl-head-fb]', panel);
      if (headFb) headFb.addEventListener('click', (event) => {
        event.stopPropagation();
        if (panel.classList.contains('is-folded') && fold) fold.click();
        setTimeout(() => fbOpen.click(), 60);
      });
      if (!LOCAL_ONLY) {
        document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - unreadAt > 60000) void refreshUnread(); });
        setInterval(() => { if (!document.hidden && !(dialog && dialog.open)) void refreshUnread(); }, 180000);
      }
      const when = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : `${d.getMonth() + 1}月${d.getDate()}日 ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
      const fbDay = (day) => { const m = /^\d{4}-(\d{2})-(\d{2})/.exec(String(day || '')); return m ? `${Number(m[1])}月${Number(m[2])}日` : String(day || ''); };
      const kindName = (kind) => (kind === 'build' ? '课程共建' : kind === 'ask' ? '课程疑问' : kind === 'chat' ? '纯唠嗑' : '建议');
      const bubble = (r) => `<div class="clp-fbh-bubble ${r.by_teacher ? 'is-teacher' : 'is-me'}${r.by_teacher && !r.seen ? ' is-new' : ''}"><b>${r.by_teacher ? '老师' : '我'}</b>${fbStk(r.text)}<small>${esc(when(r.created_at))}</small></div>`;
      const histItem = (f) => {
        const replies = Array.isArray(f.replies) ? f.replies : [];
        const fresh = replies.some((r) => r.by_teacher && !r.seen);
        const sLabel = sessionLabel(f.case_no);
        return `<article class="clp-fbh-item" data-fbh="${esc(f.id)}">
          <div class="clp-fbh-meta"><span class="clp-fbh-kind${f.kind === 'ask' || f.kind === 'chat' ? ` is-${f.kind}` : ''}">${kindName(f.kind)}</span><span>${esc(f.created_at ? when(f.created_at) : fbDay(f.created_on))}${sLabel ? ` · ${esc(sLabel)}` : ''}</span>${Number(f.adopted) > 0 ? '<span class="clp-fbh-like">老师点赞</span>' : ''}${fresh ? '<span class="clp-fbh-new">老师有新回复</span>' : ''}</div>
          <blockquote>${fbStk(f.text)}</blockquote>
          <div class="clp-fbh-chat">${replies.map(bubble).join('')}</div>
          ${replies.some((r) => r.by_teacher) ? '' : `<p class="clp-fbh-none">老师还没有回复。${f.kind === 'chat' ? '' : '课程疑问老师一般在下一堂课统一解答。'}</p>`}
          <form class="clp-fbh-form"><textarea maxlength="500" placeholder="${replies.some((r) => r.by_teacher) ? '回复老师（选填，1—500 字）' : '补充几句（选填，1—500 字）'}" aria-label="回复老师"></textarea><button type="submit">发送</button><div class="clp-fbh-tools"></div><p class="clp-fbh-status" role="status"></p></form>
        </article>`;
      };
      async function loadHistory() {
        const box = dialog && $('[data-fbd-hist]', dialog);
        if (!box) return;
        const st = $('[data-fbd-hist-state]', box), list = $('[data-fbd-hist-list]', box);
        if (!list.childElementCount) st.textContent = '正在读取你提过的建议……';
        try {
          const got = await backend.rpc('ck_my_feedback_history', { p_classroom: room });
          const row = Array.isArray(got) ? got[0] : got;
          if (!row || row.status !== 'ok') { st.textContent = row && row.status === 'login' ? '登录已过期，请回“我的课堂”重新进入本堂课后再看。' : '暂时读不到，请稍后再试。'; return; }
          const items = Array.isArray(row.items) ? row.items : [];
          st.textContent = items.length ? '' : '你在本班还没有提过建议。在上面写好、选标签、点“提交”以后，这里就能看到；老师回复了也会出现在这里。';
          list.innerHTML = items.map(histItem).join('');
          fbStkAttach(list, '.clp-fbh-form', '.clp-fbh-tools');
          unseen = items.filter((f) => (f.replies || []).some((r) => r.by_teacher && !r.seen)).map((f) => Number(f.id) || f.id);
          setUnread(countUnread(items));
        } catch (problem) {
          st.textContent = notReady(problem) ? '“我提过的建议”还没有开通，过一阵再来看。' : '暂时读不到，请检查网络后再试。';
        }
      }
      fbOpen.addEventListener('click', () => {
        feedbackStyle();
        if (!dialog) {
          const tailCard = $('[data-fim-feedback]');
          dialog = FBX.dialog(FBT, { more: tailCard && !tailCard.hidden ? '去页面最后的建议箱看看 ↓' : '', history: !LOCAL_ONLY });
          FBX.bind($('.clp-fb', dialog), {
            FB: FBT,
            enabled: !LOCAL_ONLY,
            idle: LOCAL_ONLY ? '教师测试页：这里可预览匿名建议箱，不提交到后台。' : '可以提交多条。',
            send: async (kind, text) => { const msg = await sendFeedback(kind, text); void loadHistory(); return msg; },
          });
          const more = $('[data-fbd-more]', dialog);
          if (more && tailCard) more.addEventListener('click', () => { dialog.close(); tailCard.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
          dialog.addEventListener('submit', async (event) => {
            const form = event.target.closest('.clp-fbh-form');
            if (!form) return;
            event.preventDefault();
            const article = form.closest('[data-fbh]'), area = $('textarea', form), say = $('.clp-fbh-status', form), btn = $('button[type="submit"]', form);
            const text = area.value.trim();
            say.classList.remove('is-error');
            if (!text) { say.classList.add('is-error'); say.textContent = '先写好要说的话。'; return; }
            btn.disabled = true; say.textContent = '';
            try {
              const got = await backend.rpc('ck_answer_feedback', { p_classroom: room, p_id: Number(article.dataset.fbh) || article.dataset.fbh, p_text: text });
              const res = Array.isArray(got) ? got[0] : got;
              if (!res || res.status !== 'ok') throw new Error(res && res.status === 'login' ? '登录已过期，请回首页重新登录' : '没有发出去');
              $('.clp-fbh-chat', article).insertAdjacentHTML('beforeend', bubble(res.reply || { by_teacher: false, text, created_at: new Date().toISOString() }));
              area.value = '';
              if (area.stkPicker) { area.stkPicker.refresh(); area.stkPicker.close(); }
              say.textContent = '已发给老师（老师仍然不知道是谁写的）。';
            } catch (problem) {
              say.classList.add('is-error'); say.textContent = `没有发出去：${(problem && problem.message) || problem}`;
            } finally { btn.disabled = false; }
          });
          dialog.addEventListener('close', () => {
            if (!unseen.length) return;
            const seen = backend.rpc('ck_seen_feedback_replies', { p_classroom: room, p_ids: unseen }).catch(() => {});
            unseen = [];
            setUnread(0);
            Promise.resolve(seen).then(() => refreshUnread());
          });
        }
        if (typeof dialog.showModal === 'function') dialog.showModal(); else dialog.setAttribute('open', '');
        if (!LOCAL_ONLY) void loadHistory();
      });
    }
  }

  // 登录时弹出老师新回复对话框（点“关闭”才收起并记已读）
  function showFeedbackReplies(threads) {
    const when = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : `${d.getMonth() + 1}月${d.getDate()}日 ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
    const fbDay = (day) => { const m = /^\d{4}-(\d{2})-(\d{2})/.exec(String(day || '')); return m ? `${Number(m[1])}月${Number(m[2])}日` : String(day || ''); };
    const bubble = (r) => `<div class="clp-fbr-bubble ${r.by_teacher ? 'is-teacher' : 'is-me'}${r.by_teacher && !r.seen ? ' is-new' : ''}"><b>${r.by_teacher ? '老师' : '我'}</b>${fbStk(r.text)}<small>${esc(when(r.created_at))}</small></div>`;
    const dialog = document.createElement('dialog');
    dialog.className = 'clp-fbr';
    dialog.setAttribute('aria-label', '老师回复了你的匿名建议');
    dialog.innerHTML = `<div class="clp-fbr-inner"><h2>老师回复了你的匿名建议</h2>
      <p class="clp-fbr-note">这段往来只有你能看到，老师仍然不知道建议是谁写的。想说什么可以直接回复老师；看完点最下面的“关闭”。</p>
      ${threads.map((t) => {
        const sLabel = sessionLabel(t.case_no);
        return `<section class="clp-fbr-item" data-fbr="${esc(t.id)}">
          <p class="clp-fbr-mine">你的${t.kind === 'build' ? '“课程共建”' : t.kind === 'ask' ? '“课程疑问”' : t.kind === 'chat' ? '“纯唠嗑”' : '建议'}<small>${esc(t.created_at ? when(t.created_at) : fbDay(t.created_on))}${sLabel ? ` · ${esc(sLabel)}` : ''}</small></p>
          <blockquote>${fbStk(t.text)}</blockquote>
          <div class="clp-fbr-chat">${(t.replies || []).map(bubble).join('')}</div>
          <form class="clp-fbr-form"><textarea maxlength="500" placeholder="回复老师（选填，1—500 字）" aria-label="回复老师"></textarea><button type="submit">发送</button><div class="clp-fbr-tools"></div><p class="clp-fbr-status" role="status"></p></form>
        </section>`;
      }).join('')}
      <button type="button" class="clp-fbr-close" data-fbr-close>关闭</button></div>`;
    dialog.addEventListener('cancel', (event) => event.preventDefault());
    dialog.addEventListener('submit', async (event) => {
      event.preventDefault();
      const form = event.target;
      const item = form.closest('[data-fbr]'), area = $('textarea', form), say = $('.clp-fbr-status', form), btn = $('button[type="submit"]', form);
      const text = area.value.trim();
      say.classList.remove('is-error');
      if (!text) { say.classList.add('is-error'); say.textContent = '先写好要回复的话。'; return; }
      btn.disabled = true; say.textContent = '';
      try {
        const got = await backend.rpc('ck_answer_feedback', { p_classroom: room, p_id: Number(item.dataset.fbr) || item.dataset.fbr, p_text: text });
        const res = Array.isArray(got) ? got[0] : got;
        if (!res || res.status !== 'ok') throw new Error(res && res.status === 'login' ? '登录已过期，请刷新页面重新进入课堂' : '没有发出去');
        $('.clp-fbr-chat', item).insertAdjacentHTML('beforeend', bubble(res.reply || { by_teacher: false, text, created_at: new Date().toISOString() }));
        area.value = '';
        if (area.stkPicker) { area.stkPicker.refresh(); area.stkPicker.close(); }
        say.textContent = '已发给老师。';
      } catch (problem) {
        say.classList.add('is-error'); say.textContent = `没有发出去：${(problem && problem.message) || problem}`;
      } finally { btn.disabled = false; }
    });
    $('[data-fbr-close]', dialog).addEventListener('click', () => {
      const seen = backend.rpc('ck_seen_feedback_replies', { p_classroom: room, p_ids: threads.map((t) => Number(t.id) || t.id) }).catch(() => {});
      dialog.close(); dialog.remove();
      if (fbBadge) { fbBadge.set(0); Promise.resolve(seen).then(() => fbBadge.refresh()); }
    });
    document.body.appendChild(dialog);
    fbStkAttach(dialog, '.clp-fbr-form', '.clp-fbr-tools');
    if (typeof dialog.showModal === 'function') dialog.showModal(); else dialog.setAttribute('open', '');
  }

  function paintAll() {
    const done = doneCount();
    if (panel) {
      const countEl = $('[data-cl-count]', panel);
      const noteEl = $('[data-cl-count-note]', panel);
      const progEl = $('[data-cl-prog]', panel);
      const nextBtn = $('[data-next]', panel);
      const reloginEl = $('[data-cl-relogin]', panel);
      const warnEl = $('[data-note]', panel);
      const all = TOTAL > 0 && done >= TOTAL;
      if (countEl) countEl.textContent = `已递交 ${done}/${TOTAL} 题`;
      if (noteEl) { noteEl.textContent = all ? '全部递交 ✓' : '每题点下方“递交”，递交后不能修改'; noteEl.dataset.state = all ? 'ok' : ''; }
      if (progEl) progEl.style.width = `${TOTAL ? Math.round(done / TOTAL * 100) : 0}%`;
      if (nextBtn) {
        const next = nextOpen();
        nextBtn.disabled = !next;
        nextBtn.textContent = next ? '下一道未递交 ↓' : '全部已递交 ✓';
      }
      if (reloginEl) reloginEl.hidden = !relogin;
      if (warnEl) warnEl.innerHTML = closed && !LOCAL_ONLY ? '<p class="clp-note-warn">本课堂已结束提交。</p>' : '';
    }
    $$('[data-fq-chip]').forEach((chip) => {
      const on = Boolean(locked[chip.dataset.fqChip]);
      chip.textContent = on ? '已递交' : '未递交';
      chip.classList.toggle('is-done', on);
    });
    paintStatus();
  }

  function paintStatus() {
    const host = $('[data-fim-status]');
    if (!host || (!joined && !PREVIEW) || !TOTAL) return;
    const done = doneCount();
    const rest = QUESTIONS.filter((q) => !locked[q.key]);
    host.hidden = false;
    host.innerHTML = `<h2>本堂作业递交情况</h2><div class="fim-subm"><h3>已递交 ${done}/${TOTAL}${done >= TOTAL ? '　全部递交了' : ''}</h3>
      ${rest.length ? `<p class="fim-note" style="margin:0">还没递交的题（点一下跳过去）：</p><ul>${rest.map((q) => `<li><a href="${esc(q.page)}#${anchorOf(q)}" data-go="${esc(q.key)}">${esc(q.section)} · ${esc(q.label)}</a>${Live.isStopped(stops, q.key) ? '<small>老师已停止递交</small>' : ''}</li>`).join('')}</ul>` : ''}</div>`;
  }
  document.addEventListener('click', (event) => {
    const link = event.target.closest('[data-go]');
    if (!link) return;
    const q = QUESTIONS.find((item) => item.key === link.dataset.go);
    if (q && q.page === HERE) { event.preventDefault(); goTo(q); }
  });

  function syncKeys(items) {
    let changed = false;
    items.forEach((item) => {
      if (!locked[item.key] && QUESTIONS.some((q) => q.key === item.key)) {
        locked[item.key] = { v: null, at: item.ts ? new Date(Number(item.ts)).toISOString() : '', far: true };
        changed = true;
      }
    });
    if (changed) { save(LOCKED_KEY, locked); boxes.forEach((box, key) => paintBox(key)); paintAll(); }
  }
  async function loadSubmissions() {
    if (!joined || LOCAL_ONLY) return;
    try {
      const res = await backend.rpc('ck_my_submissions', { p_classroom: room });
      if (res && res.status === 'ok' && Array.isArray(res.items)) syncKeys(res.items);
    } catch (error) { /* 忽略 */ }
  }
  async function loadStops() {
    if (!joined || LOCAL_ONLY) return;
    try {
      stops = Live.stopList(await backend.rpc('ck_stopped_items', { p_classroom: room }));
      boxes.forEach((box, key) => paintBox(key));
      paintAll();
    } catch (error) { /* 忽略 */ }
  }

  // ---------- 答题计时
  const Timer = window.FimTimer || null;
  const board = Timer ? Timer.makeBoard(() => performance.now()) : null;
  const timerApi = !Timer || !room || (!joined && !PREVIEW) ? null
    : config.provider === 'mock' ? Timer.makeMockApi(Timer.browserStore()) : Timer.makeCloudApi((name, args) => backend.rpc(name, args));
  let timerOff = !timerApi;
  let clockBar = null;
  let clockTarget = null;
  const clockSeen = {};
  const shortSection = (q) => String(q.section || '').split('\u3000')[0];
  const timerName = (row, covered) => (covered.length > 1 ? `${shortSection(covered[0])}（${covered.length}题）`
    : String(covered[0].label).startsWith(shortSection(covered[0])) ? covered[0].label : `${shortSection(covered[0])} · ${covered[0].label}`);

  function onTimeUp(row, covered) {
    covered.forEach((q) => {
      const box = boxes.get(q.key);
      if (box && !locked[q.key] && joined && !viewing) setState(box, row.hard ? '时间到，这道题马上停止递交' : '时间到了，请马上递交', true);
    });
    if (row.hard) { setTimeout(loadStops, 4500); setTimeout(loadStops, 9000); }
  }

  function paintClocks() {
    if (!board || timerOff) return;
    let running = null;
    let over = null;
    board.rows().forEach((row) => {
      const covered = QUESTIONS.filter((q) => board.of(q.key) === row);
      if (!covered.length) return;
      const left = board.left(row);
      const now = left > 0 ? 'run' : 'over';
      if (clockSeen[row.item] === 'run' && now === 'over') onTimeUp(row, covered);
      clockSeen[row.item] = now;
      const todo = covered.some((q) => !locked[q.key]);
      if (left > 0) { if (!running || (todo && !running.todo) || (todo === running.todo && left < running.left)) running = { row, covered, left, todo }; }
      else if (left > -15 && (!over || left > over.left)) over = { row, covered, left };
    });
    boxes.forEach((box, key) => {
      const row = board.of(key);
      let el = $('.fq-clock', box.el);
      if (!row || locked[key]) { if (el) el.hidden = true; return; }
      if (!el) { el = document.createElement('span'); el.className = 'fq-clock'; $('.fq-top', box.el).appendChild(el); }
      const left = board.left(row);
      const text = left > 0 ? `剩余 ${Timer.clock(left)}` : '时间到';
      if (el.textContent !== text) el.textContent = text;
      el.hidden = false;
      el.classList.toggle('is-hot', left > 0 && left <= 10);
      el.classList.toggle('is-over', left <= 0);
    });
    const main = running || over;
    if (!main) { if (clockBar) clockBar.hidden = true; return; }
    if (!clockBar) {
      clockBar = document.createElement('div');
      clockBar.className = 'fim-clockbar';
      clockBar.innerHTML = '<span data-n></span><b data-t></b><small data-s></small><button type="button" data-go>去作答</button>';
      document.body.appendChild(clockBar);
      Timer.place(clockBar);
      clockBar.addEventListener('click', (event) => { if (event.target.closest('[data-go]') && clockTarget) goTo(clockTarget); });
      ['keydown', 'keyup', 'keypress', 'click'].forEach((type) => clockBar.addEventListener(type, (event) => event.stopPropagation()));
    }
    const open = main.covered.filter((q) => !locked[q.key] && !Live.isStopped(stops, q.key));
    clockTarget = main.left > 0 ? (open[0] || null) : null;
    const set = (selector, text) => { const el = $(selector, clockBar); if (el.textContent !== text) el.textContent = text; };
    set('[data-n]', timerName(main.row, main.covered));
    set('[data-t]', main.left > 0 ? Timer.clock(main.left) : '时间到');
    set('[data-s]', main.left <= 0 ? (main.row.hard ? '已停止递交' : '') : open.length ? (main.covered.length > 1 ? `还有${open.length}题没递交` : '') : '已递交');
    $('[data-go]', clockBar).hidden = !clockTarget;
    clockBar.classList.toggle('is-hot', main.left > 0 && main.left <= 10);
    clockBar.classList.toggle('is-over', main.left <= 0);
    clockBar.hidden = false;
  }

  async function loadTimers() {
    if (timerOff || document.visibilityState !== 'visible') return;
    try { board.load(await timerApi.list(room)); paintClocks(); }
    catch (error) { if (Timer.missing(error)) timerOff = true; }
  }
  function setupTimers() {
    if (timerOff) return;
    loadTimers();
    setInterval(loadTimers, 4000);
    setInterval(paintClocks, 250);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') loadTimers(); });
    window.addEventListener('storage', (event) => { if (event.key === 'classlive-mock:qt_timers') loadTimers(); });
  }

  // ---------- 签到、点名册编号、老师回复弹窗与在线心跳
  async function checkin() {
    if (!joined || PREVIEW) return;
    try {
      const res = await backend.rpc('ck_checkin_today', { p_classroom: room, p_sid: identity.sid });
      const status = Array.isArray(res) ? res[0] : res;
      if (status === 'login') { relogin = true; }
      else if (status === 'past') { closed = true; }
      paintBanner();
      boxes.forEach((box, key) => paintBox(key));
      paintAll();
      if (!LOCAL_ONLY && status !== 'login') {
        backend.rpc('ck_my_roster_no', { p_classroom: room }).then((no) => {
          const n = Number(Array.isArray(no) ? no[0] : no) || 0;
          const badge = panel && $('[data-cl-no]', panel);
          if (badge && n > 0) { badge.textContent = String(n); badge.hidden = false; }
        }).catch(() => {});
        backend.rpc('ck_my_feedback_threads', { p_classroom: room }).then((got) => {
          const row = Array.isArray(got) ? got[0] : got;
          const threads = row && Array.isArray(row.threads) ? row.threads : [];
          if (threads.length) showFeedbackReplies(threads);
        }).catch(() => {});
        if (fbBadge) fbBadge.refresh();
      }
    } catch (error) { /* 网络不通时照常显示，递交时再提示 */ }
  }
  let pingOff = false;
  async function ping(force) {
    if (!joined || PREVIEW || AUDIT || pingOff || relogin || (!force && document.visibilityState !== 'visible')) return;
    try { await backend.rpc('ck_ping', { p_classroom: room }); } catch (error) { if (notReady(error)) pingOff = true; }
  }

  // ---------- 课后心得（2026-12-25 阶段 435）：课堂感受（笑脸双卡）＋ ① 印象最深 ＋ ② 逐项掌握情况 ＋ ③ 心得感悟（全部完成方可递交，不含修仙元素）
  function setupReflection() {
    const box = $('[data-reflect]');
    if (!box) return;
    const caseNo = String(box.dataset.case || '').padStart(2, '0');
    const draftKey = `fim-reflect:${who}:${caseNo}`;
    const moodWrap = $('[data-rf-mood]', box);
    const moodGrid = $('[data-mood]', box);
    const moodState = $('[data-mood-state]', box);
    const pickSet = $('[data-rf-pick]', box);
    const radios = $$('input[type="radio"]', pickSet || box);
    const marksSet = $('[data-rf-marks]', box);
    const markRows = $$('[data-rf-item]', marksSet || box);
    const textWrap = $('[data-rf-text-wrap]', box);
    const ta = $('[data-rf-text]', box);
    const lenEl = $('[data-rf-len]', box);
    const saveBtn = $('[data-rf-save]', box);
    const stateEl = $('[data-rf-state]', box);
    const tipOf = (k) => $(`[data-rf-tip="${k}"]`, box);
    ['keydown', 'keyup', 'keypress'].forEach((type) => box.addEventListener(type, (event) => event.stopPropagation()));

    const solidReflect = (s) => String(s || '').replace(/^(【[^】]{1,12}】\s*)+/, '').replace(/[\s!-\/:-@\[-`{-~\u00a1-\u00bf\u2000-\u2bff\u3000-\u303f\ufe10-\ufe6f\uff01-\uff0f\uff1a-\uff20\uff3b-\uff40\uff5b-\uff65\uffe0-\uffee\u{1f000}-\u{1faff}]/gu, '');
    const fmtClock = (iso) => {
      const d = new Date(iso || Date.now());
      return `${d.getMonth() + 1} 月 ${d.getDate()} 日 ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    };

    // 课堂感受（与本科课后心得保持一致：每堂课一票、选了不能改）
    const MOOD_NAME = { 1: '有收获', '-1': '没跟上' };
    const mood = { mine: 0, ready: false, sending: false };
    const moodAllowed = Boolean(joined && !LOCAL_ONLY && !viewing);
    const paintMood = () => {
      if (!moodWrap) return;
      $$('[data-mood-v]', moodWrap).forEach((b) => {
        const on = Number(b.dataset.moodV) === mood.mine;
        b.classList.toggle('is-on', on);
        b.setAttribute('aria-pressed', String(on));
        b.disabled = !moodAllowed || !mood.ready || mood.sending || mood.mine !== 0;
      });
      moodWrap.classList.toggle('is-done', mood.mine !== 0);
      if (moodGrid) moodGrid.classList.toggle('is-done', mood.mine !== 0);
    };
    if (moodWrap) {
      if (!moodAllowed) {
        if (moodState) {
          moodState.textContent = PREVIEW ? '教师测试页：课堂感受仅在正式学生进入本堂课后开放投票。'
            : AUDIT ? '旁听身份不参与课堂感受统计，下面 ①—③ 的心得可在本机填写保存。'
              : viewing ? '往期课堂只能查看，不能投票或保存心得。'
                : '从“我的课堂”进入本堂课后，即可点选课堂感受并把心得交给老师。';
        }
        paintMood();
      } else {
        const moodOpen = () => { if (!mood.ready) { mood.ready = true; paintMood(); } };
        setTimeout(moodOpen, 8000);
        backend.rpc('ck_my_mood', { p_classroom: room })
          .then((value) => {
            const was = Number(Array.isArray(value) ? value[0] : value) || 0;
            if (was && !mood.mine) mood.mine = was;
            mood.ready = true;
            paintMood();
            if (mood.mine && moodState) moodState.textContent = `这堂课你已经选过了：${MOOD_NAME[mood.mine] || ''}。`;
          })
          .catch(moodOpen);
        moodWrap.addEventListener('click', async (event) => {
          const btn = event.target.closest('[data-mood-v]');
          if (!btn || mood.sending || !mood.ready || mood.mine !== 0 || !moodAllowed) return;
          const want = Number(btn.dataset.moodV);
          mood.sending = true;
          paintMood();
          try {
            const res = await backend.rpc('ck_set_mood', { p_classroom: room, p_mood: want });
            const st = res && res.status;
            if (st === 'closed') { if (moodState) moodState.textContent = '课堂已停止，不能再选了。'; }
            else if (st === 'login') { if (moodState) moodState.textContent = '请回“我的课堂”重新进入。'; }
            else if (st === 'done') { mood.mine = Number(res.mood) || want; if (moodState) moodState.textContent = `这堂课你已经选过了：${MOOD_NAME[mood.mine] || ''}。`; }
            else { mood.mine = want; if (moodState) moodState.textContent = `已记下，谢谢。这堂课你已经选过了：${MOOD_NAME[want]}。`; }
          } catch (error) {
            if (moodState) moodState.textContent = '没有记上，请稍后再试。';
          } finally {
            mood.sending = false;
            paintMood();
            clearFixedWarnings();
          }
        });
      }
    }

    // ① 印象最深 + ② 掌握情况 + ③ 心得文本状态与本机草稿
    const marks = {};
    const readState = () => {
      const checked = radios.find((r) => r.checked);
      return {
        pick: checked ? checked.value : null,
        marks: { ...marks },
        text: ta ? ta.value.trim() : '',
      };
    };
    const saveDraft = () => save(draftKey, { ...readState(), rawText: ta ? ta.value : '' });
    const paintCards = () => {
      radios.forEach((r) => {
        const card = r.closest('.fim-rf-card');
        if (card) card.classList.toggle('is-on', r.checked);
      });
    };
    const paintMarks = () => {
      markRows.forEach((row) => {
        const id = row.dataset.rfItem;
        const val = marks[id];
        $$('[data-rf-mark]', row).forEach((btn) => {
          const on = val !== undefined && Number(btn.dataset.rfMark) === val;
          btn.classList.toggle('is-on', on);
          btn.setAttribute('aria-pressed', String(on));
        });
      });
    };
    const paintLen = () => {
      if (lenEl && ta) lenEl.textContent = `${Array.from(ta.value).length} / 1000`;
    };
    const fillForm = (obj) => {
      if (!obj || typeof obj !== 'object') return;
      if (obj.pick) radios.forEach((r) => { r.checked = r.value === obj.pick; });
      if (obj.marks && typeof obj.marks === 'object') {
        Object.entries(obj.marks).forEach(([k, v]) => {
          const n = Number(v);
          if ([0, 1, 2].includes(n)) marks[k] = n;
        });
      }
      if (ta && typeof (obj.rawText ?? obj.text) === 'string') ta.value = obj.rawText ?? obj.text;
      paintCards();
      paintMarks();
      paintLen();
    };

    const isMoodMissing = () => Boolean(moodWrap && moodAllowed && mood.ready && mood.mine === 0 && !moodWrap.classList.contains('is-done'));
    const getMissingMarks = (v) => {
      const m = (v && v.marks) || {};
      return markRows.filter((row) => ![0, 1, 2].includes(m[row.dataset.rfItem]));
    };
    const isTextMissing = (v) => Boolean(ta && !solidReflect(v ? v.text : ta.value).length);

    function clearFixedWarnings() {
      const v = readState();
      if (moodWrap && !isMoodMissing()) { moodWrap.classList.remove('fim-rf-need'); const t = tipOf('mood'); if (t) t.hidden = true; }
      if (pickSet && v.pick) { pickSet.classList.remove('fim-rf-need'); const t = tipOf('pick'); if (t) t.hidden = true; }
      if (marksSet) {
        const miss = getMissingMarks(v);
        const missSet = new Set(miss);
        markRows.forEach((row) => { if (!missSet.has(row)) row.classList.remove('fim-rf-row-need'); });
        const t = tipOf('marks');
        if (!miss.length) { marksSet.classList.remove('fim-rf-need'); if (t) t.hidden = true; }
        else if (t && !t.hidden) t.textContent = `还有 ${miss.length} 项没选：请给每一项都选上“掌握了／基本懂／还没懂”。`;
      }
      if (textWrap && !isTextMissing(v)) { textWrap.classList.remove('fim-rf-need'); const t = tipOf('text'); if (t) t.hidden = true; }
      if (!why && saved) say(same() ? '已交给老师，可以改了再保存。' : '改过了，还没交：点“保存心得”交给老师。');
      else if (stateEl && stateEl.classList.contains('is-error')) {
        if (!isMoodMissing() && !(radios.length && !v.pick) && !getMissingMarks(v).length && !isTextMissing(v)) {
          say('各项均已填好，点“保存心得”即可递交。');
        }
      }
    }

    const pulseNeed = (el, tipKey, msg) => {
      if (!el) return;
      el.classList.remove('fim-rf-need');
      void el.offsetWidth;
      el.classList.add('fim-rf-need');
      const tip = tipOf(tipKey);
      if (tip) {
        if (msg) tip.textContent = msg;
        tip.hidden = false;
      }
    };

    const validateAll = (v) => {
      const missMood = isMoodMissing();
      const missPick = Boolean(radios.length && !(v && v.pick));
      const missMarks = getMissingMarks(v);
      const missText = isTextMissing(v);
      if (!missMood && !missPick && !missMarks.length && !missText) return '';
      let firstEl = null;
      const parts = [];
      if (missMood) { pulseNeed(moodWrap, 'mood'); firstEl = firstEl || moodWrap; parts.push('课堂感受（有收获／没跟上）'); }
      if (missPick) { pulseNeed(pickSet, 'pick'); firstEl = firstEl || pickSet; parts.push('① 印象最深'); }
      if (missMarks.length) {
        pulseNeed(marksSet, 'marks', `还有 ${missMarks.length} 项没选：请给每一项都选上“掌握了／基本懂／还没懂”。`);
        const missSet = new Set(missMarks);
        markRows.forEach((row) => row.classList.toggle('fim-rf-row-need', missSet.has(row)));
        firstEl = firstEl || missMarks[0] || marksSet;
        parts.push(`② ${missMarks.length} 项掌握情况`);
      }
      if (missText) { pulseNeed(textWrap, 'text'); firstEl = firstEl || textWrap; parts.push('③ 心得感悟'); }
      if (firstEl) {
        try { firstEl.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (error) { firstEl.scrollIntoView(); }
        if (firstEl === textWrap && ta) { try { ta.focus({ preventScroll: true }); } catch (error) { ta.focus(); } }
      }
      if (parts.length === 1) {
        if (missMood) return '“上完这堂课，你感觉怎么样？”还没选：请先点选“有收获”或“没跟上”，再递交心得。';
        if (missPick) return '① 印象最深的还没选：请先在 ① 点选一张卡片，再递交心得。';
        if (missMarks.length) return `② 掌握情况还有 ${missMarks.length} 项没选：请把每一项都选好，再递交心得。`;
        return '③ 心得感悟还没填写：请写下你的学习心得后再递交。';
      }
      return `请把所有选项选齐并填写心得后再递交（还差：${parts.join('、')}）。`;
    };

    const say = (text, kind) => {
      if (!stateEl) return;
      stateEl.textContent = text || '';
      stateEl.classList.toggle('is-ok', kind === 'ok');
      stateEl.classList.toggle('is-error', kind === 'error');
    };
    const why = !joined ? (viewing ? '往期课堂只能查看，不能保存心得。' : '进入本堂课堂以后，才能把心得交给老师（现在写的先保存在这台设备上）。')
      : LOCAL_ONLY ? (PREVIEW ? '教师测试页：心得只保存在这台设备上，不交给老师。' : '你是旁听：心得只保存在这台设备上，不交给老师。') : '';
    let saved = '';
    const same = () => JSON.stringify(readState()) === saved;

    // 恢复本机草稿
    fillForm(load(draftKey, null));

    radios.forEach((r) => r.addEventListener('change', () => { paintCards(); saveDraft(); clearFixedWarnings(); }));
    if (marksSet) {
      marksSet.addEventListener('click', (event) => {
        const btn = event.target.closest('[data-rf-mark]');
        if (!btn) return;
        const row = btn.closest('[data-rf-item]');
        if (!row) return;
        marks[row.dataset.rfItem] = Number(btn.dataset.rfMark);
        paintMarks();
        saveDraft();
        clearFixedWarnings();
      });
    }
    if (ta) ta.addEventListener('input', () => { paintLen(); saveDraft(); clearFixedWarnings(); });

    if (why) {
      say(why);
      if (saveBtn && !joined) saveBtn.disabled = Boolean(viewing);
    } else if (/^\d{2}$/.test(caseNo)) {
      backend.rpc('ck_reflect_mine', { p_classroom: room, p_case: caseNo }).then((value) => {
        const res = (Array.isArray(value) ? value[0] : value) || {};
        if (res.status !== 'ok') return;
        const cur = readState();
        const empty = !cur.pick && !Object.keys(cur.marks).length && !cur.text;
        if (empty) { fillForm({ pick: res.pick, marks: res.marks || {}, text: res.text || '' }); saveDraft(); }
        saved = JSON.stringify({ pick: res.pick || null, marks: res.marks || {}, text: String(res.text || '').trim() });
        const after = readState();
        const incomplete = !res.pick || getMissingMarks(after).length > 0 || isTextMissing(after);
        if (same() && incomplete) say(`已交给老师（${fmtClock(res.at)}）；如需修改再保存，请把各项选齐并填写心得。`);
        else say(same() ? `已交给老师（${fmtClock(res.at)}），可以改了再保存。` : `这台设备上有改过没交的心得：点“保存心得”交给老师（上次交的是 ${fmtClock(res.at)}）。`, same() ? 'ok' : '');
      }).catch(() => {});
    }

    if (saveBtn) {
      saveBtn.addEventListener('click', async () => {
        const v = readState();
        const errMsg = validateAll(v);
        if (errMsg) { say(errMsg, 'error'); return; }
        saveDraft();
        if (why) {
          say(joined ? why : (viewing ? why : '已保存在这台设备上；进入本堂课堂以后再点“保存心得”交给老师。'), joined ? 'ok' : '');
          return;
        }
        if (saved && same()) { say('已经交给老师了，没有改动。', 'ok'); return; }
        saveBtn.disabled = true;
        say('正在交给老师……');
        try {
          const value = await backend.rpc('ck_reflect_save', { p_classroom: room, p_case: caseNo, p_pick: v.pick, p_marks: v.marks, p_text: v.text });
          const res = (Array.isArray(value) ? value[0] : value) || {};
          if (res.status === 'ok') {
            saved = JSON.stringify(v);
            say(`已交给老师（${fmtClock(res.at)}），以后可以改了再保存。`, 'ok');
          } else {
            say(res.status === 'login' ? '请回“我的课堂”重新进入本堂课后再保存。' : '没有保存成功，请再点一次。', 'error');
          }
        } catch (problem) {
          const text = String((problem && problem.message) || problem);
          say(notReady(problem) ? '课后心得还没有开通（老师后台尚未更新），已先保存在这台设备上。'
            : /1000/.test(text) ? '心得最多 1000 字，请删短一些再保存。' : '没有保存成功：请检查网络后再点一次。', 'error');
        } finally {
          saveBtn.disabled = false;
        }
      });
    }
  }

  // ---------- 课次页底部的内嵌匿名建议箱（若无课后心得模块则保留兜底的课堂感受）
  function setupFeedback() {
    const host = $('[data-fim-feedback]');
    if (!host || !joined || LOCAL_ONLY) return;
    const hasReflect = Boolean($('[data-reflect]'));
    host.hidden = false;
    feedbackStyle();
    if (hasReflect) {
      if (!FBX) { host.hidden = true; return; }
      host.innerHTML = `<h2>匿名建议箱</h2><section class="clp-fb">${FBX.html(FBT, false, { mood: false })}</section>`;
      FBX.bind($('.clp-fb', host), { FB: FBT, enabled: true, idle: '可以提交多条。', send: sendFeedback });
      ['keydown', 'keyup', 'keypress'].forEach((type) => host.addEventListener(type, (event) => event.stopPropagation()));
      return;
    }
    host.innerHTML = `<h2>课后说两句</h2>
      <div class="fim-card"><h3>这堂课感觉怎么样</h3><div class="fim-mood" data-mood><button type="button" data-mood-v="1" aria-pressed="false" disabled>😊 有收获</button><button type="button" data-mood-v="-1" aria-pressed="false" disabled>😕 没跟上</button><span class="fq-state" data-mood-state role="status">每堂课只能选一次，选了不能改。</span></div></div>
      ${FBX ? `<section class="clp-fb">${FBX.html(FBT, false, { mood: false })}</section>` : ''}`;
    if (FBX) FBX.bind($('.clp-fb', host), { FB: FBT, enabled: true, idle: '可以提交多条。', send: sendFeedback });
    ['keydown', 'keyup', 'keypress'].forEach((type) => host.addEventListener(type, (event) => event.stopPropagation()));
    const moodBox = $('[data-mood]', host);
    const moodState = $('[data-mood-state]', host);
    const MOOD_NAME = { 1: '有收获', '-1': '没跟上' };
    const mood = { mine: 0, ready: false, sending: false };
    const paintMood = () => {
      $$('[data-mood-v]', host).forEach((b) => {
        const on = Number(b.dataset.moodV) === mood.mine;
        b.classList.toggle('is-on', on);
        b.setAttribute('aria-pressed', String(on));
        b.disabled = !mood.ready || mood.sending || mood.mine !== 0;
      });
      moodBox.classList.toggle('is-done', mood.mine !== 0);
    };
    const moodOpen = () => { if (!mood.ready) { mood.ready = true; paintMood(); } };
    setTimeout(moodOpen, 8000);
    backend.rpc('ck_my_mood', { p_classroom: room })
      .then((value) => {
        const was = Number(Array.isArray(value) ? value[0] : value) || 0;
        if (was && !mood.mine) mood.mine = was;
        mood.ready = true;
        paintMood();
        if (mood.mine) moodState.textContent = `这堂课你已经选过了：${MOOD_NAME[mood.mine] || ''}。`;
      })
      .catch(moodOpen);
    host.addEventListener('click', async (event) => {
      const moodButton = event.target.closest('[data-mood-v]');
      if (!moodButton || mood.sending || !mood.ready || mood.mine !== 0) return;
      const want = Number(moodButton.dataset.moodV);
      mood.sending = true;
      paintMood();
      try {
        const res = await backend.rpc('ck_set_mood', { p_classroom: room, p_mood: want });
        const status = res && res.status;
        if (status === 'closed') moodState.textContent = '课堂已停止，不能再选了。';
        else if (status === 'login') moodState.textContent = '请回“我的课堂”重新进入。';
        else if (status === 'done') { mood.mine = Number(res.mood) || want; moodState.textContent = `这堂课你已经选过了：${MOOD_NAME[mood.mine] || ''}。`; }
        else { mood.mine = want; moodState.textContent = `已记下，谢谢。这堂课你已经选过了：${MOOD_NAME[want]}。`; }
      } catch (error) { moodState.textContent = '没有记上，请稍后再试。'; }
      finally { mood.sending = false; paintMood(); }
    });
  }

  // ---------- 启动
  function start() {
    setupBoxes();
    setupPanel();
    paintBanner();
    paintAll();
    setupReflection();
    setupFeedback();
    checkin().then(() => { loadSubmissions(); loadStops(); });
    setupTimers();
    if (joined && !PREVIEW) {
      ping();
      setInterval(() => ping(), 30000);
      setInterval(loadStops, 30000);
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { ping(); loadStops(); loadSubmissions(); } else ping(true); });
      window.addEventListener('pagehide', () => ping(true));
    }
    if (location.hash.startsWith('#q-')) {
      const q = QUESTIONS.find((item) => `#${anchorOf(item)}` === location.hash);
      if (q) setTimeout(() => goTo(q), 400);
    }
  }
  window.FimStudent = { identity: () => ({ joined, viewing, preview: PREVIEW, audit: AUDIT, name: identity.name, sid: identity.sid, classroom: room }), backend, locked: () => ({ ...locked }) };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
