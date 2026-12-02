/* v153 / Three r160: pearl down, champagne-gold silk and jade-inlaid moon gold.
 * This is a derived material, fitted to the supplied rabbit's actual surface.
 * Source GLBs, atlas pixels, UVs, rig, eyes and ribbon motion are not rewritten.
 * finish RGBA = roughness, metalness, sheen, local material coverage. */
(function(global){
  'use strict';
  const {max,min,abs,floor,ceil,round,hypot,sin,atan2,PI}=Math;
  const cache=new Map(),clamp=(v,a=0,b=1)=>max(a,min(b,v)),mix=(a,b,t)=>a+(b-a)*t;
  const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
  const EYES=[[[1975,160,42,55],[640,1480,47,48]],[[1100,782,52,58],[1170,1060,65,41]],[[838,1535,35,37],[1135,2000,47,58]]];
  const NOSES=[[1745,1643,25,22],[1878,1065,28,25],[1735,1095,34,29]];
  const FLOWERS={
    2:[[.014,.209,.305,.052,.053,.031]],
    3:[[.239,.288,-.076,.047,.052,.041],[.279,.315,-.105,.037,.035,.033],[-.274,.137,-.007,.034,.037,.035],[-.144,-.033,.142,.043,.040,.029],[.231,-.034,.082,.049,.040,.035],[.030,-.057,.254,.053,.048,.027]]
  };
  function pixels(image,size){
    if(!image?.width)return null;
    const canvas=global.document?.createElement?.('canvas'),ctx=canvas?.getContext?.('2d',{willReadFrequently:true});if(!ctx)return null;
    canvas.width=canvas.height=size;ctx.drawImage(image,0,0,size,size);const value=ctx.getImageData(0,0,size,size).data;canvas.width=canvas.height=1;return value;
  }
  function dataPixels(texture){const im=texture?.image;if(!im)return null;return ArrayBuffer.isView(im.data)?{data:im.data,width:im.width,height:im.height}:{data:pixels(im,im.width),width:im.width,height:im.width};}
  function boxBlur(source,size,radius=2){
    const tmp=new Float32Array(source.length),out=new Float32Array(source.length),diameter=radius*2+1;
    for(let y=0;y<size;y++)for(let k=0;k<3;k++){
      let sum=0;for(let x=-radius;x<=radius;x++)sum+=source[(y*size+clamp(x,0,size-1))*4+k];
      for(let x=0;x<size;x++){tmp[(y*size+x)*4+k]=sum/diameter;sum+=source[(y*size+clamp(x+radius+1,0,size-1))*4+k]-source[(y*size+clamp(x-radius,0,size-1))*4+k];}
    }
    for(let x=0;x<size;x++)for(let k=0;k<3;k++){
      let sum=0;for(let y=-radius;y<=radius;y++)sum+=tmp[(clamp(y,0,size-1)*size+x)*4+k];
      for(let y=0;y<size;y++){out[(y*size+x)*4+k]=sum/diameter;sum+=tmp[(clamp(y+radius+1,0,size-1)*size+x)*4+k]-tmp[(clamp(y-radius,0,size-1)*size+x)*4+k];}
    }
    return out;
  }
  function uvProtection(stage,x,y,size){
    let keep=1;for(const[cx,cy,rx,ry]of[...EYES[stage-1],NOSES[stage-1]])keep=min(keep,smooth(1.88,2.14,hypot((x/size*2048-cx)/rx,(y/size*2048-cy)/ry)));
    return keep;
  }
  function pigment(source,size,u,v){
    const x=clamp(floor(u*size),0,size-1),y=clamp(floor(v*size),0,size-1),at=(y*size+x)*4;
    return[source[at]/255,source[at+1]/255,source[at+2]/255];
  }
  function fieldValues(mesh,model,stage,source,size){
    const g=mesh.geometry,p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv,index=g.index;
    const groups=[],byPosition=new Map(),groupOf=new Uint32Array(p.count),out=[];
    const authored=new Set(model.userData.petMotionSpec?.ribbonMotion?.surfaceVertices||[]);
    for(let i=0;i<p.count;i++){
      const key=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>round(v*1e6)).join(',');let id=byPosition.get(key);
      if(id===undefined){id=groups.length;byPosition.set(key,id);groups.push({hint:0,neighbours:new Set()});}groupOf[i]=id;
      const[r,green,b]=pigment(source,size,uv.getX(i),mesh.material.map.flipY?1-uv.getY(i):uv.getY(i));
      const pink=smooth(.13,.27,r-green)*smooth(.08,.18,r-b),value=authored.has(i)?1:pink;
      groups[id].hint=max(groups[id].hint,value);
    }
    for(let i=0;i<index.count;i+=3){const ids=[index.getX(i),index.getX(i+1),index.getX(i+2)].map(id=>groupOf[id]);for(let j=0;j<3;j++)for(let k=0;k<3;k++)if(ids[j]!==ids[k])groups[ids[j]].neighbours.add(ids[k]);}
    for(let pass=0;pass<2;pass++){
      const next=groups.map(group=>{let sum=0;for(const id of group.neighbours)sum+=groups[id].hint;return max(group.hint,.78*sum/max(1,group.neighbours.size));});groups.forEach((g,i)=>g.hint=next[i]);
    }
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i),nz=n?.getZ(i)||0;
      const earFloor=[.32,.28,.31][stage-1],earFront=[-.01,.13,.025][stage-1];
      const ear=smooth(earFloor-.13,earFloor-.09,y)*(1-smooth(stage===2?.21:.20,stage===2?.25:.24,abs(x)));
      const innerEar=smooth(earFloor,earFloor+.055,y)*(stage===1?1:smooth(earFront-.015,earFront+.025,z))*smooth(.13,.64,nz);
      const ringRadius=stage===3?hypot((x-.006)/.23,(y-.295)/.205):0;
      const moon=stage===3?smooth(.63,.75,ringRadius)*(1-smooth(1.12,1.24,ringRadius))*smooth(-.23,-.205,z)*(1-smooth(-.080,-.055,z)):0;
      const goldRegion=stage===1?smooth(.13,.16,y)*(1-smooth(.28,.31,y))*smooth(.205,.23,z)*(1-smooth(.095,.14,abs(x))):
        stage===2?smooth(-.20,-.14,y)*(1-smooth(.01,.07,y))*smooth(.20,.26,z)*(1-smooth(.045,.095,abs(x))):
          smooth(-.31,-.25,y)*(1-smooth(-.075,-.025,y))*smooth(.16,.21,z)*(1-smooth(.08,.14,abs(x)));
      const outerSilk=stage===3?smooth(.20,.28,abs(x))*smooth(-.20,-.12,y)*(1-smooth(.22,.28,y))*(1-smooth(.04,.09,z)):0;
      let blossom=0;for(const[cx,cy,cz,rx,ry,rz]of FLOWERS[stage]||[])blossom=max(blossom,1-smooth(.65,1.45,hypot((x-cx)/rx,(y-cy)/ry,(z-cz)/rz)));
      const silk=max(smooth(.10,.42,groups[groupOf[i]].hint),outerSilk)*(1-ear)*(1-moon)*(1-blossom)*(1-goldRegion);
      out.push({x,y,z,nz,silk,moon,goldRegion,blossom,innerEar});
    }
    return out;
  }
  function ramp(light,low,mid,high){const t=clamp(light),a=t<.61?low:mid,b=t<.61?mid:high,w=t<.61?t/.61:(t-.61)/.39;return a.map((v,k)=>mix(v,b[k],w));}
  function texture(T,data,size,source,name,colour=false){
    const value=new T.DataTexture(data,size,size,T.RGBAFormat);value.name=name;value.colorSpace=colour?T.SRGBColorSpace:T.NoColorSpace;value.flipY=source.flipY;
    value.wrapS=source.wrapS;value.wrapT=source.wrapT;value.minFilter=T.LinearMipmapLinearFilter;value.magFilter=T.LinearFilter;value.generateMipmaps=true;value.needsUpdate=true;return value;
  }
  function make(mesh,options){
    const T=options.THREE||global.THREE,model=options.model,spec=options.spec,stage=min(3,spec.visualStage||spec.stage),size=512,source=mesh.material.map;
    const original=pixels(source.image,size);if(!original)return null;
    const fur=global.SpiritPetFur?.build(mesh,options);if(!fur)return null;
    const furMask=dataPixels(fur.maskTexture),oldDetail=dataPixels(fur.detailTexture),blur=boxBlur(original,size,2),total=size*size;
    const colours=new Uint8Array(total*4),detail=new Uint8Array(total*4),mask=new Uint8Array(total*4),finish=new Uint8Array(total*4),normal=new Uint8Array(total*4),height=new Float32Array(total),valid=new Uint8Array(total),kind=new Uint8Array(total);
    const coverage=new Float32Array(total),counts={fur:0,satin:0,gold:0,blossom:0,protected:0},ornament={jadeInlay:0,giltTrim:0},couturePacks=[];height.fill(.5);
    const mapAt=(image,x,y)=>((min(image.height-1,floor(y/size*image.height))*image.width+min(image.width-1,floor(x/size*image.width)))*4);
    let visited=0;
    for(const part of options.meshes||[mesh]){
      const g=part.geometry,p=g.attributes.position,uv=g.attributes.uv,index=g.index;if(!p||!uv||!index)continue;
      const values=fieldValues(part,model,stage,original,size),couture=global.SpiritPetRabbitCouture?.build(part,{model,spec,fields:values});
      if(couture)couturePacks.push(couture);
      for(let triangle=0;triangle<index.count;triangle+=3){
        const ids=[index.getX(triangle),index.getX(triangle+1),index.getX(triangle+2)],xs=ids.map(id=>uv.getX(id)*size),ys=ids.map(id=>(source.flipY?1-uv.getY(id):uv.getY(id))*size);
        const area=(ys[1]-ys[2])*(xs[0]-xs[2])+(xs[2]-xs[1])*(ys[0]-ys[2]);if(abs(area)<1e-7)continue;
        const xmin=clamp(floor(min(...xs)),0,size-1),xmax=clamp(ceil(max(...xs)),0,size-1),ymin=clamp(floor(min(...ys)),0,size-1),ymax=clamp(ceil(max(...ys)),0,size-1),vertices=ids.map(id=>values[id]);
        const centerX=clamp((xs[0]+xs[1]+xs[2])/3,0,size-1),centerY=clamp((ys[0]+ys[1]+ys[2])/3,0,size-1),centerFur=furMask.data[mapAt(furMask,centerX,centerY)+3]/255;
        for(let y=ymin;y<=ymax;y++)for(let x=xmin;x<=xmax;x++){
          const a=((ys[1]-ys[2])*(x+.5-xs[2])+(xs[2]-xs[1])*(y+.5-ys[2]))/area,b=((ys[2]-ys[0])*(x+.5-xs[2])+(xs[0]-xs[2])*(y+.5-ys[2]))/area,c=1-a-b;if(min(a,b,c)<-.00001)continue;
          const at=y*size+x,o=at*4,field=name=>vertices[0][name]*a+vertices[1][name]*b+vertices[2][name]*c;
          const r=original[o]/255,green=original[o+1]/255,blue=original[o+2]/255,lum=.2126*r+.7152*green+.0722*blue,blurLum=(blur[o]*.2126+blur[o+1]*.7152+blur[o+2]*.0722)/255;
          // The adult right-loop cap sits inside a padded eye UV rectangle,
          // although it is physically behind and outside the face. Its verified
          // cloth branch owns those texels; actual eye/ear surfaces stay protected.
          const loopCloth=stage===3&&field('silk')>.90&&field('blossom')<.05&&field('moon')<.05&&field('innerEar')<.05&&field('x')>.24&&field('y')>-.08&&field('y')<.24&&field('z')<.09;
          const protect=(loopCloth?1:uvProtection(stage,x+.5,y+.5,size))*smooth(.12,.25,lum),sampledFur=furMask.data[mapAt(furMask,x,y)+3]/255;
          const edge=1-smooth(.015,.14,min(a,b,c)),furAmount=max(sampledFur,centerFur*.78*edge*(1-field('innerEar')));
          const colouredGold=smooth(.12,.25,r-blue)*smooth(.035,.10,green-blue),petal=field('blossom');
          // The pendant's geometric guard includes the small silk tie below it.
          // Recover only its original pink cloth; the warm-gold pendant remains metal.
          const tieCloth=stage>1?field('goldRegion')*smooth(.13,.27,r-green)*smooth(.08,.18,r-blue)*(1-petal)*(1-field('moon')):0;
          const cloth=max(field('silk'),tieCloth),silk=cloth*(1-field('innerEar'))*(1-smooth(.85,.98,furAmount)*(1-smooth(.55,.80,cloth)));
          const gold=max(field('moon')*(1-petal),field('goldRegion')*smooth(.05,.15,r-blue)*smooth(0,.055,green-blue),colouredGold*(1-petal)*(1-field('innerEar')));
          let type=0,amount=0,rgb=[original[o],original[o+1],original[o+2]],roughness=.9,metalness=0,sheen=.075,h=.5;
          const px=field('x'),py=field('y'),pz=field('z');
          if(gold>.32){
            type=3;amount=gold*.98;roughness=.36;metalness=.62;sheen=.025;
            rgb=ramp(clamp((blurLum*.88+.10)*(.84+.16*abs(field('nz')))),[115,79,40],[219,180,109],[255,242,199]);
            const brush=sin((px*219+py*179+pz*83)*6.283)*.005;rgb=rgb.map(v=>v*(1+brush));h=.5+brush*.8;
            if(stage===3&&field('moon')>.42&&petal<.20){
              // A real inset follows the supplied elliptical ring. Its wide
              // pearl-jade body and narrow warm-gold rails read at game scale.
              const radius=hypot((px-.006)/.23,(py-.295)/.205),distance=abs(radius-.875);
              const inset=(1-smooth(.085,.109,distance))*field('moon');
              if(inset>.01){
                const pearl=ramp(clamp(blurLum*.91+.055),[132,137,155],[214,222,226],[249,247,233]);
                const angle=atan2((py-.295)/.205,(px-.006)/.23),phase=(angle/(PI*2)*8+16)%1;
                const lozenge=abs(radius-.875)/.023+min(phase,1-phase)/.065;
                const engraving=(1-smooth(.82,1.14,lozenge))*inset;
                const shadow=1-.11*smooth(.068,.087,distance)*(1-smooth(.087,.109,distance));
                rgb=rgb.map((v,k)=>mix(v,pearl[k]*shadow,inset));
                rgb=rgb.map((v,k)=>mix(v,[224,190,125][k],engraving*.82));
                roughness=mix(roughness,.24,inset);metalness=mix(metalness,.13,inset);sheen=.075;
                h+=inset*.009+engraving*.012;if(inset>.5)ornament.jadeInlay++;
              }
            }
          }else if(silk>.20){
            type=2;amount=smooth(.12,.48,silk);roughness=.24;metalness=.07;sheen=.29;
            // The source island's broad folds are retained, while its pale
            // UV-edge contamination is not amplified into chipped paint.
            const shade=clamp(blurLum*.92+.055),weave=sin((px*397+py*67+pz*211)*6.283)*sin((px*41-py*347+pz*139)*6.283)*.006;
            // Champagne-gold dye keeps the original folds and woven highlights.
            // A restrained gold-thread glint gives the silk lustre; bindings carry the stronger gilt finish.
            rgb=ramp(shade,[118,83,41],[229,194,128],[255,248,224]).map(v=>v*(1+weave));h=.5+weave*1.3;
            if(couture){
              const stitch=couture.sample(ids[0],ids[1],ids[2],a,b,c),gilt=clamp(max(stitch.gold||0,(stitch.thread||0)*.78));
              if(gilt>.001){
                const goldThread=ramp(clamp(shade*.66+.27),[132,87,34],[244,203,115],[255,249,218]);
                const recess=1-clamp(stitch.shade||0)*.22;
                rgb=rgb.map((v,k)=>mix(v*recess,goldThread[k],gilt));roughness=mix(roughness,.19,gilt);metalness=mix(metalness,.58,gilt);
                sheen=mix(sheen,.12,gilt);h+=gilt*.024;if(gilt>.45)ornament.giltTrim++;
              }
            }
          }else if(petal>.30){
            type=4;amount=petal*.65;roughness=.64;sheen=.075;
            rgb=ramp(clamp(blurLum*.9+.08),[168,98,94],[244,173,151],[255,228,203]);h=.5;
          }else if(furAmount>.015){
            type=1;amount=furAmount;roughness=.91;sheen=.065;
            // Keep broad, calm pearl-white areas. Tiny down is visible at
            // close range without the previous long, bright strand pattern.
            rgb=[0,1,2].map(k=>clamp(original[o+k]*.28+blur[o+k]*.72+(k===2?1.1:k===1?.4:0),0,255));
            if(edge>.05&&centerFur>.65){
              // Read a little inward only when a fur triangle edge contains
              // extra pink from an adjacent atlas island. Broad source
              // shading remains intact, including the eye-patch surrounds.
              const inside=(clamp(floor(mix(y,centerY,.22)),0,size-1)*size+clamp(floor(mix(x,centerX,.22)),0,size-1))*4;
              const stain=smooth(3,16,(rgb[0]-rgb[1])-(original[inside]-original[inside+1]))*edge;
              if(stain>.001)rgb=rgb.map((v,k)=>mix(v,original[inside+k],stain*.85));
            }
            const fibre=oldDetail.data[mapAt(oldDetail,x,y)]/255-.5;
            h=.5+fibre*.18+sin((px*487+py*57+pz*319)*6.283)*.008;
          }
          amount=clamp(amount*protect);if(valid[at]&&amount>coverage[at])continue;
          coverage[at]=amount;kind[at]=amount>.02?type:0;height[at]=h;valid[at]=1;visited++;
          for(let k=0;k<3;k++)colours[o+k]=round(rgb[k]);colours[o+3]=round(amount*255);
          const value=round(h*255);detail[o]=detail[o+1]=detail[o+2]=value;detail[o+3]=round(amount*255);
          mask[o]=255;mask[o+1]=250;mask[o+2]=245;mask[o+3]=round(amount*255);
          finish[o]=round(roughness*255);finish[o+1]=round(metalness*255);finish[o+2]=round(sheen*255);finish[o+3]=round(amount*255);
        }
      }
    }
    // Expand only into unused atlas gutters. Occupied eye, ear and ornament
    // texels never change ownership, even where unrelated islands touch.
    // Three pixels also protect the atlas under linear sampling and mipmaps.
    let frontier=valid.slice();
    for(let pass=0;pass<3;pass++){
      const next=frontier.slice(),updates=[];
      for(let y=1;y<size-1;y++)for(let x=1;x<size-1;x++){
        const at=y*size+x;if(frontier[at])continue;let chosen=-1;
        for(const off of[-1,1,-size,size])if(frontier[at+off]&&coverage[at+off]>.20){chosen=at+off;break;}
        if(chosen>=0){next[at]=1;updates.push([at,chosen]);}
      }
      for(const[at,chosen]of updates){for(const data of[colours,detail,mask,finish])data.set(data.subarray(chosen*4,chosen*4+4),at*4);coverage[at]=coverage[chosen];kind[at]=kind[chosen];height[at]=height[chosen];}frontier=next;
    }
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const at=y*size+x,o=at*4,h=height[at],sample=other=>other>=0&&other<total&&kind[other]===kind[at]?height[other]:h;
      const dx=(sample(x<size-1?at+1:-1)-sample(x?at-1:-1))*.55,dy=(sample(y<size-1?at+size:-1)-sample(y?at-size:-1))*.55,length=hypot(dx,dy,1);
      normal[o]=round((-dx/length*.5+.5)*255);normal[o+1]=round(((source.flipY?-dy:dy)/length*.5+.5)*255);normal[o+2]=round((1/length*.5+.5)*255);normal[o+3]=255;
      if(valid[at])counts[['protected','fur','satin','gold','blossom'][kind[at]]]++;
    }
    fur.dispose();
    const detailTexture=texture(T,detail,size,source,'rabbit-pearl-down-v153'),maskTexture=texture(T,mask,size,source,'rabbit-luxe-mask-v153'),normalTexture=texture(T,normal,size,source,'rabbit-luxe-normal-v153'),replacementTexture=texture(T,colours,size,source,'rabbit-luxe-colour-v153',true),finishTexture=texture(T,finish,size,source,'rabbit-luxe-finish-v153');
    let disposed=false;return{kind:'rabbit-luxe',width:size,height:size,detailTexture,maskTexture,normalTexture,replacementTexture,finishTexture,
      params:{detailStrength:.022,normalStrength:.09,specularStrength:.042,roughness:.91,sheenStrength:.065,tint:[1,.985,.965],replacementStrength:1,sourceNormalSuppression:.70},
      status:{revision:153,palette:'lustrous-champagne-gold-silk',family:'rabbit',visualStage:stage,width:size,height:size,regions:counts,ornament,couture:couturePacks.map(pack=>pack.getStatus()),visitedTexels:visited,sourceUnmodified:true,finishEncoding:'roughness-metalness-sheen-coverage',gutterPixels:3},
      dispose(){if(disposed)return;disposed=true;for(const t of[detailTexture,maskTexture,normalTexture,replacementTexture,finishTexture])t.dispose();}};
  }
  function build(mesh,options={}){
    const model=options.model,spec=options.spec||model?.userData.petFinal||model?.userData.petRestoredRabbit;
    if(spec?.family!=='rabbit'||!model?.userData.petRestoredRabbit||!mesh?.isSkinnedMesh||!mesh.material?.map)return null;
    const key=[min(3,spec.visualStage||spec.stage),spec.sha256||spec.sourceSha256||spec.file,mesh.name,mesh.geometry.attributes.position.count,spec.colorTexture||'',mesh.material.map.flipY].join(':');
    let entry=cache.get(key);if(!entry){const data=make(mesh,{...options,spec,model});if(!data)return null;entry={data,refs:0};cache.set(key,entry);}entry.refs++;
    let disposed=false;return{...entry.data,dispose(){if(disposed)return;disposed=true;if(--entry.refs===0){entry.data.dispose();cache.delete(key);}}};
  }
  function portrait(stage){const n=min(3,max(1,round(Number(stage)||1)));return 'rabbit-gold-v153/portraits/rabbit-'+n+'.preview.png';}
  global.SpiritPetRabbitLuxe=Object.freeze({version:153,build,portrait});
})(typeof window!=='undefined'?window:globalThis);
