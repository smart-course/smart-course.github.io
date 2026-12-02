/* Species locomotion / Three r160. v140: independent tiger/qilin tail follow-through.
 * Lower limbs are solved against measured soles, not an assumed bone axis.
 * Contacts live in world space; navigation owns the model root transform.
 * Source positions, normals, UVs and materials are never changed here. */
(function (global) {
  'use strict';
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const finite = (v, fallback = 0) => Number.isFinite(v) ? v : fallback;
  const mod = v => ((v % 1) + 1) % 1;
  const smooth = v => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };
  const smoother = v => { v = clamp(v, 0, 1); return v * v * v * (v * (v * 6 - 15) + 10); };
  const key = v => String(v).toLowerCase().replace(/[^a-z0-9]/g, '');
  const PROFILES = Object.freeze({
    fox:   { walkHz:1.10, runHz:1.85, duty:.73, stride:.42, runStride:.74, lift:.11, runLift:.23, run:'trot', crouch:.030 },
    tiger: { walkHz:.86, runHz:1.48, duty:.76, stride:.42, runStride:.80, lift:.09, runLift:.22, run:'gallop', crouch:.027 },
    qilin: { walkHz:.78, runHz:1.30, duty:.78, stride:.38, runStride:.66, lift:.10, runLift:.19, run:'trot', crouch:.027 },
    deer:  { walkHz:1.02, runHz:1.74, duty:.70, stride:.42, runStride:.76, lift:.16, runLift:.28, run:'bound', crouch:.030 }
  });

  function refresh(model) { model.updateWorldMatrix(true, false); model.updateMatrixWorld(true); }

  function create(model, options = {}) {
    const T = options.THREE || global.THREE, spec = options.spec || model.userData.petFinal || model.userData.petRestoredRabbit || model.userData.petRestoredDeer;
    if (!T || !spec) return null;
    const family = spec.family || model.userData.petMotionSpec?.family, stage = Number(spec.stage) || 1;
    const source = model.userData.petMotionSpec || {}, restored = !!model.userData.petRestoredRabbit;
    const flying = stage > 1 && (family === 'dragon' || family === 'phoenix');
    const nodes = [], meshes = [], byName = {}, ownedGeometries = [], replacedGeometries = new Set();
    model.traverse(node => { if (node.isBone) { nodes.push(node); byName[key(node.name)] = node; } if (node.isSkinnedMesh) meshes.push(node); });
    const root = byName.root, body = byName.body || byName.hips, head = byName.head;
    if (!root || !body) return null;
    const vec = () => new T.Vector3(), quat = () => new T.Quaternion();
    const xAxis = new T.Vector3(1,0,0), yAxis = new T.Vector3(0,1,0), zAxis = new T.Vector3(0,0,1);
    refresh(model);
    const inverse = model.matrixWorld.clone().invert(), sourceBounds = new T.Box3(), vertices = [];
    const p = vec();
    for (const mesh of meshes) {
      mesh.skeleton.update();
      for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
        mesh.getVertexPosition(i, p).applyMatrix4(mesh.matrixWorld).applyMatrix4(inverse);
        const item = {mesh, index:i, p:p.clone()}; vertices.push(item); sourceBounds.expandByPoint(p);
      }
    }
    const height = Math.max(.1, sourceBounds.max.y - sourceBounds.min.y), floor = sourceBounds.min.y;
    const restPosition = bone => bone.getWorldPosition(vec()).applyMatrix4(inverse);
    const legNames = [
      ['FL','legfl','legfllower','legflfoot'], ['FR','legfr','legfrlower','legfrfoot'],
      ['HL','legbl','legbllower','legblfoot'], ['HR','legbr','legbrlower','legbrfoot'],
      ['L','legl','legllower','leglfoot'], ['R','legr','legrlower','legrfoot'],
      ['FL','flupper','fllower','flfoot'], ['FR','frupper','frlower','frfoot'],
      ['HL','hlupper','hllower','hlfoot'], ['HR','hrupper','hrlower','hrfoot'],
      ['FL','flupper','fllower','flhoof'], ['FR','frupper','frlower','frhoof'],
      ['HL','hlupper','hllower','hlhoof'], ['HR','hrupper','hrlower','hrhoof']
    ];
    const legs = legNames.filter(([,a,b,c]) => byName[a] && byName[b] && byName[c]).map(([id,a,b,c]) => ({
      id, upper:byName[a], lower:byName[b], foot:byName[c], front:id[0] === 'F',
      hip:restPosition(byName[a]), knee:restPosition(byName[b]), ankle:restPosition(byName[c]), probes:[], state:null
    }));
    const repair = {version:121, geometryPreserved:true, materialsPreserved:true, movedJoints:0, reweightedVertices:0, soleVertices:0, sourceLegs:legs.length};
    const legByBone = new Map();
    for (const leg of legs) for (const bone of [leg.upper,leg.lower,leg.foot]) legByBone.set(bone, leg);
    function legWeight(item) {
      const a = item.mesh.geometry.attributes.skinIndex, w = item.mesh.geometry.attributes.skinWeight;
      let sum = 0;
      for (let c = 0; c < 4; c++) if (legByBone.has(item.mesh.skeleton.bones[a.getComponent(item.index,c)])) sum += w.getComponent(item.index,c);
      return sum;
    }

    // The supplied adult fox/tiger/qilin use broad inverse-distance envelopes.
    // A sole can consequently follow another leg. Find the four actual low
    // surface clusters and align the lower-limb bind chain to those surfaces.
    // Rebinding preserves the rest surface exactly, including asymmetric poses.
    const repairAdult = stage > 1 && ['fox','tiger','qilin'].includes(family) && legs.length === 4;
    if (repairAdult) {
      const candidates = vertices.filter(v => !/tail|(?:^|_)ears?(?:_|$)|head|eyelid|ruff/i.test(v.mesh.name) && v.p.y < floor + height * .065 && legWeight(v) > .25);
      if (candidates.length >= 24) {
        const centers = [candidates.reduce((a,b) => a.p.z > b.p.z ? a : b).p.clone()];
        while (centers.length < 4) {
          let best = candidates[0], score = -1;
          for (const v of candidates) {
            const d = Math.min(...centers.map(c => (v.p.x-c.x)**2 + (v.p.z-c.z)**2));
            if (d > score) { score = d; best = v; }
          }
          centers.push(best.p.clone());
        }
        for (let pass = 0; pass < 12; pass++) {
          const sums = centers.map(() => ({p:vec(),n:0}));
          for (const v of candidates) {
            let nearest = 0, d = Infinity;
            centers.forEach((c,i) => { const q = (v.p.x-c.x)**2 + (v.p.z-c.z)**2; if (q < d) { d=q; nearest=i; } });
            sums[nearest].p.add(v.p); sums[nearest].n++;
          }
          centers.forEach((c,i) => { if (sums[i].n) c.copy(sums[i].p).multiplyScalar(1/sums[i].n); });
        }
        let assignment = null, bestScore = Infinity;
        function assign(order, available) {
          if (!available.length) {
            const score = order.reduce((sum,c,i) => sum + (centers[c].x-legs[i].ankle.x)**2 + (centers[c].z-legs[i].ankle.z)**2,0);
            if (score < bestScore) { bestScore=score; assignment=order.slice(); } return;
          }
          for (const c of available) assign(order.concat(c), available.filter(v => v !== c));
        }
        assign([], [0,1,2,3]);
        for (let i = 0; i < legs.length; i++) {
          const leg = legs[i], center = centers[assignment[i]], shift = center.clone().sub(leg.ankle); shift.y = 0;
          const length = leg.hip.distanceTo(leg.knee) + leg.knee.distanceTo(leg.ankle);
          if (shift.length() > length * .95) continue;
          for (const [bone, at, ratio] of [[leg.upper,leg.hip,.55],[leg.lower,leg.knee,.82],[leg.foot,leg.ankle,1]]) {
            const desired = model.localToWorld(at.clone().addScaledVector(shift,ratio));
            bone.parent.worldToLocal(desired); bone.position.copy(desired); bone.updateWorldMatrix(false,true);
            if (shift.length() > .001) repair.movedJoints++;
          }
        }
        refresh(model);
        for (const mesh of meshes) {
          mesh.skeleton.calculateInverses(); mesh.bind(mesh.skeleton, mesh.matrixWorld.clone());
        }
      }
    }
    for (const leg of legs) {
      leg.hip = restPosition(leg.upper); leg.knee = restPosition(leg.lower); leg.ankle = restPosition(leg.foot);
      leg.l1 = leg.hip.distanceTo(leg.knee); leg.l2 = leg.knee.distanceTo(leg.ankle); leg.length = leg.l1 + leg.l2;
    }

    // The solid bottom of each paw/hoof belongs to that foot. Above it, weights
    // fade through the measured ankle and knee. Upper body weights are retained.
    // Restored v119 rabbits already have rigid repaired soles and are kept intact.
    if (legs.length && !restored) {
      const changed = new Set();
      for (const item of vertices) {
        if (/tail|(?:^|_)ears?(?:_|$)|head|eyelid|ruff/i.test(item.mesh.name)) continue;
        const total = legWeight(item);
        let nearest = null, score = Infinity;
        for (const leg of legs) {
          const span = Math.max(.001, leg.hip.y - floor), t = clamp((item.p.y-floor)/span,0,1);
          const center = leg.ankle.clone().lerp(leg.hip,t);
          const distance = (item.p.x-center.x)**2 + (item.p.z-center.z)**2;
          if (distance < score) { score=distance; nearest=leg; }
        }
        if (!nearest) continue;
        const leg = nearest, low = leg.hip.y - leg.length * .16;
        if (item.p.y > low || score > (leg.length * (stage===1?.90:.42))**2) continue;
        if(total<.25 && !(stage===1&&item.p.y<floor+leg.length*.19))continue;
        const oldIndices=item.mesh.geometry.attributes.skinIndex,oldWeights=item.mesh.geometry.attributes.skinWeight;
        let tailAmount=0;
        for(let c=0;c<4;c++)if(/^tail/i.test(item.mesh.skeleton.bones[oldIndices.getComponent(item.index,c)].name))tailAmount+=oldWeights.getComponent(item.index,c);
        if(tailAmount>.20)continue;
        if (!repairAdult && item.p.y > floor + leg.length * (stage===1?.46:.22)) continue;
        if (!changed.has(item.mesh)) {
          replacedGeometries.add(item.mesh.geometry);
          item.mesh.geometry = item.mesh.geometry.clone(); ownedGeometries.push(item.mesh.geometry); changed.add(item.mesh);
        }
        const mesh=item.mesh, a=mesh.geometry.attributes.skinIndex, w=mesh.geometry.attributes.skinWeight;
        const footIndex=mesh.skeleton.bones.indexOf(leg.foot), lowerIndex=mesh.skeleton.bones.indexOf(leg.lower), upperIndex=mesh.skeleton.bones.indexOf(leg.upper);
        const soleTop = floor + leg.length * (stage===1?.24:.14);
        const ankleTop = stage===1?floor+leg.length*.48:Math.max(soleTop + leg.length * .08, leg.ankle.y + leg.length * .13);
        const footWeight = 1 - smooth((item.p.y-soleTop)/(ankleTop-soleTop));
        const upperWeight = smooth((item.p.y-(leg.knee.y-leg.length*.07))/(Math.max(.01,low-leg.knee.y+leg.length*.07)));
        let lowerWeight=(1-footWeight)*(1-upperWeight), upper=(1-footWeight)*upperWeight;
        if (item.p.y <= soleTop) repair.soleVertices++;
        const blend = repairAdult ? 1 - smooth((item.p.y-(floor+leg.length*.20))/(leg.length*.45)) : 1 - smooth((item.p.y-soleTop)/(leg.length*(stage===1?.22:.08)));
        const weights = new Map([[footIndex,footWeight*blend],[lowerIndex,lowerWeight*blend],[upperIndex,upper*blend]]);
        for (let c=0;c<4;c++) weights.set(a.getComponent(item.index,c),(weights.get(a.getComponent(item.index,c))||0)+w.getComponent(item.index,c)*(1-blend));
        const entries=[...weights].filter(([,value])=>value>1e-7).sort((a,b)=>b[1]-a[1]).slice(0,4), sum=entries.reduce((s,e)=>s+e[1],0);
        while(entries.length<4)entries.push([0,0]);
        a.setXYZW(item.index,...entries.map(e=>e[0])); w.setXYZW(item.index,...entries.map(e=>e[1]/sum)); repair.reweightedVertices++;
      }
      for (const mesh of changed) { mesh.geometry.attributes.skinIndex.needsUpdate=true; mesh.geometry.attributes.skinWeight.needsUpdate=true; }
    }

    if(repairAdult){
      const typical=legs.reduce((s,l)=>s+l.length,0)/legs.length;
      const rear=Math.min(...legs.filter(l=>!l.front).map(l=>l.hip.z)),front=Math.max(...legs.filter(l=>l.front).map(l=>l.hip.z));
      const tails=nodes.filter(b=>/^tail0[123]$/i.test(b.name)),tailPoints=tails.map(restPosition);
      const tailSurface=new Set(), topologies=new Map();
      const closestLegDistance=point=>Math.min(...legs.map(l=>{
        const t=clamp((point.y-floor)/Math.max(.01,l.hip.y-floor),0,1),center=l.ankle.clone().lerp(l.hip,t);
        return Math.hypot(point.x-center.x,point.z-center.z);
      }));
      // Several tiger tail underside vertices have *zero* tail influence and
      // follow a rear leg. Follow the actual connected tail faces from known
      // tail seeds, welding UV duplicates only for this adjacency calculation.
      // A spatial leg exclusion stops the flood at the rump/leg attachment.
      if(family==='tiger'&&tails.length===3)for(const mesh of meshes){
        if(/eyelid/i.test(mesh.name))continue;
        const items=vertices.filter(v=>v.mesh===mesh),groups=[],welded=new Map(),groupFor=new Array(items.length);
        const indices=mesh.geometry.attributes.skinIndex,weights=mesh.geometry.attributes.skinWeight;
        for(const item of items){
          const token=[item.p.x,item.p.y,item.p.z].map(n=>Math.round(n*100000)).join(',');
          let index=welded.get(token);if(index===undefined){index=groups.length;welded.set(token,index);groups.push({items:[],edges:new Set(),seed:false,allowed:false});}
          const group=groups[index];groupFor[item.index]=index;group.items.push(item);
          let tail=0;for(let c=0;c<4;c++)if(/^tail/i.test(mesh.skeleton.bones[indices.getComponent(item.index,c)].name))tail+=weights.getComponent(item.index,c);
          group.seed ||= tail>.55;
          group.allowed ||= tail>.25 || item.p.y>floor+typical*.36 && item.p.z<rear-typical*.55;
        }
        const triangles=mesh.geometry.index;
        if(triangles)for(let i=0;i<triangles.count;i+=3){const a=groupFor[triangles.getX(i)],b=groupFor[triangles.getX(i+1)],c=groupFor[triangles.getX(i+2)];
          groups[a].edges.add(b).add(c);groups[b].edges.add(a).add(c);groups[c].edges.add(a).add(b);
        }
        topologies.set(mesh,groups);
        const queue=[];groups.forEach((g,i)=>{if(g.seed){queue.push(i);g.seen=true;}});
        for(let next=0;next<queue.length;next++){
          const group=groups[queue[next]];for(const item of group.items)tailSurface.add(item);
          for(const index of group.edges){const other=groups[index];if(!other.seen&&other.allowed){other.seen=true;queue.push(index);}}
        }
      }
      function writeWeights(item, map){
        if(!ownedGeometries.includes(item.mesh.geometry)){replacedGeometries.add(item.mesh.geometry);item.mesh.geometry=item.mesh.geometry.clone();ownedGeometries.push(item.mesh.geometry);}
        const entries=[...map].filter(([,v])=>v>1e-7).sort((a,b)=>b[1]-a[1]).slice(0,4),sum=entries.reduce((s,e)=>s+e[1],0);
        while(entries.length<4)entries.push([0,0]);const a=item.mesh.geometry.attributes.skinIndex,w=item.mesh.geometry.attributes.skinWeight;
        a.setXYZW(item.index,...entries.map(e=>e[0]));w.setXYZW(item.index,...entries.map(e=>e[1]/sum));
      }
      for(const item of vertices){
        const mesh=item.mesh,indices=mesh.geometry.attributes.skinIndex,weights=mesh.geometry.attributes.skinWeight;
        if(tailSurface.has(item)){
          const blend=smooth((tailPoints[0].z-item.p.z+typical*.07)/(typical*.43)),map=new Map();
          const tailWeights=tailPoints.map(p=>1/(p.distanceToSquared(item.p)+(typical*.18)**2)),sum=tailWeights.reduce((a,b)=>a+b,0);
          tails.forEach((bone,i)=>map.set(mesh.skeleton.bones.indexOf(bone),tailWeights[i]/sum*blend));
          map.set(mesh.skeleton.bones.indexOf(body),1-blend);writeWeights(item,map);continue;
        }
        if(/tail|(?:^|_)ears?(?:_|$)|head|eyelid|ruff/i.test(mesh.name))continue;
        let protectedWeight=0,tail=0,limb=0;
        for(let c=0;c<4;c++){
          const b=mesh.skeleton.bones[indices.getComponent(item.index,c)],v=weights.getComponent(item.index,c);
          if(/head|neck|ear|eyelid/i.test(b.name))protectedWeight+=v;
          if(/^tail/i.test(b.name))tail+=v;if(legByBone.has(b))limb+=v;
        }
        if(protectedWeight>.25||limb<.025||item.p.y>Math.max(...legs.map(l=>l.hip.y))+typical*.22)continue;
        if(item.p.y<floor+typical*.18){
          const leg=legs.reduce((best,l)=>Math.hypot(item.p.x-l.ankle.x,item.p.z-l.ankle.z)<Math.hypot(item.p.x-best.ankle.x,item.p.z-best.ankle.z)?l:best);
          writeWeights(item,new Map([[mesh.skeleton.bones.indexOf(leg.foot),1]]));continue;
        }
        const contributions=[],map=new Map();
        for(const leg of legs){
          const t=clamp((item.p.y-floor)/Math.max(.01,leg.hip.y-floor),0,1),center=leg.ankle.clone().lerp(leg.hip,t);
          const radius=leg.length*(.28+.13*t),distance=Math.hypot(item.p.x-center.x,item.p.z-center.z);
          const radial=1-smooth((distance-radius*.60)/(radius*.60));
          const vertical=1-smooth((item.p.y-leg.hip.y+leg.length*.07)/(leg.length*.28));
          const amount=radial*vertical;if(amount>0)contributions.push({leg,amount});
        }
        const sum=contributions.reduce((s,c)=>s+c.amount,0),gain=sum>1?1/sum:1;
        for(const{leg,amount}of contributions){
          const foot=1-smooth((item.p.y-(floor+leg.length*.21))/(leg.length*.25));
          const upper=smooth((item.p.y-(floor+leg.length*.42))/(leg.length*.48));
          const add=(b,w)=>{const i=mesh.skeleton.bones.indexOf(b);map.set(i,(map.get(i)||0)+w*amount*gain);};
          add(leg.foot,foot);add(leg.lower,(1-foot)*(1-upper));add(leg.upper,(1-foot)*upper);
        }
        const torso=1-Math.min(1,sum),t=clamp((item.p.z-rear)/Math.max(.01,front-rear),0,1);
        const torsoWeights=t<.5?[[body,1-t*2],[byName.spine||body,t*2]]:[[byName.spine||body,2-t*2],[byName.chest||body,t*2-1]];
        for(const[b,w]of torsoWeights){const i=mesh.skeleton.bones.indexOf(b);map.set(i,(map.get(i)||0)+w*torso);}
        writeWeights(item,map);
      }
      // Smooth the anatomical envelopes over connected faces, including welded
      // UV seams. Pin the solid sole and repaired tail. This removes abrupt
      // three/four-weight changes along the belly and limb attachment rings.
      for(const mesh of meshes){
        if(/tail|(?:^|_)ears?(?:_|$)|head|eyelid|ruff/i.test(mesh.name))continue;
        let groups=topologies.get(mesh);
        if(!groups){
          groups=[];const welded=new Map(),groupFor=[];
          for(const item of vertices.filter(v=>v.mesh===mesh)){
            const token=[item.p.x,item.p.y,item.p.z].map(n=>Math.round(n*100000)).join(',');
            let index=welded.get(token);if(index===undefined){index=groups.length;welded.set(token,index);groups.push({items:[],edges:new Set()});}
            groups[index].items.push(item);groupFor[item.index]=index;
          }
          const triangles=mesh.geometry.index;
          if(triangles)for(let i=0;i<triangles.count;i+=3){const a=groupFor[triangles.getX(i)],b=groupFor[triangles.getX(i+1)],c=groupFor[triangles.getX(i+2)];
            groups[a].edges.add(b).add(c);groups[b].edges.add(a).add(c);groups[c].edges.add(a).add(b);
          }
        }
        const highestHip=Math.max(...legs.map(l=>l.hip.y));
        for(const group of groups){
          const map=new Map(),a=mesh.geometry.attributes.skinIndex,w=mesh.geometry.attributes.skinWeight;
          for(const item of group.items)for(let c=0;c<4;c++){const index=a.getComponent(item.index,c);map.set(index,(map.get(index)||0)+w.getComponent(item.index,c)/group.items.length);}
          group.weights=map;group.position=group.items[0].p;
          const foot=Math.max(0,...[...map].filter(([i])=>/foot$/i.test(mesh.skeleton.bones[i].name)).map(([,v])=>v));
          const tailCore=tailPoints.length&&group.position.z<tailPoints[0].z-typical*.36&&group.items.some(item=>tailSurface.has(item));
          group.pinned=tailCore || group.position.y>highestHip+typical*.22 || group.position.y<floor+typical*.18&&foot>.8;
        }
        for(let pass=0;pass<8;pass++){
          const next=groups.map(group=>{
            if(group.pinned||!group.edges.size)return group.weights;
            const map=new Map(),neighbors=[...group.edges].filter(i=>groups[i].position.distanceTo(group.position)<typical*.42);
            if(!neighbors.length)return group.weights;
            for(const[i,w]of group.weights)map.set(i,w*.40);
            for(const index of neighbors)for(const[i,w]of groups[index].weights)map.set(i,(map.get(i)||0)+w*.60/neighbors.length);
            return map;
          });groups.forEach((g,i)=>{g.weights=next[i];});
        }
        for(const group of groups)if(!group.pinned)for(const item of group.items)writeWeights(item,group.weights);
      }
      repair.skinSmoothingPasses=8;
      repair.tailSurfaceVertices=tailSurface.size;
      for(const geometry of ownedGeometries){geometry.attributes.skinIndex.needsUpdate=true;geometry.attributes.skinWeight.needsUpdate=true;}
    }
    if(family==='deer'&&stage===1&&head&&byName.earl&&byName.earr){
      // The recovered fawn's source envelope stops at a Z plane through its
      // antlers: some tips are 100% body-bound while adjoining faces follow
      // the head. Its ear envelope also peaks below .29. Complete those upper
      // attachments before asking the existing joints to make visible gestures.
      // The bind surface, atlas, body/leg weights and source GLB stay untouched.
      const pivot=restPosition(head);let headVertices=0,earVertices=0;
      for(const item of vertices){
        const at=item.p;if(at.y<pivot.y-height*.07)continue;
        const mesh=item.mesh,indices=mesh.geometry.attributes.skinIndex,weights=mesh.geometry.attributes.skinWeight;
        let priorHead=0,priorEar=0,other=0;
        for(let c=0;c<4;c++){
          const bone=mesh.skeleton.bones[indices.getComponent(item.index,c)],amount=weights.getComponent(item.index,c);
          if(bone===head)priorHead+=amount;
          else if(bone===byName.earl||bone===byName.earr)priorEar+=amount;
          else if(bone!==body)other+=amount;
        }
        if(other>.005)continue;
        const crown=smooth((at.y-pivot.y-height*.015)/(height*.055));
        const face=smooth((at.y-pivot.y+height*.070)/(height*.075))*smooth((at.z-pivot.z+height*.10)/(height*.065));
        const upper=clamp(Math.max(priorHead+priorEar,crown,face),0,1);if(upper<.0001)continue;
        const ear=Math.min(upper,.94*Math.pow(clamp(priorEar/.28,0,1),1.05)*smooth((Math.abs(at.x-pivot.x)-height*.035)/(height*.035)));
        if(!ownedGeometries.includes(mesh.geometry)){
          replacedGeometries.add(mesh.geometry);mesh.geometry=mesh.geometry.clone();ownedGeometries.push(mesh.geometry);
        }
        const a=mesh.geometry.attributes.skinIndex,w=mesh.geometry.attributes.skinWeight;
        a.setXYZW(item.index,mesh.skeleton.bones.indexOf(head),mesh.skeleton.bones.indexOf(at.x<pivot.x?byName.earl:byName.earr),mesh.skeleton.bones.indexOf(body),0);
        w.setXYZW(item.index,upper-ear,ear,1-upper,0);
        headVertices++;if(ear>.05)earVertices++;repair.reweightedVertices++;
      }
      repair.fawnHeadVertices=headVertices;repair.fawnEarVertices=earVertices;
      for(const geometry of ownedGeometries){geometry.attributes.skinIndex.needsUpdate=true;geometry.attributes.skinWeight.needsUpdate=true;}
    }
    const attachedGeometries=new Set(meshes.map(m=>m.geometry));
    for(const geometry of replacedGeometries)if(!attachedGeometries.has(geometry)){geometry.dispose();replacedGeometries.delete(geometry);}

    refresh(model);
    const modelQ = model.getWorldQuaternion(quat()), inverseModelQ=modelQ.clone().invert();
    for (const leg of legs) {
      const candidates=[];
      for (const item of vertices) {
        const a=item.mesh.geometry.attributes.skinIndex,w=item.mesh.geometry.attributes.skinWeight;
        let amount=0;
        for(let c=0;c<4;c++) if(item.mesh.skeleton.bones[a.getComponent(item.index,c)]===leg.foot)amount+=w.getComponent(item.index,c);
        if(amount>.72 && item.p.y < leg.ankle.y + leg.length*.12) candidates.push(item);
      }
      let bottom=candidates.length?Math.min(...candidates.map(v=>v.p.y)):floor;
      leg.probes=candidates.filter(v=>v.p.y<=bottom+leg.length*.025);
      if(!leg.probes.length)leg.probes=candidates.slice(0,8);
      const contact = leg.probes.length ? leg.probes.reduce((s,v)=>s.add(v.p),vec()).multiplyScalar(1/leg.probes.length) : leg.ankle.clone();
      contact.y=bottom; leg.base=contact;
      leg.soleOffset=leg.foot.worldToLocal(model.localToWorld(contact.clone()));
      leg.solePoints=leg.probes.map(item=>leg.foot.worldToLocal(model.localToWorld(item.p.clone())));
      leg.soleRadius=Math.max(height*.006,...leg.probes.map(item=>Math.hypot(item.p.x-contact.x,item.p.z-contact.z)));
      leg.footRestQ=inverseModelQ.clone().multiply(leg.foot.getWorldQuaternion(quat()));
    }
    const lengths=legs.map(l=>l.length).sort((a,b)=>a-b), legLength=lengths.length?lengths[Math.floor((lengths.length-1)/2)]:height*.22;
    const rest = new Map(nodes.map(b=>[b,{p:b.position.clone(),q:b.quaternion.clone(),s:b.scale.clone()}]));
    // These two companions have one anatomical chain, unlike the fox's fan.
    // Keep its own continuous clock: a stationary animal still breathes and
    // swishes its tail, and a planted-foot pause must not lock the tail phase.
    const softTail = ['tiger','qilin'].includes(family)
      ? nodes.filter(b=>/^(tail[ab]|tail0[123])$/.test(key(b.name))) : [];
    const sleepTail = new Map();
    for(const bone of softTail){
      const track=model.animations?.find(clip=>clip.name==='Sleep')?.tracks.find(track=>
        track.name.endsWith('.quaternion')&&key(track.name.slice(0,-11))===key(bone.name));
      sleepTail.set(bone,track?quat().fromArray(track.values,0).normalize():rest.get(bone).q.clone());
    }
    const bodyFloorProbes=vertices.filter(v=>v.p.y<floor+height*.12&&legWeight(v)<.5&&[0,1,2,3].every(c=>!/^ribbon/i.test(v.mesh.skeleton.bones[v.mesh.geometry.attributes.skinIndex.getComponent(v.index,c)].name)));
    const owned = nodes.filter(b=>!/eyelid|closedlid/i.test(b.name) && !/^ribbon/i.test(b.name));
    const rabbitRibbon=restored?global.SpiritPetRabbitRibbon?.create(model,{...options,THREE:T,spec}):null;
    const quad=PROFILES[family], age=stage===1?1.08:1;
    const modes={};
    for(const name of ['Walk','Run']) {
      const run=name==='Run'; let hz,duty,stride,lift,kind,offsets;
      if(quad){
        hz=(run?quad.runHz:quad.walkHz)*age;
        duty=run?(quad.run==='trot'?.52:.38):quad.duty;
        stride=legLength*(run?quad.runStride:quad.stride);lift=legLength*(run?quad.runLift:quad.lift);
        kind=run?quad.run:'four-beat-walk';
        offsets=run?(quad.run==='trot'?{FL:0,HR:0,FR:.5,HL:.5}:{FL:0,FR:family==='deer'?.035:.08,HL:.48,HR:family==='deer'?.515:.56}):{HL:0,FL:.25,HR:.5,FR:.75};
      }else if(family==='rabbit'){
        hz=(run?1.85:1.12)*age;duty=legs.length===4?(run?.29:.36):(run?.36:.52);
        const profile=source.locomotionProfile||{};
        stride=legLength*(run?(legs.length===4?.66:.56):.36)*finite(profile.strideScale,1);lift=legLength*(run?.24:.16)*finite(profile.liftScale,1);
        kind=legs.length===4?'hind-push-fore-catch':'paired-hind-hop';offsets=legs.length===4?{FL:0,FR:.025,HL:.18,HR:.18}:{L:0,R:0};
      }else if(!flying){
        hz=(family==='phoenix'?(run?2.6:1.65):(run?1.8:1.12));duty=run?.46:.70;
        stride=legLength*(run?.54:.36);lift=legLength*(run?.22:.14);kind=family==='phoenix'?'alternating-bird-step':'alternating-hatchling-step';offsets={L:0,R:.5};
      }else{
        hz=family==='phoenix'?(run?1.42:.92):(run?.72:.48);duty=0;stride=height*(run?.52:.26);lift=0;
        kind=family==='phoenix'?'wing-supported-hover':'head-led-serpentine';offsets={};
      }
      modes[name]={kind,period:1/hz,frequency:hz,duty,stride,lift,offsets,speed:flying?stride:stride/(duty/hz),cycleDistance:flying?stride:stride/Math.max(.01,duty)};
    }
    let phase=0, elapsed=0, active=false, disposed=false, space='', virtual=vec(), lastModelPosition=null,lastYaw=null, turnLag=0;
    let currentMode='Walk', lastStep=0, currentSpeed=0, currentRate=0, flightHeight=0, weight=0, poseRevision=0, habitOverlay=null;
    let tailSpeed=0, tailTurn=0, tailActive=false;
    const contactStatus=[], viewScale=vec(), worldPosition=vec(), worldQuat=quat(), forward=vec(), savedNative=new Map();
    const groundSample=vec(),groundScale=vec();
    const groundContacts={feet:legs.map(leg=>({id:leg.id,x:0,y:0,z:0,radius:0})),flying,flightHeight:0};
    function setRest(bone){const r=rest.get(bone);bone.position.copy(r.p);bone.quaternion.copy(r.q);bone.scale.copy(r.s);}
    function modelAxis(bone, axis, angle){
      if(!bone||!angle)return;
      const a=axis.clone().applyQuaternion(worldQuat).applyQuaternion(bone.parent.getWorldQuaternion(quat()).invert());
      bone.quaternion.premultiply(quat().setFromAxisAngle(a,angle));bone.updateWorldMatrix(false,true);
    }
    function groundAt(x,z,input){
      const dx=space==='treadmill'?virtual.x:0,dz=space==='treadmill'?virtual.z:0;
      const floorWorld=model.localToWorld(new T.Vector3(0,floor,0)).y;
      const center=Number.isFinite(input.groundHeight)?input.groundHeight:floorWorld;
      if(typeof options.groundHeightAt!=='function')return center;
      const base=finite(options.groundHeightAt(worldPosition.x,worldPosition.z),center);
      return finite(options.groundHeightAt(x-dx,z-dz),base)+center-base;
    }
    function worldBase(leg){return model.localToWorld(leg.base.clone()).add(virtual);}
    function contactQ(leg){return worldQuat.clone().multiply(leg.footRestQ);}
    function setWorldQ(bone, value){bone.quaternion.copy(bone.parent.getWorldQuaternion(quat()).invert().multiply(value));bone.updateWorldMatrix(false,true);}
    function clearSole(leg, contact, orientation, scale, input, tolerance = 0){
      // Contact-space blending keeps a paw on the surface while the torso and
      // upper joints ease into the gait. Check the measured sole polygon too:
      // a pitched toe can otherwise pass below a level contact centre.
      const clearance=Math.max(.0005,height*scale*.0005),original=contact.y;
      for(const sole of leg.solePoints){
        const offset=sole.clone().sub(leg.soleOffset).multiplyScalar(scale).applyQuaternion(orientation);
        contact.y=Math.max(contact.y,groundAt(contact.x+offset.x,contact.z+offset.z,input)+clearance-offset.y);
      }
      if(contact.y-original<=tolerance)contact.y=original;
      return contact;
    }
    function solve(leg, contact, orientation, scale, blended = false){
      const target=contact.clone().sub(virtual).sub(leg.soleOffset.clone().multiplyScalar(scale).applyQuaternion(orientation));
      const hip=leg.upper.getWorldPosition(vec());
      // Some supplied clips also animate joint positions. A fade into a
      // repaired bind chain therefore has its own intermediate segment lengths.
      // Measure those existing segments; never stretch them to reach a target.
      const nativeKnee=blended?leg.lower.getWorldPosition(vec()):null;
      const l1=blended?hip.distanceTo(nativeKnee):leg.l1*scale;
      const l2=blended?nativeKnee.distanceTo(leg.foot.getWorldPosition(vec())):leg.l2*scale;
      let delta=target.clone().sub(hip);
      // Tiny pelvis/shoulder translations absorb reach at the edge of a stride.
      // The two limb segments retain their measured lengths; no knee is locked
      // or stretched, and the torso need not spend a whole walk crouching.
      leg.hipCorrection=Math.min(Math.max(0,delta.length()-(l1+l2)*.996),(l1+l2)*.065);
      if(leg.hipCorrection>0){
        const wanted=hip.clone().addScaledVector(delta.clone().normalize(),leg.hipCorrection);
        leg.upper.position.copy(leg.upper.parent.worldToLocal(wanted));leg.upper.updateWorldMatrix(false,true);
        leg.upper.getWorldPosition(hip);delta=target.clone().sub(hip);
      }
      const knee=leg.lower.getWorldPosition(vec());
      const rawDistance=delta.length(),distance=clamp(rawDistance,Math.abs(l1-l2)+1e-5,(l1+l2)*.998);
      const direction=delta.normalize();if(direction.lengthSq()<.5)direction.set(0,-1,0);
      // Fore elbows flex back; hind stifles flex forward. This is expressed in
      // model coordinates and works with either identity or Blender bind axes.
      const pole=new T.Vector3(0,0,leg.front?-1:1).applyQuaternion(worldQuat);
      pole.addScaledVector(direction,-pole.dot(direction)).normalize();
      const along=(l1*l1-l2*l2+distance*distance)/(2*distance),away=Math.sqrt(Math.max(0,l1*l1-along*along));
      const wantedKnee=hip.clone().addScaledVector(direction,along).addScaledVector(pole,away);
      const wantedAnkle=hip.clone().addScaledVector(direction,distance);
      const q1=quat().setFromUnitVectors(knee.clone().sub(hip).normalize(),wantedKnee.clone().sub(hip).normalize()).multiply(leg.upper.getWorldQuaternion(quat()));
      setWorldQ(leg.upper,q1);
      const currentKnee=leg.lower.getWorldPosition(vec()),currentAnkle=leg.foot.getWorldPosition(vec());
      const q2=quat().setFromUnitVectors(currentAnkle.sub(currentKnee).normalize(),wantedAnkle.sub(currentKnee).normalize()).multiply(leg.lower.getWorldQuaternion(quat()));
      setWorldQ(leg.lower,q2);setWorldQ(leg.foot,orientation);
      leg.reachError=Math.max(0,rawDistance-distance);
    }

    function bodyPose(input, gait, run, scale) {
      const a=TAU*phase, speed=clamp(currentRate,0,1.6), turn=clamp(turnLag,-.45,.45);
      let dy=0,pitch=0,roll=0;flightHeight=0;
      if(quad){
        const bob=legLength*(run?.026:.008)*Math.cos(a*2-.35);
        const clearance=Math.max(0,...legs.map(l=>l.base.y-floor));
        dy=-legLength*(run?.12:quad.crouch)-Math.min(clearance,legLength*.045)+bob;
        pitch=(run?(family==='tiger'?.045:.025):.011)*Math.sin(a*2-.2);
        roll=.006*Math.sin(a)+turn*.035;
      }else if(family==='rabbit'){
        const flightStart=(legs.length===4?.18:0)+gait.duty;
        const f=phase%1,fp=clamp((f-flightStart)/(1-flightStart),0,1);
        const hop=f>=flightStart?Math.sin(Math.PI*fp)**2*height*(run?.080:.045):0;
        const compress=f<flightStart?Math.sin(Math.PI*f/flightStart)**2*legLength*(run?.10:.07):0;
        dy=hop-compress-legLength*.060-finite(source.locomotionProfile?.supportCrouch);
        flightHeight=hop*scale;pitch=(run?.065:.036)*Math.cos(a-.25);
      }else if(!flying){dy=-legLength*.065+legLength*.008*Math.cos(a*2);pitch=.012*Math.sin(a*2);roll=.009*Math.sin(a);}
      else if(family==='dragon'){
        const amp=run?.115:.085,t=elapsed*(run?2.45:1.7);
        dy=height*(.085+.016*Math.sin(t-.5));flightHeight=dy*scale;
        root.position.x+=height*.013*Math.sin(t);
        modelAxis(body,zAxis,amp*.35*Math.sin(t-2.1)-turn*.10);
        const chain=['spine01','spine02','spine03','spine04'];
        chain.forEach((name,i)=>{const b=byName[name],lag=(3-i)*.60;
          modelAxis(b,zAxis,amp*Math.sin(t-lag)+turn*(.025+i*.025));
          modelAxis(b,yAxis,amp*.45*Math.sin(t-lag-.5)+turn*(.05+i*.035));
        });
        for(let i=1;i<=4;i++){
          const b=byName['tail0'+i];modelAxis(b,yAxis,amp*(1.1+i*.18)*Math.sin(t-2.7-i*.6)-turn*.10);
          modelAxis(b,zAxis,amp*.45*Math.sin(t-2.4-i*.65));
        }
        modelAxis(byName.neck,yAxis,turn*.20-amp*.20*Math.sin(t));
        modelAxis(head,zAxis,-amp*.35*Math.sin(t));modelAxis(head,yAxis,turn*.15);
        for(const side of ['l','r'])for(const kind of ['arm','leg']){
          const sign=side==='l'?1:-1,b=byName[kind+side+'upper'],lower=byName[kind+side+'lower'];
          modelAxis(b,xAxis,.07*Math.sin(t+(kind==='leg'?-1.3:0)+sign*.8));modelAxis(lower,xAxis,.05*Math.sin(t-1.0+sign*.8));
        }
      }else{
        const a=elapsed*TAU*(run?1.42:.92),p=mod(a/TAU);
        const flap=p<.42?smooth(p/.42):1-smooth((p-.42)/.58),swing=(flap*2-1)*(run?.44:.34);
        dy=height*(.115+.018*Math.sin(a-.8));flightHeight=dy*scale;pitch=.025+.014*Math.sin(a-.7);roll=turn*.07;
        for(const [side,sign]of [['l',1],['r',-1]]){
          modelAxis(byName['wing'+side+'01'],zAxis,sign*swing);
          modelAxis(byName['wing'+side+'02'],zAxis,sign*.11*Math.sin(a-.60));
          modelAxis(byName['wing'+side+'03'],zAxis,sign*.08*Math.sin(a-1.10));
          modelAxis(byName['leg'+side+'upper'],xAxis,.24);modelAxis(byName['leg'+side+'lower'],xAxis,-.18);
        }
        modelAxis(byName.tail01,xAxis,.045*Math.sin(a-.95));modelAxis(byName.tail01,yAxis,.020*Math.sin(a-1.15));
        modelAxis(byName.tail02,xAxis,.065*Math.sin(a-1.45));modelAxis(byName.tail02,yAxis,.025*Math.sin(a-1.7));
      }
      root.position.y+=dy;root.updateWorldMatrix(false,true);
      if(!flying||family==='phoenix'){
        modelAxis(body,xAxis,pitch);modelAxis(body,zAxis,roll);
        modelAxis(head,xAxis,-pitch*.85);modelAxis(head,zAxis,-roll*.75);
      }
      if(!flying){
        const tails=softTail.length?[]:nodes.filter(b=>/^tail/i.test(b.name));
        tails.forEach((bone,i)=>{modelAxis(bone,yAxis,(family==='fox'?.07:family==='rabbit'?.025:.045)*Math.sin(a-.55-i*.6));});
        for(const side of ['l','r']){
          const ear=byName['ear'+side]||byName['ear'+side+'01'];
          if(family==='rabbit')modelAxis(ear,xAxis,-(run?.12:.065)*Math.sin(a-.7));
          if(family==='phoenix')modelAxis(byName['wing'+side],zAxis,(side==='l'?1:-1)*(.035+.035*Math.sin(a-.4)));
        }
      }
      refresh(model);
    }

    // Restore the previous unmodified mixer sample before the mixer evaluates
    // again. Three's PropertyMixer may skip constant tracks; without this step
    // a procedural offset can survive a clip change or accumulate on a ribbon.
    function beforeMixer(){
      for(const[b,s]of savedNative){b.position.copy(s.p);b.quaternion.copy(s.q);b.scale.copy(s.s);}
      savedNative.clear();
      for(const item of source.ribbonMotion?.bones||[]){const b=byName[key(item.bone)];if(b)setRest(b);}
    }
    function protectBodyFloor(input,scale){
      if(!bodyFloorProbes.length||flying)return;
      refresh(model);for(const mesh of meshes)mesh.skeleton.update();let lift=0;
      for(const item of bodyFloorProbes){
        item.mesh.getVertexPosition(item.index,p).applyMatrix4(item.mesh.matrixWorld);
        lift=Math.max(lift,groundAt(p.x+virtual.x,p.z+virtual.z,input)+height*scale*.0006-p.y);
      }
      lift=Math.min(lift,legLength*scale*.16);if(lift<=0)return;
      root.position.y+=lift/scale;root.updateWorldMatrix(false,true);
      // Soft hip tissue can carry a small pelvis correction while the limb
      // lengths and paw contact stay unchanged. Never stretch a bone to reach.
      for(const leg of legs){
        const parentScale=leg.upper.parent.getWorldScale(vec());
        const shift=new T.Vector3(0,-lift,0).applyQuaternion(leg.upper.parent.getWorldQuaternion(quat()).invert());
        shift.set(shift.x/parentScale.x,shift.y/parentScale.y,shift.z/parentScale.z);leg.upper.position.add(shift);
      }
      refresh(model);
    }

    function fawnGesture(input,context,reduced){
      habitOverlay=null;
      if(family!=='deer'||stage!==1||reduced||input.turning||!['Idle','Walk','Run'].includes(input.mode))return;
      const habit=input.habit,travelling=['Walk','Run'].includes(input.mode);
      if(!['ear_flick','alert','graze','dash'].includes(habit)||travelling!==(habit==='dash')||habit==='dash'&&input.mode!=='Run')return;
      const progress=clamp(finite(input.habitProgress,.5),0,1);
      const gain=clamp(finite(input.habitWeight,Math.sin(Math.PI*progress)),0,1)*(1-clamp(finite(context.sleepWeight),0,1));
      if(gain<=0)return;
      // Preserve the source mixer sample so paused frames and later Idle/Sleep
      // poses never inherit yesterday's procedural rotation. Only these three
      // upper joints are touched: the planted hoof chains stay with the gait.
      const joints=[head,byName.earl,byName.earr].filter(Boolean);
      for(const bone of joints)if(!savedNative.has(bone))savedNative.set(bone,{p:bone.position.clone(),q:bone.quaternion.clone(),s:bone.scale.clone()});
      const pulse=(start,end)=>progress>start&&progress<end?Math.sin(Math.PI*(progress-start)/(end-start))**2:0;
      if(habit==='ear_flick'){
        const left=pulse(.13,.43),right=pulse(.43,.75);
        modelAxis(byName.earl,zAxis,(.05+.25*left)*gain);modelAxis(byName.earr,zAxis,-(.05+.25*right)*gain);
        modelAxis(byName.earl,yAxis,-.13*left*gain);modelAxis(byName.earr,yAxis,.13*right*gain);
        modelAxis(head,zAxis,.028*(left-right)*gain);
      }else if(habit==='alert'){
        modelAxis(head,xAxis,-.17*gain);
        modelAxis(head,yAxis,.30*Math.sin(TAU*(progress-.12))*gain);
        modelAxis(head,zAxis,.025*Math.sin(TAU*progress)*gain);
        modelAxis(byName.earl,xAxis,-.10*gain);modelAxis(byName.earr,xAxis,-.10*gain);
      }else if(habit==='graze'){
        // This source has no separate neck or jaw. A rounded head dip and a
        // small sniff are truthful to its rig; there is no simulated chewing.
        modelAxis(head,xAxis,(.48+.025*Math.sin(TAU*progress*2.5))*gain);
        modelAxis(head,yAxis,.055*Math.sin(TAU*progress)*gain);
        head.position.y-=height*.010*gain;head.position.z+=height*.012*gain;
        modelAxis(byName.earl,zAxis,.07*gain);modelAxis(byName.earr,zAxis,-.07*gain);
      }else{
        modelAxis(head,xAxis,-.055*gain);
        for(const side of ['l','r'])modelAxis(byName['ear'+side],xAxis,-.10*gain);
      }
      habitOverlay={revision:123,habit,weight:gain,progress,joints:joints.map(b=>b.name),kind:habit==='dash'?'contact-driven-run':'fawn-head-and-ears'};
    }

    function tailFollowThrough(input,context,reduced,dt,dyaw){
      tailActive=false;
      if(!softTail.length||reduced)return;
      const travelling=['Walk','Run'].includes(input.mode);
      if(dt>0){
        const speed=travelling?clamp(currentRate,0,1.6):0;
        // Time-based damping gives the same settle at high or low frame rates.
        // Zero-time redraws (camera moves while paused) never change this state.
        tailSpeed+=(speed-tailSpeed)*(1-Math.exp(-dt*4.5));
        const turn=clamp(finite(input.turn?.rate,dyaw/dt),-1.5,1.5);
        tailTurn+=(turn-tailTurn)*(1-Math.exp(-dt*3.8));
      }
      const sleep=clamp(finite(context.sleepWeight,input.mode==='Sleep'?1:0),0,1);
      const regular=clamp(finite(context.regularWeight,['Idle','Walk','Run'].includes(input.mode)?1:0),0,1);
      const awake=1-sleep;
      const tiger=family==='tiger',young=stage===1?.78:1;
      const phase=elapsed*(tiger?1.56:1.24)+stage*.37+(tiger?.25:1.08);
      const settle=1-Math.exp(-elapsed*4.5);
      const gain=awake*(.45+.55*regular)*young*settle;
      tailActive=gain>1e-6;
      for(let i=0;i<softTail.length;i++){
        const bone=softTail[i],depth=i/Math.max(1,softTail.length-1);
        if(!savedNative.has(bone))savedNative.set(bone,{p:bone.position.clone(),q:bone.quaternion.clone(),s:bone.scale.clone()});
        // Keep the authored resting curl, but remove the full awake swish that
        // the source repeats in Sleep. Expressive clips retain their own tail
        // pose; ordinary and sleeping poses fade without a final-frame snap.
        // Never alias a slerp output with its end quaternion (Three r160).
        const controlled=clamp(regular+sleep,0,1);
        if(controlled>0){
          const posture=rest.get(bone).q.clone().slerp(sleepTail.get(bone),sleep/controlled);
          bone.quaternion.slerp(posture,controlled);
        }
        bone.updateWorldMatrix(false,true);
        const lag=depth*(tiger?1.25:1.40);
        const breath=.86+.14*Math.sin(elapsed*.43+stage*.7-depth*.35);
        const sweep=(tiger?.145:.125)+(tiger?.115:.105)*depth;
        const wave=Math.sin(phase-lag)+.14*Math.sin(phase*.61-lag*.75+.8);
        const sway=sweep*(1+tailSpeed*.30)*wave*breath-tailTurn*(.045+.075*depth);
        const lift=(.016+.024*depth)*(1+tailSpeed*.20)*Math.sin(phase*.81-lag-.9);
        modelAxis(bone,yAxis,sway*gain);
        modelAxis(bone,xAxis,lift*gain);
      }
    }

    function update(input={}, context={}) {
      if(disposed)return;
      const dt=Math.max(0,finite(context.dt,input.delta)), reduced=!!input.reducedMotion;
      elapsed=finite(context.elapsed,elapsed+dt);
      refresh(model);model.getWorldPosition(worldPosition);model.getWorldQuaternion(worldQuat);model.getWorldScale(viewScale);
      const scale=Math.max(.0001,Math.abs(viewScale.x));forward.set(0,0,1).applyQuaternion(worldQuat);forward.y=0;forward.normalize();
      const yaw=Math.atan2(forward.x,forward.z),dyaw=lastYaw===null?0:Math.atan2(Math.sin(yaw-lastYaw),Math.cos(yaw-lastYaw));
      const moving=['Walk','Run'].includes(input.mode), rabbitHop=family==='rabbit'&&input.habit==='hop'&&input.mode!=='Sleep';
      const currentClip=context.currentClip||input.mode;
      // The adult phoenix must retain its remaining hover contribution while
      // Idle/Walk/Run fade into Sleep. Dropping it on the requested clip name
      // removes the full flight height on the very first blend frame.
      const sleepFlightFade=family==='phoenix'&&stage>=3&&currentClip==='Sleep'&&finite(context.regularWeight)>1e-6;
      const naturalFlight=flying&&(['Idle','Walk','Run'].includes(currentClip)||sleepFlightFade);
      const nextSpace=input.locomotionSpace||'treadmill';
      if(nextSpace!==space){space=nextSpace;virtual.set(0,0,0);active=false;lastModelPosition=null;lastYaw=null;}
      const inferred=lastModelPosition?Math.hypot(worldPosition.x-lastModelPosition.x,worldPosition.z-lastModelPosition.z):0;
      const run=input.mode==='Run',gait=modes[run?'Run':'Walk'];
      if(moving)currentMode=run?'Run':'Walk';
      const priorGait=modes[currentMode];
      let distance=space==='world'?Math.max(0,finite(input.travelDistance,inferred)):(moving?priorGait.speed*scale*dt*Math.max(0,finite(input.rate,1)):0);
      if(space==='treadmill'&&dt>0)virtual.addScaledVector(forward,distance);
      if(rabbitHop&&!moving)distance=priorGait.speed*scale*dt;
      const rotationDistance=Math.abs(dyaw)*legLength*scale*.38;
      const phaseDistance=Math.max(distance,rotationDistance);
      currentSpeed=dt>0?distance/dt:currentSpeed;currentRate=currentSpeed/Math.max(.0001,priorGait.speed*scale);
      weight=clamp(finite(context.locomotionWeight,moving?1:0),0,1);
      if(rabbitHop)weight=Math.max(weight,clamp(finite(input.habitWeight,Math.sin(Math.PI*finite(input.habitProgress,.5))),0,1));
      if(naturalFlight)weight=Math.max(weight,clamp(finite(context.regularWeight,1),0,1));
      if(reduced)weight=0;
      if(weight>1e-6){
        if(!active){for(const leg of legs)leg.state=null;active=true;}
        if(dt>0&&!reduced){phase+=phaseDistance/Math.max(.0001,priorGait.cycleDistance*scale);lastStep=phaseDistance;}
        turnLag+=(clamp(finite(input.turn?.rate,dt>0?dyaw/dt:0),-1.5,1.5)-turnLag)*(1-Math.exp(-dt*5));
        const blendContacts=!flying&&weight<1&&finite(context.sleepWeight)<1e-6;
        if(blendContacts)for(const leg of legs){leg.nativeContact=leg.foot.localToWorld(leg.soleOffset.clone());leg.nativeQ=leg.foot.getWorldQuaternion(quat());}
        savedNative.clear();for(const b of owned){savedNative.set(b,{p:b.position.clone(),q:b.quaternion.clone(),s:b.scale.clone()});setRest(b);}
        refresh(model);bodyPose(input,priorGait,currentMode==='Run',scale);protectBodyFloor(input,scale);contactStatus.length=0;
        if(!flying){
          for(const leg of legs){
            const offset=priorGait.offsets[leg.id]||0,cycle=Math.floor(phase-offset),p=mod(phase-offset),stance=p<priorGait.duty;
            const base=worldBase(leg),stride=priorGait.stride*scale,cycleDistance=priorGait.cycleDistance*scale;
            const q=contactQ(leg),floorAt=point=>groundAt(point.x,point.z,input)+Math.max(.0005,height*scale*.0005);
            let state=leg.state;
            if(!state){
              const contact=base.clone();
              // Match the first partial support interval to the distance phase.
              // Starting every paw at the neutral pose would make the first
              // stance travel a whole stride behind the body before toe-off.
              if(stance)contact.addScaledVector(forward,stride*.5-cycleDistance*p);
              contact.y=floorAt(contact);
              state=leg.state={contact,q:q.clone(),cycle,stance,swingStart:contact.clone(),swingEnd:contact.clone(),lastPhase:p};
              if(!stance){state.swingStart.copy(contact).addScaledVector(forward,-stride*.25);}
            }
            let target,orientation;
            if(stance){
              if(!state.stance||cycle!==state.cycle){
                state.contact.copy(base).addScaledVector(forward,stride*.5-cycleDistance*p);
                state.contact.y=floorAt(state.contact);state.q.copy(q);
              }
              state.contact.y=floorAt(state.contact);target=state.contact.clone();orientation=state.q.clone();
            }else{
              if(state.stance||cycle!==state.cycle)state.swingStart.copy(state.contact);
              const u=(p-priorGait.duty)/(1-priorGait.duty);
              state.swingEnd.copy(base).addScaledVector(forward,stride*.5+cycleDistance*(1-p));state.swingEnd.y=floorAt(state.swingEnd);
              target=state.swingStart.clone().lerp(state.swingEnd,smoother(u));
              target.y+=priorGait.lift*scale*Math.sin(Math.PI*u)**2;
              if(family==='rabbit')target.y+=flightHeight*.72;
              orientation=state.q.clone().slerp(q,smooth(u));
              orientation.premultiply(quat().setFromAxisAngle(xAxis.clone().applyQuaternion(worldQuat),-.10*Math.sin(Math.PI*u)**2));
            }
            // A teleport/house rescale is not an enormously stretched step.
            if(target.clone().sub(virtual).distanceTo(leg.upper.getWorldPosition(vec()))>leg.length*scale*1.45){
              state.contact.copy(base);state.contact.y=floorAt(state.contact);state.swingStart.copy(state.contact);target.copy(state.contact);state.q.copy(q);orientation.copy(q);
            }
            // A stone or bridge edge can sit under the toe while the sole
            // centre is still over grass. Keep the whole support footprint
            // above that ledge, including at full gait weight. A small tolerance
            // preserves the existing level support on barely sloping grass.
            clearSole(leg,target,orientation,scale,input,height*scale*.0025);
            if(stance)state.contact.y=target.y;
            solve(leg,target,orientation,scale);
            leg.poseTarget=target.clone();leg.poseOrientation=orientation.clone();
            state.cycle=cycle;state.stance=stance;state.lastPhase=p;
            const actual=leg.foot.localToWorld(leg.soleOffset.clone());
            contactStatus.push({id:leg.id,bone:leg.foot.name,stance,phase:p,cycle,target:target.clone().sub(virtual).toArray(),actual:actual.toArray(),error:actual.distanceTo(target.clone().sub(virtual)),reachError:leg.reachError,hipCorrection:leg.hipCorrection,
              soleVertices:leg.probes.length,ground:groundAt(target.x,target.z,input)});
          }
        }
        if(weight<1)for(const b of owned){
          const s=savedNative.get(b);b.position.lerpVectors(s.p,b.position,weight);
          // r160's slerpQuaternions copies its first argument into `this`.
          // Keep adult phoenix/dragon targets intact while fading from flight.
          // The v141 forearms make the dragon's old first-frame snap visible:
          // using this same quaternion as the end argument overwrites it.
          if((family==='phoenix'||family==='dragon')&&stage>=3)b.quaternion.slerp(s.q,1-weight);
          else b.quaternion.slerpQuaternions(s.q,b.quaternion,weight);
          b.scale.lerpVectors(s.s,b.scale,weight);
        }
        if(blendContacts){
          // Blending solved joint rotations follows an arc, not the ground
          // plane. During the old .38 s start/stop fade it sank real soles by
          // up to .08 world units. Blend the two contact positions instead,
          // then solve against the *final* blended hips. Intentional raised
          // feet and rabbit flight retain their positive clearance.
          refresh(model);protectBodyFloor(input,scale);
          for(let i=0;i<legs.length;i++){
            const leg=legs[i],contact=leg.nativeContact.clone().add(virtual).lerp(leg.poseTarget,weight);
            const orientation=leg.nativeQ.clone().slerp(leg.poseOrientation,weight);
            clearSole(leg,contact,orientation,scale,input);solve(leg,contact,orientation,scale,true);
            leg.poseTarget=contact;contactStatus[i].target=contact.clone().sub(virtual).toArray();
          }
        }
      }else{
        active=false;contactStatus.length=0;
        if(!flying&&input.mode==='Idle'&&(context.currentClip||'Idle')==='Idle'&&typeof options.groundHeightAt==='function'){
          // The native standing pose remains authoritative. Only lift a foot
          // that actually intersects a raised surface; never pull an airborne
          // foot down, or flatten the authored Sleep / expressive poses.
          for(const leg of legs){
            const contact=leg.foot.localToWorld(leg.soleOffset.clone()).add(virtual),before=contact.y;
            const orientation=leg.foot.getWorldQuaternion(quat());
            clearSole(leg,contact,orientation,scale,input,height*scale*.0025);
            if(contact.y<=before)continue;
            for(const bone of [leg.upper,leg.lower,leg.foot])if(!savedNative.has(bone))savedNative.set(bone,{p:bone.position.clone(),q:bone.quaternion.clone(),s:bone.scale.clone()});
            solve(leg,contact,orientation,scale,true);
          }
        }
      }
      // Recovered v119 cloth has its own anchored chain. The free end lags the
      // base and follows a continuous breeze; it is not an anatomical tail.
      const ribbon=source.ribbonMotion;
      rabbitRibbon?.update(input,context);
      if(restored&&ribbon&&!reduced){
        const sleep=clamp(finite(context.sleepWeight),0,1),gain=1-sleep*(1-finite(ribbon.sleepMultiplier,.22));
        for(const item of rabbitRibbon?[]:ribbon.bones||[]){
          const bone=byName[key(item.bone)];if(!bone)continue;
          setRest(bone);
          const t=elapsed*finite(item.frequency,.92)+finite(item.phase),wind=.76+.24*Math.sin(elapsed*.31+.8);
          const a=(finite(item.bias)+finite(item.amplitude)*Math.sin(t)*wind)*gain;
          const b=finite(item.secondaryAmplitude)*Math.sin(t*.73-.5)*gain;
          bone.quaternion.multiply(quat().setFromAxisAngle(new T.Vector3(...item.axis).normalize(),a));
          if(item.secondaryAxis)bone.quaternion.multiply(quat().setFromAxisAngle(new T.Vector3(...item.secondaryAxis).normalize(),b));
        }
        // The long right ribbon in the recovered second form can touch the
        // floor while the hind legs compress. Bend that free cloth chain up;
        // never move the paws or the entire rabbit to clear an accessory.
        for(const item of source.locomotionAccessories||[]){
          const bone=byName[key(item.bone)],mesh=meshes[Math.max(0,Math.trunc(finite(item.meshIndex)))];
          if(!bone||!mesh||!item.probeVertices?.length)continue;
          const original=bone.quaternion.clone(),axis=new T.Vector3(...item.axis).normalize();
          const sample=angle=>{
            bone.quaternion.copy(original).multiply(quat().setFromAxisAngle(axis,angle));refresh(model);mesh.skeleton.update();let penetration=0;
            for(const index of item.probeVertices){mesh.getVertexPosition(index,p).applyMatrix4(mesh.matrixWorld);penetration=Math.max(penetration,groundAt(p.x+virtual.x,p.z+virtual.z,input)+height*scale*.0006-p.y);}
            return penetration;
          };
          if(sample(0)<=0)continue;
          const limit=finite(item.maxAngle,.5),positive=sample(limit),negative=sample(-limit),sign=positive<=negative?1:-1;
          if(Math.min(positive,negative)>0){sample(sign*limit);continue;}
          let low=0,high=limit;for(let i=0;i<8;i++){const mid=(low+high)*.5;if(sample(sign*mid)>0)low=mid;else high=mid;}
          sample(sign*high);
        }
      }
      if(restored&&!moving&&!reduced&&input.mode!=='Sleep'){
        const w=clamp(finite(input.habitWeight,Math.sin(Math.PI*finite(input.habitProgress))),0,1),a=elapsed*2.1;
        if(['ear_flick','listen','look'].includes(input.habit))for(const b of [head,byName.earl,byName.earr]){
          if(b&&!savedNative.has(b))savedNative.set(b,{p:b.position.clone(),q:b.quaternion.clone(),s:b.scale.clone()});
        }
        if(['ear_flick','listen'].includes(input.habit))for(const [side,s]of [['l',1],['r',-1]]){
          modelAxis(byName['ear'+side],xAxis,-.19*w);modelAxis(byName['ear'+side],zAxis,s*.10*w*Math.sin(a+s*.55));
        }
        if(input.habit==='look')modelAxis(head,yAxis,.20*w*Math.sin(a*.66));
      }
      fawnGesture(input,context,reduced);
      tailFollowThrough(input,context,reduced,dt,dyaw);
      refresh(model);
      // Diagnostics and contact shadows must see the rendered pose, including
      // mixer fades and secondary gestures, rather than the pre-blend IK pose.
      for(let i=0;i<contactStatus.length;i++){
        const leg=legs[i],contact=contactStatus[i],actual=leg.foot.localToWorld(leg.soleOffset.clone());
        contact.actual=actual.toArray();contact.error=actual.distanceTo(new T.Vector3(...contact.target));
        contact.reachError=leg.reachError;contact.hipCorrection=leg.hipCorrection;
        contact.ground=groundAt(actual.x+virtual.x,actual.z+virtual.z,input);
      }
      lastModelPosition=worldPosition.clone();lastYaw=yaw;poseRevision++;
    }

    function locomotion(requestedSpeed,running=false,worldScale=1,approaching=false){
      const requested=Math.max(0,finite(requestedSpeed)),scale=Math.abs(model.scale.x)*Math.max(.05,finite(worldScale,1));
      const run=running||!approaching&&requested>modes.Walk.speed*scale*1.65,mode=run?'Run':'Walk',baseSpeed=modes[mode].speed*scale;
      const speed=Math.min(requested,baseSpeed*(run?1.65:1.4));
      return{mode,speed,rate:speed/Math.max(.0001,baseSpeed),baseSpeed};
    }
    // Borrowed, reusable data for scene contact shadows. This samples existing
    // bone matrices in every pose, including Idle and Sleep, without touching
    // the mixer, walking anchors, skin vertices, or animation time.
    function getGroundContacts(){
      if(disposed)return groundContacts;
      model.updateWorldMatrix(true,true);model.getWorldScale(groundScale);
      const scale=Math.max(Math.abs(groundScale.x),Math.abs(groundScale.z));
      for(let i=0;i<legs.length;i++){
        const leg=legs[i],sample=groundContacts.feet[i];
        groundSample.copy(leg.soleOffset).applyMatrix4(leg.foot.matrixWorld);
        sample.x=groundSample.x;sample.y=groundSample.y;sample.z=groundSample.z;sample.radius=leg.soleRadius*scale;
      }
      groundContacts.flightHeight=flightHeight*weight;return groundContacts;
    }
    // A brief grazing bow uses the same measured sole offsets and two-link
    // solver as walking. Capture support before the upper body moves, keeping
    // the animation's actual foot placement and joint lengths unchanged.
    function plantGesture(pose,input={}){
      if(disposed||flying||typeof pose!=='function'){pose?.();return;}
      refresh(model);model.getWorldQuaternion(worldQuat);model.getWorldScale(viewScale);
      const scale=Math.max(.0001,Math.abs(viewScale.x));
      const support=legs.map(leg=>({leg,contact:leg.foot.localToWorld(leg.soleOffset.clone()).add(virtual),orientation:leg.foot.getWorldQuaternion(quat())}));
      for(const leg of legs)for(const b of [leg.upper,leg.lower,leg.foot])if(!savedNative.has(b))savedNative.set(b,{p:b.position.clone(),q:b.quaternion.clone(),s:b.scale.clone()});
      pose();refresh(model);
      for(const item of support){
        clearSole(item.leg,item.contact,item.orientation,scale,input,height*scale*.0025);
        solve(item.leg,item.contact,item.orientation,scale,true);
      }
      refresh(model);
    }
    function getStatus(){return{version:121,groundContactRevision:130,kind:flying?modes.Walk.kind:family==='rabbit'?modes.Walk.kind:quad?'quadruped':'biped',family,stage,
      phase:mod(phase),cycles:phase,rate:currentRate,speed:currentSpeed,elapsed,active,weight,space,flightHeight,
      modes,contacts:contactStatus.map(c=>({...c,target:c.target.slice(),actual:c.actual.slice()})),rigRepair:{...repair},sourceHeight:height,legLength,poseRevision,
      grounding:'world-sole-contacts',turning:'planted-support-and-replant',ribbon:restored&&!!source.ribbonMotion,
      ribbonMotion:rabbitRibbon?.getStatus()||null,
      habitOverlay:habitOverlay?{...habitOverlay,joints:habitOverlay.joints.slice()}:null,
      tailMotion:softTail.length?{revision:140,active:tailActive,bones:softTail.map(b=>b.name),clock:elapsed,speed:tailSpeed,turn:tailTurn,kind:'root-to-tip-follow-through'}:null};}
    function dispose(){
      if(disposed)return;disposed=true;for(const leg of legs)leg.state=null;contactStatus.length=0;groundContacts.feet.length=0;
      rabbitRibbon?.dispose();
      const attached=new Set();model.traverse(node=>{if(node.geometry)attached.add(node.geometry);});
      for(const geometry of replacedGeometries)if(!attached.has(geometry))geometry.dispose();
      replacedGeometries.clear();
    }
    return{version:121,beforeMixer,update,locomotion,getStatus,getGroundContacts,plantGesture,dispose,getOwnedGeometries:()=>[...ownedGeometries,...(rabbitRibbon?.getOwnedGeometries()||[])]};
  }
  global.SpiritPetNaturalGait=Object.freeze({version:121,create,profiles:PROFILES});
})(typeof window!=='undefined'?window:globalThis);
