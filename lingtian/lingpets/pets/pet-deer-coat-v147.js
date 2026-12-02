/* v148 / Three r160: shorten the supplied deer's actual body and nape tufts.
 * The v143 overlay was already absent; these are spikes in the source mesh.
 * Work on an instance-owned copy, retaining the original rig, UVs and weights. */
(function(global){
  'use strict';
  const states=new WeakMap(),clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
  const smooth=(a,b,n)=>{const t=clamp((n-a)/(b-a));return t*t*(3-2*t);};
  function napeWeight(x,y,z,ear,stage){
    // The source nape shares Head weights with the face. A narrow posterior
    // band is the only exception to head protection, and the ear envelope
    // remains protected. Separate antler islands never enter this band.
    const lower=stage===2?1.37:1.45,upper=stage===2?1.93:1.99;
    // The source awakening left ear is swept backward and has almost no Ear
    // bone weight. Its measured high/lateral envelope needs its own guard.
    const sourceEar=stage===2?
      smooth(1.74,1.80,y)*smooth(.06,.10,x)*(1-smooth(.78,.84,z)):
      smooth(1.80,1.86,y)*smooth(.07,.12,Math.abs(x))*smooth(.57,.63,z);
    return smooth(lower,lower+.10,y)*(1-smooth(upper,upper+.10,y))
      *smooth(.28,.40,z)*(1-smooth(stage===2?.72:.66,stage===2?.91:.84,z))
      *(1-smooth(.25,.40,Math.abs(x)))*(1-smooth(.03,.12,ear)*smooth(stage===2?1.77:1.78,stage===2?1.85:1.86,y))*(1-sourceEar);
  }
  function refine(source,T,stage){
    const g=source.geometry,p=g.attributes.position,index=g.index,joints=g.attributes.skinIndex,weights=g.attributes.skinWeight;
    const groups=[],lookup=new Map(),groupOf=new Uint32Array(p.count);
    for(let i=0;i<p.count;i++){
      const xyz=[p.getX(i),p.getY(i),p.getZ(i)],key=xyz.map(n=>Math.round(n*100000)).join(',');let id=lookup.get(key);
      if(id===undefined){id=groups.length;lookup.set(key,id);groups.push({p:xyz,original:xyz.slice(),ids:[],adj:new Set(),head:0,ear:0,lower:0,tail:0,weight:0,nape:0,component:-1});}
      const group=groups[id];group.ids.push(i);groupOf[i]=id;
      for(let k=0;k<4;k++){const name=source.skeleton.bones[joints.getComponent(i,k)]?.name||'',w=weights.getComponent(i,k);if(/^Head$|Ear|Eyelid/i.test(name))group.head=Math.max(group.head,w);if(/Ear|Eyelid/i.test(name))group.ear=Math.max(group.ear,w);if(/Lower|Hoof/i.test(name))group.lower=Math.max(group.lower,w);if(/Tail/i.test(name))group.tail=Math.max(group.tail,w);}
    }
    for(let i=0;i<index.count;i+=3){const ids=[index.getX(i),index.getX(i+1),index.getX(i+2)].map(id=>groupOf[id]);for(const a of ids)for(const b of ids)if(a!==b)groups[a].adj.add(b);}
    const remaining=new Set(groups.map((_,i)=>i)),components=[];
    while(remaining.size){const seed=remaining.values().next().value,list=[seed];remaining.delete(seed);for(let i=0;i<list.length;i++)for(const n of groups[list[i]].adj)if(remaining.delete(n))list.push(n);
      const id=components.length;for(const n of list)groups[n].component=id;const xs=list.map(n=>groups[n].p[0]),ys=list.map(n=>groups[n].p[1]),zs=list.map(n=>groups[n].p[2]);components.push({ids:list,min:[Math.min(...xs),Math.min(...ys),Math.min(...zs)],max:[Math.max(...xs),Math.max(...ys),Math.max(...zs)]});}
    const largest=components.reduce((best,c,i)=>c.ids.length>components[best].ids.length?i:best,0),removed=new Set();let removedIslands=0;
    for(const [id,component]of components.entries()){
      // Loose little body tufts are distinct from the antlers, face, ears,
      // tail and eyelid surfaces. Only the source awakening coat has them.
      if(stage===2&&id!==largest&&component.ids.length<80&&component.min[1]>.80&&component.max[1]<1.64){for(const n of component.ids)removed.add(n);removedIslands++;}
    }
    const headBottom=stage===2?1.62:1.72,neckTop=stage===2?1.73:1.82,bodyTop=stage===2?1.54:1.63;
    for(const group of groups){
      if(group.component!==largest)continue;const[x,y,z]=group.original;
      const neck=smooth(1.04,1.17,y)*(1-smooth(headBottom,neckTop,y))*smooth(.42,.62,z);
      const trunk=smooth(.80,.94,y)*(1-smooth(bodyTop,bodyTop+.08,y))*(1-smooth(.43,.68,z));
      group.weight=Math.max(neck,trunk*.60)*(1-smooth(.06,.38,group.head))*(1-smooth(.08,.30,group.lower))*(1-smooth(.08,.30,group.tail));
      group.nape=napeWeight(x,y,z,group.ear,stage);
    }
    // Welded adjacency avoids cracks at UV seams. The bounded movement removes
    // the protruding ends without resizing the chest, legs or source pose.
    for(let pass=0;pass<24;pass++){
      const next=groups.map(group=>group.p.slice());
      for(let i=0;i<groups.length;i++){
        const group=groups[i];if(group.weight<.001||!group.adj.size)continue;
        const average=[0,0,0];for(const id of group.adj)for(let k=0;k<3;k++)average[k]+=groups[id].p[k]/group.adj.size;
        for(let k=0;k<3;k++)next[i][k]+= (average[k]-group.p[k])*.50*group.weight;
        const delta=next[i].map((n,k)=>n-group.original[k]),span=Math.hypot(...delta),limit=.096*group.weight;
        if(span>limit)for(let k=0;k<3;k++)next[i][k]=group.original[k]+delta[k]*limit/span;
      }
      groups.forEach((group,i)=>group.p=next[i]);
    }
    // A small rest-shape tether keeps the source's tiny attached tufts from
    // collapsing to zero-area triangles while their long tips remain tucked in.
    for(const group of groups)if(group.weight>0)for(let k=0;k<3;k++)group.p[k]=group.p[k]*.96+group.original[k]*.04;
    // Keep the approved v147 body exactly. Fair the new nape as a separate
    // local pass so no change propagates into the flanks or protected head.
    for(const group of groups)group.base=group.p.slice();
    const cross=(a,b,c)=>{const u=b.map((n,k)=>n-a[k]),v=c.map((n,k)=>n-a[k]);return[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];},faces=[];
    for(let i=0;i<index.count;i+=3){const face=[index.getX(i),index.getX(i+1),index.getX(i+2)].map(id=>groups[groupOf[id]]);if(!face.some(group=>group.nape>.001))continue;const area=Math.hypot(...cross(...face.map(group=>group.base)));if(area>1e-10)faces.push({face,area});}
    // A source hair flap may legitimately turn as it lies down. Constrain each
    // small fairing step against its previous orientation, rather than pinning
    // its original outward direction and leaving a spike in the silhouette.
    let constrainedVertices=0,minimumStepAlignment=1;
    for(let pass=0;pass<56;pass++){
      for(const group of groups){group.previous=group.p.slice();group.gain=1;}
      const references=faces.map(({face,area})=>({face,area,n:cross(...face.map(group=>group.previous))}));
      for(const group of groups){
        group.candidate=group.previous.slice();if(group.nape<.001||!group.adj.size)continue;
        const average=[0,0,0];for(const id of group.adj)for(let k=0;k<3;k++)average[k]+=groups[id].previous[k]/group.adj.size;
        for(let k=0;k<3;k++)group.candidate[k]+=(average[k]-group.previous[k])*.35*group.nape;
        const delta=group.candidate.map((n,k)=>n-group.original[k]),span=Math.hypot(...delta),limit=Math.max(.096*group.weight,.096*group.nape);
        if(span>limit)for(let k=0;k<3;k++)group.candidate[k]=group.original[k]+delta[k]*limit/span;
        group.p=group.candidate.slice();
      }
      for(let search=0;search<24;search++){
        const constrained=new Set();for(const {face,n,area}of references){const q=cross(...face.map(group=>group.p)),dot=q[0]*n[0]+q[1]*n[1]+q[2]*n[2];if(dot<=Math.hypot(...n)**2*.015||Math.hypot(...q)<area*.002)for(const group of face)if(group.nape>.001)constrained.add(group);}
        if(!constrained.size)break;constrainedVertices=Math.max(constrainedVertices,constrained.size);
        for(const group of constrained){group.gain=search===23?0:group.gain*.5;group.p=group.previous.map((n,k)=>n+(group.candidate[k]-n)*group.gain);}
      }
      for(const{face,n}of references){const q=cross(...face.map(group=>group.p)),alignment=(q[0]*n[0]+q[1]*n[1]+q[2]*n[2])/(Math.hypot(...q)*Math.hypot(...n)||1);minimumStepAlignment=Math.min(minimumStepAlignment,alignment);}
    }
    for(const group of groups)group.weight=Math.max(group.weight,group.nape);
    const geometry=g.clone(),position=geometry.attributes.position,keep=[],napeWeights=new Float32Array(p.count);let maxMovement=0,changedVertices=0,napeVertices=0;
    for(const group of groups){const movement=Math.hypot(...group.p.map((n,k)=>n-group.original[k]));maxMovement=Math.max(maxMovement,movement);if(movement>1e-6)changedVertices+=group.ids.length;for(const id of group.ids)position.setXYZ(id,...group.p);}
    for(const group of groups)if(group.nape>0)for(const id of group.ids){napeWeights[id]=group.nape;napeVertices++;}
    geometry.userData.petDeerNapeWeights=napeWeights;
    for(let i=0;i<index.count;i+=3){const ids=[index.getX(i),index.getX(i+1),index.getX(i+2)];if(!ids.some(id=>removed.has(groupOf[id])))keep.push(...ids);}
    geometry.setIndex(new T.BufferAttribute(new index.array.constructor(keep),1));position.needsUpdate=true;
    const sums=groups.map(()=>[0,0,0]);for(let i=0;i<keep.length;i+=3){const ids=keep.slice(i,i+3).map(id=>groupOf[id]),[a,b,c]=ids.map(id=>groups[id].p),ab=b.map((n,k)=>n-a[k]),ac=c.map((n,k)=>n-a[k]),n=[ab[1]*ac[2]-ab[2]*ac[1],ab[2]*ac[0]-ab[0]*ac[2],ab[0]*ac[1]-ab[1]*ac[0]];for(const id of ids)for(let k=0;k<3;k++)sums[id][k]+=n[k];}
    const normal=geometry.attributes.normal;groups.forEach((group,i)=>{if(group.weight<.001)return;const length=Math.hypot(...sums[i])||1;for(const id of group.ids){const source=[normal.getX(id),normal.getY(id),normal.getZ(id)],v=source.map((n,k)=>n+(sums[i][k]/length-n)*smooth(.02,.20,group.weight)),l=Math.hypot(...v)||1;normal.setXYZ(id,...v.map(n=>n/l));}});normal.needsUpdate=true;
    geometry.computeBoundingSphere();geometry.computeBoundingBox();
    return{geometry,status:{sourceVertices:p.count,sourceTriangles:index.count/3,removedTuftIslands:removedIslands,removedTriangles:(index.count-keep.length)/3,smoothedVertices:changedVertices,napeVertices,constrainedNapeVertices:constrainedVertices,minimumNapeStepAlignment:minimumStepAlignment,maximumMovement:maxMovement,originalRigAndUV:true}};
  }
  const coatCache=new Map();
  function coatField(mesh,stage){
    const g=mesh.geometry,p=g.attributes.position,n=g.attributes.normal,si=g.attributes.skinIndex,sw=g.attributes.skinWeight;
    return Array.from({length:p.count},(_,i)=>{
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);let head=0,lower=0,tail=0;
      for(let k=0;k<4;k++){const name=mesh.skeleton.bones[si.getComponent(i,k)]?.name||'',w=sw.getComponent(i,k);if(/^Head$|Ear|Eyelid/i.test(name))head+=w;if(/Lower|Hoof/i.test(name))lower+=w;if(/Tail/i.test(name))tail+=w;}
      const bottom=stage===2?1.62:1.72,top=stage===2?1.73:1.82;
      const mask=Math.max(smooth(.80,.94,y)*(1-smooth(bottom,top,y))*(1-smooth(.06,.38,head))*(1-smooth(.08,.32,lower))*(1-smooth(.08,.32,tail)),g.userData.petDeerNapeWeights?.[i]||0);
      return{x,y,z,nx:n.getX(i),mask};
    });
  }
  function soften(source,size,radius){
    const temp=new Float32Array(source.length),out=new Float32Array(source.length),d=radius*2+1;
    for(let y=0;y<size;y++)for(let c=0;c<3;c++){let sum=0;for(let x=-radius;x<=radius;x++)sum+=source[(y*size+clamp(x,0,size-1))*4+c];for(let x=0;x<size;x++){temp[(y*size+x)*4+c]=sum/d;sum+=source[(y*size+clamp(x+radius+1,0,size-1))*4+c]-source[(y*size+clamp(x-radius,0,size-1))*4+c];}}
    for(let x=0;x<size;x++)for(let c=0;c<3;c++){let sum=0;for(let y=-radius;y<=radius;y++)sum+=temp[(clamp(y,0,size-1)*size+x)*4+c];for(let y=0;y<size;y++){out[(y*size+x)*4+c]=sum/d;sum+=temp[(clamp(y+radius+1,0,size-1)*size+x)*4+c]-temp[(clamp(y-radius,0,size-1)*size+x)*4+c];}}
    return out;
  }
  function ramp(t,lo,mid,hi){const a=t<.62?lo:mid,b=t<.62?mid:hi,f=t<.62?t/.62:(t-.62)/.38;return a.map((v,k)=>v+(b[k]-v)*f);}
  function createCoat(mesh,options){
    const T=options.THREE||global.THREE,stage=Math.min(3,options.spec.stage),size=512,source=mesh.material.map;
    const canvas=global.document?.createElement?.('canvas'),ctx=canvas?.getContext?.('2d',{willReadFrequently:true});if(!ctx||!source?.image?.width)return null;
    canvas.width=canvas.height=size;ctx.drawImage(source.image,0,0,size,size);const original=ctx.getImageData(0,0,size,size).data;canvas.width=canvas.height=1;
    const blur=soften(soften(original,size,3),size,3),count=size*size,detail=new Uint8Array(count*4),normal=new Uint8Array(count*4),mask=new Uint8Array(count*4),colour=new Uint8Array(count*4),finish=new Uint8Array(count*4),valid=new Uint8Array(count);
    let coatPixels=0,spotPixels=0;const spots=[];
    // Sparse off-white fawn spots follow the actual flank, away from face,
    // antlers, chest and lower legs. Uneven rows avoid a dotted fabric look.
    for(let row=0;row<3;row++)for(let col=0;col<6;col++)spots.push({y:(stage===2?1.34:1.43)-row*.092+Math.sin(col*2.3+row)*.018,z:-.59+col*.142+(row%2)*.045,r:.020+(Math.sin(col*3.1+row*2.4)*.5+.5)*.009});
    for(const part of options.meshes||[mesh]){
      if(!part.name.endsWith('_Body'))continue;const g=part.geometry,uv=g.attributes.uv,index=g.index,fields=coatField(part,stage);
      for(let ti=0;ti<index.count;ti+=3){
        const ids=[index.getX(ti),index.getX(ti+1),index.getX(ti+2)],v=ids.map(i=>fields[i]),xs=ids.map(i=>uv.getX(i)*size),ys=ids.map(i=>(source.flipY?1-uv.getY(i):uv.getY(i))*size);
        const area=(ys[1]-ys[2])*(xs[0]-xs[2])+(xs[2]-xs[1])*(ys[0]-ys[2]);if(Math.abs(area)<1e-8)continue;
        const xmin=clamp(Math.floor(Math.min(...xs)),0,size-1),xmax=clamp(Math.ceil(Math.max(...xs)),0,size-1),ymin=clamp(Math.floor(Math.min(...ys)),0,size-1),ymax=clamp(Math.ceil(Math.max(...ys)),0,size-1);
        for(let y=ymin;y<=ymax;y++)for(let x=xmin;x<=xmax;x++){
          const a=((ys[1]-ys[2])*(x+.5-xs[2])+(xs[2]-xs[1])*(y+.5-ys[2]))/area,b=((ys[2]-ys[0])*(x+.5-xs[2])+(xs[0]-xs[2])*(y+.5-ys[2]))/area,c=1-a-b;if(Math.min(a,b,c)<-.00001)continue;
          const at=y*size+x,o=at*4,f=name=>v[0][name]*a+v[1][name]*b+v[2][name]*c,amount=clamp(f('mask'))*.98;
          if(valid[at]&&amount>detail[o+3]/255)continue;valid[at]=1;
          const rgb=[blur[o],blur[o+1],blur[o+2]],lum=(rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722)/255;
          const shade=clamp(.43+lum*.47),tan=ramp(shade,[123,83,47],[204,151,87],[238,196,129]),cream=ramp(clamp(.50+lum*.40),[130,120,99],[226,219,198],[255,251,235]);
          const px=f('x'),py=f('y'),pz=f('z'),flank=smooth(.36,.62,Math.abs(f('nx')))*smooth(-.78,-.66,pz)*(1-smooth(.27,.46,pz));let fleck=0;
          if(flank>.01)for(const spot of spots){const d=Math.hypot((py-spot.y)/(spot.r*.68),(pz-spot.z)/spot.r);fleck=Math.max(fleck,(1-smooth(.67,1.15,d))*flank);}
          const chest=smooth(1.00,1.12,py)*(1-smooth(stage===2?1.61:1.71,stage===2?1.75:1.85,py))*smooth(.55,.77,pz)*(1-smooth(.14,.25,Math.abs(px)));
          const whiten=Math.max(chest*.98,fleck*.94);
          for(let k=0;k<3;k++)colour[o+k]=Math.round(tan[k]+(cream[k]-tan[k])*whiten);
          const alpha=Math.round(amount*255);colour[o+3]=alpha;detail.set([128,128,128,alpha],o);mask.set([255,250,238,alpha],o);finish.set([219,0,8,alpha],o);normal.set([128,128,255,255],o);
          if(amount>.5)coatPixels++;if(fleck>.35&&amount>.5)spotPixels++;
        }
      }
    }
    let frontier=valid.slice();for(let pass=0;pass<3;pass++){const next=frontier.slice(),updates=[];for(let y=1;y<size-1;y++)for(let x=1;x<size-1;x++){const at=y*size+x;if(frontier[at])continue;for(const offset of[-1,1,-size,size])if(frontier[at+offset]&&detail[(at+offset)*4+3]>128){updates.push([at,at+offset]);next[at]=1;break;}}for(const[at,from]of updates)for(const data of[detail,mask,colour,finish,normal])data.set(data.subarray(from*4,from*4+4),at*4);frontier=next;}
    function texture(data,name,srgb=false){const t=new T.DataTexture(data,size,size,T.RGBAFormat);t.name=name;t.flipY=source.flipY;t.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;}
    const detailTexture=texture(detail,'deer-smooth-detail-v148'),normalTexture=texture(normal,'deer-smooth-normal-v148'),maskTexture=texture(mask,'deer-smooth-mask-v148'),replacementTexture=texture(colour,'deer-short-coat-v148',true),finishTexture=texture(finish,'deer-soft-finish-v148');
    let disposed=false;return{kind:'deer-smooth',width:size,height:size,detailTexture,normalTexture,maskTexture,replacementTexture,finishTexture,params:{detailStrength:0,normalStrength:0,specularStrength:.018,roughness:.86,sheenStrength:.03,replacementStrength:1,sourceNormalSuppression:.97,tint:[1,.98,.94]},status:{revision:148,family:'deer',visualStage:stage,coatPixels,spotPixels,sourcePixelsUnmodified:true,finishEncoding:'roughness-metalness-sheen-coverage'},dispose(){if(disposed)return;disposed=true;for(const t of[detailTexture,normalTexture,maskTexture,replacementTexture,finishTexture])t.dispose();}};
  }
  function build(mesh,options={}){
    const model=options.model,spec=options.spec||model?.userData?.petFinal;if(spec?.family!=='deer'||Number(spec.stage)<2||!mesh?.isSkinnedMesh||!mesh.name.endsWith('_Body'))return null;
    const key=[148,Math.min(3,spec.stage),spec.sha256||spec.file,mesh.name].join(':');let item=coatCache.get(key);if(!item){const data=createCoat(mesh,{...options,spec});if(!data)return null;item={data,refs:0};coatCache.set(key,item);}item.refs++;let disposed=false;
    return{...item.data,dispose(){if(disposed)return;disposed=true;if(--item.refs===0){item.data.dispose();coatCache.delete(key);}}};
  }
  function apply(model,options={}){
    const T=options.THREE||global.THREE,spec=model?.userData?.petFinal||model?.userData?.petRestoredDeer;
    if(!T||spec?.family!=='deer')return null;if(states.has(model))return states.get(model);
    const stage=Math.min(3,Number(spec.visualStage||spec.stage)||1),records=[];
    model.traverse(mesh=>{
      if(!mesh.isSkinnedMesh||mesh.userData.petBlinkSurface||mesh.userData.petBlinkV142||/eyelid|lidline/i.test(mesh.name))return;
      if(stage!==1&&!mesh.name.endsWith('_Body'))return;
      const prior={geometry:mesh.geometry,solid:mesh.userData.softwareSolid};mesh.userData.softwareSolid=true;
      if(stage===1){records.push({mesh,prior,status:{stage:1,authoredSmoothCoat:true,removedTriangles:0,smoothedVertices:0}});return;}
      const result=refine(mesh,T,stage);mesh.geometry=result.geometry;records.push({mesh,prior,geometry:result.geometry,status:result.status});
    });
    if(!records.length)return null;let disposed=false;
    const controller={dispose(){if(disposed)return;disposed=true;for(const r of records){r.mesh.geometry=r.prior.geometry;r.mesh.userData.softwareSolid=r.prior.solid;r.geometry?.dispose();}states.delete(model);},getStatus:()=>({revision:148,family:'deer',stage:Number(spec.stage),visualStage:stage,disposed,parts:records.map(r=>r.status)})};states.set(model,controller);return controller;
  }
  global.SpiritPetDeerCoat=Object.freeze({version:148,apply,build,get:model=>states.get(model)||null,dispose:model=>states.get(model)?.dispose()});
})(typeof window!=='undefined'?window:globalThis);
