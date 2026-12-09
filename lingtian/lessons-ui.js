/* 云间灵田 · 每日功课（2026-12-03，阶段 366）的界面。规则在 game.js（getLessonsInfo、claimLesson），云端在 server/src/lessons-service.ts。
 * 老师：“可以设计一些每日任务，确保学生每天完成后有一笔固定的收入。”
 * 入口：左上角一直看得到的“今日修行”卡片——标题换成“每日功课 3/6”，有能领的时右上角的小圆点（数字）亮起；点开“今日修行”面板，第一块就是每日功课：
 *   每项一行（名称、说明、进度条、+50、领取／去做），最下面一行全勤 +300；底下写明“明早 6:00 刷新”。领到时照收获的画法冒一圈金光、飘出“+50”，全勤时更大一圈。
 *   一键领取（2026-12-09 阶段 373，老师：“设置一个一键领取所有每日功课的奖励。”）：标题下面一条金色按钮，写明这一下能领几项、多少灵石。
 * 数据：照料、收获、答题、拜访、灵宠、道藏的进度都在灵田存档里（每次同步都带回来）；静修分钟和第六项要云端算，读 /api/lessons：
 *   进灵田时读一次，之后在打开面板、关上静修、换了学习日时再读（不跟着 30 秒的刷新读，省云端调用）。
 * 离线练习版（没有云端）不显示。 */
(function (global) {
  'use strict';
  const document = global.document;
  if (!document || global.LingtianLessons) return;
  const ICONS = { tend: 'watering', harvest: 'harvest', quiz: 'formation', focus: 'clock', visit: 'users', pet: 'paw', pack: 'cards', tend6: 'hoe' };
  // “去做”：说得清去哪儿做的几项给一个快捷按钮（照料、收获、答题就在灵田里做，不给）
  const GO = { focus: '去静修', visit: '去拜访', pack: '去道藏', pet: '去灵宠' };
  const esc = value => String(value == null ? '' : value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const icon = name => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  const host = () => global.LingtianHost || null;
  const engine = () => (host() && host().engine) || null;
  const online = () => { const e = engine(); return !!(e && e.online && typeof e.getLessonsInfo === 'function' && typeof e.claimLesson === 'function'); };
  let signature = '', busy = '', lastLoad = 0, loadedOnce = false, cardBound = false;

  function info() {
    if (!online()) return null;
    const server = engine().lessons;
    try { return engine().getLessonsInfo({ focusMs: server ? server.focusMs : 0, slot: server ? server.slot : null }); } catch (_) { return null; }
  }
  function load(force) {
    const e = engine();
    if (!online() || typeof e.loadLessons !== 'function') return null;
    const now = Date.now();
    if (!force && now - lastLoad < 10000) return null;
    lastLoad = now; loadedOnce = true;
    return e.loadLessons();
  }
  // 换了学习日（早上 6 点以后第一次看）：云端那份还是昨天的，再读一次（定今天的第六项）
  function staleCheck(view) {
    const server = engine() && engine().lessons;
    if (view && (!server || server.day !== view.day) && Date.now() - lastLoad > 30000) void load(true);
  }

  /** 给左上角“今日修行”卡片用（app.js renderJourneyEntry） */
  function summary() {
    const view = info();
    if (!view) return { ready: false, claimable: 0 };
    if (!loadedOnce) void load(true);
    staleCheck(view);
    const allDone = view.bonus.claimed;
    return { ready: true, done: view.done, count: view.count, claimable: view.claimable, earned: view.earned, total: view.total, allDone,
      title: allDone ? '每日功课 · 已全勤' : `每日功课 ${view.done}/${view.count}`,
      note: view.claimable ? `${view.claimable} 项可以领 · 每天共 ${view.total} 灵石` : allDone ? `今天已得 ${view.earned} 灵石 · 明早 6:00 刷新` : `做完六项共得 ${view.total} 灵石` };
  }

  function row(item, view) {
    const pct = Math.round(100 * Math.min(item.progress, item.target) / item.target);
    const state = item.claimed ? 'is-claimed' : item.canClaim ? 'is-ready' : '';
    const count = item.id === 'focus' ? `${item.progress}/${item.target} 分钟` : `${item.progress}/${item.target}`;
    let side;
    if (item.claimed) side = `<span class="lesson-done">${icon('check')}已领 ${item.reward}</span>`;
    else if (item.canClaim) side = `<button type="button" class="lesson-claim" data-lesson-claim="${esc(item.id)}"${busy ? ' disabled' : ''} aria-label="领取「${esc(item.name)}」的 ${item.reward} 灵石">领 +${item.reward}</button>`;
    else side = `<span class="lesson-reward">+${item.reward}</span>${GO[item.id] ? `<button type="button" class="lesson-go" data-lesson-go="${esc(item.id)}">${GO[item.id]}</button>` : ''}`;
    return `<li class="lesson-item ${state}" data-lesson="${esc(item.id)}">
      <span class="lesson-icon">${icon(ICONS[item.id] || 'leaf')}</span>
      <span class="lesson-text"><strong>${esc(item.name)}<em>${esc(count)}</em></strong><small>${esc(item.description)}</small>
        <span class="lesson-bar" role="progressbar" aria-label="${esc(item.name)}进度" aria-valuemin="0" aria-valuemax="${item.target}" aria-valuenow="${Math.min(item.progress, item.target)}"><i style="width:${pct}%"></i></span></span>
      <span class="lesson-side">${side}</span>
    </li>`;
  }
  function markup(view) {
    const items = view.items.map(item => row(item, view)).join('')
      + (view.items.length < view.count ? `<li class="lesson-item is-waiting"><span class="lesson-icon">${icon('leaf')}</span><span class="lesson-text"><strong>第六项</strong><small>正在读取今天的第六项……</small></span><span class="lesson-side"></span></li>` : '');
    const b = view.bonus;
    const bonusSide = b.claimed ? `<span class="lesson-done">${icon('check')}已领 ${b.reward}</span>`
      : b.canClaim ? `<button type="button" class="lesson-claim lesson-claim-bonus" data-lesson-claim="bonus"${busy ? ' disabled' : ''} aria-label="领取全勤奖 ${b.reward} 灵石">领 +${b.reward}</button>`
        : `<span class="lesson-reward">+${b.reward}</span>`;
    // 一键领取：能领的几项，领完正好满六项时连全勤一起；今天都领完了就不显示
    const ready = view.items.filter(item => item.canClaim), full = view.items.length === view.count && view.items.every(item => item.claimed || item.canClaim) && !b.claimed;
    const sum = ready.reduce((n, item) => n + item.reward, 0) + (full ? b.reward : 0);
    const all = b.claimed ? '' : `<button type="button" class="lesson-claim lesson-claim-all" data-lesson-claim="all"${busy || !sum ? ' disabled' : ''}>`
      + (sum ? `${icon('spark')}<span>一键领取<b>${ready.length ? `${ready.length} 项` : ''}${full ? `${ready.length ? '＋' : ''}全勤` : ''}</b></span><em>+${sum} 灵石</em>` : `<span>一键领取</span><em>做完的功课在这里一次领齐</em>`) + '</button>';
    const refresh = new Date(view.refreshAt);
    const when = Number.isFinite(refresh.getTime()) ? '明早 6:00 刷新' : '每天早上 6:00 刷新';
    return `<div class="lesson-head"><div><h2>每日功课</h2><p>做完一项领 ${view.reward} 灵石，六项都领完再得全勤 ${b.reward}，每天共 ${view.total}。</p></div>
        <span class="lesson-tally" aria-label="已领 ${view.done} 项，共 ${view.count} 项"><b>${view.done}</b>/${view.count}</span></div>
      ${all}
      <ol class="lesson-list">${items}</ol>
      <div class="lesson-bonus${b.claimed ? ' is-claimed' : b.canClaim ? ' is-ready' : ''}">
        <span class="lesson-seal" aria-hidden="true">勤</span>
        <span class="lesson-text"><strong>全勤奖</strong><small>${b.claimed ? '今天六项全勤，辛苦了。' : `六项都领完再得 ${b.reward} 灵石（已领 ${view.done}/${view.count}）。`}</small></span>
        <span class="lesson-side">${bonusSide}</span>
      </div>
      <p class="lesson-foot">${icon('clock')}<span>${when} · 夜里 3:00—6:00 休田不能领 · 今天已得 <b>${view.earned}</b>/${view.total} 灵石</span></p>`;
  }
  function render() {
    const card = document.getElementById('lesson-card');
    if (!card) return;
    const view = info();
    if (!view) { if (!card.hidden) { card.hidden = true; card.innerHTML = ''; signature = ''; } return; }
    if (!loadedOnce) void load(true);
    staleCheck(view);
    bind(card);
    const sig = JSON.stringify([view.day, view.slot, view.items.map(i => [i.id, i.progress, i.claimed, i.canClaim]), view.bonus, busy]);
    if (sig === signature && !card.hidden) return;
    signature = sig;
    const focused = document.activeElement && card.contains(document.activeElement) ? document.activeElement.getAttribute('data-lesson-claim') || document.activeElement.getAttribute('data-lesson-go') : null;
    card.innerHTML = markup(view);
    card.hidden = false;
    if (focused) { const again = card.querySelector(`[data-lesson-claim="${focused}"],[data-lesson-go="${focused}"]`); if (again) again.focus({ preventScroll: true }); }
  }

  // 领到时照收获的画法：一圈金光、几颗星、飘起“+50”（style.css 的 harvest-burst）
  function burst(anchor, text, big) {
    const card = document.getElementById('lesson-card');
    if (!card || !anchor) return;
    const box = card.getBoundingClientRect(), r = anchor.getBoundingClientRect();
    const node = document.createElement('div');
    node.className = 'harvest-burst lesson-burst' + (big ? ' is-big' : '');
    node.setAttribute('aria-hidden', 'true');
    node.style.cssText = `left:${r.left - box.left + r.width / 2}px;top:${r.top - box.top + r.height / 2 - 6}px;--harvest-color:#d6a53f;--burst-delay:0ms`;
    const reduced = global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const sparks = big ? 12 : 8;
    node.innerHTML = (reduced ? '' : '<i class="harvest-ring"></i>' + Array.from({ length: sparks }, (_, n) => {
      const a = n * 2 * Math.PI / sparks, reach = big ? 46 : 31;
      return `<i class="harvest-spark" style="--dx:${Math.cos(a) * (reach + n % 3 * 9)}px;--dy:${Math.sin(a) * reach - 30}px;--spin:${n * 47}deg"></i>`;
    }).join('')) + `<span class="harvest-reward">${esc(text)}</span>`;
    card.appendChild(node);
    setTimeout(() => node.remove(), 1700);
  }
  async function claim(id, button) {
    if (busy || !online()) return;
    busy = id; render();
    let result = null;
    try { result = await engine().claimLesson(id); } catch (_) { result = null; }
    busy = '';
    render();
    if (result && result.ok) {
      if (id === 'all') {   // 一键领取：在按钮上冒一圈；领到的几项各冒一个“+50”
        const card = document.getElementById('lesson-card'), gained = result.reward ? result.reward.stones : 0;
        burst(card && (card.querySelector('.lesson-claim-all') || card.querySelector('.lesson-head')), `+${gained} 灵石`, true);
        (result.lessons || []).forEach(one => burst(card && card.querySelector(`[data-lesson="${one}"] .lesson-side`), '+50', false));
        return;
      }
      const anchor = document.querySelector(id === 'bonus' ? '#lesson-card .lesson-bonus .lesson-side' : `#lesson-card [data-lesson="${id}"] .lesson-side`) || button;
      burst(anchor, id === 'bonus' ? `全勤 +${result.reward ? result.reward.stones : 300} 灵石` : `+${result.reward ? result.reward.stones : 50} 灵石`, id === 'bonus');
    }
  }
  function go(id) {
    const h = host();
    if (id === 'focus' && global.LingtianFocus) return global.LingtianFocus.open();
    if (id === 'visit') { const nav = document.querySelector('[data-fullscreen-nav="neighbors"]'); if (nav) nav.click(); return; }
    if (id === 'pack' && h && typeof h.openCards === 'function') return h.openCards();
    if (id === 'pet') { const entry = document.getElementById('pet-entry'); if (entry) entry.click(); }
  }
  function bind(card) {
    if (cardBound) return;
    cardBound = true;
    card.addEventListener('click', event => {
      const target = event.target && event.target.closest ? event.target : null;
      if (!target) return;
      const claimButton = target.closest('[data-lesson-claim]');
      if (claimButton && !claimButton.disabled) { void claim(claimButton.getAttribute('data-lesson-claim'), claimButton); return; }
      const goButton = target.closest('[data-lesson-go]');
      if (goButton) go(goButton.getAttribute('data-lesson-go'));
    });
  }
  // 打开“今日修行”面板时、关上静修时，再读一次云端（静修分钟）
  document.addEventListener('click', event => { if (event.target && event.target.closest && event.target.closest('#game-quest-peek')) void load(false); }, true);
  global.addEventListener('lingtian:focus', event => { if (!(event && event.detail && event.detail.open)) setTimeout(() => void load(true), 1200); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { const view = info(); if (view) staleCheck(view); } });

  global.LingtianLessons = Object.freeze({ summary, update: render, load: () => load(true), info });
})(typeof window !== 'undefined' ? window : globalThis);
