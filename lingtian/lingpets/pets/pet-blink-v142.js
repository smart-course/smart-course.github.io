/* v142 / Three r160: per-instance eyelids, layered after the authored pose.
 * A blink owns only its small eye surfaces/atlas regions. It never plays Sleep,
 * rewrites an animation, or advances while the scene is paused. */
(function (global) {
  'use strict';
  const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
  const smooth=n=>n*n*(3-2*n);
  const intervals=Object.freeze({fox:[3.2,6.4],dragon:[4.1,7],phoenix:[3.4,6.6],qilin:[4,7],tiger:[3.8,6.8],deer:[3.2,6.2],rabbit:[3,5.8]});
  // Existing v138 eye-surface measurements, in the actual Head bind frame.
  // These pivots sit at an eye corner, so their visible iris center differs.
  const adultCenters={fox:[[.03128151,.13690759,.04241135],[.12554628,.08336199,.01911403]],
    phoenix:[[-.02859292,.13183106,.04791242],[.0270,.1372,.0617]],
    tiger:[[-.02318693,.20583150,-.00633165],[.07259622,.13837859,-.03570005]],
    deer:[[.10535699,.04960723,.08412271],[-.10889038,.04658833,.08069090]]};
  const adultNormals={fox:[[.03953,.89604,.44221],[.83550,.43361,.33752]],
    phoenix:[[-.92581,-.14633,.34852],[.91091,.00808,.41253]],
    tiger:[[.3730,.7951,.4782],[.7518,.4738,.4587]],
    deer:[[.88191,.28259,.37732],[-.87701,.23970,.41640]]};
  let instanceSerial=0;
  function randomSource(options) {
    if(typeof options.blinkRandom==='function')return()=>clamp(Number(options.blinkRandom())||0,0,.999999999);
    let seed=Number.isFinite(options.blinkSeed)?options.blinkSeed>>>0:
      ((Math.random()*4294967296)^(++instanceSerial*2654435761))>>>0;
    return()=>{seed=(seed+0x6D2B79F5)>>>0;let t=seed;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};
  }
  function trackValue(clip,bone,property,T) {
    const track=clip?.tracks.find(t=>t.name===bone.name+'.'+property);
    if(!track)return bone[property].clone();
    const value=track.createInterpolant().evaluate(0);
    return property==='quaternion'?new T.Quaternion().fromArray(value):new T.Vector3().fromArray(value);
  }
  function nativeEyes(model,T) {
    const idle=model.animations?.find(c=>c.name==='Idle'),sleep=model.animations?.find(c=>c.name==='Sleep'),eyes=[];
    model.traverse(bone=>{if(bone.isBone&&/eyelid/i.test(bone.name)){
      const open=trackValue(idle,bone,'scale',T),closed=trackValue(sleep,bone,'scale',T);
      if(closed.length()>open.length()*2)eyes.push({bone,open,closed});
    }});
    return eyes;
  }
  // Native v120 lids establish the eye centers and dimensions, but their
  // coarse fans can fold through the face. Keep their authored animation as
  // the closure signal and rebuild only the visible cover on the actual skin.
  function nativeProfiles(model,T,eyes,spec) {
    if(!eyes.length||spec.family==='dragon')return undefined;
    model.updateWorldMatrix(true,true);model.updateMatrixWorld(true);
    let sourceMesh;const lids=[];
    model.traverse(node=>{if(!node.isSkinnedMesh)return;
      if(/eyelid/i.test(node.name)){lids.push(node);return;}
      if(!node.userData.petEyeV142&&(!sourceMesh||/head/i.test(node.name)&&!/head/i.test(sourceMesh.name)||/head/i.test(node.name)===/head/i.test(sourceMesh.name)&&node.geometry.attributes.position.count>sourceMesh.geometry.attributes.position.count))sourceMesh=node;
    });
    if(!sourceMesh)return undefined;
    const head=model.getObjectByName('Head')||model.getObjectByName('head');
    const headCenter=head?.getWorldPosition(new T.Vector3())||model.getWorldPosition(new T.Vector3());
    const sourceInverse=sourceMesh.matrixWorld.clone().invert(),normalToSource=new T.Matrix3().getNormalMatrix(sourceInverse);
    const result=[];
    for(const [eyeIndex,eye] of eyes.entries()){
      const lid=lids.find(mesh=>{
        const index=mesh.skeleton.bones.indexOf(eye.bone);return index>=0&&mesh.geometry.attributes.skinIndex.getX(0)===index;
      });
      if(!lid)continue;
      const centerWorld=eye.bone.getWorldPosition(new T.Vector3());
      if(spec.stage===3&&adultCenters[spec.family]&&head)centerWorld.fromArray(adultCenters[spec.family][eyeIndex]).applyMatrix4(head.matrixWorld);
      const center=centerWorld.clone().applyMatrix4(sourceInverse);
      const normal=new T.Vector3(),normalMatrix=new T.Matrix3().getNormalMatrix(lid.matrixWorld);
      const normals=lid.geometry.attributes.normal;
      for(let i=0;i<normals.count;i++)normal.add(new T.Vector3().fromBufferAttribute(normals,i));
      normal.applyMatrix3(normalMatrix).normalize();
      if(normal.dot(centerWorld.clone().sub(headCenter))<0)normal.negate();
      if(spec.stage===3&&adultNormals[spec.family]&&head)normal.fromArray(adultNormals[spec.family][eyeIndex]).transformDirection(head.matrixWorld);
      normal.applyMatrix3(normalToSource).normalize();
      const up=new T.Vector3(0,1,0).transformDirection(model.matrixWorld).transformDirection(sourceInverse);
      const horizontal=new T.Vector3().crossVectors(up,normal).normalize();
      const vertical=new T.Vector3().crossVectors(normal,horizontal).normalize();
      const boneInverse=eye.bone.matrixWorld.clone().invert(),closedPoints=[];
      for(let i=0;i<lid.geometry.attributes.position.count;i++){
        const p=lid.getVertexPosition(i,new T.Vector3()).applyMatrix4(lid.matrixWorld).applyMatrix4(boneInverse);
        p.multiply(eye.closed).divide(eye.bone.scale);
        // boneInverse removes its scale already; the source rest scale is one.
        p.applyMatrix4(eye.bone.matrixWorld).applyMatrix4(sourceInverse).sub(center);
        closedPoints.push(p);
      }
      const x=closedPoints.map(p=>p.x),y=closedPoints.map(p=>p.dot(up));
      let ry=(Math.max(...y)-Math.min(...y))*.5;
      let rx=(Math.max(...x)-Math.min(...x))*.5/Math.max(.24,Math.abs(normal.z));
      rx=clamp(rx,ry*.72,ry*1.9);
      if(spec.family==='fox'&&spec.stage===2){ry*=1.12;center.addScaledVector(up,-ry*.04);}
      if(spec.family==='deer'){rx*=.72;ry*=.65;}
      if(spec.family==='phoenix'){rx*=spec.stage===3?.60:.67;ry*=spec.stage===3?.66:.75;if(spec.stage===2){ry*=1.10;center.addScaledVector(up,-ry*.08);}}
      if(spec.family==='tiger'&&spec.stage===2&&eyeIndex===1){ry*=1.18;center.addScaledVector(up,-ry*.08);}
      if(spec.family==='tiger'&&spec.stage===3){rx*=eyeIndex===0?.68:1.05;ry*=.78;center.addScaledVector(up,-ry*.06);}
      const palette=spec.family==='fox' ? spec.stage===2 ? {upperColor:[.62,.81,.74],lowerColor:[.86,.84,.77]} : {upperColor:[.75,.91,.80],lowerColor:[.93,.90,.76]} : {};
      result.push({center:center.toArray(),normal:normal.toArray(),up:vertical.toArray(),radii:[rx,ry],space:'mesh',sourceMesh,...palette,
        offset:Math.max(rx,ry)*.012});
    }
    return result.length===eyes.length?result:undefined;
  }
  function create(model,options={}) {
    const T=options.THREE||global.THREE,spec=options.spec||model?.userData?.petFinal||model?.userData?.petRestoredRabbit||model?.userData?.petRestoredDeer;
    if(!T||!spec||!intervals[spec.family])return null;
    // The adult dragon shares the corrected iris. Its stage-four cover only
    // follows the original authored Sleep; it has no automatic blink clock.
    const automatic=spec.stage>=1&&spec.stage<=3;
    if(!automatic&&!(spec.family==='dragon'&&spec.stage===4))return null;
    const restored=!!(model.userData.petRestoredRabbit||model.userData.petRestoredDeer);
    const eyes=nativeEyes(model,T),profiles=nativeProfiles(model,T,eyes,spec);
    const surface=restored?null:global.SpiritPetBlinkSurface?.create(model,{...options,THREE:T,spec,profiles});
    if(!restored&&!surface)return null;
    const eyeDetails=[];model.traverse(node=>{if(node.isMesh&&node.userData.petEyeV142)eyeDetails.push([node,node.visible]);});
    const hiddenLids=[];
    if(surface)model.traverse(node=>{if(node.isMesh&&/eyelid/i.test(node.name)&&!node.userData.petBlinkV142){hiddenLids.push([node,node.visible]);node.visible=false;}});
    const random=automatic?randomSource(options):()=>.5,range=intervals[spec.family];
    const wait=()=>range[0]+(range[1]-range[0])*random();
    let remaining=automatic?wait():Infinity,elapsed=0,phase='open',phaseTime=0,count=0,weight=0,blinkWeight=0,authoredWeight=0,gestureClosure=0;
    let closeDuration=.09,holdDuration=.03,openDuration=.15,disposed=false,suppressed=false,wasSuppressed=false,doublePending=false,inDouble=false,handoffWeight=0;
    function start(){phase='closing';phaseTime=0;count++;inDouble=doublePending;doublePending=false;closeDuration=.07+.035*random();holdDuration=.022+.018*random();openDuration=.12+.06*random();}
    function finish(){phase='open';phaseTime=0;blinkWeight=0;doublePending=!inDouble&&random()<.018;remaining=doublePending ? .13+.09*random() : wait();}
    function advance(dt){
      // Cross at most one phase boundary per rendered sample. A low-frequency
      // visible pose budget must still show a closed frame instead of skipping
      // the entire 250 ms blink between two samples. There is no catch-up loop.
      if(phase==='open'){
        remaining-=dt;if(remaining>0)return;const overshoot=-remaining;start();
        phaseTime=Math.min(overshoot,closeDuration);blinkWeight=smooth(clamp(phaseTime/closeDuration));
        if(phaseTime>=closeDuration){phase='closed';phaseTime=0;blinkWeight=1;}
      }else if(phase==='closing'){
        phaseTime+=dt;blinkWeight=smooth(clamp(phaseTime/closeDuration));
        if(phaseTime>=closeDuration){phase='closed';phaseTime=0;blinkWeight=1;}
      }else if(phase==='closed'){
        phaseTime+=dt;if(phaseTime>=holdDuration){phase='opening';phaseTime=Math.min(phaseTime-holdDuration,openDuration*.8);blinkWeight=1-smooth(clamp(phaseTime/openDuration));}
      }else{
        phaseTime+=dt;blinkWeight=1-smooth(clamp(phaseTime/openDuration));if(phaseTime>=openDuration)finish();
      }
    }
    function beforeMixer() { /* Surfaces do not modify source bones or poses. */ }
    function update(input={},sample={}) {
      if(disposed)return weight;
      let native=0;
      for(const eye of eyes){const parts=['x','y','z'].map(axis=>{
        const span=eye.closed[axis]-eye.open[axis];return span>1e-8?clamp((eye.bone.scale[axis]-eye.open[axis])/span):0;
      });native=Math.max(native,Math.min(...parts));}
      authoredWeight=clamp(Math.max(native,Number(sample.sleepWeight)||0));
      // A yawn borrows the existing fitted eye cover, including infant models
      // with no eyelid bones. The life layer supplies its visible-time envelope;
      // resting poses and the established stage-four policy remain authoritative.
      const requestedClosure=Number(sample.gestureEyeClosure);
      gestureClosure=!automatic||input.reducedMotion||input.mode==='Sleep'||sample.currentClip==='Sleep'||Number(sample.sleepWeight)>.025
        ?0:clamp(Number.isFinite(requestedClosure)?requestedClosure:0);
      suppressed=authoredWeight>.015||input.mode==='Sleep'||sample.currentClip==='Sleep'||!!input.reducedMotion;
      const hidden=input.hidden===true||input.visible===false||input.paused===true;
      let dt=Number.isFinite(sample.dt)?Math.max(0,sample.dt):0;
      // A real foreground stall is different from the scene's accumulated
      // visible pose budget. Discard a stalled frame without replaying blinks.
      if(hidden||input.reducedMotion||!Number.isFinite(input.accumulatedElapsed)&&dt>.75)dt=0;
      if(automatic&&dt>0){
        elapsed+=dt;
        if(suppressed){if(phase!=='open')advance(Math.min(dt,.2));}
        else {
          if(wasSuppressed&&phase==='open'){remaining=wait();doublePending=false;}
          advance(Math.min(dt,12));
        }
        wasSuppressed=suppressed;
      }
      const automaticWeight=automatic&&!input.reducedMotion?blinkWeight:0;
      if(input.mode==='Sleep'||sample.currentClip==='Sleep'){
        handoffWeight=Math.max(handoffWeight,automaticWeight);
        if(authoredWeight>=handoffWeight)handoffWeight=0;
      }else handoffWeight=0;
      weight=Math.max(authoredWeight,automaticWeight,handoffWeight,gestureClosure);
      surface?.update(weight);
      // Canvas sorts whole triangles, so a subpixel iris edge can otherwise
      // survive the fully closed cover. Only the added iris details disappear;
      // partial blinks keep them, and every reopen restores their visibility.
      for(const [node,visible]of eyeDetails)node.visible=visible&&weight<.999;
      return weight;
    }
    function getStatus(){return{version:142,enabled:automatic,mechanism:restored?'eye-atlas':eyes.length?'skin-lids-authored-priority':'skin-lids',
      weight,blinkWeight,authoredWeight,gestureClosure,phase,count,elapsed,nextBlink:automatic?remaining:null,suppressed,doublePending,
      timings:{close:closeDuration,hold:holdDuration,open:openDuration},nativeEyes:eyes.length,surface:surface?.getStatus()||null};}
    function dispose(){if(disposed)return;disposed=true;surface?.dispose();for(const [node,visible]of [...hiddenLids,...eyeDetails])node.visible=visible;}
    return{beforeMixer,update,getStatus,dispose,getOwnedGeometries:()=>surface?.getOwnedGeometries()||[]};
  }
  // One reusable canvas per restored instance. Only the calibrated eye regions
  // are blended: the fur, ribbons and all pixels outside them stay byte exact.
  // The original source textures remain immutable and stage four keeps its
  // existing adapter path. Updating a small crop avoids whole-atlas repaints.
  function createAppearanceBlend(T,openMap,closedMap,regions,model) {
    if(!openMap?.image||!closedMap?.image||!global.document?.createElement)return null;
    const width=openMap.image.width,height=openMap.image.height;
    const canvas=global.document.createElement('canvas');canvas.width=width;canvas.height=height;
    const context=canvas.getContext('2d');context.drawImage(openMap.image,0,0,width,height);
    const closedCanvas=global.document.createElement('canvas');closedCanvas.width=width;closedCanvas.height=height;
    const closedContext=closedCanvas.getContext('2d');closedContext.drawImage(closedMap.image,0,0,width,height);
    const texture=openMap.clone();texture.source=new T.Source(canvas);texture.needsUpdate=true;
    texture.userData.petBlinkAtlasRegions=regions.map(region=>region.slice());
    let last=-1;
    function eyeUp(cx,cy){
      const u=cx/2048,v=openMap.flipY?1-cy/2048:cy/2048;
      let best=Infinity,direction=[0,-1];
      model?.traverse(mesh=>{
        const g=mesh.geometry,uv=g?.attributes.uv,p=g?.attributes.position,index=g?.index;
        if(!mesh.isMesh||!uv||!p)return;
        const materials=Array.isArray(mesh.material)?mesh.material:[mesh.material];
        if(!materials.some(m=>m?.map===openMap))return;
        const count=index?.count||p.count;
        for(let i=0;i<count;i+=3){
          const ia=index?index.getX(i):i,ib=index?index.getX(i+1):i+1,ic=index?index.getX(i+2):i+2;
          const ax=uv.getX(ia),ay=uv.getY(ia),bx=uv.getX(ib)-ax,by=uv.getY(ib)-ay,cx=uv.getX(ic)-ax,cy=uv.getY(ic)-ay,det=bx*cy-by*cx;
          if(Math.abs(det)<1e-10)continue;
          const bu=((u-ax)*cy-(v-ay)*cx)/det,bv=(bx*(v-ay)-by*(u-ax))/det;
          const outside=Math.max(0,-bu,-bv,bu+bv-1),score=outside*10+(ax+(bx+cx)/3-u)**2+(ay+(by+cy)/3-v)**2;
          if(score>=best)continue;
          const yb=p.getY(ib)-p.getY(ia),yc=p.getY(ic)-p.getY(ia),du=(yb*cy-yc*by)/det,dv=(bx*yc-cx*yb)/det;
          const length=Math.hypot(du,dv);if(length<1e-8)continue;
          best=score;direction=[du/length,(openMap.flipY?-dv:dv)/length];
        }
      });
      return direction;
    }
    const repairClosure=!!model?.userData.petRestoredDeer || model?.userData.petRestoredRabbit?.visualStage<3;
    const patches=regions.map(([cx,cy,rx,ry])=>{
      const up=eyeUp(cx,cy);cx*=width/2048;cy*=height/2048;rx*=width/2048;ry*=height/2048;
      const x=Math.max(0,Math.floor(cx-rx)),y=Math.max(0,Math.floor(cy-ry));
      const w=Math.min(width,Math.ceil(cx+rx))-x,h=Math.min(height,Math.ceil(cy+ry))-y;
      const patch={cx,cy,rx,ry,x,y,w,h,up,open:context.getImageData(x,y,w,h),closed:closedContext.getImageData(x,y,w,h),frame:context.createImageData(w,h)};
      if(repairClosure){
        // The v119 infant-deer atlas leaves most of the iris painted in, and
        // rabbit 1/2 draw a horizontal UV line on rotated eye islands. Repair
        // only this instance's tiny eye patches from their own surrounding fur.
        const top=[],bottom=[],all=[];
        for(let i=0;i<64;i++){
          const angle=i/64*Math.PI*2,dx=Math.cos(angle)*rx*.90,dy=Math.sin(angle)*ry*.90;
          const ix=clamp(Math.round(cx+dx-x),0,w-1),iy=clamp(Math.round(cy+dy-y),0,h-1),at=(iy*w+ix)*4;
          const rgb=Array.from(patch.open.data.slice(at,at+3)),light=(rgb[0]+rgb[1]+rgb[2])/3;
          if(light<100)continue;
          all.push(rgb);if(dx*up[0]+dy*up[1]>0)top.push(rgb);else bottom.push(rgb);
        }
        const median=list=>[0,1,2].map(k=>{const values=(list.length?list:all).map(c=>c[k]).sort((a,b)=>a-b);return values.length?values[Math.floor(values.length/2)]:225;});
        const upper=median(top),lower=median(bottom),horizontal=[up[1],-up[0]];
        const verticalRadius=Math.hypot(up[0]*rx,up[1]*ry),horizontalRadius=Math.hypot(horizontal[0]*rx,horizontal[1]*ry)*.66;
        const lineWidth=clamp(Math.min(rx,ry)*.035,1.7,3.2),line=[36,35,30];
        for(let j=0;j<h;j++)for(let i=0;i<w;i++){
          const at=(j*w+i)*4,dx=x+i+.5-cx,dy=y+j+.5-cy,radius=Math.hypot(dx/rx,dy/ry);
          const vertical=dx*up[0]+dy*up[1],along=(dx*horizontal[0]+dy*horizontal[1])/horizontalRadius;
          const fill=1-smooth(clamp((radius-.70)/.26));
          const verticalMix=clamp(.5+vertical/(verticalRadius*1.35));
          const curve=verticalRadius*(-.055-.13*(1-Math.min(1,along*along)));
          const ink=Math.abs(along)<1?1-smooth(clamp((Math.abs(vertical-curve)-lineWidth*.45)/(lineWidth*.55))):0;
          for(let k=0;k<3;k++){
            const fur=lower[k]+(upper[k]-lower[k])*verticalMix;
            const covered=patch.open.data[at+k]+(fur-patch.open.data[at+k])*fill;
            patch.closed.data[at+k]=Math.round(covered+(line[k]-covered)*ink);
          }
          patch.closed.data[at+3]=patch.open.data[at+3];
        }
      }
      return patch;
    });
    // Pixel patches are small; release the temporary full closed canvas now.
    closedCanvas.width=closedCanvas.height=1;
    function update(value){
      const blend=clamp(value);if(blend===0)return openMap;if(blend===last)return texture;
      for(const patch of patches){
        const {cx,cy,rx,ry,x,y,w,h,up,open,closed,frame}=patch;
        const extent=Math.hypot(up[0]*rx,up[1]*ry);
        for(let j=0;j<h;j++)for(let i=0;i<w;i++){
          const at=(j*w+i)*4,dx=x+i+.5-cx,dy=y+j+.5-cy;
          const inside=(dx/rx)**2+(dy/ry)**2<=1;
          // Advance the upper lid in the atlas direction that corresponds to
          // the real mesh's vertical axis, including rotated UV eye islands.
          const progress=.05+.9*clamp(.5-(dx*up[0]+dy*up[1])/(2*extent));
          const amount=inside?smooth(clamp((blend-progress+.045)/.09)):0;
          for(let k=0;k<4;k++)frame.data[at+k]=Math.round(open.data[at+k]+(closed.data[at+k]-open.data[at+k])*amount);
        }
        context.putImageData(frame,x,y);
      }
      last=blend;texture.needsUpdate=true;return texture;
    }
    return{texture,update,regions:patches.map(({cx,cy,rx,ry,up})=>({cx,cy,rx,ry,up}))};
  }
  global.SpiritPetBlink=Object.freeze({version:142,create,createAppearanceBlend});
})(typeof window!=='undefined'?window:globalThis);
