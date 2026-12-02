/* v155 assignment: fox wears prismatic light, deer grows verdant hoof trails.
 * Dragon frost and qilin water retain their existing assignment.
 * The v139 lifecycle and v138 distant-view readability remain on Three r160.
 * Coordinates are relative to a ground-centred parent. `size` is the model's
 * desired presentation size; `height` is its prepared visible height.
 * WebGL batches repeated shapes; Canvas receives a small Mesh equivalent.
 */
(function (global) {
  'use strict';
  const TAU = Math.PI * 2;
  const ALIASES = Object.freeze({cloudfox:'fox',dragon:'dragon',moonhare:'phoenix',sproutdeer:'qilin',tiger:'tiger',deer:'deer',rabbit:'rabbit'});
  const EFFECT_FAMILIES = Object.freeze({dragon:'qilin',qilin:'dragon',fox:'deer',deer:'fox'});
  const THEMES = Object.freeze({
    fox: Object.freeze({name:'walking-grass-and-verdant-mist',colour:0x258c72,accent:0xc9edb4}),
    dragon: Object.freeze({name:'tide-pool-breaking-waves-and-splashes',colour:0x167f9c,accent:0xd5f8f4}),
    phoenix: Object.freeze({name:'whole-body-rolling-fire-mist-and-windblown-embers',colour:0xdb481c,accent:0xffe7a0}),
    qilin: Object.freeze({name:'body-frost-mist-and-floating-ice',colour:0xad7028,accent:0xffdf7e}),
    tiger: Object.freeze({name:'body-crawling-lightning-and-branching-storm-bursts',colour:0x7042b3,accent:0xeee3ff}),
    deer: Object.freeze({name:'flowing-rainbow-halos-and-prismatic-sparks',colour:0xb08024,accent:0xffe498}),
    rabbit: Object.freeze({name:'silver-moon-and-osmanthus-wind',colour:0xdcc691,accent:0xe7eff7})
  });
  const PROFILES = Object.freeze(Object.fromEntries(Object.keys(THEMES).map(family=>[family,THEMES[EFFECT_FAMILIES[family]||family]])));
  const has = (obj,key) => Object.prototype.hasOwnProperty.call(obj,key);
  const finite = (n,fallback=0) => Number.isFinite(Number(n)) ? Number(n) : fallback;
  const clamp = (n,a,b) => Math.max(a,Math.min(b,n));
  const stageOf = value => Number(value) === 4 ? 4 : clamp(Math.floor(finite(value,1)),1,3);
  const fraction = value => value - Math.floor(value);
  const smooth = (a,b,value) => {const p=clamp((value-a)/(b-a),0,1);return p*p*(3-2*p);};

  // A steady breeze plus the analytic curl of two smooth stream functions.
  // Coordinates/velocities are normalized to the aura size. Its existing
  // world-aligned frame keeps this direction independent of the animal's yaw.
  // No per-frame randomness, integration drift or allocation is required.
  function sampleWind(time,x=0,y=0,z=0,out={x:0,y:0,z:0}) {
    const t=finite(time),px=finite(x),py=finite(y),pz=finite(z);
    const gust=.68+.20*Math.sin(t*.31+.5)+.12*Math.sin(t*.13+1.7);
    const heading=.42+.25*Math.sin(t*.073)+.09*Math.sin(t*.137);
    const a=px*2.1-t*.31,b=pz*2.7+t*.47,c=px*1.3+t*.19,d=pz*1.8-t*.23;
    out.x=.13*gust*Math.cos(heading)+.0486*Math.sin(a)*Math.cos(b)+.0162*Math.sin(c)*Math.cos(d);
    out.z=.13*gust*Math.sin(heading)-.0378*Math.cos(a)*Math.sin(b)-.0117*Math.cos(c)*Math.sin(d);
    out.y=.012*Math.sin(px*1.8-pz*1.5+py*.6+t*.39);
    return out;
  }

  function create(options={}) {
    const T=options.THREE||global.THREE;
    const requested=String(options.family||'fox');
    const family=has(ALIASES,requested)?ALIASES[requested]:requested;
    if(!T?.Group||!options.parent?.add||!has(PROFILES,family)) {
      return {supported:false,update(){return false;},dispose(){},getStatus(){return {supported:false,active:false,visible:false,disposed:false,family};}};
    }
    const effectFamily=EFFECT_FAMILIES[family]||family;
    const profile=PROFILES[family],software=!!options.software||!T.InstancedMesh;
    let reducedMotion=!!options.reducedMotion;
    const initiallyReduced=reducedMotion,visualOffset=initiallyReduced?1.37:0;
    const root=new T.Group();root.name='spirit-pet-ascension-fx-'+family;
    root.userData.petAscensionFX=true;root.userData.lineage=family;
    root.userData.fxStyle=profile.name;root.userData.effectFamily=effectFamily;root.userData.fxSpace='world';options.parent.add(root);
    root.matrixAutoUpdate=false;
    let size=clamp(finite(options.size,1),.1,12),height=clamp(finite(options.height,size*.8),.05,16);
    let h=clamp(height/size,.22,1.6),stage=stageOf(options.stage),visible=options.visible!==false;
    let resting=false,scale=1,phase=0,lastTime=null,disposed=false,updates=0,strength=1;
    let visibilityGain=1,lastDrawVisibility=NaN,viewportHeight=finite(options.viewportHeight,900),projectedHeightPixels=null;
    let requestedVisibility=Number.isFinite(options.visibilityGain)?clamp(options.visibilityGain,1,1.85):null;
    let lastDrawPhase=NaN,lastDrawStrength=NaN,lastDrawScale=NaN,lastDrawResting=null,lastDrawReduced=null;
    const geometries=new Set(),materials=new Set(),textures=new Set(),batches=[],surfaces=[],extensions=[];
    const breeze=new T.Vector3();
    const dummy=new T.Object3D();
    // The pet supplies position and scale; its changing heading is not part of
    // an aura's frame. A full parent inverse also cancels rotated ancestors and
    // scale-induced shear, which subtracting one Euler yaw cannot handle.
    const lastParentFrame=new T.Matrix4(),worldFrame=new T.Matrix4();
    const worldOrigin=new T.Vector3(),worldScale=new T.Vector3(),worldFacing=new T.Quaternion();
    let hasWorldFrame=false,lastFrameSize=NaN;
    function syncWorldFrame() {
      const parent=root.parent;
      if(!parent)return false;
      parent.updateWorldMatrix(true,false);
      const scalar=size*scale;
      if(hasWorldFrame&&lastFrameSize===scalar&&lastParentFrame.equals(parent.matrixWorld))return false;
      worldOrigin.setFromMatrixPosition(parent.matrixWorld);
      worldScale.setFromMatrixScale(parent.matrixWorld).multiplyScalar(scalar);
      worldFrame.compose(worldOrigin,worldFacing,worldScale);
      root.scale.setScalar(scalar);
      root.matrix.copy(parent.matrixWorld).invert().multiply(worldFrame);
      root.matrixWorldNeedsUpdate=true;root.updateWorldMatrix(false,false);
      lastParentFrame.copy(parent.matrixWorld);lastFrameSize=scalar;hasWorldFrame=true;
      return true;
    }
    const viewBottom=new T.Vector3(),viewTop=new T.Vector3(),viewCenter=new T.Vector3();
    function syncReadability(){
      // Use projected size, not camera mode or a larger aura root. The emitter
      // origins and planted grass remain in exactly the same world positions.
      const camera=options.camera;
      projectedHeightPixels=null;
      if(camera?.projectionMatrix&&camera?.matrixWorldInverse){
        camera.updateWorldMatrix?.(true,false);root.updateWorldMatrix(true,false);
        viewBottom.set(0,0,0).applyMatrix4(root.matrixWorld);
        viewTop.set(0,h,0).applyMatrix4(root.matrixWorld);
        viewCenter.copy(viewBottom).add(viewTop).multiplyScalar(.5).applyMatrix4(camera.matrixWorldInverse);
        if(viewCenter.z < -Math.max(.001,finite(camera.near,.01))){
          viewBottom.project(camera);viewTop.project(camera);
          const pixels=Math.abs(viewTop.y-viewBottom.y)*.5*viewportHeight;
          if(Number.isFinite(pixels))projectedHeightPixels=pixels;
        }
      }
      const automatic=projectedHeightPixels===null?1:1+.85*(1-smooth(90,260,projectedHeightPixels));
      // Deterministic presentation responds even at a frozen timestamp. No
      // animation integrator, timers, particles or simulation state are touched.
      visibilityGain=Math.round((requestedVisibility===null?automatic:requestedVisibility)*1e6)/1e6;
    }
    const moonFacing=new T.Quaternion(),parentFacing=new T.Quaternion(),lastMoonFacing=new T.Quaternion();
    const moonNormal=new T.Vector3(0,0,1),moonRight=new T.Vector3(1,0,0),moonUp=new T.Vector3(0,1,0),moonTilt=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),.16);
    const facesCamera=!!options.camera?.getWorldQuaternion;
    let facingChanged=false,hasDrawnFacing=false;
    const ownGeometry=geometry=>{geometries.add(geometry);return geometry;};
    const colour = (hex,opacity) => {
      const m=new T.MeshBasicMaterial({color:hex,transparent:true,opacity,depthWrite:false,depthTest:true,side:T.DoubleSide,blending:T.NormalBlending,toneMapped:false,forceSinglePass:true});
      m.flatShading=false;m.userData.petFXBaseOpacity=opacity;materials.add(m);return m;
    };
    const mark = (mesh,kind) => {
      mesh.name='pet-fx-'+family+'-'+kind;mesh.castShadow=false;mesh.receiveShadow=false;mesh.frustumCulled=false;
      mesh.userData.petAscensionFX=true;mesh.userData.fxPart=kind;mesh.userData.softwareSmooth=true;mesh.raycast=()=>{};
    };
    function surface(kind,geometry,material,animate) {
      const mesh=new T.Mesh(geometry,material);mark(mesh,kind);root.add(mesh);surfaces.push({mesh,animate});return mesh;
    }
    function batch(kind,geometry,count,material,variant=0) {
      const fading=!['crystal','crystal-core','seal','seal-light','mountain-glyph','crescent','crescent-edge'].includes(kind);
      const group={kind,count,material,variant,fading,alpha:null,mesh:null,meshes:null};
      const mark=mesh=>{mesh.name='pet-fx-'+family+'-'+kind;mesh.castShadow=false;mesh.receiveShadow=false;mesh.frustumCulled=false;mesh.userData.petAscensionFX=true;mesh.userData.fxPart=kind;mesh.userData.softwareSmooth=true;mesh.userData.softwareLayer=kind.includes('ring')||kind==='seal'?-.2:0;mesh.raycast=()=>{};};
      if(software){
        group.meshes=[];
        for(let i=0;i<count;i++){
          // Canvas reads material.opacity per object. Clone only the fading
          // particles, once at creation; geometry and draw count stay shared.
          const owned=fading&&i?material.clone():material;owned.flatShading=false;materials.add(owned);
          const mesh=new T.Mesh(geometry,owned);mark(mesh);root.add(mesh);group.meshes.push(mesh);
        }
      }else{
        if(fading){
          group.alpha=new T.InstancedBufferAttribute(new Float32Array(count).fill(1),1).setUsage(T.DynamicDrawUsage);
          geometry.setAttribute('petFXAlpha',group.alpha);material.userData.petFXLifeAlpha=true;
          material.onBeforeCompile=shader=>{
            shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float petFXAlpha;\nvarying float vPetFXAlpha;').replace('#include <begin_vertex>','#include <begin_vertex>\nvPetFXAlpha=petFXAlpha;');
            shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying float vPetFXAlpha;').replace('#include <alphatest_fragment>','diffuseColor.a *= clamp(vPetFXAlpha,0.0,1.0);\n#include <alphatest_fragment>');
          };
          material.customProgramCacheKey=()=> 'spirit-pet-life-alpha-v128';
        }
        group.mesh=new T.InstancedMesh(geometry,material,count);group.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mark(group.mesh);root.add(group.mesh);
      }
      batches.push(group);return group;
    }
    // Closed three-dimensional silhouettes remain legible while orbiting a pet.
    function leafGeometry() {
      const g=new T.BufferGeometry(),p=[],c=[],indices=[],segments=software?8:12;
      for(let i=0;i<=segments;i++){
        const u=i/segments,width=.19*Math.pow(Math.sin(Math.PI*u),.82),bend=.085*u*u;
        for(const side of[-1,0,1]){
          p.push(side*width+bend,u-.5,(side===0?.055:0)*Math.sin(Math.PI*u)+.025*Math.sin(u*Math.PI*1.5));
          const value=side===0?1.25:side<0?.72:1;c.push(value,value,value);
        }
        if(i<segments){const a=i*3;indices.push(a,a+3,a+1,a+1,a+3,a+4,a+1,a+4,a+2,a+2,a+4,a+5);}
      }
      g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setIndex(indices);g.computeVertexNormals();return ownGeometry(g);
    }
    function crescentGeometry() {
      const shape=new T.Shape();shape.moveTo(.22,.46);shape.bezierCurveTo(-.38,.48,-.53,-.25,-.04,-.45);shape.bezierCurveTo(.22,-.56,.44,-.36,.47,-.15);shape.bezierCurveTo(.10,-.40,-.22,.04,.22,.46);shape.closePath();
      const geometry=ownGeometry(new T.ExtrudeGeometry(shape,{depth:.016,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.012,bevelThickness:.006,curveSegments:software?18:24}).translate(0,0,-.008));
      geometry.computeBoundingBox();const box=geometry.boundingBox,p=geometry.attributes.position,uv=geometry.attributes.uv;
      for(let i=0;i<p.count;i++)uv.setXY(i,(p.getX(i)-box.min.x)/(box.max.x-box.min.x),(p.getY(i)-box.min.y)/(box.max.y-box.min.y));
      return geometry;
    }
    function pearlMoonTexture() {
      const canvas=global.document?.createElement?.('canvas');if(!canvas?.getContext)return null;
      canvas.width=canvas.height=128;const ctx=canvas.getContext('2d');if(!ctx?.createImageData)return null;
      const image=ctx.createImageData(128,128);
      for(let y=0;y<128;y++)for(let x=0;x<128;x++){
        const u=x/127,v=y/127,light=Math.exp(-((u-.29)**2/.20+(v-.22)**2/.27));
        // Gentle nacre, not a yellow sign: a broad ivory glint and barely
        // visible rolling cloud variations stay fixed on the existing moon.
        const cloud=.5+.5*Math.sin(u*10.5+Math.sin(v*7.1))*Math.sin(v*8.3-u*3.1),k=(y*128+x)*4;
        image.data[k]=230+24*light+2*cloud;image.data[k+1]=220+32*light+3*cloud;image.data[k+2]=199+49*light+5*cloud;
        image.data[k+3]=Math.round(255*(.80+.14*light));
      }
      ctx.putImageData(image,0,0);const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;texture.generateMipmaps=false;
      texture.minFilter=texture.magFilter=T.LinearFilter;textures.add(texture);return texture;
    }
    function flowerGeometry() {
      // Rabbit-only osmanthus: four small rounded, cupped petals. Their cream
      // rims and warm centres read as flowers rather than flat gold crosses.
      const p=[],c=[],idx=[],segments=software?10:14;
      for(let petal=0;petal<4;petal++){
        const a=petal*Math.PI/2,co=Math.cos(a),si=Math.sin(a),base=p.length/3;
        p.push(-.215*si,.215*co,.052);c.push(.91,.78,.53);
        for(let j=0;j<segments;j++){
          const t=j/segments*TAU,x=Math.sin(t)*.123,y=.215+Math.cos(t)*.185;
          p.push(x*co-y*si,x*si+y*co,.018+.012*Math.cos(t));
          const rim=.94+.06*Math.cos(t);c.push(1,rim,.77+.12*Math.cos(t));
          idx.push(base,base+1+j,base+1+(j+1)%segments);
        }
      }
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setIndex(idx);g.computeVertexNormals();return ownGeometry(g);
    }
    function starGeometry() {
      const s=new T.Shape();
      for(let i=0;i<8;i++){const a=i*Math.PI/4,r=i%2?.20:1;const x=Math.cos(a)*r,y=Math.sin(a)*r;if(!i)s.moveTo(x,y);else s.lineTo(x,y);}s.closePath();
      return ownGeometry(new T.ExtrudeGeometry(s,{depth:.08,bevelEnabled:false,steps:1}));
    }
    function softStripTexture(hex) {
      const canvas=global.document?.createElement?.('canvas');if(!canvas?.getContext)return null;
      canvas.width=128;canvas.height=32;const ctx=canvas.getContext('2d');if(!ctx)return null;
      const rgb=[hex>>16&255,hex>>8&255,hex&255],edge=ctx.createLinearGradient(0,0,0,32);
      edge.addColorStop(0,`rgba(${rgb},0)`);edge.addColorStop(.25,`rgba(${rgb},.22)`);
      edge.addColorStop(.40,`rgba(${rgb},.86)`);edge.addColorStop(.48,'rgba(244,252,248,.97)');
      edge.addColorStop(.52,'rgba(244,252,248,.97)');edge.addColorStop(.60,`rgba(${rgb},.86)`);
      edge.addColorStop(.75,`rgba(${rgb},.22)`);edge.addColorStop(1,`rgba(${rgb},0)`);
      ctx.fillStyle=edge;ctx.fillRect(0,0,128,32);
      const ends=ctx.createLinearGradient(0,0,128,0);ends.addColorStop(0,'rgba(255,255,255,0)');ends.addColorStop(.16,'white');ends.addColorStop(.65,'white');ends.addColorStop(1,'rgba(255,255,255,0)');
      ctx.globalCompositeOperation='destination-in';ctx.fillStyle=ends;ctx.fillRect(0,0,128,32);
      const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;texture.generateMipmaps=false;
      texture.minFilter=T.LinearFilter;texture.magFilter=T.LinearFilter;textures.add(texture);return texture;
    }
    function createWindStreams(kind,hex,breadth=.014) {
      // Two tapered open streams deform in place; neither is a rigid spinning
      // ring. Both use the same breeze as the flame tips and airborne motes.
      const strips=2,segments=software?22:38,p=[],uv=[],idx=[];
      for(let strip=0;strip<strips;strip++)for(let j=0;j<=segments;j++){
        const u=j/segments,base=strip*(segments+1)*2+j*2;
        for(const side of[0,1]){p.push(0,0,0);uv.push(u,side);}
        if(j<segments)idx.push(base,base+1,base+2,base+1,base+3,base+2);
      }
      const g=ownGeometry(new T.BufferGeometry());
      g.setAttribute('position',new T.Float32BufferAttribute(p,3).setUsage(T.DynamicDrawUsage));
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);
      const material=colour(hex,family==='rabbit'?.57:.68);material.map=softStripTexture(hex);
      if(material.map)material.color.setHex(0xffffff);
      const mesh=surface(kind,g,material,(mesh,time)=>{
        const attr=g.attributes.position;
        for(let strip=0;strip<strips;strip++)for(let j=0;j<=segments;j++){
          const u=j/segments,a=strip*Math.PI+.18+u*Math.PI*1.05;
          const radius=.26+.28*u+.012*Math.sin(time*.63-u*5+strip);
          const x=Math.cos(a)*radius,z=Math.sin(a)*radius;
          sampleWind(time-u*.9,x,h*.25*u,z,breeze);
          const drift=u*u*1.9,flutter=.018*Math.sin(time*.77-u*5.8+strip*1.7)*u;
          const width=breadth*Math.pow(Math.sin(Math.PI*u),.85)*(.85+.15*Math.sin(time*.41+strip));
          const y=(.03+h*(.035+.22*u)+flutter)*(resting?.6:1);
          for(let side=0;side<2;side++){
            const lateral=(side?1:-1)*width,index=strip*(segments+1)*2+j*2+side;
            attr.setXYZ(index,x+breeze.x*drift+Math.cos(a)*lateral,y+breeze.y*drift,z+breeze.z*drift+Math.sin(a)*lateral);
          }
        }
        attr.needsUpdate=true;material.opacity=material.userData.petFXBaseOpacity*strength*(.82+.12*Math.sin(time*.37));
      });
      mesh.userData.softwareTexture=!!material.map;
    }
    const spark=()=>ownGeometry(new T.OctahedronGeometry(1,0));
    const count=(gpu,cpu)=>software?cpu:gpu;
    let elementalFx=null,mistFx=null;
    const bodyOptions={THREE:T,parent:root,software,family,sampleWind,camera:options.camera,model:options.model,petRoot:options.petRoot};
    // Event endpoints must be captured in the final normalized frame, including
    // the very first frame; otherwise the first storm bolts inherit model units.
    syncWorldFrame();
    // Select the element independently of the host's real skeleton and eyes.
    switch(effectFamily) {
      case 'phoenix': {
        if(!global.SpiritPetInfernoFX?.create)throw new Error('凤凰烈焰模块尚未准备好。');
        elementalFx=global.SpiritPetInfernoFX.create(bodyOptions);extensions.push(elementalFx);
        break;
      }
      case 'fox': {
        if(!global.SpiritPetVerdantFX?.create)throw new Error('草木雾气模块尚未准备好。');
        elementalFx=global.SpiritPetVerdantFX.create(bodyOptions);extensions.push(elementalFx);
        break;
      }
      case 'dragon': {
        if(global.SpiritPetWaterFX)extensions.push(global.SpiritPetWaterFX.create({THREE:T,parent:root,software,sampleWind,camera:options.camera}));
        break;
      }
      case 'qilin': {
        if(!global.SpiritPetFrostFX?.create)throw new Error('冰霜模块尚未准备好。');
        elementalFx=global.SpiritPetFrostFX.create(bodyOptions);extensions.push(elementalFx);
        break;
      }
      case 'tiger': {
        if(!global.SpiritPetStormFX?.create)throw new Error('白虎雷霆模块尚未准备好。');
        elementalFx=global.SpiritPetStormFX.create(bodyOptions);extensions.push(elementalFx);
        break;
      }
      case 'deer': {
        if(!global.SpiritPetRainbowFX?.create)throw new Error('七彩虹光模块尚未准备好。');
        elementalFx=global.SpiritPetRainbowFX.create(bodyOptions);extensions.push(elementalFx);
        break;
      }
      case 'rabbit': {
        const moon=crescentGeometry();
        batch('crescent-edge',moon,1,colour(0xd8c69e,.50));
        const moonlight=colour(0xfff8ed,1);moonlight.map=pearlMoonTexture();
        const crescent=batch('crescent',moon,1,moonlight);
        for(const mesh of crescent.meshes||[crescent.mesh])mesh.userData.softwareTexture=!!moonlight.map;
        const flowers=colour(0xffedc6,.90);flowers.vertexColors=true;
        batch('osmanthus',flowerGeometry(),count(15,6),flowers);
        batch('osmanthus-core',spark(),count(15,6),colour(0xe3bd75,.88));
        const petals=colour(0xf4e8dc,.64);petals.vertexColors=true;
        batch('moon-petal',leafGeometry(),count(8,3),petals);
        batch('moon-dust',starGeometry(),count(8,3),colour(0xd8ba7a,.78));
        createWindStreams('moon-stream',0xe7d6b2,.018);
        break;
      }
    }
    if(family==='tiger'||family==='rabbit'){
      if(!global.SpiritPetMistFX?.create)throw new Error('紫雾与粉雾模块尚未准备好。');
      mistFx=global.SpiritPetMistFX.create(bodyOptions);extensions.push(mistFx);
    }
    // The new grass, frost and rainbow themes own their full colour/softness;
    // keep the established secondary radiance for the remaining themes.
    const radianceFx=['fox','qilin','deer'].includes(effectFamily)?null:global.SpiritPetRadianceFX?.create({THREE:T,parent:root,software,family:effectFamily,camera:options.camera,sampleWind})||null;
    if(radianceFx)extensions.push(radianceFx);
    const extensionCounts=()=>extensions.reduce((totals,fx)=>{const s=fx.getStatus();for(const key of Object.keys(totals))totals[key]+=s[key]||0;return totals;},{particleCount:0,drawCalls:0,geometryCount:0,materialCount:0,textureCount:0});

    function plot(b,i,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0,opacity=1) {
      const object=software?b.meshes[i]:dummy;
      if(software&&b.fading){object.material.opacity=Math.min(1,object.material.userData.petFXBaseOpacity*strength*opacity*(1+.28*(visibilityGain-1)));object.userData.petFXAlpha=opacity;}
      if(b.alpha)b.alpha.setX(i,opacity);
      object.position.set(x,y,z);object.rotation.set(rx,ry,rz);
      // The moon is a symbolic light silhouette. Keep that silhouette legible
      // through the full camera orbit, including when motion is paused.
      const billboard=facesCamera&&(b.kind==='crescent'||b.kind==='crescent-edge');
      if(billboard){
        object.quaternion.copy(moonFacing);
        // Reserve the pet's central face/body silhouette when the viewer turns
        // around it. The moon floats beside the companion, never across its eyes.
        object.position.set(0,y,0).addScaledVector(moonRight,.53+.022*Math.sin(phase*.4)).addScaledVector(moonNormal,-.08);
        if(b.kind==='crescent')object.position.addScaledVector(moonNormal,.012);
      }
      object.scale.set(Math.max(.00001,sx),Math.max(.00001,sy),Math.max(.00001,sz));
      if(billboard){
        // The local basis can be skewed under a nonuniform ancestor scale;
        // after the world transform it is exactly the camera's plane.
        object.matrix.makeBasis(moonRight,moonUp,moonNormal).scale(object.scale).setPosition(object.position);
        if(software){object.matrixAutoUpdate=false;object.matrixWorldNeedsUpdate=true;}
      }else if(!software)object.updateMatrix();
      if(!software)b.mesh.setMatrixAt(i,object.matrix);
    }
    function draw(time) {
      for(const b of batches) {
        const n=b.count;
        for(let i=0;i<n;i++) {
          const seed=fraction(i*.61803398875+.173),a0=(i/n+.07)*TAU;
          let a=a0,p=0,e=0,opacity=1;
          let x=0,y=0,z=0,sx=.02,sy=.02,sz=.02,rx=0,ry=0,rz=0;
          switch(b.kind) {
            case 'leaf':case 'gold-leaf':case 'moon-petal': {
              const moon=b.kind==='moon-petal',gold=b.kind==='gold-leaf';
              const clock=time*(moon?.069:gold?.082:.077)*( .84+seed*.29)+i/n;
              p=fraction(clock);e=smooth(0,.20,p)*(1-smooth(.72,1,p));opacity=e;
              a=a0+.23*Math.sin(Math.floor(clock)*1.17+seed*5.3);
              const radius=.18+seed*.12+.27*smooth(0,1,p),flutter=.025*Math.sin(time*.83+p*5+a0)*p;
              y=h*(gold?.91-.81*p:moon?.77-.65*p:.13+.63*p);
              sampleWind(time-p*1.3,Math.cos(a)*radius,y,Math.sin(a)*radius,breeze);
              x=Math.cos(a)*radius+breeze.x*p*p*2.2-Math.sin(a)*flutter;
              z=Math.sin(a)*radius+breeze.z*p*p*2.2+Math.cos(a)*flutter;
              y+=.017*Math.sin(time*.66+p*7+a0)*e;
              sx=(moon?.095:gold?.17:.15)*(1+seed*.35)*(.82+.18*e);sy=sx;sz=sx;
              rx=.42*Math.sin(time*.67+a0+p*3);ry=-a+.26*Math.sin(time*.39+a0);rz=.50*Math.sin(time*.82+a0+p*4)+(gold?.45:0);break;
            }
            case 'crystal':case 'crystal-core': {
              a=a0+.024*Math.sin(time*.31+a0);const radius=.47+seed*.055;x=Math.cos(a)*radius;z=Math.sin(a)*radius;y=.085+h*(.045+.035*Math.sin(time*.73+a0));
              sx=sz=.037+seed*.022;sy=(.075+seed*.09)*(1+.12*Math.sin(time*.81+a0));ry=a0+.13*Math.sin(time*.24+a0);rz=.09*Math.sin(time*.27+a);
              if(b.kind==='crystal-core'){sx*=.53;sz*=.53;sy*=.77;y+=.009;}break;
            }
            case 'seal':case 'seal-light': {
              sx=sz=(i?1.18:1)+.020*Math.sin(time*.73+i);sy=1;y=.027+i*.012;ry=(i?Math.PI/6:0)+.018*Math.sin(time*.24)*(i?-1:1);
              if(b.kind==='seal-light')y+=.004;break;
            }
            case 'mountain-glyph': {
              a=a0+.018*Math.sin(time*.24);x=Math.cos(a)*.36;z=Math.sin(a)*.36;y=.031;
              sx=sy=sz=.16*(.88+.12*Math.sin(time*.73+i));ry=-a+Math.PI/2;break;
            }
            case 'crescent':case 'crescent-edge': {
              a=.5+.045*Math.sin(time*.19);x=Math.cos(a)*.60;z=Math.sin(a)*.60;y=h*.64+.025*Math.sin(time*.6);
              sx=sy=sz=Math.min(.20,h*.27);ry=-a+.7;rz=.18;
              if(b.kind==='crescent-edge'){sx*=1.028;sy*=1.028;sz*=1.025;}else if(!facesCamera){z+=.009*Math.cos(ry);x+=.009*Math.sin(ry);}
              break;
            }
            case 'osmanthus':case 'osmanthus-core': {
              // Begin close to the lower body, open while moving outwards,
              // and dissolve at the edge. Each flower keeps its own phase.
              const clock=time*.073*(.88+seed*.28)+i/n;
              p=fraction(clock);e=smooth(0,.22,p)*(1-smooth(.58,1,p));opacity=e;
              const spread=.65*p+.35*smooth(0,1,p);
              a=a0+.18*Math.sin(Math.floor(clock)*1.21+seed*7)+.08*Math.sin(Math.PI*p+seed*TAU)*p;
              const radius=.15+seed*.045+.50*spread,flutter=.012*Math.sin(time*.60+a0+p*3)*p;
              y=h*(.28+seed*.22+.10*Math.sin(Math.PI*p)-.045*p);
              sampleWind(time-p*1.4,Math.cos(a)*radius,y,Math.sin(a)*radius,breeze);
              x=Math.cos(a)*radius+breeze.x*p*p*.55-Math.sin(a)*flutter;
              z=Math.sin(a)*radius+breeze.z*p*p*.55+Math.cos(a)*flutter;
              // Alternating small and medium blossoms leave quiet intervals
              // between highlights without adding a second particle layer.
              sx=sy=sz=(.108+seed*.040)*(i%3===0?1:.82)*(.55+.45*smooth(0,.28,p));
              rx=.35*Math.sin(time*.67+a0+p*3);ry=-a+.6;rz=a0+.36*Math.sin(time*.51+a0+p*4);
              if(b.kind==='osmanthus-core'){sx*=.115;sy*=.115;sz*=.115;z+=.008*Math.cos(ry);x+=.008*Math.sin(ry);}break;
            }
            case 'grove-flower': {
              const clock=time*.062*(.85+seed*.3)+i/n;
              p=fraction(clock);e=smooth(0,.20,p)*(1-smooth(.72,1,p));opacity=e;
              a=a0+.18*Math.sin(Math.floor(clock)*1.21+seed*7);
              const radius=.23+seed*.13+.22*p;y=h*(.90-.79*p);
              sampleWind(time-p*1.4,Math.cos(a)*radius,y,Math.sin(a)*radius,breeze);
              x=Math.cos(a)*radius+breeze.x*p*p*2.4+.018*Math.sin(time*.53+a0+p*7);
              z=Math.sin(a)*radius+breeze.z*p*p*2.4+.018*Math.cos(time*.61+a0+p*5);
              sx=sy=sz=(.135+seed*.045)*(.82+.18*e);rx=.35*Math.sin(time*.67+a0+p*3);ry=-a+.6;rz=a0+.36*Math.sin(time*.51+a0+p*4);break;
            }
            default: {
              // Every lineage's minor flecks follow its own pace and height.
              const moon=b.kind==='moon-dust',earth=b.kind==='earth-dust',electric=b.kind==='electric-star',pollen=b.kind==='pollen';
              p=fraction(time*(moon?.052:earth?.066:.075)*(.8+seed*.4)+i/n);e=smooth(0,.20,p)*(1-smooth(.72,1,p));opacity=e;
              a=a0+.12*Math.sin(time*.32+a0)*p;
              const radius=.14+seed*.09+.39*smooth(0,1,p);
              y=.04+h*(earth?.025+p*.26:.13+p*.67);
              sampleWind(time-p,Math.cos(a)*radius,y,Math.sin(a)*radius,breeze);
              x=Math.cos(a)*radius+breeze.x*p*p*1.8;z=Math.sin(a)*radius+breeze.z*p*p*1.8;
              sx=sy=sz=(electric?.027:pollen?.023:moon?.018:.021)*(1+seed*.45)*(.78+.22*e);
              if(electric){sx*=1.3;sy*=1.3;ry=a0+.22*Math.sin(time*.51);}break;
            }
          }
          // Keep the rabbit's moon and outward-blossoming osmanthus legible
          // at field scale. Their centres, phase and outward paths stay fixed.
          const detailGain=1+(visibilityGain-1)*(b.kind==='crescent'||b.kind==='crescent-edge'?.34:b.kind==='moon-dust'?1:.78);
          sx*=detailGain;sy*=detailGain;sz*=detailGain;
          // Resting pets retain a dim low aura; the sleeping model stays clear.
          if(resting){y*=.6;sy*=.8;}
          plot(b,i,x,y,z,sx,sy,sz,rx,ry,rz,opacity);
        }
        if(b.mesh)b.mesh.instanceMatrix.needsUpdate=true;
        if(b.alpha)b.alpha.needsUpdate=true;
        if(!software||!b.fading)b.material.opacity=Math.min(1,b.material.userData.petFXBaseOpacity*strength*(1+.28*(visibilityGain-1)));
      }
      for(const item of surfaces)item.animate(item.mesh,time);
      // The host freezes the legacy surfaces at their current sample. Passing
      // their old low-motion flag would seek them back to 1.37 seconds.
      for(const fx of extensions)fx.update({time,heightRatio:h,strength:strength*(family==='tiger'&&fx===radianceFx ? .42 : 1),resting,reducedMotion:false,visibilityGain});
      updates++;
      if(facesCamera){lastMoonFacing.copy(moonFacing);hasDrawnFacing=true;}
      lastDrawPhase=time;lastDrawStrength=strength;lastDrawScale=scale;lastDrawResting=resting;lastDrawReduced=reducedMotion;lastDrawVisibility=visibilityGain;
    }
    function update(input={}) {
      if(disposed)return false;
      const previousResting=resting,previousReduced=reducedMotion;
      if(input.stage!==undefined)stage=stageOf(input.stage);
      if(input.visible!==undefined)visible=!!input.visible;
      if(input.resting!==undefined)resting=!!input.resting;
      if(input.reducedMotion!==undefined)reducedMotion=!!input.reducedMotion;
      if(input.scale!==undefined)scale=clamp(finite(input.scale,1),.01,4);
      if(input.viewportHeight!==undefined)viewportHeight=Math.max(1,finite(input.viewportHeight,viewportHeight));
      if(input.visibilityGain!==undefined)requestedVisibility=Number.isFinite(input.visibilityGain)?clamp(input.visibilityGain,1,1.85):null;
      if(input.size!==undefined||input.height!==undefined){
        const nextSize=clamp(finite(input.size,size),.1,12),nextHeight=clamp(finite(input.height,height),.05,16);
        if(nextSize!==size||nextHeight!==height){size=nextSize;height=nextHeight;h=clamp(height/size,.22,1.6);lastDrawPhase=NaN;}
      }
      const active=stage===4&&visible;
      root.visible=active;
      if(!active){lastTime=null;return false;}
      const frameChanged=syncWorldFrame();
      syncReadability();
      if(facesCamera){
        root.updateWorldMatrix(true,false);options.camera.updateWorldMatrix?.(true,false);
        options.camera.getWorldQuaternion(moonFacing);
        root.getWorldQuaternion(parentFacing).invert();moonFacing.premultiply(parentFacing).multiply(moonTilt).normalize();
        moonNormal.set(0,0,1).applyQuaternion(moonFacing).divide(worldScale).normalize();
        moonRight.set(1,0,0).applyQuaternion(moonFacing).divide(worldScale).normalize();
        moonUp.set(0,1,0).applyQuaternion(moonFacing).divide(worldScale).normalize();
        facingChanged=!hasDrawnFacing||1-Math.abs(lastMoonFacing.dot(moonFacing))>1e-10;
      }
      const supplied=finite(input.time,lastTime===null?0:lastTime);
      const firstSample=lastTime===null,modeChanged=previousReduced!==reducedMotion;
      const dt=firstSample||modeChanged?0:clamp(supplied-lastTime,0,.2);lastTime=supplied;
      const target=resting?.28:1;
      strength=reducedMotion||firstSample||(!dt&&previousResting!==resting)?target:Math.abs(strength-target)<.001?target:strength+(target-strength)*(1-Math.exp(-dt*4));
      if(!reducedMotion)phase+=dt*(resting?.3:1);
      // A settled initial composition keeps its original sample. Later mode
      // changes freeze this same visual clock instead of seeking or restarting.
      const t=phase+visualOffset;
      if(t===lastDrawPhase&&strength===lastDrawStrength&&scale===lastDrawScale&&resting===lastDrawResting&&reducedMotion===lastDrawReduced&&visibilityGain===lastDrawVisibility&&!facingChanged&&!frameChanged){
        // A pose edit at a frozen timestamp can move real emitters even though
        // the independent aura frame is unchanged. Refresh just that body layer.
        const bodyChanged=elementalFx?.update({time:t,heightRatio:h,strength,resting,reducedMotion:false,visibilityGain})||false;
        const mistChanged=mistFx?.update({time:t,heightRatio:h,strength,resting,reducedMotion:false,visibilityGain})||false;
        return bodyChanged||mistChanged;
      }
      draw(t);return true;
    }
    function dispose() {
      if(disposed)return;disposed=true;root.visible=false;root.removeFromParent();
      for(const fx of extensions)fx.dispose();
      for(const b of batches)b.mesh?.dispose?.();
      geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(texture=>texture.dispose());
      root.clear();
    }
    function getStatus() {
      const extra=extensionCounts(),flow=radianceFx?.getStatus()||{},physical=batches.reduce((n,b)=>n+b.count,0);
      const particles=batches.filter(b=>!['crystal-core','seal-light','crescent-edge','osmanthus-core'].includes(b.kind)).reduce((n,b)=>n+b.count,0);
      return {supported:true,version:139,effectAssignmentRevision:155,family,effectFamily,stage,active:!disposed&&stage===4&&visible,visible:root.visible&&!disposed,resting,reducedMotion,renderer:software?'mesh':'instanced',software,style:profile.name,elementalFX:elementalFx?.getStatus()||null,mistFX:mistFx?.getStatus()||null,windSpace:'world-aligned',magicPrimitiveCount:0,magicEventActive:false,magicMotif:null,magicEventProgress:0,particleCount:particles+extra.particleCount,flowParticleCount:flow.flowParticleCount||0,flowOpacityRange:flow.flowOpacityRange||[0,0],renderInstanceCount:physical+extra.particleCount,drawCalls:(software?physical:batches.length)+surfaces.length+extra.drawCalls,geometryCount:geometries.size+extra.geometryCount,materialCount:materials.size+extra.materialCount,textureCount:textures.size+extra.textureCount,visibilityGain,projectedHeightPixels,viewportHeight,size,height,scale,phase,updates,disposed};
    }
    update({time:0});
    return {supported:true,update,dispose,getStatus,getVisibilityGain(){return visibilityGain;}};
  }
  global.SpiritPetAscensionFX=Object.freeze({create,sampleWind,profiles:PROFILES,effectFamilies:EFFECT_FAMILIES,effectAssignmentRevision:155,version:139});
})(typeof window!=='undefined'?window:globalThis);
