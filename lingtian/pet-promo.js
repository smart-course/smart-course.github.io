/* 云间灵田 · 进灵田的活动弹窗（阶段 402，2026-12-17）。
 * 老师：“在云间灵田做个弹窗，学生登录的时候能看到这个更新和打折广告。”同日更正：“闯关只是暂时不收灵石，其它还是要的”“换阵图卡也还是要收的”。
 * 说三件事：这段时间开章不收灵石，先去闯一闯；召唤时再用灵石和悟玉，截止日期以前都打折（划掉的旧价＋新价，用狐或虎举例）；草药、丹药、换阵图卡照旧。
 * 内容都照云函数给的 ext.promo（老师在工作台改了日期、折扣，这里跟着变）；活动不在、灵宠没对这位同学开放（快照里 enabled 为 false）就不弹。
 * 什么时候弹：每个学习日（早上 6 点换一天）最多一次，记在这台设备上；排在别的弹窗后面——开场画面、每日道藏、起道号、老师的警告、冬日礼物都收起来、
 *   灵田里什么都没开着，连着两次（隔 1.2 秒）都是这样才弹，不和别的叠在一起；同学已经自己打开了别的地方，就等他回到灵田。
 * 用法：pets-host.js 每收到一份灵宠快照就调 SpiritPetPromo.offer(snapshot, 账号摘要)。样式在 pet-quest.css 末尾（.pq-promo），按钮、划价沿用灵契的。 */
(function (global) {
  'use strict';
  const doc = global.document;
  if (!doc) return;
  const KEY = 'lingtian-pet-promo:', STEP = 1200, TRIES = 300;   // 等上 6 分钟还没轮到就算了，下次进灵田再说
  const E = value => String(value === undefined || value === null ? '' : value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
  const fmt = value => (Number(value) || 0).toLocaleString('zh-CN');
  const dayOf = ms => new Date(ms + 2 * 3600000).toISOString().slice(0, 10);   // 学习日：北京时间早上 6 点换一天（＋8 −6 小时）
  let latest = null, account = '', timer = 0, tries = 0, calm = 0, shown = '', dialog = null, art = null, cardsReady = false, asked = false;
  const promoOf = snapshot => { const p = snapshot && snapshot.enabled !== false && snapshot.ext && snapshot.ext.promo; return p && p.active && (p.samples || []).length ? p : null; };
  const now = () => Number(latest && latest.serverTime) ? latest.serverTime + Math.max(0, Date.now() - latest.heardAt) : Date.now();
  const seen = day => { if (shown === day) return true; try { return global.localStorage.getItem(KEY + account) === day; } catch (_) { return false; } };
  const mark = day => { shown = day; try { global.localStorage.setItem(KEY + account, day); } catch (_) { /* 浏览器不让存：这一页里不再弹 */ } };
  /** 每日道藏的邀请要等道藏卡备好才弹，网慢时比灵田晚好几秒：没备好以前先不轮到这里，免得抢在它前面 */
  function askCards() {
    if (asked) return; asked = true;
    const boot = global.SpiritGameBoot, engine = global.LingtianHost && global.LingtianHost.engine, done = () => { cardsReady = true; };
    if (boot && boot.prepareCards && engine) Promise.resolve(boot.prepareCards(engine)).then(done, done); else done();
  }
  /** 现在能不能弹：灵田就在眼前、什么都没开着、别的弹窗也没有在排队 */
  function clear() {
    const splash = doc.getElementById('game-boot-splash'), cards = doc.getElementById('cards-host'), bridge = global.LingtianBridge, gift = latest.ext.deerGift, body = doc.body;
    if (doc.hidden || splash && !splash.hidden || body.classList.contains('game-booting') || doc.querySelector('dialog[open]') || cards && !cards.hidden) return false;
    if (body.dataset.focusOpen === '1' || body.classList.contains('lp-panel-open') || body.dataset.fullscreenPage && body.dataset.fullscreenPage !== 'garden') return false;
    if (doc.querySelector('.game-sheet:not([hidden])')) return false;                         // 今日修行、五境修行等面板开着
    if (!cardsReady && tries < 16) return false;                                              // 道藏卡还没备好：每日道藏可能马上要弹；等 20 秒还没好就不等了
    if (gift && gift.pending && !(global.SpiritWinterGift && global.SpiritWinterGift.shown)) return false;   // 冬日礼物先弹
    if (latest.ext.chestGift && latest.ext.chestGift.pending && !(global.SpiritChestGift && global.SpiritChestGift.shown && !global.SpiritChestGift.isOpen)) return false;   // 12月24日20点三箱藏灵契礼盒先弹
    if (global.SpiritStarTreeGift && global.SpiritStarTreeGift.pending && !global.SpiritStarTreeGift.shown) return false;   // 12月25日星夜礼盒先弹
    if (bridge && 'profile' in bridge) { const profile = bridge.profile; if (profile ? profile.needsAlias : tries < 16) return false; }   // 先起道号；资料一直读不到的等 20 秒
    return true;
  }
  function attempt() {
    timer = 0;
    const p = promoOf(latest);
    if (!p || dialog || !(now() < p.endsAt) || seen(dayOf(now()))) return;
    calm = clear() ? calm + 1 : 0;
    if (calm >= 2) { open(p); return; }
    if (++tries < TRIES) timer = setTimeout(attempt, STEP);
  }
  /** 收到一份灵宠快照：今天还没弹过就排上 */
  function offer(snapshot, who) {
    latest = { serverTime: snapshot && snapshot.serverTime, heardAt: Date.now(), enabled: snapshot && snapshot.enabled, ext: (snapshot && snapshot.ext) || {}, pets: snapshot && snapshot.pets };
    account = String(who || '').slice(0, 16) || 'local';
    const p = promoOf(latest);
    if (!p || timer || dialog || tries >= TRIES || seen(dayOf(now()))) return;
    const url = !art && global.SpiritPetArt && global.SpiritPetArt.url ? global.SpiritPetArt.url(sampleOf(p).speciesId, 1) : '';
    if (url && global.Image) { art = new global.Image(); art.src = url; }   // 轮到它还要两三秒：插画先取回来，免得弹出来时那一块空着
    askCards(); calm = 0; timer = setTimeout(attempt, STEP);
  }
  const icon = name => '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-' + name + '"/></svg>';
  const price = (kind, full, value) => '<span class="pq-price' + (full > value ? ' is-cut' : '') + '">' + (full > value ? '<s class="pq-price-old"><span class="pq-sr">原价</span>' + fmt(full) + '</s>' : '') + '<span class="pq-price-now"><span class="pq-sr">现在</span><span class="pq-amt"><span class="pq-amt-ic">' + icon(kind) + '</span><b>' + fmt(value) + '</b><span class="pq-amt-unit">' + (kind === 'stone' ? '灵石' : '悟玉') + '</span></span></span></span>';
  /** 用狐或虎举例：先挑还没结缘的那一只 */
  function sampleOf(p) { const own = ((latest.pets && latest.pets.collection) || []).map(pet => pet.speciesId || pet.id); return p.samples.find(s => !own.includes(s.speciesId)) || p.samples[0]; }
  function html(p) {
    const label = (/^\d/.test(p.label || '') ? ' ' : '') + (p.label || '');   // 接在汉字后面：“灵宠召唤半价”“灵宠召唤 8 折”
    const s = sampleOf(p), url = global.SpiritPetArt && global.SpiritPetArt.url ? global.SpiritPetArt.url(s.speciesId, 1) : '';
    const lines = p.deferStones ? ['这段时间开启一章<b>不收灵石</b>，先去闯一闯。', '闯过四关，召唤时再用灵石和悟玉' + (p.label ? '，到 ' + E(p.day) + '都<b>' + E(label) + '</b>。' : '。')] : ['开启一章、召唤灵宠用的灵石和悟玉，到 ' + E(p.day) + '都<b>' + E(label) + '</b>。'];
    return '<div class="pq-promo-card"><button type="button" class="pq-promo-x" data-pp="close" aria-label="关闭"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>' +
      '<div class="pq-promo-pic">' + (url ? '<img src="' + E(url) + '" alt="' + E(s.name) + '" decoding="async">' : '') + '</div>' +
      '<div class="pq-promo-text"><span class="pq-promo-tag">' + (p.label ? '限时' + E(label) + ' · ' : '') + '到 ' + E(p.day) + '</span><h2 id="pq-promo-title">' + (p.label ? '灵宠召唤' + E(label) : '灵宠闯关先不收灵石') + '</h2>' +
      lines.map(text => '<p>' + text + '</p>').join('') +
      '<div class="pq-promo-sample"><span>召唤' + E(s.name) + '</span>' + price('stone', s.full.stones, s.stones) + price('jade', s.full.jade, s.jade) + '</div>' +
      '<p class="pq-promo-small">草药、丹药照旧要用，换阵图卡照旧要灵石。</p>' +
      '<div class="pq-promo-actions"><button type="button" class="pq-btn pq-btn-gold" data-pp="go">去看灵宠</button><button type="button" class="pq-btn pq-btn-line" data-pp="close">知道了</button></div></div></div>';
  }
  function open(p) {
    mark(dayOf(now()));
    dialog = doc.createElement('dialog'); dialog.className = 'pq-promo'; dialog.setAttribute('aria-labelledby', 'pq-promo-title');
    dialog.innerHTML = html(p);
    dialog.addEventListener('close', () => { dialog && dialog.remove(); dialog = null; });
    dialog.addEventListener('click', event => {
      const act = event.target.closest('[data-pp]'); if (!act) return;
      close();
      if (act.dataset.pp === 'go') { try { global.LingtianPets.openQuest('ladder'); } catch (_) { /* 打不开就留在灵田 */ } }
    });
    doc.body.appendChild(dialog);
    try { dialog.showModal(); } catch (_) { dialog.setAttribute('open', ''); }
    const first = dialog.querySelector('[data-pp="go"]'); if (first) first.focus({ preventScroll: true });
  }
  function close() { if (!dialog) return; const node = dialog; try { node.close(); } catch (_) { /* 已经关了 */ } node.remove(); dialog = null; }
  global.SpiritPetPromo = Object.freeze({ offer, close, dayOf, get isOpen() { return !!dialog; } });
})(typeof window !== 'undefined' ? window : globalThis);
