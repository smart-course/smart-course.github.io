/* 学生登录（首页）：填写课堂码和个人信息 → 后台 ck_join 一并核对：课堂码、点名册（学号、姓名一致）、4 位个人口令 → 记录加入 → 打开本周章节。
 *   · 第一次登录设口令；同一设备登录过不用再输，换设备要输；连续输错 10 次锁定（15 分钟→1 小时→须老师解锁）；
 *     忘记口令：点“忘记口令”向老师申请（ck_pin_forgot），老师同意后由这台设备设新口令（本页每 10 秒查一次，同意了就提示设口令）；
 *   · 学号不在点名册上（2026-10-28 起）：只提示核对姓名和学号，不再自动申请；确实不在名单上的同学点“申请旁听”（ck_join_apply；2026-11-05 起
 *     老师允许的是旁听：ck_join 返回 audit，章节页按旁听显示——答案只在本机、不计统计和修为，不能发弹幕、提建议、参加小游戏），
 *     老师在工作台允许后本页自动继续；班级没有点名册时不能登录。
 * 章节页各自加密，ck_join 只在全部核对通过后返回该章节的解密值，页面凭它自动打开（并记住 30 天）。
 * 需要页面先加载 live-core.js，并设置 window.CLASS_LIVE_CONFIG。
 */
(function () {
  'use strict';
  const form = document.querySelector('[data-join-form]');
  if (!form) return;
  const config = window.CLASS_LIVE_CONFIG || { provider: 'off' };
  const field = (name) => form.elements[name];
  const errorBox = form.querySelector('[data-join-error]');
  const button = form.querySelector('[type=submit]');
  const pinBox = form.querySelector('[data-pin-box]');
  const waitBox = form.querySelector('[data-join-wait]');
  const applyBox = form.querySelector('[data-join-apply]');
  const forgotBox = form.querySelector('[data-pin-forgot-box]');
  const forgotState = form.querySelector('[data-pin-forgot-state]');
  const STORE = 'classlive-student';
  const SUBMIT_TEXT = '登录并进入课堂 →';
  const load = () => { try { return JSON.parse(localStorage.getItem(STORE) || 'null') || {}; } catch (error) { return {}; } };
  const save = (value) => { try { localStorage.setItem(STORE, JSON.stringify(value)); } catch (error) { /* 无痕模式等情况下忽略 */ } };
  // 请假用：每门课最近一次登录的身份（STORE 只记最后一次，两门课都上的同学会互相覆盖）
  const IDS_STORE = 'classlive-leave-ids';
  const loadIds = () => {
    let ids = {};
    try { ids = JSON.parse(localStorage.getItem(IDS_STORE) || 'null') || {}; } catch (error) { ids = {}; }
    const last = load();
    if (last.classroom && last.sid && last.course && !ids[last.course]) ids[last.course] = last;
    return ids;
  };
  const rememberId = (identity) => {
    try {
      const ids = loadIds();
      ids[identity.course] = { course: identity.course, classroom: identity.classroom, code: identity.code, name: identity.name, sid: identity.sid,
        class_name: identity.class_name, joined_at: identity.joined_at };
      localStorage.setItem(IDS_STORE, JSON.stringify(ids));
    } catch (error) { /* 忽略 */ }
  };
  const showError = (message, focus) => { errorBox.textContent = message; if (focus) focus.focus(); };
  // 防 AI 代登（2026-11-27 阶段 344，用户：“如果让AI帮忙登陆，有没有可能我网站上的数据也会被泄露，你能想办法杜绝此类事件吗？”）：
  //   automated()＝浏览器正被程序控制（自动化工具、AI 代理常见的标志），登录时告诉后台，后台记下来、不让登录；
  //   uaKind()＝浏览器类型（“微信·iPhone”“Chrome·Windows”之类，不含版本号），后台记在设备上：同一类浏览器、同一个 IP 的“新设备”多半是浏览器没存住登录，不计新设备上限
  const automated = () => { try { return navigator.webdriver === true || /HeadlessChrome|PhantomJS/i.test(navigator.userAgent || ''); } catch (error) { return false; } };
  const uaKind = () => {
    const ua = String(navigator.userAgent || '');
    const app = /MicroMessenger/i.test(ua) ? '微信' : /\bQQ\//i.test(ua) ? 'QQ' : /DingTalk/i.test(ua) ? '钉钉' : /Edg\//.test(ua) ? 'Edge'
      : /HeadlessChrome/.test(ua) ? '无界面浏览器' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : '浏览器';
    const os = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? 'iPad' : /Android/.test(ua) ? 'Android'
      : /Windows/.test(ua) ? 'Windows' : /Mac OS X|Macintosh/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : '其他';
    return `${app}·${os}`;
  };
  // 运行环境（2026-11-29 阶段 348，用户：“你能拒绝服务器上的浏览器登录吗？”“好的，按照你的来吧”）：触屏点数、显卡（WebGL 渲染器名）、时区。
  //   后台据此认出云端服务器上的浏览器（Linux 电脑、没有触屏，又是软件模拟的显卡或不是北京时间），不让直接登录、等老师允许；
  //   手机开了“桌面版网站”有触屏，学校机房的国产系统电脑有显卡、是北京时间，都不受影响
  const envInfo = () => {
    const env = { t: 0, g: '', z: '', o: null };
    try { env.t = Number(navigator.maxTouchPoints) || 0; } catch (error) { /* 读不到当 0 */ }
    try { env.z = String(Intl.DateTimeFormat().resolvedOptions().timeZone || '').slice(0, 40); } catch (error) { /* 读不到为空 */ }
    try { env.o = new Date().getTimezoneOffset(); } catch (error) { /* 读不到为空 */ }
    try {
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
      if (gl) {
        const info = gl.getExtension('WEBGL_debug_renderer_info');
        env.g = String((info && gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) || gl.getParameter(gl.RENDERER) || '').slice(0, 80);
        const lose = gl.getExtension('WEBGL_lose_context');
        if (lose) lose.loseContext();
      } else env.g = 'none';
    } catch (error) { /* 读不到为空 */ }
    return env;
  };
  // 微信里打开：登录记录常常保存不住，每次都算新设备——提示改用手机浏览器；表单下写明账号只能本人使用
  (() => {
    const tip = document.createElement('p');
    tip.className = 'join-rules';
    tip.innerHTML = (/MicroMessenger/i.test(navigator.userAgent || '') ? '<b>你正在微信里打开。</b>微信里的登录记录常常保存不住，每次都会算成一台新设备；建议点右上角“…”，选“在浏览器打开”后再登录。<br>' : '')
      + '账号只能本人登录使用，不得交给 AI、脚本或他人代为登录、代为操作；发现后云间灵田销号、修为视情况扣除。';
    tip.style.cssText = 'margin:12px 0 0;color:#7a6a5a;font-size:12.5px;line-height:1.6';
    button.insertAdjacentElement('afterend', tip);
  })();
  const hhmm = (value) => new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', hour: '2-digit', minute: '2-digit' }).format(new Date(value));

  let backend = null;
  try { backend = window.ClassLive && window.ClassLive.create(config); } catch (error) { console.warn('[课堂后台]', error.message); }
  if (!backend) {
    showError('课堂后台尚未开通，暂时无法登录。请联系任课教师。');
    button.disabled = true;
    return;
  }
  const normalize = window.ClassLive.normalizeCode;

  // 预填：加入链接 ?join=课堂码，其余信息沿用这台设备上次填写的内容（口令从不保存）
  const saved = load();
  const params = new URLSearchParams(location.search);
  field('code').value = normalize(params.get('join') || '');
  ['name', 'sid', 'class_name', 'group_name'].forEach((key) => { if (saved[key]) field(key).value = saved[key]; });
  field('agree').checked = Boolean(saved.agreed);
  // 请假（live-leave.js）：首页也能请假，不必先进课堂。要凭这台设备登录过的课堂核对是本人，所以按课程记下每门课最近一次登录的身份：
  // 加入链接的课堂码和某门课上次登录的课堂码相同就用那门课；分不清（两门课都登录过、课堂码又是新的）时请学生先选课程
  const leaveBox = form.querySelector('[data-join-leave]');
  if (leaveBox && window.ClassLeave) {
    leaveBox.hidden = false;
    leaveBox.querySelector('[data-join-leave-open]').addEventListener('click', () => {
      const ids = Object.values(loadIds()).filter((item) => item && item.classroom && item.sid)
        .sort((a, b) => (b.joined_at || 0) - (a.joined_at || 0));
      const tip = leaveBox.querySelector('[data-join-leave-tip]');
      if (!ids.length) {
        tip.textContent = '这台设备还没有登录过课堂，没法核对是你本人。请用上课时登录过的手机或电脑打开这个链接请假；都没有的话，请直接联系老师。';
        tip.classList.add('is-warn');
        return;
      }
      const code = normalize(field('code').value);
      const same = ids.find((item) => item.code && item.code === code);
      // 加入链接带了课堂码、但这台设备只登录过另一门课：照样用那门课，并提醒学生看清课程
      const notice = !same && code && ids.length === 1
        ? '注意：这台设备只登录过下面这门课。要给别的课请假，请用上那门课时登录过的手机或电脑。' : '';
      window.ClassLeave.open(same || ids.length === 1 ? { backend, identity: same || ids[0], notice } : { backend, identities: ids });
    });
  }
  field('code').addEventListener('input', () => {
    const input = field('code');
    const position = input.selectionStart;
    input.value = input.value.toUpperCase();
    input.setSelectionRange(position, position);
  });
  setTimeout(() => (field('code').value ? field('name') : field('code')).focus(), 50);

  // ---------- 个人口令 ----------
  // mode：'' 不需要 / 'set' 第一次设口令 / 'need' 换设备输口令
  let pinMode = '';
  const PIN_TEXT = {
    set: ['第一次登录：请设置 4 位数字个人口令', '以后在这台设备上不用再输；换手机或电脑登录时要输入。不要用 0000、1234 这类或学号后四位，也不要告诉别人。忘记了可以在登录时点“忘记口令”向老师申请重设。'],
    reset: ['老师已同意重设口令：请设置新的 4 位数字口令', '以后在这台设备上不用再输；换手机或电脑登录时输这个新口令。不要用 0000、1234 这类或学号后四位，也不要告诉别人。'],
    need: ['这个学号在别的设备上登录过：请输入你的 4 位个人口令', '输对后这台设备以后不用再输。忘记口令可以点下面的“忘记口令”向老师申请重设。'],
  };
  // text：'reset' 时用“老师已同意重设口令”的说明（仍是设口令）
  function setPinMode(mode, text) {
    pinMode = mode;
    pinBox.hidden = !mode;
    if (!mode) return;
    const words = PIN_TEXT[text || mode];
    pinBox.querySelector('[data-pin-title]').textContent = words[0];
    pinBox.querySelector('[data-pin-hint]').textContent = words[1];
    pinBox.querySelector('[data-pin-set]').hidden = mode !== 'set';
    pinBox.querySelector('[data-pin-need]').hidden = mode !== 'need';
    forgotBox.hidden = mode !== 'need';
  }
  const clearPins = () => ['pin', 'new_pin', 'new_pin2'].forEach((name) => { field(name).value = ''; });
  ['pin', 'new_pin', 'new_pin2'].forEach((name) => field(name).addEventListener('input', (event) => {
    event.target.value = event.target.value.replace(/\D/g, '').slice(0, 4);
  }));
  // 改了课堂码、姓名或学号：口令要求重新判断
  ['code', 'name', 'sid'].forEach((name) => field(name).addEventListener('input', () => {
    stopWaiting();
    stopForgotWatch();
    applyBox.hidden = true;
    forgotState.textContent = '';
    if (pinMode) { setPinMode(''); clearPins(); }
  }));

  // ---------- 等老师允许（学号不在点名册上） ----------
  let waitTimer = 0;
  let waitUntil = 0;
  function stopWaiting() {
    clearTimeout(waitTimer);
    waitTimer = 0;
    waitUntil = 0;
    waitBox.hidden = true;
  }
  function startWaiting(request) {
    waitBox.hidden = false;
    if (!waitUntil) waitUntil = Date.now() + 20 * 60000;
    clearTimeout(waitTimer);
    if (Date.now() > waitUntil) {
      stopWaiting();
      showError('老师暂时还没有处理你的加入申请。请告诉老师，老师允许后再点“登录”。');
      return;
    }
    waitTimer = setTimeout(() => attempt(request, true), 5000);
  }
  waitBox.querySelector('[data-wait-cancel]').addEventListener('click', () => { stopWaiting(); showError(''); });

  // ---------- 读表单（登录、申请加入、忘记口令共用） ----------
  function readForm(withPin) {
    const code = normalize(field('code').value);
    const name = field('name').value.trim();
    const sid = field('sid').value.trim();
    const className = field('class_name').value.trim();
    const groupName = field('group_name').value.trim();
    if (!/^[A-Z0-9]{8}$/.test(code)) return showError('课堂码是 8 位字母和数字，请核对老师公布的课堂码', field('code'));
    if (name.length < 2) return showError('请填写真实姓名（与点名册一致）', field('name'));
    if (!/^[A-Za-z0-9]{4,20}$/.test(sid)) return showError('学号应为 4—20 位数字或字母', field('sid'));
    if (!className) return showError('请填写班级', field('class_name'));
    if (!field('agree').checked) return showError('请先阅读并勾选数据使用说明');
    const request = { code, name, sid, className, groupName, pin: null, newPin: null };
    if (!withPin) return request;
    if (pinMode === 'set') {
      const first = field('new_pin').value;
      if (!/^\d{4}$/.test(first)) return showError('口令是 4 位数字', field('new_pin'));
      if (first !== field('new_pin2').value) return showError('两次输入的口令不一样，请重新输入', field('new_pin2'));
      request.newPin = first;
    } else if (pinMode === 'need') {
      const typed = field('pin').value;
      if (!/^\d{4}$/.test(typed)) return showError('请输入 4 位数字口令', field('pin'));
      request.pin = typed;
    }
    return request;
  }
  const COMMON_ERRORS = {
    bad_code: ['课堂码不正确（老师换过课堂码的话，旧码就不能用了）。请核对老师公布的最新课堂码。', 'code'],
    invalid: ['请检查姓名和学号的填写。', 'name'],
    no_roster: ['老师还没有上传本班点名册，暂时不能登录。请告诉老师。'],
    bad_name: ['姓名与本班点名册上的不一致：请填写点名册上的姓名，并再核对一遍学号。', 'name'],
    too_many: ['尝试次数过多，请 10 分钟后再试。'],
    // 2026-12-02 学生暂停登录（后台 ck_site_switch 打开时 ck_join／申请旁听／忘记口令都返回 closed）
    closed: ['平台暂停开放，学生暂时不能登录。恢复开放时老师会通知大家。'],
  };
  const commonError = (status) => {
    const [text, focus] = COMMON_ERRORS[status] || ['没有成功，请再试一次。'];
    showError(text, focus ? field(focus) : null);
  };

  // ---------- 申请加入本班（学号确实不在点名册上） ----------
  const applyButton = applyBox.querySelector('[data-join-apply-send]');
  applyButton.addEventListener('click', async () => {
    const request = readForm(false);
    if (!request) return;
    applyButton.disabled = true;
    try {
      await backend.ensureAnonymous();
      let result = await backend.rpc('ck_join_apply', { p_code: request.code, p_name: request.name, p_sid: request.sid, p_class: request.className });
      if (Array.isArray(result)) result = result[0];
      const status = (result && result.status) || '';
      if (status === 'pending') {
        applyBox.hidden = true;
        showError('');
        startWaiting(request);
      } else if (status === 'listed') {
        applyBox.hidden = true;
        showError('这个学号在本班点名册上，不用申请：核对姓名后直接点“登录”。', field('name'));
      } else if (status === 'audit') {
        applyBox.hidden = true;
        showError('老师已经允许你旁听：直接点“登录”即可（第一次登录要设 4 位口令）。');
      } else {
        commonError(status);
      }
    } catch (problem) {
      console.error(problem);
      showError('申请没有发出去，请检查网络后再试一次。');
    } finally {
      applyButton.disabled = false;
    }
  });

  // ---------- 忘记口令：向老师申请重设，同意后由这台设备设新口令 ----------
  let forgotTimer = 0;
  let forgotUntil = 0;
  function stopForgotWatch() {
    clearTimeout(forgotTimer);
    forgotTimer = 0;
    forgotUntil = 0;
  }
  // 每 10 秒查一次老师同意了没有（不带口令登录：同意前后台回答 need_pin，同意后回答 set_pin），最多等 20 分钟
  function watchForgot(request) {
    if (!forgotUntil) forgotUntil = Date.now() + 20 * 60000;
    clearTimeout(forgotTimer);
    if (Date.now() > forgotUntil) { stopForgotWatch(); return; }
    forgotTimer = setTimeout(() => attempt({ ...request, pin: null, newPin: null }, 'forgot'), 10000);
  }
  const forgotButton = forgotBox.querySelector('[data-pin-forgot]');
  forgotButton.addEventListener('click', async () => {
    const request = readForm(false);
    if (!request) return;
    forgotButton.disabled = true;
    try {
      await backend.ensureAnonymous();
      let result = await backend.rpc('ck_pin_forgot', { p_code: request.code, p_name: request.name, p_sid: request.sid });
      if (Array.isArray(result)) result = result[0];
      const status = (result && result.status) || '';
      if (status === 'pending') {
        showError('');
        forgotState.textContent = '已向老师申请重设口令。老师在工作台同意后，本页会提示你在这台设备上设新口令（请不要关闭本页；也可以告诉老师一声）。';
        watchForgot(request);
      } else if (status === 'no_pin' || status === 'no_need') {
        forgotState.textContent = '';
        showError(status === 'no_pin' ? '这个学号现在不用输旧口令：直接点“登录”，设置新口令。' : '这台设备登录过这个学号，不用口令：直接点“登录”。');
        setPinMode('');
        clearPins();
      } else if (status === 'not_listed') {
        showError('本班点名册上没有这个学号：请核对姓名和学号。', field('sid'));
      } else {
        commonError(status);
      }
    } catch (problem) {
      console.error(problem);
      showError('申请没有发出去，请检查网络后再试一次。');
    } finally {
      forgotButton.disabled = false;
    }
  });

  // ---------- 登录加载页（2026-11-06 用户：“学生登录课程的时候设置一个加载页面，可以让他们看到登录情况”） ----------
  //   点“登录”后整屏显示四步：连接课堂后台 → 核对课堂码、点名册和个人口令 → 记录本次登录 → 打开本周课堂，每步转圈、完成打勾、标出用时；
  //   核对通过后显示登录结果（姓名、学号、班级、课堂、旁听），稍停一下再打开本周课堂。要设口令、输口令、核对没通过等情况收起加载页，
  //   回到表单显示原来的提示；网络慢时提示“仍在核对，请不要重复点登录”
  const loader = (() => {
    const style = document.createElement('style');
    style.textContent = `
    .jl-load { position: fixed; inset: 0; z-index: 2147483000; display: grid; place-items: center; padding: 16px; background: rgba(244,239,230,.92);
      -webkit-backdrop-filter: blur(4px); backdrop-filter: blur(4px); font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif; animation: jl-in .2s ease-out; }
    .jl-load[hidden] { display: none; }
    @keyframes jl-in { from { opacity: 0; } }
    .jl-card { box-sizing: border-box; width: min(440px, 100%); max-height: calc(100dvh - 32px); overflow-y: auto; padding: 22px 22px 18px; border-radius: 18px;
      background: #fffdf8; border: 1px solid rgba(70,51,34,.14); box-shadow: 0 24px 60px rgba(32,28,24,.18); color: #201c18; }
    .jl-card h2 { display: flex; align-items: center; gap: 10px; margin: 0 0 14px; font-size: 20px; letter-spacing: .04em; }
    .jl-ring { flex: 0 0 auto; width: 22px; height: 22px; border-radius: 50%; border: 3px solid rgba(35,101,95,.2); border-top-color: #23655f; animation: jl-spin .8s linear infinite; }
    .jl-card.is-ok .jl-ring { animation: none; border-color: #23655f; background: #23655f; position: relative; }
    .jl-card.is-ok .jl-ring::after { content: '✓'; position: absolute; inset: 0; display: grid; place-items: center; color: #fff; font-size: 13px; font-weight: 900; }
    @keyframes jl-spin { to { transform: rotate(360deg); } }
    .jl-steps { margin: 0; padding: 0; list-style: none; display: grid; gap: 10px; }
    .jl-steps li { display: grid; grid-template-columns: 24px minmax(0, 1fr) auto; align-items: center; gap: 10px; color: #8a7f74; font-size: 15px; line-height: 1.45; }
    .jl-steps li i { position: relative; display: grid; place-items: center; width: 22px; height: 22px; border-radius: 50%; border: 2px solid #d6cdbd; box-sizing: border-box; font-style: normal; font-size: 12px; font-weight: 900; }
    .jl-steps li.is-now { color: #201c18; font-weight: 700; }
    .jl-steps li.is-now i { border-color: rgba(35,101,95,.25); border-top-color: #23655f; animation: jl-spin .8s linear infinite; }
    .jl-steps li.is-done { color: #23655f; }
    .jl-steps li.is-done i { border-color: #23655f; background: #23655f; color: #fff; }
    .jl-steps li.is-done i::after { content: '✓'; }
    .jl-steps li.is-skip i::after { content: '–'; }
    .jl-steps li em { font-style: normal; font-size: 12.5px; color: #8a7f74; font-variant-numeric: tabular-nums; }
    .jl-steps li small { display: block; font-weight: 400; font-size: 12.5px; color: #6d6259; }
    .jl-who { margin: 16px 0 0; padding: 12px 14px; border-radius: 12px; background: #eef6f3; border: 1px solid rgba(35,101,95,.25); color: #1f4f49; font-size: 14.5px; line-height: 1.7; }
    .jl-who[hidden] { display: none; }
    .jl-who b { font-size: 16px; color: #173f39; }
    .jl-who span { display: block; }
    .jl-who .is-audit { display: inline-block; margin-left: 6px; padding: 0 8px; border-radius: 999px; background: #f1ece4; color: #5b5047; font-size: 12.5px; font-weight: 800; }
    .jl-tip { margin: 14px 0 0; color: #6d6259; font-size: 13px; line-height: 1.6; }
    .jl-tip.is-slow { color: #a4492d; font-weight: 700; }
    @media (prefers-reduced-motion: reduce) { .jl-load, .jl-ring, .jl-steps li.is-now i { animation: none; } }`;
    document.head.appendChild(style);
    const box = document.createElement('div');
    box.className = 'jl-load';
    box.hidden = true;
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', '登录情况');
    box.innerHTML = `<div class="jl-card" aria-live="polite">
        <h2><span class="jl-ring" aria-hidden="true"></span><span data-jl-title>正在登录</span></h2>
        <ol class="jl-steps">
          <li data-jl-step="net"><i aria-hidden="true"></i><span>连接课堂后台</span><em></em></li>
          <li data-jl-step="check"><i aria-hidden="true"></i><span>核对课堂码、点名册和个人口令</span><em></em></li>
          <li data-jl-step="record"><i aria-hidden="true"></i><span>记录本次登录</span><em></em></li>
          <li data-jl-step="open"><i aria-hidden="true"></i><span>打开本周课堂</span><em></em></li>
        </ol>
        <div class="jl-who" data-jl-who hidden></div>
        <p class="jl-tip" data-jl-tip>正在登录，请稍候；网络慢时可能要等几秒，请不要重复点“登录”。</p>
      </div>`;
    document.body.appendChild(box);
    let started = 0;
    let slowTimer = 0;
    const step = (key) => box.querySelector(`[data-jl-step="${key}"]`);
    const secs = () => `${((Date.now() - started) / 1000).toFixed(1)} 秒`;
    return {
      open() {
        started = Date.now();
        box.querySelector('.jl-card').classList.remove('is-ok');
        box.querySelector('[data-jl-title]').textContent = '正在登录';
        box.querySelectorAll('[data-jl-step]').forEach((li) => { li.className = ''; li.querySelector('em').textContent = ''; const note = li.querySelector('small'); if (note) note.remove(); });
        box.querySelector('[data-jl-who]').hidden = true;
        const tip = box.querySelector('[data-jl-tip]');
        tip.className = 'jl-tip';
        tip.textContent = '正在登录，请稍候；网络慢时可能要等几秒，请不要重复点“登录”。';
        clearTimeout(slowTimer);
        slowTimer = setTimeout(() => { tip.className = 'jl-tip is-slow'; tip.textContent = '网络有点慢，仍在核对……请不要关闭页面，也不要重复点“登录”。'; }, 6000);
        box.hidden = false;
        this.now('net');
      },
      now(key) { const li = step(key); if (li) li.className = 'is-now'; },
      done(key, note, skip) {
        const li = step(key);
        if (!li) return;
        li.className = skip ? 'is-done is-skip' : 'is-done';
        li.querySelector('em').textContent = secs();
        if (note) { const small = document.createElement('small'); small.textContent = note; li.querySelector('span').appendChild(small); }
      },
      success(room, request, view) {
        clearTimeout(slowTimer);
        box.querySelector('.jl-card').classList.add('is-ok');
        const makeup = !view && Boolean(room.makeup);   // 请假补做（2026-11-19）
        box.querySelector('[data-jl-title]').textContent = view ? '核对通过：历史课堂（只能查看）' : makeup ? '登录成功：请假补做' : '登录成功';
        const who = box.querySelector('[data-jl-who]');
        const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
        who.innerHTML = `<b>${esc(room.name || request.name)}</b>（${esc(room.sid || request.sid)}）${room.audit ? '<span class="is-audit">旁听</span>' : ''}
          <span>班级：${esc(request.className)}${request.groupName ? ` · ${esc(request.groupName)}` : ''}</span>
          <span>课堂：${esc(room.room_name || '')}</span>`;
        who.hidden = false;
        const tip = box.querySelector('[data-jl-tip]');
        tip.className = 'jl-tip';
        tip.textContent = view ? '这一课不是本周课堂：可以查看、写备注，不能递交，也不计修为。正在打开……'
          : makeup ? '这次课你请过假：可以补交这次课的题目，照常计修为（弹幕、投票、小游戏等课堂活动不能补）。正在打开……'
          : '正在打开本周课堂，打开后就可以作答、发弹幕了。';
      },
      close() { clearTimeout(slowTimer); box.hidden = true; },
    };
  })();

  // ---------- 登录 ----------
  // quiet：true＝等老师允许加入时的自动重试；'forgot'＝等老师同意重设口令时的自动查询
  async function attempt(request, quiet) {
    if (!quiet) {
      button.disabled = true;
      button.textContent = '正在核对……';
      loader.open();
    }
    let leaving = false;
    try {
      await backend.ensureAnonymous();
      if (!quiet) { loader.done('net'); loader.now('check'); }
      const joinArgs = {
        p_code: request.code, p_name: request.name, p_sid: request.sid, p_class: request.className, p_group: request.groupName || null,
        p_pin: request.pin, p_new_pin: request.newPin,
      };
      let result;
      // 2026-11-29 多带运行环境 p_env；后台还是旧版（不认 p_env，或者连 p_auto、p_ua 也不认）时少带几个参数再登一次
      const tries = [{ ...joinArgs, p_auto: automated(), p_ua: uaKind(), p_env: envInfo() }, { ...joinArgs, p_auto: automated(), p_ua: uaKind() }, joinArgs];
      for (let i = 0; i < tries.length; i += 1) {
        try {
          result = await backend.rpc('ck_join', tries[i]);
          break;
        } catch (problem) {
          if (i === tries.length - 1 || !/PGRST202|42883|Could not find the function|does not exist|未知的后台函数/.test(String((problem && problem.message) || problem))) throw problem;
        }
      }
      if (Array.isArray(result)) result = result[0];
      const status = (result && result.status) || 'bad_code';
      if (quiet === 'forgot') {
        if (status === 'need_pin' && result.forgot === 'pending') { watchForgot(request); return; }
        stopForgotWatch();
        if (status === 'set_pin') {
          forgotState.textContent = '';
          setPinMode('set', 'reset');
          showError('');
          field('new_pin').focus();
        } else if (status === 'need_pin' && result.forgot === 'rejected') {
          forgotState.textContent = '老师没有同意这次重设口令的申请。如果确实是你本人，请当面找老师。';
        }
        return;
      }
      if (status !== 'pending') stopWaiting();
      if (status !== 'not_listed') applyBox.hidden = true;
      if (!quiet && status !== 'ok' && status !== 'view') loader.close();   // 要设口令、输口令、核对没通过：回到表单看提示
      switch (status) {
        case 'ok':
          leaving = true;
          loader.done('check', result.audit ? '你在本课堂是旁听' : result.makeup ? '这次课你请过假' : '');
          loader.done('record', result.makeup ? '请假补做：记下登录，可以补交这次课的题目' : '');
          loader.now('open');
          loader.success(result, request, false);
          setTimeout(() => enter(request, result), 900);   // 停一下，让学生看清登录结果
          return;
        case 'view':
          leaving = true;
          loader.done('check', '');
          loader.done('record', '历史课堂只查看，不记录登录', true);
          loader.now('open');
          loader.success(result, request, true);
          setTimeout(() => enterView(result), 900);
          return;
        case 'pending':
          showError('');
          startWaiting(request);
          return;
        case 'bad_code':
        case 'invalid':
        case 'no_roster':
        case 'bad_name':
          commonError(status);
          return;
        // 学号不在点名册上：多半是填错了，提示核对；确实不在名单上的同学可以点“申请加入本班”
        case 'not_listed':
          showError('本班点名册上没有这个学号：请核对姓名和学号后重新登录。', field('sid'));
          applyBox.querySelector('[data-join-apply-note]').textContent = result.rejected
            ? '老师上次没有允许这个学号旁听。如果你确实不在本班名单上（如跨班旁听、自学），可以再次'
            : '如果你确实不在本班名单上（如跨班旁听、自学），可以';
          applyBox.hidden = false;
          return;
        case 'set_pin':
          setPinMode('set');
          showError('');
          field('new_pin').focus();
          return;
        case 'reset_other':
          setPinMode('need');
          clearPins();
          showError('老师已同意重设这个学号的口令，但只有提出申请的那台手机或电脑能设新口令。请用那台设备登录；那台设备不在身边的话，可以在这台设备上点“忘记口令”重新申请。');
          return;
        case 'weak_pin':
          setPinMode('set');
          clearPins();
          showError('这个口令太容易被猜到（如 0000、1234、学号后四位），请换一个。', field('new_pin'));
          return;
        case 'need_pin':
          setPinMode('need');
          showError(request.newPin ? '刚刚有人先为这个学号设置了口令：如果不是你本人，请马上告诉老师。' : '');
          if (result.forgot === 'pending') { forgotState.textContent = '你已申请重设口令，正在等老师同意（同意后本页会提示设新口令）。'; watchForgot(request); }
          field('pin').focus();
          return;
        case 'bad_pin':
          setPinMode('need');
          clearPins();
          showError(`口令不对，还可以再试 ${result.left} 次（连续输错 10 次会被锁定，而且一次比一次久）。忘记口令可以点下面的“忘记口令”向老师申请重设。`, field('pin'));
          return;
        case 'locked':
          setPinMode('need');
          clearPins();
          showError(result.teacher
            ? '这个学号多次输错口令，已被锁定：请找老师在工作台解锁。'
            : `这个学号的口令输错次数过多，已暂时锁定，${result.until ? `${hhmm(result.until)} 以后` : '稍后'}再试（再锁定会更久）；也可以请老师在工作台解锁。`);
          return;
        case 'too_many':
        case 'closed':
          commonError(status);
          return;
        // 2026-11-27 阶段 344：自动控制的浏览器、新设备上限
        case 'bot':
          showError('检测到这个浏览器正被程序自动控制（AI 代理、自动化工具等），不能登录。请本人用自己的手机或电脑浏览器登录。');
          return;
        case 'device_pending':
          setPinMode('need');
          clearPins();
          showError(result.reason === 'server'
            ? '这个浏览器像是在云端服务器上运行的（比如交给 AI 代为操作的网页代理），不能直接登录。请本人用自己的手机或电脑登录；如果你确实是在自己的设备上，请告诉老师，老师在工作台“登录安全”里允许以后，在本页再点一次登录即可。'
            : '这个学号 7 天内已经在 5 台以上的新设备上登录过，这台新设备要等老师在工作台“登录安全”里允许以后才能登录。请优先用自己常用的手机或电脑登录；老师允许以后，在本页再点一次登录即可。');
          return;
        case 'device_rejected':
          setPinMode('need');
          clearPins();
          showError('老师没有允许这台设备登录这个学号。请用自己常用的手机或电脑登录；如有疑问，请当面找老师。');
          return;
        default:
          showError('登录没有成功，请再试一次。');
      }
    } catch (problem) {
      console.error(problem);
      if (!quiet) loader.close();
      if (quiet === 'forgot') { watchForgot(request); return; }   // 等老师同意时偶尔断网：继续等
      if (quiet) { startWaiting(request); return; }   // 等待中偶尔断网：继续等
      stopWaiting();
      showError(window.ClassLive.isClosedError(problem)
        ? '这个课堂刚刚停止开放，请核对老师公布的最新课堂码。'
        : '登录没有成功，请检查网络后再试一次。');
    } finally {
      if (!leaving && !quiet) {
        button.disabled = false;
        button.textContent = SUBMIT_TEXT;
      }
    }
  }

  function enter(request, room) {
    // 当天已记过登录：章节页不再重复记（章节页每天第一次打开会自动补记，见 live-student）
    try { localStorage.setItem(`classlive-checkin:${room.classroom}`, JSON.stringify(window.ClassLive.today())); } catch (error) { /* 忽略 */ }
    // 姓名、学号按点名册上的写法保存，之后递交作答、发弹幕都用它
    const identity = {
      code: request.code, name: room.name || request.name, sid: room.sid || request.sid, class_name: request.className, group_name: request.groupName,
      agreed: true, course: room.course, chapter: room.chapter, case_no: room.case_no || null, classroom: room.classroom, classroom_name: room.room_name, joined_at: Date.now(),
      audit: Boolean(room.audit),   // 旁听（2026-11-05）：点名册外、老师允许旁听的同学
      makeup: Boolean(room.makeup),   // 请假补做（2026-11-19）：请假那次课的课堂已停止，凭请假补交这次课的题目
    };
    // 请假补做只记在这一章，不顶替本机“最近一次登录”的本周课堂（本周课堂照常递交、请假也照常按本周课堂认人）
    if (!identity.makeup) save(identity);
    // 每个章节（案例）也各记一份：一个班同时开放几个课堂时，章节页用自己的那份（见 live-student.js）
    try { localStorage.setItem(`${STORE}:${room.course}:${room.chapter}`, JSON.stringify(identity)); } catch (error) { /* 忽略 */ }
    if (identity.makeup) {
      try { localStorage.removeItem(`classlive-view:${room.course}:${room.chapter}`); } catch (error) { /* 忽略 */ }
    } else rememberId(identity);
    clearPins();
    button.disabled = true;
    button.textContent = '正在进入课堂……';
    location.href = `/${room.course}/cases/${room.chapter}.html` + (room.pwd_hash ? `#staticrypt_pwd=${room.pwd_hash}&remember_me` : '');
  }

  // 历史课堂（停止的、提前发布还没开课的，2026-10-23）：后台核对过点名册和口令，只给查看本章的钥匙，不记登录。
  // 不改本机保存的课堂身份（本周课堂照常递交），记下“用历史课堂码进来的”，章节页面板据此说明只能查看
  function enterView(room) {
    try { localStorage.setItem(`classlive-view:${room.course}:${room.chapter}`, JSON.stringify({ room: room.room_name || '', case_no: room.case_no || null, at: Date.now(),
      classroom: Number(room.classroom) || null })); } catch (error) { /* 忽略 */ }   // classroom（2026-11-21）：只查看时章节页、复习资料页按这个课堂报在线
    clearPins();
    button.disabled = true;
    button.textContent = '正在打开（只能查看）……';
    location.href = `/${room.course}/cases/${room.chapter}.html` + (room.pwd_hash ? `#staticrypt_pwd=${room.pwd_hash}&remember_me` : '');
  }

  // 打开课堂后按“返回”回到首页（浏览器从缓存恢复本页）：收起加载页、恢复按钮
  window.addEventListener('pageshow', (event) => {
    if (!event.persisted) return;
    loader.close();
    button.disabled = false;
    button.textContent = SUBMIT_TEXT;
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const request = readForm(true);
    if (!request) return;
    showError('');
    stopWaiting();
    stopForgotWatch();
    await attempt(request, false);
  });
})();
