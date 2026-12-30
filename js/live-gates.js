/* 小游戏“老师开始”（课堂完整版投屏页，习近平经济思想概论，2026-11-22）
 * 用户：“辩论赛，机制图这类小游戏，要老师点击按钮后才可以游玩，参照pk对决的方式。防止有的学生提前把题目都做了。”
 * 机制图闯关（机制图下面的看板 [data-mech-board]）、分组讨论（[data-discuss]）、经营沙盘（[data-biz]）各加一条控制条：
 *   点“开始”（ck_game_start）以后，学生页才显示这一块（live-student.js 的 setupGameGates）；开始以前学生页只有一张“等老师开始”的卡片，
 *   角色卡、讨论题等介绍照常显示。开始以后可以“收起，重新开始”：学生页又收起，已经递交的作答、聊天室的发言都不受影响。
 *   辩论赛跟着“辩论流程”图的“开始”走（live-debate.js），不在这里。
 * 需要在本机登录教师工作台，并且当前课堂就是本页章节（同 live-acts.js 的 roomFor）。离线版没有这条控制条，学生页也不收起。
 * 2026-11-27 政治经济学讲解版（用户：“弹幕小问题也要老师开放后才能回答。”“习经的弹幕问题不用改。”）：每张弹幕小问题卡片（live-danmaku.js 建的 .dmq-card）
 *   加一行“开放作答／收起作答”（ck_game_start 的 dmq:NN，NN＝问号）；开放以前学生页的这道题不能发送（live-student.js 的 setupQuestionDanmaku）。
 * 2026-11-27 习经章节页也一样（用户：“弹幕小问题，也需要老师开放才能做，不然很多同学都提前写进去了。”）：问号按全页顺序，和政经同一套 dmq:NN；
 *   两案例章按案例发布课堂时，卡片属于哪个案例看 data-case（live-danmaku.js 从 slot“NN-…”取），当前课堂是另一个案例时这张卡片不能开放。
 * 2026-12-03（阶段 368）政经页面的机制图闯关也用这里的“开始机制图闯关”（[data-mech-board][data-case="NN"]，编号 mech:NN，NN＝网站案例号；
 *   页面写法见 #政治经济学/闯关/quest_games.py），后台不用改（ck_game_starts 本来就认 mech:两位数字）。
 */
(function () {
  'use strict';
  const config = window.CLASS_LIVE_CONFIG || { provider: 'off' };
  if (!window.ClassLive || config.provider === 'off') return;
  const targets = [];
  document.querySelectorAll('[data-mech-board]').forEach((box) => targets.push({ kind: 'mech', no: box.dataset.case, place: box, where: 'afterbegin' }));
  document.querySelectorAll('[data-discuss][data-practice], [data-biz][data-practice]').forEach((section) => {
    const first = section.querySelector('.rt-part');
    if (first) targets.push({ kind: section.matches('[data-biz]') ? 'biz' : 'disc', no: section.dataset.practice, place: first, where: 'beforebegin', section });
  });
  const list = targets.filter((t) => /^\d{2}$/.test(t.no || ''));
  const dmqs = Array.from(document.querySelectorAll('.dmq-card[data-dmq]'));   // 弹幕小问题（2026-11-27 政经；同日习经也加）
  if (!list.length && !dmqs.length) return;
  let backend = null;
  try { backend = window.ClassLive.create(config); } catch (error) { console.warn('[小游戏老师开始]', error.message); return; }
  const unit = config.unit || window.ClassLive.unitOf();
  const PLAIN = Boolean(config.plain);
  const NAME = { mech: '机制图闯关', disc: '分组讨论', biz: '经营沙盘' };
  const STUDENT = {
    mech: '学生页的机制图闯关',
    disc: '学生页的选角色、本组聊天室和全班表决',
    biz: '学生页的选角色组、本组聊天室和代表投票',
  };
  const SQL = 'tools/cloudbase-pg-20261122-小游戏老师开始.sql';
  // 按钮图标（线条图，不用表情符号：各家系统上的表情符号样子不一）
  const ico = (body) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
  const FLAG = ico('<path d="M6 21V4"/><path d="M6 4.5h11.5l-2.6 4 2.6 4H6z" fill="currentColor"/>');
  const UNDO = ico('<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3"/><path d="M4.5 4.5v4h4"/>');
  const SCREEN = ico('<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>');
  const FOLD = ico('<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><path d="M14.12 14.12a3 3 0 1 1-4.24-4.24"/><path d="M2 2l20 20"/>');
  const KEEP = ico('<path d="M12 3l7 3v5c0 5-3.5 8.5-7 10-3.5-1.5-7-5-7-10V6l7-3z"/><path d="M9 12l2 2 4-4"/>');
  const WARN = ico('<circle cx="12" cy="12" r="9"/><path d="M12 8v4.5"/><path d="M12 16h.01"/>');
  const UNDO_COPY = {
    biz: {
      title: '收起经营沙盘，稍后重新开始？',
      tone: 'safe',
      items: [
        { kind: 'fold', head: '学生页立即收起', body: '选角色组、本组聊天室和代表投票会重新隐藏，显示“等老师开始”；之后可随时再点“开始经营沙盘”。' },
        { kind: 'safe', head: '已有记录不受影响', body: PLAIN ? '学生已选的角色、聊天室发言、代表投票，以及经营台当前进度都原样保留。' : '学生已选的角色、聊天室发言、代表投票、已发修为，以及经营台当前进度都原样保留。' },
      ],
      hint: '小提示：如需清空本局的流程进度、代表与投票，请使用经营台下方的“清空本局”。',
      confirm: '确认收起',
    },
    disc: {
      title: '收起分组讨论，稍后重新开始？',
      tone: 'safe',
      items: [
        { kind: 'fold', head: '学生页立即收起', body: '选角色、本组聊天室和全班表决会重新隐藏，显示“等老师开始”；之后可随时再点“开始分组讨论”。' },
        { kind: 'safe', head: '已有记录不受影响', body: '学生已选的角色、聊天室发言和已递交的表决都原样保留。' },
      ],
      hint: '',
      confirm: '确认收起',
    },
    mech: {
      title: '收起机制图闯关，准备重开新局？',
      tone: 'warn',
      items: [
        { kind: 'fold', head: '学生页立即收起', body: '学生页的机制图闯关会重新隐藏，显示“等老师开始”。' },
        { kind: 'warn', head: '再次“开始”将重开新局', body: PLAIN ? '下次点“开始机制图闯关”时，上一局的闯关进度、通关名单与计时会清零，全班重新计时。' : '下次点“开始机制图闯关”时，上一局的闯关进度、通关名单与计时会清零，全班重新计时（不计修为）。' },
      ],
      hint: '',
      confirm: '确认收起',
    },
  };
  const esc = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const missing = (problem) => /PGRST202|42883|Could not find the function|未知的后台函数/.test(String((problem && problem.message) || problem));
  const rpcOne = async (name, params) => { const value = await backend.rpc(name, params); return (Array.isArray(value) ? value[0] : value) || {}; };
  const hhmm = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
  const roomFor = async (no) => {
    const rooms = await backend.fetchAll('classrooms', { course: config.course });
    const room = window.ClassLive.pickRoom(rooms, config.course, unit);
    if (!room || room.chapter !== unit) return null;
    if (room.case_no && Number(room.case_no) !== Number(no)) return null;
    return room;
  };

  const style = document.createElement('style');
  style.dataset.readable = 'panel';
  style.textContent = `
  .gate-ctl { margin: 14px 0; padding: 14px 16px; border: 1.5px solid #e2c784; border-radius: 16px; background: linear-gradient(135deg, #fffaf0, #fdf1d8); color: #3b2a07;
    font: 16px/1.6 -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif; text-align: left; box-shadow: 0 8px 20px -14px rgba(122, 90, 18, .5); }
  .gate-ctl.is-on { border-color: #9fceb4; background: linear-gradient(135deg, #f3faf5, #e3f3ea); color: #173b29; }
  .gate-row { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 12px; }
  /* 按钮（2026-11-26 用户：“机制图 · 闯关，按钮再美化一下”）：立体游戏按钮——上亮下暗的渐变＋底边厚度，按下去沉一下；图标用线条图 */
  .gate-ctl button { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 44px; padding: 0 18px; border: 0; border-radius: 12px; color: #3b2a07;
    background: linear-gradient(180deg, #ffffff, #f6efe2); box-shadow: inset 0 0 0 1.5px rgba(70, 51, 34, .22), 0 3px 0 rgba(70, 51, 34, .22), 0 8px 16px -10px rgba(70, 51, 34, .5);
    font: inherit; font-weight: 800; line-height: 1.2; white-space: nowrap; cursor: pointer; transition: transform .12s ease, box-shadow .12s ease, filter .15s ease; }
  .gate-ctl button svg { flex: 0 0 auto; width: 20px; height: 20px; }
  .gate-ctl button:not(:disabled):hover { transform: translateY(-1px); filter: brightness(1.04); }
  .gate-ctl button:not(:disabled):active { transform: translateY(2px); box-shadow: inset 0 0 0 1.5px rgba(70, 51, 34, .22), 0 1px 0 rgba(70, 51, 34, .22); }
  .gate-ctl button:focus-visible { outline: 3px solid rgba(35, 101, 95, .45); outline-offset: 2px; }
  .gate-ctl button.is-main { min-height: 52px; padding: 0 24px 0 12px; color: #fff; font-size: 18px; letter-spacing: .02em; text-shadow: 0 1px 0 rgba(0, 0, 0, .25);
    background: linear-gradient(180deg, rgba(255, 255, 255, .22), rgba(255, 255, 255, 0) 50%), linear-gradient(180deg, #2f8478, #1c5a52);
    box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .18), 0 4px 0 #123e39, 0 12px 22px -10px rgba(18, 62, 57, .7); }
  .gate-ctl button.is-main:not(:disabled):active { box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .18), 0 1px 0 #123e39; }
  .gate-ctl button.is-main .gate-ico { display: grid; place-items: center; width: 32px; height: 32px; border-radius: 50%; color: #7a3d0c; background: linear-gradient(180deg, #ffe9a8, #f2bb4c); box-shadow: inset 0 -2px 0 rgba(122, 61, 12, .25); text-shadow: none; }
  .gate-ctl button.is-main .gate-ico svg { width: 18px; height: 18px; }
  .gate-ctl button.is-screen { color: #ffe3a3; background: linear-gradient(180deg, rgba(255, 255, 255, .12), rgba(255, 255, 255, 0) 50%), linear-gradient(180deg, #3a2c3f, #1f1824);
    box-shadow: inset 0 0 0 1px rgba(255, 217, 138, .35), 0 3px 0 #0e0b10, 0 10px 18px -10px rgba(14, 11, 16, .8); }
  .gate-ctl button.is-screen:not(:disabled):active { box-shadow: inset 0 0 0 1px rgba(255, 217, 138, .35), 0 1px 0 #0e0b10; }
  .gate-ctl button.is-undo, .gate-ctl button.is-warn { color: #8a3a22; background: linear-gradient(180deg, #ffffff, #fbefe9); box-shadow: inset 0 0 0 1.5px rgba(164, 73, 45, .4), 0 3px 0 rgba(164, 73, 45, .25); }
  .gate-ctl button.is-undo:not(:disabled):active, .gate-ctl button.is-warn:not(:disabled):active { box-shadow: inset 0 0 0 1.5px rgba(164, 73, 45, .4), 0 1px 0 rgba(164, 73, 45, .25); }
  .gate-ctl button:disabled { opacity: .5; cursor: default; transform: none; filter: none; }
  @media (prefers-reduced-motion: reduce) { .gate-ctl button { transition: none; } }
  .gate-ctl button[hidden] { display: none; }
  /* 状态：小圆点＋短句（没开始琥珀色，进行中绿色、一闪一闪），出问题时是一句赭红色的提醒 */
  .gate-state { flex: 1 1 260px; min-width: 0; display: inline-flex; align-items: center; gap: 9px; font-weight: 700; }
  .gate-state::before { content: ""; flex: 0 0 auto; width: 10px; height: 10px; border-radius: 50%; background: #d39b2a; box-shadow: 0 0 0 4px rgba(211, 155, 42, .18); }
  .gate-state[data-tone="on"]::before { background: #2f9e6e; box-shadow: 0 0 0 4px rgba(47, 158, 110, .2); animation: gate-live 1.8s ease-in-out infinite; }
  .gate-state[data-tone="warn"] { color: #8a3a22; }
  .gate-state[data-tone="warn"]::before { background: #a4492d; box-shadow: 0 0 0 4px rgba(164, 73, 45, .16); }
  @keyframes gate-live { 50% { box-shadow: 0 0 0 7px rgba(47, 158, 110, 0); } }
  @media (prefers-reduced-motion: reduce) { .gate-state[data-tone="on"]::before { animation: none; } }
  /* 控制条下面的说明收进“说明 ▾” */
  .gate-tip { margin: 8px 0 0; }
  .gate-tip > summary { display: inline-flex; align-items: center; gap: 6px; padding: 2px 12px 2px 8px; border: 1px solid rgba(122, 90, 18, .3); border-radius: 999px;
    background: rgba(255, 255, 255, .7); color: #7a5a12; font: 700 13.5px/1.6 -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif; cursor: pointer; list-style: none; }
  .gate-tip > summary::-webkit-details-marker { display: none; }
  .gate-tip > summary::before { content: "i"; display: grid; place-items: center; width: 17px; height: 17px; border-radius: 50%; background: #b5701e; color: #fff; font: italic 800 11.5px/1 Georgia, serif; }
  .gate-tip > summary::after { content: "▾"; font-size: 11px; }
  .gate-tip[open] > summary::after { content: "▴"; }
  .gate-ctl.is-on .gate-tip > summary { border-color: rgba(47, 120, 88, .3); color: #2f6b4f; }
  .gate-ctl.is-on .gate-tip > summary::before { background: #2f9e6e; }
  .gate-note { margin: 6px 0 0; color: #6d6259; font-size: 13.5px; }
  .gate-ctl.is-on .gate-note { color: #3f6b55; }
  .gate-ctl.is-merged .act-ctl-row { gap: 10px; }
  /* 弹幕小问题“开放作答”（2026-11-27）：卡片里一行小按钮＋状态 */
  .dmq-gate { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; margin: 10px 0 4px; font: 15px/1.5 -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif; }
  .dmq-gate button { display: inline-flex; align-items: center; gap: 6px; min-height: 38px; padding: 0 14px; border: 0; border-radius: 10px; font: inherit; font-weight: 800; cursor: pointer;
    color: #fff; background: linear-gradient(180deg, rgba(255, 255, 255, .2), rgba(255, 255, 255, 0) 50%), linear-gradient(180deg, #2f8478, #1c5a52);
    box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .18), 0 3px 0 #123e39; transition: transform .12s ease, box-shadow .12s ease; }
  .dmq-gate button svg { width: 17px; height: 17px; }
  .dmq-gate button:not(:disabled):active { transform: translateY(2px); box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .18), 0 1px 0 #123e39; }
  .dmq-gate button.is-close { color: #8a3a22; background: linear-gradient(180deg, #ffffff, #fbefe9); box-shadow: inset 0 0 0 1.5px rgba(164, 73, 45, .4), 0 3px 0 rgba(164, 73, 45, .25); }
  .dmq-gate button:disabled { opacity: .5; cursor: default; transform: none; }
  .dmq-gate button[hidden] { display: none; }
  .dmq-gate-state { display: inline-flex; align-items: center; gap: 8px; color: #6d6259; font-weight: 700; }
  .dmq-gate-state::before { content: ""; width: 9px; height: 9px; border-radius: 50%; background: #d39b2a; box-shadow: 0 0 0 4px rgba(211, 155, 42, .18); }
  .dmq-gate-state[data-tone="on"] { color: #23655f; }
  .dmq-gate-state[data-tone="on"]::before { background: #2f9e6e; box-shadow: 0 0 0 4px rgba(47, 158, 110, .2); }
  .dmq-gate-state[data-tone="warn"] { color: #8a3a22; }
  .dmq-gate-state[data-tone="warn"]::before { background: #a4492d; box-shadow: 0 0 0 4px rgba(164, 73, 45, .16); }
  .gate-ctl.is-merged .gate-state { flex: 1 1 240px; }
  /* “收起，重新开始”确认对话框（2026-12-19 阶段 408）：替换原生 confirm，适配教室投屏与移动端 */
  .gate-dlg { box-sizing: border-box; width: min(516px, calc(100vw - 28px)); max-width: none; max-height: calc(100dvh - 32px); margin: auto; padding: 0; border: 1.5px solid rgba(164, 73, 45, .22);
    border-radius: 20px; background: #fffdf8; color: #2a2118; text-align: left; text-indent: 0; overflow: hidden;
    box-shadow: 0 28px 68px -18px rgba(32, 22, 12, .42), 0 0 0 1px rgba(255, 255, 255, .6) inset;
    font: 15.5px/1.6 -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif; }
  .gate-dlg[open] { animation: gate-dlg-in .18s cubic-bezier(.2, .9, .3, 1.15); }
  .gate-dlg::backdrop { background: rgba(28, 22, 16, .48); backdrop-filter: blur(4px); -webkit-backdrop-filter: blur(4px); }
  .gate-dlg *, .gate-dlg *::before, .gate-dlg *::after { box-sizing: border-box; }
  .gate-dlg-bar { height: 5px; background: linear-gradient(90deg, #b85132 0%, #d48a34 52%, #2f8478 100%); }
  .gate-dlg[data-tone="warn"] .gate-dlg-bar { background: linear-gradient(90deg, #a4492d 0%, #cc5f34 58%, #e2a23f 100%); }
  .gate-dlg-box { max-height: calc(100dvh - 38px); overflow-y: auto; padding: 20px 22px 18px; }
  .gate-dlg-head { display: flex; align-items: flex-start; gap: 14px; }
  .gate-dlg-badge { flex: 0 0 auto; display: grid; place-items: center; width: 46px; height: 46px; margin-top: 2px; border-radius: 50%;
    color: #a4492d; background: linear-gradient(160deg, #fff5ee, #f8ded1);
    box-shadow: inset 0 0 0 1.5px rgba(164, 73, 45, .22), 0 6px 14px -8px rgba(164, 73, 45, .55); }
  .gate-dlg-badge svg { width: 22px; height: 22px; }
  .gate-dlg-hgroup { flex: 1 1 auto; min-width: 0; }
  .gate-dlg-eyebrow { display: inline-flex; align-items: center; gap: 7px; margin: 0; padding: 2px 10px 2px 8px; border-radius: 999px;
    background: #eef7f2; border: 1px solid rgba(47, 158, 110, .28); color: #1e5b43; font-size: 13px; font-weight: 800; line-height: 1.5; text-indent: 0; }
  .gate-dlg-dot { flex: 0 0 auto; width: 8px; height: 8px; border-radius: 50%; background: #2f9e6e; box-shadow: 0 0 0 3px rgba(47, 158, 110, .22); }
  .gate-dlg-title { margin: 8px 0 0; padding: 0; border: 0; color: #2a2118; font: 800 20px/1.35 -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif; text-indent: 0; text-wrap: balance; }
  .gate-dlg-x { flex: 0 0 auto; display: grid; place-items: center; width: 34px; height: 34px; margin: -2px -4px 0 0; padding: 0; border: 0; border-radius: 50%;
    background: #f4ede2; color: #6d6259; font: 700 21px/1 -apple-system, BlinkMacSystemFont, sans-serif; cursor: pointer; transition: background .12s ease, color .12s ease; }
  .gate-dlg-x:hover { background: #eadfce; color: #2a2118; }
  .gate-dlg-x:focus-visible { outline: 3px solid rgba(35, 101, 95, .45); outline-offset: 2px; }
  .gate-dlg-points { display: grid; gap: 10px; margin: 16px 0 0; padding: 0; list-style: none; }
  .gate-dlg-item { display: grid; grid-template-columns: 30px minmax(0, 1fr); gap: 11px; align-items: start; padding: 12px 14px; border-radius: 13px; border: 1px solid transparent; }
  .gate-dlg-item.is-fold { background: #fff9ee; border-color: rgba(211, 155, 42, .34); }
  .gate-dlg-item.is-safe { background: #f2faf6; border-color: rgba(35, 101, 95, .24); }
  .gate-dlg-item.is-warn { background: #fdf3ee; border-color: rgba(164, 73, 45, .3); }
  .gate-dlg-ico { display: grid; place-items: center; width: 30px; height: 30px; margin-top: 1px; border-radius: 50%; }
  .gate-dlg-ico svg { width: 17px; height: 17px; }
  .gate-dlg-item.is-fold .gate-dlg-ico { background: rgba(211, 155, 42, .18); color: #9a5f10; }
  .gate-dlg-item.is-safe .gate-dlg-ico { background: rgba(35, 101, 95, .14); color: #23655f; }
  .gate-dlg-item.is-warn .gate-dlg-ico { background: rgba(164, 73, 45, .15); color: #a4492d; }
  .gate-dlg-item b { display: block; font-size: 15.5px; font-weight: 800; line-height: 1.4; }
  .gate-dlg-item.is-fold b { color: #7a4c0b; }
  .gate-dlg-item.is-safe b { color: #1a524a; }
  .gate-dlg-item.is-warn b { color: #8c341b; }
  .gate-dlg-item p { margin: 3px 0 0; color: #473d33; font-size: 14.5px; line-height: 1.6; text-indent: 0; text-wrap: pretty; }
  .gate-dlg-hint { margin: 11px 2px 0; padding: 0; color: #786b5e; font-size: 13.5px; line-height: 1.55; text-indent: 0; text-wrap: pretty; }
  .gate-dlg-hint[hidden] { display: none; }
  .gate-dlg-foot { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 10px; margin-top: 18px; padding-top: 16px; border-top: 1px solid rgba(70, 51, 34, .11); }
  .gate-dlg-btn { display: inline-flex; align-items: center; justify-content: center; gap: 7px; min-height: 44px; padding: 0 20px; border: 0; border-radius: 12px;
    font: 800 15.5px/1.2 -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif; white-space: nowrap; cursor: pointer;
    transition: transform .12s ease, box-shadow .12s ease, filter .14s ease; }
  .gate-dlg-btn svg { flex: 0 0 auto; width: 18px; height: 18px; }
  .gate-dlg-btn:hover { transform: translateY(-1px); filter: brightness(1.03); }
  .gate-dlg-btn:focus-visible { outline: 3px solid rgba(35, 101, 95, .45); outline-offset: 2px; }
  .gate-dlg-btn.is-cancel { color: #3b2a07; background: linear-gradient(180deg, #ffffff, #f6efe2);
    box-shadow: inset 0 0 0 1.5px rgba(70, 51, 34, .22), 0 3px 0 rgba(70, 51, 34, .18), 0 8px 16px -10px rgba(70, 51, 34, .42); }
  .gate-dlg-btn.is-cancel:active { transform: translateY(2px); box-shadow: inset 0 0 0 1.5px rgba(70, 51, 34, .22), 0 1px 0 rgba(70, 51, 34, .18); }
  .gate-dlg-btn.is-ok { padding: 0 22px; color: #fff; text-shadow: 0 1px 0 rgba(0, 0, 0, .24);
    background: linear-gradient(180deg, rgba(255, 255, 255, .2), rgba(255, 255, 255, 0) 50%), linear-gradient(180deg, #bc5434, #8f371d);
    box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .18), 0 3px 0 #5f210f, 0 10px 20px -10px rgba(143, 55, 29, .72); }
  .gate-dlg-btn.is-ok:active { transform: translateY(2px); box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .18), 0 1px 0 #5f210f; }
  @keyframes gate-dlg-in { from { opacity: 0; transform: translateY(10px) scale(.97); } to { opacity: 1; transform: none; } }
  @media (max-width: 520px) {
    .gate-dlg { width: calc(100vw - 20px); border-radius: 16px; }
    .gate-dlg-box { padding: 16px 16px 15px; }
    .gate-dlg-head { gap: 11px; }
    .gate-dlg-badge { width: 40px; height: 40px; }
    .gate-dlg-badge svg { width: 20px; height: 20px; }
    .gate-dlg-title { font-size: 18px; }
    .gate-dlg-item { padding: 10px 12px; gap: 9px; }
    .gate-dlg-foot { margin-top: 15px; padding-top: 13px; }
    .gate-dlg-btn { flex: 1 1 0; padding: 0 12px; }
  }
  @media (prefers-reduced-motion: reduce) { .gate-dlg[open], .gate-dlg-btn { animation: none; transition: none; } }
  @media print { .gate-dlg { display: none !important; } }
  `;
  document.head.appendChild(style);

  // 共享确认对话框（2026-12-19 阶段 408）：点击“收起，重新开始”时弹出，返回 Promise<boolean>
  let undoDlg = null;
  let undoResolve = null;
  const closeUndoDlg = (ok) => {
    const done = undoResolve;
    undoResolve = null;
    if (undoDlg && undoDlg.open) undoDlg.close();
    if (done) done(Boolean(ok));
  };
  const ensureUndoDlg = () => {
    if (undoDlg) return undoDlg;
    const dlg = document.createElement('dialog');
    dlg.className = 'gate-dlg';
    dlg.setAttribute('data-ix', '');
    dlg.setAttribute('data-gate-dlg', '');
    dlg.setAttribute('aria-labelledby', 'gate-dlg-title');
    dlg.innerHTML = '<div class="gate-dlg-bar" aria-hidden="true"></div>'
      + '<div class="gate-dlg-box">'
      + `<div class="gate-dlg-head"><span class="gate-dlg-badge" aria-hidden="true">${UNDO}</span>`
      + '<div class="gate-dlg-hgroup"><p class="gate-dlg-eyebrow" data-gate-dlg-tag></p><h2 class="gate-dlg-title" id="gate-dlg-title" data-gate-dlg-title></h2></div>'
      + '<button type="button" class="gate-dlg-x" data-gate-dlg-cancel aria-label="关闭对话框">×</button></div>'
      + '<ul class="gate-dlg-points" data-gate-dlg-points></ul>'
      + '<p class="gate-dlg-hint" data-gate-dlg-hint hidden></p>'
      + `<div class="gate-dlg-foot"><button type="button" class="gate-dlg-btn is-cancel" data-gate-dlg-cancel>先不收起</button>`
      + `<button type="button" class="gate-dlg-btn is-ok" data-gate-dlg-ok>${UNDO}<span data-gate-dlg-ok-text>确认收起</span></button></div>`
      + '</div>';
    dlg.addEventListener('cancel', (event) => { event.preventDefault(); closeUndoDlg(false); });
    dlg.addEventListener('click', (event) => {
      event.stopPropagation();
      if (event.target === dlg) { closeUndoDlg(false); return; }
      if (event.target.closest('[data-gate-dlg-cancel]')) { closeUndoDlg(false); return; }
      if (event.target.closest('[data-gate-dlg-ok]')) closeUndoDlg(true);
    });
    dlg.addEventListener('keydown', (event) => { event.stopPropagation(); });
    document.addEventListener('classlive:games-reset', () => closeUndoDlg(false));
    document.body.appendChild(dlg);
    undoDlg = dlg;
    return dlg;
  };
  const askUndo = (kind, startedAt) => {
    const copy = UNDO_COPY[kind] || UNDO_COPY.disc;
    const dlg = ensureUndoDlg();
    if (typeof dlg.showModal !== 'function') {
      return Promise.resolve(window.confirm(`${copy.title}\n\n${copy.items.map((x) => `· ${x.head}：${x.body}`).join('\n')}`));
    }
    if (undoResolve) closeUndoDlg(false);
    const when = hhmm(startedAt);
    const iconOf = { fold: FOLD, safe: KEEP, warn: WARN };
    dlg.dataset.tone = copy.tone;
    dlg.querySelector('[data-gate-dlg-tag]').innerHTML = `<span class="gate-dlg-dot" aria-hidden="true"></span>${esc(NAME[kind] || '小游戏')} · ${when ? `${esc(when)} 开始` : '进行中'}`;
    dlg.querySelector('[data-gate-dlg-title]').textContent = copy.title;
    dlg.querySelector('[data-gate-dlg-points]').innerHTML = copy.items.map((item) =>
      `<li class="gate-dlg-item is-${item.kind}"><span class="gate-dlg-ico" aria-hidden="true">${iconOf[item.kind] || FOLD}</span>`
      + `<div><b>${esc(item.head)}</b><p>${esc(item.body)}</p></div></li>`).join('');
    const hintEl = dlg.querySelector('[data-gate-dlg-hint]');
    hintEl.textContent = copy.hint || '';
    hintEl.hidden = !copy.hint;
    dlg.querySelector('[data-gate-dlg-ok-text]').textContent = copy.confirm || '确认收起';
    const vv = window.visualViewport;
    if (vv && vv.width && vv.width < window.innerWidth - 2) {
      const w = Math.min(516, Math.max(280, Math.round(vv.width - 20)));
      dlg.style.width = `${w}px`;
      dlg.style.marginLeft = `${Math.max(10, Math.round(vv.offsetLeft + (vv.width - w) / 2))}px`;
      dlg.style.marginRight = 'auto';
    } else {
      dlg.style.width = '';
      dlg.style.marginLeft = '';
      dlg.style.marginRight = '';
    }
    return new Promise((resolve) => {
      undoResolve = resolve;
      dlg.showModal();
      const cancelBtn = dlg.querySelector('.gate-dlg-btn.is-cancel');
      if (cancelBtn) cancelBtn.focus();
    });
  };

  list.forEach((t) => {
    const key = `${t.kind}:${t.no}`;
    // 机制图闯关：和下面“打开闯关大屏”那条控制条（live-acts.js）合成一条（2026-11-22 用户“都做吧”：两条控制条上下叠着、样式不一）；
    // 经营沙盘：并进卡片最上面的经营台（2026-11-26，biz_sim.js 画的 [data-bzx-launch]，用户：“截图这块是不是放在最上方比较好？跟‘开始经营沙盘’结合在一起。”）
    const opener = t.kind === 'mech' ? t.place.querySelector('.act-ctl') : t.kind === 'biz' && t.section ? t.section.querySelector('[data-bzx-launch]') : null;
    let bar;
    if (opener && opener.querySelector('[data-ms-open], [data-bzx-open]')) {
      bar = opener;
      bar.classList.add('gate-ctl', 'is-merged');
      const row = bar.querySelector('.act-ctl-row');
      const openBtn = row.querySelector('[data-ms-open], [data-bzx-open]');
      openBtn.classList.remove('is-main');
      openBtn.classList.add('is-screen');
      const told = row.querySelector('.act-state');
      if (told) told.remove();
      row.insertAdjacentHTML('afterbegin', `<button type="button" class="is-main" data-gate-go><span class="gate-ico">${FLAG}</span>开始${esc(NAME[t.kind])}</button><button type="button" class="is-undo" data-gate-undo hidden>${UNDO}收起，重新开始</button>`);
      row.insertAdjacentHTML('beforeend', '<span class="gate-state" data-gate-state role="status"></span>');
      row.insertAdjacentHTML('afterend', `<details class="gate-tip"><summary>说明</summary><p class="gate-note">点“开始”以前，${esc(STUDENT[t.kind])}收起，只显示“等老师开始”；点了以后马上显示。`
        + (t.kind === 'biz' ? `点“打开 2.5D 经营大屏”（或“🔊 语音讲规则”），在等距沙盘上一步一步主持：选角商量 → 四季度跨期建设与突发事件 → 全班季度理解题 → ${PLAIN ? '百分制总评复盘' : '百分制总评与修为复盘'}（亦支持无学生试讲推演）。</p></details>`
          : `学生在自己的页面上闯关${PLAIN ? '' : '（不计修为）'}；点“打开闯关大屏”，在大屏上看在闯和通关的人数，再一步一步揭晓机制图和每个箭头的道理。</p></details>`));
    } else {
      bar = document.createElement('div');
      bar.className = 'gate-ctl';
      bar.setAttribute('data-ix', '');
      bar.innerHTML = `<div class="gate-row"><button type="button" class="is-main" data-gate-go><span class="gate-ico">${FLAG}</span>开始${esc(NAME[t.kind])}</button>`
        + `<button type="button" class="is-undo" data-gate-undo hidden>${UNDO}收起，重新开始</button><span class="gate-state" data-gate-state role="status"></span></div>`
        + `<details class="gate-tip"><summary>说明</summary><p class="gate-note">点“开始”以前，${esc(STUDENT[t.kind])}都收起，只显示“等老师开始”；点了以后马上显示。</p></details>`;
      t.place.insertAdjacentElement(t.where, bar);
    }
    const go = bar.querySelector('[data-gate-go]');
    const undo = bar.querySelector('[data-gate-undo]');
    const state = bar.querySelector('[data-gate-state]');
    let room = null;
    let at = '';         // 开始的时间（没开始为空）
    let busy = false;
    let off = '';        // 后台还没有这个功能时的说明
    const paint = () => {
      const on = Boolean(at);
      bar.classList.toggle('is-on', on);
      go.hidden = on;
      undo.hidden = !on;
      go.disabled = busy || !room || Boolean(off);
      undo.disabled = busy || !room;
      state.dataset.tone = off || !room ? 'warn' : on ? 'on' : 'idle';
      state.textContent = off || (!room ? `当前课堂不是本${config.kind === 'concept-html' && config.course !== 'judicial-finance' ? '案例' : '章'}（或没有登录教师工作台）：先在工作台发布本${config.kind === 'concept-html' && config.course !== 'judicial-finance' ? '案例' : '章'}课堂，再刷新本页。`
        : on ? `进行中 · ${hhmm(at)} 开始，学生页已显示${NAME[t.kind]}` : '未开始 · 学生页只显示“等老师开始”');
    };
    const take = (res) => { const started = (res && res.started) || {}; at = started[key] || ''; };
    async function refresh() {
      if (!room) return;
      try {
        take(await rpcOne('ck_game_started', { p_classroom: Number(room.id) || room.id }));
        off = '';
      } catch (problem) {
        if (missing(problem)) off = `后台还没有“老师开始”这个功能：请先在云开发 SQL 编辑器执行 ${SQL}（执行以前学生页不收起）。`;
        else console.warn('[小游戏老师开始]', problem);
      }
      paint();
    }
    async function set(on) {
      if (busy || !room) return;
      if (!on && !(await askUndo(t.kind, at))) { if (!undo.hidden && !undo.disabled) undo.focus(); return; }
      if (busy || !room) return;
      busy = true;
      paint();
      try {
        take(await rpcOne('ck_game_start', { p_classroom: Number(room.id) || room.id, p_game: key, p_on: on }));
        off = '';
      } catch (problem) {
        if (missing(problem)) off = `后台还没有“老师开始”这个功能：请先在云开发 SQL 编辑器执行 ${SQL}（执行以前学生页不收起）。`;
        else (window.ClassLive && window.ClassLive.alert ? window.ClassLive.alert({ eyebrow: NAME[t.kind], title: `没有${on ? '开始' : '收起'}`, message: String((problem && problem.message) || problem), tone: 'warn', icon: 'warn' }) : window.alert(`没有${on ? '开始' : '收起'}：${problem.message || problem}`));
      }
      busy = false;
      paint();
    }
    go.addEventListener('click', () => set(true));
    undo.addEventListener('click', () => set(false));
    document.addEventListener('classlive:games-reset', () => refresh());   // 投屏页“复原”以后（阶段 371）：后台的门已经关上，马上重读
    paint();
    (async () => {
      try { room = await roomFor(t.no); } catch (error) { room = null; }
      paint();
      if (room) refresh();
      setInterval(async () => {
        if (document.hidden) return;
        if (!room) { try { room = await roomFor(t.no); } catch (error) { room = null; } paint(); }
        if (room) refresh();
      }, 15000);
    })();
  });

  // ---------- 弹幕小问题“开放作答”（2026-11-27 政经；同日习经也加） ----------
  // 一个页面一个课堂：读一次 ck_game_started，各张卡片按 dmq:NN 显示；点“开放作答”／“收起作答”调 ck_game_start。
  // 习经两案例章按案例发布的课堂（room.case_no）只管自己那个案例的卡片（data-case），另一个案例的卡片不能开放。
  // 后台还没有这项功能（ck_game_started 不带 dmq）时按钮不能点，提示先执行 SQL（执行以前学生页照原样能发）。
  if (dmqs.length) {
    const DMQ_SQL = 'tools/cloudbase-pg-20261127-弹幕小问题开放.sql';
    const PLAY = ico('<path d="M8 5.5v13l10-6.5z" fill="currentColor"/>');
    const STOP = ico('<rect x="6.5" y="6.5" width="11" height="11" rx="1.5"/>');
    let room = null;
    let started = {};
    let can = null;         // 后台有没有这项功能（null＝还没问到）
    let busy = '';          // 正在开放／收起的那一题
    // 本页章节的当前课堂（不看案例：两案例章按案例发布时，各张卡片再看 data-case）
    const roomAny = async () => {
      const rooms = await backend.fetchAll('classrooms', { course: config.course });
      const pick = window.ClassLive.pickRoom(rooms, config.course, unit);
      return pick && pick.chapter === unit ? pick : null;
    };
    const otherCase = (c) => Boolean(room && room.case_no && c.caseNo && Number(room.case_no) !== Number(c.caseNo));
    const cards = dmqs.map((card) => {
      const key = `dmq:${String(Number(card.dataset.dmq)).padStart(2, '0')}`;
      const row = document.createElement('div');
      row.className = 'dmq-gate';
      row.setAttribute('data-ix', '');
      row.innerHTML = `<button type="button" data-dmq-go>${PLAY}开放作答</button><button type="button" class="is-close" data-dmq-undo hidden>${STOP}收起作答</button>`
        + '<span class="dmq-gate-state" data-dmq-state role="status"></span>';
      ['click', 'keydown'].forEach((type) => row.addEventListener(type, (event) => event.stopPropagation()));
      const head = card.querySelector('.dmq-head');
      if (head) head.insertAdjacentElement('afterend', row); else card.prepend(row);
      const c = { card, key, caseNo: card.dataset.case || '', go: row.querySelector('[data-dmq-go]'), undo: row.querySelector('[data-dmq-undo]'), state: row.querySelector('[data-dmq-state]') };
      c.go.addEventListener('click', () => setDmq(c, true));
      c.undo.addEventListener('click', () => setDmq(c, false));
      return c;
    });
    const paintDmq = () => cards.forEach((c) => {
      const at = started[c.key] || '';
      c.card.classList.toggle('is-open', Boolean(at));
      c.go.hidden = Boolean(at);
      c.undo.hidden = !at;
      const other = otherCase(c);
      c.go.disabled = Boolean(busy) || !room || can !== true || other;
      c.undo.disabled = Boolean(busy) || !room || other;
      c.state.dataset.tone = !room || can === false || other ? 'warn' : at ? 'on' : 'idle';
      c.state.textContent = !room ? `当前课堂不是本${config.kind === 'concept-html' && config.course !== 'judicial-finance' ? '案例' : '章'}（或没有登录教师工作台）：先在工作台发布本${config.kind === 'concept-html' && config.course !== 'judicial-finance' ? '案例' : '章'}课堂，再刷新本页。`
        : other ? `这道题属于案例 ${c.caseNo}，当前课堂是案例 ${String(room.case_no).padStart(2, '0')}：在工作台发布案例 ${c.caseNo} 的课堂以后才能开放。`
        : can === false ? `后台还没有“开放作答”：请先在云开发 SQL 编辑器执行 ${DMQ_SQL}（执行以前学生页照原样能发）。`
          : busy === c.key ? '正在处理……' : at ? `已开放 · ${hhmm(at)} 起学生可以发送` : '未开放 · 学生页这道题还不能发送';
    });
    const takeDmq = (res) => { can = res && res.dmq === true; started = (res && res.started) || {}; };
    async function refreshDmq() {
      if (!room) return;
      try { takeDmq(await rpcOne('ck_game_started', { p_classroom: Number(room.id) || room.id })); } catch (problem) { if (missing(problem)) can = false; else console.warn('[弹幕小问题开放]', problem); }
      paintDmq();
    }
    async function setDmq(c, on) {
      if (busy || !room || otherCase(c) || (on && can !== true)) return;
      busy = c.key;
      paintDmq();
      try {
        takeDmq(await rpcOne('ck_game_start', { p_classroom: Number(room.id) || room.id, p_game: c.key, p_on: on }));
      } catch (problem) {
        if (missing(problem) || /小游戏编号不对/.test(String((problem && problem.message) || problem))) can = false;
        else (window.ClassLive && window.ClassLive.alert ? window.ClassLive.alert({ eyebrow: '弹幕小问题', title: `没有${on ? '开放' : '收起'}`, message: String((problem && problem.message) || problem), tone: 'warn', icon: 'warn' }) : window.alert(`没有${on ? '开放' : '收起'}：${problem.message || problem}`));
      }
      busy = '';
      paintDmq();
    }
    paintDmq();
    document.addEventListener('classlive:games-reset', () => refreshDmq());   // 投屏页“复原”以后（阶段 371）：开放作答已经收起，马上重读
    (async () => {
      try { room = await roomAny(); } catch (error) { room = null; }
      paintDmq();
      if (room) refreshDmq();
      setInterval(async () => {
        if (document.hidden) return;
        if (!room) { try { room = await roomAny(); } catch (error) { room = null; } paintDmq(); }
        if (room) refreshDmq();
      }, 15000);
    })();
  }
})();
