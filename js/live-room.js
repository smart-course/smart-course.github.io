/* 投屏页右下角的“课堂”悬浮控件：与教师工作台的“结束提交 / 重新开放提交”“停止课堂”功能相同，上课时不必切回工作台。
 * 平时半透明，鼠标移上去才完全显示；可收起成一个小按钮。只有当前课堂就是本页章节（案例）时才显示操作按钮。
 * 需要教师已在同一浏览器登录教师工作台（操作需教师账号）。页面需先加载 live-core.js，并设置 window.CLASS_LIVE_CONFIG。
 * “复原”（2026-10-22 用户：“只是把所有题目复原为未核对的状态，不改变已发弹幕等内容”）：章节页的题目脚本各自登记了复原函数
 *   （window.ClassPageResets），点一下就地把题目恢复到未作答、未核对，不刷新页面——弹幕、弹幕墙、计时、积分、猜词／猜谜／PK、
 *   页面位置都保持原样；学生递交的数据在云端，不受影响（不需要登录）。页面没有登记复原函数时，才按原来的办法清本机记录后重新打开。
 * 2026-11-27 用户：“然后点复原也要能够统一收回答案。”当前课堂就是本页时，复原同时收回本课堂已经放开给学生的解答（后台 ck_reveal_clear，
 *   不记 held：本班上了后面的课照旧自动放开），学生要等老师再核对这道题或在工作台“发布答案”才能看。
 * 2026-12-04（阶段 371）老师：“点击“复原”大屏游戏和辩论赛等都要恢复初始状态。”——复原多两件事：
 *   ① 当前课堂就是本页时，后台 ck_room_reset_games 把这个课堂“进行到哪一步”的状态复位：PK 全班分队这一局、辩论流程（辩后投票恢复递交）、
 *      老师开始的门（机制图闯关、分组讨论、经营沙盘、弹幕小问题）、抢答和闯关的开关、情境猜谜和猜词的大屏、投票器、经营沙盘的进度；
 *      学生已经递交的作答、聊天、投票和已经加上的修为一律不删（规则见 tools/cloudbase-pg-20261204-试讲复原与教师备注.sql）；
 *   ② 本页的大屏都关掉、页面上的游戏状态清零：发 classlive:games-reset 事件，PK（pk_games.js）、抢答闯关和机制图大屏（live-acts.js）、
 *      老师开始（live-gates.js）、辩论流程（live-debate.js）、分组讨论（live-discuss.js）、投票器（live-poll-room.js）、猜词大屏（live-wordgame.js）、
 *      经营沙盘（biz_sim.js）各自复位；情境猜谜点它自己的“关闭”。弹幕、计时照旧不动。
 * 2026-12-04（阶段 371）老师：“课堂完整版页面增加一个试讲模式……一旦关闭该模式，课堂完整版页面恢复初始状态。”——控件里的“试讲”按钮：
 *   进入、退出都由 live-trial.js（window.ClassTrial）做；试讲中这里连的是只在这台电脑上的模拟课堂（live-core.js），控件上写“试讲”。
 */
(function () {
  'use strict';
  const config = window.CLASS_LIVE_CONFIG;
  if (!config || config.provider === 'off' || !window.ClassLive) return;
  let backend;
  try { backend = window.ClassLive.create(config); } catch (error) { return; }

  const unit = config.unit || (location.pathname.match(/([a-z]{2,6}\d{2})\.html$/) || [])[1];
  const HERE = config.kind === 'concept-html' ? '本案例' : '本章';
  const ROOM_MS = 15000;
  const MIN_KEY = 'classlive-room-bar-min';
  const esc = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const style = document.createElement('style');
  style.dataset.readable = 'panel';   // 控件条宽度有限：字号按温和倍数调整（live-readable.js）
  style.textContent = `
  /* 2026-12-19 阶段 413 v4：高透宣白磨砂玻璃＋鎏金青玉环绕流光描边＋极简一体两层浮窗＋悬停自动浮出工具屉＋两阶段淡入淡出收展 */
  @property --cl-beam { syntax: '<angle>'; inherits: false; initial-value: 0deg; }
  @keyframes cl-beam-spin { to { --cl-beam: 360deg; } }
  .rm-bar { position: fixed; z-index: 301; left: var(--dock-left, 84px); bottom: 69px; display: flex; flex-wrap: wrap; gap: 3px 4px; align-items: center; box-sizing: border-box;
    max-width: calc(100vw - var(--dock-left, 84px) - 24px); padding: 5px 10px; border: 1.5px solid rgba(168, 128, 60, .38); border-radius: 15px;
    background: linear-gradient(180deg, rgba(255, 255, 255, .74) 0%, rgba(254, 250, 243, .6) 52%, rgba(247, 240, 228, .56) 100%); -webkit-backdrop-filter: blur(26px) saturate(185%); backdrop-filter: blur(26px) saturate(185%);
    box-shadow: 0 18px 42px -4px rgba(34, 24, 12, .22), 0 7px 16px -2px rgba(34, 24, 12, .12), 0 2px 0 rgba(154, 118, 58, .24), inset 0 1.5px 0 rgba(255, 255, 255, .96), inset 0 -2px 0 rgba(154, 118, 58, .15);
    color: #231f1a; font: 600 13px/1.3 -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif;
    transition: opacity .26s cubic-bezier(.22, 1, .36, 1), padding .24s cubic-bezier(.22, 1, .36, 1), border-radius .24s ease, border-color .22s ease, box-shadow .26s ease, bottom .24s cubic-bezier(.22, 1, .36, 1), background-color .22s ease; }
  /* 环绕外边框转圈的鎏金青玉双星流光环（展开合体时一次包住上下两层整框，收起时各自贴合微标） */
  .rm-bar::before { content: ""; position: absolute; left: -1.5px; right: -1.5px; top: -1.5px; bottom: -1.5px; padding: 2px; border-radius: 15px; pointer-events: none; z-index: 2;
    background: conic-gradient(from var(--cl-beam), transparent 0deg 26deg, rgba(214, 158, 52, .38) 52deg, #f0be4a 76deg, #fffdf4 88deg, #d89b2d 100deg, transparent 132deg 206deg, rgba(35, 130, 118, .32) 234deg, #3ab09e 260deg, #e8fff9 270deg, #2b897c 282deg, transparent 314deg 360deg);
    -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); -webkit-mask-composite: xor; mask-composite: exclude;
    filter: drop-shadow(0 0 3px rgba(214, 162, 58, .38)); animation: cl-beam-spin 6.5s linear infinite; }
  html:not(.cl-dock-idle) .rm-bar.is-joined::before { bottom: auto; height: calc(100% + var(--dm-h, 42px) + 2px); box-sizing: border-box; }
  html.cl-dock-idle .rm-bar::before { border-radius: 10px; padding: 1.6px; animation-duration: 8.5s; }
  .rm-bar.is-tray-open { z-index: 304; }
  html:not(.cl-dock-idle) .rm-bar.is-joined { border-radius: 15px 15px 0 0; border-bottom: 1px solid rgba(168, 128, 60, .22);
    background: linear-gradient(180deg, rgba(255, 255, 255, .78) 0%, rgba(254, 250, 244, .62) 100%);
    box-shadow: 0 -4px 24px -4px rgba(34, 24, 12, .11), 6px 0 22px -6px rgba(34, 24, 12, .12), -6px 0 22px -6px rgba(34, 24, 12, .1), inset 0 1.5px 0 rgba(255, 255, 255, .96), inset 1px 0 0 rgba(255, 255, 255, .78), inset -1px 0 0 rgba(255, 255, 255, .72); }
  .rm-bar > * { transition: opacity .18s ease, transform .2s cubic-bezier(.22, 1, .36, 1); }
  .rm-bar [data-rm-state] { display: inline-flex; align-items: center; flex-wrap: wrap; gap: 3px; margin-right: 4px; }
  .rm-bar .rm-k { color: #8c6218; font-weight: 800; letter-spacing: .04em; display: inline-flex; align-items: center; }
  .rm-bar .rm-rest { display: inline-flex; align-items: center; flex-wrap: wrap; gap: 4px; color: #3d362e; transition: opacity .18s ease, transform .2s cubic-bezier(.22, 1, .36, 1); }
  .rm-bar .rm-sep { width: 1px; height: 14px; margin: 0 3px; background: rgba(36, 30, 22, .12); flex: 0 0 auto; }
  .rm-bar:not(.is-current) .rm-sep { display: none; }
  /* 极简无框轻量按钮 */
  .rm-bar button { display: inline-flex; align-items: center; gap: 5px; padding: 4px 8px; border: 1px solid transparent; border-radius: 8px;
    color: #312b25; background: transparent; font: inherit; cursor: pointer; white-space: nowrap;
    transition: background-color .18s ease, border-color .18s ease, color .18s ease, transform .18s ease, box-shadow .18s ease, opacity .18s ease; }
  .rm-bar button:hover, .rm-bar button:focus-visible { background: rgba(36, 30, 22, .07); color: #161310; outline: none; }
  .rm-bar button:active { background: rgba(36, 30, 22, .12); }
  .rm-bar button[aria-expanded="true"] { background: rgba(164, 114, 34, .13); border-color: rgba(164, 114, 34, .24); color: #6e480a; }
  .rm-bar button[data-rm-ops]::before { content: ""; width: 6px; height: 6px; border-radius: 50%; background: rgba(36, 30, 22, .24); transition: background .18s ease, box-shadow .18s ease; }
  .rm-bar button[data-rm-ops][aria-pressed="true"] { background: rgba(27, 138, 100, .11); color: #16664a; }
  .rm-bar button[data-rm-ops][aria-pressed="true"]::before { background: #1c996f; box-shadow: 0 0 0 2.5px rgba(28, 153, 111, .2); }
  .rm-bar button[aria-pressed="false"] { color: #7a7167; }
  .rm-bar button[data-rm-trial][aria-pressed="true"] { background: rgba(164, 114, 34, .16); border-color: rgba(164, 114, 34, .28); color: #7a4f0a; }
  /* 常用高频按钮（试讲、复原）：常驻主栏最显眼位置，右侧动作组统一靠右对齐 */
  .rm-right { display: inline-flex; align-items: center; gap: 4px; margin-left: auto; padding-left: 6px; }
  .rm-bar button.rm-quick { border-color: rgba(164, 114, 34, .28); background: rgba(255, 255, 255, .78); color: #2a241d; font-weight: 700; box-shadow: 0 1px 3px rgba(34, 24, 12, .07); }
  .rm-bar button.rm-quick:hover, .rm-bar button.rm-quick:focus-visible { border-color: rgba(164, 114, 34, .5); background: rgba(255, 255, 255, .96); color: #161310; }
  .rm-bar button[data-rm-trial].rm-quick { border-color: rgba(35, 101, 95, .28); background: rgba(35, 101, 95, .09); color: #18514b; }
  .rm-bar button[data-rm-trial].rm-quick:hover, .rm-bar button[data-rm-trial].rm-quick:focus-visible { border-color: rgba(35, 101, 95, .52); background: rgba(35, 101, 95, .16); color: #0f3f3a; }
  .rm-bar button.is-warn { color: #b43b2c; }
  .rm-bar button.is-warn:hover, .rm-bar button.is-warn:focus-visible { background: rgba(180, 59, 44, .1); color: #96261a; }
  .rm-bar button[disabled] { opacity: .42; cursor: default; }
  /* 悬停自动浮出的「工具 ▾」小抽屉：收纳课堂控制（结束提交／停止课堂）与辅助项（备注／操作提示／投屏字号），缩短主条宽度 */
  .rm-tools { position: relative; display: inline-flex; align-items: center; }
  .rm-tools-btn { color: #52493f; font-weight: 700; }
  .rm-tools-btn::after { content: ""; width: 6px; height: 6px; border-right: 1.6px solid currentColor; border-bottom: 1.6px solid currentColor; transform: rotate(45deg) translateY(-1.5px); opacity: .65; transition: transform .2s ease; }
  .rm-tools.is-open .rm-tools-btn::after { transform: rotate(-135deg) translateY(-1px); }
  .rm-tray { position: absolute; right: 0; bottom: calc(100% + 10px); z-index: 5; display: flex; flex-direction: column; gap: 7px; padding: 9px 11px;
    border: 1.5px solid rgba(168, 128, 60, .4); border-radius: 14px; background: linear-gradient(180deg, rgba(255, 255, 255, .88) 0%, rgba(252, 248, 240, .78) 100%);
    -webkit-backdrop-filter: blur(28px) saturate(190%); backdrop-filter: blur(28px) saturate(190%);
    box-shadow: 0 22px 48px -6px rgba(32, 22, 10, .25), 0 8px 18px -3px rgba(32, 22, 10, .13), 0 2px 0 rgba(154, 118, 58, .24), inset 0 1.5px 0 rgba(255, 255, 255, .98), inset 0 -2px 0 rgba(154, 118, 58, .15);
    opacity: 0; transform: translateY(8px) scale(.97); transform-origin: right bottom; pointer-events: none;
    transition: opacity .22s cubic-bezier(.22, 1, .36, 1), transform .24s cubic-bezier(.22, 1, .36, 1); }
  .rm-tray::before { content: ""; position: absolute; inset: -1.5px; padding: 1.8px; border-radius: inherit; pointer-events: none;
    background: conic-gradient(from var(--cl-beam), transparent 0deg 34deg, rgba(214, 158, 52, .38) 60deg, #f0be4a 82deg, #fffdf4 92deg, #d89b2d 104deg, transparent 138deg 214deg, rgba(35, 130, 118, .32) 240deg, #3ab09e 264deg, #e8fff9 274deg, #2b897c 286deg, transparent 320deg 360deg);
    -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); -webkit-mask-composite: xor; mask-composite: exclude;
    filter: drop-shadow(0 0 3px rgba(214, 162, 58, .36)); animation: cl-beam-spin 5.6s linear infinite paused; }
  .rm-tools.is-open .rm-tray::before { animation-play-state: running; }
  .rm-tray::after { content: ""; position: absolute; left: 0; right: 0; top: 100%; height: 14px; }   /* 无缝悬停桥接，鼠标移入不断开 */
  .rm-tools.is-open .rm-tray { opacity: 1; transform: none; pointer-events: auto; }
  .rm-tray-row { display: flex; align-items: center; gap: 4px; flex-wrap: nowrap; }
  .rm-tray-row + .rm-tray-row { padding-top: 7px; border-top: 1px solid rgba(36, 30, 22, .08); }
  .rm-bar:not(.is-current) .rm-tray-room { display: none; }
  .rm-bar:not(.is-current) .rm-tray-room + .rm-tray-row { padding-top: 0; border-top: 0; }
  .rm-tray-label { color: #7a7065; font-size: 12px; font-weight: 700; margin-right: 4px; white-space: nowrap; }
  .rm-tray button { background: rgba(255, 255, 255, .44); border-color: rgba(36, 30, 22, .08); }
  .rm-tray button:hover, .rm-tray button:focus-visible { background: rgba(255, 255, 255, .86); border-color: rgba(164, 114, 34, .34); }
  .rm-tray button.is-warn { background: rgba(180, 59, 44, .06); border-color: rgba(180, 59, 44, .2); color: #b43b2c; }
  .rm-tray button.is-warn:hover, .rm-tray button.is-warn:focus-visible { background: rgba(180, 59, 44, .14); border-color: rgba(180, 59, 44, .38); color: #96261a; }
  .rm-tray [data-rm-font] { display: none; }   /* 投屏字号三档已直接内嵌在工具屉第二行，免去二次点击 */
  .rm-tray .rm-font { position: static; display: inline-flex; align-items: center; gap: 3px; padding: 2px; border: 0; border-radius: 9px;
    background: rgba(36, 30, 22, .06); box-shadow: none; opacity: 1; transform: none; pointer-events: auto; backdrop-filter: none; -webkit-backdrop-filter: none; }
  .rm-tray .rm-font[hidden] { display: inline-flex; }
  .rm-tray .rm-font > span { display: none; }
  .rm-tray .rm-font button { min-width: 44px; justify-content: center; padding: 3px 9px; border: 0; border-radius: 7px; background: transparent; color: #5a5147; font-size: 12.5px; }
  .rm-tray .rm-font button:hover { background: rgba(255, 255, 255, .55); color: #201c18; }
  .rm-tray .rm-font button.is-on { background: rgba(255, 255, 255, .94); color: #1b5c55; font-weight: 800; box-shadow: 0 1px 4px rgba(34, 26, 16, .12); }
  .rm-bar a { display: inline-block; padding: 1px 9px; border: 1px solid rgba(164, 114, 34, .3); border-radius: 999px; background: rgba(164, 114, 34, .1); color: #7d5410; text-decoration: none; }
  .rm-bar a:hover { background: rgba(164, 114, 34, .18); }
  .rm-bar b { display: inline-block; margin: 0 1px; padding: 1px 7px; border-radius: 6px; background: rgba(164, 114, 34, .11); color: #7d5410; font-weight: 700; font-variant-numeric: tabular-nums; letter-spacing: .05em; }
  .rm-bar .rm-open { display: inline-flex; align-items: center; gap: 5px; padding: 1px 8px 1px 6px; border-radius: 999px; background: rgba(180, 59, 44, .09); color: #a63829; font-weight: 700; }
  .rm-bar .rm-open.is-on { background: rgba(27, 138, 100, .11); color: #166b4e; }
  .rm-bar .rm-open::before { content: ""; display: inline-block; width: 7px; height: 7px; border-radius: 50%; background: #cc5a47; }
  .rm-bar .rm-open.is-on::before { background: #1c996f; box-shadow: 0 0 0 2.5px rgba(28, 153, 111, .2); animation: cl-dot-pulse 2.6s ease-in-out infinite; }
  @keyframes cl-dot-pulse { 0%, 100% { box-shadow: 0 0 0 2px rgba(28, 153, 111, .16); } 50% { box-shadow: 0 0 0 4.5px rgba(28, 153, 111, .32); } }
  .rm-bar [data-rm-min], .dm-bar [data-dm-toggle] { display: none; }
  /* 两阶段丝滑淡入淡出收展 */
  html.cl-dock-leaving .rm-bar > :not([data-rm-state]), html.cl-dock-leaving .rm-bar .rm-rest,
  html.cl-dock-leaving .dm-bar > :not(label), html.cl-dock-leaving .dm-bar label select { opacity: 0; transform: translateX(-5px); pointer-events: none; }
  html.cl-dock-leaving .rm-bar, html.cl-dock-leaving .dm-bar { opacity: .66; }
  html.cl-dock-idle .rm-bar > :not([data-rm-state]), html.cl-dock-idle .rm-bar .rm-rest { display: none; }
  html.cl-dock-idle .dm-bar > :not(label), html.cl-dock-idle .dm-bar label select { display: none; }
  html.cl-dock-idle .rm-bar, html.cl-dock-idle .dm-bar { padding: 5px 11px; border-radius: 10px; border: 1.5px solid rgba(168, 128, 60, .42);
    background: linear-gradient(180deg, rgba(255, 255, 255, .72) 0%, rgba(250, 245, 235, .54) 100%); -webkit-backdrop-filter: blur(18px) saturate(165%); backdrop-filter: blur(18px) saturate(165%);
    opacity: .84; box-shadow: 0 9px 22px -2px rgba(34, 24, 12, .19), 0 3px 7px rgba(34, 24, 12, .11), 0 1.5px 0 rgba(154, 118, 58, .26), inset 0 1.5px 0 rgba(255, 255, 255, .94), inset 0 -1.5px 0 rgba(154, 118, 58, .16); cursor: pointer; }
  html.cl-dock-idle .rm-bar [data-rm-state] { margin-right: 0; }
  html.cl-dock-idle .rm-bar:hover, html.cl-dock-idle .dm-bar:hover { opacity: 1; border-color: rgba(168, 128, 60, .62); background: rgba(255, 254, 251, .86); }
  html.cl-dock-idle .rm-bar.is-current .rm-k::after { content: ""; width: 6px; height: 6px; margin-left: 5px; border-radius: 50%; background: #cc5a47; }
  html.cl-dock-idle .rm-bar.is-live .rm-k::after { background: #1c996f; box-shadow: 0 0 5px rgba(28, 153, 111, .45); }
  @keyframes cl-dock-in { from { opacity: 0; transform: translateX(-6px); } to { opacity: 1; transform: none; } }
  html.cl-dock-waking .rm-bar > :not([data-rm-state]), html.cl-dock-waking .rm-bar .rm-rest,
  html.cl-dock-waking .dm-bar > :not(label), html.cl-dock-waking .dm-bar label select { animation: cl-dock-in .24s cubic-bezier(.22, 1, .36, 1) both; }
  html.cl-has-dock body { padding-bottom: 72px; }
  /* “操作提示：关”（html.cl-hide-ops，本机记住）：投屏页上只写给老师看的操作说明先藏起来——步骤条的说明、课时步骤表下的提示、
     活动的组织提示、“开始”控制条下的说明、辩论流程的提示 */
  html.cl-hide-ops .ix-step-howto, html.cl-hide-ops .ix-step-more, html.cl-hide-ops .plan-hint, html.cl-hide-ops .interaction-note,
  html.cl-hide-ops .ix-step-tip, html.cl-hide-ops .ix-tip:not(.debate-rules-box), html.cl-hide-ops .act-tip,
  html.cl-hide-ops .mech-quest.is-teacher > .mech-dm-head, html.cl-hide-ops .mechanism-lab > .mechanism-task,
  html.cl-hide-ops .gate-note, html.cl-hide-ops .dbf-tip, html.cl-hide-ops .dbf-now small { display: none !important; }
  /* 步骤条（习经）：每条说明先只显示一行，点“展开”看全文 */
  /* 2026-11-26 起习经页面自己把说明收进“说明”（.ix-step-tip，点开看全文），这里只管旧页面（说明直接放在步骤条里的） */
  .ix-step-body > .ix-step-howto li { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 1; overflow: hidden; }
  .ix-step.is-howto-open .ix-step-body > .ix-step-howto li { display: block; -webkit-line-clamp: unset; overflow: visible; }
  .ix-step-more { margin: 6px 0 0; padding: 2px 12px; border: 1px solid rgba(35,101,95,.3); border-radius: 999px; background: #fffdf8; color: #23655f;
    font: 700 13px/1.6 -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif; cursor: pointer; }
  .ix-step-more:hover { background: #eef5f2; }
  .ix-step-more[hidden] { display: none; }
  /* 右侧目录：投屏时字大一些，当前一节加底色 */
  .section-rail .rail-link { font-size: 13px; }
  .section-rail .rail-link.active { padding: 1px 4px 1px 8px; border-radius: 6px; background: rgba(164,73,45,.1); color: #8d3a20; font-weight: 800; }
  body > .rail a { font-size: 13px; }
  body > .rail a.active { border-radius: 6px; background: rgba(164,73,45,.1); }
  @media (min-width: 1600px) {
    .section-rail { width: 150px; }
    .section-rail .rail-link { font-size: 14.5px; }
    body > .rail a { font-size: 14.5px; }
  }
  @media (prefers-reduced-motion: reduce) {
    .rm-bar, .rm-bar::before, .rm-bar > *, .rm-bar .rm-rest, .rm-bar button, .rm-tray, .rm-tray::before, .rm-tools-btn::after { transition: none !important; animation: none !important; }
    .rm-bar .rm-open.is-on::before { animation: none !important; }
  }
  @media print { .rm-bar { display: none !important; } }
  `;
  document.head.appendChild(style);

  const TRIAL = Boolean(window.ClassTrial && window.ClassTrial.on);   // 试讲中（阶段 371）
  const RESET_TIP = '把本页题目恢复到未作答、未核对，收回已经放开给学生的解答；关掉本页的大屏，游戏和辩论流程都回到还没开始（学生的作答、聊天、投票、修为都保留，弹幕、计时不变）';
  const bar = document.createElement('div');
  bar.className = 'rm-bar';
  bar.setAttribute('data-ix', '');
  bar.setAttribute('role', 'group');
  bar.setAttribute('aria-label', '课堂控制');
  const K = TRIAL ? '试讲' : '课堂';   // 控件条最前面的两个字（收起时只剩这两个字）；试讲中写“试讲”
  const trialBtn = window.ClassTrial ? `<button type="button" class="rm-quick" data-rm-trial aria-pressed="${window.ClassTrial.on}" title="${window.ClassTrial.on
    ? '退出试讲：试讲期间的记录都清掉，页面回到进入试讲以前的样子，再连回正式课堂' : '试讲模式：上课前先在这台电脑上把流程走一遍——核对、大屏游戏、辩论等都只在本机演示，不写到云端、学生页看不到'}">${window.ClassTrial.on ? '退出试讲' : '试讲'}</button>` : '';
  bar.innerHTML = `<span data-rm-state><span class="rm-k">${K}</span><span class="rm-rest">：连接中……</span></span>`
    + '<div class="rm-right">'
    + trialBtn
    + `<button type="button" class="rm-quick" data-rm-reset title="${RESET_TIP}">复原</button>`
    + '<div class="rm-tools" data-rm-tools>'
    + '<button type="button" class="rm-tools-btn" data-rm-tools-btn aria-haspopup="true" aria-expanded="false" title="悬停或点击展开课堂控制与辅助工具（结束提交、停止课堂、备注、操作提示、投屏字号）；移开鼠标或再点一下立即缩回">工具</button>'
    + '<div class="rm-tray" data-rm-tray role="group" aria-label="课堂控制与辅助工具">'
    + '<div class="rm-tray-row rm-tray-room"><span class="rm-tray-label">课堂控制</span>'
    + '<button type="button" data-rm-open hidden>结束提交</button>'
    + '<button type="button" class="is-warn" data-rm-stop hidden>停止课堂</button></div>'
    + '<div class="rm-tray-row">'
    + '<button type="button" data-rm-ops aria-pressed="true" title="投屏页上只写给老师看的操作说明（步骤条的说明、活动的组织提示等）：开＝显示，关＝先藏起来；这台电脑记住">操作提示：开</button></div>'
    + (window.ClassReadable ? '<div class="rm-tray-row"><span class="rm-tray-label">投屏字号</span><button type="button" data-rm-font aria-haspopup="true" aria-expanded="false" hidden>字号</button>'
      + `<div class="rm-font" data-rm-font-pop role="group" aria-label="投屏字号"><span>投屏字号</span>${window.ClassReadable.LEVELS.map((name, i) => `<button type="button" data-font="${i}">${esc(name)}</button>`).join('')}</div></div>` : '')
    + '</div></div></div>'
    + '<button type="button" data-rm-min title="收起 / 展开课堂控件">课堂</button>';
  ['click', 'keydown', 'keyup'].forEach((type) => bar.addEventListener(type, (event) => event.stopPropagation()));
  document.body.appendChild(bar);
  const stateEl = bar.querySelector('[data-rm-state]');
  const openButton = bar.querySelector('[data-rm-open]');
  const stopButton = bar.querySelector('[data-rm-stop]');
  const minButton = bar.querySelector('[data-rm-min]');
  const resetButton = bar.querySelector('[data-rm-reset]');
  // 投屏字号：三档（live-readable.js 改写页面字号），选择存在这台电脑上，与学生页分开
  const toolsWrap = bar.querySelector('[data-rm-tools]');
  const toolsBtn = bar.querySelector('[data-rm-tools-btn]');
  const toolsTray = bar.querySelector('[data-rm-tray]');
  let toolsTimer = 0;
  let toolsEnterTimer = 0;
  let toolsOpenedAt = 0;
  let toolsHoverBlock = false;
  const inRect = (el, x, y, pad = 6, extraBottom = 0) => {
    if (!el || !el.getClientRects().length) return false;
    const r = el.getBoundingClientRect();
    return x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad + extraBottom;
  };
  const setTools = (open) => {
    clearTimeout(toolsTimer);
    clearTimeout(toolsEnterTimer);
    const wasOpen = toolsWrap.classList.contains('is-open');
    toolsWrap.classList.toggle('is-open', open);
    bar.classList.toggle('is-tray-open', open);
    toolsBtn.setAttribute('aria-expanded', String(open));
    if (open && !wasOpen) {
      toolsOpenedAt = Date.now();
      window.dispatchEvent(new CustomEvent('cl-dock-pop', { detail: { who: 'rm-tools' } }));
    } else if (!open && wasOpen) {
      window.dispatchEvent(new CustomEvent('cl-dock-pop', { detail: { who: 'rm-tools-close' } }));
    }
  };
  const closeToolsNow = () => {
    clearTimeout(toolsTimer);
    clearTimeout(toolsEnterTimer);
    if (toolsWrap.classList.contains('is-open')) setTools(false);
  };
  const closeToolsSoon = () => {
    clearTimeout(toolsTimer);
    toolsTimer = setTimeout(() => {
      const tnPop = bar.querySelector('.tn-pop:not([hidden])');
      if (!toolsWrap.matches(':hover') && !(tnPop && tnPop.matches(':hover'))) setTools(false);
    }, 80);
  };
  toolsWrap.addEventListener('pointerenter', () => {
    clearTimeout(toolsTimer);
    clearTimeout(toolsEnterTimer);
    if (toolsHoverBlock) return;
    const demoOpen = Boolean(document.querySelector('.dm-demo.is-open'));
    if (demoOpen) {
      toolsEnterTimer = setTimeout(() => { if (!toolsHoverBlock && toolsWrap.matches(':hover')) setTools(true); }, 120);
    } else {
      setTools(true);
    }
  });
  toolsWrap.addEventListener('pointerleave', () => {
    clearTimeout(toolsEnterTimer);
    toolsHoverBlock = false;
    closeToolsSoon();
  });
  toolsBtn.addEventListener('click', () => {
    clearTimeout(toolsEnterTimer);
    const isOpen = toolsWrap.classList.contains('is-open');
    if (isOpen && Date.now() - toolsOpenedAt >= 200) {
      toolsHoverBlock = true;
      setTools(false);
    } else if (!isOpen) {
      toolsHoverBlock = false;
      setTools(true);
    }
  });
  window.addEventListener('cl-dock-pop', (event) => {
    const who = event && event.detail && event.detail.who;
    if (who && who !== 'rm-tools' && who !== 'tn-pop' && who !== 'rm-tools-close') closeToolsNow();
  });
  document.addEventListener('pointermove', (event) => {
    if (!toolsWrap.classList.contains('is-open')) return;
    const x = event.clientX, y = event.clientY;
    const tnPop = bar.querySelector('.tn-pop:not([hidden])');
    if (!inRect(toolsBtn, x, y, 6, 4) && !inRect(toolsTray, x, y, 6, 16) && !(tnPop && inRect(tnPop, x, y, 6, 16))) closeToolsSoon();
  }, { passive: true });
  document.addEventListener('pointerdown', (event) => {
    if (toolsWrap.classList.contains('is-open') && !toolsWrap.contains(event.target)) {
      toolsHoverBlock = false;
      setTools(false);
    }
  }, true);
  document.addEventListener('pointerleave', closeToolsNow);
  window.addEventListener('blur', closeToolsNow);

  const fontButton = bar.querySelector('[data-rm-font]');
  const fontPop = bar.querySelector('[data-rm-font-pop]');
  if (fontPop) {
    const R = window.ClassReadable;
    const paintFont = () => fontPop.querySelectorAll('[data-font]').forEach((button) => {
      const on = Number(button.dataset.font) === R.level();
      button.classList.toggle('is-on', on);
      button.setAttribute('aria-pressed', String(on));
    });
    paintFont();
    R.onChange(paintFont);
    fontPop.addEventListener('click', (event) => {
      const button = event.target.closest('[data-font]');
      if (!button) return;
      R.set(Number(button.dataset.font));
      paintFont();
    });
  }
  const setMin = (value) => {
    bar.classList.toggle('is-min', value);
    minButton.textContent = value ? '课堂' : '收起';
    try { localStorage.setItem(MIN_KEY, value ? '1' : ''); } catch (error) { /* 忽略 */ }
  };
  minButton.addEventListener('click', () => setMin(!bar.classList.contains('is-min')));
  setMin(false);   // 2026-11-22 起不再单独收起：鼠标离开几秒后两条控件自动收成小条（见下面的 dock）

  // 2026-11-22：两条控件放在左下角——从页码（左下角的小部件）右边起，弹幕条在下、课堂条在上；
  // 右下角的面板（课堂工具）不用再给控件条让位（--rm-clear 设为 0）；试用特效面板放在两条控件上方（--dock-top）
  const html = document.documentElement;
  html.classList.add('cl-has-dock');
  const dmBar = () => document.querySelector('.dm-bar');
  // 左下角的小部件（页码）：两条控件叠在它上面、和它左对齐（2026-11-22 晚 用户：“放到左边的页码上面”）；没有页码（如全屏看题时）贴左下角
  const dockAnchor = () => {
    let found = null;
    Array.from(document.body.children).forEach((el) => {
      if (el === bar || el.classList.contains('dm-bar') || el.classList.contains('dm-demo')) return;
      const cs = getComputedStyle(el);
      if (cs.position !== 'fixed' || cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) < 0.05) return;
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height || rect.width > 160 || rect.left > 140 || rect.top < innerHeight - 160) return;
      if (!found || rect.top < found.top) found = rect;
    });
    return found ? { left: Math.max(8, Math.round(found.left)), bottom: Math.ceil(innerHeight - found.top) + 8 } : { left: 18, bottom: 22 };
  };
  let dodging = false;
  const dodge = () => {
    if (dodging) return;
    dodging = true;
    try {
      const at = dockAnchor();
      html.style.setProperty('--dock-left', `${at.left}px`);
      const dm = dmBar();
      const idle = html.classList.contains('cl-dock-idle');
      const joined = Boolean(!idle && dm && dm.getClientRects().length);
      bar.classList.toggle('is-joined', joined);
      if (dm) dm.classList.toggle('is-joined', joined);
      bar.style.minWidth = '';
      if (dm) {
        dm.style.minWidth = '';
        dm.style.bottom = `${at.bottom}px`;
        dm.style.left = '';
        dm.style.maxWidth = '';
      }
      if (joined) {
        const w = Math.ceil(Math.max(bar.getBoundingClientRect().width, dm.getBoundingClientRect().width));
        const cap = Math.max(200, innerWidth - at.left - 24);
        const synced = `${Math.min(w, cap)}px`;
        bar.style.minWidth = synced;
        dm.style.minWidth = synced;
      }
      const dmH = dm && dm.getClientRects().length ? Math.ceil(dm.getBoundingClientRect().height) : 0;
      bar.style.setProperty('--dm-h', `${dmH}px`);
      const gap = joined ? 0 : (dmH ? 7 : 0);
      bar.style.bottom = `${at.bottom + dmH + gap}px`;
      const top = bar.getClientRects().length ? Math.ceil(innerHeight - bar.getBoundingClientRect().top) : 22 + dmH;
      html.style.setProperty('--dock-top', `${top + 10}px`);
      html.style.setProperty('--rm-clear', '0px');
    } finally {
      dodging = false;
    }
  };
  // 投屏字号变了、窗口大小变了、两条控件的大小变了：重新排
  if (window.ClassReadable && window.ClassReadable.onChange) window.ClassReadable.onChange(() => setTimeout(dodge, 60));
  if ('ResizeObserver' in window) {
    const ro = new ResizeObserver(() => dodge());
    ro.observe(bar);
    if (dmBar()) ro.observe(dmBar());
  }
  addEventListener('resize', () => setTimeout(dodge, 60));
  // 鼠标离开几秒后先柔和淡出、再收成左下角两枚清透微标；移到左下角或键盘聚焦时淡入展开
  const IDLE_MS = 2800;
  let idleTimer = 0;
  let leaveTimer = 0;
  let wakeTimer = 0;
  const busy = () => [bar, dmBar()].some((el) => el && (el.matches(':hover') || Boolean(el.querySelector(':focus-visible, select:focus, input:focus'))))
    || toolsWrap.classList.contains('is-open')
    || Boolean(document.querySelector('.dm-ctrl.is-open, .rm-bar .tn-pop:not([hidden]), .dm-demo:not([hidden])'));
  const sleep = () => {
    if (busy()) { idleTimer = setTimeout(sleep, 1200); return; }
    if (html.classList.contains('cl-dock-idle') || html.classList.contains('cl-dock-leaving')) return;
    html.classList.remove('cl-dock-waking');
    html.classList.add('cl-dock-leaving');
    clearTimeout(leaveTimer);
    leaveTimer = setTimeout(() => {
      html.classList.remove('cl-dock-leaving');
      if (busy()) return;
      html.classList.add('cl-dock-idle');
      dodge();
    }, 190);
  };
  const wake = () => {
    clearTimeout(idleTimer);
    clearTimeout(leaveTimer);
    html.classList.remove('cl-dock-leaving');
    if (html.classList.contains('cl-dock-idle')) {
      html.classList.remove('cl-dock-idle');
      html.classList.add('cl-dock-waking');
      dodge();
      clearTimeout(wakeTimer);
      wakeTimer = setTimeout(() => html.classList.remove('cl-dock-waking'), 270);
    }
    idleTimer = setTimeout(sleep, IDLE_MS);
  };
  document.addEventListener('pointermove', (event) => {
    const rects = [bar, dmBar()].filter(Boolean).map((el) => el.getBoundingClientRect()).filter((r) => r.width);
    if (!rects.length) return;
    const top = Math.min(...rects.map((r) => r.top));
    const right = Math.max(...rects.map((r) => r.right));
    if (event.clientY >= top - 60 && event.clientX <= right + 60) wake();
  }, { passive: true });
  ['pointerover', 'pointerdown', 'focusin'].forEach((type) => document.addEventListener(type, (event) => {
    if (event.target && event.target.closest && event.target.closest('.rm-bar, .dm-bar, .dm-demo')) wake();
  }, { passive: true }));
  wake();   // 打开页面时先展开几秒，让老师看到控件在哪

  // “操作提示”开关（2026-11-22）：关掉时投屏页上只写给老师看的操作说明先藏起来（样式见上），这台电脑记住
  const OPS_KEY = 'classlive-hide-ops';
  const opsButton = bar.querySelector('[data-rm-ops]');
  const setOps = (show) => {
    html.classList.toggle('cl-hide-ops', !show);
    opsButton.setAttribute('aria-pressed', String(show));
    opsButton.textContent = show ? '操作提示：开' : '操作提示：关';
    try { localStorage.setItem(OPS_KEY, show ? '' : '1'); } catch (error) { /* 忽略 */ }
  };
  let opsHidden = false;
  try { opsHidden = Boolean(localStorage.getItem(OPS_KEY)); } catch (error) { /* 忽略 */ }
  setOps(!opsHidden);
  opsButton.addEventListener('click', () => setOps(html.classList.contains('cl-hide-ops')));

  // 步骤条（习经）：每条说明先只显示一行（样式见上）；有说明被截断的步骤，在说明下面加一个“展开说明”
  let stepTimer = 0;
  const stepMore = () => document.querySelectorAll('.ix-step').forEach((step) => {
    const list = step.querySelector('.ix-step-howto');
    if (!list || list.closest('details')) return;   // 新页面：说明已经收在“说明”里
    const open = step.classList.contains('is-howto-open');
    const cut = open || Array.from(list.children).some((li) => li.scrollHeight > li.clientHeight + 2);
    let more = step.querySelector('.ix-step-more');
    if (!more && cut) {
      more = document.createElement('button');
      more.type = 'button';
      more.className = 'ix-step-more';
      more.setAttribute('data-ix', '');
      list.insertAdjacentElement('afterend', more);
      more.addEventListener('click', (event) => {
        event.stopPropagation();
        step.classList.toggle('is-howto-open');
        stepMore();
      });
    }
    if (!more) return;
    more.hidden = !cut;
    more.textContent = open ? '收起说明 ▴' : '展开说明 ▾';
    more.setAttribute('aria-expanded', String(open));
  });
  const stepLater = (ms) => { clearTimeout(stepTimer); stepTimer = setTimeout(stepMore, ms); };
  stepLater(300);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => stepLater(100));
  addEventListener('resize', () => stepLater(200));
  if (window.ClassReadable && window.ClassReadable.onChange) window.ClassReadable.onChange(() => stepLater(150));

  // 本页（讲解版）保存答题状态的键：政治经济学按案例编号和版本，习近平经济思想按页面路径；不碰登录、弹幕设置和导入的学生文件
  const pageKeys = () => {
    const page = document.body.dataset;
    const prefixes = [`case-selfcheck:${location.pathname}:`];
    if (page.sourceId) {
      prefixes.push(`political-economy-concept-${page.sourceId}-${page.mode || 'lecture'}-`,
        `political-economy-case-${page.sourceId}-`, `political-economy-activities-${page.sourceId}-`);
    }
    const keys = [];
    try {
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i);
        if (key && prefixes.some((prefix) => key.startsWith(prefix))) keys.push(key);
      }
    } catch (error) { /* 浏览器禁止存储时没有可清的记录 */ }
    return keys;
  };
  // 收回本课堂已经放开给学生的解答（当前课堂就是本页时）。返回空串＝收回了或不用收；否则是没收回的原因
  async function retractAnswers() {
    if (!room || room.chapter !== unit) return '';
    try {
      await backend.rpc('ck_reveal_clear', { p_classroom: Number(room.id) || room.id, p_hold: false });
      document.dispatchEvent(new CustomEvent('classlive:reveals-changed'));
      return '';
    } catch (error) {
      console.warn('[复原] 收回解答没有完成', error);
      return /PGRST202|42883|Could not find the function|未知的后台函数/.test(String((error && error.message) || error)) ? '后台还没更新' : '没收回';
    }
  }
  // 把这个课堂在云端“进行到哪一步”的状态复位（阶段 371，ck_room_reset_games；当前课堂就是本页时）。返回空串＝复位了；否则是没复位的原因
  async function resetGames() {
    if (!room || room.chapter !== unit) return '不是本页';
    try {
      await backend.rpc('ck_room_reset_games', { p_classroom: Number(room.id) || room.id });
      return '';
    } catch (error) {
      console.warn('[复原] 云端的游戏状态没有复位', error);
      return /PGRST202|42883|Could not find the function|未知的后台函数/.test(String((error && error.message) || error)) ? '后台还没更新' : '没复位';
    }
  }
  // 本页有哪些大屏游戏（确认框里列出来）
  const gameList = () => [
    ['[data-pk-data]', 'PK 对决（全班分队的这一局）'],
    ['[data-debate-board]', '辩论流程（回到“还没开始”，辩后投票恢复递交）'],
    ['[data-act="rush"]', '随机抢答'],
    ['[data-act="quest"]', '限时闯关'],
    ['[data-mech-board]', '机制图闯关'],
    ['[data-biz]', '经营沙盘'],
    ['[data-discuss]', '分组讨论'],
    ['[data-pz-tool]', '情境猜谜'],
    ['[data-wgx]', '猜词游戏'],
    ['[data-pv-tool]', '投票器'],   // 课堂工具里的投票器（live-poll-room.js 放进去的）
    ['.dmq-card', '弹幕小问题的“开放作答”'],
  ].filter(([selector]) => document.querySelector(selector)).map(([, name]) => name);
  resetButton.addEventListener('click', async () => {
    const resets = window.ClassPageResets || [];
    const here = Boolean(room && room.chapter === unit);
    const games = gameList();
    const items = [
      { kind: 'fold', head: '题目恢复初始状态', body: `恢复到未作答、未核对${here ? '；已放开给学生的解答也会一起收回（学生需等再次核对或在工作台点“发布答案”才能看）' : ''}。` },
      ...(games.length ? [{ kind: 'fold', head: '大屏与互动游戏复位', body: `本页大屏全部关闭，${games.join('、')}回到“未开始”（需老师点“开始”的，学生页重新显示“等老师开始”）。` }] : []),
      ...(here ? [] : [{ kind: 'info', head: '仅复原本机显示', body: `当前课堂不是${HERE}（或未登录教师工作台），云端游戏状态不变。` }]),
      { kind: 'safe', head: '学生数据不受影响', body: '学生已递交的作答、聊天、投票和已加上的修为全部保留；弹幕与计时不变。' },
    ];
    const ok = window.ClassLive && window.ClassLive.confirm
      ? await window.ClassLive.confirm({ eyebrow: '投屏控制 · 复原', title: '复原本页到上课前状态？', tone: 'warn', icon: 'reset', items, cancelText: '先不复原', okText: '确认复原', okIcon: 'reset' })
      : window.confirm(['复原本页？', ...items.map((x) => `· ${x.head}：${x.body}`)].join('\n'));
    if (!ok) return;
    resetButton.disabled = true;
    resetButton.textContent = '正在复原……';
    resets.forEach((fn) => { try { fn(); } catch (error) { console.warn('[复原]', error); } });
    const gameProblem = here ? await resetGames() : '';
    const answerProblem = await retractAnswers();
    // 本页的大屏关掉、游戏状态清零（各个游戏脚本收到这个事件后自己复位，再从后台读一次）；情境猜谜点它自己的“关闭”
    document.querySelectorAll('.pz-stage:not([hidden]) [data-pz-close]').forEach((button) => { try { button.click(); } catch (error) { console.warn('[复原]', error); } });
    document.dispatchEvent(new CustomEvent('classlive:games-reset', { detail: { classroom: here ? String(room.id) : '', cloud: here && !gameProblem } }));
    if (!resets.length) {   // 旧页面（题目脚本没有登记复原）：照原来的办法，清本机记录后重新打开
      pageKeys().forEach((key) => { try { localStorage.removeItem(key); } catch (error) { /* 忽略 */ } });
      try { history.scrollRestoration = 'manual'; } catch (error) { /* 忽略 */ }
      location.replace(location.pathname + location.search);
      return;
    }
    resetButton.disabled = false;
    const notes = [];
    if (gameProblem) notes.push(gameProblem === '后台还没更新' ? '云端的游戏状态没有复位：后台还没执行 tools/cloudbase-pg-20261204-试讲复原与教师备注.sql（本页的大屏照样关掉了）'
      : '云端的游戏状态没有复位：请确认已登录教师工作台，再点一次“复原”');
    if (answerProblem) notes.push(answerProblem === '后台还没更新' ? '解答没有收回：后台还没执行 tools/cloudbase-pg-20261127-收回答案.sql' : '解答没有收回：请确认已登录教师工作台，再点一次“复原”');
    resetButton.textContent = notes.length ? `已复原（${gameProblem ? '云端没复位' : '解答没收回'}）` : '已复原';
    resetButton.title = notes.length ? notes.join('；') : RESET_TIP;
    setTimeout(() => { resetButton.textContent = '复原'; resetButton.title = RESET_TIP; }, notes.length ? 6000 : 2000);
    load();
  });

  // 试讲模式（阶段 371）：进入、退出都由 live-trial.js 做（重新打开本页）
  const trialButton = bar.querySelector('[data-rm-trial]');
  if (trialButton) trialButton.addEventListener('click', async () => {
    const T = window.ClassTrial;
    const ui = window.ClassLive;
    if (T.on) {
      const ok = ui && ui.confirm ? await ui.confirm({
        eyebrow: '试讲模式',
        title: '退出试讲并连回正式课堂？',
        tone: 'warn',
        icon: 'logout',
        items: [
          { kind: 'fold', head: '清空试讲演示记录', body: '试讲期间产生的模拟作答与大屏进度会清掉，页面回到进入试讲前的样子。' },
          { kind: 'safe', head: '教师备注照常保留', body: '试讲期间写下的教师备注不会丢失。' },
        ],
        cancelText: '继续试讲',
        okText: '退出试讲',
      }) : window.confirm('退出试讲？\n试讲期间的记录都会清掉，页面回到进入试讲以前的样子，再连回正式课堂。\n（试讲里写的教师备注照常保留。）');
      if (ok) T.exit();
      return;
    }
    const ok = ui && ui.confirm ? await ui.confirm({
      eyebrow: '试讲模式 · 本机演示',
      title: '进入试讲模式？',
      tone: 'teal',
      icon: 'play',
      items: [
        { kind: 'info', head: '8 位虚拟同学全程演练', body: '切换到本机“试讲课堂”，核对、看解答、大屏游戏、辩论、投票、停止递交、复原均可照上课流程完整走一遍。' },
        { kind: 'safe', head: '完全不影响正式课堂与学生', body: '试讲不往云端写任何数据：不放开解答、不开局、不加修为、不发弹幕；教师备注照常保存。' },
      ],
      hint: `正式课堂如有正在进行的大屏游戏请先关掉；点页面顶部“退出试讲”即可恢复（最长 ${T.MAX_HOURS || 4} 小时自动退出）。`,
      cancelText: '暂不进入',
      okText: '开始试讲',
      okIcon: 'play',
    }) : window.confirm('进入试讲模式？');
    if (!ok) return;
    const here = Boolean(room && room.chapter === unit);
    T.enter({ course: config.course, unit, caseNo: here ? Number(room.case_no) || 0 : shownCase || 0 });
  });

  let room = null;
  // rest：“课堂”两个字后面的说明（收起时只显示“课堂”）
  const show = (rest, current) => {
    stateEl.innerHTML = `<span class="rm-k">${K}</span><span class="rm-rest">${rest}${TRIAL ? ' · <b>只在本机演示</b>' : ''}</span>`;
    bar.classList.toggle('is-current', Boolean(current));
    bar.classList.toggle('is-live', Boolean(current && room && room.submissions_open));
    openButton.hidden = !current;
    stopButton.hidden = !current;
    if (current) openButton.textContent = room.submissions_open ? '结束提交' : '重新开放提交';
  };
  let shownCase = 0;   // 投屏页正在只显示的案例（0＝全部）
  async function load() {
    try {
      const rooms = await backend.fetchAll('classrooms', { course: config.course });
      room = window.ClassLive.pickRoom(rooms, config.course, unit);
      if (!room) show('：当前没有开放的课堂（在工作台发布）', false);
      else if (room.chapter !== unit) show(`：当前课堂“${esc(room.name)}”不是${HERE}`, false);
      else show(`：${esc(room.name)} <b>${esc(room.code)}</b>${room.case_no ? ` · 案例 ${String(room.case_no).padStart(2, '0')}` : ''}`
        + ` · <span class="rm-open${room.submissions_open ? ' is-on' : ''}">${room.submissions_open ? '学生可递交' : '已结束提交'}</span>`, true);
      // 一章两个案例分开上（2026-10-23，习经）：当前课堂只上其中一个时，投屏页也只显示这个案例；没有当前课堂或整章上时全部显示
      // 课堂工具（猜词游戏得分榜）按“班级＋课堂”分开记（2026-10-28 用户：“猜词游戏的排行榜只限于本班级本堂课”）
      window.ClassLiveScope = room && room.chapter === unit ? { room: String(room.id), klass: String(room.class_id || 0) } : null;
      const only = room && room.chapter === unit ? Number(room.case_no) || 0 : 0;
      if (window.ChapterCases && only !== shownCase) { shownCase = only; window.ChapterCases.show(only); placeMood(); stepLater(120); }
    } catch (error) {
      room = null;
      show('：请先<a href="/teacher/" target="_blank" rel="noopener">登录教师工作台</a>', false);
    }
    dodge();
  }
  // 给页面上的课堂工具（如习经第二章“猜词游戏”）抽人用：本页当前课堂里今天已登录的学生，带点名册编号（点名册第几行）。
  // 同一课堂分几次课上时只抽今天到课的；今天还没有人登录时，退回本课堂全部登录过的学生。需要教师已登录（读加入记录和点名册）。
  const sidKey = (sid) => String(sid == null ? '' : sid).replace(/\s+/g, '').toUpperCase();
  window.ClassLiveStudents = async () => {
    const rooms = await backend.fetchAll('classrooms', { course: config.course });
    const current = window.ClassLive.pickRoom(rooms, config.course, unit);
    if (!current || current.chapter !== unit) return { students: [], today: false };
    let [checkins, classes] = await Promise.all([
      backend.fetchAll('checkins', { course: config.course, classroom: Number(current.id) }),
      backend.fetchAll('classes', { course: config.course }).catch(() => []),
    ]);
    const klass = classes.find((item) => String(item.id) === String(current.class_id));
    const numberOf = new Map(((klass && klass.roster) || []).map((person, index) => [sidKey(person.sid), index + 1]));
    const day = window.ClassLive.today();
    checkins = checkins.filter((doc) => !doc.auditor);   // 旁听同学（2026-11-05）不参加课堂小游戏，抽人时不算
    const todays = checkins.filter((doc) => (doc.session || '') === day);
    const people = new Map();
    (todays.length ? todays : checkins).forEach((doc) => people.set(sidKey(doc.sid), { sid: doc.sid, name: doc.name, no: numberOf.get(sidKey(doc.sid)) || null }));
    return { students: Array.from(people.values()).sort((a, b) => (a.no || 9999) - (b.no || 9999)), today: Boolean(todays.length) };
  };

  // 猜词游戏抽人记录（投屏页“课堂工具”抽人时调用）：本班以前各次课被抽过的同学按班级记在后台，换章节、换电脑都在；
  // 只有教师能读写。后台还没有 ck_draws（未执行 SQL）时由调用方退回只记在本机
  window.ClassLiveDraws = {
    async history() {
      const current = await roomHere();
      if (!current.class_id) return [];
      return (await backend.fetchAll('draws', { class_id: Number(current.class_id) || current.class_id })).filter((row) => (row.kind || 'wordgame') === 'wordgame');
    },
    async record(people) {
      const current = await roomHere();
      return backend.rpc('ck_record_draws', { p_classroom: Number(current.id), p_people: people.map((person) => ({ sid: person.sid, name: person.name })) });
    },
    async clear() {
      const current = await roomHere();
      if (current.class_id) await backend.removeAll('draws', { class_id: Number(current.class_id) || current.class_id });
    },
  };

  // 猜词游戏加修为（投屏页“课堂工具”的得分榜调用）：本课堂今天得分第一的同学每人加 WORDGAME.points 修为，
  // 再次发放整份替换（改给新的第一名），空名单＝撤销；老师在工作台结算修为时计入
  const roomHere = async () => {
    const rooms = await backend.fetchAll('classrooms', { course: config.course });
    const current = window.ClassLive.pickRoom(rooms, config.course, unit);
    if (!current || current.chapter !== unit) throw new Error(`${HERE}不是当前课堂，不能加修为`);
    return current;
  };
  window.ClassLiveAward = {
    points: (window.ClassLive.WORDGAME || {}).points || 10,
    async current() {
      const current = await roomHere();
      const day = window.ClassLive.today();
      return (await backend.fetchAll('bonus', { classroom: Number(current.id), kind: 'wordgame' })).filter((row) => String(row.day).slice(0, 10) === day);
    },
    async setWinners(people) {
      const current = await roomHere();
      return backend.rpc('ck_set_wordgame_winners', { p_classroom: Number(current.id), p_people: people.map((person) => ({ sid: person.sid, name: person.name })), p_points: this.points });
    },
  };

  // PK 对决（替换部分案例的圆桌会议，见 #政治经济学/PK游戏/pk_games.js）：结束后给今天各局的胜者每人加修为，再点一次按最新名单整份替换
  window.ClassLivePK = {
    points: (window.ClassLive.PK || {}).points || 5,
    async setWinners(people) {
      const current = await roomHere();
      return backend.rpc('ck_set_pk_winners', { p_classroom: Number(current.id), p_people: people.map((person) => ({ sid: person.sid, name: person.name })), p_points: this.points });
    },
  };

  // 时间轴排排站·全班分队（2026-11-11，见 #政治经济学/PK游戏/pk_games.js 的 teamTimeline）：分组、出题、揭晓、结束、报到都经本页当前课堂（ck_tl_*）
  window.ClassLiveTimeline = {
    async call(name, params) {
      const current = await roomHere();
      return backend.rpc(name, { p_classroom: Number(current.id) || current.id, ...params });   // 后台都返回 JSON 对象，原样交回
    },
  };

  // 经营沙盘（习经案例 08，见 #政治经济学/经营沙盘/biz_sim.js）：投屏页经营台读角色组看板、推进经营会、结算发修为，都经本页当前课堂
  window.ClassLiveBiz = {
    points: window.ClassLive.BIZ || { rep: 10, top: 5 },
    async call(name, params) {
      const current = await roomHere();
      return backend.rpc(name, { p_classroom: Number(current.id) || current.id, ...params });   // 后台都返回 JSON 对象或数组，原样交回
    },
    hide(id) { return backend.rpc('ck_debate_hide', { p_post: Number(id) || id, p_hidden: true }); },
    // 2026-11-21 角色组聊天室显示加入的人（用户：“教师版聊天室的样子跟学生版的一样吧，也能显示加入的人。”）：
    // 成员名单读 ck_debate_members（聊天室的房间号＝案例号＋b）、在线状态读 ck_presence，隔几秒读一次；count＝看板上四个组的人数之和，对不上就马上重读
    trackers: {},
    async people(caseNo, count) {
      const current = await roomHere();
      const key = String(caseNo);
      const tracker = this.trackers[key] || (this.trackers[key] = window.ClassLive.chatRoom.tracker(backend));
      return tracker.refresh(current.id, `${key}b`, count);
    },
  };

  // 情境猜谜抢答（投屏页“课堂工具 → 情境猜谜”调用，见 #政治经济学/情境猜谜/situation_puzzle.js）：出题时开一轮（谜底只交给后台），
  // 学生在自己页面的面板里抢答，后台核对，第一个猜中的自动加修为；投屏页每隔几秒读这一轮，有人猜中就显示恭喜；揭晓或关闭大屏时结束
  const winnerOf = (row) => (row && row.winner_sid ? { sid: row.winner_sid, name: row.winner_name, at: row.won_at } : null);
  window.ClassLivePuzzle = {
    points: (window.ClassLive.PUZZLE || {}).points || 1,
    tries: (window.ClassLive.PUZZLE || {}).tries || 3,
    // 出题：后台开一轮，并把游戏状态改为 ask，马上可以抢答（2026-12-17 老师：“取消情景猜谜的倒计时”）。surface 只交已经出来的几段
    async open({ key, label, surface, answer, accept }) {
      const current = await roomHere();
      const result = await backend.rpc('ck_puzzle_open', { p_classroom: Number(current.id), p_key: String(key).slice(0, 60), p_label: label || '',
        p_surface: surface || '', p_answer: answer, p_accept: accept || [], p_points: this.points });
      const row = Array.isArray(result) ? result[0] : result;
      return { id: row.id, points: row.points, winner: winnerOf(row) };
    },
    // 题面又出来一段（2026-12-17，大屏上一句一句出题）：告诉后台现在看得到的题面，同学页面的“看题面”照这个显示
    async show(text) {
      const current = await roomHere();
      return backend.rpc('ck_puzzle_game', { p_classroom: Number(current.id), p_action: `show:${String(text || '').slice(0, 240)}` });
    },
    // 大屏的游戏状态（2026-11-05）：rules 讲玩法、reveal 揭晓、end 关闭、beat 大屏打开期间报到；学生端据此显示或关掉抢答对话框
    async stage(action) {
      const current = await roomHere();
      const result = await backend.rpc('ck_puzzle_game', { p_classroom: Number(current.id), p_action: action });
      const row = Array.isArray(result) ? result[0] : result;
      return row || {};
    },
    async status(id) {
      const row = (await backend.fetchAll('puzzles', { id: Number(id) || id }))[0];
      if (!row) return null;
      const guesses = await backend.fetchAll('puzzleguesses', { round_id: Number(id) || id });
      return { open: Boolean(row.is_open), points: row.points, winner: winnerOf(row), guesses: guesses.length, people: new Set(guesses.map((g) => g.sid)).size };
    },
    async close() {
      const current = await roomHere();
      return backend.rpc('ck_puzzle_close', { p_classroom: Number(current.id) });
    },
  };

  // 这堂课小游戏的获胜同学（2026-12-03 用户：“每堂课的情景猜谜和猜词游戏，如果有玩过的话，课堂完整版要显示获胜玩家是哪几位同学。”）
  //   情境猜谜：每题第一个猜中的同学（后台 ck_puzzle_rounds 记着，教师可读）；
  //   猜词游戏：各天得分最高的一组、并列都算（ck_wg_winners；后台还没有这个函数时，退回看加过修为的名单 ck_bonus 的 wordgame）。
  //   只在本页对应的课堂玩过时显示，放在正文里两个游戏那一块的下面；页面在前台时每 20 秒读一次，游戏刚结束不用刷新也会出现。
  (() => {
    const pzAnchors = Array.from(document.querySelectorAll('section.ix-puzzle [data-pz-launch], section#puzzle [data-pz-launch]')).map((button) => button.parentElement).filter(Boolean);
    const wgAnchors = Array.from(document.querySelectorAll('[data-wgx-live]'));
    // PK 对决（2026-12-11 阶段 391，老师：“大屏游戏课上让学生做过的话，要能够显示获胜的学生是谁，这样也方便老师下节课知道是否有做过这个游戏。”）：
    //   每个 PK 区块（[data-pk]）“打开 PK 大屏”那一块（.pk-launch）下面放一块；这一局在后台的编号同 pk_games.js 分组时用的 case-案例号-玩法
    const pkBlocks = Array.from(document.querySelectorAll('[data-pk]')).map((block) => {
      const anchor = block.querySelector('.pk-launch');
      let D = null;
      try { D = JSON.parse((block.querySelector('[data-pk-data]') || {}).textContent || 'null'); } catch (problem) { D = null; }
      return anchor && D && D.case && D.type ? { anchor, key: `case-${D.case}-${D.type}`, type: D.type, name: D.name || '' } : null;
    }).filter(Boolean);
    let pkAt = 0, pkForce = false, pkRoom = '';
    if (!pzAnchors.length && !wgAnchors.length && !pkBlocks.length) return;
    const css = document.createElement('style');
    css.textContent = `
      .cl-winners { margin: 14px 0 0; padding: 12px 16px 12px 18px; border: 1px solid #e3cf9a; border-left: 5px solid #c9a35c; border-radius: 12px; background: #fffaf0; color: #4a3b22; font-size: 15px; line-height: 1.75; text-align: left; }
      .cl-winners[hidden] { display: none; }
      .cl-winners-title { display: block; margin-bottom: 2px; color: #8a5a00; font-size: 13px; font-weight: 800; letter-spacing: .08em; }
      .cl-winners strong { color: #7a4b00; font-weight: 800; }
      .cl-winners ul { margin: 6px 0 0; padding-left: 20px; }
      .cl-winners li { margin: 2px 0; }
      .cl-winners small { color: #8d7b5a; font-size: .86em; }
      .cl-winners li > b { color: #7a4b00; font: 800 1.08em/1 Georgia, "Times New Roman", serif; }`;
    document.head.appendChild(css);
    const boxAfter = (anchor, kind) => {
      let box = anchor.nextElementSibling && anchor.nextElementSibling.matches(`[data-game-winners="${kind}"]`) ? anchor.nextElementSibling : null;
      if (!box) {
        box = document.createElement('div');
        box.className = 'cl-winners'; box.dataset.gameWinners = kind; box.hidden = true; box.setAttribute('aria-live', 'polite');
        anchor.after(box);
      }
      return box;
    };
    const fill = (anchors, kind, html) => anchors.forEach((anchor) => {
      const box = boxAfter(anchor, kind);
      if (box.dataset.sig !== html) { box.dataset.sig = html; box.innerHTML = html; }
      box.hidden = !html;
    });
    const dayText = (day) => `${Number(String(day).slice(5, 7))} 月 ${Number(String(day).slice(8, 10))} 日`;
    const strong = (name) => `<strong>${esc(name)}</strong>`;
    let busy = false;
    async function refresh() {
      if (busy || document.hidden) return;
      busy = true;
      try {
        let current = null;
        try { current = await roomHere(); } catch (problem) { current = null; }
        if (!current) { fill(pzAnchors, 'puzzle', ''); fill(wgAnchors, 'wordgame', ''); pkBlocks.forEach((block) => fill([block.anchor], `pk-${block.key}`, '')); pkAt = 0; return; }
        const id = Number(current.id) || current.id;
        if (pzAnchors.length) {
          let rows = [];
          try { rows = (await backend.fetchAll('puzzles', { classroom: id })).filter((row) => row.winner_sid); } catch (problem) { rows = []; }
          rows.sort((a, b) => String(a.won_at || '').localeCompare(String(b.won_at || '')));
          const nameOf = (row) => row.winner_name || row.winner_sid;
          const names = Array.from(new Set(rows.map(nameOf)));
          const several = new Set(rows.map((row) => String(row.day).slice(0, 10))).size > 1;
          fill(pzAnchors, 'puzzle', rows.length ? `<b class="cl-winners-title">这堂课情境猜谜 · 猜中的同学</b>`
            + `<span>${names.map((name) => { const n = rows.filter((row) => nameOf(row) === name).length; return strong(name) + (n > 1 ? `（${n} 题）` : ''); }).join('、')}</span>`
            + `<ul>${rows.map((row) => `<li>${several ? `<small>${esc(dayText(row.day))}</small> ` : ''}谜底“${esc(row.answer)}”：${strong(nameOf(row))} 第一个猜中</li>`).join('')}</ul>` : '');
        }
        if (wgAnchors.length) {
          let days = null;
          try {
            const value = await backend.rpc('ck_wg_winners', { p_classroom: id });
            const data = Array.isArray(value) ? value[0] : value;
            days = data && Array.isArray(data.days) ? data.days : null;
          } catch (problem) { days = null; }   // 后台还没有这个函数（没执行 2026-12-02 的 SQL）：看下面加过修为的名单
          if (!days) {
            let bonus = [];
            try { bonus = await backend.fetchAll('bonus', { classroom: id, kind: 'wordgame' }); } catch (problem) { bonus = []; }
            const byDay = new Map();
            bonus.forEach((row) => { const day = String(row.day).slice(0, 10); byDay.set(day, [...(byDay.get(day) || []), { name: row.name || row.sid }]); });
            days = Array.from(byDay.entries()).sort((a, b) => a[0].localeCompare(b[0])).map(([day, people]) => ({ day, rounds: null, top: null, winners: [{ people }] }));
          }
          const won = days.filter((day) => (day.winners || []).length);
          const several = won.length > 1;
          fill(wgAnchors, 'wordgame', won.length ? `<b class="cl-winners-title">这堂课猜词游戏 · 得分第一的同学</b><ul>${won.map((day) => {
            const groups = day.winners.map((group) => (group.people || []).map((person) => strong(person.name)).join('、')).join('；');
            const detail = [day.top != null ? `${Number(day.top)} 分` : '', day.winners.length > 1 ? '并列' : '', day.rounds != null ? `这天共玩 ${Number(day.rounds)} 轮` : ''].filter(Boolean).join('，');
            return `<li>${several ? `<small>${esc(dayText(day.day))}</small> ` : ''}${groups}${detail ? `<small>（${esc(detail)}）</small>` : ''}</li>`;
          }).join('')}</ul>` : '');
        }
        if (pkBlocks.length && (pkForce || String(id) !== pkRoom || Date.now() - pkAt > 60000)) {
          pkForce = false; pkAt = Date.now(); pkRoom = String(id);   // PK 的记录变得少：一分钟读一次；换了课堂、比完一局关大屏、切回页面时马上读（见下面 pkForce）
          // 全班分队：每局“看结果”时后台记一行（ck_pk_results：哪一局、比分、获胜一队的同学）。结果表启用以前的全班分队只能看加修为的记录
          //   （ck_bonus 的 timeline／team：哪天、哪些同学）。两人上台看老师点“给胜者加修为”记下的名单（ck_bonus 的 pk，不分哪一局）
          let results = null;
          try { results = await backend.fetchAll('pkresults', { classroom: id }); } catch (problem) { results = null; }   // 后台还没有这张表（没执行 2026-12-11 的 SQL）：只看加修为的记录
          let bonus = [];
          try { bonus = (await Promise.all(['pk', 'timeline', 'team'].map((kind) => backend.fetchAll('bonus', { classroom: id, kind })))).flat(); } catch (problem) { bonus = []; }   // 只读 PK 相关的三类，不把这堂课全部的加修为记录读回来
          const dayOf = (row) => String(row.day || row.created_at || '').slice(0, 10);
          const names = (people) => people.map((person) => strong(person.name || person.sid)).join('、');
          const TEAM = { red: '红队', blue: '蓝队' };
          const byDay = (rows) => { const map = new Map(); rows.forEach((row) => map.set(dayOf(row), [...(map.get(dayOf(row)) || []), row])); return map; };
          pkBlocks.forEach((block) => {
            const bonusKind = block.type === 'timeline' ? 'timeline' : 'team';
            const items = [];
            (results || []).filter((row) => row.gkey === block.key).forEach((row) => {
              const people = Array.isArray(row.people) ? row.people : [];
              const score = `红队 <b>${Number(row.score_red) || 0}</b> : <b>${Number(row.score_blue) || 0}</b> 蓝队`;
              items.push({ at: String(row.created_at || row.day), html: `<small>${esc(dayText(dayOf(row)))}</small> 全班分队 · ${score}，`
                + (row.winner === 'tie' ? `打平，两队每人修为 +1<small>（红队 ${Number(row.size_red) || 0} 人、蓝队 ${Number(row.size_blue) || 0} 人）</small>`
                  : `${strong(`${TEAM[row.winner] || ''}获胜`)}<small>（${people.length} 人，每人修为 +1）</small>：${names(people)}`) });
            });
            // 结果表启用以前的全班分队：这一天没有同一类玩法的结果记录时，按加修为的记录显示
            const logged = new Set((results || []).filter((row) => (row.kind === 'timeline' ? 'timeline' : 'team') === bonusKind).map(dayOf));
            byDay(bonus.filter((row) => row.kind === bonusKind && !logged.has(dayOf(row)))).forEach((rows, day) => items.push({ at: day,
              html: `<small>${esc(dayText(day))}</small> 全班分队 · 获胜一队 ${rows.length} 人<small>（当时还没记比分）</small>：${names(rows)}` }));
            byDay(bonus.filter((row) => row.kind === 'pk')).forEach((rows, day) => items.push({ at: `${day}~`,
              html: `<small>${esc(dayText(day))}</small> 两人上台 · 获胜：${names(rows)}${pkBlocks.length > 1 ? '<small>（本页几局 PK 合在一起）</small>' : ''}` }));
            items.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));   // 按时间先后；同一天两人上台排在全班分队后面（不用 localeCompare：它把“~”排在字母前面）
            fill([block.anchor], `pk-${block.key}`, items.length ? `<b class="cl-winners-title">这堂课 PK 对决${block.name ? `（${esc(block.name)}）` : ''} · 获胜的同学</b>`
              + `<ul>${items.map((item) => `<li>${item.html}</li>`).join('')}</ul>` : '');
          });
        }
      } finally { busy = false; }
    }
    refresh();
    setInterval(refresh, 20000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
    // 关 PK 大屏以后马上看一次（刚比完的结果不用等 20 秒）
    if (pkBlocks.length) {
      document.addEventListener('click', (event) => { if (event.target.closest && event.target.closest('[data-pk-close]')) setTimeout(() => { pkForce = true; refresh(); }, 900); });
      document.addEventListener('visibilitychange', () => { if (!document.hidden) pkForce = true; });
    }
  })();

  // 匿名建议箱（2026-11-05 用户：“教师版的匿名建议箱要跟学生版的一样，只是无法递交。”）：投屏页在学生页同样的位置放同样的建议箱
  //   （卡片、文字、样式都与学生页共用 ClassLive.feedbackBox；笑脸、输入框、“匿名提交”都不能用），最下面一行显示这堂课（今天）收到几条；
  //   建议内容不上投屏，只在老师的工作台里看。习经：章节页“资料与延伸阅读”末尾（原来的提示卡 data-fb-projector 换成建议箱）；
  //   政经：案例页“资料与延伸阅读”里、页面最后的“回到案例起点 ↑”之前（2026-11-19 起网站版不再有“上一案例／下一案例”）
  // 回温（2026-11-20 用户：“然后教师端也要显示‘回温’板块”）：学生页出门测（政经是课后自修）后面有“回温”——每位同学重做自己做错的题。
  // 投屏页在同一个位置放一张同样的卡片，只作展示（清单因人而异，老师的页面没有自己的错题）；一章两个案例、课堂只上一个时放在看得见的那个案例后面
  (() => {
    const worksheet = config.kind === 'concept-html';
    const anchor = worksheet ? document.querySelector('#practice [data-xl]')
      : Array.from(document.querySelectorAll('section.quiz-set.is-exit')).filter((el) => !el.closest('[hidden]')).pop();
    if (!anchor || document.querySelector('[data-review-projector]')) return;
    const css = document.createElement('style');
    css.textContent = `
  .rm-hw { margin: 22px 0 10px; padding: 1.1em 1.1em 1em; border: 1px solid #e5d3b3; border-left: 5px solid #c4862c; border-radius: 14px;
    background: linear-gradient(135deg, #fffaf0, #fdf3e2); color: #3b3020; font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif; line-height: 1.7; text-align: left; }
  .rm-hw-head { display: flex; gap: 12px; align-items: flex-start; }
  .rm-hw-mark { flex: 0 0 auto; display: grid; place-items: center; width: 2.5em; height: 2.5em; border-radius: 12px; background: linear-gradient(160deg, #e8a948, #b5701e);
    color: #fffaf0; font: 800 1.2em/1 "Kaiti SC", STKaiti, KaiTi, serif; box-shadow: 0 4px 12px rgba(181,112,30,.3); }
  .rm-hw-kicker { display: inline-block; padding: 0 .6em; border-radius: 999px; background: #f3dfbd; color: #8a5414; font-size: .8em; font-weight: 700; letter-spacing: .12em; }
  .rm-hw-head h3 { margin: .2em 0 .25em; font-size: 1.2em; line-height: 1.4; color: #5a3a10; }
  .rm-hw-head p { margin: 0; font-size: .9em; color: #6b5a40; }
  .rm-hw-src { margin: .7em 0 0; font-size: .92em; color: #5a4a30; }
  .rm-hw-note { margin: .8em 0 0; padding: .55em .8em; border-radius: 10px; background: rgba(255,255,255,.75); border: 1px dashed #e0c79d; font-size: .9em; color: #6b5a40; }
  @media print { .rm-hw { display: none !important; } }`;
    document.head.appendChild(css);
    const card = document.createElement('section');
    card.className = 'rm-hw';
    card.setAttribute('data-ix', '');
    card.setAttribute('data-review-projector', '');
    // 这张卡片是脚本后加的，页面自己的“增强组件里点击不翻页”没有管到它：点卡片不要触发“点左右两侧翻节”
    // （2026-11-20 用户：“我点回温的‘课堂’等按钮直接给我链接到最顶端了”——原来这里有几枚像按钮的来源标签，已改成一句话）
    ['click', 'keydown', 'keyup'].forEach((type) => card.addEventListener(type, (event) => event.stopPropagation()));
    card.innerHTML = `<header class="rm-hw-head"><span class="rm-hw-mark" aria-hidden="true">温</span><div><span class="rm-hw-kicker">回温</span>
      <h3>把做错的题再做一遍</h3>
      <p>学生页的这个位置是“回温”：汇集每位同学自己在课堂、修炼场和云间灵田里做错的题${worksheet ? '（课后自修的出门测、温故，等下一次课讲评以后才进来）' : ''}。重做答对了，就从清单里移走；答错了，看看答案和讲解，过一会儿再来做。回温的题不算本堂作业，不计入递交情况，也不加修为，是帮同学把易错点补牢。</p></div></header>
      <p class="rm-hw-src">错题来自：课堂${worksheet ? '、课后自修' : ''}、修炼场、云间灵田。</p>
      <p class="rm-hw-note">老师的页面只作展示：每位同学看到的是自己的错题清单，内容各不相同。想看学生端的样子，可以从工作台打开“学生测试版”。</p>`;
    anchor.insertAdjacentElement('afterend', card);
  })();

  // 笑脸那一行跟着学生页放在“课后心得”里（2026-12-09 阶段 375，投屏页只展示、不能点；2026-12-17 起在标题和说明下面）：一章两个案例、课堂只上一个时，放在看得见的那个案例的
  function moodHostOf() { return Array.from(document.querySelectorAll('[data-reflect-teacher]')).find((block) => !block.hidden) || null; }
  function placeMood() {
    const row = document.querySelector('.clp-mood.is-reflect');
    const host = moodHostOf();
    if (row && host && row.parentElement !== host) window.ClassLive.feedbackBox.placeMood(host, row);
  }
  const fbCard = (() => {
    const box = window.ClassLive.feedbackBox;
    if (!box) return null;
    const worksheet = config.kind === 'concept-html';
    const old = document.querySelector('[data-fb-projector]');
    const page = document.getElementById(worksheet ? 'sources' : 'chapter-sources');
    if (!old && !page) return null;
    const FB = box.texts(worksheet);
    const css = document.createElement('style');
    css.textContent = box.css;
    document.head.appendChild(css);
    const card = document.createElement('section');
    card.className = 'clp-fb';
    const moodHost = box.mood ? moodHostOf() : null;
    card.innerHTML = box.html(FB, true, { mood: !moodHost });
    if (moodHost) box.placeMood(moodHost, box.moodRow());
    card.querySelector('form').addEventListener('submit', (event) => event.preventDefault());
    const pager = worksheet && page ? page.querySelector('.case-sequence') || page.querySelector('.closing') : null;
    if (old) old.replaceWith(card);
    else if (pager) pager.insertAdjacentElement('beforebegin', card);
    else (page.querySelector('.section-inner') || page.querySelector('.inner') || page).appendChild(card);
    card.dataset.what = FB.what;
    return card;
  })();
  if (fbCard) {
    const stateEl = fbCard.querySelector('.clp-fb-state');
    const what = fbCard.dataset.what;
    const note = '老师的页面只展示、不能提交：请在你自己页面最后的建议箱，或左下角面板的“建议箱”按钮里写（先选标签：课程共建、课程疑问或纯唠嗑）。';
    stateEl.textContent = note;
    const refreshFeedback = async () => {
      try {
        const current = await roomHere();
        const today = window.ClassLive.today();
        const rows = (await backend.fetchAll('feedback', { classroom: Number(current.id) })).filter((row) => String(row.created_on || '').slice(0, 10) === today);
        const n = rows.length;
        const nBuild = rows.filter((row) => row.kind === 'build').length, nAsk = rows.filter((row) => row.kind === 'ask').length;   // 2026-11-23 两个标签
        const nChat = rows.filter((row) => row.kind === 'chat').length;   // 2026-11-26 第三个标签：纯唠嗑
        stateEl.textContent = `${note}${n ? `这堂课已经收到 ${n} 条（课程共建 ${nBuild} 条、课程疑问 ${nAsk} 条${nChat ? `、纯唠嗑 ${nChat} 条` : ''}），谢谢大家！（内容只在老师的工作台里看）` : `这堂课还没有收到${what}：下课前花一分钟写一写吧。`}`;
      } catch (error) {
        stateEl.textContent = note;   // 不是当前课堂、未登录教师工作台或后台还没有建议箱时只显示说明
      }
    };
    refreshFeedback();
    setInterval(refreshFeedback, 30000);
  }

  async function act(label, call) {
    openButton.disabled = true;
    stopButton.disabled = true;
    stateEl.textContent = `${K}：正在${label}……`;
    try {
      await call();
    } catch (error) {
      console.error(error);
      if (window.ClassLive && window.ClassLive.alert) await window.ClassLive.alert({ eyebrow: '课堂控制', title: `${label}失败`, message: String((error && error.message) || error), tone: 'warn', icon: 'warn' }); else window.alert(`${label}失败：${error.message || error}`);
    } finally {
      openButton.disabled = false;
      stopButton.disabled = false;
      await load();
    }
  }
  openButton.addEventListener('click', async () => {
    setTools(false);
    if (!room) return;
    const open = !room.submissions_open;
    if (!open) {
      const ok = window.ClassLive && window.ClassLive.confirm ? await window.ClassLive.confirm({
        eyebrow: '课堂控制 · 结束提交',
        title: '结束本堂课的学生提交？',
        tone: 'warn',
        icon: 'lock',
        items: [
          { kind: 'fold', head: '暂停新的提交与弹幕', body: '学生不能再递交作答或发送弹幕（之后可随时重新开放）。' },
          { kind: 'safe', head: '已有记录保留', body: '学生已经递交的作答和弹幕均不受影响。' },
        ],
        cancelText: '继续开放',
        okText: '确认结束提交',
      }) : window.confirm('结束提交后，学生不能再递交作答、发弹幕（已递交的保留）。确定结束吗？');
      if (!ok || !room) return;
    }
    act(open ? '重新开放提交' : '结束提交', () => backend.rpc('ck_set_open', { p_classroom: Number(room.id), p_open: open }));
  });
  stopButton.addEventListener('click', async () => {
    setTools(false);
    if (!room) return;
    const ok = window.ClassLive && window.ClassLive.confirm ? await window.ClassLive.confirm({
      eyebrow: '课堂控制 · 停止课堂',
      title: `停止课堂“${room.name}”？`,
      tone: 'warn',
      icon: 'stop',
      items: [
        { kind: 'fold', head: `课堂码 ${room.code} 停止进入`, body: '本课堂将转为历史课堂，学生不能再进入或递交。' },
        { kind: 'safe', head: '已提交记录全部保留', body: '所有已交作答、考勤与弹幕记录都会留存，后续可在工作台重新开放。' },
      ],
      cancelText: '继续上课',
      okText: '确认停止课堂',
    }) : window.confirm(`停止“${room.name}”？课堂码 ${room.code} 将不能再进入，已提交的记录保留。`);
    if (!ok || !room) return;
    act('停止课堂', () => backend.rpc('ck_set_current', { p_classroom: Number(room.id), p_current: false }));
  });

  (async () => {
    const session = await backend.session().catch(() => null);
    if (!session || session.anonymous) {
      show('：请先<a href="/teacher/" target="_blank" rel="noopener">登录教师工作台</a>，再刷新本页', false);
      dodge();
      return;
    }
    // 教师登录记录（2026-11-04）：保存了登录状态直接打开投屏页也记一笔，与工作台共用“同一台设备 10 分钟内只记一次”
    try {
      const key = 'teacher:teacher-entry-log';   // 与工作台 store.get('teacher-entry-log') 同一个键
      if (Date.now() - (Number(localStorage.getItem(key)) || 0) >= 10 * 60000) {
        localStorage.setItem(key, String(Date.now()));
        backend.rpc('ck_log_teacher_login', { p_agent: `[打开投屏页] ${navigator.userAgent}`.slice(0, 200) }).catch((problem) => console.warn('[教师登录记录]', problem));
      }
    } catch (error) { /* 无痕模式等读不了本机存储时不记 */ }
    await load();
    setInterval(load, ROOM_MS);
    window.addEventListener('resize', dodge);
  })();
})();
