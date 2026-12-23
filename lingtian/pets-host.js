/* 云间灵田 · 灵宠接入层（智慧课堂，2026-12-02）。
 * 用户：“你先理解一下压缩包中的说明和项目，帮我把压缩包中的灵宠板块加入到现有云间灵田中。”
 * 灵宠包（lingpets/，补充包 v158）自带界面和三维模型；这里做四件事：
 *   1. 和云函数 /api/pets 说话的“引擎”：读快照、发操作（一次只发一个；网络不通时用同一个操作编号重发，后台不会重复执行）；
 *   2. 入口：底部导航栏最后一颗“灵宠”（index.html 的 #pet-entry，app.js 的命令 pets；老师在工作台开放了本课程的灵宠才出现）。
 *      阶段 391（2026-12-11 老师：“把底部导航栏的‘仙途长卷’换成‘灵宠’”）以前是灵田右下角“田块照料”旁边的一颗圆钮；
 *   3. 按需加载灵宠包（51 个脚本和模型只在点开灵宠、或已经有灵宠跟着时才下载），打开包内的灵宠面板；
 *   4. 把正在陪伴的那只灵宠挂进灵田的三维场景（scene.js 的 attachPetLayer），小屋的床位、门口从洞天小景那一层取。
 *   5. 灵宠技能（阶段 384）：云函数结算的浇水、偷采出小提示，在线时田里那只走到田边浇水（见第六节）。
 * 结缘走“灵契”（挑战、召唤、宝箱）和兑换：界面在 pet-quest-ui.js，这里只负责打开它。
 * 灵宠居（四款小屋）并入洞天小景：买、安放、摆位都是原来的那一套，这里只给一个去洞天的入口。 */
(function (global) {
  'use strict';
  const doc = global.document;
  if (!doc) return;
  const BASE = new URL('lingpets/', doc.baseURI).href;
  const host = () => global.LingtianHost || null, bridge = () => global.LingtianBridge || null;
  const uuid = () => (global.crypto && global.crypto.randomUUID ? global.crypto.randomUUID() : 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 12));
  function freeze(value) { if (value && typeof value === 'object' && !Object.isFrozen(value)) { Object.values(value).forEach(freeze); Object.freeze(value); } return value; }
  /** 灵石、悟玉的新图标（index.html 的雪碧图里）；别的名字返回空串，由各界面自己兜底 */
  const icon = name => (name === 'stone' || name === 'jade' || name === 'paw') ? '<svg class="lp-icon lp-icon-' + name + '" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-' + name + '"/></svg>' : '';
  const toast = (message, type) => { try { host()?.toast?.(message, type === 'error' ? 'error' : type === 'success' ? 'success' : 'info'); } catch (_) { /* 忽略 */ } };

  // ---------- 一、引擎 ----------
  const listeners = new Set();
  let snapshot = null, accountKey = '', queue = Promise.resolve(), closed = false;
  function emptySnapshot() {
    const Pets = global.SpiritPetCore;
    return freeze({ profileId: 'pending', online: true, connection: 'connected', connectionError: '', jade: 0, totalFocusMs: 0, active: null, lockConflict: false, revision: 0, enabled: false, observer: false,
      wallet: { stones: 0, bag: {}, pills: {}, focusAccount: false }, ext: null,
      pets: Pets ? Pets.snapshot({ totalFocusMs: 0, pets: Pets.empty() }, Date.now()) : { version: 1, collection: [], inventory: {}, activeId: null, starterClaimed: false, effectiveFocusMinutes: 0 } });
  }
  const getSnapshot = () => snapshot || emptySnapshot();
  function emit() { for (const fn of [...listeners]) { try { fn(getSnapshot()); } catch (error) { console.error('灵宠界面更新出错', error); } } }
  function accept(data) {
    if (data.accountKey) accountKey = data.accountKey;
    if (!data.snapshot) return;
    // 没开放时后台只回 {enabled:false}：补成完整的空快照，界面不用到处判断
    snapshot = data.snapshot.enabled === false ? freeze({ ...emptySnapshot(), enabled: false, observer: !!data.snapshot.observer }) : freeze({ connectionError: '', lockConflict: false, ...data.snapshot });
    emit(); syncEntry(); watchPromo(data.serverTime); watchChestGift(data.serverTime);
    // 冬日礼物（阶段 380）：后台办好了、还没点“收下”的，进灵田后弹礼物对话框（winter-gift.js 自己挑时候，这一页只弹一次）
    try { global.SpiritWinterGift?.offer?.(snapshot, engine); } catch (_) { /* 礼物弹不出来不影响灵宠 */ }
    // 冬夜免费赠送一次「三箱藏灵契」开箱礼（阶段 427，北京时间 2026-12-24 20:00 起生效）
    try { global.SpiritChestGift?.offer?.(snapshot, engine); } catch (_) { /* 礼物弹不出来不影响灵宠 */ }
    // 进灵田的活动弹窗（阶段 402）：每个学习日最多一次，排在别的弹窗后面（pet-promo.js 自己挑时候）
    try { global.SpiritPetPromo?.offer?.(snapshot, accountKey); } catch (_) { /* 弹不出来不影响灵宠 */ }
    // 冬日红绒帽（阶段 380）：现在是不是 12 月、帽子有没有、哪几只摘下了——交给 winter-hat.js（四态图和三维模型上的帽子跟着变）
    try { global.SpiritPetHat?.setState?.(snapshot); } catch (_) { /* 帽子画不出来不影响灵宠 */ }
    if (data.petSkills) noteSkills(data.petSkills, 'pets');   // 灵宠技能（阶段 384）：这一笔里顺带结算的浇水、偷采
  }
  // 限时活动（阶段 402）：活动结束的那一刻重读一遍，页面上换成原价（错开几秒，免得大家同时来读）；隔很久的先设到 12 小时后再看一次
  let promoTimer = 0, chestGiftTimer = 0;
  function watchPromo(serverTime) {
    clearTimeout(promoTimer);
    const p = snapshot?.ext?.promo, now = Number(serverTime) || Number(snapshot?.serverTime) || Date.now();
    if (!p?.active || !(p.endsAt > now)) return;
    const left = p.endsAt - now, far = left > 12 * 3600000;
    promoTimer = setTimeout(() => { if (far) watchPromo(now + 12 * 3600000); else void refreshPets(); }, far ? 12 * 3600000 : left + 500 + Math.random() * 4000);
  }
  // 2026-12-24 20:00 之前已经在线的同学：到点自动重读一次灵宠快照，准时弹出三箱藏灵契礼盒（错开几秒避免全班同秒并发）
  function watchChestGift(serverTime) {
    clearTimeout(chestGiftTimer);
    const cg = snapshot?.ext?.chestGift, now = Number(serverTime) || Number(snapshot?.serverTime) || Date.now();
    const startsAt = Number(cg?.startsAt || snapshot?.ext?.chestGiftFrom) || 0;
    if (!cg || cg.done || cg.open || !(startsAt > now)) return;
    const left = startsAt - now, far = left > 12 * 3600000;
    chestGiftTimer = setTimeout(() => { if (far) watchChestGift(now + 12 * 3600000); else void refreshPets(); }, far ? 12 * 3600000 : left + 800 + Math.random() * 3500);
  }
  async function call(body) {
    const out = await bridge().request('/api/pets', body);
    const data = out && out.body;
    if (!data || typeof data !== 'object') return { ok: false, code: 'bad_response', message: '云端暂时没有回应，请稍后再试。' };
    if ((out.status || 200) >= 400 || data.ok === false) return { ok: false, code: data.code || 'request_failed', message: data.message || '这次操作没有完成。', status: out.status };
    accept(data);
    return { ok: true, serverTime: data.serverTime, snapshot: getSnapshot(), result: data.result || {} };
  }
  const offline = body => ({ ok: false, code: 'network_error', message: body ? '网络不通，这次操作的结果还不确定：稍后重新打开看看，同一个操作不会算两次。' : '暂时读不到灵宠，请检查网络后再试。' });
  function enqueue(work) { const task = queue.then(work, work); queue = task.then(() => undefined, () => undefined); return task; }
  function refreshPets() { return enqueue(() => call().catch(() => offline(null))); }
  function command(action, args) {
    const requestId = uuid();
    const run = async () => {
      if (closed) return { ok: false, message: '灵宠已经关闭。' };
      if (!accountKey) { const first = await call().catch(() => offline(null)); if (!first.ok) return first; }
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const result = await call({ accountKey, requestId, action, args });
          // 灵石、草药、丹药动过：让灵田那边马上读一次新存档（顶上的灵石、乾坤袋跟着变）
          if (result.ok && (result.result.pet || action === 'openChest' || action === 'openChestGift')) { try { void host()?.engine?.refresh?.({ settlePending: false }); } catch (_) { /* 忽略 */ } }
          return result;
        } catch (_) { if (attempt === 0) await new Promise(resolve => setTimeout(resolve, 900)); }
      }
      return { ...offline(true), retry: () => enqueue(run) };
    };
    return enqueue(run);
  }
  const priceArgs = (price, jade) => (price ? { stones: price.stones || 0, ...(jade ? { jade: price.jade || 0 } : {}) } : {});
  const engine = Object.freeze({
    getSnapshot, subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }, refreshPets,
    // 包内界面原有的十个动作（结缘改走灵契，这里不再受理）
    adoptPet: () => Promise.resolve({ ok: false, code: 'pet_quest_required', message: '先完成它的一章挑战，再召唤或开宝箱。' }),
    buyPetFood: (foodId, quantity) => command('buyPetFood', { foodId, quantity: quantity ?? 1 }), feedPet: (petId, foodId) => command('feedPet', { petId, foodId }),
    evolvePet: petId => command('evolvePet', { petId }), setPetCompanion: petId => command('setPetCompanion', { petId: petId ?? null }),
    interactPet: (petId, kind) => command('interactPet', { petId, kind }), renamePet: (petId, name) => command('renamePet', { petId, name }),
    startPetTrial: petId => command('startPetTrial', { petId }), answerPetTrial: (petId, trialId, questionId, optionId) => command('answerPetTrial', { petId, trialId, questionId, optionId }),
    cancelPetTrial: petId => command('cancelPetTrial', { petId }),
    // 宿主加的：饮水、调养、灵契（挑战、召唤、宝箱）、兑换
    buyPetWater: (waterId, quantity) => command('buyPetWater', { waterId, quantity: quantity ?? 1 }), givePetWater: (petId, waterId) => command('givePetWater', { petId, waterId }),
    revivePet: petId => command('revivePet', { petId }),
    buyCardPack: () => command('buyCardPack', {}),   // 道藏卡牌包（阶段 373）
    // price：同学在页面上看到的价（灵石、悟玉），云函数核对——现在更贵就不扣，请他看清再点（阶段 402）。旧云函数不认，界面那时不传
    startQuest: (speciesId, price) => command('startQuest', { speciesId, ...priceArgs(price, true) }), rerollQuestCard: (speciesId, slot) => command('rerollQuestCard', { speciesId, slot }),
    beginQuestStage: (speciesId, stage) => command('beginQuestStage', { speciesId, stage }), advanceQuestStory: (speciesId, stage) => command('advanceQuestStory', { speciesId, stage }),
    answerQuestStage: (speciesId, stage, optionId) => command('answerQuestStage', { speciesId, stage, optionId }), playQuestCard: (speciesId, stage, cardId) => command('playQuestCard', { speciesId, stage, cardId }),
    summonPet: (speciesId, price) => command('summonPet', { speciesId, ...priceArgs(price, true) }), openChest: (index, price) => command('openChest', { index, ...priceArgs(price, false) }), openChestGift: index => command('openChestGift', { index }), exchange: (side, jade) => command('exchange', { side, jade }),
    listJade: (jade, price) => command('listJade', { jade, price }), cancelJadeListing: listingId => command('cancelJadeListing', { listingId }), buyJade: (listingId, jade) => command('buyJade', { listingId, jade }),
    ackDeerGift: () => command('ackDeerGift', {}),   // 冬日礼物对话框里点“收下”（阶段 380）
    buyWinterHat: () => command('buyWinterHat', {}), wearWinterHat: (speciesId, on) => command('wearWinterHat', { speciesId, on: !!on }),   // 冬日红绒帽（阶段 380）
    learnPetSkill: skill => command('learnPetSkill', { skill }),   // 灵宠技能：浇水、偷采（阶段 384）
    // 答题前静修要停着：静修只在它自己的页面开着时计时，这里读一次最新状态；还在计时就请同学先去暂停
    async pause() {
      if (getSnapshot().active?.status !== 'running') return { ok: true };
      const fresh = await refreshPets();
      if (fresh.ok && getSnapshot().active?.status !== 'running') return { ok: true };
      return { ok: false, message: '静修正在计时：先到静修里暂停，再来答题。' };
    },
    resetAccount() { snapshot = null; accountKey = ''; emit(); }, destroy() { closed = true; listeners.clear(); }
  });

  // ---------- 二、入口：底部导航栏的“灵宠”（阶段 391 以前是田块照料旁边的圆钮） ----------
  let entry = null;
  function needsCare(value) {
    const care = value.ext?.care?.pets || {};
    return (value.pets?.collection || []).some(pet => Number(pet.satiety) < 25 || Number(care[pet.id]?.hydration) < 25 || care[pet.id]?.state === 'dormant');
  }
  function hasNews(value) { return !!value.ext && (value.ext.chestGift?.pending || value.ext.chest?.eligible || value.ext.ladder.some(item => item.status === 'summonable')); }
  function syncEntry() {
    const value = getSnapshot();
    if (!entry) entry = doc.getElementById('pet-entry');   // 导航栏里那一颗（点它由 app.js 的命令 pets 打开面板）
    if (!entry) return;
    entry.hidden = !value.enabled;
    if (!value.enabled) return;
    const care = needsCare(value), news = hasNews(value), dot = entry.querySelector('.pet-entry-dot');
    dot.hidden = !(care || news); dot.dataset.kind = care ? 'care' : 'news';
    entry.setAttribute('aria-label', '打开灵宠' + (care ? '（有灵宠饿了或渴了）' : news ? '（有灵宠可以召唤或宝箱可开）' : ''));
    entry.title = care ? '有灵宠饿了或渴了' : news ? '有灵宠可以召唤，或宝箱可以开了' : '灵宠';
  }

  // ---------- 神秘灵契的徽记（2026-12-02 用户：“神秘灵契的图标再设计一下，要有神秘感，豪华感”）----------
  // 一枚金边的夜色圆章：满月的光里一个长耳的剪影，只见轮廓不见真容；星屑、云气、四角金菱。灵契界面和灵宠面板共用
  global.SpiritMysteryArt = function () {
    return '<svg class="lp-mystery" viewBox="0 0 120 120" aria-hidden="true" focusable="false"><defs>' +
      '<radialGradient id="lp-my-sky" cx=".5" cy=".36" r=".78"><stop offset="0" stop-color="#46539c"/><stop offset=".5" stop-color="#232a60"/><stop offset="1" stop-color="#0c0f2e"/></radialGradient>' +
      '<linearGradient id="lp-my-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3c2"/><stop offset=".42" stop-color="#e6c064"/><stop offset=".7" stop-color="#b98d2f"/><stop offset="1" stop-color="#f1d58a"/></linearGradient>' +
      '<radialGradient id="lp-my-glow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fffbe3" stop-opacity="1"/><stop offset=".45" stop-color="#f6e2a0" stop-opacity=".5"/><stop offset="1" stop-color="#f6e2a0" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="lp-my-moon" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#fffdf0"/><stop offset="1" stop-color="#f3dfa0"/></radialGradient>' +
      '<linearGradient id="lp-my-veil" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b2156"/><stop offset="1" stop-color="#070920"/></linearGradient>' +
      '<clipPath id="lp-my-clip"><circle cx="60" cy="60" r="51"/></clipPath></defs>' +
      '<circle cx="60" cy="60" r="59" fill="url(#lp-my-gold)"/><circle cx="60" cy="60" r="55.5" fill="#12163a"/><circle cx="60" cy="60" r="53.5" fill="url(#lp-my-gold)"/><circle cx="60" cy="60" r="51.5" fill="url(#lp-my-sky)"/>' +
      '<g clip-path="url(#lp-my-clip)"><circle cx="60" cy="47" r="40" fill="url(#lp-my-glow)"/><circle cx="60" cy="47" r="23" fill="url(#lp-my-moon)"/>' +
      '<path d="M22 86q14-9 30-4 12-8 26-3 12-5 22 2v32H22Z" fill="#8f9de6" opacity=".16"/>' +
      '<path d="M35 114c0-22 8-33 17-37-6-10-9-27-4-38 4 1 8 13 9 27 1-.2 2-.2 3-.2s2 0 3 .2c1-14 5-26 9-27 5 11 2 28-4 38 9 4 17 15 17 37Z" fill="url(#lp-my-veil)" stroke="url(#lp-my-gold)" stroke-width="1.1" stroke-linejoin="round"/>' +
      '<path d="M60 86c-4.6 0-7.6 2.6-7.8 6.4h4.2c.2-1.6 1.5-2.6 3.5-2.6 2 0 3.3 1 3.3 2.6 0 1.4-.8 2.2-2.6 3.3-2.2 1.3-3.1 2.8-3 5.3v.9h4.1v-.7c0-1.5.6-2.3 2.6-3.5 2.1-1.300 3.300-3.100 3.300-5.500 0-3.700-3.100-6.200-7.600-6.200Zm-.5 18.600a2.600 2.600 0 1 0 0 5.200 2.600 2.600 0 0 0 0-5.200Z" fill="url(#lp-my-gold)"/></g>' +
      '<circle cx="60" cy="60" r="51.5" fill="none" stroke="#fff3c2" stroke-width=".8" stroke-dasharray=".8 4.6" opacity=".75"/>' +
      '<path d="M24 38l1.7 4.6 4.6 1.7-4.6 1.700L24 52.300l-1.700-4.600-4.600-1.700 4.600-1.700Z" fill="#ffeeb4"/><path d="M95 28l1.2 3.300 3.300 1.200-3.300 1.200L95 37l-1.200-3.300-3.300-1.200 3.300-1.200Z" fill="#ffeeb4" opacity=".92"/>' +
      '<path d="M90 66l.9 2.400 2.400.9-2.400.9-.9 2.400-.9-2.400-2.400-.9 2.400-.9Z" fill="#fff" opacity=".8"/><circle cx="30" cy="68" r="1.2" fill="#fff" opacity=".8"/><circle cx="82" cy="20" r="1" fill="#fff" opacity=".75"/><circle cx="40" cy="22" r=".9" fill="#fff" opacity=".6"/>' +
      '<path d="M60 0l3.200 4.500L60 9l-3.200-4.500ZM60 111l3.200 4.500L60 120l-3.200-4.500ZM0 60l4.500-3.200L9 60l-4.500 3.200ZM111 60l4.500-3.200L120 60l-4.500 3.200Z" fill="#fff3c2" stroke="#9c7426" stroke-width=".5"/></svg>';
  };

  // ---------- 三、按需加载灵宠包、打开面板 ----------
  let module = null, loading = null, questUI = null, layer = null, panelOpen = 0, companionRef = null, resumeView = null;
  function container() {
    let node = doc.getElementById('lp-host');
    if (!node) { node = doc.createElement('div'); node.id = 'lp-host'; node.className = 'lp-host'; doc.body.appendChild(node); }
    return node;
  }
  /** 灵宠面板、灵契界面开着时暂停灵田的三维画面（它们盖住了整屏）；都关了再恢复 */
  function panelChanged(open) {
    panelOpen = Math.max(0, panelOpen + (open ? 1 : -1));
    doc.body.classList.toggle('lp-panel-open', panelOpen > 0);
    try { if (panelOpen > 0) host()?.scene?.setModalPaused?.(true); else host()?.syncRendering?.(); } catch (_) { /* 忽略 */ }
    // 灵宠技能（阶段 384）：面板开着时到点浇的那一轮，关了以后再走过去浇给你看
    if (panelOpen === 0 && laterToasts.length) { const list = laterToasts.splice(0); list.forEach((text, i) => setTimeout(() => skillToast(text), 500 + i * 700)); }
    if (panelOpen === 0 && pendingWalk) { const job = pendingWalk; pendingWalk = null; clearTimeout(walkTimer); walkTimer = setTimeout(() => walkToWater(job.plots, job.name), 700); }
  }
  function ensureModule() {
    if (module) return Promise.resolve(module);
    if (!loading) loading = (async () => {
      if (!global.SpiritPetsBundle) throw new Error('灵宠资源没有加载上，请刷新页面再试。');
      const loaded = await global.SpiritPetsBundle.load({ baseURL: BASE });
      const petUI = global.SpiritPetUI.create({ engine, container: container(), title: '灵宠', assetBase: loaded.assetBase, icon,
        onFocus: openFocus, onQuest: speciesId => openQuest({ quest: speciesId }), onPack: pack => { void showPack(pack); }, onHome: goFarm, onMove: syncHistory, onOpen: () => panelChanged(true), onClose: () => panelChanged(false) });
      addPanelLinks(petUI);
      module = { loaded, petUI };
      attachScene();
      return module;
    })().catch(error => { loading = null; throw error; });
    return loading;
  }
  /** 灵宠面板顶上（标题栏下面）加三个入口：灵契（挑战与召唤）、灵石悟玉兑换、灵宠居（去洞天小景里置办和摆放小屋）。
   * 不放页脚：包内样式在手机上把页脚收起来了；也不放正文里：正文每次重画都会清掉 */
  function addPanelLinks(petUI) {
    const content = petUI.element.querySelector('.pet-home-content');
    if (!content || petUI.element.querySelector('[data-lp-link]')) return;
    const box = doc.createElement('nav'); box.className = 'lp-panel-links'; box.setAttribute('aria-label', '灵契与灵宠居');
    box.innerHTML = '<button type="button" class="pet-button pet-button-primary" data-lp-link="quest"><span class="lp-long">灵契 · 挑战与召唤</span><span class="lp-short">灵契挑战</span></button><button type="button" class="pet-button pet-button-soft" data-lp-link="exchange">灵石 ⇄ 悟玉</button><button type="button" class="pet-button pet-button-soft" data-lp-link="market" hidden>悟玉集市</button><button type="button" class="pet-button pet-button-soft" data-lp-link="homes">灵宠居</button><button type="button" class="pet-button pet-button-soft lp-hat-link" data-lp-link="hat" hidden>冬日红绒帽</button>';
    box.addEventListener('click', event => {
      const target = event.target.closest('[data-lp-link]'); if (!target) return;
      event.stopPropagation();
      if (target.dataset.lpLink === 'quest') openQuest('ladder');
      else if (target.dataset.lpLink === 'exchange') openQuest('exchange');
      else if (target.dataset.lpLink === 'market') openQuest('market');
      else if (target.dataset.lpLink === 'hat') global.SpiritPetHat?.openPanel?.(engine);   // 冬日红绒帽（阶段 380，只在 12 月出现）
      else { petUI.close(); openHomes(); }
    });
    content.parentNode.insertBefore(box, content);
    // 老师没开放兑换（每日上限为 0）时不显示“灵石 ⇄ 悟玉”
    const syncLinks = value => { const x = value?.ext?.exchange, link = box.querySelector('[data-lp-link="exchange"]'); if (!link) return; link.hidden = !!x && !(x.dailyBuy > 0 || x.dailySell > 0); link.textContent = x && !(x.dailySell > 0) ? '灵石换悟玉' : '灵石 ⇄ 悟玉';
      const m = value?.ext?.jadeMarket, shop = box.querySelector('[data-lp-link="market"]'); if (shop) shop.hidden = !(m && (m.enabled || (m.mine || []).length));
      const hat = box.querySelector('[data-lp-link="hat"]'); if (hat) hat.hidden = !(value?.ext?.winter?.open && global.SpiritPetHat?.openPanel); };
    syncLinks(getSnapshot()); engine.subscribe(syncLinks);
  }
  async function openPets(speciesId) {
    const value = getSnapshot();
    if (!value.enabled) { toast('老师还没有开放本课程的灵宠。', 'info'); return; }
    // 阶段 363（用户：“现在进入灵宠要等半天”）：灵契（挑战、召唤、宝箱）不用灵宠包，不必等它下载——
    // 一只都还没有、或刚才从灵契跳出去的，直接打开灵契，灵宠包在后台接着下载
    const owns = (value.pets?.collection || []).length > 0;
    // 灵宠面板只列已经结缘的（阶段 363）：要看的那只还没结缘，就打开它的那一章灵契
    if (speciesId && global.SpiritPetQuestUI && !(value.pets?.collection || []).some(pet => pet.speciesId === speciesId)) { openQuest({ quest: speciesId }); return; }
    if (!speciesId && global.SpiritPetQuestUI && (resumeView || !owns)) {
      const view = resumeView || 'ladder'; resumeView = null;
      openQuest(view); if (owns) void ensureModule().catch(() => undefined);
      return;
    }
    entry?.classList.add('is-loading');
    try {
      const current = await ensureModule();
      questUI?.close?.();
      // 刚才从灵契里跳去卡册、卡牌坊市或静修：回来时接着看那一章
      if (resumeView && !speciesId && global.SpiritPetQuestUI) { const view = resumeView; resumeView = null; openQuest(view); return; }
      // 一只都还没有：直接进灵契（阶梯总览），从第一只的挑战开始
      if (!(getSnapshot().pets?.collection || []).length && !speciesId && global.SpiritPetQuestUI) { openQuest('ladder'); return; }
      await current.petUI.open(speciesId ? { speciesId } : {});
    } catch (error) { toast(error?.message || '灵宠暂时打不开，请稍后再试。', 'error'); }
    finally { entry?.classList.remove('is-loading'); }
  }
  function openQuest(view) {
    if (!global.SpiritPetQuestUI) { toast('灵契界面还没有准备好，请刷新页面再试。', 'error'); return; }
    resumeView = null;
    if (!questUI) questUI = global.SpiritPetQuestUI.create({ engine, container: container(), baseURL: BASE, icon, toast,
      // 去卡册、去卡牌坊市：先把灵契、灵宠面板收起来（它们盖着整屏），记下是从哪一章去的，再点“灵宠”就回到那一章
      openCards: cardId => { leaveFor(cardId); host()?.openCards?.(cardId); }, openCardMarket: cardId => { leaveFor(cardId); host()?.openCardsMarket?.(cardId); }, openFocus,
      showPack: (pack, view) => { void showPack(pack, view); },
      openPets: speciesId => { questUI.close(); void openPets(speciesId); }, onUp: () => { void ladderUp(); }, onHome: goFarm, onMove: syncHistory, onOpen: () => panelChanged(true), onClose: () => panelChanged(false) });
    questUI.open(view || 'ladder');
  }
  // ---------- 返回（阶段 402，2026-12-17 老师：“灵宠板块里面的返回逻辑修改一下，现在用得不是很顺，尤其是返回灵田的时候，一会儿在左边，一会儿在右边。”） ----------
  // 每一页都一样：左上角“返回”＝回上一级，右上角“回灵田”＝一步回去。上一级由页面层级定，不看是从哪儿点进来的：
  //   关卡 → 这一章 → 灵契阶梯 → 灵宠主页 → 灵田；宝箱、灵石换悟玉、悟玉集市 → 灵契阶梯；突破试炼 → 灵宠主页。
  /** 一步回到灵田：灵契、灵宠主页都收起来 */
  function goFarm() { resumeView = null; goingHome = false; questUI?.close?.(); module?.petUI.close(); syncHistory(); }
  let goingHome = false;   // 正在从灵契阶梯回灵宠主页（第一次要载入灵宠包，可能要几秒）：这时就算在主页那一级了
  /** 灵契阶梯的上一级是灵宠主页：主页就在底下的，收起灵契就是；直接进的灵契（从卡册回来、从弹窗进来）就把主页打开。一只都没有的同学没有主页，上一级就是灵田 */
  async function ladderUp() {
    if (!questUI?.isOpen()) return;
    if (module?.petUI.isOpen()) { questUI.close(); module.petUI.element.querySelector('.lp-nav-back')?.focus({ preventScroll: true }); return; }
    if (!(getSnapshot().pets?.collection || []).length) { goFarm(); return; }
    if (goingHome) return;
    goingHome = true; resumeView = null;
    if (!module) questUI.wait('正在打开灵宠主页……');
    try {
      const current = await ensureModule();
      if (!goingHome) return;   // 等的时候点了“回灵田”
      questUI.wait('');
      void current.petUI.open(); questUI.close();   // 先开主页、再收灵契，中间不露出灵田
      current.petUI.element.querySelector('.lp-nav-back')?.focus({ preventScroll: true });
    } catch (error) { questUI.wait(''); toast(error?.message || '灵宠主页暂时打不开，请稍后再试。', 'error'); }
    finally { goingHome = false; syncHistory(); }
  }
  /** 灵宠主页里往上退一级；刚发布那几分钟浏览器里可能还是旧的 pet-ui.js（没有 back），那就直接收起来 */
  function petsUp() { const ui = module?.petUI; if (ui) (ui.back || ui.close)(); }
  // 手机的系统返回键（浏览器的后退、左滑返回）和左上角一致：在灵宠里每深一级，浏览记录里就多记一页（地址不变），退一页就回上一级；
  // 用页面上的按钮回去时，多记的页一起退掉。到了灵田就一页不剩，再按返回键照原来的样子离开灵田。
  const canHistory = (() => { try { return typeof global.history?.pushState === 'function' && global.location.protocol !== 'file:'; } catch (_) { return false; } })();
  let moving = 0, movingTimer = 0, missed = 0;
  const historyAt = () => Number(global.history.state?.lpDepth) || 0;
  function petDepth() {
    const quest = goingHome ? 0 : questUI?.depth?.() || 0, home = module?.petUI.depth?.() || 0;
    if (quest) return quest + ((getSnapshot().pets?.collection || []).length ? 1 : 0);
    return goingHome ? Math.max(1, home) : home;
  }
  function syncHistory() {
    if (!canHistory || moving) return;
    const want = petDepth(), have = historyAt();
    if (want > have) { try { for (let d = have + 1; d <= want; d++) global.history.pushState({ ...(global.history.state || {}), lpDepth: d }, ''); } catch (_) { missed = 9; } }
    else if (want < have && missed < 3) {
      moving = have - want; clearTimeout(movingTimer);
      movingTimer = setTimeout(() => { if (moving) { moving = 0; missed++; syncHistory(); } }, 1500);   // 一直没退动（浏览器不让）：试三次就算了
      global.history.go(want - have);
    }
  }
  global.addEventListener?.('popstate', () => {
    const own = moving; moving = 0; clearTimeout(movingTimer); missed = 0;
    if (!own) {   // 同学按了系统返回键：退了几级，就一级一级往上回
      const hat = doc.querySelector('dialog.wh-panel[open]');
      if (hat) hat.close();   // 红绒帽的小窗开着：先关它
      else for (let i = 0, at = historyAt(); i < 6 && petDepth() > at; i++) { if (questUI?.isOpen() && !goingHome) questUI.back(); else if (module?.petUI.isOpen()) petsUp(); else break; }
    }
    syncHistory();
  });
  // Esc 也是回上一级：焦点在灵宠里时由各自的界面处理；点过的按钮被重画、焦点掉到页面上时在这里接住
  doc.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.defaultPrevented || panelOpen <= 0 || container().contains(event.target) || doc.querySelector('dialog[open]')) return;
    event.preventDefault();
    if (questUI?.isOpen()) questUI.back(); else petsUp();
  });
  /** 买到一包道藏（阶段 373）：收起灵宠、灵契，用道藏自己的启封画面逐张揭晓（和每天免费的三卷一样）。view：从灵契哪一页买的，再点“灵宠”就回到那一页 */
  async function showPack(pack, view) {
    module?.petUI.close(); questUI?.close?.();
    resumeView = view || null;
    let shown = false;
    try { shown = await host()?.showCardPack?.(pack); } catch (_) { shown = false; }
    if (!shown) toast('三张道藏已收入卡册，去“道藏 · 卡册”看看。', 'success');
  }
  /** 从灵契跳到别处之前：记下是哪一章（阵图里有这张卡、正在挑战的那一章），收起灵契和灵宠面板 */
  function leaveFor(cardId) {
    const ladder = getSnapshot().ext?.ladder || [];
    const from = cardId ? ladder.find(item => item.quest?.status === 'running' && item.quest.lineup.some(card => card.cardId === cardId)) : ladder.find(item => item.status === 'summonable');
    module?.petUI.close(); questUI?.close?.();
    resumeView = from ? { quest: from.speciesId } : null;
  }
  function openFocus() { leaveFor(null); doc.querySelector('[data-focus-open-entry]')?.click(); }
  /** 灵宠居并入洞天小景：关掉面板，打开“洞天”（原来的小景铺和摆放） */
  function openHomes() { questUI?.close?.(); doc.querySelector('[data-fullscreen-command="decor"]')?.click(); toast('四款灵宠小屋在洞天小景里置办和摆放：放在主岛上，灵宠困了会自己回屋。', 'info'); }

  // ---------- 四、田里跟着的那只灵宠 ----------
  function attachScene() {
    const scene = host()?.scene;
    if (!module || layer || !scene?.attachPetLayer || !global.SpiritPetScene?.create) return;
    try {
      layer = scene.attachPetLayer(seams => {
        layerSeams = seams;   // 灵宠技能（阶段 384）：浇水时走到哪块田边（seams.getPlotPoint）
        // 灵宠认路用的规则：主岛草地（地面高 .24）；洞天小景的占地都算障碍。
        // 草地半径跟着 game.js 的 DECOR_LAYOUT_RULES（2026-12-10 合并阶段 379、380：阶段 379 把草地从 13.2 加大到 16.2、小景可摆到 15.6，
        // 这里原来写死 13.2，灵宠只认得半径 12.3 以内的路，摆在外圈的灵宠小屋回不去；跟着改以后认路半径 15.2，和 pet-home-navigation.js 的上限一致）
        const rules = { terrainRadius: global.SpiritGame?.DECOR_LAYOUT_RULES?.terrainRadius || 13.2, groundY: .24, obstacles: [], footprints: Object.fromEntries((global.SpiritHomestead?.scenery || []).filter(item => item.footprint).map(item => [item.id, { width: item.footprint.width, depth: item.footprint.depth }])) };
        const companion = global.SpiritPetScene.create({ THREE: seams.THREE, parent: seams.parent, camera: seams.camera, container: seams.container, software: seams.software, reducedMotion: seams.reducedMotion,
          assetBase: module.loaded.assetBase, layoutRules: rules, invalidate: seams.invalidate,
          onInteract: (id, kind) => { void engine.interactPet(id, kind).then(result => { if (!result.ok && result.message) toast(result.message, 'info'); }); },
          onOpen: id => { void openPets(id); } });
        // 回灵契休养的灵宠不出来：给场景的档案里把它当作没有放出
        const visiblePets = value => { const pets = value.pets, care = value.ext?.care?.pets || {}; return pets && pets.activeId && care[pets.activeId]?.state === 'dormant' ? { ...pets, activeId: null } : pets; };
        // 场景自带的松树、灵石也算认路的障碍（被小景压住、收起来的不算），和自由活动、去田边浇水（pet-scene.js 的 roamBlocks）一样。
        // release-1211：草地加大、认路半径到 15.2 以后，回小屋、出小屋的路走得到这几棵松树、两块灵石那一圈（半径约 12.5），不算障碍就会从树干里穿过去
        const sceneObstacles = layout => { const list = global.SpiritGame?.DECOR_LAYOUT_RULES?.obstacles || []; let covered = [];
          try { covered = global.SpiritGame?.coveredDecorObstacles?.(layout) || []; } catch (_) { covered = []; }
          return list.filter((item, i) => !covered[i]).map(item => ({ x: item.x, z: item.z, rotation: item.rotation || 0, width: item.width, depth: item.depth })); };
        const obstacles = () => { try { const layout = seams.getDecorationLayout(); rules.obstacles = sceneObstacles(layout); companion.setObstacles(layout, seams.getPetHomes()); } catch (error) { console.error('灵宠认路更新出错', error); } };
        companionRef = companion;
        companion.set(visiblePets(getSnapshot())); obstacles();
        const stop = engine.subscribe(value => { companion.set(visiblePets(value)); companion.setFocus(false); seams.invalidate(); });
        return { update: time => companion.update(time), setVisible(visible) { companion.setVisible(!!visible); if (visible) companion.resetTime?.(); }, refreshObstacles: obstacles,
          // 阶段 363（2026-12-03 用户：“灵田中双击灵宠，可以缩放到最大显示灵宠，再双击返回灵田全景”）：给 scene.js 用的三个口子——
          // 射线打中灵宠的距离（没打中是 Infinity）、灵宠身子中间那一点（跟着它走）、当前状态（名字、模型高矮等）
          hitDistance: raycaster => companion.hitDistance(raycaster), getAnchor: () => companion.getAnchor(), getStatus: () => companion.getStatus(),
          dispose() { stop(); companionRef = null; companion.dispose(); } };
      });
    } catch (error) { console.error('灵宠没能挂进灵田', error); layer = null; }
  }

  // ---------- 六、灵宠技能（阶段 384，2026-12-10）：干了活出一条不挡操作的小提示，在线时田里那只走到田边浇水 ----------
  // 结算都在云函数里（pets/pet-skills.ts）：读灵田存档（进灵田一次、在线时每 30 秒）、读灵宠、灵宠操作的回复里带 petSkills（这一次干了什么），这里只播样子、出提示——
  //   刚刚这一轮浇水：田里那只走到第一块要浇的田边（pet-scene.js 的 visit），到了在这几块田上放浇水的样子（scene.js 的 playActionBatch，和主人浇水同一套），
  //   再出“阿鹿浇了 3 块田”；减少动态效果时不走动、只出提示；灵宠不在田里（回屋睡了、没放出来、在拜访道友）时只放浇水的样子和提示；
  //   灵宠面板或灵契开着（盖住了灵田）时等关了再播。你不在的时候干的合成一条“你不在的时候，阿鹿浇了 2 轮、共 6 块田”。偷采每趟一条。
  const seenNews = new Set(), earlyNews = [], laterToasts = [];
  let pendingWalk = null, walkTimer = 0, layerSeams = null;
  /** 灵宠面板、灵契开着时不在面板上面弹（技能卡上的“最近三条”已经写着了），等关了再出 */
  function skillToast(text) { if (panelOpen > 0) { if (laterToasts.length < 4) laterToasts.push(text); return; } toast(text, 'info'); }
  const reduceMotion = () => { try { return !!global.matchMedia?.('(prefers-reduced-motion: reduce)').matches; } catch (_) { return false; } };
  function noteSkills(news, from) {
    if (!news || typeof news !== 'object' || !Array.isArray(news.water) || !Array.isArray(news.steal)) return;
    // 进灵田的第一次读档比灵田界面搭好还早（那时还没有地方出提示）：先记下，界面好了再出（start 里）
    if (!host()?.toast) { if (earlyNews.length < 5) earlyNews.push([news, from]); return; }
    const key = [news.at, news.water.map(round => round.at + ':' + (round.plots || []).join('.')).join(','), news.steal.map(trip => trip.slot).join(',')].join('|');
    if (seenNews.has(key)) return;
    if (seenNews.size > 60) seenNews.clear();
    seenNews.add(key);
    // 这份消息是灵宠这边的请求带回来的（学会技能时当场干的第一轮、读灵宠时顺带结的）：灵田存档已经在云函数里改了，页面上的田还是旧的——马上重读一次灵田存档
    // （2026-12-11 阶段 394）。不然等主人自己浇第一块田、页面拿到新存档，灵宠浇的几块一起显示出来，像是主人一次浇了三块
    if (from === 'pets' && (news.water.length || news.steal.length)) { try { void host()?.engine?.refresh?.({ settlePending: false }); } catch (_) { /* 忽略 */ } }
    const name = String(news.petName || '灵宠'), count = list => list.reduce((n, round) => n + (round.plots || []).length, 0);
    const away = news.water.filter(round => round.late), live = news.water.filter(round => !round.late);
    if (away.length) skillToast(`你不在的时候，${name}浇了 ${away.length} 轮、共 ${count(away)} 块田`);
    for (const trip of news.steal) skillToast((trip.late ? '你不在的时候，' : '') + name + '去了「' + trip.alias + '」的灵田，' + (trip.result === 'ok' ? `带回 ${trip.qty} 株${trip.cropName}` : '被守田阵法挡了回来'));
    if (live.length) walkToWater([...new Set(live.flatMap(round => round.plots || []))], name);
    if (from === 'game' && panelOpen > 0) void refreshPets();   // 灵宠面板开着：技能卡上的冷却、记录跟着变
  }
  let walkJob = null;   // 正在走过去浇的这一趟：plots 要浇的田、walked 有没有在走、arrivedAt 走到了、doneAt 浇完出了提示
  function walkToWater(plots, name) {
    if (!plots.length) return;
    if (panelOpen > 0) { pendingWalk = { plots: [...new Set([...(pendingWalk?.plots || []), ...plots])], name }; return; }   // 面板盖着灵田：关了再播
    if (walkJob && !walkJob.doneAt) { for (const index of plots) walkJob.plots.add(index); return; }   // 正在走过去：这几块到了一起浇
    const job = walkJob = { plots: new Set(plots), name, startedAt: Date.now(), walked: false, arrivedAt: 0, doneAt: 0 };
    const scene = host()?.scene;
    const finish = () => {
      if (job.doneAt) return;
      job.doneAt = Date.now();
      const list = [...job.plots];
      if (!reduceMotion()) { try { scene?.playActionBatch?.('water', list.slice(0, 5)); } catch (_) { /* 播不出来不影响灵田 */ } }
      skillToast(`${name}浇了 ${list.length} 块田`);
    };
    if (reduceMotion() || !scene) { finish(); return; }   // 减少动态效果：不走动、只出结果
    let status = null;
    try { status = companionRef?.getStatus?.() || null; } catch (_) { status = null; }
    // 走到要浇的几块里离它最近的那一块的田边（灵田中间是水渠和木桥，绕远了要走很久）
    const here = status?.position, point = plots.map(index => layerSeams?.getPlotPoint?.(index)).filter(Boolean)
      .sort((a, b) => (here ? Math.hypot(a.x - here.x, a.z - here.z) - Math.hypot(b.x - here.x, b.z - here.z) : 0))[0] || null;
    if (!companionRef?.visit || !status || status.visible === false || status.status !== 'ready' || !point) { finish(); return; }   // 灵宠不在田里：只放浇水的样子
    job.walked = companionRef.visit(point, ok => { if (ok) job.arrivedAt = Date.now(); finish(); });
    if (!job.walked) finish();
  }
  global.addEventListener?.('lingtian:pet-skills', event => { noteSkills(event?.detail, 'game'); });

  // ---------- 五、启动：灵田进得去以后读一次；已经有灵宠跟着就在后台把包加载好 ----------
  async function start() {
    if (earlyNews.length) setTimeout(() => { for (const [news, from] of earlyNews.splice(0)) noteSkills(news, from); }, 1200);   // 灵宠技能（阶段 384）：进灵田时结算的那一份
    if (canHistory && historyAt() > 0) syncHistory();   // 在灵宠里刷新了页面：浏览记录里多记的几页退掉，不然返回键要多按几下
    if (!bridge() || !global.SpiritPetCore) return;
    const first = await refreshPets();
    if (!first.ok) return;   // 读不到（比如还没起道号、后台还没更新）：不显示入口，不打扰种田
    syncEntry();
    const value = getSnapshot();
    if (value.enabled && value.pets?.activeId) { const idle = global.requestIdleCallback || (fn => setTimeout(fn, 1500)); idle(() => { void ensureModule().catch(() => undefined); }); }
    // 阶段 363：有灵宠、只是都没跟着出来的，也在灵田载入完、空闲下来以后把灵宠包下载好（只下载执行脚本，不建面板），点“灵宠”就不用再等；
    // 一只都还没有的不预先下载（点“灵宠”先进灵契，用不着灵宠包）
    else if (value.enabled && (value.pets?.collection || []).length && global.SpiritPetsBundle) {
      setTimeout(() => { const idle = global.requestIdleCallback ? fn => global.requestIdleCallback(fn, { timeout: 8000 }) : fn => setTimeout(fn, 1500);
        idle(() => { void global.SpiritPetsBundle.load({ baseURL: BASE }).catch(() => undefined); }); }, 4000);
    }
  }
  function boot() { if (host()) { void start(); return true; } return false; }
  if (!boot()) { let tries = 0; const timer = setInterval(() => { if (boot() || ++tries > 240) clearInterval(timer); }, 500); }
  // 回到页面时读一次（饱食、饮水会随时间降）；面板开着时包内界面自己会读
  doc.addEventListener('visibilitychange', () => { if (!doc.hidden && snapshot?.enabled && panelOpen === 0) void refreshPets(); });

  // status()：田里那只灵宠现在的状态（模型加载、位置、动作），排查和自动测试用
  // showSkillNews：把一份 petSkills 当作刚收到的播一遍（只播样子、出提示，不碰存档），自测和出图用
  global.LingtianPets = Object.freeze({ engine, openPets, openQuest, openHomes, goFarm, icon, get depth() { return petDepth(); }, get isOpen() { return panelOpen > 0; }, get snapshot() { return getSnapshot(); }, status() { try { return companionRef?.getStatus?.() || null; } catch (_) { return null; } },
    showSkillNews(news) { seenNews.clear(); noteSkills(news, 'test'); },
    plotPoint(index) { try { return layerSeams?.getPlotPoint?.(index) || null; } catch (_) { return null; } },
    get skillWalk() { return walkJob ? { plots: [...walkJob.plots], startedAt: walkJob.startedAt, walked: walkJob.walked, arrivedAt: walkJob.arrivedAt, doneAt: walkJob.doneAt } : null; } });
})(typeof window !== 'undefined' ? window : globalThis);
