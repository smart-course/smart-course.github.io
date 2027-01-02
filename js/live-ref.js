/* 知识图谱、理论知识点总结：按章加载、选章导出（2026-12-17 阶段 396）
 * 老师：“在教师控制台设置一个按钮可以选择显示给学生的“知识图谱”和“理论知识点总结”的章节，这样教师可以根据每学期设置不同的内容。
 *   在教师控制台，我的课程中的“知识图谱”和“理论知识点总结”则显示所有章节，同时导出的时候可以选择需要导出的章节。……”
 * 页面由 tools/ref_site.py 出：学生页只有外壳，正文按章分别加密（/files/ref-<课程>-<graph|notes>.bin，公开的密文）；
 *   这里取密文、问后台这位同学能看哪几章（ck_ref_open，按班级的设置只给开放的章的钥匙），解开、放回原来的位置，再运行页面原来的脚本。
 *   没设置过的班级全部开放，拼出来的页面和以前一字不差；写着几章的条目、连着两章的线，几章都开放才解得开。
 * 省后台调用：结果记在本标签页的 sessionStorage 里，10 分钟以内再打开、刷新不问后台；页面一直开着的，每满 10 分钟（在前台时）核对一次，
 *   老师改了开放的章就自动刷新。所以老师的改动最迟 10 分钟、或者学生重新打开页面后生效。
 * 打不开时都有一句话和按钮，不留白：没登录、课程暂停、不在点名册、没启用、钥匙还没同步（“老师正在更新这部分内容，过一会儿再来”）、连不上后台（“重试”；
 *   这个标签页里刚打开过的，先显示刚才的内容）。学生版测试页带着课堂编号（preview），按那个班的设置显示。
 * 教师端两页（/teacher/课程/notes.html、graph.html）：正文直接在页面里，始终是全部章节。
 * 导出 PDF（用浏览器打印）：先勾选章，默认全选；文件名、封面写明章节范围。总结页学生也能选（只列开放的章）；图谱只在教师端有，每章一页图。
 * 给别的脚本用：window.ClassRef = { kind, teacher, ready（放好正文以后兑现，值＝放好没有）, isOpen(种类, 章), rangeText(章号们), cn(章号), reload() }。
 */
(function () {
  'use strict';
  const holder = document.getElementById('ref-config');
  if (!holder || window.ClassRef) return;
  const C = JSON.parse(holder.textContent);   // { kind, course, courseTitle, title, all: [章号], url, teacher }
  const GRAPH = C.kind === 'graph';
  const TEACHER = Boolean(C.teacher);
  const config = window.CLASS_LIVE_CONFIG || {};
  const query = new URLSearchParams(location.search);
  const PREVIEW = Number(query.get('preview')) || 0;      // 学生版测试页：课堂编号
  const FRESH = 10 * 60 * 1000;
  const CACHE = `classlive-ref:${C.course}:${C.kind}`;
  const PLACE = 'classlive-ref-place';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const load = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (error) { return null; } };
  const session = {
    get(k) { try { return JSON.parse(sessionStorage.getItem(k) || 'null'); } catch (error) { return null; } },
    set(k, v) { try { if (v == null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, JSON.stringify(v)); } catch (error) { /* 存不下就每次都问 */ } },
  };

  // ---------- 章的写法 ----------
  const CN = '零一二三四五六七八九';
  const num = (n) => (n < 10 ? CN[n] : `${n < 20 ? '' : CN[Math.floor(n / 10)]}十${n % 10 ? CN[n % 10] : ''}`);
  const cn = (n) => (Number(n) === 0 ? '导论' : `第${num(Number(n))}章`);
  // [0,1,2,3,5] → 导论、第一至三章、第五章
  function rangeText(list) {
    const rest = Array.from(new Set(list.map(Number))).sort((a, b) => a - b);
    const out = [];
    if (rest[0] === 0) { out.push('导论'); rest.shift(); }
    while (rest.length) {
      const from = rest.shift();
      let to = from;
      while (rest.length && rest[0] === to + 1) to = rest.shift();
      out.push(from === to ? cn(from) : `第${num(from)}${to === from + 1 ? '、' : '至'}${num(to)}章`);
    }
    return out.join('、');
  }

  let open = { graph: null, notes: null };   // 开放的章；null＝全部（教师端、或还不知道）
  let readyDone;
  const ready = new Promise((resolve) => { readyDone = resolve; });
  window.ClassRef = { kind: C.kind, teacher: TEACHER, ready, rangeText, cn, isOpen: (kind, ch) => !open[kind] || open[kind].includes(Number(ch)), reload: again };

  // “重试”：这次记下的不要了，重新打开这一页
  function again() { session.set(CACHE, null); location.reload(); }

  // ---------- 样式（外壳里已经有“正在打开”那几句） ----------
  const style = document.createElement('style');
  style.dataset.readable = 'skip';
  style.textContent = `
  .ref-state button, .ref-state a { display: inline-block; margin: 14px 6px 0; padding: 10px 20px; border: 1.5px solid #23655f; border-radius: 999px; background: #23655f; color: #fff;
    font: 800 16px/1.2 inherit; font-family: inherit; text-decoration: none; cursor: pointer; }
  .ref-state a { background: #fffdf8; color: #23655f; }
  .ref-bar { margin: 14px 0 0; padding: 9px 14px; border: 1px solid rgba(35,101,95,.3); border-radius: 10px; background: #f1f7f4; color: #1f5a50; font: 15px/1.7 -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif; }
  .ref-bar b { font-weight: 800; } .ref-bar .is-warn { display: block; color: #a4492d; font-weight: 700; }
  .ref-bar button { margin-left: 8px; padding: 3px 12px; border: 1px solid #23655f; border-radius: 999px; background: #fff; color: #23655f; font: 700 14px/1.5 inherit; font-family: inherit; cursor: pointer; }
  .kg-body .ref-bar { position: fixed; left: 50%; bottom: 64px; z-index: 40; width: max-content; max-width: min(560px, calc(100% - 24px)); transform: translateX(-50%); box-shadow: 0 8px 24px rgba(60,40,20,.18); }
  .ref-dlg { width: min(600px, calc(100% - 24px)); max-height: calc(100% - 24px); box-sizing: border-box; padding: 20px 22px; border: 0; border-radius: 16px; background: #fffdf8; color: #201c18; overflow: auto;
    box-shadow: 0 30px 80px rgba(20,14,8,.32); font: 15px/1.7 -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif; }
  .ref-dlg::backdrop { background: rgba(32,28,24,.5); }
  .ref-dlg h2 { margin: 0 0 2px; padding: 0; border: 0; font: 800 20px/1.4 inherit; font-family: inherit; }
  .ref-dlg p { margin: 4px 0 8px; color: #6d6259; font-size: 14px; }
  .ref-dlg-tools, .ref-dlg-acts { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 8px 0; }
  .ref-dlg-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 2px 14px; max-height: min(46vh, 380px); margin: 6px 0; padding: 8px 10px; overflow: auto; border: 1px solid #e4dccd; border-radius: 10px; background: #fff; }
  .ref-dlg label { display: flex; align-items: flex-start; gap: 8px; padding: 4px 0; cursor: pointer; }
  .ref-dlg input { flex: none; width: 17px; height: 17px; margin: 4px 0 0; accent-color: #23655f; }
  .ref-dlg button { padding: 9px 18px; border: 1.5px solid rgba(35,101,95,.45); border-radius: 999px; background: #fff; color: #23655f; font: 800 15px/1.2 inherit; font-family: inherit; cursor: pointer; }
  .ref-dlg button:hover { background: #eef6f2; } .ref-dlg .is-main { border-color: #23655f; background: #23655f; color: #fff; } .ref-dlg .is-main:hover { background: #1c524c; }
  .ref-dlg button[disabled] { opacity: .45; cursor: default; } .ref-dlg [data-ref-count] { margin-left: auto; color: #23655f; font-weight: 800; }
  .ref-print-only, .ref-pages { display: none; }
  @media print {
    .ref-noprint, .ref-bar, .ref-dlg { display: none !important; }
    .ref-print-only { display: block; } li.ref-print-only { display: list-item; }
    body.ref-printing { overflow: visible !important; background: #fff !important; }
    body.ref-printing > .kg-app { display: none !important; }
    body.ref-printing > .ref-pages { display: block; color: #000; font: 10.5pt/1.6 "Songti SC", "SimSun", serif; }
    .ref-page { display: flex; flex-direction: column; box-sizing: border-box; height: 186mm; break-inside: avoid; break-after: page; }
    .ref-page:last-child { break-after: auto; }
    .ref-pages h1 { margin: 0; font: 800 18pt/1.4 "Songti SC", "SimSun", serif; } .ref-pages h2 { margin: 0; font: 800 15pt/1.4 "Songti SC", "SimSun", serif; }
    .ref-pages header p { margin: 1mm 0 2mm; font-size: 10pt; }
    .ref-page svg { flex: 1 1 0; width: 100%; min-height: 0; }
    .ref-page svg .kg-hub text, .ref-page svg .kg-badge text, .ref-page svg .kg-hubmark { fill: #fff; } .ref-page svg .kg-hub .kg-hubname { fill: #000; }
    .ref-cards { columns: 2; column-gap: 8mm; break-after: page; } .ref-cards h2 { column-span: all; margin: 0 0 3mm; }
    .ref-card { margin: 0 0 3.5mm; padding: 2mm 3mm; border: .3mm solid #999; border-radius: 2mm; break-inside: avoid; } .ref-card h3 { margin: 0 0 1mm; font: 800 11.5pt/1.4 "Songti SC", "SimSun", serif; }
    .ref-card p { margin: 0 0 1mm; font-size: 9.5pt; line-height: 1.55; } .ref-card b { font-weight: 800; }
  }`;
  document.head.appendChild(style);

  // ---------- 一句话的状态 ----------
  const SAY = {
    login: ['这台设备还没有登录', '请先从首页用姓名、学号和密码登录，再从“我的课堂”或课堂页打开。'],
    closed: ['这门课暂停开放', '恢复开放时老师会通知大家。'],
    not_member: ['打不开', '你已经不在这个班的点名册上，有疑问请找老师。'],
    need_activation: ['这个班还没有启用', '请先回“我的课堂”输入班级启用码。'],
    nokeys: ['老师正在更新这部分内容', '过一会儿再来。'],
    net: ['没连上课程后台', '请检查网络，再点“重试”。'],
    old: ['这个浏览器打不开这一页', '请换用新版 Chrome、Edge 或 Safari。'],
    none: [`老师还没有开放${C.title}`, '开放以后这里会自动出现。'],
    audit: [`${C.title}还没有你能看的章节`, '旁听的同学能看到用课堂码进过的那几堂课所在的章（老师开放了的）。'],
  };
  const stateBox = $('[data-ref-state]');
  const loading = (on) => document.documentElement.classList.toggle('ref-loading', on);
  function say(kind) {
    if (!stateBox) return;
    loading(true);
    if (kind === 'loading') { stateBox.innerHTML = '正在打开……'; return; }
    const [title, text] = SAY[kind] || SAY.net;
    const retry = ['net', 'nokeys', 'none', 'audit'].includes(kind);
    stateBox.innerHTML = `<b>${esc(title)}</b>${esc(text)}<br>${retry ? `<button type="button" data-ref-retry>${kind === 'net' ? '重试' : '再看一次'}</button>` : ''}<a href="/">回首页</a>`;
    stateBox.dataset.refState = kind;
    readyDone(false);   // 正文出不来，“我的笔记”照样能打开看
  }
  if (stateBox) stateBox.addEventListener('click', (event) => { if (event.target.closest('[data-ref-retry]')) again(); });

  // ---------- 是哪位同学、从哪个课堂进来（同 live-presence.js、live-snotes.js 的认法） ----------
  function whoAmI() {
    if (PREVIEW) return { sid: '', room: PREVIEW };
    const unit = config.unit || '';
    const last = load('classlive-student') || {};
    const mine = load(`classlive-student:${C.course}:${unit}`);
    const view = load(`classlive-view:${C.course}:${unit}`);
    const id = (last.course === C.course && last.chapter === unit) || !(mine && mine.classroom) ? last : mine;
    const viewing = Boolean(view && view.classroom && (!id.joined_at || Number(view.at) > Number(id.joined_at)));
    const room = Number(query.get('room')) || (viewing ? Number(view.classroom) : id.course === C.course ? Number(id.classroom) : 0) || 0;
    const kept = (load('classlive-leave-ids') || {})[C.course];
    const hub = load('classlive-hub-me');
    const sid = (id.course === C.course && id.sid) || (kept && kept.sid) || (hub && hub.sid) || '';
    return { sid: String(sid).replace(/\s+/g, '').toUpperCase(), room };
  }

  // ---------- 问后台：能看哪几章 ----------
  let api = null;
  const late = (ms) => new Promise((resolve, reject) => { setTimeout(() => reject(new Error('超时')), ms); });
  async function ask(me) {
    const Live = window.ClassLive;
    if (!api) api = Live.create(config);
    const call = (async () => {
      const here = await api.session();
      if (!here) return { status: 'login' };
      const raw = await api.rpc('ck_ref_open', { p_course: C.course, p_kind: C.kind, p_sid: me.sid || null, p_classroom: me.room || null });
      return Array.isArray(raw) ? raw[0] : raw;
    })();
    let res;
    try { res = await Promise.race([call, late(20000)]); } catch (error) {
      if (/PGRST202|42883|Could not find the function|未知的后台函数/.test(String((error && error.message) || error))) return { status: 'nokeys' };   // 后台还没执行这次的语句
      throw error;
    }
    if (!res || !res.status) throw new Error('后台没有回话');
    return res;
  }

  // ---------- 取密文、解开 ----------
  const hex = (text) => Uint8Array.from(text.match(/../g).map((x) => parseInt(x, 16)));
  const bytes = (text) => new TextEncoder().encode(text);
  let file = null;
  async function book() {
    if (file) return file;
    const response = await fetch(C.url);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = new Uint8Array(await response.arrayBuffer());
    if (String.fromCharCode(data[0], data[1], data[2], data[3]) !== 'REF1') throw new Error('文件不完整');
    const size = new DataView(data.buffer, data.byteOffset + 4, 4).getUint32(0, true);
    file = { head: JSON.parse(new TextDecoder().decode(data.subarray(8, 8 + size))), body: data.subarray(8 + size) };
    return file;
  }
  async function unlock(keys) {
    const { head, body } = await book();
    const parts = head.parts.filter((p) => p.n.every((c) => keys[c]));
    const decoder = new TextDecoder();
    return Promise.all(parts.map(async (p) => {
      const raw = p.n.length === 1 ? hex(keys[p.n[0]]) : new Uint8Array(await crypto.subtle.digest('SHA-256', bytes(`ref|${p.n.map((c) => keys[c]).join('|')}`)));
      const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
      const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: hex(p.iv), additionalData: bytes(`${C.course}|${C.kind}|${p.n.join(',')}`) }, key, body.subarray(p.o, p.o + p.l));
      return { need: p.n, data: JSON.parse(decoder.decode(plain)) };
    }));
  }

  // ---------- 放回页面 ----------
  const whole = (list) => C.all.every((c) => list.includes(c));
  const marks = new Map();   // 总结页：放进去的元素 → { need: [章], alt: 没有全部选中时换成的话 }；导出选章用
  const fillIn = (alt, list, n) => alt.replace(/\{range\}/g, rangeText(list)).replace(/\{n\}/g, String(n));
  function put(slot, code, info) {
    const parent = slot.parentNode;
    const before = slot.previousSibling;
    slot.insertAdjacentHTML('beforebegin', code);
    for (let el = before ? before.nextSibling : parent.firstChild; el && el !== slot; el = el.nextSibling) if (el.nodeType === 1) marks.set(el, info);
    slot.remove();
  }
  function fillNotes(frags, list) {
    const wrap = $('.nt-wrap');
    const all = whole(list);
    const left = [];
    $$('template[data-rv]', wrap).forEach((slot) => {
      const got = frags.get(Number(slot.dataset.rv));
      const alt = slot.getAttribute('data-rv-alt') || '';
      if (got) put(slot, got.html, { need: got.need, alt });
      else left.push([slot, alt]);
    });
    const n = $$('.nt-point', wrap).length;
    left.forEach(([slot, alt]) => { if (alt) put(slot, fillIn(alt, list, n), { need: null, alt }); else slot.remove(); });
    if (!all) {
      $$(':scope > section', wrap).forEach((sec) => {   // 一行都没有的总表连同目录里的入口一起去掉
        if (!$('tbody', sec) || $('tbody tr', sec)) return;
        const link = $(`.nt-nav a[href="#${sec.id}"]`);
        if (link) link.closest('li').remove();
        sec.remove();
      });
    }
    wrap.normalize();
  }
  function fillGraph(parts, list, notice) {
    const slot = document.getElementById('kg-data');
    const G = JSON.parse(slot.textContent);
    const rows = { chapters: [], nodes: [], links: [] };
    const mix = {};
    parts.forEach(({ data }) => {
      Object.keys(rows).forEach((k) => rows[k].push(...data[k]));
      data.mix.forEach(([id, j, item]) => { (mix[id] = mix[id] || []).push([j, item]); });
    });
    const order = (pairs) => pairs.sort((a, b) => a[0] - b[0]).map((x) => x[1]);
    Object.keys(rows).forEach((k) => { G[k] = order(rows[k]); });
    G.nodes.forEach((node) => { node.mix = order(mix[node.id] || []); });
    if (!whole(list)) Object.assign(G.page, { open: rangeText(list) });
    if (open.notes) G.page.notesOpen = open.notes;
    if (notice) G.page.notice = notice;
    slot.textContent = JSON.stringify(G);
  }
  // 页面原来的脚本：正文放好以后才运行（目录高亮、按地址里的章号跳过去、画图……）
  function runPage() {
    $$('script[type="text/x-ref-after"]').forEach((old) => { const run = document.createElement('script'); run.textContent = old.textContent; old.replaceWith(run); });
  }

  // 地址（或“本课”所在的章）指着没开放的章：先说一声，照常显示能看的部分
  function closedNotice(list, parts) {
    let hash = '';
    try { hash = decodeURIComponent(location.hash || '').slice(1); } catch (error) { hash = ''; }
    const m = hash.match(/^(?:ch(\d+)|p(\d+)-\d+)$/);
    let ch = m ? Number(m[1] || m[2]) : null;
    if (GRAPH && /^n\w/.test(hash)) {
      return parts.some((p) => p.data.nodes.some((x) => x[1].id === hash.slice(1))) ? '' : `这个知识点所在的章老师还没有开放。现在能看的是：${rangeText(list)}。`;
    }
    if (ch == null && GRAPH && hash !== 'all') ch = ((JSON.parse(document.getElementById('kg-data').textContent).page || {}).focus || {}).ch;
    return ch == null || list.includes(Number(ch)) ? '' : `${cn(ch)}老师还没有开放。现在能看的是：${rangeText(list)}。`;
  }
  let bar = null;
  function showBar(inner) {
    if (!bar) {
      bar = document.createElement('div');
      bar.className = 'ref-bar';
      bar.setAttribute('role', 'status');
      const cover = $('.nt-cover');
      if (cover) cover.appendChild(bar); else document.body.appendChild(bar);
      bar.addEventListener('click', (event) => { if (event.target.closest('[data-ref-retry]')) again(); });
    }
    bar.innerHTML = inner;
  }

  // ---------- 学生页：打开、核对 ----------
  let me = null;
  let shown = null;    // 现在页面上放的是哪一次的结果 { at, res }
  const same = (a, b) => JSON.stringify([a.status, a.version, a.open]) === JSON.stringify([b.status, b.version, b.open]);
  async function start() {
    if (!window.crypto || !crypto.subtle || !window.fetch || !window.TextDecoder || !window.ClassLive) { say('old'); return; }
    say('loading');
    me = whoAmI();
    const kept = session.get(CACHE);
    const mine = kept && kept.sid === me.sid && kept.room === me.room && kept.res ? kept : null;
    book().catch(() => { /* 下面再取一次，失败了再说 */ });   // 和问后台同时进行
    let now = mine && Date.now() - kept.at < FRESH && Date.now() >= kept.at ? mine : null;
    let offline = false;
    if (!now) {
      try {
        const res = await ask(me);
        now = { sid: me.sid, room: me.room, at: Date.now(), res };
        session.set(CACHE, res.status === 'ok' ? now : null);
      } catch (error) {
        console.warn('[复习资料] 没连上后台：', error);
        if (!mine) { say('net'); return; }
        now = mine;                                // 这个标签页里刚打开过：先显示刚才的
        offline = true;
      }
    }
    const res = now.res;
    if (res.status !== 'ok') {
      if (res.status === 'closed' && !PREVIEW && !TEACHER && window.ClassLive && window.ClassLive.evictClosedCourse) {
        window.ClassLive.evictClosedCourse(C.course);
        return;
      }
      say(SAY[res.status] ? res.status : 'net');
      return;
    }
    const list = C.all.filter((c) => res.keys[c]);
    open = { graph: res.open.graph || [], notes: res.open.notes || [] };
    if (!list.length) { say(res.audit ? 'audit' : 'none'); return; }
    let parts;
    try { parts = await unlock(res.keys); } catch (error) {
      console.warn('[复习资料] 没有解开：', error);
      session.set(CACHE, null);
      say(error && /HTTP|文件|fetch|network|Load failed/i.test(`${error.name} ${error.message}`) ? 'net' : 'nokeys');   // 钥匙对不上：网页换了新的、工作台还没同步
      return;
    }
    if (/staticrypt_pwd=/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search);   // 解密参数用过就从地址栏去掉（同课堂页）
    const all = whole(list);
    const notice = all ? '' : closedNotice(list, parts);
    if (GRAPH) fillGraph(parts, list, notice);
    else fillNotes(new Map(parts.flatMap((p) => p.data.map(([i, code]) => [i, { html: code, need: p.need }]))), list);
    shown = now;
    loading(false);
    runPage();
    const retry = '<button type="button" data-ref-retry>重试</button>';
    if (offline) showBar(`<span class="is-warn">没连上课程后台，显示的是刚才打开过的内容。${retry}</span>`);
    else if (!GRAPH && !all) {
      showBar(`${notice ? `<span class="is-warn">${esc(notice)}</span>` : ''}${res.audit ? '旁听：你用课堂码进过的课所在的章' : '老师现在开放了'}：<b>${esc(rangeText(list))}</b>。老师调整以后，最迟 10 分钟，或者重新打开页面后更新。`);
    }
    const back = session.get(PLACE);
    if (back) { session.set(PLACE, null); if (!GRAPH && back.path === location.pathname && Date.now() - back.at < 60000) window.scrollTo(0, back.y); }
    // 2027 新学期班级从 <unit>-2027.html 打开图谱或总结时，“返回本章课堂”自动链回 <unit>-2027.html
    try {
      const unitId = String((window.CLASS_LIVE_CONFIG || {}).unit || '');
      const ref27 = /-2027\.html(?:[?#]|$)/.test(document.referrer || '');
      const stuRaw = unitId ? JSON.parse(localStorage.getItem(`classlive-student:${C.course}:${unitId}`) || 'null') : null;
      const viewRaw = unitId ? JSON.parse(localStorage.getItem(`classlive-view:${C.course}:${unitId}`) || 'null') : null;
      const meta = (stuRaw && stuRaw.class_created_at) || (viewRaw && viewRaw.class_created_at) || (ref27 ? '2027' : null);
      if (unitId && window.ClassLive && window.ClassLive.isCourseware2027 && window.ClassLive.isCourseware2027(C.course, unitId, meta)) {
        $$(`a[href="${unitId}.html"], a[href^="${unitId}.html#"]`).forEach((a) => {
          a.setAttribute('href', a.getAttribute('href').replace(`${unitId}.html`, `${unitId}-2027.html`));
        });
      }
    } catch (_) {}
    readyDone(true);
    setInterval(check, 60000);
    document.addEventListener('visibilitychange', check);
  }
  let checking = false;
  async function check() {
    if (checking || !shown || document.hidden || Date.now() - shown.at < FRESH) return;
    checking = true;
    try {
      const res = await ask(me);
      if (res.status === 'closed' && !PREVIEW && !TEACHER && window.ClassLive && window.ClassLive.evictClosedCourse) {
        session.set(CACHE, null);
        window.ClassLive.evictClosedCourse(C.course);
        return;
      }
      if (same(res, shown.res)) {
        shown.at = Date.now();
        session.set(CACHE, { sid: me.sid, room: me.room, at: shown.at, res });
        if (bar && $('[data-ref-retry]', bar)) { bar.remove(); bar = null; }   // 刚才没连上的，现在连上了
        return;
      }
      // 变了：正在写批注的等写完，再刷新（停在原来的位置）
      showBar('老师调整了开放的章节，页面马上更新……');
      const go = () => {
        const a = document.activeElement;
        if ((a && a.matches('input, textarea')) || $('.sn-card:not([hidden])')) { setTimeout(go, 3000); return; }
        session.set(CACHE, res.status === 'ok' ? { sid: me.sid, room: me.room, at: Date.now(), res } : null);
        session.set(PLACE, { path: location.pathname, y: window.scrollY, at: Date.now() });
        location.reload();
      };
      setTimeout(go, 1500);
      return;
    } catch (error) { shown.at += 60000 * 2; /* 没连上：两分钟后再核对 */ } finally { checking = false; }
  }

  // ---------- 导出 PDF：先勾选章 ----------
  const chaptersNow = () => (GRAPH ? window.KnowledgeGraph.graph.chapters.map((c) => ({ no: c.no, name: c.no === 0 ? c.cn : `${c.cn} ${c.title}` }))
    : $$('section.nt-chapter').map((sec) => ({ no: Number(sec.id.slice(2)), name: $('h2', sec).textContent })));
  let dialog = null;
  function openDialog() {
    const list = chaptersNow();
    if (dialog) dialog.remove();
    dialog = document.createElement('dialog');
    dialog.className = 'ref-dlg';
    dialog.setAttribute('aria-label', '选择要导出的章节');
    const wx = /MicroMessenger/i.test(navigator.userAgent);
    dialog.innerHTML = `<h2>导出 PDF · 选择章节</h2><p>${GRAPH ? '每章一页图（A4 横向）。' : '每章另起一页（A4）。'}写着几章的条目${GRAPH ? '、连着两章的线' : ''}，这几章都选了才会导出。</p>
      <div class="ref-dlg-tools"><button type="button" data-ref-all>全选</button><button type="button" data-ref-none>全不选</button><span data-ref-count></span></div>
      <div class="ref-dlg-grid">${list.map((c) => `<label><input type="checkbox" name="ch" value="${c.no}" checked><span>${esc(c.name)}</span></label>`).join('')}</div>
      ${GRAPH ? '<label><input type="checkbox" name="first" checked><span>第一页放一张总图（只画选中的章）</span></label><label><input type="checkbox" name="cards"><span>附上知识点卡片的文字</span></label>'
        : '<label><input type="checkbox" name="extra" checked><span>附上使用说明、各张总表和附录（只留选中的章的条目）</span></label>'}
      <p data-ref-hint>${wx ? '微信里不能导出 PDF：请点右上角“…”，选“在浏览器打开”后再导出。' : '在接着出来的打印窗口里选“存储为 PDF”。文件名会带上章节范围。'}</p>
      <div class="ref-dlg-acts"><button type="button" class="is-main" data-ref-go${wx ? ' disabled' : ''}>导出 PDF</button><button type="button" data-ref-close>取消</button></div>`;
    document.body.appendChild(dialog);
    const boxes = $$('input[name="ch"]', dialog);
    const count = () => {
      const n = boxes.filter((b) => b.checked).length;
      $('[data-ref-count]', dialog).textContent = `已选 ${n}/${boxes.length} 章`;
      if (!wx) $('[data-ref-go]', dialog).disabled = !n;
    };
    const close = () => { if (dialog.close && dialog.open) dialog.close(); dialog.remove(); dialog = null; };
    dialog.addEventListener('change', count);
    dialog.addEventListener('cancel', (event) => { event.preventDefault(); close(); });
    ['click', 'keydown'].forEach((type) => dialog.addEventListener(type, (event) => event.stopPropagation()));
    dialog.addEventListener('click', (event) => {
      const b = event.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-ref-all') || b.hasAttribute('data-ref-none')) { boxes.forEach((x) => { x.checked = b.hasAttribute('data-ref-all'); }); count(); } else if (b.hasAttribute('data-ref-close')) close();
      else if (b.hasAttribute('data-ref-go')) {
        const sel = boxes.filter((x) => x.checked).map((x) => Number(x.value));
        const on = (name) => Boolean(($(`input[name="${name}"]`, dialog) || {}).checked);
        const opts = { extra: on('extra'), first: on('first'), cards: on('cards') };
        close();
        printOut(sel, list.map((c) => c.no), opts);
      }
    });
    count();
    if (dialog.showModal) dialog.showModal(); else dialog.setAttribute('open', '');
  }
  let undo = [];
  function restore() { undo.splice(0).reverse().forEach((fn) => fn()); }
  window.addEventListener('afterprint', restore);
  function printOut(sel, all, opts) {
    restore();
    const title = document.title;
    undo.push(() => { document.title = title; });
    document.title = `${C.courseTitle}_${C.title}_${rangeText(sel)}`;   // 浏览器拿网页标题当 PDF 的文件名
    if (GRAPH) pagesOfGraph(sel, opts); else pagesOfNotes(sel, all, opts);
    setTimeout(() => { window.print(); setTimeout(restore, 120000); }, 60);   // 打印完马上复原（afterprint）；有的手机浏览器不发这个事件，两分钟后也复原
  }
  function pagesOfNotes(sel, all, opts) {
    const part = sel.length < all.length;
    const hide = (el) => { if (el.classList.contains('ref-noprint')) return; el.classList.add('ref-noprint'); undo.push(() => { el.classList.remove('ref-noprint'); if (!el.classList.length) el.removeAttribute('class'); }); };
    if (part) {
      const n = sel.reduce((sum, c) => sum + $$(`#ch${c} .nt-point`).length, 0);
      marks.forEach((info, el) => {
        if (info.need && info.need.every((c) => sel.includes(c))) return;
        hide(el);
        if (!info.alt) return;
        const box = document.createElement('div');
        box.innerHTML = fillIn(info.alt, sel, n);
        const copy = box.firstElementChild;
        if (copy.matches('.nt-sub')) copy.textContent = `导出范围：${copy.textContent}`;
        copy.classList.add('ref-print-only');
        el.before(copy);
        undo.push(() => copy.remove());
      });
    }
    $$('.nt-wrap > section:not(.nt-chapter)').forEach((sec) => {
      const rows = $$('tbody tr', sec);
      if (!opts.extra || (rows.length && rows.every((r) => r.classList.contains('ref-noprint')))) hide(sec);
    });
  }
  function pagesOfGraph(sel, opts) {
    const KG = window.KnowledgeGraph;
    const only = Object.fromEntries(sel.map((c) => [c, true]));
    const pages = document.createElement('div');
    pages.className = 'ref-pages';
    const page = (head, view) => { const sec = document.createElement('section'); sec.className = 'ref-page'; sec.innerHTML = `<header>${head}</header>`; sec.appendChild(KG.picture(view, { only })); pages.appendChild(sec); };
    const cover = `<h1>${esc(C.courseTitle)} · 知识图谱</h1><p>导出范围：${esc(rangeText(sel))}</p>`;
    if (opts.first) page(cover, 'all');
    KG.graph.chapters.filter((c) => only[c.no]).forEach((c, i) => {
      page(`${!opts.first && !i ? cover : ''}<h2>${esc(c.no === 0 ? c.cn : `${c.cn} ${c.title}`)}</h2><p><b>本章主线：</b>${esc(c.main)}</p>`, c.no);
      if (!opts.cards) return;
      const word = KG.graph.course.point === '概念' ? '一句话记住' : '记忆口诀';
      const cards = document.createElement('section');
      cards.className = 'ref-cards';
      cards.innerHTML = `<h2>${esc(c.cn)} · 知识点卡片</h2>` + KG.graph.nodes.filter((k) => k.ch === c.no).map((k) => `<div class="ref-card"><h3>${esc(k.name)}${k.tags.length ? `（${esc(k.tags.join('、'))}）` : ''}</h3>`
        + k.quotes.map((q) => `<p>${esc(q.t)}（${esc(q.at)}）</p>`).join('') + (k.line ? `<p><b>${word}：</b>${esc(k.line)}</p>` : '') + (k.trap ? `<p><b>易错提醒：</b>${esc(k.trap)}</p>` : '') + '</div>').join('');
      pages.appendChild(cards);
    });
    document.body.appendChild(pages);
    document.body.classList.add('ref-printing');
    undo.push(() => { pages.remove(); document.body.classList.remove('ref-printing'); });
  }

  // ---------- 开始 ----------
  if (!GRAPH) {
    // 页面自己的“导出 PDF”原来直接打印：在它前面接住，先选章
    document.addEventListener('click', (event) => {
      const b = event.target.closest && event.target.closest('[data-nt-print]');
      if (!b) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      openDialog();
    }, true);
  } else if (TEACHER) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'kg-tool';
    b.textContent = '导出 PDF';
    b.setAttribute('data-ref-export', '');
    b.addEventListener('click', openDialog);
    $('.kg-tools').appendChild(b);
  }
  if (!TEACHER) start();
  else {
    if (!GRAPH) {
      const data = document.getElementById('ref-data');
      fillNotes(new Map(JSON.parse(data.textContent).map(([need, i, code]) => [i, { html: code, need }])), C.all);
      loading(false);
      runPage();
    }
    readyDone(true);
  }
})();
