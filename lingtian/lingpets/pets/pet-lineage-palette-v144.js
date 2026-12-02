/* v144: retain each family's first-form colour language as it grows.
 * Colour is a reversible derived layer; source maps, relief, rigs and eyes
 * remain owned by the supplied asset. v147 preserves the charcoal tiger
 * markings, gives the cub bell readable warm brass and a small amethyst crown
 * to its grown forms; other first-form reference palettes are untouched. */
(function(global){
  'use strict';
  const cache=new Map(),clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t;
  const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
  const EYES={
    'dragon-2':[[[-.115429,.726477,.328332],.052],[[.050126,.726152,.332079],.052]],
    'dragon-3':[[[-.098738,.612146,.369801],.032],[[.017118,.610729,.379316],.030]],
    'qilin-2':[[[.038125,.706696,.403299],.041],[[.181094,.698614,.304886],.047]],
    'qilin-3':[[[-.027574,.695378,.406387],.029],[[.091913,.699179,.381864],.029]],
    'tiger-2':[[[-.0302705,.5117411,.4557656],.050],[[.1294904,.5120855,.3887810],.066]],
    'tiger-3':[[[-.023187,.576020,.456695],.029],[[.072596,.576511,.383127],.027]]
  };
  const RAMPS={
    green:[[48,68,22],[155,187,75],[221,235,151]],
    gold:[[91,66,29],[217,174,59],[255,235,152]],
    cyan:[[9,66,78],[48,181,192],[150,236,242]],
    coral:[[109,39,30],[238,105,83],[255,173,145]],
    amethyst:[[74,43,113],[150,103,203],[218,186,244]],
    brass:[[148,88,25],[231,174,61],[255,232,150]]
  };
  const TIGER_YOUTH_EYES=[
    {c:[-.0302705,.5117411,.4557656],n:[-.0334933,-.1012585,.9942962],r:[.037696,.0332764]},
    {c:[.1294904,.5120855,.3887810],n:[.7899020,-.1861827,.5842866],r:[.0580095,.0388783]}
  ];
  function ramp(name,light){
    const colours=RAMPS[name],t=clamp(light),a=t<.6?colours[0]:colours[1],b=t<.6?colours[1]:colours[2],k=t<.6?t/.6:(t-.6)/.4;
    return a.map((v,i)=>mix(v,b[i],k));
  }
  function tigerCoat(light,mark){
    const white=clamp(.15+.91*light),neutral=[white*255,white*253,white*255];
    if(mark===undefined)return neutral;
    // Charcoal retains a cool, slightly lifted reflection instead of a flat
    // zero-black stencil; the existing painted stripe shape stays intact.
    const shade=18+light*33,stripe=[shade*.94,shade,shade*1.10];
    return neutral.map((q,j)=>mix(q,stripe[j],mark));
  }
  function tigerStripe(r,g,b,light,stage){
    if(stage===1)return smooth(.025,.095,b-g)*smooth(.012,.070,b-r);
    // The source stripes are cool neutral ink, whereas shaded body fur is
    // warm brown. Chroma separates those two even at the same brightness.
    return(1-smooth(.045,.14,g-b))*(1-smooth(.69,.88,light));
  }
  function tigerLocalLight(source,size){
    // Compare painted ink with its local coat, so a broad baked chest/leg
    // shadow is not mistaken for a solid black marking. Ignore black gutters.
    const n=size*size,radius=Math.max(8,Math.round(size*.022)),values=new Float64Array(n),weights=new Float64Array(n),rowV=new Float64Array(n),rowW=new Float64Array(n),out=new Float64Array(n);
    for(let i=0;i<n;i++){const k=i*4,v=(.2126*source[k]+.7152*source[k+1]+.0722*source[k+2])/255,w=v>.12?1:0;values[i]=v*w;weights[i]=w;}
    for(let y=0;y<size;y++){
      let sum=0,weight=0;for(let x=0;x<=radius;x++){sum+=values[y*size+x];weight+=weights[y*size+x];}
      for(let x=0;x<size;x++){const i=y*size+x;rowV[i]=sum;rowW[i]=weight;if(x-radius>=0){sum-=values[i-radius];weight-=weights[i-radius];}if(x+radius+1<size){sum+=values[i+radius+1];weight+=weights[i+radius+1];}}
    }
    for(let x=0;x<size;x++){
      let sum=0,weight=0;for(let y=0;y<=radius;y++){sum+=rowV[y*size+x];weight+=rowW[y*size+x];}
      for(let y=0;y<size;y++){const i=y*size+x;out[i]=weight>0?sum/weight:values[i];if(y-radius>=0){sum-=rowV[i-radius*size];weight-=rowW[i-radius*size];}if(y+radius+1<size){sum+=rowV[i+(radius+1)*size];weight+=rowW[i+(radius+1)*size];}}
    }
    return out;
  }
  function imagePixels(image,size){
    if(!image?.width)return null;
    const c=global.document?.createElement?.('canvas'),ctx=c?.getContext?.('2d',{willReadFrequently:true});if(!ctx)return null;
    c.width=c.height=size;ctx.drawImage(image,0,0,size,size);const data=ctx.getImageData(0,0,size,size).data;c.width=c.height=1;return data;
  }
  function alpha(texture,x,y,size){
    const image=texture?.image;if(!image)return 0;
    if(ArrayBuffer.isView(image.data)){const at=(Math.min(image.height-1,Math.floor(y/size*image.height))*image.width+Math.min(image.width-1,Math.floor(x/size*image.width)))*4;return image.data[at+3]/255;}
    return 0;
  }
  function make(mesh,options){
    const T=options.THREE,spec=options.spec,family=spec.family,stage=Math.min(3,Number(spec.stage)),source=mesh.material.map,size=Math.min(1024,Math.max(512,source.image.width));
    const original=imagePixels(source.image,size);if(!original)return null;
    const tigerLight=family==='tiger'&&stage>1?tigerLocalLight(original,size):null;
    const bellORM=family==='tiger'&&stage===1?imagePixels(mesh.material.metalnessMap?.image,size):null;
    const finishData=bellORM?new Uint8Array(size*size*4):null;
    const textureData=new Uint8Array(size*size*4),coverage=new Float32Array(size*size),valid=new Uint8Array(size*size),meshes=options.meshes||[mesh],eyes=EYES[family+'-'+stage]||[];
    const point=new T.Vector3(),frames=[];
    // The current fur mask already protects inner ears, nostrils and smooth
    // skin. Reuse that semantic selection for white-tiger colour matching.
    const maskImage=options.pack?.maskTexture?.image;
    let coatMask=null;
    if(family==='tiger'&&maskImage)coatMask=ArrayBuffer.isView(maskImage.data)?{data:maskImage.data,width:maskImage.width,height:maskImage.height}:{data:imagePixels(maskImage,size),width:size,height:size};
    function coatAt(x,y){if(!coatMask)return 1;return coatMask.data[(Math.floor(y/size*coatMask.height)*coatMask.width+Math.floor(x/size*coatMask.width))*4+3]/255;}
    for(const part of meshes){
      const geometry=part.geometry,p=geometry.attributes.position,n=geometry.attributes.normal,uv=geometry.attributes.uv,index=geometry.index;
      if(!p||!uv||!index)continue;
      const bones=part.skeleton?.bones||[],head=bones.find(b=>/^head$/i.test(b.name));
      const headPoint=head?part.worldToLocal(head.getWorldPosition(new T.Vector3())):new T.Vector3(0,.7,.25),values=[];
      for(let i=0;i<p.count;i++){
        point.fromBufferAttribute(p,i);let eye=1;
        if(family==='tiger'&&stage===2){
          // Protect the actual curved eye, rather than a large surrounding
          // sphere that would leave an orange mask on a newly white tiger.
          for(const e of TIGER_YOUTH_EYES){
            const h=Math.hypot(e.n[0],e.n[2]),hx=e.n[2]/h,hz=-e.n[0]/h,vx=e.n[1]*hz,vy=e.n[2]*hx-e.n[0]*hz,vz=-e.n[1]*hx;
            const dx=point.x-e.c[0],dy=point.y-e.c[1],dz=point.z-e.c[2];
            const u=(dx*hx+dz*hz)/(e.r[0]*1.03),v=(dx*vx+dy*vy+dz*vz)/(e.r[1]*1.03),depth=(dx*e.n[0]+dy*e.n[1]+dz*e.n[2])/(Math.max(...e.r)*.75);
            eye=Math.min(eye,smooth(.96,1.14,Math.hypot(u,v,depth)));
          }
        }else for(const[c,r]of eyes){const d=Math.hypot(point.x-c[0],point.y-c[1],point.z-c[2]);eye=Math.min(eye,smooth(r,r*1.32,d));}
        const x=point.x,y=point.y,z=point.z,nz=n?.getZ(i)||0,ny=n?.getY(i)||0;
        let belly=0,mane=0,horn=0,leg=0;
        if(family==='dragon'){
          belly=(1-smooth(.10,.145,Math.abs(x+.028)))*smooth(stage===2?.18:.24,stage===2?.235:.30,z)*(1-smooth(headPoint.y-.13,headPoint.y-.07,y));
          belly=Math.max(belly,(1-smooth(.02,.07,y))*smooth(.25,.60,-ny));
          horn=smooth(headPoint.y-.015,headPoint.y+.045,y);
          const muzzle=smooth(stage===2?.38:.40,stage===2?.44:.46,z)*(1-smooth(.04,.09,Math.abs(x)));
          belly=Math.max(belly,muzzle*.80);
        }else if(family==='qilin'){
          // Yellow mane and tail accents repeat the cub's warm gold; the
          // cream throat stays cream and the long legs retain green skin.
          mane=smooth(headPoint.y-.11,headPoint.y-.025,y)*(1-smooth(headPoint.z-.01,headPoint.z+.065,z));
          mane=Math.max(mane,smooth(headPoint.y-.02,headPoint.y+.035,y)*(1-smooth(.045,.085,Math.abs(x))));
          const tail=smooth(.30,.37,-z)*smooth(.32,.44,y);mane=Math.max(mane,tail);
          horn=smooth(headPoint.y+.08,headPoint.y+.14,y);
          // Some shaded bare shins were painted warm brown in the source.
          // Anatomical weights distinguish those from horns and gold armour;
          // keep the original lightness while carrying the cub's green skin
          // continuously down the leg, with the hooves still protected.
          let lowerWeight=0;
          for(let slot=0;slot<4;slot++)if(/^(HL|HR|FL|FR)Lower$/.test(bones[geometry.attributes.skinIndex.getComponent(i,slot)]?.name||''))lowerWeight+=geometry.attributes.skinWeight.getComponent(i,slot);
          leg=smooth(.28,.55,lowerWeight)*smooth(.09,.12,y)*(1-smooth(.27,.34,y));
        }
        const brow=family==='tiger'&&stage===2?smooth(headPoint.y-.045,headPoint.y-.005,y)*smooth(.30,.36,z):0;
        // The source chest bell is metallic even in its very dark atlas
        // texels. Geometry plus its ORM metal channel isolates it from fur,
        // the amethyst collar, mouth and eye markings.
        const bell=family==='tiger'&&stage===1?smooth(-.284,-.267,y)*(1-smooth(-.111,-.087,y))*smooth(.279,.300,z)*(1-smooth(.073,.088,Math.abs(x))):0;
        let crown=0;
        if(family==='tiger'&&stage>1){
          const low=stage===2?.594:.632,high=stage===2?.642:.681;
          const center=stage===2?.015:.007,width=.031+.025*smooth(low,high,y);
          crown=smooth(low,high,y)*(1-smooth(width,width+.022,Math.abs(x-center)))*smooth(.205,.248,z)*(1-smooth(.443,.475,z));
        }
        values.push({x,y,z,eye,belly,mane,horn,nz,brow,leg,bell,crown});
      }
      for(let i=0;i<index.count;i+=3){
        const ids=[index.getX(i),index.getX(i+1),index.getX(i+2)],xs=ids.map(j=>uv.getX(j)*size),ys=ids.map(j=>(source.flipY?1-uv.getY(j):uv.getY(j))*size);
        const d=(ys[1]-ys[2])*(xs[0]-xs[2])+(xs[2]-xs[1])*(ys[0]-ys[2]);if(Math.abs(d)<1e-7)continue;
        const xmin=clamp(Math.floor(Math.min(...xs)),0,size-1),xmax=clamp(Math.ceil(Math.max(...xs)),0,size-1),ymin=clamp(Math.floor(Math.min(...ys)),0,size-1),ymax=clamp(Math.ceil(Math.max(...ys)),0,size-1);
        const v=ids.map(j=>values[j]);
        for(let y=ymin;y<=ymax;y++)for(let x=xmin;x<=xmax;x++){
          const a=((ys[1]-ys[2])*(x+.5-xs[2])+(xs[2]-xs[1])*(y+.5-ys[2]))/d,b=((ys[2]-ys[0])*(x+.5-xs[2])+(xs[0]-xs[2])*(y+.5-ys[2]))/d,c=1-a-b;
          if(Math.min(a,b,c)<-.00001)continue;
          const at=y*size+x,k=at*4,r=original[k]/255,g=original[k+1]/255,blue=original[k+2]/255,lum=.2126*r+.7152*g+.0722*blue;
          const field=name=>v[0][name]*a+v[1][name]*b+v[2][name]*c;
          let amount=field('eye')*smooth(.10,.24,lum),rgb=null,finishAmount=0;
          if(family==='qilin'){
            const leg=field('leg'),skin=(1-smooth(.065,.14,r-blue))*(1-smooth(.075,.13,r-g));
            const scales=smooth(.008,.10,alpha(options.pack?.maskTexture,x,y,size)),mane=field('mane')*(1-smooth(.14,.24,r-blue));
            if(scales>.02){rgb=ramp('gold',lum);amount*=scales;}
            else if(mane>.08&&r-blue>.015){rgb=ramp('gold',lum);amount*=mane*.92;}
            else{rgb=ramp('green',lum);amount*=Math.max(skin,leg);}
            // Coloured inner-ear skin and existing gold/brown horns are
            // accents, not body coat, and are retained from the source.
            amount*=Math.max(1-smooth(.085,.15,r-g),leg);
          }else if(family==='tiger'){
            const contrast=tigerLight?Math.max(0,(tigerLight[at]-lum)/Math.max(.15,tigerLight[at])):1;
            const stripe=tigerStripe(r,g,blue,lum,stage)*(stage===1?1:smooth(.016,.095,contrast));
            rgb=stage===1?[18+lum*30,20+lum*30,25+lum*30]:tigerCoat(lum,stripe);
            const warmBrow=field('brow')*smooth(.055,.13,r-blue)*(1-smooth(.15,.23,r-g));
            amount*=Math.max(coatAt(x,y),warmBrow)*.98;
            if(stage===1){
              // Keep the cub's amethyst forehead tuft and original pearl
              // coat, ears, bell and collar; only the purple coat markings
              // become charcoal. The existing fur mask protects eye ink.
              const crest=smooth(.31,.36,field('y'))*(1-smooth(.09,.14,Math.abs(field('x'))));
              amount*=stripe*(1-crest);
              const bell=field('bell')*(bellORM?smooth(.45,.72,bellORM[k+2]/255):0);
              if(bell>.001){
                // Keep the cut slit legible, while lifting the brass body's
                // baked shadows. Lower local metalness retains diffuse gold
                // when the scene has no image-based environment reflection.
                const slit=1-smooth(.035,.085,lum),gold=ramp('brass',clamp(.25+lum*.74));
                rgb=gold.map((v,j)=>mix(v,original[k+j],slit*.88));
                amount=Math.max(amount,bell*.995);finishAmount=bell;
              }
            }else{
              const crown=field('crown')*(1-smooth(.20,.74,stripe))*.94;
              if(crown>.001){const purple=ramp('amethyst',clamp(.14+lum*.74));rgb=rgb.map((v,j)=>mix(v,purple[j],crown));}
            }
            if(stage===2){const noseDistance=Math.hypot((x/size*2048-1884)/40,(y/size*2048-711)/32);amount*=smooth(1.10,1.35,noseDistance);}
          }else{
            const gold=smooth(.10,.19,r-blue)*smooth(.025,.09,g-blue);
            const paleHornTip=stage===3?smooth(.77,.805,field('y'))*(1-smooth(.05,.14,blue-r)):0;
            const coral=Math.max(gold*field('horn'),paleHornTip);
            if(coral>.20){rgb=ramp('coral',lum);amount*=coral;}
            else{
              rgb=ramp('cyan',lum);amount*=1-field('belly');
              // Keep warm horn metal, teeth and claws separate. Blue/cyan
              // fins share the young dragon's palette but keep their values.
              amount*=1-gold;amount*=smooth(.025,.075,field('y'));
              const innerEar=smooth(.055,.13,r-g)*smooth(.04,.10,r-blue);amount*=1-innerEar;
            }
          }
          amount=clamp(amount);if(valid[at])amount=Math.min(coverage[at],amount);
          if(finishData){
            if(valid[at])finishAmount=Math.min(finishData[k+3]/255,finishAmount);
            finishData.set([89,41,6,Math.round(clamp(finishAmount)*255)],k);
          }
          coverage[at]=amount;valid[at]=1;for(let j=0;j<3;j++)textureData[k+j]=Math.round(clamp(rgb[j],0,255));textureData[k+3]=Math.round(amount*255);
        }
      }
      frames.push({mesh:part.name,vertices:p.count});
    }
    // Pad only unused UV gutters. A valid protected eye/ornament texel stays
    // untouched even when an adjoining island shares its packed boundary.
    const padded=textureData.slice(),paddedFinish=finishData?.slice();
    for(let y=1;y<size-1;y++)for(let x=1;x<size-1;x++){const at=y*size+x;if(valid[at])continue;let chosen=-1;for(const off of[-1,1,-size,size])if(valid[at+off]&&textureData[(at+off)*4+3]>0){chosen=at+off;break;}if(chosen>=0){padded.set(textureData.subarray(chosen*4,chosen*4+4),at*4);if(paddedFinish)paddedFinish.set(finishData.subarray(chosen*4,chosen*4+4),at*4);}}
    const paletteTexture=new T.DataTexture(padded,size,size,T.RGBAFormat);paletteTexture.colorSpace=T.SRGBColorSpace;paletteTexture.flipY=source.flipY;paletteTexture.generateMipmaps=true;paletteTexture.magFilter=T.LinearFilter;paletteTexture.minFilter=T.LinearMipmapLinearFilter;paletteTexture.needsUpdate=true;
    let covered=0,bellPixels=0;for(let i=3;i<padded.length;i+=4){if(padded[i]>64)covered++;if(paddedFinish?.[i]>64)bellPixels++;}
    let finishTexture=null;
    if(paddedFinish){finishTexture=new T.DataTexture(paddedFinish,size,size,T.RGBAFormat);finishTexture.name='tiger-bell-brass-finish-v147';finishTexture.colorSpace=T.NoColorSpace;finishTexture.flipY=source.flipY;finishTexture.generateMipmaps=true;finishTexture.magFilter=T.LinearFilter;finishTexture.minFilter=T.LinearMipmapLinearFilter;finishTexture.needsUpdate=true;}
    return{paletteTexture,finishTexture,status:{revision:144,family,stage,referenceStage:1,coveredPixels:covered,frames,...(family==='tiger'?{tigerRevision:147,bellFinishPixels:bellPixels,crown:stage>1}: {})},dispose(){paletteTexture.dispose();finishTexture?.dispose();}};
  }
  function build(mesh,options){
    const spec=options?.spec;if(!spec||(Number(spec.stage)<2&&spec.family!=='tiger')||!['qilin','tiger','dragon'].includes(spec.family)||!mesh?.material?.map)return null;
    const key=[spec.family,Math.min(3,Number(spec.stage)),spec.sha256||spec.file||spec.key,mesh.name,mesh.geometry.attributes.position.count].join(':');
    let entry=cache.get(key);if(!entry){const data=make(mesh,options);if(!data)return null;entry={data,refs:0};cache.set(key,entry);}entry.refs++;let disposed=false;
    return{...entry.data,dispose(){if(disposed)return;disposed=true;if(--entry.refs===0){entry.data.dispose();cache.delete(key);}}};
  }
  function upperLidColour(spec,colour){
    if(!colour||spec?.family!=='dragon'||Number(spec.stage)<2)return colour;
    return ramp('cyan',.2126*colour[0]+.7152*colour[1]+.0722*colour[2]).map(v=>v/255);
  }
  function sampledLidColour(spec,colour){
    // Adult eye masks intentionally protect their warm irises. A lid probe
    // may fall inside that protected area; only its covering fur is whitened.
    if(!colour||spec?.family!=='tiger'||Number(spec.stage)<2||colour[0]-colour[2]<.055||colour[0]-colour[1]<.01)return colour;
    return tigerCoat(.2126*colour[0]+.7152*colour[1]+.0722*colour[2]).map(v=>v/255);
  }
  function portrait(family,stage){
    const n=Math.max(1,Math.min(4,Math.round(Number(stage)||1)));
    if(['qilin','dragon'].includes(family)&&n>=2)return 'lineage-v144/portraits/'+family+'-'+Math.min(3,n)+'.preview.png';
    if(['rabbit','tiger','deer'].includes(family))return 'pet-refinement-v148/portraits/'+family+'-'+(family==='deer'?n:Math.min(3,n))+'.preview.png';
    return 'final-v120/portraits/'+family+'-'+n+'.preview.png';
  }
  global.SpiritPetLineagePalette=Object.freeze({version:144,build,upperLidColour,sampledLidColour,portrait});
})(typeof window!=='undefined'?window:globalThis);
