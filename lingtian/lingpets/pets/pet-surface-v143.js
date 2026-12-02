/* v143 / Three r160: reversible local coat detail on the supplied materials.
 * The source atlas, mesh, rig and animation remain the asset authority. A
 * surface owns only its derived texture data and chained shader additions. */
(function(global){
  'use strict';
  // The deer uses its dedicated short-coat repair; the generic fur overlay
  // stays excluded so it cannot recreate the removed feather-like tufts.
  const controllers=new WeakMap(),scaleCache=new Map(),families=new Set(['dragon','qilin','tiger','rabbit','phoenix','deer']);
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
  const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
  const mix=(a,b,t)=>a+(b-a)*t;
  function texture(T,data,size,flipY){
    const value=new T.DataTexture(data,size,size,T.RGBAFormat);
    value.flipY=flipY;value.colorSpace=T.NoColorSpace;value.generateMipmaps=true;
    value.magFilter=T.LinearFilter;value.minFilter=T.LinearMipmapLinearFilter;value.needsUpdate=true;
    return value;
  }
  function makeScales(mesh,options){
    const T=options.THREE,spec=options.spec,size=512,maskSize=256,meshes=options.meshes||[mesh],family=spec.family,stage=Number(spec.stage);
    const heights=new Float32Array(size*size),coverage=new Float32Array(size*size),valid=new Uint8Array(size*size);heights.fill(.5);
    const material=mesh.material,flipY=material.map.flipY,point=new T.Vector3(),normal=new T.Vector3();
    let pigment=null;
    try{const c=global.document?.createElement?.('canvas'),ctx=c?.getContext?.('2d',{willReadFrequently:true});
      if(ctx){c.width=c.height=size;ctx.drawImage(material.map.image,0,0,size,size);pigment=ctx.getImageData(0,0,size,size).data;c.width=c.height=1;}}
    catch(_error){}
    let sourceTriangles=0,eligibleTriangles=0;
    function coordinates(source){
      const geometry=source.geometry,positions=geometry.attributes.position,normals=geometry.attributes.normal;
      const weights=geometry.attributes.skinWeight,joints=geometry.attributes.skinIndex,bones=source.skeleton.bones;
      const head=bones.find(b=>/^head$/i.test(b.name)),body=bones.find(b=>/^(body|hips)$/i.test(b.name));
      const headPoint=head?source.worldToLocal(head.getWorldPosition(new T.Vector3())):new T.Vector3(0,.7,.25);
      const bodyPoint=body?source.worldToLocal(body.getWorldPosition(new T.Vector3())):new T.Vector3(0,.4,0);
      const chest=bones.find(b=>/^chest$/i.test(b.name)),chestPoint=chest?source.worldToLocal(chest.getWorldPosition(new T.Vector3())):headPoint;
      const chain=family==='dragon'&&stage>1?['Tail04','Tail03','Tail02','Tail01','Hips','Spine01','Spine02','Spine03','Spine04'].map(name=>bones.find(b=>b.name===name)).filter(Boolean).map(b=>source.worldToLocal(b.getWorldPosition(new T.Vector3()))):[];
      const segments=[];let length=0;
      for(let i=1;i<chain.length;i++){const delta=chain[i].clone().sub(chain[i-1]),span=delta.length();if(span<1e-5)continue;
        segments.push({start:chain[i-1],delta,span,startDistance:length});length+=span;}
      const pitch=stage===1?.041:family==='qilin'?.033:.027,around=family==='qilin'?26:24,values=[];
      const arms=/forearm/i.test(source.name),radial=new T.Vector3(),axis=new T.Vector3(),across=new T.Vector3(),up=new T.Vector3();
      for(let i=0;i<positions.count;i++){
        point.fromBufferAttribute(positions,i);normal.fromBufferAttribute(normals,i).normalize();
        let headWeight=0,tailWeight=0,footWeight=0;
        for(let k=0;k<4;k++){const name=bones[joints.getComponent(i,k)]?.name||'',weight=weights.getComponent(i,k);
          if(/head|neck|eyelid|jaw|horn|mane/i.test(name))headWeight+=weight;
          if(/tail/i.test(name))tailWeight+=weight;if(/foot|toe|hoof|paw/i.test(name))footWeight+=weight;}
        let amount=0,u=0,v=0;
        if(stage===1){
          const bodyBand=smooth(bodyPoint.y-.18,bodyPoint.y-.10,point.y)*(1-smooth(headPoint.y-.075,headPoint.y-.025,point.y));
          const sides=Math.max(smooth(.25,.65,Math.abs(normal.x)),smooth(.25,.65,-normal.z));
          amount=bodyBand*(1-smooth(.10,.32,headWeight))*(1-smooth(.1,.5,tailWeight))*sides;
          u=Math.atan2(point.y-bodyPoint.y,point.x)/Math.PI*.5*around;v=(point.z-bodyPoint.z)/pitch;
        }else if(family==='qilin'){
          // The existing large plate armour occupies the shoulder and flanks.
          // Its mane, smooth lower legs, face, horns, hooves and tail stay bare.
          const bodyBand=smooth(bodyPoint.y-.095,bodyPoint.y-.045,point.y)*(1-smooth(headPoint.y-.10,headPoint.y-.04,point.y));
          const foreLimit=1-smooth(chestPoint.z+.10,chestPoint.z+.17,point.z);
          const rearLimit=smooth(bodyPoint.z-.23,bodyPoint.z-.15,point.z);
          const sides=Math.max(smooth(.20,.56,Math.abs(normal.x)),smooth(.2,.6,normal.y));
          amount=bodyBand*foreLimit*rearLimit*sides*(1-smooth(.05,.35,headWeight))*(1-smooth(.05,.40,tailWeight))*(1-smooth(.05,.4,footWeight));
          u=Math.atan2(point.y-bodyPoint.y,point.x)/Math.PI*.5*around;v=(point.z-bodyPoint.z)/pitch;
        }else{
          // Fish-like relief is confined to the scaled sides of the trunk.
          // The wide forward belly plates and all face/mane surfaces are out.
          const top=headPoint.y-(stage===2?.18:.20),bottom=bodyPoint.y-.11;
          const band=smooth(bottom,bottom+.07,point.y)*(1-smooth(top-.05,top,point.y));
          const side=Math.max(smooth(.45,.72,Math.abs(normal.x)),smooth(.25,.65,-normal.z));
          amount=band*side*(1-smooth(.16,.48,headWeight))*(1-smooth(.05,.35,footWeight));
          const belly=(1-smooth(.08,.115,Math.abs(point.x+.03)))*smooth(stage===2?.16:.23,stage===2?.23:.29,point.z);
          amount*=1-belly;
          const dorsalRidge=(1-smooth(.025,.06,Math.abs(point.x)))*smooth(.10,.40,normal.y);
          amount*=1-dorsalRidge;
          if(stage===2){
            amount*=1-(1-smooth(-.34,-.28,point.z))*smooth(.27,.35,point.y);
            // The awakening mane hangs down behind the scaled neck but is
            // weighted to the same spine bones. Keep that separate surface out.
            amount*=1-smooth(.40,.46,point.y)*(1-smooth(.08,.115,point.z));
          }
          if(arms)amount=smooth(.20,.25,point.y)*(1-smooth(.295,.335,point.z))*smooth(.18,.55,Math.abs(normal.x));
          let best=Infinity,closest=null,t=0;
          for(const segment of segments){const projection=clamp(point.clone().sub(segment.start).dot(segment.delta)/(segment.span*segment.span));
            radial.copy(point).sub(segment.start).addScaledVector(segment.delta,-projection);const d=radial.lengthSq();if(d<best){best=d;closest=segment;t=projection;}}
          if(closest){axis.copy(closest.delta).normalize();across.set(1,0,0).addScaledVector(axis,-axis.x).normalize();up.crossVectors(axis,across).normalize();
            radial.copy(point).sub(closest.start).addScaledVector(closest.delta,-t);
            u=Math.atan2(radial.dot(up),radial.dot(across))/Math.PI*.5*around;v=(closest.startDistance+closest.span*t)/pitch;
          }else{u=point.x/pitch;v=point.y/pitch;}
        }
        values.push({amount:clamp(amount),u,v,around});
      }
      return values;
    }
    function scaleHeight(u,v){
      const row=Math.floor(v),x=((u-row*.5)%1+1)%1-.5,y=v-row;
      const arc=.20+.62*Math.sqrt(Math.max(0,1-x*x*4)),edge=y-arc;
      const groove=Math.exp(-Math.pow(edge/.065,2)),lip=Math.exp(-Math.pow((edge+.10)/.12,2));
      const grain=Math.sin(u*12.9898+v*7.233)*Math.sin(u*3.871-v*4.219);
      return clamp(.52-.21*groove+.13*lip+.018*grain);
    }
    for(const source of meshes){
      if(!source.geometry.attributes.uv||!source.geometry.attributes.skinWeight)continue;
      source.updateWorldMatrix(true,false);const data=coordinates(source),geometry=source.geometry,uv=geometry.attributes.uv,index=geometry.index;
      if(!index)continue;
      for(let i=0;i<index.count;i+=3){
        sourceTriangles++;const ids=[index.getX(i),index.getX(i+1),index.getX(i+2)],items=ids.map(id=>data[id]);
        const eligible=items.some(item=>item.amount>=.002);if(eligible)eligibleTriangles++;
        const x=ids.map(id=>uv.getX(id)*size),y=ids.map(id=>(flipY?1-uv.getY(id):uv.getY(id))*size);
        const denominator=(y[1]-y[2])*(x[0]-x[2])+(x[2]-x[1])*(y[0]-y[2]);if(Math.abs(denominator)<1e-7)continue;
        const minX=clamp(Math.floor(Math.min(...x)),0,size-1),maxX=clamp(Math.ceil(Math.max(...x)),0,size-1);
        const minY=clamp(Math.floor(Math.min(...y)),0,size-1),maxY=clamp(Math.ceil(Math.max(...y)),0,size-1);
        const us=items.map(item=>item.u),around=items[0].around;
        for(let j=1;j<3;j++){while(us[j]-us[0]>around/2)us[j]-=around;while(us[j]-us[0]<-around/2)us[j]+=around;}
        for(let py=minY;py<=maxY;py++)for(let px=minX;px<=maxX;px++){
          const a=((y[1]-y[2])*(px+.5-x[2])+(x[2]-x[1])*(py+.5-y[2]))/denominator;
          const b=((y[2]-y[0])*(px+.5-x[2])+(x[0]-x[2])*(py+.5-y[2]))/denominator,c=1-a-b;
          if(a<-.0001||b<-.0001||c<-.0001)continue;
          const at=py*size+px;let amount=items[0].amount*a+items[1].amount*b+items[2].amount*c;
          if(pigment){const r=pigment[at*4]/255,g=pigment[at*4+1]/255,b=pigment[at*4+2]/255;
            // The original warm belly plates / cream mane / gold edges and
            // saturated blue dorsal fins are different surfaces in this atlas.
            if(stage===1)amount*=family==='qilin'?smooth(.035,.12,g-r)*smooth(.08,.25,g-b):smooth(.04,.14,Math.max(g,b)-r);
            else if(family==='qilin')amount*=1-smooth(.055,.14,r-b);
            else if(stage===2)amount*=1-smooth(.01,.07,b-r);
            else amount*=(1-smooth(.045,.12,r-b))*(1-smooth(.085,.17,b-r));
          }
          // A shared UV texel belonging to a protected surface always wins.
          if(valid[at])amount=Math.min(coverage[at],amount);
          const u=us[0]*a+us[1]*b+us[2]*c,v=items[0].v*a+items[1].v*b+items[2].v*c;
          heights[at]=.5+(scaleHeight(u,v)-.5)*(family==='qilin'?.55:1);coverage[at]=amount;valid[at]=1;
        }
      }
    }
    const detail=new Uint8Array(size*size*4),normals=new Uint8Array(size*size*4),mask=new Uint8Array(maskSize*maskSize*4);
    let covered=0,weight=0;
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const at=y*size+x,rgba=at*4,local=[];for(const [dx,dy]of [[-1,0],[1,0],[0,-1],[0,1]])local.push(clamp(y+dy,0,size-1)*size+clamp(x+dx,0,size-1));
      // One-texel erosion stops a UV island boundary tinting a neighbouring
      // eyelash or gold edge when the renderer linearly samples the atlas.
      const alpha=coverage[at]*Math.min(...local.map(i=>valid[i]?1:0));
      const value=Math.round(clamp(.5+(heights[at]-.5)*1.8)*255);
      detail.set([value,value,value,Math.round(alpha*255)],rgba);
      const dx=(heights[local[1]]-heights[local[0]])*3.2,dy=(heights[local[3]]-heights[local[2]])*3.2,length=Math.hypot(dx,dy,1);
      normals.set([Math.round((-.5*dx/length+.5)*255),Math.round((-.5*dy/length+.5)*255),Math.round((.5/length+.5)*255),Math.round(alpha*255)],rgba);
      if(alpha>.02)covered++;weight+=alpha;
    }
    if(!covered)return null;
    for(let y=0;y<maskSize;y++)for(let x=0;x<maskSize;x++){
      let alpha=0;for(let j=0;j<2;j++)for(let i=0;i<2;i++)alpha+=detail[((y*2+j)*size+x*2+i)*4+3]/4;
      mask.set([255,255,255,Math.round(alpha)],(y*maskSize+x)*4);
    }
    const detailTexture=texture(T,detail,size,flipY),normalTexture=texture(T,normals,size,flipY),maskTexture=texture(T,mask,maskSize,flipY);
    const params={detailStrength:stage===1?.48:.66,normalStrength:stage===1?.30:.46,roughness:family==='dragon'?.34:.39,
      specularStrength:stage===1?.13:.23,sheenStrength:0,tint:family==='dragon'?[.88,.96,1]:[1,.94,.73],clearcoat:stage===1?.10:.18};
    let disposed=false;
    return{kind:'scales',width:size,height:size,detailTexture,normalTexture,maskTexture,params,
      status:{sourceTriangles,eligibleTriangles,coveredPixels:covered,coverage:weight/(size*size),space:'rest-surface',detailSize:size,maskSize},
      dispose(){if(disposed)return;disposed=true;detailTexture.dispose();normalTexture.dispose();maskTexture.dispose();}};
  }
  function buildScales(mesh,options){
    if(options.spec.family==='dragon'&&Number(options.spec.stage)>=3&&global.SpiritPetDragonScales?.build)return global.SpiritPetDragonScales.build(mesh,options);
    const spec=options.spec,key=[spec.family,Math.min(3,Number(spec.stage)),mesh.name,mesh.geometry.attributes.position.count,(options.meshes||[mesh]).length].join(':');
    let entry=scaleCache.get(key);
    if(!entry){const data=makeScales(mesh,options);if(!data)return null;entry={data,refs:0};scaleCache.set(key,entry);}
    entry.refs++;let disposed=false;
    return{...entry.data,dispose(){if(disposed)return;disposed=true;if(--entry.refs===0){entry.data.dispose();scaleCache.delete(key);}}};
  }
  function apply(model,options={}){
    const T=options.THREE||global.THREE,spec=model?.userData?.petFinal||model?.userData?.petRestoredRabbit||model?.userData?.petRestoredDeer;
    // Fox is explicitly outside the requested change: no traversal, texture
    // sampling, new program version or material write is performed for it.
    if(!T||!spec||!families.has(spec.family))return null;
    if(controllers.has(model))return controllers.get(model);
    const groups=new Map(),records=[];
    model.updateWorldMatrix(true,true);
    model.traverse(mesh=>{
      if(!mesh.isSkinnedMesh||!mesh.geometry?.attributes.uv||mesh.userData.petEyeV142||mesh.userData.petBlinkSurface||mesh.userData.petBlinkV142||/eyelid|pupil|iris|glint|glow|ribbon|moon|halo/i.test(mesh.name))return;
      for(const material of [].concat(mesh.material||[])){
        if(!material?.map||!material.isMeshStandardMaterial)continue;
        if(!groups.has(material))groups.set(material,[]);groups.get(material).push(mesh);
      }
    });
    for(const [material,meshes]of groups){
      const mesh=meshes.slice().sort((a,b)=>b.geometry.attributes.position.count-a.geometry.attributes.position.count)[0];
      const context={THREE:T,spec,model,meshes,software:!!options.software};
      const pack=spec.family==='dragon'||spec.family==='qilin'?buildScales(mesh,context):spec.family==='phoenix'?
        global.SpiritPetFeatherSurface?.build(mesh,context):spec.family==='rabbit'&&global.SpiritPetRabbitLuxe?.build?
        global.SpiritPetRabbitLuxe.build(mesh,context):spec.family==='deer'?
        global.SpiritPetDeerCoat?.build(mesh,context):global.SpiritPetFur?.build(mesh,context);
      if(!pack?.detailTexture||!pack?.normalTexture||!pack?.maskTexture)continue;
      const palette=global.SpiritPetLineagePalette?.build(mesh,{...context,pack});
      const params=pack.params||{},descriptor={revision:143,kind:pack.kind,...params,detailTexture:pack.detailTexture,normalTexture:pack.normalTexture,maskTexture:pack.maskTexture,
        source:'derived-local-surface',width:pack.width,height:pack.height};
      const repaint=!!pack.replacementTexture,finishTexture=pack.finishTexture||palette?.finishTexture,finish=!!finishTexture;
      // A palette may repair the finish of a small accessory without replacing
      // the coat's existing roughness or sheen outside that accessory mask.
      const paletteFinish=finish&&!pack.finishTexture;
      if(repaint)descriptor.replacementTexture=pack.replacementTexture;
      if(palette)descriptor.paletteTexture=palette.paletteTexture;
      if(finish)descriptor.finishTexture=finishTexture;
      const prior={compile:material.onBeforeCompile,key:material.customProgramCacheKey,keyValue:material.customProgramCacheKey(),descriptor:material.userData.petSurface,
        clearcoat:material.clearcoat,clearcoatRoughness:material.clearcoatRoughness,sheen:material.sheen,sheenColor:material.sheenColor?.clone(),sheenRoughness:material.sheenRoughness};
      const physical=material.isMeshPhysicalMaterial;
      if(physical&&pack.kind==='scales'){material.clearcoat=Math.max(prior.clearcoat||0,params.clearcoat||.18);material.clearcoatRoughness=.32;}
      if(physical&&(params.sheenStrength>0||finish)){material.sheen=Math.max(prior.sheen||0,params.sheenStrength||0,finish ? .25 : 0);material.sheenRoughness=Math.max(.78,prior.sheenRoughness||.9);}
      const oldSheen=(prior.sheenColor||new T.Color(0)).clone().multiplyScalar(prior.sheen||0);
      const coatTint=new T.Color().fromArray(params.tint||[1,1,1]).convertSRGBToLinear();
      material.userData.petSurface=descriptor;
      material.onBeforeCompile=function(shader,renderer){
        prior.compile.call(this,shader,renderer);
        Object.assign(shader.uniforms,{uPetSurfaceDetail:{value:pack.detailTexture},uPetSurfaceNormal:{value:pack.normalTexture},
          uPetSurfaceStrength:{value:params.detailStrength??.5},uPetSurfaceNormalStrength:{value:params.normalStrength??.3},
          uPetSurfaceRoughness:{value:params.roughness??.65},uPetSurfaceOldClearcoat:{value:prior.clearcoat||0},
          uPetSurfaceOldSheen:{value:oldSheen},uPetSurfaceSheen:{value:coatTint.clone().multiplyScalar(params.sheenStrength||0)}});
        if(repaint)Object.assign(shader.uniforms,{uPetSurfaceReplacement:{value:pack.replacementTexture},uPetSurfaceReplacementStrength:{value:params.replacementStrength??1},uPetSurfaceSourceNormalSuppression:{value:params.sourceNormalSuppression??0}});
        if(palette)shader.uniforms.uPetLineagePalette={value:palette.paletteTexture};
        if(finish)Object.assign(shader.uniforms,{uPetSurfaceFinish:{value:finishTexture},uPetSurfaceSheenTint:{value:coatTint}});
        shader.vertexShader='varying vec2 vPetSurfaceUv;\n'+shader.vertexShader;
        shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nvPetSurfaceUv = uv;');
        shader.fragmentShader='varying vec2 vPetSurfaceUv;\nuniform sampler2D uPetSurfaceDetail;\nuniform sampler2D uPetSurfaceNormal;\nuniform float uPetSurfaceStrength;\nuniform float uPetSurfaceNormalStrength;\nuniform float uPetSurfaceRoughness;\nuniform float uPetSurfaceOldClearcoat;\nuniform vec3 uPetSurfaceOldSheen;\nuniform vec3 uPetSurfaceSheen;\n'+shader.fragmentShader;
        if(repaint)shader.fragmentShader='uniform sampler2D uPetSurfaceReplacement;\nuniform float uPetSurfaceReplacementStrength;\nuniform float uPetSurfaceSourceNormalSuppression;\n'+shader.fragmentShader;
        if(palette)shader.fragmentShader='uniform sampler2D uPetLineagePalette;\n'+shader.fragmentShader;
        if(finish)shader.fragmentShader='uniform sampler2D uPetSurfaceFinish;\nuniform vec3 uPetSurfaceSheenTint;\n'+shader.fragmentShader;
        shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',
          '#include <color_fragment>\nvec4 petSurfaceDetail = texture2D(uPetSurfaceDetail, vPetSurfaceUv);\nfloat petSurfaceMask = petSurfaceDetail.a;\n'+
          (finish?'vec4 petSurfaceFinish = texture2D(uPetSurfaceFinish, vPetSurfaceUv);\n':'')+
          (palette?'vec4 petLineageColour = texture2D(uPetLineagePalette, vPetSurfaceUv);\ndiffuseColor.rgb = mix(diffuseColor.rgb, petLineageColour.rgb * diffuse, petLineageColour.a);\n':'')+
          (repaint?'vec4 petSurfaceReplacement = texture2D(uPetSurfaceReplacement, vPetSurfaceUv);\ndiffuseColor.rgb = mix(diffuseColor.rgb, petSurfaceReplacement.rgb * diffuse, min(petSurfaceMask, petSurfaceReplacement.a) * uPetSurfaceReplacementStrength);\n':'')+
          'diffuseColor.rgb *= vec3(1.0) + (petSurfaceDetail.rgb * 2.0 - 1.0) * petSurfaceMask * uPetSurfaceStrength;');
        shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',
          '#include <roughnessmap_fragment>\n'+(paletteFinish?'roughnessFactor = mix(roughnessFactor, clamp(uPetSurfaceRoughness + (0.5-petSurfaceDetail.r)*0.16, 0.18, 0.98), petSurfaceMask * 0.82);\n':'')+(finish?
          'roughnessFactor = mix(roughnessFactor, clamp(petSurfaceFinish.r, 0.18, 0.98), petSurfaceFinish.a);':
          'roughnessFactor = mix(roughnessFactor, clamp(uPetSurfaceRoughness + (0.5-petSurfaceDetail.r)*0.16, 0.18, 0.98), petSurfaceMask * 0.82);'));
        if(finish)shader.fragmentShader=shader.fragmentShader.replace('#include <metalnessmap_fragment>',
          '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, petSurfaceFinish.g, petSurfaceFinish.a);');
        shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',
          '#include <normal_fragment_maps>\n#ifdef USE_NORMALMAP_TANGENTSPACE\nvec3 petSurfaceN = texture2D(uPetSurfaceNormal, vPetSurfaceUv).xyz * 2.0 - 1.0;\n'+
          (repaint?'normal = normalize(mix(normal, nonPerturbedNormal, uPetSurfaceSourceNormalSuppression * petSurfaceMask));\n':'')+
          'normal = normalize(normal + tbn * vec3(petSurfaceN.xy, 0.0) * uPetSurfaceNormalStrength * petSurfaceMask);\n#endif');
        shader.fragmentShader=shader.fragmentShader.replace('#include <lights_physical_fragment>',
          '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat = mix(uPetSurfaceOldClearcoat, material.clearcoat, petSurfaceMask);\n#endif\n#ifdef USE_SHEEN\n'+(paletteFinish?'material.sheenColor = mix(uPetSurfaceOldSheen, uPetSurfaceSheen, petSurfaceMask);\n':'')+(finish?
          'material.sheenColor = mix('+(paletteFinish?'material.sheenColor':'uPetSurfaceOldSheen')+', uPetSurfaceSheenTint * petSurfaceFinish.b, petSurfaceFinish.a);\nmaterial.sheenRoughness = mix(material.sheenRoughness, clamp(0.55 + petSurfaceFinish.r * 0.40, 0.55, 0.92), petSurfaceFinish.a);':
          'material.sheenColor = mix(uPetSurfaceOldSheen, uPetSurfaceSheen, petSurfaceMask);')+'\n#endif');
      };
      material.customProgramCacheKey=()=>prior.keyValue+':pet-local-surface-v143:'+pack.kind+(repaint?(spec.family==='rabbit'?':rabbit-luxe-v146':spec.family==='deer'?':deer-smooth-v148':':individual-scales-v144'):'')+(palette?':lineage-v144':'')+(finish?(paletteFinish?':accessory-finish-v147':':local-finish-v145'):'');material.needsUpdate=true;
      records.push({material,pack,palette,prior,descriptor,meshes});
    }
    if(!records.length)return null;
    let disposed=false;
    function dispose(){
      if(disposed)return;disposed=true;
      for(const {material,pack,palette,prior,descriptor}of records){
        descriptor.disposeSoftware?.();palette?.dispose();pack.dispose?.();material.onBeforeCompile=prior.compile;material.customProgramCacheKey=prior.key;
        if(prior.descriptor===undefined)delete material.userData.petSurface;else material.userData.petSurface=prior.descriptor;
        for(const property of ['clearcoat','clearcoatRoughness','sheen','sheenRoughness'])if(prior[property]!==undefined)material[property]=prior[property];
        if(prior.sheenColor)material.sheenColor.copy(prior.sheenColor);material.needsUpdate=true;
      }
      controllers.delete(model);
    }
    const controller={dispose,getOwnedGeometries:()=>[],getStatus:()=>({version:143,family:spec.family,stage:spec.stage,disposed,
      materialCount:disposed?0:records.length,addedGeometryCount:0,addedTriangles:0,extraDrawCalls:0,textureCount:disposed?0:records.reduce((sum,r)=>sum+(r.pack.replacementTexture?4:3)+(r.palette?1:0)+(r.pack.finishTexture?1:0)+(r.palette?.finishTexture?1:0),0),
      surfaces:records.map(({material,pack,palette,meshes})=>({kind:pack.kind,material:material.name,meshes:meshes.map(mesh=>mesh.name),...pack.status,...(palette?{palette:palette.status}:{})}))})};
    controllers.set(model,controller);return controller;
  }
  global.SpiritPetSurface=Object.freeze({version:143,apply,get:model=>controllers.get(model)||null,dispose:model=>controllers.get(model)?.dispose()});
})(typeof window!=='undefined'?window:globalThis);
