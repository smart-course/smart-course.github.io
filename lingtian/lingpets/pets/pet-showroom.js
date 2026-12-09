/* 七灵宠观景台。由最新 app/src/scene.js 移植：浅草地、云海远山、浅玉金台与浮空花园。
 * 普通入口只加载当前养成形态；显式开启的测试入口可预览动作，不写入养成账本。
 */
(function (global) {
  'use strict';
  const FAMILY = Object.freeze({cloudfox:'fox',dragon:'dragon',moonhare:'phoenix',sproutdeer:'qilin',tiger:'tiger',deer:'deer',rabbit:'rabbit'});
  const COLORS = Object.freeze({fox:0x79e6bc,dragon:0x66d9ef,phoenix:0xff9b68,qilin:0xe5c477,tiger:0xb8a1ff,deer:0xa8c98c,rabbit:0xd8b9df});
  const PREVIEW_MOODS = Object.freeze({Idle:'content',Walk:'walking',Run:'walking',Play:'playing',Sleep:'sleeping'});
  const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
  const finite = (value, fallback = 0) => Number.isFinite(Number(value)) ? Number(value) : fallback;
  const ease = value => {const p=clamp(value,0,1);return p*p*(3-2*p);};
  const noop = () => {};
  function disposeTree(root) {
    if (!root) return;
    if (global.SpiritPetScene?.disposeModel) { global.SpiritPetScene.disposeModel(root); return; }
    const geometries = new Set(), materials = new Set(), textures = new Set(), bitmaps = new Set();
    root.traverse(node => { if(node.geometry)geometries.add(node.geometry);for(const m of Array.isArray(node.material)?node.material:node.material?[node.material]:[])materials.add(m); });
    materials.forEach(m=>Object.values(m).forEach(value=>{if(value?.isTexture)textures.add(value);}));
    textures.forEach(t=>{if(t.image?.close)bitmaps.add(t.image);t.dispose();});
    bitmaps.forEach(image=>image.close());geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());root.removeFromParent();
  }
  function create(options = {}) {
    const T = options.THREE || global.THREE, container = options.container, doc = container?.ownerDocument || global.document;
    if (!T || !container || !doc || !global.SpiritPetScene?.loadModel) return {supported:false,setPet:noop,setPreviewState:()=>false,stepPreviewFrame:()=>false,feedback:noop,setFeedback:noop,setVisible:noop,resize:noop,dispose:noop,rotate:noop,zoom:noop,resetView:noop,setAutoRotate:noop,getStatus:()=>({status:'unsupported',preview:{enabled:false,motion:null,emotion:null,habit:null,habitProgress:0,habitWeight:0,rate:1,paused:false}})};
    let renderer;
    try { renderer = new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'low-power'}); }
    catch (_) { try { renderer = global.createSpiritSceneRenderer?.(T); } catch (_) {} }
    if (!renderer) return {supported:false,setPet:noop,setPreviewState:()=>false,stepPreviewFrame:()=>false,feedback:noop,setFeedback:noop,setVisible:noop,resize:noop,dispose:noop,rotate:noop,zoom:noop,resetView:noop,setAutoRotate:noop,getStatus:()=>({status:'unsupported',preview:{enabled:false,motion:null,emotion:null,habit:null,habitProgress:0,habitWeight:0,rate:1,paused:false}})};
    const software = !!renderer.isSoftware, reducedMotion = !!options.reducedMotion;
    renderer.setPixelRatio(Math.min(finite(global.devicePixelRatio,1),software?1:1.5));
    renderer.shadowMap.enabled = !software;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = .94;
    // Canvas approximates the source's warm hemisphere + soft directional fill.
    renderer.setLighting?.({ambient:.79,diffuse:.32,upLight:.07,direction:[6,11,7]});
    const canvas = renderer.domElement;
    canvas.className = 'pet-showroom-canvas';canvas.tabIndex = 0;
    canvas.setAttribute('role','img');canvas.setAttribute('aria-label','灵宠动态观景台。拖动旋转，双指缩放，也可使用下方按钮。');
    canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:none;outline-offset:-5px;';
    const statusNode=doc.createElement('div');statusNode.className='pet-showroom-status';statusNode.setAttribute('role','status');statusNode.setAttribute('aria-live','polite');
    const moodNode=doc.createElement('div');moodNode.className='pet-showroom-emotion pet-pixel-bubble';moodNode.setAttribute('aria-hidden','true');moodNode.hidden=true;
    moodNode.dataset.reducedMotion=String(reducedMotion);
    container.append(canvas,statusNode,moodNode);
    // Bright cloud meadow from the current supplied V2.1 scene.js. Keep the
    // seeded layout and palette in both renderers; only mesh density is reduced
    // for Canvas, which has no InstancedMesh, Points or native fog support.
    const horizon=new T.Color(0xede6d3),scene=new T.Scene();scene.background=horizon;scene.fog=new T.Fog(horizon,19,68);
    canvas.style.background='#ede6d3';
    const camera=new T.PerspectiveCamera(38,1,.1,180),target=new T.Vector3(0,1.65,0);
    let width=1,height=1,baseDistance=10.4,distance=10.4,yaw=.52,elevation=.33,autoRotate=false;
    const cameraFraming=global.createSpiritPetCameraFraming?.(T);
    let closeView=false,closeZoom=1,fitDistance=0,defaultTargetY=1.65;
    const hemi=new T.HemisphereLight(0xfff7e6,0xa8b28f,1.35);scene.add(hemi);
    const key=new T.DirectionalLight(0xffedc7,2.25);key.position.set(6,11,7);key.castShadow=!software;
    key.shadow.mapSize.set(1536,1536);Object.assign(key.shadow.camera,{left:-7,right:7,top:8,bottom:-4,near:1,far:28});key.shadow.normalBias=.035;scene.add(key);
    const fill=new T.DirectionalLight(0xd8ece5,.90);fill.position.set(-8,5,-5);scene.add(fill);
    const rim=new T.DirectionalLight(0xffe0a3,1.0);rim.position.set(0,7,-8);scene.add(rim);
    const world=new T.Group();world.name='spirit-pet-showroom-world';world.userData.environment='supplied-cloud-meadow-v2.1';scene.add(world);
    let seed=20261123;
    const random=()=>{seed=(seed+0x6d2b79f5)|0;let t=Math.imul(seed^(seed>>>15),1|seed);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296;};
    const standard=(color,roughness,metalness)=>new T.MeshStandardMaterial({color,roughness,metalness});
    const stone=standard(0xd6c7ae,.82,.04),jade=standard(0xa9c193,.68,.08),gold=standard(0xb89a64,.46,.48);
    const altar=new T.Group();altar.name='supplied-layered-jade-altar';world.add(altar);
    function addMesh(geometry,material,parent=altar,layer=0){const mesh=new T.Mesh(geometry,material);mesh.receiveShadow=true;mesh.castShadow=!software;mesh.userData.softwareLayer=layer;parent.add(mesh);return mesh;}
    const ground=addMesh(software?new T.BufferGeometry():new T.CircleGeometry(150,96).rotateX(-Math.PI/2),standard(0xdde3c7,.96,.02),world,-12);ground.name='pale-meadow-ground';ground.position.y=-.13;ground.userData.isTerrainSurface=true;
    // Consume the source's complete random sequence even when Canvas keeps only
    // every second meadow detail, so scenery placement stays deterministic.
    const meadowDummy=new T.Object3D(),grassGeo=new T.ConeGeometry(.045,.30,3).translate(0,.15,0),grassMat=standard(0x9fb482,1,0);grassMat.flatShading=true;
    const grass=software?new T.Group():new T.InstancedMesh(grassGeo,grassMat,220);grass.name='seeded-meadow-grass';grass.receiveShadow=true;world.add(grass);
    for(let i=0;i<220;i++){
      const a=random()*Math.PI*2,r=3.65+random()*11.5;
      meadowDummy.position.set(Math.cos(a)*r,-.10,Math.sin(a)*r);meadowDummy.rotation.set(0,random()*Math.PI*2,(random()-.5)*.18);meadowDummy.scale.setScalar(.65+random()*.9);meadowDummy.updateMatrix();
      if(software){if(i%2===0){const blade=addMesh(grassGeo,grassMat,grass);blade.position.copy(meadowDummy.position);blade.rotation.copy(meadowDummy.rotation);blade.scale.copy(meadowDummy.scale);}}
      else grass.setMatrixAt(i,meadowDummy.matrix);
    }
    const flowerGeo=new T.OctahedronGeometry(.085,0),flowerMat=standard(0xffffff,.9,0);flowerMat.flatShading=true;
    const flowerPalette=[new T.Color(0xedc9bd),new T.Color(0xf3e5ad),new T.Color(0xf7f2df)];
    const flowerMats=software?flowerPalette.map(color=>{const material=flowerMat.clone();material.color.copy(color);return material;}):[];
    const flowers=software?new T.Group():new T.InstancedMesh(flowerGeo,flowerMat,72);flowers.name='seeded-meadow-blossoms';world.add(flowers);
    if(software)flowerMat.dispose();
    for(let i=0;i<72;i++){
      const a=random()*Math.PI*2,r=3.8+random()*10.5;
      meadowDummy.position.set(Math.cos(a)*r,.14+random()*.12,Math.sin(a)*r);meadowDummy.rotation.set(random(),random()*Math.PI*2,random());meadowDummy.scale.setScalar(.7+random()*.8);meadowDummy.updateMatrix();
      if(software){if(i%2===0){const flower=addMesh(flowerGeo,flowerMats[i%3],flowers);flower.position.copy(meadowDummy.position);flower.rotation.copy(meadowDummy.rotation);flower.scale.copy(meadowDummy.scale);}}
      else {flowers.setMatrixAt(i,meadowDummy.matrix);flowers.setColorAt(i,flowerPalette[i%3]);}
    }
    const segments=software?48:96;
    let platformLayer=-8;
    for(const [top,bottom,h,y,material]of[[3.1,3.35,.22,0,stone],[2.87,3.08,.16,.18,jade],[2.62,2.75,.1,.3,stone]]){
      const disk=addMesh(new T.CylinderGeometry(top,bottom,h,segments),material,altar,platformLayer++);disk.position.y=y;disk.userData.isTerrainSurface=true;
    }
    for(const [radius,tube,y]of[[3.03,.025,.13],[2.68,.018,.36],[2.25,.012,.365]]){
      const ring=addMesh(new T.TorusGeometry(radius,tube,software?4:8,software?64:128).rotateX(Math.PI/2),gold,altar,-4);ring.position.y=y;
    }
    const accents=[];
    const runeMat=new T.MeshBasicMaterial({color:0x8fae78,transparent:true,opacity:.38,blending:T.NormalBlending,depthWrite:false});accents.push(runeMat);
    const runes=new T.Group();runes.name='rotating-altar-runes';runes.position.y=.37;altar.add(runes);
    for(let i=0;i<48;i++){
      const a=i/48*Math.PI*2,long=i%4===0,mark=addMesh(new T.BoxGeometry(long?.032:.018,.006,long?.25:.12),runeMat,runes,-3);
      mark.position.set(Math.sin(a)*2.43,0,Math.cos(a)*2.43);mark.rotation.y=a;
    }
    for(let i=0;i<8;i++){
      const a=i/8*Math.PI*2,sigil=new T.Group();sigil.position.set(Math.sin(a)*2.02,0,Math.cos(a)*2.02);sigil.rotation.y=a;runes.add(sigil);
      for(let j=0;j<3;j++){const bar=addMesh(new T.BoxGeometry(j===1?.34:.22,.007,.022),runeMat,sigil,-3);bar.position.set((j-1)*.055,0,(j-1)*.085);bar.rotation.y=(j-1)*.45;}
    }
    const lanterns=[];
    for(let i=0;i<8;i++){
      const a=(i+.5)/8*Math.PI*2,group=new T.Group();group.name='floating-lantern-'+i;group.position.set(Math.sin(a)*5.2,0,Math.cos(a)*5.2);world.add(group);
      const base=addMesh(new T.CylinderGeometry(.22,.34,.65,6),stone,group);base.position.y=.2;
      const cap=addMesh(new T.OctahedronGeometry(.14,0),runeMat,group);cap.position.y=.77;
      const hoop=addMesh(new T.TorusGeometry(.26,.015,5,software?20:32),gold,group);hoop.position.y=.77;hoop.rotation.x=Math.PI/2;
      lanterns.push({cap,offset:a});
    }
    const mountainMat=standard(0xb7c2a8,1,0);mountainMat.flatShading=true;
    const mountains=new T.Group();mountains.name='distant-meadow-mountains';world.add(mountains);
    for(let i=0;i<26;i++){
      const a=i/26*Math.PI*2+random()*.13,r=29+random()*24,h=5+random()*13;
      const geometry=new T.ConeGeometry(3+random()*5,h,5+Math.floor(random()*3));
      // Canvas has no fog shader: bake only a distance tint into far scenery.
      const material=software?mountainMat.clone():mountainMat;if(software)material.color.lerp(horizon,clamp((r-19)/49,0,1));
      const mountain=addMesh(geometry,material,mountains,-11);mountain.position.set(Math.sin(a)*r,h*.37-1.4,Math.cos(a)*r);mountain.rotation.y=random()*Math.PI;mountain.scale.z=.55+random()*.8;mountain.castShadow=false;
    }
    if(software)mountainMat.dispose();
    const starPositions=new Float32Array(360*3),starGeo=software?new T.OctahedronGeometry(.045,0):new T.BufferGeometry();
    const starMat=software?new T.MeshBasicMaterial({color:0xfff6d6,transparent:true,opacity:.42,depthWrite:false}):new T.PointsMaterial({color:0xfff6d6,size:.075,transparent:true,opacity:.62,depthWrite:false});
    const stars=software?new T.Group():new T.Points(starGeo,starMat);stars.name='distant-cloud-sparks';world.add(stars);
    for(let i=0;i<360;i++){
      const a=random()*Math.PI*2,r=18+random()*65,x=Math.cos(a)*r,y=4+random()*28,z=Math.sin(a)*r;
      starPositions.set([x,y,z],i*3);
      if(software&&i%6===0){const spark=addMesh(starGeo,starMat,stars,-10);spark.position.set(x,y,z);spark.castShadow=false;}
    }
    if(!software)starGeo.setAttribute('position',new T.BufferAttribute(starPositions,3));
    const cloudGroup=new T.Group();cloudGroup.name='slow-cloud-sea';world.add(cloudGroup);
    const cloudGeo=new T.SphereGeometry(1,software?8:12,software?5:8),cloudMat=standard(0xfffbf1,1,0);cloudMat.transparent=true;cloudMat.opacity=.58;cloudMat.depthWrite=false;
    const clouds=software?new T.Group():new T.InstancedMesh(cloudGeo,cloudMat,84);clouds.name='pale-cloud-puffs';cloudGroup.add(clouds);
    for(let i=0;i<84;i++){
      const a=random()*Math.PI*2,r=15+random()*39;
      meadowDummy.position.set(Math.cos(a)*r,-.4+random()*7.2,Math.sin(a)*r);meadowDummy.rotation.set(0,random()*Math.PI,0);meadowDummy.scale.set(2+random()*3.8,.42+random()*.72,1.2+random()*2.3);meadowDummy.updateMatrix();
      if(software){if(i%3===0){const cloud=addMesh(cloudGeo,cloudMat,clouds,-10);cloud.position.copy(meadowDummy.position);cloud.rotation.copy(meadowDummy.rotation);cloud.scale.copy(meadowDummy.scale);cloud.castShadow=false;cloud.receiveShadow=false;}}
      else clouds.setMatrixAt(i,meadowDummy.matrix);
    }
    const floatingIslands=[],islandRockMat=standard(0xc7b89e,1,0),islandTopMat=standard(0xafc39a,1,0),islandTreeMat=standard(0x91ad82,1,0);
    for(const material of [islandRockMat,islandTopMat,islandTreeMat]){material.flatShading=true;if(software)material.color.lerp(horizon,.45);}
    const islandRockGeo=new T.ConeGeometry(1.65,2.7,7).rotateZ(Math.PI),islandTopGeo=new T.CylinderGeometry(1.62,1.62,.24,7),islandTrunkGeo=new T.CylinderGeometry(.07,.10,.65,6),islandTreeGeo=new T.ConeGeometry(.55,1.35,7);
    const islands=new T.Group();islands.name='floating-garden-islands';world.add(islands);
    for(let i=0;i<8;i++){
      const group=new T.Group(),a=i/8*Math.PI*2+random()*.25,r=25+random()*20;group.name='cloud-garden-island-'+i;
      const rock=addMesh(islandRockGeo,islandRockMat,group,-9);rock.position.y=-1.35;
      const top=addMesh(islandTopGeo,islandTopMat,group,-9);top.position.y=.04;
      const trunk=addMesh(islandTrunkGeo,gold,group,-9);trunk.position.set(.25,.47,0);
      const tree=addMesh(islandTreeGeo,islandTreeMat,group,-9);tree.position.set(.25,1.35,0);
      group.position.set(Math.cos(a)*r,3.2+random()*5.5,Math.sin(a)*r);group.scale.setScalar(.55+random()*.55);islands.add(group);
      floatingIslands.push({group,baseY:group.position.y,offset:random()*Math.PI*2});
    }
    // The shared Canvas renderer projects whole triangles without clipping a
    // face that crosses behind the camera. Keep this fix local to the altar:
    // clip its convex meadow before triangulating, and conservatively hide only
    // individual background meshes whose bounding sphere crosses the near plane.
    // The GPU retains the source geometry and its native frustum clipping.
    const softwareScenery=[],softwareSphere=software?new T.Sphere():null;
    const softwareGroundRing=software?Array.from({length:32},(_,i)=>new T.Vector3(Math.cos(i/32*Math.PI*2)*150,0,-Math.sin(i/32*Math.PI*2)*150)):null;
    const softwareGroundView=software?new T.Matrix4():null,softwareGroundLast=software?new T.Matrix4():null;
    let softwareGroundReady=false;
    if(software)world.traverse(object=>{if(object.isMesh&&object!==ground){object.geometry.computeBoundingSphere();softwareScenery.push({object,enabled:object.visible});}});
    function prepareSoftwareScenery(){
      if(!software)return;
      scene.updateMatrixWorld(true);
      const near=camera.near+.08;
      softwareGroundView.multiplyMatrices(camera.matrixWorldInverse,ground.matrixWorld);
      if(!softwareGroundReady||!softwareGroundLast.equals(softwareGroundView)){
        softwareGroundReady=true;softwareGroundLast.copy(softwareGroundView);
        const m=softwareGroundView.elements,depth=point=>-(m[2]*point.x+m[6]*point.y+m[10]*point.z+m[14])-near,polygon=[];
        let previous=softwareGroundRing[softwareGroundRing.length-1],previousDepth=depth(previous);
        for(const current of softwareGroundRing){
          const currentDepth=depth(current);
          if((currentDepth>=0)!==(previousDepth>=0))polygon.push(previous.clone().lerp(current,previousDepth/(previousDepth-currentDepth)));
          if(currentDepth>=0)polygon.push(current.clone());
          previous=current;previousDepth=currentDepth;
        }
        const center=new T.Vector3(),positions=[],normals=[];
        polygon.forEach(point=>center.add(point));if(polygon.length)center.multiplyScalar(1/polygon.length);
        for(let i=0;i<polygon.length;i++)for(const point of [center,polygon[i],polygon[(i+1)%polygon.length]]){positions.push(point.x,point.y,point.z);normals.push(0,1,0);}
        ground.geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
        ground.geometry.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
        ground.geometry.computeBoundingSphere();ground.visible=polygon.length>=3;
      }
      for(const {object,enabled} of softwareScenery){
        softwareSphere.copy(object.geometry.boundingSphere).applyMatrix4(object.matrixWorld);
        softwareSphere.center.applyMatrix4(camera.matrixWorldInverse);
        object.visible=enabled&&-softwareSphere.center.z-softwareSphere.radius>=near;
      }
    }
    const platformY=.35; // The top cylinder ends at .3 + .1 / 2.
    const petPivot=new T.Group();petPivot.name='current-pet-only';petPivot.position.y=platformY;world.add(petPivot);
    const shadow=global.SpiritPetScene.createGroundContact({THREE:T,parent:world,petRoot:petPivot,document:doc,groundHeightAt:()=>platformY,softwareLayer:-2});
    // Final-package particles own world-space scene nodes. The pet root is
    // sampled only when emitting, so a body turn does not rotate old particles.
    let ascensionFx=null,lastFXClipSerial=-1;
    let pet=null,model=null,prepared=null,modelKey='',currentFamily='fox',visualStage=1,requestedStage=0,modelHeight=2.5,presentationSize=0,status='empty',loadController=null;
    let disposed=false,visible=true,frame=0,frameTimer=0,drawing=false,lastFrame=0,simTime=0,dirty=true,lastDraw=-Infinity,generation=0,feedbackKind='',feedbackAt=0,feedbackUntil=0,touchCount=0,lastTouchAt=0,idleAt=Date.now();
    let lastDeform=-Infinity,lastMotionSample=null,lastMoodKey='',lastMoodLabel='',latestMood={key:'content',glyph:'✦',label:'自在相伴'},latestHabit='',latestHabitWeight=0,latestHabitProgress=0,actionAt=-100,restTimer=null,restTimerAt=0;
    const allowPreview=options.allowPreview===true;
    let previewMotion=null,previewEmotion=null,previewHabit=null,previewHabitElapsed=0,previewRate=1,previewPaused=false,cancelledHabitEvent='';
    const listeners=[],pointers=new Map();let gesture=null,gestureMoved=false,pinchDistance=0,clickSuppressedUntil=0,pendingTap=null,tapTimer=null;
    const raycaster=new T.Raycaster(),ndc=new T.Vector2();
    function listen(node,name,handler,opts){node.addEventListener(name,handler,opts);listeners.push(()=>node.removeEventListener(name,handler,opts));}
    function previewEnabled(){return !disposed&&allowPreview&&pet?.preview===true;}
    function clearPreviewHabit(){previewHabit=null;previewHabitElapsed=0;latestHabit='';latestHabitWeight=latestHabitProgress=0;}
    function clearPreview(){previewMotion=null;previewEmotion=null;clearPreviewHabit();previewRate=1;previewPaused=false;lastFrame=0;}
    function previewActions(){return global.SpiritPetPersonality?.getActions?.(pet)||(pet?.stage>1?global.SpiritPetPersonality?.actions?.[pet?.speciesId]||[]:[]);}
    function previewState(){const enabled=previewEnabled();return{enabled,motion:enabled?previewMotion:null,emotion:enabled?previewEmotion:null,habit:enabled?previewHabit:null,habitProgress:enabled&&previewHabit?latestHabitProgress:0,habitWeight:enabled&&previewHabit?latestHabitWeight:0,rate:enabled?previewRate:1,paused:enabled&&previewPaused};}
    function state(){return{status,petId:pet?.id||null,modelKey,autoRotate,renderer:software?'canvas':'webgl',mood:latestMood.key,moodLabel:latestMood.label,habit:latestHabit,habitWeight:latestHabitWeight,habitProgress:latestHabitProgress,motion:prepared?.motion?.getStatus()||null,ascension:ascensionFx?.getStatus()||null,preview:previewState(),gestureActive:pointers.size>0,visible,disposed,camera:{yaw,elevation,distance,closeup:closeView,maximum:closeView&&closeZoom===1,fitDistance},frameScheduled:!!(frame||frameTimer)};}
    function publish(){container.dataset.showroomState=status;container.dataset.petCameraMode=closeView?'closeup':'default';container.dataset.petCameraMaximum=String(closeView&&closeZoom===1);container.dataset.petCameraDistance=distance.toFixed(3);options.onState?.(state());}
    function setStatus(value,text){status=value;statusNode.textContent=text||'';statusNode.hidden=!text;publish();}
    function active(){return!disposed&&visible&&!doc.hidden;}
    function hasAnimation(){return (!reducedMotion&&!(previewEnabled()&&previewPaused))||autoRotate;}
    function queueFrame(delay=0){if(!active()||frame||frameTimer||drawing)return;if(delay>0)frameTimer=global.setTimeout(()=>{frameTimer=0;queueFrame();},delay);else frame=global.requestAnimationFrame(tick);}
    function schedule(){dirty=true;renderer.invalidate?.();queueFrame();}
    function stop(){if(frame)global.cancelAnimationFrame(frame);if(frameTimer)global.clearTimeout(frameTimer);frame=frameTimer=0;lastFrame=0;lastMotionSample=null;if(restTimer!==null)global.clearTimeout(restTimer);restTimer=null;restTimerAt=0;}
    function cancelLoad(){loadController?.abort();loadController=null;}
    function clearAscensionFX(){ascensionFx?.dispose();ascensionFx=null;lastFXClipSerial=-1;}
    function prepareAscensionFX(){
      if(requestedStage!==4||!prepared){clearAscensionFX();return;}
      petPivot.updateMatrixWorld(true);
      if(!ascensionFx){
        if(!global.SpiritPetRestoredFX?.create)throw new Error('化境特效尚未准备好');
        ascensionFx=global.SpiritPetRestoredFX.create({THREE:T,scene,petRoot:petPivot,model,camera,family:currentFamily,stage:4,size:presentationSize,height:modelHeight,software,reducedMotion,quality:software?'low':'high',seed:121+Object.keys(COLORS).indexOf(currentFamily),groundHeightAt:()=>platformY});
        ascensionFx.setViewport?.(width,height);
      }
      ascensionFx.update({stage:4,visible:active()});
    }
    function clearPendingTap(){if(tapTimer!==null)global.clearTimeout(tapTimer);tapTimer=null;pendingTap=null;}
    function cancelGesture(){
      clearPendingTap();
      const captured=[...pointers.keys()];pointers.clear();gesture=null;gestureMoved=false;pinchDistance=0;
      if(captured.length)clickSuppressedUntil=Date.now()+350;
      // Clear the map first: releasing capture may synchronously deliver
      // lostpointercapture, which must not become a delayed pet interaction.
      for(const id of captured)try{canvas.releasePointerCapture?.(id);}catch(_){}
    }
    function updateCamera(){
      if(closeView&&model&&cameraFraming?.sample(model,petPivot)){
        const tan=Math.tan(camera.fov*Math.PI/360),safeX=1-2*Math.min(24,width*.045)/width,safeY=1-2*Math.min(36,height*.09)/height;
        const frame=cameraFraming.project(yaw,elevation,ascensionFx?.getStatus(),{tanX:tan*camera.aspect*safeX,tanY:tan*safeY});
        if(frame){
          target.copy(frame.center);
          fitDistance=Math.max(camera.near*3,...frame.points.map(point=>point.w+Math.max(Math.abs(point.u)/(tan*camera.aspect*safeX),Math.abs(point.v)/(tan*safeY))));
          distance=fitDistance*closeZoom;
        }
      }
      camera.position.set(target.x+Math.sin(yaw)*Math.cos(elevation)*distance,target.y+Math.sin(elevation)*distance,target.z+Math.cos(yaw)*Math.cos(elevation)*distance);camera.lookAt(target);camera.updateMatrixWorld(true);
    }
    function resize(){if(disposed)return;const w=Math.max(1,container.clientWidth),h=Math.max(1,container.clientHeight);if(w!==width||h!==height){width=w;height=h;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h);ascensionFx?.setViewport?.(w,h);if(!closeView)distance=clamp(distance,baseDistance*.65,baseDistance*1.7);}updateCamera();schedule();}
    function resetView(){clearPendingTap();closeView=false;closeZoom=1;fitDistance=0;cameraFraming?.reset();target.set(0,defaultTargetY,0);yaw=.52;elevation=.33;distance=baseDistance*(width/height<1?Math.min(1.4,height/width):1);autoRotate=false;publish();updateCamera();schedule();}
    function maximizeView(){
      if(disposed||!model||status!=='ready'||!cameraFraming)return false;
      clearPendingTap();cameraFraming.reset();closeView=true;closeZoom=1;autoRotate=false;updateCamera();publish();schedule();return true;
    }
    function rotate(dx=0,dy=0){clearPendingTap();yaw+=finite(dx);elevation=clamp(elevation+finite(dy),.1,1.10);autoRotate=false;updateCamera();publish();schedule();}
    function zoom(delta=0){clearPendingTap();if(closeView)closeZoom=clamp((distance-finite(delta))/Math.max(.01,fitDistance),1,2.2);else distance=clamp(distance-finite(delta),baseDistance*.65,baseDistance*1.7);updateCamera();schedule();}
    function setAutoRotate(value){autoRotate=!!value;publish();schedule();}
    function desiredSize(family,stage){return (family==='dragon'||family==='phoenix'?[2.65,4.25,4.6,4.75]:[2.55,3.55,4.35,4.55])[stage-1];}
    function framePet(stage,reset){
      if(!model||!prepared)return;
      const nextSize=desiredSize(currentFamily,stage),ratio=presentationSize?nextSize/presentationSize:1;
      if(ratio!==1){model.scale.multiplyScalar(ratio);model.position.multiplyScalar(ratio);prepared.height*=ratio;prepared.size.multiplyScalar(ratio);}
      presentationSize=nextSize;modelHeight=prepared.height;shadow.setModel(model,prepared,currentFamily);
      prepareAscensionFX();
      const winged=currentFamily==='phoenix'&&visualStage>1,zoomRatio=distance/baseDistance;
      defaultTargetY=clamp(modelHeight*.5+platformY+(winged?.15:0),1.45,winged?2.6:2.45);target.y=defaultTargetY;
      baseDistance=Math.max(10.4,modelHeight*2.75)*(winged?1.16:1);
      if(reset)resetView();
      else{distance=clamp(baseDistance*zoomRatio,baseDistance*.65,baseDistance*1.7);updateCamera();}
    }
    // Preview controls are local to an explicitly opted-in viewer and an
    // ephemeral preview record. Ordinary adoption previews do not opt in.
    function setPreviewState(value){
      if(!previewEnabled())return false;
      if(value===null){clearPreview();publish();schedule();return true;}
      if(!value||typeof value!=='object'||Array.isArray(value))return false;
      const own=key=>Object.prototype.hasOwnProperty.call(value,key),states=global.SpiritPetEmotions?.states||{};
      if(own('motion')&&value.motion!==null&&!Object.prototype.hasOwnProperty.call(PREVIEW_MOODS,value.motion))return false;
      if(own('emotion')&&value.emotion!==null&&!Object.prototype.hasOwnProperty.call(states,value.emotion))return false;
      if(own('habit')&&value.habit!==null&&!previewActions().some(action=>action.id===value.habit))return false;
      if(value.habit&&((own('motion')&&value.motion!==null)||(own('emotion')&&value.emotion!==null)))return false;
      if(own('rate')&&value.rate!==null&&!Number.isFinite(value.rate))return false;
      if(own('paused')&&value.paused!==null&&typeof value.paused!=='boolean')return false;
      if(own('habit')&&value.habit){
        if(previewHabit!==value.habit){clearPreviewHabit();previewHabit=value.habit;}
        previewMotion=previewEmotion=null;feedbackKind='';feedbackAt=feedbackUntil=0;touchCount=0;
      }else{
        if(own('habit')||own('motion')||own('emotion'))clearPreviewHabit();
        if(own('motion'))previewMotion=value.motion;
        if(own('emotion'))previewEmotion=value.emotion;
      }
      if(own('rate'))previewRate=value.rate===null?1:clamp(value.rate,.5,1.5);
      if(own('paused')){
        const next=value.paused===true;
        if(next!==previewPaused){
          // Freeze the last sampled pose, including the interval between draws.
          if(next&&lastMotionSample!==null)simTime=lastMotionSample;
          previewPaused=next;lastFrame=0;
        }
      }
      publish();schedule();return true;
    }
    function stepPreviewFrame(){
      if(!previewEnabled()||!previewPaused||!active()||status!=='ready'||!model)return false;
      if(lastMotionSample===null)lastMotionSample=simTime;
      // One source-animation frame at 30 fps, independent of playback speed.
      simTime+=(1/30)/previewRate;
      sample(simTime,Date.now());publish();schedule();return true;
    }
    function isResting(now){return !!pet&&!pet.preview&&(!!pet.resting||pet.mood==='sleeping'||!!global.SpiritPetSleep?.getRestState(pet,now).active);}
    function watchRestBoundary(now){
      if(!reducedMotion||!active()||!pet||pet.preview||pet.resting||pet.mood==='sleeping'){
        if(restTimer!==null)global.clearTimeout(restTimer);restTimer=null;restTimerAt=0;return;
      }
      // One boundary timer also expires care feedback when reduced motion has
      // stopped the render loop. It never keeps an idle animation running.
      const rest=global.SpiritPetSleep?.getRestState(pet,now),candidates=[rest?.scheduled?rest.endAt:rest?.nextStartAt,feedbackUntil];
      if(!rest?.active)candidates.push(global.SpiritPetPersonality?.getActivity(pet,{now}).nextChangeAt);
      if(pet.lastFedAt>0)candidates.push(pet.lastFedAt+5500);
      if(pet.lastInteractionAt>0&&['pet','play','wake','feed','eating'].includes(pet.lastInteractionKind)){
        const duration=['feed','eating'].includes(pet.lastInteractionKind)?5500:global.SpiritPetPersonality?.feedbackDuration(pet.lastInteractionKind,pet)||5500;
        candidates.push(pet.lastInteractionAt+duration);
      }
      const at=Math.min(...candidates.filter(value=>Number.isFinite(value)&&value>now));
      if(!Number.isFinite(at)) {if(restTimer!==null)global.clearTimeout(restTimer);restTimer=null;restTimerAt=0;return;}
      if(at===restTimerAt)return;
      if(restTimer!==null)global.clearTimeout(restTimer);
      restTimerAt=at;restTimer=global.setTimeout(()=>{restTimer=null;restTimerAt=0;schedule();},at-now+10);
    }
    function fallbackMood(now){
      if(pet?.preview)return{key:'idle',glyph:'✧',label:'等待与你结缘'};
      if(isResting(now))return{key:'sleeping',glyph:'zzZ',label:'正在小憩'};
      if(now<feedbackUntil){const key={heart:'happy',pet:'happy',wake:'happy',play:'playing',feed:'eating',eating:'eating',forage:'foraging'}[feedbackKind]||feedbackKind;return{key,glyph:{happy:'♥',playing:'♪',eating:'🍃',foraging:'🍃'}[key]||'✦',label:{happy:'好喜欢你',playing:'开心玩耍',eating:'吃得香香',foraging:'偷偷加餐'}[key]||'自在相伴'};}
      if(finite(pet?.satiety,70)<25)return{key:'hungry',glyph:'…',label:'想吃点心'};
      return{key:'content',glyph:'✦',label:'自在相伴'};
    }
    function cancelDailyHabit(now){
      if(!pet||pet.preview)return;
      const activity=global.SpiritPetPersonality?.getActivity(pet,{now});
      if(activity?.eventId)cancelledHabitEvent=activity.eventId;
    }
    function feedback(kind='pet',context={}){
      if(disposed||!pet)return;
      feedbackKind=String(kind);feedbackAt=Number.isFinite(context.at)?context.at:Date.now();
      cancelDailyHabit(feedbackAt);
      if(kind==='pet'||kind==='heart'){touchCount=feedbackAt-lastTouchAt>7000?1:touchCount+1;lastTouchAt=feedbackAt;}else{touchCount=0;lastTouchAt=0;}
      if(Number.isInteger(context.touchCount)&&context.touchCount>=0)touchCount=context.touchCount;
      const reaction=global.SpiritPetPersonality?.reaction(kind,pet,{now:feedbackAt,touchCount});
      feedbackUntil=Number.isFinite(context.until)?context.until:reaction?.until||feedbackAt+(kind==='play'?6000:3500);
      idleAt=feedbackAt;actionAt=simTime;schedule();
    }
    async function setPet(value){
      if(disposed)return;
      shadow.setVisible(false);
      const id=value?.speciesId||value?.id,family=FAMILY[id]||(Object.values(FAMILY).includes(value?.assetPrefix)?value.assetPrefix:null),stage=Number(value?.stage);
      if(!value||!family||![1,2,3,4].includes(stage)){generation++;cancelLoad();cancelGesture();clearAscensionFX();pet=null;shadow.setModel(null);clearPreview();modelKey='';requestedStage=0;presentationSize=0;prepared?.dispose();if(!prepared)disposeTree(model);prepared=null;model=null;petPivot.clear();moodNode.hidden=true;setStatus('empty','选择一位灵宠，来观景台相见。');schedule();return;}
      const nextKey=family+'-'+stage,changedPet=pet?.id!==value.id||pet?.speciesId!==value.speciesId,leavingPreview=pet?.preview===true&&value.preview!==true;
      if(!changedPet&&!value.preview&&(value.resting||value.mood==='sleeping'||finite(value.lastFedAt)>finite(pet?.lastFedAt)||finite(value.lastInteractionAt)>finite(pet?.lastInteractionAt)))cancelDailyHabit(Date.now());
      pet={...value};currentFamily=family;visualStage=stage;
      if(!previewEnabled())clearPreview();
      else if(changedPet||previewHabit&&!previewActions().some(action=>action.id===previewHabit))clearPreviewHabit();
      if(changedPet||leavingPreview){feedbackKind='';feedbackAt=feedbackUntil=0;touchCount=0;lastTouchAt=0;idleAt=Date.now();cancelledHabitEvent='';}
      accents.forEach(material=>material.color.setHex(COLORS[family]));
      const stageChanged=requestedStage!==stage;requestedStage=stage;
      if(nextKey===modelKey&&(model||status==='loading')){
        // Repeated updates of the same stage preserve its current native pose.
        if(model&&stageChanged)framePet(stage,false);
        publish();schedule();return;
      }
      cancelLoad();cancelGesture();clearAscensionFX();modelKey=nextKey;const token=++generation;
      const requestController=global.AbortController?new global.AbortController():null;loadController=requestController;
      setStatus('loading','正在请灵宠登台…');moodNode.hidden=true;
      // Never show the previous creature under the new family's name while loading.
      prepared?.dispose();if(!prepared)disposeTree(model);prepared=null;model=null;presentationSize=0;petPivot.clear();schedule();
      let loaded=null;
      try{
        loaded=await global.SpiritPetScene.loadModel(nextKey,options.assetBase,{signal:requestController?.signal,software});
        if(disposed||token!==generation){disposeTree(loaded);return;}
        if(typeof global.SpiritPetScene.prepareModel!=='function')throw new Error('灵宠动态尚未准备好');
        presentationSize=desiredSize(family,requestedStage);
        prepared=global.SpiritPetScene.prepareModel(loaded,{THREE:T,software,family,visualStage,desiredSize:presentationSize,invalidate:schedule,groundHeightAt:()=>platformY});model=loaded;lastMotionSample=null;previewHabitElapsed=0;
        // Preserve the final package's embedded colours and material values.
        model.traverse(node=>{if(node.isMesh){node.castShadow=!software;node.receiveShadow=true;node.userData.softwareSmooth=true;node.userData.softwareTexture=!!node.material?.map;
        }});
        // The new broad wingbeat needs a little space above the original rest
        // silhouette, including its upward stroke and long trailing feathers.
        petPivot.add(model);petPivot.rotation.y=prepared.yaw;framePet(requestedStage,true);lastDeform=-Infinity;
        global.SpiritPetHat?.dress?.(model,id,stage,T);   // 智慧课堂（阶段 380）：灵宠小屋的立体展示也戴冬日红绒帽（winter-hat.js）
        setStatus('ready','');schedule();
      }catch(error){
        if(!disposed&&token===generation){
          clearAscensionFX();
          prepared?.dispose();if(!prepared)disposeTree(model||loaded);prepared=null;model=null;presentationSize=0;modelKey='';
          if(error.name!=='AbortError'){setStatus('error','灵宠暂未登台，点按展示台重试。');schedule();}
        }else if(loaded)disposeTree(loaded);
      }finally{if(loadController===requestController)loadController=null;}
    }
    function sample(t,now){
      watchRestBoundary(now);
      const phase=(t%12)/12*Math.PI*2,presentation=pet?.preview?null:isResting(now)?{...pet,resting:true}:pet;
      const resolve=global.SpiritPetPersonality?.resolveEmotion||global.SpiritPetEmotions?.resolve;
      const preview=previewEnabled(),manualHabit=preview?previewActions().find(action=>action.id===previewHabit):null;
      const delta=lastMotionSample===null?0:clamp(t-lastMotionSample,0,1.2);
      if(manualHabit)previewHabitElapsed+=delta*previewRate;
      const duration=manualHabit?(manualHabit.minMs+manualHabit.maxMs)/2000:1,manualProgress=manualHabit?(previewHabitElapsed%duration)/duration:0;
      let activity=manualHabit?{habit:manualHabit.id,habitProgress:manualProgress,habitWeight:ease(manualProgress/.20)*(1-ease((manualProgress-.72)/.28)),habitMood:manualHabit.mood,habitLabel:manualHabit.label,run:manualHabit.run}:global.SpiritPetPersonality?.getActivity(pet?.preview?null:pet,{now});
      if(!preview&&activity?.eventId&&activity.eventId===cancelledHabitEvent)activity=null;
      const forcedMotion=manualHabit?(manualHabit.run?'Run':'Idle'):preview?previewMotion:null,forcedEmotion=preview?(previewEmotion||manualHabit?.mood||PREVIEW_MOODS[forcedMotion]):null;
      const manualEmotion=manualHabit&&global.SpiritPetEmotions?.states?.[manualHabit.mood]?{...global.SpiritPetEmotions.states[manualHabit.mood],label:manualHabit.label}:null;
      const emotion=manualEmotion||(forcedEmotion&&global.SpiritPetEmotions?.states?.[forcedEmotion])||resolve?.(presentation,{now,activity,feedback:feedbackKind,feedbackAt,feedbackUntil,idleTime:now-idleAt,touchCount})||fallbackMood(now);
      // A higher-priority response cancels this occurrence, not just its visible
      // pose. Passing null on later samples prevents the same event's bubble
      // and bones from returning after a short care/rest/focus interruption.
      if(!preview&&activity?.eventId&&(emotion.key!==activity.habitMood||emotion.label!==activity.habitLabel)){cancelledHabitEvent=activity.eventId;activity=null;}
      latestMood=emotion;const sleeping=forcedMotion?forcedMotion==='Sleep':emotion.key==='sleeping',eating=['eating','foraging'].includes(emotion.key),playful=['playing','happy','surprised'].includes(emotion.key),curious=emotion.key==='curious',shy=emotion.key==='shy',drowsy=emotion.key==='drowsy';
      const baked=!!prepared?.motion,quiet=reducedMotion||sleeping,hover=!baked&&!sleeping&&visualStage>1&&(currentFamily==='dragon'||currentFamily==='phoenix')?(currentFamily==='phoenix'?.26:.17):0;
      const profile=pet?.preview?null:global.SpiritPetPersonality?.getProfile(pet);
      const tMotion=quiet?0:t*(profile?.idleTempo||1),action=quiet?0:clamp(1-(t-actionAt)/1.3,0,1);
      const moving=!quiet&&emotion.key==='playing',run=moving&&(profile?.runSpeed||0)>1.7,gait=tMotion*(run?15:8),pathRadius=moving?(run?.32:.26):0,pathPhase=tMotion*.9;
      // A daily action owns its descriptive bubble. Matching the description
      // also keeps care feedback with the same mood from triggering a habit.
      const daily=!quiet&&activity?.habit&&(manualHabit||!preview&&emotion.key===activity.habitMood&&emotion.label===activity.habitLabel);
      latestHabit=daily?activity.habit:'';latestHabitWeight=daily?clamp(finite(activity.habitWeight),0,1):0;latestHabitProgress=daily?clamp(finite(activity.habitProgress),0,1):0;
      const weight=latestHabitWeight;
      if (baked) {
        petPivot.position.set(0,platformY,0);petPivot.rotation.set(0,prepared.yaw,0);petPivot.scale.setScalar(1);
        lastMotionSample=t;
        const mode=forcedMotion||(sleeping?'Sleep':latestHabit?(activity.run?'Run':'Idle'):emotion.key==='playing'||emotion.key==='surprised'?'Play':'Idle');
        prepared.motion.update({mode,delta,frameElapsed:delta,rate:preview?previewRate:sleeping?1:profile?.idleTempo||1,reducedMotion,
          locomotionSpace:'treadmill',worldScale:1,groundHeight:platformY,
          habit:latestHabit,habitWeight:weight,habitProgress:latestHabitProgress,tempo:profile?.idleTempo||1,eating,mood:emotion.key});
      }
      petPivot.updateMatrixWorld(true);
      const motionStatus=prepared?.motion?.getStatus();
      if(ascensionFx&&motionStatus&&motionStatus.clipSerial!==lastFXClipSerial){lastFXClipSerial=motionStatus.clipSerial;ascensionFx.emitClip?.(motionStatus.currentClip);}
      ascensionFx?.update({time:t,stage:requestedStage,visible:active()&&status==='ready',resting:sleeping,scale:1});
      const environmentPhase=reducedMotion?0:phase;runes.rotation.y=environmentPhase;
      shadow.update({visible:visible&&status==='ready',scale:1});
      lanterns.forEach(({cap,offset},i)=>{cap.position.y=.77+Math.sin(environmentPhase+offset)*.09;cap.rotation.y=environmentPhase*(i%2?1:-1);});
      stars.rotation.y=environmentPhase*.025;cloudGroup.rotation.y=Math.sin(environmentPhase)*.012;
      floatingIslands.forEach(({group,baseY,offset})=>{group.position.y=baseY+Math.sin(environmentPhase+offset)*.14;});
      if(closeView)updateCamera();
      if(model&&status==='ready'){
        moodNode.hidden=false;if(lastMoodKey!==emotion.key||lastMoodLabel!==emotion.label){
          if(global.SpiritPetEmotions?.paintSymbol)global.SpiritPetEmotions.paintSymbol(moodNode,emotion);else moodNode.textContent=emotion.glyph;
          moodNode.dataset.mood=emotion.key;canvas.setAttribute('aria-label','灵宠动态观景台，'+emotion.label+'。双击放至最大，拖动旋转，双指缩放，Home 或 Escape 复位，也可使用下方按钮。');lastMoodKey=emotion.key;lastMoodLabel=emotion.label;
        }
        const anchor=new T.Vector3(0,modelHeight*(sleeping ? (baked ? .96 : .72) : 1)+hover+.64,0);anchor.project(camera);
        const bubbleWidth=finite(moodNode.offsetWidth,64)||64,bubbleHeight=finite(moodNode.offsetHeight,68)||68;
        moodNode.style.left=Math.round(clamp((anchor.x*.5+.5)*width,bubbleWidth*.5+4,Math.max(bubbleWidth*.5+4,width-bubbleWidth*.5-4)))+'px';
        moodNode.style.top=Math.round(clamp((-anchor.y*.5+.5)*height,Math.min(bubbleHeight+6,height-8),Math.max(bubbleHeight+6,height-22)))+'px';
      }
    }
    // Rendering a slow Canvas frame must not slow the pet's animation clock.
    // stop()/pause reset lastFrame, so hidden time still never catches up.
    function tick(time){
      frame=0;if(!active())return;
      const dt=lastFrame?Math.min(1.2,Math.max(0,(time-lastFrame)/1000)):0;lastFrame=time;let drawCost=0;
      if(!reducedMotion&&!(previewEnabled()&&previewPaused))simTime+=dt;
      if(autoRotate){yaw+=dt*.16;if(!closeView)updateCamera();}
      if(dirty||hasAnimation()&&time-lastDraw>=(software?60:30)){
        const started=global.performance?.now?.()??Date.now();drawing=true;
        try{sample(simTime,Date.now());prepareSoftwareScenery();renderer.invalidate?.();renderer.render(scene,camera);dirty=false;lastDraw=time;}
        finally{drawing=false;drawCost=(global.performance?.now?.()??Date.now())-started;}
      }
      // Dense textured Canvas models can take most of a frame. Start the gap
      // after drawing so double-click/reset tasks get a real turn to execute.
      if(hasAnimation()&&active())queueFrame(software&&drawCost>80?80:0);
    }
    function tap(event){if(disposed||Date.now()<clickSuppressedUntil)return;if(status==='error'){void setPet(pet);return;}if(!model||!pet)return;const rect=canvas.getBoundingClientRect();ndc.set((event.clientX-rect.left)/rect.width*2-1,-((event.clientY-rect.top)/rect.height)*2+1);raycaster.setFromCamera(ndc,camera);if(raycaster.intersectObject(model,true).length){if(options.onInteract)options.onInteract(pet.id,'pet');else feedback('pet');}}
    function queueTap(event){
      if(Date.now()<clickSuppressedUntil)return;
      if(status==='error'){tap(event);return;}
      const now=Number.isFinite(event.timeStamp)&&event.timeStamp>0?event.timeStamp:Date.now(),previous=pendingTap;
      if(previous&&now>=previous.at&&now-previous.at<=450&&Math.hypot(event.clientX-previous.x,event.clientY-previous.y)<=32){clearPendingTap();event.preventDefault?.();maximizeView();return;}
      clearPendingTap();pendingTap={at:now,x:event.clientX,y:event.clientY,model};
      tapTimer=global.setTimeout(()=>{const point=pendingTap;pendingTap=null;tapTimer=null;if(point&&active()&&point.model===model)tap({clientX:point.x,clientY:point.y});},450);
    }
    listen(canvas,'pointerdown',event=>{if(event.button!==undefined&&event.button!==0)return;event.stopPropagation();canvas.setPointerCapture?.(event.pointerId);pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});if(pointers.size===1){gesture={id:event.pointerId,x:event.clientX,y:event.clientY,startX:event.clientX,startY:event.clientY};gestureMoved=false;}else{clearPendingTap();gestureMoved=true;const p=[...pointers.values()];pinchDistance=Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y);}autoRotate=false;publish();});
    listen(canvas,'pointermove',event=>{if(!pointers.has(event.pointerId))return;event.preventDefault();pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});if(pointers.size>1){const p=[...pointers.values()],d=Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y);if(pinchDistance>0)zoom((d-pinchDistance)*.025);pinchDistance=d;gestureMoved=true;return;}if(!gesture||event.pointerId!==gesture.id)return;const dx=event.clientX-gesture.x,dy=event.clientY-gesture.y;if(Math.hypot(event.clientX-gesture.startX,event.clientY-gesture.startY)>5){clearPendingTap();gestureMoved=true;}if(gestureMoved)rotate(-dx*.008,dy*.006);gesture.x=event.clientX;gesture.y=event.clientY;});
    function endPointer(event,cancelled){if(!pointers.has(event.pointerId))return;event.stopPropagation();const wasSingle=pointers.size===1;pointers.delete(event.pointerId);try{canvas.releasePointerCapture?.(event.pointerId);}catch(_){}if(wasSingle&&!gestureMoved&&!cancelled)queueTap(event);if(gestureMoved||cancelled){clearPendingTap();clickSuppressedUntil=Date.now()+350;}if(!pointers.size){gesture=null;pinchDistance=0;}else{gestureMoved=true;gesture=null;}publish();}
    listen(canvas,'pointerup',event=>endPointer(event,false));listen(canvas,'pointercancel',event=>endPointer(event,true));listen(canvas,'lostpointercapture',event=>{if(pointers.has(event.pointerId))endPointer(event,true);});
    // Native desktop double-click recognition uses input timestamps even when a
    // Canvas draw delays JavaScript tasks. Keep that authoritative path as well
    // as the explicit touch double-tap path above.
    listen(canvas,'dblclick',event=>{event.preventDefault();event.stopPropagation();clearPendingTap();maximizeView();});
    listen(canvas,'wheel',event=>{event.preventDefault();event.stopPropagation();zoom(-clamp(event.deltaY,-120,120)*.012);},{passive:false});
    listen(canvas,'keydown',event=>{const key=event.key;if(key==='ArrowLeft')rotate(-.22,0);else if(key==='ArrowRight')rotate(.22,0);else if(key==='ArrowUp')rotate(0,.13);else if(key==='ArrowDown')rotate(0,-.13);else if(key==='+'||key==='=')zoom(.7);else if(key==='-')zoom(-.7);else if(key==='End')maximizeView();else if(key==='Home'||key==='Escape')resetView();else if(key==='Enter'||key===' '){clearPendingTap();if(status==='error')void setPet(pet);else if(pet){if(options.onInteract)options.onInteract(pet.id,'pet');else feedback('pet');}}else return;event.preventDefault();event.stopPropagation();});
    listen(doc,'visibilitychange',()=>{if(doc.hidden){ascensionFx?.update({visible:false});stop();cancelGesture();publish();}else schedule();});
    listen(global,'blur',()=>{cancelGesture();publish();});
    const observer=global.ResizeObserver?new global.ResizeObserver(()=>resize()):null;observer?.observe(container);if(!observer)listen(global,'resize',resize);
    function setVisible(value){visible=!!value;shadow.setVisible(visible&&status==='ready');ascensionFx?.update({visible:active()&&status==='ready'});if(!visible){stop();cancelGesture();}else{resize();schedule();}publish();}
    function dispose(){if(disposed)return;disposed=true;generation++;cancelLoad();clearPreview();stop();cancelGesture();clearAscensionFX();cameraFraming?.reset();observer?.disconnect();listeners.splice(0).forEach(remove=>remove());prepared?.dispose();if(!prepared)disposeTree(model);prepared=null;model=null;shadow.dispose();disposeTree(world);key.shadow?.dispose?.();renderer.dispose?.();renderer.forceContextLoss?.();canvas.remove();statusNode.remove();moodNode.remove();status='disposed';}
    resize();setStatus('empty','选择一位灵宠，来观景台相见。');
    return{supported:true,setPet,setPreviewState,stepPreviewFrame,feedback,setFeedback:feedback,setVisible,resize,dispose,rotate,zoom,maximizeView,resetView,reset:resetView,setAutoRotate,toggleAutoRotate(){setAutoRotate(!autoRotate);return autoRotate;},getStatus:state};
  }
  global.SpiritPetShowroom=Object.freeze({create});
})(typeof window!=='undefined'?window:globalThis);
