/* v139: a low, soft violet / peach-pink body mist for tiger and rabbit.
 * One composite RGBA cloud per triangle avoids shared-edge stripes in Canvas.
 * The host owns time; camera, pose and overview gain only change presentation.
 */
(function(global){
  'use strict';
  const TAU=Math.PI*2,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
  const finite=(v,f=0)=>Number.isFinite(Number(v))?Number(v):f,fract=v=>v-Math.floor(v);
  const smooth=(a,b,v)=>{const p=clamp((v-a)/(b-a));return p*p*(3-2*p);};
  const hash=v=>fract(Math.sin(v*127.1+311.7)*43758.5453);
  const PALETTES=Object.freeze({
    tiger:Object.freeze({name:'violet-lavender',edge:[115,65,187],core:[216,173,255],fallback:0xb782eb,radius:1,width:1}),
    rabbit:Object.freeze({name:'peach-cherry-pink',edge:[235,105,157],core:[255,207,218],fallback:0xf4a1bd,radius:.88,width:.82,opacity:.52,upperVeil:.34})
  });
  function create(options={}){
    const T=options.THREE||global.THREE,parent=options.parent,family=String(options.family||'').toLowerCase(),palette=PALETTES[family],software=!!options.software;
    if(!palette||!T?.BufferGeometry||!parent?.add)return{supported:false,update(){return false;},dispose(){},getStatus(){return{supported:false,version:139,family,particleCount:0,drawCalls:0,geometryCount:0,materialCount:0,textureCount:0};}};
    const model=options.model,puffCount=software?8:10,tile=64,columns=4,atlasSize=256;
    const find=(...names)=>{for(const name of names){const node=model?.getObjectByName?.(name);if(node)return node;}return null;};
    const chest=find('Chest','chest','body','Body'),hips=find('Hips','hips','Pelvis','pelvis'),head=find('Head','head');
    const anchorNames=[chest,hips].filter(Boolean).map(node=>node.name),rigAnchors=anchorNames.length;
    const inverse=new T.Matrix4(),origin=new T.Vector3(),right=new T.Vector3(1,0,0),up=new T.Vector3(0,1,0),cameraQ=new T.Quaternion();
    const chestLocal=new T.Vector3(),hipsLocal=new T.Vector3(),headLocal=new T.Vector3(),body=new T.Vector3(),center=new T.Vector3(),axisX=new T.Vector3(),axisY=new T.Vector3();
    const wind={x:0,y:0,z:0},puffCenters=Array.from({length:puffCount},()=>new T.Vector3()),puffOpacities=new Float64Array(puffCount),puffTop=new Float64Array(puffCount);
    let time=0,height=.8,strength=1,visibilityGain=1,resting=false,reducedMotion=false,paused=false,visible=true,disposed=false;
    let lastInputTime=null,wasFrozen=false,lastTime=NaN,lastHeight=NaN,lastStrength=NaN,lastGain=NaN,lastResting=null,lastVisible=null,lastFrame='',updates=0,atlasUpdates=0;
    const canvas=global.document?.createElement?.('canvas');let ctx=canvas?.getContext?.('2d'),sprite=null,texture=null;
    const painted=new Float64Array(puffCount).fill(-1),cell=index=>({x:index%columns*tile,y:Math.floor(index/columns)*tile});
    if(ctx?.createImageData&&ctx?.drawImage){
      canvas.width=canvas.height=atlasSize;sprite=global.document.createElement('canvas');sprite.width=sprite.height=tile;
      const sc=sprite.getContext('2d'),im=sc.createImageData(tile,tile);
      for(let y=0;y<tile;y++)for(let x=0;x<tile;x++){
        // The visible cloud fits completely inside an oversized triangle.
        // All triangle edges sample transparent pixels, even after filtering.
        const xx=((x+.5)/tile-.5)*3.6,yy=2-(y+.5)/tile*3.1,r=Math.hypot(xx,yy),k=(y*tile+x)*4;
        const lobe=.73*Math.exp(-((xx+.18)**2/.29+(yy+.08)**2/.32))+.51*Math.exp(-((xx-.30)**2/.18+(yy-.12)**2/.25))+.25*Math.exp(-((xx+.19)**2/.20+(yy-.41)**2/.14));
        const curl=.89+.075*Math.sin(xx*7.4+yy*4.1)+.035*Math.cos(yy*10.6-xx*3.6),alpha=clamp(lobe*curl)*(1-smooth(.66,.97,r));
        const hot=clamp(lobe*.76);
        for(let c=0;c<3;c++)im.data[k+c]=palette.edge[c]+(palette.core[c]-palette.edge[c])*hot;
        im.data[k+3]=Math.round(alpha*255);
      }
      sc.putImageData(im,0,0);texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;texture.flipY=false;
      texture.generateMipmaps=false;texture.minFilter=texture.magFilter=T.LinearFilter;
    }else ctx=null;
    function paint(index,opacity){
      const a=Math.round(clamp(opacity)*1024)/1024;if(!ctx||painted[index]===a)return false;
      const p=cell(index);ctx.clearRect(p.x,p.y,tile,tile);ctx.globalAlpha=a;ctx.drawImage(sprite,p.x,p.y);ctx.globalAlpha=1;
      ctx.clearRect(p.x,p.y,tile,1);ctx.clearRect(p.x,p.y+tile-1,tile,1);ctx.clearRect(p.x,p.y,1,tile);ctx.clearRect(p.x+tile-1,p.y,1,tile);painted[index]=a;return true;
    }
    const geometry=new T.BufferGeometry(),positions=new T.BufferAttribute(new Float32Array(puffCount*9),3).setUsage(T.DynamicDrawUsage),uv=new T.BufferAttribute(new Float32Array(puffCount*6),2);
    geometry.setAttribute('position',positions);geometry.setAttribute('uv',uv);
    for(let i=0;i<puffCount;i++){
      const p=cell(i);for(let v=0;v<3;v++){const u=v===0?0:v===1?1:.5,w=v===2?1:0;uv.setXY(i*3+v,(p.x+1+u*(tile-2))/atlasSize,(p.y+1+(1-w)*(tile-2))/atlasSize);}
    }
    const material=new T.MeshBasicMaterial({color:texture?0xffffff:palette.fallback,map:texture,transparent:true,opacity:.7,depthTest:true,depthWrite:false,toneMapped:false,side:T.DoubleSide,forceSinglePass:true,blending:T.NormalBlending});
    material.flatShading=false;material.userData.softwareTexture=!!texture;
    const mesh=new T.Mesh(geometry,material);mesh.name='pet-fx-'+family+'-body-mist';mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=false;mesh.raycast=()=>{};
    mesh.userData.petAscensionFX=true;mesh.userData.fxPart=family==='tiger'?'violet-body-mist':'pink-body-mist';mesh.userData.softwareTexture=!!texture;mesh.userData.softwareSmooth=true;mesh.userData.softwareLayer=0;
    mesh.userData.mistLayout={puffs:puffCount,verticesPerPuff:3,compositeCloud:true,transparentEdges:true};parent.add(mesh);
    function readFrame(){
      parent.updateWorldMatrix(true,false);inverse.copy(parent.matrixWorld).invert();origin.setFromMatrixPosition(parent.matrixWorld);model?.updateWorldMatrix?.(true,true);
      if(options.camera?.getWorldQuaternion){options.camera.updateWorldMatrix(true,false);options.camera.getWorldQuaternion(cameraQ);right.set(1,0,0).applyQuaternion(cameraQ).transformDirection(inverse);up.set(0,1,0).applyQuaternion(cameraQ).transformDirection(inverse);}
      if(chest)chest.getWorldPosition(chestLocal).applyMatrix4(inverse);else chestLocal.set(0,height*.39,0);
      if(hips)hips.getWorldPosition(hipsLocal).applyMatrix4(inverse);else hipsLocal.copy(chestLocal);
      body.copy(chestLocal).add(hipsLocal).multiplyScalar(.5);
      if(head)head.getWorldPosition(headLocal).applyMatrix4(inverse);else headLocal.set(body.x,height*.69,body.z);
      return [...parent.matrixWorld.elements,...right.toArray(),...up.toArray(),...body.toArray(),...chestLocal.toArray(),...headLocal.toArray()].map(v=>v.toFixed(7)).join(',');
    }
    function windAt(x,y,z){
      wind.x=wind.y=wind.z=0;if(options.sampleWind)options.sampleWind(time,x,y,z,wind);else{wind.x=.055+.028*Math.sin(time*.27+z);wind.z=.035+.020*Math.cos(time*.23+x);}
      wind.x=clamp(finite(wind.x),-.24,.24);wind.z=clamp(finite(wind.z),-.24,.24);wind.y=clamp(finite(wind.y),-.03,.03);
    }
    function draw(){
      let atlasDirty=false;const gain=visibilityGain-1,faceCeiling=Math.max(height*.18,headLocal.y-height*.075);
      for(let i=0;i<puffCount;i++){
        const seed=hash(i*17+3),life=fract(time*(.067+seed*.021)+i/puffCount+seed*.037),envelope=smooth(0,.17,life)*(1-smooth(.73,1,life));
        const angle=i/puffCount*TAU+.31,rad=(.23+.075*seed+.045*life)*palette.radius;
        const width=(.265+.065*seed)*(1+.12*life)*palette.width*(1+.16*gain)*(1+.045*Math.sin(time*.37+seed*9));
        const tall=height*(.13+.035*seed)*(1+.08*gain),spin=.13*Math.sin(time*.32+seed*7),co=Math.cos(spin),si=Math.sin(spin);
        axisX.copy(right).multiplyScalar(co*width).addScaledVector(up,si*width);axisY.copy(right).multiplyScalar(-si*tall).addScaledVector(up,co*tall);
        const topExtent=Math.hypot(axisX.y,axisY.y),start=height*.055,riseTop=Math.min(body.y+height*.10,faceCeiling-topExtent);
        const x=body.x+Math.cos(angle)*rad,z=body.z+Math.sin(angle)*rad,y=start+(Math.max(start,riseTop)-start)*life;
        windAt(x,y,z);center.set(x+wind.x*life*.48,y+wind.y*life*.25,z+wind.z*life*.48);
        center.y=Math.min(center.y,faceCeiling-topExtent);puffCenters[i].copy(center);puffTop[i]=center.y+topExtent;
        // The hidden moon rabbit keeps its peach-pink lower mist; older,
        // higher wisps turn more transparent so ivory fur and ribbons read.
        const alpha=envelope*(.68+.12*seed)*(1-(palette.upperVeil||0)*smooth(.20,.85,life));puffOpacities[i]=alpha;atlasDirty=paint(i,alpha)||atlasDirty;
        // Geometry has one soft composite surface per puff, with no shared
        // internal triangle edges for the Canvas renderer to darken.
        const stretch=texture?1:Math.sqrt(alpha)*.53;
        for(let v=0;v<3;v++){
          const u=(v===0?-1.8:v===1?1.8:0)*stretch,w=(v===2?2:-1.1)*stretch;
          positions.setXYZ(i*3+v,center.x+axisX.x*u+axisY.x*w,center.y+axisX.y*u+axisY.y*w,center.z+axisX.z*u+axisY.z*w);
        }
      }
      positions.needsUpdate=true;material.opacity=clamp(strength*(palette.opacity||.70)*(1+.42*(visibilityGain-1)))*(texture?1:.14);mesh.visible=visible;
      if(atlasDirty&&texture){texture.needsUpdate=true;atlasUpdates++;}updates++;
    }
    function update(input={}){
      if(disposed)return false;
      height=clamp(finite(input.heightRatio,height),.22,1.6);strength=clamp(finite(input.strength,strength));visibilityGain=clamp(finite(input.visibilityGain,visibilityGain),1,1.85);
      resting=input.resting===undefined?resting:!!input.resting;reducedMotion=input.reducedMotion===undefined?reducedMotion:!!input.reducedMotion;
      paused=input.paused===undefined?paused:!!input.paused;visible=input.visible===undefined?visible:!!input.visible;
      const incoming=Math.max(0,finite(input.time,lastInputTime===null?0:lastInputTime)),frozen=resting||reducedMotion||paused||!visible,delta=lastInputTime===null?0:incoming-lastInputTime;
      if(!frozen&&!wasFrozen&&delta>=0&&delta<=.5)time+=delta;
      lastInputTime=incoming;wasFrozen=frozen;
      const frame=readFrame();
      if(time===lastTime&&height===lastHeight&&strength===lastStrength&&visibilityGain===lastGain&&resting===lastResting&&visible===lastVisible&&frame===lastFrame)return false;
      draw();lastTime=time;lastHeight=height;lastStrength=strength;lastGain=visibilityGain;lastResting=resting;lastVisible=visible;lastFrame=frame;return true;
    }
    function getStatus(){return{supported:true,version:139,family,style:'soft-body-mist',palette:palette.name,paletteEdge:palette.edge.slice(),paletteCore:palette.core.slice(),software,time,phase:time,heightRatio:height,strength,visibilityGain,resting,reducedMotion,paused,visible,disposed,updates,atlasUpdates,
      rigAnchors,anchorNames:anchorNames.slice(),headAnchor:head?.name||null,bodyAnchor:body.toArray(),headHeight:headLocal.y,faceClearance:height*.075,maxVisibleMistY:Math.max(...puffTop),windSpace:'world-aligned',puffCount,particleCount:puffCount,
      drawCalls:1,geometryCount:1,materialCount:1,textureCount:texture?1:0,triangleCount:puffCount,hasSoftTexture:!!texture,compositeCloud:true,extraMotes:0};}
    function getDebugState(){return{...getStatus(),puffs:puffCenters.map((point,i)=>({center:point.toArray(),opacity:puffOpacities[i],top:puffTop[i]}))};}
    function dispose(){if(disposed)return;disposed=true;mesh.removeFromParent();geometry.dispose();material.dispose();texture?.dispose();if(canvas)canvas.width=canvas.height=1;if(sprite)sprite.width=sprite.height=1;}
    update({time:0});return{supported:true,update,getStatus,getDebugState,dispose};
  }
  global.SpiritPetMistFX=Object.freeze({create,version:139});
})(typeof window!=='undefined'?window:globalThis);
