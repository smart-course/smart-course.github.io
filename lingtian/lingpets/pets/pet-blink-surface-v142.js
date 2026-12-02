/* v142: eyelids projected onto the actual painted eye surface.
 * The source GLB, pixels and eye size are unchanged. New cover vertices inherit
 * barycentric skin weights, so a Head/Neck blend stays attached while blinking. */
(function(global){
  'use strict';
  // Baby centers/outlines come from rays through both visible eyes in the
  // shipped atlas; their frame is the actual head bind space. Adult dragons
  // use source mesh-space face measurements. Pigment samples are sRGB fur
  // above and below each eye, including its baked left/right shading.
  const PROFILES={
    'fox-1':[
      {space:'head',center:[-.091033,.185583,.186886],normal:[-.137350,.201891,.969729],radii:[.066643,.055166],upperColor:[.77647,.92941,.58039],lowerColor:[1,.91373,.69020]},
      {space:'head',center:[.151175,.166638,.138657],normal:[.485918,.152606,.860579],radii:[.067578,.056889],upperColor:[.58824,.76863,.53725],lowerColor:[.94118,.81176,.64706]}
    ],
    'dragon-1':[
      {space:'head',center:[-.146041,.166098,.135909],normal:[-.350933,-.031888,.935858],radii:[.069813,.064248],upperColor:[.36863,.63137,.60392],lowerColor:[.84706,.77255,.65882]},
      {space:'head',center:[.140111,.164367,.132388],normal:[.382175,-.065707,.921751],radii:[.071253,.065279],upperColor:[.31373,.73333,.77255],lowerColor:[.85490,.81961,.79608]}
    ],
    'phoenix-1':[
      {space:'head',center:[-.137581,.141943,.119427],normal:[-.290710,-.045879,.955711],radii:[.066041,.059656],upperColor:[.75686,.40000,.26667],lowerColor:[.78824,.56471,.41961]},
      {space:'head',center:[.143725,.142863,.115222],normal:[.378400,-.076369,.922486],radii:[.070029,.059298],upperColor:[.98824,.68235,.46275],lowerColor:[.99216,.80784,.60392]}
    ],
    'qilin-1':[
      {space:'head',center:[-.084114,.168364,.179607],normal:[-.028992,-.081768,.996230],radii:[.062326,.055922],upperColor:[.72549,.79216,.36863],lowerColor:[.97255,.88235,.67843]},
      {space:'head',center:[.196469,.167400,.092346],normal:[.508855,-.093168,.855796],radii:[.067563,.060357],upperColor:[.84314,.85490,.48627],lowerColor:[.95294,.88627,.71373]}
    ],
    'tiger-1':[
      {space:'head',center:[-.152160,.236489,.152882],normal:[-.183777,.149268,.971568],radii:[.073100,.074255],upperColor:[.85882,.78431,.72941],lowerColor:[.92549,.85490,.80784]},
      {space:'head',center:[.160584,.238197,.148431],normal:[.265207,.187218,.945841],radii:[.079531,.078244],upperColor:[.82745,.80392,.81569],lowerColor:[.91765,.86667,.86275]}
    ],
    'dragon-2':[
      {space:'mesh',center:[-.115429,.726477,.328332],normal:[-.843776,-.039439,.535245],radii:[.03890,.03000],upperColor:[.6607,.6394,.5936],lowerColor:[.8477,.8568,.8518],exponent:3,offset:.0012,lineWidth:.0027},
      {space:'mesh',center:[.050126,.726152,.332079],normal:[.737124,-.133205,.662498],radii:[.03850,.02950],upperColor:[.7533,.7107,.6471],lowerColor:[.8080,.7868,.7402],exponent:3,offset:.0012,lineWidth:.0027}
    ],
    'dragon-3':[
      {space:'mesh',center:[-.098738,.612146,.369801],normal:[-.931872,.137668,.335652],radii:[.02220,.01586],upperColor:[.7365,.7016,.6405],lowerColor:[.8140,.7889,.7420],offset:.0012,lineWidth:.0024},
      {space:'mesh',center:[.017118,.610729,.379316],normal:[.812067,.095161,.575753],radii:[.01595,.01559],upperColor:[.6014,.5611,.5115],lowerColor:[.8210,.8238,.7876],offset:.0012,lineWidth:.0024}
    ]
  };
  const FALLBACK={fox:[.64,.80,.43],dragon:[.37,.79,.78],phoenix:[.95,.56,.28],qilin:[.68,.77,.34],tiger:[.88,.85,.81]};
  const controllers=new WeakMap(),clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
  const columns=20,rows=10,gridRows=16;
  function create(model,options={}){
    const T=options.THREE||global.THREE,spec=options.spec||model?.userData?.petFinal;
    if(!T?.SkinnedMesh||!model||!spec)return null;
    if(controllers.has(model))return controllers.get(model);
    const profiles=options.profiles||PROFILES[spec.key||spec.family+'-'+spec.stage]||
      (spec.family==='dragon'&&Number(spec.stage)===4?PROFILES['dragon-3']:null);
    if(!profiles?.length)return null;
    let largest;
    model.traverse(node=>{if(node.isSkinnedMesh&&!node.userData.petBlinkSurface&&!node.userData.petEyeV142&&
      (!largest||node.geometry.attributes.position.count>largest.geometry.attributes.position.count))largest=node;});
    if(!largest)return null;
    const head=model.getObjectByName(options.headName||'Head')||model.getObjectByName('head');
    model.updateWorldMatrix(true,true);largest.skeleton.update();
    const imageCache=new Map(),sampleViews=new Map(),eyes=[],owned=[];
    const tmp=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),bary=new T.Vector3();
    const raycaster=new T.Raycaster();
    function sampleView(source){
      if(sampleViews.has(source))return sampleViews.get(source);
      const geometry=new T.BufferGeometry(),values=new Float32Array(source.geometry.attributes.position.count*3);
      for(let i=0;i<source.geometry.attributes.position.count;i++)source.getVertexPosition(i,tmp).toArray(values,i*3);
      geometry.setAttribute('position',new T.BufferAttribute(values,3));geometry.setIndex(source.geometry.index.clone());
      geometry.computeBoundingSphere();
      const material=new T.MeshBasicMaterial({side:T.DoubleSide}),mesh=new T.Mesh(geometry,material);
      mesh.matrixAutoUpdate=false;mesh.matrixWorld.copy(source.matrixWorld);
      const value={mesh,positions:geometry.attributes.position};sampleViews.set(source,value);return value;
    }
    function releaseSamples(){for(const {mesh}of sampleViews.values()){mesh.geometry.dispose();mesh.material.dispose();}sampleViews.clear();}
    function unavailable(){releaseSamples();return null;}
    function pixels(material){
      const texture=material?.map,image=texture?.image;if(!image)return null;
      if(imageCache.has(image))return imageCache.get(image);
      let value=null;
      try{
        if(ArrayBuffer.isView(image.data))value={data:image.data,width:image.width,height:image.height,flipY:texture.flipY};
        else{
          const canvas=global.document?.createElement?.('canvas'),ctx=canvas?.getContext?.('2d',{willReadFrequently:true});
          if(ctx?.drawImage&&ctx.getImageData){canvas.width=image.width;canvas.height=image.height;ctx.drawImage(image,0,0);
            value={data:ctx.getImageData(0,0,canvas.width,canvas.height).data,width:canvas.width,height:canvas.height,flipY:texture.flipY};}
        }
      }catch(_error){}
      imageCache.set(image,value);return value;
    }
    function linearColor(rgb,space='srgb'){
      const colour=new T.Color().fromArray(rgb);if(space!=='linear')colour.convertSRGBToLinear();return colour;
    }
    function sample(source,origin,direction,distance){
      raycaster.set(origin,direction);raycaster.near=0;raycaster.far=distance*2;
      const cached=sampleView(source),hit=raycaster.intersectObject(cached.mesh,false)[0];if(!hit?.face)return null;
      const g=source.geometry,ids=[hit.face.a,hit.face.b,hit.face.c],point=source.worldToLocal(hit.point.clone());
      a.fromBufferAttribute(cached.positions,ids[0]);b.fromBufferAttribute(cached.positions,ids[1]);c.fromBufferAttribute(cached.positions,ids[2]);
      T.Triangle.getBarycoord(point,a,b,c,bary);
      const blends=[bary.x,bary.y,bary.z],position=new T.Vector3(),normal=new T.Vector3(),uv=new T.Vector2(),weights=new Map();
      for(let j=0;j<3;j++){
        const id=ids[j],blend=blends[j];position.addScaledVector(tmp.fromBufferAttribute(g.attributes.position,id),blend);
        normal.addScaledVector(tmp.fromBufferAttribute(g.attributes.normal,id),blend);
        uv.x+=g.attributes.uv.getX(id)*blend;uv.y+=g.attributes.uv.getY(id)*blend;
        for(let slot=0;slot<4;slot++){
          const joint=g.attributes.skinIndex.array[id*4+slot],weight=g.attributes.skinWeight.array[id*4+slot]*blend;
          if(weight>1e-9)weights.set(joint,(weights.get(joint)||0)+weight);
        }
      }
      return{position,normal:normal.normalize(),uv,weights,triangle:hit.faceIndex};
    }
    function colorAt(source,point,fallback){
      const material=Array.isArray(source.material)?source.material[0]:source.material,data=pixels(material);
      if(!data||!point)return fallback.clone();
      const x=clamp(Math.floor(point.uv.x*data.width),0,data.width-1);
      const y=clamp(Math.floor((data.flipY?1-point.uv.y:point.uv.y)*data.height),0,data.height-1),at=(y*data.width+x)*4;
      const colour=linearColor([data.data[at]/255,data.data[at+1]/255,data.data[at+2]/255]);
      // Sample the displayed coat at the same UV when a later growth form
      // inherits its first-form palette. Otherwise a closed eye would briefly
      // show the original orange/grey fur even though the surrounding face has
      // changed colour. Source atlas pixels remain immutable.
      const palette=material.userData.petSurface?.paletteTexture,pigment=palette&&pixels({map:palette});
      if(pigment){
        const px=clamp(Math.floor(point.uv.x*pigment.width),0,pigment.width-1);
        const py=clamp(Math.floor((pigment.flipY?1-point.uv.y:point.uv.y)*pigment.height),0,pigment.height-1),offset=(py*pigment.width+px)*4;
        colour.lerp(linearColor([pigment.data[offset]/255,pigment.data[offset+1]/255,pigment.data[offset+2]/255]),pigment.data[offset+3]/255);
        if(global.SpiritPetLineagePalette?.sampledLidColour){
          const sampled=colour.clone().convertLinearToSRGB().toArray(),adapted=global.SpiritPetLineagePalette.sampledLidColour(spec,sampled);
          if(adapted!==sampled)colour.copy(linearColor(adapted));
        }
      }
      return colour.multiply(material.color);
    }
    for(let eyeIndex=0;eyeIndex<profiles.length;eyeIndex++){
      const profile=profiles[eyeIndex],source=profile.sourceMesh||largest;
      if(!source.isSkinnedMesh||!source.geometry.attributes.skinWeight)return unavailable();
      source.updateWorldMatrix(true,false);source.skeleton.update();
      const frame=profile.space==='head'?head:source;if(!frame)return unavailable();
      frame.updateWorldMatrix(true,false);
      const center=new T.Vector3().fromArray(profile.center),normal=new T.Vector3().fromArray(profile.normal).normalize();
      const vertical=new T.Vector3().fromArray(profile.up||[0,1,0]).addScaledVector(normal,-normal.dot(new T.Vector3().fromArray(profile.up||[0,1,0]))).normalize();
      const horizontal=new T.Vector3().crossVectors(vertical,normal).normalize(),rx=profile.radii[0],ry=profile.radii[1];
      const worldScale=frame.getWorldScale(new T.Vector3()).length()/Math.sqrt(3),distance=Math.max(rx,ry)*5*worldScale;
      const worldNormal=normal.clone().transformDirection(frame.matrixWorld),direction=worldNormal.clone().negate();
      const fallback=linearColor(FALLBACK[spec.family]||[.8,.8,.75]);
      function probe(u,v){
        const origin=center.clone().addScaledVector(horizontal,u*rx).addScaledVector(vertical,v*ry).applyMatrix4(frame.matrixWorld).addScaledVector(worldNormal,distance);
        return sample(source,origin,direction,distance);
      }
      const samples=[],jointSet=new Set(),usedTriangles=new Set();
      const outline=u=>Math.pow(Math.max(0,1-Math.pow(Math.abs(u),profile.exponent||2)),1/(profile.exponent||2));
      for(let i=0;i<=columns;i++){
        const u=i/columns*2-1,edge=outline(u),line=[];
        for(let j=0;j<=gridRows;j++){
          const point=probe(u,(j/gridRows*2-1)*edge);if(!point)return unavailable();
          point.weights.forEach((_weight,joint)=>jointSet.add(joint));usedTriangles.add(point.triangle);line.push(point);
        }samples.push(line);
      }
      const joints=[...jointSet];
      const explicit=profile.color?linearColor(profile.color,profile.colorSpace):null;
      let topColour=profile.topColor||profile.upperColor;const bottomColour=profile.bottomColor||profile.lowerColor;
      // v144's adult dragon keeps the young dragon's cyan upper eye rim
      // while its pale lower muzzle and original iris remain unchanged.
      if(source.material.userData.petSurface?.paletteTexture)topColour=global.SpiritPetLineagePalette?.upperLidColour(spec,topColour)||topColour;
      const explicitTop=topColour?linearColor(topColour,profile.colorSpace):explicit;
      const explicitBottom=bottomColour?linearColor(bottomColour,profile.colorSpace):explicit;
      const top=[],bottom=[];
      for(let i=0;i<=columns;i++){
        const u=i/columns*2-1,edge=outline(u);
        top.push(explicitTop?.clone()||colorAt(source,probe(u*.82,Math.max(.72,edge)+.30),fallback));
        bottom.push(explicitBottom?.clone()||colorAt(source,probe(u*.82,-Math.max(.72,edge)-.30),fallback));
      }
      eyes.push({source,profile,samples,joints,influences:new Float64Array(joints.length),top,bottom,rx,ry,outline,tile:eyeIndex,
        offset:profile.offset??Math.min(rx,ry)*.010,
        lineColor:linearColor(profile.lineColor||[.16,.12,.10],profile.lineColorSpace),
        usedTriangles:[...usedTriangles],start:0,count:0});
    }
    // All profiles in one controller must use the same skin; each instance
    // shares its own source skeleton, never another animal's mutable bones.
    releaseSamples();imageCache.clear();
    if(eyes.some(eye=>eye.source!==eyes[0].source))return null;
    const source=eyes[0].source,vertices=[],indices=[],creaseIndices=[];
    function part(eye,kind,partRows){
      const start=vertices.length;
      for(let i=0;i<=columns;i++)for(let j=0;j<=partRows;j++)vertices.push({eye,kind,column:i,row:j/partRows});
      for(let i=0;i<columns;i++)for(let j=0;j<partRows;j++){
        const a=start+i*(partRows+1)+j,b=a+partRows+1,c=a+1,d=b+1;
        const destination=kind==='line'?creaseIndices:indices;
        if(kind==='upper')destination.push(a,c,b,b,c,d);else destination.push(a,b,c,b,d,c);
      }
    }
    for(const eye of eyes){eye.start=vertices.length;part(eye,'upper',rows);part(eye,'lower',rows);part(eye,'line',1);eye.count=vertices.length-eye.start;}
    const creaseOffset=indices.length;indices.push(...creaseIndices);
    const count=vertices.length,geometry=new T.BufferGeometry();
    for(const [name,size,ArrayType]of[['position',3,Float32Array],['normal',3,Float32Array],['color',3,Float32Array],['uv',2,Float32Array],['skinIndex',4,Uint16Array],['skinWeight',4,Float32Array]])
      geometry.setAttribute(name,new T.BufferAttribute(new ArrayType(count*size),size).setUsage(T.DynamicDrawUsage));
    geometry.setIndex(indices);
    // A tiny procedural pigment atlas lets Canvas and WebGL use the same
    // sampled fur colours. It never edits or replaces the source face atlas.
    const atlas=global.document?.createElement?.('canvas'),context=atlas?.getContext?.('2d');
    let texture=null,atlasSize=64;
    if(context?.fillRect){
      atlasSize=2**Math.ceil(Math.log2(Math.max(64,Math.ceil(eyes.length*2/2)*32)));
      atlas.width=atlas.height=atlasSize;
      const shade=new T.Color(),upperShade=new T.Color();
      for(const eye of eyes){
        for(let y=0;y<32;y++)for(let x=0;x<32;x++){
          const column=(x+.5)/32*columns,lo=Math.min(columns-1,Math.floor(column)),blend=column-lo;
          shade.copy(eye.bottom[lo]).lerp(eye.bottom[lo+1],blend);
          upperShade.copy(eye.top[lo]).lerp(eye.top[lo+1],blend);shade.lerp(upperShade,1-(y+.5)/32);
          context.fillStyle=shade.getStyle();context.fillRect((eye.tile%2)*32+x,Math.floor(eye.tile/2)*32+y,1,1);
        }
        const lineTile=eyes.length+eye.tile;context.fillStyle=eye.lineColor.getStyle();
        context.fillRect(lineTile%2*32,Math.floor(lineTile/2)*32,32,32);
      }
      texture=new T.CanvasTexture(atlas);texture.colorSpace=T.SRGBColorSpace;texture.flipY=false;
      texture.generateMipmaps=false;texture.minFilter=texture.magFilter=T.LinearFilter;
    }
    const material=new T.MeshStandardMaterial({color:0xffffff,map:texture,vertexColors:!texture,roughness:.85,metalness:0,side:T.FrontSide,flatShading:false});
    const mesh=new T.SkinnedMesh(geometry,material);mesh.name='pet-blink-surface-v142-'+spec.key;
    mesh.position.copy(source.position);mesh.quaternion.copy(source.quaternion);mesh.scale.copy(source.scale);
    mesh.bind(source.skeleton,source.bindMatrix.clone());mesh.bindMode=source.bindMode;
    mesh.frustumCulled=false;mesh.castShadow=false;mesh.receiveShadow=true;mesh.raycast=()=>{};
    mesh.userData.petBlinkSurface=142;mesh.userData.petBlinkV142=true;mesh.userData.softwareSmooth=true;mesh.userData.softwareSolid=true;
    mesh.userData.softwareTexture=!!texture;mesh.userData.softwareLayer=2;
    // The crease is physically outside its cover, and also draws after it in
    // the Canvas painter where nearby triangle centroids can reverse order.
    mesh.userData.softwareTopOffset=creaseOffset;mesh.userData.softwareTopLayer=2.1;
    source.parent.add(mesh);owned.push(geometry);
    const position=geometry.attributes.position,normal=geometry.attributes.normal,color=geometry.attributes.color,uv=geometry.attributes.uv;
    const skinIndex=geometry.attributes.skinIndex,skinWeight=geometry.attributes.skinWeight;
    const point=new T.Vector3(),n=new T.Vector3(),colour=new T.Color();
    let weight=-1,disposed=false,revision=0,maxDiscardedWeight=0;
    function update(value){
      if(disposed)return false;const next=clamp(Number.isFinite(Number(value))?Number(value):0);
      if(next===weight)return false;weight=next;revision++;mesh.visible=weight>1e-5;
      if(!mesh.visible)return true;
      for(let index=0;index<vertices.length;index++){
        const v=vertices[index],eye=v.eye,u=v.column/columns*2-1,edge=eye.outline(u);
        const closed=.5-(eye.profile.seam??.115)*edge,upper=1-weight*(1-closed),lower=weight*closed;
        let fraction=v.kind==='upper'?1-v.row*(1-upper):v.kind==='lower'?v.row*lower:upper;
        const thickness=(eye.profile.lineWidth??eye.ry*.047)*Math.min(1,weight*4);
        if(v.kind==='line')fraction=clamp(fraction+(v.row-.5)*thickness/Math.max(1e-6,2*eye.ry*edge));
        const at=clamp(fraction*gridRows,0,gridRows),lo=Math.min(gridRows-1,Math.floor(at)),blend=at-lo;
        const first=eye.samples[v.column][lo],second=eye.samples[v.column][lo+1];
        point.copy(first.position).lerp(second.position,blend);n.copy(first.normal).lerp(second.normal,blend).normalize();
        point.addScaledVector(n,eye.offset+(v.kind==='line'?eye.offset*.24:0));
        position.setXYZ(index,point.x,point.y,point.z);normal.setXYZ(index,n.x,n.y,n.z);
        if(v.kind==='line')colour.copy(eye.lineColor);
        else colour.copy(eye.bottom[v.column]).lerp(eye.top[v.column],fraction);
        color.setXYZ(index,colour.r,colour.g,colour.b);
        const tile=v.kind==='line'?eyes.length+eye.tile:eye.tile;
        uv.setXY(index,(tile%2*32+.5+v.column/columns*31)/atlasSize,
          (Math.floor(tile/2)*32+.5+(v.kind==='line'?.25+.5*v.row:1-fraction)*31)/atlasSize);
        let total=0,originalTotal=0;
        for(let jointIndex=0;jointIndex<eye.joints.length;jointIndex++){
          const joint=eye.joints[jointIndex],amount=(first.weights.get(joint)||0)*(1-blend)+(second.weights.get(joint)||0)*blend;
          eye.influences[jointIndex]=amount;originalTotal+=amount;
        }
        // Different points of one eye may cross five or more source joints.
        // glTF limits each individual vertex, not the complete eye patch.
        for(let slot=0;slot<4;slot++){
          let best=-1,amount=0;
          for(let jointIndex=0;jointIndex<eye.joints.length;jointIndex++)if(eye.influences[jointIndex]>amount){best=jointIndex;amount=eye.influences[jointIndex];}
          skinIndex.array[index*4+slot]=best<0?0:eye.joints[best];skinWeight.array[index*4+slot]=amount;total+=amount;
          if(best>=0)eye.influences[best]=0;
        }
        maxDiscardedWeight=Math.max(maxDiscardedWeight,originalTotal-total);
        for(let slot=0;slot<4;slot++)skinWeight.array[index*4+slot]/=total||1;
      }
      for(const attribute of [position,normal,color,uv,skinIndex,skinWeight])attribute.needsUpdate=true;
      mesh.userData.softwarePoseVersion=revision;return true;
    }
    function dispose(){if(disposed)return;disposed=true;mesh.removeFromParent();geometry.dispose();material.dispose();texture?.dispose();if(texture){atlas.width=atlas.height=1;}controllers.delete(model);}
    const controller={update,dispose,getOwnedGeometries:()=>disposed?[]:owned.slice(),getStatus:()=>({version:142,supported:true,
      key:spec.key,weight:Math.max(0,weight),disposed,revision,eyeCount:eyes.length,vertices:count,triangles:indices.length/3,
      geometryCount:disposed?0:1,materialCount:disposed?0:1,textureCount:disposed||!texture?0:1,drawCalls:disposed||!mesh.visible?0:1,maxDiscardedWeight,
      eyes:eyes.map(eye=>({center:eye.profile.center.slice(),normal:eye.profile.normal.slice(),radii:eye.profile.radii.slice(),
        space:eye.profile.space||'mesh',skinJoints:eye.joints.map(index=>source.skeleton.bones[index].name),sourceTriangles:eye.usedTriangles.length}))})};
    update(0);controllers.set(model,controller);return controller;
  }
  global.SpiritPetBlinkSurface=Object.freeze({version:142,create});
})(typeof window!=='undefined'?window:globalThis);
