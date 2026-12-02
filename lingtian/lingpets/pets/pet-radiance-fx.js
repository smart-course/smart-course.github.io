/* v138 · legible inner light, wind-shaped outward motes and fading trails.
 * Presentation only. A single surface owns the core, heads and short tails.
 * Canvas uses a tiny, instance-owned procedural atlas for the same soft alpha;
 * no source image, pet material, animation or gameplay state is changed. */
(function(global){
  'use strict';
  const TAU=Math.PI*2,SQRT3=Math.sqrt(3),min=Math.min,max=Math.max,sin=Math.sin,cos=Math.cos,pow=Math.pow;
  const clamp=(n,a=0,b=1)=>max(a,min(b,n));
  const finite=(n,f=0)=>Number.isFinite(Number(n))?Number(n):f;
  const fract=n=>n-Math.floor(n);
  const smooth=(a,b,n)=>{const p=clamp((n-a)/(b-a));return p*p*(3-2*p);};
  const ALIASES=Object.freeze({cloudfox:'fox',moonhare:'phoenix',sproutdeer:'qilin'});
  const PROFILES=Object.freeze({
    fox:Object.freeze({gpu:22,cpu:10,tint:0x38b891,core:0xf0ffe2,rate:.085,rise:.25,phase:.4}),
    dragon:Object.freeze({gpu:24,cpu:11,tint:0x3ba8d0,core:0xeafff5,rate:.081,rise:.23,phase:1.8}),
    phoenix:Object.freeze({gpu:24,cpu:11,tint:0xe69743,core:0xfff3c7,rate:.095,rise:.36,phase:3.2}),
    qilin:Object.freeze({gpu:22,cpu:9,tint:0xc69538,core:0xffefd0,rate:.074,rise:.10,phase:4.7}),
    tiger:Object.freeze({gpu:24,cpu:10,tint:0x9c7ad0,core:0xf6efff,rate:.087,rise:.17,phase:2.6}),
    deer:Object.freeze({gpu:24,cpu:11,tint:0xc59b40,core:0xfff4d2,rate:.078,rise:.04,phase:5.5}),
    rabbit:Object.freeze({gpu:26,cpu:12,tint:0xd9c5a0,core:0xfff7e8,rate:.071,rise:.02,phase:6.3,moteScale:.64,coreGain:.70})
  });
  const VERTEX='attribute vec2 flowUV;attribute float flowAlpha;attribute float flowKind;varying vec2 vFlowUV;varying float vFlowAlpha;varying float vFlowKind;void main(){vFlowUV=flowUV;vFlowAlpha=flowAlpha;vFlowKind=flowKind;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}';
  const FRAGMENT=`uniform vec3 uTint;uniform vec3 uCore;varying vec2 vFlowUV;varying float vFlowAlpha;varying float vFlowKind;
    void main(){
      float d=dot(vFlowUV,vFlowUV),core=step(1.5,vFlowKind),trail=step(.5,vFlowKind)*(1.0-core);
      float disc=exp(-d*3.0)*(1.0-smoothstep(.56,1.0,d));
      float across=exp(-vFlowUV.x*vFlowUV.x*3.6)*(1.0-smoothstep(.62,1.0,abs(vFlowUV.x)));
      float along=pow(1.0-clamp(vFlowUV.y,0.0,1.0),1.35);
      float soft=mix(disc,across*along,trail);
      vec3 colour=mix(uTint,uCore,exp(-d*5.2)*mix(.96,.58,core));
      gl_FragColor=vec4(colour,soft*vFlowAlpha);
      #include <colorspace_fragment>
    }`;

  function create(options={}){
    const T=options.THREE||global.THREE,requested=String(options.family||'fox');
    const family=Object.prototype.hasOwnProperty.call(ALIASES,requested)?ALIASES[requested]:requested;
    const profile=Object.prototype.hasOwnProperty.call(PROFILES,family)?PROFILES[family]:null;
    if(!T?.BufferGeometry||!options.parent?.add||!profile)return {supported:false,update(){return false;},dispose(){},getStatus(){return {supported:false,family,active:false,disposed:false,particleCount:0,flowParticleCount:0,flowOpacityRange:[0,0],drawCalls:0,geometryCount:0,materialCount:0};}};
    const software=!!options.software,count=software?profile.cpu:profile.gpu;
    const root=new T.Group();root.name='pet-radiance-'+family;root.userData.petAscensionFX=true;options.parent.add(root);
    const tailSteps=5,perParticle=3+(tailSteps+1)*2,coreStart=count*perParticle,vertexCount=coreStart+3;
    const geometry=new T.BufferGeometry(),indices=[];
    geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(vertexCount*3),3).setUsage(T.DynamicDrawUsage));
    geometry.setAttribute('uv',new T.BufferAttribute(new Float32Array(vertexCount*2),2));
    geometry.setAttribute('flowUV',new T.BufferAttribute(new Float32Array(vertexCount*2),2));
    geometry.setAttribute('flowAlpha',new T.BufferAttribute(new Float32Array(vertexCount),1).setUsage(T.DynamicDrawUsage));
    geometry.setAttribute('flowKind',new T.BufferAttribute(new Float32Array(vertexCount),1));
    for(let i=0;i<count;i++){
      const base=i*perParticle;indices.push(base,base+1,base+2);
      for(let j=0;j<tailSteps;j++){const n=base+3+j*2;indices.push(n,n+1,n+2,n+1,n+3,n+2);}
    }
    indices.push(coreStart,coreStart+1,coreStart+2);geometry.setIndex(indices);
    const alpha=new Float32Array(count),radii=new Float32Array(count),lives=new Float32Array(count),sizes=new Float32Array(count),trailLengths=new Float32Array(count);
    const seeds=Array.from({length:count},(_,i)=>{
      const a=fract(i*.61803398875+.119),b=fract(i*.754877666+.431),c=fract(i*.569840291+.277);
      return {phase:a,angle:i/count*TAU+profile.phase*.29+.12*sin(i*4.37),rate:profile.rate*(.76+.50*b),start:.095+.065*b,travel:.48+.13*c,birth:.20+.40*c,rise:profile.rise+(b-.5)*.15,curl:(b-.5)*.60,radius:.030+.028*pow(a,1.3),trail:.17+.065*c,drift:.70+.20*b};
    });
    const tint=new T.Color(profile.tint),core=new T.Color(profile.core);
    // Two independent alpha cells per particle plus one core. The current
    // Canvas maximum is 12 (25 cells); sizing remains safe if that cap changes.
    const tileSize=48,columns=5,atlasSize=max(256,2**Math.ceil(Math.log2(Math.ceil((count*2+1)/columns)*tileSize)));
    const painted=new Float64Array(count*2+1).fill(-1);
    let atlas=null,atlasContext=null,sprite=null,tailSprite=null,texture=null;
    function makeAtlas(){
      const canvas=global.document?.createElement?.('canvas'),ctx=canvas?.getContext?.('2d');
      const source=global.document?.createElement?.('canvas'),sourceContext=source?.getContext?.('2d');
      if(!ctx?.drawImage||!sourceContext?.createRadialGradient)return;
      canvas.width=canvas.height=atlasSize;source.width=source.height=tileSize;
      const rgb=hex=>[(hex>>16)&255,(hex>>8)&255,hex&255],a=rgb(profile.tint),b=rgb(profile.core);
      const colour=(p,opacity)=>`rgba(${a.map((n,i)=>Math.round(n+(b[i]-n)*p)).join(',')},${opacity})`;
      // An inscribed soft disc fills one triangle, so Canvas's padded triangle
      // clips have no shared diagonal across a translucent glow.
      sourceContext.setTransform(tileSize/(2*SQRT3),0,0,tileSize/3,tileSize/2,tileSize/3);
      const gradient=sourceContext.createRadialGradient(0,0,0,0,0,.96);
      gradient.addColorStop(0,colour(.96,1));gradient.addColorStop(.20,colour(.78,.88));
      gradient.addColorStop(.48,colour(.30,.48));gradient.addColorStop(.76,colour(.05,.10));gradient.addColorStop(1,colour(0,0));
      sourceContext.fillStyle=gradient;sourceContext.fillRect(-SQRT3,-1,2*SQRT3,3);
      const trail=global.document.createElement('canvas');trail.width=trail.height=tileSize;
      const trailContext=trail.getContext('2d'),pixels=trailContext.createImageData(tileSize,tileSize);
      // Bake the same cross-section and age fade as the GLSL trail, instead of
      // stretching a round head sprite across a hard, constant-opacity ribbon.
      for(let y=0;y<tileSize;y++)for(let x=0;x<tileSize;x++){
        const u=(x+.5)/(tileSize-1)*2*SQRT3-SQRT3,v=(y+.5)/(tileSize-1)*3-1,index=(y*tileSize+x)*4;
        const soft=v>=0&&v<=1?Math.exp(-u*u*3.6)*(1-smooth(.62,1,Math.abs(u)))*pow(1-v,1.35):0;
        const mix=.96*Math.exp(-(u*u+v*v)*5.2);
        for(let c=0;c<3;c++)pixels.data[index+c]=Math.round(a[c]+(b[c]-a[c])*mix);
        pixels.data[index+3]=Math.round(soft*255);
      }
      trailContext.putImageData(pixels,0,0);tailSprite=trail;
      atlas=canvas;atlasContext=ctx;sprite=source;texture=new T.CanvasTexture(atlas);texture.colorSpace=T.SRGBColorSpace;
      texture.flipY=false;texture.generateMipmaps=false;texture.minFilter=T.LinearFilter;texture.magFilter=T.LinearFilter;
    }
    if(software)makeAtlas();
    const material=software?new T.MeshBasicMaterial({map:texture,color:texture?0xffffff:profile.tint,transparent:true,opacity:1,side:T.DoubleSide,depthWrite:false,depthTest:true,blending:T.NormalBlending,toneMapped:false,forceSinglePass:true}):new T.ShaderMaterial({uniforms:{uTint:{value:tint},uCore:{value:core}},vertexShader:VERTEX,fragmentShader:FRAGMENT,transparent:true,depthWrite:false,depthTest:true,side:T.DoubleSide,blending:T.NormalBlending,toneMapped:false,forceSinglePass:true});
    material.userData.petFXBaseOpacity=1;
    const mesh=new T.Mesh(geometry,material);mesh.name='pet-fx-'+family+'-garden-flow-motes';
    mesh.castShadow=mesh.receiveShadow=false;mesh.frustumCulled=false;mesh.raycast=()=>{};
    mesh.userData.petAscensionFX=true;mesh.userData.fxPart='garden-flow-motes';mesh.userData.softwareTexture=!!texture;
    mesh.userData.radianceLayout={count,perParticle,headVertices:3,tailSteps,coreStart,tileSize,atlasSize,columns,atlasTiles:count*2+1};root.add(mesh);
    const right=new T.Vector3(1,0,0),up=new T.Vector3(0,1,0),normal=new T.Vector3(0,0,1),tailSide=new T.Vector3();
    const facing=new T.Quaternion(),lastFacing=new T.Quaternion(),inverseWorld=new T.Matrix4(),lastLinear=new Float64Array(9).fill(NaN),linearIndices=[0,1,2,4,5,6,8,9,10];
    const head=new T.Vector3(),tail=new T.Vector3(),end=new T.Vector3(),wind=new T.Vector3();
    let disposed=false,updates=0,time=0,h=.8,strength=1,visibilityGain=1,lastVisibilityGain=NaN,resting=false,reducedMotion=false,coreOpacity=0,lastTime=NaN,lastHeight=NaN,lastStrength=NaN,lastResting=null,lastReduced=null,hasFacing=false;
    const facesCamera=!!options.camera?.getWorldQuaternion;
    function sampleWind(t,x,y,z,out){
      if(typeof options.sampleWind==='function'){
        out.set(0,0,0);const value=options.sampleWind(t,x,y,z,out)||out;
        return out.set(clamp(finite(value.x),-.22,.22),clamp(finite(value.y),-.025,.025),clamp(finite(value.z),-.22,.22));
      }
      return out.set(.076+.018*sin(t*.19+z*1.7),.006*sin(t*.23+x*1.3),.035+.016*cos(t*.17-x*1.5));
    }
    function point(life,seed,t,out){
      // Radius grows along every life. Only the short angular curl bends it;
      // there is no global orbital angle and no fixed distant starting ring.
      const progress=smooth(0,1,life),r=seed.start+seed.travel*progress;
      const angle=seed.angle+seed.curl*progress+.035*sin(t*.24+seed.phase*TAU)*progress;
      out.set(cos(angle)*r,.035+h*(seed.birth+seed.rise*progress),sin(angle)*r);
      // The host removes pet yaw from this normalized frame. Sampling here
      // preserves a shared wind direction while parent translation/scale never
      // resimulates a paused particle or makes the stream spin with the pet.
      sampleWind(t-life/seed.rate*.5,out.x,out.y,out.z,wind);
      return out.addScaledVector(wind,progress*seed.drift);
    }
    function vertex(index,x,y,z,u,v,opacity,kind,tile){
      geometry.attributes.position.setXYZ(index,x,y,z);geometry.attributes.flowUV.setXY(index,u,v);
      geometry.attributes.flowAlpha.setX(index,opacity);geometry.attributes.flowKind.setX(index,kind);
      const tx=tile%columns*tileSize,ty=Math.floor(tile/columns)*tileSize;
      // Half-texel inset keeps neighbouring alpha cells from bleeding together.
      geometry.attributes.uv.setXY(index,(tx+.5+(u+SQRT3)/(2*SQRT3)*(tileSize-1))/atlasSize,(ty+.5+(v+1)/3*(tileSize-1))/atlasSize);
    }
    function glowTriangle(base,centre,rx,ry,opacity,kind,tile){
      for(let k=0;k<3;k++){
        const u=k===0?-SQRT3:k===1?SQRT3:0,v=k===2?2:-1;
        vertex(base+k,centre.x+right.x*u*rx+up.x*v*ry,centre.y+right.y*u*rx+up.y*v*ry,centre.z+right.z*u*rx+up.z*v*ry,u,v,opacity,kind,tile);
      }
    }
    function paint(tile,opacity,trail=false){
      if(!atlasContext||Math.abs(painted[tile]-opacity)<1/65535)return false;
      const x=tile%columns*tileSize,y=Math.floor(tile/columns)*tileSize;
      atlasContext.clearRect(x,y,tileSize,tileSize);atlasContext.globalAlpha=clamp(opacity);atlasContext.drawImage(trail?tailSprite:sprite,x,y);painted[tile]=opacity;return true;
    }
    function draw(){
      let textureDirty=false;
      for(let i=0;i<count;i++){
        const seed=seeds[i],life=fract(time*seed.rate+seed.phase),envelope=smooth(0,.27,life)*(1-smooth(.67,1,life));
        const base=i*perParticle,opacity=.98*envelope*strength,radius=seed.radius*(.72+.28*smooth(0,.4,life))*visibilityGain*(profile.moteScale||1);
        point(life,seed,time,head);alpha[i]=opacity;radii[i]=Math.hypot(head.x,head.z);lives[i]=life;
        sizes[i]=radius;
        glowTriangle(base,head,radius,radius,opacity,0,i*2);
        const oldest=max(0,life-seed.trail);point(oldest,seed,time-(life-oldest)/seed.rate,end);trailLengths[i]=head.distanceTo(end);
        tailSide.copy(head).sub(end).cross(normal);if(tailSide.lengthSq()<1e-9)tailSide.copy(right);else tailSide.normalize();
        for(let j=0;j<=tailSteps;j++){
          const u=j/tailSteps,age=max(0,life-u*seed.trail),width=radius*.85*pow(1-u,1.15);
          point(age,seed,time-(life-age)/seed.rate,tail);
          for(let side=0;side<2;side++){
            const sign=side?1:-1;
            vertex(base+3+j*2+side,tail.x+tailSide.x*width*sign,tail.y+tailSide.y*width*sign,tail.z+tailSide.z*width*sign,sign,u,opacity*.88,1,i*2+1);
          }
        }
        textureDirty=paint(i*2,opacity)||textureDirty;textureDirty=paint(i*2+1,opacity*.88,true)||textureDirty;
      }
      // Broad, low-opacity light sits around the torso. Independent low waves
      // avoid one conspicuous pulse shared by every mote and every species.
      coreOpacity=(.135+.013*sin(time*.19+profile.phase)+.010*sin(time*.31+profile.phase*1.7))*strength*(profile.coreGain||1);
      head.set(0,.035+h*.43,0);glowTriangle(coreStart,head,.32,max(.23,h*.44),coreOpacity,2,count*2);
      textureDirty=paint(count*2,coreOpacity)||textureDirty;
      geometry.attributes.position.needsUpdate=true;geometry.attributes.flowAlpha.needsUpdate=true;
      if(textureDirty)texture.needsUpdate=true;
      mesh.visible=strength>0;lastTime=time;lastHeight=h;lastStrength=strength;lastResting=resting;lastReduced=reducedMotion;lastVisibilityGain=visibilityGain;
      lastFacing.copy(facing);hasFacing=true;updates++;
    }
    function update(input={}){
      if(disposed)return false;
      resting=input.resting===undefined?resting:!!input.resting;reducedMotion=input.reducedMotion===undefined?reducedMotion:!!input.reducedMotion;
      time=reducedMotion?1.37:max(0,finite(input.time,time));h=clamp(finite(input.heightRatio,h),.22,1.6);
      strength=clamp(finite(input.strength,resting?.28:1));
      visibilityGain=clamp(finite(input.visibilityGain,visibilityGain),1,1.85);
      let changed=false;
      if(facesCamera){
        root.updateWorldMatrix(true,false);options.camera.updateWorldMatrix?.(true,false);
        options.camera.getWorldQuaternion(facing);
        changed=!hasFacing||1-Math.abs(lastFacing.dot(facing))>1e-10;
        for(let i=0;i<linearIndices.length;i++){const value=root.matrixWorld.elements[linearIndices[i]];if(Math.abs(value-lastLinear[i])>1e-10||!Number.isFinite(lastLinear[i]))changed=true;lastLinear[i]=value;}
        inverseWorld.copy(root.matrixWorld).invert();
        // Transform the camera plane through the full inverse linear mapping.
        // This also stays planar beneath a non-uniformly scaled ancestor.
        right.set(1,0,0).applyQuaternion(facing).transformDirection(inverseWorld);
        up.set(0,1,0).applyQuaternion(facing).transformDirection(inverseWorld);normal.crossVectors(right,up).normalize();
      }
      if(time===lastTime&&h===lastHeight&&strength===lastStrength&&resting===lastResting&&reducedMotion===lastReduced&&visibilityGain===lastVisibilityGain&&!changed)return false;
      draw();return true;
    }
    function getStatus(){return {supported:true,version:138,family,software,active:!disposed&&strength>0,disposed,particleCount:count,flowParticleCount:count,flowOpacityRange:[min(...alpha),max(...alpha)],flowOpacities:Array.from(alpha),flowRadiusRange:[min(...radii),max(...radii)],flowLifeRange:[min(...lives),max(...lives)],flowSizeRange:[min(...sizes),max(...sizes)],flowLifetimeRange:[min(...seeds.map(s=>1/s.rate)),max(...seeds.map(s=>1/s.rate))],flowTrailRange:[min(...trailLengths),max(...trailLengths)],windSpace:'normalized-world-aligned',coreOpacity,drawCalls:1,geometryCount:1,materialCount:1,textureCount:texture?1:0,triangleCount:indices.length/3,hasSoftTexture:!!texture,atlasCapacity:columns*Math.floor(atlasSize/tileSize),time,heightRatio:h,strength,resting,reducedMotion,visibilityGain,updates};}
    function dispose(){
      if(disposed)return;disposed=true;root.removeFromParent();root.clear();geometry.dispose();material.dispose();texture?.dispose();
      if(atlas){atlas.width=atlas.height=1;sprite.width=sprite.height=1;tailSprite.width=tailSprite.height=1;}atlasContext=null;sprite=null;tailSprite=null;atlas=null;
    }
    update({time:0});return {supported:true,update,getStatus,dispose};
  }
  global.SpiritPetRadianceFX=Object.freeze({create,profiles:PROFILES,version:138});
})(typeof window!=='undefined'?window:globalThis);
