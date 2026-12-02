/* Lingpets v158 portable host bridge. No currency or growth is awarded here. */
(function (global) {
  'use strict';
  const clone = value => JSON.parse(JSON.stringify(value));
  const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const uuid = () => global.crypto?.randomUUID?.() || 'lp-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
  const emptyPets = () => ({profileId:'',online:true,connection:'disconnected',jade:0,totalFocusMs:0,active:null,lockConflict:false,revision:0,pets:{version:1,starterClaimed:false,activeId:null,inventory:{cloudgrain:0,dewfruit:0,spiritcake:0},collection:[],effectiveFocusMinutes:0}});
  const emptyHomes = () => ({spiritStones:0,capacity:0,owned:[],equipped:[],layout:[],catalog:[],revision:0});
  const petActions = {
    adoptPet: ['speciesId'], buyPetFood: ['foodId','quantity'], feedPet: ['petId','foodId'],
    evolvePet: ['petId'], setPetCompanion: ['petId'], interactPet: ['petId','kind'],
    renamePet: ['petId','name'], startPetTrial: ['petId'],
    answerPetTrial: ['petId','trialId','questionId','optionId'], cancelPetTrial: ['petId']
  };

  function createHttpEngine(options = {}) {
    const fetcher = options.fetch || global.fetch?.bind(global);
    if (!fetcher) throw new Error('请为灵宠模块提供 fetch。');
    const urls = {pets:options.petsURL || '/api/spirit-pets',homes:options.homesURL || '/api/spirit-pet-homes'};
    const listeners = {pets:new Set(),homes:new Set()}, controllers = new Set();
    const clients = {pets:{id:uuid(),sequence:0},homes:{id:uuid(),sequence:0}};
    const queues = {pets:Promise.resolve(),homes:Promise.resolve()};
    const inFlight = {pets:null,homes:null};
    let pets = emptyPets(), homes = emptyHomes(), generation = 0, destroyed = false;
    function current(kind) { return kind === 'pets' ? pets : homes; }
    function emit(kind) { for (const fn of listeners[kind]) { try { fn(clone(current(kind))); } catch (error) { options.onListenerError?.(error); } } }
    function clear(reason) {
      generation++;
      for (const controller of controllers) controller.abort();
      controllers.clear();
      pets = emptyPets(); homes = emptyHomes();
      pets.connection = reason === 'account_changed' ? 'account_changed' : reason === 'auth_required' ? 'auth_required' : 'disconnected';
      pets.connectionError = reason === 'account_changed' ? '账号已切换，请重新读取灵宠。' : reason === 'auth_required' ? '请先登录，再照料灵宠。' : '';
      for (const kind of ['pets','homes']) { clients[kind] = {id:uuid(),sequence:0}; inFlight[kind] = null; emit(kind); }
    }
    function accept(kind, value) {
      if (!value || typeof value !== 'object') throw new Error('服务端未返回灵宠快照。');
      if (kind === 'pets') {
        if (!value.pets || !Array.isArray(value.pets.collection) || !Number.isFinite(value.jade) || typeof value.profileId !== 'string') throw new Error('灵宠接口快照不完整。');
        // The server is the authority; no client-side progress/price inference.
        pets = {...clone(value),online:true,connection:'connected',connectionError:''};
      } else {
        if (!Array.isArray(value.owned) || !Array.isArray(value.equipped) || !Array.isArray(value.layout) || !Array.isArray(value.catalog) || !Number.isFinite(value.spiritStones)) throw new Error('灵宠居接口快照不完整。');
        homes = clone(value);
      }
      emit(kind);
    }
    async function request(kind, body, expectedGeneration) {
      if (destroyed || expectedGeneration !== generation) return {ok:false,code:'account_changed',message:'账号已变化，请重新打开灵宠。'};
      const controller = new AbortController(); controllers.add(controller);
      const timeout = setTimeout(() => controller.abort(), options.timeoutMs || 20000);
      try {
        const requestHeaders = typeof options.headers === 'function' ? await options.headers() : options.headers;
        const response = await fetcher(urls[kind], {
          method: body ? 'POST' : 'GET', credentials:options.credentials || 'same-origin',
          headers:{Accept:'application/json',...(body ? {'Content-Type':'application/json'} : {}),...requestHeaders},
          ...(body ? {body:JSON.stringify(body)} : {}), signal:controller.signal, cache:'no-store'
        });
        const value = await response.json().catch(() => null);
        if (destroyed || expectedGeneration !== generation) return {ok:false,code:'account_changed',message:'账号已变化，已忽略旧请求。'};
        if (response.status === 401) {
          clear('auth_required'); options.onAuthRequired?.();
          return {ok:false,code:value?.code || 'auth_required',message:value?.message || '请先登录，再照料灵宠。'};
        }
        if (!response.ok || !value?.ok) return {ok:false,code:value?.code || 'request_failed',message:value?.message || '本次操作未完成，请重试。'};
        if (kind === 'pets' && pets.profileId && value.snapshot?.profileId !== pets.profileId) clear('account_changed');
        accept(kind, value.snapshot);
        return {...value,snapshot:clone(current(kind))};
      } catch (error) {
        if (destroyed || expectedGeneration !== generation) return {ok:false,code:'account_changed',message:'账号已变化，已忽略旧请求。'};
        pets = {...pets,connection:'disconnected',connectionError:'连接暂时中断，请重新读取后再操作。'}; emit('pets');
        return {ok:false,code:error?.name === 'AbortError' ? 'request_timeout' : 'network_error',message:body ? '未能确认操作结果。请先重新读取；重复提交同一请求可安全恢复。' : '暂时无法读取，请检查连接后重试。'};
      } finally { clearTimeout(timeout); controllers.delete(controller); }
    }
    function refresh(kind) {
      if (destroyed) return Promise.resolve({ok:false,message:'灵宠模块已关闭。'});
      if (inFlight[kind]) return inFlight[kind];
      const at = generation;
      // Reads wait for this tab's writes; an earlier GET cannot undo a purchase.
      const promise = queues[kind].then(() => request(kind,null,at));
      queues[kind] = promise.then(() => undefined,() => undefined);
      inFlight[kind] = promise;
      promise.finally(() => { if (inFlight[kind] === promise) inFlight[kind] = null; });
      return promise;
    }
    function command(kind, action, args) {
      const at = generation, client = clients[kind];
      const body = {requestId:uuid(),clientId:client.id,clientSequence:++client.sequence,action,args:clone(args)};
      const run = () => request(kind,body,at);
      const task = queues[kind].then(run,run);
      queues[kind] = task.then(() => undefined,() => undefined);
      // A network retry uses the exact envelope, never a new request ID.
      return task.then(result => ({...result,...(['network_error','request_timeout'].includes(result.code) ? {retry:() => {
        const again = queues[kind].then(run,run); queues[kind] = again.then(() => undefined,() => undefined); return again;
      }} : {})}));
    }
    const engine = {
      getSnapshot:() => clone(pets), getHomesSnapshot:() => clone(homes),
      subscribe(fn) { listeners.pets.add(fn); return () => listeners.pets.delete(fn); },
      subscribeHomes(fn) { listeners.homes.add(fn); return () => listeners.homes.delete(fn); },
      refreshPets:() => refresh('pets'), refreshHomes:() => refresh('homes'),
      purchaseHome:houseId => command('homes','purchase',{houseId}),
      equipHome:(houseId,equipped) => command('homes','equip',{houseId,equipped:!!equipped}),
      saveHomeLayout:layout => command('homes','saveLayout',{layout}),
      async pause(reason) {
        if (pets.active?.status !== 'running') return {ok:true};
        if (typeof options.pauseFocus !== 'function') return {ok:false,message:'请先暂停当前学习计时，再进入灵宠或课程试炼。'};
        const result = await options.pauseFocus(reason);
        if (result?.ok === false) return result;
        return refresh('pets');
      },
      resetAccount() { if (!destroyed) clear('account_changed'); },
      destroy() { if (destroyed) return; clear('account_changed'); destroyed = true; listeners.pets.clear(); listeners.homes.clear(); }
    };
    for (const [action, fields] of Object.entries(petActions)) engine[action] = (...args) => command('pets',action,Object.fromEntries(fields.map((field,i) => [field,action === 'buyPetFood' && field === 'quantity' ? args[i] ?? 1 : args[i]])));
    return Object.freeze(engine);
  }

  function defaultLayoutRules() {
    return {terrainRadius:13.2,groundY:.24,obstacles:[],footprints:Object.fromEntries((global.SpiritHomestead?.petHouses || []).map(h => [h.id,clone(h.footprint)]))};
  }
  function disposeHouse(root) {
    const geometries = new Set(), materials = new Set();
    root.traverse(node => { if (node.geometry) geometries.add(node.geometry); for (const material of Array.isArray(node.material) ? node.material : node.material ? [node.material] : []) materials.add(material); });
    for (const material of root.userData.homesteadRuntime?.ownedMaterials || []) materials.add(material);
    geometries.forEach(g => g.dispose()); materials.forEach(m => m.dispose()); root.removeFromParent();
  }
  function createSceneBridge(options = {}) {
    const T = options.THREE || global.THREE, engine = options.engine;
    if (!T || !engine || !options.parent || !options.camera || !options.container) throw new Error('场景接入需要 THREE、engine、parent、camera 和 container。');
    if (String(T.REVISION) !== '160') throw new Error('此补充包固定使用 Three.js r160，请复用同一实例。');
    const parent = options.parent, houseLayer = new T.Group(); houseLayer.name = 'lingpets-owned-homes'; parent.add(houseLayer);
    const rules = options.layoutRules || defaultLayoutRules(), houseObjects = new Map();
    const companion = global.SpiritPetScene.create({...options,THREE:T,layoutRules:rules,
      onInteract:(id,kind) => { void engine.interactPet(id,kind).then(result => { if (!result.ok) options.onMessage?.(result.message); }); },
      onOpen:id => options.onOpenPet?.(id)
    });
    let homes = engine.getHomesSnapshot(), preview = null, environment = {daylight:1,seasonId:'spring'}, disposed = false;
    const sourceLayout = () => preview || homes.layout || [];
    function syncHomes() {
      if (disposed) return;
      const equipped = new Set(homes.equipped || []), layout = sourceLayout().filter(entry => equipped.has(entry.id));
      const placed = new Set(layout.map(entry => entry.id));
      for (const [id,object] of houseObjects) if (!placed.has(id)) { disposeHouse(object); houseObjects.delete(id); }
      for (const entry of layout) {
        let object = houseObjects.get(entry.id);
        if (!object) {
          object = global.createSpiritPetHouseModel({THREE:T,id:entry.id,material:(color,params) => new T.MeshStandardMaterial({color,...params})});
          if (!object) continue;
          object.userData.decorationId = entry.id; houseLayer.add(object); houseObjects.set(entry.id,object);
        }
        object.position.set(entry.x,rules.groundY ?? .24,entry.z); object.rotation.y = entry.rotation * Math.PI / 180;
        object.userData.homesteadRuntime?.setEnvironment(environment); object.updateMatrix();
      }
      houseLayer.updateMatrixWorld(true);
      const anchors = Array.from(houseObjects.values(),object => {
        const local = object.userData.petHome;
        const transform = value => { const p = new T.Vector3(value.x,value.y,value.z).applyMatrix4(object.matrix); return {x:p.x,y:p.y,z:p.z}; };
        return {id:object.userData.decorationId,rotation:object.rotation.y * 180 / Math.PI,bed:transform(local.bed),entrance:transform(local.entrance),approach:transform(local.approach),bedRadius:local.bedRadius,maxPetSize:local.maxPetSize};
      });
      companion.setObstacles([...(options.getDecorationLayout?.() || []),...layout],anchors);
      options.invalidate?.();
    }
    const stopPets = engine.subscribe(snapshot => { companion.set(snapshot.pets); companion.setFocus(!!(snapshot.active?.kind === 'focus' && snapshot.active?.status === 'running')); options.invalidate?.(); });
    const stopHomes = engine.subscribeHomes(snapshot => { homes = snapshot; preview = null; syncHomes(); });
    companion.set(engine.getSnapshot().pets); syncHomes();
    return {
      companion, houseLayer,
      update(timestampMs) { if (!disposed) companion.update(timestampMs); },
      refreshView() { if (!disposed) { companion.refreshView(); options.invalidate?.(); } },
      setVisible(value) { if (!disposed) { companion.setVisible(value); houseLayer.visible = !!value; if (value) companion.resetTime(); } },
      previewLayout(value) { preview = value ? clone(value) : null; syncHomes(); },
      refreshObstacles:syncHomes,
      setEnvironment(value) { environment = {...environment,...value}; syncHomes(); },
      getStatus:() => companion.getStatus(),
      dispose() { if (disposed) return; disposed = true; stopPets(); stopHomes(); companion.dispose(); houseObjects.forEach(disposeHouse); houseObjects.clear(); houseLayer.removeFromParent(); }
    };
  }

  function createHomesUI(options) {
    const engine = options.engine, doc = global.document, root = doc.createElement('section');
    root.className = 'lp-homes'; root.hidden = true; root.setAttribute('role','dialog'); root.setAttribute('aria-modal','true'); root.setAttribute('aria-label','灵宠居');
    (options.container || doc.body).appendChild(root);
    let opened = false, busy = false, message = '', error = false, snapshot = engine.getHomesSnapshot(), selected = '', draft = null, draftRevision = null, previousFocus = null, destroyed = false;
    function art(id) { const style = ({bambooPetHouse:'bamboo',lotusPetHouse:'lotus',maplePetHouse:'maple',starPetHouse:'star'})[id] || 'bamboo'; return '<div class="lp-house-art lp-house-art-'+style+'" aria-hidden="true"><span class="lp-house-glow"></span><span class="lp-house-roof"></span><span class="lp-house-body"></span><span class="lp-house-door"></span><span class="lp-house-lamp"></span><span class="lp-house-plant"></span></div>'; }
    function render() {
      if (destroyed) return;
      const focus = root.contains(doc.activeElement) ? doc.activeElement?.dataset : null;
      const controls = (snapshot.catalog || []).map(house => {
        const owned = snapshot.owned.includes(house.id), equipped = snapshot.equipped.includes(house.id);
        const label = owned ? equipped ? '已安放' : '已收藏' : '待置办';
        return '<article class="lp-house-card '+(selected === house.id ? 'is-selected' : '')+'">'+art(house.id)+'<div class="lp-house-card-copy"><p class="lp-eyebrow">'+escapeHTML(label)+'</p><h2>'+escapeHTML(house.name)+'</h2><p>'+escapeHTML(house.description)+'</p><div class="lp-house-features">'+(house.features || []).map(v => '<span>'+escapeHTML(v)+'</span>').join('')+'</div><div class="lp-house-card-bottom"><strong>'+Number(house.cost).toLocaleString('zh-CN')+'<small> 灵石</small></strong><div class="lp-house-actions">'+(!owned ? '<button data-home-action="purchase" data-home-id="'+escapeHTML(house.id)+'" '+(busy ? 'disabled' : '')+'>置办</button>' : '<button data-home-action="equip" data-home-id="'+escapeHTML(house.id)+'" '+(busy ? 'disabled' : '')+'>'+ (equipped ? '收起' : '安放')+'</button>'+ (equipped ? '<button class="lp-button-soft" data-home-action="edit" data-home-id="'+escapeHTML(house.id)+'" '+(busy ? 'disabled' : '')+'>调整位置</button>' : ''))+'</div></div></div></article>';
      }).join('');
      const position = draft?.find(entry => entry.id === selected);
      const editor = position ? '<section class="lp-placement"><div><p class="lp-eyebrow">洞天布置</p><h2>'+escapeHTML(snapshot.catalog.find(h => h.id === selected)?.name)+'</h2><p>轻调位置与朝向，为小屋留出通行空间。</p><p class="lp-coordinates">X '+position.x.toFixed(2)+' · Z '+position.z.toFixed(2)+' · '+position.rotation+'°</p></div><div class="lp-placement-controls"><div class="lp-direction-pad"><button data-home-action="north" aria-label="向北移动" '+(busy ? 'disabled' : '')+'>↑</button><button data-home-action="west" aria-label="向西移动" '+(busy ? 'disabled' : '')+'>←</button><button data-home-action="rotate" aria-label="旋转四十五度" '+(busy ? 'disabled' : '')+'>↻</button><button data-home-action="east" aria-label="向东移动" '+(busy ? 'disabled' : '')+'>→</button><button data-home-action="south" aria-label="向南移动" '+(busy ? 'disabled' : '')+'>↓</button></div><div class="lp-placement-save"><button data-home-action="save" '+(busy ? 'disabled' : '')+'>保存布置</button><button class="lp-button-soft" data-home-action="cancel" '+(busy ? 'disabled' : '')+'>取消</button></div></div></section>' : '';
      root.innerHTML = '<div class="lp-homes-shell"><header class="lp-homes-header"><button class="lp-button-soft" data-home-action="close">← 返回灵田</button><div><p class="lp-eyebrow">一处安眠 · 一份相伴</p><h1>灵宠居</h1></div><div class="lp-stone-wallet"><strong>'+Number(snapshot.spiritStones || 0).toLocaleString('zh-CN')+'</strong><span>灵石</span></div></header><div class="lp-homes-scroll"><div class="lp-home-intro"><div><h2>为小伙伴留一盏灯</h2><p>置办喜欢的小屋，安放在灵田中。灵宠困倦时，会沿着小径慢慢回家。</p></div><span>已安放 '+snapshot.equipped.length+' 座 · 共享小景上限 '+snapshot.capacity+'</span></div><div class="lp-home-message" role="status" '+(!message ? 'hidden' : '')+' data-error="'+error+'">'+escapeHTML(message)+'</div>'+editor+'<div class="lp-house-grid">'+controls+'</div><p class="lp-home-footnote">每款可收藏一座，占用原有小景位。灵宠居使用灵石置办，灵宠与宠粮使用悟玉。</p><button class="lp-refresh" data-home-action="refresh" '+(busy ? 'disabled' : '')+'>重新读取</button></div></div>';
      if (focus?.homeAction) root.querySelector('[data-home-action="'+focus.homeAction+'"]'+(focus.homeId ? '[data-home-id="'+focus.homeId+'"]' : ''))?.focus({preventScroll:true});
    }
    function cancelDraft() { draft = null; selected = ''; draftRevision = null; options.onLayoutPreview?.(null); }
    async function perform(work, success) {
      if (busy || destroyed) return;
      busy = true; error = false; message = '正在记录…'; render();
      try { const result = await work(); if (!result?.ok) { error = true; message = result?.message || '操作未完成，请重试。'; } else { cancelDraft(); message = success; snapshot = engine.getHomesSnapshot(); } }
      catch (caught) { error = true; message = caught?.message || '连接暂时中断。'; }
      finally { busy = false; render(); }
    }
    async function click(event) {
      const button = event.target.closest('[data-home-action]'); if (!button || button.disabled) return;
      const action = button.dataset.homeAction, id = button.dataset.homeId;
      if (action === 'close') { close(); return; }
      if (busy) return;
      if (action === 'refresh') return perform(() => engine.refreshHomes(),'已读取最新的灵宠居。');
      if (action === 'purchase') return perform(() => engine.purchaseHome(id),'已收藏这座灵宠居，可以安放在灵田中。');
      if (action === 'equip') return perform(() => engine.equipHome(id,!snapshot.equipped.includes(id)),snapshot.equipped.includes(id) ? '已收起灵宠居。' : '已安放灵宠居。');
      if (action === 'edit') { selected = id; draft = clone(snapshot.layout); draftRevision = snapshot.revision; message = ''; render(); options.onLayoutPreview?.(draft); return; }
      if (action === 'cancel') { cancelDraft(); message = ''; render(); return; }
      if (action === 'save' && draft) return perform(() => engine.saveHomeLayout(draft),'布置已保存。');
      const position = draft?.find(entry => entry.id === selected);
      if (!position) return;
      if (action === 'north') position.z -= .25;
      else if (action === 'south') position.z += .25;
      else if (action === 'west') position.x -= .25;
      else if (action === 'east') position.x += .25;
      else if (action === 'rotate') position.rotation = (position.rotation + 45) % 360;
      else return;
      options.onLayoutPreview?.(draft); render();
    }
    function keydown(event) {
      event.stopPropagation();
      if (event.key === 'Escape') { event.preventDefault(); if (draft) { cancelDraft(); render(); } else close(); }
      if (event.key !== 'Tab') return;
      const buttons = [...root.querySelectorAll('button:not(:disabled)')].filter(node => node.getClientRects().length);
      if (event.shiftKey && doc.activeElement === buttons[0]) { event.preventDefault(); buttons.at(-1)?.focus(); }
      else if (!event.shiftKey && doc.activeElement === buttons.at(-1)) { event.preventDefault(); buttons[0]?.focus(); }
    }
    async function open() {
      if (destroyed || opened) return;
      previousFocus = doc.activeElement; opened = true; root.hidden = false; doc.body.classList.add('lp-homes-open'); options.onOpen?.(); render(); root.querySelector('[data-home-action="close"]')?.focus();
      await perform(() => engine.refreshHomes(),'');
    }
    function close() { if (!opened) return; opened = false; root.hidden = true; cancelDraft(); doc.body.classList.remove('lp-homes-open'); options.onClose?.(); if (previousFocus?.isConnected && !previousFocus.closest('[inert]')) previousFocus.focus({preventScroll:true}); previousFocus = null; }
    const unsubscribe = engine.subscribeHomes(value => { if (draft && draftRevision !== value.revision) cancelDraft(); snapshot = value; render(); });
    root.addEventListener('click',click); root.addEventListener('keydown',keydown); render();
    return {open,close,isOpen:() => opened,element:root,destroy() { if (destroyed) return; close(); destroyed = true; unsubscribe(); root.removeEventListener('click',click); root.removeEventListener('keydown',keydown); root.remove(); }};
  }

  async function mount(options = {}) {
    if (!options.engine) throw new Error('请注入灵宠 engine。');
    const loaded = await global.SpiritPetsBundle.load({baseURL:options.baseURL});
    const engine = options.engine, doc = global.document, host = options.container || doc.body;
    const entries = doc.createElement('nav'); entries.className = 'lp-entries'; entries.setAttribute('aria-label','灵宠功能');
    entries.innerHTML = '<button type="button" data-lp-entry="pets"><span aria-hidden="true">✦</span>灵宠</button><button type="button" data-lp-entry="homes"><span aria-hidden="true">⌂</span>灵宠居</button>';
    (options.entryContainer || host).appendChild(entries);
    const inertStates = new Map(); let active = null, bridge = null, disposed = false;
    function panel(name) {
      active = name;
      if (name) for (const element of options.backgroundElements || []) { if (!inertStates.has(element)) inertStates.set(element,!!element.inert); element.inert = true; }
      else { for (const [element,value] of inertStates) element.inert = value; inertStates.clear(); }
      options.onPanelChange?.(name);
    }
    const homesUI = createHomesUI({engine,container:host,onOpen:() => { petUI.close(); panel('homes'); },onClose:() => panel(null),onLayoutPreview:value => { bridge?.previewLayout(value); options.onLayoutPreview?.(value); }});
    const petUI = global.SpiritPetUI.create({engine,container:host,title:options.petTitle || '灵宠',assetBase:loaded.assetBase,
      onFocus:options.onFocus,toast:options.toast,onChange:options.onPetsChange,
      onOpen:() => { homesUI.close(); panel('pets'); },onClose:() => panel(null)
    });
    async function click(event) {
      const entry = event.target.closest('[data-lp-entry]'); if (!entry) return;
      if (entry.dataset.lpEntry === 'homes') await homesUI.open(); else await petUI.open({returnLabel:options.returnLabel || '返回灵田'});
    }
    entries.addEventListener('click',click);
    const result = {
      engine,entries,petUI,homesUI,assetBase:loaded.assetBase,
      openPets:input => petUI.open({returnLabel:options.returnLabel || '返回灵田',...input}),
      openHomes:() => homesUI.open(),close() { petUI.close(); homesUI.close(); },getActivePanel:() => active,
      attachScene(sceneOptions) {
        bridge?.dispose();
        bridge = createSceneBridge({...sceneOptions,engine,assetBase:loaded.assetBase,onOpenPet:id => result.openPets({speciesId:id})});
        return bridge;
      },
      async refresh() { return Promise.all([engine.refreshPets(),engine.refreshHomes()]); },
      destroy() { if (disposed) return; disposed = true; bridge?.dispose(); bridge = null; petUI.destroy(); homesUI.destroy(); entries.removeEventListener('click',click); entries.remove(); panel(null); }
    };
    return result;
  }
  global.SpiritPetsHost = Object.freeze({version:158,createHttpEngine,createSceneBridge,mount,defaultLayoutRules});
})(typeof window !== 'undefined' ? window : globalThis);
