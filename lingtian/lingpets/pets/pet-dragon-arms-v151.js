/* v151 / Three r160: paired, reversible shoulder/elbow gestures.
 * Adult dragons use their original Arm.L/R chains. The supplied baby has
 * visible hands but no arm joints, so two small instance-owned chains receive
 * a smoothly bounded part of its Body weights; the source GLB stays intact.
 * Create before the fitted mouth and dispose after it so its derived geometry
 * inherits these weights without competing for vertex positions. */
(function(global){
  'use strict';
  const controllers=new WeakMap(),TAU=Math.PI*2;
  const extraFields=Object.freeze(['armLPitch','armLSpread','armLElbow','armRPitch','armRSpread','armRElbow']);
  const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
  const finite=(n,f=0)=>Number.isFinite(n)?n:f;
  const ease=n=>{n=clamp(n);return n*n*(3-2*n);};
  const ramp=(a,b,n)=>ease((n-a)/(b-a));
  const normalized=name=>String(name).toLowerCase().replace(/[^a-z0-9]/g,'');
  function sample(p,seed=.37,stage=2){
    p=clamp(finite(p));seed=clamp(finite(seed,.37));
    const result=Object.fromEntries(extraFields.map(key=>[key,0]));
    if(p<=0||p>=1)return result;
    // Awakening has an integrated hand/torso surface; its shorter, readable
    // sweep preserves that attachment. Later stages have separate forearms.
    const young=Number(stage)===1,gain=young?.66:Number(stage)===2?.33:.90,phase=seed*TAU;
    for(const [i,side]of ['L','R'].entries()){
      // Both shoulders gather before the jaw reaches its widest opening.
      // The small phase lag makes the wrists follow the same gesture, without
      // mirrored flapping or a rigid two-arm pose.
      const q=clamp(p+(i?-.016:.012)*Math.sin(Math.PI*p)),collect=ramp(.015,.13,q)*(1-ramp(.18,.33,q));
      const spread=ramp(.13,.31,q)*(1-ramp(.63,.97,q));
      const follow=Math.sin((q-.24)*TAU*1.5+phase*.15+i*.45)*ramp(.22,.35,q)*(1-ramp(.62,.85,q));
      result['arm'+side+'Pitch']=gain*(-.12*collect-.39*spread+.045*follow);
      result['arm'+side+'Spread']=(side==='L'?-1:1)*gain*(-.085*collect+.39*spread+.035*follow);
      result['arm'+side+'Elbow']=gain*(-.17*collect-.25*spread-.055*follow);
    }
    return result;
  }
  function babyArms(model,T,bones){
    const body=bones.body;
    if(!body)return null;
    const added=[],parts=[],bySide={},point=new T.Vector3();
    model.updateWorldMatrix(true,true);model.updateMatrixWorld(true);
    const candidates=[];model.traverse(mesh=>{if(mesh.isSkinnedMesh&&!mesh.userData.petMouthV148&&mesh.geometry?.attributes.skinIndex&&mesh.skeleton.bones.includes(body))candidates.push(mesh);});
    if(!candidates.length)return null;
    const reference=candidates[0];
    function joint(name,parent,position){
      const bone=new T.Bone();bone.name=name;
      point.fromArray(position).applyMatrix4(reference.matrixWorld);parent.worldToLocal(point);
      bone.position.copy(point);parent.add(bone);bone.updateWorldMatrix(true,false);added.push(bone);return bone;
    }
    for(const [side,sign]of [['L',-1],['R',1]]){
      const upper=joint('BabyArm'+side+'UpperV151',body,[sign*.145,-.115,.255]);
      const lower=joint('BabyArm'+side+'LowerV151',upper,[sign*.165,-.190,.340]);
      bySide[side]={upper,lower};
    }
    model.updateMatrixWorld(true);
    for(const mesh of candidates){
      const source=mesh.geometry,position=source.attributes.position,indices=source.attributes.skinIndex,weights=source.attributes.skinWeight;
      const changes=[],counts={L:0,R:0};
      for(let i=0;i<position.count;i++){
        const x=position.getX(i),y=position.getY(i),z=position.getZ(i),side=x<0?'L':'R',ax=Math.abs(x);
        if(ax<.075||ax>.255||y<-.285||y>-.095||z<.195)continue;
        let support=0;for(let k=0;k<4;k++)if(/leg|foot|tail|head/.test(normalized(mesh.skeleton.bones[indices.getComponent(i,k)]?.name)))support+=weights.getComponent(i,k);
        if(support>.23)continue;
        const radial=Math.sqrt(((ax-.16)/.079)**2+((y+.185)/.104)**2+((z-.335)/.132)**2);
        const influence=(1-ramp(.70,1.25,radial))*ramp(.195,.285,z)*ramp(-.285,-.242,y)*(1-ramp(-.125,-.095,y))*.96;
        if(influence<.0001)continue;
        const elbow=ramp(.275,.370,z)*.76;
        changes.push({i,side,influence,elbow});counts[side]++;
      }
      if(!changes.length)continue;
      const geometry=source.clone(),oldSkeleton=mesh.skeleton,oldBind=mesh.bindMatrix.clone(),oldInverse=mesh.bindMatrixInverse.clone();
      const skeleton=new T.Skeleton([...oldSkeleton.bones,...added],[...oldSkeleton.boneInverses.map(m=>m.clone()),...added.map(b=>b.matrixWorld.clone().invert())]);
      const newIndices=geometry.attributes.skinIndex,newWeights=geometry.attributes.skinWeight;
      const addedIndex=new Map(added.map((b,i)=>[b,oldSkeleton.bones.length+i]));
      for(const {i,side,influence,elbow}of changes){
        const contributions=new Map();
        for(let k=0;k<4;k++){const joint=indices.getComponent(i,k),weight=weights.getComponent(i,k)*(1-influence);contributions.set(joint,(contributions.get(joint)||0)+weight);}
        contributions.set(addedIndex.get(bySide[side].upper),influence*(1-elbow));contributions.set(addedIndex.get(bySide[side].lower),influence*elbow);
        const slots=[...contributions].sort((a,b)=>b[1]-a[1]).slice(0,4),total=slots.reduce((n,row)=>n+row[1],0);
        for(let k=0;k<4;k++){newIndices.setComponent(i,k,slots[k]?.[0]||0);newWeights.setComponent(i,k,(slots[k]?.[1]||0)/total);}
      }
      newIndices.needsUpdate=true;newWeights.needsUpdate=true;mesh.geometry=geometry;mesh.bind(skeleton,oldBind);
      parts.push({mesh,source,geometry,oldSkeleton,skeleton,oldBind,oldInverse,counts});
    }
    if(!parts.length){for(const bone of added)bone.removeFromParent();return null;}
    return{bySide,parts,added,dispose(){
      for(const part of parts){part.mesh.geometry=part.source;part.mesh.skeleton=part.oldSkeleton;part.mesh.bindMatrix.copy(part.oldBind);part.mesh.bindMatrixInverse.copy(part.oldInverse);part.geometry.dispose();part.skeleton.dispose();}
      for(const bone of added)bone.removeFromParent();
    }};
  }
  function adultArmWeights(model,stage){
    const parts=[];
    model.traverse(mesh=>{
      if(!mesh.isSkinnedMesh||/forearm/i.test(mesh.name)||mesh.userData.petMouthV148)return;
      const source=mesh.geometry,p=source?.attributes.position,a=source?.attributes.skinIndex,w=source?.attributes.skinWeight;
      if(!p||!a||!w)return;
      const names=mesh.skeleton.bones.map(b=>normalized(b.name)),chest=names.indexOf('spine02'),arm=new Set(names.map((n,i)=>/^arm[lr](upper|lower)$/.test(n)?i:-1).filter(i=>i>=0));
      if(chest<0||!arm.size)return;
      let geometry=null,changed=0;
      for(let i=0;i<p.count;i++){
        let total=0;for(let k=0;k<4;k++)if(arm.has(a.getComponent(i,k)))total+=w.getComponent(i,k);
        // The original adult has no hand surface: its hands are the separate
        // v141 donor meshes. Original inverse-distance weights on belly and
        // tail must not turn those areas into extra hands.
        if(total<.00001)continue;
        if(!geometry)geometry=source.clone();
        const contributions=new Map();let transfer=0;
        for(let k=0;k<4;k++){const joint=a.getComponent(i,k),weight=w.getComponent(i,k);if(arm.has(joint))transfer+=weight;else contributions.set(joint,(contributions.get(joint)||0)+weight);}
        contributions.set(chest,(contributions.get(chest)||0)+transfer);
        const slots=[...contributions].filter(row=>row[1]>0).sort((x,y)=>y[1]-x[1]).slice(0,4),sum=slots.reduce((n,row)=>n+row[1],0);
        for(let k=0;k<4;k++){geometry.attributes.skinIndex.setComponent(i,k,slots[k]?.[0]||0);geometry.attributes.skinWeight.setComponent(i,k,(slots[k]?.[1]||0)/sum);}changed++;
      }
      if(geometry){geometry.attributes.skinIndex.needsUpdate=true;geometry.attributes.skinWeight.needsUpdate=true;mesh.geometry=geometry;parts.push({mesh,source,geometry,changed});}
    });
    return{parts,dispose(){for(const p of parts){p.mesh.geometry=p.source;p.geometry.dispose();}}};
  }
  function create(model,options={}){
    if(controllers.has(model))return controllers.get(model);
    const T=options.THREE||global.THREE,spec=options.spec||model?.userData?.petFinal;
    if(!T||spec?.family!=='dragon')return null;
    const bones={};model.traverse(n=>{if(n.isBone)bones[normalized(n.name)]=n;});
    const baby=Number(spec.stage)===1?babyArms(model,T,bones):null;
    const arms=baby?.bySide||{L:{upper:bones.armlupper,lower:bones.armllower},R:{upper:bones.armrupper,lower:bones.armrlower}};
    if(!arms.L.upper||!arms.R.upper){baby?.dispose();return null;}
    const adult=Number(spec.stage)>=3?adultArmWeights(model,Number(spec.stage)):null;
    const saved=new Map(),axis=new T.Vector3(),modelQ=new T.Quaternion(),parentQ=new T.Quaternion(),rotation=new T.Quaternion(),xAxis=new T.Vector3(1,0,0),zAxis=new T.Vector3(0,0,1);
    let disposed=false,last=Object.fromEntries(extraFields.map(k=>[k,0]));
    function beforeMixer(){for(const[b,q]of saved)b.quaternion.copy(q);saved.clear();}
    function rotate(b,a,value){
      if(!b||Math.abs(value)<1e-8)return;
      if(!saved.has(b))saved.set(b,b.quaternion.clone());
      axis.copy(a).applyQuaternion(modelQ).applyQuaternion(b.parent.getWorldQuaternion(parentQ).invert());
      b.quaternion.premultiply(rotation.setFromAxisAngle(axis,value));b.updateWorldMatrix(false,true);
    }
    function update(pose={}){
      if(disposed)return;model.getWorldQuaternion(modelQ);
      for(const key of extraFields)last[key]=clamp(finite(pose[key]),-.65,.65);
      for(const side of ['L','R']){
        rotate(arms[side].upper,xAxis,last['arm'+side+'Pitch']);rotate(arms[side].upper,zAxis,last['arm'+side+'Spread']);rotate(arms[side].lower,xAxis,last['arm'+side+'Elbow']);
      }
      model.updateMatrixWorld(true);
    }
    function dispose(){if(disposed)return;disposed=true;beforeMixer();baby?.dispose();adult?.dispose();controllers.delete(model);}
    const controller={version:151,beforeMixer,update,dispose,getOwnedGeometries:()=>[...(baby?.parts||[]),...(adult?.parts||[])].map(p=>p.geometry),
      getStatus:()=>({version:151,stage:Number(spec.stage),disposed,method:baby?'instance-owned-baby-arm-weights':'original-shoulder-elbow-chains',arms:Object.fromEntries(Object.entries(arms).map(([side,a])=>[side,{upper:a.upper.name,lower:a.lower?.name||null}])),babyVertices:baby?.parts.reduce((out,p)=>({L:out.L+p.counts.L,R:out.R+p.counts.R}),{L:0,R:0})||null,bodyWeightCorrections:adult?.parts.reduce((n,p)=>n+p.changed,0)||0,pose:{...last}})};
    controllers.set(model,controller);return controller;
  }
  global.SpiritPetDragonArms=Object.freeze({version:151,extraFields,sample,create,get:model=>controllers.get(model)||null,dispose:model=>controllers.get(model)?.dispose()});
})(typeof window!=='undefined'?window:globalThis);
