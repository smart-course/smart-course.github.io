/* Four small, placeable familiar homes. These are courtyard meshes only:
 * no pet state, animation, emotion bubbles, timers or economy live here. */
(function (global) {
  'use strict';
  const profiles = Object.freeze({
    bambooPetHouse: 'bamboo', lotusPetHouse: 'lotus',
    maplePetHouse: 'maple', starPetHouse: 'star'
  });
  global.createSpiritPetHouseModel = function ({THREE:T, material, mergeDetails, id} = {}) {
    if (!T || typeof material !== 'function' || !Object.hasOwn(profiles, id)) return null;
    const definition = global.SpiritHomestead?.getScenery(id);
    if (!definition?.footprint) return null;
    const root = new T.Group(), body = new T.Group(), snow = new T.Group();
    root.name = 'spirit-homestead-' + id;
    root.userData.homesteadId = id;
    root.userData.homesteadKind = 'scenery';
    root.userData.landmarkName = definition.name;
    root.userData.petHouse = true;
    root.userData.petHouseDetails = {profile:profiles[id], openEntrance:true, cushion:true, lanterns:0};
    root.add(body); body.add(snow);
    snow.name = 'owned-homestead-snow'; snow.userData.homesteadSnow = true; snow.visible = false;
    const ownedMaterials = [], lamps = [], glows = [];
    const snowMaterial = material(0xf0f3e9, {roughness:.94, flatShading:false});
    const V = values => new T.Vector3(...values);
    function mesh(geometry, color, x=0, y=0, z=0, extra, parent=body) {
      const item = new T.Mesh(geometry, typeof color === 'number' ? material(color, extra) : color);
      item.position.set(x,y,z); item.castShadow=true; item.receiveShadow=true; parent.add(item); return item;
    }
    const box = (w,h,d,c,x=0,y=0,z=0) => mesh(new T.BoxGeometry(w,h,d),c,x,y,z);
    const cyl = (rt,rb,h,c,x=0,y=0,z=0,n=10) => mesh(new T.CylinderGeometry(rt,rb,h,n),c,x,y,z);
    function sphere(rx,ry,rz,c,x,y,z,extra) {
      const item=mesh(new T.SphereGeometry(1,12,7),c,x,y,z,extra);item.scale.set(rx,ry,rz);return item;
    }
    function curve(points,r,c,segments=10,sides=4) {
      return mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(V)),segments,r,sides,false),c,0,0,0,{flatShading:false,roughness:.70});
    }
    function pole(a,b,r,c) {
      const from=V(a),to=V(b),direction=to.clone().sub(from);
      const item=cyl(r*.86,r,direction.length(),c);
      item.position.copy(from.add(to).multiplyScalar(.5));item.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),direction.normalize());return item;
    }
    function rim(rx,rz,y,c,z=0,x=0,r=.015) {
      return curve(Array.from({length:25},(_,i)=>[x+Math.cos(i*Math.PI/12)*rx,y,z+Math.sin(i*Math.PI/12)*rz]),r,c,24,4);
    }
    function roundedShape(w,d,r) {
      const s=new T.Shape(),x=-w/2,z=-d/2;
      s.moveTo(x+r,z);s.lineTo(x+w-r,z);s.quadraticCurveTo(x+w,z,x+w,z+r);
      s.lineTo(x+w,z+d-r);s.quadraticCurveTo(x+w,z+d,x+w-r,z+d);
      s.lineTo(x+r,z+d);s.quadraticCurveTo(x,z+d,x,z+d-r);
      s.lineTo(x,z+r);s.quadraticCurveTo(x,z,x+r,z);return s;
    }
    function slab(w,d,h,c,x=0,y=0,z=0,r=.09) {
      const geo=new T.ExtrudeGeometry(roundedShape(w,d,r),{depth:h,bevelEnabled:false,curveSegments:4});geo.rotateX(-Math.PI/2);
      return mesh(geo,c,x,y,z);
    }
    function oval(w,d,h,c,x=0,y=0,z=0) {
      const item=cyl(1,1,h,c,x,y+h/2,z,32);item.scale.set(w/2,1,d/2);return item;
    }
    function roofSnow(surface) {
      const cap=mesh(surface.geometry.clone(),snowMaterial,surface.position.x,surface.position.y+.022,surface.position.z,undefined,snow);
      cap.rotation.copy(surface.rotation);cap.scale.copy(surface.scale);cap.castShadow=false;return cap;
    }
    function cushion(c,edge,x=0,y=.35,z=-.10,rx=.57,rz=.43) {
      oval(rx*2+.10,rz*2+.10,.075,edge,x,y-.05,z);
      sphere(rx,.105,rz,c,x,y+.045,z,{flatShading:false,roughness:.98});
      rim(rx*.94,rz*.94,y+.08,edge,z,x,.012);
      sphere(.19,.065,.105,edge,x,y+.15,z-rz*.55,{flatShading:false,roughness:1});
      sphere(.027,.013,.027,edge,x,y+.15,z+.05,{flatShading:false});
    }
    function bowl(x,z,c,y=.17) {
      cyl(.13,.105,.09,c,x,y,z,16);
      const dish=mesh(new T.CircleGeometry(.103,16),0x79aea0,x,y+.048,z,{roughness:.28,side:T.DoubleSide});dish.rotation.x=-Math.PI/2;
      rim(.126,.126,y+.05,0xe3d6ad,z,x,.013);
    }
    function lantern(x,y,z,size=.095,c=0xf2cd86) {
      pole([x,y+.19,z],[x,y+.04,z],.009,0x9c8156);
      const mat=material(c,{flatShading:false,roughness:.55,emissive:0xcf8e3e,emissiveIntensity:.12}).clone();
      ownedMaterials.push(mat);glows.push(mat);
      sphere(size,size*1.18,size,mat,x,y-size*.62,z);
      cyl(size*.70,size*.86,.027,0xb69a64,x,y+size*.57,z,10);
      cyl(size*.86,size*.62,.027,0xb69a64,x,y-size*1.77,z,10);
      for(const side of [-1,1])curve([[x+side*size*.28,y+size*.5,z+size*.75],[x+side*size*.38,y-size*.55,z+size*.95],[x+side*size*.24,y-size*1.65,z+size*.65]],.006,0xe2b96f,5,3);
      pole([x,y-size*1.9,z],[x,y-size*2.45,z],.011,0xc9a76b);
      lamps.push({parent:body,point:new T.Vector3(x,y-size*.62,z)});root.userData.petHouseDetails.lanterns++;
    }
    function petal(x,y,z,rx,rz,c,angle=0) {
      const s=new T.Shape();s.moveTo(0,-rz);s.bezierCurveTo(rx,-rz*.30,rx*.8,rz*.55,0,rz);s.bezierCurveTo(-rx*.8,rz*.55,-rx,-rz*.3,0,-rz);
      const item=mesh(new T.ShapeGeometry(s,8),c,x,y,z,{side:T.DoubleSide,roughness:.95});item.rotation.set(-Math.PI/2,0,angle);return item;
    }
    // A continuous tiled roof with raised channels and lifted eaves. It is
    // deliberately shallow so the front bedding stays visible from above.
    function tiledRoof({y,w,d,h,tile,edge,gold,z=0}) {
      const points=[],colors=[],indices=[],rows=10,cols=8,base=new T.Color(tile);
      function point(i,j,lift=0) {
        const u=i/rows*2-1,v=j/cols*2-1,a=Math.abs(u);
        return [u*w/2,y+h*Math.pow(1-a,1.7)+.105*Math.pow(a,5)+.04*Math.pow(a,4)*v*v+lift,z+v*d/2];
      }
      for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
        points.push(...point(i,j));const tint=base.clone().multiplyScalar(.88+.12*(j%2)+.09*(1-Math.abs(i/rows*2-1)));colors.push(tint.r,tint.g,tint.b);
      }
      for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
        const a=i*(cols+1)+j,b=a+cols+1;indices.push(a,a+1,b,a+1,b+1,b);
      }
      const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(points,3));geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));geometry.setIndex(indices);geometry.computeVertexNormals();
      const surface=mesh(geometry,0xffffff,0,0,0,{vertexColors:true,side:T.DoubleSide,flatShading:false,roughness:.68});roofSnow(surface);
      for(let j=0;j<=cols;j++)curve(Array.from({length:rows+1},(_,i)=>point(i,j,.016)),.011,j===0||j===cols?gold:edge,10,3);
      for(const i of [0,rows])curve(Array.from({length:cols+1},(_,j)=>point(i,j)),.032,edge,8,4);
      curve([[0,y+h+.035,z-d*.56],[0,y+h+.02,z],[0,y+h+.035,z+d*.56]],.036,gold,8,5);
      for(const side of [-1,1])sphere(.045,.045,.045,gold,0,y+h+.045,z+side*d*.56);
    }
    function bamboo() {
      const wood=0x9b8058,light=0xd9c59b,jade=0x658b70,gold=0xb7a16c;
      slab(2.14,1.68,.11,0xaeb59b,0,0,.04,.17);slab(1.94,1.49,.10,wood,0,.11,.02,.09);
      for(let i=0;i<9;i++)slab(.194,1.39,.025,i%2?0xc9b185:light,(i-4)*.209,.21,.02,.02);
      box(1.38,.76,.075,0xd4c49d,0,.68,-.52);
      for(const side of [-1,1]){
        box(.065,.34,1.04,wood,side*.72,.43,-.03);
        for(const z of [-.53,.42]){
          cyl(.048,.059,1.02,jade,side*.73,.75,z,8);
          for(const y of [.39,.67,.97,1.20])cyl(.066,.066,.033,0xb1ba86,side*.73,y,z,8);
        }
        for(let i=0;i<5;i++)box(.035,.30,.035,light,side*.755,.43,-.40+i*.18);
        box(.065,.055,1.10,gold,side*.76,.60,-.05);
      }
      box(1.54,.09,.10,jade,0,1.245,-.55);box(1.54,.09,.10,jade,0,1.245,.44);
      tiledRoof({y:1.28,w:2.12,d:1.48,h:.34,tile:0x65917a,edge:0x486f5e,gold:0xc0b27b,z:-.07});
      cushion(0xd6dfb2,0xa5af7b,0,.30,-.11,.55,.40);
      slab(.72,.28,.07,0xd5c6a6,0,.045,.86,.05);bowl(.74,.68,0xd5e1c0,.26);
      lantern(-.75,1.16,.48,.084);
      cyl(.14,.10,.20,0xb0b793,-.85,.32,-.55,10);
      for(let i=0;i<3;i++){
        const x=-.85+(i-1)*.07,top=.80+(i%2)*.14;
        pole([x,.40,-.55],[x-.025,top,-.56],.017,jade);
        for(let n=0;n<2;n++){const leaf=petal(x+(n?-.07:.08),top-.15+n*.08,-.55,.037,.14,0x789e72,n?-.9:.9);leaf.rotation.x=-.65;}
      }
    }
    function lotus() {
      const jade=0xcbd8c1,green=0x5d947d,gold=0xc3b583;
      oval(2.25,1.90,.13,0x9aaf9a,0,0,0);oval(2.10,1.76,.035,jade,0,.13,0);
      const water=mesh(new T.CircleGeometry(1,40),0x7bb6a6,0,.174,0,{flatShading:false,roughness:.32});water.rotation.x=-Math.PI/2;water.scale.set(1.00,.81,1);
      rim(1.03,.86,.18,jade,0,0,.035);
      oval(1.58,1.28,.12,0xc2c2a1,0,.18,-.08);oval(1.48,1.18,.045,0xe1d9b5,0,.30,-.08);
      cushion(0xf0d5bd,0xc5b489,0,.39,-.07,.56,.42);
      // A broad folded lotus leaf forms a sculpted, recognisable canopy.
      const positions=[],colors=[],indices=[],rings=5,segments=24,leafBase=new T.Color(0x82af89);
      function leafPoint(r,a,lift=0){const radius=r*(1+.035*Math.cos(a*7));return[Math.cos(a)*radius*1.10,1.30+.26*Math.pow(1-r,1.3)+.075*Math.cos(a*6)*r*r+.07*Math.sin(a)*r+lift,-.10+Math.sin(a)*radius*.78];}
      for(let r=0;r<=rings;r++)for(let a=0;a<=segments;a++){
        positions.push(...leafPoint(r/rings,a*Math.PI*2/segments));const tint=leafBase.clone().multiplyScalar(.90+.15*(1-r/rings)+.055*Math.cos(a*1.8));colors.push(tint.r,tint.g,tint.b);
      }
      for(let r=0;r<rings;r++)for(let a=0;a<segments;a++){const i=r*(segments+1)+a,j=i+segments+1;indices.push(i,j,i+1,i+1,j,j+1);}
      const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setIndex(indices);geo.computeVertexNormals();
      const leaf=mesh(geo,0xffffff,0,0,0,{vertexColors:true,side:T.DoubleSide,flatShading:false,roughness:.79});roofSnow(leaf);
      for(let a=0;a<8;a++)curve(Array.from({length:6},(_,i)=>leafPoint(i/5,a*Math.PI/4,.014)),.013,0xc3d1a0,7,3);
      curve(Array.from({length:25},(_,i)=>leafPoint(1,i*Math.PI/12,.005)),.021,green,24,4);
      for(const side of [-1,1]){
        curve([[side*.53,.34,-.47],[side*.57,.78,-.49],[side*.38,1.23,-.44],[side*.10,1.49,-.19]],.041,green,10,6);
        curve([[side*.65,.45,.27],[side*.72,.50,-.04],[side*.59,.53,-.40]],.024,gold,8,4);
      }
      slab(.65,.34,.07,jade,0,.10,.81,.13);lantern(.64,1.12,.35,.079,0xe6ddb0);
      for(const [x,z,a]of[[-.80,.43,.25],[.85,-.36,-.6]]){
        const pad=mesh(new T.CircleGeometry(.22,18,0,Math.PI*1.85),0x71a681,x,.19,z,{side:T.DoubleSide,roughness:.85});pad.rotation.set(-Math.PI/2,0,a);
        for(let n=0;n<5;n++){const angle=n*Math.PI*2/5,p=sphere(.060,.025,.10,0xf0cbc4,x+Math.cos(angle)*.045,.215,z+Math.sin(angle)*.045);p.rotation.y=-angle;}
        sphere(.035,.026,.035,0xe1c980,x,.24,z);
      }
      bowl(-.65,.60,0xe3d9bc,.25);
    }
    function maple() {
      const wood=0x986b4e,cream=0xe4d2ad,terra=0xb46b4f,gold=0xd2ae68;
      slab(2.12,1.71,.12,0xbcae8b,0,0,.02,.25);slab(1.90,1.47,.085,0xe2cda6,0,.12,0,.17);
      box(1.45,.84,.10,cream,0,.68,-.50);
      for(const side of [-1,1]){
        box(.11,.82,1.03,cream,side*.73,.67,-.04);
        box(.085,.14,1.11,wood,side*.735,.30,-.04);
      }
      // Actual open arch: the face is a band, with no opaque door blocking it.
      const archPoints=[];
      for(let i=0;i<=16;i++){const a=i*Math.PI/16;archPoints.push([Math.cos(a)*.65,.57+Math.sin(a)*.55,.51]);}
      curve([[-.65,.24,.51],[-.65,.57,.51],...archPoints.slice().reverse(),[.65,.24,.51]],.065,wood,24,6);
      for(const x of [-.70,.70])cyl(.074,.095,.18,gold,x,.30,.50,8);
      const archPanel=new T.Shape();archPanel.moveTo(-.75,1.27);archPanel.lineTo(.75,1.27);archPanel.lineTo(.75,.58);
      archPanel.lineTo(.65,.58);archPanel.absellipse(0,.58,.65,.55,0,Math.PI,false,0);archPanel.lineTo(-.75,.58);archPanel.closePath();
      mesh(new T.ExtrudeGeometry(archPanel,{depth:.07,bevelEnabled:false,curveSegments:10}),cream,0,0,.47);
      tiledRoof({y:1.20,w:2.11,d:1.52,h:.37,tile:terra,edge:0x895d48,gold,z:-.06});
      cushion(0xe7b58f,0xa86e55,0,.30,-.07,.55,.43);
      slab(.79,.27,.07,0xd6bd95,0,.04,.87,.08);bowl(.76,.63,0xc4c9a2,.245);
      lantern(-.77,1.12,.47,.09);
      // A little maple sprig and carved leaf seal distinguish this warm shelter.
      cyl(.13,.10,.18,0x9d7257,-.86,.28,-.53,9);
      pole([-.86,.36,-.53],[-.89,.84,-.51],.022,wood);
      for(let i=0;i<3;i++){
        const x=-.89+(i-1)*.10,y=.64+(i%2)*.13;
        pole([-.88,y-.10,-.52],[x,y,-.50],.011,wood);
        const shape=new T.Shape();for(let n=0;n<10;n++){const a=n*Math.PI/5,r=n%2?.045:.11,nx=x+Math.cos(a)*r,ny=y+Math.sin(a)*r;n?shape.lineTo(nx,ny):shape.moveTo(nx,ny);}shape.closePath();
        mesh(new T.ShapeGeometry(shape),i%2?0xdca369:0xb9674a,0,0,-.50,{side:T.DoubleSide});
      }
    }
    function star() {
      const blue=0x637f9b,deep=0x475d79,jade=0xe3e3d0,gold=0xd4b579;
      oval(2.16,1.83,.13,0xb1bdba,0,0,.01);oval(2.04,1.72,.08,jade,0,.13,0);
      slab(1.70,1.26,.12,0x8ca6b1,0,.21,-.10,.19);slab(1.58,1.15,.045,jade,0,.33,-.10,.16);
      for(const side of [-1,1]){
        cyl(.051,.075,.85,jade,side*.69,.80,.35,10);cyl(.082,.095,.05,gold,side*.69,.42,.35,10);
        box(.07,.68,.98,0xa2b6bd,side*.73,.70,-.12);
        box(.085,.06,1.06,gold,side*.73,.43,-.12);
      }
      box(1.42,.78,.075,0xbac9c7,0,.77,-.57);
      const moon=mesh(new T.TorusGeometry(.30,.025,6,28),gold,0,.88,-.51);moon.scale.y=1.03;
      const windowPane=mesh(new T.CircleGeometry(.265,24),0x78949c,0,.88,-.52,{roughness:.68});
      for(const side of [-1,1])box(.018,.39,.018,jade,side*.10,.88,-.49);
      box(.42,.018,.018,jade,0,.88,-.49);
      tiledRoof({y:1.23,w:2.05,d:1.50,h:.30,tile:blue,edge:deep,gold,z:-.10});
      tiledRoof({y:1.55,w:.96,d:.83,h:.24,tile:0x7395af,edge:deep,gold,z:-.19});
      // Thin crescent, made from a closed silhouette rather than a billboard.
      const crescent=new T.Shape();crescent.absarc(0,0,.165,Math.PI*.22,Math.PI*1.78,false);
      crescent.bezierCurveTo(.025,-.14,-.055,-.04,.02,.06);crescent.bezierCurveTo(.06,.10,.10,.115,Math.cos(Math.PI*.22)*.165,Math.sin(Math.PI*.22)*.165);crescent.closePath();
      const crown=mesh(new T.ExtrudeGeometry(crescent,{depth:.034,bevelEnabled:false,curveSegments:10}),gold,0,1.94,-.19);crown.rotation.z=-.20;
      cushion(0xb8cdd8,0x7594ac,0,.42,-.11,.54,.40);
      for(let i=0;i<3;i++)slab(.73+i*.12,.21,.055,i%2?0xc9d2c4:jade,0,.17-i*.055,.59+i*.18,.06);
      for(const side of [-1,1]){
        curve([[side*.76,.23,.48],[side*.88,.28,.48],[side*.96,.25,.32]],.035,jade,8,5);
        sphere(.11,.055,.075,jade,side*.81,.22,.62);
      }
      lantern(-.70,1.14,.40,.078,0xe9d8a8);bowl(.73,.59,0xc2d2ce,.25);
      const starShape=new T.Shape();for(let i=0;i<10;i++){const a=Math.PI/2+i*Math.PI/5,r=i%2?.027:.067;i?starShape.lineTo(Math.cos(a)*r,Math.sin(a)*r):starShape.moveTo(Math.cos(a)*r,Math.sin(a)*r);}starShape.closePath();
      pole([.68,1.28,.40],[.68,1.04,.40],.008,gold);
      mesh(new T.ExtrudeGeometry(starShape,{depth:.019,bevelEnabled:false}),gold,.68,.99,.39);
    }
    ({bamboo,lotus,maple,star}[profiles[id]])();
    // Flatten once before the shared material batching path. Hidden winter caps
    // remain separately owned and never enter a newly purchased home's summer view.
    body.updateMatrixWorld(true);
    const inverse=new T.Matrix4().copy(body.matrixWorld).invert(),copies=[],old=new Set();
    body.traverse(item=>{
      if(!item.isMesh)return;
      let winter=false;for(let p=item.parent;p&&p!==body;p=p.parent)if(p.userData.homesteadSnow){winter=true;break;}
      const geometry=item.geometry.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(inverse,item.matrixWorld));
      const copy=new T.Mesh(geometry,item.material);copy.castShadow=item.castShadow;copy.receiveShadow=item.receiveShadow;copies.push({copy,winter});old.add(item.geometry);
    });
    body.clear();snow.clear();body.add(snow);old.forEach(geometry=>geometry.dispose());
    for(const {copy,winter} of copies)(winter?snow:body).add(copy);
    if(typeof mergeDetails==='function'){mergeDetails(snow);mergeDetails(body);}
    const bounds=new T.Box3().setFromObject(body),size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());
    const footprint=definition.footprint,scale=Math.min(1,footprint.width*.985/size.x,footprint.depth*.985/size.z);
    body.scale.setScalar(scale);body.position.set(-center.x*scale,-bounds.min.y*scale,-center.z*scale);root.updateMatrixWorld(true);
    const fitted=new T.Box3().setFromObject(root).getSize(new T.Vector3());
    root.userData.footprint={width:footprint.width,depth:footprint.depth};
    root.userData.modelBounds={width:fitted.x,depth:fitted.z,height:fitted.y};
    // Navigation anchors use the exact fit transform of the visible cushion.
    const bedProfiles={bamboo:[.45,-.11,.235],lotus:[.54,-.07,.345],maple:[.45,-.07,.205],star:[.57,-.11,.375]};
    const [bedY,bedZ,deckY]=bedProfiles[profiles[id]];
    const anchor=(x,y,z)=>({x:body.position.x+x*scale,y:body.position.y+y*scale,z:body.position.z+z*scale});
    root.userData.petHome={
      bed:anchor(0,bedY,bedZ),entrance:anchor(0,deckY,.83),
      approach:{x:body.position.x,y:.01,z:footprint.depth/2+.50},
      bedRadius:.50*scale,maxPetSize:.90*scale
    };
    let environmentKey='';
    root.userData.homesteadRuntime={
      ownedMaterials,
      getLampAnchors(){return lamps;},
      setEnvironment(snapshot){
        const winter=snapshot?.seasonId==='winter';
        const daylight=Math.max(0,Math.min(1,Number.isFinite(snapshot?.daylight)?snapshot.daylight:snapshot?.phaseId==='night'?0:1));
        const key=winter+':'+daylight;if(key===environmentKey)return false;environmentKey=key;
        snow.visible=winter;for(const glow of glows)glow.emissiveIntensity=.12+(1-daylight)*1.5;return true;
      }
    };
    return root;
  };
})(typeof window!=='undefined'?window:globalThis);
