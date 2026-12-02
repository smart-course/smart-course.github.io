/* v151 / Three r160: fitted mouths plus a wider, tiger-only yawn opening.
 * The supplied pets have no Jaw bone. A short, anatomically placed seam is
 * split in an instance-owned geometry and opens with the lower muzzle; the
 * source geometry is used verbatim whenever the mouth is closed. */
(function(global){
  'use strict';
  const controllers=new WeakMap(),clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
  const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
  // Measured in each selected GLB's bind mesh coordinates: center x, lip y,
  // forward lip z, half width, hinge distance, lower limit, angle and yaw.
  const profiles=Object.freeze({
    'fox-1':[0,.054,.475,.083,.115,-.065,.24,0],
    'fox-2':[-.132,.500,.494,.083,.105,.465,.25,.06],
    'fox-3':[.091,.638,.490,.066,.093,.603,.24,.40],
    'dragon-1':[0,.032,.441,.109,.115,-.065,.31,0],
    'dragon-2':[-.014,.624,.471,.094,.145,.540,.46,.03],
    'dragon-3':[-.042,.523,.495,.076,.116,.435,.39,.02],
    'phoenix-1':[0,-.013,.410,.043,.088,-.048,.31,0],
    'phoenix-2':[-.020,.564,.375,.032,.095,.536,.34,.04],
    'phoenix-3':[-.004,.664,.232,.025,.073,.642,.35,0],
    'qilin-1':[.080,-.009,.489,.057,.100,-.084,.29,.08],
    'qilin-2':[.132,.609,.447,.081,.115,.541,.43,.42],
    'qilin-3':[.037,.616,.496,.083,.138,.535,.44,.06],
    'tiger-1':[0,.025,.495,.115,.120,-.073,.30,0],
    'tiger-2':[.072,.413,.493,.090,.116,.372,.46,.20],
    'tiger-3':[.071,.466,.493,.080,.118,.419,.46,.22],
    'deer-1':[.052,.157,.321,.043,.083,.131,.22,.28],
    'deer-2':[.145,1.636,1.180,.092,.190,1.575,.23,.30],
    'deer-3':[0,1.691,1.184,.100,.180,1.640,.23,0],
    'rabbit-1':[0,.014,.385,.030,.062,-.025,.18,0],
    'rabbit-2':[.010,.041,.394,.031,.067,.014,.20,0],
    'rabbit-3':[.018,.108,.275,.031,.065,.067,.20,.04]
  });
  function coordinates(point,p){const x=point[0]-p[0],z=point[2]-p[2],c=Math.cos(p[7]),s=Math.sin(p[7]);return[x*c-z*s,point[1]-p[1],x*s+z*c];}
  function influence(point,p){
    const v=coordinates(point,p),front=smooth(-p[4],-p[4]*.16,v[2]);
    const sides=1-smooth(p[3]*.60,p[3]*1.08,Math.abs(v[0]));
    const lower=smooth(p[5],p[5]+(p[1]-p[5])*.35,point[1]);
    return front*sides*lower;
  }
  function deformation(point,p,opening,chew,weight,out){
    const v=coordinates(point,p),angle=p[6]*opening*weight,c=Math.cos(angle),s=Math.sin(angle),z=v[2]+p[4];
    const dy=v[1]*c-z*s-v[1],dz=v[1]*s+z*c-z;
    const side=chew*p[3]*.036*weight*Math.min(1,opening/.20),cy=Math.cos(p[7]),sy=Math.sin(p[7]);
    out[0]=point[0]+side*cy+dz*sy;out[1]=point[1]+dy;out[2]=point[2]-side*sy+dz*cy;return out;
  }
  function blendVertex(g,a,b,t){
    const value={};
    for(const[name,attribute]of Object.entries(g.attributes)){
      if(name==='skinIndex'||name==='skinWeight')continue;
      value[name]=Array.from({length:attribute.itemSize},(_,k)=>attribute.getComponent(a,k)+(attribute.getComponent(b,k)-attribute.getComponent(a,k))*t);
    }
    const index=g.attributes.skinIndex,weight=g.attributes.skinWeight,combined=new Map();
    for(const[id,multiplier]of[[a,1-t],[b,t]])for(let k=0;k<4;k++){const bone=index.getComponent(id,k),w=weight.getComponent(id,k)*multiplier;combined.set(bone,(combined.get(bone)||0)+w);}
    const bones=[...combined].sort((a,b)=>b[1]-a[1]).slice(0,4),sum=bones.reduce((n,v)=>n+v[1],0)||1;
    while(bones.length<4)bones.push([0,0]);value.skinIndex=bones.map(v=>v[0]);value.skinWeight=bones.map(v=>v[1]/sum);return value;
  }
  function splitJaw(mesh,p,T,spec){
    const source=mesh.geometry,position=source.attributes.position,index=source.index;
    if(!index||!source.attributes.skinWeight||Array.isArray(mesh.material))return null;
    const count=position.count,base=Array.from({length:count},(_,i)=>[position.getX(i),position.getY(i),position.getZ(i)]);
    const lowerWeights=base.map(point=>point[1]<p[1]?influence(point,p):0),extra=[],indices=[],seams=[];
    const point=id=>id<count?base[id]:extra[id-count].position;
    const append=(value,lower)=>{const id=count+extra.length;extra.push(value);lowerWeights.push(lower?influence(value.position,p):0);return id;};
    function triangulate(polygon){for(let i=1;i<polygon.length-1;i++)indices.push(polygon[0],polygon[i],polygon[i+1]);}
    for(let ti=0;ti<index.count;ti+=3){
      const ids=[index.getX(ti),index.getX(ti+1),index.getX(ti+2)],distances=ids.map(id=>base[id][1]-p[1]);
      if(Math.min(...distances)>=0||Math.max(...distances)<=0){indices.push(...ids);continue;}
      const crossings=[];
      for(let k=0;k<3;k++){const j=(k+1)%3;if((distances[k]<0)===(distances[j]<0))continue;const t=distances[k]/(distances[k]-distances[j]);crossings.push({edge:k,value:blendVertex(source,ids[k],ids[j],t)});}
      if(crossings.length!==2||Math.max(...crossings.map(c=>influence(c.value.position,p)))<.002){indices.push(...ids);continue;}
      const upper=[],lower=[],edgeMap=new Map();
      for(const cross of crossings){cross.up=append(cross.value,false);cross.down=append(cross.value,true);edgeMap.set(cross.edge,cross);}
      for(let k=0;k<3;k++){(distances[k]>=0?upper:lower).push(ids[k]);const cross=edgeMap.get(k);if(cross){upper.push(cross.up);lower.push(cross.down);}}
      triangulate(upper);triangulate(lower);seams.push(crossings.map(c=>({up:c.up,down:c.down,value:c.value,weight:influence(c.value.position,p)})));
    }
    if(!seams.length)return null;
    const geometry=source.clone();
    for(const[name,attribute]of Object.entries(source.attributes)){
      const Type=attribute.array.constructor,array=new Type((count+extra.length)*attribute.itemSize);array.set(attribute.array);
      for(let i=0;i<extra.length;i++)for(let k=0;k<attribute.itemSize;k++)array[(count+i)*attribute.itemSize+k]=extra[i][name][k];
      geometry.setAttribute(name,new T.BufferAttribute(array,attribute.itemSize,attribute.normalized));
    }
    geometry.setIndex(indices);geometry.clearGroups();geometry.computeBoundingBox();geometry.boundingBox.expandByScalar(p[4]*(spec.family==='tiger'?.95:.6));geometry.computeBoundingSphere();geometry.boundingSphere.radius+=p[4]*(spec.family==='tiger'?.95:.6);
    const originals=Array.from({length:count+extra.length},(_,i)=>point(i).slice()),moving=[];
    for(let i=0;i<lowerWeights.length;i++)if(lowerWeights[i]>.00001)moving.push(i);
    const normal=geometry.attributes.normal,normalBase=normal?.array.slice();
    const cavityPositions=[],cavityColors=[],cavityNormals=[],cavityJoints=[],cavityWeights=[],cavityIndices=[];
    // A recessed wall spans the real upper/lower cut edges. It only exists
    // inside an open seam, rather than being an opaque shape over the face.
    for(let si=0;si<seams.length;si++){
      for(let band=0;band<3;band++)for(const edge of seams[si]){
        cavityPositions.push(...edge.value.position);const rgb=band===1?[.007,.002,.003]:band===2?[.040,.011,.014]:[.020,.005,.007];cavityColors.push(...rgb);cavityNormals.push(...edge.value.normal);
        cavityJoints.push(...edge.value.skinIndex);cavityWeights.push(...edge.value.skinWeight);
      }
      const j=si*6;for(let band=0;band<2;band++){const a=j+band*2,b=a+1,c=a+2,d=a+3;cavityIndices.push(a,c,b,b,c,d);}
    }
    const fangs=[],tongues=[],roaring=['tiger','dragon','qilin'].includes(spec.family),young=Number(spec.stage)===1;
    function mouthEdge(x){let result=null,best=Infinity;for(const seam of seams)for(const edge of seam){if(edge.weight<.28)continue;const q=coordinates(edge.value.position,p),score=((q[0]-x)/p[3])**2+((q[2]+p[4]*.025)/p[4])**2*.42;if(score<best){best=score;result=edge;}}return result;}
    function detailVertex(edge,color){const at=cavityPositions.length/3;cavityPositions.push(...edge.value.position);cavityColors.push(...color);cavityNormals.push(...edge.value.normal);cavityJoints.push(...edge.value.skinIndex);cavityWeights.push(...edge.value.skinWeight);return at;}
    if(roaring){
      // Short upper canines sit just behind the real lip. The visible length
      // is clipped to the current opening, so even a tiny breath cannot put a
      // tooth over the closed chin. Young pets have smaller, rounded teeth.
      for(const side of[-1,1]){const edge=mouthEdge(side*p[3]*.48);if(!edge)continue;const start=cavityPositions.length/3;
        for(let i=0;i<6;i++)detailVertex(edge,[.48,.42,.32]);detailVertex(edge,[.78,.70,.57]);
        for(let i=0;i<6;i++)cavityIndices.push(start+i,start+(i+1)%6,start+6);
        fangs.push({edge,start,radius:p[3]*(young?.036:.047),length:Math.min(p[4]*(young?.065:.125),(p[1]-p[5])*.29)});
      }
      const edge=mouthEdge(0);if(edge){const start=detailVertex(edge,[.120,.037,.044]);for(let i=0;i<12;i++)detailVertex(edge,[.058,.016,.022]);for(let i=0;i<12;i++)cavityIndices.push(start,start+1+i,start+1+(i+1)%12);tongues.push({edge,start});}
    }
    const cavityGeometry=new T.BufferGeometry();
    cavityGeometry.setAttribute('position',new T.Float32BufferAttribute(cavityPositions,3));cavityGeometry.setAttribute('color',new T.Float32BufferAttribute(cavityColors,3));cavityGeometry.setAttribute('normal',new T.Float32BufferAttribute(cavityNormals,3));
    cavityGeometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(cavityJoints,4));cavityGeometry.setAttribute('skinWeight',new T.Float32BufferAttribute(cavityWeights,4));cavityGeometry.setIndex(cavityIndices);
    // Gentle chewing uses 0.96 to keep Canvas' opaque-triangle seam overlap
    // from magnifying subpixel mouth corners. Wider openings use full opaque
    // coverage, which also closes antialiasing seams inside the dark cavity.
    const material=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,color:0xffffff,transparent:true,opacity:.96});material.flatShading=false;
    const cavity=new T.SkinnedMesh(cavityGeometry,material);cavity.name='Natural_mouth_interior_v151';cavity.bindMode=mesh.bindMode;cavity.bind(mesh.skeleton,mesh.bindMatrix.clone());
    cavity.position.copy(mesh.position);cavity.quaternion.copy(mesh.quaternion);cavity.scale.copy(mesh.scale);cavity.frustumCulled=false;cavity.visible=false;
    cavity.userData.petMouthV148=true;cavity.userData.softwareSmooth=true;cavity.userData.softwareSolid=true;mesh.parent.add(cavity);
    const priorSolid=mesh.userData.softwareSolid,tmp=[0,0,0],motionProfile=p.slice();let openness=0,chewing=0,yawning=0,angleScale=1,disposed=false;
    function update(open,chew,yawn=0){
      if(disposed)return;
      cavity.position.copy(mesh.position);cavity.quaternion.copy(mesh.quaternion);cavity.scale.copy(mesh.scale);
      open=clamp(Number(open)||0);chew=clamp(Number(chew)||0,-1,1);yawn=spec.family==='tiger'?clamp(Number(yawn)||0):0;
      if(Math.abs(open-openness)<1e-6&&Math.abs(chew-chewing)<1e-6&&Math.abs(yawn-yawning)<1e-6)return;
      openness=open;chewing=chew;yawning=yawn;
      // The yawn opens downward around the existing hinge. Its seam and side
      // weights are identical to a roar, so the cheeks never stretch sideways.
      // This private profile leaves every shared measured profile immutable.
      angleScale=1+(young?1.10:.60)*smooth(0,1,yawn);motionProfile[6]=p[6]*angleScale;
      if(open<.002){mesh.geometry=source;mesh.userData.softwareSolid=priorSolid;cavity.visible=false;return;}
      mesh.geometry=geometry;mesh.userData.softwareSolid=true;cavity.visible=true;material.opacity=open<.32?.96:1;
      for(const id of moving){deformation(originals[id],motionProfile,open,chew,lowerWeights[id],tmp);geometry.attributes.position.setXYZ(id,...tmp);
        if(normal){const angle=motionProfile[6]*open*lowerWeights[id],c=Math.cos(angle),s=Math.sin(angle),cy=Math.cos(p[7]),sy=Math.sin(p[7]),x=normalBase[id*3],y=normalBase[id*3+1],z=normalBase[id*3+2],along=x*sy+z*cy,dy=y*c-along*s,dz=y*s+along*c-along;normal.setXYZ(id,x+dz*sy,dy,z+dz*cy);}}
      geometry.attributes.position.needsUpdate=true;if(normal)normal.needsUpdate=true;
      const cp=cavityGeometry.attributes.position,sy=Math.sin(p[7]),cy=Math.cos(p[7]);
      for(let si=0;si<seams.length;si++)for(let band=0;band<3;band++)for(let k=0;k<2;k++){
        const edge=seams[si][k],at=edge.value.position;deformation(at,motionProfile,open,chew,edge.weight,tmp);const t=band/2,depth=p[3]*.32*Math.sin(Math.PI*t)*Math.min(1,open*3);
        cp.setXYZ(si*6+band*2+k,at[0]+(tmp[0]-at[0])*t-depth*sy,at[1]+(tmp[1]-at[1])*t,at[2]+(tmp[2]-at[2])*t-depth*cy);
      }
      for(const fang of fangs){const at=fang.edge.value.position;deformation(at,motionProfile,open,chew,fang.edge.weight,tmp);const gap=Math.max(0,at[1]-tmp[1]),length=Math.min(fang.length,gap*.70),radius=fang.radius*Math.min(1,gap/(fang.radius*3)),depth=p[3]*.08;
        for(let i=0;i<6;i++){const a=i*Math.PI/3,x=Math.cos(a)*radius,z=Math.sin(a)*radius*.75-depth;cp.setXYZ(fang.start+i,at[0]+x*cy+z*sy,at[1]-Math.min(p[3]*.012,gap*.10),at[2]-x*sy+z*cy);}
        cp.setXYZ(fang.start+6,at[0]-depth*sy,at[1]-length,at[2]-depth*cy);
      }
      for(const tongue of tongues){const at=tongue.edge.value.position;deformation(at,motionProfile,open,chew,tongue.edge.weight,tmp);const gap=Math.max(0,at[1]-tmp[1]),visible=clamp(open/.45),depth=p[3]*.08,cx=tmp[0]-depth*sy,cy0=tmp[1]+gap*.14,cz=tmp[2]-depth*cy;
        cp.setXYZ(tongue.start,cx,cy0+p[3]*.018*visible,cz);for(let i=0;i<12;i++){const a=i*Math.PI/6,x=Math.cos(a)*p[3]*.26*visible,z=Math.sin(a)*p[3]*.05*visible;cp.setXYZ(tongue.start+1+i,cx+x*cy+z*sy,cy0,cz-x*sy+z*cy);}
      }
      cp.needsUpdate=true;cavityGeometry.boundingSphere=null;cavityGeometry.boundingBox=null;
    }
    return{mesh,source,geometry,cavity,cavityGeometry,material,profile:p,moving,seams,update,
      dispose(){if(disposed)return;disposed=true;mesh.geometry=source;mesh.userData.softwareSolid=priorSolid;cavity.removeFromParent();geometry.dispose();cavityGeometry.dispose();material.dispose();},
      status:()=>({mesh:mesh.name,sourceVertices:count,sourceTriangles:index.count/3,derivedVertices:geometry.attributes.position.count,derivedTriangles:geometry.index.count/3,affectedVertices:moving.length,seamSegments:seams.length,interiorTriangles:cavityIndices.length/3,shortCanines:fangs.length,tongueSurfaces:tongues.length,openness,chew:chewing,yawn:yawning,angleScale,jawAngle:motionProfile[6]*openness})};
  }
  function create(model,options={}){
    if(controllers.has(model))return controllers.get(model);
    const T=options.THREE||global.THREE,spec=options.spec||model?.userData?.petFinal||model?.userData?.petRestoredRabbit||model?.userData?.petRestoredDeer;
    const key=spec?.family+'-'+Math.min(3,Number(spec?.stage)||1),profile=profiles[key];if(!T||!profile)return null;
    const parts=[],candidates=[];model.traverse(mesh=>{if(mesh.isSkinnedMesh&&mesh.geometry?.attributes.position&&!/eye|lid|iris|pupil|glint|tail|ruff|ear|ribbon|moon|halo|forearm/i.test(mesh.name)&&!mesh.userData.petMouthV148)candidates.push(mesh);});
    for(const mesh of candidates){const part=splitJaw(mesh,profile,T,spec);if(part)parts.push(part);}
    if(!parts.length)return null;
    // Locate the source vertices once. Probes then use the mesh's normal
    // four-weight skin path, including the open jaw for the chin probe.
    const probeTargets=[new T.Vector3(profile[0],profile[1]+(spec.family==='phoenix'?.012:profile[3]*.35),profile[2]),new T.Vector3(profile[0],profile[5]+(profile[1]-profile[5])*.16,profile[2]-profile[4]*.13)],probes=[null,null],best=[Infinity,Infinity];
    for(const part of parts){const p=part.source.attributes.position;for(let i=0;i<p.count;i++)for(let k=0;k<2;k++){const target=probeTargets[k],d=(p.getX(i)-target.x)**2+(p.getY(i)-target.y)**2+(p.getZ(i)-target.z)**2;if(d<best[k]){best[k]=d;probes[k]={mesh:part.mesh,index:i,bindPosition:[p.getX(i),p.getY(i),p.getZ(i)]};}}}
    for(const probe of probes){const a=probe.mesh.geometry.attributes;probe.weights=Array.from({length:4},(_,k)=>({bone:probe.mesh.skeleton.bones[a.skinIndex.getComponent(probe.index,k)].name,weight:a.skinWeight.getComponent(probe.index,k)})).filter(v=>v.weight>0);}
    function probePosition(k,target){model.updateWorldMatrix(true,false);model.updateMatrixWorld(true);const probe=probes[k];probe.mesh.skeleton.update();return probe.mesh.getVertexPosition(probe.index,target).applyMatrix4(probe.mesh.matrixWorld);}
    let disposed=false,openness=0,chew=0,yawn=0;
    const controller={version:151,beforeMixer(){},update(input={}){if(disposed)return;openness=clamp(Number(input.openness)||0);chew=clamp(Number(input.chew)||0,-1,1);yawn=spec.family==='tiger'?clamp(Number(input.yawn)||0):0;for(const part of parts)part.update(openness,chew,yawn);},
      getMuzzlePosition(target=new T.Vector3()){return probePosition(0,target);},
      getChinPosition(target=new T.Vector3()){return probePosition(1,target);},
      getStatus:()=>({revision:151,family:spec.family,stage:Number(spec.stage),method:'fitted-lower-jaw-seam',sourceAssetsUnchanged:true,disposed,openness,chew,yawn,profile:profile.slice(),probes:Object.fromEntries(probes.map((v,i)=>[i?'chin':'muzzle',{mesh:v.mesh.name,index:v.index,bindPosition:v.bindPosition.slice(),weights:v.weights.map(w=>({...w}))}])),parts:parts.map(part=>part.status())}),
      getOwnedGeometries:()=>parts.flatMap(part=>[part.geometry,part.cavityGeometry]),
      dispose(){if(disposed)return;disposed=true;for(const part of parts)part.dispose();controllers.delete(model);}};
    controllers.set(model,controller);return controller;
  }
  global.SpiritPetMouth=Object.freeze({version:151,create,profiles,get:model=>controllers.get(model)||null,dispose:model=>controllers.get(model)?.dispose()});
})(typeof window!=='undefined'?window:globalThis);
