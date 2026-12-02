/* v146 / Three r160: restrained moon-gold binding and laurel embroidery.
 * Coordinates follow connected cloth surfaces, not the atlas or world axes.
 * This helper returns local fields only: no source attributes, pixels, rig or
 * materials are mutated, and it owns no renderer resources. */
(function(global){
  'use strict';
  const {min,max,abs,round,hypot,sqrt,exp,atan2,cos,sin}=Math;
  const clamp=(v,a=0,b=1)=>max(a,min(b,v));
  const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
  const NONE=Object.freeze({gold:0,thread:0,shade:0});
  function heapPush(heap,id,distance){
    let i=heap.length;heap.push([id,distance]);while(i){const p=(i-1)>>1;if(heap[p][1]<=distance)break;heap[i]=heap[p];i=p;}heap[i]=[id,distance];
  }
  function heapPop(heap){const first=heap[0],last=heap.pop();if(heap.length){let i=0;while(i*2+1<heap.length){let c=i*2+1;if(c+1<heap.length&&heap[c+1][1]<heap[c][1])c++;if(heap[c][1]>=last[1])break;heap[i]=heap[c];i=c;}heap[i]=last;}return first;}
  function distances(groups,component,seeds,graph='adj'){
    const values=new Map(component.map(id=>[id,Infinity])),heap=[];
    for(const id of seeds){values.set(id,0);heapPush(heap,id,0);}
    while(heap.length){const[id,d]=heapPop(heap);if(d!==values.get(id))continue;for(const[next,weight]of groups[id][graph]){if(!values.has(next))continue;const nd=d+weight;if(nd<values.get(next)){values.set(next,nd);heapPush(heap,next,nd);}}}return values;
  }
  // These are the same verified source branches used by the existing v144
  // ribbon motion. A closed, slightly thick ribbon has no topological side
  // boundary: its two hems are the wide ends of its local cross-section.
  const RIBBONS={
    2:[
      {name:'upper-left-loop',seed:4,loop:true,domain:p=>p[0]<-.16&&p[1]>-.11&&p[2]<.13},
      {name:'upper-right-loop',seed:94,loop:true,domain:p=>p[0]>.16&&p[1]>-.08&&p[2]<.13},
      {name:'left-horizontal-end',seed:131,domain:p=>p[0]<-.18&&p[1]<-.10&&p[2]<.12},
      {name:'left-long-end',seed:1,domain:p=>p[0]<-.18&&p[1]<-.10&&p[2]<.12},
      {name:'lower-right-loop',seed:7,loop:true,domain:p=>p[0]>.24&&p[1]<-.07&&p[2]<.12}
    ],
    3:[
      {name:'upper-left-loop',seed:37,loop:true,domain:p=>p[0]<-.19&&p[1]>-.07&&p[1]<.25&&p[2]<.09},
      {name:'upper-right-loop',seed:14,loop:true,domain:p=>p[0]>.24&&p[1]>-.08&&p[1]<.24&&p[2]<.09}
    ]
  };
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const subtract=(a,b)=>a.map((v,k)=>v-b[k]);
  const normalise=a=>{const n=hypot(...a)||1;return a.map(v=>v/n);};
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  function connected(groups,domain,seed){
    const result=new Set();if(seed===undefined||!domain(groups[seed].p))return result;
    const queue=[seed];result.add(seed);for(let i=0;i<queue.length;i++)for(const next of groups[queue[i]].allAdj.keys())if(!result.has(next)&&domain(groups[next].p)){result.add(next);queue.push(next);}return result;
  }
  function ribbonFrames(groups,groupOf,stage,model){
    const profiles=(RIBBONS[stage]||[]).slice(),parts=[];
    for(const part of model.userData.petMotionSpec?.ribbonMotion?.parts||[])profiles.push({name:part.side+'-source-end',ids:part.surfaceVertices});
    for(const profile of profiles){
      const selected=profile.ids?new Set(profile.ids.map(id=>groupOf[id])):connected(groups,profile.domain,groupOf[profile.seed]);
      if(selected.size<12)continue;
      const boundary=[...selected].filter(id=>[...groups[id].allAdj.keys()].some(next=>!selected.has(next))),remaining=new Set(boundary),cuts=[];
      while(remaining.size){const seed=remaining.values().next().value,cut=[seed];remaining.delete(seed);for(let i=0;i<cut.length;i++)for(const next of groups[cut[i]].allAdj.keys())if(remaining.delete(next))cut.push(next);cuts.push(cut);}
      cuts.sort((a,b)=>b.length-a.length);if(!boundary.length||profile.loop&&cuts.length<2)continue;
      const ids=[...selected],from=distances(groups,ids,profile.loop?cuts[0]:boundary,'allAdj'),to=profile.loop?distances(groups,ids,cuts[1],'allAdj'):null;
      const length=profile.loop?min(...cuts[1].map(id=>from.get(id))):max(...from.values());if(!Number.isFinite(length)||length<.065)continue;
      const samples=ids.map(id=>({id,p:groups[id].p,u:clamp(to?from.get(id)/(from.get(id)+to.get(id)):from.get(id)/length)}));
      const count=32,frames=[];
      for(let i=0;i<=count;i++){
        const u=i/count,weights=samples.map(s=>exp(-(((s.u-u)/.065)**2))),sum=weights.reduce((a,b)=>a+b,0),center=[0,0,0];
        for(let j=0;j<samples.length;j++)for(let k=0;k<3;k++)center[k]+=samples[j].p[k]*weights[j]/sum;
        frames.push({u,center,weights});
      }
      let previous;
      for(let i=0;i<frames.length;i++){
        const f=frames[i],t=normalise(subtract(frames[min(count,i+1)].center,frames[max(0,i-1)].center));
        const a=normalise(cross(t,abs(t[1])<.8?[0,1,0]:[1,0,0])),b=cross(t,a);let xx=0,xy=0,yy=0;
        for(let j=0;j<samples.length;j++){const d=subtract(samples[j].p,f.center),x=dot(d,a),y=dot(d,b),w=f.weights[j];xx+=x*x*w;xy+=x*y*w;yy+=y*y*w;}
        const angle=.5*atan2(2*xy,xx-yy);f.side=a.map((v,k)=>v*cos(angle)+b[k]*sin(angle));
        if(previous&&dot(f.side,previous)<0)f.side=f.side.map(v=>-v);previous=f.side;
        const offsets=samples.map((s,j)=>({x:abs(dot(subtract(s.p,f.center),f.side)),w:f.weights[j]})).sort((a,b)=>a.x-b.x),total=offsets.reduce((a,b)=>a+b.w,0);let weight=0;
        for(const value of offsets){weight+=value.w;if(weight>=total*.92){f.width=max(.006,value.x);break;}}
      }
      const part=parts.length,averageWidth=frames.reduce((n,f)=>n+f.width,0)/frames.length;
      for(const sample of samples){
        const scaled=sample.u*count,k=min(count-1,Math.floor(scaled)),blend=scaled-k,A=frames[k],B=frames[k+1],center=A.center.map((v,j)=>v+(B.center[j]-v)*blend),side=normalise(A.side.map((v,j)=>v+(B.side[j]-v)*blend)),width=A.width+(B.width-A.width)*blend;
        const group=groups[sample.id];group.ribbon={part,along:sample.u*length,across:dot(subtract(sample.p,center),side),width};
      }
      parts.push({name:profile.name,length,width:averageWidth,vertices:selected.size,phase:(part*.371+stage*.137)%1,loop:!!profile.loop});
    }
    return parts;
  }
  function build(mesh,options={}){
    const model=options.model,spec=options.spec||model?.userData?.petRestoredRabbit,fields=options.fields;
    const geometry=mesh?.geometry,position=geometry?.attributes?.position,index=geometry?.index;
    if(spec?.family!=='rabbit'||!model?.userData?.petRestoredRabbit||!position||!index||!fields||fields.length!==position.count)return null;
    const stage=min(3,spec.visualStage||spec.stage),groups=[],byPosition=new Map(),groupOf=new Uint32Array(position.count);
    for(let i=0;i<position.count;i++){
      const f=fields[i],p=[position.getX(i),position.getY(i),position.getZ(i)],key=p.map(v=>round(v*1e6)).join(',');let id=byPosition.get(key);
      if(id===undefined){id=groups.length;byPosition.set(key,id);groups.push({p,ids:[],cloth:0,adj:new Map(),allAdj:new Map(),part:-1});}groupOf[i]=id;groups[id].ids.push(i);
      // Blush, inner ears and the central face are skin, even when the old
      // pigment's pink hue resembles a ribbon. Flowers and moon metal keep
      // their existing material ownership as well.
      const face=stage>1&&abs(p[0])<.225&&p[1]>.065&&p[2]>.115;
      const skin=face||f.innerEar>.20||f.moon>.15||f.blossom>.20||f.goldRegion>.30;
      groups[id].cloth=max(groups[id].cloth,skin?0:clamp(f.silk||0));
    }
    const chosen=[],edgeCount=new Map();
    for(let offset=0;offset<index.count;offset+=3){
      const ids=[index.getX(offset),index.getX(offset+1),index.getX(offset+2)],gids=ids.map(id=>groupOf[id]);
      for(let j=0;j<3;j++){const a=gids[j],b=gids[(j+1)%3];if(a===b)continue;const d=hypot(...subtract(groups[a].p,groups[b].p));groups[a].allAdj.set(b,d);groups[b].allAdj.set(a,d);}
      if(min(...gids.map(id=>groups[id].cloth))<.22||gids.reduce((sum,id)=>sum+groups[id].cloth,0)/3<.63)continue;
      chosen.push(gids);
      for(let j=0;j<3;j++){
        const a=gids[j],b=gids[(j+1)%3];if(a===b)continue;
        const key=a<b?a+':'+b:b+':'+a;edgeCount.set(key,(edgeCount.get(key)||0)+1);
        const p=groups[a].p,q=groups[b].p,d=hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2]);groups[a].adj.set(b,d);groups[b].adj.set(a,d);
      }
    }
    const remaining=new Set(chosen.flat()),components=[];
    while(remaining.size){
      const seed=remaining.values().next().value,component=[seed];remaining.delete(seed);
      for(let i=0;i<component.length;i++)for(const next of groups[component[i]].adj.keys())if(remaining.delete(next))component.push(next);
      if(component.length<28)continue;
      const selected=new Set(component),boundary=new Set();
      for(const[key,count]of edgeCount)if(count===1){const[a,b]=key.split(':').map(Number);if(selected.has(a)&&selected.has(b)){boundary.add(a);boundary.add(b);}}
      if(boundary.size<5)continue;
      const edge=distances(groups,component,[...boundary]);
      // The origin and travel follow the same cloth graph, so folds and UV
      // seams do not rotate or restart a motif on neighbouring triangles.
      let origin=component[0];for(const id of component){const p=groups[id].p,q=groups[origin].p;if(p[1]<q[1]||p[1]===q[1]&&p[0]<q[0])origin=id;}
      const along=distances(groups,component,[origin]),interior=component.map(id=>edge.get(id)).filter(d=>d>1e-6).sort((a,b)=>a-b);
      if(interior.length<5)continue;
      const width=clamp(interior[Math.floor(interior.length*.80)]||.014,.008,.045),length=max(...along.values());
      if(length<.065)continue;
      const part=components.length;for(const id of component){groups[id].part=part;groups[id].edge=edge.get(id);groups[id].along=along.get(id);}
      components.push({width,length,vertices:component.length,boundaryVertices:boundary.size,origin,phase:(part*.371+stage*.137)%1});
    }
    const ribbons=ribbonFrames(groups,groupOf,stage,model);
    if(!components.length&&!ribbons.length)return null;
    const vertices=Array.from({length:position.count},(_,id)=>{const g=groups[groupOf[id]];return{edge:g.edge||0,along:g.along||0,across:g.edge||0,coverage:g.cloth,part:g.part,ribbon:g.ribbon};});
    let samples=0,trimSamples=0,threadSamples=0;
    function sample(a,b,c,wa,wb,wc){
      const A=vertices[a],B=vertices[b],C=vertices[c];if(A.part<0||A.part!==B.part||A.part!==C.part)return NONE;
      const part=components[A.part],coverage=smooth(.48,.85,A.coverage*wa+B.coverage*wb+C.coverage*wc);if(coverage<.01)return NONE;
      const branch=A.ribbon&&B.ribbon&&C.ribbon&&A.ribbon.part===B.ribbon.part&&A.ribbon.part===C.ribbon.part;
      const ribbon=branch?ribbons[A.ribbon.part]:null;
      const halfWidth=branch?A.ribbon.width*wa+B.ribbon.width*wb+C.ribbon.width*wc:0;
      const edge=branch?halfWidth-abs(A.ribbon.across*wa+B.ribbon.across*wb+C.ribbon.across*wc):A.edge*wa+B.edge*wb+C.edge*wc,travel=branch?A.ribbon.along*wa+B.ribbon.along*wb+C.ribbon.along*wc:A.along*wa+B.along*wb+C.along*wc;
      // One narrow binding, inset from the actual cloth silhouette. A tiny
      // dark stitch below it gives the gold a sewn edge without a black outline.
      const binding=branch?halfWidth*.21:clamp(part.width*.24,.0028,.0056),lineWidth=branch?clamp(halfWidth*.075,.0012,.0026):clamp(part.width*.105,.0012,.0025);
      const gold=(1-smooth(lineWidth*.55,lineWidth*1.5,abs(edge-binding)))*coverage*.90;
      const shade=(1-smooth(lineWidth*.45,lineWidth*1.4,abs(edge-(binding+lineWidth*2.1))))*coverage*.24;
      let thread=0;
      const design=ribbon||part;
      if(stage>=2&&design.length>.20&&design.width>.011){
        // A sparse two-leaf laurel sprig in the connected surface's local
        // coordinates; it occupies less than a third of each repeat.
        const period=clamp(design.length/3,.105,.17),u=((travel+design.phase*period)%period)-period*.5;
        const stem=branch?halfWidth*.74:clamp(part.width*.77,.009,.026),du=u/period;
        if(abs(du)<.17){
          const line=1-smooth(.00055,.0015,abs(edge-stem));
          const span=1-smooth(.12,.17,abs(du));
          const leaf=(centerU,side)=>{
            const x=(u-centerU)/.012,y=(edge-stem-side*.004)/.0032;
            const rx=(x+side*y)*.70710678118,ry=(-side*x+y)*.70710678118;
            return 1-smooth(.60,1,sqrt(rx*rx+ry*ry*2));
          };
          thread=max(line*.33,leaf(-period*.060,1),leaf(period*.055,-1))*span*coverage*.66;
        }
      }
      samples++;if(gold>.15)trimSamples++;if(thread>.15)threadSamples++;
      return{gold,thread,shade};
    }
    const status={revision:146,stage,method:'connected-cloth-hems-and-local-cross-section-laurel',clothComponents:components.length,clothVertices:components.reduce((n,p)=>n+p.vertices,0),boundaryVertices:components.reduce((n,p)=>n+p.boundaryVertices,0),parts:components.map(p=>({vertices:p.vertices,width:p.width,length:p.length})),ribbons,sourceUnmodified:true};
    return{vertices,sample,status,getStatus:()=>({...status,samples,trimSamples,threadSamples})};
  }
  global.SpiritPetRabbitCouture=Object.freeze({version:146,build});
})(typeof window!=='undefined'?window:globalThis);
