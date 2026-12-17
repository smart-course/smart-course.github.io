/* Portable v158 pet UI: host engine contract; production pets only.
 * 智慧课堂（2026-12-02）按宿主规则改过的地方（都标了“智慧课堂”）：
 *   结缘不再用悟玉直接领养——先完成这只灵宠的一章挑战，再召唤或开宝箱（“灵契”，由宿主的 options.onQuest 打开）；
 *   宠粮改用灵石买，新增灵泉水、晨露（饮水）；吃饱喝足不再喂；太久没人照料会回灵契休养，要调养；开试炼写明要缴什么；
 *   顶上同时显示灵石和悟玉；左边一排灵宠按等级从小到大排。数据来自快照里的 snapshot.wallet 和 snapshot.ext（云函数 /api/pets）。 */
(function (global) {
  'use strict';
  const source = typeof document !== 'undefined' ? document.currentScript : null;
  const defaultAssetBase = source?.src ? new URL('./assets/', source.src).href : './pets/assets/';
  const E = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const num = value => Math.max(0, Math.floor(Number(value) || 0));
  const fmt = value => num(value).toLocaleString('zh-CN');
  const ratio = (value, max) => Math.min(100, Math.max(0, Number(value) || 0) / Math.max(1, Number(max) || 1) * 100);
  const glyphs = {
    paw:'<ellipse cx="8" cy="5" rx="2.1" ry="3"/><ellipse cx="16" cy="5" rx="2.1" ry="3"/><ellipse cx="3.5" cy="10" rx="2" ry="2.6"/><ellipse cx="20.5" cy="10" rx="2" ry="2.6"/><path d="M12 11c-4 0-8 5-7 8s5 0 7 0 6 3 7 0-3-8-7-8Z"/>',
    heart:'<path d="M12 21 3 12C-3 4 8-2 12 6c4-8 15-2 9 6Z"/>',
    gem:'<path d="m12 2 9 6-9 14L3 8Zm-9 6h18M8 4l4 4 4-4m-4 4v14"/>',
    moon:'<path d="M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z"/>',
    leaf:'<path d="M21 3C9 1 1 9 6 17c8 5 16-2 15-14ZM3 22 17 8"/>',
    sparkle:'<path d="m12 2 3 7 7 3-7 3-3 7-3-7-7-3 7-3Zm8-1 1 3 3 1-3 1-1 3-1-3-3-1 3-1Z"/>',
    book:'<path d="M12 5v16M12 6C8 3 4 3 2 4v15c3-1 6 0 10 2 4-2 7-3 10-2V4c-3-1-7-1-10 2Z"/>',
    back:'<path d="m14 5-7 7 7 7M7 12h14"/>',
    close:'<path d="m6 6 12 12M18 6 6 18"/>',
    check:'<path d="m5 12 4 4L19 6"/>',
    edit:'<path d="m14 4 6 6M3 21l5-1L21 7 17 3 4 16Zm0 0 1-5 4 4"/>',
    grain:'<path d="M12 22V5m0 9C4 14 3 8 5 6c6 0 7 5 7 8Zm0 5C4 19 2 15 4 13c6-1 8 3 8 6Zm0-8c8 0 8-6 6-8-6 1-6 5-6 8Zm0 7c8-1 10-6 7-8-6 1-7 4-7 8Z"/>',
    drop:'<path d="M12 3c3.2 4.6 6.2 7.8 6.2 11.2a6.2 6.2 0 0 1-12.4 0C5.8 10.8 8.8 7.6 12 3Z"/><path d="M9.2 14.6a2.9 2.9 0 0 0 2.6 2.7"/>',   // 智慧课堂（阶段 384）：浇水技能
    basket:'<path d="M4 10h16l-1.8 9.2a1.6 1.6 0 0 1-1.6 1.3H7.4a1.6 1.6 0 0 1-1.6-1.3Z"/><path d="M8.5 10 12 4.5 15.5 10M9.5 14v3.5M14.5 14v3.5"/>',   // 智慧课堂（阶段 384）：偷采技能
    fruit:'<path d="M12 7c-3-4-10-1-10 5s4 10 10 9c6 1 10-3 10-9s-7-9-10-5Zm0 0c-1-6 5-7 8-5-1 4-5 5-8 5Z"/>',
    cake:'<path d="M3 10c0-3 4-6 9-6s9 3 9 6v8c0 5-18 5-18 0Zm0 0c0 5 18 5 18 0M3 14c0 5 18 5 18 0m-9-6v5m-3-3h6"/>'
  };
  const icon = (name, fill = false) => '<svg class="pet-icon" viewBox="0 0 24 24" fill="'+(fill?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(glyphs[name] || glyphs.paw)+'</svg>';
  // 智慧课堂（阶段 402）：左上角“返回”、右上角“回灵田”，和灵契各页（pet-quest-ui.js）是同样的两颗，样式 .lp-nav 在宿主的 pets-host.css；改一处两处一起改
  const NAV_BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5.5 4.5 12l6.5 6.5M5 12h14.5"/></svg>', NAV_HOME = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 18.5v-7.6"/><path d="M12 12.4C7.6 12.6 5 10 4.8 5.6 9.300 5.500 11.900 8 12 12.400Z"/><path d="M12 10.200c.100-3.700 2.500-6 6.800-6-.100 4.200-2.600 6.300-6.800 6Z"/><path d="M4.500 20c2-1.700 4.500-2.500 7.500-2.500s5.500.800 7.500 2.500"/></svg>';
  let instanceCount = 0;
  function create(options = {}) {
    const engine = options.engine;
    if (!engine?.getSnapshot || !engine?.subscribe || !global.SpiritPetCore) throw new Error('灵宠资源尚未准备完成，请稍后重试。');
    const C = global.SpiritPetCore.CATALOG;
    const uid = 'pet-home-' + (++instanceCount);
    const root = document.createElement('section');
    root.className = 'pet-home'; root.hidden = true; root.dataset.petHome = uid;
    const host = options.container || document.body; host.appendChild(root);
    root.innerHTML = '<div class="pet-home-shell" role="dialog" aria-modal="true" aria-labelledby="'+uid+'-title" tabindex="-1">'+
      '<header class="pet-home-header"><button type="button" class="lp-nav lp-nav-back" data-pet-action="back" data-pet-ref="back" aria-label="返回灵田" title="返回灵田">'+NAV_BACK+'<span>返回</span></button><div class="pet-home-brand"><span class="pet-home-seal">灵</span><div><h1 id="'+uid+'-title">'+E(options.title||'灵宠')+'</h1><p data-pet-ref="catalog-summary">灵契相逢 · 静心相伴</p></div></div><div class="pet-home-tools"><div class="pet-wallet pet-wallet-stones">'+money('stone')+'<strong data-pet-ref="stones">0</strong><span>灵石</span></div><div class="pet-wallet">'+money('jade')+'<strong data-pet-ref="jade">0</strong><span>悟玉</span></div></div><button type="button" class="lp-nav lp-nav-home" data-pet-action="home" aria-label="回灵田" title="一步回到灵田">'+NAV_HOME+'<span>回灵田</span></button></header>'+
      '<div class="pet-home-notice" data-pet-ref="notice" role="status" aria-live="polite" hidden><span data-pet-ref="notice-copy"></span><button type="button" class="pet-button" data-pet-action="retry" data-pet-ref="retry" hidden>重新读取</button></div><main class="pet-home-content" data-pet-ref="content"></main>'+
      '<footer class="pet-home-footer"><div>'+icon('book')+'<span>'+E(options.footerText||(typeof options.onFocus==='function'?'静修得悟玉，灵石买宠粮和水；每天来看看它。':'悉心喂养，伴它慢慢长大。'))+'</span></div>'+(typeof options.onFocus==='function'?'<button type="button" class="pet-button pet-button-soft" data-pet-action="focus">去静修</button>':'')+'</footer>'+
      '<div class="pet-home-toast" data-pet-ref="toast" role="status" aria-live="polite" hidden></div></div>';
    const refs = Object.fromEntries(Array.from(root.querySelectorAll('[data-pet-ref]'), n => [n.dataset.petRef, n]));
    const shell = root.querySelector('.pet-home-shell');
    const skillLayer = document.createElement('div'); skillLayer.className = 'lp-skill-layer'; skillLayer.hidden = true; shell.appendChild(skillLayer);   // 智慧课堂（阶段 384）：学技能的确认框
    const assetBase = String(options.assetBase || defaultAssetBase).replace(/\/?$/, '/');
    // 智慧课堂：灵石、悟玉用宿主的新图标（options.icon('stone'|'jade') 返回一段 svg）；宿主没给时退回原来的线稿
    function money(name) { const custom = typeof options.icon === 'function' ? options.icon(name) : ''; return custom ? '<span class="pet-money-icon" aria-hidden="true">'+custom+'</span>' : icon('gem'); }
    const PILL_NAMES = {yangyuan:'养元丹',qingling:'清灵丹',juqi:'聚气丹',ningshen:'凝神丹',peiyuan:'培元丹',yusui:'玉髓丹',guizhen:'归真丹',jiuzhuan:'九转玄元丹'};
    let snapshot = engine.getSnapshot(), opened = false, destroyed = false, busy = false, reading = false;
    let selectedId = '', pendingSelection = '', renderKey = '', returnFocus = null, epoch = 0, toastTimer = null, feedbackTimer = null, moodTimer = null;
    let error = '', notice = '', pendingAction = '', feedback = '', renaming = false, nameDraft = '';
    let trialMode = false, trialSelected = '', trialQuestionId = '', trialAcknowledged = '', trialLastQuestion = null;
    let showroom = null, showroomHost = null, showroomPetKey = '', showroomOwner = '', showroomAutoRotate = false;
    let packAsk = false, packAskTimer = null, packAskAt = 0;   // 智慧课堂（阶段 373）：道藏卡牌包点了第一下、等着确认（隔半秒以上再点才算确认，手快连点两下不会误买）
    let show3D = false, shopOpen = false;   // 智慧课堂（阶段 363）：三维观灵台点了才载入；宠粮铺点开才显示
    let skillAsk = '', skillSkew = 0;   // 智慧课堂（阶段 384）：正在确认学哪一门技能；云端和本机的时钟差（倒计时用）
    let showroomFeedbackAt = 0, pendingShowroomRender = false, showroomRenderQueued = false;
    let feedbackAt = 0, feedbackUntil = 0, touchCount = 0, lastCareAt = Date.now();
    const quantities = Object.fromEntries([...C.foods.map(food => food.id), 'springwater', 'morningdew'].map(id => [id, 1]));
    // 智慧课堂：宿主加的数据（阶梯、照料、试炼费）在 snapshot.ext；没有时（旧后台）各处按原样退回
    function ext() { return snapshot.ext || null; }
    function ladderOf(id) { const sid = String(id || '').replace(/^mystery-/, ''); return ext()?.ladder?.find(item => item.speciesId === sid) || null; }
    function careOf(pet) { return pet ? ext()?.care?.pets?.[pet.id] || null : null; }
    function stones() { return num(snapshot.wallet?.stones); }
    // 智慧课堂（2026-12-03）：试玩身份（老师的测试账号，后台在 ext.trial 里说明）不扣灵石，按钮不看够不够
    function short(price) { return !ext()?.trial && stones() < num(price); }
    function questLabel(s) {
      const step = ladderOf(s.speciesId || s.id);
      if (!step) return '灵契 · 待开启';
      return ({locked:'修为到'+step.realmName+'可挑战',available:step.poolReady?'灵契 · 可挑战':'等老师讲到这一章',running:'挑战进行中',summonable:'可召唤'+(step.summon&&step.summon.stones?' · '+fmt(step.summon.stones)+' 灵石':'')+' · '+fmt(step.summonJade)+' 悟玉',cleared:'已留印记 · 等开宝箱',closed:'这一轮不再开放',owned:'已结缘'})[step.status] || '灵契';
    }
    function view() { return snapshot.pets || { collection: [], inventory: {}, activeId: null, starterClaimed: false, effectiveFocusMinutes: 0 }; }
    function catalog() { return global.SpiritPetCore.catalogFor(view()); }
    function listings() {
      const current = catalog(), all = [...current.species, ...current.mysteries], order = ext()?.ladder?.map(item => item.speciesId);
      // 智慧课堂：按等级从小到大（鹿、狐、虎、凤、麟、龙、兔）
      return order ? all.slice().sort((a, b) => order.indexOf(a.speciesId || a.id) - order.indexOf(b.speciesId || b.id)) : all;
    }
    function species(id) { return listings().find(item => item.id === id) || C.species[0]; }
    function owned(id = selectedId) { return (view().collection || []).find(pet => pet.speciesId === id) || null; }
    function visualStage(s, stage) { return s.visualStages?.[stage-1] || Math.max(1,Math.min(4,num(stage))); }
    function formName(s, stage) { return s.formNames?.[Math.min(3,visualStage(s,stage))-1] || s.name; }
    function bakedPicture() { return true; }
    function imageURL(id, stage) {
      const s=species(id),n=visualStage(s,stage),family=s.assetPrefix||s.id;
      return assetBase+(family==='rabbit'?global.SpiritPetRabbitLuxe.portrait(n):global.SpiritPetLineagePalette.portrait(family,n));
    }
    function photo(id, stage, className = '', eager = false) { const s=species(id);return '<img class="'+className+'" src="'+E(imageURL(id, stage))+'" data-palette-family="'+E(s.assetPrefix||s.id)+'" data-palette-stage="'+visualStage(s,stage)+'" data-palette-baked="'+(bakedPicture(s,stage)?(imageURL(id,stage).includes('/rabbit-gold-v153/')?'153':imageURL(id,stage).includes('/pet-refinement-v148/')?'148':imageURL(id,stage).includes('/lineage-v144/')?'144':s.assetPrefix==='deer'&&visualStage(s,stage)===1?'122':'120'):'')+'" alt="'+E(s.name+' · '+formName(s,stage)+(stage===4?' · 化境升华':''))+'" loading="'+(eager?'eager':'lazy')+'" draggable="false">'; }
    // 智慧课堂（阶段 363，2026-12-03 用户：“灵宠台只显示已召唤的灵宠，截图这个页面你再整体重新设计一下，尽量简洁大方一些”）：
    // 上面一排只列已经结缘的灵宠（还没结缘的去灵契）；立像用老师给的成长四态图（宿主的 pet-art.js），三维观灵台点“立体观赏”才载入，打开面板不用先下载模型
    function ownedList() { return listings().filter(s => !s.mystery && owned(s.id)); }
    function art(id, stage, cls, alt) {
      const url = global.SpiritPetArt?.url?.(id, stage) || '';
      return url ? '<img class="'+cls+'" src="'+E(url)+'" alt="'+E(alt||'')+'" decoding="async" draggable="false">' : photo(id, stage, cls);
    }
    function disabled(condition) { return condition || (snapshot.online && snapshot.connection !== 'connected') ? ' disabled' : ''; }
    function button(action, label, extra = '', type = '') { return '<button type="button" class="pet-button '+type+'" data-pet-action="'+action+'" '+extra+'>'+label+'</button>'; }
    function moodSymbolMarkup(state) {
      if (global.SpiritPetEmotions?.symbolMarkup) return global.SpiritPetEmotions.symbolMarkup(state);
      const fallback = {happy:'heart',playing:'sparkle',curious:'sparkle',sleeping:'moon',drowsy:'moon',hungry:'grain',eating:'leaf',foraging:'leaf',focused:'leaf',walking:'paw'}[state] || 'sparkle';
      return '<span class="pet-pixel-symbol pet-pixel-symbol-fallback" data-mood="'+E(state)+'" aria-hidden="true">'+icon(fallback,true)+'</span>';
    }
    function isResting(pet, now = Date.now()) {
      return !!pet && !pet.preview && (!!pet.resting || pet.mood === 'sleeping' || !!global.SpiritPetSleep?.getRestState(pet, now).active);
    }
    function mood(pet) {
      const now = Date.now(), resting = isResting(pet, now);
      // Scheduled naps are a presentation of the existing pet, not a saved
      // manual-rest flag. Passing a temporary view keeps the shared art intact.
      const resolve = global.SpiritPetPersonality?.resolveEmotion || global.SpiritPetEmotions?.resolve;
      const resolved = resolve?.(resting ? {...pet, resting: true} : pet,{now,feedback,feedbackAt,feedbackUntil,touchCount,idleTime:now-lastCareAt});
      if (resolved) return [resolved.label,resolved.key,resolved.glyph];
      if (!pet) return ['待结缘', 'idle', '✦'];
      if (resting) return ['正在小憩', 'sleeping', 'zzZ'];
      if (feedback === 'heart') return ['好喜欢你', 'happy', '♥'];
      if (feedback === 'play') return ['一起玩耍', 'playing', '♫'];
      if (feedback === 'eating') return ['吃得香香', 'eating', '🍃'];
      const recent = Date.now() - Number(pet.lastInteractionAt || 0) < 6500;
      if (pet.mood === 'eating' && recent) return ['吃得香香', 'eating', '🍃'];
      if (pet.mood === 'happy' && recent) return ['心情愉快', 'happy', '♥'];
      if (pet.satiety < 25) return ['想吃点心', 'hungry', '…'];
      return ['自在相伴', 'content', '✦'];
    }
    function releaseShowroom() {
      pendingShowroomRender=false;showroomFeedbackAt=0;
      showroom?.setVisible?.(false); showroom?.dispose?.(); showroom = null;
      showroomHost?.remove(); showroomHost = null; showroomPetKey = ''; showroomAutoRotate = false;
    }
    function updateShowroomControls(value = {}) {
      if (typeof value.autoRotate === 'boolean') showroomAutoRotate = value.autoRotate;
      const control = root.querySelector('[data-pet-action="view-auto"]');
      if (control) { control.setAttribute('aria-pressed',String(showroomAutoRotate)); control.textContent=showroomAutoRotate?'停止环看':'自动环看'; }
      if(value.gestureActive===false&&pendingShowroomRender&&!showroomRenderQueued){
        showroomRenderQueued=true;
        Promise.resolve().then(()=>{showroomRenderQueued=false;if(pendingShowroomRender&&opened&&!destroyed){pendingShowroomRender=false;render(snapshot,true);}});
      }
    }
    function deliverShowroomFeedback() {
      if(showroom&&feedback&&feedbackUntil>Date.now()&&feedbackAt!==showroomFeedbackAt){showroomFeedbackAt=feedbackAt;showroom.feedback?.(feedback,{at:feedbackAt,until:feedbackUntil,touchCount});}
    }
    function syncShowroom(s,pet) {
      const slot = root.querySelector('[data-pet-viewer-slot]');
      const owner = String(snapshot.profileId || snapshot.accountKey || 'current');
      if (showroomOwner && showroomOwner !== owner) releaseShowroom();
      showroomOwner = owner;
      if (!slot || s.mystery || trialMode || !opened || snapshot.online && ['auth_required','account_changed'].includes(snapshot.connection)) { releaseShowroom(); return; }
      if (!global.SpiritPetShowroom?.create) return;
      if (!showroomHost) { showroomHost=document.createElement('div');showroomHost.className='pet-showroom-host'; }
      slot.appendChild(showroomHost);
      if (!showroom) {
        try {
          showroom = global.SpiritPetShowroom.create({container:showroomHost,assetBase,reducedMotion:!!global.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
            onState:value=>{if(!destroyed)updateShowroomControls(value);},
            onInteract:()=>{const current=owned();if(current&&!busy&&!reading&&opened&&!disabled(false))void run('interactPet',[current.id,'pet'],'','heart');}
          });
          showroom?.setAutoRotate?.(showroomAutoRotate);
        } catch (_) { releaseShowroom(); return; }
      }
      if (!showroom || showroom.supported === false) { releaseShowroom(); return; }
      slot.closest('.pet-showroom-frame')?.classList.add('is-live');
      const value = pet || {id:s.id,speciesId:s.id,name:s.name,stage:1,stageName:s.stageNames?.[0],satiety:70,bond:0,mood:'content',preview:true};
      const key=JSON.stringify([value.id,value.speciesId,value.stage,value.name,value.mood,value.resting,value.satiety,value.bond,value.adoptedAt,value.lastFedAt,value.lastInteractionAt,value.lastInteractionKind,value.lastForageAt]);
      if(key!==showroomPetKey){showroomPetKey=key;showroom.setPet(value);}
      deliverShowroomFeedback();showroom.setVisible?.(true);showroom.resize?.();updateShowroomControls();
    }
    function showroomMarkup(s,pet,state) {
      const title=s.name+(pet?.name&&pet.name!==s.name?'，昵称'+pet.name:'');
      return '<div class="pet-showroom-frame"><div class="pet-showroom-caption"><span>观灵台</span><span>灵息流转 · 随心相伴</span></div><div data-pet-viewer-slot></div>'+
        '<button type="button" class="pet-portrait pet-showroom-fallback pet-portrait-'+E(s.id)+' '+(feedback?'is-'+feedback:'')+(pet?.stage===4?' is-ascended':'')+'" data-pet-action="pet" aria-label="'+(pet?'摸摸'+E(title):'查看'+E(s.name))+'"'+disabled(!pet||busy||reading)+'><span class="pet-portrait-orbit" aria-hidden="true"></span><span class="pet-portrait-glow" aria-hidden="true"></span>'+photo(s.id,pet?.stage||1,'pet-portrait-image',true)+'<span class="pet-mood-bubble pet-pixel-bubble" data-mood="'+E(state)+'" aria-hidden="true">'+moodSymbolMarkup(state)+'</span></button>'+
        '<p class="pet-showroom-hint">拖动旋转 · 双指缩放 · 轻点与它互动</p><div class="pet-view-controls" role="group" aria-label="灵宠视角">'+
        button('view-left','左转','aria-label="向左旋转灵宠视角"')+button('view-right','右转','aria-label="向右旋转灵宠视角"')+button('view-in','拉近','aria-label="拉近灵宠视角"')+button('view-out','拉远','aria-label="拉远灵宠视角"')+button('view-reset','复位','aria-label="恢复默认灵宠视角"')+button('view-auto',showroomAutoRotate?'停止环看':'自动环看','aria-pressed="'+showroomAutoRotate+'"')+'</div></div>';
    }
    function bar(label, value, maximum, type, hint) {
      return '<div class="pet-progress pet-progress-'+type+'"><div><span>'+E(label)+'</span><strong>'+fmt(value)+'<small> / '+fmt(maximum)+'</small></strong></div><div class="pet-progress-track" role="progressbar" aria-label="'+E(label)+'" aria-valuemin="0" aria-valuemax="'+num(maximum)+'" aria-valuenow="'+Math.min(num(maximum),num(value))+'"><i style="width:'+ratio(value,maximum).toFixed(2)+'%"></i></div><p>'+E(hint)+'</p></div>';
    }
    function railMarkup() {
      if (ownedList().length < 2) return '';   // 智慧课堂（阶段 363）：只列已结缘的；只有一只时不用选
      return '<nav class="pet-species-rail lp-rail" aria-label="选择灵宠">'+ownedList().map(s => {
        const pet = owned(s.id), active = !!pet && view().activeId === pet.id;
        return '<button type="button" class="pet-species-card '+(selectedId===s.id?'is-selected':'')+'" data-pet-action="select" data-species="'+E(s.id)+'" aria-pressed="'+(selectedId===s.id)+'">'+(s.mystery?'<span class="pet-food-icon lp-mystery-thumb" aria-hidden="true">'+(typeof global.SpiritMysteryArt==='function'?global.SpiritMysteryArt():icon('sparkle'))+'</span>':photo(s.id, pet?.stage || 1))+'<span><strong>'+E(s.name)+'</strong><small>'+(pet?(active?'正在灵田陪伴':'已结缘 · '+E(pet.stageName)):E(questLabel(s)))+'</small></span><i aria-hidden="true">'+(active?icon('paw',true):pet?icon('check'):icon('sparkle'))+'</i></button>';
      }).join('')+'</nav>';
    }
    function heroMarkup(s, pet) {
      if (s.mystery || !pet) return '<section class="pet-hero-card lp-hero lp-hero-empty"><div class="pet-evolution-empty">'+icon('sparkle')+'<h3>还没有结缘的灵宠</h3><p>先到灵契里完成一章挑战，召唤或开宝箱结缘。</p>'+button('quest',icon('sparkle')+'去灵契','data-species="'+E(s.id)+'"','pet-button-primary')+'</div></section>';
      const [label, state] = mood(pet), isActive = view().activeId === pet.id;
      // Stored names are editable nicknames, including old species defaults.
      const title = s.name, nickname = pet.name && pet.name !== title ? pet.name : null;
      const personality = global.SpiritPetPersonality?.getProfile(pet);
      const care = careOf(pet);
      const vital = (iconName, name, value) => '<span class="lp-vital lp-vital-'+iconName+'"><span>'+icon(iconName)+name+'</span><strong>'+num(value)+'</strong><i style="width:'+Math.max(0,Math.min(100,num(value))).toFixed(0)+'%"></i></span>';
      const figure = show3D
        ? showroomMarkup(s,pet,state)+button('view-2d',icon('back')+'回到立像','','pet-button-soft lp-figure-toggle')
        : '<div class="lp-figure-art'+(pet.stage===4?' is-ascended':'')+(feedback?' is-'+E(feedback):'')+'">'+art(s.id,pet.stage,'lp-figure-img',title)+'</div>'+button('view-3d',icon('sparkle')+'立体观赏','aria-label="载入三维模型，立体观赏'+E(title)+'"','pet-button-soft lp-figure-toggle');
      return '<section class="pet-hero-card lp-hero" aria-label="'+E(title)+'">'+
        '<div class="lp-figure'+(show3D?' is-3d':'')+'">'+figure+'</div>'+
        '<div class="lp-identity">'+
          '<p class="pet-eyebrow">'+E(pet.stageName)+' · '+E(formName(s,pet.stage))+(pet.stage===4?' · 化境升华':'')+(isActive?' · 正在灵田陪伴':'')+'</p>'+
          '<div class="pet-hero-name"><h2>'+E(title)+'</h2><span class="pet-mood pet-mood-'+state+' lp-mood" data-mood="'+E(state)+'" role="img" aria-label="'+E(label)+'">'+moodSymbolMarkup(state)+'</span><span class="lp-mood-text">'+E(label)+'</span>'+
            '<button type="button" class="pet-icon-button" data-pet-action="rename" aria-label="给'+E(title)+'改昵称"'+disabled(busy||reading)+'>'+icon('edit')+'</button></div>'+
          (nickname?'<p class="pet-nickname"><span>昵称：</span><strong>'+E(nickname)+'</strong></p>':'')+
          '<p class="pet-temperament">'+E(personality?.speciesId ? personality.description : s.temperament)+'</p>'+
          '<div class="lp-vitals">'+vital('grain','饱食',pet.satiety)+(care?vital('leaf','饮水',care.hydration):'')+vital('heart','亲密',pet.bond)+'</div>'+
          careMarkup(pet)+forageMarkup(pet)+
          (renaming&&pet?'<form class="pet-rename-form" data-pet-rename><label for="'+uid+'-name">给它起一个昵称</label><div><input id="'+uid+'-name" data-pet-name maxlength="24" autocomplete="off" value="'+E(nameDraft)+'" aria-label="灵宠昵称"><button type="submit" class="pet-button pet-button-primary"'+disabled(busy||reading)+'>保存</button><button type="button" class="pet-button" data-pet-action="rename-cancel">取消</button></div></form>':'')+
          '<div class="pet-hero-actions">'+
            button('companion',icon('paw')+(isActive?'收回休息':'放入灵田'),disabled(busy||reading)+' data-pet-id="'+E(pet.id)+'"','pet-button-primary')+
            button('pet',icon('heart')+'摸摸它',disabled(busy||reading),'pet-button-soft')+
            button('play',icon('sparkle')+'陪它玩',disabled(busy||reading),'pet-button-soft')+
            button(isResting(pet)?'wake':'rest',icon('moon')+(isResting(pet)?'轻轻唤醒':'让它小憩'),disabled(busy||reading),'pet-button-soft')+
          '</div>'+
        '</div></section>';
    }
    // 智慧课堂（阶段 363）：成长四态——这一只的初生、觉醒、蜕变、化境并排，现在这一态亮着，后面的淡一些
    function formsMarkup(s, pet) {
      const names = s.visualStageNames || s.formNames || [];
      return '<section class="lp-forms" aria-label="成长四态"><div class="lp-forms-head"><h3>成长四态</h3><span>'+(pet.stage>=4?'已臻化境，四态都走过了':'现在是“'+E(pet.stageName)+'”：喂养、静修、通过突破试炼，就能长成后面的模样')+'</span></div><ol>'+
        [1,2,3,4].map(n => '<li class="'+(n===pet.stage?'is-current':n<pet.stage?'is-past':'is-future')+'"><span class="lp-form-frame">'+art(s.id,n,'lp-form-img','')+'</span><b>'+['初生','觉醒','蜕变','化境'][n-1]+'</b><small>'+E(String(names[n-1]||'').replace(/\s*·\s*化境$/,''))+'</small></li>').join('')+'</ol></section>';
    }
    // 智慧课堂（阶段 363）：照料——背包里有的宠粮和水一点就喂；宠粮铺（买）收起来，点开才显示
    function careRow(pet) {
      const care = ext()?.care, full = num(care?.fullLine) || 90, state = careOf(pet), dormant = state?.state === 'dormant';
      const foods = C.foods.map((food, index) => ({ ...food, count: num(view().inventory?.[food.id]), iconName: ['grain','fruit','cake'][index] })).filter(food => food.count > 0);
      const waters = (care?.waters || []).filter(water => num(water.owned) > 0);
      const fed = num(pet.satiety) >= full, drunk = num(state?.hydration) >= full;
      const chips = foods.map(food => button('feed', icon(food.iconName)+'<span>'+E(food.name)+'</span><small>×'+food.count+'</small>', 'data-food="'+E(food.id)+'" aria-label="喂一份'+E(food.name)+'，背包里还有 '+food.count+' 份"'+disabled(fed||dormant||busy||reading), 'lp-care-chip')).join('') +
        waters.map(water => button('give-water', icon('leaf')+'<span>'+E(water.name)+'</span><small>×'+num(water.owned)+'</small>', 'data-food="'+E(water.id)+'" aria-label="喂一份'+E(water.name)+'，背包里还有 '+num(water.owned)+' 份"'+disabled(drunk||dormant||busy||reading), 'lp-care-chip is-water')).join('');
      const hint = dormant ? '先替它调养' : fed && (!care || drunk) ? '吃饱喝足了' : '点一下喂一份';
      return '<section class="lp-care" aria-label="照料"><div class="lp-care-head"><h3>照料</h3><span>'+hint+'</span>'+button('shop-toggle', icon('grain')+(shopOpen?'收起宠粮铺':'宠粮铺 · 灵泉'+(num(ext()?.care?.pack?.daily)?' · 道藏':'')), 'aria-expanded="'+shopOpen+'"', 'pet-button-soft lp-shop-toggle')+'</div>'+
        (chips ? '<div class="lp-care-chips">'+chips+'</div>' : '<p class="lp-care-empty">背包里还没有宠粮和水：点“宠粮铺 · 灵泉”买一些。</p>')+'</section>';
    }
    // 智慧课堂：照料状态——饱食和饮水都见底满一天会没精神，满三天回灵契休养（要调养才出来）
    function careMarkup(pet) {
      const care = careOf(pet); if (!care) return '';
      if (care.state === 'dormant') return '<div class="pet-care-alert is-dormant" role="status">'+icon('moon')+'<div><strong>它回灵契里休养了</strong><p>太久没有吃喝（'+fmt(care.neglectedHours)+' 小时）。替它调养一下，它就会出来。</p></div>'+button('revive','调养 · '+fmt(ext()?.care?.reviveStones)+' 灵石',disabled(busy||reading||short(ext()?.care?.reviveStones)),'pet-button-primary')+'</div>';
      if (care.state === 'listless') return '<p class="pet-hunger-warning" role="status">'+icon('grain')+'<span>它有点没精神：饱食和饮水都见底一天多了。先喂点吃的喝的——没精神时这一口的成长只有一半。</span></p>';
      return '';
    }
    function forageMarkup(pet) {
      const hungry = num(pet.satiety) < 25, event = pet.lastForage || pet.forage?.lastEvent;
      const warning = hungry && careOf(pet)?.state !== 'dormant' && careOf(pet)?.state !== 'listless' ? '<p class="pet-hunger-warning" role="status">'+icon('grain')+'<span>'+(num(pet.satiety)<=10?'肚子很饿了，快喂一份宠粮吧。':'有点饿了，喂一份宠粮，让它安心陪伴。')+'</span></p>' : '';
      const note = event ? '<p class="pet-forage-note">'+icon('leaf')+'<span>最近偷吃了第 '+(num(event.plotIndex)+1)+' 田的一株'+E(event.cropName || '灵草')+'，饱食 +'+fmt(event.satietyAdded || 35)+'。成长与净化没有增加。</span></p>' : '';
      return warning+note;
    }
    function evolutionMarkup(s, pet) {
      const next = pet?.nextEvolution, stage = pet?.stage || 0;
      let progress;
      if (!pet) progress = '<div class="pet-evolution-empty">'+icon('leaf')+'<h3>先结缘，再慢慢了解它</h3><p>完成它的一章挑战就能结缘。之后每天喂食喂水积累成长与净化，静修带来相伴时光；等它准备好了，一起迎接下一次变化。</p></div>';
      else if (!next) progress = '<div class="pet-evolution-complete">'+icon('sparkle')+'<h3>已臻化境</h3><p>一路相伴化为灵光，它会继续在灵田陪伴你，守望每一次精进。</p><div><span>累计成长 <strong>'+fmt(pet.growth)+'</strong></span><span>累计净化 <strong>'+fmt(pet.purity)+'</strong></span></div></div>';
      else {
        const minutes = num(view().effectiveFocusMinutes ?? snapshot.totalFocusMs/60000);
        const missing = next.missing || {};
        const target = num(next.trialRequired) || [5,10,15][stage-1] || 5;
        const trial = pet.trial, passed = !!next.trialPassed || !!trial?.passed;
        const requirementsReady = next.requirementsReady ?? next.ready;
        const canStart = next.canStartTrial ?? requirementsReady;
        progress = '<div class="pet-growth-heading"><h3>为下一次变化做准备</h3><span>'+(passed?'试炼已通关':requirementsReady?'可以挑战':'慢慢积累')+'</span></div>'+
          bar('成长',pet.growth,next.growthRequired,'growth','喂食宠粮积累成长')+bar('净化',pet.purity,next.purityRequired,'purity','以灵气慢慢洗炼，形态随之变化')+
          '<div class="pet-focus-requirement '+(minutes>=next.focusMinutesRequired?'is-met':'')+'">'+icon(minutes>=next.focusMinutesRequired?'check':'book')+'<span>累计有效静修</span><strong>'+fmt(minutes)+' / '+fmt(next.focusMinutesRequired)+' 分钟</strong></div>'+
          '<div class="pet-trial-requirement '+(passed?'is-met':'')+'">'+icon(passed?'check':'book')+'<span>突破试炼 · 连续答对 '+target+' 题</span><strong>'+(passed?'已通过':trial?fmt(trial.streak)+' / '+target:'待挑战')+'</strong></div>'+
          button('trial-start',icon('sparkle')+(passed?'完成突破':trial?'继续突破试炼':'开启突破试炼'),disabled((!canStart&&!passed)||busy||reading),'pet-button-primary pet-evolve-button')+
          '<p class="pet-next-note">'+(requirementsReady?'题目来自本班启用的道藏卡牌。答错后连续正确数归零、换一题再答；退出保留进度，答题不计入静修时长。'+trialFeeText(next,trial):'还需 '+[num(missing.growth)?num(missing.growth)+' 成长':'',num(missing.purity)?num(missing.purity)+' 净化':'',num(missing.focusMinutes)?num(missing.focusMinutes)+' 分钟有效静修':''].filter(Boolean).join('、')+'。达标后再挑战连续 '+target+' 题。')+'</p>';
      }
      return '<section class="pet-growth-card" aria-label="灵宠成长"><div class="pet-section-heading"><h2>相伴长成</h2></div><div class="pet-growth-body">'+progress+'</div></section>';
    }
    // 智慧课堂：新开一次试炼要缴的灵石和丹药（接着上次的、答错重来的都不再收）
    function trialFeeText(next, trial) {
      const fee = ext()?.trialFees?.[next?.stage]; if (!fee || trial) return '';
      const parts = [num(fee.stones) ? fmt(fee.stones)+' 灵石' : '', ...Object.entries(fee.pills || {}).map(([id, n]) => (PILL_NAMES[id] || id)+' ×'+num(n))].filter(Boolean);
      return parts.length ? (ext()?.trial ? '同学开启这次试炼要缴 '+parts.join('、')+'；试玩身份不扣。' : '开启这次试炼要缴 '+parts.join('、')+'（只收一次）。') : '';
    }
    function trialFeedbackKey(trial) { return trial?.feedback ? [trial.id,trial.feedback.questionId,trial.attempts].join(':') : ''; }
    function trialMarkup(pet) {
      if (!pet) return '';
      const trial = pet.trial, next = pet.nextEvolution;
      const target = num(trial?.target || next?.trialRequired) || [5,10,15][pet.stage-1] || 5;
      const streak = Math.min(target,num(trial?.streak));
      const feedbackKey = trialFeedbackKey(trial), showFeedback = !!feedbackKey && trialAcknowledged !== feedbackKey;
      const outcome = showFeedback ? trial.feedback : null, question = trial?.question;
      const previous = outcome && trialLastQuestion?.id === outcome.questionId ? trialLastQuestion : null;
      const correctOption = previous?.options?.find(option=>option.id===outcome?.correctOptionId);
      const beads = Array.from({length:target},(_,index)=>'<li class="'+(index<streak?'is-lit':'')+'" aria-label="第 '+(index+1)+' 题'+(index<streak?'已连续答对':'待完成')+'">'+(index<streak?icon('check'):index+1)+'</li>').join('');
      let card;
      if (trial?.passed) {
        card = '<section class="pet-trial-card pet-trial-success" aria-labelledby="'+uid+'-trial-title"><span class="pet-trial-emblem">'+icon('sparkle')+'</span><p class="pet-eyebrow">三千灵息，一念通明</p><h2 id="'+uid+'-trial-title" tabindex="-1">突破试炼已通过</h2><p>你已连续答对 '+target+' 题。'+E(pet.name)+'准备好与你一起迎接新的变化。</p>'+
          (trial.feedback?.explanation?'<div class="pet-trial-explanation"><strong>最后一题解析</strong><p>'+E(trial.feedback.explanation)+'</p></div>':'')+
          button('evolve',icon('sparkle')+'完成突破，见证变化',disabled(busy||reading||!next?.ready),'pet-button-primary pet-trial-submit')+'<p class="pet-trial-saving">通关凭证已经保存，也可以稍后回来完成进化。</p></section>';
      } else if (outcome) {
        card = '<section class="pet-trial-card pet-trial-feedback '+(outcome.correct?'is-correct':'is-incorrect')+'" aria-labelledby="'+uid+'-trial-title"><span class="pet-trial-outcome">'+icon(outcome.correct?'check':'book')+'</span><p class="pet-eyebrow">'+(outcome.correct?'灵光渐明':'停一下，想清楚')+'</p><h2 id="'+uid+'-trial-title" tabindex="-1">'+(outcome.correct?'答对了，连续 '+streak+' 题':'这题答错了，从下一题重新积累')+'</h2>'+
          (previous?'<p class="pet-trial-previous">'+E(previous.prompt)+'</p>':'')+
          '<div class="pet-trial-explanation">'+(correctOption?'<strong>正确答案：'+E(correctOption.text)+'</strong>':'<strong>题目解析</strong>')+'<p>'+E(outcome.explanation || '读懂这道题，再带着新的理解继续。')+'</p></div>'+
          '<p class="pet-trial-result-note">'+(outcome.correct?'这份理解已记入本次连续正确数。':'连续正确数已归零，宠物的成长和净化会保留。')+'</p>'+button('trial-next','读懂了，继续下一题'+icon('back'),disabled(busy||reading),'pet-button-primary pet-trial-submit')+'</section>';
      } else if (question) {
        card = '<section class="pet-trial-card" aria-labelledby="'+uid+'-trial-title"><div class="pet-trial-topic"><span>'+E(question.subject || trial.courseName || '课程题库')+'</span><span>单项选择</span></div><h2 id="'+uid+'-trial-title" tabindex="-1">'+E(question.prompt)+'</h2><fieldset class="pet-trial-options"'+disabled(busy||reading)+'><legend class="pet-sr-only">选择一个答案</legend>'+question.options.map((option,index)=>'<label class="pet-trial-option '+(trialSelected===option.id?'is-selected':'')+'"><input type="radio" name="'+uid+'-answer" data-pet-trial-option="'+E(option.id)+'" value="'+E(option.id)+'"'+(trialSelected===option.id?' checked':'')+'><span class="pet-trial-letter">'+String.fromCharCode(65+index)+'</span><span class="pet-trial-choice-text">'+E(option.text)+'</span><span class="pet-trial-check" aria-hidden="true">'+icon('check')+'</span></label>').join('')+'</fieldset>'+button('trial-answer',busy?'正在判定…':'确认答案',disabled(!trialSelected||busy||reading),'pet-button-primary pet-trial-submit')+'<p class="pet-trial-saving">提交后由题库规则判定，确认前可以修改选择。</p></section>';
      } else {
        card = '<section class="pet-trial-card pet-trial-loading"><span class="pet-trial-emblem">'+icon('book')+'</span><h2 id="'+uid+'-trial-title" tabindex="-1">'+(busy?'正在翻开题库':'题库暂未准备好')+'</h2><p>'+(busy?'请稍候，正在读取这次突破的课程题目。':'请重试读取现有课程题库；不会使用临时编造的题目代替。')+'</p>'+(!busy?button('trial-start','重新读取试炼',disabled(reading),'pet-button-primary'):'')+'</section>';
      }
      return '<div class="pet-trial-view"><div class="pet-trial-navigation"><span>一起迎接这次突破</span></div><div class="pet-trial-layout"><aside class="pet-trial-companion">'+art(pet.speciesId,pet.stage,'pet-trial-form',pet.name)+'<p class="pet-eyebrow">与 '+E(pet.name)+' 一起突破</p><h3>连续答对 <strong>'+target+'</strong> 题</h3><div class="pet-trial-progress" role="progressbar" aria-label="连续答对题数" aria-valuemin="0" aria-valuemax="'+target+'" aria-valuenow="'+streak+'"><strong>'+streak+'<small> / '+target+'</small></strong><span>'+(trial?.passed?'已经通关':'灵息积累中')+'</span></div><ol class="pet-trial-beads">'+beads+'</ol><p class="pet-trial-rules">答错后连续正确数归零。<br>退出或刷新会保留已确认进度。</p><p class="pet-trial-course">'+E(trial?.courseName || '现有课程题库')+' · '+(snapshot.online?'云端判定':'本机练习')+'</p></aside>'+card+'</div><p class="pet-trial-focus-note">'+icon('book')+'静修计时保持暂停，试炼答题不计入有效静修时间。</p></div>';
    }
    function foodMarkup(pet) {
      // 智慧课堂：宠粮和水用灵石买（价目在 ext.care，没有时退回包内悟玉价的写法只读不卖）；吃饱、喝足（到 fullLine）就不再喂
      const care = ext()?.care, full = num(care?.fullLine) || 90, state = careOf(pet), dormant = state?.state === 'dormant';
      const foods = C.foods.map((food, index) => ({ ...food, stones: num(care?.foods?.find(item => item.id === food.id)?.stones), iconName: ['grain','fruit','cake'][index] }));
      const foodCards = foods.map(food => {
        const count = num(view().inventory?.[food.id]), quantity = quantities[food.id] || 1, price = food.stones*quantity, fed = !!pet && num(pet.satiety) >= full;
        return '<article class="pet-food-card pet-food-'+E(food.id)+'"><div class="pet-food-title"><span class="pet-food-icon">'+icon(food.iconName)+'</span><div><h3>'+E(food.name)+'</h3><span>背包 <strong>'+count+'</strong> 份</span></div><span class="pet-food-price">'+fmt(food.stones)+'<small> 灵石 / 份</small></span></div><p>'+E(food.description)+'</p><div class="pet-food-effects"><span>成长 +'+num(food.growth)+'</span><span>净化 +'+num(food.purity)+'</span><span>饱食 +'+num(food.satiety)+'</span></div><div class="pet-food-buy"><label>数量<select data-pet-quantity="'+E(food.id)+'" aria-label="'+E(food.name)+'购买数量"'+disabled(busy||reading)+'>'+[1,3,5,10,20].map(n=>'<option value="'+n+'"'+(n===quantity?' selected':'')+'>'+n+' 份</option>').join('')+'</select></label>'+button('buy-food','购买 · '+fmt(price)+' 灵石','data-food="'+E(food.id)+'"'+disabled(busy||reading||!care||short(price)),'pet-button-soft')+'</div>'+button('feed',icon('heart')+(!pet?'先结缘一只灵宠':dormant?'先替它调养':fed?'它吃饱了，过一阵再喂':'喂给'+E(pet.name)),'data-food="'+E(food.id)+'"'+disabled(!pet||!count||fed||dormant||busy||reading),'pet-feed-button')+'</article>';
      }).join('');
      const waterCards = (care?.waters || []).map(water => {
        const count = num(water.owned), quantity = quantities[water.id] || 1, price = num(water.stones)*quantity, drunk = !!pet && num(state?.hydration) >= full;
        return '<article class="pet-food-card pet-water-card pet-food-'+E(water.id)+'"><div class="pet-food-title"><span class="pet-food-icon">'+icon('leaf')+'</span><div><h3>'+E(water.name)+'</h3><span>背包 <strong>'+count+'</strong> 份</span></div><span class="pet-food-price">'+fmt(water.stones)+'<small> 灵石 / 份</small></span></div><p>'+E(water.description)+'</p><div class="pet-food-effects"><span>饮水 +'+num(water.hydration)+'</span>'+(num(water.purity)?'<span>净化 +'+num(water.purity)+'</span>':'')+'</div><div class="pet-food-buy"><label>数量<select data-pet-quantity="'+E(water.id)+'" aria-label="'+E(water.name)+'购买数量"'+disabled(busy||reading)+'>'+[1,3,5,10,20].map(n=>'<option value="'+n+'"'+(n===quantity?' selected':'')+'>'+n+' 份</option>').join('')+'</select></label>'+button('buy-water','购买 · '+fmt(price)+' 灵石','data-food="'+E(water.id)+'"'+disabled(busy||reading||short(price)),'pet-button-soft')+'</div>'+button('give-water',icon('heart')+(!pet?'先结缘一只灵宠':dormant?'先替它调养':drunk?'它喝足了，过一阵再喂':'喂给'+E(pet.name)),'data-food="'+E(water.id)+'"'+disabled(!pet||!count||drunk||dormant||busy||reading),'pet-feed-button')+'</article>';
      }).join('');
      return '<section class="pet-food-section" aria-label="宠粮铺"><div class="pet-section-heading pet-food-heading"><div><span class="pet-eyebrow">一口灵气，一点成长</span><h2>宠粮铺</h2></div><p>'+(ext()?.trial?'试玩身份：宠粮、水、调养和突破试炼都不扣灵石、丹药':'用灵石置办 · 先买再喂 · 每天来喂一喂')+'</p></div><div class="pet-food-grid">'+foodCards+'</div>'+
        (waterCards?'<div class="pet-section-heading pet-food-heading pet-water-heading"><div><span class="pet-eyebrow">渴了要喝水</span><h2>灵泉与晨露</h2></div><p>饮水每半小时降一点；吃的喝的都见底太久，它会没精神</p></div><div class="pet-food-grid pet-water-grid">'+waterCards+'</div>':'')+packMarkup()+'</section>';
    }
    // 智慧课堂（阶段 373，2026-12-09 老师：“灵宠中可以设置一个5000灵石可以购买道藏卡牌包”）：小铺最后一样。5000 灵石不少，点一下先问一句，再点才买；买到了由宿主打开道藏的启封画面
    function packMarkup() {
      const pack = ext()?.care?.pack; if (!pack || !num(pack.daily) || typeof engine.buyCardPack !== 'function') return '';
      const left = num(pack.left), price = num(pack.stones), poor = short(price), art = typeof global.spiritCardPackArt === 'function' ? global.spiritCardPackArt() : icon('book');
      const label = !pack.ready ? '本期卡牌暂未启用' : !left ? '今天的 '+num(pack.daily)+' 包买完了' : poor ? '灵石还差 '+fmt(price-stones()) : packAsk ? '确认：花 '+fmt(price)+' 灵石买一包' : '买一包，当场启封 · '+fmt(price)+' 灵石';
      return '<div class="pet-section-heading pet-food-heading lp-pack-heading"><div><span class="pet-eyebrow">闯灵契要用道藏卡</span><h2>道藏卡牌包</h2></div><p>'+(ext()?.trial?'试玩身份不扣灵石':'每天最多买 '+num(pack.daily)+' 包，早上 6 点换新')+'</p></div>'+
        '<article class="pet-food-card lp-pack-card"><span class="lp-pack-art" aria-hidden="true">'+art+'</span><div class="lp-pack-info"><div class="pet-food-title"><div><h3>道藏卡牌包</h3><span>每包 3 张 · 今天还能买 <strong>'+left+'</strong> 包</span></div><span class="pet-food-price">'+fmt(price)+'<small> 灵石 / 包</small></span></div>'+
        '<p>和每天免费的三卷一样的卡、一样的概率，十卷一保底也一起算。买的不占每天免费的三卷，开出来直接收进卡册。</p>'+
        '<div class="lp-pack-actions">'+button('buy-pack',label,disabled(busy||reading||!pack.ready||!left||poor),packAsk?'pet-button-primary':'pet-button-soft')+(packAsk?button('buy-pack-cancel','再想想','','pet-button-soft'):'')+'</div></div></article>';
    }
    // ---------- 智慧课堂（阶段 384，2026-12-10）灵宠技能：浇水、偷采 ----------
    // 老师：“召唤灵宠后，可以学习浇水和偷菜的技能……学习技能的费用为10000和20000灵石。”规则在宿主的 pet-rules.js 第十一节，数据是云函数算好的 snapshot.ext.skills。
    // 两张卡：图标、名字、一句说明、价钱或“已学会”、冷却倒计时、今天去了几趟（偷采）、最近三条结果；点“学会”先弹确认框（价钱、效果、冷却，灵石不够写明差多少）。
    // 游戏里一直叫“偷采”，这里也写“偷采”
    function skillData() { return ext()?.skills || null; }
    function skillCards() { return skillData()?.cards || []; }
    const twoDigits = n => String(n).padStart(2, '0');
    function clockText(at) { const d = new Date(num(at) + 8 * 3600000); return (d.getUTCMonth()+1)+'-'+twoDigits(d.getUTCDate())+' '+twoDigits(d.getUTCHours())+':'+twoDigits(d.getUTCMinutes()); }
    function countText(ms) {
      const left = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(left / 3600), m = Math.floor(left % 3600 / 60), s = left % 60;
      return left <= 0 ? '' : h ? h+' 小时 '+m+' 分' : m ? m+' 分 '+s+' 秒' : s+' 秒';
    }
    /** 倒计时只改那几个字，不重画整块（每 1.5 秒和面板的心情泡泡一起走） */
    function tickSkills() {
      if (!opened) return;
      const nowMs = Date.now() + skillSkew;
      for (const node of root.querySelectorAll('[data-lp-count]')) { const text = countText(num(node.dataset.lpCount) - nowMs); node.textContent = text || '马上'; }
    }
    function cropName(id) { return global.SpiritGame?.CROPS?.find?.(crop => crop.id === id)?.name || '灵草'; }
    function skillLog(card) {
      if (!card.learned) return '';
      const rows = (card.log || []).map(e => '<li><time>'+E(clockText(e.at))+'</time><span>'+(card.id === 'water'
        ? E(e.petName)+'浇了 '+num(e.plots)+' 块田'
        : E(e.petName)+'去了「'+E(e.alias)+'」的灵田，'+(e.result === 'ok' ? '带回 '+num(e.qty)+' 株'+E(cropName(e.cropId)) : '被守田阵法挡了回来'))+'</span></li>').join('');
      return '<div class="lp-skill-log"><b>最近三条</b>'+(rows ? '<ol>'+rows+'</ol>' : '<p>还没有干过活。</p>')+'</div>';
    }
    /** 卡上的一行状态：在干活（倒计时）、饿了、没跟着、休田、测试身份、今天去满了…… */
    function skillStatus(card) {
      const water = card.id === 'water', nowMs = Date.now() + skillSkew;
      const count = at => '<time data-lp-count="'+num(at)+'">'+E(countText(num(at) - nowMs) || '马上')+'</time>';
      switch (card.state) {
        case 'need-pet': return { kind: 'muted', html: '召唤灵宠后可以学' };
        case 'hungry': return { kind: 'warn', html: '灵宠饿了，喂饱了才肯干活', care: true };
        case 'dormant': return { kind: 'warn', html: '它回灵契休养了，调养以后才能干活', care: true };
        case 'no-follow': return { kind: 'warn', html: '没有灵宠跟着你：先让一只跟着（放入灵田），它才会干活' };
        case 'night': return { kind: 'muted', html: '夜里休田（3:00—6:00），6 点以后接着干' };
        case 'trial': return { kind: 'muted', html: '测试身份只看不交换：灵宠不去别人的灵田' };
        case 'closed': return { kind: 'muted', html: '老师暂时没有开放灵宠偷采' };
        case 'done-today': return { kind: 'muted', html: '今天 '+num(card.dailyTrips)+' 趟都去过了，明早 6 点以后再去' };
        case 'working':
          if (water) return { kind: 'ok', html: num(card.nextAt) > nowMs ? '下一轮 '+count(card.nextAt)+'后' : '到点了，它这就去看看田' };
          if (num(card.retryAt) > nowMs) return { kind: 'ok', html: '刚才没找到熟了的灵草，'+count(card.retryAt)+'后再去看看' };
          return { kind: 'ok', html: num(card.nextAt) > nowMs ? '下一趟 '+count(card.nextAt)+'后' : '到点了，它这就出门' };
        default: return null;
      }
    }
    // 智慧课堂（release-1211）：“每趟带回 N 株”——只有确实比手动偷采少时才在括号里写比例；手动偷采一块田本来只得 1 株，带回 1 株时不写“一半”
    function stealQtyText(card) {
      const qty = num(card.qty), manual = Number(global.SpiritPetRules?.SKILL_RULES?.manualStealUnits);
      return '每趟带回 '+qty+' 株'+(Number.isFinite(manual) && qty < manual ? '（'+(num(card.yieldPct) === 50 ? '手动偷采的一半' : '手动偷采的 '+num(card.yieldPct)+'%')+'）' : '');
    }
    function skillCard(card, data) {
      const water = card.id === 'water', price = num(card.stones);
      const desc = water ? '每 '+E(card.cooldownText)+'替你浇一轮田，先浇等得最久、快成熟的。' : '每 '+E(card.cooldownText)+'去一位道友的灵田，采一株熟了的灵草。';
      const stage = num(data.following?.stage), names = data.stageNames?.length ? data.stageNames : ['初生','觉醒','蜕变','化境'];
      const detail = water
        ? '<p class="lp-skill-detail">'+(card.plots || []).map((n, i) => '<span'+(stage === i+1 ? ' class="is-now"' : '')+'>'+E(names[i] || '')+(num(n) >= 25 ? '全部' : ' '+num(n)+' 块')+'</span>').join('')+'</p>'
        : '<p class="lp-skill-detail"><span>每天最多 '+num(card.dailyTrips)+' 趟</span><span>同一位道友一天只去一次</span><span>'+stealQtyText(card)+'</span></p>';
      const status = skillStatus(card);
      const today = !water && card.learned ? '<p class="lp-skill-today">今天去了 <b>'+num(card.today)+'</b> / '+num(card.dailyTrips)+' 趟</p>' : '';
      const action = card.learned ? '<span class="lp-skill-badge">'+icon('check')+'已学会</span>'
        : card.state === 'need-pet' ? button('skill-learn', '召唤灵宠后可以学', 'data-skill="'+E(card.id)+'" disabled', 'pet-button-soft')
        : button('skill-learn', '学会 · '+fmt(price)+' 灵石', 'data-skill="'+E(card.id)+'"'+disabled(busy||reading), 'pet-button-primary');
      return '<article class="lp-skill-card is-'+E(card.id)+(card.learned ? ' is-learned' : '')+'" data-skill-card="'+E(card.id)+'">'+
        '<div class="lp-skill-top"><span class="lp-skill-icon" aria-hidden="true">'+icon(water ? 'drop' : 'basket')+'</span><div class="lp-skill-name"><h4>'+E(card.name)+'</h4><small>灵契技能 · 冷却 '+E(card.cooldownText)+'</small></div>'+action+'</div>'+
        '<p class="lp-skill-desc">'+desc+'</p>'+detail+
        (status ? '<p class="lp-skill-status is-'+status.kind+'" role="status"><span>'+status.html+'</span>'+(status.care && card.learned ? button('skill-care', '去喂它', '', 'pet-button-soft lp-skill-care') : '')+'</p>' : '')+today+skillLog(card)+'</article>';
    }
    function skillsMarkup() {
      const data = skillData(); if (!data || !skillCards().length) return '';
      const following = data.following;
      return '<section class="lp-skills" aria-label="灵宠技能"><div class="lp-skills-head"><h3>技能</h3><span>'+(following ? '现在跟着你的是'+E(following.name)+'（'+E(following.stageName || '')+'），技能由它来干' : '技能按账号学一次，干活的是跟着你的那只灵宠')+'</span></div>'+
        '<div class="lp-skill-grid">'+skillCards().map(card => skillCard(card, data)).join('')+'</div>'+
        '<p class="lp-skill-note">灵宠干活不答题，也不算你自己浇水、偷采的次数；饿着（饱食低于 '+num(data.hungerBelow || 25)+'）不干，夜里 3:00—6:00 休田不干。你不在的时候也算，最多补最近 '+num(data.backlogHours || 24)+' 小时。</p></section>';
    }
    /** 学技能的确认框：价钱、效果、冷却；灵石不够写明差多少（确认按钮灰掉） */
    function skillConfirmMarkup() {
      const card = skillCards().find(item => item.id === skillAsk); if (!card) return '';
      const water = card.id === 'water', price = num(card.stones), trial = !!ext()?.trial, lack = !trial && stones() < price ? price - stones() : 0;
      const names = skillData()?.stageNames?.length ? skillData().stageNames : ['初生','觉醒','蜕变','化境'];
      const effect = water
        ? '跟着你的灵宠每 '+E(card.cooldownText)+'替你浇一轮田：'+(card.plots || []).map((n, i) => E(names[i] || '')+(num(n) >= 25 ? '全部' : ' '+num(n)+' 块')).join('、')+'。先浇等得最久、快成熟的；灵宠浇的田不算你自己浇水的次数和每日功课。'
        : '跟着你的灵宠每 '+E(card.cooldownText)+'去一位道友的灵田，采一株熟了的灵草：每天最多 '+num(card.dailyTrips)+' 趟，同一位道友一天只去一次，'+stealQtyText(card)+'。道友的守田阵法照样会把它挡回去；不算你自己偷采的次数。';
      return '<div class="lp-skill-confirm" role="alertdialog" aria-modal="true" aria-labelledby="'+uid+'-skill-title" aria-describedby="'+uid+'-skill-body">'+
        '<div class="lp-skill-confirm-top"><span class="lp-skill-icon" aria-hidden="true">'+icon(water ? 'drop' : 'basket')+'</span><h2 id="'+uid+'-skill-title" tabindex="-1">学会「'+E(card.name)+'」？</h2></div>'+
        '<div class="lp-skill-confirm-body" id="'+uid+'-skill-body"><p class="lp-skill-price">'+(trial ? '试玩身份不扣灵石（同学学要 '+fmt(price)+' 灵石）。' : '要花 <b>'+fmt(price)+'</b> 灵石，你现在有 '+fmt(stones())+' 灵石。')+'</p>'+
        '<ul><li><b>效果</b>'+effect+'</li><li><b>冷却</b>'+(water ? '浇完一轮，隔 ' : '去完一趟，隔 ')+E(card.cooldownText)+'再'+(water ? '浇下一轮' : '去下一趟')+'；你不在的时候也算，最多补最近 '+num(skillData()?.backlogHours || 24)+' 小时。</li>'+
        '<li><b>只学一次</b>按账号学，以后哪只灵宠跟着你都会，不另收续费；灵宠饿着不干活，记得常喂。</li></ul>'+
        (lack ? '<p class="lp-skill-lack" role="alert">灵石还差 <b>'+fmt(lack)+'</b>：卖些灵草、做做委托再来。</p>' : '')+'</div>'+
        '<div class="lp-skill-confirm-actions">'+button('skill-cancel', '再想想', '', 'pet-button-soft')+button('skill-confirm', lack ? '灵石不够' : '学会 · '+fmt(price)+' 灵石', disabled(!!lack||busy||reading), 'pet-button-primary')+'</div></div>';
    }
    /** 确认框画在面板上面一层；开着时面板本身不能点（inert） */
    function syncSkillLayer() {
      const html = skillAsk ? skillConfirmMarkup() : '';
      if (!html && skillAsk) skillAsk = '';
      skillLayer.hidden = !html;
      if (skillLayer.innerHTML !== html) skillLayer.innerHTML = html;
      for (const node of [refs.content, shell.querySelector('.pet-home-header'), shell.querySelector('.pet-home-footer')]) if (node) node.inert = !!html;
    }
    function render(value = engine.getSnapshot(), force = false) {
      if (destroyed) return;
      snapshot = value || engine.getSnapshot();
      if (Number.isFinite(snapshot.serverTime)) skillSkew = Math.max(-600000, Math.min(600000, snapshot.serverTime - Date.now()));   // 智慧课堂（阶段 384）
      if (!opened) return;
      if (!ownedList().some(s=>s.id===selectedId)) selectedId = view().collection?.find(p=>p.id===view().activeId)?.speciesId || view().collection?.[0]?.speciesId || listings()[0]?.id || C.species[0].id;   // 智慧课堂：一只都没有时先看等级最低的那只
      refs.jade.textContent = fmt(snapshot.jade); if (refs.stones) refs.stones.textContent = fmt(stones());
      refs['catalog-summary'].textContent = '已结缘 '+(view().collection || []).length+' 只'+(ext()?.realmName?' · 境界 '+ext().realmName:'');
      { const up = trialMode ? '返回灵宠主页' : '返回灵田'; if (refs.back.title !== up) { refs.back.title = up; refs.back.setAttribute('aria-label', up); } }   // 智慧课堂（阶段 402）：突破试炼的上一级是灵宠主页，灵宠主页的上一级就是灵田
      const connectionError = snapshot.online && ['auth_required','account_changed'].includes(snapshot.connection) ? snapshot.connectionError || '请重新登录后查看灵宠。' : '';
      const text = error || connectionError || notice || (reading?'正在读取灵宠与悟玉账簿…':busy?pendingAction:'');
      refs['notice-copy'].textContent = text; refs.notice.hidden = !text; refs.retry.hidden = !(error || connectionError) || busy || reading; refs.notice.dataset.kind = error||connectionError?'error':'info';
      shell.setAttribute('aria-busy',String(busy||reading));
      const pet = owned();
      const identityChanged=showroomOwner&&showroomOwner!==String(snapshot.profileId||snapshot.accountKey||'current');
      if(identityChanged){epoch++;feedback='';feedbackAt=feedbackUntil=0;touchCount=0;lastCareAt=Date.now();renaming=false;nameDraft='';trialMode=false;trialSelected='';trialAcknowledged='';trialLastQuestion=null;clearTimeout(feedbackTimer);releaseShowroom();}
      if (isResting(pet)) { feedback = ''; feedbackUntil = 0; clearTimeout(feedbackTimer); }
      if (trialMode && pet?.trial?.question?.id !== trialQuestionId) { trialQuestionId=pet?.trial?.question?.id || '';trialSelected=''; }
      shell.classList.toggle('is-trial',trialMode);
      const key = JSON.stringify([show3D,shopOpen,packAsk,ext()?.care?.pack,snapshot.profileId,snapshot.accountKey,selectedId,view().collection,view().inventory,view().activeId,view().starterClaimed,view().effectiveFocusMinutes,view().forage,snapshot.jade,snapshot.connection,busy,reading,feedback,renaming,quantities,mood(pet),trialMode,trialSelected,trialAcknowledged,stones(),ext()?.care?.pets,ext()?.care?.waters?.map(w=>w.owned),ext()?.ladder?.map(i=>i.status),ext()?.skills,skillAsk]);   // 智慧课堂（阶段 384）：技能、确认框
      if (!force && renderKey === key) return;
      if(showroom?.getStatus?.().gestureActive&&!identityChanged&&!connectionError&&!trialMode){pendingShowroomRender=true;return;}
      renderKey = key; moved();
      const focus = document.activeElement;
      const viewerFocus = showroomHost?.contains(focus) ? focus : null;
      const focusToken = root.contains(focus)?{action:focus.dataset?.petAction,food:focus.dataset?.food,quantity:focus.dataset?.petQuantity,name:focus.hasAttribute?.('data-pet-name'),species:focus.dataset?.species,trialOption:focus.dataset?.petTrialOption,trialTitle:focus.id===uid+'-trial-title'}:null;
      const scrollTop = refs.content.scrollTop;
      const railScrollLeft = refs.content.querySelector('.pet-species-rail')?.scrollLeft ?? 0;
      const selection = focusToken?.name ? [focus.selectionStart,focus.selectionEnd] : null;
      const s = species(selectedId);
      if (trialMode) releaseShowroom();
      refs.content.innerHTML = trialMode && pet ? trialMarkup(pet) : railMarkup()+'<div class="pet-main-grid lp-main">'+heroMarkup(s,pet)+evolutionMarkup(s,pet)+'</div>'+(pet?formsMarkup(s,pet)+careRow(pet):'')+skillsMarkup()+(shopOpen||!pet?foodMarkup(pet):'');   // 智慧课堂（阶段 384）：照料下面是技能
      syncSkillLayer();
      syncShowroom(s,pet);
      if (focusToken) {
        const targets = Array.from(refs.content.querySelectorAll('button,input,select,[tabindex="-1"]'));
        const replacement = targets.find(node => focusToken.trialTitle ? node.id===uid+'-trial-title' : focusToken.name ? node.hasAttribute('data-pet-name') : focusToken.trialOption ? node.dataset.petTrialOption===focusToken.trialOption : focusToken.quantity ? node.dataset.petQuantity===focusToken.quantity : !!focusToken.action && node.dataset.petAction===focusToken.action && node.dataset.food===focusToken.food && node.dataset.species===focusToken.species);
        if (replacement && !replacement.disabled) { replacement.focus({preventScroll:true}); if (selection && typeof replacement.setSelectionRange==='function') replacement.setSelectionRange(...selection); }
      }
      if (viewerFocus?.isConnected) viewerFocus.focus({preventScroll:true});
      const rail = refs.content.querySelector('.pet-species-rail');
      if (rail) rail.scrollLeft = railScrollLeft;
      refs.content.scrollTop = scrollTop;
    }
    function say(message, type = '') {
      if (!message || destroyed) return;
      refs.toast.textContent = message; refs.toast.dataset.kind = type; refs.toast.hidden = false;
      clearTimeout(toastTimer); toastTimer = setTimeout(()=>{refs.toast.hidden=true;},3400);
      options.toast?.(message,type);
    }
    function react(kind) {
      const now=Date.now();if(kind==='heart'&&now-lastCareAt>7000)touchCount=0;
      feedback = kind; feedbackAt=now;lastCareAt=feedbackAt;
      if(kind==='heart')touchCount++;else touchCount=0;
      const reaction=global.SpiritPetPersonality?.reaction(kind,owned(),{now,touchCount});
      feedbackUntil=reaction?.until || feedbackAt+(kind==='play'?6000:3500);
      showroomFeedbackAt=-1;clearTimeout(feedbackTimer); renderKey = ''; render();deliverShowroomFeedback();
      feedbackTimer = setTimeout(()=>{feedback='';feedbackUntil=0;renderKey='';render();},feedbackUntil-feedbackAt);
    }
    async function run(method,args,success,kind) {
      if (busy || reading || destroyed) return {ok:false};
      if (typeof engine[method] !== 'function') {say('灵宠服务版本尚未同步，请刷新游戏后重试。','error');return {ok:false};}
      const intent = epoch; busy = true; error = ''; pendingAction = ({adoptPet:'正在结缘…',buyPetFood:'正在购买宠粮…',feedPet:'正在喂食…',evolvePet:'正在确认进化…',setPetCompanion:'正在安排陪伴…',interactPet:'正在与灵宠互动…',renamePet:'正在保存名字…',startPetTrial:'正在打开课程试炼…',answerPetTrial:'正在判定这道题…',buyPetWater:'正在置办…',givePetWater:'正在喂水…',revivePet:'正在调养…',buyCardPack:'正在取一包道藏…',learnPetSkill:'正在学技能…'})[method] || '正在记录…'; render();
      try {
        if (method==='startPetTrial' || method==='answerPetTrial') {
          const current = engine.getSnapshot();
          if (current.active?.status==='running' && !current.lockConflict) {
            const paused = await engine.pause('panel');
            if (paused?.ok===false) throw new Error(paused.message || '请先确认静修已经暂停。');
          }
        }
        const result = await engine[method](...args);
        if (destroyed) return result;
        snapshot = engine.getSnapshot();
        if (!result?.ok) {error=result?.message||'这次操作还没有完成，请稍后再试。';say(error,'error');}
        else {
          options.onChange?.(snapshot);
          if (opened && intent===epoch) { if(success)say(success,'success');if(kind)react(kind); }
        }
        return result;
      } catch (caught) {error=caught?.message||'连接暂时中断，请稍后再试。';say(error,'error');return {ok:false,message:error};}
      finally {busy=false;pendingAction='';if(!destroyed)render(engine.getSnapshot(),true);}
    }
    function exitTrial() {trialMode=false;renderKey='';render();refs.content.scrollTop=0;root.querySelector('[data-pet-action="trial-start"]')?.focus({preventScroll:true});}
    // 智慧课堂（阶段 402）：返回上一级——确认框先关，突破试炼回灵宠主页（答到哪云端记着），灵宠主页回灵田。左上角的按钮、Esc、手机的系统返回键都走这里
    function back() {
      if(skillAsk){const id=skillAsk;skillAsk='';renderKey='';render();root.querySelector('[data-pet-action="skill-learn"][data-skill="'+id+'"]')?.focus({preventScroll:true});}
      else if(trialMode)exitTrial();else close();
    }
    const depth = () => opened ? 1+(skillAsk||trialMode?1:0) : 0;
    const moved = () => { try { options.onMove?.(); } catch (_) { /* 宿主记返回键出错不影响面板 */ } };
    async function onClick(event) {
      const target = event.target.closest?.('[data-pet-action]');
      if (!target || !root.contains(target) || target.disabled) return;
      event.preventDefault();event.stopPropagation();
      const action = target.dataset.petAction, pet = owned();
      if (action==='close') {close();return;}
      if (action==='back') {back();return;}
      if (action==='home') {if(typeof options.onHome==='function')options.onHome();else close();return;}
      if (action==='focus') {close();await options.onFocus?.();return;}
      if (action==='trial-exit') {exitTrial();return;}
      if (action==='view-3d' || action==='view-2d') {show3D=action==='view-3d';renderKey='';render();root.querySelector('[data-pet-action="'+(show3D?'view-2d':'view-3d')+'"]')?.focus({preventScroll:true});return;}
      if (action==='shop-toggle') {shopOpen=!shopOpen;renderKey='';render();if(shopOpen)root.querySelector('.pet-food-section')?.scrollIntoView({block:'nearest',behavior:'smooth'});return;}
      if(action.startsWith('view-')){
        if(!showroom)return;
        if(action==='view-left')showroom.rotate?.(-Math.PI/8,0);
        if(action==='view-right')showroom.rotate?.(Math.PI/8,0);
        if(action==='view-in')showroom.zoom?.(1);
        if(action==='view-out')showroom.zoom?.(-1);
        if(action==='view-reset')showroom.resetView?.();
        if(action==='view-auto'){showroomAutoRotate=!showroomAutoRotate;showroom.setAutoRotate?.(showroomAutoRotate);updateShowroomControls();}
        return;
      }
      if (busy || reading) return;
      if (action==='retry') {reading=true;error='';render();try{const r=await engine.refreshPets?.();if(r?.ok===false)error=r.message||'读取尚未完成，请重试。';}catch(e){error=e?.message||'读取尚未完成，请重试。';}finally{reading=false;render(engine.getSnapshot(),true);}return;}
      if (action==='select') {if(!ownedList().some(s=>s.id===target.dataset.species))return;selectedId=target.dataset.species;renaming=false;feedback='';feedbackUntil=0;touchCount=0;lastCareAt=Date.now();error='';trialMode=false;trialSelected='';renderKey='';render();return;}
      // 智慧课堂：结缘改走“灵契”（挑战、召唤、宝箱），由宿主打开那一套界面
      if (action==='quest' || action==='adopt') {const selected=species(target.dataset.species||selectedId);options.onQuest?.(selected.speciesId||selected.id);return;}
      if (action==='buy-water') {const water=(ext()?.care?.waters||[]).find(item=>item.id===target.dataset.food);if(water)await run('buyPetWater',[water.id,quantities[water.id]||1],water.name+'已放入背包。');return;}
      if (action==='buy-food') {const food=C.foods.find(f=>f.id===target.dataset.food);if(food)await run('buyPetFood',[food.id,quantities[food.id]||1],food.name+'已放入宠粮背包。');return;}
      if (action==='buy-pack-cancel') {packAsk=false;clearTimeout(packAskTimer);renderKey='';render();return;}
      if (action==='buy-pack') {
        if (packAsk && Date.now()-packAskAt<600) return;
        if (!packAsk) {packAsk=true;packAskAt=Date.now();clearTimeout(packAskTimer);packAskTimer=setTimeout(()=>{packAsk=false;renderKey='';render();},8000);renderKey='';render();root.querySelector('[data-pet-action="buy-pack"]')?.focus({preventScroll:true});return;}
        packAsk=false;clearTimeout(packAskTimer);
        const bought=await run('buyCardPack',[],'');
        if (bought?.ok && bought.result?.pack) options.onPack?.(bought.result.pack);
        return;
      }
      // 智慧课堂（阶段 384）：灵宠技能——点“学会”先弹确认框（价钱、效果、冷却），确认了才学；“去喂它”滚到照料那一栏
      if (action==='skill-learn') {skillAsk=target.dataset.skill||'';renderKey='';render();skillLayer.querySelector('[data-pet-action="skill-confirm"]:not(:disabled),[data-pet-action="skill-cancel"]')?.focus({preventScroll:true});return;}
      if (action==='skill-cancel') {const id=skillAsk;skillAsk='';renderKey='';render();root.querySelector('[data-pet-action="skill-learn"][data-skill="'+id+'"]')?.focus({preventScroll:true});return;}
      if (action==='skill-confirm') {const card=skillCards().find(item=>item.id===skillAsk);skillAsk='';renderKey='';render();if(card)await run('learnPetSkill',[card.id],'学会了「'+card.name+'」：'+(card.id==='water'?'跟着你的灵宠会按时替你浇水。':'跟着你的灵宠会按时出门偷采。'));return;}
      if (action==='skill-care') {root.querySelector('.lp-care')?.scrollIntoView({block:'center',behavior:'smooth'});root.querySelector('.lp-care [data-pet-action="feed"]:not(:disabled)')?.focus({preventScroll:true});return;}
      if (!pet) return;
      if (action==='trial-start') {
        trialMode=true;renaming=false;feedback='';trialSelected='';renderKey='';render();
        const result=await run('startPetTrial',[pet.id]);
        if(result.ok && trialMode && opened){refs.content.scrollTop=0;root.querySelector('#'+uid+'-trial-title')?.focus({preventScroll:true});}
        return;
      }
      if (action==='trial-next') {trialAcknowledged=trialFeedbackKey(pet.trial);trialSelected='';renderKey='';render();refs.content.scrollTop=0;root.querySelector('#'+uid+'-trial-title')?.focus({preventScroll:true});return;}
      if (action==='trial-answer') {
        const trial=pet.trial, question=trial?.question;
        if(!question || !question.options.some(option=>option.id===trialSelected))return;
        trialLastQuestion={...question,options:question.options.map(option=>({...option}))};
        const result=await run('answerPetTrial',[pet.id,trial.id,question.id,trialSelected]);
        if(result.ok && trialMode && opened){trialSelected='';renderKey='';render();refs.content.scrollTop=0;root.querySelector('#'+uid+'-trial-title')?.focus({preventScroll:true});}
        return;
      }
      if (action==='pet' || action==='play') {await run('interactPet',[pet.id,action==='pet'?'pet':'play'],'',action==='pet'?'heart':'play');return;}
      if (action==='rest' || action==='wake') {feedback='';feedbackUntil=0;clearTimeout(feedbackTimer);await run('interactPet',[pet.id,action],action==='rest'?'它会找个安心的地方小憩。':'它揉揉眼睛，慢慢醒来了。',action==='wake'?'wake':'');return;}
      if (action==='companion') {const active=view().activeId===pet.id;await run('setPetCompanion',[active?null:pet.id],active?'已收回休息，需要时再放它出来。':'已放入灵田，它会在田间自由活动。');return;}
      if (action==='feed') {await run('feedPet',[pet.id,target.dataset.food],pet.name+'吃得很开心，成长与净化已更新。','eating');return;}
      if (action==='give-water') {await run('givePetWater',[pet.id,target.dataset.food],pet.name+'喝得很开心。','eating');return;}
      if (action==='revive') {await run('revivePet',[pet.id],pet.name+'醒过来了，记得常来照料。','wake');return;}
      if (action==='evolve') {const result=await run('evolvePet',[pet.id],'突破成功，新的仙姿已在灵田绽放。','evolve');if(result.ok){trialMode=false;trialSelected='';trialAcknowledged='';trialLastQuestion=null;renderKey='';render();refs.content.scrollTop=0;}return;}
      if (action==='rename') {renaming=true;nameDraft=pet.name;renderKey='';render();root.querySelector('[data-pet-name]')?.focus({preventScroll:true});return;}
      if (action==='rename-cancel') {renaming=false;renderKey='';render();}
    }
    function onInput(event) {if(event.target.hasAttribute?.('data-pet-name'))nameDraft=event.target.value;}
    function onChange(event) {
      const option=event.target.dataset?.petTrialOption;
      if(option && !busy && !reading && owned()?.trial?.question?.options.some(item=>item.id===option)){trialSelected=option;renderKey='';render();return;}
      const id=event.target.dataset?.petQuantity;if(id&&Object.hasOwn(quantities,id)){quantities[id]=Math.min(20,Math.max(1,num(event.target.value)));renderKey='';render();}
    }
    async function onSubmit(event) {
      if(!event.target.hasAttribute?.('data-pet-rename'))return;
      event.preventDefault();const pet=owned();if(!pet||busy||reading)return;
      const name=nameDraft.trim();if(!name){say('先给它写一个名字吧。','error');return;}
      const result=await run('renamePet',[pet.id,name],'新名字已经记住了。');if(result.ok){renaming=false;renderKey='';render();}
    }
    function onKeydown(event) {
      event.stopPropagation();
      if(event.key==='Escape'){event.preventDefault();if(renaming&&!skillAsk&&!trialMode){renaming=false;renderKey='';render();}else back();return;}
      if(event.key!=='Tab')return;
      const list=Array.from(shell.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled),[tabindex="0"]')).filter(n=>!n.hidden&&!n.closest?.('[hidden],[inert]')&&(!n.getClientRects||n.getClientRects().length));
      if(!list.length){event.preventDefault();shell.focus();return;}
      const first=list[0],last=list[list.length-1];
      if(event.shiftKey&&(document.activeElement===first||document.activeElement===shell)){event.preventDefault();last.focus();}
      else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
    }
    async function open(input = {}) {
      if(destroyed)return {ok:false};
      if(opened){if(input.speciesId){selectedId=input.speciesId;pendingSelection=reading?input.speciesId:'';renderKey='';render();}return {ok:true};}
      const intent=++epoch;returnFocus=document.activeElement;
      if(input.speciesId){selectedId=input.speciesId;pendingSelection=input.speciesId;}
      opened=true;root.hidden=false;reading=true;error='';notice='';lastCareAt=Date.now();document.body.classList.add('spirit-pets-open');
      options.onOpen?.();render(engine.getSnapshot(),true);refs.back.focus({preventScroll:true});
      if(moodTimer===null)moodTimer=setInterval(()=>{if(opened&&!document.hidden){render();tickSkills();}},1500);   // 智慧课堂（阶段 384）：技能卡的倒计时一起走
      try {
        const current=engine.getSnapshot();
        if(current.active?.status==='running' && !current.lockConflict){const paused=await engine.pause('panel');if(paused?.ok===false)throw new Error(paused.message||'请先确认静修已暂停。');}
        const result=await engine.refreshPets?.();
        if(result?.ok===false)throw new Error(result.message||'灵宠账簿暂未读到，请重试。');
        if(opened&&intent===epoch){snapshot=engine.getSnapshot();if(pendingSelection&&ownedList().some(s=>s.id===pendingSelection))selectedId=pendingSelection;pendingSelection='';notice='';}
        return {ok:true};
      }catch(caught){if(opened&&intent===epoch)error=caught?.message||'灵宠账簿暂未读到，请重试。';return {ok:false,message:error};}
      finally{if(intent===epoch){reading=false;render(engine.getSnapshot(),true);}}
    }
    function close() {
      if(!opened)return;
      epoch++;opened=false;reading=false;pendingSelection='';renaming=false;show3D=false;shopOpen=false;packAsk=false;skillAsk='';syncSkillLayer();clearTimeout(packAskTimer);feedback='';feedbackUntil=0;touchCount=0;trialMode=false;root.hidden=true;releaseShowroom();
      clearInterval(moodTimer);moodTimer=null;clearTimeout(feedbackTimer);document.body.classList.remove('spirit-pets-open');
      options.onClose?.();moved();
      if(returnFocus?.isConnected&&!returnFocus.closest?.('[inert]'))returnFocus.focus({preventScroll:true});returnFocus=null;
    }
    function destroy() {
      if(destroyed)return;close();destroyed=true;unsubscribe?.();clearTimeout(toastTimer);clearTimeout(feedbackTimer);clearInterval(moodTimer);
      root.removeEventListener('click',onClick);root.removeEventListener('input',onInput);root.removeEventListener('change',onChange);root.removeEventListener('submit',onSubmit);root.removeEventListener('keydown',onKeydown);root.remove();
    }
    root.addEventListener('click',onClick);root.addEventListener('input',onInput);root.addEventListener('change',onChange);root.addEventListener('submit',onSubmit);root.addEventListener('keydown',onKeydown);
    const unsubscribe=engine.subscribe(value=>render(value));
    return {open,close,back,depth,destroy,render,isOpen:()=>opened,getEngine:()=>engine,element:root};
  }
  global.SpiritPetUI=Object.freeze({create});
})(typeof window!=='undefined'?window:globalThis);
