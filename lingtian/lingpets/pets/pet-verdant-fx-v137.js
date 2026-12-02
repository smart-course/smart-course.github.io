/* v156: deer grow fuller layered grass and clearer emerald-lime body mist.
 * Original procedural surfaces, Three r160. The host owns time and visibility.
 * Footstep grass stores world positions; neither pet yaw nor walking drags it away.
 */
(function(global){
  'use strict';
  const TAU=Math.PI*2,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
  const finite=(v,f=0)=>Number.isFinite(Number(v))?Number(v):f,fract=v=>v-Math.floor(v);
  const smooth=(a,b,v)=>{const p=clamp((v-a)/(b-a));return p*p*(3-2*p);};
  const hash=v=>fract(Math.sin(v*127.1+311.7)*43758.5453);
  // Measure once in the pet's own frame, normalized to the aura's size. A yaw
  // or a larger showroom must not change the recipient's anatomical fit.
  function measureRecipient(T,model,petRoot,parent,fallback){
    const result={...fallback,measured:false};if(!model)return result;
    model.updateWorldMatrix(true,true);model.updateMatrixWorld(true);parent.updateWorldMatrix(true,false);
    const reference=petRoot||model.parent||model,referenceScale=reference.getWorldScale(new T.Vector3()),auraScale=parent.getWorldScale(new T.Vector3());
    const unit=Math.cbrt(Math.abs(auraScale.x*auraScale.y*auraScale.z)/Math.max(1e-9,Math.abs(referenceScale.x*referenceScale.y*referenceScale.z)));
    const inverse=reference.matrixWorld.clone().invert(),box=new T.Box3(),point=new T.Vector3();
    model.traverse(mesh=>{if(!mesh.isMesh||!mesh.visible||!mesh.geometry?.attributes.position)return;mesh.skeleton?.update();
      for(let i=0;i<mesh.geometry.attributes.position.count;i++){mesh.getVertexPosition(i,point).applyMatrix4(mesh.matrixWorld).applyMatrix4(inverse).divideScalar(unit);box.expandByPoint(point);}
    });
    if(box.isEmpty())return result;const size=box.getSize(point);
    result.width=size.x;result.height=size.y;result.depth=size.z;result.measured=true;
    const anchors=['Chest','Hips'].map(name=>model.getObjectByName(name)).filter(Boolean);
    if(anchors.length){result.bodyHeight=anchors.reduce((sum,bone)=>sum+bone.getWorldPosition(point).applyMatrix4(inverse).y/unit,0)/anchors.length;}
    return result;
  }
  function create(options={}){
    const T=options.THREE||global.THREE,parent=options.parent,software=!!options.software;
    if(!T?.BufferGeometry||!parent?.add)return{supported:false,update(){return false;},dispose(){},getStatus(){return{supported:false,particleCount:0,drawCalls:0,geometryCount:0,materialCount:0,textureCount:0};}};
    const recipientFamily=options.family||'fox',deerFit=recipientFamily==='deer',model=options.model;
    const baseBlades=software?12:15,trailCapacity=software?16:24,grassCount=trailCapacity,blades=deerFit?(software?18:22):baseBlades,rows=software?5:6,grassSlots=grassCount*2,fogCount=deerFit?(software?10:12):(software?8:10),moteCount=software?8:12,leafMoteCount=trailCapacity,totalMotes=moteCount+leafMoteCount;
    const meshes=[],geometries=new Set(),materials=new Set(),textures=new Set();
    const fit=measureRecipient(T,model,options.petRoot,parent,{width:.915,height:.95,depth:1.02,bodyHeight:.478});
    fit.grassScale=deerFit?clamp(fit.bodyHeight/.65*.88,.80,1.05):1;
    fit.grassDensity=blades/baseBlades;fit.grassSpread=deerFit?1.08:1;fit.grassLifetimeScale=deerFit?1.08:1;
    fit.standingGap=deerFit?[clamp(fit.width*.20,.12,.18),clamp(fit.width*.20,.12,.18)+.045]:[.16,.22];
    fit.standingInterval=deerFit?[.68,.96]:[1.45,2.15];fit.standingSeparation=deerFit?.66:.8125;fit.standingSector=deerFit?1.6:1;
    fit.stepSpacing=deerFit?clamp(fit.depth*.072,.072,.11):.092;
    fit.mistRadiusX=deerFit?clamp(fit.width*.35,.18,.29):.34;fit.mistRadiusZ=deerFit?clamp(fit.depth*.39,.28,.49):.34;
    fit.mistBottom=deerFit?fit.bodyHeight*.18:fit.height*.10;fit.mistTop=deerFit?fit.bodyHeight*1.08:fit.height*.57;
    fit.mistWidth=deerFit?clamp(fit.width*.39,.22,.32):.29;fit.mistTall=deerFit?fit.bodyHeight*.28:fit.height*.20;fit.mistStrength=deerFit?1.12:1;fit.contactSource='joint';
    const footIds=['FL','FR','HL','HR'],footNames=footIds.map(id=>id+'Foot');
    const feet=footNames.map(name=>model?.getObjectByName?.(name)||model?.getObjectByName?.(name.replace('Foot','Hoof'))||null);
    const restFootHeight=new Float64Array(4).fill(NaN);
    const chest=model?.getObjectByName?.('Chest'),hips=model?.getObjectByName?.('Hips');
    const footWorld=feet.map(()=>new T.Vector3()),footLocal=feet.map(()=>new T.Vector3()),footHeight=new Float64Array(4);
    const inverse=new T.Matrix4(),origin=new T.Vector3(),lastOrigin=new T.Vector3(),worldScale=new T.Vector3();
    const right=new T.Vector3(1,0,0),up=new T.Vector3(0,1,0),normal=new T.Vector3(0,0,1),cameraQ=new T.Quaternion();
    const body=new T.Vector3(),temp=new T.Vector3(),center=new T.Vector3(),world=new T.Vector3(),plantBest=new T.Vector3(),forward=new T.Vector3(0,0,1),stepDirection=new T.Vector3(0,0,1),wind={x:0,y:0,z:0};
    const trail=Array.from({length:trailCapacity},(_,slot)=>({slot,world:new T.Vector3(),born:-100,lifetime:0,seed:hash(slot+29),active:false,id:0,source:'standing',foot:0}));
    let trailCursor=0,emitted=0,emittedFootsteps=0,emittedStanding=0,standingAttempts=0,travel=0,moving=false,hasOrigin=false,rigAnchors=feet.filter(Boolean).length,nextStandingAt=.18,lastStandingFoot=-1;
    let disposed=false,time=0,height=.8,strength=1,resting=false,reducedMotion=false,paused=false,visible=true,visibilityGain=1,lastInputTime=null,wasFrozen=false;
    let lastTime=NaN,lastHeight=NaN,lastStrength=NaN,lastResting=null,lastGain=NaN,lastVisible=null,lastFrame='',updates=0,activeTrail=0,activeStanding=0,activeFootsteps=0;
    const tile=64,columns=8,atlasSize=512,canvas=global.document?.createElement?.('canvas');
    let ctx=canvas?.getContext?.('2d'),texture=null;
    const sprites={},painted=new Float64Array(grassSlots+fogCount+2).fill(-1);
    const cell=index=>({x:index%columns*tile,y:Math.floor(index/columns)*tile});
    if(ctx?.createImageData&&ctx?.drawImage){
      canvas.width=canvas.height=atlasSize;
      for(const kind of ['grass','grass-light','fog','mote','leaf-mote']){
        const c=global.document.createElement('canvas');c.width=c.height=tile;const cx=c.getContext('2d'),im=cx.createImageData(tile,tile);
        for(let y=0;y<tile;y++)for(let x=0;x<tile;x++){
          const u=(x+.5)/tile*2-1,v=(y+.5)/tile,d=Math.abs(u),k=(y*tile+x)*4;
          let red,green,blue,alpha;
          if(kind==='grass'||kind==='grass-light'){
            // A narrow off-centre midrib and a darker folded edge describe a
            // leaf, instead of a uniformly neon triangular card. Two gentle
            // tints share this atlas and alternate inside each living tuft.
            const tip=1-v,vein=Math.exp(-(((u+.15)*9)**2)),fold=.78+.22*smooth(-.55,.65,u),light=kind==='grass-light'?1:0;
            const fibre=Math.sin(u*33+v*9)*.018*(1-d),edge=1-smooth(.72,.99,d);
            red=(37+tip*80+vein*20+light*12)*(fold+fibre);green=(103+tip*92+vein*22+light*15)*(fold+fibre);blue=(31+tip*32+vein*10+light*2)*(fold+fibre);
            alpha=edge*smooth(0,.024,v)*(1-smooth(.965,1,v));
          }else if(kind==='fog'){
            const yy=(v-.5)*2;
            const lump=Math.exp(-((u+.22)**2/.32+(yy-.06)**2/.40))*.60+Math.exp(-((u-.32)**2/.20+(yy+.19)**2/.22))*.48+Math.exp(-((u+.17)**2/.17+(yy+.48)**2/.14))*.24;
            const curl=.80+.13*Math.sin(u*12+yy*4)+.07*Math.cos(yy*15-u*7);
            alpha=clamp(lump*curl)*(1-smooth(.72,1,Math.hypot(u,yy)));
            const hot=clamp(lump*.8);
            red=deerFit?27+109*hot:34+79*hot;green=deerFit?157+91*hot:148+81*hot;blue=deerFit?42+39*hot:73+25*hot;
          }else if(kind==='leaf-mote'){
            const yy=(v-.5)*2,r=Math.hypot(u*(1.1+.4*yy),yy),vein=Math.exp(-u*u*64);
            alpha=(1-smooth(.28,1,r))**1.4;red=164+75*vein;green=232+22*vein;blue=96+76*vein;
          }else{
            const r=Math.hypot(u,(v-.5)*2),core=Math.exp(-r*r*18);alpha=(1-smooth(.02,1,r))**2;
            red=141+111*core;green=223+31*core;blue=83+104*core;
          }
          im.data[k]=red;im.data[k+1]=green;im.data[k+2]=blue;im.data[k+3]=Math.round(clamp(alpha)*255);
        }
        cx.putImageData(im,0,0);sprites[kind]=c;
      }
      texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;texture.flipY=false;texture.generateMipmaps=false;texture.minFilter=texture.magFilter=T.LinearFilter;textures.add(texture);
    }else ctx=null;
    function paint(index,kind,opacity,growth=-1){
      const a=Math.round(clamp(opacity)*1024)/1024,shimmer=growth>=0?smooth(.04,.16,growth)*(1-smooth(.66,1.16,growth)):0;
      const band=shimmer>.001?Math.round(clamp(growth/.98)*20):0,light=Math.round(shimmer*24),key=a+band*2048+light*65536;
      if(!ctx||painted[index]===key)return false;
      const c=cell(index);ctx.clearRect(c.x,c.y,tile,tile);ctx.globalAlpha=a;ctx.drawImage(sprites[kind],c.x,c.y);ctx.globalAlpha=1;
      if(light>0){
        // A brief living highlight travels from the roots to the tips as each
        // tuft opens. Source-atop keeps it inside the fine leaves, never a halo
        // rectangle on the ground or a second opaque coat of paint.
        const y=c.y+tile*(1-band/20),gradient=ctx.createLinearGradient(0,y-11,0,y+11);
        gradient.addColorStop(0,'rgba(209,255,158,0)');gradient.addColorStop(.5,'rgba(235,255,192,.84)');gradient.addColorStop(1,'rgba(151,246,101,0)');
        ctx.globalCompositeOperation='source-atop';ctx.globalAlpha=light/24;ctx.fillStyle=gradient;ctx.fillRect(c.x,c.y,tile,tile);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
      }
      ctx.clearRect(c.x,c.y,tile,1);ctx.clearRect(c.x,c.y+tile-1,tile,1);ctx.clearRect(c.x,c.y,1,tile);ctx.clearRect(c.x+tile-1,c.y,1,tile);painted[index]=key;return true;
    }
    function uvAt(attribute,index,slot,u,v){const c=cell(slot);attribute.setXY(index,(c.x+1+u*(tile-2))/atlasSize,(c.y+1+(1-v)*(tile-2))/atlasSize);}
    function makeMesh(kind,vertices,indices,color){
      const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(vertices*3),3).setUsage(T.DynamicDrawUsage));geometry.setAttribute('uv',new T.BufferAttribute(new Float32Array(vertices*2),2));geometry.setIndex(indices);geometries.add(geometry);
      const material=new T.MeshBasicMaterial({color:texture?0xffffff:color,map:texture,transparent:true,opacity:1,depthTest:true,depthWrite:false,toneMapped:false,side:T.DoubleSide,forceSinglePass:true,blending:T.NormalBlending});
      material.flatShading=false;material.userData.softwareTexture=!!texture;materials.add(material);
      const mesh=new T.Mesh(geometry,material);mesh.name='pet-fx-fox-'+kind;mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=false;mesh.raycast=()=>{};mesh.userData.petAscensionFX=true;mesh.userData.fxPart=kind;mesh.userData.softwareSmooth=true;mesh.userData.softwareTexture=!!texture;parent.add(mesh);meshes.push(mesh);return mesh;
    }
    const grassIndices=[];for(let i=0;i<grassCount*blades;i++)for(let j=0;j<rows-1;j++){const v=i*rows*2+j*2;grassIndices.push(v,v+1,v+2,v+1,v+3,v+2);}
    const grassMesh=makeMesh('verdant-footstep-grass',grassCount*blades*rows*2,grassIndices,0x79b94d),grassPos=grassMesh.geometry.attributes.position;
    grassMesh.userData.verdantLayout={clumps:grassCount,blades,rows,attachedClumps:0,worldTrail:true,groundOnly:true,lifecycle:true,curved:true,staggeredGrowth:true,colourVariants:2,growthShimmer:true,understoryBlades:deerFit?blades-baseBlades:0};
    for(let c=0;c<grassCount;c++)for(let b=0;b<blades;b++)for(let j=0;j<rows;j++)for(let s=0;s<2;s++)uvAt(grassMesh.geometry.attributes.uv,(c*blades+b)*rows*2+j*2+s,c*2+b%2,s,j/(rows-1));
    const fogIndices=[];for(let i=0;i<fogCount;i++)for(let r=0;r<2;r++)for(let c=0;c<2;c++){const v=i*9+r*3+c;fogIndices.push(v,v+1,v+3,v+1,v+4,v+3);}
    const fogMesh=makeMesh('verdant-body-mist',fogCount*9,fogIndices,0x4dbf79),fogPos=fogMesh.geometry.attributes.position;
    for(let i=0;i<fogCount;i++)for(let r=0;r<3;r++)for(let c=0;c<3;c++)uvAt(fogMesh.geometry.attributes.uv,i*9+r*3+c,grassSlots+i,c/2,r/2);
    const moteIndices=[];for(let i=0;i<totalMotes;i++){const v=i*4;moteIndices.push(v,v+1,v+2,v+1,v+3,v+2);}
    const moteMesh=makeMesh('verdant-pollen',totalMotes*4,moteIndices,0xc4f19c),motePos=moteMesh.geometry.attributes.position;
    for(let i=0;i<totalMotes;i++)for(let v=0;v<4;v++)uvAt(moteMesh.geometry.attributes.uv,i*4+v,grassSlots+fogCount+(i>=moteCount?1:0),v%2,v<2?0:1);
    paint(grassSlots+fogCount,'mote',1);paint(grassSlots+fogCount+1,'leaf-mote',1);
    function readFrame(){
      parent.updateWorldMatrix(true,false);inverse.copy(parent.matrixWorld).invert();origin.setFromMatrixPosition(parent.matrixWorld);worldScale.setFromMatrixScale(parent.matrixWorld);model?.updateWorldMatrix?.(true,true);
      if(options.camera?.getWorldQuaternion){options.camera.updateWorldMatrix(true,false);options.camera.getWorldQuaternion(cameraQ);right.set(1,0,0).applyQuaternion(cameraQ).transformDirection(inverse);up.set(0,1,0).applyQuaternion(cameraQ).transformDirection(inverse);normal.crossVectors(right,up).normalize();}
      const contacts=deerFit?global.SpiritPetMotion?.get?.(model)?.getGroundContacts?.()?.feet:null;
      fit.contactSource=contacts?.length?'motion-soles':deerFit?'rest-adjusted-joint':'joint';
      for(let i=0;i<4;i++){
        const sole=contacts?.find(p=>p.id===footIds[i]);
        if(sole)footWorld[i].set(sole.x,sole.y,sole.z);
        else if(feet[i])feet[i].getWorldPosition(footWorld[i]);else footWorld[i].set(i%2?.15:-.15,0,i<2?.25:-.18).applyMatrix4(parent.matrixWorld);
        const rawHeight=(footWorld[i].y-origin.y)/Math.max(.001,worldScale.y);
        if(!Number.isFinite(restFootHeight[i]))restFootHeight[i]=rawHeight;
        footHeight[i]=deerFit&&!sole?rawHeight-restFootHeight[i]+.01:rawHeight;
        footWorld[i].y=origin.y+.009*worldScale.y;footLocal[i].copy(footWorld[i]).applyMatrix4(inverse);
      }
      if(chest&&hips){chest.getWorldPosition(body);hips.getWorldPosition(temp);body.add(temp).multiplyScalar(.5).applyMatrix4(inverse);}else body.set(0,height*.43,0);
      return [...parent.matrixWorld.elements,...right.toArray(),...up.toArray(),...body.toArray(),...footLocal.flatMap(p=>p.toArray())].map(v=>v.toFixed(7)).join(',');
    }
    function emitGrass(source){
      // Prefer a low foot; a lifted paw supplies neither height nor an attached
      // emitter. The sampled point is projected onto earth once, at birth.
      const attemptSerial=deerFit&&source==='standing'?standingAttempts++:emitted;
      const preferred=(attemptSerial*3)%4,low=Math.min(...footHeight),grounded=[0,1,2,3].filter(i=>footHeight[i]<=low+.065);
      const alternates=source==='standing'?grounded.filter(i=>i!==lastStandingFoot):grounded,eligible=alternates.length?alternates:grounded;
      let index=eligible.includes(preferred)?preferred:eligible[attemptSerial%eligible.length];const seed=hash(emitted*13.3+49);
      if(source==='standing'){
        if(options.petRoot?.getWorldDirection)options.petRoot.getWorldDirection(forward);else forward.set(0,0,1);
        forward.y=0;forward.normalize();
        const candidateFeet=deerFit?[index,...eligible.filter(i=>i!==index),...grounded.filter(i=>!eligible.includes(i))]:[index];
        let bestDistance=-1,bestFoot=index;
        // Keep a visible patch of earth between paws and leaves. Candidate
        // points favor the outer sides and avoid other living ground clumps.
        // A failed deer attempt advances its sampling pattern and can search
        // all four grounded hooves. A crowded sector must not repeatedly
        // block planting into clear earth elsewhere. Work stays <=24 samples.
        for(const candidateFoot of candidateFeet){
          const side=deerFit?Math.sign((footWorld[candidateFoot].x-origin.x)*forward.z-(footWorld[candidateFoot].z-origin.z)*forward.x)||1:candidateFoot%2?1:-1,along=candidateFoot<2?.25:-.35;
          const angle=Math.atan2(-forward.x*side+forward.z*along,forward.z*side+forward.x*along),sample=deerFit?attemptSerial+candidateFoot*19:emitted;
          for(let attempt=0;attempt<6;attempt++){
            const a=angle+(hash(sample*11+attempt*17+99)-.5)*fit.standingSector,distance=fit.standingGap[0]+(fit.standingGap[1]-fit.standingGap[0])*hash(sample*3+attempt*7+57);
            world.copy(footWorld[candidateFoot]);world.x+=Math.cos(a)*distance*worldScale.x;world.z+=Math.sin(a)*distance*worldScale.z;
            let nearest=Infinity;for(const other of trail)if(other.active){const dx=(other.world.x-world.x)/Math.max(.001,worldScale.x),dz=(other.world.z-world.z)/Math.max(.001,worldScale.z);nearest=Math.min(nearest,Math.hypot(dx,dz));}
            if(nearest>bestDistance){bestDistance=nearest;bestFoot=candidateFoot;plantBest.copy(world);}if(nearest>=fit.standingGap[0])break;
          }
          if(bestDistance>=fit.standingGap[0])break;
        }
        if(bestDistance<fit.standingGap[0]*fit.standingSeparation)return false;
        index=bestFoot;
      }else{
        const back=.11+.065*seed,lateral=(index%2?1:-1)*(.045+.045*hash(emitted+87));
        plantBest.copy(footWorld[index]);plantBest.x+=(-stepDirection.x*back+stepDirection.z*lateral)*worldScale.x;plantBest.z+=(-stepDirection.z*back-stepDirection.x*lateral)*worldScale.z;
      }
      const item=trail[trailCursor];trailCursor=(trailCursor+1)%trailCapacity;item.world.copy(plantBest);item.seed=seed;item.id=++emitted;item.source=source;item.foot=index;
      item.born=time;item.lifetime=(4.4+(source==='standing'?1:1.5)*hash(emitted+11))*fit.grassLifetimeScale;item.active=true;
      if(source==='standing'){emittedStanding++;lastStandingFoot=index;}else emittedFootsteps++;return true;
    }
    function clearGrass(){
      for(const item of trail)item.active=false;travel=0;moving=false;nextStandingAt=time+.22;
    }
    function advanceTrail(previous,discontinuity){
      if(!hasOrigin){lastOrigin.copy(origin);hasOrigin=true;return;}
      const dt=time-previous,distance=origin.distanceTo(lastOrigin)/Math.max(.001,worldScale.x);
      if(discontinuity){clearGrass();lastOrigin.copy(origin);return;}
      if(dt<0){clearGrass();lastOrigin.copy(origin);return;}
      else if(dt>0){
        for(const item of trail)if(item.active&&time-item.born>=item.lifetime)item.active=false;
        moving=distance>.001;
        if(distance>.85){clearGrass();}
        else if(moving){
          stepDirection.copy(origin).sub(lastOrigin);stepDirection.y=0;stepDirection.normalize();travel+=distance;nextStandingAt=time+.85+.35*hash(emitted+13);
          let n=0;while(travel>=fit.stepSpacing&&n<4){travel-=fit.stepSpacing;emitGrass('footstep');n++;}
        }else if(time>=nextStandingAt){
          emitGrass('standing');nextStandingAt=time+fit.standingInterval[0]+(fit.standingInterval[1]-fit.standingInterval[0])*hash(emitted+73);
        }
      }
      // The host refreshes the moved world frame once at the old timestamp
      // before advancing its clock. Retain that displacement until time moves;
      // presentation-only calls must neither emit nor swallow a real footstep.
      if(dt!==0)lastOrigin.copy(origin);
    }
    function windAt(x,y,z){
      wind.x=wind.y=wind.z=0;if(options.sampleWind)options.sampleWind(time,x,y,z,wind);else{wind.x=.075+.025*Math.sin(time*.31+z);wind.z=.045+.018*Math.cos(time*.27+x);}
      wind.x=clamp(finite(wind.x),-.24,.24);wind.z=clamp(finite(wind.z),-.24,.24);wind.y=clamp(finite(wind.y),-.03,.03);return wind;
    }
    function draw(){
      let atlasDirty=false;activeTrail=0;activeStanding=0;activeFootsteps=0;
      const gain=visibilityGain-1,leafHeight=.86*(1+.50*gain)*fit.grassScale,leafWidth=(1+.48*gain)*Math.sqrt(fit.grassScale);
      for(let c=0;c<grassCount;c++){
        const item=trail[c],seed=item.seed,age=time-item.born,life=item.active?clamp(age/item.lifetime):1;
        const alpha=item.active&&age>=0?smooth(0,.30,age)*(1-smooth(.58,1,life)):0;
        if(alpha>.01){activeTrail++;if(item.source==='standing')activeStanding++;else activeFootsteps++;}
        center.copy(item.world).applyMatrix4(inverse);
        // World samples keep wind at a planted tuft continuous when the fox
        // moves away. Gain alters leaf size, never its ground anchor or spread.
        windAt(item.world.x,item.world.y,item.world.z);
        atlasDirty=paint(c*2,'grass',alpha,age)||atlasDirty;atlasDirty=paint(c*2+1,'grass-light',alpha,age)||atlasDirty;
        for(let b=0;b<blades;b++){
          // Extra short leaves fill the base of the deer's tufts. The original
          // upper leaves retain their height and fine width instead of growing
          // into oversized blades that hide its hooves.
          const understory=deerFit&&b>=baseBlades,leafSeed=hash(seed*113+b*17),a=b*2.399963229728653+seed*TAU,spread=(.010+.047*hash(seed*79+b*7))*(understory?.74:fit.grassSpread);
          const unfurl=smooth(.024*b,.62+.024*b,age),length=(.130+.13*leafSeed)*unfurl*leafHeight*(understory?.68+.18*leafSeed:1),width=(.0055+.0035*hash(seed*53+b*11))*leafWidth;
          const lean=.036+.066*hash(seed*61+b*3),droop=.12+.21*hash(seed*41+b*13),wave=Math.sin(time*(1.25+.28*leafSeed)+seed*11+b*.73)*.010;
          for(let j=0;j<rows;j++){
            const v=j/(rows-1),tip=v*v,curl=tip*(.76+.24*v),spreadTip=spread+lean*curl;
            // Root positions do not sway or scale with the panorama boost.
            // Bent tips and slightly twisted faces keep the silhouettes soft
            // while the narrow, staggered leaves keep air between the stems.
            const bladeWidth=width*(.38+.62*Math.sin(Math.PI*v))*Math.pow(1-v,.64)*(alpha>.001?1:0);
            const x=center.x+Math.cos(a)*spreadTip+wind.x*tip*.18+wave*tip,z=center.z+Math.sin(a)*spreadTip+wind.z*tip*.18+wave*.43*tip;
            const y=center.y+length*(v-droop*v*v*v*v)*(alpha>.001?1:0),twist=a+.42*tip+.16*Math.sin(time*.71+seed*7+b)*tip;
            for(let s=0;s<2;s++){const side=s?1:-1,index=(c*blades+b)*rows*2+j*2+s;grassPos.setXYZ(index,x-Math.sin(twist)*bladeWidth*side,y,z+Math.cos(twist)*bladeWidth*side);}
          }
        }
      }
      for(let i=0;i<fogCount;i++){
        const seed=hash(i*17+3),life=fract(time*(.085+seed*.025)+i/fogCount),envelope=smooth(0,.16,life)*(1-smooth(.73,1,life));
        const angle=i/fogCount*TAU+.21,rad=.24+.10*seed+.10*life;
        const y=deerFit?fit.mistBottom+(fit.mistTop-fit.mistBottom)*life:height*(.10+.47*life),x=body.x+Math.cos(angle)*(deerFit?fit.mistRadiusX*(.82+.27*life):rad),z=body.z+Math.sin(angle)*(deerFit?fit.mistRadiusZ*(.82+.27*life):rad);
        windAt(x,y,z);center.set(x+wind.x*life*.8,y,z+wind.z*life*.8);
        const width=(deerFit?fit.mistWidth*(.86+.26*seed):.25+.075*seed)*(1+.20*life)*(1+.12*gain),tall=(deerFit?fit.mistTall*(.86+.28*seed):height*(.17+.07*seed))*(resting?.75:1),spin=.16*Math.sin(time*.47+seed*9);
        const opacity=envelope*(.44+.14*seed)*(resting?.80:1)*fit.mistStrength*(1+.55*gain);atlasDirty=paint(grassSlots+i,'fog',opacity)||atlasDirty;
        for(let r=0;r<3;r++)for(let c=0;c<3;c++){
          const u=c-1,v=r-1,curl=.025*Math.sin(time*.83+seed*7+v*2.8)*(1-u*u*.5),cu=u*Math.cos(spin)-v*Math.sin(spin),cv=u*Math.sin(spin)+v*Math.cos(spin);
          const index=i*9+r*3+c;fogPos.setXYZ(index,center.x+right.x*(cu*width+curl)+up.x*cv*tall,center.y+right.y*(cu*width+curl)+up.y*cv*tall,center.z+right.z*(cu*width+curl)+up.z*cv*tall);
        }
      }
      for(let i=0;i<moteCount;i++){
        const seed=hash(i+101),life=fract(time*(.11+seed*.035)+i/moteCount),envelope=smooth(0,.12,life)*(1-smooth(.68,1,life)),a=seed*TAU;
        center.set(body.x+Math.cos(a)*(deerFit?fit.mistRadiusX*(.55+.60*life):.17+.24*life),deerFit?fit.mistBottom+(fit.mistTop-fit.mistBottom)*life:height*(.09+.67*life),body.z+Math.sin(a)*(deerFit?fit.mistRadiusZ*(.55+.60*life):.17+.24*life));windAt(center.x,center.y,center.z);center.x+=wind.x*life;center.z+=wind.z*life;
        const size=(.010+.006*seed)*envelope*(1+.25*gain);
        for(let j=0;j<4;j++){const u=j%2?1:-1,v=j<2?-1:1;motePos.setXYZ(i*4+j,center.x+(right.x*u+up.x*v)*size,center.y+(right.y*u+up.y*v)*size,center.z+(right.z*u+up.z*v)*size);}
      }
      for(let i=0;i<leafMoteCount;i++){
        // Each fixed trail slot owns its own small leaf. Retiring another tuft
        // cannot reassign this particle or make it jump across the garden.
        const item=trail[i],age=time-item.born;
        const seed=hash((item?.seed||0)*173+i*29),life=fract(age*(.49+seed*.14)+seed*.74);
        const envelope=item.active?smooth(.18,.55,age)*smooth(0,.14,life)*(1-smooth(.65,1,life))*(1-smooth(.58,1,age/item.lifetime)):0;
        if(item)center.copy(item.world).applyMatrix4(inverse);else center.set(0,0,0);
        const angle=seed*TAU+.24*Math.sin(time*.71+i),radius=.018+life*(.045+.035*seed);
        windAt(item?.world.x||0,item?.world.y||0,item?.world.z||0);
        center.x+=Math.cos(angle)*radius+wind.x*life*.18;center.z+=Math.sin(angle)*radius+wind.z*life*.18;center.y+=.035+life*(.17+.08*seed);
        const size=(.0065+.0045*seed)*envelope*(1+.24*gain),spin=.35*Math.sin(time*1.8+seed*11)+angle;
        for(let j=0;j<4;j++){
          const u=(j%2?1:-1)*.64,v=(j<2?-1:1)*1.55,rx=u*Math.cos(spin)-v*Math.sin(spin),ry=u*Math.sin(spin)+v*Math.cos(spin),at=(moteCount+i)*4+j;
          motePos.setXYZ(at,center.x+(right.x*rx+up.x*ry)*size,center.y+(right.y*rx+up.y*ry)*size,center.z+(right.z*rx+up.z*ry)*size);
        }
      }
      grassPos.needsUpdate=fogPos.needsUpdate=motePos.needsUpdate=true;
      grassMesh.material.opacity=strength*.96;fogMesh.material.opacity=strength*(texture?1:.12*(1+.55*gain));moteMesh.material.opacity=strength*.78;
      for(const mesh of meshes)mesh.visible=visible;
      if(atlasDirty&&texture)texture.needsUpdate=true;updates++;
    }
    function update(input={}){
      if(disposed)return false;const previous=time;
      reducedMotion=input.reducedMotion===undefined?reducedMotion:!!input.reducedMotion;
      height=clamp(finite(input.heightRatio,height),.22,1.6);strength=clamp(finite(input.strength,strength));resting=input.resting===undefined?resting:!!input.resting;
      visibilityGain=clamp(finite(input.visibilityGain,visibilityGain),1,1.85);paused=input.paused===undefined?paused:!!input.paused;visible=input.visible===undefined?visible:!!input.visible;
      const incoming=Math.max(0,finite(input.time,lastInputTime===null?0:lastInputTime)),frozen=resting||reducedMotion||paused||!visible,resumed=wasFrozen&&!frozen;
      const delta=lastInputTime===null?0:incoming-lastInputTime,discontinuity=!frozen&&!wasFrozen&&(delta<0||delta>.5);
      if(!frozen&&!wasFrozen&&!discontinuity)time+=Math.max(0,delta);
      // Consume supplied time even while frozen: waking up cannot age the
      // garden, emit a backlog or jump the mist to a later phase.
      lastInputTime=incoming;wasFrozen=frozen;
      const frame=readFrame();
      if(frozen||resumed){lastOrigin.copy(origin);hasOrigin=true;moving=false;}
      advanceTrail(previous,discontinuity);
      if(!discontinuity&&time===lastTime&&height===lastHeight&&strength===lastStrength&&resting===lastResting&&visibilityGain===lastGain&&visible===lastVisible&&frame===lastFrame)return false;
      draw();lastTime=time;lastHeight=height;lastStrength=strength;lastResting=resting;lastGain=visibilityGain;lastVisible=visible;lastFrame=frame;return true;
    }
    function getStatus(){return{supported:true,version:156,family:'fox',recipientFamily,fit:{...fit,standingGap:fit.standingGap.slice(),standingInterval:fit.standingInterval.slice()},style:deerFit?'deer-layered-grass-with-emerald-lime-mist':'lush-curved-ground-grass-with-growing-jade-shimmer-and-leaf-motes',software,time,heightRatio:height,strength,resting,reducedMotion,paused,visible,visibilityGain,updates,disposed,
      particleCount:grassCount+fogCount+totalMotes,grassClumps:grassCount,bladesPerClump:blades,bladeRows:rows,colourVariants:2,trailCapacity,activeTrail,activeStanding,activeFootsteps,emittedGrass:emitted,emittedFootsteps,emittedStanding,standingAttempts:deerFit?standingAttempts:undefined,standingSeeds:emittedStanding,footstepSeeds:emittedFootsteps,moving,worldTrail:true,attachedGrass:0,rigAnchors,fogCount,moteCount,leafMoteCount,growthShimmer:true,
      grassDensity:fit.grassDensity,understoryBlades:deerFit?blades-baseBlades:0,mistStrength:fit.mistStrength,atlasTiles:grassSlots+fogCount+2,
      drawCalls:meshes.length,geometryCount:geometries.size,materialCount:materials.size,textureCount:textures.size,triangleCount:(grassIndices.length+fogIndices.length+moteIndices.length)/3,hasSoftTexture:!!texture};}
    function getDebugState(){return{...getStatus(),trail:trail.filter(t=>t.active).map(t=>({id:t.id,slot:t.slot,source:t.source,foot:t.foot,world:t.world.toArray(),born:t.born,age:time-t.born,lifetime:t.lifetime,growth:smooth(0,.82,time-t.born),opacity:smooth(0,.30,time-t.born)*(1-smooth(.58,1,(time-t.born)/t.lifetime))})),feet:footWorld.map(p=>p.toArray())};}
    function dispose(){if(disposed)return;disposed=true;for(const m of meshes)m.removeFromParent();geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());if(canvas)canvas.width=canvas.height=1;for(const s of Object.values(sprites))s.width=s.height=1;}
    update({time:0});return{supported:true,update,getStatus,getDebugState,dispose};
  }
  global.SpiritPetVerdantFX=Object.freeze({create,version:156});
})(typeof window!=='undefined'?window:globalThis);
