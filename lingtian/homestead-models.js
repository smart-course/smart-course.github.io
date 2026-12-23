/* Purchasable courtyard miniatures and individually owned hill residences.
 * Real mesh geometry, no external textures; models retain the original four
 * garden landmarks but are created only after the equipped view requests them. */
(function(global){
  'use strict';
  // ---------- 阶段 379b（2026-12-10）树木画具（第二版） ----------
  // 老师看过上一版（叶团是起伏的椭球）后：“树还是不够精细和美观，你用fable5.2再重新设计一下，看看能不能参照网上的一些做法，然后要符合我们这个游戏的风格。”
  // 这一版照风格化树木的通行做法来：叶子是很多朝外的小叶簇，法线取所在叶团的球面法线，整团像一朵云那样受光；枝干沿曲线渐细、分叉；
  // 柳丝是一串串细叶垂下；松针是一层层扁平的云片；花树的花一朵朵铺在花团上；顶亮底暗并带一点冷暖变化；叶梢很轻地随风摆。
  // 不用透明贴图（软件渲染那一路画不了，缩小以后贴图也会糊成方块），叶簇都是实体小面：一簇＝中心一点＋一圈叶尖和凹口，像一把浅浅撑开的小伞。
  // 每棵树的面合成几份几何（干、叶、花或柳丝、树脚，三四次绘制），顶点色只管明暗和一点色相，季节色仍由材料颜色调（setEnvironment 那一套不变）。
  // 四种树的造型都在 tree(kind,…) 里：洞天里置办的树（下面的 refinedTree）和场景自带的松树、岸边灌木（scene.js）都从这里取。宗门山景的远近树林仍用原来的省面做法（sceneryLOD）。
  const kits=new WeakMap();
  function treeKit(T){
    if(kits.has(T))return kits.get(T);
    const TAU=Math.PI*2;
    const rng=seed=>{let s=(seed>>>0)||1;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};};
    const hash=(a,b)=>{const v=Math.sin(a*127.1+b*311.7)*43758.5453;return v-Math.floor(v);};
    const unit=v=>{const l=Math.hypot(v[0],v[1],v[2])||1;return[v[0]/l,v[1]/l,v[2]/l];};
    const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
    const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
    const mix=(a,b,t)=>a+(b-a)*t;
    const ease=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
    const rgb=hex=>{const c=new T.Color(hex);return[c.r,c.g,c.b];};
    // 一份几何：位置、法线（自己给，不靠面去算）、顶点色、摆动权重（只有 WebGL 那一路用得上）、三角形
    class Batch{
      constructor(){this.pos=[];this.nor=[];this.col=[];this.sway=[];this.idx=[];this.moves=false;}
      get count(){return this.pos.length/3;}
      get triangles(){return this.idx.length/3;}
      v(p,n,c,w=0){this.pos.push(p[0],p[1],p[2]);this.nor.push(n[0],n[1],n[2]);this.col.push(c[0],c[1],c[2]);this.sway.push(w);if(w)this.moves=true;return this.pos.length/3-1;}
      geometry(){
        const g=new T.BufferGeometry();
        g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(this.nor,3));g.setAttribute('color',new T.Float32BufferAttribute(this.col,3));
        if(this.moves)g.setAttribute('sway',new T.Float32BufferAttribute(this.sway,1));
        g.setIndex(this.idx);return g;
      }
    }
    // 细分的二十面体（单位球）：0 级 20 面、1 级 80 面、2 级 320 面
    const spheres=new Map();
    function icosphere(level){
      if(spheres.has(level))return spheres.get(level);
      const t=(1+Math.sqrt(5))/2,verts=[[-1,t,0],[1,t,0],[-1,-t,0],[1,-t,0],[0,-1,t],[0,1,t],[0,-1,-t],[0,1,-t],[t,0,-1],[t,0,1],[-t,0,-1],[-t,0,1]].map(unit);
      let faces=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];
      for(let l=0;l<level;l++){
        const cache=new Map(),next=[];
        const mid=(a,b)=>{const key=a<b?a+':'+b:b+':'+a;if(cache.has(key))return cache.get(key);verts.push(unit([verts[a][0]+verts[b][0],verts[a][1]+verts[b][1],verts[a][2]+verts[b][2]]));cache.set(key,verts.length-1);return verts.length-1;};
        for(const [a,b,c]of faces){const ab=mid(a,b),bc=mid(b,c),ca=mid(c,a);next.push([a,ab,ca],[b,bc,ab],[c,ca,bc],[ab,bc,ca]);}
        faces=next;
      }
      const out={verts,faces};spheres.set(level,out);return out;
    }
    // 叶团里一点的颜色：pal.light／pal.dark 是顶、底两组乘数（带一点冷暖变化），f 0—1 是这点有多“朝上、靠上”
    const tone=(pal,f,k=1,tint)=>{const t=tint||pal.tint||[1,1,1];return[mix(pal.dark[0],pal.light[0],f)*t[0]*k,mix(pal.dark[1],pal.light[1],f)*t[1]*k,mix(pal.dark[2],pal.light[2],f)*t[2]*k];};
    const facing=(ny,h)=>ease(.05,.95,.5+.5*(.58*ny+.42*(2*h-1)));
    // 光滑的多瓣团块（叶团的芯、山石、灌木）：c 中心、s 三轴半径；o.level 细分；o.lobes 瓣数、o.lobeAmp、o.lobeWidth、o.lobeBand 瓣落在哪一圈；
    // o.flat 底面压平（越小越平）；o.round 法线里球面法线的比重（1＝整团像一个球那样受光）；o.pal 配色；o.k 明暗；o.shade(p) 额外明暗；o.sway 摆动权重
    function puff(batch,c,s,o={}){
      const tpl=icosphere(o.level??1),R=rng((o.seed||1)*7919+17),turn=o.turn||0,ct=Math.cos(turn),st=Math.sin(turn),band=o.lobeBand||[-.25,.95],lobes=[];
      for(let k=0;k<(o.lobes||0);k++){const y=mix(band[0],band[1],R()),a=o.lobeBand?(k+R()*.6)*TAU/o.lobes:R()*TAU,h=Math.sqrt(Math.max(0,1-y*y));lobes.push({d:[h*Math.cos(a),y,h*Math.sin(a)],amp:(o.lobeAmp??.2)*mix(.6,1.05,R()),w:(o.lobeWidth??.16)*mix(.8,1.25,R())});}
      const rough=o.rough??.05,seed=(o.seed||0)*1.37,flat=o.flat,base=batch.count,P=[],local=[];
      for(const u of tpl.verts){
        let d=1;for(const L of lobes)d+=L.amp*Math.exp(-(1-dot(u,L.d))/L.w);
        d+=rough*(Math.sin(u[0]*4.1+seed)+Math.sin(u[1]*5.3+seed*1.7)+Math.sin(u[2]*4.7+seed*2.3))/3;
        const x=u[0]*d,y=flat===undefined?u[1]*d:Math.max(u[1]*d,-flat),z=u[2]*d,px=x*s[0],pz=z*s[2];
        local.push(y);P.push([c[0]+px*ct-pz*st,c[1]+y*s[1],c[2]+px*st+pz*ct]);
      }
      const N=P.map(()=>[0,0,0]);
      for(const [a,b,d]of tpl.faces){const n=cross([P[b][0]-P[a][0],P[b][1]-P[a][1],P[b][2]-P[a][2]],[P[d][0]-P[a][0],P[d][1]-P[a][1],P[d][2]-P[a][2]]);for(const i of [a,b,d]){N[i][0]+=n[0];N[i][1]+=n[1];N[i][2]+=n[2];}}
      const round=o.round??.5,pal=o.pal||{light:[1.1,1.1,1],dark:[.6,.6,.6]},lift=o.lift??.25,k=o.k??1,sway=o.sway||0;
      P.forEach((p,i)=>{
        const nm=unit(N[i]),sp=unit([p[0]-c[0],p[1]-c[1]+lift*s[1],p[2]-c[2]]),n=unit([mix(nm[0],sp[0],round),mix(nm[1],sp[1],round),mix(nm[2],sp[2],round)]);
        batch.v(p,n,tone(pal,facing(n[1],Math.max(0,Math.min(1,(local[i]+1)/2))),k*(o.shade?o.shade(p):1)*(1+(R()-.5)*.03),o.tint),sway);
      });
      for(const [a,b,d]of tpl.faces)batch.idx.push(base+a,base+b,base+d);
    }
    // 一簇叶（实体小面）：中心 p、朝向 n、半径 r。o.shape 'star'（一圈叶尖和凹口，松针、阔叶）| 'petal'（一瓣瓣分开，花）；o.count 叶数；o.inner 凹口（瓣肩）半径比；
    // o.droop 叶尖下垂；o.rise 中心鼓起；o.along 长轴方向、o.stretch 两个方向的倍数（椭圆的一片，松的云片用）；o.sphere 所在叶团的球面法线、o.blend 它的比重（整团受光连贯，簇自己只留一点起伏）；
    // o.hub/o.mid/o.tip 三处颜色；o.sway 摆动权重（叶尖多一点）
    function rosette(batch,p,n,r,o={}){
      const N=o.count||6,ref=o.along||(Math.abs(n[1])>.9?[1,0,0]:[0,1,0]),t=o.along?unit([ref[0]-n[0]*dot(ref,n),ref[1]-n[1]*dot(ref,n),ref[2]-n[2]*dot(ref,n)]):unit(cross(ref,n)),b=cross(n,t),turn=o.turn||0,inner=o.inner??.5,droop=o.droop??.3,rise=o.rise??.1,jit=o.jitter??.18;
      const kt=o.stretch?o.stretch[0]:1,kb=o.stretch?o.stretch[1]:1;
      const sp=o.sphere||n,k=o.blend??.6,nb=unit([mix(n[0],sp[0],k),mix(n[1],sp[1],k),mix(n[2],sp[2],k)]),hub=o.hub||[.9,.9,.9],mid=o.mid||[.8,.8,.8],tip=o.tip||[1.1,1.1,1.1],sway=o.sway||0,tipSway=sway+(o.flutter??.35);
      let seed=(o.seed||1)*12.9898+.137;const rnd=()=>{seed=Math.sin(seed)*43758.5453;seed-=Math.floor(seed);return seed;};
      const ring=(a,rr,down)=>{const ca=Math.cos(a)*kt,sa=Math.sin(a)*kb;return[p[0]+(t[0]*ca+b[0]*sa)*rr-n[0]*down,p[1]+(t[1]*ca+b[1]*sa)*rr-n[1]*down,p[2]+(t[2]*ca+b[2]*sa)*rr-n[2]*down];};
      const lean=(a,m)=>{const ca=Math.cos(a),sa=Math.sin(a);return unit([nb[0]+(t[0]*ca+b[0]*sa)*m,nb[1]+(t[1]*ca+b[1]*sa)*m,nb[2]+(t[2]*ca+b[2]*sa)*m]);};
      const base=batch.v([p[0]+n[0]*r*rise,p[1]+n[1]*r*rise,p[2]+n[2]*r*rise],nb,hub,sway);
      if(o.shape==='petal'){
        const half=(o.width??.84)*Math.PI/N;
        for(let i=0;i<N;i++){
          const a=turn+(i+(rnd()-.5)*jit*2)*TAU/N,len=r*mix(.88,1.1,rnd());
          const l=batch.v(ring(a-half,len*inner,r*droop*.5),lean(a-half,.3),mid,sway),m=batch.v(ring(a,len,r*droop),lean(a,.5),tip,tipSway),q=batch.v(ring(a+half,len*inner,r*droop*.5),lean(a+half,.3),mid,sway);
          batch.idx.push(base,l,m,base,m,q);
        }
        return;
      }
      for(let i=0;i<N;i++){
        const a=turn+(i+(rnd()-.5)*jit*2)*TAU/N,len=r*mix(.82,1.12,rnd());
        batch.v(ring(a,len,r*droop),lean(a,.5),tip,tipSway);batch.v(ring(a+Math.PI/N,r*inner,r*droop*.45),nb,mid,sway);
      }
      for(let i=0;i<N;i++){const at=base+1+i*2,notch=at+1,before=base+2+((i+N-1)%N)*2;batch.idx.push(base,before,at,base,at,notch);}
    }
    // 在叶团朝外的一面铺叶簇：按黄金角一圈圈排，落在别的叶团里面的不画（o.others）。pad＝{c,s,turn}；o.from/o.to 极角范围（从正上方量起）；
    // o.size 簇的半径；o.up 簇的朝向往上偏多少；o.out 离团心多远（1＝贴着面）；o.pal 配色；o.hubTone/midTone/tipTone 簇心、凹口、叶尖的明暗；返回铺了几簇
    function shell(batch,pad,o={}){
      const R=rng((o.seed||9)*7907+3),n=o.count||12,c=pad.c,s=pad.s,ct=Math.cos(pad.turn||0),st=Math.sin(pad.turn||0),c0=Math.cos(o.from??0),c1=Math.cos(o.to??2),lift=o.lift??.25,pal=o.pal;let placed=0;
      for(let i=0;i<n;i++){
        const cy=mix(c0,c1,(i+.5)/n),sn=Math.sqrt(Math.max(0,1-cy*cy)),a=i*2.39996+(o.phase||0)+R()*.5,u=[sn*Math.cos(a),cy,sn*Math.sin(a)],k=o.out??1.02,j1=R(),j2=R(),j3=R();
        const lx=u[0]*s[0]*k,lz=u[2]*s[2]*k,p=[c[0]+lx*ct-lz*st,c[1]+u[1]*s[1]*k,c[2]+lx*st+lz*ct];
        if(o.others&&o.others.some(q=>q!==pad&&((p[0]-q.c[0])/q.s[0])**2+((p[1]-q.c[1])/q.s[1])**2+((p[2]-q.c[2])/q.s[2])**2<(o.inside??.7)))continue;
        const nl=unit([u[0]/s[0],u[1]/s[1],u[2]/s[2]]),nn=unit([nl[0]*ct-nl[2]*st,nl[1]+(o.up??.3),nl[0]*st+nl[2]*ct]);
        const sp=unit([p[0]-c[0],p[1]-c[1]+lift*s[1],p[2]-c[2]]),f=facing(sp[1],(u[1]+1)/2),extra=(o.k??1)*(o.shade?o.shade(p):1)*mix(.93,1.07,j1);
        rosette(batch,p,nn,(o.size??.12)*mix(.86,1.14,j2),{shape:o.shape,count:o.leaves||6,inner:o.inner,droop:o.droop,rise:o.rise,width:o.width,jitter:o.jitter,turn:j3*TAU,sphere:sp,blend:o.blend,seed:i+1+(o.seed||0)*13,sway:o.sway,flutter:o.flutter,
          hub:tone(pal,f,extra*(o.hubTone??.84),o.hubTint||o.tint),mid:tone(pal,f,extra*(o.midTone??.92),o.tint),tip:tone(pal,f,extra*(o.tipTone??1.12),o.tipTint||o.tint)});
        placed++;
      }
      return placed;
    }
    // 渐细的枝干：沿曲线的管，法线取径向。r0 → r1；o.sides 棱数；o.flare 根部外扩；o.knot 疙瘩；o.g0/o.g1 底、顶明暗；o.band 一圈圈树皮纹；o.ridge 竖纹
    function limb(batch,points,r0,r1,o={}){
      const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(p[0],p[1],p[2])),false,'centripetal');
      const segs=o.segs||Math.max(2,Math.min(16,Math.round(curve.getLength()/(o.step||.17)))),sides=o.sides||6,frames=curve.computeFrenetFrames(segs,false),col=o.color||[.3,.2,.14],base=batch.count,p=new T.Vector3(),seed=o.seed||0;
      const radius=t=>(r0+(r1-r0)*Math.pow(t,o.ease??1))*(1+(o.flare||0)*Math.pow(1-t,6));
      for(let i=0;i<=segs;i++){
        const t=i/segs;curve.getPointAt(t,p);
        const r=radius(t)*(o.knot&&i>0&&i<segs?1+o.knot*Math.sin(i*2.3+seed*1.9):1),n=frames.normals[i],b=frames.binormals[i],g=mix(o.g0??1,o.g1??.86,t)*(i%2?1:1-(o.band??.05));
        for(let k=0;k<sides;k++){
          const a=k*TAU/sides+i*(o.twist??.25),ca=Math.cos(a),sa=Math.sin(a),dir=[ca*n.x+sa*b.x,ca*n.y+sa*b.y,ca*n.z+sa*b.z],ridge=(o.ridge??.06)*(k%2?1:-1),rr=r*(1+ridge),sh=g*(1+ridge*.5);
          batch.v([p.x+dir[0]*rr,p.y+dir[1]*rr,p.z+dir[2]*rr],dir,[col[0]*sh,col[1]*sh,col[2]*sh]);
        }
      }
      for(let i=0;i<segs;i++)for(let k=0;k<sides;k++){const a=base+i*sides+k,b=base+i*sides+(k+1)%sides,c=a+sides,d=b+sides;batch.idx.push(a,b,c,b,d,c);}   // 面朝外（上一版这里绕反了，看到的其实是管子的内壁）
      curve.getPointAt(1,p);const tangent=frames.tangents[segs],g1=o.g1??.86,tip=batch.v([p.x+tangent.x*r1*.8,p.y+tangent.y*r1*.8,p.z+tangent.z*r1*.8],[tangent.x,tangent.y,tangent.z],[col[0]*g1,col[1]*g1,col[2]*g1]);
      for(let k=0;k<sides;k++)batch.idx.push(base+segs*sides+k,base+segs*sides+(k+1)%sides,tip);
      return {curve,radius,at(t){const q=curve.getPointAt(Math.max(0,Math.min(1,t)));return[q.x,q.y,q.z];}};
    }
    // 一串细叶（柳丝、披在枝上的叶）：path(t) 给出这一串从头到尾的位置，dir 是它朝外的水平方向；一片片细长的小叶左右交替着排下去。
    // 正反两面都画，法线朝外偏上（整挂受光均匀）。o.leaves 叶数；o.width 叶宽；o.reach 一片叶跨过几个间隔（越大叶越长、叠得越多）；o.spread 叶尖往两边撇多少；o.droop 叶尖下垂；o.from/o.to 从头到尾的明暗；o.swayFrom/o.sway 头、尾的摆动权重
    function strand(batch,path,dir,o={}){
      const n=o.leaves||8,w=o.width||.05,pal=o.pal,side=[-dir[2],0,dir[0]],normal=unit([dir[0]*.75,.66,dir[2]*.75]),R=rng((o.seed||1)*977+5),k=o.k??1,s0=o.swayFrom||0,s1=o.sway??1,spread=o.spread??.9,droop=o.droop||0,f0=o.from??.25,f1=o.to??.95;
      for(let j=0;j<n;j++){
        const t0=j/n,t1=Math.min(1.1,(j+(o.reach??1.75))/n),a=path(t0),b=path(t1),lr=j%2?1:-1,ww=w*mix(1.05,.7,t0)*mix(.85,1.15,R()),push=lr*ww*spread,f=mix(f0,f1,t0)*mix(.9,1.1,R());
        const c0=tone(pal,Math.min(1,f),k*.82,o.tint),c1=tone(pal,Math.min(1,f),k*1.1,o.tint),w0=mix(s0,s1,t0*t0),w1=mix(s0,s1,t1*t1);
        const i0=batch.v([a[0]-side[0]*ww*.5,a[1],a[2]-side[2]*ww*.5],normal,c0,w0),i1=batch.v([a[0]+side[0]*ww*.5,a[1],a[2]+side[2]*ww*.5],normal,c0,w0),i2=batch.v([b[0]+side[0]*push+dir[0]*ww*.5,b[1]-droop*ww*2,b[2]+side[2]*push+dir[2]*ww*.5],normal,c1,w1);
        batch.idx.push(i0,i1,i2,i0,i2,i1);
      }
    }
    // 一丛草叶（三角叶片，扇形张开）
    function tuft(batch,c,h,o={}){
      const blades=o.blades||5,tint=o.tint||[1,1,1],seed=o.seed||0;
      for(let k=0;k<blades;k++){
        const a=seed+k*2.4,lean=.35+hash(k,seed)*.4,w=h*.09,dx=Math.cos(a),dz=Math.sin(a),hh=h*(.7+hash(seed,k)*.5),n=unit([dx*.35,1,dz*.35]),low=[.62*tint[0],.66*tint[1],.55*tint[2]];
        const i0=batch.v([c[0]-dz*w,c[1],c[2]+dx*w],n,low),i1=batch.v([c[0]+dz*w,c[1],c[2]-dx*w],n,low),i2=batch.v([c[0]+dx*hh*lean,c[1]+hh,c[2]+dz*hh*lean],n,[1.08*tint[0],1.12*tint[1],.9*tint[2]]);
        batch.idx.push(i0,i1,i2,i0,i2,i1);
      }
    }
    // 落在地上的花瓣、叶片：平放的小三角
    function petal(batch,x,z,w,turn,color,y=.014){
      const i0=batch.v([x,y,z],[0,1,0],color),i1=batch.v([x+Math.cos(turn)*w,y,z+Math.sin(turn)*w],[0,1,0],color),i2=batch.v([x+Math.cos(turn+1.9)*w*.8,y,z+Math.sin(turn+1.9)*w*.8],[0,1,0],[color[0]*1.05,color[1]*1.05,color[2]*1.05]);
      batch.idx.push(i0,i2,i1);
    }
    // 雪：盖在叶团顶上的一片薄雪（中心一点、两圈，下沿高高低低），贴着叶簇，不悬空
    function snowCap(batch,c,s,turn,o={}){
      const seg=o.seg||8,ct=Math.cos(turn||0),st=Math.sin(turn||0),R=rng((o.seed||1)*331+7),top=o.top??1.08,reach=o.reach??.8,at=(a,rho,y)=>{const lx=Math.cos(a)*s[0]*rho,lz=Math.sin(a)*s[2]*rho;return[c[0]+lx*ct-lz*st,c[1]+s[1]*y,c[2]+lx*st+lz*ct];};
      const base=batch.v(at(0,0,top),[0,1,0],[1,1,1]);
      for(let k=0;k<seg;k++){const a=k*TAU/seg+.2,rr=reach*mix(.86,1.08,R()),dir=unit([Math.cos(a)*ct-Math.sin(a)*st,0,Math.cos(a)*st+Math.sin(a)*ct]);
        batch.v(at(a,rr*.55,top*mix(.9,.96,R())),unit([dir[0]*.3,1,dir[2]*.3]),[1,1,1]);batch.v(at(a+TAU/seg/2,rr,o.edge??.42),unit([dir[0]*.8,.7,dir[2]*.8]),[.9,.93,.97]);}
      for(let k=0;k<seg;k++){const a=base+1+k*2,b=a+1,a2=base+1+((k+1)%seg)*2;batch.idx.push(base,a2,a,a,a2,b);const b0=base+2+((k+seg-1)%seg)*2;batch.idx.push(a,b,b0);}
    }
    // 很轻的随风摆动：只有 WebGL 那一路（软件渲染不走着色器）；系统开了“减少动态效果”就不装。时间取自 performance.now()，由材料在每次绘制前更新，画面停了（页面不在前台）它也停。
    const wind={value:0},still=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
    function sway(mat,strength=1){
      if(still||!mat||mat.userData.spiritTreeSway)return mat;
      mat.userData.spiritTreeSway=strength;
      const previous=mat.onBeforeCompile,key=mat.customProgramCacheKey();
      mat.onBeforeCompile=function(shader,renderer){
        previous.call(this,shader,renderer);
        shader.uniforms.uSpiritTreeTime=wind;
        shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float sway;\nuniform float uSpiritTreeTime;')
          .replace('#include <begin_vertex>',`#include <begin_vertex>
{
  vec3 spiritTreeAt = ( modelMatrix * vec4( position, 1.0 ) ).xyz;
  float spiritTreePhase = dot( spiritTreeAt.xz, vec2( 0.61, 0.43 ) );
  float spiritTreeWave = sin( uSpiritTreeTime * 1.15 + spiritTreePhase ) + 0.4 * sin( uSpiritTreeTime * 2.7 + spiritTreePhase * 2.3 + position.y * 3.0 );
  transformed.x += spiritTreeWave * sway * ${(.03*strength).toFixed(4)};
  transformed.z += spiritTreeWave * sway * ${(.019*strength).toFixed(4)};
}`);
      };
      mat.customProgramCacheKey=()=>key+'|spirit-tree-sway-'+strength;
      mat.onBeforeRender=()=>{wind.value=(performance.now()*.001)%3600;};
      return mat;
    }
    // 岸边、树脚的一丛灌木：两三团小叶，叶簇朝上铺开，可以点几朵小花（flowers 是另一份几何）
    function shrub(leaves,flowers,x,y,z,s,o={}){
      const R=rng((o.seed||1)*613+11),pal=o.pal||{light:[1.2,1.18,.86],dark:[.52,.68,.62]},n=o.lite?1:2,pads=[];
      for(let k=0;k<n;k++){const a=R()*TAU,r=k?(.12+R()*.1)*s:0,size=(k?.15+R()*.05:.2+R()*.05)*s;pads.push({c:[x+Math.cos(a)*r,y+size*.62,z+Math.sin(a)*r],s:[size,size*.72,size*.94],turn:R()*TAU});}
      pads.forEach((pad,k)=>{
        puff(leaves,pad.c,[pad.s[0]*.82,pad.s[1]*.82,pad.s[2]*.82],{level:0,round:.7,flat:.7,seed:k+1+(o.seed||0),turn:pad.turn,pal,k:.84});
        shell(leaves,pad,{count:o.lite?4:6,from:0,to:1.75,size:pad.s[0]*.55,leaves:5,inner:.55,droop:.34,rise:.12,up:.5,blend:.6,others:pads,pal,seed:k+3+(o.seed||0),phase:k*1.9,hubTone:.8,midTone:.88,tipTone:1.14});
      });
      if(flowers&&!o.lite)for(let k=0;k<(o.blooms??3);k++){const pad=pads[k%pads.length],a=R()*TAU,cy=.45+R()*.5,sn=Math.sqrt(1-cy*cy),u=[sn*Math.cos(a),cy,sn*Math.sin(a)];
        rosette(flowers,[pad.c[0]+u[0]*pad.s[0]*1.08,pad.c[1]+u[1]*pad.s[1]*1.08,pad.c[2]+u[2]*pad.s[2]*1.08],unit([u[0],u[1]+.6,u[2]]),(.045+R()*.015)*s,{shape:'petal',count:5,inner:.6,droop:.05,rise:.3,turn:R()*TAU,seed:k+1,hub:[1.05,.86,.5],mid:o.bloom||[1.04,.98,.94],tip:[1.1,1.08,1.04]});}
    }
    // ---------- 四种树的造型 ----------
    // 返回五份几何 {bark 干, leaves 叶, extra 柳丝或落花, ground 树脚的石和草, snow 冬天的雪}、配色（leafColor/leafStyle、extraColor/extraStyle，季节色照原来的三种 seasonStyle）和 details（数目，自测用）。
    // o.random 随机数（每棵树自己的种子：同一种的几棵左右对调或转个四分之一圈，细处也略有不同）；o.lite 少画一些（软件渲染里场景自带的松、浮岛上的野松）
    function tree(kind,o={}){
      const R=o.random||rng(o.seed||7),lite=!!o.lite,between=(a,b)=>a+R()*(b-a);
      const art={bark:new Batch(),leaves:new Batch(),extra:new Batch(),ground:new Batch(),snow:new Batch(),leafColor:0x4f8a55,leafStyle:'green',extraColor:null,extraStyle:'green',details:{branches:0,leafClumps:0,leafSprays:0,strands:0,flowers:0}};
      const mirror=R()<.5?-1:1,quarter=Math.floor(R()*4)%4;
      const branch=(points,r0,r1,opts)=>{art.details.branches++;return limb(art.bark,points,r0,r1,opts);};
      const swayOf=y=>.3*ease(.7,3.1,y);
      // 树脚：几条短根贴着地面散开（粗而短，梢上颜色浅一点、融进草地），旁边两三块小石、几丛草（都在占地以内）
      const footing=(count,reach,r,color)=>{
        for(let n=0;n<count;n++){const a=n*TAU/count+.4+between(-.25,.25),rr=reach*between(.85,1.1);branch([[Math.cos(a)*.03,.2,Math.sin(a)*.03],[Math.cos(a)*rr*.62,.085,Math.sin(a)*rr*.62],[Math.cos(a)*rr,.0,Math.sin(a)*rr]],r,r*.5,{sides:lite?4:5,segs:3,color,g0:1,g1:1.3,band:0,ridge:.03});}
        if(lite)return;
        for(let n=0;n<3;n++){const a=n*2.1+between(0,1),rr=reach*between(1.35,1.8);puff(art.ground,[Math.cos(a)*rr,.018,Math.sin(a)*rr],[between(.05,.08),between(.03,.045),between(.045,.07)],{level:0,round:.35,flat:.45,seed:n+3,turn:between(0,6),pal:{light:[1.06,1.06,1.02],dark:[.72,.74,.72]},tint:rgb(n%2?0xa3a68f:0x98a08b)});}
        for(let n=0;n<3;n++){const a=n*2.3+1,rr=reach*between(1.4,1.9);tuft(art.ground,[Math.cos(a)*rr,.01,Math.sin(a)*rr],between(.12,.18),{blades:5,seed:n*1.7,tint:rgb(0x87a564)});}
      };
      const tints=[[1,1,1],[.95,1.03,.96],[1.05,1.01,.95],[.98,.99,1.03]];
      if(kind==='verdantPine'){
        // 苍翠松：主干弯成一个舒缓的 S，枝一层层绕着主干错开；每层是一片扁平的“云片”——底下一片深色的衬，沿边一圈朝外斜的针簇，里面一圈高一点，正中再盖一簇最亮的。
        // 最低的一枝伸得最远（像迎客的手臂），越往上越小越靠近主干，顶上一片略大的冠。
        art.leafColor=0x367659;art.leafStyle='evergreen';
        const bark=[.37,.21,.125],pal={light:[1.26,1.2,.84],dark:[.5,.66,.78]},shade=p=>mix(.86,1.06,ease(.9,2.7,p[1]));
        const trunk=branch([[0,0,0],[.1,.4,.02],[.05,.85,.05],[-.09,1.28,.02],[-.11,1.72,-.04],[-.01,2.12,-.04],[.08,2.42,-.01],[.1,2.56,0]],.115,.03,{sides:lite?6:8,color:bark,flare:.3,knot:.06,g0:1.08,g1:.8,seed:2});
        const trunkAt=y=>{let best=null,gap=9;for(let i=0;i<=48;i++){const q=trunk.at(i/48),d=Math.abs(q[1]-y);if(d<gap){gap=d;best=q;}}return best;};
        footing(lite?3:5,.2,.07,bark);
        // [枝从主干哪个高度出, 云片中心, 半径, 是不是小片, 是不是顶]
        const pads=[[.86,[.5,1.08,.06],[.44,.12,.36]],[1.22,[-.4,1.46,.26],[.38,.11,.32]],[1.58,[-.02,1.84,-.45],[.35,.105,.3]],[1.94,[.36,2.14,.24],[.32,.1,.27]],[2.46,[.09,2.6,0],[.4,.14,.34],0,1],
          [1.06,[.16,1.3,-.3],[.23,.08,.2],1],[1.4,[-.32,1.7,-.16],[.22,.075,.19],1],[1.76,[.26,1.98,-.2],[.2,.07,.17],1],[2.16,[-.24,2.36,.12],[.22,.075,.19],1],[2.2,[.02,2.32,-.26],[.19,.07,.16],1],[1.3,[.04,1.5,.36],[.2,.07,.17],1],
          [.98,[.3,1.2,.34],[.2,.07,.17],1],[1.5,[-.14,1.72,.4],[.19,.07,.16],1],[1.86,[-.3,2.06,-.3],[.2,.07,.17],1]];
        (lite?pads.filter((pad,i)=>i<5||i===6||i===8):pads).forEach(([y,c,s,minor,top],i)=>{
          const from=trunkAt(y),turn=top?.4:Math.atan2(c[2]-from[2],c[0]-from[0]),ct=Math.cos(turn),st=Math.sin(turn),tint=tints[i%4],w=swayOf(c[1]),sh=shade(c);
          if(!top)branch([from,[mix(from[0],c[0],.5),mix(from[1],c[1],.3)-.03,mix(from[2],c[2],.5)],[c[0],c[1]-s[1]*.5,c[2]]],minor?.028:.05-i*.004,.013,{sides:minor?4:5,segs:minor?3:4,color:bark,g0:.95,g1:.78});
          // 底下一片深色的衬（云片的阴面），上面叠三层带齿的扁片：一层比一层小、一层比一层亮，齿就是松针
          puff(art.leaves,[c[0],c[1]-s[1]*.3,c[2]],[s[0]*.78,s[1]*.5,s[2]*.78],{level:0,flat:.3,round:.5,seed:i+1,turn,pal,k:.66,tint,shade,sway:w});
          const layer=(h,scale,count,f,k,droop)=>{
            rosette(art.leaves,[c[0]+between(-.03,.03)*scale,c[1]+s[1]*h,c[2]+between(-.03,.03)*scale],unit([between(-.07,.07),1,between(-.07,.07)]),s[0]*scale,{along:[ct,0,st],stretch:[1,s[2]/s[0]],count:lite?Math.round(count*.7):count,inner:.76,droop,rise:.1,jitter:.34,turn:between(0,6),seed:art.details.leafSprays+1,blend:0,sway:w,flutter:.3,
              hub:tone(pal,f,k*.86*sh,tint),mid:tone(pal,f,k*.7*sh,tint),tip:tone(pal,Math.min(1,f+.22),k*1.04*sh,tint)});art.details.leafSprays++;
          };
          if(minor){layer(0,1,16,.4,.92,.2);layer(1.25,.56,10,.82,1.02,.16);}
          else{layer(0,1,top?26:24,.34,.88,.2);layer(1.05,.7,17,.6,.96,.18);layer(2.2,.4,11,.88,1.04,.16);}
          snowCap(art.snow,[c[0],c[1]+s[1]*.5,c[2]],[s[0]*.8,s[1],s[2]*.8],turn,{seed:i+1,top:1.0,reach:.8,edge:.1,seg:minor?6:8});
          art.details.leafClumps++;
        });
      }else if(kind==='banyanTree'){
        // 青冠榕：粗短的主干分三股大枝托起一顶宽宽的圆冠，冠由十来团叶挤成、每团铺满六叶一簇的小叶；几条气根从枝上垂到地面。
        art.leafColor=0x418a48;
        const bark=rgb(0xa48e6c),aerial=rgb(0xb5a37e),pal={light:[1.32,1.24,.78],dark:[.42,.6,.62]},shade=p=>mix(.7,1.08,ease(1.45,2.55,p[1]))*mix(.86,1,ease(.15,.75,Math.hypot(p[0],p[2])));
        branch([[0,0,0],[.05,.4,.02],[-.02,.78,0],[0,.98,0]],.2,.14,{sides:lite?7:9,color:bark,flare:.36,knot:.07,ridge:.12,g0:1.05,g1:.86,seed:5});
        footing(lite?4:6,.28,.1,bark);
        const pads=[];
        for(let m=0;m<3;m++){
          const a=.5+m*TAU/3+between(-.15,.15),dx=Math.cos(a),dz=Math.sin(a),mid=[dx*.3,1.38,dz*.3],end=[dx*.54,1.7,dz*.54];
          const arm=branch([[0,.9,0],mid,end],.11,.045,{sides:6,color:bark,knot:.06,seed:m,g0:.95,g1:.8});
          for(const turn of [-.7,.75]){const b=a+turn,ex=Math.cos(b),ez=Math.sin(b);branch([mid,[mid[0]+ex*.18,mid[1]+.26,mid[2]+ez*.18],[ex*between(.5,.62),between(1.82,1.94),ez*between(.5,.62)]],.05,.018,{sides:4,segs:3,color:bark,g0:.88,g1:.76});}
          // 气根：从大枝垂到地面，细而略弯
          for(const t of lite?[.8]:[.5,.9]){const q=arm.at(t),wob=between(-.03,.03);branch([q,[q[0]*1.03+wob,q[1]*.55,q[2]*1.03-wob],[q[0]*1.06,.02,q[2]*1.06]],.017,.012,{sides:3,segs:3,color:aerial,ridge:0,band:0,g0:.92,g1:1.04});}
        }
        for(let n=0;n<7;n++){const a=n*TAU/7+between(-.12,.12),r=between(.58,.63),s=between(.33,.36);pads.push({c:[Math.cos(a)*r,between(1.74,1.86),Math.sin(a)*r],s:[s,s*.72,s*.94],turn:a});}
        for(let n=0;n<4;n++){const a=n*TAU/4+.5+between(-.2,.2),r=between(.26,.32),s=between(.34,.37);pads.push({c:[Math.cos(a)*r,between(2.06,2.16),Math.sin(a)*r],s:[s,s*.72,s*.94],turn:a});}
        pads.push({c:[.03,2.34,-.02],s:[.36,.25,.34],turn:.6});
        pads.forEach((pad,i)=>{
          const w=swayOf(pad.c[1]),tint=tints[i%4];
          puff(art.leaves,pad.c,[pad.s[0]*.84,pad.s[1]*.84,pad.s[2]*.84],{level:lite||i>=7?0:1,round:.6,seed:i+1,turn:pad.turn,pal,k:.72,tint,shade,sway:w});
          art.details.leafSprays+=shell(art.leaves,pad,{shape:'petal',width:.86,count:lite?8:13,from:0,to:1.95,size:.13,leaves:6,inner:.6,droop:.3,rise:.12,up:.45,blend:.55,others:pads,pal,tint,shade,seed:i+1,phase:i*1.7,hubTone:.76,midTone:.92,tipTone:1.08,sway:w,flutter:.3});
          if(pad.c[1]>2||i%2===0)snowCap(art.snow,[pad.c[0],pad.c[1]+pad.s[1]*.1,pad.c[2]],[pad.s[0]*.86,pad.s[1],pad.s[2]*.86],pad.turn,{seed:i+1,top:1.02,reach:.8,edge:.42});
          art.details.leafClumps++;
        });
      }else if(kind==='weepingWillow'){
        // 垂丝柳：细长的主干略略歪着，到高处分出一圈长枝短枝，先往上往外、再像伞骨一样弯下来；枝上披着成串的细叶，柳丝一挂挂垂到离地不远。整棵树没有“叶团”，全是一串串叶。
        art.leafColor=0x8fbb58;art.extraColor=0x9bc55e;
        const bark=[.3,.27,.17],twig=[1.12,.66,1.25],pal={light:[1.16,1.15,.84],dark:[.62,.78,.6]};   // twig：嫩枝画在“叶”那份几何里（不接影子，免得被自己的叶子遮黑），颜色是相对叶色的乘数，出来是黄褐色
        const shoot=(points,r0,r1,opts)=>{art.details.branches++;return limb(art.leaves,points,r0,r1,opts);};
        const trunk=branch([[0,0,0],[.12,.55,.03],[.07,1.1,-.02],[-.06,1.6,0],[-.04,1.98,.02]],.12,.065,{sides:lite?6:8,color:bark,flare:.34,knot:.06,g0:1.06,g1:.84,seed:7});
        footing(4,.19,.07,bark);
        const top=trunk.at(1),hangs=[],arches=[],crown=[top[0]+.02,2.56,top[2]-.01];
        branch([top,[top[0]+.03,2.3,top[2]],crown],.06,.02,{sides:5,segs:3,color:bark,g0:.84,g1:.74});
        puff(art.leaves,[top[0],2.44,top[2]],[.25,.11,.25],{level:lite?0:1,round:.7,seed:3,pal,k:.68,sway:.2});art.details.leafClumps++;
        const arms=lite?5:6,lifted=(curve,from)=>t=>{const q=curve.at(Math.min(1,from+(1-from)*t));return[q[0],q[1]+.035-Math.max(0,t-1)*.5,q[2]];};
        for(let m=0;m<arms;m++){
          const a=m*TAU/arms+between(-.18,.18),dx=Math.cos(a),dz=Math.sin(a),from=trunk.at(.86+(m%3)*.06),reach=between(.7,.78);
          const arm=shoot([from,[from[0]+dx*.16,2.3+(m%2)*.08,from[2]+dz*.16],[dx*.5,2.54,dz*.5],[dx*reach,2.32,dz*reach]],.04,.009,{sides:lite?4:5,segs:6,color:twig,g0:.62,g1:1.05,band:0,ridge:0});
          arches.push({path:lifted(arm,.18),a,leaves:11,snow:m%2?null:[dx*.46,2.55,dz*.46]});
          for(const t of [.55,.76,.92,1])hangs.push({p:arm.at(t),a:a+between(-.12,.12),long:t});
          for(const side of [-1,1]){const c=a+side*between(.17,.24),r=between(.56,.7);hangs.push({p:[Math.cos(c)*r,between(2.36,2.46),Math.sin(c)*r],a:c,long:.9});}
          const b=a+TAU/arms/2+between(-.1,.1),ex=Math.cos(b),ez=Math.sin(b),far=between(.5,.6);
          const spur=shoot([[crown[0],2.4,crown[2]],[ex*.2,2.57,ez*.2],[ex*.36,2.53,ez*.36],[ex*far,2.38,ez*far]],.02,.007,{sides:3,segs:4,color:twig,g0:.7,g1:1.05,band:0,ridge:0});
          arches.push({path:lifted(spur,.12),a:b,leaves:9});
          for(const t of [.72,1])hangs.push({p:spur.at(t),a:b+between(-.12,.12),long:.75});
        }
        // 冠顶：从梢头往四周披下来的几挂短叶
        for(let n=0;n<(lite?7:14);n++){const a=n*TAU/14+.4,dx=Math.cos(a),dz=Math.sin(a),far=n%2?.4:.26;arches.push({path:t=>[crown[0]+dx*(.02+far*t),crown[1]+.05+.1*Math.sin(t*Math.PI)-.22*t*t,crown[2]+dz*(.02+far*t)],a,leaves:n%2?8:6,wide:1.3});}
        arches.forEach((arch,i)=>{
          strand(art.leaves,arch.path,[Math.cos(arch.a),0,Math.sin(arch.a)],{leaves:arch.leaves,width:.085*(arch.wide||1),spread:.75,droop:.35,reach:2.3,from:.72,to:1,pal,tint:tints[i%4],seed:i+1,swayFrom:.25,sway:.5});art.details.leafSprays++;
          if(arch.snow)snowCap(art.snow,arch.snow,[.17,.04,.1],arch.a,{seed:i+1,top:1,reach:.9,edge:.1,seg:6});
        });
        snowCap(art.snow,[crown[0],crown[1]+.01,crown[2]],[.22,.07,.22],0,{seed:9,top:1,reach:.9,edge:.15,seg:8});
        for(let n=0;n<5;n++){const a=n*TAU/5+.3,r=between(.14,.26);hangs.push({p:[Math.cos(a)*r,between(2.3,2.42),Math.sin(a)*r],a,long:.7});}
        hangs.forEach((hang,i)=>{
          if(lite&&i%2)return;
          const end=between(.32,.62)+(1-hang.long)*.5,len=hang.p[1]-.04-end,out=between(.06,.14),dir=[Math.cos(hang.a),0,Math.sin(hang.a)],p=hang.p;
          strand(art.extra,t=>{const swing=Math.sin(Math.min(1,t)*Math.PI*.62)*out-t*t*out*.35;return[p[0]+dir[0]*swing,p[1]-.03-len*t,p[2]+dir[2]*swing];},dir,{leaves:Math.max(6,Math.round(len/.17)),width:.062,spread:.7,pal,tint:tints[i%4],seed:i+1,sway:1.1});
          art.details.strands++;
        });
      }else{
        // 绯桃花树：矮矮的主干早早分成三股，枝桠曲折着往外往上伸，梢头从花团里探出来；花一朵朵（五瓣）铺在一团团花云上，大小相间、有疏有密；树下落着花瓣。
        // 两份材料：花（浅粉）一份、花底下的花云（深一点的绯色）一份。顶点色只管明暗、不带色相，这样夏天转绿、秋天转橙时颜色都干净
        art.leafColor=0xf7c3ce;art.leafStyle='blossom';art.extraColor=0xe08fa8;art.extraStyle='blossom';
        const bark=[.2,.125,.1],pal={light:[1.1,1.1,1.1],dark:[.74,.7,.72]},shade=p=>mix(.84,1.06,ease(1.3,2.8,p[1])),pads=[];
        branch([[0,0,0],[.07,.3,.02],[-.03,.6,.05],[-.02,.84,.03]],.17,.115,{sides:lite?7:8,color:bark,flare:.34,knot:.08,g0:1.15,g1:.92,seed:3});
        footing(5,.25,.09,bark);
        const pad=(c,r,turn=0)=>pads.push({c,s:[r,r*.58,r*.9],turn});
        [[.3,1,.86],[2.42,.95,.74],[4.4,.98,.8]].forEach(([a,reach,up],m)=>{
          const dx=Math.cos(a),dz=Math.sin(a),knee=[dx*.36,1.2,dz*.36],mid=[dx*.66+dz*.1,1.42,dz*.66-dx*.1],end=[dx*reach,1.3+up*.6,dz*reach];
          branch([[-.02,.78,.03],knee,mid,end],.095,.026,{sides:6,color:bark,knot:.08,seed:m+4,g1:.82});
          branch([end,[end[0]+dx*.16,end[1]+.2,end[2]+dz*.16],[end[0]+dx*.3,end[1]+.26,end[2]+dz*.3]],.02,.008,{sides:3,segs:2,color:bark,g0:.8,g1:.8});   // 探出花团的梢头
          pad([end[0],end[1]+.1,end[2]],between(.38,.43),a);pad([mid[0]+dx*.1,mid[1]+.3,mid[2]+dz*.1],.29,a+.4);
          for(const [turn,len,rise] of [[-.9,.6,.5],[.85,.56,.72]]){
            const b=a+turn,ex=Math.cos(b),ez=Math.sin(b),tip=[knee[0]+ex*len,1.2+rise,knee[2]+ez*len];
            branch([knee,[knee[0]+ex*len*.5,1.2+rise*.4,knee[2]+ez*len*.5],tip],.046,.014,{sides:5,segs:4,color:bark,g1:.82});
            pad([tip[0],tip[1]+.1,tip[2]],between(.32,.38),b);
          }
        });
        branch([[-.02,.8,.03],[.05,1.4,.02],[-.04,1.95,0],[.02,2.32,.02]],.075,.018,{sides:5,color:bark,g1:.8});
        pad([.02,2.48,.02],.4,.3);pad([.34,2.24,-.3],.3,1);pad([-.36,2.2,.3],.31,2);pad([-.26,2.52,-.22],.24,3);
        pads.forEach((p,i)=>{
          const w=swayOf(p.c[1]),tint=[[1,1,1],[1.03,1.02,1.02],[.98,.94,.96],[1.02,1,.99]][i%4];
          puff(art.extra,p.c,[p.s[0]*.84,p.s[1]*.84,p.s[2]*.84],{level:lite||p.s[0]<.36?0:1,round:.6,seed:i+1,turn:p.turn,pal,k:.92,tint,shade,sway:w});
          const count=shell(art.leaves,p,{shape:'petal',count:Math.round((lite?26:44)*p.s[0]),from:0,to:2,size:.118,leaves:5,inner:.76,width:.98,droop:.08,rise:.26,up:.3,blend:.55,others:pads,pal,tint,shade,seed:i+1,phase:i*1.7,hubTone:.78,hubTint:[tint[0],tint[1]*.84,tint[2]*.9],midTone:1,tipTone:1.12,sway:w,flutter:.3});
          art.details.leafSprays+=count;art.details.flowers+=count;
          snowCap(art.snow,[p.c[0],p.c[1]+p.s[1]*.1,p.c[2]],[p.s[0]*.86,p.s[1],p.s[2]*.86],p.turn,{seed:i+1,top:1.02,reach:.8,edge:.42,seg:p.s[0]<.3?6:8});
          art.details.leafClumps++;
        });
        if(!lite)for(let n=0;n<26;n++){const a=between(0,TAU),r=mix(.3,1.4,Math.sqrt(R()));petal(art.leaves,Math.cos(a)*r,Math.sin(a)*r*.94,between(.032,.048),between(0,TAU),n%3?[.96,.94,.95]:[1.04,1.02,1.02]);}   // 落花和枝上的花同一份材料
      }
      // 这一棵的朝向：左右对调、转四分之一圈的倍数
      const qc=[1,0,-1,0][quarter],qs=[0,1,0,-1][quarter];
      for(const batch of [art.bark,art.leaves,art.extra,art.ground,art.snow]){
        for(const list of [batch.pos,batch.nor])for(let i=0;i<list.length;i+=3){const x=list[i]*mirror,z=list[i+2];list[i]=x*qc-z*qs;list[i+2]=x*qs+z*qc;}
        if(mirror<0)for(let i=0;i<batch.idx.length;i+=3){const swap=batch.idx[i+1];batch.idx[i+1]=batch.idx[i+2];batch.idx[i+2]=swap;}
      }
      return art;
    }
    const kit={Batch,rng,hash,puff,rosette,shell,limb,strand,tuft,petal,snowCap,sway,wind,tree,shrub};   // wind：摆动用的时钟（自测时看它走不走）
    kits.set(T,kit);return kit;
  }
  global.SpiritTreeKit={get:treeKit};
  global.createSpiritHomesteadModel=function({THREE:T,material,mergeDetails,id,sceneryLOD,scenerySeed}){
    const winter=global.SpiritWinterDecorArt?.model?.({THREE:T,material,mergeDetails,id});if(winter)return winter;   // 阶段 380：冬日限定的小景（winter-decor-models.js）
    const definition=global.SpiritHomestead?.getScenery(id)||global.SpiritHomestead?.getResidence(id);
    if(!T||!definition||typeof material!=='function')return null;
    const residential=!!global.SpiritHomestead.getResidence(id);
    const modelId=definition.speciesId||id;
    const footprint=residential?global.SpiritHomestead.residenceFootprint:definition.footprint;
    const root=new T.Group(),g=new T.Group();root.add(g);
    root.name='spirit-homestead-'+id;root.userData.homesteadId=id;root.userData.landmarkName=definition.name;
    root.userData.homesteadKind=residential?'residence':'scenery';
    if(definition.repeatable){root.userData.speciesId=modelId;root.userData.copyIndex=definition.copyIndex;}
    const snowGroups=[],foliage=[],glows=[],lamps=[],ownedMaterials=[];
    const snowMaterial=material(0xf0f3e9,{roughness:.94,flatShading:false});
    const snowCapGeometry=new T.SphereGeometry(1,10,5);
    const scenery=['near','mid','far'].includes(sceneryLOD),simplified=scenery&&sceneryLOD!=='near',distant=sceneryLOD==='far';
    let seed=scenery&&Number.isFinite(scenerySeed)?scenerySeed>>>0:Array.from(id).reduce((sum,c)=>sum*31+c.charCodeAt(0),17)>>>0;
    const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
    const rand=(a,b)=>a+random()*(b-a);
    function mesh(geometry,mat,parent,x=0,y=0,z=0){
      const item=new T.Mesh(geometry,mat);item.position.set(x,y,z);item.castShadow=true;item.receiveShadow=true;parent.add(item);return item;
    }
    function box(w,h,d,color,parent,x=0,y=0,z=0){return mesh(new T.BoxGeometry(w,h,d),material(color),parent,x,y,z);}
    function cylinder(rt,rb,h,color,parent,x=0,y=0,z=0,seg=8){return mesh(new T.CylinderGeometry(rt,rb,h,seg),material(color),parent,x,y,z);}
    function stone(parent,x,y,z,sx,sy,sz,color){const o=mesh(new T.IcosahedronGeometry(1,0),material(color||0xc5c8b2),parent,x,y,z);o.scale.set(sx,sy,sz);o.rotation.set(rand(-.2,.2),rand(0,6),rand(-.2,.2));return o;}
    function branch(parent,from,to,radius,color){const a=new T.Vector3(...from),b=new T.Vector3(...to),dir=b.clone().sub(a);const o=cylinder(radius*.72,radius,dir.length(),color||0x6a7860,parent);o.position.copy(a.add(b).multiplyScalar(.5));o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize());return o;}
    function detailCurve(parent,points,radius,color,segments=6,sides=4){return mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),segments,radius,sides,false),material(color,{flatShading:false,roughness:.72}),parent);}
    function roundRectShape(w,h,r){const s=new T.Shape(),x=-w/2,y=-h/2;s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.quadraticCurveTo(x+w,y,x+w,y+r);s.lineTo(x+w,y+h-r);s.quadraticCurveTo(x+w,y+h,x+w-r,y+h);s.lineTo(x+r,y+h);s.quadraticCurveTo(x,y+h,x,y+h-r);s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);return s;}
    function roundedSlab(w,d,h,color,parent,x=0,y=0,z=0,r=.1){const geo=new T.ExtrudeGeometry(roundRectShape(w,d,r),{depth:h,bevelEnabled:false,curveSegments:3});geo.rotateX(-Math.PI/2);return mesh(geo,material(color),parent,x,y,z);}
    function weatherSnow(parent){const group=new T.Group();group.userData.homesteadSnow=true;group.visible=false;parent.add(group);snowGroups.push(group);return group;}
    function foliageMaterial(color,options={},seasonStyle='blossom'){const mat=material(color,{flatShading:false,...options}).clone();ownedMaterials.push(mat);foliage.push({material:mat,base:new T.Color(color),seasonStyle});return mat;}
    function registerGlow(item,parent,point){const mat=item.material.clone();ownedMaterials.push(mat);item.material=mat;glows.push(mat);lamps.push({parent,point});return item;}
    function roof(parent, y, extent, height, color) {
      const positions=[],indices=[],colors=[],base=new T.Color(color),pale=new T.Color(0x91b4a1),dark=new T.Color(0x527b6b),tint=new T.Color();
      const rows=5,cols=6;
      function point(side,t,u,lift=0) {
        const r=extent*(.08+.92*t),along=u*r;
        const high=y+height*(Math.pow(1-t,1.8)+.17*Math.pow(t,5)+.13*Math.pow(t,4)*u*u)+lift;
        return side===0?[along,high,r]:side===1?[r,high,-along]:side===2?[-along,high,-r]:[-r,high,along];
      }
      for(let side=0;side<4;side++) {
        const start=positions.length/3;
        for(let row=0;row<=rows;row++)for(let col=0;col<=cols;col++) {
          const t=row/rows,u=col/cols*2-1;positions.push(...point(side,t,u));
          tint.copy(base).lerp(col%2?pale:dark,.14).multiplyScalar(.90+.13*t);colors.push(tint.r,tint.g,tint.b);
        }
        for(let row=0;row<rows;row++)for(let col=0;col<cols;col++) {
          const a=start+row*(cols+1)+col,b=a+cols+1;indices.push(a,b,a+1,a+1,b,b+1);
        }
        // Raised tile channels follow the curved surface from crown to eave.
        for(let col=1;col<cols;col++) {
          const u=col/cols*2-1,points=[];
          for(let row=0;row<=rows;row++)points.push(point(side,row/rows,u,.018));
          detailCurve(parent,points,.018*extent,0x97b7a3,5,3);
        }
        // Scalloped drip-edge and broad corner ridges make both storeys legible.
        const edge=[];for(let col=0;col<=cols;col++)edge.push(point(side,1,col/cols*2-1,-.012));
        detailCurve(parent,edge,.040,0x456e60,6,4);
        const ridge=[];for(let row=0;row<=rows;row++)ridge.push(point(side,row/rows,-1,.035));
        detailCurve(parent,ridge,.040,0xc9b77d,6,4);
        const end=point(side,1,-1,.035),lifted=[end[0]*1.055,end[1]+.17*height,end[2]*1.055];
        detailCurve(parent,[point(side,.80,-1,.035),end,lifted],.035,0xc9b77d,3,4);
      }
      const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setIndex(indices);geo.computeVertexNormals();
      return mesh(geo,material(0xffffff,{vertexColors:true,flatShading:false,side:T.DoubleSide,roughness:.62}),parent);
    }

    function pavilionModel(pavilion){
    roundedSlab(3.0, 2.75, 0.18, 0xd0cfb5, pavilion, 0, 0, 0, 0.16);
    roundedSlab(2.7, 2.45, 0.13, 0xebe2c7, pavilion, 0, 0.18, 0, 0.10);
    for(const x of [-1.05,1.05])for(const z of [-.9,.9]) {
      cylinder(.095,.12,1.82,0xe5e3cd,pavilion,x,1.25,z,12);
      cylinder(.16,.19,.10,0xabbba5,pavilion,x,.40,z,12);
      cylinder(.135,.16,.075,0xe9e6cf,pavilion,x,.49,z,12);
      cylinder(.14,.11,.13,0xd2d7bb,pavilion,x,2.12,z,12);
      box(.34,.08,.20,0xb0c2a9,pavilion,x,2.19,z);
      box(.20,.08,.42,0xb0c2a9,pavilion,x,2.27,z);
      for(const side of [-1,1]){
        const bracket=box(.20,.075,.10,0x8fa994,pavilion,x+side*.16,2.23,z);bracket.rotation.z=side*.26;
      }
    }
    for (const z of [-0.96, 0.96]) box(2.35, 0.14, 0.14, 0xaeb897, pavilion, 0, 2.16, z);
    for (const x of [-1.1, 1.1]) box(0.14, 0.14, 2.08, 0xaeb897, pavilion, x, 2.16, 0);
    for(const side of [-1,1]) {
      box(.07,.065,1.80,0xc1cbb0,pavilion,side*1.03,.99,0);
      box(.07,.045,1.80,0xb0bea1,pavilion,side*1.03,.66,0);
      for(const z of [-.6,-.2,.2,.6])box(.055,.40,.055,0xd9dcc5,pavilion,side*1.03,.79,z);
    }
    box(2.08,.075,.09,0xc1cbb0,pavilion,0,.99,-.88);
    box(2.08,.05,.07,0xb0bea1,pavilion,0,.66,-.88);
    for(const x of [-.75,-.25,.25,.75])box(.055,.40,.055,0xd9dcc5,pavilion,x,.79,-.88);
    const pavilionRoofs=[roof(pavilion,2.12,1.66,1.23,0x6c9480),roof(pavilion,2.77,.82,.74,0x7ca18b)];
    const roofSnow=weatherSnow(pavilion);
    for(const roofMesh of pavilionRoofs){const cap=mesh(roofMesh.geometry.clone(),snowMaterial,roofSnow,0,.035,0);cap.castShadow=false;}
    cylinder(.065,.13,.22,0xc4bb84,pavilion,0,3.65,0,12);
    mesh(new T.SphereGeometry(.09,10,6),material(0xead599,{flatShading:false,roughness:.4}),pavilion,0,3.80,0);
    for(const x of [-1.15,1.15]) {
      branch(pavilion,[x,2.15,0.95],[x,1.82,0.95],0.012,0x857d60);
      const l=mesh(new T.SphereGeometry(0.13,10,6),material(0xf5cf87,{flatShading:false,emissive:0xd58f33,emissiveIntensity:0.12}),pavilion,x,1.72,0.95);
      l.scale.y=1.2; registerGlow(l,pavilion,new T.Vector3(x,1.72,.95));
      cylinder(.065,.095,.045,0x9a9069,pavilion,x,1.89,.95,8);
      cylinder(.095,.065,.045,0x9a9069,pavilion,x,1.55,.95,8);
      detailCurve(pavilion,[[x,1.53,.95],[x-.015,1.44,.95],[x+.025,1.35,.95]],.016,0xd1ad6e,3,4);
    }
    roundedSlab(1.0,0.43,0.1,0xd1cfb8,pavilion,0,-0.02,1.6,0.08);
    roundedSlab(1.1,0.43,0.08,0xc6c9b2,pavilion,0,-0.08,1.98,0.08);
    cylinder(0.32,0.27,0.16,0xc5c7ac,pavilion,0,0.67,0,8);
    cylinder(0.09,0.13,0.33,0xa9b49c,pavilion,0,0.44,0,7);
    cylinder(.075,.065,.10,0xe7e3c8,pavilion,.09,.79,.02,10);
    cylinder(.045,.04,.055,0xe7e3c8,pavilion,-.15,.76,.07,10);
    }
    // Small garden trees use real forked trunks and separate, irregular leaf
    // sprays. Shared leaf geometry is baked into one foliage batch per tree;
    // each owned copy still has its own root, transforms and seasonal material.
    function greenTreeModel(kind){
      const pine=kind==='verdantPine',willow=kind==='weepingWillow';
      const bark=pine?0x77694d:willow?0x7c8060:0x8a7b58;
      const leaf=foliageMaterial(pine?0x416f51:willow?0x81a94c:0x578544,{vertexColors:true},pine?'evergreen':'green');
      const snow=weatherSnow(g),treeDetails={branches:0,leafSprays:0,pendants:0};
      root.userData.treeDetails=treeDetails;
      function limb(from,to,radius,end=.58,color=bark,sides=5){
        const a=new T.Vector3(...from),b=new T.Vector3(...to),delta=b.clone().sub(a);
        const item=scenery?mesh(new T.CylinderGeometry(radius*end,radius,delta.length(),simplified?3:sides,1,true),material(color),g):cylinder(radius*end,radius,delta.length(),color,g,0,0,0,sides);
        item.position.copy(a.add(b).multiplyScalar(.5));item.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());treeDetails.branches++;
      }
      const positions=[],colors=[],indices=[],segments=7;
      if(simplified){
        // A flattened spray retains the same crown placements as the owned tree.
        // Only the hidden interior rings are removed for a distant forest.
        const sides=distant?4:6;
        for(let n=0;n<sides;n++){
          const a=n*Math.PI*2/sides,r=1+.08*Math.sin(n*2.4);
          positions.push(Math.cos(a)*r,.02+.05*Math.sin(n*1.7),Math.sin(a)*r);colors.push(.96,.99,.91);
        }
        positions.push(0,-.79,0,.025,.88,-.03);colors.push(.83,.87,.80,1.06,1.10,1.00);
        for(let n=0;n<sides;n++){const next=(n+1)%sides;indices.push(sides,n,next,sides+1,next,n);}
      }else{
      for(let ring=0;ring<3;ring++)for(let n=0;n<segments;n++){
        const angle=n*Math.PI*2/segments,irregular=1+.11*Math.sin(n*2.4+ring*.7),r=[.60,1,.57][ring]*irregular;
        positions.push(Math.cos(angle)*r,[-.54,.02,.56][ring]+.06*Math.sin(n*1.7),Math.sin(angle)*r);
        const light=[.65,.91,1.17][ring]+.055*Math.cos(angle);
        colors.push(light*.98,light,light*.90);
      }
      positions.push(0,-.79,0,.025,.88,-.03);colors.push(.57,.60,.53,1.2,1.24,1.09);
      for(let ring=0;ring<2;ring++)for(let n=0;n<segments;n++){
        const a=ring*segments+n,b=ring*segments+(n+1)%segments,c=a+segments,d=b+segments;indices.push(a,c,b,b,c,d);
      }
      for(let n=0;n<segments;n++){const next=(n+1)%segments;if(scenery)indices.push(21,n,next,22,14+next,14+n);else indices.push(21,next,n,22,14+n,14+next);}
      }
      const sprayGeometry=new T.BufferGeometry();sprayGeometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));sprayGeometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));sprayGeometry.setIndex(indices);sprayGeometry.computeVertexNormals();
      function spray(x,y,z,sx,sy,sz,cap=false){
        if(scenery){sy*=pine?1.30:willow?1.25:1.55;y-=pine?.045:willow?.06:.17;}
        const item=mesh(sprayGeometry,leaf,g,x,y,z);item.scale.set(sx,sy,sz);item.rotation.y=rand(-.5,.5);item.rotation.z=rand(-.12,.12);treeDetails.leafSprays++;
        if(cap&&!scenery){const cover=mesh(sprayGeometry,snowMaterial,snow,x,y+sy*.64,z);cover.scale.set(sx*.72,.055,sz*.72);cover.rotation.y=item.rotation.y;cover.castShadow=false;}
      }
      // Buttress roots end in grass and a few small stones, without a pot or a
      // hard circular base. Every piece stays inside the catalogue footprint.
      if(!scenery){
      for(let n=0;n<5;n++){
        const a=n*Math.PI*2/5+.3,r=rand(.24,.36);
        limb([0,.19,0],[Math.cos(a)*r,.025,Math.sin(a)*r],pine?.05:.068,.26,bark,5);
      }
      for(const [x,z,s]of[[-.32,.25,.12],[.30,.13,.10],[-.16,-.31,.085]])stone(g,x,.025,z,s,.07,s*.75,0xb0b395);
      const grassPositions=[],grassColors=[];
      for(let n=0;n<6;n++){
        const angle=n*2.4,r=.30+(n%2)*.09,x=Math.cos(angle)*r,z=Math.sin(angle)*r;
        for(let blade=0;blade<3;blade++){
          const a=angle+blade*2.1,w=.025,h=.12+blade*.035,dx=Math.cos(a),dz=Math.sin(a);
          grassPositions.push(x-dz*w,.01,z+dx*w,x+dz*w,.01,z-dx*w,x+dx*.075,h,z+dz*.075);
          grassColors.push(.66,.77,.52,.66,.77,.52,1,1,.79);
        }
      }
      const grassGeometry=new T.BufferGeometry();grassGeometry.setAttribute('position',new T.Float32BufferAttribute(grassPositions,3));grassGeometry.setAttribute('color',new T.Float32BufferAttribute(grassColors,3));grassGeometry.computeVertexNormals();
      mesh(grassGeometry,material(0x7e9859,{vertexColors:true,side:T.DoubleSide}),g);
      }
      if(pine){
        const spine=[[0,0,0],[.035,.72,.015],[-.045,1.42,0],[.035,2.10,-.025],[-.02,2.70,.015],[.025,3.10,0]];
        if(distant){for(const [a,b]of[[0,2],[2,4],[4,5]])limb(spine[a],spine[b],.11-a*.015,.56,bark,3);}
        else for(let n=1;n<spine.length;n++)limb(spine[n-1],spine[n],.112-n*.015,.74,bark,6);
        for(let tier=0;tier<4;tier++)for(let n=0;n<(distant?2:3);n++){
          const a=n*Math.PI*2/(distant?2:3)+tier*.83,r=.42-tier*.075,y=1.21+tier*.47;
          const x=Math.cos(a)*r,z=Math.sin(a)*r;
          if(distant)limb([spine[tier+1][0],y-.16,0],[x,y+.08,z],.044-tier*.006,.3);
          else{limb([spine[tier+1][0],y-.16,0],[x*.62,y-.06,z*.62],.044-tier*.006);limb([x*.62,y-.06,z*.62],[x,y+.08,z],.025-tier*.004);}
          const fullness=distant?1.28:1;
          spray(x,y+.13,z,(.29-tier*.029)*fullness,.16-tier*.009,(.235-tier*.018)*fullness,(tier+n)%2===0);
          if(tier<2&&!distant)spray(x*.61,y+.25,z*.61,.18,.11,.17);
        }
        spray(.025,3.06,0,.19,.23,.18,true);
        if(!scenery)limb([.055,.13,.025],[.06,.63,.02],.018,.36,0xaa916a,4);
      }else if(!willow){
        limb([0,0,0],[-.035,.76,.035],.145,.80,bark,7);
        limb([-.035,.65,.035],[-.18,1.46,.04],.104,.68,bark,6);
        limb([-.015,.74,.025],[.18,1.57,-.055],.096,.60,bark,6);
        limb([-.18,1.38,.04],[-.09,2.16,-.12],.068,.46);
        limb([.18,1.48,-.055],[.25,2.22,.11],.057,.42);
        for(let n=0;n<(distant?5:7);n++){
          const a=n*Math.PI*2/(distant?5:7)+.24,r=.43+(n%2)*.035,x=Math.cos(a)*r,z=Math.sin(a)*r,y=1.95+(n%3)*.16;
          if(distant)limb([n%2?.16:-.13,1.31+(n%2)*.15,0],[x,y+.18,z],.047,.28);
          else{limb([n%2?.16:-.13,1.31+(n%2)*.15,0],[x*.72,y-.12,z*.72],.047,.51);limb([x*.72,y-.12,z*.72],[x,y+.18,z],.025,.36);}
          spray(x,y+.20,z,distant?.39:.31,distant?.31:.27,distant?.35:.27,n%2===0);
          if(!distant)spray(x*.56,y+.43,z*.56,.29,.24,.27,n%3===0);
        }
        spray(-.08,2.63,.035,.34,.30,.32,true);spray(.23,2.48,-.12,.27,.25,.26);
        if(!distant)for(const [x,z]of[[-.27,.08],[.24,.14]])limb([x,1.82,z],[x*.88,.67,z*.94],.012,.35,0x9a8964,4);
      }else{
        const spine=[[0,0,0],[-.055,.65,.02],[.015,1.30,.015],[.11,1.91,-.02],[.035,2.48,0]];
        for(let n=1;n<spine.length;n++)limb(spine[n-1],spine[n],.11-n*.016,.7,bark,6);
        for(let n=0;n<(distant?5:7);n++){
          const a=n*Math.PI*2/(distant?5:7),r=.36+(n%2)*.055,x=Math.cos(a)*r,z=Math.sin(a)*r,y=2.40+(n%3)*.11;
          if(distant)limb([.05,1.72+(n%2)*.22,0],[x,y,z],.036,.25);
          else{limb([.05,1.72+(n%2)*.22,0],[x*.72,y-.14,z*.72],.036,.50);limb([x*.72,y-.14,z*.72],[x,y,z],.018,.37);}
          spray(x,y,z,distant?.30:.25,.22,distant?.28:.235,n%2===0);
        }
        spray(.035,2.81,0,.28,.24,.25,true);
        const leaves=[],leafColors=[];
        const pendantCount=distant?5:simplified?8:14,leafCount=distant?3:simplified?4:8;
        for(let n=0;n<pendantCount;n++){
          const a=n*Math.PI*2/pendantCount+.12,r=.42+(n%3)*.045,y=2.47+(n%3)*.10;
          const curve=new T.CatmullRomCurve3([new T.Vector3(Math.cos(a)*r*.72,y,Math.sin(a)*r*.72),new T.Vector3(Math.cos(a)*(r+.07),y-.27,Math.sin(a)*(r+.07)),new T.Vector3(Math.cos(a)*(r+.055),y-.66,Math.sin(a)*(r+.055)),new T.Vector3(Math.cos(a)*(r-.015),y-1.03-(n%2)*.16,Math.sin(a)*(r-.015))]);
          mesh(new T.TubeGeometry(curve,distant?1:simplified?2:4,.008,3,false),material(0x7d8b54),g);treeDetails.pendants++;
          for(let j=1;j<=leafCount;j++){
            const p=curve.getPoint(j/(leafCount+1)),side=j%2?1:-1,w=distant?.055:simplified?.043:.036,dx=Math.cos(a+.75),dz=Math.sin(a+.75),lean=.046*side;
            const top=[p.x,p.y+.045,p.z],left=[p.x-dx*w+dx*lean,p.y-.025,p.z-dz*w+dz*lean],tip=[p.x+dx*lean,p.y-.16,p.z+dz*lean],right=[p.x+dx*w+dx*lean,p.y-.025,p.z+dz*w+dz*lean];
            leaves.push(...top,...left,...tip,...top,...tip,...right);
            for(const light of [.85,1.05,1.21,.85,1.21,1.05])leafColors.push(light*.98,light,light*.88);
          }
        }
        const pendantGeometry=new T.BufferGeometry();pendantGeometry.setAttribute('position',new T.Float32BufferAttribute(leaves,3));pendantGeometry.setAttribute('color',new T.Float32BufferAttribute(leafColors,3));pendantGeometry.computeVertexNormals();leaf.side=T.DoubleSide;mesh(pendantGeometry,leaf,g);
      }
    }
    // ---------- 阶段 379b：洞天里置办的四种树 ----------
    // 造型都在上面画具的 tree(kind) 里（同一份代码也给场景自带的松树用），这里只把几份几何配上材料：干一份；叶（花树是花和落花）一份（季节色、雪、夜色仍由 setEnvironment 管，
    // 材料和以前同一套，另装上很轻的摆动）；柳丝或花云一份；树脚的石和草一份；雪一份（只在冬天显示）。
    // 冠幅可以比占地略大一点（TREE_OVERHANG），像真树一样探出去；占地（摆放规则）不变。宗门山景的远近树林不走这里（sceneryLOD）。
    function refinedTree(kind){
      // 每棵树自己的种子：按目录编号算（同一种树的第 2、3…棵编号只差末尾一位，这里逐字符做 32 位整数散列，保证各不相同）
      let treeSeed=2166136261;for(const ch of id)treeSeed=Math.imul(treeSeed^ch.charCodeAt(0),16777619);
      const K=treeKit(T),art=K.tree(kind,{seed:(treeSeed>>>0)||1});
      root.userData.treeDetails=art.details;
      mesh(art.bark.geometry(),material(0xffffff,{vertexColors:true,flatShading:false,roughness:.86}),g);
      const leafMaterial=K.sway(foliageMaterial(art.leafColor,{vertexColors:true,roughness:.8},art.leafStyle));leafMaterial.shadowSide=T.DoubleSide;   // 叶簇是单面的小片，影子要两面都算
      mesh(art.leaves.geometry(),leafMaterial,g).receiveShadow=false;   // 叶子不接影子：层次靠顶点色和受光，颜色清爽，也和软件渲染那一路一致
      if(art.extra.count){
        const extraMaterial=foliageMaterial(art.extraColor||art.leafColor,{vertexColors:true,roughness:.82},art.extraStyle),item=mesh(art.extra.geometry(),K.sway(extraMaterial,kind==='weepingWillow'?1.5:1),g);
        item.receiveShadow=false;   // 柳丝会动，不接自己那份不动的影子；花云和叶子一样不接影子
      }
      if(art.ground.count)mesh(art.ground.geometry(),material(0xffffff,{vertexColors:true,flatShading:false,roughness:.95}),g).castShadow=false;
      if(art.snow.count)mesh(art.snow.geometry(),snowMaterial,weatherSnow(g)).castShadow=false;
    }
    function pondModel(pond){
    const basin=mesh(new T.CylinderGeometry(1.30,1.36,.13,32),material(0xa5b4a0,{flatShading:false}),pond,0,0,0);basin.scale.z=1.35;
    const basinLip=mesh(new T.TorusGeometry(1.24,.085,6,32),material(0xdbdec7,{flatShading:false,roughness:.65}),pond,0,.09,0);basinLip.rotation.x=-Math.PI/2;basinLip.scale.y=1.35;
    const basinInset=mesh(new T.TorusGeometry(1.16,.023,4,36),material(0x8ba997,{flatShading:false}),pond,0,.095,0);basinInset.rotation.x=-Math.PI/2;basinInset.scale.y=1.35;
    const waterMat=material(0x70b4a7,{flatShading:false,roughness:.24,metalness:.05,transparent:true,opacity:.86});
    const water=mesh(new T.CircleGeometry(1.16,40),waterMat,pond,0,.075,0);water.rotation.x=-Math.PI/2;water.scale.y=1.35;
    for(let i=0;i<10;i++){const a=i*Math.PI*2/10;stone(pond,Math.cos(a)*1.38,.025,Math.sin(a)*1.78,rand(.13,.23),rand(.07,.12),rand(.12,.21),i%3?0xb5c0a7:0xcbd1b8);}
    function lotusPad(x,z,r,turn) {
      const g=new T.Group();g.position.set(x,.104,z);g.rotation.y=turn;pond.add(g);
      const shape=new T.Shape();shape.moveTo(0,0);shape.lineTo(Math.cos(.22)*r,Math.sin(.22)*r);shape.absarc(0,0,r,.22,Math.PI*2-.22,false);shape.lineTo(0,0);
      const pad=mesh(new T.ShapeGeometry(shape,18),material(0x5b9981,{flatShading:false,side:T.DoubleSide}),g);pad.rotation.x=-Math.PI/2;
      for(let n=0;n<6;n++) {
        const a=.55+n*.98;detailCurve(g,[[0,.009,0],[Math.cos(a)*r*.42,.013,-Math.sin(a)*r*.42],[Math.cos(a)*r*.9,.010,-Math.sin(a)*r*.9]],.005,0x9bbca0,2,3);
      }
    }
    lotusPad(-.55,-.52,.31,.50);lotusPad(.64,.30,.29,2.1);lotusPad(-.29,.91,.34,-.7);
    // Cup-shaped petals have real bend, pointed tips and soft exported normals.
    for(const [lx,lz,lr] of [[-.26,-.46,.31],[.43,-.02,.25],[-.25,.59,.28]]) {
      const lotus=new T.Group();lotus.position.set(lx,.12,lz);pond.add(lotus);
      for(let layer=0;layer<3;layer++)for(let n=0;n<7-layer*2;n++) {
        const count=7-layer*2,length=lr*(1-layer*.21),positions=[],indices=[],colors=[],pale=new T.Color(0xfff0de),pink=new T.Color(0xe8b5b1),color=new T.Color();
        for(let row=0;row<=3;row++)for(let col=0;col<=4;col++) {
          const t=row/3,u=col/4*2-1,w=Math.sin(Math.PI*t)*length*.44;
          positions.push(u*w,length*(.06+.52*t*t+u*u*.16)+layer*.035,t*length);
          color.copy(pale).lerp(pink,Math.pow(t,1.7)*.7+Math.abs(u)*.13);colors.push(color.r,color.g,color.b);
        }
        for(let row=0;row<3;row++)for(let col=0;col<4;col++){const a=row*5+col,b=a+5;indices.push(a,a+1,b,a+1,b+1,b);}
        const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setIndex(indices);geo.computeVertexNormals();
        const p=mesh(geo,material(0xffffff,{flatShading:false,vertexColors:true,side:T.DoubleSide,roughness:.65}),lotus);p.rotation.y=n*Math.PI*2/count+layer*.35;
      }
      const center=mesh(new T.SphereGeometry(lr*.18,8,5),material(0xebcf83,{flatShading:false}),lotus,0,.13,0);center.scale.y=.5;
    }
    const rippleMaterial=material(0xe5f4df,{transparent:true,opacity:.56,side:T.DoubleSide,depthWrite:false});
    for(const radius of [.52,.92]){const ripple=mesh(new T.RingGeometry(radius,radius+.016,36),rippleMaterial,pond,0,.095,0);ripple.rotation.x=-Math.PI/2;ripple.scale.y=1.25;ripple.castShadow=false;}

    }
    function moonArchModel(moonGate){
    roundedSlab(3.45,1.05,.13,0xd7dcc7,moonGate,0,0,0,.13);
    roundedSlab(3.10,.85,.13,0xf1edda,moonGate,0,.13,0,.10);
    const arch=mesh(new T.TorusGeometry(1.20,.16,8,36),material(0xe9ead3,{flatShading:false,roughness:.62}),moonGate,0,1.38,0);
    const archInlay=mesh(new T.TorusGeometry(1.20,.018,3,48),material(0xc4af74,{flatShading:false}),moonGate,0,1.38,.158);
    mesh(new T.TorusGeometry(1.09,.027,4,40),material(0xd1dbc3,{flatShading:false,roughness:.6}),moonGate,0,1.38,.09);
    for(let i=0;i<10;i++) {
      const a=Math.PI*.08+i*Math.PI*.084,x=Math.cos(a)*1.20,y=1.38+Math.sin(a)*1.20;
      const mark=box(.018,.078,.014,0xb0c2a6,moonGate,x,y,.165);mark.rotation.z=a-Math.PI/2;
    }
    for(const x of [-1.12,1.12]){
      roundedSlab(.61,.72,.12,0xb7c7af,moonGate,x,.23,0,.08);
      roundedSlab(.49,.59,.18,0xd9dfc7,moonGate,x,.35,0,.07);
      cylinder(.17,.21,.10,0xeeead4,moonGate,x,.57,0,12);
      detailCurve(moonGate,[[x-.18,.38,.31],[x-.10,.46,.31],[x,.40,.31],[x+.09,.46,.31],[x+.18,.38,.31]],.014,0x9eb59d,6,3);
    }
    // An open circular crown keeps the moon gate legible from this elevated view.
    cylinder(.075,.10,.19,0xc5b77d,moonGate,0,2.75,0,6);
    const gateSeal=mesh(new T.OctahedronGeometry(.16,0),material(0xdbbd70,{emissive:0xcab566,emissiveIntensity:.15}),moonGate,0,2.50,.18);gateSeal.scale.set(1,.78,.35);
    }

    // A tiled saddle roof, with a shallow concave pitch and lifted end tiles.
    // Unlike the pavilion's four-sided tiers this keeps homes long and domestic.
    function saddleRoof(parent,{x=0,y=1.6,z=0,width=3,depth=1.9,height=.56,turn=0,tile=0x6d927c,edge=0x4f735f,trim=0xd3c28d}){
      const group=new T.Group();group.position.set(x,0,z);group.rotation.y=turn;parent.add(group);
      const positions=[],colors=[],indices=[],rows=5,cols=10,base=new T.Color(tile),shade=new T.Color(edge),tint=new T.Color();
      function point(side,t,u,lift=0){return[u*width/2,y+height*Math.pow(1-t,1.7)+height*.16*Math.pow(t,5)+.08*u*u*t+lift,side*t*depth/2];}
      for(const side of [-1,1]){
        const start=positions.length/3;
        for(let row=0;row<=rows;row++)for(let col=0;col<=cols;col++){
          const t=row/rows,u=col/cols*2-1;positions.push(...point(side,t,u));
          tint.copy(base).lerp(shade,col%2?.10:.25).multiplyScalar(.96+.05*t);colors.push(tint.r,tint.g,tint.b);
        }
        for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){const a=start+row*(cols+1)+col,b=a+cols+1;indices.push(a,a+1,b,a+1,b+1,b);}
        for(let col=0;col<=cols;col++){
          const p=[];for(let row=0;row<=rows;row++)p.push(point(side,row/rows,col/cols*2-1,.012));
          detailCurve(group,p,.014,col===0||col===cols?trim:tile,5,3);
        }
        detailCurve(group,[point(side,1,-1),point(side,1,-.5),point(side,1,0),point(side,1,.5),point(side,1,1)],.035,edge,6,4);
        for(const u of [-1,1])detailCurve(group,[point(side,.72,u,.02),point(side,1,u,.03),[u*(width/2+.06),y+height*.16+.22,side*(depth/2+.07)]],.029,trim,4,4);
      }
      detailCurve(group,[[-width/2-.08,y+height+.10,0],[-width/2,y+height+.03,0],[0,y+height+.02,0],[width/2,y+height+.03,0],[width/2+.08,y+height+.10,0]],.045,trim,8,4);
      const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));geometry.setIndex(indices);geometry.computeVertexNormals();
      mesh(geometry,material(0xffffff,{vertexColors:true,flatShading:false,side:T.DoubleSide,roughness:.66}),group);
      const snow=weatherSnow(group);const cap=mesh(geometry.clone(),snowMaterial,snow,0,.026,0);cap.castShadow=false;
      return group;
    }
    function lattice(parent,x,y,z,width,height,wood=0x6d8466,glass=0xdfcd9c,round=false){
      if(round){
        const pane=mesh(new T.CircleGeometry(width/2-.035,24),material(glass,{roughness:.56,side:T.DoubleSide}),parent,x,y,z);pane.castShadow=false;
        mesh(new T.TorusGeometry(width/2,.04,5,28),material(wood),parent,x,y,z+.012);
        for(const direction of [-1,1])detailCurve(parent,[[x-direction*width*.32,y+width*.32,z+.02],[x,y,z+.035],[x+direction*width*.32,y-width*.32,z+.02]],.017,wood,2,4);
        box(.026,width*.85,.025,wood,parent,x,y,z+.028);
      }else{
        box(width,height,.045,glass,parent,x,y,z);
        for(const sx of [-1,1])box(.042,height+.09,.055,wood,parent,x+sx*width/2,y,z+.035);
        for(const sy of [-1,1])box(width+.09,.042,.055,wood,parent,x,y+sy*height/2,z+.035);
        for(let i=1;i<4;i++)box(.022,height,.028,wood,parent,x-width/2+i*width/4,y,z+.04);
        for(const yy of [-.21,.21])box(width,.024,.029,wood,parent,x,y+height*yy,z+.041);
      }
    }
    function houseRoom(parent,{x=0,z=0,width=2.4,depth=1.3,base=.28,height=1.15,wall=0xe0d5ad,wood=0x798767,door=true}){
      const group=new T.Group();group.position.set(x,0,z);parent.add(group);
      box(width,height,depth,wall,group,0,base+height/2,0);
      for(const xx of [-width/2,width/2])for(const zz of [-depth/2,depth/2])box(.085,height+.09,.085,wood,group,xx,base+height/2,zz);
      for(const zz of [-depth/2,depth/2])for(const yy of [base+.08,base+height-.04])box(width+.12,.075,.07,wood,group,0,yy,zz+.012);
      if(door){
        box(.46,height*.78,.055,wood,group,0,base+height*.39,depth/2+.035);
        box(.37,height*.7,.027,0x4e6658,group,0,base+height*.39,depth/2+.07);
        for(const xx of [-.15,.15])box(.024,height*.67,.018,0xc6b784,group,xx,base+height*.39,depth/2+.09);
        mesh(new T.SphereGeometry(.027,6,4),material(0xdcc17f),group,.11,base+.46,depth/2+.10);
        for(const xx of [-width*.32,width*.32])lattice(group,xx,base+height*.6,depth/2+.039,width*.22,height*.53,wood);
      }
      return group;
    }
    function rail(parent,from,to,y,color=0xb7c4a7,height=.37){
      const [x1,z1]=from,[x2,z2]=to,d=Math.hypot(x2-x1,z2-z1),count=Math.max(2,Math.ceil(d/.36));
      for(const yy of [y+.08,y+height])branch(parent,[x1,yy,z1],[x2,yy,z2],.025,color);
      for(let i=0;i<=count;i++){const t=i/count;cylinder(.026,.035,height+.06,color,parent,x1+(x2-x1)*t,y+height/2,z1+(z2-z1)*t,6);}
    }
    function hangingLantern(parent,x,y,z,size=.11){
      branch(parent,[x,y+.26,z],[x,y+.12,z],.009,0x968362);
      const grand=modelId==='moonResidence'||modelId==='starResidence';
      const item=mesh(new T.SphereGeometry(size,grand?8:10,grand?5:6),material(0xf5d292,{roughness:.75,emissive:0xd99443,emissiveIntensity:.12}),parent,x,y,z);item.scale.set(.85,1.18,.85);
      registerGlow(item,parent,new T.Vector3(x,y,z));
      for(const yy of [y-size*1.15,y+size*1.15])cylinder(size*.6,size*.6,.025,0x9b875f,parent,x,yy,z,8);
      detailCurve(parent,[[x,y-size*1.2,z],[x-.008,y-size*1.55,z],[x+.018,y-size*1.9,z]],.009,0xc8a261,3,3);
    }
    function bambooCluster(parent,x,z,scale=.8){
      const plant=new T.Group();plant.position.set(x,0,z);plant.scale.setScalar(scale);parent.add(plant);
      cylinder(.18,.14,.22,0xa7ab86,plant,0,.15,0,10);
      for(let i=0;i<3;i++){
        const xx=(i-1)*.09,hh=.83+i*.11;cylinder(.022,.03,hh,0x8d9f66,plant,xx,.25+hh/2,0,6);
        for(const y of [.48,.72,.95])cylinder(.032,.032,.023,0xc5be86,plant,xx,y,0,6);
        for(let leaf=0;leaf<3;leaf++){
          const side=leaf%2?1:-1,tip=[xx+side*(.17+leaf*.025),.64+leaf*.15,(i-1)*.08];
          branch(plant,[xx,tip[1]-.06,0],tip,.009,0x82955e);
          const blade=mesh(new T.SphereGeometry(1,6,4),material(leaf%2?0x849b64:0xa1b078),plant,tip[0],tip[1],tip[2]);blade.scale.set(.15,.035,.048);blade.rotation.z=side*.44;
        }
      }
    }
    function bambooResidence(){
      roundedSlab(3.65,2.86,.14,0xc8c5a3,g,0,0,0,.14);
      roundedSlab(3.38,2.57,.14,0xdcd5af,g,0,.14,0,.10);
      houseRoom(g,{z:-.43,width:2.65,depth:1.27,base:.28,height:1.08,wall:0xd9c99d,wood:0x8b8e62});
      for(let i=0;i<14;i++)box(.11,.055,.70,0xb6a579,g,-1.42+i*.22,.325,.90);
      for(const x of [-1.43,-.65,.65,1.43]){
        cylinder(.045,.055,1.22,0x8e9866,g,x,.91,.98,7);
        for(const y of [.55,.92,1.30])cylinder(.058,.058,.022,0xd5c48a,g,x,y,.98,7);
      }
      branch(g,[-1.47,1.49,.98],[1.47,1.49,.98],.048,0xc2b783);
      saddleRoof(g,{z:-.15,y:1.37,width:3.28,depth:2.32,height:.53,tile:0x7d956b,edge:0x607652,trim:0xd2c38a});
      for(const x of [-1.43,1.43])rail(g,[x,.35],[x,1.17],.31,0x9aa774,.35);
      roundedSlab(1.03,.34,.10,0xc9c2a0,g,0,.17,1.36,.05);
      roundedSlab(1.18,.27,.09,0xb9bc99,g,0,.07,1.58,.04);
      bambooCluster(g,-1.46,-.91,.84);bambooCluster(g,1.47,-.87,.68);
      hangingLantern(g,-1.06,1.10,.87,.105);hangingLantern(g,1.06,1.10,.87,.105);
      cylinder(.23,.18,.08,0xc1b48b,g,-.94,.57,.76,10);cylinder(.035,.06,.22,0x8c8e68,g,-.94,.43,.76,7);
      cylinder(.05,.044,.06,0xede2bf,g,-.97,.64,.77,8);
    }
    function mapleCourtyard(){
      roundedSlab(3.80,3.36,.15,0xc9bca4,g,0,0,0,.13);roundedSlab(3.55,3.10,.10,0xe1d1b1,g,0,.15,0,.10);
      const red=0x995f47,wall=0xe3d1ae;
      houseRoom(g,{z:-.95,width:2.65,depth:1.01,base:.25,height:1.13,wall,wood:red});
      saddleRoof(g,{z:-.95,y:1.41,width:3.15,depth:1.47,height:.50,tile:0xb48260,edge:0x8f624d,trim:0xd7b57a});
      for(const side of [-1,1]){
        const wing=new T.Group();wing.position.set(side*1.29,0,.36);wing.rotation.y=-side*Math.PI/2;g.add(wing);
        houseRoom(wing,{width:1.84,depth:.79,base:.25,height:.99,wall:0xdbc49f,wood:red});
        saddleRoof(wing,{y:1.29,width:2.10,depth:1.12,height:.40,tile:0xa97b59,edge:0x8d5c47,trim:0xd8b57a});
        for(let step=0;step<4;step++)box(.13,.07,.41,0xcba983,g,side*.76,.28,-.36+step*.43);
      }
      for(const x of [-1.25,1.25]){box(.81,.36,.13,0xd8c5a4,g,x,.43,1.46);box(.88,.065,.20,0x9f7052,g,x,.64,1.46);}
      for(let i=0;i<4;i++)roundedSlab(.49,.38,.025,0xb8ba9c,g,0,.26,1.29-i*.46,.07);
      roundedSlab(.90,.35,.10,0xc8b89b,g,0,.08,1.65,.04);
      cylinder(.25,.19,.28,0xb69675,g,-.48,.40,.36,10);branch(g,[-.48,.53,.36],[-.46,1.08,.36],.034,0x7e7051);
      for(const [x,y,z,r]of[[-.59,1.04,.34,.24],[-.28,1.10,.30,.27],[-.46,1.23,.39,.26]]){
        const crown=mesh(new T.IcosahedronGeometry(r,1),material(0xc88b59),g,x,y,z);crown.scale.y=.64;
      }
      hangingLantern(g,-.62,1.05,-.32,.095);hangingLantern(g,.62,1.05,-.32,.095);
      box(.42,.18,.045,0x785741,g,0,1.23,-.40);for(const x of [-.10,0,.10])box(.027,.08,.012,0xe8d49a,g,x,1.23,-.37);
    }
    // The two grand residences have their own hip roofs, so their taller rooms
    // retain real pitch and deep eaves without altering the smaller homes.
    function grandRoof(parent,{x=0,z=0,y,width,depth,height,tile,edge,gold}){
      const group=new T.Group();group.position.set(x,0,z);parent.add(group);
      const positions=[],colors=[],indices=[],base=new T.Color(tile),shade=new T.Color(edge),tone=new T.Color(),rows=3;
      function point(side,t,u,lift=0){
        const xx=width*(.24+.26*t),zz=depth*.5*t,yy=y+height*Math.pow(1-t,1.7)+height*.15*Math.pow(t,5)+.075*u*u*t+lift;
        return side===0?[u*xx,yy,zz]:side===1?[-u*xx,yy,-zz]:side===2?[xx,yy,-u*zz]:[-xx,yy,u*zz];
      }
      for(let side=0;side<4;side++){
        const cols=side<2?6:4,start=positions.length/3;
        for(let row=0;row<=rows;row++)for(let col=0;col<=cols;col++){
          const t=row/rows,u=col/cols*2-1;positions.push(...point(side,t,u));
          tone.copy(base).lerp(shade,col%2?.13:.25).multiplyScalar(.94+.10*t);colors.push(tone.r,tone.g,tone.b);
        }
        for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
          const a=start+row*(cols+1)+col,b=a+cols+1;
          indices.push(a,b,b+1);if(side<2||row>0)indices.push(a,b+1,a+1);
        }
        for(const u of side<2?[-.66,0,.66]:[-.5,.5]){
          const channel=[];for(let row=0;row<=rows;row++)channel.push(point(side,row/rows,u,.018));
          detailCurve(group,channel,.014,tile,3,3);
        }
        const rim=[];for(let i=0;i<=4;i++)rim.push(point(side,1,i/2-1,.006));
        detailCurve(group,rim,.028,gold,4,3);
        const ridge=[];for(let row=0;row<=rows;row++)ridge.push(point(side,row/rows,-1,.027));
        detailCurve(group,ridge,.026,gold,3,3);
        const end=point(side,1,-1,.027);detailCurve(group,[point(side,.82,-1,.027),end,[end[0]*1.025,end[1]+.11,end[2]*1.025]],.023,gold,3,3);
      }
      detailCurve(group,[[-width*.25,y+height+.04,0],[0,y+height+.045,0],[width*.25,y+height+.04,0]],.036,gold,4,4);
      const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));geometry.setIndex(indices);geometry.computeVertexNormals();
      mesh(geometry,material(0xffffff,{vertexColors:true,flatShading:false,side:T.DoubleSide,roughness:.66}),group);
      const snow=weatherSnow(group);const cap=mesh(geometry.clone(),snowMaterial,snow,0,.026,0);cap.castShadow=false;
      return group;
    }
    function ovalFoundation(parent,width,depth,y,height,color){
      const slab=cylinder(1,1,height,color,parent,0,y+height/2,0,32);slab.scale.set(width/2,1,depth/2);return slab;
    }
    function grandSlab(w,d,h,color,parent,x=0,y=0,z=0,r=.1){
      const shape=roundRectShape(w,d,r),source=new T.ExtrudeGeometry(shape,{depth:h,bevelEnabled:false,curveSegments:3});source.rotateX(-Math.PI/2);
      const positions=[],p=source.attributes.position,n=source.attributes.normal;
      // Keep the original sides, replacing both cap fans with short cells so
      // an upper balcony's underside cannot sort across the lower tiled roof.
      for(let i=0;i<p.count;i+=3)if(Math.abs(n.getY(i))<.9||Math.abs(n.getY(i+1))<.9||Math.abs(n.getY(i+2))<.9)for(let j=0;j<3;j++)positions.push(p.getX(i+j),p.getY(i+j),p.getZ(i+j));
      const outline=shape.getPoints(3).map(point=>[point.x,point.y]);
      const last=outline[outline.length-1];if(Math.hypot(outline[0][0]-last[0],outline[0][1]-last[1])<1e-8)outline.pop();
      const area=outline.reduce((sum,a,i)=>{const b=outline[(i+1)%outline.length];return sum+a[0]*b[1]-a[1]*b[0];},0);if(area<0)outline.reverse();
      function clip(points,a,b){
        const result=[],distance=p=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
        for(let i=0;i<points.length;i++){
          const start=points[i],end=points[(i+1)%points.length],ds=distance(start),de=distance(end),inside=ds>=-1e-8,next=de>=-1e-8;
          if(inside)result.push(start);if(inside!==next){const t=ds/(ds-de);result.push([start[0]+(end[0]-start[0])*t,start[1]+(end[1]-start[1])*t]);}
        }
        return result;
      }
      const columns=Math.ceil(w/.40),rows=Math.ceil(d/.40);
      for(let row=0;row<rows;row++)for(let col=0;col<columns;col++){
        const x0=-w/2+w*col/columns,x1=-w/2+w*(col+1)/columns,z0=-d/2+d*row/rows,z1=-d/2+d*(row+1)/rows;
        let polygon=[[x0,z0],[x1,z0],[x1,z1],[x0,z1]];
        for(let edge=0;edge<outline.length&&polygon.length;edge++)polygon=clip(polygon,outline[edge],outline[(edge+1)%outline.length]);
        for(let i=1;i<polygon.length-1;i++){const a=polygon[0],b=polygon[i+1],c=polygon[i];positions.push(a[0],h,a[1],b[0],h,b[1],c[0],h,c[1],a[0],0,a[1],c[0],0,c[1],b[0],0,b[1]);}
      }
      source.dispose();const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));geometry.computeVertexNormals();
      return mesh(geometry,material(color),parent,x,y,z);
    }
    function jadeColumn(parent,x,z,base,height,jade,gold){
      cylinder(.056,.074,height,jade,parent,x,base+height/2,z,8);
      cylinder(.09,.10,.09,jade,parent,x,base+.045,z,8);
      box(.18,.07,.16,gold,parent,x,base+height-.025,z);
      box(.26,.055,.12,jade,parent,x,base+height+.035,z);
    }
    function lotusAccent(parent,x,z){
      const pad=mesh(new T.CircleGeometry(.17,12),material(0x6d9c83,{side:T.DoubleSide}),parent,x,.255,z);pad.rotation.x=-Math.PI/2;
      for(let i=0;i<5;i++){
        const a=i*Math.PI*2/5,petal=mesh(new T.OctahedronGeometry(.065,0),material(0xedd5c4),parent,x+Math.cos(a)*.035,.285,z+Math.sin(a)*.035);
        petal.scale.set(.75,.48,1.35);petal.rotation.y=a;
      }
      const ripple=mesh(new T.RingGeometry(.24,.252,24),material(0xc5dfcc,{side:T.DoubleSide}),parent,x,.253,z);ripple.rotation.x=-Math.PI/2;
    }
    function grandRoom(parent,{x=0,z=0,width,depth,base,height,wall,wood,front='door',windowWidth=.55,windowHeight=.41,glass=0xe6d8ac,side='both'}){
      const group=new T.Group();group.position.set(x,0,z);parent.add(group);
      function face(w,turn,xx,zz,openings){
        const shape=new T.Shape();shape.moveTo(-w/2,0);shape.lineTo(w/2,0);shape.lineTo(w/2,height);shape.lineTo(-w/2,height);shape.closePath();
        for(const opening of openings){
          const hole=new T.Path(),cx=opening.x||0,cy=opening.y;
          if(opening.round)hole.absarc(cx,cy,opening.width/2,0,Math.PI*2,true);
          else {const hw=opening.width/2,hh=opening.height/2;hole.moveTo(cx-hw,cy-hh);hole.lineTo(cx-hw,cy+hh);hole.lineTo(cx+hw,cy+hh);hole.lineTo(cx+hw,cy-hh);hole.closePath();}
          shape.holes.push(hole);
        }
        const facade=new T.Group();facade.position.set(xx,base,zz);facade.rotation.y=turn;group.add(facade);
        mesh(new T.ShapeGeometry(shape,12),material(wall,{side:T.DoubleSide}),facade);
        return facade;
      }
      const doorHeight=height*.78;
      const frontOpenings=front==='door'?[{x:0,y:doorHeight/2+.009,width:.46,height:doorHeight-.018},...[-1,1].map(sign=>({x:sign*width*.32,y:height*.60,width:width*.22,height:height*.53}))]:[{x:0,y:height*.52,width:windowWidth,height:windowHeight,round:front==='moon'}];
      const facade=face(width,0,0,depth/2+.002,frontOpenings);
      if(front==='door'){
        box(.46,doorHeight,.048,wood,facade,0,doorHeight/2,.012);box(.37,doorHeight-.055,.025,0x4e6658,facade,0,doorHeight/2,.045);
        for(const xx of [-.15,.15])box(.024,doorHeight-.075,.018,0xc6b784,facade,xx,doorHeight/2,.061);
        mesh(new T.SphereGeometry(.027,6,4),material(0xdcc17f),facade,.11,doorHeight*.52,.078);
        for(const opening of frontOpenings.slice(1))lattice(facade,opening.x,opening.y,.015,opening.width,opening.height,wood,glass);
      }else lattice(facade,0,height*.52,.015,windowWidth,windowHeight,front==='moon'?0xd2bd83:wood,glass,front==='moon');
      for(const sign of [-1,1]){
        const opening={x:0,y:height*.55,width:Math.min(.43,depth*.42),height:Math.min(.53,height*.52)},hasWindow=side==='both'||side===(sign<0?'left':'right');
        const sideFace=face(depth,sign*Math.PI/2,sign*width/2,0,hasWindow?[opening]:[]);
        if(hasWindow)lattice(sideFace,0,opening.y,.015,opening.width,opening.height,wood,glass);
      }
      face(width,Math.PI,0,-depth/2,[]);
      // The stone balcony supplies the floor and the hip roof closes the room;
      // redundant flat lids would intersect the visible roof in Canvas sorting.
      for(const xx of [-width/2,width/2])for(const zz of [-depth/2,depth/2])box(.075,height+.04,.075,wood,group,xx,base+height/2,zz);
      for(const zz of [-depth/2,depth/2])for(const yy of [base+.065,base+height-.04])box(width+.10,.065,.065,wood,group,0,yy,zz+.012);
      return group;
    }
    function moonResidence(){
      const jade=0xdce5d4,stoneColor=0xa8c0b4,wood=0x577f78,gold=0xd2bd83,tile=0x5e958e,edge=0x315f60;
      root.userData.residenceDetails={storeys:2,wingPavilions:2,waterGarden:true,observatory:false,lanterns:6};
      // An open basin and annular rim leave no white solid disc under the pool.
      // This also keeps the actual Canvas triangles continuously jade-green.
      const basin=mesh(new T.CylinderGeometry(1,1,.17,32,1,true),material(stoneColor),g,0,.085,0);basin.scale.set(2.14,1,1.94);
      const poolBottom=mesh(new T.CircleGeometry(1,32),material(0x78b9b0,{side:T.DoubleSide}),g,0,.165,0);poolBottom.rotation.x=-Math.PI/2;poolBottom.scale.set(2.12,1.92,1);
      for(const radius of [1,.95]){const wall=mesh(new T.CylinderGeometry(radius,radius,.07,32,1,true),material(jade,{side:T.DoubleSide}),g,0,.205,0);wall.scale.set(2.075,1,1.875);}
      const rim=mesh(new T.RingGeometry(.95,1,32),material(jade,{side:T.DoubleSide}),g,0,.24,0);rim.rotation.x=-Math.PI/2;rim.scale.set(2.075,1.875,1);
      const water=mesh(new T.CircleGeometry(1,32),material(0x78b9b0,{roughness:.22,metalness:.06,transparent:true,opacity:.92,side:T.DoubleSide}),g,0,.245,0);water.rotation.x=-Math.PI/2;water.scale.set(1.985,1.785,1);water.castShadow=false;
      for(const x of [-.95,.95])for(const z of [-1.17,.31])cylinder(.075,.11,.39,stoneColor,g,x,.44,z,8);
      roundedSlab(2.40,1.96,.13,stoneColor,g,0,.51,-.46,.15);grandSlab(2.28,1.84,.06,jade,g,0,.64,-.46,.12);
      grandRoom(g,{z:-.65,width:1.95,depth:1.38,base:.70,height:1.11,wall:0xe7e7d2,wood});
      grandRoof(g,{z:-.65,y:1.77,width:2.60,depth:1.95,height:.37,tile,edge,gold});
      grandSlab(1.89,1.56,.085,jade,g,0,2.17,-.60,.10);
      grandRoom(g,{z:-.65,width:1.42,depth:1.12,base:2.255,height:.80,wall:0xe7e7d2,wood,front:'moon',windowWidth:.68,windowHeight:.68,glass:0x61978d});
      grandRoof(g,{z:-.65,y:3.015,width:2.04,depth:1.68,height:.70,tile:0x74a69a,edge,gold});
      cylinder(.052,.09,.16,gold,g,0,3.82,-.65,8);mesh(new T.OctahedronGeometry(.105,0),material(gold),g,0,3.96,-.65);
      for(const side of [-1,1]){
        rail(g,[side*.90,-.85],[side*.90,.14],2.255,jade,.28);rail(g,[side*.23,.15],[side*.90,.15],2.255,jade,.28);
        const x=side*1.53;
        for(const zz of [-.18,.78])cylinder(.065,.10,.35,stoneColor,g,x,.43,zz,8);
        roundedSlab(.91,1.36,.13,stoneColor,g,x,.55,.30,.13);roundedSlab(.85,1.29,.055,jade,g,x,.68,.30,.10);
        for(const xx of [x-.31,x+.31])for(const zz of [-.17,.77])jadeColumn(g,xx,zz,.735,.86,jade,gold);
        box(.75,.075,.08,wood,g,x,1.58,.77);box(.75,.075,.08,wood,g,x,1.58,-.17);
        grandRoof(g,{x,z:.30,y:1.59,width:1.07,depth:1.46,height:.47,tile,edge,gold});
        rail(g,[x+side*.34,-.14],[x+side*.34,.76],.74,jade,.29);rail(g,[x-.31,.78],[x+.31,.78],.74,jade,.29);
        roundedSlab(.48,.48,.08,jade,g,side*1.22,.65,.26,.06);
        rail(g,[side*1.02,-.03],[side*1.65,-.03],.735,jade,.25);
        rail(g,[side*.44,.45],[side*1.03,.45],.705,jade,.28);
        hangingLantern(g,x,1.29,.73,.09);
      }
      // A gently descending bridge exposes the water between its small piers.
      const bridgeTop=t=>.70-.34*t+.045*Math.sin(t*Math.PI);
      for(let i=0;i<9;i++){const t=i/8;box(.82,.055,.16,jade,g,0,bridgeTop(t),.53+1.12*t);}
      for(const side of [-1,1]){
        const upper=[],lower=[];
        for(let i=0;i<6;i++){
          const t=i/5,z=.55+t*1.08,y=bridgeTop(t);cylinder(.022,.03,.28,jade,g,side*.42,y+.14,z,6);
          upper.push([side*.42,y+.29,z]);lower.push([side*.42,y+.09,z]);
        }
        detailCurve(g,upper,.022,jade,5,3);detailCurve(g,lower,.017,jade,5,3);
      }
      roundedSlab(1.03,.29,.10,stoneColor,g,0,.24,1.70,.06);
      for(const[x,z]of[[-1.22,1.21],[1.22,1.24],[1.36,-1.10]])lotusAccent(g,x,z);
      for(const side of [-1,1]){hangingLantern(g,side*.80,1.48,.29,.105);hangingLantern(g,side*.58,2.71,.03,.085);}
    }
    function starResidence(){
      const blue=0x456d9b,deep=0x293f67,wood=0x51647c,gold=0xd6b56f,jade=0xe5e6d7,stoneColor=0xa8b9bc;
      root.userData.residenceDetails={storeys:3,wingPavilions:1,waterGarden:false,observatory:true,lanterns:6};
      ovalFoundation(g,4.28,3.88,0,.20,stoneColor);ovalFoundation(g,4.03,3.61,.20,.15,jade);
      roundedSlab(3.80,2.86,.17,stoneColor,g,0,.35,-.20,.78);grandSlab(3.67,2.75,.05,jade,g,0,.52,-.20,.74);
      grandRoom(g,{z:-.52,width:1.82,depth:1.40,base:.57,height:1.02,wall:0xeee9d7,wood,glass:0xe9d59d});
      for(const side of [-1,1])jadeColumn(g,side*.96,.39,.57,.98,jade,gold);
      grandRoof(g,{z:-.52,y:1.55,width:2.25,depth:1.96,height:.37,tile:blue,edge:deep,gold});
      grandSlab(1.91,1.65,.085,jade,g,0,1.94,-.48,.11);
      grandRoom(g,{z:-.52,width:1.48,depth:1.16,base:2.025,height:.66,wall:0xeee9d7,wood,glass:0xe9d59d});
      for(const side of [-1,1])rail(g,[side*.89,-.85],[side*.89,.30],2.03,jade,.27);
      rail(g,[-.88,.30],[.88,.30],2.03,jade,.27);
      grandRoof(g,{z:-.52,y:2.645,width:1.99,depth:1.72,height:.36,tile:blue,edge:deep,gold});
      grandSlab(1.50,1.35,.07,jade,g,0,3.03,-.52,.09);
      grandRoom(g,{z:-.52,width:1.12,depth:.88,base:3.10,height:.58,wall:0xeee9d7,wood,front:'window',windowWidth:.55,windowHeight:.41,glass:0x90aaa7});
      grandRoof(g,{z:-.52,y:3.635,width:1.72,depth:1.49,height:.58,tile:0x547eab,edge:deep,gold});
      cylinder(.038,.076,.18,gold,g,0,4.30,-.52,8);
      const crown=mesh(new T.OctahedronGeometry(.11,0),material(gold),g,0,4.43,-.52);crown.scale.set(.85,1.25,.85);
      // A lower side hall balances the tall central pavilion without hiding it.
      roundedSlab(.97,1.36,.07,jade,g,-1.48,.57,.22,.14);
      grandRoom(g,{x:-1.48,z:.22,width:.80,depth:1.16,base:.64,height:.99,wall:0xeee9d7,wood,front:'window',windowWidth:.40,windowHeight:.53,glass:0xe9d59d,side:'left'});
      grandRoof(g,{x:-1.48,z:.22,y:1.60,width:1.10,depth:1.49,height:.46,tile:blue,edge:deep,gold});
      // The other wing carries a real open observation terrace and armillary.
      grandRoom(g,{x:1.48,z:.22,width:.86,depth:1.19,base:.57,height:1.02,wall:0xeee9d7,wood,front:'window',windowWidth:.44,windowHeight:.51,glass:0xe9d59d,side:'right'});
      const deck=cylinder(1,1,.13,jade,g,1.48,1.655,.22,12);deck.scale.set(.61,1,.71);
      const rim=[];
      for(let i=0;i<=12;i++){
        const a=i*Math.PI/6,x=1.48+Math.cos(a)*.55,z=.22+Math.sin(a)*.65;rim.push([x,2.04,z]);
        if(i<12&&i%2===0){cylinder(.025,.034,.32,jade,g,x,1.88,z,6);mesh(new T.OctahedronGeometry(.041,0),material(gold),g,x,2.065,z);}
      }
      detailCurve(g,rim,.026,jade,12,3);
      cylinder(.19,.24,.10,stoneColor,g,1.48,1.77,.22,12);cylinder(.035,.075,.27,gold,g,1.48,1.95,.22,8);
      const instrument=new T.Group();instrument.position.set(1.48,2.28,.22);g.add(instrument);
      for(let i=0;i<3;i++){
        const ring=mesh(new T.TorusGeometry(.34-i*.021,.015,4,28),material(gold,{roughness:.42}),instrument);ring.rotation.set(i===1?Math.PI/2:.47,i===2?Math.PI/2:0,i*.41);
      }
      mesh(new T.OctahedronGeometry(.075,0),material(0xbad2d0,{emissive:0x8aafa8,emissiveIntensity:.15}),instrument);
      for(let i=0;i<5;i++)roundedSlab(1.32+i*.11,.24,.085,i%2?jade:stoneColor,g,0,.46-i*.075,.88+i*.18,.04);
      const seal=new T.Shape();
      for(let i=0;i<16;i++){const a=i*Math.PI/8,r=i%2?.12:.27,x=Math.cos(a)*r,z=Math.sin(a)*r;i?seal.lineTo(x,z):seal.moveTo(x,z);}seal.closePath();
      const emblem=mesh(new T.ShapeGeometry(seal),material(gold,{side:T.DoubleSide}),g,0,.575,.50);emblem.rotation.x=-Math.PI/2;emblem.castShadow=false;
      for(const side of [-1,1]){hangingLantern(g,side*.74,1.29,.38,.105);hangingLantern(g,side*.55,2.36,.22,.085);hangingLantern(g,side*1.48,1.34,.79,.09);}
    }

    // 目录条目 → 模型：按 id（种树按 speciesId）查这张表；宗门山景的远近树林（sceneryLOD）仍用原来的省面做法
    const builders={lotusPond:()=>pondModel(g),moonArch:()=>moonArchModel(g),jadePavilion:()=>pavilionModel(g),blossomTree:()=>refinedTree('blossomTree'),
      verdantPine:()=>scenery?greenTreeModel('verdantPine'):refinedTree('verdantPine'),banyanTree:()=>scenery?greenTreeModel('banyanTree'):refinedTree('banyanTree'),
      weepingWillow:()=>scenery?greenTreeModel('weepingWillow'):refinedTree('weepingWillow'),bambooResidence,mapleCourtyard,moonResidence,starResidence};
    if(!Object.hasOwn(builders,modelId))return null;
    builders[modelId]();

    // Bake local transforms before batching. Snow remains an independent layer;
    // its hidden caps, lamp anchors and petal geometry always belong to the item.
    g.updateMatrixWorld(true);
    const inverse=new T.Matrix4().copy(g.matrixWorld).invert(),copies=[],oldGeometry=new Set();
    for(const lamp of lamps){lamp.point.applyMatrix4(lamp.parent.matrixWorld).applyMatrix4(inverse);lamp.parent=g;}
    g.traverse(item=>{
      if(!item.isMesh)return;
      let inSnow=false;for(let p=item.parent;p&&p!==g;p=p.parent)if(p.userData.homesteadSnow){inSnow=true;break;}
      const matrix=new T.Matrix4().multiplyMatrices(inverse,item.matrixWorld),geometry=item.geometry.clone().applyMatrix4(matrix);
      const copy=new T.Mesh(geometry,item.material);copy.castShadow=item.castShadow;copy.receiveShadow=item.receiveShadow;
      copies.push({copy,inSnow});oldGeometry.add(item.geometry);
    });
    g.clear();oldGeometry.forEach(geometry=>geometry.dispose());snowCapGeometry.dispose();snowGroups.length=0;
    const winterLayer=new T.Group();winterLayer.name='owned-homestead-snow';winterLayer.userData.homesteadSnow=true;winterLayer.visible=false;g.add(winterLayer);snowGroups.push(winterLayer);
    for(const {copy,inSnow}of copies)(inSnow?winterLayer:g).add(copy);
    if(mergeDetails){mergeDetails(winterLayer);mergeDetails(g);}
    const bounds=new T.Box3().setFromObject(g),size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());
    const grandFit=modelId==='moonResidence'?{width:4.30,depth:3.90,height:4.20}:modelId==='starResidence'?{width:4.30,depth:3.90,height:4.62}:null;
    // 阶段 379：洞天里的四种树，树冠可以探出占地两成（像真树）；占地本身和摆放规则不变
    const overhang=!residential&&!scenery&&['blossomTree','verdantPine','banyanTree','weepingWillow'].includes(modelId)?1.2:1;
    const targetWidth=residential?Math.min(footprint.width,3.82):footprint.width*overhang,targetDepth=residential?Math.min(footprint.depth,3.44):footprint.depth*overhang;
    const scale=grandFit?Math.min(1,Math.min(footprint.width,grandFit.width)/size.x,Math.min(footprint.depth,grandFit.depth)/size.z,grandFit.height/size.y):Math.min(1,targetWidth*.985/size.x,targetDepth*.985/size.z,residential?2.92/size.y:Infinity)*(residential?.90:1);
    g.scale.setScalar(scale);g.position.set(-center.x*scale,-bounds.min.y*scale,-center.z*scale);
    root.updateMatrixWorld(true);
    const fitted=new T.Box3().setFromObject(root),fittedSize=fitted.getSize(new T.Vector3());
    root.userData.modelBounds={width:fittedSize.x,depth:fittedSize.z,height:fittedSize.y};
    root.userData.footprint={width:footprint.width,depth:footprint.depth};
    let environmentKey='';
    root.userData.homesteadRuntime={
      ownedMaterials,
      getLampAnchors(){return lamps;},
      setEnvironment(snapshot){
        const season=['spring','summer','autumn','winter'].includes(snapshot?.seasonId)?snapshot.seasonId:'spring';
        const daylight=Math.max(0,Math.min(1,Number.isFinite(snapshot?.daylight)?snapshot.daylight:snapshot?.phaseId==='night'?0:1));
        const key=season+':'+daylight;if(key===environmentKey)return false;environmentKey=key;
        winterLayer.visible=season==='winter';
        const color=new T.Color({spring:0xe8bbb0,summer:0x82a774,autumn:0xdba35b,winter:0xa3b6ae}[season]);
        for(const leaf of foliage){
          if(leaf.seasonStyle==='blossom')leaf.material.color.copy(leaf.base).lerp(color,season==='spring'?0:.85);
          else{
            const tint=new T.Color({spring:0x93b96b,summer:0x366a48,autumn:0xb2ac58,winter:0x93aaa1}[season]);
            const strength=leaf.seasonStyle==='evergreen'?{spring:.10,summer:.18,autumn:.16,winter:.34}[season]:{spring:.08,summer:.25,autumn:.56,winter:.60}[season];
            leaf.material.color.copy(leaf.base).lerp(tint,strength);
          }
        }
        for(const glow of glows)glow.emissiveIntensity=.12+(1-daylight)*1.5;
        return true;
      }
    };
    return root;
  };

  // A single equipped house on the floating residential court. Caches are bounded by
  // four catalogue IDs; no inventory, scenery editor or player state lives here.
  global.createSpiritResidenceScene=function({THREE:T,parent,material,mergeDetails,site}){
    const layer=new T.Group();layer.name='spirit-residence';parent.add(layer);
    const position=site||{x:-1.8,y:7.40,z:-12.8,scale:1.45};layer.position.set(position.x,position.y,position.z);
    // Keep shop models and placeable scenery at their original catalogue size;
    // this enlarged residence layer transforms geometry and lamp anchors alike.
    layer.scale.setScalar(Number.isFinite(position.scale)?Math.max(1,Math.min(1.8,position.scale)):1.45);
    const cache=new Map();let selected=null,environment={seasonId:'spring',phaseId:'day',daylight:1};
    function release(object,geometries,materials){
      object.traverse(item=>{if(item.geometry)geometries.add(item.geometry);});
      for(const mat of object.userData.homesteadRuntime?.ownedMaterials||[])materials.add(mat);
    }
    return {
      set(id){
        const next=global.SpiritHomestead?.getResidence(id)?id:null;
        if(next===selected)return false;selected=next;layer.clear();
        if(next){
          let object=cache.get(next);if(!object){object=global.createSpiritHomesteadModel({THREE:T,material,mergeDetails,id:next});if(!object){selected=null;return true;}object.userData.residenceId=next;cache.set(next,object);}
          object.userData.homesteadRuntime?.setEnvironment(environment);layer.add(object);layer.updateMatrixWorld(true);
        }
        return true;
      },
      setEnvironment(snapshot){environment=snapshot||environment;for(const object of layer.children)object.userData.homesteadRuntime?.setEnvironment(environment);},
      getFramingModel(){return layer.children[0]||null;},
      pickHit(raycaster){
        const object=selected&&layer.children[0];if(!object||!layer.visible)return null;
        layer.updateMatrixWorld(true);
        const hits=raycaster.intersectObjects(layer.children,true);
        if(hits.length)return {id:selected,distance:hits[0].distance,object,isResidence:true};
        const hitPt=new T.Vector3(),box=new T.Box3().setFromObject(object);
        if(!box.isEmpty()&&raycaster.ray.intersectBox(box,hitPt))return {id:selected,distance:raycaster.ray.origin.distanceTo(hitPt)+.22,object,isResidence:true,near:true};
        return null;
      },
      inspect(){
        const object=selected&&layer.children[0];if(!object||!layer.visible)return null;
        object.updateMatrixWorld(true);
        const box=new T.Box3().setFromObject(object);
        return box.isEmpty()?null:{id:selected,object,box,isResidence:true};
      },
      getLampAnchors(){return layer.children.flatMap(object=>object.userData.homesteadRuntime?.getLampAnchors()||[]);},
      dispose(){const geometries=new Set(),materials=new Set();for(const object of cache.values())release(object,geometries,materials);geometries.forEach(geometry=>geometry.dispose());materials.forEach(mat=>mat.dispose());cache.clear();layer.clear();parent.remove(layer);}
    };
  };
})(window);
