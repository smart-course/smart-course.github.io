/* 公用电脑自动退出登录（2026-12-09 阶段 377）。老师：“你帮学生再设置一个自动退出的机制，比如多少时间没有操作的话就自动退出登录，
 *   防止有的学生在公用电脑上登录后忘记了退出。”
 * 登录时勾“这是我自己的手机或电脑，保持登录”的设备（手机、平板默认勾，电脑默认不勾；记在本机 classlive-keep）什么都不做。
 * 这次改动以前就登录着的设备没有 classlive-keep 记号：按设备默认算（电脑不保持），第一次打开要退出一次，但只退出、不清本机内容
 *   （2026-12-10 补：上线后发现这样会把旧设备上的“我的备注”、本机作答清掉，学生从没见过“保持登录”和“退出会清备注”的说明）。
 * 没勾的（公用模式）：
 *   · 没有操作（鼠标、键盘、触摸、滚动）满 IDLE_MS 自动退出；到点前 WARN_MS 弹提示（继续使用／现在退出）。同一个浏览器里开着的几个本站页面合起来算：
 *     共用 localStorage 里的“最近操作时刻”（写入节流），到点时一起退。
 *   · 本站页面都关掉 CLOSED_MS 以上再打开，当作上一次登录已经结束：开着的页面每 ALIVE_MS 写一次“还开着”的时刻，打开页面时看它。
 *   · 打开页面时发现已经超时：先退出、再画页面——首页由 live-join.js 接着做（ClassIdle.expired），别的页面先把整页藏起来再跳首页。
 * 退出：跳到首页 /?idle=1（在同源的框里跳最外层窗口），由首页做和“退出登录”一样的事（后台 ck_logout、清本机身份和章节钥匙、发 classlive:signout），
 *   回到登录表单并提示“长时间没有操作，已自动退出登录”；别的本站标签页收到通知也跳首页。
 * 退出时清本机学生内容（下面的 CONTENT）：只在新登录页上明确没勾“保持登录”登录的（classlive-keep 记着 '0'，登录页上写明了退出会清）才清，
 *   而且只清这次登录以后新写的——登录那一刻本机已有的这些键名记在 classlive-idle-base，退出时不清它们；sessionStorage 的灵田凭证照旧全清。
 * 首页 <head> 里那一行小脚本看 classlive-idle-until（这里写：保持登录写 keep，公用模式写最晚的期限），过期就不给页面根加“已登录”的类名，
 *   所以超时以后打开首页，顶栏也看不出上一位同学登录过。
 * 只管计时、提示、跳首页，不用 ClassLive、不用云开发 SDK：云间灵田页（含 landscape.html 套的框里那一页）也能单独加载。
 * 对外：ClassIdle.touch()（告诉它“现在有人在用”，如静修计时中每分钟调一次）、ClassIdle.keep（是不是保持登录）；首页另用 setKeep、start、stop、expired。
 */
(function () {
  'use strict';
  if (window.ClassIdle) return;
  // ---------- 三个时间（要改就改这里；登录页、“我的课堂”上的说明文字跟着这里的分钟数走） ----------
  let IDLE_MS = 30 * 60 * 1000;     // 没有操作满这么久自动退出
  let WARN_MS = 60 * 1000;          // 到点前多久弹提示
  let CLOSED_MS = 3 * 60 * 1000;    // 本站页面全关了这么久以后再打开，当作上一次登录已经结束
  let ALIVE_MS = 20 * 1000;         // 开着的页面隔多久写一次“还开着”
  const K = { keep: 'classlive-keep', act: 'classlive-idle-act', alive: 'classlive-idle-alive', until: 'classlive-idle-until', out: 'classlive-idle-out', test: 'classlive-idle-test', base: 'classlive-idle-base' };
  const store = (() => { try { return window.localStorage; } catch (error) { return null; } })();
  const get = (key) => { try { return store ? store.getItem(key) : null; } catch (error) { return null; } };
  const put = (key, value) => { try { if (store) store.setItem(key, String(value)); } catch (error) { /* 无痕模式等：不记 */ } };
  const drop = (key) => { try { if (store) store.removeItem(key); } catch (error) { /* 忽略 */ } };
  // 测试钩子：只在本机地址（localhost、127.0.0.1）上起作用，把时间调短（线上网址上这一段不生效）
  if (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) {
    try {
      const t = JSON.parse(get(K.test) || 'null');
      if (t) { IDLE_MS = t.idle || IDLE_MS; WARN_MS = t.warn || WARN_MS; CLOSED_MS = t.closed || CLOSED_MS; ALIVE_MS = t.alive || ALIVE_MS; }
    } catch (error) { /* 忽略 */ }
  }
  const THROTTLE_MS = Math.min(5000, Math.max(200, Math.floor(IDLE_MS / 20)));   // 操作时刻最多隔这么久写一次
  const HOME = /^\/(index\.html)?$/.test(location.pathname);
  const now = () => Date.now();
  const num = (key) => Number(get(key)) || 0;
  // 学生登录的记号：最近登录的姓名学号，或本机记着的课堂身份（章节页“注销登录”以后只剩课堂码，不算）
  const signedIn = () => {
    if (get('classlive-hub-me')) return true;
    try { return Boolean((JSON.parse(get('classlive-student') || 'null') || {}).sid); } catch (error) { return false; }
  };
  // 设备默认：手机、平板保持登录；电脑不保持（机房、图书馆的电脑正是要防的情况）
  const deviceKeep = () => {
    const ua = String(navigator.userAgent || '');
    return /Mobi|Android|iPhone|iPad|iPod|HarmonyOS/i.test(ua) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(ua));
  };
  const keepNow = () => { const v = get(K.keep); return v === '1' ? true : v === '0' ? false : deviceKeep(); };
  const writeUntil = () => put(K.until, Math.min(num(K.act) + IDLE_MS, num(K.alive) + CLOSED_MS));
  // 跳首页退出：在同源的框里（云间灵田转了 90 度的那一层）跳最外层窗口，拿不到最外层就跳自己
  function goHome() {
    let target = window;
    try { if (window.top && window.top !== window && window.top.location.origin === location.origin) target = window.top; } catch (error) { target = window; }
    try { target.location.replace('/?idle=1'); } catch (error) { location.replace('/?idle=1'); }
  }

  const api = {
    IDLE_MS, WARN_MS, CLOSED_MS,
    idleMinutes: Math.round(IDLE_MS / 60000),
    keep: keepNow(),
    active: false,
    expired: false,
    deviceKeep,
    touch,
    // 没勾“保持登录”登录时，记下这一刻本机已经有的学生内容的键名（以前留下的），退出时不清它们，只清这次登录以后新写的
    setKeep(on) { put(K.keep, on ? '1' : '0'); api.keep = Boolean(on); if (on) drop(K.base); else put(K.base, JSON.stringify(contentKeys())); },
    start,
    stop,
  };
  window.ClassIdle = api;

  let listening = false;
  let loop = 0;
  let aliveTimer = 0;
  let lastWrite = 0;
  let box = null;

  // 有人在用：记下操作时刻（节流；force＝不节流），收起提示
  function touch(force) {
    if (!api.active) return;
    const t = now();
    if (!force && t - lastWrite < THROTTLE_MS) return;
    lastWrite = t;
    put(K.act, t);
    writeUntil();
    if (box) hideWarn();
  }
  const onMove = () => { if (!box) touch(false); };   // 鼠标移动、滚动：提示框开着时不算（免得碰一下鼠标就悄悄续上）
  // 点击、按键、触摸：算有人在用（提示框开着时也算“继续使用”）；点在提示框里的交给框里的两个按钮（免得“现在退出”被当成继续）
  const onAct = (event) => { if (box && event && event.target && box.contains(event.target)) return; touch(true); };
  // 2026-12-26 性能优化：触控板／滚轮每秒可触发 60–120 次 wheel，平时阅读走节流写入（30 秒最多写一次 localStorage），仅当超时提示框弹起时立即响应一次
  const onWheel = () => { touch(Boolean(box)); };
  function onStorage(event) {
    if (event.key === K.out && event.newValue) { if (signedIn() || !HOME) expire(); }
    else if (event.key === K.act) check();
  }
  function listen(on) {
    if (on === listening) return;
    listening = on;
    const fn = on ? 'addEventListener' : 'removeEventListener';
    ['pointermove', 'scroll'].forEach((type) => window[fn](type, onMove, { capture: true, passive: true }));
    window[fn]('wheel', onWheel, { capture: true, passive: true });
    ['pointerdown', 'keydown', 'touchstart'].forEach((type) => window[fn](type, onAct, { capture: true, passive: true }));
    window[fn]('storage', onStorage);
    document[fn]('visibilitychange', check);
  }
  function check() {
    if (!api.active) return;
    const left = num(K.act) + IDLE_MS - now();
    if (left <= 0) { expire(); return; }
    if (left <= WARN_MS) showWarn(left); else if (box) hideWarn();
  }
  function beat() { if (!api.active) return; put(K.alive, now()); writeUntil(); }

  // 登录成功以后（首页调）：保持登录的只记 keep；公用模式开始计时
  function start() {
    api.keep = keepNow();
    if (api.keep) { stopTimers(); put(K.until, 'keep'); return; }
    api.active = true;
    lastWrite = now();
    put(K.act, lastWrite);
    put(K.alive, lastWrite);
    writeUntil();
    listen(true);
    clearInterval(loop);
    loop = setInterval(check, 1000);
    clearInterval(aliveTimer);
    aliveTimer = setInterval(beat, ALIVE_MS);
  }
  function stopTimers() {
    api.active = false;
    clearInterval(loop);
    clearInterval(aliveTimer);
    listen(false);
    if (box) hideWarn();
  }
  // 退出登录以后（首页的退出、章节页的注销都会发 classlive:signout）：不再计时，清掉这几个记号
  function stop() {
    stopTimers();
    [K.act, K.alive, K.until, K.keep, K.out, K.base].forEach(drop);
    api.keep = keepNow();
  }
  // 到点（或点“现在退出”）：先告诉别的标签页，再跳首页由首页退出；首页 <head> 那一行看到期限已过，不会再给页面根加“已登录”的类名
  let leaving = false;
  function expire() {
    if (leaving) return;
    leaving = true;
    notifyBefore('expire');   // 2026-12-10 阶段 386
    stopTimers();
    put(K.until, '0');
    put(K.out, now());
    api.expired = true;
    try { document.documentElement.style.visibility = 'hidden'; } catch (error) { /* 忽略 */ }
    goHome();
  }

  // ---------- 提示框（样式自己带，系统字体；在云间灵田转了 90 度的框里也照样能看能点） ----------
  function showWarn(left) {
    const seconds = Math.max(1, Math.ceil(left / 1000));
    if (!box) {
      if (!document.body) return;
      notifyBefore('warn');   // 2026-12-10 阶段 386：快到点了，先叫一声
      const style = document.createElement('style');
      style.textContent = `
      .cl-idle { position: fixed; inset: 0; z-index: 2147483600; display: grid; place-items: center; padding: 16px; background: rgba(32,28,24,.5);
        font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif; }
      .cl-idle-card { box-sizing: border-box; width: min(380px, 100%); padding: 22px 22px 18px; border-radius: 16px; background: #fffdf8; color: #201c18;
        border: 1px solid rgba(70,51,34,.14); box-shadow: 0 24px 60px rgba(32,28,24,.28); text-align: center; }
      .cl-idle-card h2 { margin: 0 0 8px; font-size: 19px; line-height: 1.4; }
      .cl-idle-card p { margin: 0; color: #5f554c; font-size: 15px; line-height: 1.7; }
      .cl-idle-card b { color: #a4492d; font-size: 22px; font-variant-numeric: tabular-nums; }
      .cl-idle-card .cl-idle-note { margin-top: 6px; color: #8a7f74; font-size: 13px; }
      .cl-idle-btns { display: flex; gap: 10px; justify-content: center; margin-top: 16px; flex-wrap: wrap; }
      .cl-idle-btns button { min-width: 120px; padding: 10px 18px; border-radius: 999px; font: 700 15px/1.2 inherit; cursor: pointer; }
      .cl-idle-go { border: 0; background: #23655f; color: #fff; }
      .cl-idle-out { border: 1px solid rgba(70,51,34,.28); background: #fff; color: #5f554c; }`;
      document.head.appendChild(style);
      box = document.createElement('div');
      box.className = 'cl-idle';
      box.setAttribute('role', 'alertdialog');
      box.setAttribute('aria-modal', 'true');
      box.setAttribute('aria-label', '长时间没有操作');
      box.innerHTML = `<div class="cl-idle-card"><h2>长时间没有操作</h2><p><b data-cl-idle-sec></b>秒后自动退出登录</p>
        <p>还在用请点“继续使用”；公用电脑用完请点“现在退出”。</p><p class="cl-idle-note">退出时会清掉这台电脑上你写的“我的备注”。</p>
        <div class="cl-idle-btns"><button type="button" class="cl-idle-go" data-cl-idle-go>继续使用</button><button type="button" class="cl-idle-out" data-cl-idle-out>现在退出</button></div></div>`;
      box.querySelector('[data-cl-idle-go]').addEventListener('click', () => touch(true));
      box.querySelector('[data-cl-idle-out]').addEventListener('click', expire);
      box._style = style;
      document.body.appendChild(box);
      try { box.querySelector('[data-cl-idle-go]').focus({ preventScroll: true }); } catch (error) { /* 忽略 */ }
    }
    box.querySelector('[data-cl-idle-sec]').textContent = String(seconds);
  }
  function hideWarn() {
    if (!box) return;
    if (box._style) box._style.remove();
    box.remove();
    box = null;
  }

  // ---------- 公用模式退出登录时：清掉这台浏览器里按页面存的学生内容 ----------
  // 老师 2026-12-09 定：在新登录页上明确没勾“保持登录”登录的设备退出时（自动退出、点“退出登录”“注销登录”都算），清掉章节页的“我的备注”、“已递交”记号、
  // 题目上的本机状态、没递交的草稿等——公用电脑上下一位同学打开同一章，不该看到上一位的备注，也不该被上一位的“已递交”记号挡住。勾了“保持登录”的不清。
  // 2026-12-10 补：只清这次登录以后新写的（登录那一刻已有的键名记在 classlive-idle-base，不清）；没有 classlive-keep 记号的旧登录
  // （这次改动以前就登录着，学生没见过这个选项和说明）只退出、不清。
  // 只清本站自己的这些键；字号、更新说明看没看过、面板折叠、弹幕颜色这类和人无关的偏好不清；云间灵田自己的进度缓存不动（只清入场凭证）。
  const CONTENT = [
    /^classlive-note:/,                                   // 章节页“我的备注”
    /^classlive-locked/,                                  // “已递交”记号（旁听、测试页另存的也算）
    /^classlive:/,                                        // 习经章节页题目上的本机状态（选了什么、写了什么）
    /^practice:/, /^case-selfcheck:/, /^xjp-reflect:/,    // 习经章节页的练习、自测、反思草稿
    /^xjp-mechquest/, /^mq\d+$/,                          // 习经机制图闯关的进度
    /^political-economy-(activities|concept|practice)-/, // 政经章节页的作答、活动、练习
    /^fin-default-(activities|concept|practice)-/,       // 金融违约案例页的作答、活动、练习
    /^judicial-finance-(activities|concept|practice)-/,  // 司法金融案例章节页的作答、活动、练习
    /^classlive-practice-(say|recall)/,                   // 课后练习场的草稿、复习进度
    /^fim-(locked|draft):/,                               // 两门研究生课：已递交记号、没递交的草稿
    /^classlive-(liked|feedback|xl-award|roster-no|realm|sect-gate|ascend):/, /^classlive-offline-student$/,   // 这位同学的点赞、建议条数、修为缓存等
    /^lingtian-alias-reminded:/,
    /^city-grade-v1:/, /^chapter8-city-operations-v15-six/,   // 经营游戏 · 向新之城（2026-12-10 阶段 386）：按 scope 分开的完成记录和待上报（city-grade-v1:…）、经营进度（chapter8-…:scope:…）
  ];
  const SESSION_CONTENT = [/^lingtian-ticket:/];          // 云间灵田的入场凭证（只在这个标签页里）
  // 本机 localStorage 里现有的学生内容的键名（登录时记进 classlive-idle-base）
  function contentKeys() { try { return Object.keys(store || {}).filter((key) => CONTENT.some((re) => re.test(key))); } catch (error) { return []; } }
  function clearContent() {
    notifyBefore('clear');   // 2026-12-10 阶段 386：清之前先叫一声（见下面 beforeClear）
    const wipe = (area, list, keepKeys) => {
      try { Object.keys(area).filter((key) => list.some((re) => re.test(key)) && !keepKeys.has(key)).forEach((key) => area.removeItem(key)); } catch (error) { /* 忽略 */ }
    };
    let base = [];
    try { base = JSON.parse(get(K.base) || '[]'); } catch (error) { base = []; }   // 读不出当空（全清）
    if (!Array.isArray(base)) base = [];
    if (store) wipe(store, CONTENT, new Set(base.map(String)));   // 登录前就有的不清，只清这次登录以后新写的
    try { wipe(window.sessionStorage, SESSION_CONTENT, new Set()); } catch (error) { /* 忽略 */ }   // 灵田凭证照旧全清
  }
  api.clearContent = clearContent;
  // 要清了先通知（2026-12-10 阶段 386）：清本机内容以前、到点前弹提示时、到点退出那一刻，先叫一声登记过的模块——
  //   经营游戏（live-city.js）趁机把这台设备上还没上报成功的成绩补报一次。只叫、不等：退出和清理照常进行。时机 'warn' | 'expire' | 'clear'；ClassIdle.beforeClear(fn) 登记
  const beforeList = [];
  function notifyBefore(when) { beforeList.forEach((fn) => { try { fn(when); } catch (error) { /* 忽略 */ } }); }
  api.beforeClear = (fn) => { if (typeof fn === 'function') beforeList.push(fn); };

  // ---------- 打开页面时 ----------
  // 只有在新登录页上明确没勾“保持登录”登录的（classlive-keep 记着 '0'）才清；没有记号的旧登录只退出、不清（先清，再 stop 收走记号）
  const explicitPublic = () => get(K.keep) === '0';
  window.addEventListener('classlive:signout', () => { if (explicitPublic()) clearContent(); stop(); });
  if (/[?&]preview=/.test(location.search)) return;   // 老师的学生测试版：不管
  if (HOME && /[?&]idle=1(&|$)/.test(location.search)) { api.expired = true; return; }   // 别的页面到点跳过来的：首页（live-join.js）接着退出
  if (!signedIn()) return;   // 没有学生登录的记号：什么都不做、不挂监听
  if (api.keep) { if (get(K.until) !== 'keep') put(K.until, 'keep'); return; }
  const t = now();
  const alive = num(K.alive);
  const act = num(K.act);
  // 公用模式：本站页面全关了 CLOSED_MS 以上、没有操作满 IDLE_MS、或者没有记号（这次改动以前就登录着、不知道上次什么时候用的），都当已经结束
  if (!alive || !act || t - alive > CLOSED_MS || t - act > IDLE_MS) {
    if (HOME) { api.expired = true; put(K.until, '0'); }   // 首页：live-join.js 先退出、再画登录表单（姓名不预填）
    else expire();                                         // 别的页面：先把整页藏起来，再跳首页
    return;
  }
  api.active = true;
  lastWrite = act;
  put(K.alive, t);
  writeUntil();
  listen(true);
  loop = setInterval(check, 1000);
  aliveTimer = setInterval(beat, ALIVE_MS);
  check();
})();
