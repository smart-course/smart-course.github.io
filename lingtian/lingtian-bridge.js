/* 云间灵田 · 智慧课堂接入层（2026-11-15）
 * 1. 进入：学生在课程页面“宗门 → 云间灵田”打开本页（?room=课堂编号）。本页凭课程页同一个云开发登录，向数据库换一张凭证（lt_ticket，
 *    核对课堂码登录、点名册、设备，并要求已入宗门、老师已开放），之后游戏的每个请求都带着凭证调用云函数 lingtian；
 * 2. 道号：第一次进入时请同学起个道号（道友们看到道号，老师在工作台能对上是谁）；提醒文明取名，敏感词（含谐音）由云函数挡下，不文明的老师会销号；
 * 3. 修炼场答题：浇水、锄草、种地、收获、额外刷新道友名单时抽到的题在这里作答（2026-12-01 起题目上方标出“护阵第几重”：按开垦的灵田数，田越多题越难），答对才执行；作答后显示正确答案和解析（同修炼场）；
 * 4. 境界以课程网站为准：隐藏游戏原来的“修为进度、尝试突破”，说明服丹折算网站修为的规则；
 * 5. 学生版测试页的老师（王不凡，2026-11-16）：宗门是老师在测试页替他选的（记在这台设备上，随每次请求带给云函数）；只看不交换、别人看不到他，
 *    页面上标明“测试 · 只看”，第一次进入时说明一次。
 * 6. 2026-12-09 阶段 373：老师请同学换道号的委婉提醒（带“去改名”）、每人多一次改名机会、偷菜时举报不雅的道号、宗门共建首成礼的惊喜提示（彩蛋）。
 */
(function (global) {
  'use strict';
  const config = global.CLASS_LIVE_CONFIG || null;
  const params = new URLSearchParams(location.search);
  const room = Number(params.get('room')) || 0;
  const KEY = `lingtian-ticket:${room}`;
  let backend = null;
  try { backend = config && config.provider !== 'off' && global.ClassLive ? global.ClassLive.create(config) : null; } catch (error) { backend = null; }
  let ticketValue = null;
  let role = null, ticketCourse = null;   // 凭证对应的身份（student / preview）和课程

  const esc = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fail = (status, code, message) => Object.assign(new Error(message), { status, code });
  // 等云端回应的上限（2026-11-24，同学反映进灵田“卡到87%就会停”）：领凭证、调用云函数以前没有时限，网络断在半路时页面会一直等着。
  // 超过时限按“连不上”处理：进入时显示“洞天暂未连接”和“重新连接”按钮；游戏里的操作照原来的规则留作“待确认”（同一请求只结算一次）
  const within = (promise, ms) => new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(fail(503, 'network', '云端超过 ' + Math.round(ms / 1000) + ' 秒没有回应，请检查网络后重试；已有灵田进度保存在服务器。')), ms);
    Promise.resolve(promise).then((value) => { clearTimeout(timer); resolve(value); }, (error) => { clearTimeout(timer); reject(error); });
  });

  // 在线时长（2026-11-20 用户：“统计学生的在线时长好像不是很准，有的同学总是显示‘-’……尤其是加入云间灵田以后”）：
  // 灵田是另开的标签页，课程页面切到后台以后就不再报在线，在灵田里的时间以前不算。这里和课程页面一样：页面在前台时每 30 秒报一次
  // （ck_ping，记在进入灵田的那个课堂上，工作台“登录与在线记录”照常累计），切走或关掉时再报一次，把零头也记上。
  // 没登录这个课堂（比如学生版测试页的老师）后台不记；后台没有这个功能时不再重试
  // 2026-11-22（用户要在工作台看“灵田在线”）：报到时带 p_place = 'lingtian'，后台另记在 ck_presence.lt_seen；
  // 后台还没执行 cloudbase-pg-20261122-灵田在线.sql（不认这个参数）时，退回原来只带课堂的报到，在线时长照常累计
  // 2026-11-23（用户：“这里再增加一个静修在线的显示卡片”）：开着静修（body[data-focus-open]）时报到带 p_place = 'focus'
  // （后台另记 focus_seen，同时照旧记“灵田在线”）；打开、关上静修时马上补报一次（focus-host.js 发 lingtian:focus 事件），工作台不用等 30 秒
  if (backend && room) {
    let pingOff = false;
    let placeOk = true;
    const missing = (problem) => /PGRST202|42883|Could not find the function|未知的后台函数/.test(String((problem && problem.message) || problem));
    const place = () => (document.body && document.body.dataset.focusOpen === '1' ? 'focus' : 'lingtian');
    const ping = (force) => {
      if (pingOff || (!force && document.hidden)) return;
      Promise.resolve().then(() => backend.rpc('ck_ping', placeOk ? { p_classroom: room, p_place: place() } : { p_classroom: room })).catch((problem) => {
        if (!missing(problem)) return;
        if (placeOk) {
          placeOk = false;
          backend.rpc('ck_ping', { p_classroom: room }).catch((again) => { if (missing(again)) pingOff = true; });
        } else pingOff = true;
      });
    };
    setTimeout(ping, 4000);
    setInterval(ping, 30000);
    document.addEventListener('visibilitychange', () => ping(document.hidden));
    global.addEventListener('pagehide', () => ping(true));
    global.addEventListener('lingtian:focus', () => ping(true));
  }
  const REASONS = {
    login: ['先回课堂登录', '请先回到课程页面，用本堂课的课堂码登录，再从左下角面板“宗门 → 云间灵田”进入。'],
    no_room: ['请从课程页面进入', '云间灵田要从课程页面左下角面板的“宗门 → 云间灵田”进入，这样才知道你是哪个班、哪门课的同学。'],
    closed: ['灵田尚未开放', '老师还没有开放本课程的云间灵田，开放后就能进来种灵植了。'],
    lingtian_closed: ['灵田尚未开放', '老师还没有开放本课程的云间灵田，开放后就能进来种灵植了。'],
    sect_required: ['先拜入宗门', '加入宗门后才能开辟自己的灵田：回到课程页面，在左下角面板的“宗门”里拜入一个宗门（散修不能开辟灵田）。'],
    ticket_expired: ['凭证已过期', '进入灵田的凭证已过期，请回到课程页面重新点“云间灵田”。'],
    ticket_required: ['请从课程页面进入', '云间灵田要从课程页面左下角面板的“宗门 → 云间灵田”进入。'],
    banned: ['灵田已被销号', '你的灵田已被老师销号（道号不文明），不能再进入云间灵田。有疑问请找老师。'],
    // 自动控制的浏览器（2026-11-27 阶段 344，用户：“他大概率用了AI帮他自动收割作物等”“你能想办法杜绝吗？”）
    bot: ['不能在这个浏览器里打开', '检测到这个浏览器正被程序自动控制。云间灵田只能由本人在自己的手机或电脑浏览器里亲自操作，不能交给 AI、脚本或他人代为登录、代为操作。'],
    no_backend: ['暂时连不上', '课程网站的后台暂时连不上，请检查网络后重试。'],
  };

  // 浏览器正被程序控制（自动化测试工具、AI 代理常见的标志）：不领进入凭证（2026-11-27 阶段 344）
  const automated = () => { try { return navigator.webdriver === true || /HeadlessChrome|PhantomJS/i.test(navigator.userAgent || ''); } catch (error) { return false; } };
  async function fetchTicket(force) {
    if (automated()) throw fail(403, 'bot', REASONS.bot[1]);
    if (!backend) throw fail(503, 'no_backend', REASONS.no_backend[1]);
    if (!room) throw fail(401, 'no_room', REASONS.no_room[1]);
    if (!force) {
      try {
        const saved = JSON.parse(sessionStorage.getItem(KEY) || 'null');
        if (saved && saved.ticket && saved.role && saved.expiresAt > Date.now() + 60_000) { ticketValue = saved.ticket; role = saved.role; ticketCourse = saved.course || null; return ticketValue; }
      } catch (error) { /* 浏览器禁用存储时每次重新领凭证 */ }
    }
    const raw = await within(backend.rpc('lt_ticket', { p_classroom: room }), 20_000);
    const res = (Array.isArray(raw) ? raw[0] : raw) || {};
    if (res.status !== 'ok' || !res.ticket) {
      const status = res.status || 'login';
      throw fail(status === 'login' ? 401 : 403, status, (REASONS[status] || REASONS.login)[1]);
    }
    ticketValue = res.ticket; role = res.role || 'student'; ticketCourse = res.course || null;
    try { sessionStorage.setItem(KEY, JSON.stringify({ ticket: res.ticket, role, course: ticketCourse, expiresAt: Number(res.expiresAt) || Date.now() + 3_600_000 })); } catch (error) { /* 忽略 */ }
    return ticketValue;
  }

  // 学生版测试页替王不凡选的宗门（live-student.js 记在这台设备上：lingtian-preview-sect:课程）；学生的宗门以网站名单为准，不带这一项
  function previewSect() {
    try { return localStorage.getItem(`lingtian-preview-sect:${ticketCourse}`) || ''; } catch (error) { return ''; }
  }

  // 不起道号不能进灵田（2026-11-23）：云函数挡下（alias_required）时，在这里请同学起道号（几个请求同时被挡也只弹一次），起好接着原来的请求
  let aliasGate = null;
  async function waitForAlias() {
    if (!aliasGate) {
      aliasGate = (async () => {
        let change = null;
        try { const out = await request('/api/profile'); if (out && out.status === 200 && out.body) { change = out.body.aliasChange || null; lastProfile = out.body; } } catch (error) { change = null; }
        return askAlias(lastProfile && lastProfile.alias, true, change);
      })().finally(() => { aliasGate = null; });
    }
    return aliasGate;
  }
  async function request(path, body) {
    const [pathname, search] = String(path).split('?');
    const query = Object.fromEntries(new URLSearchParams(search || ''));
    let named = false;
    for (let attempt = 0; attempt < 3; attempt++) {
      const ticket = ticketValue || await fetchTicket(attempt > 0);
      let out;
      try {
        out = await within(backend.callFunction('lingtian', { ticket, path: pathname, query, body: body === undefined ? null : body,
          ...(role === 'preview' ? { previewSect: previewSect() } : {}) }), 30_000);
      } catch (error) {
        throw fail(503, 'network', '云端暂时没有回应，请检查网络后重试；已有灵田进度保存在服务器。');
      }
      if (out && out.body && out.body.code === 'ticket_expired' && attempt === 0) {
        ticketValue = null;
        try { sessionStorage.removeItem(KEY); } catch (error) { /* 忽略 */ }
        continue;
      }
      if (out && out.body && out.body.code === 'alias_required' && pathname !== '/api/profile' && !named) {
        named = true;
        await waitForAlias();
        continue;
      }
      return out || { status: 503, body: { ok: false, code: 'no_response', message: '云端暂时没有回应，请稍后再试。' } };
    }
    return { status: 401, body: { ok: false, code: 'ticket_expired', message: REASONS.ticket_expired[1] } };
  }

  function explain(error) {
    const reason = REASONS[error && error.code];
    if (reason) return { title: reason[0], text: error.message || reason[1] };
    if (error && error.status === 401) return { title: REASONS.login[0], text: REASONS.login[1] };
    return null;
  }

  // 从课程页面“进入云间灵田”是新开的标签页（只有这一页历史，可以由脚本关闭）：关掉回到课程页面；否则后退
  // 是不是这个标签页的第一页（从课程页面新开的标签页）：打开页面时就记下（阶段 402）。灵宠里每深一级会往浏览记录里多记一页（手机返回键用），
  // 退回来以后后面那几页还在，history.length 就不准了。刷新、后退进来的沿用上次记的；记在本标签页里，landscape.html 也读它
  const FIRST_KEY = 'lingtian-first-page';
  (function () {
    try {
      if (global.parent !== global) return;
      const entry = global.performance && performance.getEntriesByType && performance.getEntriesByType('navigation')[0], type = entry && entry.type;
      if (type === 'navigate' || type === 'prerender' || sessionStorage.getItem(FIRST_KEY) === null) sessionStorage.setItem(FIRST_KEY, history.length <= 1 ? '1' : '0');
    } catch (error) { /* 记不了就照原来的办法猜 */ }
  })();
  function firstPage() { try { const value = sessionStorage.getItem(FIRST_KEY); if (value) return value === '1'; } catch (error) { /* 同上 */ } return history.length <= 1; }
  function goBack() {
    // 手机“旋转画面”的横屏：游戏在 landscape.html 的框里，关页面、后退都要由外面那一页来做
    if (global.LingtianFrame && global.LingtianFrame.framed) return global.LingtianFrame.close();
    if (firstPage()) { global.close(); setTimeout(() => { if (!global.closed) location.href = '/'; }, 300); return; }
    history.back();
  }

  // ---------- 弹窗（道号、修炼场答题） ----------
  // 用原生 <dialog> 的 showModal()：游戏自己的面板（云间道友、宗门等）也是模态 dialog，处在浏览器的顶层；
  // 普通 div 再高的 z-index 也会被盖住且点不动，后打开的模态 dialog 才能叠在它上面。Esc 不关（要用按钮作答或放弃）。
  let layer = null;
  function openLayer(html, className) {
    closeLayer();
    layer = document.createElement('dialog');
    layer.className = `lt-layer ${className || ''}`;
    layer.innerHTML = `<div class="lt-card">${html}</div>`;
    layer.addEventListener('cancel', (event) => event.preventDefault());
    document.body.appendChild(layer);
    try { layer.showModal(); } catch (error) { layer.setAttribute('open', ''); }
    announceLayer(true, className);
    return layer;
  }
  function closeLayer() { if (layer) { try { layer.close(); } catch (error) { /* 已关 */ } layer.remove(); layer = null; announceLayer(false, ''); } }
  // 阶段 382：弹窗开、关时告诉游戏（app.js 收到后让右上角的提示让开答题卡片，放不下就先收起，关了再放出来）
  function announceLayer(open, kind) { try { global.dispatchEvent(new CustomEvent('lingtian:layer', { detail: { open, kind: kind || '' } })); } catch (error) { /* 忽略 */ } }
  function toastOf(engine) { return (text, type) => { try { global.SpiritToast ? global.SpiritToast(text, type) : null; } catch (error) { /* 忽略 */ } }; }

  // 文明取名的提醒（云函数 /api/profile 也给同样的话；2026-11-15 用户：“填写道号的时候也要提醒学生文明取名，否则会被销号”）
  let aliasRule = '请文明取名：不能用真实姓名，不能用国家领导人的姓名、称谓（含谐音、拼音、缩写），不能有辱骂、低俗、色情、政治敏感等字词；道号不文明的，老师会销号。';
  // 道号规则（2026-11-23 用户：“之后不取名字不给进入灵田……每位同学6个月给一次修改道号的机会”“没起道号的同学，下次登陆的时候提醒他起道号”）：
  // 没起过道号、道号还是道友码的，进灵田前必须起好（force，没有“以后再说”）；起好以后每 6 个月可以改一次（改道号时先说清楚）
  const dayText = (ms) => { const d = new Date(Number(ms) + 8 * 3600_000); return `${d.getUTCFullYear()}年${d.getUTCMonth() + 1}月${d.getUTCDate()}日`; };
  // 北京时间的日历月（与云函数 handler.ts 的 addMonthsBeijing 一样：8 月 31 日再过 6 个月是 2 月的最后一天）
  const addMonths = (ms, months) => {
    const d = new Date(Number(ms) + 8 * 3600_000), y = d.getUTCFullYear(), m = d.getUTCMonth() + months;
    const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    return Date.UTC(y, m, Math.min(d.getUTCDate(), last), d.getUTCHours(), d.getUTCMinutes()) - 8 * 3600_000;
  };
  async function askAlias(current, force, change) {
    const months = (change && change.months) || 6;
    const intro = change && change.isCode
      ? `<p class="lt-note">你还没有自己的道号，道友们现在看到的是你的道友码 <b class="lt-code">${esc(change.friendCode || current || '')}</b>（道友码相当于每个人的身份证，在静修“同修”里也能看到）。起好道号才能进入云间灵田。</p>`
      : force ? '<p class="lt-note">起好道号才能进入云间灵田。道友们看到的是道号（2—12 个汉字、字母或数字），老师在工作台能对上是谁。</p>'
        : '<p class="lt-note">道友们看到的是道号（2—12 个汉字、字母或数字），老师在工作台能对上是谁。</p>';
    // 阶段 373：老师请他换的不占机会；还没到半年的，用老师给每人多的那一次
    const limit = change && change.via === 'notice' && !force
      ? `<p class="lt-limit" role="note">这次换道号不占你半年一次的机会，放心换一个喜欢的、大家看着也舒服的。</p>`
      : change && change.via === 'extra' && !force
        ? `<p class="lt-limit" role="note">平常道号每 ${months} 个月可以改一次${change.nextAt ? `（你下一次是${esc(dayText(change.nextAt))}）` : ''}。老师另外给每位同学多一次机会，这次用的就是它，用过就没有了，请想好再定。</p>`
      : change && !change.free
      ? `<p class="lt-limit" role="note">道号每 ${months} 个月可以改一次：这次改了以后，下次要到${esc(dayText(addMonths(Date.now(), months)))}才能再改${change.extraLeft ? '（另外还有老师给的一次额外机会）' : ''}。</p>`
      : `<p class="lt-limit" role="note">${force || (change && change.free) ? '第一次起道号不受限制；' : ''}起好以后每 ${months} 个月可以改一次，请想好再定。</p>`;
    return new Promise((resolve) => {
      const node = openLayer(`<p class="lt-eyebrow">云 间 灵 田</p><h2>${force ? '先给自己起个道号' : '给自己起个道号'}</h2>
        ${intro}
        <p class="lt-rule" role="note"><b>文明取名</b>${esc(aliasRule.replace(/^请文明取名：/, ''))}</p>
        ${limit}
        <label class="lt-field"><span>道号</span><input type="text" maxlength="12" autocomplete="off" spellcheck="false" placeholder="比如：青云客" value="${esc(force || (change && change.isCode) ? '' : current || '')}"></label>
        <p class="lt-status" role="status"></p>
        <div class="lt-actions"><button type="button" class="lt-btn lt-primary" data-lt-save>定下道号</button>${force ? '' : '<button type="button" class="lt-btn" data-lt-skip>以后再说</button>'}</div>`, 'lt-alias');
      const input = node.querySelector('input'), status = node.querySelector('.lt-status');
      input.focus();
      const save = async () => {
        const alias = input.value.trim();
        if (!alias) { status.textContent = '先写一个道号。'; return; }
        status.textContent = '正在登记……';
        const out = await request('/api/profile', { action: 'setAlias', alias }).catch((error) => ({ status: 503, body: { message: error.message } }));
        if (out.status === 200 && out.body && out.body.ok) {
          closeLayer();
          if (lastProfile && !out.body.unchanged) lastProfile = Object.assign({}, lastProfile, { alias: out.body.alias, needsAlias: false,
            aliasNotice: null, aliasChange: Object.assign({}, lastProfile.aliasChange || {}, { allowed: !out.body.nextAt || !!out.body.extraLeft, free: false, isCode: false, lastChange: Date.now(), nextAt: out.body.nextAt || null,
              extraLeft: !!out.body.extraLeft, noticed: false, via: out.body.nextAt ? 'extra' : 'self' }) });
          resolve(out.body.alias);
        }
        else status.textContent = (out.body && out.body.message) || '暂时没登记上，请稍后再试。';
      };
      node.querySelector('[data-lt-save]').addEventListener('click', save);
      input.addEventListener('keydown', (event) => { if (event.key === 'Enter') save(); });
      const skip = node.querySelector('[data-lt-skip]');
      if (skip) skip.addEventListener('click', () => { closeLayer(); resolve(null); });
    });
  }

  let rules = null, lastProfile = null;
  async function afterBoot(engine) {
    let profile = null;
    try { const out = await request('/api/profile'); profile = out && out.status === 200 ? out.body : null; } catch (error) { profile = null; }
    // 2026-11-22 进修模块：资料里带了头像和静修衣装，交给 focus-host.js 画左上角头像（不用再读一次）
    if (profile) { lastProfile = profile; try { global.dispatchEvent(new CustomEvent('lingtian:profile', { detail: profile })); } catch (error) { /* 忽略 */ } }
    if (profile) {
      rules = profile.rules || null;
      if (rules && rules.alias) aliasRule = rules.alias;
      applyRealmTip(profile);
      if (profile.needsAlias) {
        const alias = await askAlias(engine.player && engine.player.alias, true, profile.aliasChange);
        if (alias) { try { await engine.refresh(); } catch (error) { /* 下次刷新再更新 */ } }
      }
      if (profile.observer) observerNote();
      // 老师的警告（2026-11-27 阶段 344）：一条一条弹，点“我知道了”才算看过（以后不再弹）；夜间休田（3:00—6:00）挂一条提示
      if (Array.isArray(profile.warnings) && profile.warnings.length) await showWarnings(profile.warnings);
      if (profile.aliasNotice) await showAliasNotice(profile.aliasNotice, engine);
      if (profile.sectGift) onSectGift(profile.sectGift, engine);
    }
    addAliasEntry(engine);
    watchNightRest();
  }

  // 老师的警告：一次性弹窗（2026-11-27 用户：“给陆邵涵和姚卓君两位同学的灵田发一个一次性的弹窗……他们下次登陆灵田的时候能够看到。”）
  async function showWarnings(list) {
    for (const item of list.slice(0, 5)) {
      const day = item.at ? new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', month: 'numeric', day: 'numeric' }).format(new Date(item.at)) : '';
      await new Promise((resolve) => {
        const node = openLayer(`<p class="lt-eyebrow">系 统 提 醒</p><h2>账号异常警告</h2><p class="lt-note lt-warning-text">${esc(item.message)}</p>
          ${day ? `<p class="lt-note lt-warning-meta">${esc(day)} · 智慧课堂</p>` : ''}
          <div class="lt-actions"><button type="button" class="lt-btn lt-primary" data-lt-ack>我知道了</button></div>`, 'lt-warning');
        node.querySelector('[data-lt-ack]').addEventListener('click', async (event) => {
          event.currentTarget.disabled = true;
          try { await request('/api/profile', { action: 'ackWarning', id: Number(item.id) }); } catch (error) { /* 没确认上：下次进灵田再弹 */ }
          closeLayer();
          resolve();
        });
      });
    }
  }

  // 老师请换道号的提醒（2026-12-09 阶段 373，老师：“再设置一个提醒按钮，类似于异常登录的提醒，委婉地提醒学生更换昵称。”）：
  // 进灵田后弹一次，语气和颜色都放软（不是警告）；点“去改名”直接打开起道号，点“知道了”先不改；两样都算看过，以后不再弹
  async function showAliasNotice(notice, engine) {
    const current = (lastProfile && lastProfile.alias) || (engine.player && engine.player.alias) || '';
    const go = await new Promise((resolve) => {
      const node = openLayer(`<p class="lt-eyebrow">老 师 的 小 纸 条</p><h2>换一个道号，好吗？</h2>
        <p class="lt-note lt-notice-text">${esc(notice.message)}</p>
        ${current ? `<p class="lt-notice-alias">你现在的道号<b>${esc(current)}</b></p>` : ''}
        <div class="lt-actions"><button type="button" class="lt-btn" data-lt-later>知道了</button><button type="button" class="lt-btn lt-primary" data-lt-go>去改名</button></div>`, 'lt-notice');
      const answer = async (value) => {
        node.querySelectorAll('button').forEach((button) => { button.disabled = true; });
        try { await request('/api/profile', { action: 'ackAliasNotice', id: Number(notice.id) }); } catch (error) { /* 没确认上：下次进灵田再弹 */ }
        closeLayer();
        resolve(value);
      };
      node.querySelector('[data-lt-later]').addEventListener('click', () => answer(false));
      node.querySelector('[data-lt-go]').addEventListener('click', () => answer(true));
    });
    if (!go) return;
    const alias = await askAlias(current, false, lastProfile && lastProfile.aliasChange);
    if (alias) { try { await engine.refresh(); } catch (error) { /* 下次刷新再更新 */ } }
  }

  // 举报不雅的道号（2026-12-09 阶段 373，老师：“在偷菜的界面，学生可以举报不雅的昵称。”）：先确认一下；同一个道号只能举报一次（云端记着，本机也记一份好把按钮变成“已举报”）
  const REPORT_KEY = 'lingtian-alias-reported-v1';
  const reported = new Set();
  try { (JSON.parse(localStorage.getItem(REPORT_KEY) || '[]') || []).forEach((item) => reported.add(String(item))); } catch (error) { /* 浏览器禁用存储时只记这一次打开 */ }
  const isReported = (id, name) => reported.has(`${id}|${name}`);
  function reportAlias(target) {
    const id = String((target && target.id) || ''), name = String((target && target.name) || '');
    if (!id || isReported(id, name)) return Promise.resolve(false);
    return new Promise((resolve) => {
      const node = openLayer(`<p class="lt-eyebrow">云 间 道 友</p><h2>举报这个道号？</h2>
        <p class="lt-note">觉得<b class="lt-report-name">${esc(name)}</b>这个道号不文明、不雅观？举报以后老师会看到，由老师来处理。除了老师，没有人知道是谁举报的。</p>
        <p class="lt-status" role="status"></p>
        <div class="lt-actions"><button type="button" class="lt-btn" data-lt-cancel>先不举报</button><button type="button" class="lt-btn lt-primary" data-lt-report>举报</button></div>`, 'lt-report');
      const status = node.querySelector('.lt-status'), actions = node.querySelector('.lt-actions');
      let done = false;
      const finish = () => { closeLayer(); resolve(done); };
      node.querySelector('[data-lt-cancel]').addEventListener('click', finish);
      node.querySelector('[data-lt-report]').addEventListener('click', async (event) => {
        event.currentTarget.disabled = true;
        status.textContent = '正在转告老师……';
        const out = await request('/api/profile', { action: 'reportAlias', farmerId: id }).catch((error) => ({ status: 503, body: { message: error.message } }));
        done = out.status === 200 && !!(out.body && out.body.ok);
        status.className = `lt-status ${done ? 'is-ok' : 'is-bad'}`;
        status.textContent = (out.body && out.body.message) || '这次没有记上，请稍后再试。';
        if (done) {
          reported.add(`${id}|${name}`);
          try { localStorage.setItem(REPORT_KEY, JSON.stringify([...reported].slice(-200))); } catch (error) { /* 忽略 */ }
        }
        actions.innerHTML = '<button type="button" class="lt-btn lt-primary" data-lt-close>知道了</button>';
        actions.querySelector('[data-lt-close]').addEventListener('click', finish);
      });
    });
  }

  // 宗门共建首成礼（2026-12-09 阶段 373，彩蛋）。老师：“第一个成功完成宗门共建的，返还所有参与过共建的道友，他们各自贡献过的灵植总量的1/3
  // （核算成药铺价格的灵石）作为奖励。”——进灵田时（资料里带着）、打开宗门时（宗门页带着）弹一次惊喜提示，点“收下”灵石到账
  let giftShown = '';
  function onSectGift(gift, engine) {
    if (!gift || !gift.stones || giftShown === gift.term || !engine || typeof engine.claimSectGift !== 'function') return;
    giftShown = gift.term;
    // 有别的弹窗（起道号、答题、警告）时等它关了再弹
    const wait = (tries) => { if (layer && tries > 0) { setTimeout(() => wait(tries - 1), 1200); return; } if (layer) { giftShown = ''; return; } showSectGift(gift, engine); };
    setTimeout(() => wait(60), 600);
  }
  function showSectGift(gift, engine) {
    const palette = (global.SpiritSects && global.SpiritSects.get && global.SpiritSects.get(gift.sectId) || {}).palette || {};
    const colors = [palette.accent || '#ce8d50', palette.primary || '#87503b', '#f2c14e', '#8fbf7f', '#f7e3a3'];
    const art = (typeof global.spiritSectArt === 'function' ? global.spiritSectArt(gift.sectId, { stage: 'library', className: 'lt-gift-art' }) : '').replace('<svg ', '<svg preserveAspectRatio="xMidYMid slice" ');   // 铺满弹窗上半截
    const bits = Array.from({ length: 26 }, (_, i) => `<i style="left:${(i * 37) % 100}%;--c:${colors[i % colors.length]};--d:${(i % 9) * .22}s;--t:${2.6 + (i % 5) * .45}s;--r:${(i * 53) % 360}deg"></i>`).join('');
    const num = (value) => Number(value || 0).toLocaleString('zh-CN');
    const node = openLayer(`<div class="lt-gift-scene" aria-hidden="true">${art}<span class="lt-gift-bits">${bits}</span></div>
      <div class="lt-gift-text"><p class="lt-eyebrow">宗 门 共 建 · 首 成 之 喜</p><h2>${esc(gift.sectName)}最先建成了！</h2>
      <p class="lt-note">这学期四个宗门里，${esc(gift.sectName)}第一个把三处共建全部建成。你为它捐过 <b>${num(gift.units)}</b> 份灵植，按药铺的收购价合 <b>${num(gift.worth)}</b> 灵石，宗门拿出三分之一谢你。</p>
      <p class="lt-gift-stones"><svg class="icon" aria-hidden="true"><use href="#i-stone"/></svg><b>+${num(gift.stones)}</b><span>灵石</span></p>
      <div class="lt-actions"><button type="button" class="lt-btn lt-primary" data-lt-gift>收下</button></div></div>`, 'lt-gift');
    node.querySelector('[data-lt-gift]').addEventListener('click', async (event) => {
      event.currentTarget.disabled = true;
      node.querySelector('.lt-card').classList.add('is-taken');
      const result = await Promise.resolve().then(() => engine.claimSectGift()).catch(() => null);   // 结果的提示由 online-client 统一弹；没确认上的会留作“待确认”，云端只结算一次
      if (!result || (!result.ok && !result.pending && result.code !== 'sect_gift_none')) giftShown = '';   // 没收上：下次打开宗门再弹
      setTimeout(closeLayer, 450);
    });
  }

  // 夜间休田：北京时间 3:00—6:00 页面顶上挂一条提示（操作本身由云函数挡下）；页面一直开着时每分钟看一次
  let nightBar = null;
  function watchNightRest() {
    const paint = () => {
      const hour = new Date(Date.now() + 8 * 3600000).getUTCHours();
      const on = hour >= 3 && hour < 6;
      if (on && !nightBar) {
        nightBar = document.createElement('div');
        nightBar.className = 'lt-night-bar';
        nightBar.setAttribute('role', 'status');
        nightBar.textContent = '夜间休田（每天 3:00—6:00）：这段时间灵田只能看，不能种、收、卖，6 点以后再来照料灵田吧。';
        document.body.appendChild(nightBar);
      } else if (!on && nightBar) { nightBar.remove(); nightBar = null; }
    };
    paint();
    setInterval(paint, 60000);
  }

  // 学生版测试身份（王不凡）：境界旁标“测试 · 只看”，修为说明里写明规则；这次打开第一次进入时弹一次说明（有题目弹窗时不打扰）
  const OBSERVER_TEXT = '测试身份（王不凡）只看不交换：自己的灵田照常种、收、炼丹、开道藏、参悟；坊市和卡牌坊市只能看，不能挂单买卖、上架购买；可以拜访道友、看他们的灵田，不能偷采；宗门可以看，不能捐献材料。灵宠里是试玩：七章随时可以挑战（不看境界和授课范围、不扣费、阵图自动备齐、每关不限次数），七只灵宠都能结缘。道友和同门都看不到你，也不计入任何统计。';
  function observerNote() {
    document.documentElement.classList.add('lt-observer');
    const realm = document.getElementById('fullscreen-realm');
    if (realm && !document.querySelector('.lt-observer-tag')) {
      const tag = document.createElement('em');
      tag.className = 'lt-observer-tag'; tag.textContent = '测试 · 只看'; tag.title = OBSERVER_TEXT;
      realm.insertAdjacentElement('afterend', tag);
    }
    const tip = document.querySelector('.cultivation-tip');
    if (tip && !tip.textContent.includes('只看不交换')) tip.textContent += ` ${OBSERVER_TEXT}`;
    let seen = false;
    try { seen = sessionStorage.getItem('lingtian-observer-seen') === '1'; } catch (error) { seen = false; }
    if (seen || layer) return;
    try { sessionStorage.setItem('lingtian-observer-seen', '1'); } catch (error) { /* 忽略 */ }
    const node = openLayer(`<p class="lt-eyebrow">学 生 版 测 试</p><h2>王不凡 · 只看不交换</h2><p class="lt-note">${esc(OBSERVER_TEXT)}</p>
      <div class="lt-actions"><button type="button" class="lt-btn lt-primary" data-lt-close>知道了</button></div>`, 'lt-observer-intro');
    node.querySelector('[data-lt-close]').addEventListener('click', closeLayer);
  }

  // 境界以课程网站为准：游戏里原来的修为进度、突破按钮隐藏（见 lingtian-bridge.css），说明换成服丹折算网站修为的规则
  function applyRealmTip(profile) {
    const tip = document.querySelector('.cultivation-tip');
    const pill = (profile.rules && profile.rules.pill) || { divisor: 10, daily: 3, weekly: 15, termRatio: 0.10 };
    const each = (qi) => (Math.round(qi / (pill.divisor || 10) * 10) / 10).toFixed(1);   // 养元丹 3 修为 … 九转玄元丹 30 修为
    if (tip) tip.textContent = `境界以课程网站的修为境界为准（现在是${['炼气', '筑基', '结丹', '元婴', '化神'][profile.realm] || '炼气'}）。服丹可折算网站修为：丹药修为 ÷ ${pill.divisor || 10}（每颗 ${each(3)}—${each(30)}），每天最多 ${pill.daily}、每周最多 ${pill.weekly}，整学期最多为满分的 ${Math.round(pill.termRatio * 100)}%，老师结算修为时计入。`;
    document.documentElement.classList.add('lt-site-realm');
  }

  // 设置里加“改道号”
  function addAliasEntry(engine) {
    document.addEventListener('click', (event) => {
      const target = event.target.closest('[data-lt-rename]');
      if (!target) return;
      event.preventDefault();
      // 2026-11-23：道号每 6 个月可以改一次；还不能改的说清楚下次可以改的日子
      const change = lastProfile && lastProfile.aliasChange;
      if (change && change.allowed === false && change.nextAt) {
        const node = openLayer(`<p class="lt-eyebrow">云 间 灵 田</p><h2>道号暂时不能改</h2>
          <p class="lt-note">道号每 ${esc(change.months || 6)} 个月可以改一次，老师给的那一次额外机会也已经用过了。你上次改道号是${esc(change.lastChange ? dayText(change.lastChange) : '最近')}，下次可以改的日子是 <b>${esc(dayText(change.nextAt))}</b>。</p>
          <div class="lt-actions"><button type="button" class="lt-btn lt-primary" data-lt-close>知道了</button></div>`, 'lt-alias');
        node.querySelector('[data-lt-close]').addEventListener('click', closeLayer);
        return;
      }
      askAlias(engine.player && engine.player.alias, !!(change && change.isCode), change).then((alias) => { if (alias) { target.textContent = entryLabel(); engine.refresh(); } });
    });
    // 还没到半年、但老师给的额外机会还在（或老师请他换）：入口上写明
    const entryLabel = () => { const change = lastProfile && lastProfile.aliasChange; return change && change.allowed && change.nextAt ? '改道号（还有一次机会）' : '改道号'; };
    const observer = new MutationObserver(() => {
      // 2026-11-26：标了 data-no-rename 的按钮区（如“铲掉这株灵植？”确认框）不加“改道号”
      const box = document.querySelector('#game-dialog .settings-actions:not([data-no-rename])');
      if (box && !box.querySelector('[data-lt-rename]')) {
        const button = document.createElement('button');
        button.type = 'button'; button.className = 'button button-quiet'; button.setAttribute('data-lt-rename', '');
        button.textContent = entryLabel();
        box.appendChild(button);
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  // ---------- 修炼场答题 ----------
  let quizShown = null, quizTimer = 0;
  const LETTERS = 'ABCDEF';
  function onQuiz(quiz, api) {
    if (!quiz || !quiz.id || quizShown === quiz.id) return;
    quizShown = quiz.id;
    const refresh = quiz.purpose === 'refresh';
    const node = openLayer(`<p class="lt-eyebrow">修 炼 场 · ${esc(quiz.subject || '课堂题目')}</p>
      <h2>答对才能${esc(quiz.purposeText || '继续')}</h2>
      ${quiz.level && quiz.level.name ? `<p class="lt-level"><b>护阵${esc(quiz.level.name)}</b><span>已开垦 ${esc(quiz.level.plots)} 块灵田 · 田越多，题越难</span></p>` : ''}
      <p class="lt-stem">${esc(quiz.stem)}</p>
      <div class="lt-options">${quiz.options.map((option, i) => `<button type="button" class="lt-option" data-lt-option="${esc(option.id)}"><b>${LETTERS[i] || i + 1}</b><span>${esc(option.text)}</span></button>`).join('')}</div>
      <p class="lt-status" role="status"></p>
      <div class="lt-actions"><span class="lt-timer" data-lt-timer></span><button type="button" class="lt-btn" data-lt-abandon>先不答了</button></div>`, 'lt-quiz');
    const status = node.querySelector('.lt-status'), timer = node.querySelector('[data-lt-timer]');
    clearInterval(quizTimer);
    const tick = () => {
      const left = Math.max(0, Math.round((quiz.expiresAt - Date.now()) / 1000));
      timer.textContent = left > 0 ? `还剩 ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : '已到时';
    };
    tick(); quizTimer = setInterval(tick, 1000);
    const lock = (on) => node.querySelectorAll('button').forEach((button) => { button.disabled = on; });
    const finish = (result) => {
      clearInterval(quizTimer);
      const review = result && result.review;
      if (review) {
        node.querySelectorAll('[data-lt-option]').forEach((button) => {
          button.disabled = true;
          if (button.dataset.ltOption === review.correctOptionId) button.classList.add('is-right');
          else if (button.dataset.ltOption === review.selectedOptionId) button.classList.add('is-wrong');
        });
      }
      const passed = result && (result.quizPassed || (result.ok && result.type === 'batch'));
      status.className = `lt-status ${passed ? 'is-ok' : 'is-bad'}`;
      status.innerHTML = `${esc((result && result.message) || (passed ? '答对了！' : '这次没有答对。'))}${review && review.explanation ? `<span class="lt-explain">解析：${esc(review.explanation)}</span>` : ''}`;
      const actions = node.querySelector('.lt-actions');
      actions.innerHTML = '<button type="button" class="lt-btn lt-primary" data-lt-close>知道了</button>';
      actions.querySelector('[data-lt-close]').addEventListener('click', () => { closeLayer(); quizShown = null; });
    };
    node.querySelectorAll('[data-lt-option]').forEach((button) => button.addEventListener('click', async () => {
      lock(true); status.textContent = '正在核对……';
      const result = refresh ? await api.answerRefresh(quiz.id, button.dataset.ltOption) : await api.answerQuiz(quiz.id, button.dataset.ltOption);
      if (result && result.pending) { status.textContent = result.message || '还没确认，请稍后同步。'; lock(false); return; }
      finish(result);
    }));
    node.querySelector('[data-lt-abandon]').addEventListener('click', async () => {
      lock(true);
      const result = refresh ? await api.abandonRefresh(quiz.id) : await api.abandonQuiz(quiz.id);
      finish(result);
    });
  }

  global.LingtianBridge = { request, explain, goBack, afterBoot, onQuiz, askAlias, reportAlias, isReported, onSectGift, get rules() { return rules; }, get profile() { return lastProfile; }, room };
})(window);
