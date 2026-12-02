/* v157 / Three r160: reference-led tiger stretches/roars and balanced qilin rears.
 * Presentation time belongs to the visible scene. No wall-clock timers, saved
 * hunger changes, navigation targets or fixed synchronized action loops. */
(function(global){
  'use strict';
  const states=new WeakMap(),TAU=Math.PI*2;
  const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
  const finite=(n,f=0)=>Number.isFinite(n)?n:f;
  const ease=n=>{n=clamp(n);return n*n*(3-2*n);};
  const pulse=(p,a,b)=>p<=a||p>=b?0:Math.sin(Math.PI*(p-a)/(b-a))**2;
  const window=(p,a=.18,b=.73)=>ease(p/a)*(1-ease((p-b)/(1-b)));
  const extraFields=[...(global.SpiritPetDragonArms?.extraFields||[]),...(global.SpiritPetQilinHabits?.extraFields||[]),...(global.SpiritPetTigerHabits?.extraFields||[])];
  const extraZero=Object.fromEntries(extraFields.map(key=>[key,0]));
  const empty=()=>({openness:0,chew:0,roar:0,yawn:0,eyeClosure:0,headPitch:0,headYaw:0,headRoll:0,neckPitch:0,neckYaw:0,bodyPitch:0,bodyDrop:0,spinePitch:0,chestPitch:0,chestDrop:0,...extraZero});
  const poseFields=['headPitch','headYaw','headRoll','neckPitch','neckYaw','bodyPitch','bodyDrop','spinePitch','chestPitch','chestDrop'];
  const kinds=Object.freeze({fox:'chew',dragon:'roar',phoenix:'bird_look',qilin:'hoof_paw',tiger:'yawn',deer:'graze',rabbit:'graze'});
  const signatureKinds=Object.freeze({dragon:['roar'],tiger:['yawn','stretch','roar'],qilin:['hoof_paw','head_shake','sniff','rear','roar']});
  let serial=0;
  function rng(options){
    if(typeof options.lifeRandom==='function')return()=>clamp(finite(options.lifeRandom(),.5),0,.9999999);
    let state=Number.isFinite(options.lifeSeed)?options.lifeSeed>>>0:((Math.random()*4294967296)^(++serial*2246822519))>>>0;
    return()=>{state=(state+0x6D2B79F5)>>>0;let n=state;n=Math.imul(n^(n>>>15),n|1);n^=n+Math.imul(n^(n>>>7),n|61);return((n^(n>>>14))>>>0)/4294967296;};
  }
  // The bird fixes its gaze briefly before looking elsewhere. The transitions
  // are quick and eased; a continuous sine wave would read as head shaking.
  function gaze(p,side){
    const keys=[[0,0],[.10,-.72],[.29,-.72],[.38,.92],[.63,.92],[.74,.24],[.86,.24],[1,0]];
    for(let i=1;i<keys.length;i++)if(p<=keys[i][0]){const a=keys[i-1],b=keys[i];return(a[1]+(b[1]-a[1])*ease((p-a[0])/(b[0]-a[0])))*side;}
    return 0;
  }
  function gesture(kind,p,seed,family,stage){
    const out=empty(),w=window(p),phase=seed*TAU,young=stage===1;
    if(family==='qilin'&&global.SpiritPetQilinHabits?.kinds.includes(kind)){
      return Object.assign(out,global.SpiritPetQilinHabits.sample(kind,p,seed,stage));
    }
    if(family==='tiger'&&global.SpiritPetTigerHabits?.kinds.includes(kind)){
      return Object.assign(out,global.SpiritPetTigerHabits.sample(kind,p,seed,stage));
    }
    if(kind==='yawn'){
      // A slow intake, broad held opening and softer exhale distinguish the
      // yawn from a roar. The fitted mouth closes before the sleepy eyes reopen.
      const open=ease((p-.10)/.30)*(1-ease((p-.66)/.30));
      out.openness=(young?.97:1)*open;
      out.yawn=open;
      out.eyeClosure=.87*ease((p-.07)/.22)*(1-ease((p-.76)/.24));
      out.headPitch=-(young?.105:.16)*window(p,.31,.71)+.014*pulse(p,.85,1);
      out.neckPitch=-(young?.025:.055)*w;
      out.headRoll=.024*Math.sin(p*Math.PI)*w*(seed<.5?-1:1);
    }else if(kind==='roar'){
      const open=ease((p-.10)/.19)*(1-ease((p-.62)/.29));
      out.openness=open*(young?.66:.94)*(1-.035*Math.sin(p*TAU*3.1+phase));out.roar=open;
      out.headPitch=-(young?.075:.13)*window(p,.24,.67);out.neckPitch=-(family==='dragon'&&stage>=3?.12:.055)*w;
      out.headRoll=.012*Math.sin(p*TAU)*w;
      if(family==='dragon')Object.assign(out,global.SpiritPetDragonArms?.sample(p,seed,stage)||{});
    }else if(kind==='graze'){
      const down=window(p,.25,.72),nibble=window(p,.34,.66);
      const bite=(.5+.5*Math.sin(p*TAU*(family==='rabbit'?8.6:5.7)+phase))**2;
      out.openness=(.065+.21*bite)*nibble;out.chew=Math.sin(p*TAU*5.7+phase)*nibble*(family==='deer'?.52:.27);
      out.headPitch=(family==='deer'?(young?.90:.15):young?.74:stage===2?.50:.32)*down;
      out.neckPitch=(family==='deer'&&!young?.70:0)*down;
      out.bodyPitch=(family==='deer'?(young?.42:.25):young?.35:stage===2?.84:1.0)*down;
      out.bodyDrop=(family==='deer'?(young?.05:.025):young?0:stage===2?.035:.06)*down;
      if(family==='deer'&&!young){out.spinePitch=.22*down;out.chestPitch=.28*down;out.chestDrop=.035*down;}
      out.headPitch+=.015*Math.sin(p*TAU*6.4+phase)*nibble;
      out.headYaw=.035*Math.sin(p*TAU*1.7+phase)*down;
    }else if(kind==='chew'||kind==='eating'){
      const bite=(.5+.5*Math.sin(p*TAU*(3.7+seed*.7)+phase))**2;
      out.openness=(.045+.235*bite)*w;out.chew=Math.sin(p*TAU*(3.7+seed*.7)+phase+.62)*w*(family==='fox'?.65:.33);
      out.headPitch=.025*w+.012*bite*w;out.headYaw=.015*Math.sin(p*TAU*.6+phase)*w;
    }else if(kind==='bird_look'){
      const look=gaze(p,seed<.5?-1:1);
      out.headYaw=look*(young?.36:.30);out.neckYaw=look*.11;
      out.headPitch=.045*pulse(p,.06,.23)-.035*pulse(p,.36,.52);
      out.headRoll=-look*.026;
      out.openness=(.23*pulse(p,.42,.57)+.14*pulse(p,.64,.74));
    }else{
      out.openness=(young?.16:.20)*pulse(p,.12,.90);out.headPitch=-.012*w;
    }
    return out;
  }
  function create(model,options={}){
    if(states.has(model))return states.get(model);
    const T=options.THREE||global.THREE,spec=options.spec||model?.userData?.petFinal||model?.userData?.petRestoredRabbit||model?.userData?.petRestoredDeer;
    if(!T||!spec||!kinds[spec.family])return null;
    const family=spec.family,stage=Number(spec.stage)||1,bones={};
    model.traverse(n=>{if(n.isBone)bones[n.name.toLowerCase().replace(/[^a-z0-9]/g,'')]=n;});
    const head=bones.head,neck=bones.neck,body=bones.body||bones.hips,spine=bones.spine,chest=bones.chest,random=rng(options),saved=new Map();
    const sourceHeight=Math.max(.1,finite(options.sourceHeight,1));
    // The infant dragon has no authored arm joints. Its instance-owned hand
    // rig must be fitted before the jaw copies skin weights from that geometry.
    const arms=global.SpiritPetDragonArms?.create(model,{...options,THREE:T,spec})||null;
    const hooves=global.SpiritPetQilinHabits?.create(model,{...options,THREE:T,spec})||null;
    const tiger=global.SpiritPetTigerHabits?.create(model,{...options,THREE:T,spec})||null;
    const mouth=global.SpiritPetMouth?.create(model,{...options,THREE:T,spec})||null;
    const modelQ=new T.Quaternion(),parentQ=new T.Quaternion(),rotation=new T.Quaternion(),axis=new T.Vector3(),point=new T.Vector3();
    const xAxis=new T.Vector3(1,0,0),yAxis=new T.Vector3(0,1,0),zAxis=new T.Vector3(0,0,1);
    // The muzzle alone misses a lowered antler or a round rabbit's belly.
    // Retain surface extrema in small anatomical cells once; a grazing frame
    // skins only these representatives, not the full source mesh.
    const floorProbes=[],probeMeshes=new Set();
    if(family==='deer'||family==='rabbit'){
      model.updateWorldMatrix(true,true);model.updateMatrixWorld(true);
      const inverse=model.matrixWorld.clone().invert(),cells=new Map(),v=new T.Vector3(),cell=sourceHeight*.105;
      model.traverse(mesh=>{
        if(!mesh.isSkinnedMesh||mesh.userData.petMouthV148)return;
        const si=mesh.geometry.attributes.skinIndex,sw=mesh.geometry.attributes.skinWeight;
        if(!si||!sw)return;mesh.skeleton.update();
        for(let i=0;i<si.count;i++){
          let limb=0,headWeight=0,neckWeight=0;
          for(let k=0;k<4;k++){
            const name=String(mesh.skeleton.bones[si.getComponent(i,k)]?.name||'').toLowerCase(),w=sw.getComponent(i,k);
            if(/leg|upper|lower|foot|hoof/.test(name))limb+=w;
            if(/head|ear|antler|horn/.test(name))headWeight+=w;else if(/neck/.test(name))neckWeight+=w;
          }
          if(limb>.35)continue;
          mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld).applyMatrix4(inverse);
          const region=headWeight>.35?'head':neckWeight>.30?'neck':'body';
          const key=mesh.id+':'+region+':'+Math.floor(v.x/cell)+':'+Math.floor(v.z/cell);
          let group=cells.get(key);if(!group){group={low:null,high:null};cells.set(key,group);}
          const item={mesh,index:i,y:v.y};
          if(!group.low||v.y<group.low.y)group.low=item;
          if(!group.high||v.y>group.high.y)group.high=item;
        }
      });
      for(const group of cells.values())for(const item of new Set([group.low,group.high])){floorProbes.push(item);probeMeshes.add(item.mesh);}
    }
    const expressive=!!signatureKinds[family],firstWait=()=>expressive?2.6+random()*2.6:4.6+random()*5.4;
    let disposed=false,elapsed=0,next=firstWait(),event=null,count=0,release=null,last=empty(),activeKind='',source='idle',progress=0,previousKind='';
    let choiceBag=[];
    let suppressed=false,wasSuppressed=false,groundLimited=false,manualKind='';
    const wait=()=>count===0&&elapsed===0?firstWait():family==='dragon'?5.5+random()*4:family==='tiger'?6+random()*5:family==='qilin'?6+random()*5:family==='phoenix'?6+random()*9:family==='fox'?8+random()*12:family==='deer'||family==='rabbit'?10+random()*16:15+random()*22;
    function restore(){for(const[b,s]of saved){b.position.copy(s.p);b.quaternion.copy(s.q);b.scale.copy(s.s);}saved.clear();}
    function beforeMixer(){tiger?.beforeMixer?.();hooves?.beforeMixer?.();arms?.beforeMixer?.();restore();mouth?.beforeMixer?.();}
    function save(b){if(b&&!saved.has(b))saved.set(b,{p:b.position.clone(),q:b.quaternion.clone(),s:b.scale.clone()});}
    function rotate(b,a,angle){
      if(!b||Math.abs(angle)<1e-8)return;save(b);
      axis.copy(a).applyQuaternion(modelQ).applyQuaternion(b.parent.getWorldQuaternion(parentQ).invert());
      b.quaternion.premultiply(rotation.setFromAxisAngle(axis,angle));b.updateWorldMatrix(false,true);
    }
    function headPose(value,gain=1){
      model.getWorldQuaternion(modelQ);
      const lower=(bone,drop)=>{if(bone&&drop){save(bone);
        // Translate in model-space up, not a Blender bone's local axis.
        axis.copy(yAxis).applyQuaternion(modelQ).applyQuaternion(bone.parent.getWorldQuaternion(parentQ).invert());
        bone.position.addScaledVector(axis,-sourceHeight*drop*gain);bone.updateWorldMatrix(false,true);
      }};
      rotate(body,xAxis,value.bodyPitch*gain);lower(body,value.bodyDrop);
      rotate(spine,xAxis,value.spinePitch*gain);rotate(chest,xAxis,value.chestPitch*gain);lower(chest,value.chestDrop);
      rotate(neck,xAxis,value.neckPitch*gain);rotate(neck,yAxis,value.neckYaw*gain);
      rotate(head,xAxis,value.headPitch*gain);rotate(head,yAxis,value.headYaw*gain);rotate(head,zAxis,value.headRoll*gain);
      model.updateMatrixWorld(true);
    }
    function floorClearance(input){
      model.updateWorldMatrix(true,true);model.updateMatrixWorld(true);
      for(const mesh of probeMeshes)mesh.skeleton.update();
      let clearance=Infinity;
      const inspect=p=>{if(p){const ground=finite(options.groundHeightAt?.(p.x,p.z),finite(input.groundHeight,-Infinity));clearance=Math.min(clearance,p.y-ground);}};
      for(const item of floorProbes){item.mesh.getVertexPosition(item.index,point).applyMatrix4(item.mesh.matrixWorld);inspect(point);}
      inspect(mouth?.getChinPosition?.(point));inspect(mouth?.getMuzzlePosition?.(point));
      return clearance;
    }
    function cancel(){
      if(event){event=null;next=wait();}
      if(Object.values(last).some(v=>Math.abs(v)>.0001)&&!release)release={from:{...last},elapsed:0,duration:family==='qilin'&&(activeKind==='rear'||manualKind==='rear')?.58:family==='tiger'&&(activeKind==='stretch'||manualKind==='stretch')?.46:.32};
    }
    function begin(){
      // A characteristic gesture is followed by a quieter mouth movement;
      // later choices and intervals vary independently for each individual.
      let kind;
      if(!expressive)kind=count===0||random()<.64?kinds[family]:'mouth';
      else if(count===0)kind=kinds[family];
      else if(random()<.12&&previousKind!=='mouth')kind='mouth';
      else{
        if(!choiceBag.length){choiceBag=signatureKinds[family].slice();for(let i=choiceBag.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[choiceBag[i],choiceBag[j]]=[choiceBag[j],choiceBag[i]];}
          if(choiceBag.length>1&&choiceBag[0]===previousKind)[choiceBag[0],choiceBag[1]]=[choiceBag[1],choiceBag[0]];
        }
        kind=choiceBag.shift();
      }
      const seed=random();previousKind=kind;
      const duration=kind==='stretch'?5.4+random()*1.1:kind==='rear'?3.8+random()*.5:kind==='yawn'?3.6+random()*.9:kind==='hoof_paw'?3.3+random()*.8:kind==='head_shake'?2.1+random()*.6:kind==='sniff'?3+random()*.9:kind==='graze'?(family==='rabbit'?3.9:4.9)+random()*1.4:kind==='roar'?(family==='dragon'?3.2:family==='tiger'?2.9:2.5)+random()*.8:kind==='bird_look'?2.1+random()*.65:kind==='chew'?2.6+random()*.75:1.1+random()*.5;
      event={kind,seed,duration,time:0};count++;release=null;
    }
    function update(input={},sample={}){
      if(disposed)return;
      let dt=Math.max(0,finite(sample.dt,finite(input.delta)));
      const frozen=input.hidden===true||input.visible===false||input.paused===true;
      if(frozen||(!Number.isFinite(input.accumulatedElapsed)&&dt>.75))dt=0;
      dt=Math.min(dt,.35);
      const mode=input.mode||'Idle',sleep=clamp(finite(sample.sleepWeight,mode==='Sleep'?1:0));
      suppressed=!!input.reducedMotion||mode==='Sleep'||sleep>.025;
      if(frozen&&!suppressed){
        const pose=()=>headPose(last);
        if((last.bodyPitch||last.bodyDrop)&&options.plantGesture)options.plantGesture(pose,input);else pose();
        arms?.update(last);hooves?.update(last,input,sample);tiger?.update(last,input,sample);
        mouth?.update({openness:last.openness,chew:last.chew,roar:last.roar,yawn:last.yawn},sample);return;
      }
      if(wasSuppressed&&!suppressed){next=wait();event=null;release=null;}
      let value=empty(),kind='',manual='',p=0;
      if(!suppressed){
        if(dt>0)elapsed+=dt;
        const habit=String(input.habit||'');
        if(mode==='Idle'&&!input.turning){
          if(['roar','graze','chew','bird_look','mouth'].includes(habit)||family==='tiger'&&(habit==='yawn'||global.SpiritPetTigerHabits?.kinds.includes(habit))||family==='qilin'&&global.SpiritPetQilinHabits?.kinds.includes(habit))manual=habit;
          else if(family==='phoenix'&&habit==='call')manual='mouth';
          else if(input.eating)manual='eating';
        }
        const available=mode==='Idle'&&!input.turning&&!habit&&!input.eating&&(sample.regularWeight===undefined||sample.regularWeight>.90);
        if(manual){
          if(event){event=null;next=wait();}release=null;
          p=manual==='eating'?(elapsed%3.6)/3.6:clamp(finite(input.habitProgress));kind=manual;
          value=gesture(kind,p,.37,family,stage);
          // These authored clips already bow/lift the neck. Complete them with
          // the jaw rather than doubling their upper-body movement.
          if(kind==='graze'&&sample.currentClip==='Forage'||kind==='roar'&&sample.currentClip==='Roar'){
            for(const key of poseFields)value[key]=0;
          }
          source='habit';
        }else{
          if(manualKind)cancel();
          if(!available)cancel();
          else if(!event&&!release&&dt>0){next-=dt;if(next<=0)begin();}
          if(event&&available){
            if(dt>0)event.time=Math.min(event.duration,event.time+dt);
            p=event.time/event.duration;kind=event.kind;value=gesture(kind,p,event.seed,family,stage);source='spontaneous';
            if(p>=1){event=null;next=wait();value=empty();kind='';}
          }
          if(release){
            release.elapsed+=dt;const gain=1-ease(release.elapsed/release.duration);
            for(const key of Object.keys(value))value[key]=release.from[key]*gain;
            if(gain<=0)release=null;source='settling';
          }
        }
      }else{event=null;release=null;if(!wasSuppressed)next=wait();source='rest';}
      manualKind=manual;wasSuppressed=suppressed;groundLimited=false;
      mouth?.update({openness:value.openness,chew:value.chew,roar:value.roar,yawn:value.yawn},sample);
      if(!suppressed){
        const applyPose=()=>{
        headPose(value);
        // Probe the real moving muzzle when the fitted jaw supplies one. A
        // sloping garden surface can limit a dip, without lifting the animal.
        if(kind==='graze'&&(floorProbes.length||mouth?.getMuzzlePosition)){
          if(floorClearance(input)<.012){
            const bases=new Map(saved),restoreBases=()=>{for(const[b,s]of bases){b.position.copy(s.p);b.quaternion.copy(s.q);b.scale.copy(s.s);}saved.clear();};
            let low=0,high=1;
            for(let i=0;i<6;i++){const middle=(low+high)/2;restoreBases();headPose(value,middle);if(floorClearance(input)<.012)high=middle;else low=middle;}
            restoreBases();headPose(value,low);groundLimited=true;
            // Frozen/release frames must retain the bounded pose as well.
            for(const key of poseFields)value[key]*=low;
          }
        }
        };
        if((value.bodyPitch||value.bodyDrop)&&options.plantGesture)options.plantGesture(applyPose,input);else applyPose();
      }
      // Intentional hoof lifts run after the common pose/sole planting pass.
      // Empty poses also clear the subcontrollers' visible status at rest.
      arms?.update(value);hooves?.update(value,input,sample);tiger?.update(value,input,sample);
      last=value;activeKind=kind;progress=p;
    }
    function dispose(){if(disposed)return;disposed=true;tiger?.beforeMixer?.();hooves?.beforeMixer?.();arms?.beforeMixer?.();restore();mouth?.dispose();hooves?.dispose();tiger?.dispose();arms?.dispose();states.delete(model);}
    const controller={version:157,beforeMixer,update,dispose,getEyeClosure:()=>last.eyeClosure,getOwnedGeometries:()=>[...(mouth?.getOwnedGeometries?.()||[]),...(arms?.getOwnedGeometries?.()||[]),...(hooves?.getOwnedGeometries?.()||[]),...(tiger?.getOwnedGeometries?.()||[])],
      getStatus:()=>({version:157,family,stage,elapsed,count,kind:activeKind,source,progress,next,openness:last.openness,chew:last.chew,yawn:last.yawn,eyeClosure:last.eyeClosure,suppressed,groundLimited,floorProbeCount:floorProbes.length,
        head:{pitch:last.headPitch,yaw:last.headYaw,neckPitch:last.neckPitch,bodyPitch:last.bodyPitch,bodyDrop:last.bodyDrop,spinePitch:last.spinePitch,chestPitch:last.chestPitch,chestDrop:last.chestDrop},arms:arms?.getStatus?.()||null,hooves:hooves?.getStatus?.()||null,tiger:tiger?.getStatus?.()||null,mouth:mouth?.getStatus?.()||null})};
    states.set(model,controller);return controller;
  }
  global.SpiritPetLife=Object.freeze({version:157,create,get:model=>states.get(model)||null,dispose:model=>states.get(model)?.dispose()});
})(typeof window!=='undefined'?window:globalThis);
