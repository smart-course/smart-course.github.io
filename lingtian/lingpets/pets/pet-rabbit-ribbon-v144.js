/* v144 / Three r160: attached silk with a travelling, delayed breeze.
 * The verified source branches are copied into instance geometry. Original
 * body vertices, UVs, materials, skeleton and GLB bytes remain authoritative.
 * Two-ended loops are pinned at both cuts; flowers and knots are also pinned. */
(function(global){
  'use strict';
  const {min,max,sin,sqrt,hypot,exp,round}=Math,TAU=Math.PI*2;
  const clamp=(v,a=0,b=1)=>max(a,min(b,v));
  const smooth=v=>{v=clamp(v);return v*v*(3-2*v);};
  const finite=(v,f=0)=>Number.isFinite(v)?v:f;
  let serial=0;
  const PROFILES={
    2:[
      {name:'upper-left-loop',seed:4,loop:true,side:-1,domain:p=>p[0]<-.16&&p[1]>-.11&&p[2]<.13},
      {name:'upper-right-loop',seed:94,loop:true,side:1,domain:p=>p[0]>.16&&p[1]>-.08&&p[2]<.13},
      {name:'left-horizontal-end',seed:131,side:-1,domain:p=>p[0]<-.18&&p[1]<-.10&&p[2]<.12},
      {name:'left-long-end',seed:1,side:-1,domain:p=>p[0]<-.18&&p[1]<-.10&&p[2]<.12},
      {name:'lower-right-loop',seed:7,loop:true,side:1,domain:p=>p[0]>.24&&p[1]<-.07&&p[2]<.12}
    ],
    3:[
      {name:'upper-left-loop',seed:37,loop:true,side:-1,domain:p=>p[0]<-.19&&p[1]>-.07&&p[1]<.25&&p[2]<.09,
        knot:[[-.274,.137,-.007],[.034,.037,.035]]},
      {name:'upper-right-loop',seed:14,loop:true,side:1,domain:p=>p[0]>.24&&p[1]>-.08&&p[1]<.24&&p[2]<.09}
    ]
  };
  function graphFor(g){
    const p=g.attributes.position,groups=[],byPosition=new Map(),groupOf=[];
    for(let i=0;i<p.count;i++){
      const point=[p.getX(i),p.getY(i),p.getZ(i)],key=point.map(v=>round(v*1e6)).join(',');let id=byPosition.get(key);
      if(id===undefined){id=groups.length;byPosition.set(key,id);groups.push({p:point,ids:[],adj:new Map()});}
      groups[id].ids.push(i);groupOf[i]=id;
    }
    const index=g.index;
    for(let i=0;i<index.count;i+=3){const ids=[index.getX(i),index.getX(i+1),index.getX(i+2)].map(id=>groupOf[id]);
      for(let k=0;k<3;k++){const a=ids[k],b=ids[(k+1)%3];if(a===b)continue;const p=groups[a].p,q=groups[b].p,d=hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2]);groups[a].adj.set(b,d);groups[b].adj.set(a,d);}
    }
    return{groups,groupOf};
  }
  function component(groups,domain,seed){
    const out=new Set(),queue=[seed];if(!domain(groups[seed].p))return out;out.add(seed);
    for(let i=0;i<queue.length;i++)for(const next of groups[queue[i]].adj.keys())if(!out.has(next)&&domain(groups[next].p)){out.add(next);queue.push(next);}
    return out;
  }
  function boundaryComponents(groups,boundary){
    const remaining=new Set(boundary),result=[];
    while(remaining.size){const seed=remaining.values().next().value,part=[seed];remaining.delete(seed);
      for(let i=0;i<part.length;i++)for(const next of groups[part[i]].adj.keys())if(remaining.delete(next))part.push(next);
      result.push(part);
    }
    return result.sort((a,b)=>b.length-a.length);
  }
  function distances(groups,selected,seeds){
    const out=new Map([...selected].map(id=>[id,Infinity])),remaining=new Set(selected);for(const id of seeds)out.set(id,0);
    // These verified patches contain at most a few hundred welded points.
    // A tiny deterministic Dijkstra avoids a runtime dependency or a worker.
    while(remaining.size){let at=-1,d=Infinity;for(const id of remaining)if(out.get(id)<d){d=out.get(id);at=id;}if(at<0)break;remaining.delete(at);
      for(const[next,edge]of groups[at].adj)if(remaining.has(next)&&d+edge<out.get(next))out.set(next,d+edge);
    }
    return out;
  }
  function prepareParts(model,mesh,source){
    const {groups,groupOf}=graphFor(source),stage=min(3,model.userData.petRestoredRabbit.visualStage),profiles=PROFILES[stage].slice();
    for(const part of model.userData.petMotionSpec.ribbonMotion.parts)profiles.push({name:part.side+'-source-end',side:part.side==='left'?-1:1,ids:part.surfaceVertices});
    const parts=[];
    for(const profile of profiles){
      const selected=profile.ids?new Set(profile.ids.map(id=>groupOf[id])):component(groups,profile.domain,groupOf[profile.seed]);
      if(selected.size<8)continue;
      const boundary=[...selected].filter(id=>[...groups[id].adj.keys()].some(next=>!selected.has(next))),cuts=boundaryComponents(groups,boundary);
      if(!boundary.length||profile.loop&&cuts.length<2)continue;
      const fixed=boundary.slice();
      if(profile.knot){const[c,r]=profile.knot;for(const id of selected){const p=groups[id].p;if(hypot((p[0]-c[0])/r[0],(p[1]-c[1])/r[1],(p[2]-c[2])/r[2])<1.35)fixed.push(id);}}
      const nearest=distances(groups,selected,fixed),a=distances(groups,selected,profile.loop?cuts[0]:boundary),b=profile.loop?distances(groups,selected,cuts[1]):null;
      const length=profile.loop?min(...cuts[1].map(id=>a.get(id))):max(...a.values());
      if(!Number.isFinite(length)||length<.05)continue;
      const samples=new Map(),fade=min(.075,length*.30);
      for(const id of selected){const u=b?a.get(id)/max(1e-8,a.get(id)+b.get(id)):a.get(id)/length;samples.set(id,{u:clamp(u),pin:smooth(nearest.get(id)/fade)});}
      parts.push({...profile,selected,boundary,fixed,samples,length,phase:parts.length*1.37,amplitude:min(profile.loop?.017:.028,length*(profile.loop?.048:.085))});
    }
    // A shared cutoff point belongs to the attachment, never two wave fields.
    const owner=new Int16Array(groups.length);owner.fill(-1);const overlaps=new Set();
    parts.forEach((part,index)=>{for(const id of part.selected){if(owner[id]>=0)overlaps.add(id);else owner[id]=index;}});
    for(const id of overlaps)for(const part of parts)if(part.samples.has(id))part.samples.get(id).pin=0;
    return{parts,groups,groupOf,owner};
  }
  function subdivide(T,source,setup){
    const p=source.attributes.position,raw=Array.from({length:p.count},(_,id)=>{
      const gid=setup.groupOf[id],part=setup.owner[gid],sample=part>=0?setup.parts[part].samples.get(gid):null;return{part,u:sample?.u||0,pin:sample?.pin||0};
    });
    const arrays={};for(const[name,a]of Object.entries(source.attributes))arrays[name]=Array.from(a.array);
    const index=source.index.array,midpoints=new Map(),newIndex=[];
    const edgeKey=(a,b)=>a<b?a+':'+b:b+':'+a;
    function append(ids,weights){
      const at=raw.length,part=raw[ids[0]].part,same=ids.every(id=>raw[id].part===part);
      raw.push({part:same?part:-1,u:ids.reduce((sum,id,k)=>sum+raw[id].u*weights[k],0),pin:same?ids.reduce((sum,id,k)=>sum+raw[id].pin*weights[k],0):0});
      for(const[name,a]of Object.entries(source.attributes)){
        if(name==='skinIndex'||name==='skinWeight')continue;
        for(let k=0;k<a.itemSize;k++)arrays[name].push(ids.reduce((sum,id,j)=>sum+arrays[name][id*a.itemSize+k]*weights[j],0));
      }
      const blend=new Map();for(let j=0;j<ids.length;j++)for(let k=0;k<4;k++){const joint=arrays.skinIndex[ids[j]*4+k],weight=arrays.skinWeight[ids[j]*4+k]*weights[j];blend.set(joint,(blend.get(joint)||0)+weight);}
      const entries=[...blend].sort((a,b)=>b[1]-a[1]).slice(0,4),total=entries.reduce((sum,item)=>sum+item[1],0)||1;
      for(let k=0;k<4;k++){arrays.skinIndex.push(entries[k]?.[0]||0);arrays.skinWeight.push((entries[k]?.[1]||0)/total);}return at;
    }
    function midpoint(a,b){const key=edgeKey(a,b);if(!midpoints.has(key))midpoints.set(key,append([a,b],[.5,.5]));return midpoints.get(key);}
    for(let i=0;i<index.length;i+=3){const a=index[i],b=index[i+1],c=index[i+2],part=raw[a].part;
      if(part>=0&&raw[b].part===part&&raw[c].part===part&&(raw[a].pin>0||raw[b].pin>0||raw[c].pin>0)){midpoint(a,b);midpoint(b,c);midpoint(c,a);}
    }
    for(let i=0;i<index.length;i+=3){const a=index[i],b=index[i+1],c=index[i+2],ab=midpoints.get(edgeKey(a,b)),bc=midpoints.get(edgeKey(b,c)),ca=midpoints.get(edgeKey(c,a));
      if(ab===undefined&&bc===undefined&&ca===undefined){newIndex.push(a,b,c);continue;}
      if(ab!==undefined&&bc!==undefined&&ca!==undefined){newIndex.push(a,ab,ca,ab,b,bc,ca,bc,c,ab,bc,ca);continue;}
      // Transition faces use the same edge midpoint. A small centre fan has
      // no T-junction and keeps the pinned body-side edge exactly straight.
      const center=append([a,b,c],[1/3,1/3,1/3]),polygon=[a];if(ab!==undefined)polygon.push(ab);polygon.push(b);if(bc!==undefined)polygon.push(bc);polygon.push(c);if(ca!==undefined)polygon.push(ca);
      for(let k=0;k<polygon.length;k++)newIndex.push(center,polygon[k],polygon[(k+1)%polygon.length]);
    }
    const geometry=source.clone();geometry.userData={...source.userData};
    for(const[name,a]of Object.entries(source.attributes)){const attribute=new T.BufferAttribute(new a.array.constructor(arrays[name]),a.itemSize,a.normalized);attribute.setUsage(name==='position'||name==='normal'?T.DynamicDrawUsage:a.usage);geometry.setAttribute(name,attribute);}
    geometry.setIndex(new T.BufferAttribute(new(raw.length>65535?Uint32Array:Uint16Array)(newIndex),1));
    geometry.boundingBox=null;geometry.boundingSphere=null;
    return{geometry,raw,addedVertices:raw.length-p.count,addedTriangles:newIndex.length/3-index.length/3};
  }
  function create(model,options={}){
    const T=options.THREE||global.THREE,spec=options.spec||model?.userData.petRestoredRabbit;
    if(!T||!model?.userData.petRestoredRabbit||spec.stage<2||!model.userData.petMotionSpec?.ribbonMotion)return null;
    let mesh;model.traverse(n=>{if(n.isSkinnedMesh&&(!mesh||n.geometry.attributes.position.count>mesh.geometry.attributes.position.count))mesh=n;});
    if(!mesh?.geometry.index)return null;
    const source=mesh.geometry,setup=prepareParts(model,mesh,source);if(!setup.parts.length)return null;
    const refined=subdivide(T,source,setup),geometry=refined.geometry;mesh.geometry=geometry;
    const restPositions=geometry.attributes.position.array.slice(),restNormals=geometry.attributes.normal.array.slice(),positions=geometry.attributes.position.array,normals=geometry.attributes.normal.array;
    const weld=new Map();
    refined.raw.forEach((sample,id)=>{const o=id*3,p=[restPositions[o],restPositions[o+1],restPositions[o+2]],key=p.map(v=>round(v*1e6)).join(',');let item=weld.get(key);
      if(!item){item={...sample,p,ids:[],delta:[0,0,0]};weld.set(key,item);}else item.pin=min(item.pin,sample.part<0?0:sample.pin);item.ids.push(id);});
    const points=[...weld.values()].filter(point=>point.part>=0&&point.pin>0);
    // A curve frame keeps each strip's transverse section coherent while a
    // bend travels from its attachment toward its tip. The source silhouette
    // is the rest curve; there is no new ribbon shape or generated geometry.
    const segments=24;
    for(let partId=0;partId<setup.parts.length;partId++){
      const part=setup.parts[partId],samples=[...part.selected].map(id=>({p:setup.groups[id].p,u:part.samples.get(id).u}));
      function centerAt(u){let sum=0,x=0,y=0,z=0;for(const sample of samples){const d=(sample.u-u)/.06,w=exp(-d*d*2);sum+=w;x+=w*sample.p[0];y+=w*sample.p[1];z+=w*sample.p[2];}return[x/sum,y/sum,z/sum];}
      part.curve=Array.from({length:segments+1},(_,i)=>({rest:new T.Vector3(...centerAt(i/segments)),point:new T.Vector3(),q:new T.Quaternion()}));
      for(const point of points){if(point.part!==partId)continue;point.segment=min(segments-1,Math.floor(point.u*segments));point.fraction=point.u*segments-point.segment;
        const a=part.curve[point.segment].rest,b=part.curve[point.segment+1].rest;point.center=a.clone().lerp(b,point.fraction);point.local=new T.Vector3(...point.p).sub(point.center);point.tangent=b.clone().sub(a).normalize();}
    }
    const faces=[],index=geometry.index.array,active=new Set(points.flatMap(p=>p.ids));
    geometry.userData.petRabbitRibbonV144={version:144,sourceVertexCount:source.attributes.position.count,
      sourceClothVertices:[...new Set(setup.parts.flatMap(part=>[...part.selected].flatMap(id=>setup.groups[id].ids)))].sort((a,b)=>a-b),
      pinnedSourceVertices:[...new Set(setup.parts.flatMap(part=>part.fixed.flatMap(id=>setup.groups[id].ids)))].sort((a,b)=>a-b),
      parts:setup.parts.map(part=>({name:part.name,sourceVertices:[...part.selected].flatMap(id=>setup.groups[id].ids),attachmentVertices:part.boundary.flatMap(id=>setup.groups[id].ids)}))};
    for(let i=0;i<index.length;i+=3)if(active.has(index[i])||active.has(index[i+1])||active.has(index[i+2]))faces.push([index[i],index[i+1],index[i+2]]);
    const solverPoints=new Map(weld),edges=[],edgeKeys=new Set();
    function solverPoint(id){const o=id*3,p=[restPositions[o],restPositions[o+1],restPositions[o+2]],key=p.map(v=>round(v*1e6)).join(',');if(!solverPoints.has(key))solverPoints.set(key,{p,pin:0,delta:[0,0,0]});return{point:solverPoints.get(key),key};}
    for(const ids of faces)for(let i=0;i<3;i++){const a=solverPoint(ids[i]),b=solverPoint(ids[(i+1)%3]),key=a.key<b.key?a.key+'|'+b.key:b.key+'|'+a.key;
      if(edgeKeys.has(key)||!a.point.pin&&!b.point.pin)continue;edgeKeys.add(key);const length=hypot(...a.point.p.map((v,k)=>v-b.point.p[k]));if(length>1e-7)edges.push({a:a.point,b:b.point,length});}
    const originalArea=new Float64Array(normals.length),area=new Float64Array(normals.length),a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),cross=new T.Vector3(),q=new T.Quaternion(),normal=new T.Vector3(),from=new T.Vector3(),to=new T.Vector3();
    function areas(array,result){result.fill(0);for(const ids of faces){a.fromArray(array,ids[0]*3);b.fromArray(array,ids[1]*3).sub(a);c.fromArray(array,ids[2]*3).sub(a);cross.crossVectors(b,c);for(const id of ids){const o=id*3;result[o]+=cross.x;result[o+1]+=cross.y;result[o+2]+=cross.z;}}}
    areas(restPositions,originalArea);
    const xAxis=new T.Vector3(1,0,0),yAxis=new T.Vector3(0,1,0),bendQ=new T.Quaternion(),rollQ=new T.Quaternion(),curveStep=new T.Vector3(),closure=new T.Vector3(),deformed=new T.Vector3(),curveCenter=new T.Vector3();
    const instancePhase=(++serial)*.617;let clock=0,gain=0,travel=0,disposed=false,revision=0,lastReduced=false,maxOffset=0;
    function update(input={},context={}){
      if(disposed)return;const dt=max(0,finite(context.dt,input.delta)),reduced=!!input.reducedMotion;
      lastReduced=reduced;if(dt<=0||reduced)return;
      if(dt>0&&!reduced){const step=min(dt,.20),sleep=clamp(finite(context.sleepWeight,input.mode==='Sleep'?1:0)),move=clamp(finite(context.locomotionWeight));clock+=step;
        gain+=(1-sleep*.86-gain)*(1-exp(-step*4));travel+=(move*(input.mode==='Run'?1.3:.65)-travel)*(1-exp(-step*3));}
      maxOffset=0;
      for(const part of setup.parts){const curve=part.curve,gust=.78+.22*sin(clock*.43+part.phase*.35),swing=part.amplitude/part.length*3*gain*(1+travel*.22)*gust;
        for(let i=0;i<=segments;i++){const u=i/segments,phase=clock*1.85-u*TAU*.68+part.phase+instancePhase,fade=smooth(u/.20)*(part.loop?smooth((1-u)/.20):1),slow=.18*sin(clock*1.17-u*3.1+part.phase+1.1);
          curve[i].q.setFromAxisAngle(yAxis,swing*fade*(.82*sin(phase)+slow));bendQ.setFromAxisAngle(xAxis,swing*fade*.65*sin(phase-.7));curve[i].q.multiply(bendQ);
          if(i===0)curve[i].point.copy(curve[i].rest);else{bendQ.copy(curve[i-1].q).slerp(curve[i].q,.5);curveStep.copy(curve[i].rest).sub(curve[i-1].rest).applyQuaternion(bendQ);curve[i].point.copy(curve[i-1].point).add(curveStep);}}
        if(part.loop){closure.copy(curve[segments].point).sub(curve[segments].rest);for(let i=1;i<=segments;i++)curve[i].point.addScaledVector(closure,-smooth(i/segments));}
        part.strainScale=1;
      }
      for(const point of points){const part=setup.parts[point.part],u=point.u,pin=point.pin,first=part.curve[point.segment],second=part.curve[point.segment+1],phase=clock*1.85-u*TAU*.68+part.phase+instancePhase;
        bendQ.copy(first.q).slerp(second.q,point.fraction);rollQ.setFromAxisAngle(point.tangent,.10*sin(phase-.4)*gain*pin);deformed.copy(point.local).applyQuaternion(rollQ).applyQuaternion(bendQ);curveCenter.copy(first.point).lerp(second.point,point.fraction);deformed.add(curveCenter);
        point.delta[0]=(deformed.x-point.p[0])*pin;point.delta[1]=(deformed.y-point.p[1])*pin;point.delta[2]=(deformed.z-point.p[2])*pin;
      }
      // A closed loop and the flower-adjacent narrow source triangles can
      // resist a particular wind direction. Analytically limit that whole
      // strip's bend, rather than shrinking individual corners or its width.
      // The bound uses both stretching and compression along every source/
      // refined edge. It is independent of frame rate and has no solver drift.
      for(const{a,b,length}of edges){const dx=b.delta[0]-a.delta[0],dy=b.delta[1]-a.delta[1],dz=b.delta[2]-a.delta[2],A=dx*dx+dy*dy+dz*dz;if(A<1e-20)continue;
        const B=2*((b.p[0]-a.p[0])*dx+(b.p[1]-a.p[1])*dy+(b.p[2]-a.p[2])*dz),l2=length*length;
        let limit=min(1,(-B+sqrt(B*B+.84*A*l2))/(2*A)),discriminant=B*B-.76*A*l2;
        if(B<0&&discriminant>0){const first=(-B-sqrt(discriminant))/(2*A);if(first>=0)limit=min(limit,first);}
        if(a.pin>0)setup.parts[a.part].strainScale=min(setup.parts[a.part].strainScale,limit);if(b.pin>0)setup.parts[b.part].strainScale=min(setup.parts[b.part].strainScale,limit);
      }
      for(const point of points){const scale=setup.parts[point.part].strainScale;point.delta[0]*=scale;point.delta[1]*=scale;point.delta[2]*=scale;}
      for(const point of points){const[dx,dy,dz]=point.delta;maxOffset=max(maxOffset,hypot(dx,dy,dz));for(const id of point.ids){const o=id*3;positions[o]=restPositions[o]+dx;positions[o+1]=restPositions[o+1]+dy;positions[o+2]=restPositions[o+2]+dz;}}
      // Rotate each source vertex normal by the local geometric change. This
      // preserves the supplied hard/smooth edge style and all body normals.
      areas(positions,area);
      for(const id of active){const o=id*3;from.fromArray(originalArea,o);to.fromArray(area,o);normal.fromArray(restNormals,o);
        if(from.lengthSq()>1e-16&&to.lengthSq()>1e-16){q.setFromUnitVectors(from.normalize(),to.normalize());normal.applyQuaternion(q).normalize();}
        normals[o]=normal.x;normals[o+1]=normal.y;normals[o+2]=normal.z;
      }
      geometry.attributes.position.needsUpdate=true;geometry.attributes.normal.needsUpdate=true;geometry.boundingBox=null;geometry.boundingSphere=null;mesh.boundingBox=null;mesh.boundingSphere=null;revision++;
    }
    function dispose(){if(disposed)return;disposed=true;if(mesh.geometry!==source)source.dispose();}
    const controller={version:144,update,dispose,getOwnedGeometries:()=>[source,geometry],getStatus:()=>({version:144,stage:spec.stage,clock,gain,travel,reduced:lastReduced,revision,disposed,
      parts:setup.parts.map(p=>({name:p.name,loop:!!p.loop,length:p.length,sourceVertices:[...p.selected].reduce((n,id)=>n+setup.groups[id].ids.length,0),attachmentVertices:p.boundary.length,fixedVertices:p.fixed.length,amplitude:p.amplitude,strainScale:p.strainScale??1})),
      sourceVertices:source.attributes.position.count,renderVertices:positions.length/3,addedVertices:refined.addedVertices,addedTriangles:refined.addedTriangles,movingVertices:active.size,maxOffset,space:'source-surface',anchors:'zero-displacement',sourcePreserved:true})};
    return controller;
  }
  global.SpiritPetRabbitRibbon=Object.freeze({version:144,create});
})(typeof window!=='undefined'?window:globalThis);
