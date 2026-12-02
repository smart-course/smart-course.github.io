/* Only the first deer form restores its exact v119 appearance.
 * Geometry, embedded atlases and the original rig are preserved.  Movement
 * remains with the v121 natural gait.  Metadata does not require Three.js. */
(function (global) {
  'use strict';
  // BEGIN GENERATED DEER METADATA
  const MODELS = {"deer-1":{"key":"deer-1","revision":122,"assetSet":"restored-deer-v122","family":"deer","speciesId":"deer","stage":1,"logicalStage":1,"visualStage":1,"stageName":"初生","file":"restored-deer-v122/models/deer-1.glb","model":"restored-deer-v122/models/deer-1.glb","modelUrl":"pets/assets/restored-deer-v122/models/deer-1.glb","sleepTexture":"restored-deer-v122/textures/deer-1.sleep.jpg","portrait":"restored-deer-v122/portraits/deer-1.preview.png","portraitUrl":"pets/assets/restored-deer-v122/portraits/deer-1.preview.png","sourceRelease":119,"sourceCommit":"a748d1f490458c747b07e2d8a2a6f6c235eb9c22","coatAppearanceRevision":105,"sourceModel":"motion-v106/deer-1.glb","bytes":3576252,"sha256":"d86fd01474a51ac8e0a04cd9c0db0207f1843c8a81f3fede0b39f7f4c4f00d58","sourceSha256":"d86fd01474a51ac8e0a04cd9c0db0207f1843c8a81f3fede0b39f7f4c4f00d58","sourceModelSha256":"d86fd01474a51ac8e0a04cd9c0db0207f1843c8a81f3fede0b39f7f4c4f00d58","originalModelSha256":"5f06bf9df0f80ac982f8e1b66b56d0a705046158522b61360f890d24b41a0608","animations":["Idle","Walk","Run","Play","Sleep"],"nativeAnimations":true,"rigRevision":"deer-1-complete-limb-skin-v106","anatomicalLegLayout":"quadruped","skins":1,"maxJointCount":19,"canonicalForward":"+Z","sourceSleepTexture":"motion-v103/textures/deer-1.sleep.jpg","sourceSleepTextureSha256":"3d7ca96f965c85b259052d71582f30f81c2d79702fd2aa4665b805b32fd9a492","sourcePortrait":"pigment-v105/deer-1.preview.png","sourcePortraitSha256":"6bddeb262a10beb60710df514dd6fe40c7d9fa8e11aa012a0a167fb68f7230bb","portraitWidth":480,"portraitHeight":480}};
  // END GENERATED DEER METADATA
  const states=new WeakMap(),releasedTextures=new WeakSet(),closedImages=new WeakSet();
  const script=global.document?.currentScript;
  const defaultBase=script?.src ? new URL('./assets/',script.src).href : './pets/assets/';
  const PALETTE=Object.freeze({name:'杏金新枝',coat:0xdfb97b,face:0xffe8bf,chest:0xf6dda8,antler:0xc99742,jade:0xa8c7a9,hoof:0xc3a166});
  function getAssetSpec(stageOrKey) {
    return stageOrKey==='deer-1' || stageOrKey===1 || stageOrKey==='1' ? MODELS['deer-1'] : null;
  }
  function portrait(stageOrKey) { return getAssetSpec(stageOrKey)?.portrait || ''; }
  function abortError() { const error=new Error('灵宠加载已取消。');error.name='AbortError';return error; }
  function assertActive(state,signal) { if(state.disposed || signal?.aborted)throw abortError(); }
  function closeImage(image) {
    if(image && typeof image==='object' && image.close && !closedImages.has(image)) {
      closedImages.add(image);image.close();
    }
  }
  function releaseTexture(texture,retainedImages) {
    if(!texture)return;
    if(!releasedTextures.has(texture)){releasedTextures.add(texture);texture.dispose();}
    // A cancelled decoder may later populate a disposed Texture.  The late
    // bitmap must still close without emitting a second dispose event.
    if(!retainedImages?.has(texture.image))closeImage(texture.image);
  }
  function attachedTextures(model) {
    const result=new Set();
    model.traverse(node=>{
      for(const material of Array.isArray(node.material)?node.material:node.material?[node.material]:[])
        for(const value of Object.values(material))if(value?.isTexture)result.add(value);
    });
    return result;
  }
  function loadTexture(T,url,state,signal) {
    return new Promise((resolve,reject)=>{
      let texture,settled=false,succeeded=false;
      const cleanup=()=>{signal?.removeEventListener?.('abort',cancel);state.cancelLoads.delete(cancel);};
      const cancel=()=>{
        if(!settled){settled=true;cleanup();reject(abortError());}
        releaseTexture(texture);
      };
      state.cancelLoads.add(cancel);signal?.addEventListener?.('abort',cancel,{once:true});
      if(signal?.aborted || state.disposed){cancel();return;}
      try {
        texture=new T.TextureLoader().load(url,loaded=>{
          state.ownedTextures.add(loaded);
          if(state.disposed || signal?.aborted || settled){releaseTexture(loaded);return;}
          settled=succeeded=true;cleanup();
          loaded.colorSpace=T.SRGBColorSpace;loaded.flipY=false;resolve(loaded);
        },undefined,error=>{
          if(settled)return;
          settled=true;cleanup();releaseTexture(texture);
          reject(error instanceof Error?error:new Error('初生鹿睡眠贴图暂未载入。'));
        });
        state.ownedTextures.add(texture);
        if(state.disposed || signal?.aborted || settled && !succeeded)releaseTexture(texture);
      } catch(error) {
        if(!settled){settled=true;cleanup();releaseTexture(texture);reject(error);}
      }
    });
  }
  function applyPigment(model,T,state) {
    const colours=Object.fromEntries(Object.entries(PALETTE).filter(([name])=>name!=='name').map(([name,value])=>[name,new T.Color(value)]));
    const smooth=(a,b,x)=>{const n=Math.max(0,Math.min(1,(x-a)/(b-a)));return n*n*(3-2*n);};
    const tint=new T.Color();
    model.traverse(node=>{
      if(!node.isMesh || !node.geometry?.attributes.position)return;
      const geometry=node.geometry,positions=geometry.attributes.position,pigment=new Float32Array(positions.count*3);
      const bounds=new T.Box3().setFromBufferAttribute(positions),height=bounds.max.y-bounds.min.y || 1;
      const depth=bounds.max.z-bounds.min.z || 1,middleZ=(bounds.min.z+bounds.max.z)*.5;
      for(let i=0;i<positions.count;i++){
        const y=(positions.getY(i)-bounds.min.y)/height,z=(positions.getZ(i)-middleZ)/depth;
        tint.copy(colours.coat);
        const face=smooth(.48,.60,y)*(1-smooth(.69,.76,y))*smooth(.00,.20,z);
        const chest=smooth(.33,.47,y)*(1-smooth(.58,.68,y))*smooth(.05,.22,z);
        tint.lerp(colours.face,face*.88).lerp(colours.chest,chest*.62);
        tint.lerp(colours.jade,smooth(.03,.23,-z)*smooth(.40,.50,y)*(1-smooth(.58,.68,y))*.70);
        tint.lerp(colours.antler,smooth(.70,.81,y));
        tint.lerp(colours.hoof,1-smooth(.025,.11,y));
        tint.toArray(pigment,i*3);
      }
      geometry.setAttribute('color',new T.BufferAttribute(pigment,3));
      for(const material of Array.isArray(node.material)?node.material:[node.material]){
        material.vertexColors=true;material.needsUpdate=true;
        material.metalness=.24;material.roughness=.80;material.envMapIntensity=.40;
        material.normalScale?.multiplyScalar(.65);
        state.materials.add(material);state.openMaps.set(material,material.map);
        if(material.map)state.ownedTextures.add(material.map);
      }
      node.userData.petPigment=PALETTE.name;
    });
    model.userData.petAppearance={revision:122,sourceAppearanceRevision:105,sourceRelease:119,family:'deer',
      stage:1,visualStage:1,palette:PALETTE.name,colours:{...PALETTE},blackEyes:false,method:'restored-v119-pigment-and-material'};
  }
  function installSleepBlend(state) {
    for(const material of state.materials){
      const priorCompile=material.onBeforeCompile,priorKey=material.customProgramCacheKey();
      state.shaders.set(material,{priorCompile,priorKey});
      material.onBeforeCompile=function(shader,renderer){
        priorCompile.call(this,shader,renderer);
        shader.uniforms.uPetSleep=state.sleepUniform;
        shader.uniforms.uPetSleepMap={value:state.sleepMap};
        shader.fragmentShader='uniform float uPetSleep;\nuniform sampler2D uPetSleepMap;\n'+shader.fragmentShader;
        shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
          '#ifdef USE_MAP\nvec4 sampledDiffuseColor = texture2D(map, vMapUv);\n'+
          'sampledDiffuseColor = mix(sampledDiffuseColor, texture2D(uPetSleepMap, vMapUv), uPetSleep);\n'+
          'diffuseColor *= sampledDiffuseColor;\n#endif');
      };
      material.customProgramCacheKey=()=>priorKey+':deer-restored-sleep-v122';
      material.needsUpdate=true;
    }
  }
  async function prepareAppearance(model,options={}) {
    const T=options.THREE || global.THREE,entry=model?.userData?.petRestoredDeer,signal=options.signal;
    if(!T || entry?.key!=='deer-1' || entry.family!=='deer' || entry.stage!==1 || entry.revision!==122)
      throw new Error('初生鹿恢复资料尚未载入。');
    if(states.has(model)){const state=states.get(model);assertActive(state,signal);return state.ready;}
    const state={disposed:false,materials:new Set(),ownedTextures:new Set(),cancelLoads:new Set(),
      shaders:new Map(),openMaps:new Map(),sleepUniform:{value:0},placement:null,sleepMap:null,ready:null};
    states.set(model,state);
    const assetBase=new URL(options.assetBase || defaultBase,global.document?.baseURI || global.location?.href || 'http://localhost/');
    state.ready=(async()=>{
      try {
        assertActive(state,signal);
        state.sleepMap=await loadTexture(T,new URL(entry.sleepTexture,assetBase).href,state,signal);
        assertActive(state,signal);
        applyPigment(model,T,state);installSleepBlend(state);
        model.userData.petSleepTextureURL=new URL(entry.sleepTexture,assetBase).href;
        model.userData.petDeerAppearance={revision:122,sourceRelease:119,visualStage:1};
        return model;
      } catch(error){dispose(model);throw error;}
    })();
    return state.ready;
  }
  function preparePlacement(model,desiredSize,options={}) {
    const T=options.THREE || global.THREE,state=states.get(model);
    if(!T || !state || state.disposed || !state.sleepMap)throw new Error('初生鹿外观尚未准备好。');
    if(!state.placement){
      model.updateMatrixWorld(true);
      const box=new T.Box3().setFromObject(model),size=box.getSize(new T.Vector3());
      state.placement={size,center:box.getCenter(new T.Vector3()),minY:box.min.y};
    }
    const {size,center,minY}=state.placement;
    const desired=Number.isFinite(desiredSize)?Math.max(.1,Math.min(8,desiredSize)):3;
    const scale=desired/Math.max(size.x,size.y,size.z,.1);
    model.scale.setScalar(scale);model.position.set(-center.x*scale,-minY*scale,-center.z*scale);
    model.userData.petDeerPlacement={revision:122,sourceRelease:119,scale,minY};
    model.updateMatrixWorld(true);
    return{height:size.y*scale,size:size.clone().multiplyScalar(scale),sleepFootprint:Math.max(size.x,size.z)*scale,yaw:0};
  }
  function updateAppearance(model,sleepBlend,options={}) {
    const state=states.get(model);if(!state || state.disposed || !state.sleepMap)return;
    const blend=Number.isFinite(sleepBlend)?Math.max(0,Math.min(1,sleepBlend)):0;
    if(options.naturalBlink && global.SpiritPetBlink?.createAppearanceBlend){
      state.blinkBlends ||= new Map();state.sleepUniform.value=0;
      for(const material of state.materials){
        const open=state.openMaps.get(material);let atlas=state.blinkBlends.get(open);
        if(!atlas && blend>0){
          // Actual 2048-pixel atlas eye islands; the rest of the coat never fades.
          atlas=global.SpiritPetBlink.createAppearanceBlend(options.THREE || global.THREE,open,state.sleepMap,[[264,274,83,72],[1052,1768,112,88]],model);
          if(atlas){state.blinkBlends.set(open,atlas);state.ownedTextures.add(atlas.texture);}
        }
        material.map=atlas?.update(blend) || open;
      }
      return;
    }
    state.sleepUniform.value=blend;
    for(const material of state.materials)material.map=options.software && blend>=.5?state.sleepMap:state.openMaps.get(material);
  }
  function dispose(model) {
    const state=states.get(model);if(!state || state.disposed)return;
    state.disposed=true;
    for(const cancel of [...state.cancelLoads])cancel();
    // The common model disposer releases attached resources.  This adapter
    // releases only its inactive sleep/open cache, including an embedded open
    // atlas temporarily detached while the Canvas renderer shows closed eyes.
    const attached=attachedTextures(model),images=new Set([...attached].map(texture=>texture.image));
    for(const texture of state.ownedTextures)if(!attached.has(texture))releaseTexture(texture,images);
    for(const [material,prior] of state.shaders){
      material.onBeforeCompile=prior.priorCompile;material.customProgramCacheKey=()=>prior.priorKey;
    }
    state.cancelLoads.clear();state.materials.clear();state.openMaps.clear();state.shaders.clear();state.ownedTextures.clear();
    states.delete(model);
  }
  for(const entry of Object.values(MODELS)){Object.freeze(entry.animations);Object.freeze(entry);}
  Object.freeze(MODELS);
  global.SpiritPetDeerV122=Object.freeze({version:122,revision:122,assetSet:'restored-deer-v122',models:MODELS,
    getAssetSpec,portrait,prepareAppearance,preparePlacement,updateAppearance,dispose});
})(typeof window!=='undefined'?window:globalThis);
