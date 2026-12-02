/* v158 / Three r160: hoof pawing, inquisitive habits, and a collected rear.
 * The rear keeps its weight on bent hind legs while both front hooves reach
 * forward and upward, followed by a cushioned return. The two rear soles stay in their actual
 * mixer positions; rotations solve the limbs without stretching their bones.
 * Head/neck offsets belong to SpiritPetLife. This controller restores every
 * borrowed mixer pose before the next visible frame.
 * The supplied qilin has no separate ear bones: its ears follow the head; a
 * genuine ear joint, if present in a compatible rig, may receive a small flick.
 */
(function(global){
  'use strict';
  const states=new WeakMap(),TAU=Math.PI*2;
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
  const finite=(v,f=0)=>Number.isFinite(v)?v:f;
  const ease=v=>{v=clamp(v);return v*v*(3-2*v);};
  const window=(p,a=.20,b=.70)=>ease(p/a)*(1-ease((p-b)/(1-b)));
  const normalized=n=>String(n).toLowerCase().replace(/[^a-z0-9]/g,'');
  const kinds=Object.freeze(['hoof_paw','head_shake','sniff','rear']);
  const extraFields=Object.freeze(['qilinPawLiftL','qilinPawReachL','qilinPawLiftR','qilinPawReachR','qilinEarL','qilinEarR','qilinRear','qilinRearCrouch','qilinRearFoldL','qilinRearFoldR']);
  function sample(kind,progress,seed=.37,stage=1){
    const p=clamp(finite(progress)),young=Number(stage)===1,side=finite(seed,.37)<.5?'L':'R',sign=side==='L'?-1:1,w=window(p);
    const out={headPitch:0,headYaw:0,headRoll:0,neckPitch:0,neckYaw:0,openness:0};
    for(const field of extraFields)out[field]=0;
    if(p<=0||p>=1)return out;
    if(kind==='hoof_paw'){
      // Look down, lift and reach forward, gently draw the hoof back, and
      // settle on exactly the original sole. There is no stationary skating.
      const liftIn=ease((p-.12)/.21),draw=ease((p-.39)/.24),settle=ease((p-.65)/.24);
      const lift=liftIn*(1-settle)*((young?.048:.061)*(1-draw)+.014*draw);
      const reach=liftIn*((young?.033:.045)*(1-draw)-.018*draw)*(1-settle);
      out['qilinPawLift'+side]=lift;out['qilinPawReach'+side]=reach;
      out.headPitch=(young?.075:.055)*w;out.neckPitch=(young?0:.035)*w;
      out.headYaw=sign*.035*w;out.headRoll=-sign*.018*w;
    }else if(kind==='head_shake'){
      const active=window(p,.25,.64),swing=Math.sin((p-.12)*TAU*1.8)*active;
      out.headYaw=(young?.17:.21)*swing;out.neckYaw=(young?0:.050)*swing;
      out.headRoll=-.040*Math.sin((p-.16)*TAU*1.8)*active;
      out.headPitch=-.025*w+.018*Math.sin(p*TAU*2.1)*active;
      out.qilinEarL=.115*Math.sin(p*TAU*2.4)*active;
      out.qilinEarR=-.10*Math.sin((p-.055)*TAU*2.4)*active;
    }else if(kind==='sniff'){
      const breathe=window(p,.33,.70),nose=Math.sin(p*TAU*3.2)**2*breathe;
      out.headPitch=(young?.20:.13)*w+.014*nose;
      out.neckPitch=(young?0:.15)*w;
      out.headYaw=.055*Math.sin(p*TAU*.8-.4)*w;
      out.neckYaw=(young?0:.018)*Math.sin(p*TAU*.8-.4)*w;
      out.openness=.035*nose;
    }else if(kind==='rear'){
      // The forefeet unweight just before the chest rises. They lower after
      // the body starts descending, and touch down a fraction apart. These
      // independent eased tracks also settle safely when life is interrupted.
      const raised=ease((p-.15)/.22)*(1-ease((p-.61)/.24));
      const preload=Math.sin(Math.PI*clamp((p-.025)/.27))**2;
      const landing=Math.sin(Math.PI*clamp((p-.79)/.20))**2;
      out.qilinRear=raised;
      out.qilinRearCrouch=.60*preload+.42*landing;
      // The legacy Fold field names are retained as the upward-reach
      // envelopes so Life v157 can release and freeze this pose unchanged.
      out.qilinRearFoldL=ease((p-.115)/.20)*(1-ease((p-.65+(side==='L'?.012:-.012))/.24));
      out.qilinRearFoldR=ease((p-.125)/.20)*(1-ease((p-.65+(side==='R'?.012:-.012))/.24));
      // Keep the gaze forward while the withers rise; a large independent
      // neck throw would make a compact, horned animal appear unbalanced.
      out.headPitch=(young?.20:.09)*raised;
      out.neckPitch=(young?0:.19)*raised;
      out.headYaw=.018*Math.sin(p*Math.PI)*raised*(side==='L'?-1:1);
    }
    return out;
  }
  function create(model,options={}){
    if(states.has(model))return states.get(model);
    const T=options.THREE||global.THREE,spec=options.spec||model?.userData?.petFinal;
    if(!T||spec?.family!=='qilin')return null;
    const bones={};model.traverse(n=>{if(n.isBone)bones[normalized(n.name)]=n;});
    const legs=[],hindlegs=[];
    for(const side of['L','R']){
      const key=side.toLowerCase(),upper=bones['f'+key+'upper']||bones['legf'+key],lower=bones['f'+key+'lower']||bones['legf'+key+'lower'],foot=bones['f'+key+'foot']||bones['f'+key+'hoof']||bones['legf'+key+'foot'];
      if(upper&&lower&&foot)legs.push({side,upper,lower,foot});
      const hindUpper=bones['h'+key+'upper']||bones['legb'+key],hindLower=bones['h'+key+'lower']||bones['legb'+key+'lower'],hindFoot=bones['h'+key+'foot']||bones['h'+key+'hoof']||bones['legb'+key+'foot'];
      if(hindUpper&&hindLower&&hindFoot)hindlegs.push({side,upper:hindUpper,lower:hindLower,foot:hindFoot});
    }
    const body=bones.hips||bones.body,tail=bones.tail01||bones.taila||bones.tail;
    const allLegs=[...hindlegs,...legs];
    for(const leg of allLegs){leg.baseFoot=new T.Vector3();leg.baseFootQ=new T.Quaternion();leg.baseHip=new T.Vector3();}
    const ears={L:bones.earl||bones.earl01,R:bones.earr||bones.earr01};
    const saved=new Map(),modelQ=new T.Quaternion(),modelScale=new T.Vector3(),parentQ=new T.Quaternion(),q=new T.Quaternion();
    const up=new T.Vector3(),forward=new T.Vector3(),axis=new T.Vector3(),xAxis=new T.Vector3(1,0,0);
    const hip=new T.Vector3(),knee=new T.Vector3(),ankle=new T.Vector3(),target=new T.Vector3(),delta=new T.Vector3(),direction=new T.Vector3(),pole=new T.Vector3(),wantedKnee=new T.Vector3(),wantedAnkle=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3();
    const worldFootQ=new T.Quaternion(),worldUpperQ=new T.Quaternion(),worldLowerQ=new T.Quaternion();
    const rearPivot=new T.Vector3(),bodyPoint=new T.Vector3(),raiseTarget=new T.Vector3(),rearTarget=new T.Vector3(),limbPlane=new T.Vector3(),raiseDirection=new T.Vector3(),raisePole=new T.Vector3();
    const rearRotation=new T.Quaternion(),bodyWorldQ=new T.Quaternion(),raiseFootQ=new T.Quaternion();
    let sourceHeight=Math.max(.1,finite(options.sourceHeight,1)),disposed=false,activeSide='',reachError=0,lift=0,reach=0,rearWeight=0,rearAngle=0,hindContactError=0;
    function save(bone){if(bone&&!saved.has(bone))saved.set(bone,{p:bone.position.clone(),q:bone.quaternion.clone(),s:bone.scale.clone()});}
    function beforeMixer(){for(const[bone,base]of saved){bone.position.copy(base.p);bone.quaternion.copy(base.q);bone.scale.copy(base.s);}saved.clear();}
    function setWorldQ(bone,value){bone.quaternion.copy(bone.parent.getWorldQuaternion(parentQ).invert()).multiply(value).normalize();bone.updateWorldMatrix(false,true);}
    function solve(leg,liftAmount,reachAmount,scale){
      for(const bone of[leg.upper,leg.lower,leg.foot])save(bone);
      leg.upper.getWorldPosition(hip);leg.lower.getWorldPosition(knee);leg.foot.getWorldPosition(ankle);leg.foot.getWorldQuaternion(worldFootQ);
      target.copy(ankle).addScaledVector(up,liftAmount*sourceHeight*scale).addScaledVector(forward,reachAmount*sourceHeight*scale);
      solveTarget(leg,target,worldFootQ);
    }
    function solveTarget(leg,requestedTarget,requestedFootQ,preferredPole=null){
      leg.upper.getWorldPosition(hip);leg.lower.getWorldPosition(knee);leg.foot.getWorldPosition(ankle);
      const l1=hip.distanceTo(knee),l2=knee.distanceTo(ankle);
      if(l1<1e-5||l2<1e-5)return;
      delta.copy(requestedTarget).sub(hip);const raw=delta.length(),distance=clamp(raw,Math.abs(l1-l2)+1e-6,(l1+l2)*.9997);
      direction.copy(delta).normalize();if(direction.lengthSq()<.5)direction.copy(up).negate();
      // Preserve the actual bend plane when possible. A nearly straight
      // foreleg uses the same rearward elbow pole as the contact gait.
      a.copy(ankle).sub(hip).normalize();pole.copy(knee).sub(hip).addScaledVector(a,-b.copy(knee).sub(hip).dot(a));
      if(preferredPole)pole.copy(preferredPole);
      if(pole.lengthSq()<l1*l1*.0004)pole.copy(forward).negate();
      pole.addScaledVector(direction,-pole.dot(direction));if(pole.lengthSq()<1e-9)pole.copy(forward).negate();pole.normalize();
      const along=(l1*l1-l2*l2+distance*distance)/(2*distance),away=Math.sqrt(Math.max(0,l1*l1-along*along));
      wantedKnee.copy(hip).addScaledVector(direction,along).addScaledVector(pole,away);
      wantedAnkle.copy(hip).addScaledVector(direction,distance);
      leg.upper.getWorldQuaternion(worldUpperQ);
      q.setFromUnitVectors(a.copy(knee).sub(hip).normalize(),b.copy(wantedKnee).sub(hip).normalize()).multiply(worldUpperQ);setWorldQ(leg.upper,q);
      leg.lower.getWorldPosition(knee);leg.foot.getWorldPosition(ankle);leg.lower.getWorldQuaternion(worldLowerQ);
      q.setFromUnitVectors(a.copy(ankle).sub(knee).normalize(),b.copy(wantedAnkle).sub(knee).normalize()).multiply(worldLowerQ);setWorldQ(leg.lower,q);setWorldQ(leg.foot,requestedFootQ);
      reachError=Math.max(reachError,Math.max(0,raw-distance));
    }
    function rear(pose,scale){
      const weight=clamp(finite(pose.qilinRear)),crouch=clamp(finite(pose.qilinRearCrouch)),foldL=clamp(finite(pose.qilinRearFoldL)),foldR=clamp(finite(pose.qilinRearFoldR));
      if(!body||hindlegs.length!==2||legs.length!==2||Math.max(weight,crouch,foldL,foldR)<1e-7)return;
      const young=Number(spec.stage)===1,height=sourceHeight*scale;
      rearWeight=weight;rearAngle=(young?.59:.87)*weight;activeSide='both';
      // Capture actual world-space joints before moving the pelvis. In a
      // garden these points already include terrain and navigation heading.
      rearPivot.set(0,0,0);
      for(const leg of allLegs){
        for(const bone of[leg.upper,leg.lower,leg.foot])save(bone);
        leg.foot.getWorldPosition(leg.baseFoot);leg.foot.getWorldQuaternion(leg.baseFootQ);leg.upper.getWorldPosition(leg.baseHip);
      }
      for(const leg of hindlegs)rearPivot.add(leg.baseHip);rearPivot.multiplyScalar(.5);
      save(body);if(tail)save(tail);
      axis.copy(xAxis).applyQuaternion(modelQ);rearRotation.setFromAxisAngle(axis,-rearAngle);
      body.getWorldPosition(bodyPoint);body.getWorldQuaternion(bodyWorldQ);
      bodyPoint.sub(rearPivot).applyQuaternion(rearRotation).add(rearPivot)
        .addScaledVector(up,-height*((young?.009:.041)*weight+.022*crouch))
        .addScaledVector(forward,-height*((young?.018:.032)*weight+.010*crouch));
      body.position.copy(body.parent.worldToLocal(bodyPoint));
      q.copy(rearRotation).multiply(bodyWorldQ);setWorldQ(body,q);
      // The tail counterbalances the rising trunk instead of being driven
      // into the floor by its parent's pitch. Its native soft motion remains.
      if(tail){tail.getWorldQuaternion(bodyWorldQ);q.setFromAxisAngle(axis,rearAngle*.88).multiply(bodyWorldQ);setWorldQ(tail,q);}
      for(const leg of hindlegs){
        // Preserve each actual hock's bend plane. The baby has a different
        // authored joint layout; forcing an adult pole would flip its knee.
        solveTarget(leg,leg.baseFoot,leg.baseFootQ);
        hindContactError=Math.max(hindContactError,leg.foot.getWorldPosition(ankle).distanceTo(leg.baseFoot));
      }
      for(const leg of legs){
        const fold=leg.side==='L'?foldL:foldR;
        leg.upper.getWorldPosition(hip);leg.lower.getWorldPosition(knee);leg.foot.getWorldPosition(ankle);
        const length=hip.distanceTo(knee)+knee.distanceTo(ankle);
        // Raise the hooves above their shoulders and clearly in front of the
        // chest. A small outward reach gives the baby's broad face room; the
        // target remains shorter than the real limb so its joints stay soft.
        const outward=Math.sign(delta.copy(leg.baseHip).sub(rearPivot).dot(axis))||1;
        raiseTarget.copy(hip).addScaledVector(up,length*(young?.42:.52))
          .addScaledVector(forward,length*(young?.72:.74))
          .addScaledVector(axis,length*(young?.24:.14)*outward);
        rearTarget.copy(leg.baseFoot).lerp(raiseTarget,fold);
        // Carry the authored bend plane along the rising ankle direction.
        // A fixed forward pole flips as the ankle crosses shoulder height;
        // transporting this plane keeps takeoff and landing continuous.
        limbPlane.crossVectors(a.copy(ankle).sub(hip),b.copy(knee).sub(hip));
        if(limbPlane.lengthSq()<1e-12)limbPlane.copy(axis).multiplyScalar(young?1:-1);
        limbPlane.normalize();raiseDirection.copy(rearTarget).sub(hip).normalize();
        raisePole.crossVectors(limbPlane,raiseDirection).normalize();
        // Negative model-X pitch tips the toes upward, not toward the ground.
        raiseFootQ.setFromAxisAngle(axis,-(young?.80:.95)*fold).multiply(leg.baseFootQ);
        solveTarget(leg,rearTarget,raiseFootQ,raisePole);
      }
    }
    function update(pose={}){
      if(disposed)return;
      activeSide='';reachError=0;lift=0;reach=0;rearWeight=0;rearAngle=0;hindContactError=0;
      model.updateWorldMatrix(true,true);model.getWorldQuaternion(modelQ);model.getWorldScale(modelScale);
      const scale=Math.max(.0001,Math.abs(modelScale.y));
      up.set(0,1,0).applyQuaternion(modelQ);forward.set(0,0,1).applyQuaternion(modelQ);
      rear(pose,scale);
      for(const leg of legs){
        const localLift=clamp(finite(pose['qilinPawLift'+leg.side]),0,.075),localReach=clamp(finite(pose['qilinPawReach'+leg.side]),-.03,.055);
        if(localLift<1e-7&&Math.abs(localReach)<1e-7)continue;
        activeSide=leg.side;lift=localLift;reach=localReach;solve(leg,localLift,localReach,scale);
      }
      for(const side of['L','R']){
        const ear=ears[side],angle=clamp(finite(pose['qilinEar'+side]),-.18,.18);if(!ear||Math.abs(angle)<1e-7)continue;
        save(ear);axis.copy(xAxis).applyQuaternion(modelQ).applyQuaternion(ear.parent.getWorldQuaternion(parentQ).invert());ear.quaternion.premultiply(q.setFromAxisAngle(axis,angle));ear.updateWorldMatrix(false,true);
      }
      model.updateMatrixWorld(true);
    }
    function dispose(){if(disposed)return;beforeMixer();disposed=true;states.delete(model);}
    const controller={version:158,beforeMixer,update,dispose,getStatus:()=>({version:158,family:'qilin',stage:Number(spec.stage)||1,activeSide,lift,reach,reachError,rearWeight,rearAngle,hindContactError,sourceHeight,forelegs:legs.map(l=>l.side),hindlegs:hindlegs.map(l=>l.side),earBones:Object.values(ears).filter(Boolean).map(b=>b.name),disposed})};
    states.set(model,controller);return controller;
  }
  global.SpiritPetQilinHabits=Object.freeze({version:158,kinds,extraFields,sample,create,get:model=>states.get(model)||null});
})(typeof window!=='undefined'?window:globalThis);
