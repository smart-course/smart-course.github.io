/* v133 posture / v132 rig / Three r160: raised, flexible adult phoenix feathers.
 * The supplied surface and atlas stay intact. Only instance skin weights and
 * extra bind-preserving bones change; no source GLB is rewritten. */
(function (global) {
  'use strict';
  const controllers = new WeakMap();
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const finite = (n, fallback = 0) => Number.isFinite(n) ? n : fallback;
  const smooth = n => { n = clamp(n, 0, 1); return n * n * (3 - 2 * n); };
  const normalized = name => String(name).toLowerCase().replace(/[^a-z0-9]/g, '');

  function create(model, options = {}) {
    if (controllers.has(model)) return controllers.get(model);
    const T = options.THREE || global.THREE, spec = options.spec || model?.userData?.petFinal;
    if (!T || spec?.family !== 'phoenix' || ![3, 4].includes(Number(spec.stage))) return null;
    const meshes = [], originals = new Set(), originalSkeletons = new Set(), ownedGeometries = [], chains = [];
    let hips = null;
    model.traverse(node => {
      if (node.isBone && normalized(node.name) === 'hips') hips = node;
      if (node.isSkinnedMesh) meshes.push(node);
    });
    if (!hips || !meshes.length) return null;
    model.updateWorldMatrix(true, false); model.updateMatrixWorld(true);
    const inverse = model.matrixWorld.clone().invert(), samples = [], bound = new T.Box3(), tailBound = new T.Box3();
    const p = new T.Vector3();
    for (const mesh of meshes) {
      mesh.skeleton.update();
      const indices=mesh.geometry.attributes.skinIndex, weights=mesh.geometry.attributes.skinWeight;
      if (!indices || !weights) continue;
      for (let i=0;i<indices.count;i++) {
        mesh.getVertexPosition(i,p).applyMatrix4(mesh.matrixWorld).applyMatrix4(inverse);
        bound.expandByPoint(p); samples.push({mesh,index:i,p:p.clone()});
      }
    }
    const height=Math.max(.1,bound.max.y-bound.min.y);
    const hipPosition=hips.getWorldPosition(new T.Vector3()).applyMatrix4(inverse);
    const cutY=hipPosition.y-height*.035, tipY=bound.min.y+height*.12, strands=[];
    // The imported long tips are incorrectly weighted to the legs. Below the
    // rump, welded triangle connectivity separates the three real feather
    // sheets from both feet, including the forward-curled, low-lying ends.
    for (const mesh of meshes) {
      const groups=[], welded=new Map(), groupFor=[];
      for(const item of samples.filter(sample=>sample.mesh===mesh)) {
        const key=item.p.toArray().map(value=>Math.round(value*100000)).join(',');
        let index=welded.get(key);
        if(index===undefined){index=groups.length;welded.set(key,index);groups.push({items:[],edges:new Set(),p:item.p,index});}
        groups[index].items.push(item);groupFor[item.index]=index;
      }
      if(!groups.length)continue;
      const triangles=mesh.geometry.index, count=triangles?triangles.count:mesh.geometry.attributes.position.count;
      for(let i=0;i<count;i+=3){
        const a=groupFor[triangles?triangles.getX(i):i],b=groupFor[triangles?triangles.getX(i+1):i+1],c=groupFor[triangles?triangles.getX(i+2):i+2];
        groups[a].edges.add(b).add(c);groups[b].edges.add(a).add(c);groups[c].edges.add(a).add(b);
      }
      const visited=new Set();
      for(const seed of groups){
        if(seed.p.y>=cutY||visited.has(seed.index))continue;
        const component=[],stack=[seed];visited.add(seed.index);let minY=Infinity,minZ=Infinity;
        while(stack.length){const group=stack.pop();component.push(group);minY=Math.min(minY,group.p.y);minZ=Math.min(minZ,group.p.z);
          for(const index of group.edges)if(!visited.has(index)&&groups[index].p.y<cutY){visited.add(index);stack.push(groups[index]);}
        }
        if(component.length>24&&minY<tipY&&minZ<hipPosition.z-height*.06)strands.push({mesh,groups:component,all:groups});
      }
    }
    if(strands.length!==3)return null;
    strands.sort((a,b)=>a.groups.reduce((v,g)=>v+g.p.x,0)/a.groups.length-b.groups.reduce((v,g)=>v+g.p.x,0)/b.groups.length);
    const joints=[0,.085,.17,.255,.34,.425,.51,.595,.68,.765,.85,.96],laneNames=['L','C','R'];
    let tailAnchor=hips;
    for(const bone of meshes[0].skeleton.bones)if(normalized(bone.name)==='tail01')tailAnchor=bone;
    const rootQ=tailAnchor.getWorldQuaternion(new T.Quaternion()).invert().multiply(model.getWorldQuaternion(new T.Quaternion()));
    for(let lane=0;lane<strands.length;lane++){
      const strand=strands[lane],allowed=new Set(strand.groups.map(group=>group.index));
      const top=Math.max(...strand.groups.map(group=>group.p.y));
      // Arc length follows the actual folded feather surface. A vertical
      // coordinate alone would lock every horizontal tip to the same joint.
      const heap=[];
      const push=(group,distance)=>{let i=heap.length;heap.push({group,distance});while(i>0){const parent=(i-1)>>1;if(heap[parent].distance<=distance)break;heap[i]=heap[parent];i=parent;}heap[i]={group,distance};};
      const pop=()=>{const first=heap[0],last=heap.pop();if(heap.length){let i=0;while(i*2+1<heap.length){let child=i*2+1;if(child+1<heap.length&&heap[child+1].distance<heap[child].distance)child++;if(heap[child].distance>=last.distance)break;heap[i]=heap[child];i=child;}heap[i]=last;}return first;};
      for(const group of strand.groups){group.distance=Infinity;if(group.p.y>top-height*.012){group.distance=0;push(group,0);}for(const item of group.items)tailBound.expandByPoint(item.p);}
      while(heap.length){const current=pop(),group=current.group;if(current.distance!==group.distance)continue;
        for(const index of group.edges)if(allowed.has(index)){const neighbor=strand.all[index],distance=group.distance+group.p.distanceTo(neighbor.p);if(distance<neighbor.distance){neighbor.distance=distance;push(neighbor,distance);}}
      }
      const length=Math.max(...strand.groups.map(group=>group.distance));strand.length=length;
      const positions=joints.map(depth=>{const position=new T.Vector3();let sum=0;
        for(const group of strand.groups){const weight=Math.max(0,1-Math.abs(group.distance/length-depth)/.14);position.addScaledVector(group.p,weight);sum+=weight;}
        return position.multiplyScalar(1/Math.max(sum,1e-8));
      });
      // Open the entire curled feather into a rearward, rising sweep. Each
      // bind tangent receives its own target direction, distributing the bend
      // along the shaft instead of swinging a rigid C-shaped end as one piece.
      const directionKeys=[0,.14,.28,.42,.56,.70,.84,.96],directionAngles=[3.75,3.85,3.85,4.45,5.45,6.10,6.25,6.30];
      const targetAngles=joints.map(depth=>{let index=0;while(index<directionKeys.length-2&&depth>directionKeys[index+1])index++;const mix=(depth-directionKeys[index])/(directionKeys[index+1]-directionKeys[index]);return directionAngles[index]+(directionAngles[index+1]-directionAngles[index])*mix;});
      const raisedAngles=positions.map((position,j)=>{
        const tangent=j<positions.length-1?positions[j+1].clone().sub(position):position.clone().sub(positions[j-1]);
        const angle=Math.atan2(tangent.z,tangent.y);
        return targetAngles[j]-(angle<0?angle+Math.PI*2:angle);
      });
      // Centre the skin frame between neighbouring directions. The matching
      // child offset preserves the target curve while avoiding a rigid elbow
      // at each joint; the first frame remains quiet at the attached rump.
      const skinAngles=raisedAngles.map((angle,j)=>j?angle*(j<3?.445:j===5?.515:.45)+raisedAngles[j-1]*(j<3?.555:j===5?.485:.55):0);
      const chain=[];
      for(let j=0;j<joints.length;j++){
        const bone=new T.Bone();bone.name='TailFeather'+laneNames[lane]+String(j+1).padStart(2,'0');
        bone.userData.petPhoenixFeather={revision:132,lane,segment:j};
        if(j===0){tailAnchor.add(bone);bone.position.copy(tailAnchor.worldToLocal(model.localToWorld(positions[j].clone())));bone.quaternion.copy(rootQ);}
        else{chain[j-1].bone.add(bone);bone.position.copy(positions[j]).sub(positions[j-1]);}
        chain.push({bone,q:bone.quaternion.clone(),p:bone.position.clone(),depth:joints[j],raise:skinAngles[j]-(j?skinAngles[j-1]:0),pRaise:j?raisedAngles[j-1]-skinAngles[j-1]:0});
      }
      chains.push(chain);
    }
    const added=chains.flat().map(item=>item.bone);
    model.updateWorldMatrix(true,false);model.updateMatrixWorld(true);
    const replacements=new Map();
    for(const mesh of meshes){
      const old=mesh.skeleton;
      if(!replacements.has(old)){
        // Match the original bind space even when prepareModel has already
        // applied an outer presentation scale before motion creation.
        const reference=old.bones.indexOf(hips);if(reference<0)continue;
        const bindWorld=hips.matrixWorld.clone().multiply(old.boneInverses[reference]);
        const inverses=old.boneInverses.map(matrix=>matrix.clone());
        for(const bone of added)inverses.push(bone.matrixWorld.clone().invert().multiply(bindWorld));
        replacements.set(old,new T.Skeleton([...old.bones,...added],inverses));originalSkeletons.add(old);
      }
      const next=replacements.get(old);if(next)mesh.bind(next,mesh.bindMatrix.clone());
    }
    const changed=new Set();let reweightedVertices=0;
    for(let lane=0;lane<strands.length;lane++){
      const strand=strands[lane],mesh=strand.mesh;
      if(!changed.has(mesh)){originals.add(mesh.geometry);mesh.geometry=mesh.geometry.clone();ownedGeometries.push(mesh.geometry);changed.add(mesh);}
      const indices=mesh.geometry.attributes.skinIndex,weights=mesh.geometry.attributes.skinWeight;
      for(const group of strand.groups){
        const longitudinal=clamp(group.distance/strand.length,0,1);
        // One common anchor plus two neighbouring feather joints avoids
        // reintroducing the imported leg weights or four-weight rank seams.
        const amount=smooth(longitudinal/.10);let segment=0;
        while(segment<joints.length-2&&longitudinal>joints[segment+1])segment++;
        const along=clamp((longitudinal-joints[segment])/(joints[segment+1]-joints[segment]),0,1);
        for(const item of group.items){
          const mix=new Map();
          mix.set(mesh.skeleton.bones.indexOf(tailAnchor),1-amount);
          for(const [part,partWeight] of [[segment,1-along],[segment+1,along]]){const joint=mesh.skeleton.bones.indexOf(chains[lane][part].bone);mix.set(joint,(mix.get(joint)||0)+amount*partWeight);}
          const entries=[...mix].filter(([,value])=>value>1e-8).sort((a,b)=>b[1]-a[1]).slice(0,4);
          const sum=entries.reduce((value,entry)=>value+entry[1],0);while(entries.length<4)entries.push([0,0]);
          indices.setXYZW(item.index,...entries.map(entry=>entry[0]));weights.setXYZW(item.index,...entries.map(entry=>entry[1]/sum));reweightedVertices++;
        }
      }
    }
    for(const mesh of changed){mesh.geometry.attributes.skinIndex.needsUpdate=true;mesh.geometry.attributes.skinWeight.needsUpdate=true;}
    model.updateWorldMatrix(true,false);model.updateMatrixWorld(true);for(const mesh of meshes)mesh.skeleton.update();
    let bindSurfaceDrift=0;
    for(const item of samples){item.mesh.getVertexPosition(item.index,p).applyMatrix4(item.mesh.matrixWorld).applyMatrix4(inverse);bindSurfaceDrift=Math.max(bindSurfaceDrift,p.distanceTo(item.p));}
    const xAxis = new T.Vector3(1,0,0), yAxis = new T.Vector3(0,1,0), zAxis = new T.Vector3(0,0,1);
    const q = new T.Quaternion(), worldQ = new T.Quaternion(), worldPosition = new T.Vector3(), scale = new T.Vector3();
    const wind = new T.Vector3(.83,0,.56).normalize(), localWind = new T.Vector3(), previousPosition = new T.Vector3();
    let disposed = false, lastTime = null, lastYaw = null, elapsed = 0, speed = 0, turnRate = 0, sleepBlend = 0, poseRevision = 0, active = false;
    function beforeMixer() {
      if (disposed) return;
      for (const item of chains.flat()) { item.bone.position.copy(item.p); item.bone.quaternion.copy(item.q); }
    }
    function update(input = {}, context = {}) {
      if (disposed) return;
      elapsed = Math.max(0,finite(context.elapsed,elapsed + Math.max(0,finite(context.dt,input.delta))));
      const dt = lastTime === null ? 0 : Math.max(0,elapsed - lastTime), reduced = !!input.reducedMotion;
      model.updateWorldMatrix(true, false); model.getWorldPosition(worldPosition); model.getWorldQuaternion(worldQ); model.getWorldScale(scale);
      const unit = Math.max(.0001,height * Math.abs(scale.x)), direction = zAxis.clone().applyQuaternion(worldQ), yaw = Math.atan2(direction.x,direction.z);
      const measuredSpeed = dt > 0 && lastTime !== null ? worldPosition.distanceTo(previousPosition) / dt : speed;
      const wantedSpeed = clamp(finite(input.speed,measuredSpeed) / unit,0,1.4);
      const wantedTurn = clamp(finite(input.turn?.rate,dt > 0 && lastYaw !== null ? Math.atan2(Math.sin(yaw-lastYaw),Math.cos(yaw-lastYaw)) / dt : 0),-1.3,1.3);
      if (dt > 0) { const follow = 1 - Math.exp(-Math.min(dt,1.2)*3.5); speed += (wantedSpeed-speed)*follow; turnRate += (wantedTurn-turnRate)*follow; }
      if (dt > 0 || lastTime === null) { previousPosition.copy(worldPosition); lastYaw=yaw; lastTime=elapsed; }
      sleepBlend = clamp(finite(context.sleepWeight,input.mode==='Sleep'?1:0),0,1);
      const awake = 1 - sleepBlend, gain = reduced ? 0 : .10 + .90 * awake;
      localWind.copy(wind).applyQuaternion(worldQ.clone().invert());
      const time = elapsed * 1.68, breeze = .83 + .17*Math.sin(elapsed*.43+.7);
      active = !reduced && gain > 0;
      for (let lane = 0; lane < chains.length; lane++) {
        const phase = (lane-1)*.48;
        for (let j = 0; j < chains[lane].length; j++) {
          const item=chains[lane][j], progress=j/(chains[lane].length-1), lag=progress*2.84+phase, flexible=.04+.96*smooth(progress), motionScale=5/chains[lane].length;
          const rawWave=Math.sin(time-lag)+.24*Math.sin(elapsed*.73-lag*.62+.9);
          const wave=rawWave*(.25+.75*smooth(rawWave*.5+.5));
          const sway=Math.sin(time*.87-lag-.6)+.22*Math.sin(elapsed*.53+phase-1.1);
          // This is the new resting shape. Sleep damps the breeze; unfolding
          // the large posture change back into the imported C would sweep the
          // tips through the floor during the body landing crossfade.
          const lift=item.raise+.052*Math.sin(Math.PI*clamp((item.depth-.34)/.34,0,1))**2;
          const bend=lift + (.005+.075*flexible)*wave*breeze*gain*motionScale + speed*.028*flexible*awake*motionScale;
          const side=(.003+.065*flexible)*sway*gain*motionScale*1.03 + localWind.x*.028*flexible*awake*motionScale - turnRate*.035*flexible*awake*motionScale;
          const roll=.026*flexible*Math.sin(time*.79-lag-1.1)*gain*motionScale;
          item.bone.position.copy(item.p).applyAxisAngle(xAxis,item.pRaise);item.bone.quaternion.copy(item.q)
            .multiply(q.setFromAxisAngle(xAxis,bend)).multiply(q.setFromAxisAngle(yAxis,side)).multiply(q.setFromAxisAngle(zAxis,roll));
        }
      }
      poseRevision++;
    }
    function getStatus() {
      return {version:132,revision:132,postureRevision:133,active,family:'phoenix',stage:Number(spec.stage),chains:chains.length,segments:joints.length,bones:added.length,
        reweightedVertices,bindSurfaceDrift,geometryPreserved:true,elapsed,speed,turnRate,sleepBlend,poseRevision,
        strandLengths:strands.map(strand=>strand.length),strandVertices:strands.map(strand=>strand.groups.reduce((n,group)=>n+group.items.length,0)),boneNames:added.map(bone=>bone.name),tailBounds:{min:tailBound.min.toArray(),max:tailBound.max.toArray()}};
    }
    function dispose() {
      if (disposed) return; disposed=true;
      const attachedGeometries=new Set(),attachedSkeletons=new Set();
      model.traverse(node=>{if(node.geometry)attachedGeometries.add(node.geometry);if(node.skeleton)attachedSkeletons.add(node.skeleton);});
      for (const geometry of originals) if(!attachedGeometries.has(geometry)) geometry.dispose();
      for (const skeleton of originalSkeletons) if(!attachedSkeletons.has(skeleton)) skeleton.dispose();
      originals.clear();originalSkeletons.clear();controllers.delete(model);
    }
    const controller={version:132,beforeMixer,update,getStatus,getOwnedGeometries:()=>[...new Set([...ownedGeometries,...originals])],dispose};
    controllers.set(model,controller);return controller;
  }
  global.SpiritPetPhoenixTail=Object.freeze({version:132,create});
})(typeof window!=='undefined'?window:globalThis);
