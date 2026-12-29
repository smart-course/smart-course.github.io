/* 经营游戏 · 向新之城（2026-12-10 阶段 386）：习经第八章第一课时辩论赛前面的城市经营游戏（老师给的 chapter8-city-operations-v16.html，19 MB 的单文件网页）。
 * 老师原话：“帮我把这个设置为习经第八章里面的一个经营游戏，放在辩论赛前面。里面有统计学生分数的接口。”
 * 页面上的卡片（[data-city-game]，课程文件夹共用模块 城市经营/city_game.py 写的；离线版只有一句“这个经营游戏在课程网站上玩。”）在课程网站上换成：
 *   说明、“开始游戏”（点了才下载：约 1 MB，带进度；配音另存、播到哪段取哪段）、游戏框（约 85vh，可全屏；手机上直接铺满并按横屏画，见 immerse）、状态行、“我的成绩”（学生页）。
 * 游戏文件：构建时加密成 /files/city-v16.bin（tools/city_site.py，沿用 protected_files.py），钥匙在本页加密的配置 CLASS_LIVE_CONFIG.cityGame 里。
 *   取密文（第一次下载后存进 Cache Storage，以后不再下载；网址带密文指纹，换了游戏文件才重新下载）→ Web Crypto 解密（AES-GCM）→ 在 <head> 后面插一小段配置
 *   window.CityGradeConfig = { storageScope, allowedParentOrigins: [] }（游戏自己那句 CityGradeConfig = CityGradeConfig || {…} 会保留它）→ 做成 Blob 地址放进框里。
 *   Blob 页和本站同源：游戏的来源检查（认 location.origin）照常通过；存档在本站的 localStorage——键 chapter8-city-operations-v15-six:scope:<scope>（进度）、
 *   city-grade-v1:xiangxin-city-ch08-six:<scope>（完成记录和待上报），公用模式退出时由 live-idle.js 清（清之前先叫一声，这里把没上报的补报一次）。
 *   游戏的内容和规则一概不改。
 * 成绩（游戏的 city-grade/v1 协议，见课程文件夹 城市经营/integration/对接说明.md）：游戏 ready（或框加载完）→ 发 bind；progress 只用来更新状态行，不入库；
 *   result → ck_city_submit（tools/cloudbase-pg-20261210-向新之城.sql）→ 后台确认存好（accepted、record_id 相同）才回 ack；失败不回（游戏留着，连上、联网或每 20 秒重发）；
 *   同一页里正在交的、交过的不重复交，被后台拒绝的（课堂已结束提交等）这一页里不再交。只认本框的窗口、本站的来源、本次的 scope。
 * 谁上报——只在 whoAmI() 一处判断（以后旁听等规矩改了只改这里）：
 *   正式登录本堂课的同学：ck_city_open 发 scope、课堂收成绩时握手上报；学生测试版（?preview=，老师的工作台账号）：握手，后台只核对不入库；
 *   旁听、只查看以前的课堂、请假补做、没登录本堂课、课堂已结束提交或已停止、后台还没开通：游戏自己的离线模式（scope=local，不握手、不上报），卡片上写明；
 *   投屏页（课堂完整版，配置里 cityGame.screen）：老师演示，同样离线模式、不上报。
 * 不计入题数、签到、作答完成、正确率和修为；没有“老师开始”的闸：课堂开着就能玩。
 * 教师工作台：ClassLiveCity.teacherRoom(…)（live-teacher.js 每次画课堂时调）——只在有这个游戏的章节的课堂显示“向新之城”标签；
 *   ck_city_stats 取全班成绩，window.CityReplay（工作台页里内嵌的复算脚本，含引擎，见 tools/city_site.py）逐条复算，表格、个人明细、导出 Excel／CSV。
 * 启动：不等 window 的 load（加密页自动解密时浏览器不再发 load）——脚本在页面末尾，卡片已经在了就马上开始；不在就等 DOMContentLoaded，6 秒兜底。
 */
(function () {
  'use strict';
  if (window.ClassLiveCity) return;
  const config = window.CLASS_LIVE_CONFIG || null;
  const PROTOCOL = 'city-grade/v1';
  const GAME_ID = 'xiangxin-city-ch08-six';
  const CITY = { industrial: '制造城', demand: '商贸城', service: '河湾城' };
  const PARTS = [['needs', '商品满足'], ['service', '最弱城区服务'], ['jobs', '就业'], ['fiscal', '财政收支'], ['environment', '环境']];
  const esc = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (value) => (value == null || value === '' || !Number.isFinite(Number(value)) ? '—' : String(Math.round(Number(value) * 100) / 100));
  const one = (value) => (Array.isArray(value) ? value[0] : value) || {};
  const load = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key) || 'null') || fallback; } catch (error) { return fallback; } };
  const errText = (problem) => String((problem && problem.message) || problem || '');
  const missing = (problem) => /PGRST202|42883|Could not find the function|未知的后台函数|does not exist/.test(errText(problem));
  const queueKey = (scope) => `city-grade-v1:${GAME_ID}:${scope}`;
  const stopEvents = (el) => ['click', 'keydown', 'keyup', 'pointerdown', 'mousedown', 'touchstart', 'wheel'].forEach((type) => el.addEventListener(type, (event) => event.stopPropagation()));

  // ---------- 谁能上报（只在这一处判断；以后旁听等规矩改了只改这里）----------
  // 返回 { kind, room, note }：kind＝live 正式上报（还要问后台 ck_city_open）、check 学生测试版（后台只核对）、local 只在本机玩（游戏的离线模式）、demo 投屏页演示
  // 本机身份的读法同 live-student.js（最近一次登录的那份，或首页按章节记的那份；只查看以前课堂的记号 classlive-view）
  function whoAmI() {
    if (config.cityGame && config.cityGame.screen) return { kind: 'demo', note: '投屏演示：游戏用离线模式，成绩不上报。同学们在自己的页面上玩，完成一局成绩自动记到这堂课，工作台这堂课的“向新之城”里看全班。' };
    const params = new URLSearchParams(location.search);
    const previewRoom = Number(params.get('preview')) || 0;
    if (previewRoom > 0) return { kind: 'check', room: previewRoom, note: '学生测试版：能玩；完成一局，成绩送后台核对，但不记入（王不凡不在点名册上）。' };
    const unit = config.unit || (window.ClassLive && window.ClassLive.unitOf ? window.ClassLive.unitOf() : '');
    const last = load('classlive-student', {});
    const own = load(`classlive-student:${config.course}:${unit}`, null);
    const identity = (last.course === config.course && last.chapter === unit) || !(own && own.classroom) ? last : own;
    const viewFlag = load(`classlive-view:${config.course}:${unit}`, null);
    const viewing = Boolean(viewFlag && (!identity.joined_at || Number(viewFlag.at) > Number(identity.joined_at)));
    const joined = !viewing && Boolean(identity.classroom && identity.name && identity.sid && identity.course === config.course && identity.chapter === unit);
    if (viewing) return { kind: 'local', note: '这是以前的课堂（只查看）：能玩，成绩只留在这台设备上，不上报。' };
    if (!joined) return { kind: 'local', note: '还没有登录本堂课：能玩，成绩不上报。从首页“我的课堂”进入本堂课以后再玩，成绩才会记下。' };
    if (identity.audit) return { kind: 'local', note: '你是旁听：能玩，成绩只留在这台设备上，不上报、不计入统计。' };
    if (identity.makeup) return { kind: 'local', note: '请假补做：经营游戏是课堂活动，补做时能玩，成绩不上报。' };
    return { kind: 'live', room: Number(identity.classroom) || 0 };
  }
  // 后台 ck_city_open 的回答换成上报方式：ok 且课堂收成绩才上报；别的情况一律离线模式，写明为什么
  const OPEN_NOTE = {
    audit: '你是旁听：能玩，成绩只留在这台设备上，不上报、不计入统计。',
    login: '要先从首页“我的课堂”重新进入本堂课（核对身份）：现在能玩，成绩不上报。',
    closed: '老师暂时关了学生登录：能玩，成绩不上报。',
    none: '找不到本堂课：能玩，成绩不上报。',
    unit: '本堂课不收这个游戏的成绩：能玩，成绩不上报。',
    shut: '这堂课已结束提交或已停止：能玩，成绩只留在这台设备上，不上报。',
    nosql: '成绩上报还没开通（课堂后台还没更新）：可以先玩，成绩只留在这台设备上。',
    offline: '暂时连不上课堂后台：可以先玩，成绩先留在这台设备上；连上以后再打开本页，没报上的会自动补报。',
  };
  const REJECT = {
    login: '没有记上：要先从首页“我的课堂”重新进入本堂课（核对身份）。',
    audit: '没有记上：旁听同学的成绩不上报。',
    closed: '没有记上：老师暂时关了学生登录。',
    room_closed: '没有记上：这堂课已结束提交或已停止。',
    unit: '没有记上：本堂课不收这个游戏的成绩。',
    none: '没有记上：找不到本堂课。',
    too_large: '没有记上：这条记录太大了。',
    scope: '没有记上：这一局不是在本堂课、用你的身份玩的。',
    invalid: '没有记上：成绩记录不合规矩（游戏文件可能被改过）。',
    conflict: '没有记上：同一局交过一份不一样的记录。',
    full: '没有记上：这堂课你已经交了很多局，后台不再收。',
  };

  // ---------- 游戏文件：取密文、解密、包一层配置 ----------
  const b64 = (text) => { const bin = atob(text); const out = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i); return out; };
  let plainCache = null;   // 解密后的游戏（这一页里再打开不用重新下载、解密）
  async function readBody(response, total, onProgress) {
    if (!(response.body && response.body.getReader)) return new Uint8Array(await response.arrayBuffer());
    const reader = response.body.getReader();
    const chunks = [];
    let got = 0;
    for (;;) {
      const part = await reader.read();
      if (part.done) break;
      chunks.push(part.value);
      got += part.value.length;
      onProgress(Math.min(99, Math.round(got / Math.max(1, total) * 100)));
    }
    const data = new Uint8Array(got);
    let offset = 0;
    chunks.forEach((chunk) => { data.set(chunk, offset); offset += chunk.length; });
    return data;
  }
  // 下载过的密文存进浏览器的 Cache Storage（缓存名 classlive-city）：浏览器的 HTTP 缓存对单个文件有大小上限，19 MB 常常存不下，第二次打开又要下载一遍；
  //   Cache Storage 按网址（带密文指纹）存，换了游戏文件网址就变、旧的删掉。存的是密文（钥匙只在本页加密的配置里），不是个人内容，公用模式退出也不清
  const STORE = 'classlive-city';
  async function storeOpen() { try { return window.caches && window.isSecureContext ? await caches.open(STORE) : null; } catch (error) { return null; } }
  async function gameBytes(meta, onProgress) {
    if (plainCache) return plainCache;
    if (!window.crypto || !window.crypto.subtle || !window.fetch || !window.Blob || !window.URL) throw new Error('这个浏览器不能打开游戏，请换用新版 Chrome、Edge 或 Safari。');
    const key = await crypto.subtle.importKey('raw', b64(meta.key), 'AES-GCM', false, ['decrypt']);
    const store = await storeOpen();
    // 依次：本机存过的 → 浏览器 HTTP 缓存或网络 → 绕过缓存再取一次（前面的解不开时）
    for (const source of ['store', 'http', 'reload']) {
      let data = null;
      if (source === 'store') {
        if (!store) continue;
        try { const hit = await store.match(meta.url); if (hit) data = new Uint8Array(await hit.arrayBuffer()); } catch (error) { data = null; }
        if (!data) continue;
        onProgress(100, 'cached');
      } else {
        const response = await fetch(meta.url, { cache: source === 'http' ? 'force-cache' : 'reload' });
        if (!response.ok) throw new Error(`下载没有成功（${response.status}）`);
        data = await readBody(response, meta.bytes, onProgress);
      }
      onProgress(100, 'decrypt');
      try {
        plainCache = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(meta.iv) }, key, data));
      } catch (error) {
        if (source === 'store') { try { await store.delete(meta.url); } catch (e) { /* 忽略 */ } continue; }
        if (source === 'reload') throw new Error('游戏文件解不开：请刷新页面再试。');
        continue;
      }
      if (source !== 'store' && store) {
        try {
          await store.put(meta.url, new Response(data, { headers: { 'Content-Type': 'application/octet-stream' } }));
          const mine = new URL(meta.url, location.href).href;
          (await store.keys()).forEach((req) => { if (req.url !== mine) store.delete(req); });   // 旧版本的游戏文件
        } catch (error) { /* 存不下（空间不够、无痕模式）：下次再下载 */ }
      }
      return plainCache;
    }
    throw new Error('游戏文件解不开');
  }
  // 在 <head> 后面插配置（不放在 doctype 前面：那样游戏会进怪异模式）。只在文件开头 64 KB 里按字节找（标签都是 ASCII，UTF-8 的多字节字符里不会有）
  function gameUrl(bytes, scope, audio) {
    const head = new TextDecoder('latin1').decode(bytes.subarray(0, Math.min(bytes.length, 65536)));
    const match = /<head[^>]*>/i.exec(head);
    if (!match) throw new Error('游戏文件不对（找不到 <head>）');
    const at = match.index + match[0].length;
    const cfg = new TextEncoder().encode(`\n<script>window.CityGradeConfig = ${JSON.stringify({ storageScope: scope, allowedParentOrigins: [] })};window.CityAudioSource = ${JSON.stringify(audio ? { base: location.origin + audio.base, key: audio.key, v: audio.v } : null)};</script>`);   // 配音按需取（阶段 400）
    return URL.createObjectURL(new Blob([bytes.subarray(0, at), cfg, bytes.subarray(at)], { type: 'text/html;charset=utf-8' }));
  }

  // ---------- 卡片（学生页、投屏页）----------
  const cards = [];
  function mount(card) {
    if (card.dataset.cityReady) return;
    card.dataset.cityReady = '1';
    const meta = config.cityGame || {};
    const me = whoAmI();
    const screen = me.kind === 'demo';
    const st = { card, meta, me, kind: me.kind, room: me.room || 0, scope: 'local', open: false, mine: null, frame: null, url: '', bound: false,
      inflight: new Set(), accepted: new Set(), rejected: new Map(), last: '', progress: null };
    cards.push(st);
    const crestSvg = `<svg viewBox="0 0 48 48" aria-hidden="true"><ellipse cx="24" cy="39" rx="19" ry="5.5" fill="#17443d" opacity=".28"/><path d="M5 35l19-9 19 9-19 9Z" fill="#e9d399" stroke="#fff7dc" stroke-width="1.2"/><path d="M7 33l17-8 17 8-17 8Z" fill="#85c489"/><rect x="12" y="18" width="9" height="15" rx="1" fill="#fff6df" stroke="#1e4e46" stroke-width="1.4"/><path d="M12 18l4.5-3.5L21 18Z" fill="#df8859"/><rect x="22" y="12" width="11" height="20" rx="1" fill="#e3f3ee" stroke="#1e4e46" stroke-width="1.4"/><rect x="25" y="16" width="2.2" height="3" fill="#46969c"/><rect x="29" y="16" width="2.2" height="3" fill="#46969c"/><rect x="25" y="21" width="2.2" height="3" fill="#f0be59"/><rect x="29" y="21" width="2.2" height="3" fill="#46969c"/><circle cx="36" cy="28" r="4" fill="#f3a6bb"/></svg>`;
    card.innerHTML = `<div class="cg">
      <div class="cg-hero">
        <span class="cg-crest" aria-hidden="true">${crestSvg}</span>
        <div class="cg-hero-body">
          <div class="cg-route" aria-hidden="true">
            <span class="cg-step"><i>01</i>制造城 · 引导教学</span><span class="cg-arrow">→</span>
            <span class="cg-step is-ch1"><i>02</i>商贸城 · 独立挑战</span><span class="cg-arrow">→</span>
            <span class="cg-step is-ch2"><i>03</i>河湾城 · 独立挑战</span>
            <span class="cg-score-chip">满分 100（经营 60＋知识 40）</span>
          </div>
          <p class="cg-intro">先做<b>制造城教学案例</b>：跟着引导走完六个季度、答四道题，不计分；再挑战<b>商贸城</b>和<b>河湾城</b>，各六个季度＋四道题，满分 100 分（经营 60＋知识 40）。${screen
            ? '同学们在自己的页面上玩，完成一局成绩自动记到这堂课，可以反复挑战。' : '完成一局，成绩自动记到这堂课；可以反复挑战，老师看得到每一次的成绩。'}</p>
          <p class="cg-mode" data-cg-mode hidden></p>
          <div class="cg-start" data-cg-start>
            <button type="button" class="cg-go" data-cg-go>${screen ? '打开游戏演示' : '开始游戏'}</button>
            <span class="cg-size">${PHONE() ? '点了会铺满屏幕，把手机横过来玩' : HAND() ? '点了会铺满屏幕' : `约 ${esc(meta.size || 1)} MB`}；配音播到哪段取哪段</span>
            <div class="cg-load" data-cg-load hidden><div class="cg-bar"><i data-cg-bar></i></div><span data-cg-load-text></span></div>
          </div>
        </div>
      </div>
      <p class="cg-status" data-cg-status role="status" aria-live="polite"></p>
      <div class="cg-stage" data-cg-stage hidden>
        <div class="cg-tools"><button type="button" data-cg-full>全屏</button><button type="button" data-cg-close>收起游戏</button>
          <small>进度自动保存在这台设备上 · 游戏顶栏可切换 ☀️晴昼 / 🌇晚霞 / 🌙夜景。</small></div>
        <div class="cg-box" data-cg-box><button type="button" class="cg-exit" data-cg-exit hidden>退出全屏</button></div>
      </div>
      <div class="cg-mine" data-cg-mine hidden></div>
    </div>`;
    stopEvents(card);   // 卡片里的点击、按键不传给页面（页面的“点空白翻节”、上下键翻节）
    const $ = (selector) => card.querySelector(selector);
    st.$ = $;
    $('[data-cg-go]').addEventListener('click', () => start(st));
    $('[data-cg-close]').addEventListener('click', () => closeGame(st));
    $('[data-cg-full]').addEventListener('click', () => fullscreen(st, true));
    $('[data-cg-exit]').addEventListener('click', () => fullscreen(st, false));
    if (me.note) note(st, me.note);
    if (!meta.url || !meta.key || !meta.iv) {
      $('[data-cg-go]').disabled = true;
      status(st, '本页没有带上游戏文件，暂时打不开。', 'warn');
      return;
    }
    if (st.kind === 'live' || st.kind === 'check') openRoom(st);
  }
  const note = (st, text) => { const el = st.$('[data-cg-mode]'); el.textContent = text || ''; el.hidden = !text; };
  function status(st, text, tone) {
    const el = st.$('[data-cg-status]');
    el.textContent = text || '';
    el.classList.toggle('is-ok', tone === 'ok');
    el.classList.toggle('is-warn', tone === 'warn');
  }

  // 问后台：这位同学这堂课的 scope、课堂收不收成绩、我的成绩概要
  let backend = null;
  const getBackend = () => { if (!backend && window.ClassLive) { try { backend = window.ClassLive.create(config); } catch (error) { backend = null; } } return backend; };
  async function openRoom(st) {
    const be = getBackend();
    if (!be || !st.room) { st.kind = 'local'; note(st, OPEN_NOTE.offline); return; }
    let res = null;
    try {
      res = one(await be.rpc('ck_city_open', { p_classroom: st.room }));
    } catch (error) {
      st.kind = st.kind === 'check' ? 'local' : 'retry';
      note(st, missing(error) ? OPEN_NOTE.nosql : OPEN_NOTE.offline);
      if (missing(error)) st.kind = 'local';
      return;
    }
    if (res.status !== 'ok' || !/^r\d+-[0-9a-f]{24}$/.test(String(res.scope || ''))) {
      st.kind = 'local';
      note(st, OPEN_NOTE[res.status] || OPEN_NOTE.none);
      return;
    }
    st.scope = res.scope;
    st.open = Boolean(res.open);
    if (!st.open) { st.kind = 'local'; st.scope = 'local'; note(st, OPEN_NOTE.shut); return; }
    if (st.kind === 'live') { note(st, ''); paintMine(st, res.mine); status(st, '已连接课堂：完成一局，成绩自动上报。', 'ok'); }
    else status(st, '学生测试版：已连接后台（只核对、不记入）。', 'ok');
    flushQueue(st, 'open');   // 以前没报上的（这台设备上游戏留着的），不用开游戏就先补报
  }

  // “我的成绩”：两城各自最高、最近、挑战次数，制造城做完没有
  function paintMine(st, mine) {
    if (!mine || st.kind !== 'live') return;
    st.mine = mine;
    const box = st.$('[data-cg-mine]');
    const row = (city) => {
      const c = mine[city] || {};
      const best = c.best != null ? `<b title="经营 ${esc(num(c.best_ops))}＋知识 ${esc(num(c.best_know))}">${esc(num(c.best))}</b>` : '—';
      return `<tr><th>${CITY[city]}</th><td>${best}</td><td>${esc(num(c.last))}</td><td>${esc(Number(c.count) || 0)}</td></tr>`;
    };
    box.innerHTML = `<h4>我的成绩<small>这堂课，以老师后台收到的为准</small></h4>
      <table><thead><tr><th>城市</th><th>最高</th><th>最近</th><th>挑战次数</th></tr></thead><tbody>
      <tr><th>制造城 · 教学案例</th><td colspan="3">${mine.tutorial ? '<span class="is-done">已做完</span>' : '<span class="is-todo">还没做完</span>'}</td></tr>
      ${row('demand')}${row('service')}</tbody></table>
      <p>满分 100 分＝经营 60＋知识 40。可以反复挑战，每一局都记下；老师看得到每一次的成绩。</p>`;
    box.hidden = false;
  }

  // ---------- 开始、收起、全屏 ----------
  async function start(st) {
    const go = st.$('[data-cg-go]');
    if (go.disabled) return;
    go.disabled = true;
    try {
      if (st.kind === 'retry') { st.kind = 'live'; await openRoom(st); if (st.kind === 'retry') { st.kind = 'local'; st.scope = 'local'; } }
      const load = st.$('[data-cg-load]');
      const bar = st.$('[data-cg-bar]');
      const text = st.$('[data-cg-load-text]');
      load.hidden = false;
      const bytes = await gameBytes(st.meta, (pct, phase) => {
        bar.style.width = `${pct}%`;
        text.textContent = phase === 'decrypt' || phase === 'cached' ? '正在打开……' : `正在下载 ${pct}%……`;
      });
      text.textContent = '正在打开……';
      const reporting = st.kind === 'live' || st.kind === 'check';
      const scope = reporting ? st.scope : 'local';
      if (st.url) URL.revokeObjectURL(st.url);
      st.url = gameUrl(bytes, scope, st.meta.audio);
      const frame = document.createElement('iframe');
      frame.title = '经营游戏 · 向新之城';
      frame.setAttribute('allow', 'fullscreen; autoplay');
      frame.setAttribute('allowfullscreen', '');
      st.frame = frame;
      st.bound = false;
      if (reporting) listen(st, frame, scope);
      frame.addEventListener('load', () => { if (reporting && !st.bound) send(st, 'bind'); watchActivity(frame); if (inGameExit(st)) st.$('[data-cg-exit]').hidden = true; });
      frame.src = st.url;
      st.$('[data-cg-box]').appendChild(frame);
      st.$('[data-cg-stage]').hidden = false;
      st.$('[data-cg-start]').hidden = true;
      load.hidden = true;
      bar.style.width = '0';
      if (HAND()) fullscreen(st, true);   // 手机、平板：点“开始”就铺满屏幕；手机竖着拿也按横屏画（阶段 400）
      if (!reporting) status(st, st.kind === 'demo' ? '游戏已打开（演示，不上报）。' : '游戏已打开：这里玩的成绩只留在这台设备上，不上报。');
      else status(st, '正在连接游戏……');
    } catch (error) {
      st.$('[data-cg-load]').hidden = true;
      status(st, `游戏没有打开：${errText(error)}`, 'warn');
    } finally {
      go.disabled = false;
    }
  }
  // 公用模式的自动退出（live-idle.js）只看本页上的点击、按键：在游戏框里玩，事件不会传到本页。框和本站同源，在框里挂同样的监听，
  // 有操作就告诉 ClassIdle“现在有人在用”，免得同学正玩着游戏，30 分钟一到被当成没人用而退出
  function watchActivity(frame) {
    try {
      const w = frame.contentWindow;
      if (!w || w.__cityIdleWatch) return;
      w.__cityIdleWatch = true;
      const touch = () => { if (window.ClassIdle && typeof window.ClassIdle.touch === 'function') window.ClassIdle.touch(true); };
      ['pointerdown', 'keydown', 'touchstart', 'wheel'].forEach((type) => w.addEventListener(type, touch, { capture: true, passive: true }));
    } catch (error) { /* 拿不到框里的窗口：不管 */ }
  }
  function closeGame(st) {
    if (document.fullscreenElement) { try { document.exitFullscreen(); } catch (error) { /* 忽略 */ } }
    fullscreen(st, false);
    if (immersed === st) immerse(st, false);
    if (st.frame) { st.frame.remove(); st.frame = null; }
    if (st.url) { URL.revokeObjectURL(st.url); st.url = ''; }
    st.bound = false;
    st.$('[data-cg-stage]').hidden = true;
    st.$('[data-cg-start]').hidden = false;
    st.$('[data-cg-go]').textContent = st.kind === 'demo' ? '再打开游戏演示' : '继续游戏';
    if (st.kind === 'live') status(st, '游戏已收起：进度保存在这台设备上，点“继续游戏”接着玩。');
  }
  // ---- 手机（2026-12-17 阶段 400，老师：“手机上的体验不是很好，因为画面很小……是不是横屏可以显示更多？可以参照一些手游的布局”）----
  // 铺满窗口；手机竖着拿时把整个框转 90 度，按横屏画（同手游：不用管系统的“锁定竖屏”）；系统自己转过来了就不再转。游戏里有“竖着玩／横着玩”按钮，选过的记在本机
  const PHONE = () => (navigator.maxTouchPoints > 0 || 'ontouchstart' in window) && Math.min(window.screen.width || 9999, window.screen.height || 9999) <= 520;
  // 平板（手指操作为主）也直接铺满，只是不转画面；不用系统自带的全屏：iPad 上会在左上角多出一个系统的“×”，压住游戏的按钮
  const HAND = () => PHONE() || ((navigator.maxTouchPoints > 0 || 'ontouchstart' in window) && Boolean(window.matchMedia) && window.matchMedia('(pointer: coarse)').matches);
  const TURN = 'classlive-city-upright';   // '1'＝喜欢竖着玩
  const upright = () => { try { return localStorage.getItem(TURN) === '1'; } catch (error) { return false; } };
  const inGameExit = (st) => { try { return Boolean(st.frame && st.frame.contentDocument.getElementById('mExit')); } catch (error) { return false; } };
  let immersed = null;
  function fit() {
    if (!immersed) return;
    const box = immersed.$('[data-cg-box]');
    const w = window.innerWidth;
    const h = window.innerHeight;
    const turned = PHONE() && h > w && !upright();
    box.classList.toggle('is-turned', turned);
    box.style.width = `${turned ? h : w}px`;
    box.style.height = `${turned ? w : h}px`;
    box.style.transform = turned ? `translateX(${w}px) rotate(90deg)` : '';
  }
  window.addEventListener('resize', fit);
  window.addEventListener('orientationchange', () => setTimeout(fit, 250));
  if (window.visualViewport) window.visualViewport.addEventListener('resize', fit);
  function immerse(st, on) {
    const box = st.$('[data-cg-box]');
    immersed = on ? st : null;
    box.classList.toggle('is-max', on);
    document.documentElement.classList.toggle('cg-immersed', on);
    if (on) { document.documentElement.style.overflow = 'hidden'; fit(); } else { document.documentElement.style.removeProperty('overflow'); box.classList.remove('is-turned'); ['width', 'height', 'transform'].forEach((k) => box.style.removeProperty(k)); }
    st.$('[data-cg-exit]').hidden = !on || inGameExit(st);
  }
  // 游戏里的“退出”“竖着玩”按钮叫这两个（city_shell.js）
  const leave = () => { if (immersed) fullscreen(immersed, false); };
  const turn = () => { try { localStorage.setItem(TURN, upright() ? '0' : '1'); } catch (error) { /* 记不住就只管这一次 */ } fit(); };
  function fullscreen(st, on) {
    const box = st.$('[data-cg-box]');
    const exit = st.$('[data-cg-exit]');
    if (HAND()) { immerse(st, on); return; }
    if (!on) {
      box.classList.remove('is-max');
      exit.hidden = true;
      document.documentElement.style.removeProperty('overflow');
      if (document.fullscreenElement === box) { try { document.exitFullscreen(); } catch (error) { /* 忽略 */ } }
      return;
    }
    const request = box.requestFullscreen || box.webkitRequestFullscreen;
    const fallback = () => { box.classList.add('is-max'); exit.hidden = false; document.documentElement.style.overflow = 'hidden'; };
    if (request) {
      try {
        const done = request.call(box);
        if (done && done.catch) done.catch(fallback);
      } catch (error) { fallback(); }
    } else fallback();   // 苹果手机：网页不能真全屏，铺满窗口
  }

  // ---------- 和游戏通信（city-grade/v1）----------
  function send(st, type, more) {
    if (!st.frame || !st.frame.contentWindow) return;
    try { st.frame.contentWindow.postMessage({ protocol: PROTOCOL, type, scope: st.scope, ...(more || {}) }, location.origin); } catch (error) { /* 忽略 */ }
  }
  function listen(st, frame, scope) {
    const onMessage = (event) => {
      if (st.frame !== frame || event.source !== frame.contentWindow || event.origin !== location.origin) return;   // 只认本框、本站来源
      const m = event.data;
      if (!m || typeof m !== 'object' || m.protocol !== PROTOCOL || m.scope !== scope) return;
      if (m.type === 'ready') { if (!st.bound) send(st, 'bind'); return; }
      if (m.type === 'bound' || m.type === 'status') {
        st.bound = true;
        const s = m.status || {};
        if (m.type === 'bound') status(st, `${st.kind === 'check' ? '学生测试版：已连接（成绩只核对、不记入）' : '已连接课堂：完成一局，成绩自动上报'}${s.pending ? `；还有 ${s.pending} 局等着上报` : ''}。`, 'ok');
        return;
      }
      if (m.type === 'progress') { progress(st, m.progress || {}); return; }
      if (m.type === 'result') { submit(st, m.record, true); return; }
      if (m.type === 'reset') status(st, '游戏恢复了初始状态（只清这台设备上的进度，已经记下的成绩不受影响）。');
    };
    window.addEventListener('message', onMessage);
  }
  // 游戏进行中（只更新状态行，不入库）
  function progress(st, p) {
    st.progress = p;
    if (p.status === 'completed') return;   // 完成的由 result 报
    const city = CITY[p.city_id] || '';
    if (!city) return;
    const what = p.mode === 'tutorial' ? `${city}教学案例` : `${city}挑战`;
    status(st, `正在玩：${what}，第 ${Number(p.quarters_completed) || 0}／${Number(p.quarters_total) || 6} 季，答题 ${Number(p.questions_answered) || 0}／${Number(p.questions_total) || 4}。`
      + (st.kind === 'check' ? '（测试版：只核对、不记入）' : ''), 'ok');
  }
  const resultText = (st, r, res) => {
    const city = CITY[r.city_id] || '';
    const s = r.score;
    const what = r.mode === 'tutorial' ? `${city}教学案例做完了（练习答对 ${esc((r.practice && r.practice.correct_count) ?? '—')} 题，不计分）` : `${city} ${num(s && s.total)} 分（经营 ${num(s && s.operations)}＋知识 ${num(s && s.knowledge)}）`;
    if (res && res.preview) return `学生测试版：后台核对通过，没有记入——${what}。`;
    return `已上报：${what}。${res && res.duplicate ? '（这一局以前已经记下了）' : ''}`;
  };
  // 交一局：后台确认存好才回游戏 ack；fromGame＝游戏发来的（要回 ack），否则是不开游戏、直接从本机队列补报的
  async function submit(st, record, fromGame) {
    if (!record || typeof record !== 'object' || record.game_id !== GAME_ID || record.scope !== st.scope || typeof record.record_id !== 'string') return;
    const id = record.record_id;
    if (st.accepted.has(id)) { if (fromGame) send(st, 'ack', { record_id: id }); return; }
    if (st.inflight.has(id) || st.rejected.has(id)) return;
    if (!(st.kind === 'live' || st.kind === 'check')) return;
    const be = getBackend();
    if (!be) return;
    st.inflight.add(id);
    try {
      const res = one(await be.rpc('ck_city_submit', { p_classroom: st.room, p_record: record }));
      if (res.accepted === true && res.record_id === id) {
        st.accepted.add(id);
        if (fromGame) send(st, 'ack', { record_id: id });
        if (res.mine) paintMine(st, res.mine);
        status(st, resultText(st, record, res), 'ok');
      } else {
        const reason = String(res.reason || '');
        st.rejected.set(id, reason);   // 这一页里不再交（游戏自己留着，下次进本堂课还会再试）
        status(st, `${CITY[record.city_id] || ''}这一局${REJECT[reason] || '没有记上。'}${res.detail ? `（${res.detail}）` : ''}`, 'warn');
      }
    } catch (error) {
      status(st, missing(error) ? '成绩上报还没开通（课堂后台还没更新）：这一局先留在这台设备上。'
        : '成绩还没上报成功（网络不通？）：先留在这台设备上，连上以后会自动补报。', 'warn');
    } finally {
      st.inflight.delete(id);
    }
  }
  // 不开游戏，直接把本机队列里没确认的补报一次（打开本页、快要自动退出、注销登录、联网时）
  function flushQueue(st, why) {
    if (!(st.kind === 'live' || st.kind === 'check') || !/^r\d+-/.test(st.scope)) return 0;
    if (st.bound) { send(st, 'retry'); return 0; }   // 游戏开着：叫游戏自己重发（它会等后台确认再记“已确认”）
    let queue = {};
    try { queue = JSON.parse(localStorage.getItem(queueKey(st.scope)) || '{}') || {}; } catch (error) { queue = {}; }
    const pending = Object.values(queue).filter((x) => x && x.record && !x.acknowledged).map((x) => x.record);
    pending.forEach((record) => submit(st, record, false));
    if (pending.length && why !== 'open') status(st, `正在补报这台设备上没报上的 ${pending.length} 局……`);
    return pending.length;
  }
  function flushAll(why) { return cards.reduce((n, st) => n + flushQueue(st, why), 0); }
  window.addEventListener('online', () => cards.forEach((st) => { if (st.kind === 'retry') { st.kind = 'live'; openRoom(st); } else flushQueue(st, 'online'); }));
  // 公用模式要退出、要清本机内容了（live-idle.js 的钩子）：先补报一次（只叫、不等，退出照常进行）
  if (window.ClassIdle && typeof window.ClassIdle.beforeClear === 'function') window.ClassIdle.beforeClear((when) => flushAll(when));
  // 章节页的“注销登录”：它先让后台忘掉这台设备（之后就交不上了），所以在它之前（捕获阶段）先补报
  document.addEventListener('click', (event) => { if (event.target && event.target.closest && event.target.closest('[data-cl-switch]')) flushAll('signout'); }, true);

  // ---------- 教师工作台：这堂课的“向新之城” ----------
  const T = { ctx: null, data: null, loading: false, sort: 'no', q: '', bound: false, open: null, replay: new Map() };
  const TEACHER_CSS = `
  .tw-city-table tbody tr[data-city-sid] { cursor: pointer; }
  .tw-city-table tbody tr[data-city-sid]:hover, .tw-city-table tbody tr.is-open { background: #f1f7f4; }
  .tw-city-table th[data-city-sort] { cursor: pointer; white-space: nowrap; }
  .tw-city-detail > td { padding: 6px 10px 14px !important; background: #fbfaf6; }
  .tw-city-detail .tw-table { margin: 0; font-size: 13.5px; }
  .tw-muted { color: #8a7f74; }
  .tw-city-ok { color: #1f5a50; font-weight: 700; }
  .tw-city-bad { color: #a4492d; font-weight: 700; }`;
  let teacherStyled = false;
  function teacherRoom(ctx) {
    T.ctx = ctx;
    if (!teacherStyled) { teacherStyled = true; const style = document.createElement('style'); style.textContent = TEACHER_CSS; document.head.appendChild(style); }
    const tab = document.querySelector('[data-tab="city"]');
    const panel = document.querySelector('[data-panel="city"]');
    if (!tab || !panel) return;
    const units = (ctx.course && ctx.course.city && ctx.course.city.units) || [];
    const on = Boolean(ctx.room && units.includes(ctx.room.chapter));
    tab.hidden = !on;
    if (!on) {
      if (tab.getAttribute('aria-selected') === 'true') { const first = document.querySelector('[data-tab="checkins"]'); if (first) first.click(); }
      return;
    }
    if (!T.bound) {
      T.bound = true;
      tab.addEventListener('click', () => teacherLoad(false));
      panel.querySelector('[data-city-refresh]').addEventListener('click', () => teacherLoad(true));
      panel.querySelector('[data-city-search]').addEventListener('input', (event) => { T.q = event.target.value.trim(); teacherPaint(); });
      panel.querySelector('[data-city-xlsx]').addEventListener('click', () => teacherExport('xlsx'));
      panel.querySelector('[data-city-csv]').addEventListener('click', () => teacherExport('csv'));
      panel.addEventListener('click', (event) => {
        const head = event.target.closest('[data-city-sort]');
        if (head) { T.sort = T.sort === head.dataset.citySort ? `-${head.dataset.citySort}` : head.dataset.citySort; teacherPaint(); return; }
        const row = event.target.closest('[data-city-sid]');
        if (row) { T.open = T.open === row.dataset.citySid ? null : row.dataset.citySid; teacherPaint(); }
      });
    }
    if (T.data && T.data.classroom !== Number(ctx.room.id)) { T.data = null; T.open = null; }
    if (!panel.hidden) teacherLoad(false);
    else if (!T.data) { const root = panel.querySelector('[data-city-root]'); if (root) root.innerHTML = ''; }
  }
  async function teacherLoad(force) {
    const ctx = T.ctx;
    const panel = document.querySelector('[data-panel="city"]');
    if (!ctx || !ctx.room || !panel || T.loading) return;
    if (T.data && T.data.classroom === Number(ctx.room.id) && !force) { teacherPaint(); return; }
    const say = (text) => { panel.querySelector('[data-city-status]').textContent = text; };
    T.loading = true;
    say('正在读取……');
    try {
      const res = one(await ctx.backend.rpc('ck_city_stats', { p_classroom: Number(ctx.room.id) }));
      if (res.status !== 'ok') throw new Error(res.status === 'none' ? '找不到这堂课' : '读取失败');
      T.data = { ...res, classroom: Number(ctx.room.id), at: Date.now() };
      T.replay = new Map();
      (res.records || []).forEach((r) => T.replay.set(r.id, window.CityReplay ? window.CityReplay.verify(r.record) : null));
      teacherPaint();
    } catch (error) {
      say(missing(error) ? '“向新之城”的成绩要先在云开发 SQL 编辑器执行 tools/cloudbase-pg-20261210-向新之城.sql（可重复执行，不删不改任何数据）。'
        : `读取失败：${errText(error)}`);
    } finally {
      T.loading = false;
    }
  }
  const twoAvg = (s) => (s.demand && s.demand.best != null && s.service && s.service.best != null ? (Number(s.demand.best) + Number(s.service.best)) / 2 : null);
  function teacherRows() {
    const d = T.data;
    const q = T.q.toLowerCase();
    const rows = (d.students || []).filter((s) => !q || `${s.name} ${s.sid} ${s.class || ''}`.toLowerCase().includes(q));
    const key = T.sort.replace(/^-/, '');
    const dir = T.sort.startsWith('-') ? -1 : 1;
    const val = (s) => ({ no: s.listed ? Number(s.no) || 0 : 1e6, name: s.name, tutorial: s.tutorial ? 1 : 0, dbest: s.demand && s.demand.best, dlast: s.demand && s.demand.last, dcount: s.demand && s.demand.count,
      sbest: s.service && s.service.best, slast: s.service && s.service.last, scount: s.service && s.service.count, avg: twoAvg(s) }[key]);
    return rows.slice().sort((a, b) => {
      const x = val(a); const y = val(b);
      if (x == null && y == null) return 0;
      if (x == null) return 1;
      if (y == null) return -1;
      return (typeof x === 'string' ? x.localeCompare(y, 'zh') : Number(x) - Number(y)) * dir;
    });
  }
  function teacherPaint() {
    const panel = document.querySelector('[data-panel="city"]');
    const d = T.data;
    if (!panel || !d) return;
    const root = panel.querySelector('[data-city-root]');
    const sum = d.summary || {};
    const listed = (d.students || []).filter((s) => s.listed);
    const recs = d.records || [];
    const bad = recs.filter((r) => { const v = T.replay.get(r.id); return v && !v.ok; });
    const city = (key) => sum[key] || {};
    const ICON = { people: '<path d="M15.5 19v-1.4a3.6 3.6 0 0 0-3.6-3.6H7.1a3.6 3.6 0 0 0-3.6 3.6V19"/><circle cx="9.5" cy="7.8" r="3.3"/>',
      learn: '<path d="M4 6.5 12 3l8 3.5-8 3.5z"/><path d="M7 8.2v4.6c0 1.6 2.2 3 5 3s5-1.4 5-3V8.2"/>',
      city: '<path d="M3.5 20.5h17"/><path d="M5.5 20.5V9.5l5-3v14"/><path d="M10.5 20.5V4.5h8v16"/><path d="M13 8h3M13 11.5h3M13 15h3"/>',
      both: '<circle cx="12" cy="12" r="8.5"/><path d="m8.3 12.3 2.5 2.5 5-5.2"/>' };
    const card = (label, value, icon, cls) => `<div class="tw-stat${cls ? ` ${cls}` : ''}"><i class="tw-stat-ico" aria-hidden="true"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICON[icon]}</svg></i><b>${esc(value)}</b><span>${esc(label)}</span></div>`;
    const avgLine = (key, name) => (city(key).done ? `${name}：平均 ${num(city(key).avg)}、中位数 ${num(city(key).median)}、最高 ${num(city(key).max)}` : `${name}：还没有人完成`);
    const th = (key, label) => `<th data-city-sort="${key}" title="点一下按这一列排序">${label}${T.sort.replace(/^-/, '') === key ? (T.sort.startsWith('-') ? ' ↓' : ' ↑') : ''}</th>`;
    const cell = (c) => `<td>${c && c.best != null ? `<b>${esc(num(c.best))}</b>` : '<span class="tw-muted">未完成</span>'}</td><td>${esc(num(c && c.last))}</td><td>${esc((c && c.count) || 0)}</td>`;
    const detail = (s) => {
      const mine = recs.filter((r) => r.sid === s.sid);
      if (!mine.length) return `<tr class="tw-city-detail"><td colspan="11">这位同学这堂课还没有完成过一局。</td></tr>`;
      const lines = mine.map((r, i) => {
        const v = T.replay.get(r.id);
        const check = !window.CityReplay ? '工作台没带复算脚本' : !v ? '—' : v.ok ? '<span class="tw-city-ok">一致</span>' : `<span class="tw-city-bad" title="${esc(v.why)}">复算不一致</span>`;
        const parts = r.graded ? PARTS.map(([k, label]) => `${label} ${esc(num(r.parts && r.parts[k]))}`).join('、') : '不计分';
        return `<tr><td>${i + 1}</td><td>${esc(new Date(r.at).toLocaleString('zh-CN', { hour12: false }))}</td><td>${esc(CITY[r.city] || r.city)}${r.mode === 'tutorial' ? ' · 教学案例' : ''}</td>
          <td>${r.graded ? `<b>${esc(num(r.total))}</b>` : '—'}</td><td>${r.graded ? esc(num(r.operations)) : '—'}</td><td>${esc(num(r.knowledge))}</td><td>${esc(r.correct ?? '—')}／4</td><td>${parts}</td><td>${check}</td></tr>`;
      }).join('');
      return `<tr class="tw-city-detail"><td colspan="11"><div class="tw-scroll"><table class="tw-table"><thead><tr><th>#</th><th>完成时间</th><th>城市</th><th>总分</th><th>经营</th><th>知识</th><th>答对</th><th>五项经营分</th><th>复算</th></tr></thead><tbody>${lines}</tbody></table></div></td></tr>`;
    };
    const rows = teacherRows();
    root.innerHTML = `<div class="tw-strip">${card('点名册人数', sum.roster || 0, 'people')}${card('做完制造城教学案例', sum.tutorial_done || 0, 'learn')}
        ${card('完成商贸城', city('demand').done || 0, 'city')}${card('完成河湾城', city('service').done || 0, 'city')}${card('两城都完成', sum.both_done || 0, 'both', 'is-done')}</div>
      <p class="tw-hint">各城按每位同学的最高分统计（只算点名册上的同学）——${esc(avgLine('demand', '商贸城'))}；${esc(avgLine('service', '河湾城'))}。</p>
      ${bad.length ? `<p class="tw-hint tw-city-bad">有 ${bad.length} 条复算不一致（点姓名看明细）：学生报上来的分数和按他的决策、首答重算的不一样，可能是游戏文件被改过。</p>` : ''}
      <div class="tw-scroll"><table class="tw-table tw-city-table"><thead><tr>${th('no', '#')}<th>学号</th>${th('name', '姓名')}${th('tutorial', '制造城')}
        ${th('dbest', '商贸城最高')}${th('dlast', '最近')}${th('dcount', '次数')}${th('sbest', '河湾城最高')}${th('slast', '最近')}${th('scount', '次数')}${th('avg', '两城最高的平均')}</tr></thead>
      <tbody>${rows.map((s) => `<tr data-city-sid="${esc(s.sid)}" class="${T.open === s.sid ? 'is-open' : ''}" title="点一下看这位同学每一局的明细"><td>${s.listed ? esc(s.no) : '名单外'}</td><td>${esc(s.sid)}</td><td>${esc(s.name)}</td>
          <td>${s.tutorial ? '已做完' : '<span class="tw-muted">没做完</span>'}</td>${cell(s.demand)}${cell(s.service)}<td>${twoAvg(s) == null ? '<span class="tw-muted">—</span>' : `<b>${esc(num(twoAvg(s)))}</b>`}</td></tr>${T.open === s.sid ? detail(s) : ''}`).join('')}</tbody></table></div>`;
    panel.querySelector('[data-city-status]').textContent = `${listed.length ? '' : '本班还没有点名册。'}共 ${recs.length} 局（含制造城教学案例）；${d.open ? '课堂开着，学生还能继续玩、继续交。' : '课堂已结束提交或已停止，不再收成绩。'}`
      + `读取于 ${new Date(d.at).toLocaleTimeString('zh-CN', { hour12: false })}。${window.CityReplay ? `复算用引擎 ${window.CityReplay.modelVersion}／${window.CityReplay.scoringVersion}。` : '这一版工作台没带复算脚本，不做复算。'}`;
  }
  function teacherExport(kind) {
    const d = T.data;
    const ctx = T.ctx;
    if (!d || !ctx) { if (window.ClassLive && window.ClassLive.alert) window.ClassLive.alert({ eyebrow: '向新之城', title: '尚未读取成绩', message: '请先打开“向新之城”标签读取本班成绩，再进行导出。', tone: 'info', icon: 'info' }); else window.alert('先打开“向新之城”读取成绩。'); return; }
    const O = ctx.office || (window.ClassLive && window.ClassLive.office);
    const people = [['#', '学号', '姓名', '班级', '制造城教学案例', '商贸城最高', '商贸城最近', '商贸城次数', '商贸城最高那次的经营分', '商贸城最高那次的知识分',
      '河湾城最高', '河湾城最近', '河湾城次数', '河湾城最高那次的经营分', '河湾城最高那次的知识分', '两城最高的平均']];
    const n = (v) => (v == null || v === '' ? '' : Number(v));
    (d.students || []).forEach((s) => people.push([s.listed ? Number(s.no) || '' : '名单外', s.sid, s.name, s.class || '', s.tutorial ? '已做完' : '没做完',
      n(s.demand && s.demand.best), n(s.demand && s.demand.last), Number((s.demand && s.demand.count) || 0), n(s.demand && s.demand.best_ops), n(s.demand && s.demand.best_know),
      n(s.service && s.service.best), n(s.service && s.service.last), Number((s.service && s.service.count) || 0), n(s.service && s.service.best_ops), n(s.service && s.service.best_know), n(twoAvg(s))]));
    const each = [['学号', '姓名', '完成时间', '城市', '模式', '总分', '经营分', '知识分', '答对题数', ...PARTS.map(([, label]) => label), '复算', 'record_id']];
    (d.records || []).forEach((r) => {
      const v = T.replay.get(r.id);
      each.push([r.sid, r.name, new Date(r.at).toLocaleString('zh-CN', { hour12: false }), CITY[r.city] || r.city, r.mode === 'tutorial' ? '教学案例（不计分）' : '挑战',
        n(r.total), n(r.operations), n(r.knowledge), n(r.correct), ...PARTS.map(([k]) => n(r.parts && r.parts[k])), !v ? '' : v.ok ? '一致' : `不一致：${v.why}`, r.record_id]);
    });
    const stem = `${(ctx.course && ctx.course.title) || '习近平经济思想概论'}_${(ctx.klass && ctx.klass.name) || ''}_${(ctx.room && ctx.room.name) || ''}_向新之城成绩_${window.ClassLive.today()}`.replace(/[\\/:*?"<>|\s]+/g, '_');
    if (kind === 'csv') {
      const csv = people.map((row) => row.map((v) => { const s = String(v == null ? '' : v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(',')).join('\r\n');
      O.save(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }), `${stem}.csv`);
      return;
    }
    O.save(O.xlsxBook([{ name: '每位同学', rows: people, widths: [6, 14, 10, 10, 12, 10, 10, 8, 12, 12, 10, 10, 8, 12, 12, 12] },
      { name: '每一局', rows: each, widths: [14, 10, 20, 8, 16, 8, 8, 8, 8, 10, 12, 8, 10, 8, 30, 44] }]), `${stem}.xlsx`);
  }

  // ---------- 启动：不等 load ----------
  let started = false;
  function startAll() {
    if (!config || config.provider === 'off' || config.provider === 'offline') return;
    const found = Array.from(document.querySelectorAll('[data-city-game]'));
    if (!found.length || !config.cityGame) return;
    started = true;
    found.forEach(mount);
  }
  window.ClassLiveCity = Object.freeze({leave, turn, isUpright: () => upright(), immersed: () => Boolean(immersed), 
    teacherRoom,
    state: () => cards.map((st) => ({ kind: st.kind, room: st.room, scope: st.scope, open: st.open, bound: st.bound, frame: Boolean(st.frame),
      accepted: Array.from(st.accepted), rejected: Array.from(st.rejected), mine: st.mine, status: st.$ ? st.$('[data-cg-status]').textContent : '' })),
    flush: (why) => flushAll(why || 'manual'),
    teacher: () => ({ data: T.data, replay: Array.from(T.replay.entries()) }),
  });
  startAll();
  if (!started) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { if (!started) startAll(); }, { once: true });
    setTimeout(() => { if (!started) startAll(); }, 6000);
  }
})();
