/* v146 / Three r160: fitted moon-gold forehead crescents for the restored rabbit.
 * The initial form keeps its authored crescent. Later forms receive a small
 * embossed crescent sampled from their actual forehead and bound to that
 * instance's original skin. No source mesh, UV, atlas or rig is rewritten. */
(function(global){
  'use strict';
  const states=new WeakMap();
  const PROFILES=Object.freeze({
    2:{center:[.016,.203,.314],normal:[.04,.53,.847],radius:.034,inner:.029,shift:.013,depth:.0035},
    3:{center:[.054,.248,.208],normal:[.32,.46,.828],radius:.0355,inner:.0303,shift:.0135,depth:.0038}
  });
  function apply(model,options={}){
    const T=options.THREE||global.THREE,spec=model?.userData?.petRestoredRabbit;
    if(!T?.SkinnedMesh||!spec||spec.family!=='rabbit')return null;
    if(states.has(model))return states.get(model);
    const stage=Math.min(3,Number(spec.visualStage||spec.stage)||1);
    if(stage===1){
      let disposed=false;const value={dispose(){if(disposed)return;disposed=true;states.delete(model);},getStatus:()=>({revision:146,stage:Number(spec.stage)||1,visualStage:1,authored:true,addedTriangles:0,meshCount:0,disposed})};
      states.set(model,value);return value;
    }
    let source;model.traverse(node=>{if(node.isSkinnedMesh&&!node.userData.petBlinkSurface&&!node.userData.petMoonmarkV146&&(!source||node.geometry.attributes.position.count>source.geometry.attributes.position.count))source=node;});
    const g=source?.geometry,profile=PROFILES[stage];
    if(!g?.index||!g.attributes.skinIndex||!g.attributes.skinWeight||!profile)return null;
    model.updateWorldMatrix(true,true);source.skeleton.update();
    const viewGeometry=new T.BufferGeometry(),viewPositions=new Float32Array(g.attributes.position.count*3),temp=new T.Vector3();
    for(let i=0;i<g.attributes.position.count;i++)source.getVertexPosition(i,temp).toArray(viewPositions,i*3);
    viewGeometry.setAttribute('position',new T.BufferAttribute(viewPositions,3));viewGeometry.setIndex(g.index.clone());viewGeometry.computeBoundingSphere();
    const viewMaterial=new T.MeshBasicMaterial({side:T.DoubleSide}),viewMesh=new T.Mesh(viewGeometry,viewMaterial);
    viewMesh.matrixAutoUpdate=false;viewMesh.matrixWorld.copy(source.matrixWorld);
    const center=new T.Vector3().fromArray(profile.center),forward=new T.Vector3().fromArray(profile.normal).normalize(),vertical=new T.Vector3(0,1,0).addScaledVector(forward,-forward.y).normalize(),horizontal=new T.Vector3().crossVectors(vertical,forward).normalize();
    const worldForward=forward.clone().transformDirection(source.matrixWorld),ray=new T.Raycaster(),a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),bary=new T.Vector3();
    const positions=[],colours=[],skinIndices=[],skinWeights=[],indices=[],samples=[],headIndex=source.skeleton.bones.findIndex(b=>b.name.toLowerCase()==='head');
    const colors=['#9e6d32','#ebbe62','#fff1b5','#edc96f','#c99648'].map(hex=>new T.Color(hex));
    const steps=40,rows=4,R=profile.radius,ri=profile.inner,shift=profile.shift;
    const intersectionY=(R*R-ri*ri+shift*shift)/(2*shift),intersectionX=Math.sqrt(R*R-intersectionY*intersectionY),outerTip=Math.atan2(intersectionY,intersectionX),innerTip=Math.atan2(intersectionY-shift,intersectionX);
    let missing=0;
    function sample(x,y,offset){
      const point=center.clone().addScaledVector(horizontal,x).addScaledVector(vertical,y),origin=source.localToWorld(point.clone().addScaledVector(forward,.25));
      ray.set(origin,worldForward.clone().negate());ray.near=0;ray.far=.75*Math.max(...source.getWorldScale(new T.Vector3()).toArray());
      const hit=ray.intersectObject(viewMesh,false)[0];if(!hit?.face){missing++;return null;}
      const ids=[hit.face.a,hit.face.b,hit.face.c],localHit=source.worldToLocal(hit.point.clone());
      a.fromBufferAttribute(viewGeometry.attributes.position,ids[0]);b.fromBufferAttribute(viewGeometry.attributes.position,ids[1]);c.fromBufferAttribute(viewGeometry.attributes.position,ids[2]);
      T.Triangle.getBarycoord(localHit,a,b,c,bary);
      const p=new T.Vector3(),n=new T.Vector3(),weightMap=new Map();
      ids.forEach((id,k)=>{const amount=bary.getComponent(k);p.addScaledVector(temp.fromBufferAttribute(g.attributes.position,id),amount);n.addScaledVector(temp.fromBufferAttribute(g.attributes.normal,id),amount);
        for(let j=0;j<4;j++){const joint=g.attributes.skinIndex.getComponent(id,j),w=g.attributes.skinWeight.getComponent(id,j)*amount;if(w>1e-8)weightMap.set(joint,(weightMap.get(joint)||0)+w);}});
      n.normalize();if(n.dot(forward)<0)n.negate();
      const sorted=[...weightMap].sort((a,b)=>b[1]-a[1]).slice(0,4),total=sorted.reduce((s,w)=>s+w[1],0);
      const base=p.clone();p.addScaledVector(n,offset);
      return{p,n,base,weights:sorted.map(([joint,w])=>[joint,w/total]),triangle:hit.faceIndex,headWeight:weightMap.get(headIndex)||0};
    }
    for(let i=0;i<=steps;i++){
      const t=i/steps,ao=Math.PI-outerTip+(Math.PI+2*outerTip)*t,ai=Math.PI-innerTip+(Math.PI+2*innerTip)*t;
      const ox=R*Math.cos(ao),oy=R*Math.sin(ao),ix=ri*Math.cos(ai),iy=shift+ri*Math.sin(ai);
      for(let j=0;j<=rows;j++){
        const v=j/rows,x=ox+(ix-ox)*v,y=oy+(iy-oy)*v,ridge=Math.sin(v*Math.PI),depth=.0018+profile.depth*ridge;
        const s=sample(x,y,depth);if(!s)continue;samples.push(s);
        positions.push(...s.p.toArray());colours.push(...colors[j].toArray());
        for(let slot=0;slot<4;slot++){skinIndices.push(s.weights[slot]?.[0]||0);skinWeights.push(s.weights[slot]?.[1]||0);}
      }
    }
    viewGeometry.dispose();viewMaterial.dispose();
    if(missing||samples.length!==(steps+1)*(rows+1))return null;
    for(let i=0;i<steps;i++)for(let j=0;j<rows;j++){
      const n=i*(rows+1)+j,next=n+rows+1;
      indices.push(n,next,n+1,next,next+1,n+1);
    }
    const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));geometry.setAttribute('color',new T.Float32BufferAttribute(colours,3));geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(skinIndices,4));geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(skinWeights,4));geometry.setIndex(indices);geometry.computeVertexNormals();geometry.computeBoundingSphere();
    const material=new T.MeshPhysicalMaterial({color:0xffffff,vertexColors:true,metalness:.58,roughness:.30,clearcoat:.22,clearcoatRoughness:.28,side:T.DoubleSide,flatShading:false,emissive:0x6c481e,emissiveIntensity:.045});
    const mesh=new T.SkinnedMesh(geometry,material);mesh.name='pet-rabbit-moonmark-v146';mesh.position.copy(source.position);mesh.quaternion.copy(source.quaternion);mesh.scale.copy(source.scale);mesh.bind(source.skeleton,source.bindMatrix.clone());mesh.bindMode=source.bindMode;mesh.frustumCulled=false;mesh.castShadow=false;mesh.receiveShadow=true;mesh.raycast=()=>{};
    mesh.userData.petMoonmarkV146=true;mesh.userData.softwareSmooth=true;mesh.userData.softwareSolid=true;mesh.userData.softwareTexture=false;
    source.parent.add(mesh);let disposed=false;
    const status={revision:146,stage:Number(spec.stage)||stage,visualStage:stage,authored:false,addedTriangles:indices.length/3,meshCount:1,vertexCount:positions.length/3,sourceMesh:source.name,sourceTriangles:[...new Set(samples.map(s=>s.triangle))],minimumHeadWeight:Math.min(...samples.map(s=>s.headWeight)),surfaceGap:[.0018,.0018+profile.depth],radius:R,center:profile.center.slice(),sharedInstanceSkeleton:mesh.skeleton===source.skeleton};
    const value={mesh,source,dispose(){if(disposed)return;disposed=true;mesh.removeFromParent();geometry.dispose();material.dispose();states.delete(model);},getStatus:()=>({...status,disposed})};
    states.set(model,value);return value;
  }
  global.SpiritPetRabbitMoonmark=Object.freeze({version:146,apply,get:model=>states.get(model)||null,dispose:model=>states.get(model)?.dispose()});
})(typeof window!=='undefined'?window:globalThis);
