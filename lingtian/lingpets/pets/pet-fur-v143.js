/* v143 / Three r160: short-fur data on the existing UV surface.
 * No shell, strand geometry, source atlas, animation or material is changed.
 * The surface adapter owns applying these maps to WebGL/Canvas and releasing
 * its reference. Eyes, smooth skin and ornaments retain their source finish. */
(function (global) {
  'use strict';
  const FAMILIES=new Set(['tiger','rabbit','deer']),cache=new Map();
  const {min,max,floor,ceil,round,hypot,sqrt,acos,abs}=Math;
  const clamp=(v,a=0,b=1)=>max(a,min(b,v));
  const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
  const EYES={
    rabbit:[[[1975,160,42,55],[640,1480,47,48]],[[1100,782,52,58],[1170,1060,65,41]],[[838,1535,35,37],[1135,2000,47,58]]],
    deer:[[[264,274,83,72],[1052,1768,112,88]]]
  };
  const NOSE_UV={
    rabbit:[[1745,1643,25,22],[1878,1065,28,25],[1735,1095,34,29]],
    tiger:[[1395,1839,40,33],[1884,711,40,32],[462,1312,37,32]],
    deer:[[668,1189,40,33]]
  };
  // Measured v142 visible eye surfaces in the unmodified geometry frame.
  // This excludes the complete eye patch, including its closed-eye line.
  const EYE_SURFACES={
    'tiger-1':[
      {c:[-.152160,.148056,.402882],n:[-.183777,.149268,.971568],r:[.0731,.074255]},
      {c:[.160584,.149764,.398431],n:[.265207,.187218,.945841],r:[.079531,.078244]}],
    'tiger-2':[
      {c:[-.0302705,.5117411,.4557656],n:[-.0334933,-.1012585,.9942962],r:[.037696,.0332764]},
      {c:[.1294904,.5120855,.3887810],n:[.7899020,-.1861827,.5842866],r:[.0580095,.0388783]}],
    'tiger-3':[
      {c:[-.0231869,.5760200,.4566949],n:[.3730022,-.1263304,.9191899],r:[.0210769,.0146781]},
      {c:[.0725962,.5765114,.3831271],n:[.7517641,-.2349615,.6161524],r:[.0170072,.0135350]}],
    'deer-2':[
      {c:[.1733560,1.8129405,.9574385],n:[.9925311,-.1195047,-.0245074],r:[.0936781,.0445108]},
      {c:[-.0610393,1.8167551,1.1004215],n:[-.4585761,-.0911390,.8839693],r:[.0785438,.0451745]}],
    'deer-3':[
      {c:[.1045821,1.8471661,.9558680],n:[.8819132,.1049902,.4595717],r:[.0811672,.0455655]},
      {c:[-.1096652,1.8458012,.9515059],n:[-.8770137,.0499248,.4778645],r:[.0820209,.0466458]}]
  };
  const PARAMETERS={
    tiger:{detailStrength:.16,normalStrength:.19,specularStrength:.085,roughness:.86,sheenStrength:.23,tint:[1,.97,.94],frequency:112,elongation:7.4},
    rabbit:{detailStrength:.105,normalStrength:.15,specularStrength:.065,roughness:.92,sheenStrength:.30,tint:[1,.97,.94],frequency:125,elongation:7.4},
    deer:{detailStrength:.085,normalStrength:.13,specularStrength:.085,roughness:.86,sheenStrength:.17,tint:[1,.96,.88],frequency:155,elongation:4.7}
  };
  function canvas(width,height){const c=global.document?.createElement?.('canvas');if(!c)return null;c.width=width;c.height=height;return c;}
  function readImage(image,size){
    if(!image?.width||!image?.height)return null;
    const c=canvas(size,size),ctx=c?.getContext('2d',{willReadFrequently:true});if(!ctx)return null;
    ctx.drawImage(image,0,0,size,size);return ctx.getImageData(0,0,size,size).data;
  }
  function findModel(mesh){let node=mesh;while(node?.parent&&!node.userData.petFinal&&!node.userData.petRestoredRabbit&&!node.userData.petRestoredDeer)node=node.parent;return node;}
  // A small immutable periodic lattice avoids per-pixel random/hash work.
  // It is shared by every instance; the long period exceeds a fur clump.
  let lattice;
  function noise(x,y,z){
    if(!lattice){lattice=new Float32Array(64*64*64);let seed=14376129;
      for(let i=0;i<lattice.length;i++){seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;lattice[i]=(seed>>>0)/4294967295;}}
    const ix=floor(x),iy=floor(y),iz=floor(z),x0=ix&63,x1=(ix+1)&63,y0=(iy&63)*64,y1=((iy+1)&63)*64,z0=(iz&63)*4096,z1=((iz+1)&63)*4096;
    let a=x-ix,b=y-iy,c=z-iz;a=a*a*(3-2*a);b=b*b*(3-2*b);c=c*c*(3-2*c);
    const n000=lattice[x0+y0+z0],n010=lattice[x0+y1+z0],n001=lattice[x0+y0+z1],n011=lattice[x0+y1+z1];
    const q00=n000+(lattice[x1+y0+z0]-n000)*a,q10=n010+(lattice[x1+y1+z0]-n010)*a,q01=n001+(lattice[x1+y0+z1]-n001)*a,q11=n011+(lattice[x1+y1+z1]-n011)*a;
    const p0=q00+(q10-q00)*b,p1=q01+(q11-q01)*b;return p0+(p1-p0)*c;
  }
  function eyeFrames(key){return(EYE_SURFACES[key]||[]).map(e=>{
    const h=hypot(e.n[0],e.n[2]),horizontal=[e.n[2]/h,0,-e.n[0]/h],vertical=[e.n[1]*horizontal[2],e.n[2]*horizontal[0]-e.n[0]*horizontal[2],-e.n[1]*horizontal[0]];
    return{...e,horizontal,vertical};
  });}
  function eyeMask(x,y,z,u,v,frames,regions){
    let keep=1;
    for(const e of frames){const dx=x-e.c[0],dy=y-e.c[1],dz=z-e.c[2];
      const a=(dx*e.horizontal[0]+dz*e.horizontal[2])/(e.r[0]*1.45),b=(dx*e.vertical[0]+dy*e.vertical[1]+dz*e.vertical[2])/(e.r[1]*1.65),d=(dx*e.n[0]+dy*e.n[1]+dz*e.n[2])/(max(...e.r)*.95);
      keep=min(keep,smooth(.95,1.18,hypot(a,b,d)));
    }
    // Include the full rectangular v142 patch plus one 512-atlas sample of
    // filtering support at its corners, not only the visible iris ellipse.
    for(const[cx,cy,rx,ry]of regions||[])keep=min(keep,smooth(1.60,1.84,hypot((u*2048-cx)/rx,(v*2048-cy)/ry)));
    return keep;
  }
  function rabbitMask(stage,x,y,z,nz,r,g,b,ribbon){
    // The immutable restored model stores fur, silk and ornaments in one
    // mesh. Use both its anatomical regions and the v128 palette, not a
    // material-wide sheen/noise switch. Ribbon skin membership is authoritative.
    const earFloor=[.32,.28,.31][stage-1],earFront=[-.01,.13,.025][stage-1];
    const innerEar=smooth(earFloor-.015,earFloor+.045,y)*(stage===1?1:smooth(earFront-.015,earFront+.025,z))*smooth(.10,.55,nz);
    const moon=stage===3?smooth(.10,.16,y)*(1-smooth(-.080,-.050,z))*(1-smooth(.19,.25,abs(x))):0;
    const outerSilk=stage===3?smooth(.19,.27,abs(x))*smooth(-.22,-.12,y)*(1-smooth(.22,.29,y))*(1-smooth(.035,.09,z)):0;
    const pink=smooth(.055,.13,r-g)*smooth(.035,.095,r-b);
    const gold=smooth(.095,.23,r-b)*smooth(.035,.10,g-b);
    const darkInk=1-smooth(.16,.32,.2126*r+.7152*g+.0722*b);
    return 1-max(innerEar,moon,outerSilk,pink,gold,darkInk,ribbon);
  }
  function protection(family,stage,p,n,rgb,metal,ribbon,eye,h,front){
    const[x,y,z]=p,[r,g,b]=rgb,lum=.2126*r+.7152*g+.0722*b;
    let keep=eye*(1-smooth(.18,.48,metal));
    if(family==='rabbit')return keep*clamp(rabbitMask(stage,x,y,z,n[2],r,g,b,ribbon));
    // Facial ink, nostrils and hoof/claw material stay smooth. Dark tiger
    // stripes retain their colour; the broad coat response is only reduced
    // in their very deepest ink, not erased from the source image.
    keep*=smooth(.10,.25,lum);
    if(family==='tiger'){
      // Only the cub carries the gold bell. The youth's warm amber coat is
      // actual fur, so its colour must not be mistaken for metal.
      const gold=stage===1?smooth(.12,.27,r-b)*smooth(.035,.12,g-b):0;
      const ear=(stage===1?smooth(.70,.79,h):smooth(.78,.87,h))*smooth(.045,.10,abs(x))*smooth(stage===1?.02:.10,stage===1?.075:.24,z);
      const muzzle=stage===1?smooth(.31,.36,z)*(1-smooth(.06,.105,abs(x)))*(1-smooth(.09,.17,y)):
        smooth(.405,.455,z)*(1-smooth(.025,.07,abs(x)))*(1-smooth(stage===2?.46:.50,stage===2?.50:.54,y));
      const collar=stage===1?smooth(-.14,-.10,y)*(1-smooth(-.075,-.035,y))*smooth(.1,.3,z):0;
      keep*=1-max(gold,ear,muzzle,collar);
    }else{
      // The antler and hoof geometry shares the body atlas. Height gates
      // are feathered below those hard surfaces; jade leaves remain smooth.
      const antler=smooth(stage===1?.72:.765,stage===1?.755:.805,h);
      const hoof=1-smooth(.040,.090,h);
      const green=smooth(.005,.05,g-r)+smooth(.035,.12,g-b)*(1-smooth(.025,.10,r-g));
      const innerEar=smooth(.045,.14,r-g)*smooth(.035,.10,r-b)*smooth(.64,.72,h)*smooth(.055,.12,abs(x));
      const nose=smooth(.76,.90,front)*(1-smooth(stage===1?.026:.055,stage===1?.060:.12,abs(x)))*smooth(.60,.69,h);
      keep*=1-max(antler,hoof,clamp(green),innerEar,nose);
    }
    return clamp(keep);
  }
  function fiber(x,y,z,nx,ny,nz,h,family,params){
    // Rest-space anisotropic fields remain continuous across UV seams and
    // hard vertex normals. Blending two comb directions avoids the phase
    // discontinuities caused by rotating a noise domain at every vertex.
    const f=params.frequency,e=params.elongation;
    let trunk=(1-smooth(.52,.70,h))*smooth(.20,.40,h)*(1-smooth(.38,.78,nz));
    if(family==='rabbit')trunk*=.28;
    const vertical=noise(x*f+31.7,y*f/e+12.3,z*f+7.1);
    const backward=trunk>.001?noise(x*f+71.2,y*f+4.8,z*f/e+23.4):vertical;
    const strands=vertical+(backward-vertical)*trunk;
    const fine=noise(x*f*1.87+93.1,y*f*1.87/e+51.2,z*f*1.87+17.8);
    const clumps=noise(x*23.0+15.3,y*23.0+2.8,z*23.0+19.6);
    return clamp(.5+(strands-.5)*.68+(fine-.5)*.20+(clumps-.5)*.11,.08,.92);
  }
  function textureFromCanvas(T,image,source,name){
    const texture=new T.CanvasTexture(image);texture.name=name;texture.colorSpace=T.NoColorSpace;texture.flipY=!!source.flipY;
    texture.wrapS=source.wrapS;texture.wrapT=source.wrapT;texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearMipmapLinearFilter;
    texture.generateMipmaps=true;return texture;
  }
  function make(mesh,options,spec,size){
    const T=options.THREE||global.THREE,model=options.model||findModel(mesh),family=spec.family,stage=min(3,spec.visualStage||spec.stage);
    const meshes=(options.meshes||[mesh]).filter(m=>m.isMesh&&m.geometry?.attributes.position&&m.geometry?.attributes.uv);
    const source=mesh.material?.map;if(!source?.image||!meshes.length)return null;
    const image=readImage(source.image,size);if(!image)return null;
    const metallic=readImage(mesh.material.metalnessMap?.image,size),frames=eyeFrames(family+'-'+stage),regions=(EYES[family]?.[stage-1]||[]).slice();
    const nose=NOSE_UV[family]?.[stage-1];if(nose)regions.push(nose);
    const params={...PARAMETERS[family],tint:PARAMETERS[family].tint.slice()};
    const ribbonSet=new Set(model?.userData.petMotionSpec?.ribbonMotion?.surfaceVertices||[]);
    const total=size*size,coverage=new Uint8Array(total),masks=new Float32Array(total),heights=new Float32Array(total);heights.fill(.5);
    let triangles=0;
    for(const part of meshes){
      const g=part.geometry,p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv,index=g.index;
      const bounds=new T.Box3().setFromBufferAttribute(p),height=max(.01,bounds.max.y-bounds.min.y),depth=max(.01,bounds.max.z-bounds.min.z),count=index?.count||p.count;
      const centerX=(bounds.min.x+bounds.max.x)/2,centerZ=(bounds.min.z+bounds.max.z)/2;
      for(let i=0;i<count;i+=3){
        const ids=[index?index.getX(i):i,index?index.getX(i+1):i+1,index?index.getX(i+2):i+2];
        const xs=ids.map(id=>uv.getX(id)*size),ys=ids.map(id=>(source.flipY?1-uv.getY(id):uv.getY(id))*size);
        const area=(xs[1]-xs[0])*(ys[2]-ys[0])-(ys[1]-ys[0])*(xs[2]-xs[0]);if(abs(area)<.00001)continue;
        triangles++;
        const minX=max(0,floor(min(...xs))),maxX=min(size-1,ceil(max(...xs))),minY=max(0,floor(min(...ys))),maxY=min(size-1,ceil(max(...ys)));
        const pv=ids.map(id=>[p.getX(id),p.getY(id),p.getZ(id)]),nv=ids.map(id=>n?[n.getX(id),n.getY(id),n.getZ(id)]:[0,1,0]);
        const ribbon=ids.some(id=>ribbonSet.has(id))?1:0;
        for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++){
          const px=x+.5,py=y+.5,b=((px-xs[0])*(ys[2]-ys[0])-(py-ys[0])*(xs[2]-xs[0]))/area,c=((xs[1]-xs[0])*(py-ys[0])-(ys[1]-ys[0])*(px-xs[0]))/area,a=1-b-c;
          if(min(a,b,c)<-.00001)continue;
          const at=y*size+x,rgba=at*4,pos=[0,1,2].map(k=>pv[0][k]*a+pv[1][k]*b+pv[2][k]*c),normal=[0,1,2].map(k=>nv[0][k]*a+nv[1][k]*b+nv[2][k]*c);
          const rgb=[image[rgba]/255,image[rgba+1]/255,image[rgba+2]/255],h=(pos[1]-bounds.min.y)/height;
          const eye=eyeMask(...pos,(x+.5)/size,(y+.5)/size,frames,regions),metal=metallic?metallic[rgba+2]/255*(mesh.material.metalness||0):0;
          const mask=protection(family,stage,pos,normal,rgb,metal,ribbon,eye,h,(pos[2]-bounds.min.z)/depth);
          // When UVs overlap, any non-fur surface wins. Shared ornament UVs
          // therefore cannot gain fur because a body triangle visits first.
          masks[at]=coverage[at]?min(masks[at],mask):mask;coverage[at]=1;
          if(mask>.001)heights[at]=fiber((pos[0]-centerX)/height,h,(pos[2]-centerZ)/height,...normal,h,family,params);
        }
      }
    }
    // Neutral gutter texels and premultiplied-alpha sampling keep UV seams
    // quiet. Derivatives use only samples within the same covered fur patch.
    const detailCanvas=canvas(size,size),maskCanvas=canvas(size,size),dc=detailCanvas.getContext('2d'),mc=maskCanvas.getContext('2d');
    const detail=dc.createImageData(size,size),maskImage=mc.createImageData(size,size),normalData=new Uint8Array(total*4);
    let covered=0,fur=0,protectedCount=0,sum=0,sum2=0,maxNormalTilt=0;
    const sample=(at,base)=>at>=0&&at<total&&coverage[at]&&masks[at]>.08?heights[at]:base;
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const at=y*size+x,o=at*4,mask=masks[at],h=heights[at],value=round(h*255),alpha=round(mask*255);
      detail.data[o]=detail.data[o+1]=detail.data[o+2]=value;detail.data[o+3]=alpha;
      maskImage.data[o]=maskImage.data[o+1]=maskImage.data[o+2]=255;maskImage.data[o+3]=alpha;
      const dx=(sample(x<size-1?at+1:-1,h)-sample(x?at-1:-1,h))*1.8;
      const dy=(sample(y<size-1?at+size:-1,h)-sample(y?at-size:-1,h))*1.8;
      const length=hypot(dx,dy,1),nx=-dx/length,ny=(source.flipY?-dy:dy)/length,nz=1/length;
      normalData[o]=round((nx*.5+.5)*255);normalData[o+1]=round((ny*.5+.5)*255);normalData[o+2]=round((nz*.5+.5)*255);normalData[o+3]=255;
      if(coverage[at]){covered++;if(mask>.5){fur++;sum+=h;sum2+=h*h;maxNormalTilt=max(maxNormalTilt,acos(nz));}else if(mask<.01)protectedCount++;}
    }
    dc.putImageData(detail,0,0);mc.putImageData(maskImage,0,0);
    const detailTexture=textureFromCanvas(T,detailCanvas,source,'pet-fur-v143-detail'),maskTexture=textureFromCanvas(T,maskCanvas,source,'pet-fur-v143-mask');
    const normalTexture=new T.DataTexture(normalData,size,size,T.RGBAFormat);normalTexture.name='pet-fur-v143-normal';normalTexture.flipY=!!source.flipY;normalTexture.colorSpace=T.NoColorSpace;
    normalTexture.wrapS=source.wrapS;normalTexture.wrapT=source.wrapT;normalTexture.magFilter=T.LinearFilter;normalTexture.minFilter=T.LinearMipmapLinearFilter;normalTexture.generateMipmaps=true;normalTexture.needsUpdate=true;
    const status=Object.freeze({revision:143,family,visualStage:stage,width:size,height:size,meshes:meshes.length,triangles,coveredPixels:covered,furPixels:fur,protectedPixels:protectedCount,furCoverage:fur/max(1,covered),detailMean:sum/max(1,fur),detailDeviation:sqrt(max(0,sum2/max(1,fur)-(sum/max(1,fur))**2)),maxNormalTilt,sourceVertices:meshes.reduce((sum,m)=>sum+m.geometry.attributes.position.count,0),sourceUnmodified:true});
    delete params.frequency;delete params.elongation;
    return{kind:'fur',width:size,height:size,detailCanvas,maskCanvas,detailTexture,normalTexture,maskTexture,params:Object.freeze(params),status,dispose(){detailTexture.dispose();normalTexture.dispose();maskTexture.dispose();}};
  }
  function build(mesh,options={}){
    const model=options.model||findModel(mesh),spec=options.spec||model?.userData.petFinal||model?.userData.petRestoredRabbit||model?.userData.petRestoredDeer;
    if(!spec||!FAMILIES.has(spec.family)||!mesh?.isMesh||!mesh.material?.map||mesh.userData.petBlinkV142||mesh.userData.petEyeV142||mesh.userData.petAppearanceDetail||/eye|lid|flame|glow|halo|ribbon/i.test(mesh.name))return null;
    // Share stage 3/4 only when their manifest identifies the same original
    // GLB bytes and restored colour atlas. A mesh label/count is not an asset
    // identity. Uncatalogued inputs fall back to the instance texture UUID.
    const size=options.size===256?256:512,map=mesh.material.map,appearance=model?.userData.petAppearance;
    const sourceIdentity=spec.sha256||spec.sourceSha256||map.uuid;
    const key=[spec.family,min(3,spec.visualStage||spec.stage),sourceIdentity,spec.colorTexture||'',appearance?.appearanceSet||'',appearance?.revision||0,
      mesh.name,mesh.geometry.attributes.position.count,mesh.geometry.attributes.position.version,mesh.geometry.attributes.uv.version,
      map.image.width,map.image.height,map.flipY,mesh.material.metalness,size].join(':');
    let entry=cache.get(key);if(!entry){const data=make(mesh,{...options,model},spec,size);if(!data)return null;entry={data,refs:0};cache.set(key,entry);}entry.refs++;
    let disposed=false;
    return{...entry.data,dispose(){if(disposed)return;disposed=true;if(--entry.refs===0){entry.data.dispose();cache.delete(key);}}};
  }
  global.SpiritPetFur=Object.freeze({version:143,build});
})(typeof window!=='undefined'?window:globalThis);
