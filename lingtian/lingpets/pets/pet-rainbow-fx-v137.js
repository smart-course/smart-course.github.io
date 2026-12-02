/* v155: spectral light stays readable at garden distance without scaling bones.
 * Three r160 / Canvas3D share ONE composite RGBA atlas. No stacked inner/outer
 * ribbons, timers, RAF, model mutation or hidden animation clock.
 */
(function(global){
  'use strict';
  const TAU=Math.PI*2,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),finite=(v,f)=>Number.isFinite(Number(v))?Number(v):f;
  const fract=v=>v-Math.floor(v),smooth=(a,b,v)=>{const x=clamp((v-a)/(b-a),0,1);return x*x*(3-2*x);};
  const PALETTE=[[255,115,145],[255,180,95],[255,239,122],[117,234,160],[100,219,255],[134,153,255],[216,134,255]];
  // Measure once in the pet's own frame, normalized to the aura's size. A yaw
  // or a larger showroom must not change the recipient's anatomical fit.
  function measureRecipient(T,model,petRoot,parent,fallback){
    const result={...fallback,measured:false};if(!model)return result;
    model.updateWorldMatrix(true,true);model.updateMatrixWorld(true);parent.updateWorldMatrix(true,false);
    const reference=petRoot||model.parent||model,referenceScale=reference.getWorldScale(new T.Vector3()),auraScale=parent.getWorldScale(new T.Vector3());
    const unit=Math.cbrt(Math.abs(auraScale.x*auraScale.y*auraScale.z)/Math.max(1e-9,Math.abs(referenceScale.x*referenceScale.y*referenceScale.z)));
    const inverse=reference.matrixWorld.clone().invert(),box=new T.Box3(),point=new T.Vector3();
    model.traverse(mesh=>{if(!mesh.isMesh||!mesh.visible||!mesh.geometry?.attributes.position)return;mesh.skeleton?.update();
      for(let i=0;i<mesh.geometry.attributes.position.count;i++){mesh.getVertexPosition(i,point).applyMatrix4(mesh.matrixWorld).applyMatrix4(inverse).divideScalar(unit);box.expandByPoint(point);}
    });
    if(box.isEmpty())return result;const size=box.getSize(point);
    result.width=size.x;result.height=size.y;result.depth=size.z;result.measured=true;
    const anchors=['Chest','Hips'].map(name=>model.getObjectByName(name)).filter(Boolean);
    if(anchors.length){result.bodyHeight=anchors.reduce((sum,bone)=>sum+bone.getWorldPosition(point).applyMatrix4(inverse).y/unit,0)/anchors.length;}
    return result;
  }
  function create(options={}){
    const T=options.THREE||global.THREE,parent=options.parent,camera=options.camera,model=options.model,petRoot=options.petRoot,software=!!options.software;
    if(!T?.BufferGeometry||!parent?.add)return{supported:false,update(){return false;},dispose(){},getStatus(){return{supported:false,version:155,drawCalls:0,geometryCount:0,materialCount:0,textureCount:0};}};
    const recipientFamily=options.family||'deer',foxFit=recipientFamily==='fox';
    const fit=measureRecipient(T,model,petRoot,parent,{width:.68,height:1.35,depth:1.15,bodyHeight:.67});
    fit.arcRadiusX=foxFit?[.56,.60,.48].map(v=>clamp(fit.width*v,.34,.66)):[.47,.50,.42];
    fit.arcRadiusZ=foxFit?[.58,.60,.48].map(v=>clamp(fit.depth*v,.38,.75)):[.64,.63,.48];
    fit.arcHeightFractions=foxFit?[.17,.43,.66]:[.20,.48,.77];
    const arcCount=3,arcSegments=24,wispCount=10,wispRows=6,moteCount=18,haloCount=3,atlasWidth=512,atlasHeight=768;
    const meshes=[],geometries=new Set(),materials=new Set(),textures=new Set(),cells=[];
    const inverse=new T.Matrix4(),world=new T.Vector3(),origin=new T.Vector3(),right=new T.Vector3(1,0,0),toward=new T.Vector3(0,0,1),up=new T.Vector3(0,1,0),offset=new T.Vector3(),yawMatrix=new T.Matrix4();
    const wind={x:0,y:0,z:0},center=new T.Vector3(),anchorPoints=Array.from({length:wispCount},()=>new T.Vector3());
    const configs=[
      {bone:'Chest',offset:[.14,.025,0],fallback:[.16,.51,.26],width:.12,length:.23,phase:.09},
      {bone:'Chest',offset:[-.14,.015,0],fallback:[-.16,.51,.26],width:.12,length:.25,phase:.55},
      {bone:'Hips',offset:[.17,.06,0],fallback:[.18,.49,-.34],width:.13,length:.23,phase:.29},
      {bone:'Hips',offset:[-.17,.05,0],fallback:[-.18,.49,-.34],width:.13,length:.25,phase:.77},
      {bone:'Head',offset:[.17,.19,-.025],fallback:[.18,.87,.39],width:.105,length:.20,phase:.17},
      {bone:'Head',offset:[-.17,.19,-.025],fallback:[-.18,.87,.39],width:.105,length:.21,phase:.68},
      {bone:'FLHoof',offset:[.055,.015,0],fallback:[.13,.10,.28],width:.10,length:.20,phase:.37},
      {bone:'FRHoof',offset:[-.055,.015,0],fallback:[-.13,.10,.28],width:.10,length:.22,phase:.86},
      {bone:'HLHoof',offset:[.055,-.035,0],fallback:[.17,.13,-.39],width:.10,length:.19,phase:.46},
      {bone:'HRHoof',offset:[-.055,-.035,0],fallback:[-.17,.13,-.39],width:.10,length:.20,phase:.97}
    ];
    if(foxFit)for(let i=0;i<configs.length;i++){const cfg=configs[i];
      if(i<4){cfg.offset[0]*=1.12;cfg.width*=.86;cfg.length*=.86;}
      else if(i<6){cfg.offset[0]*=.91;cfg.offset[1]=.045;cfg.offset[2]=-.09;cfg.width*=.66;cfg.length*=.63;}
      else{cfg.bone=cfg.bone.replace('Hoof','Foot');cfg.offset[0]*=-.70;cfg.width*=.78;cfg.length*=.75;}
    }
    const bones=configs.map(c=>model?.getObjectByName?.(c.bone)||model?.getObjectByName?.(c.bone.replace('Hoof','Foot'))||model?.getObjectByName?.(c.bone.replace('Foot','Hoof'))||null),spine=model?.getObjectByName?.('Spine')||null;
    const boneOffsets=Array.from({length:wispCount},()=>new T.Vector3()),boneQuaternion=new T.Quaternion();let offsetsBound=false;
    let disposed=false,time=0,height=1.35,strength=1,visibilityGain=1,resting=false,lastTime=NaN,lastHeight=NaN,lastStrength=NaN,lastVisibilityGain=NaN,lastResting=null,lastPresentation='',updates=0,animationUpdates=0,textureUpdates=0,anchoredCount=0,windSamples=0;
    const addCell=(x,y,w,h,kind,index)=>{const c={x,y,w,h,kind,index};cells.push(c);return c;};
    const arcCells=Array.from({length:arcCount},(_,i)=>addCell(0,i*80,512,80,'arc',i));
    const wispCells=Array.from({length:wispCount},(_,i)=>addCell(i%5*96,256+Math.floor(i/5)*128,96,128,'wisp',i));
    const moteCells=Array.from({length:moteCount},(_,i)=>addCell(i%16*32,512+Math.floor(i/16)*32,32,32,'mote',i));
    const haloCells=Array.from({length:haloCount},(_,i)=>addCell(i*128,576,128,128,'halo',i));
    const basePixels=new Uint8Array(atlasWidth*atlasHeight*4),livePixels=new Uint8Array(basePixels.length),color=[0,0,0];
    function spectrum(phase,whiten,out){
      const a=fract(phase)*PALETTE.length,i=Math.floor(a),f=a-i,p=PALETTE[i],q=PALETTE[(i+1)%PALETTE.length];
      for(let k=0;k<3;k++){const c=p[k]+(q[k]-p[k])*f;out[k]=c+(255-c)*whiten;}return out;
    }
    // The rainbow, bright middle and wide soft edge are precomposited into a
    // single texel. Canvas cannot split overlapping layers into triangle stripes.
    for(const cell of cells)for(let y=1;y<cell.h-1;y++)for(let x=1;x<cell.w-1;x++){
      const u=x/(cell.w-1),v=y/(cell.h-1),qx=u*2-1,qy=v*2-1;let alpha=0,phase=0,white=0;
      if(cell.kind==='arc'){
        const width=.32+.025*Math.sin(u*TAU*2+cell.index*2),cross=Math.exp(-Math.pow(qy/width,2));
        const haze=Math.exp(-Math.pow(qy/.68,2))*.22;
        alpha=(cross*.50+haze)*smooth(0,.12,u)*(1-smooth(.82,1,u))*(.86+.14*Math.sin(u*18+cell.index*2));
        phase=u*.93+cell.index*.25+qy*.085;white=.08+.35*Math.exp(-Math.pow(qy/.12,2));
      }else if(cell.kind==='wisp'){
        const h=1-v,bend=.16*Math.sin(h*7+cell.index*.83)*h,dx=qx-bend;
        const width=.53*(1-h*.75),body=Math.exp(-Math.pow(dx/width,2)),outer=Math.exp(-Math.pow(dx/(width*1.65),2));
        const edge=smooth(.015,.20,h)*(1-smooth(.70,.97,h));
        alpha=(body*.57+outer*.17)*edge*(.82+.18*Math.sin(h*14+dx*4+cell.index));
        phase=cell.index*.139+h*.23;white=.35*Math.exp(-Math.pow(dx/.15,2));
      }else if(cell.kind==='mote'){
        const r=Math.hypot(qx,qy),core=Math.exp(-r*r*21),glow=Math.exp(-r*r*5)*.31;
        const star=Math.exp(-Math.abs(qx)*40-Math.abs(qy)*4)*.38+Math.exp(-Math.abs(qy)*40-Math.abs(qx)*4)*.38;
        alpha=(core+glow+star)*(1-smooth(.77,1,r));phase=cell.index/7;white=.60*core;
      }else{
        const radius=Math.hypot(qx,qy),angle=Math.atan2(qy,qx)/TAU;
        alpha=Math.exp(-Math.pow(radius/.63,2))*.24*(1-smooth(.75,1,radius));
        phase=angle+cell.index*.27+radius*.24;white=.26;
      }
      spectrum(phase,white,color);const k=((cell.y+y)*atlasWidth+cell.x+x)*4;
      basePixels[k]=color[0];basePixels[k+1]=color[1];basePixels[k+2]=color[2];basePixels[k+3]=Math.round(clamp(alpha,0,1)*255);
    }
    livePixels.set(basePixels);
    const doc=global.document,makeCanvas=()=>{const c=doc?.createElement?.('canvas');if(c){c.width=atlasWidth;c.height=atlasHeight;}return c;};
    const atlas=makeCanvas(),context=atlas?.getContext?.('2d'),source=makeCanvas(),sourceContext=source?.getContext?.('2d');let texture=null,canvasTexture=false;
    if(context?.createImageData&&sourceContext?.putImageData){
      const image=sourceContext.createImageData(atlasWidth,atlasHeight);image.data.set(basePixels);sourceContext.putImageData(image,0,0);
      context.drawImage(source,0,0);texture=new T.CanvasTexture(atlas);texture.flipY=false;canvasTexture=true;
    }else if(T.DataTexture){texture=new T.DataTexture(livePixels,atlasWidth,atlasHeight,T.RGBAFormat);texture.flipY=false;}
    if(texture){texture.colorSpace=T.SRGBColorSpace;texture.generateMipmaps=false;texture.minFilter=T.LinearFilter;texture.magFilter=T.LinearFilter;texture.needsUpdate=true;textures.add(texture);}
    function opacityFor(cell,t){
      if(cell.kind==='arc')return .72+.24*(.5+.5*Math.sin(t*.74+cell.index*2.1));
      if(cell.kind==='halo')return .66+.29*(.5+.5*Math.sin(t*.61+cell.index*2.4));
      const seed=cell.kind==='wisp'?configs[cell.index].phase:fract(cell.index*.61803398875+.19);
      const life=fract(t*(cell.kind==='wisp'?.15+seed*.035:.16+seed*.08)+seed);
      return smooth(0,.18,life)*(1-smooth(.62,1,life))*(cell.kind==='wisp'?.88:1);
    }
    function paint(t){
      for(const cell of cells){
        const opacity=opacityFor(cell,t);
        if(canvasTexture){context.clearRect(cell.x,cell.y,cell.w,cell.h);context.globalAlpha=opacity;context.drawImage(source,cell.x,cell.y,cell.w,cell.h,cell.x,cell.y,cell.w,cell.h);}
        else for(let y=0;y<cell.h;y++)for(let x=0;x<cell.w;x++){const k=((cell.y+y)*atlasWidth+cell.x+x)*4+3;livePixels[k]=Math.round(basePixels[k]*opacity);}
      }
      if(canvasTexture)context.globalAlpha=1;if(texture)texture.needsUpdate=true;textureUpdates++;
    }
    const uvU=(c,u)=>(c.x+1+u*(c.w-2))/atlasWidth,uvV=(c,v)=>(c.y+1+v*(c.h-2))/atlasHeight;
    function geometryFor(strips,rows,stripCells){
      const positions=new Float32Array(strips*rows*2*3),uv=new Float32Array(strips*rows*2*2),indices=[];
      for(let s=0;s<strips;s++)for(let row=0;row<rows;row++)for(let side=0;side<2;side++){
        const i=(s*rows+row)*2+side,u=row/(rows-1);uv[i*2]=uvU(stripCells[s],stripCells[s].kind==='arc'?u:side);uv[i*2+1]=uvV(stripCells[s],stripCells[s].kind==='arc'?side:1-u);
        if(side===0&&row<rows-1)indices.push(i,i+1,i+2,i+1,i+3,i+2);
      }
      const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage));geometry.setAttribute('uv',new T.BufferAttribute(uv,2));geometry.setIndex(indices);geometries.add(geometry);
      return{geometry,positions,triangleCount:indices.length/3};
    }
    function makeMesh(name,data){
      const material=new T.MeshBasicMaterial({color:texture?0xffffff:0xc8eaff,map:texture,transparent:true,opacity:1,side:T.DoubleSide,depthTest:true,depthWrite:false,blending:T.NormalBlending,toneMapped:false});
      material.forceSinglePass=true;material.userData.softwareTexture=!!texture;materials.add(material);
      const mesh=new T.Mesh(data.geometry,material);mesh.name='pet-fx-deer-'+name;mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=false;mesh.raycast=()=>{};
      mesh.userData.petAscensionFX=true;mesh.userData.fxPart=name;mesh.userData.softwareTexture=!!texture;mesh.userData.softwareSmooth=true;parent.add(mesh);meshes.push(mesh);return mesh;
    }
    const arcData=geometryFor(arcCount,arcSegments+1,arcCells),wispData=geometryFor(wispCount,wispRows,wispCells),moteData=geometryFor(moteCount,2,moteCells),haloData=geometryFor(haloCount,2,haloCells);
    const arcMesh=makeMesh('spectral-arcs',arcData),wispMesh=makeMesh('body-light-wisps',wispData),moteMesh=makeMesh('spectral-stars',moteData),haloMesh=makeMesh('soft-halo',haloData);
    arcMesh.userData.rainbowLayout={arcCount,openArcs:true,worldAligned:true,spectrumColors:7,segments:arcSegments};
    function sampleWind(t,x,y,z){
      wind.x=wind.y=wind.z=0;
      const sampled=typeof options.sampleWind==='function'?(options.sampleWind(t,x,y,z,wind)||wind):{x:.075+.027*Math.sin(t*.25+z),y:.008,z:.04+.021*Math.sin(t*.31+x)};
      wind.x=clamp(finite(sampled.x,0),-.24,.24);wind.y=clamp(finite(sampled.y,0),-.03,.03);wind.z=clamp(finite(sampled.z,0),-.24,.24);windSamples++;return wind;
    }
    function refreshPresentation(){
      parent.updateWorldMatrix(true,false);inverse.copy(parent.matrixWorld).invert();parent.getWorldPosition(origin);model?.updateWorldMatrix?.(true,true);anchoredCount=0;
      if(petRoot){petRoot.updateWorldMatrix(true,false);yawMatrix.extractRotation(petRoot.matrixWorld);}else yawMatrix.identity();
      for(let i=0;i<wispCount;i++){
        const bone=bones[i],cfg=configs[i],point=anchorPoints[i];
        if(bone){
          bone.getWorldPosition(world);point.copy(world).applyMatrix4(inverse);bone.getWorldQuaternion(boneQuaternion);
          // Bind the requested body-space offset once into the bone's axes.
          // Later head/hoof rotations move the emitter even if the bone origin
          // itself does not translate; the outgoing light still follows wind.
          if(!offsetsBound)boneOffsets[i].fromArray(cfg.offset).applyMatrix4(yawMatrix).applyQuaternion(boneQuaternion.clone().invert());
          offset.copy(boneOffsets[i]).applyQuaternion(boneQuaternion);point.add(offset);anchoredCount++;
        }
        else point.set(cfg.fallback[0],cfg.fallback[1]*height,cfg.fallback[2]);
      }
      offsetsBound=true;
      if(spine){spine.getWorldPosition(world);center.copy(world).applyMatrix4(inverse);center.y=0;}else center.set(0,0,0);
      if(camera){
        camera.updateWorldMatrix(true,false);camera.getWorldPosition(world);toward.copy(world).sub(origin).normalize();right.set(toward.z,0,-toward.x);if(right.lengthSq()<1e-8)right.set(1,0,0);else right.normalize();
        up.crossVectors(toward,right).normalize();
      }
      return [right.x,right.y,right.z,up.x,up.y,up.z,toward.x,toward.y,toward.z,center.x,center.z,...anchorPoints.flatMap(p=>[p.x,p.y,p.z])].map(v=>v.toFixed(7)).join(',');
    }
    function quad(positions,index,cx,cy,cz,halfWidth,halfHeight,tilt=0){
      for(let row=0;row<2;row++)for(let side=0;side<2;side++){
        const u=side?1:-1,v=row?1:-1,k=((index*2+row)*2+side)*3;
        positions[k]=cx+right.x*u*halfWidth+up.x*v*halfHeight+right.x*v*tilt;
        positions[k+1]=cy+up.y*v*halfHeight;
        positions[k+2]=cz+right.z*u*halfWidth+up.z*v*halfHeight+right.z*v*tilt;
      }
    }
    function update(input={}){
      if(disposed)return false;
      const proposed=finite(input.time,time);time=input.reducedMotion&&Number.isFinite(lastTime)?lastTime:proposed;
      height=clamp(finite(input.heightRatio,height),.22,1.6);strength=clamp(finite(input.strength,strength),0,1);visibilityGain=clamp(finite(input.visibilityGain,visibilityGain),1,1.85);resting=!!input.resting;
      const key=refreshPresentation(),clockChanged=time!==lastTime;
      if(!clockChanged&&height===lastHeight&&strength===lastStrength&&visibilityGain===lastVisibilityGain&&resting===lastResting&&key===lastPresentation)return false;
      if(clockChanged){paint(time);animationUpdates++;}
      // Distance changes presentation only: emitter roots, phase, particle age
      // and the atlas are untouched. Widen the light, not the creature/root.
      windSamples=0;const restScale=resting?.68:1,gain=visibilityGain-1;
      for(let a=0;a<arcCount;a++){
        const phase=a*2.13,shift=[.35,2.55,4.30][a]+.11*Math.sin(time*.27+phase),span=TAU*(.68+.035*Math.sin(time*.31+phase));
        const radiusX=fit.arcRadiusX[a]*restScale,radiusZ=fit.arcRadiusZ[a]*restScale,baseHeight=height*fit.arcHeightFractions[a]*restScale;
        sampleWind(time,center.x,baseHeight,center.z);
        for(let row=0;row<=arcSegments;row++){
          const u=row/arcSegments,angle=shift+u*span,breathe=.018*Math.sin(angle*2.2-time*.63+phase),sway=.025*Math.sin(u*8-time*.79+phase);
          const cx=center.x+Math.cos(angle)*(radiusX+breathe)+wind.x*.28;
          const cy=baseHeight+height*(.038*Math.sin(angle*1.4+phase)+.022*Math.sin(u*9-time*.56+phase));
          const cz=center.z+Math.sin(angle)*(radiusZ+breathe)+wind.z*.28;
          const width=height*(foxFit?[.125,.14,.115]:[.15,.167,.145])[a]*restScale*(1+gain*.80)*(.82+.18*Math.sin(u*Math.PI));
          for(let side=0;side<2;side++){
            const v=side?1:-1,k=((a*(arcSegments+1)+row)*2+side)*3;
            arcData.positions[k]=cx+Math.cos(angle)*v*width*.12+sway;
            arcData.positions[k+1]=cy+v*width*.5;
            arcData.positions[k+2]=cz+Math.sin(angle)*v*width*.12;
          }
        }
      }
      for(let i=0;i<wispCount;i++){
        const cfg=configs[i],anchor=anchorPoints[i],seed=cfg.phase,life=fract(time*(.15+seed*.035)+seed),envelope=smooth(0,.18,life)*(1-smooth(.62,1,life));
        sampleWind(time,anchor.x,anchor.y,anchor.z);
        const length=height*cfg.length*restScale*(1.08+gain*.18)*(.80+.20*envelope),width=cfg.width*restScale*1.10*(1+gain*.65);
        for(let row=0;row<wispRows;row++){
          const v=row/(wispRows-1),curve=v*v,bend=(.022*Math.sin(v*7-time*.95+seed*TAU)+.008*Math.sin(v*13-time*1.47+seed*11))*curve;
          const cx=anchor.x+wind.x*curve*.68+right.x*bend,cy=anchor.y+v*length,cz=anchor.z+wind.z*curve*.68+right.z*bend;
          for(let side=0;side<2;side++){
            const u=side?1:-1,k=((i*wispRows+row)*2+side)*3,spread=width*(.8-.28*v);
            wispData.positions[k]=cx+right.x*u*spread;wispData.positions[k+1]=cy;wispData.positions[k+2]=cz+right.z*u*spread;
          }
        }
      }
      for(let i=0;i<moteCount;i++){
        const seed=fract(i*.61803398875+.19),life=fract(time*(.16+seed*.08)+seed),angle=i*2.39996323+.07*Math.sin(time*.33+i),envelope=smooth(0,.18,life)*(1-smooth(.62,1,life));
        sampleWind(time-life*1.5,0,height*.5,0);
        const radius=(.37+seed*.20)*restScale,x=center.x+Math.cos(angle)*radius*(foxFit?fit.arcRadiusX[1]/.50:1)+wind.x*life*.8,z=center.z+Math.sin(angle)*radius*(foxFit?fit.arcRadiusZ[1]/.50:1.25)+wind.z*life*.8;
        const y=height*(.11+fract(i*.317)*(foxFit?.53:.68)+life*(foxFit?.14:.21))*restScale,width=(.019+seed*.011)*(.7+.3*envelope)*restScale*(1+gain*.85);
        quad(moteData.positions,i,x,y,z,width,width*(1.2+seed*.6),wind.x*.008);
      }
      for(let i=0;i<haloCount;i++){
        const phase=i*2.2,angle=phase+.06*Math.sin(time*.31+phase),radius=[.25,.28,.20][i];
        sampleWind(time,center.x,height*.5,center.z);
        const cx=center.x+Math.cos(angle)*radius+wind.x*.35,cz=center.z+Math.sin(angle)*radius+wind.z*.35;
        const cy=height*(foxFit?[.25,.47,.68]:[.28,.55,.79])[i]*restScale,width=[.44,.48,.37][i]*restScale*(foxFit?.92:1)*(1+gain*.30),h=height*[.28,.32,.25][i]*restScale*(foxFit?.80:1)*(1+gain*.23);
        quad(haloData.positions,i,cx,cy,cz,width,h,.012*Math.sin(time*.61+phase));
      }
      for(const data of [arcData,wispData,moteData,haloData])data.geometry.attributes.position.needsUpdate=true;
      const opacity=strength*(resting?.76:1);arcMesh.material.opacity=opacity*(.82+gain*.20);wispMesh.material.opacity=opacity*(.87+gain*.15);moteMesh.material.opacity=opacity;haloMesh.material.opacity=opacity*(foxFit?.68*(1+gain*.10):.90+gain*.10);
      lastTime=time;lastHeight=height;lastStrength=strength;lastVisibilityGain=visibilityGain;lastResting=resting;lastPresentation=key;updates++;return true;
    }
    function getStatus(){
      return{supported:true,version:155,family:'deer',recipientFamily,fit:{...fit,arcRadiusX:fit.arcRadiusX.slice(),arcRadiusZ:fit.arcRadiusZ.slice(),arcHeightFractions:fit.arcHeightFractions.slice()},software,style:'soft-seven-color-sanct-aura',spectrumColors:7,palette:PALETTE.map(c=>'#'+c.map(v=>v.toString(16).padStart(2,'0')).join('')),openArcs:true,arcCount,haloCount,wispCount,moteCount,worldAligned:true,worldWind:true,bodyAnchored:anchoredCount>0,anchoredEmitters:anchoredCount,anchorNames:configs.map(c=>c.bone),windSamples,hasSoftTexture:!!texture,textureBackend:canvasTexture?'canvas':texture?'data':'none',textureCount:textures.size,drawCalls:meshes.length,geometryCount:geometries.size,materialCount:materials.size,particleCount:arcCount+wispCount+moteCount+haloCount,triangleCount:arcData.triangleCount+wispData.triangleCount+moteData.triangleCount+haloData.triangleCount,time,heightRatio:height,strength,visibilityGain,resting,updates,animationUpdates,textureUpdates,disposed};
    }
    function dispose(){
      if(disposed)return;disposed=true;for(const mesh of meshes)mesh.removeFromParent();geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());if(atlas)atlas.width=atlas.height=1;if(source)source.width=source.height=1;
    }
    update({time:0});return{supported:true,update,getStatus,dispose};
  }
  global.SpiritPetRainbowFX=Object.freeze({create,version:155});
})(typeof window!=='undefined'?window:globalThis);
