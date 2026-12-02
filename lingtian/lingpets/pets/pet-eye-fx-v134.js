/* v156: luminous rainbow fox irises feed long, full spectral plumes.
 * Three r160 / Canvas3D share the same soft RGBA atlas and one draw batch.
 * Eye attachment belongs to the head; emitted light never inherits pet yaw.
 */
(function (global) {
  'use strict';
  const TAU=Math.PI*2,SQRT3=Math.sqrt(3),clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
  const finite=(v,f=0)=>Number.isFinite(v)?v:f,fract=v=>v-Math.floor(v);
  const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
  const ALIASES={cloudfox:'fox',moonhare:'phoenix',sproutdeer:'qilin'};
  const SPECTRUM=[0xff5979,0xffa54b,0xffe667,0x66e59a,0x52d8ff,0x7f91ff,0xd17fff];
  const PROFILES={
    fox:{tint:0x078e80,core:0xf3ffec,radius:.0135,length:7.0},
    dragon:{tint:0x399bd4,core:0xf0fbff,radius:.0115,length:7.6},
    phoenix:{tint:0xf67526,core:0xfff8e0,radius:.0105,length:5.8},
    qilin:{tint:0xcd9634,core:0xfff8e2,radius:.0125,length:7.0},
    tiger:{tint:0x916bc5,core:0xfbf3ff,radius:.0120,length:7.3},
    deer:{tint:0xdba83d,core:0xffffe5,radius:.0270,length:7.2},
    rabbit:{tint:0xe77996,core:0xfff4df,radius:.0140,length:6.8}
  };
  // These normals are measured on the actual stage-four head surfaces. Some
  // authored head bones have a rotated bind frame: +/-X is not an eye normal.
  const NORMALS={
    fox:[[.03953,.89604,.44221],[.83550,.43361,.33752]],
    dragon:[[-.90700,.38584,-.16877],[.86514,.48586,-.12438]],
    phoenix:[[-.92581,-.14633,.34852],[.91091,.00808,.41253]],
    qilin:[[-.46805,.55672,.68629],[.73814,.43050,.51944]],
    tiger:[[.3730,.7951,.4782],[.7518,.4738,.4587]],
    deer:[[.88191,.28259,.37732],[-.87701,.23970,.41640]],
    rabbit:[[-.757,.132,.639],[.66997,.06000,.73996]]
  };

  function inactive(family,reason) {
    let disposed=false;
    return {supported:false,update(){return false;},updateFromMotion(){return false;},dispose(){disposed=true;},
      getOwnedGeometries(){return [];},getStatus(){return {supported:false,version:138,family,reason,active:false,
        anchorCount:0,particleCount:0,drawCalls:0,geometryCount:0,materialCount:0,textureCount:0,disposed};},
      getDebugState(){return {supported:false,anchors:[],ribbons:[],motes:[],worldSpace:true,disposed};},worldLayer:null};
  }

  function create(options={}) {
    const T=options.THREE||global.THREE,family=ALIASES[options.family]||options.family||'fox',host=PROFILES[family];
    // Swap light colour independently of the recipient's measured eye anatomy.
    const effectFamily=PROFILES[options.effectFamily]?options.effectFamily:family,palette=PROFILES[effectFamily];
    const rainbowEyes=family==='fox'&&effectFamily==='deer',beamWidthScale=rainbowEyes?2.25:1,beamLengthScale=rainbowEyes?2.10:1;
    const irisFillRadiusScale=rainbowEyes?2.15:0,irisFillOpaqueFraction=.80;
    const profile=host&&{...host,length:host.length*beamLengthScale,tint:rainbowEyes?SPECTRUM[0]:palette.tint,core:rainbowEyes?0xfffbff:palette.core};
    const model=options.model,petRoot=options.petRoot||options.parent,head=model?.getObjectByName?.(family==='rabbit'?'head':'Head');
    if(!T?.BufferGeometry||!profile||!head||!petRoot?.getWorldPosition)return inactive(family,'no-eye-rig');
    let scene=options.scene;
    if(!scene){scene=petRoot;while(scene.parent)scene=scene.parent;}
    if(!scene?.add)return inactive(family,'no-world-scene');
    const software=!!options.software,camera=options.camera;
    model.updateWorldMatrix(true,true);head.updateWorldMatrix(true,false);
    const invHead=new T.Matrix4().copy(head.matrixWorld).invert();
    const anchors=[];
    for(let i=0;i<2;i++){
      const name=family==='deer'?(i?'EyelidR':'EyelidL'):(i?'EyelidR':'EyelidL_1');
      const eye=family==='rabbit'?null:model.getObjectByName(name);
      let local,node=name;
      if(eye)local=eye.getWorldPosition(new T.Vector3()).applyMatrix4(invHead);
      else if(family==='rabbit'){
        // The restored rabbit's eyes are painted into its fur texture. The
        // right eye also has an authored repair attached to the same head.
        const right=model.getObjectByName('rabbit-3-right-eye-v105');
        if(i===1&&right){local=right.getWorldPosition(new T.Vector3()).applyMatrix4(invHead);node=right.name;}
        else {local=i?new T.Vector3(.09893795,.122083996,.107169161):new T.Vector3(-.0281,.1169,.0955);node=i?'rabbit-texture-right':'rabbit-texture-left';}
      }
      if(!local)return inactive(family,'incomplete-eye-rig');
      // Their eyelid cover pivots sit below/outside the visible painted iris.
      // Surface raycasts of the real skinned heads supply the iris centres.
      if(family==='phoenix')local.fromArray(i?[.0270,.1372,.0617]:[-.02859292,.13183106,.04791242]);
      if(family==='tiger')local.fromArray(i?[.07259622,.13837859,-.03570005]:[-.02318693,.20583150,-.00633165]);
      // The fox/deer lids pivot at the outer corner, and the restored rabbit's
      // iris surface sits in front of its repair pivot. These are pupil-surface
      // intersections on the actual skinned heads, transformed into Head space.
      if(family==='fox')local.fromArray(i?[.12554628,.08336199,.01911403]:[.03128151,.13690759,.04241135]);
      if(family==='deer')local.fromArray(i?[-.10889038,.04658833,.08069090]:[.10535699,.04960723,.08412271]);
      if(family==='rabbit')local.fromArray(i?[.10001264,.12110589,.11105882]:[-.02768550,.11786129,.09737402]);
      anchors.push({eye:i?'right':'left',node,eyelid:eye,local,localNormal:new T.Vector3(...NORMALS[family][i]).normalize(),
        world:new T.Vector3(),normal:new T.Vector3(),direction:new T.Vector3(),radius:profile.radius,visibility:1,irisVisibility:1,closeWeight:0,
        history:Array.from({length:80},()=>({time:-Infinity,position:new T.Vector3(),normal:new T.Vector3(),radius:0})),
        historyIndex:0,historyCount:0});
    }

    const root=new T.Group();root.name='pet-eye-fx-v138-'+family;
    root.userData.petAscensionFX=true;root.userData.petEyeFX=138;
    // Core, coloured mantle and soft edge share one plume texture. Overlapping
    // wide transparent strips would expose Canvas's triangle-depth ordering.
    const ribbonsPerEye=1,motesPerEye=software?4:5,steps=rainbowEyes?16:10;
    const parts=[],ribbons=[],motes=[];let vertexCount=0;
    const indices=[];
    function part(kind,eye,vertexSize){const p={kind,eye,tile:parts.length,start:vertexCount,count:vertexSize,opacity:0};vertexCount+=vertexSize;parts.push(p);return p;}
    const glows=anchors.map((_,eye)=>{const p=part('glow',eye,3);p.centre=new T.Vector3();p.radius=0;indices.push(p.start,p.start+1,p.start+2);return p;});
    for(let eye=0;eye<2;eye++)for(let j=0;j<ribbonsPerEye;j++){
      const p=part('ribbon',eye,(steps+1)*2);p.strand=j;p.phase=j*2.31+eye*.87;
      p.texture='ribbon';
      p.life=rainbowEyes?.86:.62;p.points=Array.from({length:steps+1},()=>new T.Vector3());
      for(let k=0;k<steps;k++){const v=p.start+k*2;indices.push(v,v+1,v+2,v+1,v+3,v+2);}
      ribbons.push(p);
    }
    for(let eye=0;eye<2;eye++)for(let j=0;j<motesPerEye;j++){
      const p=part('mote',eye,3);p.phase=fract(j*.618+eye*.223+.17);p.life=.74+j*.08;
      p.cycle=NaN;p.age=0;p.cloud=j<2;p.texture=p.cloud?'cloud':'mote';
      p.birthWorld=new T.Vector3();p.birthNormal=new T.Vector3();p.world=new T.Vector3();p.birthRadius=0;
      indices.push(p.start,p.start+1,p.start+2);motes.push(p);
    }
    const tileSize=64,columns=4,atlasSize=2**Math.ceil(Math.log2(Math.max(columns*tileSize,Math.ceil(parts.length/columns)*tileSize)));
    const atlas=global.document?.createElement?.('canvas'),ctx=atlas?.getContext?.('2d');
    if(!ctx?.createImageData||!ctx?.drawImage)return inactive(family,'no-soft-texture-canvas');
    atlas.width=atlas.height=atlasSize;
    const sources={},spectralSources=[],spectrumSize=512,spectrumLookup=new Float32Array(spectrumSize*3);
    const rgb=hex=>[(hex>>16)&255,(hex>>8)&255,hex&255],tint=rgb(profile.tint),core=rgb(profile.core);
    if(rainbowEyes)for(let i=0;i<spectrumSize;i++){
      const at=i/spectrumSize*SPECTRUM.length,index=Math.floor(at),mix=at-index,p=rgb(SPECTRUM[index]),q=rgb(SPECTRUM[(index+1)%SPECTRUM.length]);
      for(let c=0;c<3;c++)spectrumLookup[i*3+c]=p[c]+(q[c]-p[c])*mix;
    }
    for(const kind of ['glow','ribbon','cloud','mote']){
      const source=global.document.createElement('canvas');source.width=source.height=tileSize;
      const sc=source.getContext('2d'),pixels=sc.createImageData(tileSize,tileSize);
      const phases=rainbowEyes?new Uint16Array(tileSize*tileSize):null,whites=rainbowEyes?new Float32Array(tileSize*tileSize):null;
      for(let y=0;y<tileSize;y++)for(let x=0;x<tileSize;x++){
        const at=(y*tileSize+x)*4,u=(x+.5)/tileSize,v=(y+.5)/tileSize;
        let alpha=0,mix=0;
        if(kind==='ribbon'){
          // The soft silhouette lives in the atlas instead of the strip's
          // vertices. Equal-width spans avoid affine-triangle wedges in the
          // Canvas renderer while still giving a broad belly and split tip.
          const silhouette=((rainbowEyes?.88:1.26)+(rainbowEyes?2.70:2.55)*Math.sin(Math.PI*Math.pow(v,.82)))*(1-.96*Math.pow(v,1.62))/3.15;
          const tongueOffset=.11*Math.sin(v*8.5)*Math.sin(Math.PI*v);
          const across=(u*2-1-tongueOffset)/Math.max(.018,silhouette),roll=.10*Math.sin(v*10.5)*Math.sin(Math.PI*v);
          const edge=1-smooth(.61,.99,Math.abs(across));
          const tail=1-smooth(.58,1,v),rootFade=.86+.14*smooth(0,.06,v);
          // Keep a saturated, substantial shoulder around the bright centre.
          // A narrow white stripe alone disappears against the pastel animals.
          alpha=Math.exp(-Math.pow(across-roll,2)*1.25)*edge*tail*rootFade;
          // Smooth transverse colour avoids a narrow white stripe breaking
          // into radial facets when the wide strip changes width in Canvas.
          const shoulder=1-smooth(.40,.91,Math.abs(across-roll));
          mix=.94*shoulder*(1-.67*v);
        }else{
          const px=(u*2-1)*SQRT3,py=v*3-1,r=Math.hypot(px,py);
          if(kind==='glow'){
            // A white-hot eye with a soft coloured shoulder, not a thin ring.
            const ring=Math.exp(-Math.pow((r-.53)/.31,2));
            const glint=Math.exp(-((px-.20)*(px-.20)+(py-.16)*(py-.16))/.025);
            const whiteCore=1-smooth(.31,.63,r);
            alpha=Math.max(whiteCore,.98*glint,(.88*ring+.08*Math.exp(-r*r*12))*(1-smooth(.76,.99,r)));
            mix=Math.max(whiteCore,.99*glint,.70*Math.exp(-Math.pow((r-.40)/.24,2)));
            if(rainbowEyes){
              // The black iris is painted into the original head texture.
              // An opaque fitted light core covers that pigment; only its
              // outer rim is feathered. A translucent glow cannot hide it.
              alpha=1-smooth(irisFillOpaqueFraction,.99,r);
              mix=.12+.88*(1-smooth(.06,.78,r));
            }
          }else if(kind==='cloud'){
            // Uneven overlapping lobes read as a soft rising puff rather than
            // a detached round spark, with plenty of colour at the perimeter.
            const lobe=.76+.24*Math.sin(px*7.1+py*5.4)*Math.sin(py*6.3-px*3.0);
            alpha=Math.exp(-r*r*2.2)*(1-smooth(.58,.99,r))*lobe;
            mix=.57*Math.exp(-r*r*4.3);
          }else{
            alpha=Math.exp(-r*r*5.2)*(1-smooth(.65,.98,r));mix=.94*Math.exp(-r*r*8.0);
          }
        }
        for(let c=0;c<3;c++)pixels.data[at+c]=Math.round(tint[c]+(core[c]-tint[c])*mix);
        pixels.data[at+3]=Math.round(clamp(alpha)*255);
        if(rainbowEyes){
          // Several hues coexist in each plume. Advect this field toward the
          // tip; do not replace the whole beam with a single cycling colour.
          const phase=kind==='ribbon'?.98*u+.80*v+.06*Math.sin(v*8.5):.64*u+.43*v;
          phases[at/4]=Math.floor(fract(phase)*spectrumSize);
          // Keep the rainbow visible through the shoulder and bright centre.
          whites[at/4]=kind==='ribbon'?.08+.25*mix:kind==='glow'?.48*mix:.40*mix;
        }
      }
      sc.putImageData(pixels,0,0);sources[kind]=source;
      if(rainbowEyes)spectralSources.push({context:sc,pixels,phases,whites});
    }
    const texture=new T.CanvasTexture(atlas);texture.colorSpace=T.SRGBColorSpace;texture.flipY=false;
    texture.generateMipmaps=false;texture.minFilter=texture.magFilter=T.LinearFilter;
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(vertexCount*3),3).setUsage(T.DynamicDrawUsage));
    geometry.setAttribute('uv',new T.BufferAttribute(new Float32Array(vertexCount*2),2));geometry.setIndex(indices);
    const material=new T.MeshBasicMaterial({map:texture,color:0xffffff,transparent:true,opacity:1,side:T.DoubleSide,
      depthWrite:false,depthTest:true,blending:T.NormalBlending,toneMapped:false,forceSinglePass:true});
    material.flatShading=false;material.userData.petFXBaseOpacity=1;
    const mesh=new T.Mesh(geometry,material);mesh.name='pet-eye-fx-v138-soft-plumes';
    mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=false;mesh.raycast=()=>{};
    mesh.userData.petAscensionFX=true;mesh.userData.petEyeFX=138;mesh.userData.fxPart='eye-flame';
    mesh.userData.softwareTexture=true;mesh.userData.softwareSmooth=true;root.add(mesh);scene.add(root);
    const painted=new Float64Array(parts.length).fill(-1);
    const uv=geometry.attributes.uv,position=geometry.attributes.position;
    function setUV(vertex,tile,u,v){
      const tx=tile%columns*tileSize,ty=Math.floor(tile/columns)*tileSize;
      uv.setXY(vertex,(tx+.5+u*(tileSize-1))/atlasSize,(ty+.5+v*(tileSize-1))/atlasSize);
    }
    for(const p of parts){
      if(p.kind==='ribbon')for(let k=0;k<=steps;k++){setUV(p.start+k*2,p.tile,0,k/steps);setUV(p.start+k*2+1,p.tile,1,k/steps);}
      else {setUV(p.start,p.tile,0,0);setUV(p.start+1,p.tile,1,0);setUV(p.start+2,p.tile,.5,1);}
    }
    const inverseWorld=new T.Matrix4(),cameraPosition=new T.Vector3(),cameraQuaternion=new T.Quaternion();
    const right=new T.Vector3(1,0,0),up=new T.Vector3(0,1,0),worldUp=new T.Vector3(0,1,0);
    const temp=new T.Vector3(),samplePosition=new T.Vector3(),sampleNormal=new T.Vector3(),side=new T.Vector3(),tangent=new T.Vector3();
    const eyeRight=new T.Vector3(),eyeUp=new T.Vector3(),glowCentre=new T.Vector3(),view=new T.Vector3(),scaleVector=new T.Vector3(),worldVertex=new T.Vector3();
    let clock=0,absoluteTime=null,stage=clamp(Math.round(finite(options.stage,4)),1,4),visible=options.visible!==false;
    let paused=false,reducedMotion=!!options.reducedMotion,resting=false,sleepBlend=0,closedEyes=false;
    let disposed=false,updates=0,active=false,rebase=false,initialized=false,intensity=1,visibilityGain=1;
    let spectrumFrame=-1,spectrumUpdates=0,spectrumDirty=false;

    function flowSpectrum(){
      // Reuse four small source buffers; no per-frame texture or canvas
      // allocation, shader-only path, extra draw batch or independent timer.
      const frame=Math.floor(clock*30+1e-7);
      if(!rainbowEyes||frame===spectrumFrame)return false;
      const shift=Math.floor(fract(frame/30*.18)*spectrumSize);
      for(const source of spectralSources){
        const {pixels,phases,whites}=source;
        for(let i=0;i<phases.length;i++){
          const at=i*4,index=((phases[i]-shift+spectrumSize)%spectrumSize)*3,white=whites[i];
          for(let c=0;c<3;c++){const value=spectrumLookup[index+c];pixels.data[at+c]=Math.round(value+(core[c]-value)*white);}
        }
        source.context.putImageData(pixels,0,0);
      }
      spectrumFrame=frame;spectrumUpdates++;return true;
    }

    function paint(p,opacity){
      opacity=Math.round(clamp(opacity)*1024)/1024;p.opacity=opacity;
      if(painted[p.tile]===opacity&&!spectrumDirty)return false;
      const x=p.tile%columns*tileSize,y=Math.floor(p.tile/columns)*tileSize;
      ctx.clearRect(x,y,tileSize,tileSize);ctx.globalAlpha=opacity;ctx.drawImage(sources[p.texture||p.kind],x,y);
      // A clean gutter prevents neighbouring soft trails from bleeding.
      ctx.clearRect(x,y,tileSize,1);ctx.clearRect(x,y+tileSize-1,tileSize,1);
      ctx.clearRect(x,y,1,tileSize);ctx.clearRect(x+tileSize-1,y,1,tileSize);
      painted[p.tile]=opacity;return true;
    }
    function sampleAnchors(){
      head.updateWorldMatrix(true,false);root.updateWorldMatrix(true,false);
      inverseWorld.copy(root.matrixWorld).invert();head.getWorldScale(scaleVector);
      const eyeScale=(Math.abs(scaleVector.x)+Math.abs(scaleVector.y)+Math.abs(scaleVector.z))/3;
      if(camera?.getWorldPosition){camera.updateWorldMatrix(true,false);camera.getWorldPosition(cameraPosition);camera.getWorldQuaternion(cameraQuaternion);
        right.set(1,0,0).applyQuaternion(cameraQuaternion);up.set(0,1,0).applyQuaternion(cameraQuaternion);
      }else cameraPosition.copy(head.getWorldPosition(temp)).add(new T.Vector3(0,1,3));
      for(const a of anchors){
        a.world.copy(a.local).applyMatrix4(head.matrixWorld);a.normal.copy(a.localNormal).transformDirection(head.matrixWorld);
        a.radius=profile.radius*eyeScale;a.world.addScaledVector(a.normal,a.radius*.09);
        view.copy(cameraPosition).sub(a.world).normalize();
        // Authored deer forage/ear-turn clips also close their eyelids. Read
        // that weight, but never inherit the enormous eyelid-cover scale.
        a.closeWeight=a.eyelid?clamp(family==='deer'?(a.eyelid.scale.x-.001)/.999:(a.eyelid.scale.x-1)/27.571):0;
        const facing=a.normal.dot(view),open=1-smooth(.06,.50,a.closeWeight);
        a.visibility=smooth(-.18,.35,facing)*open;
        // Keep the iris opaque while it faces the viewer. View-angle fading
        // on its bright centre would expose the painted pupil again.
        a.irisVisibility=smooth(-.12,-.025,facing)*open;
      }
      for(let i=0;i<2;i++){
        const a=anchors[i];
        // Flame leaves the outer eye corner, so a front-facing eye does not
        // shoot a foreshortened needle straight into the viewing camera.
        a.direction.copy(a.world).sub(anchors[1-i].world).normalize().multiplyScalar(.80)
          .addScaledVector(a.normal,.70).addScaledVector(worldUp,.08).normalize();
      }
    }
    function record(a,at){
      const h=a.history[a.historyIndex];h.time=at;h.position.copy(a.world);h.normal.copy(a.direction);h.radius=a.radius;
      a.historyIndex=(a.historyIndex+1)%a.history.length;a.historyCount=Math.min(a.history.length,a.historyCount+1);
    }
    function resetHistory(){
      for(const a of anchors){a.historyIndex=0;a.historyCount=0;record(a,clock-1.2);record(a,clock);}
      for(const m of motes)m.cycle=NaN;
    }
    function historyAt(a,at,outPosition,outNormal){
      if(at>=clock-1e-7){outPosition.copy(a.world);outNormal.copy(a.direction);return a.radius;}
      let newer=a.history[(a.historyIndex-1+a.history.length)%a.history.length];
      for(let j=1;j<a.historyCount;j++){
        const older=a.history[(a.historyIndex-1-j+a.history.length)%a.history.length];
        if(older.time<=at){
          const mix=clamp((at-older.time)/Math.max(1e-7,newer.time-older.time));
          outPosition.copy(older.position).lerp(newer.position,mix);outNormal.copy(older.normal).lerp(newer.normal,mix).normalize();
          return older.radius+(newer.radius-older.radius)*mix;
        }
        newer=older;
      }
      outPosition.copy(newer.position);outNormal.copy(newer.normal);return newer.radius;
    }
    function vertex(index,p){worldVertex.copy(p).applyMatrix4(inverseWorld);position.setXYZ(index,worldVertex.x,worldVertex.y,worldVertex.z);}
    function triangle(p,centre,radius,rx=right,ry=up){
      for(let k=0;k<3;k++){
        const x=k===0?-SQRT3:k===1?SQRT3:0,y=k===2?2:-1;
        temp.copy(centre).addScaledVector(rx,x*radius).addScaledVector(ry,y*radius);vertex(p.start+k,temp);
      }
    }
    function draw(){
      spectrumDirty=flowSpectrum();let changed=spectrumDirty;
      for(let i=0;i<2;i++){
        const a=anchors[i],p=glows[i];eyeRight.crossVectors(worldUp,a.normal).normalize();
        if(eyeRight.lengthSq()<.01)eyeRight.copy(right);eyeUp.crossVectors(a.normal,eyeRight).normalize();
        glowCentre.copy(a.world);
        if(rainbowEyes)glowCentre.addScaledVector(a.normal,a.radius*.13);
        if(software){
          // Canvas sorts whole cached skin slices instead of per-pixel depth.
          // Bias only the eye light toward the viewer; its projected pupil
          // centre and world-space emitter history remain exactly unchanged.
          view.copy(cameraPosition).sub(a.world).normalize();
          glowCentre.addScaledVector(view,a.radius);
        }
        // The fox's covered iris stays anatomical at every camera distance;
        // distant-view gain enlarges the emitted plume, never the eye itself.
        p.centre.copy(glowCentre);p.radius=a.radius*(rainbowEyes?irisFillRadiusScale:1.42*(1+.60*(visibilityGain-1)));
        triangle(p,glowCentre,p.radius,eyeRight,eyeUp);
        changed=paint(p,rainbowEyes?intensity*a.irisVisibility:intensity*a.visibility*(.96+.035*Math.sin(clock*2.2+i*1.7)))||changed;
      }
      for(const p of ribbons){
        const a=anchors[p.eye],flowPhase=p.eye*.87;
        for(let k=0;k<=steps;k++){
          const t=k/steps,age=t*p.life,radius=historyAt(a,clock-age,samplePosition,sampleNormal);
          side.crossVectors(worldUp,sampleNormal).normalize();if(side.lengthSq()<.01)side.copy(right);
          const breath=.92+.08*Math.sin(clock*1.85+flowPhase);
          const distance=profile.length*radius*.93*Math.pow(t,.86)*breath;
          const curl=(Math.sin(t*5.0-clock*2.0+flowPhase)-Math.sin(-clock*2.0+flowPhase))*(rainbowEyes?1.50:1.05)*t;
          p.points[k].copy(samplePosition).addScaledVector(sampleNormal,distance)
            .addScaledVector(worldUp,radius*(.52*t+(family==='phoenix'?2.65:3.7)*(rainbowEyes?1.35:1)*t*t))
            .addScaledVector(side,radius*curl);
          // Small shared world wind bends the tail; head yaw is never applied.
          p.points[k].x+=radius*.32*t*t*Math.sin(clock*.71+age*2.0);
          p.points[k].z+=radius*.26*t*t*Math.cos(clock*.53+age*2.2);
        }
        // A broad plume uses one stable view-facing cross section. Per-segment
        // Frenet sides flip when a moving eye briefly points along the camera,
        // folding the wide sheet into triangular slits near its root.
        tangent.copy(p.points[steps]).sub(p.points[0]).normalize();
        view.copy(cameraPosition).sub(p.points[0]).normalize();
        side.crossVectors(view,tangent).normalize();if(side.lengthSq()<.01)side.copy(right);
        for(let k=0;k<=steps;k++){
          const t=k/steps,point=p.points[k];
          const flicker=1+.10*Math.sin(clock*2.65+p.phase);
          // The mantle is about three times the former visible width; the
          // white centre, coloured body and feathered edge are one soft mask.
          const width=a.radius*3.15*(family==='phoenix'?.87:1)*beamWidthScale*flicker*visibilityGain;
          temp.copy(point).addScaledVector(side,-width);vertex(p.start+k*2,temp);
          temp.copy(point).addScaledVector(side,width);vertex(p.start+k*2+1,temp);
        }
        const pulse=.92+.08*Math.sin(clock*(1.85+p.strand*.13)+p.phase);
        changed=paint(p,intensity*a.visibility*pulse*.98)||changed;
      }
      for(const p of motes){
        const a=anchors[p.eye],phase=clock/p.life+p.phase,cycle=Math.floor(phase),age=fract(phase);p.age=age;
        if(cycle!==p.cycle){p.cycle=cycle;p.birthRadius=historyAt(a,clock-age*p.life,p.birthWorld,p.birthNormal);}
        const r=p.birthRadius;side.crossVectors(worldUp,p.birthNormal).normalize();
        p.world.copy(p.birthWorld).addScaledVector(p.birthNormal,r*(.8+profile.length*age*.87))
          .addScaledVector(worldUp,r*(.35+4.5*age*age))
          .addScaledVector(side,r*1.05*Math.sin(age*4.0+p.phase*TAU)*age);
        p.world.x+=r*.30*age*age*Math.sin(p.phase*TAU);p.world.z+=r*.24*age*age;
        const opacity=Math.pow(Math.sin(Math.PI*age),1.35)*intensity*a.visibility*(p.cloud?.53:.74);
        triangle(p,p.world,r*(p.cloud?1.18+1.12*age:.27+.16*age)*(rainbowEyes?1.50:1)*visibilityGain);changed=paint(p,opacity)||changed;
      }
      position.needsUpdate=true;if(changed)texture.needsUpdate=true;
    }
    function update(deltaOrState=0,input={}){
      if(disposed)return false;
      const state=deltaOrState&&typeof deltaOrState==='object'?deltaOrState:input;
      let delta=typeof deltaOrState==='number'?deltaOrState:finite(state.delta);
      if(Number.isFinite(state.time)){delta=absoluteTime===null?0:Math.max(0,state.time-absoluteTime);absoluteTime=state.time;}
      const wasRunning=visible&&stage===4&&!paused&&!reducedMotion;
      if(state.stage!==undefined)stage=clamp(Math.round(finite(state.stage,stage)),1,4);
      if(state.visible!==undefined)visible=!!state.visible;
      if(state.paused!==undefined)paused=!!state.paused;
      if(state.reducedMotion!==undefined)reducedMotion=!!state.reducedMotion;
      if(state.resting!==undefined)resting=!!state.resting;
      if(state.sleepBlend!==undefined)sleepBlend=clamp(finite(state.sleepBlend));
      else if(state.resting!==undefined)sleepBlend=resting?1:0;
      if(state.closedEyes!==undefined)closedEyes=!!state.closedEyes;
      visibilityGain=clamp(finite(state.visibilityGain,visibilityGain),1,1.85);
      const running=visible&&stage===4&&!paused&&!reducedMotion;
      if(!running||!wasRunning)rebase=true;
      if(rebase){delta=0;if(running)rebase=false;}
      if(!running)delta=0;
      delta=clamp(finite(delta),0,.25);clock+=delta;updates++;
      intensity=closedEyes?0:1-smooth(.06,.50,sleepBlend);
      active=visible&&stage===4&&intensity>.001;root.visible=active;
      if(!visible||stage!==4)return true;
      sampleAnchors();
      if(!initialized){resetHistory();initialized=true;}
      else if(delta>0)for(const a of anchors)record(a,clock);
      draw();return true;
    }
    function getStatus(){return {supported:true,version:138,family,effectFamily,software,active,disposed,stage,visible,paused,reducedMotion,
      time:clock,clock,updates,visibilityGain,resting,sleepBlend,closedEyes,intensity,anchorCount:2,worldSpace:true,independentHeading:true,
      particleCount:ribbons.length+motes.length,glowCount:2,ribbonCount:ribbons.length,moteCount:motes.length,
      activeParticles:active?ribbons.length+motes.length:0,drawCalls:disposed?0:1,geometryCount:disposed?0:1,
      materialCount:disposed?0:1,textureCount:disposed?0:1,triangleCount:indices.length/3,hasSoftTexture:true,
      colour:profile.tint,coreColour:profile.core,colourMode:rainbowEyes?'rainbow':'single',spectrumColors:rainbowEyes?7:1,
      spectrumPalette:rainbowEyes?SPECTRUM.slice():[profile.tint],beamWidthScale,beamLengthScale,spectrumPhase:rainbowEyes?fract(Math.max(0,spectrumFrame)/30*.18):0,
      pupilMode:rainbowEyes?'spectral-fill':'source',irisFillCount:rainbowEyes?2:0,irisFillRadiusScale,irisFillOpaqueFraction:rainbowEyes?irisFillOpaqueFraction:0,
      spectrumUpdates,styleRevision:rainbowEyes?156:138,qualityProfile:rainbowEyes?(software?'v156-rainbow-canvas':'v156-rainbow-webgl'):(software?'v138-canvas':'v138-webgl')};}
    function getDebugState(){return {...getStatus(),head:head.name,anchors:anchors.map(a=>({eye:a.eye,node:a.node,
      headLocal:a.local.toArray(),world:a.world.toArray(),normal:a.normal.toArray(),direction:a.direction.toArray(),radius:a.radius,visibility:a.visibility,irisVisibility:a.irisVisibility,closeWeight:a.closeWeight})),
      irisCovers:rainbowEyes?glows.map(p=>({eye:anchors[p.eye].eye,world:p.centre.toArray(),normal:anchors[p.eye].normal.toArray(),radius:p.radius,opaqueRadius:p.radius*irisFillOpaqueFraction,opacity:p.opacity})):[],
      ribbons:ribbons.map(p=>({eye:anchors[p.eye].eye,opacity:p.opacity,points:p.points.map(point=>point.toArray())})),
      motes:motes.map(p=>({eye:anchors[p.eye].eye,world:p.world.toArray(),birthWorld:p.birthWorld.toArray(),age:p.age,opacity:p.opacity}))};}
    function dispose(){
      if(disposed)return;disposed=true;active=false;root.visible=false;root.removeFromParent();root.clear();
      geometry.dispose();material.dispose();texture.dispose();atlas.width=atlas.height=1;
      for(const source of Object.values(sources))source.width=source.height=1;
      spectralSources.length=0;
      for(const a of anchors)a.historyCount=0;
    }
    update({time:0});
    return {supported:true,update,updateFromMotion:update,dispose,getStatus,getDebugState,
      getOwnedGeometries:()=>disposed?[]:[geometry],get worldLayer(){return root;}};
  }
  global.SpiritPetEyeFX=Object.freeze({version:138,rainbowRevision:156,create});
})(typeof window!=='undefined'?window:globalThis);
