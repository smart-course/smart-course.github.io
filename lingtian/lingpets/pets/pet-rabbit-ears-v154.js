/* v154 / Three r160: keep the infant rabbit's ears on its head chain.
 * The restored mesh's old distance envelopes fade back to Body at the tips.
 * Repair only this instance's upper-crown skin weights; authored mesh data,
 * textures, joint transforms and animation clips remain untouched. */
(function(global){
  'use strict';
  const states=new WeakMap();
  const clamp=n=>Math.max(0,Math.min(1,n));
  const smooth=n=>{n=clamp(n);return n*n*(3-2*n);};
  const name=n=>String(n||'').toLowerCase().replace(/[^a-z0-9]/g,'');
  function create(model,options={}){
    if(states.has(model))return states.get(model);
    const T=options.THREE||global.THREE,spec=options.spec||model?.userData?.petRestoredRabbit;
    if(!T||model?.userData?.petRestoredRabbit?.revision!==121||spec?.family!=='rabbit'||Number(spec.stage)!==1)return null;
    const parts=[];let changed=0,earVertices=0,disposed=false;
    model.traverse(mesh=>{
      if(!mesh.isSkinnedMesh||mesh.userData.petMouthV148)return;
      const source=mesh.geometry,p=source?.attributes.position,si=source?.attributes.skinIndex,sw=source?.attributes.skinWeight;
      if(!p||!si||!sw)return;
      const bones=mesh.skeleton.bones,head=bones.findIndex(b=>name(b.name)==='head'),left=bones.findIndex(b=>name(b.name)==='earl'),right=bones.findIndex(b=>name(b.name)==='earr');
      if(head<0||left<0||right<0)return;
      // Read the bind pose, independent of the instance's placement or animation.
      const toLocal=mesh.bindMatrix.clone().invert();
      const bindPoint=i=>new T.Vector3().setFromMatrixPosition(mesh.skeleton.boneInverses[i].clone().invert()).applyMatrix4(toLocal);
      const l=bindPoint(left),r=bindPoint(right),rootY=(l.y+r.y)*.5,midX=(l.x+r.x)*.5;
      let low=Infinity,high=-Infinity;for(let i=0;i<p.count;i++){low=Math.min(low,p.getY(i));high=Math.max(high,p.getY(i));}
      const height=high-low;if(!(height>0))return;
      const geometry=source.clone(),indices=geometry.attributes.skinIndex,weights=geometry.attributes.skinWeight;
      let count=0;
      for(let i=0;i<p.count;i++){
        // Blend through the upper scalp so no edge of the ear is pinned to the
        // torso when the head bows. Below this crown the original rig is exact.
        const y=p.getY(i),gain=smooth((y-rootY+height*.12)/(height*.13));
        if(gain<=0)continue;
        const ear=p.getX(i)<midX?left:right;
        // A soft base follows Head; the long upper ear retains its own authored
        // ear-flick rotation. Both joints inherit the same head motion.
        const earShare=.88*smooth((y-rootY)/(height*.12)),sum=new Map();
        for(let k=0;k<4;k++){
          const index=si.getComponent(i,k),amount=sw.getComponent(i,k)*(1-gain);
          if(amount>0)sum.set(index,(sum.get(index)||0)+amount);
        }
        sum.set(head,(sum.get(head)||0)+gain*(1-earShare));
        sum.set(ear,(sum.get(ear)||0)+gain*earShare);
        const entries=[...sum].filter(([,w])=>w>0).sort((a,b)=>b[1]-a[1]).slice(0,4),total=entries.reduce((n,[,w])=>n+w,0);
        while(entries.length<4)entries.push([0,0]);
        indices.setXYZW(i,...entries.map(([index])=>index));weights.setXYZW(i,...entries.map(([,w])=>w/total));
        count++;if(y>=rootY+height*.01)earVertices++;
      }
      if(!count){geometry.dispose();return;}
      indices.needsUpdate=true;weights.needsUpdate=true;
      mesh.geometry=geometry;mesh.boundingBox=null;mesh.boundingSphere=null;
      parts.push({mesh,source,geometry});changed+=count;
    });
    const controller={version:154,getOwnedGeometries:()=>disposed?[]:parts.map(p=>p.geometry),
      getStatus:()=>({version:154,family:'rabbit',stage:1,changedVertices:changed,headBoundEarVertices:earVertices,meshes:parts.length,disposed}),
      dispose(){if(disposed)return;disposed=true;for(const part of parts){
        if(part.mesh.geometry===part.geometry){part.mesh.geometry=part.source;part.mesh.boundingBox=null;part.mesh.boundingSphere=null;}
        part.geometry.dispose();
      }states.delete(model);}};
    states.set(model,controller);return controller;
  }
  global.SpiritPetRabbitEars=Object.freeze({version:154,create,get:model=>states.get(model)||null,dispose:model=>states.get(model)?.dispose()});
})(typeof window!=='undefined'?window:globalThis);
