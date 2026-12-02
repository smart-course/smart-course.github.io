/* v128 wind-shaped fire with independent soft flame lifetimes, Three r160.
 * Flame silhouettes, upward advection and dissolution follow the elemental VFX
 * principles described by Riot Art Education / Gabriel Aguiar's fire breakdowns.
 * Canvas owns one small procedural soft-alpha atlas; no external image, light,
 * render target, global animation loop or game-state mutation is required.
 */
(function (global) {
  'use strict';
  const TAU=Math.PI*2;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const finite=(v,f)=>Number.isFinite(Number(v))?Number(v):f;
  const fract=v=>v-Math.floor(v);
  const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
  const CROWN_PEAKS=[.15,.42,.70,.34,1,.38,.64,.39,.14];
  const VERTEX=`
    attribute float flameSeed;
    attribute float flameAlpha;
    varying vec2 vFlameUV;
    varying float vSeed;
    varying float vFlameAlpha;
    void main(){
      vFlameUV=uv;vSeed=flameSeed;vFlameAlpha=flameAlpha;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
    }
  `;
  const NOISE=`
    float hash21(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
    float noise21(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hash21(i),hash21(i+vec2(1.0,0.0)),f.x),mix(hash21(i+vec2(0.0,1.0)),hash21(i+vec2(1.0,1.0)),f.x),f.y);}
  `;
  const FRAGMENT=`
    uniform float uTime;
    uniform float uStrength;
    uniform float uFox;
    uniform vec3 uOuter;
    uniform vec3 uMiddle;
    uniform vec3 uCore;
    varying vec2 vFlameUV;
    varying float vSeed;
    varying float vFlameAlpha;
    ${NOISE}
    void main(){
      vec2 q=vFlameUV;
      float flow=uTime*mix(.76,.51,uFox);
      float n=noise21(vec2(q.x*3.8+vSeed*23.0,q.y*5.2-flow));
      float fine=noise21(vec2(q.x*7.0-vSeed*9.0,q.y*10.0-flow*1.6));
      float centre=abs(q.x*2.0-1.0);
      float flicker=(n-.5)*.14+(fine-.5)*.045;
      float rim=1.0-smoothstep(.52+flicker,1.0,centre);
      float dissolve=1.0-smoothstep(.72,1.0,q.y+(n-.5)*.12+(fine-.5)*.04);
      float rootFade=smoothstep(0.0,.08,q.y);
      float body=(1.0-centre)*(.92-q.y*.43)+(n-.5)*.14;
      vec3 c=mix(uOuter,uMiddle,smoothstep(.05,.36,body));
      float x=q.x*2.0-1.0;
      float forkCores=max(exp(-pow((x+.52)/.14,2.0)),max(exp(-pow(x/.16,2.0)),exp(-pow((x-.50)/.13,2.0))));
      float core=mix(forkCores*.76,exp(-pow(x/.30,2.0))*.94,uFox);
      c=mix(c,uCore,core*(1.0-smoothstep(.17,.73,q.y)));
      // A low-opacity darker silhouette survives a bright meadow; only the
      // narrow internal core is near-white. No additive wash-out.
      float a=rim*dissolve*rootFade*uStrength*(.80+.16*core)*vFlameAlpha;
      gl_FragColor=vec4(c,a);
      #include <colorspace_fragment>
    }
  `;
  const GROUND_VERTEX=`varying vec2 vGroundUV;void main(){vGroundUV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`;
  const GROUND_FRAGMENT=`
    uniform float uTime;
    uniform float uStrength;
    varying vec2 vGroundUV;
    ${NOISE}
    void main(){
      vec2 q=(vGroundUV-.5)*2.0;float d=length(q);
      float n=noise21(q*3.4+vec2(uTime*.17,-uTime*.12));
      float edge=1.0-smoothstep(.57,.97,d+.045*(n-.5));
      float hollow=smoothstep(.12,.43,d);
      float lobes=.45+.55*noise21(q*6.0+vec2(-uTime*.19,uTime*.15));
      gl_FragColor=vec4(mix(vec3(.60,.055,.008),vec3(1.0,.32,.015),n),edge*hollow*lobes*.26*uStrength);
      #include <colorspace_fragment>
    }
  `;

  function create(options={}){
    const T=options.THREE||global.THREE,parent=options.parent,fox=options.family==='fox';
    const family=fox?'fox':'phoenix',software=!!options.software;
    if(!T?.BufferGeometry||!parent?.add){return{update(){return false;},dispose(){},getStatus(){return{supported:false,drawCalls:0,particleCount:0,geometryCount:0,materialCount:0,disposed:false};}};}
    const meshes=[],geometries=new Set(),materials=new Set(),textures=new Set();
    const palette=fox?[0x086a64,0x35d6ad,0xf4ffe0]:[0x9d200d,0xff8526,0xfff8cd];
    const colors=palette.map(c=>new T.Color(c));
    let disposed=false,lastTime=NaN,lastHeight=NaN,lastStrength=NaN,lastResting=null,updates=0;
    let time=0,height=.8,strength=1,resting=false;
    const logicalFlames=fox?4:(software?8:12),planesPerFlame=fox?4:1;
    const detachedFlames=fox?2:(software?4:6),attachedPlanes=logicalFlames*planesPerFlame;
    const flameCount=attachedPlanes+detachedFlames;
    const rows=fox?(software?8:10):(software?7:8),columns=fox?7:9;
    const emberCount=fox?(software?7:12):(software?11:18);
    const atlasWidth=256,atlasHeight=512,flameTileCount=logicalFlames+detachedFlames,emberRow=Math.ceil(flameTileCount/4)*128;
    const flameCells=Array.from({length:flameTileCount},(_,i)=>({x:i%4*64,y:Math.floor(i/4)*128,w:64,h:128}));
    const emberCells=Array.from({length:emberCount},(_,i)=>({x:i%8*32,y:emberRow+Math.floor(i/8)*32,w:32,h:32}));
    const flameCell=flameCells[0],emberCell=emberCells[0],groundCell={x:192,y:448,w:64,h:64};
    const flameSource={x:0,y:0,w:128,h:160},emberSource={x:0,y:160,w:64,h:64},groundSource={x:64,y:160,w:64,h:64};
    const paintedAlpha=new Float64Array(flameTileCount+emberCount+1).fill(-1);
    let atlas=null,atlasContext=null,sourceAtlas=null,softTexture=null;
    const tempColor=new T.Color();
    const toByte=value=>Math.round(clamp(value<=.0031308?value*12.92:1.055*Math.pow(value,1/2.4)-.055,0,1)*255);
    function fireColour(u,v,pulse=0){
      const body=(1-Math.abs(u))*(.95-v*.47)+pulse;
      tempColor.copy(colors[0]).lerp(colors[1],smooth(.05,.38,body));
      const forks=Math.max(Math.exp(-Math.pow((u+.52)/.14,2)),Math.exp(-Math.pow(u/.16,2)),Math.exp(-Math.pow((u-.50)/.13,2)));
      const core=fox?Math.exp(-Math.pow(u/.30,2))*.94:forks*.76;
      return tempColor.lerp(colors[2],core*(1-smooth(.17,.73,v)));
    }
    function makeSoftAtlas(){
      const canvas=global.document?.createElement?.('canvas'),ctx=canvas?.getContext?.('2d');
      const source=global.document?.createElement?.('canvas'),base=source?.getContext?.('2d');
      if(!ctx?.drawImage||!base?.createImageData||!base?.putImageData)return;
      canvas.width=atlasWidth;canvas.height=atlasHeight;source.width=128;source.height=256;
      const pixels=base.createImageData(128,256),data=pixels.data;
      for(const cell of [flameSource,emberSource,groundSource])for(let y=0;y<cell.h;y++)for(let x=0;x<cell.w;x++){
        const u=x/(cell.w-1)*2-1,v=1-y/(cell.h-1);let alpha;
        if(cell===flameSource){
          fireColour(u,v);
          alpha=(1-smooth(.48,1,Math.abs(u)))*smooth(0,.08,v)*(1-smooth(.72,1,v))*(fox?.82+.14*(1-Math.abs(u)):.78+.13*(1-Math.abs(u)));
        }else{
          const ny=v*2-1,d=u*u+ny*ny;
          alpha=Math.exp(-d*(cell===emberSource?2.5:1.8))*(1-smooth(.48,.98,d));
          tempColor.copy(colors[1]).lerp(colors[2],cell===emberSource?Math.exp(-d*5)*.88:0);
        }
        const k=((cell.y+y)*128+cell.x+x)*4;
        data[k]=toByte(tempColor.r);data[k+1]=toByte(tempColor.g);data[k+2]=toByte(tempColor.b);data[k+3]=Math.round(alpha*255);
      }
      base.putImageData(pixels,0,0);sourceAtlas=source;atlas=canvas;atlasContext=ctx;softTexture=new T.CanvasTexture(canvas);
      softTexture.colorSpace=T.SRGBColorSpace;softTexture.flipY=false;softTexture.generateMipmaps=false;
      softTexture.minFilter=T.LinearFilter;softTexture.magFilter=T.LinearFilter;textures.add(softTexture);
    }
    if(software)makeSoftAtlas();
    function paintCell(index,cell,source,opacity){
      if(!atlasContext||Math.abs(paintedAlpha[index]-opacity)<1/65535)return false;
      atlasContext.clearRect(cell.x,cell.y,cell.w,cell.h);atlasContext.globalAlpha=opacity;
      atlasContext.drawImage(sourceAtlas,source.x,source.y,source.w,source.h,cell.x,cell.y,cell.w,cell.h);
      // Keep a genuinely empty texel gutter after filtering the source down.
      // Adjacent lifetime tiles must never bleed into each other's soft edges.
      atlasContext.clearRect(cell.x,cell.y,cell.w,1);atlasContext.clearRect(cell.x,cell.y+cell.h-1,cell.w,1);
      atlasContext.clearRect(cell.x,cell.y,1,cell.h);atlasContext.clearRect(cell.x+cell.w-1,cell.y,1,cell.h);
      paintedAlpha[index]=opacity;return true;
    }
    const atlasU=(cell,u)=>(cell.x+.5+u*(cell.w-1))/atlasWidth;
    const atlasV=(cell,v)=>(cell.y+.5+(1-v)*(cell.h-1))/atlasHeight;
    const rootWind={x:0,y:0,z:0},tipWind={x:0,y:0,z:0};let windSamples=0;
    function windAt(t,x,y,z,out){
      out.x=out.y=out.z=0;
      if(typeof options.sampleWind==='function'){
        const result=options.sampleWind(t,x,y,z,out)||out;
        out.x=clamp(finite(result.x,0),-.22,.22);out.y=clamp(finite(result.y,0),-.025,.025);out.z=clamp(finite(result.z,0),-.22,.22);
      }else{
        out.x=.074+.026*Math.sin(t*.21+z*.65)+.012*Math.sin(t*.43+y*.8);
        out.z=.035+.022*Math.cos(t*.17+x*.7);out.y=.007*Math.sin(t*.29+x+z);
      }
      windSamples++;return out;
    }
    const ownGeometry=g=>{geometries.add(g);return g;};
    function material(m){
      m.transparent=true;m.depthWrite=false;m.depthTest=true;m.toneMapped=false;m.side=T.DoubleSide;m.blending=T.NormalBlending;m.forceSinglePass=true;
      // The project's Canvas renderer deliberately requires this explicit false
      // before using normals + softwareSmooth to interpolate vertex colours.
      // MeshBasicMaterial does not define flatShading itself.
      m.flatShading=false;
      materials.add(m);return m;
    }
    function mesh(kind,g,m,layer=0){
      const node=new T.Mesh(g,m);node.name='pet-fx-'+family+'-'+kind;
      node.castShadow=false;node.receiveShadow=false;node.frustumCulled=false;
      node.userData.petAscensionFX=true;node.userData.fxPart=kind;node.userData.softwareLayer=layer;node.userData.softwareSmooth=true;
      node.userData.softwareTexture=!!(software&&m.map);
      node.raycast=()=>{};parent.add(node);meshes.push(node);return node;
    }
    const flameGeometry=ownGeometry(new T.BufferGeometry());
    const flamePositions=new Float32Array(flameCount*rows*columns*3);
    const flameNormals=new Float32Array(flamePositions.length),flameColors=new Float32Array(flamePositions.length);
    const flameUV=new Float32Array(flameCount*rows*columns*2),seeds=new Float32Array(flameCount*rows*columns),flameAlphas=new Float32Array(seeds.length),indices=[];
    for(let f=0;f<flameCount;f++){
      const seed=fract((f<attachedPlanes?Math.floor(f/planesPerFlame):f-attachedPlanes+9)*.61803398875+.213);
      const cell=flameCells[f<attachedPlanes?Math.floor(f/planesPerFlame):logicalFlames+f-attachedPlanes];
      for(let row=0;row<rows;row++)for(let col=0;col<columns;col++){
        const idx=f*rows*columns+row*columns+col;
        const u=col/(columns-1),v=row/(rows-1);
        flameUV[idx*2]=softTexture?atlasU(cell,u):u;flameUV[idx*2+1]=softTexture?atlasV(cell,v):v;seeds[idx]=seed;
        if(row<rows-1&&col<columns-1)indices.push(idx,idx+1,idx+columns,idx+1,idx+columns+1,idx+columns);
      }
    }
    flameGeometry.setAttribute('position',new T.BufferAttribute(flamePositions,3).setUsage(T.DynamicDrawUsage));
    flameGeometry.setAttribute('normal',new T.BufferAttribute(flameNormals,3));
    flameGeometry.setAttribute('color',new T.BufferAttribute(flameColors,3).setUsage(T.DynamicDrawUsage));
    flameGeometry.setAttribute('uv',new T.BufferAttribute(flameUV,2));
    flameGeometry.setAttribute('flameSeed',new T.BufferAttribute(seeds,1));flameGeometry.setIndex(indices);
    flameGeometry.setAttribute('flameAlpha',new T.BufferAttribute(flameAlphas,1).setUsage(T.DynamicDrawUsage));
    const flameMaterial=material(software?new T.MeshBasicMaterial({map:softTexture,color:0xffffff,vertexColors:!softTexture,opacity:.93}):new T.ShaderMaterial({
      uniforms:{uTime:{value:0},uStrength:{value:1},uFox:{value:fox?1:0},uOuter:{value:colors[0]},uMiddle:{value:colors[1]},uCore:{value:colors[2]}},
      vertexShader:VERTEX,fragmentShader:FRAGMENT
    }));
    const flameMesh=mesh(fox?'fox-spirit-fire':'living-flame',flameGeometry,flameMaterial);
    flameMesh.userData.flameLayout={rows,columns,logicalFlames,planesPerFlame,attachedPlanes,detachedFlames,flameCount,flameCell,emberCell,groundCell,flameCells,emberCells,atlasWidth,atlasHeight};

    const emberGeometry=ownGeometry(new T.BufferGeometry()),emberPositions=new Float32Array(emberCount*6*3),emberColors=new Float32Array(emberPositions.length),emberIndices=[];
    const octaVertices=[[0,1,0],[1,0,0],[0,0,1],[-1,0,0],[0,0,-1],[0,-1,0]];
    const octaFaces=[0,1,2,0,2,3,0,3,4,0,4,1,5,2,1,5,3,2,5,4,3,5,1,4];
    for(let i=0;i<emberCount;i++)for(const j of octaFaces)emberIndices.push(i*6+j);
    emberGeometry.setAttribute('position',new T.BufferAttribute(emberPositions,3).setUsage(T.DynamicDrawUsage));
    emberGeometry.setAttribute('color',new T.BufferAttribute(emberColors,3));emberGeometry.setIndex(emberIndices);
    const emberAlphas=new T.BufferAttribute(new Float32Array(emberCount*6),1).setUsage(T.DynamicDrawUsage);emberGeometry.setAttribute('petFXAlpha',emberAlphas);
    if(softTexture){
      const uv=new Float32Array(emberCount*6*2);
      for(let i=0;i<emberCount;i++)for(let j=0;j<6;j++){const vertex=octaVertices[j],k=(i*6+j)*2;uv[k]=atlasU(emberCells[i],(vertex[0]+1)*.5);uv[k+1]=atlasV(emberCells[i],(vertex[1]+1)*.5);}
      emberGeometry.setAttribute('uv',new T.BufferAttribute(uv,2));
    }
    const emberMaterial=material(new T.MeshBasicMaterial({map:softTexture,color:0xffffff,vertexColors:!softTexture,opacity:.94}));
    if(!software){
      emberMaterial.userData.petFXLifeAlpha=true;emberMaterial.customProgramCacheKey=()=> 'spirit-pet-life-alpha-v128';
      emberMaterial.onBeforeCompile=shader=>{
        shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float petFXAlpha;\nvarying float vPetFXAlpha;').replace('#include <begin_vertex>','#include <begin_vertex>\nvPetFXAlpha=petFXAlpha;');
        shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying float vPetFXAlpha;').replace('#include <alphatest_fragment>','diffuseColor.a *= clamp(vPetFXAlpha,0.0,1.0);\n#include <alphatest_fragment>');
      };
    }
    mesh(fox?'fox-spirit-sparks':'rising-embers',emberGeometry,emberMaterial);

    let ground=null,groundMaterial=null;
    if(!fox){
      if(!software){
        groundMaterial=material(new T.ShaderMaterial({uniforms:{uTime:{value:0},uStrength:{value:1}},vertexShader:GROUND_VERTEX,fragmentShader:GROUND_FRAGMENT}));
        ground=mesh('ember-ground-light',ownGeometry(new T.PlaneGeometry(1.24,1.24).rotateX(-Math.PI/2)),groundMaterial,-.2);ground.position.y=.013;
      }else{
        // A few wide, faint lobes instead of a rigid ring in Canvas mode.
        const g=ownGeometry(new T.CircleGeometry(1,16).rotateX(-Math.PI/2));
        if(softTexture)for(let i=0;i<g.attributes.uv.count;i++)g.attributes.uv.setXY(i,atlasU(groundCell,g.attributes.uv.getX(i)),atlasV(groundCell,g.attributes.uv.getY(i)));
        groundMaterial=material(new T.MeshBasicMaterial({map:softTexture,color:softTexture?0xffffff:0xf07127,opacity:.13}));
        for(let i=0;i<3;i++){const a=i/3*TAU+.2,node=mesh('ember-ground-light',g,groundMaterial,-.2);node.position.set(Math.cos(a)*.28,.013,Math.sin(a)*.28);node.scale.set(.31,1,.22);}
      }
    }
    function update(input={}){
      if(disposed)return false;
      time=input.reducedMotion?1.37:finite(input.time,time);
      height=clamp(finite(input.heightRatio,height),.22,1.6);strength=clamp(finite(input.strength,strength),0,1);resting=!!input.resting;
      if(time===lastTime&&height===lastHeight&&strength===lastStrength&&resting===lastResting)return false;
      const t=time,heightScale=resting?.74:1;windSamples=0;let textureDirty=false;
      for(let f=0;f<flameCount;f++){
        const detached=f>=attachedPlanes,logical=detached?f-attachedPlanes:Math.floor(f/planesPerFlame);
        const seed=fract((logical+(detached?9:0))*.61803398875+.213);
        const rate=(fox?.21:.28)+seed*.065,life=detached?fract(t*rate+seed):0;
        const lifeShape=detached?Math.pow(Math.sin(Math.PI*life),1.15):1;
        const bodyLife=fract(t*((fox?.10:.13)+seed*.035)+seed),bodyEnvelope=smooth(0,.23,bodyLife)*(1-smooth(.68,1,bodyLife));
        const opacity=detached?smooth(0,.20,life)*(1-smooth(.65,1,life)):.28+.72*bodyEnvelope;
        const tile=detached?logicalFlames+logical:logical;
        textureDirty=paintCell(tile,flameCells[tile],flameSource,opacity)||textureDirty;
        const a0=logical/(detached?detachedFlames:logicalFlames)*TAU+(detached?.56:.17);
        const side=f%planesPerFlame,foxBranch=fox&&!detached&&side>=2;
        const radius=fox?.46+.025*Math.sin(a0):.37+.10*seed;
        let ox=Math.cos(a0)*radius,oz=Math.sin(a0)*radius;
        const facing=fox&&!detached?a0+(side%2)*Math.PI/2:a0+.12*Math.sin(a0);
        const tx=-Math.sin(facing),tz=Math.cos(facing),nx=Math.cos(facing),nz=Math.sin(facing);
        const breath=(.86+.14*bodyEnvelope)*(.95+.05*Math.sin(t*(fox?.68:.91)+seed*TAU));
        const flameHeight=height*(detached?.10+.045*seed:fox?(foxBranch?.18+.025*seed:.38+.04*seed):.34+.16*seed)*breath*heightScale*lifeShape;
        let baseY=detached?height*((fox?.25:.21)+life*(fox?.27:.32))*heightScale:fox?height*(.12+.1*seed+(foxBranch?.12:0)):.014;
        const halfWidth=(detached?.024+.008*seed:fox?(foxBranch?.031:.070):.105+.035*seed)*(resting?.85:1)*lifeShape;
        // The caller's parent already cancels pet yaw. These sample positions
        // and vectors are normalized in that world-aligned presentation frame.
        windAt(t,ox,baseY,oz,rootWind);
        windAt(t-.58-seed*.30,ox,baseY+flameHeight,oz,tipWind);
        if(detached){
          const drift=life*(.30+.48*life)*heightScale;
          ox+=(rootWind.x+tipWind.x)*.5*drift;oz+=(rootWind.z+tipWind.z)*.5*drift;
          baseY+=(rootWind.y+tipWind.y)*.5*drift;
        }
        for(let row=0;row<rows;row++){
          const v=row/(rows-1);
          const waviness=Math.sin(v*5.8-t*(fox?.72:1.05)+seed*TAU)*.46+Math.sin(v*10.3-t*(fox?1.16:1.48)+seed*8.1)*.13;
          const bend=fox
            ?(foxBranch?-.025-.055*v+.025*Math.sin(v*Math.PI):Math.sin(v*5.6-t*.56+seed*4)*.021*v+.032*v*v)
            :Math.pow(v,1.7)*(.012+waviness*.045)+.014*Math.sin(v*TAU)*v;
          // Each tongue has a real narrowing contour. CPU rendering therefore
          // keeps the same basic fire shape even without the fragment shader.
          const envelope=detached?Math.pow(1-v,.76):fox
            ?(foxBranch?Math.pow(1-v,.8):(v<.47?.66+.34*Math.sin(v/.47*Math.PI):.66*Math.pow((1-v)/.53,1.45)))
            :1-.34*v+.13*Math.sin(v*TAU+seed*2)*v;
          const width=halfWidth*Math.max(.006,envelope)*(1+Math.sin(v*7.2-t*1.12+seed*11)*.065*smooth(0,.35,v));
          const radialBend=(fox?.011:.019)*v*v*Math.sin(t*.67+seed*7);
          // Every attached root is fixed. The upper tongue follows a delayed
          // low-frequency gust, so its curve relaxes continuously after a sway.
          const windWeight=Math.pow(v,1.75)*(detached?.42:fox?.78:1.04)*heightScale;
          const wx=(rootWind.x*(1-v)+tipWind.x*v)*windWeight,wz=(rootWind.z*(1-v)+tipWind.z*v)*windWeight;
          const wy=(rootWind.y*(1-v)+tipWind.y*v)*windWeight;
          for(let col=0;col<columns;col++){
            const u=col/(columns-1)*2-1,idx=f*rows*columns+row*columns+col,k=idx*3;
            const along=bend+u*width;
            flamePositions[k]=ox+tx*along+nx*radialBend+wx;
            // The broad common root supports three unequal flame peaks. A
            // valley between them cuts an S-curved edge into the flame crown;
            // this is deliberately not the old point-at-both-ends leaf shape.
            const peakProfile=fox||detached?1:CROWN_PEAKS[col];
            const peak=peakProfile*(1+(fox||detached?0:.035*Math.sin(t*1.12+col*1.8+seed*7)));
            const roundedRoot=fox&&!foxBranch&&!detached?.023*u*u*Math.pow(1-v,3):0;
            flamePositions[k+1]=Math.max(.001,baseY+v*flameHeight*(peak+(fox||detached?0:.11*(1-v)))+roundedRoot+wy);
            flamePositions[k+2]=oz+tz*along+nz*radialBend+wz;
            flameNormals[k]=nx;flameNormals[k+1]=0;flameNormals[k+2]=nz;
            fireColour(u,v,.025*Math.sin(v*10-t*2.1+seed*8));
            flameColors[k]=tempColor.r;flameColors[k+1]=tempColor.g;flameColors[k+2]=tempColor.b;
            flameAlphas[k/3]=opacity;
          }
        }
      }
      flameGeometry.attributes.position.needsUpdate=true;flameGeometry.attributes.color.needsUpdate=true;flameGeometry.attributes.flameAlpha.needsUpdate=true;
      // Normals retain each fixed emitter plane; the body itself bends in wind.
      flameMaterial.opacity=.94*strength;
      if(flameMaterial.uniforms){flameMaterial.uniforms.uTime.value=t%4096;flameMaterial.uniforms.uStrength.value=strength;}
      for(let i=0;i<emberCount;i++){
        const seed=fract(i*.61803398875+.71),a0=i/emberCount*TAU;
        const rate=(fox?.16:.24)*(.86+.20*seed),p=fract(t*rate+seed),e=smooth(0,.20,p)*(1-smooth(.66,1,p));
        textureDirty=paintCell(flameTileCount+i,emberCells[i],emberSource,e)||textureDirty;
        const radius=(fox?.42:.34)+seed*.10;
        const bx=Math.cos(a0)*radius,bz=Math.sin(a0)*radius,by=fox?height*.2:.045;
        windAt(t-p/rate,bx,by,bz,rootWind);windAt(t,bx,by+p*height*.4,bz,tipWind);
        const age=p*(.44+p*.62)*heightScale;
        const x=bx+(rootWind.x*.45+tipWind.x*.55)*age+Math.cos(a0)*.025*p*p;
        const z=bz+(rootWind.z*.45+tipWind.z*.55)*age+Math.sin(a0)*.025*p*p;
        const y=by+p*height*(fox?.42:.65)*heightScale+(rootWind.y+tipWind.y)*.5*age;
        const s=((fox?.009:.012)+seed*.005)*(.72+.28*e);
        for(let j=0;j<6;j++){
          const k=(i*6+j)*3,[vx,vy,vz]=octaVertices[j];
          const shear=vy*s*.75;
          emberPositions[k]=x+vx*s+tipWind.x*shear;emberPositions[k+1]=y+vy*s*(fox?1.45:2.3);emberPositions[k+2]=z+vz*s+tipWind.z*shear;
          emberAlphas.setX(i*6+j,e);
          tempColor.copy(colors[1]).lerp(colors[2],j===0?.75:.18);
          emberColors[k]=tempColor.r;emberColors[k+1]=tempColor.g;emberColors[k+2]=tempColor.b;
        }
      }
      emberGeometry.attributes.position.needsUpdate=true;emberGeometry.attributes.color.needsUpdate=true;emberAlphas.needsUpdate=true;emberMaterial.opacity=.94*strength;
      textureDirty=paintCell(flameTileCount+emberCount,groundCell,groundSource,1)||textureDirty;
      if(textureDirty)softTexture.needsUpdate=true;
      if(groundMaterial){groundMaterial.opacity=(software?.13:.24)*strength;if(groundMaterial.uniforms){groundMaterial.uniforms.uTime.value=t%4096;groundMaterial.uniforms.uStrength.value=strength;}}
      lastTime=time;lastHeight=height;lastStrength=strength;lastResting=resting;updates++;return true;
    }
    function dispose(){
      if(disposed)return;disposed=true;
      for(const node of meshes)node.removeFromParent();
      geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(texture=>texture.dispose());
      if(atlas){atlas.width=atlas.height=1;sourceAtlas.width=sourceAtlas.height=1;atlas=null;sourceAtlas=null;atlasContext=null;}
    }
    function getStatus(){return{supported:true,version:128,family,software,style:fox?'wind-bent-jade-foxfires':'wind-bent-crimson-fire-and-shed-flames',windDriven:true,windSamples,detachedFlames,hasSoftTexture:!!softTexture,textureCount:textures.size,drawCalls:meshes.length,particleCount:logicalFlames+detachedFlames+emberCount,geometryCount:geometries.size,materialCount:materials.size,triangleCount:meshes.reduce((sum,m)=>sum+(m.geometry.index?.count||m.geometry.attributes.position.count)/3,0),time,heightRatio:height,strength,resting,updates,disposed};}
    update({time:0});return{update,dispose,getStatus};
  }
  global.SpiritPetFlameFX=Object.freeze({create,version:128});
})(typeof window!=='undefined'?window:globalThis);
