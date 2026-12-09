/* 云间灵田 · 静修里的“考试计划”：静修首页的部分（阶段 374，2026-12-09）
 * 老师：“在静修里面设置考试计划的功能，最好能一键上传考试时间以及安排表，然后生成考试复习计划等。”
 * 1. 底栏多一个“考试计划”；录过考试以后，场景名旁边多一条小条：最近一场考试还有几天、今日复习几项，点开看今天的清单，
 *    “▶”用这门课的名字和计划的时长直接开始静修；计时卡“立愿”下面也有今天要复习的课，点一下填进去。
 * 2. 静修完自动打勾：从计划里开始的按那一段静修的编号对上；自己开始的，立愿里写了课程名也算（看云端的修行记录，所以在别的设备上静修也算）。
 * 3. 早上 6 点以后第一次打开，昨天没做完的自动顺延。
 * 4. 大面板（录入、排计划、改、导出）在 exam-panel.js，识别在 exam-import.js，都是点开才加载。
 * 存在哪里：只在这台设备的浏览器里（localStorage：lingtian-focus-exam:<账号摘要前 16 位>），不上传。
 * 由 focus-host.js 在静修打开以后加载（attach），加载不了不影响静修。
 */
(function (global) {
  'use strict';
  const document = global.document, C = global.FocusExamCore;
  const BASE = new URL('./', (document.currentScript && document.currentScript.src) || new URL('focus-exam/', global.location.href).href).href;
  const VER = new URL((document.currentScript && document.currentScript.src) || global.location.href).search.replace(/^(?!\?v=).*$/, '');   // 同一批文件带同一个 ?v=（见 focus-host.js 的 EXAM_V）
  const KEY = 'lingtian-focus-exam:';
  const esc = value => String(value == null ? '' : value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const icon = (d, size = 20) => `<svg class="fe-svg" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const ICONS = {
    plan: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M8 2.8v4M16 2.8v4M3.5 10h17"/><path d="m8.6 15.2 2.3 2.3 4.5-4.6"/>',
    play: '<path d="M8 5.2v13.6L19 12Z" fill="currentColor" stroke-width="1.4"/>',
    check: '<path d="m5.5 12.5 4.2 4.2L18.8 7.4"/>',
    down: '<path d="m6.5 9.5 5.5 5.5 5.5-5.5"/>',
    right: '<path d="m9.5 6 6 6-6 6"/>',
  };
  let opened = false;   // 这台设备上打开过“考试计划”没有（没打开过时底栏标一个“新”）
  let ctx = null, state = null, storageOk = true, pending = null, lastCredit = null, panel = null;
  const listeners = new Set();
  const now = () => Date.now();

  // ---------- 存档 ----------
  const storageKey = () => KEY + ctx.account;
  function load() {
    let raw = null;
    try { raw = JSON.parse(global.localStorage.getItem(storageKey()) || 'null'); } catch (_) { raw = null; }
    state = C.sanitize(raw, now());
  }
  function save(quiet) {
    state.up = now();
    try { global.localStorage.setItem(storageKey(), JSON.stringify(state)); storageOk = true; } catch (_) { storageOk = false; }
    if (!quiet) emit();
  }
  function emit() { paint(); listeners.forEach(fn => { try { fn(); } catch (error) { global.console && global.console.error(error); } }); }
  function replace(next) { state = next; save(); }

  // ---------- 开始这一项 ----------
  const targetOf = it => `${C.titleOf(state, it)} · ${(C.KINDS[it.kind] || C.KINDS.free).name}`.slice(0, 60);
  async function startItem(id) {
    const it = state.items.find(x => x.id === id);
    if (!it || !ctx.module) return;
    closePop();
    const target = targetOf(it), minutes = Math.max(5, Math.min(120, C.remaining(it) || it.min));
    pending = { id, target, at: now() };
    const out = await ctx.module.startSession({ target, minutes });
    if (out && out.ok && out.sessionId) { state.links[out.sessionId] = id; pending = null; save(); return; }
    if (out && out.message && !out.told) ctx.toast(out.message, out.code === 'focus_not_connected' ? 'error' : 'info');
  }
  /** 只填进计时卡，不开始 */
  async function fillItem(id) {
    const it = state.items.find(x => x.id === id);
    if (!it || !ctx.module) return;
    const target = targetOf(it);
    pending = { id, target, at: now() };
    const out = await ctx.module.startSession({ target, minutes: Math.max(5, Math.min(120, C.remaining(it) || it.min)), start: false });
    if (out && !out.ok && out.message) ctx.toast(out.message, 'info');
  }

  // ---------- 静修完打勾 ----------
  let lastKey = '', lastHistory = null;
  function onSnapshot(snap) {
    if (!snap || !state) return;
    const a = snap.active, k = a ? `${a.id}:${a.status}` : '';
    let changed = false, finished = null;
    if (k !== lastKey) {
      lastKey = k;
      if (a && a.kind === 'focus') {
        if (['running', 'paused'].includes(a.status) && !state.links[a.id] && pending && pending.target === a.target && now() - pending.at < 20 * C.MIN) { state.links[a.id] = pending.id; pending = null; changed = true; }
        if (a.status === 'completed' || a.status === 'cancelled') finished = credit({ ...a, completed: a.status === 'completed' }) || finished;
      }
    }
    if (snap.history && snap.history !== lastHistory) {
      lastHistory = snap.history;
      const edge = Math.max(state.at, now() - 3 * C.DAY);
      for (const row of snap.history) if (row.finishedAt >= edge && !state.seen.includes(row.id)) finished = credit(row) || finished;
    }
    if (finished) { save(); ctx.toast(finished.item.done ? `复习计划打勾：${C.titleOf(state, finished.item)} ${finished.item.min} 分钟` : `记下了：${C.titleOf(state, finished.item)}已复习 ${finished.item.got}/${finished.item.min} 分钟`, 'info'); } else if (changed) save(true);
  }
  function credit(session) {
    const before = state.seen.length, it = C.credit(state, session, now());
    if (!it) { if (state.seen.length !== before) save(true); return null; }
    lastCredit = { session: session.id, item: it };
    return lastCredit;
  }
  /** 静修大屏上的一句话（focus-host.js 用） */
  function stageNote(active) {
    if (!active || !lastCredit || lastCredit.session !== active.id) return '';
    return lastCredit.item.done ? '复习计划已打勾' : `复习计划记下 ${lastCredit.item.got}/${lastCredit.item.min} 分钟`;
  }

  // ---------- 首页小条 ----------
  let bar = null, pop = null, nav = null, picks = null, barHtml = '', popHtml = '', pickHtml = '', today = '';
  function paint() {
    if (!ctx || !bar) return;
    const t = now(), list = C.upcoming(state, t), day = C.todayView(state, t), near = list[0] || null;
    const show = !!near || day.total > 0;
    bar.hidden = !show;
    ctx.root.classList.toggle('has-fe-bar', show);
    if (!show) closePop();
    else {
      const c = near ? C.countdown(near, t) : null;
      const todayText = day.total ? (day.done >= day.total ? '今日复习已完成' : `今日复习 ${day.done}/${day.total}`) : state.prefs.set ? '今日没有复习' : near ? '还没排复习计划' : '';
      const sub = day.next ? `${C.titleOf(state, day.next)} ${C.remaining(day.next)} 分钟` : near ? (state.prefs.set ? nextText(t) : '点这里排一份') : '';
      const html = `<button type="button" class="fe-bar-main" data-fe="pop" aria-expanded="${!pop.hidden}" aria-controls="fe-pop">
        ${near ? `<span class="fe-leaf" data-soon="${c.days <= 3}" style="--c:${C.COLORS[near.color % C.COLORS.length]}"><small>${c.today ? '今天' : c.days === 1 ? '明天' : '还有'}</small><b>${c.today || c.days === 1 ? '考试' : c.days}</b>${c.today || c.days === 1 ? '' : '<i>天</i>'}</span>` : ''}
        <span class="fe-bar-copy">${near ? `<b class="fe-bar-exam">${esc(near.course)}<em>${esc(C.monthDay(near.date))}${C.timeText(near) ? ' ' + esc(C.clock(near.start)) : ''}</em></b>` : ''}<span class="fe-bar-today"><u>${esc(todayText).replace(/^今日/, '<i>今日</i>')}</u>${sub ? `<span>${esc(sub)}</span>` : ''}</span></span>
        <span class="fe-bar-more">${icon(ICONS.down, 18)}</span></button>`
        + (day.next ? `<button type="button" class="fe-bar-go" data-fe="go" data-id="${esc(day.next.id)}" title="开始：${esc(sub)}" aria-label="开始静修：${esc(sub)}">${icon(ICONS.play, 20)}</button>` : '');
      if (html !== barHtml) { barHtml = html; bar.querySelector('[data-fe-bar-body]').innerHTML = html; }
      paintPop(t, list, day);
    }
    clearTop();
    // 底栏的小红点：今天还有没做的
    const left = day.total - day.done, fresh = !left && !state.exams.length && !opened;
    nav.querySelector('.fe-dot').hidden = !left && !fresh;
    nav.querySelector('.fe-dot').textContent = left ? String(left) : fresh ? '新' : '';
    paintPicks(day);
  }
  /** 小条占到哪里，写在 data-scene-top 上：静修的画面（focus-ui.js 的 sceneInsets）往下让一点，人物头上的牌子不压在小条下面 */
  function clearTop() {
    const r = bar.hidden ? null : bar.querySelector('[data-fe-bar-body]').getBoundingClientRect();
    if (r && !r.height) return;   // 静修没开着
    const value = r ? String(Math.ceil(r.bottom) + 4) : '';
    if (value === (ctx.root.dataset.sceneTop || '')) return;
    ctx.root.dataset.sceneTop = value;
    global.dispatchEvent(new Event('resize'));
  }
  function nextText(t) {
    const day = C.studyDay(t), next = state.items.filter(it => !it.done && !it.gone && it.date > day).sort((a, b) => a.date.localeCompare(b.date))[0];
    return next ? `下一次 ${C.monthDay(next.date)}` : '都排完了';
  }
  function paintPop(t, list, day) {
    const iso = C.studyDay(t);
    const items = day.list.map(it => `<li class="fe-pop-item${it.done ? ' is-done' : ''}" style="--c:${C.colorOf(state, it)}">
      <button type="button" class="fe-check" role="checkbox" aria-checked="${!!it.done}" data-fe="check" data-id="${esc(it.id)}" aria-label="${it.done ? '取消完成' : '标记完成'}：${esc(C.titleOf(state, it))}">${icon(ICONS.check, 16)}</button>
      <span class="fe-pop-copy"><b>${esc(C.titleOf(state, it))}</b><small>${esc((C.KINDS[it.kind] || C.KINDS.free).name)} ${it.min} 分钟${it.got && !it.done ? ` · 已复习 ${it.got}` : ''}</small></span>
      ${it.done ? '' : `<button type="button" class="fe-go" data-fe="go" data-id="${esc(it.id)}" aria-label="开始静修：${esc(C.titleOf(state, it))}">${icon(ICONS.play, 16)}<span>开始</span></button>`}</li>`).join('');
    const exams = list.slice(0, 3).map(e => `<li style="--c:${C.COLORS[e.color % C.COLORS.length]}"><i></i><b>${esc(e.course)}</b><span>${esc(C.monthDay(e.date))} ${esc(C.weekName(e.date))}${C.timeText(e) ? ' ' + esc(C.clock(e.start)) : ''}</span><em>${esc(C.countdown(e, t).text)}</em>${C.countdown(e, t).days <= 1 && (e.place || e.note) ? `<small>${esc([e.place, e.note].filter(Boolean).join(' · '))}</small>` : ''}</li>`).join('');
    const flash = state.flash ? `<p class="fe-pop-flash">${state.flash.moved ? `前面没做完的 ${state.flash.moved} 项，已顺延到今天起的空档。` : ''}${state.flash.missed ? `有 ${state.flash.missed} 项没赶上，不再补。` : ''}</p>` : '';
    const html = `<header><b>今天的复习</b><span>${esc(C.monthDay(iso))} ${esc(C.weekName(iso))}${day.total ? (day.done >= day.total ? ' · 都完成了' : ` · 还剩 ${day.left} 分钟`) : ''}</span></header>${flash}
      ${items ? `<ul class="fe-pop-list">${items}</ul>` : `<p class="fe-pop-empty">${state.prefs.set ? `今天没有安排，${esc(nextText(t))}。` : list.length ? '考试录好了，还没有排复习计划。' : '没有要考的试。'}</p>`}
      ${exams ? `<h4>最近的考试</h4><ul class="fe-pop-exams">${exams}</ul>` : ''}
      <button type="button" class="fe-pop-all" data-fx-action="exam">${state.prefs.set || !list.length ? '全部计划与考试' : '去排复习计划'}${icon(ICONS.right, 16)}</button>`;
    if (html !== popHtml) { popHtml = html; pop.innerHTML = html; }
  }
  function openPop() {
    pop.hidden = false; ctx.heading.classList.add('fe-open');
    const main = bar.querySelector('.fe-bar-main');
    if (main) main.setAttribute('aria-expanded', 'true');
    if (state.flash) { state.flash = null; flashed = true; save(true); }   // 看过一次就收起
  }
  let flashed = false;
  function closePop() {
    if (!pop || pop.hidden) return;
    pop.hidden = true; ctx.heading.classList.remove('fe-open');
    if (flashed) { flashed = false; paint(); }
    const main = bar.querySelector('.fe-bar-main');
    if (main) main.setAttribute('aria-expanded', 'false');
  }
  /** 计时卡“立愿”下面：今天要复习的课，点一下填进立愿和时长 */
  function paintPicks(day) {
    const box = ctx.root.querySelector('.fh-goal-picks');
    if (!box) return;
    if (!picks || !picks.isConnected) { picks = document.createElement('span'); picks.className = 'fe-picks'; box.insertBefore(picks, box.firstChild); pickHtml = ''; }
    const html = day.list.filter(it => !it.done).slice(0, 3).map(it => `<button type="button" class="fh-goal-pick fe-pick" data-fe="fill" data-id="${esc(it.id)}" style="--c:${C.colorOf(state, it)}" title="今天的复习计划：点一下填进立愿和时长"><i></i>${esc(C.titleOf(state, it))} ${C.remaining(it)} 分</button>`).join('');
    if (html !== pickHtml) { pickHtml = html; picks.innerHTML = html; }
  }
  function onClick(event) {
    const button = event.target.closest('[data-fe]');
    if (!button || !ctx.root.contains(button) || button.closest('.fx-panel')) return;
    const what = button.dataset.fe, id = button.dataset.id;
    if (what === 'pop') { pop.hidden ? openPop() : closePop(); return; }
    if (what === 'go') { void startItem(id); return; }
    if (what === 'fill') { void fillItem(id); return; }
    if (what === 'check') { const it = state.items.find(x => x.id === id); if (it) { C.setDone(state, id, !it.done, now()); save(); } }
  }
  /** 每半分钟看一眼：换天了就顺延，倒计时跟着走 */
  function tick() {
    if (!ctx || !state) return;
    const day = C.studyDay(now());
    if (day !== today) { today = day; if (C.rollover(state, now())) save(true); emit(); } else paint();
  }

  // ---------- 大面板 ----------
  const script = src => new Promise((ok, no) => { const tag = document.createElement('script'); tag.src = src; tag.onload = ok; tag.onerror = () => { tag.remove(); no(new Error(src)); }; document.head.appendChild(tag); });
  const loading = new Map();
  /** 点开才加载的文件：panel 大面板，import 识别 */
  function need(name) {
    const want = { panel: ['exam-panel.js', 'FocusExamPanel'], import: ['exam-import.js', 'FocusExamImport'] }[name];
    if (global[want[1]]) return Promise.resolve(global[want[1]]);
    if (!loading.has(name)) loading.set(name, script(BASE + want[0] + VER).then(() => global[want[1]], error => { loading.delete(name); throw error; }));
    return loading.get(name);
  }
  const api = {
    C, get state() { return state; }, save, replace, now, need, startItem, targetOf, esc, icon, ICONS, BASE,
    toast: (message, type) => ctx.toast(message, type), get storageOk() { return storageOk; }, get online() { return ctx.account !== 'local'; },
    close: () => { if (panel && panel.close) panel.close(); },
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    art: name => ctx.assets + name,
  };
  function registerPanel() {
    global.SpiritFocusPanels = { ...(global.SpiritFocusPanels || {}), exam: {
      eyebrow: '温故知新，从容应考', title: '考试计划',
      mount(container, host) {
        closePop();
        if (!opened) { opened = true; try { global.localStorage.setItem(KEY + 'opened', '1'); } catch (_) { /* 存不了就算了 */ } paint(); }
        panel = { container, close: host.close };
        container.innerHTML = '<div class="fe-loading" role="status">正在打开……</div>';
        need('panel').then(P => { if (panel && panel.container === container && container.isConnected) P.mount(container, api); }, () => { if (panel && panel.container === container) container.innerHTML = '<div class="fe-loading" role="status">没有打开，检查网络再试一次。</div>'; });
      },
      unmount() { panel = null; if (global.FocusExamPanel) global.FocusExamPanel.unmount(); },
    } };
  }

  // ---------- 接上静修 ----------
  function attach(options) {
    const root = options.container;
    const heading = root && root.querySelector('.fx-world-heading'), utilities = root && root.querySelector('.fx-utilities');
    if (!C || !heading || !utilities || ctx || typeof options.module.startSession !== 'function') return false;   // 最后一条：浏览器里还是旧的静修文件，这一次先不接
    ctx = { root, heading, module: options.module, toast: options.toast || (() => {}), account: options.account || 'local', assets: options.assets || '' };
    load();
    try { opened = !!global.localStorage.getItem(KEY + 'opened'); } catch (_) { opened = true; }
    today = C.studyDay(now());
    if (C.rollover(state, now())) save(true);
    nav = document.createElement('button');
    nav.type = 'button'; nav.dataset.fxAction = 'exam'; nav.className = 'fe-nav';
    nav.setAttribute('aria-label', '考试计划：录入考试、排复习计划');
    nav.innerHTML = `${icon(ICONS.plan).replace('fe-svg', 'fx-icon')}<span class="fe-nav-long">考试计划</span><span class="fe-nav-short">考试</span><i class="fe-dot" hidden></i>`;
    utilities.appendChild(nav);
    bar = document.createElement('div');
    bar.className = 'fe-bar'; bar.hidden = true;
    bar.innerHTML = '<div class="fe-bar-body" data-fe-bar-body></div><div class="fe-pop" id="fe-pop" role="dialog" aria-label="今天的复习" hidden></div>';
    pop = bar.querySelector('.fe-pop');
    heading.insertBefore(bar, heading.children[1] || null);
    if (typeof ResizeObserver === 'function') new ResizeObserver(clearTop).observe(bar.querySelector('[data-fe-bar-body]'));   // 打开静修、转屏、换字号时重量一次
    registerPanel();
    root.addEventListener('click', onClick);
    root.addEventListener('pointerdown', event => { if (!pop.hidden && !bar.contains(event.target)) closePop(); }, true);
    root.addEventListener('keydown', event => { if (event.key === 'Escape' && !pop.hidden) { event.preventDefault(); event.stopPropagation(); closePop(); } }, true);
    ctx.module.subscribe(onSnapshot);
    try { onSnapshot(ctx.module.getSnapshot()); } catch (_) { /* 下一次同步再看 */ }
    global.addEventListener('storage', event => { if (event.key === storageKey()) { load(); emit(); } });   // 另一个标签页改了
    document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
    global.setInterval(tick, 30000);
    paint();
    return true;
  }
  global.FocusExam = Object.freeze({ attach, stageNote, startItem: id => startItem(id), refresh: () => { if (ctx) { load(); emit(); } }, tick, get state() { return state; } });
})(window);
