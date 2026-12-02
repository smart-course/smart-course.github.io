/* v157 / Three r160: feline stretches and restrained, forward-facing roars.
 * Life owns the gesture clock, jaw and upper-body pose. This controller keeps
 * the real four-foot support while the torso moves, and gives each forepaw a
 * short lift/place/hold/recover path. Source meshes and joint lengths stay put.
 */
(function(global){
  'use strict';
  const states=new WeakMap(),TAU=Math.PI*2;
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
  const finite=(v,f=0)=>Number.isFinite(v)?v:f;
  const ease=v=>{v=clamp(v);return v*v*(3-2*v);};
  const window=(p,a=.16,b=.82)=>ease(p/a)*(1-ease((p-b)/(1-b)));
  const pulse=(p,a,b)=>p<=a||p>=b?0:Math.sin(Math.PI*(p-a)/(b-a))**2;
  const normalized=n=>String(n).toLowerCase().replace(/[^a-z0-9]/g,'');
  const kinds=Object.freeze(['stretch','roar']);
  const extraFields=Object.freeze(['tigerSupport','tigerPawLiftL','tigerPawReachL','tigerPawLiftR','tigerPawReachR','tigerStretch','tigerRoar','tigerBodyForward']);
  function sample(kind,progress,seed=.37,stage=1){
    const p=clamp(finite(progress)),young=Number(stage)===1;
    const out={headPitch:0,headYaw:0,headRoll:0,neckPitch:0,neckYaw:0,bodyPitch:0,bodyDrop:0,spinePitch:0,chestPitch:0,chestDrop:0,openness:0,chew:0,roar:0,yawn:0,eyeClosure:0};
    for(const key of extraFields)out[key]=0;
    if(p<=0||p>=1||!kinds.includes(kind))return out;
    const support=window(p,.12,.89);out.tigerSupport=support;
    if(kind==='stretch'){
      out.tigerStretch=support;
      // The two paws arrive before the lowest chest pose. The body then rises
      // before they lift again and return to their original contact points.
      for(const side of['L','R']){
        const delay=(side===(seed<.5?'L':'R')?0:.026),start=.055+delay,back=.775+delay;
        const reach=ease((p-start)/.16)*(1-ease((p-(back+.025))/.13));
        out['tigerPawReach'+side]=(young?.031:.085)*reach;
        out['tigerPawLift'+side]=(young?.014:.018)*(pulse(p,start,start+.22)+.86*pulse(p,back,back+.17));
      }
      const bow=ease((p-.24)/.20)*(1-ease((p-.60)/.19));
      out.bodyPitch=(young?.085:.025)*bow;
      const extended=Math.max(out.tigerPawReachL,out.tigerPawReachR)/(young?.031:.085);
      // Keep a little reach clearance until the last paw has returned. Rising
      // completely while both paws are still far forward would lock a short
      // foreleg and lift its toes before the intentional recovery step.
      out.bodyDrop=(young?.021:.026)*bow+(young?.006:.022)*extended*(1-bow);
      out.tigerBodyForward=(young?.008:.005)*bow;
      if(young)out.headPitch=-.10*bow;
      else{out.spinePitch=.25*bow;out.chestPitch=.035*bow;out.neckPitch=-.16*bow;out.headPitch=-.15*bow;}
      // Keep the muzzle looking ahead over the planted paws; a stretch is not
      // a grazing motion, and does not borrow the yawn's mouth or closed eyes.
      out.headYaw=.010*Math.sin(Math.PI*p)*bow*(seed<.5?-1:1);
    }else{
      out.tigerRoar=support;
      const gather=window(p,.23,.72),call=ease((p-.17)/.14)*(1-ease((p-.66)/.23));
      const breath=.5+.5*Math.sin(TAU*(p-.29)*2.3+.4);
      out.openness=(young?.84:1)*(.78+.19*breath)*call;out.roar=call;
      out.bodyPitch=(young?.025:.015)*gather;out.bodyDrop=(young?.012:.010)*gather;
      out.tigerBodyForward=(young?.007:.014)*gather;
      if(!young){out.spinePitch=-.008*call;out.chestPitch=-.012*call;out.neckPitch=.080*call;}
      out.headPitch=(young?.030:.025)*call+.006*(breath-.5)*call;
      out.headYaw=.012*Math.sin(Math.PI*p)*call*(seed<.5?-1:1);
    }
    return out;
  }
  function create(model,options={}){
    if(states.has(model))return states.get(model);
    const T=options.THREE||global.THREE,spec=options.spec||model?.userData?.petFinal;
    if(!T||spec?.family!=='tiger')return null;
    const sourceHeight=Math.max(.1,finite(options.sourceHeight,1)),bones={};
    model.traverse(n=>{if(n.isBone)bones[normalized(n.name)]=n;});
    const body=bones.hips||bones.body,legs=[];
    for(const id of['FL','FR','HL','HR']){
      const key=id.toLowerCase(),old=(id[0]==='F'?'legf':'legb')+id[1].toLowerCase();
      const upper=bones[key+'upper']||bones[old],lower=bones[key+'lower']||bones[old+'lower'],foot=bones[key+'foot']||bones[old+'foot'];
      if(upper&&lower&&foot)legs.push({id,upper,lower,foot,front:id[0]==='F',points:[]});
    }
    if(!body||legs.length!==4)return null;
    const saved=new Map(),modelQ=new T.Quaternion(),modelScale=new T.Vector3(),parentQ=new T.Quaternion(),q=new T.Quaternion();
    const inverse=new T.Matrix4(),up=new T.Vector3(),forward=new T.Vector3(),point=new T.Vector3(),point2=new T.Vector3(),axis=new T.Vector3();
    const hip=new T.Vector3(),knee=new T.Vector3(),ankle=new T.Vector3(),target=new T.Vector3(),delta=new T.Vector3(),direction=new T.Vector3(),pole=new T.Vector3(),wantedKnee=new T.Vector3(),wantedAnkle=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3();
    const worldFootQ=new T.Quaternion(),worldUpperQ=new T.Quaternion(),worldLowerQ=new T.Quaternion(),anchorQ=new T.Quaternion();
    model.updateWorldMatrix(true,true);inverse.copy(model.matrixWorld).invert();
    // Read the repaired rig's real soles once. An ankle pivot is usually above
    // the toes, so using the pivot itself as a floor target would sink the paw.
    const byFoot=new Map(legs.map(leg=>[leg.foot,leg]));
    model.traverse(mesh=>{
      if(!mesh.isSkinnedMesh||mesh.userData.petMouthV148||mesh.userData.petBlinkSurface)return;
      const si=mesh.geometry.attributes.skinIndex,sw=mesh.geometry.attributes.skinWeight;if(!si||!sw)return;mesh.skeleton.update();
      for(let i=0;i<si.count;i++)for(let c=0;c<4;c++){
        const leg=byFoot.get(mesh.skeleton.bones[si.getComponent(i,c)]);if(!leg||sw.getComponent(i,c)<.85)continue;
        mesh.getVertexPosition(i,point).applyMatrix4(mesh.matrixWorld).applyMatrix4(inverse);leg.points.push(point.clone());break;
      }
    });
    for(const leg of legs){
      const floor=leg.points.length?Math.min(...leg.points.map(p=>p.y)):leg.foot.getWorldPosition(point).applyMatrix4(inverse).y;
      const low=leg.points.filter(p=>p.y<floor+sourceHeight*.008),contact=new T.Vector3();
      if(low.length){for(const p of low)contact.add(p);contact.multiplyScalar(1/low.length);contact.y=floor;}
      else leg.foot.getWorldPosition(contact).applyMatrix4(inverse);
      leg.sole=leg.foot.worldToLocal(model.localToWorld(contact.clone()));
      leg.solePoints=low.map(p=>leg.foot.worldToLocal(model.localToWorld(p.clone())));
      leg.origin=new T.Vector3();leg.orientation=new T.Quaternion();leg.current=new T.Vector3();leg.currentQ=new T.Quaternion();
      leg.target=new T.Vector3();leg.actual=new T.Vector3();leg.error=0;leg.l1=0;leg.l2=0;
      delete leg.points;
    }
    let disposed=false,active=false,kind='',anchorKind='',support=0,reachError=0,anchored=false;
    function save(bone){if(!saved.has(bone))saved.set(bone,{p:bone.position.clone(),q:bone.quaternion.clone(),s:bone.scale.clone()});}
    function beforeMixer(){for(const[bone,base]of saved){bone.position.copy(base.p);bone.quaternion.copy(base.q);bone.scale.copy(base.s);}saved.clear();}
    function setWorldQ(bone,value){bone.quaternion.copy(bone.parent.getWorldQuaternion(parentQ).invert()).multiply(value).normalize();bone.updateWorldMatrix(false,true);}
    function solve(leg,contact,orientation,scale){
      for(const bone of[leg.upper,leg.lower,leg.foot])save(bone);
      leg.upper.getWorldPosition(hip);leg.lower.getWorldPosition(knee);leg.foot.getWorldPosition(ankle);
      const l1=hip.distanceTo(knee),l2=knee.distanceTo(ankle);leg.l1=l1;leg.l2=l2;
      if(l1<1e-5||l2<1e-5)return;
      target.copy(contact).sub(a.copy(leg.sole).multiplyScalar(scale).applyQuaternion(orientation));
      delta.copy(target).sub(hip);const raw=delta.length(),distance=clamp(raw,Math.abs(l1-l2)+1e-6,(l1+l2)*.9997);
      direction.copy(delta).normalize();if(direction.lengthSq()<.5)direction.copy(up).negate();
      // Preserve a usable authored bend plane. Near extension, front elbows
      // bend rearward and hind knees forward in model space.
      a.copy(ankle).sub(hip).normalize();pole.copy(knee).sub(hip).addScaledVector(a,-b.copy(knee).sub(hip).dot(a));
      if(pole.lengthSq()<l1*l1*.0004)pole.copy(forward).multiplyScalar(leg.front?-1:1);
      pole.addScaledVector(direction,-pole.dot(direction));if(pole.lengthSq()<1e-9)pole.copy(forward).multiplyScalar(leg.front?-1:1);pole.normalize();
      const along=(l1*l1-l2*l2+distance*distance)/(2*distance),away=Math.sqrt(Math.max(0,l1*l1-along*along));
      wantedKnee.copy(hip).addScaledVector(direction,along).addScaledVector(pole,away);wantedAnkle.copy(hip).addScaledVector(direction,distance);
      leg.upper.getWorldQuaternion(worldUpperQ);q.setFromUnitVectors(a.copy(knee).sub(hip).normalize(),b.copy(wantedKnee).sub(hip).normalize()).multiply(worldUpperQ);setWorldQ(leg.upper,q);
      leg.lower.getWorldPosition(knee);leg.foot.getWorldPosition(ankle);leg.lower.getWorldQuaternion(worldLowerQ);
      q.setFromUnitVectors(a.copy(ankle).sub(knee).normalize(),b.copy(wantedAnkle).sub(knee).normalize()).multiply(worldLowerQ);setWorldQ(leg.lower,q);setWorldQ(leg.foot,orientation);
      leg.error=Math.max(0,raw-distance);reachError=Math.max(reachError,leg.error);
      leg.target.copy(contact);leg.actual.copy(leg.sole).applyMatrix4(leg.foot.matrixWorld);
    }
    function update(pose={},input={},sample={}){
      if(disposed)return;
      support=clamp(finite(pose.tigerSupport));kind=finite(pose.tigerStretch)>1e-8?'stretch':finite(pose.tigerRoar)>1e-8?'roar':'';active=!!kind&&support>1e-8;reachError=0;
      if(!active){anchored=false;anchorKind='';return;}
      model.updateWorldMatrix(true,true);model.getWorldQuaternion(modelQ);model.getWorldScale(modelScale);inverse.copy(model.matrixWorld).invert();
      const scale=Math.max(.0001,Math.abs(modelScale.y)),busy=(input.mode&&input.mode!=='Idle')||input.turning===true;
      up.set(0,1,0).applyQuaternion(modelQ);forward.set(0,0,1).applyQuaternion(modelQ);
      for(const leg of legs){leg.current.copy(leg.sole).applyMatrix4(leg.foot.matrixWorld);leg.foot.getWorldQuaternion(leg.currentQ);}
      if(!anchored||anchorKind!==kind){
        for(const leg of legs){leg.origin.copy(leg.current).applyMatrix4(inverse);leg.orientation.copy(modelQ).invert().multiply(leg.currentQ);}
        anchored=true;anchorKind=kind;
      }
      // Navigation can rotate or move the model while an interrupted gesture
      // settles. Anchors are model-relative; during travel the current gait
      // contact becomes the base instead of sticking to an old world point.
      const forwardAmount=clamp(finite(pose.tigerBodyForward),-.02,.025);
      if(forwardAmount){save(body);axis.copy(forward).applyQuaternion(body.parent.getWorldQuaternion(parentQ).invert());body.position.addScaledVector(axis,forwardAmount*sourceHeight);body.updateWorldMatrix(false,true);}
      for(const leg of legs){
        const side=leg.id[1],lift=leg.front?clamp(finite(pose['tigerPawLift'+side]),0,.035):0,reach=leg.front?clamp(finite(pose['tigerPawReach'+side]),0,.10):0;
        point.copy(busy?leg.current:leg.origin);if(!busy)point.applyMatrix4(model.matrixWorld);
        point.addScaledVector(up,lift*sourceHeight*scale).addScaledVector(forward,reach*sourceHeight*scale);point.lerp(leg.current,1-support);
        anchorQ.copy(busy?leg.currentQ:modelQ);if(!busy)anchorQ.multiply(leg.orientation);worldFootQ.copy(leg.currentQ).slerp(anchorQ,support);
        // Bound the complete measured sole polygon against the actual ground.
        let ground=finite(options.groundHeightAt?.(point.x,point.z),finite(input.groundHeight,-Infinity));
        if(Number.isFinite(ground))for(const sole of leg.solePoints){point2.copy(sole).sub(leg.sole).multiplyScalar(scale).applyQuaternion(worldFootQ);const at=finite(options.groundHeightAt?.(point.x+point2.x,point.z+point2.z),ground);point.y=Math.max(point.y,at-point2.y);}
        solve(leg,point,worldFootQ,scale);
      }
      model.updateMatrixWorld(true);
    }
    function dispose(){if(disposed)return;beforeMixer();disposed=true;active=false;anchored=false;states.delete(model);}
    const controller={version:157,beforeMixer,update,dispose,getOwnedGeometries:()=>[],getStatus:()=>({version:157,family:'tiger',stage:Number(spec.stage)||1,kind,active,support,anchored,reachError,sourceHeight,
      forelegs:legs.filter(l=>l.front).map(l=>l.id[1]),ownedBones:[...saved.keys()].map(b=>b.name),legs:legs.map(l=>({id:l.id,target:l.target.toArray(),actual:l.actual.toArray(),reachError:l.error,upperLength:l.l1,lowerLength:l.l2})),disposed})};
    states.set(model,controller);return controller;
  }
  global.SpiritPetTigerHabits=Object.freeze({version:157,kinds,extraFields,sample,create,get:model=>states.get(model)||null});
})(typeof window!=='undefined'?window:globalThis);
