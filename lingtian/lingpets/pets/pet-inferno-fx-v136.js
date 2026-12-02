/* v144: full-body, rolling fire mist. Original procedural artwork.
 * Three r160; one composite RGBA surface per plume, shared by WebGL and Canvas.
 * The host owns time, visibility and quality. No model/material mutation or RAF.
 */
(function(global){
  'use strict';
  const TAU=Math.PI*2,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),finite=(x,f)=>Number.isFinite(Number(x))?Number(x):f;
  const fract=x=>x-Math.floor(x),smooth=(a,b,x)=>{const q=clamp((x-a)/(b-a),0,1);return q*q*(3-2*q);};
  // Periodic value noise keeps the animated density continuous at the last
  // flipbook frame. Three flow scales produce soft rolls, not noisy sparks.
  const noiseGrid=new Float32Array(64*64);let noiseSeed=1447369;
  for(let i=0;i<noiseGrid.length;i++){noiseSeed^=noiseSeed<<13;noiseSeed^=noiseSeed>>>17;noiseSeed^=noiseSeed<<5;noiseGrid[i]=(noiseSeed>>>0)/4294967295;}
  function flowNoise(x,y,period){
    const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy,sx=fx*fx*(3-2*fx),sy=fy*fy*(3-2*fy);
    const row0=(iy&(period-1))*64,row1=((iy+1)&(period-1))*64,col0=ix&63,col1=(ix+1)&63;
    const a=noiseGrid[row0+col0],b=noiseGrid[row0+col1],c=noiseGrid[row1+col0],d=noiseGrid[row1+col1];
    const lo=a+(b-a)*sx,hi=c+(d-c)*sx;
    return lo+(hi-lo)*sy;
  }
  const scriptURL=global.document?.currentScript?.src;
  const bakedURL=typeof global.URL==='function'?new global.URL(scriptURL&&/pet-inferno-fx-v136\.js/.test(scriptURL)?'assets/phoenix-fire-v144/fire-rolls.png':'pets/assets/phoenix-fire-v144/fire-rolls.png',scriptURL&&/pet-inferno-fx-v136\.js/.test(scriptURL)?scriptURL:(global.document?.baseURI||global.location?.href||'https://local.invalid/game/')).href:null;
  let bakedPromise=null;
  function loadBaked(T){
    if(!bakedPromise)bakedPromise=new Promise((resolve,reject)=>new T.TextureLoader().load(bakedURL,texture=>{const image=texture.image;texture.dispose();resolve(image);},undefined,reject));
    return bakedPromise;
  }
  function create(options={}){
    const T=options.THREE||global.THREE,parent=options.parent,software=!!options.software;
    if(!T?.BufferGeometry||!parent?.add)return{supported:false,update(){return false;},dispose(){},getStatus(){return{supported:false,drawCalls:0,particleCount:0,geometryCount:0,materialCount:0,textureCount:0};}};
    const camera=options.camera,model=options.model,plumeCount=20,wispCount=4,emberCount=software?16:24,totalFlames=plumeCount+wispCount;
    const rows=9,cols=3,tileW=96,tileH=160,frameCount=24,variantCount=3,atlasW=384,atlasH=1024;
    const meshes=[],geometries=new Set(),materials=new Set(),textures=new Set(),anchors=[];
    const right=new T.Vector3(1,0,0),toward=new T.Vector3(0,0,1),p=new T.Vector3(),offset=new T.Vector3(),inverse=new T.Matrix4();
    const world=new T.Vector3(),emitterPoints=Array.from({length:plumeCount},()=>new T.Vector3());
    let disposed=false,time=0,height=1,strength=1,visibilityGain=1,lastVisibilityGain=NaN,resting=false,updates=0,windSamples=0,anchoredCount=0,lastTime=NaN,lastHeight=NaN,lastStrength=NaN,lastResting=null,lastFrame='';
    const wind={x:0,y:0,z:0},gust={x:0,y:0,z:0};
    // Broad translucent rolls gather around the body and billow upwards.
    // The face stays readable; the front breast receives the gentlest layer.
    const configurations=[
      {bone:'Chest',local:[0,.025,-.085],fallback:[0,.32,-.12],length:.74,width:.214,phase:.07,zone:'torso'},
      {bone:'Chest',local:[-.13,-.025,.025],fallback:[-.14,.30,.025],length:.64,width:.204,phase:.31,zone:'torso'},
      {bone:'Chest',local:[.13,-.025,.025],fallback:[.14,.30,.025],length:.67,width:.210,phase:.71,zone:'torso'},
      {bone:'WingL02',local:[-.015,-.065,-.015],fallback:[-.25,.46,0],length:.51,width:.206,phase:.43,zone:'wings'},
      {bone:'WingR02',local:[.015,-.065,-.015],fallback:[.25,.46,0],length:.53,width:.202,phase:.86,zone:'wings'},
      {bone:'WingL03',local:[-.012,-.075,-.025],fallback:[-.40,.55,-.03],length:.35,width:.177,phase:.20,zone:'wings'},
      {bone:'WingR03',local:[.012,-.075,-.025],fallback:[.40,.55,-.03],length:.36,width:.184,phase:.59,zone:'wings'},
      {bone:'Tail01',local:[0,-.015,-.055],fallback:[0,.19,-.22],length:.38,width:.209,phase:.95,zone:'tail'},
      {bone:'Chest',local:[0,-.070,.135],fallback:[0,.24,.135],length:.33,width:.173,phase:.12,opacity:.48,zone:'torso'},
      {bone:'Chest',local:[0,.105,.125],fallback:[0,.42,.125],length:.23,width:.150,phase:.77,opacity:.38,zone:'torso'},
      {bone:'LegLLower',local:[-.035,-.060,.040],fallback:[-.11,.07,.04],length:.24,width:.112,phase:.38,zone:'legs'},
      {bone:'LegRLower',local:[.035,-.060,.040],fallback:[.11,.07,.04],length:.25,width:.115,phase:.84,zone:'legs'},
      {bone:'LegLUpper',local:[-.060,-.050,.045],fallback:[-.13,.20,.045],length:.30,width:.142,phase:.65,zone:'legs'},
      {bone:'LegRUpper',local:[.060,-.050,.045],fallback:[.13,.20,.045],length:.28,width:.147,phase:.24,zone:'legs'},
      {bone:'WingL01',local:[-.040,-.105,.055],fallback:[-.15,.39,.055],length:.31,width:.165,phase:.53,zone:'wings'},
      {bone:'WingR01',local:[.040,-.105,.055],fallback:[.15,.39,.055],length:.32,width:.170,phase:.04,zone:'wings'},
      {bone:'TailFeatherL06',local:[-.025,-.035,.020],fallback:[-.11,.09,-.32],length:.25,width:.147,phase:.92,zone:'tail'},
      {bone:'TailFeatherR06',local:[.025,-.035,.020],fallback:[.11,.09,-.32],length:.24,width:.152,phase:.46,zone:'tail'},
      {bone:'TailFeatherC09',local:[.020,-.035,.025],fallback:[0,.16,-.38],length:.26,width:.142,phase:.17,zone:'tail'},
      {bone:'Neck',local:[0,.015,-.070],fallback:[0,.49,-.07],length:.26,width:.128,phase:.68,opacity:.48,zone:'neck'}
    ];
    for(const cfg of configurations)anchors.push(model?.getObjectByName?.(cfg.bone)||null);
    const doc=global.document;
    const makeCanvas=(w,h)=>{const c=doc?.createElement?.('canvas');if(c){c.width=w;c.height=h;}return c;};
    const atlas=makeCanvas(atlasW,atlasH),atlasContext=atlas?.getContext?.('2d'),source=makeCanvas(tileW*frameCount,tileH*variantCount),sourceContext=source?.getContext?.('2d');
    let texture=null,sourceReady=false,sourceKind='pending';
    const cells=Array.from({length:totalFlames},(_,i)=>({x:i%4*tileW,y:Math.floor(i/4)*tileH,w:tileW,h:tileH}));
    const emberCell={x:0,y:960,w:64,h:64};
    function firePixels(){
      if(!sourceContext?.createImageData||!atlasContext?.drawImage)return;
      const image=sourceContext.createImageData(source.width,source.height),data=image.data;
      for(let variant=0;variant<variantCount;variant++)for(let frame=0;frame<frameCount;frame++){
        const life=frame/frameCount,phase=life*TAU,seed=variant*13.73;
        for(let y=0;y<tileH;y++){
          const v=1-y/(tileH-1),drift=(.075*Math.sin(v*7-phase+seed)+.035*Math.sin(v*13-phase*2-seed))*smooth(0,.5,v);
          const warpCurve=.10*Math.sin(v*10-phase*2+seed),radius=.64+.12*Math.sin(v*4+phase+seed)-v*.14;
          const vertical=smooth(.005,.105,v)*(1-smooth(.62,1,v));
          for(let x=0;x<tileW;x++){
          const u=x/(tileW-1)*2-1;
          // The middle of the flame is advected too: folds curl, merge, open
          // translucent pockets and dissolve. There is no fixed flame outline.
          const q=u-drift,warp=flowNoise(q*2.6+5+seed,v*5-life*4,4)-.5;
          const wx=q+warp*.42+warpCurve,wy=v+(flowNoise(q*3.4+seed+27,v*5-life*4,4)-.5)*.13;
          const coarse=flowNoise(wx*4.8+11+seed,wy*9-life*4,4);
          const medium=flowNoise(wx*10.7+29+seed,wy*21-life*8+coarse*.6,8);
          const fine=flowNoise(wx*23.8+17-seed,wy*44-life*16+medium*.7,16);
          const small=flowNoise(wx*39.6+33+seed,wy*73-life*32+fine*.4,32);
          const billow=coarse*.30+medium*.37+fine*.23+small*.10;
          const radial=q/radius,radial2=radial*radial,envelope=Math.exp(-radial2*radial2*1.8)*vertical;
          const pockets=smooth(.27,.72,billow+.11-v*.30),density=envelope*pockets;
          const haze=envelope*.045*(.30+.70*coarse);
          // A faint connected hot-gas body supports the torn, bright curls.
          // It keeps the fire substantial over the garden's pale daylight.
          const alpha=clamp(density*1.10+haze+envelope*.08,0,.88)*(1-smooth(.83,.99,Math.abs(u)));
          const temperature=clamp(.30+medium*.30+fine*.14+density*.34-v*.16,0,1);
          const amber=smooth(.31,.72,temperature),hot=smooth(.78,.98,temperature);
          const red=218+37*amber,green=35+108*amber+104*hot,blue=7+12*amber+142*hot;
          const k=((variant*tileH+y)*source.width+frame*tileW+x)*4;data[k]=red;data[k+1]=green;data[k+2]=blue;data[k+3]=Math.round(alpha*255);
          }
        }
      }
      sourceContext.putImageData(image,0,0);sourceKind='procedural';finishSource();
    }
    function finishSource(){
      const dot=atlasContext.createRadialGradient(emberCell.x+32,emberCell.y+32,0,emberCell.x+32,emberCell.y+32,31);
      dot.addColorStop(0,'rgba(255,255,215,1)');dot.addColorStop(.19,'rgba(255,224,103,.97)');dot.addColorStop(.40,'rgba(255,116,18,.78)');dot.addColorStop(1,'rgba(214,35,5,0)');
      atlasContext.fillStyle=dot;atlasContext.fillRect(emberCell.x,emberCell.y,64,64);
      sourceReady=true;
    }
    if(atlasContext){texture=new T.CanvasTexture(atlas);texture.colorSpace=T.SRGBColorSpace;texture.flipY=false;texture.generateMipmaps=false;texture.minFilter=T.LinearFilter;texture.magFilter=T.LinearFilter;textures.add(texture);}
    // The exact original program is baked once for delivery. Loading it keeps
    // several million noise samples off the game's main thread. The original
    // generator is retained for reproducibility and a failed-image fallback.
    let ready;
    if(options.procedural||!sourceContext||!bakedURL||!T.TextureLoader){firePixels();ready=Promise.resolve(sourceReady);}
    else ready=loadBaked(T).then(image=>{
      if(disposed)return false;
      if(image.width!==tileW*frameCount||image.height!==tileH*variantCount)throw new Error('Unexpected phoenix fire atlas size');
      sourceContext.drawImage(image,0,0);sourceKind='baked';finishSource();lastTime=NaN;update({time,heightRatio:height,strength,resting,visibilityGain});return true;
    }).catch(()=>{if(disposed)return false;firePixels();lastTime=NaN;update({time,heightRatio:height,strength,resting,visibilityGain});return sourceReady;});
    const atlasU=(c,u)=>(c.x+1+u*(c.w-2))/atlasW,atlasV=(c,v)=>(c.y+1+(1-v)*(c.h-2))/atlasH;
    function paintFire(index,phase,opacity){
      if(!sourceReady)return;
      const cell=cells[index],frame=fract(phase)*frameCount,i=Math.floor(frame),blend=frame-i,variant=index%variantCount;
      atlasContext.clearRect(cell.x,cell.y,cell.w,cell.h);
      // Premultiplied alpha is interpolated inside ONE surface, so the Canvas
      // painter cannot interleave inner/outer fire meshes as diagonal stripes.
      atlasContext.globalCompositeOperation='source-over';atlasContext.globalAlpha=opacity*(1-blend);
      atlasContext.drawImage(source,i*tileW,variant*tileH,tileW,tileH,cell.x,cell.y,cell.w,cell.h);
      atlasContext.globalCompositeOperation='lighter';atlasContext.globalAlpha=opacity*blend;
      atlasContext.drawImage(source,((i+1)%frameCount)*tileW,variant*tileH,tileW,tileH,cell.x,cell.y,cell.w,cell.h);
      atlasContext.globalCompositeOperation='source-over';atlasContext.globalAlpha=1;
      atlasContext.clearRect(cell.x,cell.y,cell.w,1);atlasContext.clearRect(cell.x,cell.y+cell.h-1,cell.w,1);atlasContext.clearRect(cell.x,cell.y,1,cell.h);atlasContext.clearRect(cell.x+cell.w-1,cell.y,1,cell.h);
    }
    function makeMesh(name,geometry){
      geometries.add(geometry);
      const material=new T.MeshBasicMaterial({color:texture?0xffffff:0xff7d1c,map:texture,transparent:true,opacity:1,side:T.DoubleSide,depthWrite:false,depthTest:true,blending:T.NormalBlending,toneMapped:false});
      material.flatShading=false;material.forceSinglePass=true;material.userData.softwareTexture=!!texture;materials.add(material);
      const mesh=new T.Mesh(geometry,material);mesh.name='pet-fx-phoenix-'+name;mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=false;mesh.raycast=()=>{};
      mesh.userData.petAscensionFX=true;mesh.userData.fxPart=name;mesh.userData.softwareTexture=!!texture;mesh.userData.softwareSmooth=true;parent.add(mesh);meshes.push(mesh);return mesh;
    }
    const flameGeometry=new T.BufferGeometry(),flamePositions=new Float32Array(totalFlames*rows*cols*3),flameUV=new Float32Array(totalFlames*rows*cols*2),indices=[];
    for(let f=0;f<totalFlames;f++)for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
      const i=f*rows*cols+row*cols+col,u=col/(cols-1),v=row/(rows-1);flameUV[i*2]=atlasU(cells[f],u);flameUV[i*2+1]=atlasV(cells[f],v);
      if(row<rows-1&&col<cols-1)indices.push(i,i+1,i+cols,i+1,i+cols+1,i+cols);
    }
    flameGeometry.setAttribute('position',new T.BufferAttribute(flamePositions,3).setUsage(T.DynamicDrawUsage));flameGeometry.setAttribute('uv',new T.BufferAttribute(flameUV,2));flameGeometry.setIndex(indices);
    const flameMesh=makeMesh('body-inferno',flameGeometry);
    flameMesh.userData.infernoLayout={plumeCount,wispCount,rows,cols,worldWind:true,frameCount,variantCount,densityFlow:true};
    const emberGeometry=new T.BufferGeometry(),emberPositions=new Float32Array(emberCount*4*3),emberUV=new Float32Array(emberCount*4*2),emberIndices=[];
    for(let i=0;i<emberCount;i++){
      for(let j=0;j<4;j++){emberUV[(i*4+j)*2]=atlasU(emberCell,j%2);emberUV[(i*4+j)*2+1]=atlasV(emberCell,j<2?0:1);}
      const o=i*4;emberIndices.push(o,o+1,o+2,o+1,o+3,o+2);
    }
    emberGeometry.setAttribute('position',new T.BufferAttribute(emberPositions,3).setUsage(T.DynamicDrawUsage));emberGeometry.setAttribute('uv',new T.BufferAttribute(emberUV,2));emberGeometry.setIndex(emberIndices);
    const emberMesh=makeMesh('inferno-embers',emberGeometry);
    function windAt(t,x,y,z,out){
      out.x=out.y=out.z=0;
      if(typeof options.sampleWind==='function')options.sampleWind(t,x,y,z,out);
      else{out.x=.09+.034*Math.sin(t*.31+z*.6);out.z=.045+.025*Math.sin(t*.23+x);out.y=.01;}
      out.x=clamp(finite(out.x,0),-.24,.24);out.z=clamp(finite(out.z,0),-.24,.24);out.y=clamp(finite(out.y,0),-.03,.03);windSamples++;return out;
    }
    function refreshAnchors(){
      parent.updateWorldMatrix(true,false);inverse.copy(parent.matrixWorld).invert();model?.updateWorldMatrix?.(true,true);anchoredCount=0;
      for(let i=0;i<plumeCount;i++){
        const cfg=configurations[i],bone=anchors[i],out=emitterPoints[i];
        if(bone){
          bone.getWorldPosition(world);out.copy(world).applyMatrix4(inverse);
          // Offsets follow the emitter's body axes, never the flame's upward
          // direction. world wind and the camera-facing broad plane stay free.
          offset.fromArray(cfg.local);if(options.petRoot){options.petRoot.updateWorldMatrix(true,false);offset.transformDirection(options.petRoot.matrixWorld).multiplyScalar(Math.hypot(...cfg.local));}
          out.add(offset);anchoredCount++;
        }else out.set(cfg.fallback[0],cfg.fallback[1]*height,cfg.fallback[2]);
      }
    }
    function update(input={}){
      if(disposed)return false;
      const nextTime=finite(input.time,time);time=input.reducedMotion&&Number.isFinite(lastTime)?lastTime:nextTime;
      height=clamp(finite(input.heightRatio,height),.22,1.6);strength=clamp(finite(input.strength,strength),0,1);resting=!!input.resting;
      visibilityGain=clamp(finite(input.visibilityGain,visibilityGain),1,1.85);
      refreshAnchors();
      if(camera){camera.updateWorldMatrix(true,false);camera.getWorldPosition(world);parent.getWorldPosition(p);toward.copy(world).sub(p).normalize();right.set(toward.z,0,-toward.x);if(right.lengthSq()<1e-8)right.set(1,0,0);else right.normalize();}
      const frameKey=[right.x,right.z,...emitterPoints.flatMap(v=>[v.x,v.y,v.z])].map(v=>v.toFixed(7)).join(',');
      if(time===lastTime&&height===lastHeight&&strength===lastStrength&&resting===lastResting&&visibilityGain===lastVisibilityGain&&frameKey===lastFrame)return false;
      windSamples=0;const sizeScale=resting?.70:1;
      for(let f=0;f<totalFlames;f++){
        const detached=f>=plumeCount,index=detached?[4,10,16,19][f-plumeCount]:f,cfg=configurations[index],anchor=emitterPoints[index],seed=cfg.phase;
        const life=detached?fract(time*(.40+seed*.06)+seed):0,envelope=detached?smooth(0,.14,life)*(1-smooth(.58,1,life)):1;
        const breath=.86+.10*Math.sin(time*1.18+seed*TAU)+.04*Math.sin(time*2.13+seed*11);
        const length=height*(detached?.24:cfg.length)*breath*sizeScale*(detached?.65+.35*envelope:1);
        const halfWidth=(detached?.096:cfg.width)*sizeScale*(detached?.65+.55*life:1)*visibilityGain;
        windAt(time,anchor.x,anchor.y,anchor.z,wind);windAt(time-.65,anchor.x,anchor.y+length,anchor.z,gust);
        let ax=anchor.x,ay=anchor.y,az=anchor.z;
        if(detached){ax+=wind.x*life*1.8;az+=wind.z*life*1.8;ay+=height*(.25+.75*life);}
        const opacity=detached?envelope*.54:(cfg.opacity??.82)+.08*(.5+.5*Math.sin(time*1.73+seed*17));
        // Camera/gain refreshes change only geometry, never the authored fire frame.
        if(time!==lastTime)paintFire(f,time*(detached?.34:.28+seed*.07)+seed,opacity);
        for(let row=0;row<rows;row++){
          const v=row/(rows-1),s=v*v*(3-2*v);
          const wave=(Math.sin(v*6.6-time*2.05+seed*TAU)*.044+Math.sin(v*12.5-time*3.08+seed*12)*.013)*s;
          const twist=Math.sin(v*8.2-time*1.39+seed*9)*.035*s;
          const drift=(.23*s+v*v*.86)*sizeScale;
          const cx=ax+(wind.x*(1-v)+gust.x*v)*drift+right.x*wave+toward.x*twist;
          const cy=ay+v*length+(wind.y*(1-v)+gust.y*v)*drift;
          const cz=az+(wind.z*(1-v)+gust.z*v)*drift+right.z*wave+toward.z*twist;
          const spread=halfWidth*(.86+.21*Math.sin(v*Math.PI)-.23*s)*(1+.09*Math.sin(v*8-time*2.7+seed*8));
          for(let col=0;col<cols;col++){
            const u=col/(cols-1)*2-1,k=(f*rows*cols+row*cols+col)*3;
            const roll=(1-u*u)*Math.sin(v*7-time*1.8+seed*9)*.026*s;
            flamePositions[k]=cx+right.x*u*spread+toward.x*roll;flamePositions[k+1]=cy;flamePositions[k+2]=cz+right.z*u*spread+toward.z*roll;
          }
        }
      }
      flameGeometry.attributes.position.needsUpdate=true;flameMesh.material.opacity=strength;
      for(let i=0;i<emberCount;i++){
        const seed=fract(i*.61803398875+.31),anchor=emitterPoints[i%plumeCount],life=fract(time*(.24+seed*.16)+seed),alive=smooth(0,.12,life)*(1-smooth(.65,1,life));
        windAt(time-life*2,anchor.x,anchor.y,anchor.z,wind);
        const dx=.055*Math.sin(seed*21+life*5),dz=.04*Math.cos(seed*13+life*4);
        const x=anchor.x+wind.x*life*2.9+right.x*dx,z=anchor.z+wind.z*life*2.9+right.z*dx+dz,y=anchor.y+height*(.05+life*1.18)*sizeScale;
        const w=(.010+seed*.006)*alive*visibilityGain,h=w*(1.6+seed*1.3);
        for(let j=0;j<4;j++){const u=j%2?1:-1,v=j<2?-1:1,k=(i*4+j)*3;emberPositions[k]=x+right.x*u*w+wind.x*v*h;emberPositions[k+1]=y+v*h;emberPositions[k+2]=z+right.z*u*w+wind.z*v*h;}
      }
      emberGeometry.attributes.position.needsUpdate=true;emberMesh.material.opacity=strength*.86;
      if(texture&&time!==lastTime)texture.needsUpdate=true;
      lastVisibilityGain=visibilityGain;lastTime=time;lastHeight=height;lastStrength=strength;lastResting=resting;lastFrame=frameKey;updates++;return true;
    }
    function dispose(){if(disposed)return;disposed=true;for(const mesh of meshes)mesh.removeFromParent();geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());if(atlas)atlas.width=atlas.height=1;if(source)source.width=source.height=1;}
    function getStatus(){return{supported:true,version:144,family:'phoenix',software,style:'full-body-rolling-fire-mist',windDriven:true,worldWind:true,densityFlow:true,frameCount,variantCount,textureReady:sourceReady,textureSource:sourceKind,bodyAnchored:anchoredCount>0,anchoredPlumes:anchoredCount,plumeCount,coverageZones:['torso','wings','legs','tail','neck'],lowerBodyPlumes:8,detachedFlames:wispCount,emberCount,windSamples,hasSoftTexture:!!texture,textureCount:textures.size,drawCalls:meshes.length,particleCount:totalFlames+emberCount,geometryCount:geometries.size,materialCount:materials.size,triangleCount:indices.length/3+emberIndices.length/3,time,heightRatio:height,strength,resting,visibilityGain,updates,disposed};}
    update({time:0});return{supported:true,update,dispose,getStatus,ready};
  }
  global.SpiritPetInfernoFX=Object.freeze({create,version:144,ready:()=>bakedPromise||Promise.resolve(null)});
})(typeof window!=='undefined'?window:globalThis);
