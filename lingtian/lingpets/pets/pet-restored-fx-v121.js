/* v155 assignment: fox rainbow and deer verdant trails, retaining dragon frost and qilin water.
 * The v121 lifecycle API and independent world frame remain compatible.
 * Historical v119 hashes are separate from the current module hashes.
 * v135 adds broad, head-anchored eye flames in a separate, world-space particle layer.
 * Load water -> flame -> radiance -> inferno/storm-v136 -> verdant/frost/rainbow-v137 -> mist-v139 -> ascension -> eye-v134 (revision 138) -> this file, after Three r160.
 * No uploaded v120 FX module, texture, event burst or animal asset is used here.
 */
(function (global) {
  'use strict';
  const ALIASES=Object.freeze({cloudfox:'fox',moonhare:'phoenix',sproutdeer:'qilin'});
  const SOURCE=Object.freeze({
    version:139,baseVersion:119,baseCommit:'a748d1f490458c747b07e2d8a2a6f6c235eb9c22',
    modules:Object.freeze(['pet-water-fx.js','pet-flame-fx.js','pet-radiance-fx.js','pet-inferno-fx-v136.js','pet-storm-fx-v136.js','pet-verdant-fx-v137.js','pet-frost-fx-v137.js','pet-rainbow-fx-v137.js','pet-mist-fx-v139.js','pet-ascension-fx.js']),
    introduced:Object.freeze({'pet-magic-fx-v126.js':126,'pet-inferno-fx-v136.js':136,'pet-storm-fx-v136.js':136,'pet-verdant-fx-v137.js':137,'pet-frost-fx-v137.js':137,'pet-rainbow-fx-v137.js':137,'pet-mist-fx-v139.js':139}),
    retired:Object.freeze({'pet-magic-fx-v126.js':128}),
    baseSha256:Object.freeze({
      'pet-water-fx.js':'229294da68b3a74843da4058bb15c70019653cec50b78384973a93c8d5dfe111',
      'pet-flame-fx.js':'091c1928f9c88cce2a4dcdeae2f7f04e76b1be6f9451b2db814fea6974147fa5',
      'pet-radiance-fx.js':'891f18c19097ad22f85a842da62162d1c0cfd723af3de1a02290e27376a22fa3',
      'pet-ascension-fx.js':'8693112efec5494b6baa7f0200388ed73bdd5a3783362101b66a42db5ca39e2a'
    }),
    sha256:Object.freeze({
      'pet-water-fx.js':'38318a527a3880e71bc78dc29cb2553fb496fc0240359bc54e96927cb03d5a4f',
      'pet-flame-fx.js':'83f2f40889e7f7a01421699d8b3c5f7b006207042a951c96b1a4a1c893b3fe91',
      'pet-radiance-fx.js':'bdf3b7a02bcd05c9ff8a5ee104b474722fb14988ba4e523ca5fc0a4cd3c56870',
      'pet-inferno-fx-v136.js':'820de7dad9e4e49e0ff3227a83abb573f396d4a5bbd3bda9a7594637dfec3d4e',
      'pet-storm-fx-v136.js':'438c2fd4d9e542e2f2d9908a7c6105325fdfc61d90e5369ae8864865b0db83c2',
      'pet-verdant-fx-v137.js':'e3598420c6b431b8f189f6474f75b51c71cc32a3c2873a782350bc88a1c1b603',
      'pet-frost-fx-v137.js':'b7c3fbd7a4db3c3b26dc9c814c184269c06ec27460bfa6d9c0269d1eb07c09e7',
      'pet-rainbow-fx-v137.js':'62b353eb760c48b0ccdf6770ac915a9972b594aa81cdcf58270ce630c33bb7ce',
      'pet-mist-fx-v139.js':'d489c5d34e567470d5a41cdb1263c80ad441db2a2658dbbe43989b3353e0fa99',
      'pet-ascension-fx.js':'2a472e9095ee825e027d2c5a48fe54c0f3cca455e4ed15518d60006e779d7ee1'
    })
  });
  const finite=(value,fallback)=>Number.isFinite(Number(value))?Number(value):fallback;
  const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
  const stageOf=value=>Number(value)===4?4:clamp(Math.floor(finite(value,1)),1,3);
  const qualityOf=value=>['low','medium','high'].includes(value)?value:null;

  function create(options={}) {
    const T=options.THREE||global.THREE,petRoot=options.petRoot||options.parent;
    if(!T?.Group||!petRoot?.getWorldPosition)throw new Error('恢复化境特效需要现有 THREE 和宠物根节点。');
    for(const name of ['SpiritPetWaterFX','SpiritPetFlameFX','SpiritPetRadianceFX','SpiritPetInfernoFX','SpiritPetStormFX','SpiritPetVerdantFX','SpiritPetFrostFX','SpiritPetRainbowFX','SpiritPetMistFX','SpiritPetAscensionFX','SpiritPetEyeFX']){
      if(!global[name]?.create)throw new Error('旧版化境特效模块尚未准备好：'+name);
    }
    const family=ALIASES[options.family]||options.family||'fox';
    if(!Object.prototype.hasOwnProperty.call(global.SpiritPetAscensionFX.profiles,family))throw new Error('未知化境特效族系：'+family);
    let scene=options.scene;
    if(!scene){scene=petRoot;while(scene.parent)scene=scene.parent;}
    if(!scene?.add)throw new Error('恢复化境特效需要现有场景。');
    const software=!!options.software||!T.InstancedMesh;
    const inferredSize=options.model?.userData?.petFinalPlacement?.unit||finite(options.height,.8)/.8;
    let size=clamp(finite(options.size,inferredSize),.1,12),height=clamp(finite(options.height,size*.8),.05,16);
    let stage=stageOf(options.stage===undefined?4:options.stage),enabled=options.visible!==false;
    let resting=false,paused=false,reducedMotion=!!options.reducedMotion,scale=1;
    let requestedQuality=qualityOf(options.quality)||(software?'low':'high');
    let viewport=finite(options.viewportHeight,900),clock=0,absoluteTime=null,rebase=false,currentClip=null,disposed=false;
    const anchor=new T.Group();anchor.name='restored-v119-'+family+'-world-fx';
    anchor.userData.petAscensionFX=true;anchor.userData.petRestoredFX=121;anchor.userData.fxSourceVersion=139;
    anchor.matrixAutoUpdate=false;scene.add(anchor);
    const origin=new T.Vector3(),worldScale=new T.Vector3(),identity=new T.Quaternion();
    const desiredWorld=new T.Matrix4(),lastWorld=new T.Matrix4();let hasWorld=false;

    function syncWorldFrame(){
      petRoot.updateWorldMatrix(true,false);scene.updateWorldMatrix(true,false);
      petRoot.getWorldPosition(origin);worldScale.setFromMatrixScale(petRoot.matrixWorld);
      if(options.groundHeightAt){
        const ground=options.groundHeightAt(origin.x,origin.z);
        if(Number.isFinite(ground))origin.y=ground;
      }
      // The effect owns a separate world frame. Neither the model's turn nor a
      // rotated/sheared scene ancestor becomes a rotation of the whole aura.
      desiredWorld.compose(origin,identity,worldScale);
      const changed=!hasWorld||!lastWorld.equals(desiredWorld);
      anchor.matrix.copy(scene.matrixWorld).invert().multiply(desiredWorld);
      anchor.matrixWorldNeedsUpdate=true;anchor.updateWorldMatrix(false,true);
      lastWorld.copy(desiredWorld);hasWorld=true;return changed;
    }
    let source=null,eye=null;
    function updateEyes(state={}){
      // Read the final pose after its mixer/gait update. The eyelid joints are
      // animated with near-zero scales; the eye layer attaches to Head instead.
      const motion=global.SpiritPetFinalMotion?.get?.(options.model)?.getStatus?.()
        ||options.motionController?.getStatus?.()||{};
      return eye?.update({time:clock,stage,visible:enabled,paused,reducedMotion,resting,scale,size,height,visibilityGain:source?.getVisibilityGain?.()||1,
        sleepBlend:state.sleepBlend??motion.sleepBlend??(resting?1:0),
        closedEyes:state.closedEyes??motion.closedEyes??resting,
        currentClip:state.currentClip??motion.currentClip??currentClip})||false;
    }
    function createSource(){
      source?.dispose();eye?.dispose();
      syncWorldFrame();
      source=global.SpiritPetAscensionFX.create({THREE:T,parent:anchor,camera:options.camera,
        family,stage,size,height,viewportHeight:viewport,software,reducedMotion,visible:enabled,model:options.model,petRoot});
      if(!source.supported)throw new Error('旧版化境特效初始化失败。');
      anchor.visible=enabled&&stage===4;
      source.update({time:clock,stage,visible:enabled,resting,scale,size,height,viewportHeight:viewport,reducedMotion});
      eye=global.SpiritPetEyeFX.create({...options,THREE:T,scene,petRoot,family,
        effectFamily:family==='fox'?'deer':family==='deer'?'fox':family,stage,size,height,software,reducedMotion});
      updateEyes();
    }
    createSource();

    function applyState(state){
      let changed=false;
      if(state.visible!==undefined&&enabled!==!!state.visible){enabled=!!state.visible;rebase=true;changed=true;}
      if(state.stage!==undefined){const next=stageOf(state.stage);if(next!==stage){stage=next;rebase=true;changed=true;}}
      if(state.resting!==undefined&&resting!==!!state.resting){resting=!!state.resting;changed=true;}
      if(state.paused!==undefined&&paused!==!!state.paused){paused=!!state.paused;changed=true;}
      if(state.scale!==undefined){const next=clamp(finite(state.scale,scale),.01,4);if(next!==scale){scale=next;changed=true;}}
      if(state.size!==undefined){const next=clamp(finite(state.size,size),.1,12);if(next!==size){size=next;changed=true;}}
      if(state.height!==undefined){const next=clamp(finite(state.height,height),.05,16);if(next!==height){height=next;changed=true;}}
      if(qualityOf(state.quality))requestedQuality=state.quality;
      if(state.viewportHeight!==undefined)viewport=Math.max(1,finite(state.viewportHeight,viewport));
      if(state.currentClip!==undefined)currentClip=state.currentClip;
      if(state.reducedMotion!==undefined&&reducedMotion!==!!state.reducedMotion){
        // Keep the same live ceremony and resources. Its own low-motion
        // transition freezes the current phase and gently resumes from it.
        reducedMotion=!!state.reducedMotion;rebase=true;changed=true;
      }
      return changed;
    }
    function update(deltaOrState=0,input={}){
      if(disposed)return false;
      let state=input,delta=0;
      if(deltaOrState&&typeof deltaOrState==='object'){
        state=deltaOrState;
        if(Number.isFinite(state.time)){
          delta=absoluteTime===null?0:Math.max(0,state.time-absoluteTime);absoluteTime=state.time;
        }else delta=Math.max(0,finite(state.delta,0));
      }else delta=Math.max(0,finite(deltaOrState,0));
      let changed=applyState(state);
      anchor.visible=enabled&&stage===4;
      if(!anchor.visible){
        source.update({time:clock,stage,visible:enabled,resting,scale,size,height,viewportHeight:viewport,reducedMotion});
        changed=updateEyes(state)||changed;rebase=true;return changed;
      }
      changed=syncWorldFrame()||changed;
      // Reappearing pets never consume the hidden interval. A zero-time call
      // still updates camera billboarding and sleep dimming, without animation.
      if(rebase){delta=0;rebase=false;}
      changed=source.update({time:clock,stage,visible:enabled,resting,scale,size,height,viewportHeight:viewport,reducedMotion})||changed;
      if(paused||reducedMotion)delta=0;
      let remaining=Math.min(delta,.25);
      while(remaining>1e-9){
        const step=Math.min(.1,remaining);clock+=step;remaining-=step;
        changed=source.update({time:clock,stage,visible:enabled,resting,scale,size,height,viewportHeight:viewport,reducedMotion})||changed;
      }
      return updateEyes(state)||changed;
    }
    function setEnabled(value){return update(0,{visible:value});}
    function setStage(value){return update(0,{stage:value});}
    function setQuality(value){
      if(disposed||!qualityOf(value))return false;
      const changed=requestedQuality!==value;requestedQuality=value;return changed;
    }
    function setViewport(widthOrHeight,viewportHeight){
      if(disposed)return;
      viewport=Math.max(1,finite(viewportHeight===undefined?widthOrHeight:viewportHeight,viewport));
      // The next zero-time refresh also reevaluates distant-view readability.
      // Resize never creates particles or advances the shared animation clock.
    }
    function emitClip(name){if(!disposed&&typeof name==='string')currentClip=name;return false;}
    function reset(){
      if(disposed)return;
      clock=0;absoluteTime=null;rebase=false;currentClip=null;createSource();
    }
    function getStatus(){
      const status=source.getStatus(),eyeStatus=eye?.getStatus()||null;
      return {...status,version:121,effectRevision:139,sourceRevision:status.version,restoredFromVersion:119,assetSet:'garden-elemental-v139',
        eyeEffectRevision:138,eyeFX:eyeStatus,totalDrawCalls:status.drawCalls+(eyeStatus?.drawCalls||0),
        worldSpace:true,independentHeading:true,quality:software?'low':'high',requestedQuality,
        // Small fixed batches keep all seven themes practical in the garden.
        qualityProfile:software?'v139-canvas':'v139-webgl',viewport,time:status.phase,clock,
        activeParticles:status.active?status.particleCount:0,maxParticles:status.particleCount,
        currentClip,paused,groundMarks:0,scheduled:0,worldOrigin:origin.toArray()};
    }
    function getDebugState(){
      const parts=[];anchor.traverse(node=>{if(node.isMesh)parts.push({name:node.name,part:node.userData.fxPart,
        instances:node.isInstancedMesh?node.count:1,position:node.getWorldPosition(new T.Vector3()).toArray()});});
      return {...getStatus(),worldLayerParentIsScene:anchor.parent===scene,sourceRootCount:anchor.children.length,
        sourceModules:SOURCE.modules,eyeFX:eye?.getDebugState()||null,parts};
    }
    function dispose(){
      if(disposed)return;
      disposed=true;eye?.dispose();source.dispose();anchor.removeFromParent();anchor.clear();
    }
    return {supported:true,update,updateFromMotion:update,setEnabled,setStage,setQuality,setViewport,emitClip,
      emit(){return false;},reset,dispose,getStatus,getDebugState,get worldLayer(){return anchor;}};
  }
  global.SpiritPetRestoredFX=Object.freeze({version:121,effectRevision:139,eyeEffectRevision:138,restoredFromVersion:119,source:SOURCE,create});
})(typeof window!=='undefined'?window:globalThis);
