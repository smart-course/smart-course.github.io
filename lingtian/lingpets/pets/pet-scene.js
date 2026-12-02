/* v130: measured ground contact, soft body/sole shadows and shared natural gait. */
(function (global) {
  'use strict';
  const script = global.document?.currentScript;
  const base = script?.src ? new URL('./assets/', script.src).href : './pets/assets/';
  const FAMILY = Object.freeze({cloudfox:'fox',dragon:'dragon',moonhare:'phoenix',sproutdeer:'qilin',tiger:'tiger',deer:'deer',rabbit:'rabbit'});
  const SPECIES = new Set(Object.keys(FAMILY));
  const models = Object.fromEntries(Object.values(FAMILY).flatMap(family => [1,2,3,4].map(stage =>
    [family + '-' + stage, 'final-v120/models/field/' + family + '-' + stage + '.glb'])));
  for (const stage of [1,2,3,4]) models['rabbit-'+stage] = 'restored-rabbit-v121/models/rabbit-'+Math.min(3,stage)+'.glb';
  models['deer-1'] = 'restored-deer-v122/models/deer-1.glb';
  for (const stage of [3,4]) models['dragon-'+stage] = 'dragon-eyes-v142/models/dragon-3.glb';
  const fieldModels = {...models};
  const assetKey = (species, stage) => FAMILY[species] + '-' + Math.max(1, Math.min(4, stage));
  const MODEL_LIMIT = 8 * 1024 * 1024;

  const finite = (n, fallback = 0) => Number.isFinite(n) ? n : fallback;
  function disposeModel(root) {
    if (!root) return;
    global.SpiritPetMotion?.dispose(root);
    global.SpiritPetSurface?.dispose(root);
    global.SpiritPetDeerCoat?.dispose(root);
    global.SpiritPetRabbitMoonmark?.dispose(root);
    global.SpiritPetRabbitV121?.dispose(root);
    global.SpiritPetDeerV122?.dispose(root);
    const geometries = new Set(), materials = new Set(), textures = new Set(), images = new Set();
    const skeletons = new Set();
    root.traverse(node => { if (node.skeleton) skeletons.add(node.skeleton); if (node.geometry) geometries.add(node.geometry); for (const material of Array.isArray(node.material) ? node.material : node.material ? [node.material] : []) materials.add(material); });
    skeletons.forEach(skeleton => skeleton.dispose());
    materials.forEach(material => { for (const value of Object.values(material)) if (value?.isTexture) textures.add(value); });
    textures.forEach(texture => { if (texture.image?.close) images.add(texture.image); texture.dispose(); });
    images.forEach(image => image.close());
    geometries.forEach(item => item.dispose()); materials.forEach(item => item.dispose()); root.removeFromParent();
  }
  function abortModelLoad(signal) {
    if (!signal?.aborted) return;
    const error = new Error('灵宠加载已取消。'); error.name = 'AbortError'; throw error;
  }
  async function loadModel(key, assetBase = base, options = {}) {
    const signal = options?.signal;
    abortModelLoad(signal);
    const logical = /^([a-z]+)-([1-4])$/.exec(key);
    if (logical && FAMILY[logical[1]]) key = assetKey(logical[1], Number(logical[2]));
    if (!models[key] || !global.FocusGLTF?.GLTFLoader) throw new Error('灵宠模型加载器尚未准备好。');
    const restoredRabbit = key.startsWith('rabbit-');
    const restoredDeer = key === 'deer-1';
    const restoredAdapter = restoredRabbit ? global.SpiritPetRabbitV121 : restoredDeer ? global.SpiritPetDeerV122 : null;
    const entry = restoredRabbit || restoredDeer ? restoredAdapter?.getAssetSpec(key) : global.SpiritPetFinalAssets?.models?.[key];
    if (!entry || !(restoredRabbit || restoredDeer) && (entry.revision !== 120 || entry.nativeAnimations !== true)) throw new Error('灵宠资料尚未载入，请刷新页面后重试。');
    const filename = models[key];
    const controller = global.AbortController ? new global.AbortController() : null;
    let bytes, timedOut = false;
    const abort = () => controller?.abort();
    signal?.addEventListener?.('abort', abort, {once:true});
    const timeout = global.setTimeout(() => { timedOut = true; controller?.abort(); }, 30000);
    try {
      abortModelLoad(signal);
      const requestSignal = controller?.signal || signal;
      const response = await global.fetch(new URL(filename, new URL(assetBase, global.document?.baseURI || global.location?.href || 'http://localhost/')).href,
        {credentials:'same-origin', cache:'force-cache', ...(requestSignal ? {signal:requestSignal} : {})});
      abortModelLoad(signal);
      if (!response.ok || Number(response.headers.get('content-length')) > MODEL_LIMIT) throw new Error('灵宠模型暂未载入。');
      bytes = await response.arrayBuffer(); abortModelLoad(signal);
    } catch (error) {
      abortModelLoad(signal);
      if (timedOut) throw new Error('灵宠模型载入超时，请稍后重试。', {cause:error});
      throw error;
    } finally { global.clearTimeout(timeout); signal?.removeEventListener?.('abort', abort); }
    // A view can change while transport is pending. Avoid parsing an abandoned
    // file even when a custom/local transport does not honour AbortSignal.
    abortModelLoad(signal);
    if (bytes.byteLength < 24 || bytes.byteLength > MODEL_LIMIT) throw new Error('灵宠模型大小无效。');
    const view = new DataView(bytes);
    if (view.getUint32(0, true) !== 0x46546c67 || view.getUint32(4, true) !== 2 || view.getUint32(8, true) !== bytes.byteLength) throw new Error('灵宠模型文件不完整。');
    const length = view.getUint32(12, true);
    if (length + 20 > bytes.byteLength) throw new Error('灵宠模型目录无效。');
    const metadata = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 20, length)));
    if ([...(metadata.buffers || []), ...(metadata.images || [])].some(item => item.uri)) throw new Error('灵宠模型必须包含全部美术资源。');
    const gltf = await new Promise((resolve, reject) => new global.FocusGLTF.GLTFLoader().parse(bytes, '', resolve, reject));
    try {
      // GLTF image decoding cannot always be interrupted. Its completed model
      // still belongs to this request and must be released if selection changed.
      abortModelLoad(signal);
      gltf.scene.animations = gltf.animations || [];
      if (!metadata.skins?.length || !entry.animations?.every(name => gltf.scene.animations.some(clip => clip.name === name))) throw new Error('灵宠骨骼动作不完整，请刷新页面后重试。');
      if (restoredAdapter) {
        gltf.scene.userData[restoredRabbit ? 'petRestoredRabbit' : 'petRestoredDeer'] = {...entry, file:filename};
        gltf.scene.userData.petMotionSpec = metadata.asset?.extras?.petMotion || null;
        await restoredAdapter.prepareAppearance(gltf.scene, {THREE:global.THREE, assetBase, signal});
        abortModelLoad(signal);
        if(restoredRabbit||restoredDeer){
          const family=restoredRabbit?'rabbit':'deer',slot=restoredRabbit?'petRestoredRabbit':'petRestoredDeer';
          const portrait=global.SpiritPetLineagePalette?.portrait(family,entry.stage);
          if(portrait?.startsWith('pet-refinement-v148/'))gltf.scene.userData[slot]={...gltf.scene.userData[slot],
            originalPortraitUrl:entry.portraitUrl,portrait,portraitUrl:'pets/assets/'+portrait,
            portraitRevision:148,portraitManifest:'pet-refinement-v148/manifest.json',
            portraitReusedFrom:restoredRabbit&&entry.stage===4?'rabbit-3':null};
        }
        return gltf.scene;
      }
      // A few supplied baby files carry historical extras; adults carry none.
      // This explicit marker is the only motion/appearance routing authority.
      let finalEntry = {...entry, revision:120, file:filename};
      if (key === 'dragon-3' || key === 'dragon-4') {
        // v120 remains the animation contract. The source package is unchanged;
        // this derived asset retains the stage-two arms and adds fitted irises.
        const sourceEntry = global.SpiritPetFinalAssets.models['dragon-3'];
        const armsEntry = global.SpiritPetFinalAssets.models['dragon-2'];
        finalEntry = {...finalEntry, assetSet:'dragon-eyes-v142', model:'models/dragon-3.glb',
          modelUrl:'pets/assets/'+filename, portraitUrl:'pets/assets/dragon-eyes-v142/portraits/dragon-3.preview.png',
          reusedFrom:entry.stage === 4 ? 'models/dragon-3.glb' : null,
          portraitReusedFrom:entry.stage === 4 ? 'dragon-3' : null,
          sourceAssetSet:sourceEntry.assetSet, sourceKey:sourceEntry.key,
          sourceModel:sourceEntry.assetSet+'/'+sourceEntry.model, sourceSha256:sourceEntry.sha256, sourceBytes:sourceEntry.bytes,
          armsSourceKey:armsEntry.key, armsSourceSha256:armsEntry.sha256,
          derivedRevision:142, derivedManifest:'dragon-eyes-v142/manifest.json',
          derivedFromAssetSet:'dragon-arms-v141', derivedFromModel:'models/dragon-3.glb', armsRevision:141, eyesRevision:142,
          sourceStatus:'derived-arm-transplant-and-iris-repair', sourceEditableSource:entry.editableSource, editableSource:null};
        // New byte identity is recorded and verified in the derived manifest,
        // never inherited from the historical source metadata.
        delete finalEntry.sha256; delete finalEntry.bytes;
      }
      const portrait=global.SpiritPetLineagePalette?.portrait(entry.family,entry.stage);
      if(portrait?.startsWith('lineage-v144/'))finalEntry={...finalEntry,
        originalPortraitUrl:finalEntry.portraitUrl,portraitUrl:'pets/assets/'+portrait,
        portraitRevision:144,portraitManifest:'lineage-v144/manifest.json',
        portraitReusedFrom:entry.stage===4?entry.family+'-3':null};
      if(portrait?.startsWith('pet-refinement-v148/'))finalEntry={...finalEntry,
        originalPortraitUrl:finalEntry.portraitUrl,portraitUrl:'pets/assets/'+portrait,
        portraitRevision:148,portraitManifest:'pet-refinement-v148/manifest.json',
        portraitReusedFrom:entry.stage===4&&entry.family==='tiger'?'tiger-3':null};
      gltf.scene.userData.petFinal = finalEntry;
      gltf.scene.userData.petImport = null;
      gltf.scene.userData.petMotionSpec = {family:entry.family, stage:entry.stage, canonicalForward:'+Z', nativeFinal:true, rigRevision:120};
      gltf.scene.userData.petSleepTextureURL = '';
      gltf.scene.userData.petAppearance = {revision:120, family:entry.family, stage:entry.stage,
        method:finalEntry.derivedRevision === 142 ? 'preserved-originals-with-derived-arms-and-eyes' : 'final-package-original-materials',
        derivedRevision:finalEntry.derivedRevision || null, palette:'supplied-original-materials', nativeAnimations:true};
      return gltf.scene;
    } catch (error) {
      disposeModel(gltf.scene); throw error;
    }
  }
  // Final assets keep their manifest proportions; restored selections use
  // the v119 silhouette normalization, coat and closed-eye texture adapter.
  // Both selections share the v121 species gait and scene lifecycle.
  function prepareModel(model, options = {}) {
    const T = options.THREE || global.THREE, entry = model?.userData?.petFinal;
    const restoredAdapter = model?.userData?.petRestoredRabbit ? global.SpiritPetRabbitV121
      : model?.userData?.petRestoredDeer ? global.SpiritPetDeerV122 : null;
    if (!T || !model?.isObject3D || model.parent) throw new Error('灵宠模型须在独立状态下准备。');
    if ((!restoredAdapter && entry?.revision !== 120) || !global.SpiritPetMotion?.canAnimate(model)) throw new Error('灵宠动作模块尚未载入，请刷新页面后重试。');
    const presentationScale = model.userData.petRestoredDeer?.stage === 1 ? 1.50 : 1;
    const desired = Math.max(.1, Math.min(8, finite(options.desiredSize, 3))) * presentationScale;
    if (presentationScale !== 1) model.userData.petPresentationScale = presentationScale;
    if (restoredAdapter) restoredAdapter.preparePlacement(model, desired, {THREE:T});
    else {
      const referenceHeight = [0,.58,.94,1,1][entry.stage];
      const unit = desired / referenceHeight, scale = entry.displayScale * unit;
      model.scale.setScalar(scale); model.position.set(0, entry.modelOffsetY * scale, 0);
      model.userData.petFinalPlacement = {revision:120, unit, displayScale:entry.displayScale, modelOffsetY:entry.modelOffsetY};
    }
    model.traverse(node => {
      if (!node.isMesh) return;
      node.castShadow = false; node.receiveShadow = true;
      node.userData.softwareSmooth = true;
      // Edge-offset clips close fine white-fur seams in the rabbit's Canvas view.
      if(model.userData.petRestoredRabbit)node.userData.softwareSolid = true;
      node.userData.softwareTexture = (Array.isArray(node.material) ? node.material : [node.material]).some(material => !!material?.map);
    });
    global.SpiritPetDeerCoat?.apply(model,{THREE:T,software:options.software});
    global.SpiritPetSurface?.apply(model,{THREE:T,software:options.software});
    const motion = global.SpiritPetMotion.create(model, {THREE:T, software:options.software, invalidate:options.invalidate,
      groundHeightAt:options.groundHeightAt, blinkSeed:options.blinkSeed, blinkRandom:options.blinkRandom,
      lifeSeed:options.lifeSeed, lifeRandom:options.lifeRandom});
    if (!motion) throw new Error('灵宠骨骼动作无法初始化。');
    global.SpiritPetRabbitMoonmark?.apply(model,{THREE:T,software:options.software});
    model.updateMatrixWorld(true);
    const size = new T.Box3().setFromObject(model, true).getSize(new T.Vector3());
    let sleepFootprint = Math.max(size.x, size.z);
    motion.update({mode:'Sleep', delta:0, reducedMotion:true}); model.updateMatrixWorld(true);
    const sleepingSize = new T.Box3().setFromObject(model, true).getSize(new T.Vector3());
    sleepFootprint = Math.max(sleepFootprint, sleepingSize.x, sleepingSize.z) * 1.025;
    motion.update({mode:'Idle', delta:0, reducedMotion:true}); model.updateMatrixWorld(true);
    let disposed = false;
    return {model, height:size.y, size, sleepFootprint, yaw:0, motion,
      updateMotion() {},
      dispose() { if (disposed) return; disposed = true; disposeModel(model); }
    };
  }

  // Project onto the same surface used by the feet. This is a sibling of the
  // animated pet, so a changing shadow cannot invalidate its Canvas pose cache.
  function createGroundContact(options) {
    const T=options.THREE||global.THREE,parent=options.parent,petRoot=options.petRoot;
    const doc=options.document||global.document,group=new T.Group();
    group.name='spirit-pet-ground-contact';group.visible=false;parent.add(group);
    const canvas=doc?.createElement?.('canvas');let texture=null;
    if(canvas){
      canvas.width=canvas.height=96;const context=canvas.getContext?.('2d');
      if(context){
        const gradient=context.createRadialGradient(48,48,0,48,48,48);
        gradient.addColorStop(0,'rgba(45,53,35,.94)');gradient.addColorStop(.23,'rgba(45,53,35,.76)');
        gradient.addColorStop(.52,'rgba(45,53,35,.35)');gradient.addColorStop(.78,'rgba(45,53,35,.08)');gradient.addColorStop(1,'rgba(45,53,35,0)');
        context.fillStyle=gradient;context.fillRect(0,0,96,96);texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
      }
    }
    const patches=[],point=new T.Vector3(),bodyPoint=new T.Vector3(),scaleVector=new T.Vector3(),coreOffset=new T.Vector3();
    let model=null,motion=null,body=null,height=1,family='fox',flying=false,baseBodyHeight=0,coreX=.4,coreZ=.5,disposed=false;
    const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
    const surface=(x,z)=>finite(options.groundHeightAt?.(x,z),.18);
    function makePatch(segments){
      const geometry=new T.PlaneGeometry(2,2,segments,segments).rotateX(-Math.PI/2);
      const base=geometry.attributes.position.array.slice(),material=new T.MeshBasicMaterial({map:texture,color:texture?0xffffff:0x2d3523,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
      const mesh=new T.Mesh(geometry,material);mesh.name=patches.length?'pet-sole-contact':'pet-body-contact';
      mesh.castShadow=false;mesh.receiveShadow=false;mesh.userData.softwareTexture=!!texture;mesh.renderOrder=1;
      // The showroom has explicitly layered platform geometry; the garden uses
      // real depth for both bridges and furniture instead of a blanket overlay.
      if(Number.isFinite(options.softwareLayer))mesh.userData.softwareLayer=options.softwareLayer;
      group.add(mesh);const patch={mesh,geometry,base,material,last:null};patches.push(patch);return patch;
    }
    makePatch(4);for(let i=0;i<4;i++)makePatch(1);
    function project(patch,x,z,rx,rz,yaw,opacity){
      const visible=opacity>.004;patch.mesh.visible=visible;patch.material.opacity=opacity;if(!visible)return;
      const signature=[x,z,rx,rz,yaw,surface(x,z)];
      if(patch.last&&signature.every((v,i)=>Math.abs(v-patch.last[i])<.000025))return;
      patch.last=signature;const y=signature[5],c=Math.cos(yaw),s=Math.sin(yaw),attribute=patch.geometry.attributes.position;
      patch.mesh.position.set(x,y,z);
      for(let i=0;i<attribute.count;i++){
        const px=patch.base[i*3]*rx,pz=patch.base[i*3+2]*rz,dx=px*c+pz*s,dz=-px*s+pz*c;
        // A few millimetres prevent z fighting without making a hovering disk.
        attribute.setXYZ(i,dx,surface(x+dx,z+dz)-y+.003,dz);
      }
      attribute.needsUpdate=true;patch.geometry.computeBoundingSphere();
    }
    function setModel(value,prepared,kind,presentationScale=1){
      model=value;motion=prepared?.motion;family=kind||'fox';height=Math.max(.1,prepared?.height||1);
      flying=!!(model&&Number(model.userData.petFinal?.stage)>1&&['dragon','phoenix'].includes(family));
      body=null;model?.traverse(node=>{if(node.isBone&&/^(body|hips)$/i.test(node.name))body=node;});
      group.visible=false;patches.forEach(p=>{p.last=null;});if(!model)return;
      petRoot.updateWorldMatrix(true,true);parent.updateWorldMatrix(true,false);
      const contacts=motion?.getGroundContacts?.(),feet=contacts?.feet||[];
      let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
      const initialScale=Math.max(.001,finite(presentationScale,1));
      for(const foot of feet){point.set(foot.x,foot.y,foot.z);petRoot.worldToLocal(point).multiplyScalar(1/initialScale);minX=Math.min(minX,point.x);maxX=Math.max(maxX,point.x);minZ=Math.min(minZ,point.z);maxZ=Math.max(maxZ,point.z);}
      if(feet.length){coreOffset.set((minX+maxX)*.5,0,(minZ+maxZ)*.5);coreX=Math.max(height*.16,(maxX-minX)*.58+height*.105);coreZ=Math.max(height*.19,(maxZ-minZ)*.58+height*.12);}
      else{coreOffset.set(0,0,0);coreX=Math.max(height*.22,Math.min(height*.62,(prepared?.size?.x||height)*.35));coreZ=Math.max(height*.27,Math.min(height*.9,(prepared?.size?.z||height)*.4));}
      (body||model).getWorldPosition(bodyPoint);parent.worldToLocal(bodyPoint);baseBodyHeight=(bodyPoint.y-surface(bodyPoint.x,bodyPoint.z))/initialScale;
    }
    function update(input={}){
      if(disposed)return;group.visible=!!model&&input.visible!==false;if(!group.visible)return;
      petRoot.updateWorldMatrix(true,true);parent.updateWorldMatrix(true,false);
      petRoot.getWorldScale(scaleVector);const scale=Math.max(.001,Math.abs(finite(input.scale,scaleVector.x))),h=height*scale;
      const contacts=motion?.getGroundContacts?.(),feet=contacts?.feet||[];flying=contacts?.flying??flying;
      (body||model).getWorldPosition(bodyPoint);parent.worldToLocal(bodyPoint);
      point.copy(coreOffset).multiplyScalar(scale);petRoot.localToWorld(point);parent.worldToLocal(point);
      // Follow the torso gently; feet keep their own small contact patches.
      const cx=flying?bodyPoint.x:point.x*.7+bodyPoint.x*.3,cz=flying?bodyPoint.z:point.z*.7+bodyPoint.z*.3;
      let lift=feet.length?Infinity:Math.max(0,finite(contacts?.flightHeight),bodyPoint.y-surface(cx,cz)-baseBodyHeight*scale);
      for(const foot of feet){point.set(foot.x,foot.y,foot.z);parent.worldToLocal(point);lift=Math.min(lift,Math.max(0,point.y-surface(point.x,point.z)));}
      if(!Number.isFinite(lift))lift=0;
      const spread=1+clamp(lift/Math.max(.1,h)*1.9,0,.75),opacity=(flying?.16:.23)*Math.exp(-lift/Math.max(.09,h*.45));
      project(patches[0],cx,cz,coreX*scale*spread,coreZ*scale*spread,petRoot.rotation.y,opacity);
      for(let i=0;i<4;i++){
        const foot=feet[i],patch=patches[i+1];if(!foot||flying){patch.mesh.visible=false;continue;}
        point.set(foot.x,foot.y,foot.z);parent.worldToLocal(point);const gap=Math.max(0,point.y-surface(point.x,point.z));
        const radius=clamp(finite(foot.radius,h*.045)*1.65,h*.027,h*.16),fade=Math.exp(-gap/Math.max(.018,h*.038));
        project(patch,point.x,point.z,radius*(1+gap/h),radius*1.12*(1+gap/h),petRoot.rotation.y,.31*fade);
      }
    }
    function dispose(){if(disposed)return;disposed=true;group.removeFromParent();for(const p of patches){p.geometry.dispose();p.material.dispose();}texture?.dispose();model=motion=body=null;}
    return{setModel,update,dispose,setVisible(value){group.visible=!!value&&!!model;},getStatus(){return{revision:130,visible:group.visible,feet:patches.slice(1).filter(p=>p.mesh.visible).length,soft:!!texture};}};
  }

  function create(options) {
    const T = options.THREE || global.THREE, parent = options.parent, camera = options.camera, container = options.container;
    if (!T || !parent || !camera || !container) throw new Error('灵宠需要现有灵田的场景、镜头与容器。');
    const doc = container.ownerDocument || global.document;
    // Optional presentation-only placement is used by the seven-pet garden
    // preview. Account snapshots never supply coordinates or movement rules.
    const validPoint = point => point && Number.isFinite(point.x) && Number.isFinite(point.z) && Math.hypot(point.x,point.z) <= 12.1;
    const spawn = validPoint(options.spawnPosition) ? {x:options.spawnPosition.x,y:finite(options.spawnPosition.y,.18),z:options.spawnPosition.z} : {x:7.3,y:.18,z:6.85};
    const hasSpawnYaw = Number.isFinite(options.spawnYaw), spawnYaw = finite(options.spawnYaw);
    const exhibition = options.exhibition === true || options.exhibition?.enabled === true;
    const exhibitionRadius = Math.max(.6, Math.min(1.4, finite(options.exhibition?.radius, 1.15)));
    const group = new T.Group(); group.name = 'spirit-garden-companion'; group.position.set(spawn.x, spawn.y, spawn.z); group.rotation.y=spawnYaw; group.visible = false; parent.add(group);
    group.userData.spiritPetInstance = true; group.userData.softwarePoseRevision = 0;
    const modelHolder = new T.Group(); group.add(modelHolder);
    const shadow = createGroundContact({THREE:T,parent,petRoot:group,document:doc,groundHeightAt:contactSurface});

    const label = doc.createElement('div'); label.className = 'spirit-pet-label'; label.hidden = true;
    const touch = doc.createElement('button'); touch.type = 'button'; touch.className = 'spirit-pet-touch';
    const moodNode = doc.createElement('span'); moodNode.className = 'spirit-pet-mood pet-pixel-bubble'; moodNode.setAttribute('aria-hidden', 'true');
    moodNode.dataset.reducedMotion = String(!!options.reducedMotion);
    const nameNode = doc.createElement('strong'), stateNode = doc.createElement('small'); nameNode.hidden=true;stateNode.hidden=true;touch.append(moodNode, nameNode, stateNode);
    // Keep one expression above the pet. Care stays in the existing pet-home
    // toolbar; its former paw button looked like a second simultaneous mood.
    label.append(touch); container.appendChild(label);
    let pet = null, model = null, modelKey = '', status = 'empty', disposed = false, generation = 0, visible = true, loadController = null;
    let physicalKey = '', family = 'fox', visualStage = 1, modelHeight = 1.2, signature = '', receivedAt = 0, lastTime = null, nextWalkAt = 0, localMood = '', localUntil = 0, napUntil = 0;
    let target = null, roamPath = [], walked = 0, routeIndex = 0, rng = Number.isSafeInteger(options.randomSeed) ? options.randomSeed >>> 0 : 72021, obstacles = [], pointerHeld=false,focusHeld=false;
    let navigation = null, layoutKey = '', home = null, homePhase = 'awake', homePath = [], homePathIndex = 0;
    let pathFrom = null, homeScale = 1, nextHomeRetryAt = 0, homeChanged = false, restState = null, restRequested = false, localWakeUntil = 0, contactHeight = .18;
    let focused = false, localAt = 0, idleSince = Date.now(), touchCount = 0, lastTouchAt = 0, resolvedEmotion = null;
    const labelAnchor=new T.Vector3(),labelBody=new T.Vector3();let labelHover=0;
    let personality = null, activity = null, modelYaw = 0, currentHabit = '', roamMoving = false, preparedModel = null, movementMotion = null, steeringSpeed = 0, ascensionFx = null;
    let lastFxClipSerial = -1;
    let poseInterval = 0, poseWait = 0, poseElapsed = 0, poseAdvance = 0, poseDistance = 0, poseSignature = '', poseSamples = 0;
    let turnVelocity=0,turnStep=0,turnIntent=0,steeringGait='Walk',groundTurn=null,lastHalfTurnSign=0;
    let dragonWatch=null,dragonWatchAnchor=null,dragonWatchCount=0,dragonDecisions=0,dragonLastAngle=0,habitEvent=null;
    let exhibitionStartedAt=0,exhibitionSide=0,exhibitionRunning=false;
    let timing={rawElapsed:0,frameElapsed:0,simulatedElapsed:0,droppedElapsed:0,substeps:0,clampedFrames:0,totalDroppedElapsed:0};
    // The central north/south strip is a stream. Cross it only on the bridge;
    // walking along the water or through cultivated tiles would break the scene.
    const customRoute = Array.isArray(options.roamRoute) && options.roamRoute.length >= 2 && options.roamRoute.length <= 16 && options.roamRoute.every(validPoint) ? options.roamRoute.map(point=>({x:point.x,z:point.z})) : null;
    const points=customRoute||[{x:-7.3,z:-7.3},{x:-7.3,z:1.28},{x:-7.3,z:7.3},{x:1.28,z:1.28},{x:7.3,z:-7.3},{x:7.3,z:1.28},{x:7.3,z:7.3}];
    const edges=customRoute?points.map((_point,index)=>[...new Set([(index+points.length-1)%points.length,(index+1)%points.length])]):[[1],[0,2,3],[1],[1,5],[5],[3,4,6],[5]];
    // A comparison placement is deliberately only 24 cm long. Its two ends
    // are display limits, not a command to turn an animal through 180 degrees
    // every time it reaches one. Ordinary decisions remain in a small forward
    // cone; a pet with no room ahead rests and performs its normal habits.
    const compactRoute=!!customRoute&&customRoute.every(a=>customRoute.every(b=>Math.hypot(a.x-b.x,a.z-b.z)<.65));
    const ordinaryTurnLimit=25*Math.PI/180;
    const random = () => { rng = (rng * 1664525 + 1013904223) >>> 0; return rng / 4294967296; };
    const invalidate = () => options.invalidate?.();
    const exhibiting = () => exhibition && !!pet && pet.preview !== true;
    function fieldSize(){return[0,1.30,1.68,2.02,2.35][pet?.stage||1]*(pet?.stage>=2&&['fox','dragon','phoenix','qilin','tiger'].includes(family)?1.10:1);}
    function clearAscensionFX() { ascensionFx?.dispose(); ascensionFx = null; lastFxClipSerial = -1; }
    function prepareAscensionFX() {
      clearAscensionFX();
      if (pet?.stage !== 4 || !model) return;
      let world = parent;
      while (world.parent) world = world.parent;
      group.updateWorldMatrix(true, true);
      ascensionFx = global.SpiritPetRestoredFX?.create({
        THREE:T, scene:world, petRoot:group, model, camera, family, size:fieldSize(), height:modelHeight, viewportHeight:container.clientHeight,
        software:options.software, reducedMotion:options.reducedMotion,
        quality:options.fxQuality || (options.software ? 'low' : 'medium'),
        seed:(Number.isSafeInteger(options.randomSeed) ? options.randomSeed : 72021) + Object.values(FAMILY).indexOf(family) * 101,
        groundHeightAt:contactSurface
      }) || null;
      ascensionFx?.setViewport?.(container.clientHeight);
      ascensionFx?.updateFromMotion(0, {stage:pet.stage, visible, scale:homeScale, reducedMotion:options.reducedMotion});
    }
    function currentEmotion(now) {
      // Use the existing one-bubble artwork. A sleepy traveller must finish
      // walking through the door before adopting the sleeping pose.
      const restingKey = homePhase === 'sleeping' ? 'sleeping' : homePhase === 'returning' ? 'drowsy' : null;
      if (restingKey && global.SpiritPetEmotions) return global.SpiritPetEmotions.states[restingKey];
      const presentedPet = homePhase === 'leaving' ? { ...pet, resting: false, mood: 'idle' } : pet;
      if (global.SpiritPetEmotions) {
        const resolve = global.SpiritPetPersonality?.resolveEmotion || global.SpiritPetEmotions.resolve;
        return resolve(presentedPet, { now, feedback: napUntil > now ? 'sleeping' : localMood,
          feedbackAt: napUntil > now ? now : localAt, feedbackUntil: Math.max(napUntil, localUntil), touchCount,
          walking: !!target && !activity?.pause, focused, idleTime: now - idleSince,activity });
      }
      const key = pet?.resting || pet?.mood === 'sleeping' || napUntil > now ? 'sleeping' : localUntil > now ? localMood : finite(pet?.satiety, 70) < 25 ? 'hungry' : target ? 'walking' : 'content';
      return { key, glyph: { sleeping: 'zzZ', eating: '🍃', foraging: '🍃', happy: '♥', playing: '♪', hungry: '🍚', walking: '♫', content: '✦' }[key] || '✦', label: { sleeping: '正在小憩', eating: '吃得香香', foraging: '偷偷加餐啦', happy: '好喜欢你', playing: '开心玩耍', hungry: '想吃点心', walking: '田间散步', content: '悠闲相伴' }[key] || '悠闲相伴', color: '#d87d7a' };
    }
    function feedback(kind = 'pet') {
      if (!pet || disposed) return;
      const now = Date.now();
      if (kind === 'pet' || kind === 'heart') { touchCount = now - lastTouchAt < 7000 ? touchCount + 1 : 1; lastTouchAt = now; }
      else { touchCount = 0; lastTouchAt = 0; }
      const react = global.SpiritPetPersonality?.reaction || global.SpiritPetEmotions?.reaction;
      const reaction = react?.(kind, pet, { now, touchCount });
      localMood = reaction?.key || (kind === 'forage' ? 'foraging' : kind === 'feed' ? 'eating' : kind === 'play' ? 'playing' : kind === 'rest' ? 'sleeping' : 'happy');
      localAt = now; localUntil = reaction?.until || now + (kind === 'play' ? 6000 : 3500); napUntil = 0; idleSince = now;
      if (['pet','heart','wake','play','feed','forage','evolve'].includes(kind)) localWakeUntil = now + 6000;
      if (pet.resting || pet.mood === 'sleeping') { invalidate(); return; }
      // The symbol animates inside its own bubble; repeated touches must not
      // stack extra hearts or duplicate expression layers above the character.
      invalidate();
    }
    function interact() {
      if (!pet || disposed) return;
      if (status === 'error') { modelKey = ''; setPet(pet); return; }
      feedback('pet'); options.onInteract?.(pet.id, 'pet');
    }
    touch.addEventListener('click', event => { event.stopPropagation(); interact(); });
    label.addEventListener('pointerdown', event => event.stopPropagation());
    label.addEventListener('pointerenter',()=>{pointerHeld=true;});
    label.addEventListener('pointerleave',()=>{pointerHeld=false;});
    label.addEventListener('focusin',()=>{focusHeld=true;});
    label.addEventListener('focusout',event=>{if(!label.contains?.(event.relatedTarget))focusHeld=false;});
    function blocked(x, z) {
      if (navigation) return !navigation.isWalkable({x,z});
      return Math.hypot(x, z) > 11.1 || obstacles.some(o => {
        const dx = x - o.x, dz = z - o.z, a = -o.rotation * Math.PI / 180;
        return Math.abs(dx * Math.cos(a) - dz * Math.sin(a)) < o.width * .5 + .45 && Math.abs(dx * Math.sin(a) + dz * Math.cos(a)) < o.depth * .5 + .45;
      });
    }
    function clearPath(a, b, travelHome = false) {
      if(exhibiting()&&!travelHome&&homePhase==='awake'){
        if(Math.hypot(a.x-spawn.x,a.z-spawn.z)>exhibitionRadius+.00001||Math.hypot(b.x-spawn.x,b.z-spawn.z)>exhibitionRadius+.00001)return false;
        // A little additional body clearance protects the larger fawn's feet
        // near crop edges and buildings, beyond the original navigation disk.
        if(navigation)for(const [dx,dz]of [[.22,0],[-.22,0],[0,.22],[0,-.22]]){
          if(!navigation.clearPath({x:a.x+dx,z:a.z+dz},{x:b.x+dx,z:b.z+dz}))return false;
        }
      }
      if (navigation) return navigation.clearPath(a,b,travelHome&&home?{home}:undefined);
      const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / .3);
      for (let n = 1; n <= steps; n++) if (blocked(a.x + (b.x - a.x) * n / steps, a.z + (b.z - a.z) * n / steps)) return false;
      return true;
    }
    function exhibitionCircles(at,yaw,firstOnly=false){
      const circles=[];
      for(const radius of [.46,.34,.26,.20])for(const side of [-1,1]){
        const center={x:at.x+side*Math.cos(yaw)*radius,z:at.z-side*Math.sin(yaw)*radius};
        let previous=at,safe=true;
        // Reserving the complete forward circle means a stroll never strands
        // its pet against an endpoint which would require a planted reversal.
        for(let i=1;i<=32;i++){
          const angle=yaw+side*Math.PI*2*i/32;
          const point={x:center.x-side*Math.cos(angle)*radius,z:center.z+side*Math.sin(angle)*radius};
          if(!clearPath(previous,point)){safe=false;break;}previous=point;
        }
        if(safe){circles.push({center,radius,side});if(firstOnly)return circles;}
      }
      return circles;
    }
    function chooseExhibitionTarget(now,running=false){
      const at={x:group.position.x,z:group.position.z},yaw=group.rotation.y;
      const lengths=[exhibitionRadius*(.72+random()*.28),exhibitionRadius*.56,exhibitionRadius*.36];
      let straight=null;
      for(const length of lengths){
        const point={x:at.x+Math.sin(yaw)*length,z:at.z+Math.cos(yaw)*length};
        if(clearPath(at,point)&&exhibitionCircles(point,yaw,true).length){straight={point,distance:length};break;}
      }
      const circles=exhibitionCircles(at,yaw);
      if(straight&&(running||!circles.length||random()<.68)){
        target=straight.point;groundTurn={key:[target.x,target.z,homePhase].join(':'),yaw,arc:null,done:true,blocked:false,lead:0};
        exhibitionRunning=running;roamPath=[];turnVelocity=0;routeIndex++;invalidate();return straight.distance;
      }
      if(!running&&circles.length){
        circles.sort((a,b)=>(b.radius+(b.side===exhibitionSide ? .08 : 0))-(a.radius+(a.side===exhibitionSide ? .08 : 0)));
        const circle=circles[Math.floor(random()*Math.min(3,circles.length))],sweep=circle.side*(.35+random()*.55),endYaw=yaw+sweep;
        target={x:circle.center.x-circle.side*Math.cos(endYaw)*circle.radius,z:circle.center.z+circle.side*Math.sin(endYaw)*circle.radius};
        groundTurn={key:[target.x,target.z,homePhase].join(':'),yaw:endYaw,arc:circle,done:false,blocked:false,lead:.16+random()*.16};
        exhibitionSide=circle.side;exhibitionRunning=false;roamPath=[];turnVelocity=0;routeIndex++;invalidate();return circle.radius*Math.abs(sweep);
      }
      target=null;roamPath=[];groundTurn=null;exhibitionRunning=false;nextWalkAt=now+500+random()*650;return 0;
    }
    function chooseTarget(now) {
      if(exhibiting()){chooseExhibitionTarget(now,routeIndex>0&&random()<.18);return;}
      const nearest = [...points].sort((a, b) => Math.hypot(a.x - group.position.x, a.z - group.position.z) - Math.hypot(b.x - group.position.x, b.z - group.position.z))[0];
      const candidates=[nearest,...edges[points.indexOf(nearest)].map(i=>points[i])];
      const choices=candidates.filter(point=>{
        const distance=Math.hypot(point.x-group.position.x,point.z-group.position.z);
        if(distance<.035||!clearPath(group.position,point))return false;
        const angle=Math.abs(angleGap(Math.atan2(point.x-group.position.x,point.z-group.position.z)-group.rotation.y));
        return angle<=(compactRoute?.12:ordinaryTurnLimit);
      });
      roamPath=[];groundTurn=null;turnVelocity=0;
      if(!choices.length){target=null;nextWalkAt=now+9000+random()*9000;return;}
      const point=choices[Math.floor(random()*choices.length)];
      target={x:point.x,z:point.z};
      routeIndex++;invalidate();
    }
    function finishHabit(now,phase='cancelled') {
      if(!habitEvent)return;
      if(habitEvent.run&&!['ended','cancelled'].includes(habitEvent.phase)){
        if(habitEvent.phase==='travel'){target=null;roamPath=[];groundTurn=null;steeringSpeed=0;turnVelocity=0;steeringGait='Walk';}
        nextWalkAt=Math.max(nextWalkAt,now+1000);
      }
      habitEvent.phase=phase;
    }
    function startHabitTravel(now) {
      if(exhibiting()){
        const distance=chooseExhibitionTarget(now,true);
        if(!distance){finishHabit(now);nextWalkAt=Math.max(nextWalkAt,now+500);activity=null;return;}
        habitEvent.phase='travel';habitEvent.target={...target};habitEvent.plannedDistance=distance;habitEvent.short=distance<.30;
        nextWalkAt=now;return;
      }
      // One short trip per event. Keep the original route's footprint and prefer
      // a segment already ahead, rather than inventing a dash across the crops.
      const candidates=[target,...points].filter(Boolean).map(point=>{
        const dx=point.x-group.position.x,dz=point.z-group.position.z,distance=Math.hypot(dx,dz);
        return{point,distance,angle:Math.abs(angleGap(Math.atan2(dx,dz)-group.rotation.y))};
      }).filter(candidate=>candidate.distance>.035&&candidate.angle<=(compactRoute?.12:ordinaryTurnLimit)&&clearPath(group.position,candidate.point))
        .sort((a,b)=>a.angle-b.angle||b.distance-a.distance);
      target=null;roamPath=[];groundTurn=null;dragonWatch=null;steeringSpeed=0;turnVelocity=0;steeringGait='Walk';
      const seconds=Math.max(0,(habitEvent.endAt-now)/1000),tempo=personality?.idleTempo||1;
      const angularRate=Math.max(.38,Math.min(.54,.46+(tempo-1)*.12));
      const acceleration=.70;
      const turnTime=angle=>angle<.015?.08:(angle<angularRate*angularRate/acceleration?2*Math.sqrt(angle/acceleration):angle/angularRate+angularRate/acceleration)+(angle>.35?.18:0)+.18;
      const chosen=candidates.find(candidate=>seconds-turnTime(candidate.angle)>.55);
      if(!chosen){finishHabit(now);nextWalkAt=Math.max(nextWalkAt,habitEvent.endAt+700);activity=null;return;}
      const available=seconds-turnTime(chosen.angle);
      const request=personality?.runSpeed||1.65,cruise=preparedModel?.motion?.locomotion(request,true,homeScale,false);
      const cap=habitEvent.key==='hop'?1.65:2.5;
      let distance=Math.min(chosen.distance,cap,(cruise?.speed||request)*Math.min(2.3,available*.70));
      habitEvent.short=distance<.65+pet.stage*.075;
      if(habitEvent.short){
        const walk=preparedModel?.motion?.locomotion(personality?.walkSpeed||.84,false,homeScale,true);
        distance=Math.min(distance,(walk?.speed||.5)*available*.72);
      }
      if(distance<.035){finishHabit(now);nextWalkAt=Math.max(nextWalkAt,habitEvent.endAt+700);activity=null;return;}
      const fraction=distance/chosen.distance;
      target={x:group.position.x+(chosen.point.x-group.position.x)*fraction,z:group.position.z+(chosen.point.z-group.position.z)*fraction};
      habitEvent.phase='travel';habitEvent.target={...target};habitEvent.plannedDistance=distance;
      nextWalkAt=now;invalidate();
    }
    function syncHabit(now,allowed) {
      const eventId=activity?.eventId;
      if(!eventId||!activity?.habit){
        if(habitEvent&&!['ended','cancelled'].includes(habitEvent.phase))finishHabit(now,allowed?'ended':'cancelled');
        return;
      }
      if(habitEvent?.id!==eventId){
        finishHabit(now,'ended');
        habitEvent={id:eventId,key:activity.habit,run:!!activity.run,phase:'pending',startAt:activity.eventStartAt,endAt:activity.eventEndAt,distance:0,short:false};
      }
      if(!allowed)finishHabit(now,'cancelled');
      if(['cancelled','ended'].includes(habitEvent.phase)){activity=null;return;}
      if(habitEvent.phase==='pending'){
        if(habitEvent.run)startHabitTravel(now);
        else{habitEvent.phase='static';dragonWatch=null;}
      }
    }
    function dragonPause() { return 9000+random()*9000; }
    function chooseDragonAction(now) {
      // Observation belongs to the articulated neck and body. Root yaw is
      // reserved for real travel, so a series of idle looks cannot add up to a
      // hidden full-body turn before the next short stroll.
      if(dragonWatchCount===0||dragonWatchCount<3&&random()<.72){
        if(dragonWatchAnchor===null)dragonWatchAnchor=group.rotation.y;
        const delta=(.12+random()*.24)*(random()<.5?-1:1);
        dragonWatch={delta,elapsed:0,duration:3.2+random()*1.6};dragonWatchCount++;dragonDecisions++;dragonLastAngle=delta;
        turnVelocity=0;steeringSpeed=0;groundTurn=null;invalidate();return;
      }
      dragonWatchCount=0;dragonWatch=null;dragonDecisions++;chooseTarget(now);
      if(!target)nextWalkAt=now+dragonPause();
    }
    function updateDragonWatch(now,dt) {
      if(!dragonWatch)return;
      dragonWatch.elapsed=Math.min(dragonWatch.duration,dragonWatch.elapsed+dt);
      const p=dragonWatch.elapsed/dragonWatch.duration;
      turnIntent=dragonWatch.delta/.36*Math.sin(Math.PI*p)**2;
      turnVelocity=0;
      if(p===1){dragonWatch=null;turnIntent=0;nextWalkAt=now+dragonPause();}
    }
    function setObstacles(layout = [], homes = []) {
      const rules = options.layoutRules || global.SpiritGame?.DECOR_LAYOUT_RULES;
      const nextKey = JSON.stringify([layout, homes, rules || null]);
      if (nextKey === layoutKey) return;
      layoutKey = nextKey;
      const sizes = rules?.footprints || {};
      obstacles = layout.filter(item => sizes[item.id]).map(item => ({ id:item.id, x: finite(item.x), z: finite(item.z), rotation: finite(item.rotation), ...sizes[item.id] }));
      const navigationFactory = options.navigationFactory || global.SpiritPetHomeNavigation?.create;
      navigation = typeof navigationFactory === 'function' ? navigationFactory({layout,homes,rules}) || null : null;
      homeChanged = true; nextHomeRetryAt = 0;groundTurn=null;
      if(habitEvent?.run&&habitEvent.phase==='travel')finishHabit(Date.now());
      if (target && !clearPath(group.position, target)) { target = null;roamPath=[]; nextWalkAt = Date.now() + 1000; }
    }
    function resetHome() {
      home=null;homePhase='awake';homePath=[];homePathIndex=0;pathFrom=null;roamPath=[];
      homeScale=1;restState=null;restRequested=false;nextHomeRetryAt=0;localWakeUntil=0;steeringSpeed=0;turnVelocity=0;turnStep=0;turnIntent=0;steeringGait='Walk';groundTurn=null;lastHalfTurnSign=0;
      dragonWatch=null;dragonWatchAnchor=null;dragonWatchCount=0;dragonDecisions=0;dragonLastAngle=0;habitEvent=null;
      exhibitionStartedAt=0;exhibitionRunning=false;exhibitionSide=0;
    }
    function takePath(plan, phase) {
      finishHabit(Date.now());
      home=plan.home||home;homePhase=phase;homePath=plan.points;homePathIndex=0;
      pathFrom={x:group.position.x,y:group.position.y,z:group.position.z};target=null;roamPath=[];steeringSpeed=0;groundTurn=null;dragonWatch=null;
    }
    function sameHome(a,b){return !!a&&!!b&&a.id===b.id&&Math.hypot(a.bed.x-b.bed.x,a.bed.z-b.bed.z)<.001&&Math.hypot(a.approach.x-b.approach.x,a.approach.z-b.approach.z)<.001;}
    const angleGap=angle=>Math.atan2(Math.sin(angle),Math.cos(angle));
    function shortestTurn(angle) {
      const delta=angleGap(angle-group.rotation.y);
      // Exactly opposite headings have two equally short answers. Alternate
      // those ties across reversals instead of accumulating repeated full turns.
      return Math.abs(Math.abs(delta)-Math.PI)<1e-10?(lastHalfTurnSign?-lastHalfTurnSign:1)*Math.PI:delta;
    }
    function prepareGroundTurn(destination) {
      const key=[destination.x,destination.z,homePhase].join(':');
      if(groundTurn?.key===key)return groundTurn;
      const start={x:group.position.x,z:group.position.z},distance=Math.hypot(destination.x-start.x,destination.z-start.z);
      const startYaw=group.rotation.y,ordinary=homePhase==='awake';
      let delta=shortestTurn(Math.atan2(destination.x-start.x,destination.z-start.z)),arc=null;
      if(ordinary&&Math.abs(delta)>ordinaryTurnLimit+1e-8){
        return groundTurn={key,yaw:startYaw,arc:null,done:true,blocked:true,lead:0};
      }
      // A side-centred circle has a forward tangent at every point. The old
      // front-centred pivot moved sideways while the entire animal spun above
      // it. Solve the outgoing tangent to the destination and validate the
      // whole curve, including the remaining straight segment.
      if(Math.abs(delta)>.015&&distance>.16&&(!compactRoute||!ordinary)){
        const scale=ordinary?1:Math.max(.35,homeScale);
        const radii=(ordinary?[.30,.20,.12]:[.36,.26,.18,.11,.06]).map(r=>Math.min(r*scale,distance*.28));
        const sign=Math.sign(delta)||1,signs=Math.abs(delta)>Math.PI-.10?[sign,-sign]:[sign];
        for(const radius of radii){
          for(const side of signs){
            const center={x:start.x+side*Math.cos(startYaw)*radius,z:start.z-side*Math.sin(startYaw)*radius};
            const cx=destination.x-center.x,cz=destination.z-center.z,reach=Math.hypot(cx,cz);
            if(reach<=radius+.00001)continue;
            let sweep=angleGap(Math.atan2(cx,cz)+side*Math.asin(radius/reach)-startYaw);
            if(sweep*side<0)sweep+=side*Math.PI*2;
            if(Math.abs(sweep)>(ordinary?ordinaryTurnLimit:Math.PI+.50))continue;
            const samples=Math.max(5,Math.ceil(Math.abs(sweep)/.07));let a=start,safe=true;
            for(let i=1;i<=samples;i++){
              const yaw=startYaw+sweep*i/samples;
              const b={x:center.x-side*Math.cos(yaw)*radius,z:center.z+side*Math.sin(yaw)*radius};
              if(!clearPath(a,b,!ordinary)){safe=false;break;}a=b;
            }
            if(safe&&clearPath(a,destination,!ordinary)){arc={center,radius,side};delta=sweep;break;}
          }
          if(arc)break;
        }
      }
      // A display pet never forces a large stationary turn when an arc will
      // not fit. Necessary doorway navigation can still use articulated paw
      // placements; those have a head lead and a much slower angular envelope.
      const blocked=ordinary&&!arc&&Math.abs(delta)>.12;
      if(Math.abs(delta)>Math.PI-.00001)lastHalfTurnSign=Math.sign(delta);
      groundTurn={key,yaw:startYaw+delta,arc,blocked,done:Math.abs(delta)<.015||ordinary&&!arc,
        lead:Math.abs(delta)>.08?.28+Math.min(.28,Math.abs(delta)*.10):0};
      turnVelocity=0;return groundTurn;
    }
    function turnToward(angle,dt,locked=false) {
      let delta=locked?angle-group.rotation.y:angleGap(angle-group.rotation.y);
      if(!locked&&Math.abs(Math.abs(delta)-Math.PI)<1e-10){
        delta=(Math.abs(turnVelocity)>.00001?Math.sign(turnVelocity):lastHalfTurnSign?-lastHalfTurnSign:1)*Math.PI;
        lastHalfTurnSign=Math.sign(delta);
      }
      turnIntent=Math.max(-1,Math.min(1,delta/.65));
      const tempo=personality?.idleTempo||1,dragon=family==='dragon'&&visualStage>1;
      const maxRate=dragon?.36:Math.max(.38,Math.min(.54,.46+(tempo-1)*.12));
      const acceleration=dragon?.50:.70;
      const desired=Math.sign(delta)*Math.min(maxRate,Math.sqrt(2*acceleration*Math.abs(delta)));
      if(turnVelocity*delta<0)turnVelocity=0;
      const before=turnVelocity;
      turnVelocity+=Math.max(-acceleration*dt,Math.min(acceleration*dt,desired-turnVelocity));
      let step=(before+turnVelocity)*.5*Math.max(0,dt);
      if(Math.sign(step)===Math.sign(delta)&&Math.abs(step)>=Math.abs(delta)){step=delta;turnVelocity=0;}
      group.rotation.y+=step;turnStep+=step;
      return angleGap(angle-group.rotation.y);
    }
    function steerTo(destination,dt,requestedSpeed,running,approaching) {
      const dx=destination.x-group.position.x,dz=destination.z-group.position.z,distance=Math.hypot(dx,dz);
      if(distance<=.00001||dt<=0)return{dx,dz,distance,step:0,motion:null};
      const groundPet=!(visualStage>1&&(family==='phoenix'||family==='dragon'));
      const plan=prepareGroundTurn(destination);
      if(plan.blocked)return{dx,dz,distance,step:0,motion:null,blocked:true};
      if(!plan.done){
        const before={x:group.position.x,z:group.position.z};
        turnIntent=Math.max(-1,Math.min(1,(plan.yaw-group.rotation.y)/.65));
        if(plan.lead>0){plan.lead=Math.max(0,plan.lead-dt);steeringSpeed=0;return{dx,dz,distance,step:0,motion:null};}
        const remaining=turnToward(plan.yaw,dt,true);
        let position=null,step=0;
        if(plan.arc){
          const {center,radius,side}=plan.arc;
          const next={x:center.x-side*Math.cos(group.rotation.y)*radius,z:center.z+side*Math.sin(group.rotation.y)*radius};
          if(clearPath(before,next,homePhase!=='awake')){position=next;step=Math.hypot(next.x-before.x,next.z-before.z);}
          else{plan.arc=null;plan.done=true;}
        }
        if(Math.abs(remaining)<.00001)plan.done=true;
        steeringSpeed=0;
        const gait=step>0?preparedModel?.motion?.locomotion(step/dt,false,homeScale,true):null;
        // In a fitted doorway the arc can be shorter than one ordinary stride.
        // Use staggered paw placements there so the hindquarters really step
        // around after the shoulders instead of rotating over almost still feet.
        const motion=step>0?{...(gait||{}),mode:'Walk',speed:step/dt,rate:step/(dt*Math.max(.0001,gait?.baseSpeed||gait?.speed/Math.max(.0001,gait?.rate)||.6)),curving:true,turning:groundPet&&plan.arc?.radius<.12}:null;
        return{dx,dz,distance,step,position,motion};
      }
      // After a tangent arc the destination lies directly ahead. For a tiny
      // (<7 degree) correction, the torso follows while the animal takes its
      // first forward step instead of making another stationary pivot.
      const wanted=Math.atan2(dx,dz);
      if(homePhase==='awake'&&Math.abs(angleGap(wanted-group.rotation.y))>ordinaryTurnLimit+1e-8)return{dx,dz,distance,step:0,motion:null,blocked:true};
      const angle=turnToward(wanted,dt);
      if(Math.abs(angle)>.22){steeringSpeed=0;return{dx,dz,distance,step:0,motion:null};}
      if(groundPet){
        const controller=preparedModel?.motion,tempo=personality?.idleTempo||1;
        const cruise=controller?.locomotion(requestedSpeed,running,homeScale,false);
        const walk=controller?.locomotion(requestedSpeed||personality?.walkSpeed||.84,false,homeScale,true);
        const run=cruise?.mode==='Run'?cruise:controller?.locomotion(Math.max(.01,requestedSpeed),true,homeScale,false);
        const acceleration=Math.max(.85,Math.min(2,tempo*1.5)),braking=Math.max(1.3,Math.min(2.8,tempo*2.2));
        const limit=requestedSpeed<=0?0:approaching?Math.min(cruise?.speed??requestedSpeed,walk?.speed??requestedSpeed):cruise?.speed??requestedSpeed;
        const desired=Math.min(limit*Math.cos(angle),Math.sqrt(2*braking*distance));
        const before=steeringSpeed,change=(desired<before?braking:acceleration)*dt;
        steeringSpeed+=Math.max(-change,Math.min(change,desired-steeringSpeed));
        const step=Math.min(distance,(before+steeringSpeed)*.5*dt),actual=step/dt;
        // Hysteresis lets a slow arrival return to walking without flickering
        // between clips at one threshold. Animation advances by real travel.
        if(steeringGait==='Run'&&actual<(walk?.speed??requestedSpeed)*.95)steeringGait='Walk';
        else if(steeringGait==='Walk'&&cruise?.mode==='Run'&&actual>(walk?.speed??requestedSpeed)*1.15)steeringGait='Run';
        const gait=steeringGait==='Run'?run:walk;
        const motion=gait?{...gait,mode:steeringGait,speed:actual,rate:actual/Math.max(.0001,gait.baseSpeed||gait.speed/Math.max(.0001,gait.rate))}:null;
        if(step>=distance)steeringSpeed=0;
        return{dx,dz,distance,step,motion};
      }
      const arrival=Math.max(.20,Math.min(1,distance/(approaching?.26:.38)));
      const desired=requestedSpeed*Math.cos(angle)*arrival,change=Math.max(1.2,requestedSpeed*3)*dt;
      steeringSpeed+=Math.max(-change,Math.min(change,desired-steeringSpeed));
      const travel=preparedModel?.motion?.locomotion(steeringSpeed,running,homeScale,approaching||arrival<1);
      const speed=travel?.speed??steeringSpeed,step=Math.min(distance,dt*speed),actual=step/dt;
      // The final clamped step may be shorter than one full animation tick.
      // Feed that displacement back into the pose rather than running in place.
      const motion=travel?{...travel,speed:actual,rate:travel.rate*(speed>0?actual/speed:0)}:null;
      return{dx,dz,distance,step,motion};
    }
    function surfaceHeight(x,z){
      if(typeof options.getGroundHeight==='function')return finite(options.getGroundHeight(x,z),.18);
      // Standalone previews retain a matching fallback for the seven boards.
      if(Math.abs(z-1.28)<.44&&Math.abs(x-1.28)<.66){
        const board=Math.max(0,Math.min(6,Math.round((x-.71)/.19)));
        return .3325+Math.sin(board/6*Math.PI)*.09;
      }
      return .18;
    }
    function groundHeight(x,z){
      // A paw spans the 1 cm board gaps. Sample a small support footprint so
      // neither the torso nor a planted sole falls through those narrow seams.
      const r=.018;
      return Math.max(surfaceHeight(x,z),surfaceHeight(x-r,z),surfaceHeight(x+r,z),surfaceHeight(x,z-r),surfaceHeight(x,z+r));
    }
    function contactSurface(x,z){
      // House navigation already supplies fitted entrance/cushion heights.
      if(home&&homePhase!=='awake'&&Math.hypot(group.position.x-home.bed.x,group.position.z-home.bed.z)<1.9)return contactHeight;
      return groundHeight(x,z);
    }
    function leaveHome(now) {
      if(home&&navigation){
        const indoor=!navigation.isWalkable(group.position)||Math.hypot(group.position.x-home.bed.x,group.position.z-home.bed.z)<1.75;
        if(indoor){const exit=navigation.planExit(group.position,home);if(exit?.points.length){takePath(exit,'leaving');return true;}
          if(exit){home=null;homePhase='awake';homePath=[];pathFrom=null;target=null;nextWalkAt=now+1400;idleSince=now;return true;}
          // A newly placed obstruction can close the doorway. Wait safely for
          // the next layout change instead of crossing it or teleporting.
          homePhase='leaving';homePath=[];nextHomeRetryAt=now+10000;return false;}
      }
      home=null;homePhase='awake';homePath=[];pathFrom=null;target=null;nextWalkAt=now;idleSince=now;return true;
    }
    function updateHome(now,dt) {
      restState=global.SpiritPetSleep?.getRestState(pet,now)||null;
      restRequested=!!(pet.resting||pet.mood==='sleeping'||restState?.active&&now>=localWakeUntil);
      if(status!=='ready')return false;
      if(homeChanged){
        homeChanged=false;
        const current=home&&navigation?.homes.find(item=>item.id===home.id);
        if(home&&!sameHome(home,current))leaveHome(now);
        else if(home&&['returning','leaving'].includes(homePhase)){
          const remaining=homePath.slice(homePathIndex);let a=group.position;
          if(!remaining.every(b=>{const ok=navigation.clearPath(a,b,{home});a=b;return ok;}))leaveHome(now);
        }
      }
      if(!restRequested&&(homePhase==='returning'||homePhase==='sleeping'))leaveHome(now);
      if(restRequested&&homePhase==='awake'&&now>=nextHomeRetryAt){
        const plan=navigation?.planHome(group.position);
        if(plan){takePath(plan,'returning');napUntil=0;}
        else{home=null;homePhase='sleeping';homePath=[];target=null;nextHomeRetryAt=now+30000;}
      }
      if(restRequested&&homePhase==='sleeping'&&!home&&navigation?.homes.length&&now>=nextHomeRetryAt){homePhase='awake';nextHomeRetryAt=now+100;}
      if(homePhase==='leaving'&&!homePath.length&&home&&now>=nextHomeRetryAt)leaveHome(now);
      let moving=false;
      if(['returning','leaving'].includes(homePhase)&&homePath.length){
        const destination=homePath[homePathIndex];
        const {dx,dz,distance,step,motion,position}=steerTo(destination,dt,.92,false,!!home&&Math.hypot(group.position.x-home.bed.x,group.position.z-home.bed.z)<1.9);
        if(distance>.0001&&step>0){
          if(position){group.position.x=position.x;group.position.z=position.z;}
          else{group.position.x+=dx/distance*step;group.position.z+=dz/distance*step;}
          walked+=step;moving=true;
          movementMotion=motion;
        }
        const segment=Math.hypot(destination.x-pathFrom.x,destination.z-pathFrom.z);
        const progress=segment>.0001?Math.max(0,Math.min(1,1-Math.hypot(destination.x-group.position.x,destination.z-group.position.z)/segment)):1;
        if(destination.surface==='home'||pathFrom.surface==='home')group.position.y=pathFrom.y+(destination.y-pathFrom.y)*progress;
        else group.position.y=groundHeight(group.position.x,group.position.z);
        if(Math.hypot(destination.x-group.position.x,destination.z-group.position.z)<=.002){
          group.position.x=destination.x;group.position.z=destination.z;group.position.y=destination.surface==='home'?destination.y:groundHeight(destination.x,destination.z);
          pathFrom={...destination};homePathIndex++;
          if(homePathIndex>=homePath.length){
            homePath=[];homePathIndex=0;steeringSpeed=0;
            if(homePhase==='leaving'){home=null;homePhase='awake';nextWalkAt=now+1400;idleSince=now;nextHomeRetryAt=now+200;}
          }
        }
      }
      // Arrive, settle toward the cushion, then blend into the existing sleep
      // clip. Do not snap the whole body to the house angle on its last step.
      if(homePhase==='returning'&&!homePath.length&&home&&!moving){
        if(Math.abs(turnToward(home.rotation*Math.PI/180,dt))<.001)homePhase='sleeping';
      }
      const closeToHome=home&&Math.hypot(group.position.x-home.bed.x,group.position.z-home.bed.z)<1.9;
      const fitted=closeToHome?Math.min(1,home.maxPetSize/Math.max(fieldSize(),preparedModel?.sleepFootprint||0)):1;
      homeScale+=(fitted-homeScale)*Math.min(1,dt*5);
      if(homePhase==='sleeping'&&home)group.position.y=home.bed.y;
      else if(homePhase==='awake'||homePhase==='sleeping'&&!home)group.position.y=groundHeight(group.position.x,group.position.z);
      return moving;
    }
    async function setPet(value) {
      if (disposed) return;
      if (!value || !SPECIES.has(value.speciesId || value.id) || ![1, 2, 3, 4].includes(value.stage)) {
        clearAscensionFX();
        generation++; loadController?.abort(); loadController=null; pet = null; personality = activity = null; currentHabit = ''; roamMoving = false; modelKey = ''; group.visible = false; shadow.setModel(null); label.hidden = true; disposeModel(model); model = null; preparedModel = null; physicalKey = ''; status = 'empty'; localMood = ''; localUntil = 0; napUntil = 0; touchCount = 0; resetHome(); invalidate(); return;
      }
      const wasExhibiting=exhibiting();
      const evolved=!!pet&&pet.id===value.id&&pet.speciesId===value.speciesId&&value.stage>pet.stage;
      const nextSignature = JSON.stringify([value.id, value.name, value.stage, value.mood, value.resting, value.satiety, value.lastFedAt, value.lastInteractionAt, value.lastInteractionKind]);
      if (nextSignature !== signature) { signature = nextSignature; receivedAt = Date.now(); }
      if (pet?.id !== value.id) { localMood = ''; localUntil = 0; napUntil = 0; touchCount = 0; lastTouchAt = 0; idleSince = Date.now();resetHome();group.position.set(spawn.x,spawn.y,spawn.z);if(hasSpawnYaw)group.rotation.y=spawnYaw;target=null; }
      pet = { ...value }; personality = global.SpiritPetPersonality?.getProfile(pet) || null; nameNode.textContent = pet.name || pet.stageName || '灵宠';
      if(exhibiting()&&(!wasExhibiting||!exhibitionStartedAt)){exhibitionStartedAt=Date.now();nextWalkAt=exhibitionStartedAt+650;}
      group.userData.petId = pet.id; group.userData.petFamily = FAMILY[pet.speciesId || pet.id]; group.userData.petStage = pet.stage;
      touch.setAttribute('aria-label', '摸摸' + nameNode.textContent);
      const nextKey = (pet.speciesId || pet.id) + '-' + pet.stage;
      group.visible = visible; label.hidden = !visible;
      if (nextKey === modelKey) { resolvedEmotion=currentEmotion(Date.now());refreshLabels();return; }
      clearAscensionFX();
      shadow.setVisible(false);
      modelKey = nextKey; physicalKey = assetKey(pet.speciesId || pet.id,pet.stage); family = FAMILY[pet.speciesId || pet.id]; visualStage = pet.stage; status = 'loading'; target = null;steeringSpeed=0;dragonWatch=null;dragonWatchAnchor=null;dragonWatchCount=0;
      const token = ++generation;
      loadController?.abort();loadController=typeof global.AbortController==='function'?new global.AbortController():null;
      try {
        const loaded = await loadModel(physicalKey, options.assetBase || base, {signal:loadController?.signal,field:true,software:options.software});
        if (disposed || token !== generation) { disposeModel(loaded); return; }
        disposeModel(model); model = loaded;
        const prepared = preparedModel = prepareModel(model, { THREE: T, software: options.software, family, visualStage, desiredSize: fieldSize(), invalidate, groundHeightAt:contactSurface });
        modelHeight = prepared.height; modelYaw = prepared.yaw; modelHolder.rotation.y = modelYaw;
        modelHolder.add(model);contactHeight=group.position.y=groundHeight(group.position.x,group.position.z);shadow.setModel(model,prepared,family,homeScale);prepareAscensionFX();
        poseElapsed = poseAdvance = poseDistance = 0; poseSignature = ''; group.userData.softwarePoseRevision++;
        status = 'ready'; lastTime = null; exhibitionStartedAt=exhibiting()?Date.now():0;
        nextWalkAt = Date.now() + (exhibiting()?650+random()*550:family==='dragon'?5000+random()*4000:1100);
        shadow.update({visible,scale:homeScale});
        labelHover=0;resolvedEmotion=currentEmotion(Date.now());refreshLabels();
        if (evolved) feedback('evolve');
        invalidate();
      } catch (error) { if (token === generation && !disposed && error?.name!=='AbortError') { clearAscensionFX(); status = 'error'; stateNode.textContent = '点击重试'; invalidate(); } }
    }
    function set(snapshot) {
      const collection = snapshot?.collection;
      const active = Array.isArray(collection) ? collection.find(item => item.id === snapshot.activeId) : null;
      void setPet(active || null);
    }
    function setVisible(value) { const next=!!value;if(next!==visible){lastTime=null;poseElapsed=poseAdvance=poseDistance=0;}visible=next;group.visible = visible && !!pet;shadow.setVisible(visible&&status==='ready'); label.hidden = !visible || !pet; ascensionFx?.updateFromMotion(0,{visible:visible&&status==='ready'});refreshLabels(); }
    // A crowded Canvas comparison can share its pose budget across frames.
    // The accumulated visible time is still delivered to the native mixer.
    function setPoseInterval(milliseconds = 0, phase = 0) {
      const next = options.software ? Math.max(0, Math.min(1000, finite(milliseconds))) : 0;
      if (next === poseInterval) return;
      poseInterval = next; poseWait = Math.max(0, Math.min(next, finite(phase)));
      if (!next) poseSignature = '';
    }
    function setFocus(value) { focused = !!value; if (focused) { finishHabit(Date.now());target = null; napUntil = 0;groundTurn=null;dragonWatch=null; } invalidate(); }
    function advanceNavigation(now,dt) {
      movementMotion = null;turnStep=0;turnIntent=0;
      const held=pointerHeld||focusHeld,homeMoving=updateHome(now,held?0:dt);
      activity = homePhase === 'awake' && !restRequested ? global.SpiritPetPersonality?.getActivity(pet, { now,exhibition:exhibiting(),exhibitionStartedAt }) || null : null;
      resolvedEmotion = currentEmotion(now);
      const careAt = finite(pet.lastInteractionAt), careDuration = global.SpiritPetPersonality?.feedbackDuration(pet.lastInteractionKind, pet) || 5500;
      const reacting = localAt <= now && localUntil > now || careAt > 0 && careAt <= now && now - careAt < careDuration && ['pet','play','wake','feed','evolve'].includes(pet.lastInteractionKind);
      const offeredActivity=activity;
      syncHabit(now,status==='ready'&&homePhase==='awake'&&!restRequested&&!held&&!focused&&!reacting&&!options.reducedMotion&&!['sleeping','eating','foraging','hungry','focused'].includes(resolvedEmotion.key));
      if(activity!==offeredActivity)resolvedEmotion=currentEmotion(now);
      const mood = resolvedEmotion.key, sleeping = mood === 'sleeping', eating = mood === 'eating'||mood==='foraging', cheerful = ['happy', 'playing', 'surprised'].includes(mood);
      const affection = personality?.speciesId === 'cloudfox' && mood === 'happy' && (!activity?.habit||reacting);
      const habitPause = !!activity?.pause && !reacting && !eating && !sleeping && mood !== 'hungry' && !focused;
      const habitTravel=!!activity?.run&&habitEvent?.id===activity.eventId&&habitEvent.phase==='travel';
      const habitSettled=!!activity?.run&&habitEvent?.id===activity.eventId&&habitEvent.phase==='settled';
      const settled = eating || mood === 'focused' || mood === 'drowsy' || mood === 'shy' || mood === 'curious' || affection || habitPause || habitSettled;
      const running = !settled&&(habitTravel?!habitEvent.short:exhibiting()&&exhibitionRunning||mood === 'playing'&&!activity?.habit||!!activity?.run);
      roamMoving = false;
      const groundPet=!(visualStage>1&&(family==='phoenix'||family==='dragon'));
      if(sleeping||eating||homePhase!=='awake'||restRequested)dragonWatch=null;
      const finishingStep=groundPet&&settled&&!eating&&!focused&&!!target&&steeringSpeed>.0001;
      const finishingLook=!!dragonWatch&&!eating&&!focused;
      if (status === 'ready' && homePhase==='awake' && !restRequested && !sleeping && (!settled||finishingStep||finishingLook) && !held && !options.reducedMotion) {
        if (!target && !dragonWatch && !settled && !habitTravel && now >= nextWalkAt) { if(family==='dragon'&&!exhibiting())chooseDragonAction(now);else chooseTarget(now); }
        if(dragonWatch)updateDragonWatch(now,dt);
        if (target) {
          const speed = settled?0:running ? personality?.runSpeed ?? 1.65 : personality?.walkSpeed ?? .84;
          const approaching=habitTravel&&habitEvent.short||Math.hypot(target.x-group.position.x,target.z-group.position.z)<.38;
          const {dx,dz,distance,step,motion,position,blocked:turnBlocked}=steerTo(target,dt,speed,running,approaching);
          if(turnBlocked){
            if(habitTravel)finishHabit(now,'cancelled');
            target=null;roamPath=[];groundTurn=null;steeringSpeed=0;turnVelocity=0;turnIntent=0;
            nextWalkAt=now+(exhibiting()?500+random()*650:9000+random()*9000);
          }
          if (!turnBlocked&&distance > .001) {
            const x = position?position.x:group.position.x + dx / distance * step, z = position?position.z:group.position.z + dz / distance * step;
            if (blocked(x, z)) { if(habitTravel)finishHabit(now,'settled');target = null;roamPath=[];steeringSpeed=0; nextWalkAt = now + 2500; }
            else { group.position.x = x; group.position.z = z; walked += step; roamMoving = step > 0; movementMotion = motion;if(habitTravel&&!motion?.turning)habitEvent.distance+=step; }
          }
          if (target && (position?Math.hypot(target.x-group.position.x,target.z-group.position.z):distance-step) <= .00001) {
            // Finish this segment before turning. Slower, stride-matched pets
            // must not cut a corner from the old 8cm early-arrival threshold.
            group.position.x = target.x; group.position.z = target.z;
            if(habitTravel){finishHabit(now,'settled');nextWalkAt=Math.max(nextWalkAt,habitEvent.endAt);}
            else{
              target = roamPath.shift()||null; const min = personality?.pauseMinMs ?? 1800, max = personality?.pauseMaxMs ?? 5000;
              nextWalkAt = target ? now : now + (exhibiting()?600+random()*1500:Math.max(9000,family==='dragon'?dragonPause():min+random()*(max-min)+7000));
              if(!target)exhibitionRunning=false;
              if(!target&&family==='dragon'){dragonWatchAnchor=group.rotation.y;dragonWatchCount=0;}
            }
          }
        }
      }
      const moving = homeMoving || roamMoving;
      if(!moving)steeringSpeed=0;
      if(Math.abs(turnStep)<1e-8)turnVelocity=0;
      {
        const wrapped=angleGap(group.rotation.y),offset=group.rotation.y-wrapped;
        group.rotation.y=wrapped;if(groundTurn)groundTurn.yaw-=offset;
      }
      return {held,homeMoving,moving,groundPet,mood,sleeping,eating,cheerful,affection,habitPause,habitTravel,reacting,careAt,running};
    }
    // Projection is independent of the animation clock. Camera changes and a
    // paused preview can refresh the existing sticker without waking the pet.
    function refreshLabels(){
      if(disposed||!pet||!visible){label.hidden=true;return false;}
      const emotion=resolvedEmotion||currentEmotion(Date.now()),mood=emotion.key;
      if(moodNode.dataset.mood!==mood){if(global.SpiritPetEmotions?.paintSymbol)global.SpiritPetEmotions.paintSymbol(moodNode,emotion);else moodNode.textContent=emotion.glyph;moodNode.dataset.mood=mood;}
      stateNode.textContent='';label.dataset.mood=mood;
      touch.setAttribute('aria-label',(status==='error'?'重试显示':status==='loading'?'正在显示':'摸摸')+nameNode.textContent+'，'+emotion.label);
      label.style.setProperty('--pet-emotion-color',emotion.color||'#d87d7a');
      const sleeping=mood==='sleeping',baked=!!preparedModel?.motion,width=container.clientWidth,height=container.clientHeight;
      group.updateWorldMatrix(true,false);camera.updateWorldMatrix(true,false);
      labelAnchor.set(0,modelHeight*homeScale*(sleeping?(baked?.96:.72):1)+labelHover+.16,0);group.localToWorld(labelAnchor);labelAnchor.project(camera);
      labelBody.set(0,modelHeight*homeScale*.45+labelHover,0);group.localToWorld(labelBody);labelBody.project(camera);
      const inView=point=>Number.isFinite(point.x+point.y+point.z)&&Math.abs(point.x)<=1&&Math.abs(point.y)<=1&&Math.abs(point.z)<=1;
      // A close-up can place the head anchor just above the canvas while the
      // animal remains fully visible. Keep that sticker at the safe top edge.
      label.hidden=width<=0||height<=0||(!inView(labelAnchor)&&!inView(labelBody));
      const x=(labelAnchor.x*.5+.5)*width,y=(-labelAnchor.y*.5+.5)*height;
      const bubbleWidth=Math.max(finite(touch.offsetWidth,0),finite(moodNode.offsetWidth,0))||64,bubbleHeight=Math.max(finite(touch.offsetHeight,0),finite(moodNode.offsetHeight,0))||68;
      label.style.left=Math.round(Math.max(bubbleWidth*.5+4,Math.min(width-bubbleWidth*.5-4,x)))+'px';
      label.style.top=Math.round(Math.max(Math.min(bubbleHeight+4,height-8),Math.min(height-8,y)))+'px';
      return !label.hidden;
    }
    function refreshView(){
      // Camera-only redraws must reproject the eye flames as well as labels.
      // Do not run navigation, habits or the skeleton while the view is paused.
      if(disposed||!pet||!visible){refreshLabels();return false;}
      group.updateWorldMatrix(true,true);
      const changed=ascensionFx?.updateFromMotion(0,{viewportHeight:container.clientHeight})||false;
      return refreshLabels()||changed;
    }
    function update(time, renderOptions = {}) {
      if (disposed || !pet || !visible) return false;
      const now=Date.now(),firstFrame=lastTime===null,previousGroundY=group.position.y,rawElapsed=firstFrame?0:Math.max(0,finite((time-lastTime)/1000));lastTime=time;
      // Canvas deliberately renders fewer frames. Keep the elapsed time of
      // those visible frames, but only substep cheap navigation / decisions.
      // A stalled foreground frame is capped at 1.2s; hide/pause resetTime()
      // discards its gap entirely. Neither case can queue unbounded catch-up.
      const frameElapsed=Math.min(1.2,rawElapsed),substeps=Math.max(1,Math.ceil(frameElapsed/.12-1e-9)),dt=frameElapsed/substeps;
      const droppedElapsed=rawElapsed-frameElapsed;
      timing={rawElapsed,frameElapsed,simulatedElapsed:frameElapsed,droppedElapsed,substeps,
        clampedFrames:timing.clampedFrames+(droppedElapsed>0?1:0),totalDroppedElapsed:timing.totalDroppedElapsed+droppedElapsed};
      let state,homeMoving=false,moving=false,anyRoam=false,totalTurn=0,forwardDistance=0,frameDistance=0,frameMotion=null;
      for(let step=0;step<substeps;step++){
        const before=walked,beforeX=group.position.x,beforeZ=group.position.z;
        state=advanceNavigation(now-(frameElapsed-(step+1)*dt)*1000,dt);
        frameDistance+=Math.hypot(group.position.x-beforeX,group.position.z-beforeZ);
        homeMoving=homeMoving||state.homeMoving;moving=moving||state.moving;anyRoam=anyRoam||roamMoving;totalTurn+=turnStep;
        if(movementMotion){
          frameMotion=movementMotion;
          if(!movementMotion.turning)forwardDistance+=walked-before;
        }
      }
      roamMoving=anyRoam;turnStep=totalTurn;movementMotion=frameMotion;
      // Match the displayed gait to the whole frame's actual travel, including
      // acceleration / arrival substeps, without evaluating the skeleton again.
      if(movementMotion&&!movementMotion.turning&&frameElapsed>0){
        const baseSpeed=movementMotion.baseSpeed||movementMotion.speed/Math.max(.0001,movementMotion.rate);
        movementMotion={...movementMotion,speed:forwardDistance/frameElapsed,rate:forwardDistance/(frameElapsed*Math.max(.0001,baseSpeed))};
      }
      const {held,groundPet,mood,sleeping,eating,cheerful,affection,habitPause,habitTravel,reacting,careAt,running}=state,t=time/1000;
      const habitAllowed=homePhase==='awake'&&!dragonWatch&&!sleeping&&!eating&&!focused&&!held&&mood!=='hungry'&&!options.reducedMotion;
      currentHabit=habitAllowed?(moving?habitTravel&&!movementMotion?.turning?activity.habit:'':affection?'nuzzle':habitPause?activity.habit:''):'';
      const tempo = personality?.idleTempo || 1, motionTime = t * tempo;
      const habitProgress=activity?.habitProgress||0;
      const habitWeight = currentHabit === 'nuzzle' && reacting ? Math.min(1, Math.max(0, (now - Math.max(localAt, careAt)) / 350)) : activity?.habitWeight ?? Math.sin(Math.PI * habitProgress);
      if(homePhase==='awake')group.position.y=groundHeight(group.position.x,group.position.z);
      contactHeight=group.position.y;
      // Smooth the torso over raised stones while IK keeps the true support
      // plane, so the paws cannot be dragged below the surface with the body.
      if(!firstFrame&&homePhase!=='sleeping')group.position.y=previousGroundY+(contactHeight-previousGroundY)*(1-Math.exp(-frameElapsed*18));
      const flying = visualStage>1&&(family==='phoenix'||family==='dragon');
      const doorLanding=home?Math.max(0,Math.min(1,Math.hypot(group.position.x-home.bed.x,group.position.z-home.bed.z)-.9)):1;
      const baked = !!preparedModel?.motion;
      const hover = !baked&&!sleeping&&flying ? (family==='phoenix'?.20:.12)*doorLanding : 0;
      labelHover=hover;
      const animated = !options.reducedMotion;
      if (baked) {
        modelHolder.position.y = 0; modelHolder.rotation.set(0,modelYaw,0); modelHolder.scale.setScalar(homeScale);
        const turning=groundPet&&(!moving||movementMotion?.turning)&&!sleeping&&!eating&&!options.reducedMotion&&(movementMotion?.turning||Math.abs(turnStep)>.00001);
        const mode = sleeping ? 'Sleep' : turning ? 'Walk' : moving ? movementMotion?.mode || (running&&!homeMoving?'Run':'Walk') : activity?.habit ? 'Idle' : mood==='playing'||mood==='surprised'||currentHabit==='pounce' ? 'Play' : 'Idle';
        const turnRate=Math.min(.85,.18+Math.abs(turnStep)/Math.max(.001,frameElapsed)*.23);
        const frameRate = turning?turnRate:moving?movementMotion?.rate??1:sleeping?1:tempo;
        poseElapsed += frameElapsed; poseAdvance += frameElapsed * frameRate; poseDistance += frameDistance; poseWait -= frameElapsed * 1000;
        const nextPoseSignature = [mode,currentHabit,activity?.eventId || '',turning,!!options.reducedMotion].join(':');
        if (renderOptions.samplePose !== false && (!poseInterval || poseWait <= 0 || nextPoseSignature !== poseSignature)) {
          preparedModel.motion.update({mode,delta:dt,accumulatedElapsed:poseElapsed,rate:poseElapsed>0?poseAdvance/poseElapsed:frameRate,turning,
            travelDistance:poseDistance,speed:poseElapsed>0?poseDistance/poseElapsed:0,worldScale:homeScale,locomotionSpace:'world',groundHeight:contactHeight,
            turn:{amount:turnIntent,rate:frameElapsed>0?turnStep/frameElapsed:0},reducedMotion:options.reducedMotion,
            habit:currentHabit,habitProgress,habitWeight,habitEventId:activity?.eventId,
            habitDuration:activity?.eventEndAt&&activity?.eventStartAt?(activity.eventEndAt-activity.eventStartAt)/1000:0,tempo,eating,mood});
          poseElapsed = poseAdvance = poseDistance = 0; poseSignature = nextPoseSignature; poseSamples++; group.userData.softwarePoseRevision++;
          if (poseWait <= 0) poseWait = poseInterval ? ((poseWait % poseInterval) + poseInterval) % poseInterval || poseInterval : 0;
        }
      }
      group.updateWorldMatrix(true, true);
      shadow.update({visible:status==='ready'&&visible,scale:homeScale});
      if (ascensionFx) {
        const motionState = preparedModel.motion.getStatus();
        if (motionState.clipSerial !== lastFxClipSerial && frameElapsed > 0 && !options.reducedMotion) {
          lastFxClipSerial = motionState.clipSerial;
          ascensionFx.emitClip(motionState.currentClip);
        }
        ascensionFx.updateFromMotion(frameElapsed, {stage:pet.stage, visible:status==='ready'&&visible, viewportHeight:container.clientHeight,
          resting:sleeping, scale:homeScale, reducedMotion:options.reducedMotion,
          speed:moving?movementMotion?.speed||0:0, activity:sleeping?.18:1,
          currentClip:motionState.currentClip});
      }
      refreshLabels();
      return status === 'ready';
    }
    function hitDistance(raycaster) { return visible && model && status === 'ready' ? raycaster.intersectObject(model,true)[0]?.distance ?? Infinity : Infinity; }
    function pick(raycaster) { return Number.isFinite(hitDistance(raycaster)) ? pet.id : null; }
    return {
      set, setPet, setVisible, setObstacles, setFocus, setPoseInterval, update, refreshView, refreshLabels, pick, hitDistance, feedback, interact,
      setRenderPriority(value) { group.userData.petSelected = !!value; },
      getAnchor() { return pet ? group.position.clone().add(new T.Vector3(0, modelHeight * .5, 0)) : null; },
      getStatus() { return { status, petId: pet?.id || null, modelKey, assetKey: physicalKey, visualStage, ascended:pet?.stage===4, mood: resolvedEmotion?.key || null, position: { x: group.position.x, y: group.position.y, z: group.position.z }, visible: group.visible,
        motion:preparedModel?.motion?.getStatus()||null,groundContact:shadow.getStatus(),ascension:ascensionFx?.getStatus()||null,timing:{...timing},poseBudget:{interval:poseInterval,pending:poseElapsed,samples:poseSamples},
        attention:family==='dragon'?{phase:dragonWatch?'looking':target?'travelling':'resting',decisions:dragonDecisions,angle:dragonLastAngle,nextAt:nextWalkAt}:null,
        personality:personality?{speciesId:personality.speciesId,label:personality.label,sleepMinutes:personality.sleepMinutes,habit:currentHabit,habitKey:activity?.habit||'',habitMood:activity?.habitMood||null,habitProgress:activity?.habitProgress||0,habitWeight:activity?.habitWeight||0,
          eventId:activity?.eventId||null,eventStartAt:activity?.eventStartAt||null,eventEndAt:activity?.eventEndAt||null,habitPhase:activity?.eventId&&habitEvent?.id===activity.eventId?habitEvent.phase:null,travelDistance:habitEvent?.distance||0,shortRoute:!!habitEvent?.short,moving:roamMoving,run:!!activity?.run}:null,
        rest:{phase:homePhase,homeId:home?.id||null,requested:restRequested,scheduled:!!restState?.scheduled,automatic:!!restState?.active,intervalId:restState?.intervalId||null,endAt:restState?.endAt||null,scale:homeScale,pathRemaining:homePath.length-homePathIndex} }; },
      resetTime() { lastTime = null; poseElapsed = poseAdvance = poseDistance = 0; },
      dispose() { if (disposed) return; disposed = true; generation++; loadController?.abort(); loadController=null; label.remove(); clearAscensionFX(); disposeModel(model); shadow.dispose(); group.removeFromParent(); }
    };
  }
  global.SpiritPetScene = Object.freeze({ create, loadModel, prepareModel, disposeModel, createGroundContact, modelFiles: Object.freeze(models), fieldModelFiles: Object.freeze(fieldModels) });
})(typeof window !== 'undefined' ? window : globalThis);
