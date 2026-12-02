/* v144 / Three r160: individually painted, overlapping cyan-pearl scales.
 * The plate field lives in the resting body's longitudinal/circumferential
 * coordinates, then is baked into the existing UV islands. No source mesh,
 * atlas, material or animation is edited. Only the two adult dragon forms opt in.
 */
(function(global){
  'use strict';
  const round=Math.round,sqrt=Math.sqrt,exp=Math.exp,floor=Math.floor,abs=Math.abs;
  const cache=new Map(),clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,mix=(a,b,t)=>a+(b-a)*t;
  const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
  const hash=(x,y)=>{const v=Math.sin(x*127.1+y*311.7+74.7)*43758.5453;return v-Math.floor(v);};
  const plateDefinitions=[];
  for(let row=-4;row<96;row++)plateDefinitions[row+4]=Array.from({length:18},(_,column)=>{const seed=hash(column,row);return{seed,width:.54+(seed-.5)*.025,depth:.62+(hash(column+8,row-3)-.5)*.035,id:row*18+column};});
  const plateResult={shade:1,height:.5,cool:0,id:0};
  function texture(T,data,size,flipY,color=false){
    const value=new T.DataTexture(data,size,size,T.RGBAFormat);value.flipY=flipY;
    value.colorSpace=color?T.SRGBColorSpace:T.NoColorSpace;value.generateMipmaps=true;
    value.magFilter=T.LinearFilter;value.minFilter=T.LinearMipmapLinearFilter;value.needsUpdate=true;return value;
  }
  function sourcePixels(map,size){
    const canvas=global.document?.createElement?.('canvas'),ctx=canvas?.getContext?.('2d',{willReadFrequently:true});
    if(!ctx||!map?.image)return null;canvas.width=canvas.height=size;ctx.drawImage(map.image,0,0,size,size);
    const pixels=ctx.getImageData(0,0,size,size).data;canvas.width=canvas.height=1;return pixels;
  }
  // Blur only colour, not coverage. This removes the old fine painted outlines
  // before a new plate is painted; the dragon's broad cool shadow remains.
  function softenedColour(pixels,size,radius){
    const row=new Float32Array(size*size*3),out=new Float32Array(size*size*3),span=radius*2+1;
    for(let y=0;y<size;y++)for(let k=0;k<3;k++){
      let sum=0;for(let x=-radius;x<=radius;x++)sum+=pixels[(y*size+clamp(x,0,size-1))*4+k];
      for(let x=0;x<size;x++){row[(y*size+x)*3+k]=sum/span;const right=x+radius+1<size?x+radius+1:size-1,left=x-radius>=0?x-radius:0;sum+=pixels[(y*size+right)*4+k]-pixels[(y*size+left)*4+k];}
    }
    for(let x=0;x<size;x++)for(let k=0;k<3;k++){
      let sum=0;for(let y=-radius;y<=radius;y++)sum+=row[(clamp(y,0,size-1)*size+x)*3+k];
      for(let y=0;y<size;y++){out[(y*size+x)*3+k]=sum/span;const bottom=y+radius+1<size?y+radius+1:size-1,top=y-radius>=0?y-radius:0;sum+=row[(bottom*size+x)*3+k]-row[(top*size+x)*3+k];}
    }
    return out;
  }
  function plateAt(u,v){
    // Paint tailward plates first and the next headward row on top. Each
    // rounded lower lip is an individual curve with its own modest variation.
    for(let row=floor(v)+1;row>=floor(v)-1;row--){
      const stagger=(row&1)*.5,column=round(u-stagger),periodicColumn=((column%18)+18)%18;
      const plate=plateDefinitions[row+4]?.[periodicColumn];if(!plate)continue;
        const x=(u-column-stagger)/plate.width,y=v-row;
        if(abs(x)>1.001||y>.62)continue;
        const lip=-.18-plate.depth*sqrt(x*x>1?0:1-x*x);
        const distance=y-lip;if(distance<0)continue;
        const edgeDistance=distance/.055,rimDistance=(distance-.097)/.064;
        const edge=exp(-edgeDistance*edgeDistance),rim=exp(-rimDistance*rimDistance);
        const dome=(1-x*x)*smooth(0,.28,distance)*(1-smooth(.52,.88,y+.18));
        const shade=.94-.18*edge+.11*rim+.105*dome-.052*smooth(.2,.65,y)+(plate.seed-.5)*.032;
        // Broad pearl reflection at the rounded tip, with a very faint blue
        // transition into the shallow overlap. No high-frequency noise.
        plateResult.id=plate.id;plateResult.shade=shade;plateResult.height=.48+.13*dome+.10*rim-.13*edge;plateResult.cool=.016*edge+.010*(1-clamp(dome));return plateResult;
    }
    plateResult.id=-999;plateResult.shade=.91;plateResult.height=.43;plateResult.cool=.025;return plateResult;
  }
  function buildData(mesh,options){
    const T=options.THREE,spec=options.spec,size=/forearm/i.test(mesh.name)?512:1024,maskSize=size/2,meshes=options.meshes||[mesh],flipY=mesh.material.map.flipY;
    const original=sourcePixels(mesh.material.map,size);if(!original)return null;
    const colour=softenedColour(original,size,9),coverage=new Float32Array(size*size),heights=new Float32Array(size*size),valid=new Uint8Array(size*size);
    const painted=new Uint8Array(size*size*4),detail=new Uint8Array(size*size*4),normals=new Uint8Array(size*size*4),mask=new Uint8Array(maskSize*maskSize*4),ids=new Set();heights.fill(.5);
    const point=new T.Vector3(),normal=new T.Vector3(),radial=new T.Vector3(),axis=new T.Vector3(),across=new T.Vector3(),up=new T.Vector3();
    let sourceTriangles=0,eligibleTriangles=0;
    function coordinates(source){
      const g=source.geometry,p=g.attributes.position,n=g.attributes.normal,w=g.attributes.skinWeight,j=g.attributes.skinIndex,bones=source.skeleton.bones;
      const at=name=>{const bone=bones.find(b=>b.name===name);return bone?source.worldToLocal(bone.getWorldPosition(new T.Vector3())):null;};
      const head=at('Head')||new T.Vector3(0,.73,.36),body=at('Hips')||new T.Vector3(0,.16,-.08);
      const chain=['Tail04','Tail03','Tail02','Tail01','Hips','Spine01','Spine02','Spine03','Spine04'].map(at).filter(Boolean),segments=[];let length=0;
      for(let i=1;i<chain.length;i++){const delta=chain[i].clone().sub(chain[i-1]),span=delta.length();if(span<1e-5)continue;segments.push({start:chain[i-1],delta,span,startDistance:length});length+=span;}
      const arms=/forearm/i.test(source.name),values=[];
      for(let i=0;i<p.count;i++){
        point.fromBufferAttribute(p,i);normal.fromBufferAttribute(n,i).normalize();let faceWeight=0,footWeight=0;
        for(let k=0;k<4;k++){const name=bones[j.getComponent(i,k)]?.name||'',weight=w.getComponent(i,k);if(/head|eyelid|jaw|horn|mane/i.test(name))faceWeight+=weight;if(/foot|toe|hoof|paw/i.test(name))footWeight+=weight;}
        const band=smooth(body.y-.115,body.y-.06,point.y)*(1-smooth(head.y-.125,head.y-.075,point.y));
        const side=Math.max(smooth(.27,.62,Math.abs(normal.x)),smooth(.20,.58,-normal.z));
        let amount=band*side*(1-smooth(.18,.62,faceWeight))*(1-smooth(.04,.4,footWeight));
        const belly=(1-smooth(.075,.12,Math.abs(point.x+.03)))*smooth(.22,.29,point.z);amount*=1-belly;
        const ridge=(1-smooth(.025,.065,Math.abs(point.x)))*smooth(.10,.43,normal.y);amount*=1-ridge;
        if(arms)amount=smooth(.19,.245,point.y)*(1-smooth(.29,.34,point.z))*smooth(.16,.54,Math.abs(normal.x));
        let best=Infinity,closest=null,t=0;
        for(const segment of segments){const projection=clamp(point.clone().sub(segment.start).dot(segment.delta)/(segment.span*segment.span));radial.copy(point).sub(segment.start).addScaledVector(segment.delta,-projection);const d=radial.lengthSq();if(d<best){best=d;closest=segment;t=projection;}}
        let u=0,v=0;
        if(closest){axis.copy(closest.delta).normalize();across.set(1,0,0).addScaledVector(axis,-axis.x).normalize();up.crossVectors(axis,across).normalize();radial.copy(point).sub(closest.start).addScaledVector(closest.delta,-t);
          u=Math.atan2(radial.dot(up),radial.dot(across))/Math.PI*.5*18;v=(closest.startDistance+closest.span*t)/.033;}
        values.push({amount:clamp(amount),u,v});
      }
      return values;
    }
    for(const source of meshes){
      const geometry=source.geometry,uv=geometry?.attributes.uv,index=geometry?.index;if(!uv||!index||!geometry.attributes.skinWeight)continue;
      source.updateWorldMatrix(true,false);const data=coordinates(source);
      for(let i=0;i<index.count;i+=3){
        sourceTriangles++;const vertices=[index.getX(i),index.getX(i+1),index.getX(i+2)],items=vertices.map(id=>data[id]);if(items.some(item=>item.amount>=.002))eligibleTriangles++;
        const x=vertices.map(id=>uv.getX(id)*size),y=vertices.map(id=>(flipY?1-uv.getY(id):uv.getY(id))*size);
        const denominator=(y[1]-y[2])*(x[0]-x[2])+(x[2]-x[1])*(y[0]-y[2]);if(Math.abs(denominator)<1e-7)continue;
        const minX=clamp(Math.floor(Math.min(...x)),0,size-1),maxX=clamp(Math.ceil(Math.max(...x)),0,size-1),minY=clamp(Math.floor(Math.min(...y)),0,size-1),maxY=clamp(Math.ceil(Math.max(...y)),0,size-1);
        const us=items.map(item=>item.u);for(let k=1;k<3;k++){while(us[k]-us[0]>9)us[k]-=18;while(us[k]-us[0]<-9)us[k]+=18;}
        for(let py=minY;py<=maxY;py++)for(let px=minX;px<=maxX;px++){
          const a=((y[1]-y[2])*(px+.5-x[2])+(x[2]-x[1])*(py+.5-y[2]))/denominator,b=((y[2]-y[0])*(px+.5-x[2])+(x[0]-x[2])*(py+.5-y[2]))/denominator,c=1-a-b;
          if(a<-.0001||b<-.0001||c<-.0001)continue;const at=py*size+px;
          let amount=items[0].amount*a+items[1].amount*b+items[2].amount*c;
          // Soft colour classification protects the cream ventral plates,
          // gold, and blue fins without tracing old high-contrast scale lines.
          const r=colour[at*3]/255,g=colour[at*3+1]/255,blue=colour[at*3+2]/255;
          amount*=(1-smooth(.035,.10,r-blue))*(1-smooth(.085,.19,blue-r));
          if(valid[at])amount=Math.min(coverage[at],amount);
          coverage[at]=amount;valid[at]=1;
          if(amount<=.002)continue;
          const u=us[0]*a+us[1]*b+us[2]*c,v=items[0].v*a+items[1].v*b+items[2].v*c,plate=plateAt(u,v);ids.add(plate.id);heights[at]=plate.height;
          // The user's approved infant dragon supplies the family palette:
          // turquoise shadows, lake-cyan body and slightly silver-blue lips.
          // Broad original light/shadow is retained, old tiny outlines are not.
          const luminance=r*.2126+g*.7152+blue*.0722,base=clamp(luminance*.88+.065,.10,.97);
          const dark=[.035,.28,.34],middle=[.13,.70,.74],light=[.53,.92,.94];
          const rgb=base<.5?dark.map((v,k)=>mix(v,middle[k],base*2)):middle.map((v,k)=>mix(v,light[k],(base-.5)*2));
          for(let k=0;k<3;k++)painted[at*4+k]=round(clamp(rgb[k]*plate.shade)*255);
        }
      }
    }
    let covered=0,weight=0;
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const at=y*size+x,rgba=at*4,alpha=coverage[at],byte=round(alpha*255);
      painted[rgba+3]=byte;detail[rgba]=detail[rgba+1]=detail[rgba+2]=128;detail[rgba+3]=byte;
      normals[rgba]=normals[rgba+1]=128;normals[rgba+2]=255;normals[rgba+3]=byte;
      if(alpha<=.002)continue;
      const left=x>0?at-1:at,right=x<size-1?at+1:at,top=y>0?at-size:at,bottom=y<size-1?at+size:at,own=heights[at];
      const h0=coverage[left]>.02?heights[left]:own,h1=coverage[right]>.02?heights[right]:own,h2=coverage[top]>.02?heights[top]:own,h3=coverage[bottom]>.02?heights[bottom]:own;
      const dx=(h1-h0)*2.6,dy=(h3-h2)*2.6,length=sqrt(dx*dx+dy*dy+1);
      normals[rgba]=round((-.5*dx/length+.5)*255);normals[rgba+1]=round((-.5*dy/length+.5)*255);normals[rgba+2]=round((.5/length+.5)*255);
      if(alpha>.02)covered++;weight+=alpha;
    }
    if(!covered)return null;
    // Existing atlas islands are numerous. Pad into truly unoccupied texels
    // instead of eroding their edges: erosion exposed an old-colour triangle
    // seam after repainting. Valid protected texels are never overwritten.
    const padding=new Int32Array(size*size);padding.fill(-1);
    for(let at=0;at<valid.length;at++)if(!valid[at])for(const donor of [at-size,at+size,at-1,at+1])if(donor>=0&&donor<valid.length&&valid[donor]&&coverage[donor]>.02){padding[at]=donor;break;}
    for(let at=0;at<valid.length;at++)if(!valid[at]){
      let donor=padding[at];if(donor<0)for(const n of [at-size,at+size,at-1,at+1])if(n>=0&&n<valid.length&&padding[n]>=0){donor=padding[n];break;}
      if(donor>=0)for(let k=0;k<4;k++){painted[at*4+k]=painted[donor*4+k];detail[at*4+k]=detail[donor*4+k];normals[at*4+k]=normals[donor*4+k];}
    }
    for(let y=0;y<maskSize;y++)for(let x=0;x<maskSize;x++){
      let alpha=0;for(let j=0;j<2;j++)for(let i=0;i<2;i++)alpha+=painted[((y*2+j)*size+x*2+i)*4+3]/4;
      mask.set([255,255,255,Math.round(alpha)],(y*maskSize+x)*4);
    }
    const detailTexture=texture(T,detail,size,flipY),normalTexture=texture(T,normals,size,flipY),maskTexture=texture(T,mask,maskSize,flipY),replacementTexture=texture(T,painted,size,flipY,true);
    let disposed=false;
    return{kind:'scales',width:size,height:size,detailTexture,normalTexture,maskTexture,replacementTexture,
      params:{detailStrength:0,replacementStrength:.98,sourceNormalSuppression:.88,normalStrength:.72,roughness:.39,specularStrength:.17,sheenStrength:0,tint:[.69,.94,1],clearcoat:.15},
      status:{sourceTriangles,eligibleTriangles,coveredPixels:covered,coverage:weight/(size*size),space:'rest-surface-individual-plates',detailSize:size,maskSize,plateCount:ids.size-(ids.has(-999)?1:0),plateRows:new Set([...ids].filter(id=>id!==-999).map(id=>floor(id/18))).size,repainted:true},
      dispose(){if(disposed)return;disposed=true;detailTexture.dispose();normalTexture.dispose();maskTexture.dispose();replacementTexture.dispose();}};
  }
  function build(mesh,options={}){
    const spec=options.spec;if(!options.THREE||spec?.family!=='dragon'||Number(spec.stage)<3||!mesh?.material?.map||!mesh.isSkinnedMesh||/inner shoulder/i.test(mesh.material.name))return null;
    const key=[spec.sourceSha256,spec.derivedRevision,mesh.name,mesh.geometry.attributes.position.count,(options.meshes||[mesh]).length].join(':');
    let entry=cache.get(key);if(!entry){const data=buildData(mesh,options);if(!data)return null;entry={data,refs:0};cache.set(key,entry);}entry.refs++;let disposed=false;
    return{...entry.data,dispose(){if(disposed)return;disposed=true;if(--entry.refs===0){entry.data.dispose();cache.delete(key);}}};
  }
  global.SpiritPetDragonScales=Object.freeze({version:144,build});
})(typeof window!=='undefined'?window:globalThis);
