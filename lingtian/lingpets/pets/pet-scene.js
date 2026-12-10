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
    const validPoint = point => point && Number.isFinite(point.x) && Number.isFinite(point.z) && Math.hypot(point.x,point.z) <= 15.2;   // 智慧课堂（阶段 379）：草地加大，12.1 → 15.2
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
          walking: (!!target || !!roamTrip) && !activity?.pause, focused, idleTime: now - idleSince,activity });   // 智慧课堂（阶段 363）：自由活动的一程也算散步
      }
      const key = pet?.resting || pet?.mood === 'sleeping' || napUntil > now ? 'sleeping' : localUntil > now ? localMood : finite(pet?.satiety, 70) < 25 ? 'hungry' : target || roamTrip ? 'walking' : 'content';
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
      feedback('pet');
      // 智慧课堂（阶段 363）：田里这只在好感冷却里的摸摸只在本地冒爱心、做反应，不发请求（见下面 pokeCooling）
      if (!exhibition && !customRoute) { const now = Date.now(); if (pokeCooling(now)) { pokeStats.local++; return; } pokeSent(now); }
      options.onInteract?.(pet.id, 'pet');
    }
    // ---------- 智慧课堂（阶段 363，2026-12-03 老师：好感 30 秒冷却里的摸摸只在本地冒爱心、做反应动作，不发 interactPet 请求）----------
    // 免得学生连点灵宠被“操作过于频繁”（每 2 秒 8 次、每分钟 60 次、每天 500 次，摸摸也算）挡住，又耽误田块操作。
    // 冷却以后端规则为准（pet-core.js interactPet：摸摸、玩耍距上次加好感 lastBondAt 满 INTERACTION_COOLDOWN_MS＝30 秒才加），前端只是少发：
    // · 只凭自己发出去的那一下摸摸推算：它回来的档案里 lastInteractionAt 变新、种类是“摸摸”，就用后端这两个时刻算出还剩多少冷却
    //   （lastBondAt＋30 秒－lastInteractionAt，和后端回给的 cooldownMs 同一算法），从“发出那一刻”起算——后端记下的时刻一定不早于发出，
    //   所以推算的到期只会偏早、不会偏晚：偏早只是多发一次（后端照样不加），绝不会把本该加好感的那一下拦下。
    // · 那一下还在路上（最多等 5 秒）时也不再发；没等到回音（断网、夜里休田、被限流）5 秒后照常再发，由后端回话。
    // · 刚进灵田、换了灵宠、没发过的，第一下照常发，由后端判。观灵台展示、自定路线预览不管（灵宠面板自己一次只发一个请求）。
    const BOND_COOLDOWN_MS = Number(global.SpiritPetCore?.INTERACTION_COOLDOWN_MS) > 0 ? Number(global.SpiritPetCore.INTERACTION_COOLDOWN_MS) : 30000, POKE_FLIGHT_MS = 5000;
    let pokeOut = null, pokeCoolUntil = 0;   // pokeOut：还没等到回音的摸摸（first 最早发出、last 最近发出、before 发出时档案里的 lastInteractionAt）
    const pokeStats = { sent: 0, local: 0, echoes: 0 };
    function pokeCooling(now) { return !!pokeOut && now - pokeOut.last < POKE_FLIGHT_MS || now < pokeCoolUntil; }
    function pokeSent(now) { pokeStats.sent++; if (pokeOut) pokeOut.last = now; else pokeOut = { first: now, last: now, before: finite(pet?.lastInteractionAt, 0) }; }
    function pokeEcho(value) {   // 新档案到了（同一只）：是不是自己那一下摸摸的回音
      if (!pokeOut || value?.lastInteractionKind !== 'pet' || !(finite(value.lastInteractionAt, 0) > pokeOut.before)) return;
      const left = Math.max(0, Math.min(BOND_COOLDOWN_MS, finite(value.lastBondAt, 0) + BOND_COOLDOWN_MS - finite(value.lastInteractionAt, 0)));
      pokeCoolUntil = pokeOut.first + left; pokeOut = null; pokeStats.echoes++;
    }
    function pokeReset() { pokeOut = null; pokeCoolUntil = 0; }
    // 智慧课堂（阶段 363）：心情泡泡连点两下（330 毫秒以内）也算“双击灵宠”——手机上初生的小灵宠常被它自己的泡泡和田块标签整个盖住。
    // 第一下照旧是摸摸；第二下不再摸，改在容器上发一个 spiritpetzoom 事件（灵田 scene.js 收到后推近看特写、或从特写回全景）。
    // 泡泡跟着灵宠的头走，一下点在身上、一下落在泡泡上也常有：每一下都先发 spiritpettap（可取消）问灵田，
    // 灵田把它和刚才点在灵宠身上的那一下连成双击时会取消这个事件，这一下就不再摸。只在田里这只（非观灵台展示、非自定路线预览）上这样做
    let bubbleTapAt=0;
    touch.addEventListener('click', event => {
      event.stopPropagation();
      const now=Date.now(),field=!exhibition&&!customRoute&&status==='ready';
      if(field&&now-bubbleTapAt<330){bubbleTapAt=0;container.dispatchEvent(new CustomEvent('spiritpetzoom',{detail:{petId:pet?.id||null}}));return;}
      bubbleTapAt=now;
      if(field&&!container.dispatchEvent(new CustomEvent('spiritpettap',{cancelable:true,detail:{petId:pet?.id||null,x:event.clientX,y:event.clientY}}))){bubbleTapAt=0;return;}
      interact();
    });
    // 智慧课堂（阶段 363，2026-12-03 老师：“单击身子也能摸摸。”）：灵田（scene.js）判定一下轻点打中了灵宠身子、又不是双击的第二下时，
    // 在容器上发 spiritpetpoke，这里照点心情泡泡那样摸摸（interact）。双击的第二下只进出特写、不发这个事件，所以双击只摸一下
    function onPoke(event){
      if(disposed||exhibition||customRoute||!pet||status!=='ready')return;
      const id=event?.detail?.petId;if(id&&id!==pet.id)return;
      interact();
    }
    container.addEventListener('spiritpetpoke',onPoke);
    label.addEventListener('pointerdown', event => event.stopPropagation());
    label.addEventListener('pointerenter',()=>{pointerHeld=true;});
    label.addEventListener('pointerleave',()=>{pointerHeld=false;});
    // 智慧课堂（阶段 363）：只有键盘把焦点移到泡泡上（:focus-visible）时才让灵宠停步等着；鼠标、手指点过泡泡以后焦点会留在按钮上，
    // 原来这样它就一直站着不走，直到点了别处
    label.addEventListener('focusin',event=>{let keyboard=true;try{keyboard=!!event.target?.matches?.(':focus-visible');}catch(_){keyboard=true;}focusHeld=keyboard;});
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
        // 智慧课堂（阶段 363）：自由活动里“短跑”“轻跳”到时只是不再跑，这一程接着走完，不急停
        if(habitEvent.phase==='travel'&&roamField()){if(roamTrip&&roamTrip.habit===habitEvent.id){roamTrip.run=false;roamTrip.habit='';}}
        else if(habitEvent.phase==='travel'){target=null;roamPath=[];groundTurn=null;steeringSpeed=0;turnVelocity=0;steeringGait='Walk';}
        nextWalkAt=Math.max(nextWalkAt,now+1000);
      }
      habitEvent.phase=phase;
    }
    function startHabitTravel(now) {
      if(roamField()){roamHabitTravel(now);return;}   // 智慧课堂（阶段 363）：见 roamHabitTravel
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
      if(p===1){dragonWatch=null;turnIntent=0;if(!roamField())nextWalkAt=now+dragonPause();}   // 智慧课堂（阶段 363）：自由活动里望完就走，不再干等 9—18 秒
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
      // 智慧课堂（阶段 363）：自由活动记下这份布置（原有松树、灵石有没有被小景压住要用它），“宽敞”的格子重算；
      // 正走着的这一程剩下的路被新摆的东西挡住了，就停下来过一会儿重新找路
      roamLayout=Array.isArray(layout)?layout:[];roamMap=null;
      if(roamTrip&&navigation){
        let a={x:group.position.x,z:group.position.z},ok=true;
        for(let i=roamTrip.seg+1;i<roamTrip.points.length&&ok;i++){ok=navigation.clearPath(a,roamTrip.points[i]);a=roamTrip.points[i];}
        if(!ok){roamTrip=null;steeringSpeed=0;roamPauseUntil=Date.now()+800;}
      }
    }
    function resetHome() {
      roamTrip=null;roamAction=null;roamLooked=false;   // 智慧课堂（阶段 363）
      home=null;homePhase='awake';homePath=[];homePathIndex=0;pathFrom=null;roamPath=[];
      homeScale=1;restState=null;restRequested=false;nextHomeRetryAt=0;localWakeUntil=0;steeringSpeed=0;turnVelocity=0;turnStep=0;turnIntent=0;steeringGait='Walk';groundTurn=null;lastHalfTurnSign=0;
      dragonWatch=null;dragonWatchAnchor=null;dragonWatchCount=0;dragonDecisions=0;dragonLastAngle=0;habitEvent=null;
      exhibitionStartedAt=0;exhibitionRunning=false;exhibitionSide=0;
    }
    function takePath(plan, phase) {
      finishHabit(Date.now());
      roamTrip=null;roamAction=null;   // 智慧课堂（阶段 363）：回小屋、出小屋时放下手头的这一程和动作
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
        generation++; loadController?.abort(); loadController=null; pet = null; personality = activity = null; currentHabit = ''; roamMoving = false; modelKey = ''; group.visible = false; shadow.setModel(null); label.hidden = true; disposeModel(model); model = null; preparedModel = null; physicalKey = ''; status = 'empty'; localMood = ''; localUntil = 0; napUntil = 0; touchCount = 0; resetHome(); pokeReset(); invalidate(); return;
      }
      if (pet?.id === value.id) pokeEcho(value); else pokeReset();   // 智慧课堂（阶段 363）：自己那一下摸摸的回音→推算好感冷却；换了灵宠就从头来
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
        global.SpiritPetHat?.dress?.(model,pet.speciesId||pet.id,pet.stage,T);   // 智慧课堂（阶段 380）：12 月里戴着冬日红绒帽的，头上挂一顶（winter-hat.js）
        poseElapsed = poseAdvance = poseDistance = 0; poseSignature = ''; group.userData.softwarePoseRevision++;
        status = 'ready'; lastTime = null; exhibitionStartedAt=exhibiting()?Date.now():0;
        nextWalkAt = Date.now() + (exhibiting()?650+random()*550:family==='dragon'?5000+random()*4000:1100);
        // 智慧课堂（阶段 363）：田里的换了模型（刚放出来、突破）就按新身形重来；龙也不必先等 5—9 秒
        if(roamField()){roamReset();nextWalkAt=roamPauseUntil;}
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

    // ---------- 智慧课堂（阶段 363，2026-12-03 用户：“灵宠要在灵田中自由活动，可以用上各种日常动作，不要一动不动”）----------
    // 田里这只灵宠（宿主 pets-host.js 建的那一个；观灵台展示、自定路线的预览不走这里）原来只在七个固定路点之间走，
    // 而且只去车头前 ±25° 以内的路点，走完一段至少歇 9 秒（没有路点可去时 9—18 秒后再看一次，朝向不变就一直站着），
    // 走到路线尽头基本就不动了。这里换成：
    //   1. 去处：在全岛能走的地方随机挑（远一些、最近没去过的、各个方位轮着去，偶尔就在近处转转），按身子大小留出余地，
    //      绕开灵田、水渠、小景、小屋，以及灵宠认路规则里没有的原有松树、灵石和藏真书案；
    //   2. 路线：0.5 格的 A* 找路再拉直；
    //   3. 走法：沿路线看前面一小段来转向（边走边转，弯急就放慢，要掉头就原地踏步转身），快到时慢下来；转向、步频照包里原来的步态；
    //   4. 停下：一般歇 2—6 秒，多半做一个这只灵宠现成的日常动作（SpiritPetPersonality.getActions 的清单：吃草、嗅闻、张望、哈欠、
    //      伸懒腰、甩头、刨蹄、吼叫、理羽、展翅……按物种和阶段，初生的动作少），偶尔小跑一段（有“短跑”“轻跳”习性的就用它），龙歇脚时还会抬首张望。
    // 困了照原来的规则回小屋睡、喂食摸摸哄玩的反应、到点的习性动作都照旧（走到一半到点了，停下来做完再接着走）。只改表现，不碰存档和规则数值。
    const roamField=()=>!exhibition&&!customRoute&&!!navigation&&typeof navigation.isWalkable==='function';
    const ROAM_STEP=.5,ROAM_LIMIT=14.7,   // 智慧课堂（阶段 379）：自由活动的范围随草地加大，11.6 → 14.7
      ROAM_DIRS=[[1,0],[0,1],[-1,0],[0,-1],[1,1],[-1,1],[-1,-1],[1,-1]];
    let roamTrip=null,roamPauseUntil=0,roamAction=null,roamLastAction='',roamSerial=0,roamLooked=false,roamLayout=[],roamMap=null,roamDesk,roamDeskBox=null;
    const roamVisits=[],roamSectors=[0,0,0,0,0,0,0,0,0],roamStats={trips:0,runs:0,actions:0,looks:0,replans:0,failed:0,planMs:0,planMaxMs:0};
    const roamSmooth=v=>{v=Math.max(0,Math.min(1,v));return v*v*(3-2*v);};
    function roamReset(now=Date.now()){roamTrip=null;roamAction=null;roamLooked=false;roamMap=null;roamPauseUntil=now+(family==='dragon'?2200+random()*1600:1100);}
    // 身子留出的余地：半个身宽和三成身长里取大的（初生约 0.3，化境的龙、鹿约 0.6）
    function roamRadius(){
      const size=preparedModel?.size,width=size?.x||fieldSize()*.45,length=size?.z||fieldSize()*.9;
      return Math.max(.28,Math.min(.66,Math.max(width*.5,length*.28)+.08));
    }
    // 原有的松树、灵石（没被小景压住的）、藏真书案（显示时）和认路规则漏掉的小景：灵宠认路的规则里没有它们，散步时自己绕开
    function roamBlocks(){
      const blocks=[],list=global.SpiritGame?.DECOR_LAYOUT_RULES?.obstacles||[];
      let covered=[];try{covered=global.SpiritGame?.coveredDecorObstacles?.(roamLayout)||[];}catch(_){covered=[];}
      list.forEach((item,i)=>{if(!covered[i]&&Number.isFinite(item.x)&&Number.isFinite(item.z)){const a=finite(item.rotation)*Math.PI/180;blocks.push({x:item.x,z:item.z,c:Math.cos(a),s:Math.sin(a),hw:finite(item.width,1)/2,hd:finite(item.depth,1)/2});}});
      // 洞天小景里接入层没交给认路规则的那几种（石灯、灵池、竹篱、碑、幡、宗门建筑……占地写在 SpiritGame.DECOR_LAYOUT_RULES.footprints）：
      // 认路规则只收了灵宠小屋和花木亭台这些，散步时这几种也绕开，留的余地和认路规则一样（0.45）
      const known=options.layoutRules?.footprints||{},sizes=global.SpiritGame?.DECOR_LAYOUT_RULES?.footprints||{};
      for(const item of roamLayout){
        const size=item&&!known[item.id]&&sizes[item.id];
        if(size&&Number.isFinite(item.x)&&Number.isFinite(item.z)){const a=finite(item.rotation)*Math.PI/180;blocks.push({x:item.x,z:item.z,c:Math.cos(a),s:Math.sin(a),hw:size.width/2,hd:size.depth/2,pad:.45});}
      }
      if(roamDesk===undefined)roamDesk=parent.getObjectByName?.('spirit-study-corner')||null;
      if(roamDesk?.visible){
        if(!roamDeskBox){parent.updateWorldMatrix(true,true);const box=new T.Box3().setFromObject(roamDesk),a=parent.worldToLocal(box.min.clone()),b=parent.worldToLocal(box.max.clone());roamDeskBox={x:(a.x+b.x)/2,z:(a.z+b.z)/2,c:1,s:0,hw:Math.abs(b.x-a.x)/2,hd:Math.abs(b.z-a.z)/2};}
        blocks.push(roamDeskBox);
      }
      return blocks;
    }
    const roamInside=(b,x,z,pad)=>{const dx=x-b.x,dz=z-b.z;return Math.abs(dx*b.c-dz*b.s)<b.hw+pad&&Math.abs(dx*b.s+dz*b.c)<b.hd+pad;};
    const roamBridge=(x,z)=>Math.abs(x-1.28)<.70&&Math.abs(z-1.28)<.44;
    // “宽敞”的格子按需算、按布置缓存（布置、身形、书案显示与否变了才重算）
    function roamGrid(){
      if(roamDesk===undefined)roamDesk=parent.getObjectByName?.('spirit-study-corner')||null;
      const radius=roamRadius(),key=layoutKey+'|'+radius.toFixed(2)+'|'+(roamDesk?.visible?1:0);
      if(roamMap?.key===key)return roamMap;
      const limit=Math.min(ROAM_LIMIT,finite(navigation.radius,12.1)-.3),half=Math.ceil(limit/ROAM_STEP),side=half*2+1;
      roamMap={key,radius,limit,half,side,blocks:roamBlocks(),open:new Int8Array(side*side).fill(-1)};
      return roamMap;
    }
    function roamOpen(map,x,z){
      const r=map.radius;
      if(Math.hypot(x,z)>map.limit-r||!navigation.isWalkable({x,z}))return false;
      for(const b of map.blocks)if(roamInside(b,x,z,r+(b.pad??.2)))return false;
      for(let k=0;k<8;k++){
        const a=k*Math.PI/4,px=x+Math.cos(a)*r,pz=z+Math.sin(a)*r;
        if(!navigation.isWalkable({x:px,z:pz})&&!roamBridge(px,pz))return false;
      }
      return true;
    }
    function roamCell(map,ix,iz){
      if(Math.abs(ix)>map.half||Math.abs(iz)>map.half)return false;
      const i=(iz+map.half)*map.side+ix+map.half;
      if(map.open[i]<0)map.open[i]=roamOpen(map,ix*ROAM_STEP,iz*ROAM_STEP)?1:0;
      return map.open[i]===1;
    }
    function roamClear(map,a,b){
      const steps=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.2));
      for(let n=1;n<=steps;n++)if(!roamOpen(map,a.x+(b.x-a.x)*n/steps,a.z+(b.z-a.z)*n/steps))return false;
      return true;
    }
    function roamRoute(map,from,goal){
      const point=(ix,iz)=>({x:ix*ROAM_STEP,z:iz*ROAM_STEP}),cellOf=p=>({ix:Math.round(p.x/ROAM_STEP),iz:Math.round(p.z/ROAM_STEP)});
      const s=cellOf(from);let start=null,lead=null;
      if(roamOpen(map,from.x,from.z)&&roamCell(map,s.ix,s.iz)&&roamClear(map,from,point(s.ix,s.iz)))start=s;
      else{
        // 刚出小屋、贴着小景时起点不宽敞：先找近处一个宽敞、按认路规则又能直接走过去的格子
        let best=null;
        for(let ring=0;ring<=6&&!best;ring++)for(let dx=-ring;dx<=ring;dx++)for(let dz=-ring;dz<=ring;dz++){
          if(Math.max(Math.abs(dx),Math.abs(dz))!==ring)continue;
          const ix=s.ix+dx,iz=s.iz+dz,p=point(ix,iz),d=Math.hypot(p.x-from.x,p.z-from.z);
          if(roamCell(map,ix,iz)&&navigation.clearPath(from,p)&&(!best||d<best.d))best={ix,iz,d};
        }
        if(!best)return null;
        start=best;lead=point(best.ix,best.iz);
      }
      const g=cellOf(goal);
      if(!roamCell(map,g.ix,g.iz))return null;
      const side=map.side,half=map.half,count=side*side,index=(ix,iz)=>(iz+half)*side+ix+half;
      const cost=new Float32Array(count).fill(Infinity),prev=new Int32Array(count).fill(-1),closed=new Uint8Array(count),heap=[];
      const si=index(start.ix,start.iz),gi=index(g.ix,g.iz);
      const push=(i,c,ix,iz)=>{const item={i,c,f:c+Math.hypot(ix-g.ix,iz-g.iz)};heap.push(item);let n=heap.length-1;while(n>0){const p=(n-1)>>1;if(heap[p].f<=item.f)break;heap[n]=heap[p];n=p;}heap[n]=item;};
      const pop=()=>{const top=heap[0],last=heap.pop();if(heap.length){let n=0;for(;;){let c=n*2+1;if(c>=heap.length)break;if(c+1<heap.length&&heap[c+1].f<heap[c].f)c++;if(heap[c].f>=last.f)break;heap[n]=heap[c];n=c;}heap[n]=last;}return top;};
      cost[si]=0;push(si,0,start.ix,start.iz);
      let found=false,guard=0;
      while(heap.length&&guard++<count*3){
        const {i,c}=pop();if(closed[i])continue;closed[i]=1;
        if(i===gi){found=true;break;}
        const ix=i%side-half,iz=Math.floor(i/side)-half;
        for(const [dx,dz] of ROAM_DIRS){
          const nx=ix+dx,nz=iz+dz;
          if(!roamCell(map,nx,nz)||dx&&dz&&(!roamCell(map,ix+dx,iz)||!roamCell(map,ix,iz+dz)))continue;
          const ni=index(nx,nz);if(closed[ni])continue;
          const nc=c+(dx&&dz?Math.SQRT2:1);
          if(nc<cost[ni]){cost[ni]=nc;prev[ni]=i;push(ni,nc,nx,nz);}
        }
      }
      if(!found)return null;
      const cells=[];for(let i=gi;i>=0;i=prev[i]){cells.push(point(i%side-half,Math.floor(i/side)-half));if(i===si)break;}
      cells.reverse();
      const nodes=[{x:from.x,z:from.z}];
      for(const p of [...cells,{x:goal.x,z:goal.z}]){const q=nodes[nodes.length-1];if(Math.hypot(p.x-q.x,p.z-q.z)>.02)nodes.push(p);}
      if(nodes.length<2)return null;
      // 拉直：从每个拐点出发，能直通（一路宽敞）就跳过中间的格子；起点不宽敞时第一段只按认路规则走到那个格子
      const route=[nodes[0]];let i=0;
      while(i<nodes.length-1){
        let j=i+1;
        if(!(i===0&&lead))while(j+1<nodes.length&&roamClear(map,nodes[i],nodes[j+1]))j++;
        route.push(nodes[j]);i=j;
      }
      let length=0;for(let k=1;k<route.length;k++)length+=Math.hypot(route[k].x-route[k-1].x,route[k].z-route[k-1].z);
      return {points:route,length};
    }
    const roamSectorOf=p=>Math.abs(p.z-1.28)<.7&&Math.abs(p.x)<6.6?8:((Math.round(Math.atan2(p.z,p.x)/(Math.PI/4))%8)+8)%8;
    function roamRunChance(){return family==='tiger'?.30:family==='rabbit'?.24:family==='deer'&&visualStage===1?.20:family==='dragon'?.06:.12;}
    // 找一程路（挑去处＋A*＋拉直）；顺便记下花了多少毫秒（planMs、planMaxMs，自测看耗时用）
    function roamPlan(now,run){
      const began=global.performance?.now?.()??Date.now(),ok=roamPlanTrip(now,run),spent=(global.performance?.now?.()??Date.now())-began;
      roamStats.planMs=+spent.toFixed(2);roamStats.planMaxMs=Math.max(roamStats.planMaxMs,roamStats.planMs);
      return ok;
    }
    function roamPlanTrip(now,run){
      const map=roamGrid(),here={x:group.position.x,z:group.position.z},yaw=group.rotation.y,near=run||random()<.22,picks=[];
      for(let tries=0;tries<80&&picks.length<16;tries++){
        let p;
        if(!near&&random()<.12)p={x:-6.4+random()*12.8,z:1.28+(random()-.5)*.2};   // 灵田中间那条横道（过木桥）
        else{const r=map.limit*Math.sqrt(random()),a=random()*Math.PI*2;p={x:Math.cos(a)*r,z:Math.sin(a)*r};}
        const d=Math.hypot(p.x-here.x,p.z-here.z);
        if(near?(d<1.8||d>4.8):d<2.6)continue;
        if(!roamOpen(map,p.x,p.z))continue;
        let score=random()*.45+(near?.6:d<4?.25:d<=9.5?1:.55);
        for(const v of roamVisits){const gap=Math.hypot(p.x-v.x,p.z-v.z);if(gap<3.2)score-=.8*(1-gap/3.2);}
        score-=.16*roamSectors[roamSectorOf(p)];
        score-=.35*Math.abs(angleGap(Math.atan2(p.x-here.x,p.z-here.z)-yaw))/Math.PI;
        picks.push({p,d,score});
      }
      picks.sort((a,b)=>b.score-a.score);
      for(const pick of picks.slice(0,5)){
        const route=roamRoute(map,here,pick.p);
        if(!route||route.points.length<2||route.length>pick.d*2.6+3)continue;   // 绕得太远的不去
        roamTrip={points:route.points,seg:0,goal:pick.p,length:route.length,run:!!run,habit:'',startedAt:now,blocked:0};
        roamStats.trips++;if(run)roamStats.runs++;
        if(run&&!activity?.habit){
          // 小跑一段：有“短跑”“轻跳”习性的，借这个习性的动作（虎的起跑、兔的轻跳、幼鹿的小跑）
          const act=(global.SpiritPetPersonality?.getActions?.(pet)||[]).find(item=>item.run);
          if(act){const startAt=now,duration=act.minMs+random()*(act.maxMs-act.minMs);roamAction={id:'roam:'+(++roamSerial)+':'+act.id,action:act,startAt,endAt:startAt+duration};roamStats.actions++;}
        }
        invalidate();return true;
      }
      roamStats.failed++;return false;
    }
    // 歇脚时做的日常动作：按物种、阶段的现成清单挑一个（不连着挑同一个；“轻轻张口”只当点缀）
    function roamPickAction(now){
      // 龙、麒麟、虎自己每 16—18 秒就有一个到点的习性动作，歇脚时少挑一些（三成），免得两个动作连着、一歇十来秒
      const list=(global.SpiritPetPersonality?.getActions?.(pet)||[]).filter(item=>!item.run),busy=['dragon','sproutdeer','tiger'].includes(personality?.speciesId);
      if(!list.length||random()>(busy?.3:list.length<=2?.55:.8))return;
      let choices=list.filter(item=>item.id!==roamLastAction);if(!choices.length)choices=list;
      const weights=choices.map(item=>item.id==='mouth'?.35:1),total=weights.reduce((a,b)=>a+b,0);
      let pick=random()*total,act=choices[0];
      for(let i=0;i<choices.length;i++){pick-=weights[i];if(pick<=0){act=choices[i];break;}}
      // 时长取这个动作原定范围的前段（最多比最短多 1.5 秒），歇脚一般不超过 6 秒；做过动作的这一歇，龙就不再另外张望
      const startAt=now+250+random()*450,duration=act.minMs+random()*Math.min(1500,act.maxMs-act.minMs);
      roamAction={id:'roam:'+(++roamSerial)+':'+act.id,action:act,startAt,endAt:startAt+duration};
      roamLastAction=act.id;roamStats.actions++;roamLooked=true;
      roamPauseUntil=Math.max(roamPauseUntil,roamAction.endAt+350+random()*500);
    }
    // 自己挑的动作，做成和 SpiritPetPersonality.getActivity 一样的样子，交给原来的习性管线（表情泡泡、骨骼动作都照旧）
    function roamActivity(now){
      if(!roamAction)return null;
      if(now>=roamAction.endAt){roamAction=null;return null;}
      if(now<roamAction.startAt)return null;
      const a=roamAction.action,p=(now-roamAction.startAt)/(roamAction.endAt-roamAction.startAt);
      return {pause:!a.run,run:!!a.run,habit:a.id,habitProgress:p,habitWeight:roamSmooth(p/.20)*(1-roamSmooth((p-.72)/.28)),habitMood:a.mood,habitLabel:a.label,
        eventId:roamAction.id,eventStartAt:roamAction.startAt,eventEndAt:roamAction.endAt,nextChangeAt:roamAction.endAt,idleTempo:personality?.idleTempo||1};
    }
    // ---------- 智慧课堂（阶段 384，2026-12-10）灵宠技能：到点浇水时，田里这只走到田边 ----------
    // goal：要浇的那块田的中心（灵田那一层的坐标）。在它附近找最近的宽敞处（灵田本身不能走，最近的宽敞处就在田边），照自由活动的走法（A* 找路、拉直）走过去；
    // 到了回调 done(true)，宿主再在那几块田上放浇水的样子。走不过去、正在小屋里睡、展示和预览、减少动态效果、被别的事打断、45 秒还没到，都回调 done(false)
    let skillVisit=null,skillVisitLast=null;
    function skillVisitEnd(ok,why){const visit=skillVisit;skillVisit=null;if(visit){skillVisitLast={ok,why:why||'',at:Date.now(),goal:visit.goal};if(typeof visit.done==='function'){try{visit.done(ok);}catch(_){/* 宿主的回调出错不影响走路 */}}}}
    function visit(goal,done){
      if(skillVisit)skillVisitEnd(false,'replaced');
      const fail=()=>{if(typeof done==='function'){try{done(false);}catch(_){/* 忽略 */}}return false;};
      if(!roamField()||status!=='ready'||homePhase!=='awake'||restRequested||options.reducedMotion||!goal||!Number.isFinite(goal.x)||!Number.isFinite(goal.z))return fail();
      const map=roamGrid(),here={x:group.position.x,z:group.position.z},gx=Math.round(goal.x/ROAM_STEP),gz=Math.round(goal.z/ROAM_STEP);
      let best=null;
      // 田边留一格余地：这一格和四周八格都宽敞的才算（紧贴着田埂走，转身时容易被判成走不通）
      const roomy=(ix,iz)=>ROAM_DIRS.every(([ox,oz])=>roamCell(map,ix+ox,iz+oz))&&roamCell(map,ix,iz);
      for(let ring=0;ring<=10&&!best;ring++)for(let dx=-ring;dx<=ring;dx++)for(let dz=-ring;dz<=ring;dz++){
        if(Math.max(Math.abs(dx),Math.abs(dz))!==ring||!roomy(gx+dx,gz+dz))continue;
        const p={x:(gx+dx)*ROAM_STEP,z:(gz+dz)*ROAM_STEP},d=Math.hypot(p.x-goal.x,p.z-goal.z);
        if(!best||d<best.d)best={p,d};
      }
      const now=Date.now();
      if(best&&Math.hypot(best.p.x-here.x,best.p.z-here.z)<.3){if(habitEvent)finishHabit(now);roamTrip=null;roamAction=null;skillVisit={done,until:now+45000,goal:best.p};roamArrive(now);return true;}   // 已经在田边
      const route=best&&roamRoute(map,here,best.p);
      if(!route||route.points.length<2)return fail();
      if(habitEvent)finishHabit(now);
      dragonWatch=null;roamAction=null;roamPauseUntil=0;
      roamTrip={points:route.points,seg:0,goal:best.p,length:route.length,run:false,habit:'',startedAt:now,blocked:0,skill:true};
      skillVisit={done,until:now+45000,goal:best.p};roamStats.trips++;
      invalidate();return true;
    }
    function roamArrive(now){
      const trip=roamTrip;roamTrip=null;steeringSpeed=0;turnVelocity=0;steeringGait='Walk';
      if(skillVisit&&(trip?.skill||!trip))skillVisitEnd(true,'arrived');   // 智慧课堂（阶段 384）：走到田边了
      roamVisits.push({x:group.position.x,z:group.position.z});if(roamVisits.length>6)roamVisits.shift();
      roamSectors[roamSectorOf(group.position)]++;
      if(habitEvent&&trip?.habit===habitEvent.id&&habitEvent.phase==='travel')habitEvent.phase='settled';
      // 歇多久按这只灵宠原来的性子（pauseMinMs—pauseMaxMs）缩到 2—6 秒之间：慢性子的鹿、麒麟、龙歇得长一点，虎、狐短一点；做动作时等动作做完
      const lo=Math.max(2000,Math.min(4000,(personality?.pauseMinMs??1800)*.6)),hi=Math.max(lo+800,Math.min(6000,(personality?.pauseMaxMs??5000)*.75));
      roamPauseUntil=now+lo+random()*(hi-lo);
      if(!roamAction||now>=roamAction.endAt)roamPickAction(now);
    }
    // 到点的“短跑”“轻跳”习性：正在走就改成跑，正歇着就就近跑一小段
    function roamHabitTravel(now){
      habitEvent.phase='travel';habitEvent.short=false;
      if(!roamTrip&&!roamPlan(now,true)){finishHabit(now);activity=null;return;}
      roamTrip.run=true;roamTrip.habit=habitEvent.id;
    }
    function roamFollow(now,dt,running,stopping){
      const trip=roamTrip,pts=trip.points,P={x:group.position.x,z:group.position.z},controller=preparedModel?.motion,tempo=personality?.idleTempo||1;
      // 这一段走完（或已经贴近下一个拐点）就换下一段
      while(trip.seg<pts.length-2){
        const a=pts[trip.seg],b=pts[trip.seg+1],abx=b.x-a.x,abz=b.z-a.z,len2=abx*abx+abz*abz;
        const t=len2>1e-9?((P.x-a.x)*abx+(P.z-a.z)*abz)/len2:1;
        if(t<1&&Math.hypot(b.x-P.x,b.z-P.z)>.35)break;
        trip.seg++;
      }
      // 路线上离自己最近的一点，再往前看一小段（走得快看得远）
      const ld=Math.max(.45,Math.min(1.15,.42+steeringSpeed*.6));
      const a0=pts[trip.seg],b0=pts[trip.seg+1],len0=Math.hypot(b0.x-a0.x,b0.z-a0.z)||1e-9;
      const t0=Math.max(0,Math.min(1,((P.x-a0.x)*(b0.x-a0.x)+(P.z-a0.z)*(b0.z-a0.z))/(len0*len0)));
      let remaining=len0*(1-t0);for(let j=trip.seg+2;j<pts.length;j++)remaining+=Math.hypot(pts[j].x-pts[j-1].x,pts[j].z-pts[j-1].z);
      let from={x:a0.x+(b0.x-a0.x)*t0,z:a0.z+(b0.z-a0.z)*t0},left=ld,next=trip.seg+1,look=null;
      for(;;){
        const to=pts[next],d=Math.hypot(to.x-from.x,to.z-from.z);
        if(d>=left||next===pts.length-1){const f=d>1e-9?Math.min(1,left/d):1;look={x:from.x+(to.x-from.x)*f,z:from.z+(to.z-from.z)*f};break;}
        left-=d;from=to;next++;
      }
      const end=pts[pts.length-1],toEnd=Math.hypot(end.x-P.x,end.z-P.z),rest=Math.max(remaining,toEnd);
      if(!stopping&&rest<.05){roamArrive(now);return;}
      // 转向：照这只灵宠的性子，弯急了先转身；龙、凤飞着转得更从容
      const flying=visualStage>1&&(family==='dragon'||family==='phoenix');
      const maxTurn=flying?(family==='dragon'?.55:.8):Math.max(.7,Math.min(1.2,.95+(tempo-1)*.5));
      const desired=Math.atan2(look.x-P.x,look.z-P.z),err=Math.hypot(look.x-P.x,look.z-P.z)<.02?0:angleGap(desired-group.rotation.y);
      const wantTurn=Math.max(-maxTurn,Math.min(maxTurn,err*2.4));
      turnVelocity+=Math.max(-2*dt,Math.min(2*dt,wantTurn-turnVelocity));
      let yawStep=turnVelocity*dt;
      if(Math.sign(yawStep)===Math.sign(err)&&Math.abs(yawStep)>=Math.abs(err)){yawStep=err;turnVelocity=0;}
      group.rotation.y+=yawStep;turnStep+=yawStep;turnIntent=Math.max(-1,Math.min(1,err/.65));
      // 速度：方向偏得多就放慢，偏过 60° 原地转身；弯越急越慢（转向跟得上）；快到时刹住。
      // 平常走路用走的步态，最快到这只灵宠走路步频的 1.2 倍（初生的小个子不会走着走着变成小跑）；小跑才换跑的步态
      const after=angleGap(desired-group.rotation.y),walkRequest=personality?.walkSpeed??.84;
      const walk=controller?.locomotion(walkRequest,false,homeScale,true),walkBase=walk?.baseSpeed||walk?.speed||walkRequest,walkCruise=Math.min(walkRequest,walkBase*1.2);
      const run=running||steeringGait==='Run'?controller?.locomotion(personality?.runSpeed??1.65,true,homeScale,false):null;
      const cruise=running?Math.max(walkCruise,run?.speed??personality?.runSpeed??1.65):walkCruise;
      let wanted=stopping||Math.abs(after)>1.05?0:cruise*Math.max(0,Math.min(1,Math.cos(after)*1.2-.2));
      const bend=Math.abs(Math.sin(after));if(bend>.02)wanted=Math.min(wanted,maxTurn*ld/(2*bend));
      const braking=Math.max(1.3,Math.min(2.8,tempo*2.2)),acceleration=Math.max(.85,Math.min(2,tempo*1.5));
      if(!stopping)wanted=Math.min(wanted,Math.sqrt(2*braking*Math.max(0,rest-.02)));
      const before=steeringSpeed,change=(wanted<before?braking:acceleration)*dt;
      steeringSpeed+=Math.max(-change,Math.min(change,wanted-steeringSpeed));
      const step=Math.max(0,Math.min(stopping?Infinity:rest,(before+steeringSpeed)*.5*dt));
      if(step<=1e-6)return;
      const x=P.x+Math.sin(group.rotation.y)*step,z=P.z+Math.cos(group.rotation.y)*step;
      if(blocked(x,z)){
        // 前面忽然走不通（刚摆了小景等）：停下，过一会儿重新找路
        steeringSpeed=0;turnVelocity=0;
        if(++trip.blocked>(trip.skill?6:2)){roamTrip=null;roamStats.replans++;roamPauseUntil=now+600+random()*600;}   // 智慧课堂（阶段 384）：去田边浇水的这一程多试几次
        return;
      }
      group.position.x=x;group.position.z=z;walked+=step;roamMoving=true;
      // 步态：快过走路速度一成才换跑，慢回走路速度（不跑了就早一点）才换回走，免得在两种步态之间来回闪
      const actual=step/Math.max(1e-6,dt);
      if(steeringGait==='Run'&&actual<walkCruise*(running?.9:1.05))steeringGait='Walk';
      else if(steeringGait==='Walk'&&running&&run?.mode==='Run'&&actual>walkCruise*1.1)steeringGait='Run';
      const gait=steeringGait==='Run'&&run?run:walk;
      movementMotion=gait?{...gait,mode:gait===run?'Run':'Walk',speed:actual,rate:actual/Math.max(.0001,gait.baseSpeed||gait.speed/Math.max(.0001,gait.rate))}:null;
    }
    function roamAdvance(now,dt,state){
      if(skillVisit&&(now>skillVisit.until||!roamTrip?.skill))skillVisitEnd(false,now>skillVisit.until?'timeout':'interrupted');   // 智慧课堂（阶段 384）：去田边的这一程被打断、太久没到
      if(status!=='ready'||homePhase!=='awake'||restRequested||state.sleeping||options.reducedMotion){
        if(homePhase!=='awake'||restRequested||state.sleeping){roamTrip=null;roamAction=null;}
        return;
      }
      if(state.held)return;
      // 吃东西、害羞、好奇、亲昵、到点的习性动作等要站定：走着的先刹住，路线留着，做完接着走
      if(state.settled||state.eating){if(roamTrip&&steeringSpeed>.0001)roamFollow(now,dt,false,true);return;}
      if(dragonWatch){updateDragonWatch(now,dt);return;}
      const playful=state.mood==='playing'&&!activity?.habit;
      if(!roamTrip){
        if(!playful&&(now<Math.max(roamPauseUntil,nextWalkAt)||roamAction&&now<roamAction.endAt))return;
        // 龙起身前常先昂首望一望（原有的“张望”：只转头颈，不转身子）
        if(family==='dragon'&&!playful&&!roamLooked&&random()<.3){
          if(dragonWatchAnchor===null)dragonWatchAnchor=group.rotation.y;
          const delta=(.12+random()*.24)*(random()<.5?-1:1);
          dragonWatch={delta,elapsed:0,duration:3.2+random()*1.6};dragonWatchCount++;dragonDecisions++;dragonLastAngle=delta;
          roamLooked=true;roamStats.looks++;turnVelocity=0;steeringSpeed=0;invalidate();return;
        }
        roamLooked=false;
        if(!roamPlan(now,playful||random()<roamRunChance())){roamPauseUntil=now+1200+random()*1200;return;}
      }
      roamFollow(now,dt,!!roamTrip.run||state.habitTravel||playful,false);
    }
    function advanceNavigation(now,dt) {
      movementMotion = null;turnStep=0;turnIntent=0;
      const held=pointerHeld||focusHeld,homeMoving=updateHome(now,held?0:dt);
      activity = homePhase === 'awake' && !restRequested ? global.SpiritPetPersonality?.getActivity(pet, { now,exhibition:exhibiting(),exhibitionStartedAt }) || null : null;
      // 智慧课堂（阶段 363）：没有到点的习性时，换上歇脚时自己挑的日常动作（roamActivity，形状和 getActivity 的一样）
      if(roamField()&&homePhase==='awake'&&!restRequested&&!activity?.habit){const local=roamActivity(now);if(local)activity=local;}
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
      // 智慧课堂（阶段 363）：田里那只走新的自由活动（roamAdvance）；观灵台展示、自定路线的预览照原来的走法
      if(roamField())roamAdvance(now,dt,{held,settled,sleeping,eating,mood,habitTravel});
      else if (status === 'ready' && homePhase==='awake' && !restRequested && !sleeping && (!settled||finishingStep||finishingLook) && !held && !options.reducedMotion) {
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
      // 智慧课堂（阶段 363）：零时长的一帧（刚 resetTime、同一时刻又调一次）什么都没发生，不把速度、转速清零——
      // 否则每次清零都会让走着的灵宠急停再起步，步态在走、跑之间来回闪
      if(!moving&&dt>0)steeringSpeed=0;
      if(Math.abs(turnStep)<1e-8&&dt>0)turnVelocity=0;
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
      visit,   // 智慧课堂（阶段 384）：走到田边（灵宠技能·浇水）
      setRenderPriority(value) { group.userData.petSelected = !!value; },
      // 智慧课堂（阶段 363）：身子中间那一点按回屋时缩小的比例算；getStatus 多给名字、身形（frame：高、宽、长、是否飞着）和自由活动的情况（roam），给灵田双击特写和自测用
      getAnchor() { return pet ? group.position.clone().add(new T.Vector3(0, modelHeight * homeScale * .5, 0)) : null; },
      getStatus() { return { status, petId: pet?.id || null, name: pet?.name || '', stageName: pet?.stageName || '', modelKey, assetKey: physicalKey, visualStage, ascended:pet?.stage===4, mood: resolvedEmotion?.key || null, position: { x: group.position.x, y: group.position.y, z: group.position.z }, visible: group.visible,
        frame:{height:modelHeight*homeScale,width:(preparedModel?.size?.x||0)*homeScale,length:(preparedModel?.size?.z||0)*homeScale,flying:visualStage>1&&(family==='dragon'||family==='phoenix'),yaw:group.rotation.y},
        pokes:{...pokeStats,pending:!!pokeOut,coolLeft:Math.max(0,pokeCoolUntil-Date.now())},   // 智慧课堂（阶段 363）：摸摸发了几次请求、几次只在本地（自测用）
        roam:roamField()?{phase:roamTrip?(roamTrip.run?'running':'walking'):dragonWatch?'looking':roamAction&&Date.now()<roamAction.endAt?'acting':'resting',
          goal:roamTrip?{x:+roamTrip.goal.x.toFixed(2),z:+roamTrip.goal.z.toFixed(2)}:null,points:roamTrip?.points.length||0,length:roamTrip?+roamTrip.length.toFixed(2):0,
          pauseUntil:roamPauseUntil,action:roamAction?roamAction.action.id:null,radius:roamMap?.radius||null,...roamStats,skill:{active:!!skillVisit,last:skillVisitLast}}:null,   // 智慧课堂（阶段 384）：去田边浇水的这一程（自测用）
        motion:preparedModel?.motion?.getStatus()||null,groundContact:shadow.getStatus(),ascension:ascensionFx?.getStatus()||null,timing:{...timing},poseBudget:{interval:poseInterval,pending:poseElapsed,samples:poseSamples},
        attention:family==='dragon'?{phase:dragonWatch?'looking':target||roamTrip?'travelling':'resting',decisions:dragonDecisions,angle:dragonLastAngle,nextAt:nextWalkAt}:null,
        personality:personality?{speciesId:personality.speciesId,label:personality.label,sleepMinutes:personality.sleepMinutes,habit:currentHabit,habitKey:activity?.habit||'',habitMood:activity?.habitMood||null,habitProgress:activity?.habitProgress||0,habitWeight:activity?.habitWeight||0,
          eventId:activity?.eventId||null,eventStartAt:activity?.eventStartAt||null,eventEndAt:activity?.eventEndAt||null,habitPhase:activity?.eventId&&habitEvent?.id===activity.eventId?habitEvent.phase:null,travelDistance:habitEvent?.distance||0,shortRoute:!!habitEvent?.short,moving:roamMoving,run:!!activity?.run}:null,
        rest:{phase:homePhase,homeId:home?.id||null,requested:restRequested,scheduled:!!restState?.scheduled,automatic:!!restState?.active,intervalId:restState?.intervalId||null,endAt:restState?.endAt||null,scale:homeScale,pathRemaining:homePath.length-homePathIndex} }; },
      resetTime() { lastTime = null; poseElapsed = poseAdvance = poseDistance = 0; },
      dispose() { if (disposed) return; disposed = true; generation++; loadController?.abort(); loadController=null; container.removeEventListener('spiritpetpoke',onPoke); label.remove(); clearAscensionFX(); disposeModel(model); shadow.dispose(); group.removeFromParent(); }   // 智慧课堂（阶段 363）：摘掉“单击身子摸摸”的监听
    };
  }
  global.SpiritPetScene = Object.freeze({ create, loadModel, prepareModel, disposeModel, createGroundContact, modelFiles: Object.freeze(models), fieldModelFiles: Object.freeze(fieldModels) });
})(typeof window !== 'undefined' ? window : globalThis);
