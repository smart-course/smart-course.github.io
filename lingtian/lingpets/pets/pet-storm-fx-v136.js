/* v138 · short branching discharges and quiet crawling electricity.
 * Original procedural lightning: one composite white/blue/violet surface,
 * real body attachment, and event directions that do not spin with pet yaw.
 * The shared ascension clock owns pause, visibility and reduced-motion time.
 */
(function(global){
  'use strict';
  const TAU=Math.PI*2,clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
  const finite=(n,f=0)=>Number.isFinite(n)?n:f,fract=n=>n-Math.floor(n);
  const smooth=(a,b,n)=>{const p=clamp((n-a)/(b-a));return p*p*(3-2*p);};
  const hash=n=>fract(Math.sin(n*127.1+311.7)*43758.5453123);

  function create(options={}){
    const T=options.THREE||global.THREE,parent=options.parent,software=!!options.software;
    if(!T?.BufferGeometry||!parent?.add)return{supported:false,update(){return false;},dispose(){},getStatus(){return{supported:false,version:138,family:'tiger',active:false,particleCount:0,drawCalls:0,geometryCount:0,materialCount:0,textureCount:0};}};
    const root=new T.Group();root.name='pet-storm-v136';root.userData.petAscensionFX=true;parent.add(root);
    const mainCount=software?4:6,crawlCount=software?4:5,mainSteps=9,branchSteps=4,crawlSteps=6;
    const parts=[],bolts=[],crawls=[],indices=[];let vertexCount=0;
    function part(kind,steps){const p={kind,steps,start:vertexCount,tile:parts.length,opacity:0,points:Array.from({length:steps+1},()=>new T.Vector3())};vertexCount+=(steps+1)*2;parts.push(p);for(let j=0;j<steps;j++){const v=p.start+j*2;indices.push(v,v+1,v+2,v+1,v+3,v+2);}return p;}
    for(let i=0;i<mainCount;i++){
      const seed=31+i*113.7;
      bolts.push({index:i,seed,period:1.06+hash(seed)*.79,phase:hash(seed+9),cycle:NaN,
        main:part('main',mainSteps),branches:[part('branch',branchSteps),part('branch',branchSteps)],
        origin:new T.Vector3(),end:new T.Vector3(),direction:new T.Vector3(),age:0,opacity:0,anchor:i%6});
    }
    for(let i=0;i<crawlCount;i++)crawls.push({index:i,seed:421+i*37.9,path:part('crawl',crawlSteps),opacity:0});

    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(vertexCount*3),3).setUsage(T.DynamicDrawUsage));
    geometry.setAttribute('uv',new T.BufferAttribute(new Float32Array(vertexCount*2),2));geometry.setIndex(indices);
    const tileSize=64,columns=4,atlasSize=2**Math.ceil(Math.log2(Math.max(columns*tileSize,Math.ceil(parts.length/columns)*tileSize)));
    let atlas=global.document?.createElement?.('canvas'),ctx=atlas?.getContext?.('2d'),texture=null;
    const sprites={};
    if(ctx?.createImageData&&ctx?.drawImage){
      atlas.width=atlas.height=atlasSize;
      for(const kind of ['main','branch','crawl']){
        const canvas=global.document.createElement('canvas');canvas.width=canvas.height=tileSize;
        const c=canvas.getContext('2d'),pixels=c.createImageData(tileSize,tileSize);
        for(let y=0;y<tileSize;y++)for(let x=0;x<tileSize;x++){
          const u=(x+.5)/tileSize*2-1,v=(y+.5)/tileSize,d=Math.abs(u),at=(y*tileSize+x)*4;
          const core=1-smooth(.085,.24,d),blue=Math.exp(-d*d*12),halo=Math.exp(-d*d*4.2)*(1-smooth(.66,.99,d));
          const ends=smooth(0,.035,v)*(1-smooth(.86,1,v));
          const a=Math.max(core,blue*.78,halo*.42)*ends;
          const mix=clamp(core*.88+blue*.13),outer=[91,79,232],inner=[239,251,255];
          for(let k=0;k<3;k++)pixels.data[at+k]=Math.round(outer[k]+(inner[k]-outer[k])*mix);
          pixels.data[at+3]=Math.round(a*255);
        }
        c.putImageData(pixels,0,0);sprites[kind]=canvas;
      }
      texture=new T.CanvasTexture(atlas);texture.colorSpace=T.SRGBColorSpace;texture.flipY=false;
      texture.generateMipmaps=false;texture.minFilter=texture.magFilter=T.LinearFilter;
    }else{atlas=null;ctx=null;}
    const material=new T.MeshBasicMaterial({map:texture,color:texture?0xffffff:0xa4b7ff,transparent:true,opacity:1,side:T.DoubleSide,
      depthWrite:false,depthTest:true,blending:T.NormalBlending,toneMapped:false,forceSinglePass:true});
    material.flatShading=false;material.userData.petFXBaseOpacity=1;material.userData.softwareTexture=!!texture;
    const mesh=new T.Mesh(geometry,material);mesh.name='pet-fx-tiger-branching-storm';mesh.frustumCulled=false;
    mesh.castShadow=mesh.receiveShadow=false;mesh.raycast=()=>{};mesh.userData.petAscensionFX=true;
    mesh.userData.fxPart='branching-storm';mesh.userData.softwareTexture=!!texture;mesh.userData.softwareSmooth=true;root.add(mesh);
    const uv=geometry.attributes.uv,positions=geometry.attributes.position,painted=new Float64Array(parts.length).fill(-1);
    for(const p of parts)for(let j=0;j<=p.steps;j++)for(let side=0;side<2;side++){
      const x=p.tile%columns*tileSize,y=Math.floor(p.tile/columns)*tileSize;
      uv.setXY(p.start+j*2+side,(x+.5+side*(tileSize-1))/atlasSize,(y+.5+j/p.steps*(tileSize-1))/atlasSize);
    }

    const inverseWorld=new T.Matrix4(),cameraQ=new T.Quaternion(),right=new T.Vector3(1,0,0),up=new T.Vector3(0,1,0),normal=new T.Vector3(0,0,1);
    const forward=new T.Vector3(0,0,1),bodyRight=new T.Vector3(1,0,0),bodyUp=new T.Vector3(0,1,0),worldUp=new T.Vector3(0,1,0);
    const tangent=new T.Vector3(),side=new T.Vector3(),previousSide=new T.Vector3(),axisA=new T.Vector3(),axisB=new T.Vector3(),temp=new T.Vector3(),end=new T.Vector3();
    const anchorSpecs=[
      {name:'Chest',side:-.23,up:.10,forward:.01,fallback:[-.23,.60,.19]},
      {name:'Chest',side:.23,up:.10,forward:.01,fallback:[.23,.60,.19]},
      {name:'Hips',side:-.23,up:.10,forward:-.01,fallback:[-.23,.53,-.24]},
      {name:'Hips',side:.23,up:.10,forward:-.01,fallback:[.23,.53,-.24]},
      {name:'Spine',side:0,up:.23,forward:.02,fallback:[0,.76,-.07]},
      {name:'Chest',side:0,up:.23,forward:.01,fallback:[0,.82,.18]},
      {name:'FLFoot',side:-.065,up:.015,forward:.055,fallback:[-.22,.12,.32]},
      {name:'FRFoot',side:.065,up:.015,forward:.055,fallback:[.22,.12,.32]},
      {name:'HLFoot',side:-.065,up:.015,forward:-.015,fallback:[-.22,.12,-.23]},
      {name:'HRFoot',side:.065,up:.015,forward:-.015,fallback:[.22,.12,-.23]}
    ];
    const model=options.model,petRoot=options.petRoot||model;
    const anchors=anchorSpecs.map(s=>({...s,node:model?.getObjectByName?.(s.name),position:new T.Vector3()}));
    const hasRig=anchors.some(a=>a.node?.getWorldPosition);
    const rigNodes=hasRig?[...new Set([petRoot,...anchors.map(a=>a.node)].filter(n=>n?.matrixWorld))]:[];
    const lastRig=new Float64Array(rigNodes.length*16).fill(NaN);
    const lastCamera=new Float64Array(16).fill(NaN),lastRoot=new Float64Array(16).fill(NaN);
    let disposed=false,time=0,h=.8,strength=1,visibilityGain=1,lastVisibilityGain=NaN,resting=false,reducedMotion=false,updates=0,lastTime=NaN,lastHeight=NaN,lastStrength=NaN;
    let activeBolts=0,activeBranches=0,peakOpacity=0,minimumOpacity=0,topologyChanges=0;

    function paint(p,value){
      p.opacity=Math.round(clamp(value)*1024)/1024;
      if(!ctx||painted[p.tile]===p.opacity)return false;
      const x=p.tile%columns*tileSize,y=Math.floor(p.tile/columns)*tileSize;
      ctx.clearRect(x,y,tileSize,tileSize);ctx.globalAlpha=p.opacity;ctx.drawImage(sprites[p.kind],x,y);
      ctx.clearRect(x,y,tileSize,1);ctx.clearRect(x,y+tileSize-1,tileSize,1);ctx.clearRect(x,y,1,tileSize);ctx.clearRect(x+tileSize-1,y,1,tileSize);
      painted[p.tile]=p.opacity;return true;
    }
    function sampleFrame(){
      root.updateWorldMatrix(true,false);inverseWorld.copy(root.matrixWorld).invert();
      if(options.camera?.getWorldQuaternion){
        options.camera.updateWorldMatrix(true,false);options.camera.getWorldQuaternion(cameraQ);
        right.set(1,0,0).applyQuaternion(cameraQ).transformDirection(inverseWorld);
        up.set(0,1,0).applyQuaternion(cameraQ).transformDirection(inverseWorld);normal.crossVectors(right,up).normalize();
      }
      if(petRoot?.matrixWorld){petRoot.updateWorldMatrix(true,false);
        bodyRight.setFromMatrixColumn(petRoot.matrixWorld,0).transformDirection(inverseWorld);
        bodyUp.setFromMatrixColumn(petRoot.matrixWorld,1).transformDirection(inverseWorld);
        forward.setFromMatrixColumn(petRoot.matrixWorld,2).transformDirection(inverseWorld);
      }
      for(const a of anchors){
        if(a.node?.getWorldPosition){a.node.getWorldPosition(a.position).applyMatrix4(inverseWorld);a.position.addScaledVector(bodyRight,a.side).addScaledVector(bodyUp,a.up).addScaledVector(forward,a.forward);}
        else a.position.set(a.fallback[0],h*a.fallback[1],a.fallback[2]);
      }
    }
    function newEvent(b,cycle){
      b.cycle=cycle;topologyChanges++;
      const seed=b.seed+cycle*37.17,angle=hash(seed+1)*TAU;
      b.anchor=(b.index+Math.floor(hash(seed+7)*4))%6;
      b.origin.copy(anchors[b.anchor].position);
      // Outward directions are captured in this world-aligned frame. A turn
      // can pull the short attached root; it never swings the whole discharge.
      b.direction.set(Math.cos(angle),-.18+hash(seed+2)*1.18,Math.sin(angle)).normalize();
      if(Math.abs(b.origin.x)>.08&&b.direction.x*b.origin.x<0)b.direction.x*=-1;
      const length=.30+hash(seed+3)*.35+(hash(seed+4)>.9?.14:0);
      b.end.copy(b.origin).addScaledVector(b.direction,length);b.end.y=Math.max(.065,b.end.y);
      b.width=.038+hash(seed+5)*.015;
      b.jitter=.050+hash(seed+6)*.045;
      b.seedNow=seed;
      b.branchAt=[3+Math.floor(hash(seed+11)*2),6+Math.floor(hash(seed+12)*2)];
    }
    function basis(direction){
      axisA.crossVectors(direction,worldUp);if(axisA.lengthSq()<1e-7)axisA.set(1,0,0);else axisA.normalize();
      axisB.crossVectors(direction,axisA).normalize();
    }
    function jagged(p,start,finish,seed,jitter){
      temp.copy(finish).sub(start);const len=temp.length();if(len<1e-8)temp.copy(up);else temp.divideScalar(len);basis(temp);
      for(let j=0;j<=p.steps;j++){
        const u=j/p.steps,edge=j===0||j===p.steps?0:1;
        p.points[j].copy(start).lerp(finish,u)
          .addScaledVector(axisA,(hash(seed+j*7.13)-.5)*jitter*2*edge)
          .addScaledVector(axisB,(hash(seed+j*9.31+3)-.5)*jitter*.8*edge);
      }
    }
    function strip(p,width){
      previousSide.copy(right);
      for(let j=0;j<=p.steps;j++){
        const a=p.points[Math.max(0,j-1)],b=p.points[Math.min(p.steps,j+1)];
        tangent.copy(b).sub(a);side.crossVectors(tangent,normal);
        if(side.lengthSq()<1e-8)side.copy(previousSide);else side.normalize();
        if(side.dot(previousSide)<0&&j>0)side.multiplyScalar(-1);previousSide.copy(side);
        // Keep most of the composite glow width; only the last fork tapers.
        // Expand the single composited glow across the same fixed strike path.
        const w=width*(.95-.40*smooth(.72,1,j/p.steps))*visibilityGain;
        for(let k=0;k<2;k++){
          const sign=k?1:-1,v=p.start+j*2+k,point=p.points[j];
          positions.setXYZ(v,point.x+side.x*w*sign,point.y+side.y*w*sign,point.z+side.z*w*sign);
        }
      }
    }
    function pulse(age,seed){
      // A quick first strike, a less intense restrike, then a soft decay.
      // Per-event spacing and length differ, avoiding a metronomic flicker.
      const first=smooth(0,.035,age)*(1-smooth(.075,.17,age));
      const secondStart=.17+hash(seed+19)*.055;
      const second=smooth(secondStart,secondStart+.023,age)*(1-smooth(secondStart+.065,secondStart+.19,age))*(.67+hash(seed+21)*.24);
      const residual=.16*smooth(.04,.08,age)*(1-smooth(.27,.43,age));
      return Math.max(first,second,residual);
    }
    function draw(){
      sampleFrame();let dirty=false;activeBolts=activeBranches=0;peakOpacity=0;minimumOpacity=1;
      for(const b of bolts){
        const t=time+b.phase*b.period,cycle=Math.floor(t/b.period),age=t-cycle*b.period;
        if(cycle!==b.cycle)newEvent(b,cycle);
        b.age=age;b.opacity=pulse(age,b.seedNow)*strength;
        if(b.opacity>.035){activeBolts++;activeBranches+=2;}
        peakOpacity=Math.max(peakOpacity,b.opacity);minimumOpacity=Math.min(minimumOpacity,b.opacity);
        // Frozen topology throughout both flashes. Only the attachment root
        // follows the shoulder, yielding a brief natural stretch during gait.
        jagged(b.main,anchors[b.anchor].position,b.end,b.seedNow,b.jitter);
        strip(b.main,b.width);dirty=paint(b.main,b.opacity)||dirty;
        for(let k=0;k<2;k++){
          const branch=b.branches[k],start=b.main.points[b.branchAt[k]],seed=b.seedNow+71+k*29;
          end.copy(b.direction).multiplyScalar(.12+hash(seed)*.12);
          end.x+=(hash(seed+2)-.5)*.45;end.y+=.08+hash(seed+3)*.16;end.z+=(hash(seed+4)-.5)*.36;
          end.add(start);jagged(branch,start,end,seed,b.jitter*.68);strip(branch,b.width*(k?.52:.65));
          dirty=paint(branch,b.opacity*(k?.68:.85))||dirty;
        }
      }
      for(const c of crawls){
        const epoch=Math.floor(time/(.24+hash(c.seed)*.13)),seed=c.seed+epoch*17.83;
        const pair=[[1,7],[3,9],[4,5],[0,6],[2,8]][c.index];
        const start=anchors[pair[0]].position,finish=anchors[pair[1]].position;
        // A few small surface arcs preserve a charged body in the quiet gaps.
        // Their irregular onsets are independent of the larger discharges.
        const life=fract(time/(.61+hash(c.seed+1)*.42)+hash(c.seed+2));
        c.opacity=(.16+.68*smooth(.02,.12,life)*(1-smooth(.36,.64,life)))*strength;
        jagged(c.path,start,finish,seed,.035);strip(c.path,.023+hash(seed+4)*.008);
        dirty=paint(c.path,c.opacity)||dirty;
      }
      positions.needsUpdate=true;if(dirty&&texture)texture.needsUpdate=true;
      mesh.visible=strength>0;if(!texture)material.opacity=.72*strength;
      lastTime=time;lastHeight=h;lastStrength=strength;lastVisibilityGain=visibilityGain;updates++;
    }
    function update(input={}){
      if(disposed)return false;
      resting=input.resting===undefined?resting:!!input.resting;
      reducedMotion=input.reducedMotion===undefined?reducedMotion:!!input.reducedMotion;
      // Standalone reduced-motion callers freeze at the current pose. The
      // host already freezes time and passes false for its own settled clock.
      if(!reducedMotion||!Number.isFinite(lastTime))time=Math.max(0,finite(input.time,time));
      h=clamp(finite(input.heightRatio,h),.22,1.6);strength=clamp(finite(input.strength,resting?.28:1));
      visibilityGain=clamp(finite(input.visibilityGain,visibilityGain),1,1.85);
      root.updateWorldMatrix(true,false);options.camera?.updateWorldMatrix?.(true,false);
      let frameChanged=false;
      const matrices=[root.matrixWorld.elements,options.camera?.matrixWorld?.elements],caches=[lastRoot,lastCamera];
      for(let m=0;m<matrices.length;m++)if(matrices[m])for(let i=0;i<16;i++){const n=matrices[m][i];if(!Number.isFinite(caches[m][i])||Math.abs(n-caches[m][i])>1e-10)frameChanged=true;caches[m][i]=n;}
      // A paused host may change a pose or heading without advancing time.
      // Refresh the attached starts, while retaining the discharge's endpoint,
      // random topology, age and atlas opacity at precisely the same phase.
      for(let j=0;j<rigNodes.length;j++){
        const node=rigNodes[j];node.updateWorldMatrix?.(true,false);
        for(let i=0;i<16;i++){const n=node.matrixWorld.elements[i],at=j*16+i;if(!Number.isFinite(lastRig[at])||Math.abs(n-lastRig[at])>1e-10)frameChanged=true;lastRig[at]=n;}
      }
      if(time===lastTime&&h===lastHeight&&strength===lastStrength&&visibilityGain===lastVisibilityGain&&!frameChanged)return false;
      draw();return true;
    }
    function getStatus(){return{supported:true,version:138,family:'tiger',style:'body-crawling-and-branching-lightning',software,active:!disposed&&strength>0,disposed,
      particleCount:mainCount*3+crawlCount,boltCount:mainCount,branchCount:mainCount*2,crawlCount,activeBolts,activeBranches,
      opacityRange:[minimumOpacity,peakOpacity],boltOpacities:bolts.map(b=>b.opacity),boltAges:bolts.map(b=>b.age),
      eventPeriods:bolts.map(b=>b.period),topologyChanges,anchorCount:anchors.length,rigAnchors:hasRig,
      eventDirections:bolts.map(b=>b.direction.toArray()),windSpace:'normalized-world-aligned',time,heightRatio:h,strength,resting,reducedMotion,visibilityGain,updates,
      drawCalls:1,geometryCount:1,materialCount:1,textureCount:texture?1:0,triangleCount:indices.length/3,hasSoftTexture:!!texture};}
    function dispose(){if(disposed)return;disposed=true;root.removeFromParent();root.clear();geometry.dispose();material.dispose();texture?.dispose();
      if(atlas)atlas.width=atlas.height=1;for(const sprite of Object.values(sprites))sprite.width=sprite.height=1;atlas=null;ctx=null;}
    update({time:0});return{supported:true,update,getStatus,dispose};
  }
  global.SpiritPetStormFX=Object.freeze({create,version:138});
})(typeof window!=='undefined'?window:globalThis);
