/* v148: fine broken crests and softened airborne spray for the sea-dragon's ascended form. Three r160, presentation only.
 * The silhouette is made of water: a shallow blue field, expanding wave fronts,
 * breaking curled sheets and ballistic spray. No external textures or RAF.
 * Layering reference: Sheehan Ahmed, Realtime Rain VFX Breakdown (2023), and
 * Christian Ortiz, Stylized Components. Geometry and GLSL here are original.
 */
(function (global) {
  'use strict';
  const TAU=Math.PI*2;
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const finite=(n,fallback)=>Number.isFinite(Number(n))?Number(n):fallback;
  const fract=n=>n-Math.floor(n);
  const ease=p=>Math.sin(Math.PI*clamp(p,0,1))**2;
  const smooth=(a,b,n)=>{const p=clamp((n-a)/(b-a),0,1);return p*p*(3-2*p);};
  // These thin, double-sided water sheets do not need a separate back-face pass.
  const COMMON={transparent:true,depthWrite:false,depthTest:true,toneMapped:false,forceSinglePass:true};

  function create(options={}) {
    const T=options.THREE||global.THREE,parent=options.parent;
    if(!T?.Mesh||!parent?.add)return {supported:false,update(){return false;},dispose(){},getStatus(){return {supported:false,drawCalls:0,particleCount:0,geometryCount:0,materialCount:0};}};
    const software=!!options.software||!T.InstancedMesh;
    const nodes=[],geometries=new Set(),materials=new Set(),textures=new Set();
    const deep=new T.Color(0x0d698d),mid=new T.Color(0x1dabc7),bright=new T.Color(0x82e3ed),foam=new T.Color(0xf0fffa);
    let disposed=false,lastTime=0,updates=0,heightRatio=.8,strength=1,resting=false,reducedMotion=false,visibilityGain=1;
    let lastHeight=NaN,lastStrength=NaN,lastResting=null,lastReduced=null,lastVisibilityGain=NaN,lastFrame='';
    const wind=new T.Vector3(),right=new T.Vector3(1,0,0),up=new T.Vector3(0,1,0),inverse=new T.Matrix4(),cameraQ=new T.Quaternion();
    // Four original soft surfaces share one tiny atlas: thin water, ripples,
    // irregular foam and pin-sized spray. Transparency breaks hard polygon
    // borders in the exact same native Canvas and r160 material path.
    const atlas=global.document?.createElement?.('canvas'),context=atlas?.getContext?.('2d');let waterTexture=null;
    if(context?.createImageData){
      atlas.width=atlas.height=256;const frame=context.createImageData(256,256);
      for(let slot=0;slot<4;slot++)for(let y=0;y<128;y++)for(let x=0;x<128;x++){
        const u=(x+.5)/128,v=(y+.5)/128,w=u*2-1,h=v*2-1,o=(((slot>>1)*128+y)*256+(slot%2)*128+x)*4;
        const grain=.70+.18*Math.sin(u*31+v*8)+.12*Math.cos(u*57-v*15);let alpha=0;
        if(slot===0)alpha=(.30+.50*smooth(.12,.7,v))*smooth(0,.05,v)*(1-smooth(.84,1,v))*(.90+.10*grain);
        else if(slot===1)alpha=Math.pow(Math.max(0,1-Math.abs(h)),1.3)*(.61+.39*grain);
        else if(slot===2){const uneven=.52+.10*Math.sin(u*32)+.07*Math.cos(u*71);alpha=(1-smooth(uneven,uneven+.30,Math.abs(h)))*(.35+.65*grain);}
        else alpha=Math.exp(-(w*w*2.5+h*h*4.4))*Math.pow(Math.max(0,1-Math.hypot(w,h)),1.2);
        frame.data[o]=slot===2?242:239;frame.data[o+1]=255;frame.data[o+2]=slot===2?240:255;frame.data[o+3]=Math.round(clamp(alpha,0,1)*255);
      }
      context.putImageData(frame,0,0);waterTexture=new T.CanvasTexture(atlas);waterTexture.colorSpace=T.SRGBColorSpace;waterTexture.flipY=false;waterTexture.generateMipmaps=false;waterTexture.minFilter=waterTexture.magFilter=T.LinearFilter;textures.add(waterTexture);
    }
    function waterUV(geometry,index,slot,u,v){geometry.attributes.uv.setXY(index,((slot%2)*128+1+clamp(u,0,1)*126)/256,((slot>>1)*128+1+(1-clamp(v,0,1))*126)/256);}
    function textureMaterial(material,continuous=false){
      // The native Canvas renderer clips textured faces independently, so a
      // translucent continuous sheet would reveal a bright triangle grid.
      // Its smooth vertex-colour path keeps the water body seamless; narrow
      // foam/ripples and isolated spray keep the soft atlas in both renderers.
      if(waterTexture&&(!software||!continuous)){material.map=waterTexture;material.userData.softwareTexture=true;}return material;
    }
    function viewFrame(){
      if(!options.camera?.getWorldQuaternion)return '';
      parent.updateWorldMatrix(true,false);inverse.copy(parent.matrixWorld).invert();options.camera.updateWorldMatrix(true,false);options.camera.getWorldQuaternion(cameraQ);
      right.set(1,0,0).applyQuaternion(cameraQ).transformDirection(inverse);up.set(0,1,0).applyQuaternion(cameraQ).transformDirection(inverse);
      return [...right.toArray(),...up.toArray()].map(n=>n.toFixed(7)).join(',');
    }
    function sampleWind(t,x,y,z,out){
      if(typeof options.sampleWind==='function'){
        out.set(0,0,0);const value=options.sampleWind(t,x,y,z,out)||out;
        return out.set(clamp(finite(value.x,0),-.22,.22),clamp(finite(value.y,0),-.025,.025),clamp(finite(value.z,0),-.22,.22));
      }
      return out.set(.076+.018*Math.sin(t*.19+z*1.7),.006*Math.sin(t*.23+x*1.3),.035+.016*Math.cos(t*.17-x*1.5));
    }
    const g=geometry=>{geometries.add(geometry);return geometry;};
    function basic(hex,opacity,vertexColors=false) {
      const material=new T.MeshBasicMaterial({...COMMON,color:hex,opacity,vertexColors,side:T.DoubleSide,blending:T.NormalBlending});
      // Canvas' gradient path explicitly checks false; MeshBasicMaterial leaves
      // this unset by default even when the authored vertex colours are smooth.
      material.flatShading=false;
      material.userData.petFXBaseOpacity=opacity;materials.add(material);return material;
    }
    function mark(mesh,part,layer=0) {
      mesh.name='pet-fx-dragon-'+part;mesh.castShadow=false;mesh.receiveShadow=false;mesh.frustumCulled=false;
      mesh.userData.petAscensionFX=true;mesh.userData.fxPart=part;mesh.userData.softwareLayer=layer;mesh.userData.softwareSmooth=true;mesh.userData.softwareTexture=!!mesh.material.map;
      mesh.raycast=()=>{};nodes.push(mesh);parent.add(mesh);return mesh;
    }
    const mesh=(geometry,material,part,layer=0)=>mark(new T.Mesh(g(geometry),material),part,layer);
    function buffer(vertexCount,indices,colours=true) {
      const geometry=new T.BufferGeometry();
      geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(vertexCount*3),3).setUsage(T.DynamicDrawUsage));
      geometry.setAttribute('uv',new T.BufferAttribute(new Float32Array(vertexCount*2),2));
      if(colours)geometry.setAttribute('color',new T.BufferAttribute(new Float32Array(vertexCount*3),3));
      geometry.setIndex(indices);return geometry;
    }
    function putColour(attribute,index,a,b,t) {
      attribute.setXYZ(index,a.r+(b.r-a.r)*t,a.g+(b.g-a.g)*t,a.b+(b.b-a.b)*t);
    }

    // The normal-blended dark body survives the pale altar background. A
    // drifting caustic network and broken foam edge give the field actual depth.
    let pool;
    if(!software) {
      const material=new T.ShaderMaterial({...COMMON,side:T.DoubleSide,blending:T.NormalBlending,
        uniforms:{uTime:{value:0},uStrength:{value:1},uWind:{value:new T.Vector2()},uDeep:{value:deep},uMid:{value:mid},uBright:{value:bright},uFoam:{value:foam}},
        vertexShader:'varying vec2 vWater; void main(){vWater=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
        fragmentShader:`
          precision highp float;
          varying vec2 vWater;
          uniform float uTime,uStrength;
          uniform vec2 uWind;
          uniform vec3 uDeep,uMid,uBright,uFoam;
          float field(vec2 p){return sin(p.x*13.0+sin(p.y*9.0+uTime*.42))+sin(p.y*15.0-sin(p.x*8.0-uTime*.31));}
          void main(){
            float r=length(vWater),a=atan(vWater.y,vWater.x);
            float edge=.552+.014*sin(a*5.0+uTime*.65)+.009*sin(a*9.0-uTime*.47);
            float body=1.0-smoothstep(edge-.032,edge+.012,r);
            vec2 drift=vec2(sin(uTime*.17),cos(uTime*.13))*.018-uWind*(.45+.20*sin(uTime*.23));
            float f=field(vWater+drift);
            float trough=smoothstep(-1.55,.75,f);
            float caustic=(1.0-smoothstep(.045,.19,abs(f)))*.48;
            vec3 colour=mix(uDeep,uMid,.22+.55*trough);
            colour=mix(colour,uBright,caustic);
            float broken=.40+.60*smoothstep(-.1,.7,sin(a*15.0-uTime*1.4)+.4*sin(a*31.0+uTime));
            float rim=(1.0-smoothstep(.004,.021,abs(r-(edge-.018))))*broken;
            colour=mix(colour,uFoam,rim*.78);
            float innerFade=.55+.45*smoothstep(.13,.48,r);
            gl_FragColor=vec4(colour,body*(.43+caustic*.15+rim*.2)*innerFade*uStrength);
            #include <colorspace_fragment>
          }`});
      material.userData.petFXBaseOpacity=.56;materials.add(material);
      pool=mesh(new T.PlaneGeometry(1.2,1.2).rotateX(-Math.PI/2),material,'water-field',-.24);
    }else{
      const segments=40,indices=[];
      for(let j=0;j<segments;j++)indices.push(0,j+1,(j+1)%segments+1);
      const geometry=buffer(segments+1,indices),position=geometry.attributes.position,colours=geometry.attributes.color;
      position.setXYZ(0,0,0,0);putColour(colours,0,deep,mid,.18);
      for(let j=0;j<segments;j++){
        const a=j/segments*TAU,r=.548+.012*Math.sin(a*5)+.008*Math.cos(a*9);
        position.setXYZ(j+1,Math.cos(a)*r,0,Math.sin(a)*r);putColour(colours,j+1,mid,bright,.36);
      }
      geometry.computeVertexNormals();pool=mesh(geometry,basic(0xffffff,.47,true),'water-field',-.24);
    }
    pool.position.y=.019;

    // Broad wave fronts, not tubular hoops. The blue trough precedes a white
    // crest, and each front spreads nearly threefold before dissolving.
    const rippleSegments=software?32:56,ripples=[];
    for(let k=0;k<3;k++){
      const indices=[];
      for(let i=0;i<rippleSegments;i++)for(let row=0;row<2;row++){
        const a=i*3+row,b=((i+1)%rippleSegments)*3+row;indices.push(a,b,a+1,b,b+1,a+1);
      }
      const geometry=buffer(rippleSegments*3,indices),colours=geometry.attributes.color;
      for(let i=0;i<rippleSegments;i++){
        putColour(colours,i*3,deep,mid,.13);putColour(colours,i*3+1,bright,foam,.62);putColour(colours,i*3+2,mid,bright,.30);
        for(let row=0;row<3;row++)waterUV(geometry,i*3+row,1,i/rippleSegments,row/2);
      }
      ripples.push(mesh(geometry,textureMaterial(basic(0xffffff,.84,true)),'water-ripple-'+k,-.2));
    }

    // Two open breaking waves. The cross section rises, rolls over and descends
    // at the lip; ends taper into the shallow field instead of closing a bracelet.
    const longitudinal=software?24:38,cross=software?7:9,waveCount=2,waveIndices=[],waveBaseIndices=[];
    for(let w=0;w<waveCount;w++)for(let i=0;i<longitudinal;i++)for(let j=0;j<cross-1;j++){
      const a=w*(longitudinal+1)*cross+i*cross+j,b=a+cross;
      (j===0?waveBaseIndices:waveIndices).push(a,b,a+1,b,b+1,a+1);
    }
    const waveGeometry=buffer(waveCount*(longitudinal+1)*cross,waveIndices);
    for(let w=0;w<waveCount;w++)for(let i=0;i<=longitudinal;i++)for(let j=0;j<cross;j++){
      const v=j/(cross-1),index=(w*(longitudinal+1)+i)*cross+j;
      waterUV(waveGeometry,index,0,i/longitudinal,v);
      if(v<.5)putColour(waveGeometry.attributes.color,index,deep,mid,.15+v*1.5);
      else if(v<=.75)putColour(waveGeometry.attributes.color,index,mid,foam,.28+(v-.5)*2.2);
      else putColour(waveGeometry.attributes.color,index,mid,bright,.7);
    }
    const waveBaseGeometry=new T.BufferGeometry();
    waveBaseGeometry.setAttribute('position',waveGeometry.attributes.position);
    waveBaseGeometry.setAttribute('color',waveGeometry.attributes.color);
    waveBaseGeometry.setAttribute('uv',waveGeometry.attributes.uv);
    waveBaseGeometry.setIndex(waveBaseIndices);
    mesh(waveBaseGeometry,textureMaterial(basic(0xffffff,.28,true),true),'transparent-water-feet');
    const waves=mesh(waveGeometry,textureMaterial(basic(0xffffff,software?.76:.82,true),true),'curling-water-sheets');

    // A broad broken cream-white band sits on the *top* of the roll. The old
    // sparse flecks sat past the crest, where the wave hid them in Canvas.
    // Round foamy clumps share this draw and travel with the breaking ridge.
    const foamSegments=software?18:26,foamPieces=foamSegments*waveCount,foamIndices=[];
    for(let i=0;i<foamPieces;i++){
      const b=i*6;foamIndices.push(b,b+1,b+2,b+1,b+3,b+2,b+2,b+3,b+4,b+3,b+5,b+4);
    }
    const foamBandVertices=foamPieces*6;
    const clumpCount=software?7:11,clumpGeometry=new T.SphereGeometry(1,software?5:7,3);
    const clumpSource=new Float32Array(clumpGeometry.attributes.position.array),clumpVertices=clumpGeometry.attributes.position.count;
    for(let i=0;i<clumpCount;i++)for(const vertex of clumpGeometry.index.array)foamIndices.push(foamBandVertices+i*clumpVertices+vertex);
    clumpGeometry.dispose();
    const foamGeometry=buffer(foamBandVertices+clumpCount*clumpVertices,foamIndices,false);
    for(let i=0;i<foamPieces;i++)for(let j=0;j<6;j++)waterUV(foamGeometry,i*6+j,2,j%2,Math.floor(j/2)/2);
    for(let i=0;i<clumpCount;i++)for(let j=0;j<clumpVertices;j++)waterUV(foamGeometry,foamBandVertices+i*clumpVertices+j,2,clumpSource[j*3]*.5+.5,clumpSource[j*3+2]*.5+.5);
    const crests=mesh(foamGeometry,textureMaterial(basic(0xecfff1,.92)),'breaking-foam');

    const dropCount=software?7:14,dropGeometry=g(new T.LatheGeometry([
      new T.Vector2(0,-.5),new T.Vector2(.26,-.25),new T.Vector2(.23,.06),new T.Vector2(.07,.38),new T.Vector2(0,.62)
    ],software?7:9));
    const dropColors=new Float32Array(dropGeometry.attributes.position.count*3);
    for(let i=0;i<dropGeometry.attributes.position.count;i++){
      const light=.12+.80*smooth(-.35,.6,dropGeometry.attributes.position.getY(i));
      dropColors[i*3]=mid.r+(foam.r-mid.r)*light;dropColors[i*3+1]=mid.g+(foam.g-mid.g)*light;dropColors[i*3+2]=mid.b+(foam.b-mid.b)*light;
    }
    dropGeometry.setAttribute('color',new T.BufferAttribute(dropColors,3));
    const dropMaterial=basic(0xffffff,.94,true),dropMeshes=[];
    let dropBatch=null,dropAlpha=null;
    if(software){for(let i=0;i<dropCount;i++){const material=i?dropMaterial.clone():dropMaterial;material.flatShading=false;materials.add(material);dropMeshes.push(mark(new T.Mesh(dropGeometry,material),'water-spray'));}}
    else{
      dropAlpha=new T.InstancedBufferAttribute(new Float32Array(dropCount).fill(1),1).setUsage(T.DynamicDrawUsage);dropGeometry.setAttribute('petFXAlpha',dropAlpha);
      dropMaterial.userData.petFXLifeAlpha=true;dropMaterial.customProgramCacheKey=()=> 'spirit-pet-life-alpha-v128';
      dropMaterial.onBeforeCompile=shader=>{
        shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float petFXAlpha;\nvarying float vPetFXAlpha;').replace('#include <begin_vertex>','#include <begin_vertex>\nvPetFXAlpha=petFXAlpha;');
        shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying float vPetFXAlpha;').replace('#include <alphatest_fragment>','diffuseColor.a *= clamp(vPetFXAlpha,0.0,1.0);\n#include <alphatest_fragment>');
      };
      dropBatch=mark(new T.InstancedMesh(dropGeometry,dropMaterial,dropCount),'water-spray');dropBatch.instanceMatrix.setUsage(T.DynamicDrawUsage);
    }
    const fineCount=software?8:12,fineIndices=[];for(let i=0;i<fineCount;i++){const at=i*4;fineIndices.push(at,at+1,at+2,at+1,at+3,at+2);}
    const fineGeometry=buffer(fineCount*4,fineIndices,false);for(let i=0;i<fineCount;i++)for(let j=0;j<4;j++)waterUV(fineGeometry,i*4+j,3,j%2,j<2?0:1);
    const fineSpray=mesh(fineGeometry,textureMaterial(basic(0xd7ffff,.53)),'fine-water-spray');
    const fineSeeds=Array.from({length:fineCount},(_,i)=>({seed:fract(i*.61803398875+.38),phase:fract(i*.382+.16),rate:.95+fract(i*.713)*.30,w:i%waveCount,u:.13+.74*fract(i*.381966011+.19),liftScale:.40}));
    const dummy=new T.Object3D();
    const point=new T.Vector3(),crestPoint=new T.Vector3(),launch=new T.Vector3(),velocity=new T.Vector3(),dropAxis=new T.Vector3(0,1,0);
    const spraySeeds=Array.from({length:dropCount},(_,i)=>{
      const seed=fract(i*.61803398875+.17);return{seed,phase:i/dropCount,rate:.62+seed*.12,w:i%waveCount,u:.16+.67*fract(i*.381966011+.31)};
    });
    function wavePoint(w,u,v,t,h,out) {
      const taper=Math.pow(Math.max(0,Math.sin(Math.PI*u)),.7);
      // Wave fronts keep their world-facing shore. Only the crest flexes in a
      // low-frequency current; the entire water effect never orbits the pet.
      const angle=w*Math.PI+.44+u*(w?1.50:1.88)+.018*Math.sin(t*.23+w*1.4)*taper;
      const pulse=(w?.79:1)*(.38+.62*ease(fract(t*(.14+w*.017)+w*.43+.21)))*(.92+.08*Math.sin(t*.85+w*2.6));
      const crest=.78+.14*Math.sin(u*TAU*2.2+t*.7+w*1.5)+.08*Math.sin(u*TAU*3.4-t*.58+w);
      // A low sweeping body, then a curled crest that folds back inward.
      const curl=v*Math.PI*1.38;
      const radius=.395+.032*Math.sin(u*Math.PI)+taper*(.035*v+.075*Math.sin(curl))+.010*Math.sin(u*TAU*2-t*.8+w);
      const height=.026+taper*h*.153*pulse*crest*(1-Math.cos(curl));
      out.set(Math.cos(angle)*radius,height,Math.sin(angle)*radius);
      sampleWind(t,out.x,out.y,out.z,wind);
      out.x+=wind.x*taper*v*.28;out.z+=wind.z*taper*v*.28;
      return out;
    }
    function sprayPoint(seed,life,t,h,out){
      const age=life/seed.rate,birth=t-age;
      wavePoint(seed.w,seed.u,.72,birth,h,launch);
      const angle=Math.atan2(launch.z,launch.x),dx=Math.cos(angle),dz=Math.sin(angle);
      const spread=.05+.045*seed.seed,lift=h*(.12+.08*seed.seed)*(seed.liftScale||1),floor=.028;
      sampleWind(birth+age*.5,launch.x,launch.y,launch.z,wind);
      out.set(launch.x+dx*spread*life+wind.x*age*.34,
        launch.y*(1-life)+floor*life+4*lift*life*(1-life)+wind.y*age*.34,
        launch.z+dz*spread*life+wind.z*age*.34);
      velocity.set(dx*spread*seed.rate+wind.x*.34,(floor-launch.y+4*lift*(1-2*life))*seed.rate+wind.y*.34,dz*spread*seed.rate+wind.z*.34);
      return out;
    }
    function update(input={}) {
      if(disposed)return false;
      resting=input.resting===undefined?resting:!!input.resting;
      reducedMotion=input.reducedMotion===undefined?reducedMotion:!!input.reducedMotion;
      const time=reducedMotion?1.37:Math.max(0,finite(input.time,lastTime)),frame=viewFrame();
      heightRatio=clamp(finite(input.heightRatio,heightRatio),.22,1.6);
      strength=clamp(finite(input.strength,resting?.28:1),0,1);
      visibilityGain=clamp(finite(input.visibilityGain,visibilityGain),1,1.85);
      if(updates&&time===lastTime&&heightRatio===lastHeight&&strength===lastStrength&&resting===lastResting&&reducedMotion===lastReduced&&visibilityGain===lastVisibilityGain&&frame===lastFrame)return false;
      const h=heightRatio*(resting?.64:1),visibilityAlpha=1+.12*(visibilityGain-1);
      for(const material of materials)material.opacity=clamp((material.userData.petFXBaseOpacity||1)*strength*visibilityAlpha,0,1);
      sampleWind(time,0,.019,0,wind);
      if(pool.material.uniforms){pool.material.uniforms.uTime.value=time;pool.material.uniforms.uStrength.value=strength;pool.material.uniforms.uWind.value.set(wind.x,wind.z);}
      else{
        const colours=pool.geometry.attributes.color,positions=pool.geometry.attributes.position;
        putColour(colours,0,deep,mid,.18+.035*Math.sin(time*.47));
        for(let j=1;j<colours.count;j++){
          const angle=Math.atan2(positions.getZ(j),positions.getX(j));
          putColour(colours,j,mid,bright,.30+.11*Math.sin(angle*5-time*.7)+.07*Math.cos(angle*9+time*.43));
        }
        colours.needsUpdate=true;
      }

      for(let k=0;k<ripples.length;k++){
        const item=ripples[k],p=fract(time*(.29+k*.013)+k/3),r=.14+p*.435,width=(.011+.008*(1-p))*visibilityGain,position=item.geometry.attributes.position;
        sampleWind(time,0,.028+k*.001,0,wind);const driftX=wind.x*p*.28,driftZ=wind.z*p*.28;
        for(let i=0;i<rippleSegments;i++){
          const angle=i/rippleSegments*TAU;
          const distortion=.009*Math.sin(angle*5+time*.9+k)+.004*Math.cos(angle*11-time*.5);
          const uneven=.64+.36*Math.sin(angle*7+k*2+time*.4)**2;
          for(let row=0;row<3;row++){
            const radius=r+distortion+(row-1)*width*uneven;
            position.setXYZ(i*3+row,Math.cos(angle)*radius+driftX,.028+k*.001+(row===1?.006:0),Math.sin(angle)*radius+driftZ);
          }
        }
        position.needsUpdate=true;item.geometry.computeVertexNormals();item.material.opacity=clamp(.88*ease(p)*strength*visibilityAlpha,0,1);
      }
      const wp=waveGeometry.attributes.position;
      for(let w=0;w<waveCount;w++)for(let i=0;i<=longitudinal;i++)for(let j=0;j<cross;j++){
        wavePoint(w,i/longitudinal,j/(cross-1),time,h,point);
        wp.setXYZ((w*(longitudinal+1)+i)*cross+j,point.x,point.y,point.z);
      }
      wp.needsUpdate=true;
      // Normals are used by the software renderer's smooth gradient path.
      waveGeometry.computeVertexNormals();
      waveBaseGeometry.computeVertexNormals();
      const fp=foamGeometry.attributes.position;
      for(let i=0;i<foamPieces;i++){
        const w=Math.floor(i/foamSegments),segment=i%foamSegments;
        const gap=.004+.008*(.5+.5*Math.sin(segment*2.31+w));
        const u0=.045+segment/foamSegments*.91,u1=.045+(segment+1)/foamSegments*.91-gap;
        const lower=.664+.022*Math.sin(segment*1.7+time*.9),upper=.816+.023*Math.sin(segment*2.1-time*.7);
        for(let corner=0;corner<6;corner++){
          const left=corner%2===0,row=Math.floor(corner/2),v=row===0?lower:row===1?.74:upper;
          const u=left?u0:Math.max(u0+.001,u1);
          wavePoint(w,u,v,time,h,point);
          // Thicken only the foam cross-section around its authored ridge.
          // The wave crest, spray origins and world current retain their path.
          if(visibilityGain>1){wavePoint(w,u,.74,time,h,crestPoint);point.sub(crestPoint).multiplyScalar(1+.72*(visibilityGain-1)).add(crestPoint);}
          fp.setXYZ(i*6+corner,point.x,point.y+.005,point.z);
        }
      }
      for(let i=0;i<clumpCount;i++){
        const w=i%waveCount,seed=fract(i*.61803398875+.21),u=.18+.61*(.5+.5*Math.sin(i*2.4+time*.10));
        wavePoint(w,u,.72,time,h,point);
        const radius=(.005+.004*seed)*visibilityGain,base=foamBandVertices+i*clumpVertices;
        for(let j=0;j<clumpVertices;j++)fp.setXYZ(base+j,point.x+clumpSource[j*3]*radius,point.y+.006+clumpSource[j*3+1]*radius*.75,point.z+clumpSource[j*3+2]*radius);
      }
      fp.needsUpdate=true;
      for(let i=0;i<dropCount;i++){
        const seed=spraySeeds[i],p=fract(time*seed.rate+seed.phase),fade=smooth(0,.28,p)*(1-smooth(.65,1,p));
        const object=software?dropMeshes[i]:dummy;
        sprayPoint(seed,p,time,h,object.position);
        const width=(.031+.017*seed.seed)*(.75+.25*fade)*visibilityGain;
        object.scale.set(width,width*(1.02+Math.abs(1-2*p)*.75),width);
        object.quaternion.setFromUnitVectors(dropAxis,velocity.normalize());
        if(software){object.material.opacity=clamp(object.material.userData.petFXBaseOpacity*strength*fade*visibilityAlpha,0,1);object.userData.petFXAlpha=fade;}
        else{dropAlpha.setX(i,fade);object.updateMatrix();dropBatch.setMatrixAt(i,object.matrix);}
      }
      if(dropBatch){dropBatch.instanceMatrix.needsUpdate=true;dropAlpha.needsUpdate=true;}
      const finePosition=fineGeometry.attributes.position;
      for(let i=0;i<fineCount;i++){
        const seed=fineSeeds[i],p=fract(time*seed.rate+seed.phase),envelope=smooth(0,.16,p)*(1-smooth(.48,1,p));sprayPoint(seed,p,time,h,point);
        const size=(.009+.008*seed.seed)*Math.sqrt(envelope)*(1+.18*p)*visibilityGain;
        for(let j=0;j<4;j++){const u=(j%2?1:-1)*size,v=(j<2?-1:1)*size*(.65+.30*seed.seed);finePosition.setXYZ(i*4+j,point.x+right.x*u+up.x*v,point.y+right.y*u+up.y*v,point.z+right.z*u+up.z*v);}
      }
      finePosition.needsUpdate=true;
      lastTime=time;lastHeight=heightRatio;lastStrength=strength;lastResting=resting;lastReduced=reducedMotion;lastVisibilityGain=visibilityGain;lastFrame=frame;updates++;return true;
    }
    function dispose(){
      if(disposed)return;disposed=true;
      for(const node of nodes){node.removeFromParent();if(node.isInstancedMesh)node.dispose?.();}
      geometries.forEach(geometry=>geometry.dispose());materials.forEach(material=>material.dispose());textures.forEach(texture=>texture.dispose());if(atlas)atlas.width=atlas.height=1;
    }
    function getStatus(){
      let triangles=0;
      for(const node of nodes)triangles+=(node.geometry.index?node.geometry.index.count/3:node.geometry.attributes.position.count/3)*(node.isInstancedMesh?node.count:1);
      return {supported:true,version:148,style:'fine-translucent-breaking-crests-foam-and-layered-ballistic-spray',windSpace:'normalized-world-aligned',software,drawCalls:nodes.length,particleCount:waveCount+3+dropCount+clumpCount+fineCount,geometryCount:geometries.size,materialCount:materials.size,triangles,sprayCount:dropCount,fineSprayCount:fineCount,textureCount:textures.size,hasSoftAtlas:!!waterTexture,waveRows:cross,waveSegments:longitudinal,foamPieces,sprayLifetimes:spraySeeds.map(seed=>1/seed.rate),time:lastTime,strength,resting,reducedMotion,visibilityGain,updates,disposed};
    }
    update({time:0,heightRatio:.8,strength:1});
    return {supported:true,update,dispose,getStatus};
  }
  global.SpiritPetWaterFX=Object.freeze({create,version:148});
})(typeof window!=='undefined'?window:globalThis);
