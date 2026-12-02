/* v138: readable cold vapour / fine ice / hoof frost at garden distance.
 * A normalized, world-aligned host supplies time. No model/material mutation.
 * Three r160; the same soft RGBA atlas serves Canvas and WebGL geometry.
 */
(function(global){
  'use strict';
  const TAU=Math.PI*2,clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n)),finite=(n,f)=>Number.isFinite(Number(n))?Number(n):f;
  const fract=n=>n-Math.floor(n),smooth=(a,b,n)=>{const p=clamp((n-a)/(b-a));return p*p*(3-2*p);};
  const hash=n=>fract(Math.sin(n*127.1+311.7)*43758.5453123);
  function create(options={}){
    const T=options.THREE||global.THREE,parent=options.parent,software=!!options.software,family=options.family==='dragon'?'dragon':'qilin';
    if(!T?.BufferGeometry||!parent?.add)return{supported:false,update(){return false;},dispose(){},getStatus(){return{supported:false,version:138,family,particleCount:0,drawCalls:0,geometryCount:0,materialCount:0,textureCount:0};}};
    const camera=options.camera,model=options.model,petRoot=options.petRoot||model;
    const mistCount=software?12:16,iceCount=software?14:20,flakeCount=software?8:12,frostCount=4;
    // Follow the dragon's rising spine and long tail; the final four limb
    // anchors still supply the frost projected onto the ground beneath it.
    const specs=family==='dragon'?[
      {bone:'Spine02',offset:[-.11,.005,.005],fallback:[-.11,.425,.17]},
      {bone:'Spine03',offset:[.105,.005,.005],fallback:[.105,.565,.27]},
      {bone:'Tail02',offset:[-.085,.01,-.005],fallback:[-.085,.11,-.29]},
      {bone:'Tail03',offset:[.075,.01,-.005],fallback:[.08,.175,-.46]},
      {bone:'Neck',offset:[-.095,.01,0],fallback:[-.10,.705,.35]},
      {bone:'Neck',offset:[.095,.01,0],fallback:[.09,.705,.35]},
      {bone:'ArmLLower',offset:[-.025,-.01,.02],fallback:[-.24,.37,.175]},
      {bone:'ArmRLower',offset:[.025,-.01,.02],fallback:[.24,.37,.18]},
      {bone:'LegLLower',offset:[-.02,-.012,.02],fallback:[-.225,.10,0]},
      {bone:'LegRLower',offset:[.02,-.012,.02],fallback:[.225,.10,0]}
    ]:[
      {bone:'Chest',offset:[-.175,.015,.025],fallback:[-.175,.53,.19]},
      {bone:'Chest',offset:[.175,.015,.025],fallback:[.175,.53,.19]},
      {bone:'Hips',offset:[-.16,.015,-.015],fallback:[-.16,.45,-.17]},
      {bone:'Hips',offset:[.16,.015,-.015],fallback:[.16,.45,-.17]},
      {bone:'Neck',offset:[-.13,.015,-.005],fallback:[-.13,.60,.28]},
      {bone:'Neck',offset:[.13,.015,-.005],fallback:[.13,.60,.28]},
      {bone:'FLFoot',offset:[-.045,.005,.025],fallback:[-.16,.06,.27]},
      {bone:'FRFoot',offset:[.045,.005,.025],fallback:[.16,.06,.27]},
      {bone:'HLFoot',offset:[-.045,.005,-.025],fallback:[-.16,.06,-.18]},
      {bone:'HRFoot',offset:[.045,.005,-.025],fallback:[.16,.06,-.18]}
    ];
    const anchors=specs.map(s=>({...s,node:model?.getObjectByName?.(s.bone),point:new T.Vector3()}));
    const inverse=new T.Matrix4(),basis=new T.Matrix4(),q=new T.Quaternion();
    const right=new T.Vector3(1,0,0),up=new T.Vector3(0,1,0),normal=new T.Vector3(0,0,1),bodyX=new T.Vector3(1,0,0),bodyY=new T.Vector3(0,1,0),bodyZ=new T.Vector3(0,0,1);
    const world=new T.Vector3(),offset=new T.Vector3(),wind=new T.Vector3(),point=new T.Vector3();
    const meshes=[],geometries=new Set(),materials=new Set(),textures=new Set(),parts=[];
    let time=0,height=.8,strength=1,visibilityGain=1,resting=false,reducedMotion=false,disposed=false,updates=0,animationUpdates=0,textureUpdates=0,anchoredCount=0;
    let lastTime=NaN,lastHeight=NaN,lastStrength=NaN,lastVisibilityGain=NaN,lastResting=null,lastFrame='',mistAlphaRange=[0,0],iceAlphaRange=[0,0];
    const tileSize=64,columns=8,tileCount=mistCount+iceCount+flakeCount+frostCount,atlasSize=512;
    const atlas=global.document?.createElement?.('canvas'),ctx=atlas?.getContext?.('2d'),sprites={};let texture=null;
    if(atlas&&ctx?.createImageData&&ctx?.drawImage){
      atlas.width=atlas.height=atlasSize;
      for(const kind of ['mist','ice','flake','frost']){
        const canvas=global.document.createElement('canvas');canvas.width=canvas.height=tileSize;const c=canvas.getContext('2d');
        if(kind==='mist'||kind==='ice'){
          const image=c.createImageData(tileSize,tileSize);
          for(let y=0;y<tileSize;y++)for(let x=0;x<tileSize;x++){
            const u=(x+.5)/tileSize*2-1,v=(y+.5)/tileSize*2-1,r=Math.hypot(u,v),k=(y*tileSize+x)*4;
            let alpha,light;
            if(kind==='mist'){
              const a=Math.exp(-((u+.23)**2/.30+(v+.08)**2/.34))*.82,b=Math.exp(-((u-.26)**2/.23+(v-.16)**2/.26))*.78;
              const swirl=.80+.12*Math.sin(u*13+v*8)+.06*Math.sin(u*5-v*17+1.1),core=.13*Math.exp(-((u+.05)**2/.13+v*v/.12));
              alpha=(Math.max(a,b)*swirl+core)*(1-smooth(.66,.99,r));light=.34+.60*Math.exp(-r*r*3.9);
            }else{
              const d=Math.abs(u)*.83+Math.abs(v)*.43;
              alpha=(1-smooth(.72,.96,d))*(1-smooth(.83,.99,Math.abs(v)))*.96;
              light=.26+.40*(1-Math.abs(u))+.38*(1-smooth(.01,.08,Math.abs(u+.12*v)))+.10*Math.sin(v*4.1);
            }
            const tint=clamp(light),outer=[20,133,234],inner=[222,255,255];
            for(let j=0;j<3;j++)image.data[k+j]=Math.round(outer[j]+(inner[j]-outer[j])*tint);
            image.data[k+3]=Math.round(clamp(alpha)*255);
          }
          c.putImageData(image,0,0);
        }else if(kind==='flake'){
          c.translate(32,32);c.lineCap='round';c.strokeStyle='rgba(70,182,248,.34)';c.lineWidth=9;
          const draw=()=>{c.beginPath();for(let i=0;i<6;i++){const a=i/6*TAU,co=Math.cos(a),si=Math.sin(a);c.moveTo(0,0);c.lineTo(co*24,si*24);for(const sign of [-1,1]){const aa=a+sign*.78;c.moveTo(co*15,si*15);c.lineTo(co*15-Math.cos(aa)*9,si*15-Math.sin(aa)*9);}}c.stroke();};
          draw();c.strokeStyle='rgba(229,255,255,.98)';c.lineWidth=2.8;draw();
        }else{
          const g=c.createRadialGradient(32,32,2,32,32,29);g.addColorStop(0,'rgba(185,244,255,.56)');g.addColorStop(.42,'rgba(79,185,228,.25)');g.addColorStop(1,'rgba(45,156,215,0)');c.fillStyle=g;c.fillRect(0,0,64,64);
          c.strokeStyle='rgba(211,253,255,.94)';c.lineWidth=1.8;c.lineCap='round';c.beginPath();
          for(let i=0;i<6;i++){const a=i*1.047+.12,co=Math.cos(a),si=Math.sin(a),len=18+hash(i+12)*9;c.moveTo(32,32);c.lineTo(32+co*len*.43+3*Math.sin(i),32+si*len*.43);c.lineTo(32+co*len,32+si*len);c.moveTo(32+co*len*.6,32+si*len*.6);c.lineTo(32+co*len*.63-si*6,32+si*len*.63+co*6);}c.stroke();
        }
        sprites[kind]=canvas;
      }
      texture=new T.CanvasTexture(atlas);texture.colorSpace=T.SRGBColorSpace;texture.flipY=false;texture.generateMipmaps=false;texture.minFilter=texture.magFilter=T.LinearFilter;textures.add(texture);
    }
    function make(kind,count,vertices,triangleIndices,withColours=false){
      const geometry=new T.BufferGeometry(),positions=new Float32Array(count*vertices*3),uv=new Float32Array(count*vertices*2),indices=[];
      const colours=withColours?new Float32Array(count*vertices*3).fill(1):null;
      for(let i=0;i<count;i++)for(const index of triangleIndices)indices.push(i*vertices+index);
      geometry.setAttribute('position',new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage));geometry.setAttribute('uv',new T.BufferAttribute(uv,2));geometry.setIndex(indices);
      if(colours)geometry.setAttribute('color',new T.BufferAttribute(colours,3));geometries.add(geometry);
      const material=new T.MeshBasicMaterial({map:texture,color:texture?0xffffff:0x9deaff,vertexColors:!!colours,transparent:true,opacity:1,side:T.DoubleSide,depthWrite:false,depthTest:true,blending:T.NormalBlending,toneMapped:false,forceSinglePass:true});
      material.flatShading=false;material.userData.softwareTexture=!!texture;materials.add(material);
      const mesh=new T.Mesh(geometry,material);mesh.name='pet-fx-'+family+'-'+kind;mesh.userData.petAscensionFX=true;mesh.userData.fxPart=kind;mesh.userData.softwareTexture=!!texture;mesh.userData.softwareSmooth=true;mesh.castShadow=mesh.receiveShadow=false;mesh.frustumCulled=false;mesh.raycast=()=>{};parent.add(mesh);meshes.push(mesh);
      return{mesh,geometry,positions,uv,colours,vertices,count,indices};
    }
    const mist=make('cold-body-vapour',mistCount,4,[0,1,2,1,3,2]);
    const iceFaces=[];for(let side=0;side<4;side++){const a=2+side,b=2+(side+1)%4;iceFaces.push(0,a,b,1,b,a);}
    const ice=make('floating-frost-crystals',iceCount,24,Array.from({length:24},(_,i)=>i),true);
    const glints=make('snowflakes-and-hoof-frost',flakeCount+frostCount,4,[0,1,2,1,3,2]);
    function addPart(batch,index,kind){const p={batch,index,kind,tile:parts.length,seed:hash(parts.length*13.17+7),painted:NaN,alpha:0};parts.push(p);return p;}
    const mists=Array.from({length:mistCount},(_,i)=>addPart(mist,i,'mist')),ices=Array.from({length:iceCount},(_,i)=>addPart(ice,i,'ice'));
    const flakes=Array.from({length:flakeCount},(_,i)=>addPart(glints,i,'flake')),frost=Array.from({length:frostCount},(_,i)=>addPart(glints,flakeCount+i,'frost'));
    function uvAt(p,index,u,v){p.batch.uv[(p.index*p.batch.vertices+index)*2]=(p.tile%columns*tileSize+1+u*(tileSize-2))/atlasSize;p.batch.uv[(p.index*p.batch.vertices+index)*2+1]=(Math.floor(p.tile/columns)*tileSize+1+v*(tileSize-2))/atlasSize;}
    for(const p of [...mists,...flakes,...frost])for(let j=0;j<4;j++)uvAt(p,j,j%2,j<2?1:0);
    for(const p of ices)for(let face=0;face<8;face++){
      const top=face%2===0,coord=top?[[.5,.03],[.1,.5],[.9,.5]]:[[.5,.97],[.9,.5],[.1,.5]];
      for(let j=0;j<3;j++){uvAt(p,face*3+j,...coord[j]);const light=[1,.77,.91,.68][Math.floor(face/2)];for(let k=0;k<3;k++)ice.colours[(p.index*24+face*3+j)*3+k]=light;}
    }
    function paint(p,alpha){
      p.alpha=Math.round(clamp(alpha)*1024)/1024;if(!texture||p.painted===p.alpha)return false;
      const x=p.tile%columns*tileSize,y=Math.floor(p.tile/columns)*tileSize;ctx.clearRect(x,y,tileSize,tileSize);ctx.globalAlpha=p.alpha;ctx.drawImage(sprites[p.kind],x,y);ctx.globalAlpha=1;
      ctx.clearRect(x,y,tileSize,1);ctx.clearRect(x,y+tileSize-1,tileSize,1);ctx.clearRect(x,y,1,tileSize);ctx.clearRect(x+tileSize-1,y,1,tileSize);p.painted=p.alpha;return true;
    }
    function frame(){
      parent.updateWorldMatrix(true,false);inverse.copy(parent.matrixWorld).invert();model?.updateWorldMatrix?.(true,true);
      if(petRoot?.matrixWorld){petRoot.updateWorldMatrix(true,false);basis.copy(inverse).multiply(petRoot.matrixWorld);bodyX.setFromMatrixColumn(basis,0).normalize();bodyY.setFromMatrixColumn(basis,1).normalize();bodyZ.setFromMatrixColumn(basis,2).normalize();}
      if(camera?.getWorldQuaternion){camera.updateWorldMatrix(true,false);camera.getWorldQuaternion(q);right.set(1,0,0).applyQuaternion(q).transformDirection(inverse);up.set(0,1,0).applyQuaternion(q).transformDirection(inverse);normal.crossVectors(right,up).normalize();}
      anchoredCount=0;
      for(const a of anchors){if(a.node?.getWorldPosition){a.node.getWorldPosition(a.point).applyMatrix4(inverse);a.point.addScaledVector(bodyX,a.offset[0]).addScaledVector(bodyY,a.offset[1]).addScaledVector(bodyZ,a.offset[2]);anchoredCount++;}else a.point.set(a.fallback[0],a.fallback[1]*height,a.fallback[2]);}
      return [...right.toArray(),...up.toArray(),...anchors.flatMap(a=>a.point.toArray())].map(n=>n.toFixed(7)).join(',');
    }
    function breeze(t,x,y,z){wind.set(0,0,0);if(options.sampleWind)options.sampleWind(t,x,y,z,wind);else wind.set(.07+.025*Math.sin(t*.3+z),.008*Math.sin(t*.2),.04+.02*Math.sin(t*.21+x));wind.x=clamp(finite(wind.x,0),-.25,.25);wind.y=clamp(finite(wind.y,0),-.04,.04);wind.z=clamp(finite(wind.z,0),-.25,.25);}
    function quad(p,x,y,z,w,h,angle=0,ground=false){
      const ca=Math.cos(angle),sa=Math.sin(angle),k=p.index*4*3;
      for(let j=0;j<4;j++){const u=j%2?1:-1,v=j<2?-1:1,dx=u*w*ca-v*h*sa,dy=u*w*sa+v*h*ca;
        p.batch.positions[k+j*3]=x+(ground?dx:right.x*dx+up.x*dy);p.batch.positions[k+j*3+1]=y+(ground?0:right.y*dx+up.y*dy);p.batch.positions[k+j*3+2]=z+(ground?dy:right.z*dx+up.z*dy);
      }
    }
    function crystal(p,x,y,z,r,length,angle,tilt){
      const ca=Math.cos(angle),sa=Math.sin(angle),ct=Math.cos(tilt),st=Math.sin(tilt),shape=[[r*.36,length*.65,r*.12],[-r*.20,-length*.35,-r*.13],[r,0,0],[r*.18,length*.06,r*.78],[-r*.84,-length*.04,r*.06],[0,length*.05,-r*.69]];
      let n=0;for(const vertex of iceFaces){const v=shape[vertex],rx=v[0]*ca-v[2]*sa,rz=v[0]*sa+v[2]*ca,yy=v[1]*ct-rz*st,zz=v[1]*st+rz*ct,k=(p.index*24+n++)*3;ice.positions[k]=x+rx;ice.positions[k+1]=y+yy;ice.positions[k+2]=z+zz;}
    }
    function update(input={}){
      if(disposed)return false;reducedMotion=input.reducedMotion===undefined?reducedMotion:!!input.reducedMotion;
      if(!reducedMotion||!Number.isFinite(lastTime))time=Math.max(0,finite(input.time,time));height=clamp(finite(input.heightRatio,height),.22,1.6);strength=clamp(finite(input.strength,strength));visibilityGain=clamp(finite(input.visibilityGain,visibilityGain),1,1.85);resting=!!input.resting;
      const key=frame(),clockChanged=time!==lastTime;if(!clockChanged&&height===lastHeight&&strength===lastStrength&&visibilityGain===lastVisibilityGain&&resting===lastResting&&key===lastFrame)return false;
      if(clockChanged)animationUpdates++;
      // Only the light's local cross-section changes with camera distance.
      // All bone points, world-space drifts, phases and birth/death times stay put.
      let dirty=false,minMist=1,maxMist=0,minIce=1,maxIce=0;const quiet=resting?.68:1,gain=visibilityGain-1;
      for(const p of mists){
        const i=p.index,s=p.seed,a=anchors[i%anchors.length].point,life=fract(time*(.105+s*.035)+s),alive=smooth(0,.20,life)*(1-smooth(.62,1,life));
        const direction=s*TAU+Math.sin(s*18)*.4,radius=(.025+.18*life)*quiet;breeze(time-life*2,a.x,a.y,a.z);
        const x=a.x+Math.cos(direction)*radius+wind.x*life*1.2,z=a.z+Math.sin(direction)*radius+wind.z*life*1.2,y=Math.max(.035,a.y-height*(.025+.11*life)+.035*Math.sin(life*Math.PI));
        const w=(.15+.13*life+s*.025)*quiet*1.18*(1+gain*.55),h=w*(.66+.23*s),alpha=.78*alive*strength;
        quad(p,x,y,z,w,h,.18*Math.sin(time*.35+s*12));dirty=paint(p,alpha)||dirty;minMist=Math.min(minMist,alpha);maxMist=Math.max(maxMist,alpha);
      }
      for(const p of ices){
        const s=p.seed,i=p.index,base=anchors[[0,1,2,3,6,7,8,9][i%8]].point,life=fract(time*(.095+s*.035)+s),alive=smooth(0,.12,life)*(1-smooth(.74,1,life));
        const angle=s*TAU,drift=.045+.20*life;breeze(time-life*2,base.x,base.y,base.z);
        const x=base.x+Math.cos(angle)*drift+wind.x*life*.7,z=base.z+Math.sin(angle)*drift+wind.z*life*.7,y=Math.max(.04,base.y+height*(-.05+.23*life));
        const size=(.023+s*.020)*(.58+.42*alive)*quiet*(1+gain*.18),alpha=(.72+.25*s)*alive*strength;
        crystal(p,x,y,z,size,(.095+s*.105)*(.70+.30*alive)*quiet*(1+gain*.08),angle+.22*Math.sin(time*.57+s*13),.2*Math.sin(time*.41+s*15));dirty=paint(p,alpha)||dirty;minIce=Math.min(minIce,alpha);maxIce=Math.max(maxIce,alpha);
      }
      for(const p of flakes){
        const s=p.seed,base=anchors[(p.index*3+1)%anchors.length].point,life=fract(time*(.12+s*.05)+s),alive=smooth(0,.13,life)*(1-smooth(.60,1,life));breeze(time-life,base.x,base.y,base.z);
        const a=s*TAU,r=.11+.22*life,x=base.x+Math.cos(a)*r+wind.x*life,y=Math.max(.035,base.y+height*(.11-.23*life)),z=base.z+Math.sin(a)*r+wind.z*life,w=(.022+s*.014)*quiet*1.12*(1+gain*.52);
        quad(p,x,y,z,w,w,.30*Math.sin(time*.37+s*17));dirty=paint(p,alive*.90*strength)||dirty;
      }
      for(const p of frost){
        const a=anchors[6+p.index-flakeCount].point,s=p.seed,life=fract(time*.075+s),pulse=.48+.36*Math.sin(life*Math.PI),w=(.10+.055*pulse)*quiet*1.15*(1+gain*.65);
        quad(p,a.x,.014,a.z,w,w*.8,s*TAU,true);dirty=paint(p,pulse*.95*strength)||dirty;
      }
      for(const m of meshes){m.geometry.attributes.position.needsUpdate=true;m.visible=strength>0;m.material.opacity=texture?1:strength*.70;}
      mist.mesh.material.opacity=(texture?1:strength*.70)*(.94+gain*.07);
      if(dirty&&texture){texture.needsUpdate=true;textureUpdates++;}mistAlphaRange=[minMist,maxMist];iceAlphaRange=[minIce,maxIce];lastTime=time;lastHeight=height;lastStrength=strength;lastVisibilityGain=visibilityGain;lastResting=resting;lastFrame=key;updates++;return true;
    }
    function getStatus(){return{supported:true,version:138,family,style:'body-frost-vapour-and-floating-ice',software,time,heightRatio:height,strength,visibilityGain,resting,reducedMotion,disposed,updates,animationUpdates,textureUpdates,windSpace:'normalized-world-aligned',bodyAnchored:anchoredCount>0,anchoredEmitters:anchoredCount,mistCount,iceCount,flakeCount,hoofFrostCount:frostCount,mistAlphaRange,iceAlphaRange,particleCount:tileCount,drawCalls:meshes.length,geometryCount:geometries.size,materialCount:materials.size,textureCount:textures.size,triangleCount:mist.indices.length/3+ice.indices.length/3+glints.indices.length/3,hasSoftTexture:!!texture};}
    function dispose(){if(disposed)return;disposed=true;meshes.forEach(m=>m.removeFromParent());geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());if(atlas)atlas.width=atlas.height=1;for(const sprite of Object.values(sprites))sprite.width=sprite.height=1;}
    update({time:0});return{supported:true,update,getStatus,dispose};
  }
  global.SpiritPetFrostFX=Object.freeze({create,version:138});
})(typeof window!=='undefined'?window:globalThis);
