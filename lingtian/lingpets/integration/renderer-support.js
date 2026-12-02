/* Extracted without behavioral changes from v158 scene.js. Only framing and Canvas fallback; no farm is created. */
(function(global){
  "use strict";
  function createPetCameraFraming(T) {
    const vertex=new T.Vector3(),inverse=new T.Matrix4(),transform=new T.Matrix4();
    const measured=new T.Box3(),envelope=new T.Box3(),center=new T.Vector3();
    let samples=new Float32Array(0),sampleCount=0;
    let currentModel=null,currentPivot=null,history=[],sampledAt=-Infinity,viewKey='',viewHistory=[],projectedAt=-Infinity;
    function reset(){currentModel=currentPivot=null;history=[];viewHistory=[];viewKey='';sampledAt=projectedAt=-Infinity;envelope.makeEmpty();}
    function sample(model,pivot,now=Date.now()){
      if(!model||!pivot)return false;
      if(model!==currentModel||pivot!==currentPivot){reset();currentModel=model;currentPivot=pivot;}
      // Orbit/zoom may arrive faster than animation frames. Reuse the local
      // envelope between pose samples; root translation is still followed live.
      if(now-sampledAt<180)return !envelope.isEmpty();
      sampledAt=now;
      pivot.updateWorldMatrix(true,true);inverse.copy(pivot.matrixWorld).invert();measured.makeEmpty();
      let count=0,cursor=0;model.traverseVisible(mesh=>{if(mesh.isMesh)count+=mesh.geometry?.attributes.position?.count||0;});
      if(samples.length!==count*3)samples=new Float32Array(count*3);
      model.traverseVisible(mesh=>{
        const positions=mesh.isMesh&&mesh.geometry?.attributes.position;if(!positions)return;
        if(mesh.isSkinnedMesh)mesh.skeleton.update();
        transform.multiplyMatrices(inverse,mesh.matrixWorld);
        for(let i=0;i<positions.count;i++){
          mesh.getVertexPosition(i,vertex).applyMatrix4(transform);
          if(Number.isFinite(vertex.x+vertex.y+vertex.z)){measured.expandByPoint(vertex);samples[cursor++]=vertex.x;samples[cursor++]=vertex.y;samples[cursor++]=vertex.z;}
        }
      });
      if(measured.isEmpty())return false;
      sampleCount=cursor;
      history=history.filter(item=>now-item.at<6000);
      const last=history[history.length-1];
      if(last&&now-last.at<500)last.box.union(measured);
      else history.push({at:now,box:measured.clone()});
      if(history.length>13)history.shift();
      envelope.makeEmpty();for(const item of history)envelope.union(item.box);
      return true;
    }
    function project(angle,elevation,fx,lens={}){
      if(envelope.isEmpty()||!currentPivot)return null;
      currentPivot.updateWorldMatrix(true,false);
      const ca=Math.cos(angle),sa=Math.sin(angle),ce=Math.cos(elevation),se=Math.sin(elevation);
      const right=new T.Vector3(ca,0,-sa),up=new T.Vector3(-sa*se,ce,-ca*se),towards=new T.Vector3(sa*ce,se,ca*ce),m=currentPivot.matrixWorld.elements;
      const tanX=lens.tanX||1,tanY=lens.tanY||1;
      // Cache the cheap projection separately from skinning. A translated pet
      // reuses it, while orbit/viewport changes only scan cached float positions.
      const key=[angle,elevation,tanX,tanY,m[0],m[1],m[2],m[4],m[5],m[6],m[8],m[9],m[10],!!fx?.active].map(n=>Number(n).toFixed(5)).join(':');
      if(key!==viewKey){viewKey=key;viewHistory=[];projectedAt=-Infinity;}
      if(projectedAt!==sampledAt){
        const u0=right.x*m[0]+right.y*m[1]+right.z*m[2],u1=right.x*m[4]+right.y*m[5]+right.z*m[6],u2=right.x*m[8]+right.y*m[9]+right.z*m[10];
        const v0=up.x*m[0]+up.y*m[1]+up.z*m[2],v1=up.x*m[4]+up.y*m[5]+up.z*m[6],v2=up.x*m[8]+up.y*m[9]+up.z*m[10];
        const w0=towards.x*m[0]+towards.y*m[1]+towards.z*m[2],w1=towards.x*m[4]+towards.y*m[5]+towards.z*m[6],w2=towards.x*m[8]+towards.y*m[9]+towards.z*m[10];
        const scores=[-Infinity,-Infinity,-Infinity,-Infinity,-Infinity],values=[0,0,0,0,0],points=Array.from({length:5},()=>({u:0,v:0,w:0}));
        let minU=Infinity,maxU=-Infinity,minV=Infinity,maxV=-Infinity;
        for(let i=0;i<sampleCount;i+=3){
          const x=samples[i],y=samples[i+1],z=samples[i+2],u=x*u0+y*u1+z*u2,v=x*v0+y*v1+z*v2,w=x*w0+y*w1+z*w2;
          minU=Math.min(minU,u);maxU=Math.max(maxU,u);minV=Math.min(minV,v);maxV=Math.max(maxV,v);
          // These are the exact four perspective-frustum support directions.
          // Unlike a bounding box, no empty tail/head corner sets the distance.
          values[0]=w+u/tanX;values[1]=w-u/tanX;values[2]=w+v/tanY;values[3]=w-v/tanY;values[4]=w;
          for(let n=0;n<5;n++)if(values[n]>scores[n]){scores[n]=values[n];points[n].u=u;points[n].v=v;points[n].w=w;}
        }
        const worldScale=Math.max(Math.hypot(m[0],m[1],m[2]),Math.hypot(m[4],m[5],m[6]),Math.hypot(m[8],m[9],m[10]));
        const padding=Math.max(.025,envelope.getSize(vertex).length()*(fx?.active ? .045 : .04))*worldScale;
        points.forEach((point,i)=>{point.w+=padding;if(i<2)point.u+=(i===0?1:-1)*padding;else if(i<4)point.v+=(i===2?1:-1)*padding;});
        const data={at:sampledAt,minU:minU-padding,maxU:maxU+padding,minV:minV-padding,maxV:maxV+padding,points};
        viewHistory=viewHistory.filter(item=>sampledAt-item.at<6000);viewHistory.push(data);if(viewHistory.length>24)viewHistory.shift();projectedAt=sampledAt;
      }
      let minU=Infinity,maxU=-Infinity,minV=Infinity,maxV=-Infinity;const projected=[];
      for(const item of viewHistory){minU=Math.min(minU,item.minU);maxU=Math.max(maxU,item.maxU);minV=Math.min(minV,item.minV);maxV=Math.max(maxV,item.maxV);for(const p of item.points)projected.push({...p});}
      center.set(m[12],m[13],m[14]);
      // The moon is a separate, permanent silhouette. Other auras use the
      // near-body padding; escaping motes and outer floor marks may leave frame.
      if(fx?.active&&fx.family==='rabbit'&&Number.isFinite(fx.size)){
        const s=fx.size*(fx.scale||1),h=fx.height*(fx.scale||1),origin=new T.Vector3();
        if(Array.isArray(fx.worldOrigin))origin.fromArray(fx.worldOrigin);else origin.copy(center);
        origin.sub(center).add(new T.Vector3(0,h*.64,0));
        for(const a of [.30,.94])for(const b of [-.30,.30]){const u=origin.dot(right)+a*s,v=origin.dot(up)+b*s,w=origin.dot(towards);minU=Math.min(minU,u);maxU=Math.max(maxU,u);minV=Math.min(minV,v);maxV=Math.max(maxV,v);projected.push({u,v,w});}
      }
      // Center on the actual projected silhouette, including a moon at one side.
      let offsetU=(minU+maxU)*.5,offsetV=(minV+maxV)*.5;
      if(lens.tanX&&lens.tanY){
        // In perspective, near/far extremities have different projected sizes.
        // Balance the opposing frustum supports instead of centering a flat box.
        let left=-Infinity,rightEdge=-Infinity,top=-Infinity,bottom=-Infinity;
        for(const p of projected){rightEdge=Math.max(rightEdge,p.w+p.u/tanX);left=Math.max(left,p.w-p.u/tanX);top=Math.max(top,p.w+p.v/tanY);bottom=Math.max(bottom,p.w-p.v/tanY);}
        offsetU=(rightEdge-left)*tanX*.5;offsetV=(top-bottom)*tanY*.5;
      }
      center.addScaledVector(right,offsetU).addScaledVector(up,offsetV);
      for(const point of projected){point.u-=offsetU;point.v-=offsetV;}
      return{center:center.clone(),halfWidth:(maxU-minU)*.5,halfHeight:(maxV-minV)*.5,points:projected};
    }
    return{sample,project,reset};
  }
  function createCanvasRenderer(T) {
    const canvas=document.createElement('canvas');
    const context=canvas.getContext('2d',{alpha:true});
    if(!context)throw new Error('Canvas is unavailable');
    let pigmentCanvas=null,pigmentContext=null;
    let pixelRatio=1,width=1,height=1,dirty=true,viewChanged=true,viewRevision=0;
    const clipMatrix=new T.Matrix4(),normalMatrix=new T.Matrix3();
    const skinPosition=new T.Vector3(),skinIndices=new T.Vector4(),skinWeights=new T.Vector4(),skinMatrix=new T.Matrix4();
    const lastViewProjection=new T.Matrix4(),surfaceCameraPosition=new T.Vector3();
    let projectedObjects=new WeakMap();
    // The fallback still projects/skins the uploaded GLB. Cache its resulting
    // pixels between pose samples instead of repainting thousands of tiny
    // textured triangles for every animal on every garden frame.
    const petRasterCaches=new Map();
    const petAnchor=new T.Vector3(),petScale=new T.Vector3();
    const petInverse=new T.Matrix4(),petRelative=new T.Matrix4(),petResourceIds=new WeakMap();
    let petResourceSerial=0;
    let petCacheSerial=0;
    const performanceNow=()=>typeof performance!=='undefined'&&performance.now?performance.now():Date.now();
    let lastRenderStats={petCount:0,refreshedPets:0,pendingPets:0,cachedSlices:0,renderMs:0};
    const colorCache=new Map();
    const light=new T.Vector3(-8,18,10).normalize();
    // Optional lighting for other miniature scenes. The garden keeps its exact
    // original defaults unless its caller explicitly supplies a new profile.
    let lightAmbient=.48,lightDiffuse=.52,lightUp=.12,lightRevision=0,surfaceDaylight=1;
    function setLighting(profile){
      if(!profile||typeof profile!=='object'||Array.isArray(profile))return false;
      const ambient=profile.ambient===undefined?lightAmbient:profile.ambient;
      const diffuse=profile.diffuse===undefined?lightDiffuse:profile.diffuse;
      const upLight=profile.upLight===undefined?lightUp:profile.upLight;
      if(![ambient,diffuse,upLight].every(value=>Number.isFinite(value)&&value>=0&&value<=2))return false;
      let x=light.x,y=light.y,z=light.z;
      if(profile.direction!==undefined){
        const direction=profile.direction;
        if(!Array.isArray(direction)||direction.length!==3||!direction.every(Number.isFinite))return false;
        const length=Math.hypot(...direction);if(!Number.isFinite(length)||length<=1e-12)return false;
        x=direction[0]/length;y=direction[1]/length;z=direction[2]/length;
      }
      if(ambient===lightAmbient&&diffuse===lightDiffuse&&upLight===lightUp&&Math.abs(x-light.x)<1e-12&&Math.abs(y-light.y)<1e-12&&Math.abs(z-light.z)<1e-12)return false;
      light.set(x,y,z);lightAmbient=ambient;lightDiffuse=diffuse;lightUp=upLight;
      // invalidate() alone redraws cached triangles. A lighting revision also
      // refreshes their shading, including when the camera never moved.
      lightRevision++;dirty=true;return true;
    }
    const toSRGB=v=>Math.round(255*Math.max(0,Math.min(1,v<=.0031308?v*12.92:1.055*Math.pow(v,1/2.4)-.055)));
    function faceColor(material,shade,vertexColors,a,b,c) {
      let red=material.color?material.color.r:1,green=material.color?material.color.g:1,blue=material.color?material.color.b:1;
      if(material.vertexColors&&vertexColors){red*=(vertexColors[a*3]+vertexColors[b*3]+vertexColors[c*3])/3;green*=(vertexColors[a*3+1]+vertexColors[b*3+1]+vertexColors[c*3+1])/3;blue*=(vertexColors[a*3+2]+vertexColors[b*3+2]+vertexColors[c*3+2])/3;}
      shade=Math.round(shade*64)/64;
      const cropFill=material.isMeshBasicMaterial?0:(material.userData.spiritCropNightFill?.value||0);
      const emission=material.emissiveIntensity||0;
      const er=material.emissive?material.emissive.r*emission*.28:0,eg=material.emissive?material.emissive.g*emission*.28:0,eb=material.emissive?material.emissive.b*emission*.28:0;
      const key=[Math.round(red*255),Math.round(green*255),Math.round(blue*255),shade,cropFill,er,eg,eb,material.isMeshBasicMaterial?1:0].join(',');
      let color=colorCache.get(key);
      if(!color){const sunlight=material.isMeshBasicMaterial?0:Math.max(0,shade-.80);color=`rgb(${toSRGB(red*(shade*(1+sunlight*.02)+cropFill)+er)},${toSRGB(green*(shade+cropFill)+eg)},${toSRGB(blue*(shade*(1-sunlight*.025)+cropFill)+eb)})`;if(colorCache.size>48000)colorCache.clear();colorCache.set(key,color);}
      return color;
    }
    // Close views interpolate the dominant colour gradient across a triangle.
    // This retains Blender's smooth lighting and pigment bands in Canvas too,
    // while the small overview models keep the cheaper constant-face fill.
    function smoothFill(points,colors,indices,fallback){
      const samples=indices.map(i=>[colors[i*3],colors[i*3+1],colors[i*3+2]]);
      let first=0,last=1,longest=0;
      for(const [a,b] of [[0,1],[1,2],[2,0]]){const d=samples[a].reduce((s,v,k)=>s+(v-samples[b][k])**2,0);if(d>longest){longest=d;first=a;last=b;}}
      if(longest<9)return fallback;
      const low=samples[first],high=samples[last],delta=high.map((v,k)=>v-low[k]);
      const t=samples.map(c=>c.reduce((s,v,k)=>s+(v-low[k])*delta[k],0)/longest);
      const [ax,ay,bx,by,cx,cy]=points,area=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);
      const gx=((t[1]-t[0])*(cy-ay)-(t[2]-t[0])*(by-ay))/area;
      const gy=((bx-ax)*(t[2]-t[0])-(cx-ax)*(t[1]-t[0]))/area,n=gx*gx+gy*gy;
      if(n<1e-12)return fallback;
      const x=ax-gx*t[0]/n,y=ay-gy*t[0]/n,gradient=context.createLinearGradient(x,y,x+gx/n,y+gy/n);
      gradient.addColorStop(0,`rgb(${low.join(',')})`);gradient.addColorStop(1,`rgb(${high.join(',')})`);return gradient;
    }
    // Three applies morph normals before skinning. Keep the same order for
    // continuous dragon bends, including signed relative morph influences.
    function morphedNormals(object,geometry,source){
      const targets=geometry.morphAttributes.normal,weights=object.morphTargetInfluences;
      if(!targets?.length||!weights?.length)return source;
      let active=false,total=0;
      for(let k=0;k<targets.length;k++){const weight=weights[k]||0;active=active||weight!==0;total+=weight;}
      if(!active)return source;
      const result=new Float32Array(source.length),base=geometry.morphTargetsRelative?1:1-total;
      for(let j=0;j<source.length;j++)result[j]=source[j]*base;
      for(let k=0;k<targets.length;k++){
        const weight=weights[k]||0;if(!weight)continue;const attribute=targets[k];
        for(let i=0;i<attribute.count;i++){const j=i*3;result[j]+=attribute.getX(i)*weight;result[j+1]+=attribute.getY(i)*weight;result[j+2]+=attribute.getZ(i)*weight;}
      }
      return result;
    }
    // Match Three's skinning normal transform in model space, then let the
    // existing world normal matrix handle the object's placement and scale.
    // The immutable bind geometry is also used by WebGL and raycasting.
    function skinnedNormals(object,geometry,source){
      const joints=geometry.attributes.skinIndex,weights=geometry.attributes.skinWeight;
      if(!joints||!weights)return source;
      const skeleton=object.skeleton,matrices=new Float32Array(skeleton.bones.length*9);
      for(let bone=0;bone<skeleton.bones.length;bone++){
        skinMatrix.fromArray(skeleton.boneMatrices,bone*16).premultiply(object.bindMatrixInverse).multiply(object.bindMatrix);
        const m=skinMatrix.elements,k=bone*9;
        matrices[k]=m[0];matrices[k+1]=m[1];matrices[k+2]=m[2];
        matrices[k+3]=m[4];matrices[k+4]=m[5];matrices[k+5]=m[6];
        matrices[k+6]=m[8];matrices[k+7]=m[9];matrices[k+8]=m[10];
      }
      const result=new Float32Array(source.length);
      for(let i=0;i<joints.count;i++){
        const j=i*3,x=source[j],y=source[j+1],z=source[j+2];let nx=0,ny=0,nz=0;
        skinIndices.fromBufferAttribute(joints,i);skinWeights.fromBufferAttribute(weights,i);
        for(let slot=0;slot<4;slot++){
          const weight=skinWeights.getComponent(slot);if(!weight)continue;
          const k=skinIndices.getComponent(slot)*9;
          nx+=(matrices[k]*x+matrices[k+3]*y+matrices[k+6]*z)*weight;
          ny+=(matrices[k+1]*x+matrices[k+4]*y+matrices[k+7]*z)*weight;
          nz+=(matrices[k+2]*x+matrices[k+5]*y+matrices[k+8]*z)*weight;
        }
        const length=Math.hypot(nx,ny,nz)||1;
        result[j]=nx/length;result[j+1]=ny/length;result[j+2]=nz/length;
      }
      return result;
    }
    function projectionSignature(object,geometry,material){
      const p=geometry.attributes.position,n=geometry.attributes.normal,c=geometry.attributes.color,i=geometry.index;
      const si=geometry.attributes.skinIndex,sw=geometry.attributes.skinWeight;
      const color=material.color,emission=material.emissive;
      // BufferAttribute versions follow Three's normal needsUpdate contract.
      // Identities also catch replaced geometry/arrays; material values catch
      // tool fades and highlights, which do not increment material.version.
      return [geometry,p,p.array,p.version,p.count,p.itemSize,i,i?.array,i?.version,
        n,n?.array,n?.version,c,c?.array,c?.version,material,material.version,
        material.opacity,material.transparent,material.side,material.flatShading,
        material.vertexColors,material.isMeshBasicMaterial,color?.r,color?.g,color?.b,
        emission?.r,emission?.g,emission?.b,material.emissiveIntensity,
        material.userData.spiritCropNightFill?.value,
        material.userData.petPalette?.key,material.userData.petSurface,material.userData.petSurface?.revision,
        object.userData.softwareSmooth,object.userData.softwareSolid,object.userData.isTerrainSurface,object.userData.softwareTopOffset,object.userData.softwareTopLayer,object.userData.softwareLayer,object.userData.softwareTexture,object.userData.petPigment,material.map,material.map?.version,material.map?.flipY,material.map?.image,lightRevision,
        object.isSkinnedMesh?object.skeleton:null,object.userData.softwarePoseVersion,si,si?.version,sw,sw?.version,
        // Pet mixers publish a cheap revision. Other skinned actors can still
        // invalidate correctly when their caller has no revision contract.
        ...(object.isSkinnedMesh&&object.userData.softwarePoseVersion===undefined?object.skeleton?.boneMatrices||[]:[]),
        geometry.morphTargetsRelative,...(object.morphTargetInfluences||[]),
        ...(geometry.morphAttributes.position||[]).flatMap(a=>[a,a.array,a.version]),
        ...(geometry.morphAttributes.normal||[]).flatMap(a=>[a,a.array,a.version]),
        ...object.matrixWorld.elements];
    }

    function paintTriangles(items,target,originX=0,originY=0){
      const context=target;
      const targetCanvas=target.canvas||canvas;
      context.setTransform(1,0,0,1,0,0);context.clearRect(0,0,targetCanvas.width,targetCanvas.height);
      context.setTransform(pixelRatio,0,0,pixelRatio,-originX*pixelRatio,-originY*pixelRatio);
      context.lineJoin='round';context.lineWidth=.38;
        let strokeWidth=.38;
        for(const triangle of items){
          if(triangle[14]){
            const item=triangle[14];
            context.save();context.globalAlpha=1;
            context.drawImage(item.canvas,0,0,item.canvas.width,item.canvas.height,item.x,item.y,item.width,item.height);
            context.restore();continue;
          }
          if(triangle[11]){
            const {image,uv}=triangle[11],[u0,v0,u1,v1,u2,v2]=uv,[,x0,y0,x1,y1,x2,y2]=triangle;
            const denominator=(u1-u0)*(v2-v0)-(u2-u0)*(v1-v0);
            if(Math.abs(denominator)>1e-9){
              const a=((x1-x0)*(v2-v0)-(x2-x0)*(v1-v0))/denominator,b=((y1-y0)*(v2-v0)-(y2-y0)*(v1-v0))/denominator;
              const c=((x2-x0)*(u1-u0)-(x1-x0)*(u2-u0))/denominator,d=((y2-y0)*(u1-u0)-(y1-y0)*(u2-u0))/denominator;
              // Adjacent textured triangles need a subpixel overlap; independent
              // antialiased clips otherwise leave visible pinholes in small pets.
              const centerX=(x0+x1+x2)/3,centerY=(y0+y1+y2)/3,pad=.42/pixelRatio;
              const clipPoint=(x,y)=>{const length=Math.hypot(x-centerX,y-centerY)||1;return [x+(x-centerX)/length*pad,y+(y-centerY)/length*pad];};
              let p0=clipPoint(x0,y0),p1=clipPoint(x1,y1),p2=clipPoint(x2,y2);
              if(triangle[13]){
                // Fine eyelid strips have acute triangles. A radial expansion
                // barely widens their long edges and lets the dark eye show
                // through as a mesh pattern. Offset those edges themselves;
                // limit the corner reach to keep the outer silhouette soft.
                const points=[[x0,y0],[x1,y1],[x2,y2]],direction=(x1-x0)*(y2-y0)-(x2-x0)*(y1-y0)>0?1:-1;
                const edgePad=.60/pixelRatio;
                const expanded=points.map(([x,y],i)=>{
                  const [px,py]=points[(i+2)%3],[nx,ny]=points[(i+1)%3];
                  const beforeLength=Math.hypot(x-px,y-py)||1,afterLength=Math.hypot(nx-x,ny-y)||1;
                  const bx=(y-py)/beforeLength*direction,by=-(x-px)/beforeLength*direction;
                  const ax=(ny-y)/afterLength*direction,ay=-(nx-x)/afterLength*direction;
                  const scale=edgePad/Math.max(.08,1+bx*ax+by*ay);
                  const dx=(bx+ax)*scale,dy=(by+ay)*scale,limit=Math.min(1,edgePad*3/(Math.hypot(dx,dy)||1));
                  return[x+dx*limit,y+dy*limit];
                });
                [p0,p1,p2]=expanded;
              }
              context.save();context.globalAlpha=triangle[8];context.beginPath();context.moveTo(...p0);context.lineTo(...p1);context.lineTo(...p2);context.closePath();context.clip();
              if(triangle[12]){
                // Tint the original texture before its antialiased edge is
                // composited. Multiplying the main canvas also tints the
                // meadow behind that edge, so a transparent pet cache would
                // disagree with direct rendering over coloured scenery.
                if(!pigmentCanvas){pigmentCanvas=document.createElement('canvas');pigmentContext=pigmentCanvas.getContext('2d',{alpha:true});}
                const left=Math.floor(Math.min(p0[0],p1[0],p2[0])*pixelRatio),top=Math.floor(Math.min(p0[1],p1[1],p2[1])*pixelRatio);
                const w=Math.max(1,Math.ceil(Math.max(p0[0],p1[0],p2[0])*pixelRatio)-left),h=Math.max(1,Math.ceil(Math.max(p0[1],p1[1],p2[1])*pixelRatio)-top);
                if(pigmentCanvas.width<w)pigmentCanvas.width=w;if(pigmentCanvas.height<h)pigmentCanvas.height=h;
                pigmentContext.setTransform(1,0,0,1,0,0);pigmentContext.clearRect(0,0,w,h);
                pigmentContext.globalAlpha=1;pigmentContext.globalCompositeOperation='source-over';
                pigmentContext.setTransform(a*pixelRatio,b*pixelRatio,c*pixelRatio,d*pixelRatio,(x0-a*u0-c*v0)*pixelRatio-left,(y0-b*u0-d*v0)*pixelRatio-top);
                pigmentContext.drawImage(image,0,0);
                pigmentContext.setTransform(1,0,0,1,0,0);pigmentContext.globalCompositeOperation='multiply';pigmentContext.fillStyle=triangle[7];pigmentContext.fillRect(0,0,w,h);
                pigmentContext.globalCompositeOperation='source-over';
                context.drawImage(pigmentCanvas,0,0,w,h,left/pixelRatio,top/pixelRatio,w/pixelRatio,h/pixelRatio);
              }else{
                context.transform(a,b,c,d,x0-a*u0-c*v0,y0-b*u0-d*v0);context.drawImage(image,0,0);
                const surface=triangle[11].surface;
                if(surface&&triangle[11].highlight>.0005){
                  context.globalCompositeOperation='screen';context.globalAlpha=triangle[8]*triangle[11].highlight;
                  context.scale(image.width/surface.maskImage.width,image.height/surface.maskImage.height);
                  context.drawImage(surface.maskImage,0,0);
                }
              }
              context.restore();
            }
            continue;
          }
          context.globalAlpha=triangle[8];context.fillStyle=triangle[7];
          context.beginPath();context.moveTo(triangle[1],triangle[2]);context.lineTo(triangle[3],triangle[4]);context.lineTo(triangle[5],triangle[6]);context.closePath();context.fill();
          if(triangle[8]>.96){
            // A continuous ground mesh must not reveal its triangulation through
            // translucent antialiased seams. Cover under one device pixel on
            // either side of its edges. Native painted companion meshes also need
            // a smaller overlap so their smooth colours do not show white seams.
            const nextWidth=triangle[10]?1.75/pixelRatio:triangle[13]?1.05/pixelRatio:.38;
            if(nextWidth!==strokeWidth)context.lineWidth=strokeWidth=nextWidth;
            context.strokeStyle=triangle[7];context.stroke();
          }
        }
        context.globalAlpha=1;
    }
    function petOwner(object){
      let model=null,instance=null;
      for(let node=object;node;node=node.parent){
        if(!model&&(node.userData?.petFinal?.revision===120||node.userData?.petRestoredRabbit?.revision===121||node.userData?.petRestoredDeer?.revision===122))model=node;
        if(node.userData?.spiritPetInstance){instance=node;break;}
      }
      return model?{model,instance}:null;
    }
    function discardPetCache(cache){
      for(const slice of cache.slices||[])slice.canvas.width=slice.canvas.height=1;
      cache.slices=[];
    }
    function petProjection(entry,viewProjection){
      entry.model.getWorldPosition(petAnchor);entry.model.getWorldScale(petScale);
      const e=viewProjection.elements,x=petAnchor.x,y=petAnchor.y,z=petAnchor.z;
      const w=e[3]*x+e[7]*y+e[11]*z+e[15],inverse=1/(Math.abs(w)>1e-8?w:1);
      return {x:((e[0]*x+e[4]*y+e[8]*z+e[12])*inverse*.5+.5)*width,
        y:(-((e[1]*x+e[5]*y+e[9]*z+e[13])*inverse)*.5+.5)*height,
        depth:(e[2]*x+e[6]*y+e[10]*z+e[14])*inverse,
        // Translation reuses the real raster. Zoom/root-scale changes apply an
        // interim exact screen scale while a fresh perspective is queued.
        scale:Math.max(1e-8,Math.abs(inverse)*Math.max(petScale.x,petScale.y,petScale.z))};
    }
    function petSignature(entry){
      const m=entry.model.matrixWorld.elements;
      petInverse.copy(entry.model.matrixWorld).invert();
      const signature=[...m.slice(0,12),entry.instance?.userData.softwarePoseRevision];
      for(const object of entry.meshes){
        const material=Array.isArray(object.material)?object.material[0]:object.material;
        // Reuse the established geometry/material/texture/morph contract. Only
        // world translation differs: a pet raster can be translated as a whole.
        signature.push(...projectionSignature(object,object.geometry,material).slice(0,-16),material.visible);
        petRelative.multiplyMatrices(petInverse,object.matrixWorld);
        for(const value of petRelative.elements)signature.push(Math.round(value*1e9)/1e9);
      }
      return signature.map(value=>{
        if(!value||typeof value!=='object')return value;
        let id=petResourceIds.get(value);if(!id){id=++petResourceSerial;petResourceIds.set(value,id);}
        return '@'+id;
      }).join('/');
    }
    function rasterizePet(entry,items,projection,signature,camera,viewProjection){
      items.sort((a,b)=>a[9]-b[9]||b[0]-a[0]);
      const cache=petRasterCaches.get(entry.model)||{slices:[]};discardPetCache(cache);
      const bins=new Map();
      let minDepth=Infinity,maxDepth=-Infinity;
      for(const triangle of items){minDepth=Math.min(minDepth,triangle[0]);maxDepth=Math.max(maxDepth,triangle[0]);}
      // Four depth slices allow scenery, other pets and free FX to pass between
      // the near and far parts of the actual 3D animal instead of one flat quad.
      for(const triangle of items){
        const bin=Math.min(3,Math.floor((triangle[0]-minDepth)/Math.max(1e-8,maxDepth-minDepth)*4));
        const key=triangle[9]+':'+bin;if(!bins.has(key))bins.set(key,[]);bins.get(key).push(triangle);
      }
      for(const group of bins.values()){
        let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity,depth=0;
        for(const triangle of group){left=Math.min(left,triangle[1],triangle[3],triangle[5]);right=Math.max(right,triangle[1],triangle[3],triangle[5]);top=Math.min(top,triangle[2],triangle[4],triangle[6]);bottom=Math.max(bottom,triangle[2],triangle[4],triangle[6]);depth+=triangle[0];}
        // Include every protruding ear, horn, tail and ribbon, including the
        // portion just outside the viewport. A translated cache must not carry
        // the old screen edge with it when the same animal walks back inside.
        left=Math.floor(left)-2;top=Math.floor(top)-2;
        right=Math.ceil(right)+2;bottom=Math.ceil(bottom)+2;
        const w=right-left,h=bottom-top;if(w<=0||h<=0)continue;
        const buffer=document.createElement('canvas');buffer.width=Math.max(1,Math.ceil(w*pixelRatio));buffer.height=Math.max(1,Math.ceil(h*pixelRatio));
        const ctx=buffer.getContext('2d',{alpha:true});paintTriangles(group,ctx,left,top);
        cache.slices.push({canvas:buffer,x:left,y:top,width:w,height:h,depth:depth/group.length,layer:group[0][9]});
      }
      cache.anchor=projection;cache.signature=signature;cache.viewRevision=viewRevision;
      cache.projectionScale=Math.abs(camera.projectionMatrix.elements[5]);
      cache.updatedAt=performanceNow();cache.serial=++petCacheSerial;
      petRasterCaches.set(entry.model,cache);return cache;
    }
    function appendPetRaster(cache,projection,camera,triangles){
      const ratio=projection.scale/cache.anchor.scale*Math.abs(camera.projectionMatrix.elements[5])/cache.projectionScale;
      const shift=projection.depth-cache.anchor.depth;
      for(const slice of cache.slices){
        const item={canvas:slice.canvas,x:projection.x+(slice.x-cache.anchor.x)*ratio,y:projection.y+(slice.y-cache.anchor.y)*ratio,width:slice.width*ratio,height:slice.height*ratio};
        if(item.x+item.width<-2||item.x>width+2||item.y+item.height<-2||item.y>height+2)continue;
        triangles.push([slice.depth+shift,0,0,0,0,0,0,null,1,slice.layer,false,null,false,false,item]);
      }
    }

    return {
      domElement:canvas,
      isSoftware:true,
      shadowMap:{enabled:false,type:null,autoUpdate:false,needsUpdate:false},
      setPixelRatio(value){pixelRatio=Math.min(value||1,1.35);viewChanged=true;dirty=true;},
      setClearColor(){},
      setSize(w,h){width=w;height=h;canvas.width=Math.max(1,Math.round(w*pixelRatio));canvas.height=Math.max(1,Math.round(h*pixelRatio));viewChanged=true;dirty=true;},
      invalidate(){dirty=true;},
      setLighting,
      setSurfaceDaylight(value){const next=Math.max(0,Math.min(1,Number(value)));if(!Number.isFinite(next)||next===surfaceDaylight)return;surfaceDaylight=next;lightRevision++;dirty=true;},
      render(scene,camera){
        if(!dirty)return;dirty=false;
        context.setTransform(pixelRatio,0,0,pixelRatio,0,0);
        scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);camera.getWorldPosition(surfaceCameraPosition);
        const viewProjection=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
        if(viewChanged||!viewProjection.equals(lastViewProjection)){
          viewRevision++;lastViewProjection.copy(viewProjection);viewChanged=false;
        }
        const renderStarted=performanceNow(),triangles=[],petEntries=new Map();
        function projectObject(object,triangles,forPetCache=false){
          if(!object.isMesh||!object.geometry||!object.material)return;
          const material=Array.isArray(object.material)?object.material[0]:object.material;
          if(material.visible===false||material.opacity<=0)return;
          // The GPU's radial shadow texture is optional; transparent cloud meshes remain.
          if(material.map&&!object.userData.softwareTexture)return;
          const geometry=object.geometry,attribute=geometry.attributes.position;
          if(!attribute)return;
          const skinned=!!(object.isSkinnedMesh&&object.skeleton&&object.getVertexPosition);
          const morphed=!!(object.getVertexPosition&&geometry.morphAttributes.position?.length&&object.morphTargetInfluences?.some(value=>value!==0));
          if(skinned)object.skeleton.update();
          const signature=projectionSignature(object,geometry,material),cached=projectedObjects.get(object);
          if(cached&&cached.viewRevision===viewRevision&&signature.length===cached.signature.length&&signature.every((value,i)=>value===cached.signature[i])){
            for(const triangle of cached.triangles)triangles.push(triangle);
            return;
          }
          const objectTriangles=[];
          const positions=attribute.array,index=geometry.index&&geometry.index.array;
          const vertexColors=geometry.attributes.color&&geometry.attributes.color.array;
          const surface=object.userData.softwareTexture&&material.userData.petSurface&&window.SpiritPetSurfaceCanvas?.prepare(material);
          const textureImage=object.userData.softwareTexture&&material.map&&(surface?.image||material.map.image),uv=textureImage&&geometry.attributes.uv?.array;
          let normals=(!textureImage||surface)&&material.flatShading===false&&geometry.attributes.normal&&geometry.attributes.normal.array;
          if(normals)normals=morphedNormals(object,geometry,normals);
          if(skinned&&normals)normals=skinnedNormals(object,geometry,normals);
          const nm=normals?normalMatrix.getNormalMatrix(object.matrixWorld).elements:null;
          const count=attribute.count;
          const smoothColors=!textureImage&&object.userData.softwareSmooth&&normals?new Float32Array(count*3):null;
          // Double-sided geometry is lit from the visible side in WebGL. Keep
          // both vertex palettes: a back-facing triangle must not reuse its
          // front-facing gradient and conceal reversed ground-face normals.
          const smoothBackColors=smoothColors&&material.side!==T.FrontSide?new Float32Array(count*3):null;
          function smoothColor(target,j,shade){
            const color=material.color,em=material.emissive,intensity=(material.emissiveIntensity||0)*.28;
            const sunlight=material.isMeshBasicMaterial?0:Math.max(0,shade-.80),pigment=material.vertexColors&&vertexColors;
            const cropFill=material.isMeshBasicMaterial?0:(material.userData.spiritCropNightFill?.value||0);
            target[j]=toSRGB((color?color.r:1)*(pigment?pigment[j]:1)*(shade*(1+sunlight*.02)+cropFill)+(em?em.r*intensity:0));
            target[j+1]=toSRGB((color?color.g:1)*(pigment?pigment[j+1]:1)*(shade+cropFill)+(em?em.g*intensity:0));
            target[j+2]=toSRGB((color?color.b:1)*(pigment?pigment[j+2]:1)*(shade*(1-sunlight*.025)+cropFill)+(em?em.b*intensity:0));
          }
          const projected=new Float32Array(count*3),world=new Float32Array(count*3);
          clipMatrix.multiplyMatrices(viewProjection,object.matrixWorld);
          const m=object.matrixWorld.elements,cp=clipMatrix.elements;
          for(let i=0;i<count;i++){
            const j=i*3;let x=positions[j],y=positions[j+1],z=positions[j+2];
            if(skinned||morphed){object.getVertexPosition(i,skinPosition);x=skinPosition.x;y=skinPosition.y;z=skinPosition.z;}
            world[j]=m[0]*x+m[4]*y+m[8]*z+m[12];world[j+1]=m[1]*x+m[5]*y+m[9]*z+m[13];world[j+2]=m[2]*x+m[6]*y+m[10]*z+m[14];
            const invW=1/(cp[3]*x+cp[7]*y+cp[11]*z+cp[15]);
            projected[j]=((cp[0]*x+cp[4]*y+cp[8]*z+cp[12])*invW*.5+.5)*width;
            projected[j+1]=(-((cp[1]*x+cp[5]*y+cp[9]*z+cp[13])*invW)*.5+.5)*height;
            projected[j+2]=(cp[2]*x+cp[6]*y+cp[10]*z+cp[14])*invW;
            if(smoothColors){
              const nx=nm[0]*normals[j]+nm[3]*normals[j+1]+nm[6]*normals[j+2],ny=nm[1]*normals[j]+nm[4]*normals[j+1]+nm[7]*normals[j+2],nz=nm[2]*normals[j]+nm[5]*normals[j+1]+nm[8]*normals[j+2];
              const length=Math.hypot(nx,ny,nz)||1,up=ny/length,direct=(nx*light.x+ny*light.y+nz*light.z)/length;
              smoothColor(smoothColors,j,material.isMeshBasicMaterial?1:lightAmbient+lightUp*Math.max(0,up)+lightDiffuse*Math.max(0,direct));
              if(smoothBackColors)smoothColor(smoothBackColors,j,material.isMeshBasicMaterial?1:lightAmbient+lightUp*Math.max(0,-up)+lightDiffuse*Math.max(0,-direct));
            }
          }
          const n=index?index.length:count;
          for(let offset=0;offset<n;offset+=3){
            const a=index?index[offset]:offset,b=index?index[offset+1]:offset+1,c=index?index[offset+2]:offset+2;
            const ai=a*3,bi=b*3,ci=c*3;
            const ax=projected[ai],ay=projected[ai+1],bx=projected[bi],by=projected[bi+1],cx=projected[ci],cy=projected[ci+1];
            if(!forPetCache&&(Math.max(ax,bx,cx)<-2||Math.min(ax,bx,cx)>width+2||Math.max(ay,by,cy)<-2||Math.min(ay,by,cy)>height+2))continue;
            const area=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);
            if(Math.abs(area)<.045)continue;
            if(material.side===T.FrontSide&&area>=0)continue;
            if(material.side===T.BackSide&&area<0)continue;
            const depth=(projected[ai+2]+projected[bi+2]+projected[ci+2])/3;
            if(depth<-1||depth>1)continue;
            let shade=1;
            if(!textureImage&&!material.isMeshBasicMaterial){
              let nx,ny,nz;
              if(normals){
                const x=normals[ai]+normals[bi]+normals[ci],y=normals[ai+1]+normals[bi+1]+normals[ci+1],z=normals[ai+2]+normals[bi+2]+normals[ci+2];
                nx=nm[0]*x+nm[3]*y+nm[6]*z;ny=nm[1]*x+nm[4]*y+nm[7]*z;nz=nm[2]*x+nm[5]*y+nm[8]*z;
              }else{
                const ux=world[bi]-world[ai],uy=world[bi+1]-world[ai+1],uz=world[bi+2]-world[ai+2];
                const vx=world[ci]-world[ai],vy=world[ci+1]-world[ai+1],vz=world[ci+2]-world[ai+2];
                nx=uy*vz-uz*vy;ny=uz*vx-ux*vz;nz=ux*vy-uy*vx;
              }
              const length=Math.hypot(nx,ny,nz)||1,direction=area>0?-1:1;
              nx=nx/length*direction;ny=ny/length*direction;nz=nz/length*direction;
              shade=lightAmbient+lightUp*Math.max(0,ny)+lightDiffuse*Math.max(0,nx*light.x+ny*light.y+nz*light.z);
            }
            // Broad, coplanar ground faces cannot be sorted reliably by their centers.
            // Their known vertical order is stable at every supported above-ground angle:
            // meadow first, raised beds second, then the depth-sorted 3D objects.
            const groundFace=object.userData.softwareTopOffset!==undefined&&offset>=object.userData.softwareTopOffset;
            const layer=groundFace?(object.userData.softwareTopLayer??-2):(object.userData.softwareLayer||0);
            let fill=textureImage&&!object.userData.petPigment?null:faceColor(material,shade,vertexColors,a,b,c);
            if(smoothColors)fill=smoothFill([ax,ay,bx,by,cx,cy],area>0&&smoothBackColors?smoothBackColors:smoothColors,[a,b,c],fill);
            const texY = v => (material.map.flipY === false ? v : 1-v) * textureImage.height;
            const texture=uv&&textureImage?.width&&textureImage?.height?{image:textureImage,uv:[uv[a*2]*textureImage.width,texY(uv[a*2+1]),uv[b*2]*textureImage.width,texY(uv[b*2+1]),uv[c*2]*textureImage.width,texY(uv[c*2+1])]}:null;
            if(surface&&texture&&normals){
              const mask=Math.max(surface.maskAt(uv[a*2],uv[a*2+1]),surface.maskAt(uv[b*2],uv[b*2+1]),surface.maskAt(uv[c*2],uv[c*2+1]),
                surface.maskAt((uv[a*2]+uv[b*2]+uv[c*2])/3,(uv[a*2+1]+uv[b*2+1]+uv[c*2+1])/3));
              if(mask>.005){
                const x=normals[ai]+normals[bi]+normals[ci],y=normals[ai+1]+normals[bi+1]+normals[ci+1],z=normals[ai+2]+normals[bi+2]+normals[ci+2];
                let nx=nm[0]*x+nm[3]*y+nm[6]*z,ny=nm[1]*x+nm[4]*y+nm[7]*z,nz=nm[2]*x+nm[5]*y+nm[8]*z;
                const length=Math.hypot(nx,ny,nz)||1,side=area>0?-1:1;nx=nx/length*side;ny=ny/length*side;nz=nz/length*side;
                let vx=surfaceCameraPosition.x-(world[ai]+world[bi]+world[ci])/3,vy=surfaceCameraPosition.y-(world[ai+1]+world[bi+1]+world[ci+1])/3,vz=surfaceCameraPosition.z-(world[ai+2]+world[bi+2]+world[ci+2])/3;
                const vl=Math.hypot(vx,vy,vz)||1;vx/=vl;vy/=vl;vz/=vl;
                const hx=vx+light.x,hy=vy+light.y,hz=vz+light.z,hl=Math.hypot(hx,hy,hz)||1;
                const nl=Math.max(0,nx*light.x+ny*light.y+nz*light.z),nv=Math.max(0,nx*vx+ny*vy+nz*vz),nh=Math.max(0,(nx*hx+ny*hy+nz*hz)/hl);
                const settings=surface.surface,finish=surface.finishAt?.((uv[a*2]+uv[b*2]+uv[c*2])/3,(uv[a*2+1]+uv[b*2+1]+uv[c*2+1])/3),blend=finish?.[3]||0;
                const baseRoughness=settings.roughness??.5,roughness=Math.max(.18,Math.min(1,baseRoughness+((finish?.[0]??baseRoughness)-baseRoughness)*blend)),power=5+Math.pow(1-roughness,2)*70;
                const baseSpecular=settings.specularStrength??.18,localSpecular=.055+Math.pow(1-roughness,2)*.38+(finish?.[1]||0)*.16;
                const baseSheen=settings.sheenStrength??0,localSheen=finish?.[2]??baseSheen;
                const spec=Math.pow(nh,power)*(.25+.75*nl)*(baseSpecular+(localSpecular-baseSpecular)*blend);
                const sheen=Math.pow(1-nv,2.5)*(.35+.65*nl)*(baseSheen+(localSheen-baseSheen)*blend);
                texture.surface=surface;texture.highlight=Math.min(.34,(spec+sheen)*(.22+.78*surfaceDaylight));
              }
            }
            objectTriangles.push([depth,ax,ay,bx,by,cx,cy,fill,material.transparent?material.opacity:1,layer,!!object.userData.isTerrainSurface,texture,!!object.userData.petPigment&&!!material.vertexColors,!!object.userData.softwareSolid]);
          }
          // Wind changes only the mature plant matrices. Static scenery keeps
          // its projected faces and lighting instead of rebuilding every tick.
          projectedObjects.set(object,{viewRevision,signature,triangles:objectTriangles});
          for(const triangle of objectTriangles)triangles.push(triangle);
        }
        scene.traverseVisible(object=>{
          if(!object.isMesh||!object.geometry||!object.material)return;
          const owner=petOwner(object);
          if(owner){
            let entry=petEntries.get(owner.model);
            if(!entry){entry={...owner,meshes:[]};petEntries.set(owner.model,entry);}
            entry.meshes.push(object);
          }else projectObject(object,triangles);
        });
        for(const [model,cache] of petRasterCaches)if(!petEntries.has(model)){discardPetCache(cache);petRasterCaches.delete(model);}
        const candidates=[],now=performanceNow();
        for(const entry of petEntries.values()){
          entry.projection=petProjection(entry,viewProjection);entry.signature=petSignature(entry);
          const cache=petRasterCaches.get(entry.model);entry.cache=cache;
          if(!cache||cache.viewRevision!==viewRevision||cache.signature!==entry.signature){
            entry.priority=(entry.instance?.userData.petSelected?2e6:0)+(!cache?1e6:Math.min(9e5,now-cache.updatedAt));
            candidates.push(entry);
          }
        }
        candidates.sort((a,b)=>b.priority-a.priority);
        const limit=petEntries.size>7?2:petEntries.size>1?3:1;
        let refreshed=0;const refreshedPetKeys=[];
        for(const entry of candidates){
          if(refreshed>=limit)break;
          const projected=[];for(const mesh of entry.meshes)projectObject(mesh,projected,true);
          entry.cache=rasterizePet(entry,projected,entry.projection,entry.signature,camera,viewProjection);refreshed++;refreshedPetKeys.push((entry.model.userData.petFinal||entry.model.userData.petRestoredRabbit||entry.model.userData.petRestoredDeer).key);
        }
        let cachedSlices=0;
        for(const entry of petEntries.values())if(entry.cache){appendPetRaster(entry.cache,entry.projection,camera,triangles);cachedSlices+=entry.cache.slices.length;}
        lastRenderStats={petCount:petEntries.size,refreshedPets:refreshed,refreshedPetKeys,pendingPets:candidates.length-refreshed,cachedPets:petRasterCaches.size,cachedSlices,renderMs:0};
        triangles.sort((a,b)=>a[9]-b[9]||b[0]-a[0]);
        paintTriangles(triangles,context);
        lastRenderStats.renderMs=performanceNow()-renderStarted;
        // Continue progressive cache population even when a paused/reduced
        // motion caller has no new pose or explicit invalidate to announce.
        if(lastRenderStats.pendingPets>0)dirty=true;

      },
      getPerformanceStats(){return {...lastRenderStats};},
      needsRender(){return dirty;},
      dispose(){for(const cache of petRasterCaches.values())discardPetCache(cache);petRasterCaches.clear();colorCache.clear();projectedObjects=new WeakMap();if(pigmentCanvas)pigmentCanvas.width=pigmentCanvas.height=1;canvas.width=1;canvas.height=1;}
    };
  }


  global.createSpiritPetCameraFraming=createPetCameraFraming;
  global.createSpiritSceneRenderer=createCanvasRenderer;
})(typeof window!=="undefined"?window:globalThis);
