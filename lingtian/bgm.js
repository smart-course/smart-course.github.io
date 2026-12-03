/* 云间灵田 · 背景音乐（2026-12-03，阶段 366）。
 * 老师：“你能给云间灵田增加一些节奏舒缓、修仙感觉的背景音乐吗？”后来定了：“背景音乐默认关闭。”
 * 曲子在 bgm/（lingtian/tools/bgm/render.py 用 numpy 合成的四首原创曲：云径、松风、溪月、晴岚，五声调式、慢速、没有鼓点，
 * 每首约两分半到三分钟、首尾无缝；响度统一为 -20 LUFS）。这里只管放：
 * 1. 默认关闭：没选过的同学进灵田不放，也不碰声音设备。同学点右上角“音乐”（或“洞天设置”里的开关）打开，就在那一下里建好声音设备、
 *    解锁两个播放器，慢慢淡入。选择记在这台设备上，以后照记住的来：记着“开”的，进来以后第一次点、按、摸页面就接着放（浏览器不许网页自己出声）；
 * 2. 四首随机轮流、不连着重复，换曲时两首交叉淡化（约 7 秒）；
 * 3. 开关和音量存在这台设备上（localStorage lingtian-bgm-v1），没选过时是关、音量 0.32；同学第一次自己打开、真放起来时提示一次怎么关、哪里调音量；
 *    没选过的同学，“音乐”圆钮右上角有一个小金点（照灵宠入口的金点画法，不动、不出声、不弹窗），点过一次“音乐”（开、关都算）或满 7 天就不再显示；
 * 4. 页面切到后台就停，回来接着放；打开静修（body[data-focus-open]，静修有自己的计时和环境音）时停下，关上静修接着放；
 *    别的模块要独占声音时可以 LingtianBgm.hold('原因', true/false)；
 * 5. 用到之前不下载曲子（播放器 preload="none"），下一首在换曲前 20 秒才开始缓冲；
 * 6. 音量走网页声音接口（Web Audio 的增益），苹果手机上播放器自己的音量调不动；本机打开（file:）时退回播放器自己的音量。
 * 界面：右上角“音乐”圆钮（开关），“洞天设置 → 声音与游玩”里有开关、音量、换一首。 */
(function (global) {
  'use strict';
  const document = global.document;
  if (!document || global.LingtianBgm) return;
  // 网站版由加载器以内联脚本执行（tools/lingtian_loader.js），那时 currentScript.src 是空的：退回本页地址（本文件和 index.html 在同一个文件夹）
  const BASE = new URL('bgm/', (document.currentScript && document.currentScript.src) || global.location.href).href;
  // 与 bgm/manifest-v1.json 一致（render.py 生成；test/bgm-test.cjs 核对）。period：一圈多长（秒）；文件前后各多 WRAP 秒
  const TRACKS = Object.freeze([
    Object.freeze({ id: 'yunjing', title: '云径', mode: '宫调式', file: 'bgm-yunjing-v1.m4a', period: 160 }),
    Object.freeze({ id: 'songfeng', title: '松风', mode: '羽调式', file: 'bgm-songfeng-v1.m4a', period: 171.4286 }),
    Object.freeze({ id: 'xiyue', title: '溪月', mode: '徵调式', file: 'bgm-xiyue-v1.m4a', period: 160 }),
    Object.freeze({ id: 'qinglan', title: '晴岚', mode: '商调式', file: 'bgm-qinglan-v1.m4a', period: 160 }),
  ]);
  const WRAP = 0.5, XFADE = 7, PRELOAD = 20, FADE_IN = 2.5, FADE_OUT = 0.8;
  const STORE = 'lingtian-bgm-v1', HINT = 'lingtian-bgm-hint-v1', DOT = 'lingtian-bgm-dot-v1';
  const DEFAULT_VOLUME = 0.32, DOT_DAYS = 7;
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const storage = { get(key) { try { return global.localStorage.getItem(key); } catch (_) { return null; } }, set(key, value) { try { global.localStorage.setItem(key, value); } catch (_) { /* 存不下就只在本次有效 */ } } };

  // 没选过（这台设备上没存过）就是关；存过的照存的来，只有明明白白存着 on:true 才放。chosen：同学自己动过开关或音量
  function readSettings() {
    try {
      const raw = JSON.parse(storage.get(STORE) || 'null');
      if (raw && typeof raw === 'object') {
        return { on: raw.on === true, volume: Number.isFinite(Number(raw.volume)) ? clamp(Number(raw.volume), 0, 1) : DEFAULT_VOLUME, chosen: true };
      }
    } catch (_) { /* 坏了就当没选过 */ }
    return { on: false, volume: DEFAULT_VOLUME, chosen: false };
  }
  const settings = readSettings();
  const saveSettings = () => { settings.chosen = true; storage.set(STORE, JSON.stringify({ on: settings.on, volume: Math.round(settings.volume * 100) / 100 })); };
  // 小金点：没选过的同学第一次进来时记下日子，满 DOT_DAYS 天就不再显示（一直不点也不会一直挂着）
  const dotSince = (() => {
    if (settings.chosen) return 0;
    const saved = Number(storage.get(DOT));
    if (Number.isFinite(saved) && saved > 0) return saved;
    const now = Date.now();
    storage.set(DOT, String(now));
    return now;
  })();
  const showDot = () => !settings.chosen && dotSince > 0 && Date.now() - dotSince < DOT_DAYS * 86400000;

  const AudioContextClass = global.AudioContext || global.webkitAudioContext;
  const useGraph = !!AudioContextClass && global.location.protocol !== 'file:';
  let ctx = null, master = null, unlocked = false, playing = false, hintPending = false, failures = 0;
  let cur = null, nxt = null, transition = null, watch = 0, bag = [], lastIndex = -1;
  const holds = new Set();
  const players = [];
  const listeners = new Set();
  const want = () => settings.on && holds.size === 0;
  const notify = () => listeners.forEach(fn => { try { fn(status()); } catch (_) { /* 界面出错不影响放音乐 */ } });

  // 一小段静音（wav），第一次点按时给第二个播放器“解锁”用（苹果手机上每个播放器都要在点按里放过一次，以后才能自己放）
  const SILENCE = 'data:audio/wav;base64,UklGRkQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YSAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==';

  function makePlayer() {
    const el = new global.Audio();
    el.preload = 'none';
    el.loop = false;
    el.setAttribute('playsinline', '');
    const p = { el, gain: null, track: -1, ready: false };
    if (useGraph && ctx) {
      try {
        const source = ctx.createMediaElementSource(el);
        p.gain = ctx.createGain();
        p.gain.gain.value = 0;
        source.connect(p.gain);
        p.gain.connect(master);
      } catch (_) { p.gain = null; }
    }
    el.addEventListener('ended', () => { if (p === cur) advance(true); });
    el.addEventListener('error', () => { if (p.track >= 0 && el.getAttribute('src')) onTrackError(p); });
    el.addEventListener('playing', () => { if (p === cur) onPlaying(); });
    return p;
  }
  function ensureGraph() {
    if (players.length) return;
    if (useGraph && !ctx) {
      try {
        ctx = new AudioContextClass();
        master = ctx.createGain();
        master.gain.value = 0;
        master.connect(ctx.destination);
      } catch (_) { ctx = null; master = null; }
    }
    players.push(makePlayer(), makePlayer());
  }
  // 音量：有增益就用增益（平滑过渡），否则用播放器自己的音量
  function setGain(p, value, seconds = 0.05) {
    if (p.gain && ctx) {
      const now = ctx.currentTime, g = p.gain.gain;
      try { g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.linearRampToValueAtTime(value, now + Math.max(0.01, seconds)); }
      catch (_) { g.value = value; }
    } else rampElement(p, value, seconds);
  }
  function rampElement(p, value, seconds) {
    clearInterval(p.ramp);
    const el = p.el, from = el.volume, target = clamp(value * (useGraph ? 1 : settings.volume), 0, 1), steps = Math.max(1, Math.round(seconds * 20));
    let k = 0;
    p.ramp = setInterval(() => { k++; try { el.volume = clamp(from + (target - from) * k / steps, 0, 1); } catch (_) { /* 苹果手机调不动 */ } if (k >= steps) clearInterval(p.ramp); }, 50);
  }
  function setMaster(value, seconds = 0.05) {
    if (master && ctx) {
      const now = ctx.currentTime, g = master.gain;
      try { g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.linearRampToValueAtTime(value, now + Math.max(0.01, seconds)); }
      catch (_) { g.value = value; }
    } else players.forEach(p => { if (!p.el.paused) rampElement(p, value > 0 && p === cur ? 1 : 0, seconds); });   // 没有增益（本机打开）时直接调播放器
  }

  // 随机轮流、不连着重复：一轮里每首放一次，新一轮的第一首不和上一首相同
  function nextIndex(exclude) {
    if (!bag.length) {
      bag = TRACKS.map((_, i) => i);
      for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
      if (bag.length > 1 && bag[0] === lastIndex) bag.push(bag.shift());
    }
    let index = bag.shift();
    if (index === exclude && bag.length) { bag.push(index); index = bag.shift(); }
    lastIndex = index;
    return index;
  }
  function load(p, index) {
    p.track = index; p.ready = false;
    p.el.preload = 'auto';
    p.el.src = BASE + TRACKS[index].file;
    try { p.el.currentTime = WRAP; } catch (_) { /* 元数据读到以后再定位 */ }
    p.el.addEventListener('loadedmetadata', () => { try { if (p.el.currentTime < WRAP) p.el.currentTime = WRAP; } catch (_) { /* 忽略 */ } p.ready = true; }, { once: true });
  }
  const endOf = p => {
    const track = TRACKS[p.track];
    const fileEnd = Number.isFinite(p.el.duration) && p.el.duration > 0 ? p.el.duration - WRAP : WRAP + track.period;
    return Math.min(WRAP + track.period, fileEnd);
  };

  function playElement(p) {
    const result = p.el.play();
    if (result && typeof result.catch === 'function') {
      result.catch(error => {
        if (error && error.name === 'NotAllowedError') { unlocked = false; playing = false; armGesture(); notify(); }
      });
    }
  }
  function begin() {
    ensureGraph();
    if (!cur) {
      cur = players[0]; nxt = players[1];
      load(cur, nextIndex(-1));
    }
    playing = true;
    if (ctx && ctx.state !== 'running') { try { ctx.resume(); } catch (_) { /* 等下一次点按 */ } }
    setGain(cur, 1, 0.01);
    playElement(cur);
    setMaster(useGraph ? settings.volume : 1, FADE_IN);
    startWatch();
    // 苹果手机从后台回来时，声音设备有时要再点一下才肯继续：半秒后还没转起来，就等下一次点按
    if (ctx) setTimeout(() => { if (playing && ctx.state !== 'running') { unlocked = false; armGesture(); notify(); } }, 500);
    notify();
  }
  function halt(seconds = FADE_OUT) {
    if (!playing) return;
    playing = false;
    stopWatch();
    finishTransition();
    setMaster(0, seconds);
    const token = ++halt.token;
    setTimeout(() => {
      if (token !== halt.token || playing) return;
      players.forEach(p => { try { p.el.pause(); } catch (_) { /* 忽略 */ } });
      if (ctx && ctx.state === 'running') { try { ctx.suspend(); } catch (_) { /* 忽略 */ } }
    }, seconds * 1000 + 60);
    notify();
  }
  halt.token = 0;
  function sync() {
    if (want() && unlocked) { if (!playing) begin(); }
    else if (playing) halt();
    notify();
  }

  // 换曲：当前这首快放完时，另一个播放器载入下一首，两首交叉淡化
  function startWatch() { if (!watch) watch = setInterval(tick, 400); }
  function stopWatch() { clearInterval(watch); watch = 0; }
  function tick() {
    if (!playing || !cur || cur.track < 0) return;
    const t = cur.el.currentTime, end = endOf(cur);
    if (!transition && nxt.track < 0 && t >= end - XFADE - PRELOAD) load(nxt, nextIndex(cur.track));
    if (!transition && t >= end - XFADE) startTransition();
  }
  function startTransition() {
    if (nxt.track < 0) load(nxt, nextIndex(cur.track));
    const from = cur, to = nxt, length = Math.max(1.5, Math.min(XFADE, endOf(from) + WRAP - from.el.currentTime - 0.2));
    transition = { from, to, timer: 0 };
    setGain(to, 0, 0.01);
    playElement(to);
    const go = () => {
      if (!transition || transition.to !== to) return;
      setGain(from, 0, length);
      setGain(to, 1, length);
      transition.timer = setTimeout(finishTransition, length * 1000 + 150);
    };
    if (!to.el.paused && to.el.readyState >= 3) go(); else to.el.addEventListener('playing', go, { once: true });
    cur = to; nxt = from;
  }
  function finishTransition() {
    if (!transition) return;
    const { from, to } = transition;
    clearTimeout(transition.timer);
    transition = null;
    setGain(to, 1, 0.05);
    try { from.el.pause(); from.el.removeAttribute('src'); from.el.load(); } catch (_) { /* 忽略 */ }
    from.track = -1; from.ready = false;
  }
  // 一首放完了还没换过去（网速慢、文件比预想的短）：直接接下一首
  function advance(ended) {
    if (!playing) return;
    if (transition) { finishTransition(); return; }
    if (ended) { startTransition(); setTimeout(finishTransition, 300); }
  }
  function onTrackError(p) {
    // 这首读不到（网络断了、文件坏了）：换一首；连着出错几次就不再试，等下次点按
    if (++failures >= 6) return;
    const index = nextIndex(p.track);
    if (transition && transition.to === p) {   // 要换过去的那首读不到：先接着放原来那首，另载一首下次再换
      const from = transition.from;
      clearTimeout(transition.timer);
      transition = null;
      cur = from; nxt = p;
      setGain(from, 1, 0.3);
      load(p, index);
      return;
    }
    if (p === cur && playing) { load(p, index); playElement(p); return; }
    if (p === nxt) load(p, index);
  }
  // 提示只在同学第一次自己打开、真放起来时出现一次（userSetOn 里记下 hintPending）；记着“开”进来、自己接着放的不提示
  function onPlaying() {
    failures = 0;
    if (!hintPending) return;
    hintPending = false;
    if (storage.get(HINT)) return;
    storage.set(HINT, '1');
    let tries = 0;
    const show = () => {
      const host = global.LingtianHost;
      if (host && typeof host.toast === 'function' && !document.body.classList.contains('game-booting')) host.toast('背景音乐已开启，再点一下右上角的 ♪ 就关掉；“设置”里能调音量、换一首。', 'info');
      else if (++tries < 40) setTimeout(show, 500);
    };
    setTimeout(show, 600);
  }

  // ---------- 第一次点按：建声音设备、解锁播放器 ----------
  const GESTURES = ['pointerdown', 'keydown', 'touchend'];
  let armed = false;
  function onGesture(event) {
    if (event && event.isTrusted === false) return;
    if (event && event.target && event.target.closest && event.target.closest('[data-bgm-control]')) return;   // 开关、音量自己处理
    if (!settings.on) { disarmGesture(); return; }   // 关着（没选过时默认关）：不碰声音设备
    unlock();
  }
  function armGesture() {
    if (armed) return;
    armed = true;
    GESTURES.forEach(type => document.addEventListener(type, onGesture, { capture: true, passive: true }));
  }
  function disarmGesture() {
    if (!armed) return;
    armed = false;
    GESTURES.forEach(type => document.removeEventListener(type, onGesture, { capture: true }));
  }
  function unlock() {
    ensureGraph();
    if (ctx && ctx.state !== 'running') { try { ctx.resume(); } catch (_) { /* 忽略 */ } }
    if (!unlocked) {
      unlocked = true;
      // 第二个播放器在这一下里先放一小段静音，以后换曲时才能自己开始放
      const spare = players[1];
      if (spare && spare.track < 0) {
        try { spare.el.src = SILENCE; const r = spare.el.play(); if (r && r.then) r.then(() => { if (spare.track < 0) spare.el.pause(); }, () => {}); } catch (_) { /* 忽略 */ }
      }
    }
    disarmGesture();
    sync();
  }

  // ---------- 停下的理由：页面在后台、静修开着 ----------
  function hold(reason, on) {
    if (on) holds.add(String(reason)); else holds.delete(String(reason));
    sync();
  }
  document.addEventListener('visibilitychange', () => hold('hidden', document.visibilityState === 'hidden'));
  global.addEventListener('pagehide', () => hold('hidden', true));
  global.addEventListener('pageshow', () => hold('hidden', document.visibilityState === 'hidden'));
  const focusOpen = () => !!document.body && document.body.dataset.focusOpen === '1';
  function watchFocus() {
    hold('focus', focusOpen());
    try { new MutationObserver(() => hold('focus', focusOpen())).observe(document.body, { attributes: true, attributeFilter: ['data-focus-open'] }); } catch (_) { /* 很旧的浏览器：靠下面的事件 */ }
  }
  global.addEventListener('lingtian:focus', event => hold('focus', !!(event && event.detail && event.detail.open)));
  if (document.visibilityState === 'hidden') holds.add('hidden');

  // ---------- 对外 ----------
  function setOn(value) {
    settings.on = !!value;
    saveSettings();
    if (settings.on) unlock(); else { disarmGesture(); sync(); }
  }
  // 同学自己点的开关（右上角圆钮、设置里的开关）：在这一下里打开（浏览器认这一下是同学点的，才肯出声）；第一次打开时等真放起来提示一次
  function userSetOn(value) {
    if (value && !storage.get(HINT)) hintPending = true;
    setOn(value);
  }
  function setVolume(value) {
    settings.volume = clamp(Number(value) || 0, 0, 1);
    saveSettings();
    if (playing) setMaster(useGraph ? settings.volume : 1, 0.08);
    if (!useGraph) players.forEach(p => { try { p.el.volume = clamp((p === cur ? 1 : 0) * settings.volume, 0, 1); } catch (_) { /* 忽略 */ } });
    notify();
  }
  function next() {
    if (!playing || !cur) { setOn(true); return; }
    if (transition) finishTransition();
    if (nxt.track < 0) load(nxt, nextIndex(cur.track));
    startTransition();
  }
  function status() {
    const track = cur && cur.track >= 0 ? TRACKS[cur.track] : null;
    return { on: settings.on, volume: settings.volume, chosen: settings.chosen, dot: showDot(), playing, unlocked, holds: [...holds], track: track ? { id: track.id, title: track.title, mode: track.mode } : null,
      time: cur && cur.track >= 0 ? cur.el.currentTime : 0, graph: !!ctx, context: ctx ? ctx.state : null };
  }

  // ---------- 界面：右上角圆钮、设置里的一组 ----------
  const label = () => settings.on ? '背景音乐：开（点一下关掉）' : settings.chosen ? '背景音乐：关（点一下打开）' : '背景音乐：默认关闭（点一下打开）';
  function paintButtons() {
    const s = status(), dot = showDot();
    document.querySelectorAll('[data-bgm-toggle]').forEach(button => {
      button.setAttribute('aria-pressed', String(settings.on));
      button.setAttribute('aria-label', label());
      button.title = settings.on && s.track ? `背景音乐 ·《${s.track.title}》（点一下关掉）` : label();
      button.classList.toggle('is-playing', s.playing);
      let mark = button.querySelector('.bgm-dot');
      if (dot && !mark) { mark = document.createElement('b'); mark.className = 'bgm-dot'; mark.setAttribute('aria-hidden', 'true'); button.appendChild(mark); }
      else if (!dot && mark) mark.remove();
    });
    document.querySelectorAll('.bgm-settings').forEach(paintPanel);
  }
  listeners.add(paintButtons);
  const panelHTML = () => `<div class="bgm-settings" data-bgm-control>
      <div class="bgm-settings-row"><span class="bgm-settings-name"><svg class="icon" aria-hidden="true"><use href="#i-music"/></svg>背景音乐</span>
        <button type="button" class="bgm-switch" role="switch" data-bgm-switch aria-checked="${settings.on}"><span class="bgm-switch-knob" aria-hidden="true"></span><span class="bgm-switch-text"></span></button></div>
      <label class="bgm-settings-row bgm-volume"><span>音量</span><input type="range" min="0" max="100" step="1" value="${Math.round(settings.volume * 100)}" data-bgm-volume aria-label="背景音乐音量"><output data-bgm-volume-value>${Math.round(settings.volume * 100)}</output></label>
      <div class="bgm-settings-row bgm-now"><span data-bgm-now></span><button type="button" class="button button-quiet" data-bgm-next>换一首</button></div>
      <p class="bgm-settings-note">默认关闭。打开以后，四首原创的古风曲子随机轮流放；进静修时自动停下，关上静修接着放。开关和音量只记在这台设备上。</p>
    </div>`;
  function paintPanel(panel) {
    const s = status();
    const sw = panel.querySelector('[data-bgm-switch]');
    if (sw) { sw.setAttribute('aria-checked', String(settings.on)); sw.querySelector('.bgm-switch-text').textContent = settings.on ? '开' : '关'; }
    const range = panel.querySelector('[data-bgm-volume]');
    if (range && document.activeElement !== range) range.value = String(Math.round(settings.volume * 100));
    const out = panel.querySelector('[data-bgm-volume-value]');
    if (out) out.textContent = String(Math.round(settings.volume * 100));
    const now = panel.querySelector('[data-bgm-now]');
    if (now) now.textContent = !settings.on ? (settings.chosen ? '已关' : '还没打开') : s.playing && s.track ? `正在放《${s.track.title}》· ${s.track.mode}` : s.holds.includes('focus') ? '静修中，先停一停' : unlocked ? '准备中…' : '点一下页面就开始放';
    const nextButton = panel.querySelector('[data-bgm-next]');
    if (nextButton) nextButton.disabled = !settings.on;
  }
  // 设置对话框每次打开都整块重画：看到“声音与游玩”那一节就把这一组放进去
  function mountPanel() {
    const dialog = document.getElementById('game-dialog');
    if (!dialog || dialog.dataset.kind !== 'settings') return;
    const section = dialog.querySelector('.settings-section');
    if (!section || section.querySelector('.bgm-settings')) return;
    const actions = section.querySelector('.settings-actions');
    const holder = document.createElement('div');
    holder.innerHTML = panelHTML();
    const panel = holder.firstElementChild;
    if (actions) actions.after(panel); else section.appendChild(panel);
    paintPanel(panel);
  }
  document.addEventListener('click', event => {
    const target = event.target && event.target.closest ? event.target : null;
    if (!target) return;
    if (target.closest('[data-bgm-toggle]')) { event.preventDefault(); userSetOn(!settings.on); return; }
    if (target.closest('[data-bgm-switch]')) { userSetOn(!settings.on); return; }
    if (target.closest('[data-bgm-next]')) { next(); }
  });
  document.addEventListener('input', event => {
    const range = event.target && event.target.closest ? event.target.closest('[data-bgm-volume]') : null;
    if (!range) return;
    setVolume(Number(range.value) / 100);
    if (settings.on && !playing) unlock();
  });

  function init() {
    watchFocus();
    paintButtons();
    const content = document.getElementById('dialog-content');
    if (content) { try { new MutationObserver(mountPanel).observe(content, { childList: true }); } catch (_) { /* 忽略 */ } }
    mountPanel();
    setInterval(paintButtons, 3000);   // 曲名、静修中等提示顺带刷新
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  if (settings.on) armGesture();   // 记着“开”的才等第一次点按；关着的（默认）一点不碰声音设备，等同学自己点“音乐”

  global.LingtianBgm = Object.freeze({ TRACKS, get on() { return settings.on; }, get volume() { return settings.volume; }, setOn, setVolume, next, hold, status,
    onChange(fn) { if (typeof fn === 'function') listeners.add(fn); return () => listeners.delete(fn); },
    // 调试用：把正在放的这首跳到离结尾还有几秒的地方（测换曲时的交叉淡化，不用等两分多钟）
    seekToEnd(secondsLeft) { if (cur && cur.track >= 0) { try { cur.el.currentTime = Math.max(WRAP, endOf(cur) - Math.max(0, Number(secondsLeft) || 0)); } catch (_) { /* 忽略 */ } } } });
})(typeof window !== 'undefined' ? window : globalThis);
