/* 学生登录（首页）。
 * 2026-12-09 阶段 377 起不要课堂码（老师：“学生登录页不需要课程码了，按照学号、姓名和之前设置的密码登录就行。学生登录后再增加一个‘我的课堂’的页面”；
 *   “……还是加入‘班级启用码’吧。这学期的班级不用输了，以后新建的班级有让学生输入班级启用码的环节”）：
 *   填姓名、学号 → 后台 ck_login 按点名册自动找出名下的班级，核对这台设备或 4 位个人口令 → 打开“我的课堂”（live-hub.js，同在首页，不新增页面）。
 *   · 第一次登录设口令；用过的手机、电脑不用再输，换设备要输（名下各班的口令哪个都认）；连续输错 10 次锁定（15 分钟→1 小时→须老师解锁）；
 *   · 登录和口令是“这位同学”的，不看班级启用没启用；新建的班级（没有课堂码）要在“我的课堂”里输一次老师在课上公布的班级启用码，登录表单上没有这一栏
 *     （老师：“班级启用码在同学第一次登录的时候输完口令后再输入班级启用码……没有输入班级启用码的班级，就显示未启用，要输入后才能启用。”）；
 *   · 忘记口令：点“忘记口令”向老师申请（ck_login_forgot，不用课堂码），老师同意后由这台设备设新口令（本页每 10 秒查一次）；
 *   · 自动控制的浏览器、服务器上的浏览器、7 天内新设备满 5 台，照旧由后台挡下或等老师允许。
 *   · 登录本身不算签到；在“我的课堂”里点进开着的课堂（ck_enter）才记这次课的登录。
 * 直达：新班级的学生入口 /?room=课堂编号（工作台“学生入口”的链接、二维码）——登录以后（或这台设备已登录）班级已启用就直接进那个课堂，没启用停在“我的课堂”提示先输启用码；
 *   老班级的加入链接 ?join=课堂码 照旧：登录通过后用旧的 ck_join 进那个课堂。
 * 申请旁听（不在点名册上）：下面收起的一栏只有一个框“老师给的班级启用码或课堂码”——6 位的按班级启用码（ck_audit_apply，新班级），
 *   8 位的按课堂码（ck_join_apply，老班级）；老师允许后本页自动接着登录。后台还没有 ck_login（新语句还没执行）时，整页退回原来的课堂码登录。
 * 章节页各自加密：ck_enter／ck_join 只在核对通过后返回该章节的解密值，页面凭它自动打开（并记住 30 天）。
 * 需要页面先加载 live-core.js，并设置 window.CLASS_LIVE_CONFIG；“我的课堂”由 live-hub.js 画（window.ClassHub）。
 */
(function () {
  'use strict';
  const root = document.querySelector('[data-join-root]') || document.querySelector('.join');
  const form = document.querySelector('[data-join-form]');
  if (!form) return;
  const config = window.CLASS_LIVE_CONFIG || { provider: 'off' };
  const field = (name) => form.elements[name];
  const $ = (selector, scope = form) => scope.querySelector(selector);
  const errorBox = $('[data-join-error]');
  const button = form.querySelector('[type=submit]');
  const pinBox = $('[data-pin-box]');
  const classCodeBox = $('[data-class-code-box]');
  const waitBox = $('[data-join-wait]');
  const applyFold = $('[data-apply-fold]');
  const applyState = $('[data-join-apply-state]');
  const legacyBox = $('[data-legacy-box]');
  const forgotBox = $('[data-pin-forgot-box]');
  const forgotState = $('[data-pin-forgot-state]');
  const checking = document.querySelector('[data-join-checking]');
  const STORE = 'classlive-student';          // 最近一次进入的课堂身份（章节页认它）
  const ME_STORE = 'classlive-hub-me';        // 最近一次登录的姓名、学号（只用来预填表单、选“我的课堂”里显示哪一位）
  const SUBMIT_TEXT = '进入课程';
  const load = (key) => { try { return JSON.parse(localStorage.getItem(key || STORE) || 'null') || {}; } catch (error) { return {}; } };
  const save = (value, key) => { try { localStorage.setItem(key || STORE, JSON.stringify(value)); } catch (error) { /* 无痕模式等情况下忽略 */ } };
  // 请假用：每门课最近一次进入的身份（STORE 只记最后一次，两门课都上的同学会互相覆盖）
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
  // 防 AI 代登（2026-11-27 阶段 344）：automated()＝浏览器正被程序控制，后台记下来、不让登录；uaKind()＝浏览器类型（不含版本号），后台记在设备上
  const automated = () => { try { return navigator.webdriver === true || /HeadlessChrome|PhantomJS/i.test(navigator.userAgent || ''); } catch (error) { return false; } };
  const uaKind = () => {
    const ua = String(navigator.userAgent || '');
    const app = /MicroMessenger/i.test(ua) ? '微信' : /\bQQ\//i.test(ua) ? 'QQ' : /DingTalk/i.test(ua) ? '钉钉' : /Edg\//.test(ua) ? 'Edge'
      : /HeadlessChrome/.test(ua) ? '无界面浏览器' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : '浏览器';
    const os = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? 'iPad' : /Android/.test(ua) ? 'Android'
      : /Windows/.test(ua) ? 'Windows' : /Mac OS X|Macintosh/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : '其他';
    return `${app}·${os}`;
  };
  // 运行环境（2026-11-29 阶段 348）：触屏点数、显卡（WebGL 渲染器名）、时区；后台据此认出云端服务器上的浏览器，等老师允许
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
  const hhmm = (value) => new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', hour: '2-digit', minute: '2-digit' }).format(new Date(value));
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const missingFn = (problem) => /PGRST202|42883|Could not find the function|does not exist|未知的后台函数/.test(String((problem && problem.message) || problem));

  let backend = null;
  try { backend = window.ClassLive && window.ClassLive.create(config); } catch (error) { console.warn('[课堂后台]', error.message); }
  if (!backend) {
    showError('课堂后台尚未开通，暂时无法登录。请联系任课教师。');
    button.disabled = true;
    return;
  }
  const normalize = window.ClassLive.normalizeCode;

  // 预填：姓名、学号沿用这台设备上次登录时填的（口令从不保存）；加入链接 ?join=课堂码（工作台的“复制加入链接”、二维码）记下来，登录通过后直达
  const params = new URLSearchParams(location.search);
  const directCode = normalize(params.get('join') || params.get('code') || '').replace(/[^A-Z0-9]/g, '');
  const rawClassCode = normalize(params.get('cc') || params.get('class_code') || '').replace(/[^A-Z0-9]/g, '');
  let directClassCode = /^[A-Z0-9]{6}$/.test(rawClassCode) ? rawClassCode : '';
  const closedRedirect = params.get('closed') === '1';
  if (closedRedirect) {
    try {
      const url = new URL(location.href);
      if (url.searchParams.has('closed')) { url.searchParams.delete('closed'); history.replaceState(history.state, '', url.pathname + url.search + url.hash); }
    } catch (error) { /* 忽略 */ }
  }
  const dropClassCodeParam = () => {
    directClassCode = '';
    try {
      const url = new URL(location.href);
      let dirty = false;
      ['cc', 'class_code'].forEach((k) => { if (url.searchParams.has(k)) { url.searchParams.delete(k); dirty = true; } });
      if (dirty) history.replaceState(history.state, '', url.pathname + url.search + url.hash);
    } catch (error) { /* 忽略 */ }
  };
  // 新班级的学生入口 /?room=课堂编号：用过一次就从地址里去掉（从课堂按“返回”回到首页时不会又自动进去）
  let directRoom = /^\d{1,15}$/.test(params.get('room') || '') ? Number(params.get('room')) : 0;
  const dropRoomParam = () => {
    directRoom = 0;
    try {
      const url = new URL(location.href);
      if (url.searchParams.has('room')) { url.searchParams.delete('room'); history.replaceState(history.state, '', url.pathname + url.search + url.hash); }
    } catch (error) { /* 忽略 */ }
  };
  const prefill = () => {
    const me = load(ME_STORE);
    const last = load();
    // 网慢时学生可能在脚本载完以前就打好了姓名、学号：已经有字的不动（2026-12-17 阶段 399，原来会被清空）
    if (!field('name').value) field('name').value = me.name || last.name || '';
    if (!field('sid').value) field('sid').value = me.sid || last.sid || '';
  };
  // 公用电脑超时（live-idle.js）：先退出、再画页面——不预填上一位同学的姓名学号
  const IDLE = window.ClassIdle || null;
  const idleExpired = Boolean(IDLE && IDLE.expired);
  if (!idleExpired) prefill();
  // “这是我自己的手机或电脑，保持登录”：默认按设备（手机、平板勾，电脑不勾）；说明里的分钟数跟着 live-idle.js
  const keepBox = field('keep');
  if (keepBox) keepBox.checked = IDLE ? IDLE.deviceKeep() : true;
  if (IDLE) form.querySelectorAll('[data-keep-min]').forEach((el) => { el.textContent = String(IDLE.idleMinutes); });
  // 登录成功（免码登录，或老班级第一次走课堂码）：记下勾没勾，公用模式开始计时
  const markKeep = () => { if (IDLE) { IDLE.setKeep(keepBox ? keepBox.checked : true); IDLE.start(); } };
  if (directCode || directRoom || directClassCode) {
    if (directCode) field('apply_code').value = directCode;
    else if (directClassCode) field('apply_code').value = directClassCode;
    if (directClassCode && field('class_code') && !field('class_code').value) field('class_code').value = directClassCode;
    const note = $('[data-join-direct]');
    note.hidden = false;
    note.textContent = directClassCode && !directCode && !directRoom
      ? `已填入老师分享的班级码（${directClassCode}）：填写姓名和学号点“进入课程”即可加入班级。`
      : '你是从老师发的课堂链接进来的：登录以后直接进入这个课堂。';
  }
  const browserTip = $('[data-join-browser]');
  if (browserTip && /MicroMessenger|QQ\/|Weibo/i.test(navigator.userAgent || '')) {
    browserTip.classList.add('is-wechat');
    const btTitle = browserTip.querySelector('[data-join-browser-title]');
    const btBody = browserTip.querySelector('[data-join-browser-body]');
    if (btTitle) btTitle.textContent = '检测到正在微信／应用内置浏览器中打开';
    if (btBody) btBody.textContent = '登录记录以及记的笔记、个人备注、考试计划等本地数据，在微信自带浏览器中第二次登录时缓存容易被清空（且可能被判为新设备）。建议点右上角“···”选择“在浏览器打开”（尽量使用 Chrome、Edge 或系统自带浏览器）。';
    const subEl = form.querySelector('.join-sub');
    if (subEl && subEl.parentNode === form) subEl.insertAdjacentElement('afterend', browserTip);
  }
  const directNote = (text) => { const note = $('[data-join-direct]'); note.hidden = !text; note.textContent = text || ''; };

  // 后台还没有免课堂码登录（ck_login）：退回原来的课堂码登录——表单里出现“课堂码”“班级”两栏
  let legacy = false;
  const legacyNote = legacyBox.querySelector('p');
  const LEGACY_TEXT = legacyNote.textContent;
  const classLabel = field('legacy_class').closest('label');
  function setLegacy(on) {
    legacy = Boolean(on);
    legacyBox.hidden = !legacy;
    legacyNote.textContent = LEGACY_TEXT;
    legacyBox.classList.remove('is-code-first');
    if (classLabel) classLabel.hidden = false;
    if (legacy && !field('legacy_code').value) field('legacy_code').value = directCode || '';
  }
  // 老班级里还没设过口令的同学（后台 ck_login 返回 need_code）：第一次设口令仍要课堂码，这一次改走 ck_join（复用上面“课堂码”那一栏，班级不用填）；
  // 设好以后这台设备记住了，以后用姓名、学号、口令登录（2026-12-09 协调人采纳的安全建议）
  let codeFirst = false;
  function setCodeFirst(on) {
    codeFirst = Boolean(on);
    if (legacy) return;
    legacyBox.hidden = !codeFirst;
    legacyNote.textContent = codeFirst ? '你还没设过密码：第一次登录请填老师发的课堂码，只这一次；以后用姓名、学号、密码登录。' : LEGACY_TEXT;
    legacyBox.classList.toggle('is-code-first', codeFirst);
    if (classLabel) classLabel.hidden = codeFirst;
    if (codeFirst && !field('legacy_code').value) field('legacy_code').value = directCode || '';
  }
  field('legacy_code').addEventListener('input', () => { const input = field('legacy_code'); input.value = input.value.toUpperCase(); });
  field('apply_code').addEventListener('input', () => { const input = field('apply_code'); input.value = input.value.toUpperCase(); });
  if (field('class_code')) {
    field('class_code').addEventListener('input', () => {
      const input = field('class_code');
      input.value = input.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
    });
  }

  // 请假（live-leave.js）：首页也能请假，不必先进课堂。凭这台设备进过的课堂核对是本人（登录以后“我的课堂”里另有“请假”）
  const leaveBox = $('[data-join-leave]');
  if (leaveBox && window.ClassLeave) {
    leaveBox.hidden = false;
    leaveBox.querySelector('[data-join-leave-open]').addEventListener('click', () => {
      const ids = Object.values(loadIds()).filter((item) => item && item.classroom && item.sid)
        .sort((a, b) => (b.joined_at || 0) - (a.joined_at || 0));
      const tip = leaveBox.querySelector('[data-join-leave-tip]');
      if (!ids.length) {
        tip.textContent = '这台设备还没有进过课堂，没法核对是你本人。请先登录，在“我的课堂”里点“请假”；或者用上课时进过课堂的手机或电脑请假，都没有的话请直接联系老师。';
        tip.classList.add('is-warn');
        return;
      }
      window.ClassLeave.open(ids.length === 1 ? { backend, identity: ids[0] } : { backend, identities: ids });
    });
  }

  // ---------- 个人口令与新学期班级码 ----------
  // mode：'' 不需要 / 'set' 第一次设口令 / 'class_set' 新设备输班级码并重设新密码 / 'need' 换设备输口令
  let pinMode = '';
  const PIN_TEXT = {
    set: ['第一次登录：请设置 4 位数字个人密码', '以后在这台设备上不用再输；换手机或电脑登录时要输入。不要用 0000、1234 这类或学号后四位，也不要告诉别人。忘记了可以在登录时点“忘记密码”向老师申请重设。'],
    class_set: ['加入新课程班级：请填写班级码，并设置 4 位数字新密码', '输入老师发的 6 位班级码，同时设一个新的 4 位数字密码（以前设过的旧密码无需再记；以后在这台设备上不用再输，换设备时输这个新密码）。不要用 0000、1234 或学号后四位。'],
    reset: ['老师已同意重设密码：请设置新的 4 位数字密码', '以后在这台设备上不用再输；换手机或电脑登录时输这个新密码。不要用 0000、1234 这类或学号后四位，也不要告诉别人。'],
    need: ['这个学号在别的设备上登录过：请输入你的 4 位个人密码', '名下几个班的密码不一样的话，输哪个都行；输对后这台设备以后不用再输。忘记密码可以点下面的“忘记密码”向老师申请重设。'],
  };
  function setPinMode(mode, text) {
    pinMode = mode;
    pinBox.hidden = !mode;
    if (!mode) {
      if (classCodeBox) classCodeBox.hidden = true;
      return;
    }
    const words = PIN_TEXT[text || mode];
    $('[data-pin-title]').textContent = words[0];
    $('[data-pin-hint]').textContent = words[1];
    if (classCodeBox) classCodeBox.hidden = mode !== 'class_set';
    $('[data-pin-set]').hidden = mode !== 'set' && mode !== 'class_set';
    $('[data-pin-need]').hidden = mode !== 'need';
    forgotBox.hidden = mode !== 'need';
  }
  const clearPins = () => ['pin', 'new_pin', 'new_pin2'].forEach((name) => { field(name).value = ''; });
  ['pin', 'new_pin', 'new_pin2'].forEach((name) => field(name).addEventListener('input', (event) => {
    event.target.value = event.target.value.replace(/\D/g, '').slice(0, 4);
  }));
  // 改了姓名或学号：口令要求重新判断
  ['name', 'sid', 'legacy_code'].forEach((name) => field(name).addEventListener('input', () => {
    stopWaiting();
    stopForgotWatch();
    forgotState.textContent = '';
    if (pinMode && !(codeFirst && name === 'legacy_code')) { setPinMode(''); clearPins(); }   // 第一次要课堂码时，填课堂码不收起设口令
    if (codeFirst && name !== 'legacy_code') setCodeFirst(false);
  }));

  // ---------- 等老师允许（申请旁听以后） ----------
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
      showError('老师暂时还没有处理你的旁听申请。请告诉老师，老师允许后再点“进入课程”。');
      return;
    }
    // 凭班级启用码申请的（新班级）：只查申请状态；凭课堂码申请的（老班级）：照旧用 ck_join 等
    waitTimer = setTimeout(() => (request.byJoinCode ? checkAudit(request) : attempt(request, true)), 5000);
  }
  // 新班级的旁听申请：每 5 秒查一次老师处理了没有；允许了（旁听或加进点名册）就接着登录（第一次要设口令）
  async function checkAudit(request) {
    let status = '';
    try {
      let result = await backend.rpc('ck_audit_apply', { p_join_code: request.code, p_name: request.name, p_sid: request.sid, p_check: true });
      if (Array.isArray(result)) result = result[0];
      status = (result && result.status) || '';
    } catch (problem) {
      console.warn('[申请旁听]', problem);
      startWaiting(request);
      return;
    }
    if (status === 'pending') { startWaiting(request); return; }
    stopWaiting();
    if (status === 'audit' || status === 'listed' || status === 'approved') {
      applyState.textContent = status === 'audit' ? '老师已经允许你旁听：登录以后，在“我的课堂”里输这堂课的课堂码进入。' : '老师已经把你加进点名册。';
      showError('');
      await login({ ...request, code: '', byJoinCode: false, pin: null, newPin: null }, false);
    } else if (status === 'rejected') {
      applyState.textContent = '老师没有允许这次旁听申请。如有疑问，请当面找老师。';
    } else {
      const [text] = COMMON_ERRORS[status] || ['没有查到申请的结果，请稍后再点“申请旁听”查一次。'];
      applyState.textContent = text;
    }
  }
  $('[data-wait-cancel]').addEventListener('click', () => { stopWaiting(); showError(''); });

  // ---------- 读表单（登录、申请旁听、忘记口令共用） ----------
  // what：'login' 登录（口令按需要）/ 'plain' 只要姓名学号（忘记口令）/ 'apply' 申请旁听（要班级启用码或课堂码）
  function readForm(what) {
    const name = field('name').value.trim();
    const sid = field('sid').value.trim();
    if (name.length < 2) return showError('请填写真实姓名（与点名册一致）', field('name'));
    if (!/^[A-Za-z0-9]{4,20}$/.test(sid)) return showError('学号应为 4—20 位数字或字母', field('sid'));
    const typedClassCode = field('class_code') ? normalize(field('class_code').value).replace(/[^A-Z0-9]/g, '') : '';
    const request = { code: '', name, sid, className: '', groupName: '', pin: null, newPin: null, classCode: typedClassCode || directClassCode || null, byJoinCode: false };
    if (what === 'apply') {
      // 一个框两用：班级码 6 位（新班级），课堂码 8 位（老班级：4 个字母＋4 个数字）
      const code = normalize(field('apply_code').value).replace(/[^A-Z0-9]/g, '');
      if (!/^[A-Z0-9]{6}$|^[A-Z0-9]{8}$/.test(code)) {
        if (applyState) applyState.textContent = '';
        return showError('请填写班级码（6 位）或课堂码（8 位），字母、数字都可以，不分大小写', field('apply_code'));
      }
      request.code = code;
      request.byJoinCode = code.length === 6;
    } else if (legacy || codeFirst) {
      const code = normalize(field('legacy_code').value).replace(/[^A-Z0-9]/g, '');
      if (!/^[A-Z0-9]{8}$/.test(code)) return showError('课堂码是 8 位字母和数字，请核对老师给的课堂码', field('legacy_code'));
      request.code = code;
      request.className = legacy ? field('legacy_class').value.trim() : '';
      if (legacy && !request.className) return showError('请填写班级', field('legacy_class'));
    }
    if (what !== 'login') return request;
    if (pinMode === 'class_set') {
      const ccode = field('class_code') ? normalize(field('class_code').value).replace(/[^A-Z0-9]/g, '') : '';
      if (!/^[A-Z0-9]{6}$/.test(ccode)) return showError('请填写老师发的 6 位班级码（字母或数字，不分大小写）', field('class_code'));
      const first = field('new_pin').value;
      if (!/^\d{4}$/.test(first)) return showError('密码是 4 位数字', field('new_pin'));
      if (first !== field('new_pin2').value) return showError('两次输入的密码不一样，请重新输入', field('new_pin2'));
      request.classCode = ccode;
      request.newPin = first;
    } else if (pinMode === 'set') {
      const first = field('new_pin').value;
      if (!/^\d{4}$/.test(first)) return showError('密码是 4 位数字', field('new_pin'));
      if (first !== field('new_pin2').value) return showError('两次输入的密码不一样，请重新输入', field('new_pin2'));
      request.newPin = first;
    } else if (pinMode === 'need') {
      const typed = field('pin').value;
      if (!/^\d{4}$/.test(typed)) return showError('请输入 4 位数字密码', field('pin'));
      request.pin = typed;
    }
    return request;
  }
  // 《数据使用说明》（2026-12-17 阶段 397，老师：“数据使用说明那个页面，在登录后再显示吧，学生同意了再进入我的课程页面，不同意就返回登录页面。”）：
  //   登录核对通过以后、进“我的课堂”或课堂以前显示；同意过的（这台设备记着这位同学看过哪一版）不再问；不同意＝退出登录、回到登录页。说明改了内容就把 TERMS_V 换掉，大家重新看一次
  const terms = root.querySelector('[data-join-terms]');
  const TERMS_STORE = 'classlive-terms';
  const TERMS_V = '20261226';
  const agreedBy = (sid) => { const mark = load(TERMS_STORE); return mark.v === TERMS_V && String(mark.sid || '') === String(sid || ''); };
  let answer = null;   // 正在等他选：函数；平时（只是看看）：null
  function openTerms(ask, name) {
    const hi = terms.querySelector('[data-terms-hi]');
    hi.hidden = !ask;
    hi.textContent = ask ? `${name ? `${name}同学，` : ''}登录成功。进入课程以前，请先看完下面的说明。` : '';
    terms.querySelector('[data-terms-agree]').hidden = !ask;
    terms.querySelector('[data-terms-close]').textContent = ask ? '不同意' : '关闭';
    if (typeof terms.showModal === 'function') { if (!terms.open) terms.showModal(); } else { terms.setAttribute('open', ''); terms.classList.add('is-plain'); }   // 旧浏览器没有原生弹窗
    const body = terms.querySelector('.join-terms-body');
    body.scrollTop = 0;
    try { body.focus({ preventScroll: true }); } catch (error) { /* 忽略 */ }
  }
  const closeTerms = () => { if (terms.close) terms.close(); else terms.removeAttribute('open'); };
  const settle = (yes) => { const done = answer; answer = null; closeTerms(); if (done) done(yes); };
  terms.addEventListener('cancel', (event) => { if (answer) event.preventDefault(); });   // 等他选的时候按 Esc 不算
  terms.addEventListener('close', () => { if (answer) settle(false); });
  let pressedOutside = false;   // 只是看看时：在弹窗里拖选文字、松手落在外面的不算“点空白处”
  terms.addEventListener('pointerdown', (event) => { pressedOutside = event.target === terms; });
  terms.addEventListener('click', (event) => {
    if (event.target.closest('[data-terms-agree]')) settle(true);
    else if (event.target.closest('[data-terms-close]') || (!answer && event.target === terms && pressedOutside)) settle(false);
  });
  /** 登录以后问一次。返回 true＝可以进；不同意的这里就退出登录、回到登录页，返回 false */
  async function consent(who) {
    if (agreedBy(who.sid)) return true;
    root.classList.add('is-terms');
    const yes = await new Promise((done) => { answer = done; openTerms(true, who.name); });
    root.classList.remove('is-terms');
    if (yes) { save({ sid: String(who.sid || ''), v: TERMS_V }, TERMS_STORE); return true; }
    try { await backend.rpc('ck_logout', {}); } catch (problem) { console.warn('[退出登录]', problem); }
    await signOutLocal();
    showForm({ clear: true, notice: '你没有同意《数据使用说明》，已退出登录。要进入课程，请重新登录并同意。' });
    return false;
  }
  const COMMON_ERRORS = {
    bad_code: ['课堂码或班级启用码不正确（老师换过的话，旧码就不能用了）。请核对老师给的最新的码。'],
    invalid: ['请检查姓名和学号的填写。', 'name'],
    bad_identity: ['姓名或学号和点名册对不上：请按教务点名册上的写法填写姓名和学号，再登录一次。确实不在点名册上（跨班旁听、自学）的同学，点下面的“申请旁听”。', 'sid'],
    no_roster: ['老师还没有上传这个班的点名册，暂时不能登录。请告诉老师。'],
    bad_name: ['姓名与点名册上的不一致：请填写点名册上的姓名，并再核对一遍学号。', 'name'],
    too_many: ['尝试次数过多，请 10 分钟后再试。'],
    // 2026-12-02 学生暂停登录（课程开关关着时，登录、申请旁听、忘记口令都返回 closed）
    closed: ['平台暂停开放，学生暂时不能登录。恢复开放时老师会通知大家。'],
  };
  const commonError = (status) => {
    const [text, focus] = COMMON_ERRORS[status] || ['没有成功，请再试一次。'];
    showError(text, focus ? field(focus) : null);
  };

  // ---------- 申请旁听（学号确实不在点名册上；要老师给的班级启用码或课堂码） ----------
  const applyButton = $('[data-join-apply-send]');
  applyButton.addEventListener('click', async () => {
    const request = readForm('apply');
    if (!request) return;
    applyButton.disabled = true;
    applyState.textContent = '';
    stopWaiting();
    try {
      await backend.ensureAnonymous();
      let result = request.byJoinCode
        ? await backend.rpc('ck_audit_apply', { p_join_code: request.code, p_name: request.name, p_sid: request.sid, p_check: false })
        : await backend.rpc('ck_join_apply', { p_code: request.code, p_name: request.name, p_sid: request.sid, p_class: null });
      if (Array.isArray(result)) result = result[0];
      const status = (result && result.status) || '';
      if (status === 'pending') {
        showError('');
        applyState.textContent = '已向老师申请旁听。';
        startWaiting(request);
      } else if (status === 'listed') {
        applyState.textContent = '这个学号在这个班的点名册上，不用申请：核对姓名后直接点上面的“进入课程”。';
      } else if (status === 'audit') {
        applyState.textContent = '老师已经允许你旁听：直接点上面的“进入课程”即可（第一次登录要设 4 位密码）；登录以后，在“我的课堂”里输这堂课的课堂码进入。';
      } else if (status === 'bad_code' && request.byJoinCode) {
        applyState.textContent = '班级启用码不正确：请核对老师给的 6 位启用码（老师换过的话，旧码就不能用了）。';
      } else {
        const [text] = COMMON_ERRORS[status] || ['申请没有发出去，请再试一次。'];
        applyState.textContent = text;
      }
    } catch (problem) {
      console.error(problem);
      applyState.textContent = '申请没有发出去，请检查网络后再试一次。';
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
    const again = { ...request, pin: null, newPin: null };
    forgotTimer = setTimeout(() => (legacy ? attempt(again, 'forgot') : login(again, 'forgot')), 10000);
  }
  const forgotButton = $('[data-pin-forgot]');
  forgotButton.addEventListener('click', async () => {
    const request = readForm('plain');
    if (!request) return;
    forgotButton.disabled = true;
    try {
      await backend.ensureAnonymous();
      let result = legacy
        ? await backend.rpc('ck_pin_forgot', { p_code: request.code, p_name: request.name, p_sid: request.sid })
        : await backend.rpc('ck_login_forgot', { p_name: request.name, p_sid: request.sid });
      if (Array.isArray(result)) result = result[0];
      const status = (result && result.status) || '';
      if (status === 'pending') {
        showError('');
        forgotState.textContent = '已向老师申请重设密码。老师在工作台同意后，本页会提示你在这台设备上设新密码（请不要关闭本页；也可以告诉老师一声）。';
        watchForgot(request);
      } else if (status === 'no_pin' || status === 'no_need') {
        forgotState.textContent = '';
        showError(status === 'no_pin' ? '这个学号现在不用输旧密码：直接点“进入课程”，设置新密码。' : '这台设备登录过这个学号，不用密码：直接点“进入课程”。');
        setPinMode('');
        clearPins();
      } else if (status === 'not_listed') {
        showError('点名册上没有这个学号：请核对姓名和学号。', field('sid'));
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
  //   整屏显示四步，每步转圈、完成打勾、标出用时。2026-12-09 起分三种：登录（→ 我的课堂）、从“我的课堂”进入课堂、用课堂码登录（旧）
  const STEPS = {
    login: ['连接课堂后台', '核对姓名、学号和个人密码', '读取我的课堂', '打开“我的课堂”'],
    enter: ['连接课堂后台', '核对这台设备和点名册', '记录本次进入', '打开课堂'],
    join: ['连接课堂后台', '核对课堂码、点名册和个人密码', '记录本次登录', '打开课堂'],
  };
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
        <ol class="jl-steps">${['net', 'check', 'record', 'open'].map((key) => `<li data-jl-step="${key}"><i aria-hidden="true"></i><span></span><em></em></li>`).join('')}</ol>
        <div class="jl-who" data-jl-who hidden></div>
        <p class="jl-tip" data-jl-tip></p>
      </div>`;
    document.body.appendChild(box);
    let started = 0;
    let slowTimer = 0;
    let kind = 'login';
    const step = (key) => box.querySelector(`[data-jl-step="${key}"]`);
    const secs = () => `${((Date.now() - started) / 1000).toFixed(1)} 秒`;
    const busyTip = () => (kind === 'enter' ? '正在进入课程，请稍候；网络慢时可能要等几秒。' : '正在登录，请稍候；网络慢时可能要等几秒，请不要重复点“进入课程”。');
    return {
      open(mode) {
        kind = STEPS[mode] ? mode : 'login';
        started = Date.now();
        box.querySelector('.jl-card').classList.remove('is-ok');
        box.querySelector('[data-jl-title]').textContent = kind === 'enter' ? '正在进入课程' : '正在登录';
        box.querySelectorAll('[data-jl-step]').forEach((li, index) => { li.className = ''; li.querySelector('span').textContent = STEPS[kind][index]; li.querySelector('em').textContent = ''; });
        box.querySelector('[data-jl-who]').hidden = true;
        const tip = box.querySelector('[data-jl-tip]');
        tip.className = 'jl-tip';
        tip.textContent = busyTip();
        clearTimeout(slowTimer);
        slowTimer = setTimeout(() => { tip.className = 'jl-tip is-slow'; tip.textContent = '网络有点慢，仍在核对……请不要关闭页面，也不要重复点。'; }, 6000);
        box.hidden = false;
        this.now('net');
      },
      now(key) { const li = step(key); if (li) li.className = 'is-now'; },
      // 登录以后接着用加入链接直达课堂：后两步换成“记录本次登录”“打开课堂”的说法（已完成的步骤不动）
      relabel(mode) {
        if (!STEPS[mode]) return;
        kind = mode;
        box.querySelectorAll('[data-jl-step]').forEach((li, index) => { if (!li.classList.contains('is-done')) li.querySelector('span').textContent = STEPS[mode][index]; });
      },
      done(key, note, skip) {
        const li = step(key);
        if (!li) return;
        li.className = skip ? 'is-done is-skip' : 'is-done';
        li.querySelector('em').textContent = secs();
        if (note) { const small = document.createElement('small'); small.textContent = note; li.querySelector('span').appendChild(small); }
      },
      // 进入课堂的结果（姓名、学号、班级、课堂、旁听／补做／只查看）
      success(room, who, view) {
        clearTimeout(slowTimer);
        box.querySelector('.jl-card').classList.add('is-ok');
        const makeup = !view && Boolean(room.makeup);   // 请假补做（2026-11-19）
        box.querySelector('[data-jl-title]').textContent = view ? '核对通过：历史课堂（只能查看）' : makeup ? '进入成功：请假补做' : '进入成功';
        const box2 = box.querySelector('[data-jl-who]');
        box2.innerHTML = `<b>${esc(room.name || who.name)}</b>（${esc(room.sid || who.sid)}）${room.audit ? '<span class="is-audit">旁听</span>' : ''}
          ${who.className ? `<span>班级：${esc(who.className)}${who.groupName ? ` · ${esc(who.groupName)}` : ''}</span>` : ''}
          <span>课堂：${esc(room.room_name || '')}</span>`;
        box2.hidden = false;
        const tip = box.querySelector('[data-jl-tip]');
        tip.className = 'jl-tip';
        const isPlain = Boolean(((window.CLASS_HUB_COURSES || {})[room.course] || {}).plain || room.course === 'fin-default');
        tip.textContent = view ? (isPlain ? '这一课不是本周课堂：可以查看、写备注，不能递交。正在打开……' : '这一课不是本周课堂：可以查看、写备注，不能递交，也不计修为。正在打开……')
          : makeup ? (isPlain ? '这次课你请过假：可以补交这次课的题目（弹幕、投票、小游戏等课堂活动不能补）。正在打开……' : '这次课你请过假：可以补交这次课的题目，照常计修为（弹幕、投票、小游戏等课堂活动不能补）。正在打开……')
          : '正在打开课堂，打开后就可以作答、发弹幕了。';
      },
      // 登录成功（→ 我的课堂）
      hub(hub) {
        clearTimeout(slowTimer);
        box.querySelector('.jl-card').classList.add('is-ok');
        box.querySelector('[data-jl-title]').textContent = '登录成功';
        const names = (hub.classes || []).map((item) => item.class_name).filter(Boolean);
        const box2 = box.querySelector('[data-jl-who]');
        box2.innerHTML = `<b>${esc(hub.name)}</b>（${esc(hub.sid)}）${names.length ? `<span>班级：${names.map(esc).join('、')}</span>` : ''}`;
        box2.hidden = false;
        const tip = box.querySelector('[data-jl-tip]');
        tip.className = 'jl-tip';
        tip.textContent = '正在打开“我的课堂”……';
      },
      close() { clearTimeout(slowTimer); box.hidden = true; },
    };
  })();

  // ---------- 免课堂码登录（ck_login） ----------
  // quiet：'forgot'＝等老师同意重设口令时的自动查询
  async function login(request, quiet) {
    if (!quiet) {
      button.disabled = true;
      button.textContent = '正在核对……';
      loader.open('login');
    }
    let leaving = false;
    try {
      await backend.ensureAnonymous();
      if (!quiet) { loader.done('net'); loader.now('check'); }
      const loginPayload = {
        p_name: request.name, p_sid: request.sid, p_pin: request.pin, p_new_pin: request.newPin,
        p_auto: automated(), p_ua: uaKind(), p_env: envInfo(),
      };
      let result;
      try {
        result = await backend.rpc('ck_login', request.classCode ? { ...loginPayload, p_class_code: request.classCode } : loginPayload);
      } catch (errTry) {
        if (request.classCode && missingFn(errTry)) result = await backend.rpc('ck_login', loginPayload);
        else throw errTry;
      }
      if (Array.isArray(result)) result = result[0];
      const status = (result && result.status) || '';
      if (quiet === 'forgot') {
        if (status === 'need_pin' && result.forgot === 'pending') { watchForgot(request); return; }
        stopForgotWatch();
        if (status === 'set_pin' || status === 'need_class_pin') {
          forgotState.textContent = '';
          setPinMode(status === 'need_class_pin' ? 'class_set' : 'set', status === 'need_class_pin' ? null : 'reset');
          showError('');
          field(status === 'need_class_pin' && field('class_code') && !field('class_code').value ? 'class_code' : 'new_pin').focus();
        } else if (status === 'need_pin' && result.forgot === 'rejected') {
          forgotState.textContent = '老师没有同意这次重设密码的申请。如果确实是你本人，请当面找老师。';
        }
        return;
      }
      if (status !== 'ok') loader.close();   // 要设口令、输口令、核对没通过：回到表单看提示
      switch (status) {
        case 'ok':
          leaving = true;
          dropClassCodeParam();
          save({ name: result.name || request.name, sid: result.sid || request.sid, agreed: true }, ME_STORE);
          markKeep();
          loader.done('check');
          clearPins();
          setPinMode('');
          if (!agreedBy(result.sid || request.sid)) {   // 还没看过说明：收起加载页，看完再往下走（2026-12-17）
            loader.close();
            if (!(await consent({ name: result.name || request.name, sid: result.sid || request.sid }))) return;
            result = await ensureLinggen(result);
            if (directRoom) await goRoom(result, false); else if (directCode) await goDirect(result, false); else { openHub(result, { fresh: true }); resetButton(); }
            return;
          }
          if (hasLinggenPending(result)) {
            loader.close();
            result = await ensureLinggen(result);
            if (directRoom) { await goRoom(result, false); return; }
            if (directCode) { await goDirect(result, false); return; }
            openHub(result, { fresh: true });
            resetButton();
            return;
          }
          if (directRoom) { loader.relabel('enter'); loader.now('record'); await goRoom(result, true); return; }
          if (directCode) { loader.relabel('join'); loader.now('record'); await goDirect(result, true); return; }
          loader.done('record', '登录本身不算签到：在“我的课堂”里进入开着的课堂才记这次课');
          loader.now('open');
          loader.hub(result);
          setTimeout(() => { loader.close(); openHub(result, { fresh: true }); resetButton(); }, 600);
          return;
        case 'need_class_pin':
          setPinMode('class_set');
          if (directClassCode && field('class_code') && !field('class_code').value) field('class_code').value = directClassCode;
          showError('');
          field(field('class_code') && /^[A-Z0-9]{6}$/.test(field('class_code').value.trim()) ? 'new_pin' : 'class_code').focus();
          return;
        case 'bad_class_code':
          setPinMode('class_set');
          if (directClassCode && field('class_code') && !field('class_code').value) field('class_code').value = directClassCode;
          showError('班级码不正确：请核对老师发的 6 位班级码（不分大小写；老师更换过的话，旧码不能再用）。', field('class_code'));
          return;
        case 'set_pin':
          setPinMode('set', result.reset ? 'reset' : null);
          showError('');
          field('new_pin').focus();
          return;
        case 'need_code':
          // 老班级还没设过口令：这一次填课堂码、设口令（改走 ck_join），以后免码登录
          setCodeFirst(true);
          setPinMode('set');
          showError('');
          field(field('legacy_code').value ? 'new_pin' : 'legacy_code').focus();
          return;
        case 'reset_other':
          setPinMode('need');
          clearPins();
          showError('老师已同意重设这个学号的密码，但只有提出申请的那台手机或电脑能设新密码。请用那台设备登录；那台设备不在身边的话，可以在这台设备上点“忘记密码”重新申请。');
          return;
        case 'weak_pin':
          setPinMode(result.class_pin || pinMode === 'class_set' ? 'class_set' : 'set');
          clearPins();
          showError('这个密码太容易被猜到（如 0000、1234、学号后四位），请换一个。', field('new_pin'));
          return;
        case 'need_pin':
          setPinMode('need');
          // 刚要设口令却成了要输口令：有人（可能是冒用学号的人）先设了口令
          showError(request.newPin ? '刚刚有人先为这个学号设置了密码：如果不是你本人设的，请马上告诉老师。' : '');
          if (result.forgot === 'pending') { forgotState.textContent = '你已申请重设密码，正在等老师同意（同意后本页会提示设新密码）。'; watchForgot(request); }
          field('pin').focus();
          return;
        case 'bad_pin':
          setPinMode('need');
          clearPins();
          showError(`密码不对，还可以再试 ${result.left} 次（连续输错 10 次会被锁定，而且一次比一次久）。如果你从没设过密码，可能有人冒用了你的学号，请告诉老师；忘记密码可以点下面的“忘记密码”。`, field('pin'));
          return;
        case 'locked':
          setPinMode('need');
          clearPins();
          showError(result.teacher
            ? '这个学号多次输错密码，已被锁定：请找老师在工作台解锁。'
            : `这个学号的密码输错次数过多，已暂时锁定，${result.until ? `${hhmm(result.until)} 以后` : '稍后'}再试（再锁定会更久）；也可以请老师在工作台解锁。`);
          return;
        case 'bot':
          showError('检测到这个浏览器正被程序自动控制（AI 代理、自动化工具等），不能登录。请本人用自己的手机或电脑浏览器登录。');
          return;
        case 'device_pending':
          setPinMode(pinMode || 'need');
          clearPins();
          showError(result.reason === 'server'
            ? '这个浏览器像是在云端服务器上运行的（比如交给 AI 代为操作的网页代理），不能直接登录。请本人用自己的手机或电脑登录；如果你确实是在自己的设备上，请告诉老师，老师在工作台“登录安全”里允许以后，在本页再点一次“进入课程”即可。'
            : '这个学号 7 天内已经在 5 台以上的新设备上登录过，这台新设备要等老师在工作台“登录安全”里允许以后才能登录。请优先用自己常用的手机或电脑登录；老师允许以后，在本页再点一次“进入课程”即可。');
          return;
        case 'device_rejected':
          setPinMode('need');
          clearPins();
          showError('老师没有允许这台设备登录这个学号。请用自己常用的手机或电脑登录；如有疑问，请当面找老师。');
          return;
        case 'bad_identity':
          commonError(status);
          if (applyFold && !applyFold.open) applyFold.classList.add('is-hint');
          return;
        default:
          commonError(status);
      }
    } catch (problem) {
      if (!quiet) loader.close();
      if (missingFn(problem)) {   // 后台还没有 ck_login：退回原来的课堂码登录
        console.warn('[登录] 后台还没有免课堂码登录，退回课堂码登录');
        setLegacy(true);
        showError('平台正在更新：这次请照旧填写课堂码登录。', field('legacy_code'));
        return;
      }
      console.error(problem);
      if (quiet === 'forgot') { watchForgot(request); return; }   // 等老师同意时偶尔断网：继续等
      showError('登录没有成功，请检查网络后再试一次。');
    } finally {
      if (!leaving && !quiet) resetButton();
    }
  }
  function resetButton() {
    button.disabled = false;
    button.textContent = SUBMIT_TEXT;
  }

  // 加入链接（?join=课堂码）：登录通过以后用旧的 ck_join 直接进那个课堂。hub：登录或“我的课堂”的数据；
  // 课堂码失效、不是自己班的等情况，打开“我的课堂”并提示
  async function goDirect(hub, fromLogin) {
    if (!fromLogin) loader.open('join');
    let room;
    try {
      await backend.ensureAnonymous();
      if (!fromLogin) { loader.done('net'); loader.now('check'); }
      const one = (hub.classes || []).length === 1 ? hub.classes[0] : null;
      room = await backend.rpc('ck_join', { p_code: directCode, p_name: hub.name, p_sid: hub.sid, p_class: one ? one.class_name : null, p_group: null,
        p_pin: null, p_new_pin: null, p_auto: automated(), p_ua: uaKind(), p_env: envInfo() });
      if (Array.isArray(room)) room = room[0];
    } catch (problem) {
      console.error(problem);
      room = null;
    }
    const status = (room && room.status) || '';
    const who = { name: hub.name, sid: hub.sid, className: room && room.course ? classNameOf(hub, room.course) : '', groupName: '' };
    if (status === 'ok' || status === 'view') {
      loader.done('check');
      loader.done('record', status === 'view' ? '历史课堂只查看，不记录登录' : '', status === 'view');
      loader.now('open');
      loader.success(room, who, status === 'view');
      setTimeout(() => (status === 'view' ? enterView(room) : enter({ ...who, code: directCode }, room)), 800);
      return;
    }
    loader.close();
    resetButton();
    const why = status === 'bad_code' ? '课堂码已经失效（老师换过课堂码）'
      : status === 'not_listed' || status === 'bad_name' ? '这个课堂不是你所在班级的'
        : status === 'closed' ? '这门课暂停开放'
          : status === 'device_pending' || status === 'device_rejected' ? '这台设备要等老师允许' : '没能用加入链接进入';
    openHub(hub, { notice: `${why}。请在下面选择要进入的课堂。` });
  }
  const classNameOf = (hub, course) => ((hub.classes || []).find((item) => item.course === course) || {}).class_name || '';

  // 新班级首课灵根测试拦截（2026-12-27 阶段 439）：开启灵根测试且尚未完成的正式学生，首次登录后必须完成测灵与分院才能继续进入课堂
  const hasLinggenPending = (hub) => Boolean(hub && Array.isArray(hub.linggen_pending) && hub.linggen_pending.length && window.ClassLinggenTest);
  async function ensureLinggen(hub) {
    if (!hasLinggenPending(hub)) return hub;
    loader.close();
    await window.ClassLinggenTest.requirePending(hub, backend);
    try {
      let fresh = await backend.rpc('ck_my_hub', { p_sid: hub.sid || null });
      if (Array.isArray(fresh)) fresh = fresh[0];
      if (fresh && fresh.status === 'ok') return fresh;
    } catch (e) { /* 忽略刷新异常，回退清除当前待测 */ }
    return { ...hub, linggen_pending: [] };
  }

  // 新班级的学生入口（/?room=课堂编号）：登录以后（或这台设备已登录）用 ck_enter 直接进那个课堂。
  // 班级没启用：停在“我的课堂”，那个班的卡片上提示先输启用码；不是自己班的、课堂没了：照常显示“我的课堂”
  async function goRoom(hub, fromLogin) {
    const roomId = directRoom;
    dropRoomParam();
    if (!fromLogin) loader.open('enter');
    let room = null;
    try {
      await backend.ensureAnonymous();
      if (!fromLogin) { loader.done('net'); loader.now('check'); }
      room = await backend.rpc('ck_enter', { p_classroom: roomId, p_purpose: 'class', p_sid: hub.sid || null });
      if (Array.isArray(room)) room = room[0];
    } catch (problem) {
      console.error(problem);
      room = null;
    }
    const status = (room && room.status) || '';
    if (status === 'ok' || status === 'view') {
      const who = { name: room.name || hub.name, sid: room.sid || hub.sid, className: room.class_name || classNameOf(hub, room.course), groupName: room.group_name || '' };
      loader.done('check', room.audit ? '你在本课堂是旁听' : room.makeup ? '这次课你请过假' : '');
      loader.done('record', status === 'view' ? '历史课堂只查看，不记录登录' : room.makeup ? '请假补做：记下登录，可以补交这次课的题目' : '', status === 'view');
      loader.now('open');
      loader.success(room, who, status === 'view');
      setTimeout(() => (status === 'view' ? enterView(room) : enter(who, room)), 800);
      return;
    }
    loader.close();
    resetButton();
    if (status === 'need_activation') {
      openHub(hub, { focusClass: room.class_id, notice: '这个课堂所在的班级还没有启用：请先在下面这个班的卡片里输入老师在课上公布的班级启用码（只输一次），再进入课堂。' });
    } else if (status === 'audit_code') {
      openHub(hub, { focusAudit: room.class_id, notice: '旁听的同学要先输入这堂课的课堂码：请在下面这个班的卡片里输入老师在课上公布的课堂码。' });
    } else if (status === 'not_open') {
      openHub(hub, { notice: '这个课堂还没有开放，请等老师开放以后再进入。' });
    } else if (status === 'closed') {
      openHub(hub, { notice: '这门课暂停开放，学生暂时不能进入。' });
    } else openHub(hub);
  }

  // ---------- 用课堂码登录（旧的 ck_join：申请旁听以后等老师、后台还没升级时） ----------
  // quiet：true＝等老师允许旁听时的自动重试；'forgot'＝（旧后台）等老师同意重设口令时的自动查询
  async function attempt(request, quiet) {
    if (!quiet) {
      button.disabled = true;
      button.textContent = '正在核对……';
      loader.open('join');
    }
    let leaving = false;
    try {
      await backend.ensureAnonymous();
      if (!quiet) { loader.done('net'); loader.now('check'); }
      const joinArgs = {
        p_code: request.code, p_name: request.name, p_sid: request.sid, p_class: request.className || null, p_group: request.groupName || null,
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
          if (i === tries.length - 1 || !missingFn(problem)) throw problem;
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
          forgotState.textContent = '老师没有同意这次重设密码的申请。如果确实是你本人，请当面找老师。';
        }
        return;
      }
      if (status !== 'pending') stopWaiting();
      if (!quiet && status !== 'ok' && status !== 'view') loader.close();
      // 申请旁听以后等老师：老师处理了（不再是 pending），接下来照常点“登录”（免课堂码登录认得老师允许的旁听）
      if (quiet === true && !legacy && status !== 'pending' && status !== 'ok' && status !== 'view') {
        applyState.textContent = status === 'not_listed' ? '老师没有允许这次旁听申请。如有疑问，请当面找老师。' : '';
        if (status !== 'not_listed') {
          showError('老师已经处理了你的旁听申请：请点上面的“进入课程”（第一次登录要设 4 位密码）。');
          if (status === 'set_pin') { setPinMode('set'); field('new_pin').focus(); }
          else if (status === 'need_pin') setPinMode('need');
        }
        return;
      }
      switch (status) {
        case 'ok':
          leaving = true;
          markKeep();
          if (!agreedBy(result.sid || request.sid)) { loader.close(); if (await consent({ name: result.name || request.name, sid: result.sid || request.sid })) enter(request, result); return; }
          loader.done('check', result.audit ? '你在本课堂是旁听' : result.makeup ? '这次课你请过假' : '');
          loader.done('record', result.makeup ? '请假补做：记下登录，可以补交这次课的题目' : '');
          loader.now('open');
          loader.success(result, request, false);
          setTimeout(() => enter(request, result), 900);   // 停一下，让学生看清登录结果
          return;
        case 'view':
          leaving = true;
          markKeep();
          if (!agreedBy(result.sid || request.sid)) { loader.close(); if (await consent({ name: result.name || request.name, sid: result.sid || request.sid })) enterView(result); return; }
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
        case 'not_listed':
          showError('这个班的点名册上没有这个学号：请核对姓名和学号后重新登录。确实不在名单上的同学，在下面“申请旁听”里申请。', field('sid'));
          if (applyFold) applyFold.open = true;
          return;
        case 'set_pin':
          setPinMode('set');
          showError('');
          field('new_pin').focus();
          return;
        case 'reset_other':
          setPinMode('need');
          clearPins();
          showError('老师已同意重设这个学号的密码，但只有提出申请的那台手机或电脑能设新密码。请用那台设备登录；那台设备不在身边的话，可以在这台设备上点“忘记密码”重新申请。');
          return;
        case 'weak_pin':
          setPinMode('set');
          clearPins();
          showError('这个密码太容易被猜到（如 0000、1234、学号后四位），请换一个。', field('new_pin'));
          return;
        case 'need_pin':
          setPinMode('need');
          showError(request.newPin ? '刚刚有人先为这个学号设置了密码：如果不是你本人，请马上告诉老师。' : '');
          if (result.forgot === 'pending') { forgotState.textContent = '你已申请重设密码，正在等老师同意（同意后本页会提示设新密码）。'; watchForgot(request); }
          field('pin').focus();
          return;
        case 'bad_pin':
          setPinMode('need');
          clearPins();
          showError(`密码不对，还可以再试 ${result.left} 次（连续输错 10 次会被锁定，而且一次比一次久）。忘记密码可以点下面的“忘记密码”向老师申请重设。`, field('pin'));
          return;
        case 'locked':
          setPinMode('need');
          clearPins();
          showError(result.teacher
            ? '这个学号多次输错密码，已被锁定：请找老师在工作台解锁。'
            : `这个学号的密码输错次数过多，已暂时锁定，${result.until ? `${hhmm(result.until)} 以后` : '稍后'}再试（再锁定会更久）；也可以请老师在工作台解锁。`);
          return;
        case 'bot':
          showError('检测到这个浏览器正被程序自动控制（AI 代理、自动化工具等），不能登录。请本人用自己的手机或电脑浏览器登录。');
          return;
        case 'device_pending':
          setPinMode('need');
          clearPins();
          showError(result.reason === 'server'
            ? '这个浏览器像是在云端服务器上运行的（比如交给 AI 代为操作的网页代理），不能直接登录。请本人用自己的手机或电脑登录；如果你确实是在自己的设备上，请告诉老师，老师在工作台“登录安全”里允许以后，在本页再点一次“进入课程”即可。'
            : '这个学号 7 天内已经在 5 台以上的新设备上登录过，这台新设备要等老师在工作台“登录安全”里允许以后才能登录。请优先用自己常用的手机或电脑登录；老师允许以后，在本页再点一次“进入课程”即可。');
          return;
        case 'device_rejected':
          setPinMode('need');
          clearPins();
          showError('老师没有允许这台设备登录这个学号。请用自己常用的手机或电脑登录；如有疑问，请当面找老师。');
          return;
        default:
          commonError(status);
      }
    } catch (problem) {
      console.error(problem);
      if (!quiet) loader.close();
      if (quiet === 'forgot') { watchForgot(request); return; }
      if (quiet) { startWaiting(request); return; }   // 等待中偶尔断网：继续等
      stopWaiting();
      if (/还没有开放这个课堂/.test(String((problem && problem.message) || problem))) { showError('老师还没有开放这个课堂，开放以后才能进来。也可以先不填课堂码登录，在“我的课堂”里等它变亮。'); return; }   // 2026-12-17 阶段 407
      showError(window.ClassLive.isClosedError(problem)
        ? '这个课堂刚刚停止开放，请核对老师给的最新课堂码。'
        : '登录没有成功，请检查网络后再试一次。');
    } finally {
      if (!leaving && !quiet) resetButton();
    }
  }

  // 进入课堂：记下本机的课堂身份（章节页认它），带上本章解密值打开章节页。who：{name, sid, className, groupName, code}；
  // room：ck_enter／ck_join 的 ok 结果。四门课的章节页都是 /<课程>/cases/<章节>.html
  function enter(who, room) {
    // 当天已记过登录：章节页不再重复记（章节页每天第一次打开会自动补记，见 live-student）
    try { localStorage.setItem(`classlive-checkin:${room.classroom}`, JSON.stringify(window.ClassLive.today())); } catch (error) { /* 忽略 */ }
    const classMeta = room.class_created_at || who.classCreatedAt || null;
    // 姓名、学号按点名册上的写法保存，之后递交作答、发弹幕都用它
    const identity = {
      code: who.code || '', name: room.name || who.name, sid: room.sid || who.sid, class_name: room.class_name || who.className || '',
      group_name: room.group_name || who.groupName || '', agreed: true, course: room.course, chapter: room.chapter, case_no: room.case_no || null,
      classroom: room.classroom, classroom_name: room.room_name, joined_at: Date.now(), class_created_at: classMeta,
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
    button.textContent = '正在进入课程……';
    const pageFile = window.ClassLive.chapterPageFile ? window.ClassLive.chapterPageFile(room.course, room.chapter, classMeta) : `${room.chapter}.html`;
    location.href = `/${room.course}/cases/${pageFile}` + (room.pwd_hash ? `#staticrypt_pwd=${room.pwd_hash}&remember_me` : '');
  }

  // 历史课堂（停止的，2026-10-23）：后台核对过，只给查看本章的钥匙，不记登录。
  // 不改本机保存的课堂身份（本周课堂照常递交），记下“只查看”，章节页面板据此说明只能查看
  function enterView(room) {
    try { localStorage.setItem(`classlive-view:${room.course}:${room.chapter}`, JSON.stringify({ room: room.room_name || '', case_no: room.case_no || null, at: Date.now(),
      classroom: Number(room.classroom) || null, class_created_at: room.class_created_at || null })); } catch (error) { /* 忽略 */ }   // classroom（2026-11-21）：只查看时章节页、复习资料页按这个课堂报在线
    clearPins();
    button.disabled = true;
    button.textContent = '正在打开（只能查看）……';
    const pageFile = window.ClassLive.chapterPageFile ? window.ClassLive.chapterPageFile(room.course, room.chapter, room.class_created_at) : `${room.chapter}.html`;
    location.href = `/${room.course}/cases/${pageFile}` + (room.pwd_hash ? `#staticrypt_pwd=${room.pwd_hash}&remember_me` : '');
  }

  // ---------- “我的课堂”与登录表单之间切换 ----------
  function openHub(hub, options = {}) {
    if (!window.ClassHub) { showError('“我的课堂”没有加载出来，请刷新页面再试。'); return; }
    const fromForm = !root.classList.contains('is-hub');
    root.classList.add('is-hub');
    window.ClassHub.open(hub, { ...options, directCode });
    // 从登录表单换成“我的课堂”：滚回页面顶上，标题完整露在吸顶的顶栏下面（要高亮某个班的启用码框时由 live-hub.js 把那张卡片滚到中间）
    if (fromForm && options.focusClass == null) window.scrollTo(0, 0);
  }
  // 退出登录、后台说这台设备没登录：回到登录表单。clear：把预填的姓名学号也清掉（公用电脑）
  function showForm(options = {}) {
    root.classList.remove('is-hub');
    if (window.ClassHub) window.ClassHub.close();
    setCodeFirst(false);
    if (options.clear) {
      // 退出登录（公用电脑）：连“申请旁听”里填过的启用码或课堂码、等老师的提示一起清掉
      field('name').value = ''; field('sid').value = '';
      field('apply_code').value = '';
      if (applyFold) { applyFold.open = false; applyFold.classList.remove('is-hint'); }
      applyState.textContent = '';
      forgotState.textContent = '';
      stopWaiting();
      stopForgotWatch();
    } else prefill();
    setPinMode('');
    clearPins();
    resetButton();
    showError(options.notice || '');
    if (options.closed) commonError('closed');
  }
  const signOutLocal = async () => {
    // 先通知别的模块（如阶段 378 的笔记缓存）清掉这台设备上自己的东西；章节页“注销登录”也发同一个事件
    try { window.dispatchEvent(new CustomEvent('classlive:signout')); } catch (error) { /* 忽略 */ }
    try {
      Object.keys(localStorage).filter((key) => key === STORE || key.startsWith(`${STORE}:`) || key === IDS_STORE || key === ME_STORE || key === 'classlive-terms'
        || key.startsWith('classlive-view:') || key.startsWith('classlive-checkin:') || key.startsWith('staticrypt_')).forEach((key) => localStorage.removeItem(key));
    } catch (error) { /* 忽略 */ }
    try { if (backend.signOutStudent) await backend.signOutStudent(); } catch (error) { /* 忽略 */ }
  };
  window.ClassJoin = { showTerms: () => openTerms(false), backend, loader, enter, enterView, goDirect, showForm, openHub, signOutLocal, directCode, rememberId, save, load, ME_STORE, missingFn,
    automated, uaKind, envInfo };

  // 打开课堂后按“返回”回到首页（浏览器从缓存恢复本页）：收起加载页、恢复按钮，“我的课堂”重新读一次
  window.addEventListener('pageshow', (event) => {
    if (!event.persisted) return;
    loader.close();
    resetButton();
    if (root.classList.contains('is-hub') && window.ClassHub) window.ClassHub.refresh();
  });

  const early = window.ClassJoinEarly || {};   // 脚本没到以前点过“进入课程”没有（home.ejs 表单后面那一小段记的）
  early.ready = true;
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    early.tapped = false;
    const request = readForm('login');
    if (!request) return;
    showError('');
    stopWaiting();
    stopForgotWatch();
    if (legacy || codeFirst) await attempt(request, false);   // 后台还没升级，或老班级第一次设口令要课堂码：走 ck_join
    else await login(request, false);
  });

  // ---------- 打开首页：这台设备已经登录过（后台认得这台设备）就直接显示“我的课堂” ----------
  (async () => {
    if (idleExpired) {
      try { const s = await backend.session(); if (s && s.anonymous) await backend.rpc('ck_logout', {}); } catch (error) { /* 后台不通也照样清本机 */ }
      await signOutLocal();
      try { const url = new URL(location.href); url.searchParams.delete('idle'); history.replaceState(history.state, '', url.pathname + url.search + url.hash); } catch (error) { /* 忽略 */ }
      showForm({ clear: true, notice: closedRedirect ? '' : '长时间没有操作，已自动退出登录。', closed: closedRedirect });
      if (keepBox && IDLE) keepBox.checked = IDLE.deviceKeep();
      return;
    }
    let hub = null;
    let session = null;
    try { session = await backend.session(); } catch (error) { session = null; }
    if (session && session.anonymous) {
      root.classList.add('is-checking');
      if (checking) checking.hidden = false;
      try {
        hub = await backend.rpc('ck_my_hub', { p_sid: load(ME_STORE).sid || load().sid || null });
        if (Array.isArray(hub)) hub = hub[0];
        // 原常用信任设备跨学期无感衔接（旧班已关、新班刚导入名单），或已登录设备点击老师转发的带班级码链接 /?cc=XXXXXX 自动加入新班
        if (hub && hub.name && hub.sid && (hub.status === 'attach' || (hub.status === 'ok' && directClassCode && (hub.attach || (hub.classes || []).some((k) => k.active === false))))) {
          const loginArgs = {
            p_name: hub.name, p_sid: hub.sid, p_pin: null, p_new_pin: null,
            p_auto: automated(), p_ua: uaKind(), p_env: envInfo(),
          };
          let attached = await backend.rpc('ck_login', directClassCode ? { ...loginArgs, p_class_code: directClassCode } : loginArgs);
          if (Array.isArray(attached)) attached = attached[0];
          if (attached && attached.status === 'ok') {
            hub = attached;
            if (directClassCode) dropClassCodeParam();
          }
        }
      } catch (problem) {
        if (missingFn(problem)) setLegacy(true);
        else console.warn('[我的课堂]', problem);
      }
      root.classList.remove('is-checking');
      if (checking) checking.hidden = true;
    }
    if (hub && hub.status === 'ok') {
      if (!(await consent(hub))) return;   // 已登录的设备：没看过这一版说明的也先看
      // 学生入口链接：这台设备已登录，直接进那个课堂（老师后来加进的班这台设备还没登记的，先接上；有待测灵根测试先完成）
      if (directRoom) {
        if (hub.attach && window.ClassHub) hub = (await window.ClassHub.attach(hub, directClassCode)) || hub;
        hub = await ensureLinggen(hub);
        await goRoom(hub, false);
        return;
      }
      openHub(hub);
      return;
    }
    if (window.ClassHub) window.ClassHub.close();   // 核对下来没登录：顶栏的“学生登录”“教师入口”显示出来（见 live-hub.js）
    if ((hub && hub.status === 'closed') || closedRedirect) commonError('closed');
    const first = !field('name').value ? field('name') : !field('sid').value ? field('sid') : null;
    if (early.tapped) { button.textContent = SUBMIT_TEXT; if (form.requestSubmit) form.requestSubmit(); else button.click(); return; }   // 早就点过了：现在接着登录
    if (first && (!document.activeElement || document.activeElement === document.body)) setTimeout(() => first.focus({ preventScroll: true }), 50);
  })();
})();
