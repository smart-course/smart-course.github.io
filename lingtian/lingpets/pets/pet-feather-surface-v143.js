/* v143: local feather detail for the original phoenix GLBs.
 * This factory owns only generated data textures. It never changes a source
 * image, material, vertex, skin weight, skeleton, or the v133 tail controller.
 * Feather flow is measured in the source mesh, then baked into its existing UVs.
 */
(function(global){
  'use strict';
  const SIZE=512,TAU=Math.PI*2,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
  const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
  function canvas(){const c=global.document?.createElement?.('canvas');if(c){c.width=SIZE;c.height=SIZE;}return c;}
  function longTailSurface(mesh,stage,T){
    const p=mesh.geometry.attributes.position,result=new Uint8Array(p.count);
    if(stage<3)return result;
    // Use the same measured connected sheets as the v133 tail rig, read-only.
    // Its source long tips carry erroneous leg weights; material application
    // runs before that rig corrects them, so those weights cannot be trusted.
    const hip=mesh.skeleton?.bones?.find(b=>/^hips$/i.test(b.name));if(!hip)return result;
    mesh.updateWorldMatrix(true,false);const h=mesh.worldToLocal(hip.getWorldPosition(new T.Vector3()));
    const bounds=new T.Box3().setFromBufferAttribute(p),height=bounds.max.y-bounds.min.y,cut=h.y-height*.035;
    const groups=[],lookup=new Map(),groupFor=new Uint32Array(p.count),index=mesh.geometry.index;
    for(let i=0;i<p.count;i++){
      const xyz=[p.getX(i),p.getY(i),p.getZ(i)],key=xyz.map(v=>Math.round(v*100000)).join(',');let g=lookup.get(key);
      if(g===undefined){g=groups.length;lookup.set(key,g);groups.push({p:xyz,vertices:[],edges:new Set()});}
      groups[g].vertices.push(i);groupFor[i]=g;
    }
    const count=index?.count||p.count;
    for(let i=0;i<count;i+=3){const ids=[0,1,2].map(k=>groupFor[index?index.getX(i+k):i+k]);for(const a of ids)for(const b of ids)if(a!==b)groups[a].edges.add(b);}
    const seen=new Set(),sheets=[];
    for(let i=0;i<groups.length;i++){
      if(groups[i].p[1]>=cut||seen.has(i))continue;
      const stack=[i],component=[];seen.add(i);let minY=Infinity,minZ=Infinity;
      while(stack.length){const j=stack.pop(),g=groups[j];component.push(g);minY=Math.min(minY,g.p[1]);minZ=Math.min(minZ,g.p[2]);for(const k of g.edges)if(!seen.has(k)&&groups[k].p[1]<cut){seen.add(k);stack.push(k);}}
      if(component.length>24&&minY<bounds.min.y+height*.12&&minZ<h.z-height*.06)sheets.push(component);
    }
    if(sheets.length===3)for(const sheet of sheets)for(const group of sheet)for(const i of group.vertices)result[i]=1;
    return result;
  }
  function weights(mesh,tailSurface){
    const p=mesh.geometry.attributes.position,j=mesh.geometry.attributes.skinIndex,w=mesh.geometry.attributes.skinWeight;
    const groups=new Float32Array(p.count*4),names=mesh.skeleton?.bones?.map(b=>String(b.name).toLowerCase())||[];
    if(j&&w)for(let i=0;i<p.count;i++)for(let k=0;k<4;k++){
      const name=names[j.array[i*j.itemSize+k]]||'',weight=w.array[i*w.itemSize+k];
      if(name.includes('wing'))groups[i*4]+=weight;
      if(name.includes('tail'))groups[i*4+1]+=weight;
      if(name==='head'||name.includes('eyelid'))groups[i*4+2]+=weight;
      if(name.includes('lower')||name.includes('foot'))groups[i*4+3]+=weight;
    }
    for(let i=0;i<p.count;i++)if(tailSurface[i]){groups[i*4+1]=1;groups[i*4+2]=0;groups[i*4+3]=0;}
    return groups;
  }
  // These are measured source-space regions, not screen coordinates. A whole
  // head exclusion protects the painted eyes, beak, and the baby's gold crown.
  // The tail can extend below the feet, so a global height cutoff is unsuitable.
  function region(stage,x,y,z,wing,tail,head,leg){
    let face,feet;
    if(stage===1){
      face=(1-smooth(.245,.29,Math.abs(x)))*smooth(-.11,-.075,y)*smooth(.015,.055,z);
      feet=(1-smooth(-.385,-.345,y))*smooth(-.12,-.075,z);
    }else if(stage===2){
      face=(1-smooth(.105,.145,Math.abs(x)))*smooth(.50,.545,y)*smooth(.095,.145,z);
      feet=(1-smooth(.15,.19,y))*smooth(-.11,-.06,z);
    }else{
      face=(1-smooth(.055,.095,Math.abs(x)))*smooth(.535,.57,y)*smooth(-.025,.015,z);
      // The adult claws are at y .205–.225 in the authored source, above
      // the curling tail tips at y 0. The upper-leg weight alone is not a
      // feather classification: the toes also inherit that original joint.
      feet=1-smooth(.255,.285,y);
    }
    const headGuard=smooth(.22,.48,head)*(1-smooth(.15,.4,wing));
    const footGuard=smooth(.25,.6,leg)*(1-smooth(.18,.45,tail));
    feet*=1-smooth(.16,.42,tail);
    const mask=(1-Math.max(face,headGuard))*(1-Math.max(feet,footGuard));
    return{mask,kind:wing>.25&&wing>tail?1:tail>.26?2:0};
  }
  function flow(stage,kind,x,y,z){
    if(kind===1){
      const root=stage===1?-.16:stage===2?.40:.43;
      return[(Math.abs(x)-.07)*.82+(y-root)*.57,(y-root)*.82-(Math.abs(x)-.07)*.57+z*.17,.030];
    }
    if(kind===2){
      const root=stage===1?-.22:stage===2?.27:.29;
      return[(root-y)*.63+(-z-.06)*.78,x+z*.19,.027];
    }
    const center=stage===1?-.02:stage===2?.11:.025;
    return[-y,Math.atan2(x,z-center)*.085,stage===1?.026:.023];
  }
  function pattern(stage,kind,x,y,z){
    const f=flow(stage,kind,x,y,z),s=f[0],across=f[1],pitch=f[2];
    const cell=across/pitch,side=(cell-Math.floor(cell+.5))*pitch;
    // A quiet shaft and angled barbs sit inside the authored large feather
    // shapes. We do not stamp another set of feather outlines over the mesh.
    const shaft=Math.exp(-Math.pow(side/(pitch*.075),2));
    const phase=TAU*(s/(kind===0?.0085:.0105)-Math.abs(side)/.0088);
    const barbs=Math.cos(phase),fine=Math.sin(TAU*(s/.0047+across/.0038+z*2.1));
    const broad=Math.sin(TAU*(s*15+across*5.5+z*4.3));
    const height=.00026*shaft+.00012*barbs+.000028*fine;
    const value=1+.056*(shaft-.16)+.040*barbs+.011*fine+.018*broad;
    return{height,value};
  }
  function texture(T,image,map){
    const result=new T.CanvasTexture(image);result.name='Phoenix feather data v143';
    result.colorSpace=T.NoColorSpace||'';result.flipY=map.flipY;
    result.wrapS=map.wrapS;result.wrapT=map.wrapT;result.channel=map.channel||0;
    result.offset.copy(map.offset);result.repeat.copy(map.repeat);result.center.copy(map.center);result.rotation=map.rotation;
    result.matrixAutoUpdate=map.matrixAutoUpdate;result.matrix.copy(map.matrix);
    result.magFilter=T.LinearFilter;result.minFilter=T.LinearMipmapLinearFilter;result.generateMipmaps=true;
    result.needsUpdate=true;return result;
  }
  function build(mesh,options={}){
    const T=options.THREE||global.THREE,spec=options.spec||{},stage=clamp(Number(spec.stage)||1,1,4);
    if(!T?.CanvasTexture||!mesh?.geometry||!['phoenix','moonhare'].includes(spec.family||spec.speciesId))return null;
    const material=Array.isArray(mesh.material)?mesh.material[0]:mesh.material,map=material?.map;
    if(!map?.image)return null;
    const meshes=(options.meshes||[mesh]).filter(m=>m?.geometry?.attributes?.position&&m.geometry.attributes.uv);
    if(!meshes.length)return null;
    const detailCanvas=canvas(),normalCanvas=canvas(),maskCanvas=canvas();
    if(!detailCanvas||!normalCanvas||!maskCanvas)return null;
    const dc=detailCanvas.getContext('2d'),nc=normalCanvas.getContext('2d'),mc=maskCanvas.getContext('2d');
    if(!dc||!nc||!mc)return null;
    const detail=dc.createImageData(SIZE,SIZE),normal=nc.createImageData(SIZE,SIZE),mask=mc.createImageData(SIZE,SIZE);
    const quality=new Float32Array(SIZE*SIZE).fill(-2),blocked=new Uint8Array(SIZE*SIZE),coverage=new Uint8Array(SIZE*SIZE);
    for(let i=0;i<SIZE*SIZE;i++){
      detail.data.set([128,128,128,0],i*4);normal.data.set([128,128,255,255],i*4);mask.data.set([255,255,255,0],i*4);
    }
    let triangles=0,degenerate=0,tailSurfaceVertices=0;
    for(const source of meshes){
      const tailSurface=longTailSurface(source,stage,T);for(const value of tailSurface)tailSurfaceVertices+=value;
      const g=source.geometry,p=g.attributes.position,uv=g.attributes.uv,index=g.index,group=weights(source,tailSurface);
      const count=index?index.count:p.count;
      for(let at=0;at+2<count;at+=3){
        const ids=[0,1,2].map(k=>index?index.getX(at+k):at+k),v=ids.map(i=>[p.getX(i),p.getY(i),p.getZ(i)]);
        const u=ids.map(i=>[uv.getX(i)*SIZE,(map.flipY===false?uv.getY(i):1-uv.getY(i))*SIZE]);
        const d=(u[1][0]-u[0][0])*(u[2][1]-u[0][1])-(u[1][1]-u[0][1])*(u[2][0]-u[0][0]);
        if(Math.abs(d)<1e-8){degenerate++;continue;}triangles++;
        const xmin=clamp(Math.floor(Math.min(...u.map(a=>a[0]))),0,SIZE-1),xmax=clamp(Math.ceil(Math.max(...u.map(a=>a[0]))),0,SIZE-1);
        const ymin=clamp(Math.floor(Math.min(...u.map(a=>a[1]))),0,SIZE-1),ymax=clamp(Math.ceil(Math.max(...u.map(a=>a[1]))),0,SIZE-1);
        const a=new T.Vector3(...v[0]),e1=new T.Vector3(...v[1]).sub(a),e2=new T.Vector3(...v[2]).sub(a);
        const du1=uv.getX(ids[1])-uv.getX(ids[0]),du2=uv.getX(ids[2])-uv.getX(ids[0]),dv1=uv.getY(ids[1])-uv.getY(ids[0]),dv2=uv.getY(ids[2])-uv.getY(ids[0]);
        const det=du1*dv2-du2*dv1;
        const tangent=e1.clone().multiplyScalar(dv2).addScaledVector(e2,-dv1).multiplyScalar(1/det).normalize();
        const bitangent=e2.clone().multiplyScalar(du1).addScaledVector(e1,-du2).multiplyScalar(1/det).normalize();
        for(let py=ymin;py<=ymax;py++)for(let px=xmin;px<=xmax;px++){
          const dx=px+.5-u[0][0],dy=py+.5-u[0][1];
          const b=(dx*(u[2][1]-u[0][1])-dy*(u[2][0]-u[0][0]))/d;
          const c=((u[1][0]-u[0][0])*dy-(u[1][1]-u[0][1])*dx)/d,A=1-b-c;
          if(A<-.0001||b<-.0001||c<-.0001)continue;
          const bi=[A,b,c],pixel=py*SIZE+px,slot=pixel*4,q=Math.min(A,b,c);
          let x=0,y=0,z=0,wing=0,tail=0,head=0,leg=0;
          for(let k=0;k<3;k++){const w=bi[k],id=ids[k];x+=v[k][0]*w;y+=v[k][1]*w;z+=v[k][2]*w;wing+=group[id*4]*w;tail+=group[id*4+1]*w;head+=group[id*4+2]*w;leg+=group[id*4+3]*w;}
          const r=region(stage,x,y,z,wing,tail,head,leg);coverage[pixel]=1;
          // Shared/overlapping UVs always prefer a protected facial or claw
          // surface over detail. An atlas overlap can never paint an eye.
          if(r.mask<.015)blocked[pixel]=1;
          if(q<quality[pixel])continue;quality[pixel]=q;
          const f=pattern(stage,r.kind,x,y,z),epsilon=.00025;
          let normalX=0,normalY=0;
          if(r.mask>.005){
            const hu=pattern(stage,r.kind,x+tangent.x*epsilon,y+tangent.y*epsilon,z+tangent.z*epsilon).height;
            const hv=pattern(stage,r.kind,x+bitangent.x*epsilon,y+bitangent.y*epsilon,z+bitangent.z*epsilon).height;
            normalX=clamp(-(hu-f.height)/epsilon,-.3,.3)*r.mask;normalY=clamp(-(hv-f.height)/epsilon,-.3,.3)*r.mask;
          }
          const inv=1/Math.sqrt(1+normalX*normalX+normalY*normalY),gray=Math.round(clamp(f.value/2)*255),alpha=Math.round(r.mask*255);
          detail.data.set([gray,gray,gray,alpha],slot);mask.data[slot+3]=alpha;
          normal.data.set([Math.round((normalX*inv*.5+.5)*255),Math.round((normalY*inv*.5+.5)*255),Math.round((inv*.5+.5)*255),255],slot);
        }
      }
    }
    // One texel of protected padding prevents bilinear detail from bleeding
    // from the adjacent tiny atlas islands into eyes, beaks, or gold ornaments.
    const guard=blocked.slice();
    for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++)if(blocked[y*SIZE+x])for(let oy=-1;oy<=1;oy++)for(let ox=-1;ox<=1;ox++){
      const xx=x+ox,yy=y+oy;if(xx>=0&&xx<SIZE&&yy>=0&&yy<SIZE)guard[yy*SIZE+xx]=1;
    }
    let featherPixels=0,atlasPixels=0,protectedPixels=0,sumMask=0;
    for(let i=0;i<SIZE*SIZE;i++){
      if(coverage[i])atlasPixels++;
      if(guard[i]){detail.data.set([128,128,128,0],i*4);mask.data[i*4+3]=0;normal.data.set([128,128,255,255],i*4);if(coverage[i])protectedPixels++;}
      const alpha=mask.data[i*4+3];if(alpha>0)featherPixels++;sumMask+=alpha/255;
    }
    if(!featherPixels)return null;
    dc.putImageData(detail,0,0);nc.putImageData(normal,0,0);mc.putImageData(mask,0,0);
    const owned=[texture(T,detailCanvas,map),texture(T,normalCanvas,map),texture(T,maskCanvas,map)];
    let disposed=false;
    return{kind:'feathers',width:SIZE,height:SIZE,detailCanvas,detailTexture:owned[0],normalTexture:owned[1],maskTexture:owned[2],
      params:{detailStrength:.62,specularStrength:stage===1?.13:.18,roughness:stage===1?.64:.58,sheenStrength:.16,tint:[1,.90,.72],normalStrength:.15},
      status:{revision:143,family:'phoenix',stage,sourceMeshes:meshes.length,triangles,degenerateUVTriangles:degenerate,tailSurfaceVertices,atlasPixels,featherPixels,protectedPixels,weightedCoverage:sumMask/(atlasPixels||1),textureCount:3,patternSpace:'source mesh; wing/tail/body feather flow'},
      dispose(){if(disposed)return;disposed=true;for(const item of owned)item.dispose();}
    };
  }
  global.SpiritPetFeatherSurface=Object.freeze({revision:143,build});
})(typeof window!=='undefined'?window:globalThis);
