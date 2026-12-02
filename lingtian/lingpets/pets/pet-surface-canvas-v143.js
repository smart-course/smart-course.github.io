/* v143: the same local material detail in the native Canvas fallback.
 * Source maps stay immutable, including the instance-owned blinking atlas.
 * Cached colour detail is independent of the moving view-dependent highlight. */
(function(global){
  'use strict';
  const states=new WeakMap(),clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
  function canvas(width,height){const c=global.document.createElement('canvas');c.width=width;c.height=height;return c;}
  function pixels(texture){
    const image=texture?.image;if(!image?.width||!image?.height)return null;
    // Canvas implementations may expose data() as a method; only a typed
    // pixel buffer is the direct DataTexture path.
    if(ArrayBuffer.isView(image.data)&&image.data.length>=image.width*image.height*4)return{data:image.data,width:image.width,height:image.height};
    const c=canvas(image.width,image.height),ctx=c.getContext('2d',{willReadFrequently:true});
    ctx.drawImage(image,0,0);const data=ctx.getImageData(0,0,c.width,c.height).data;c.width=c.height=1;
    return{data,width:image.width,height:image.height};
  }
  function prepare(material){
    const surface=material?.userData?.petSurface,map=material?.map,image=map?.image;
    if(surface?.revision!==143||!image?.width||!global.document?.createElement)return null;
    let state=states.get(surface);
    if(!state){
      const detail=pixels(surface.detailTexture),mask=pixels(surface.maskTexture),replacement=pixels(surface.replacementTexture),palette=pixels(surface.paletteTexture),finish=pixels(surface.finishTexture);
      if(!detail||!mask)return null;
      const maskImage=canvas(mask.width,mask.height),ctx=maskImage.getContext('2d'),frame=ctx.createImageData(mask.width,mask.height);
      const tint=surface.tint||[1,.98,.93];
      for(let y=0;y<mask.height;y++)for(let x=0;x<mask.width;x++){
        const i=(y*mask.width+x)*4,di=(Math.min(detail.height-1,Math.floor(y/mask.height*detail.height))*detail.width+Math.min(detail.width-1,Math.floor(x/mask.width*detail.width)))*4;
        let metal=0,paint=null;
        if(finish&&replacement){
          const fi=(Math.min(finish.height-1,Math.floor(y/mask.height*finish.height))*finish.width+Math.min(finish.width-1,Math.floor(x/mask.width*finish.width)))*4;
          const ri=(Math.min(replacement.height-1,Math.floor(y/mask.height*replacement.height))*replacement.width+Math.min(replacement.width-1,Math.floor(x/mask.width*replacement.width)))*4;
          metal=finish.data[fi+1]/255*finish.data[fi+3]/255;paint=[replacement.data[ri],replacement.data[ri+1],replacement.data[ri+2]];
        }
        const peak=paint?Math.max(1,...paint):1;
        for(let k=0;k<3;k++){const base=clamp(tint[k]??1),local=paint?paint[k]/peak:base;frame.data[i+k]=Math.round((base+(local-base)*metal*.85)*255);}
        frame.data[i+3]=Math.round(mask.data[i+3]*(.62+.38*clamp(detail.data[di]/255)));
      }
      ctx.putImageData(frame,0,0);
      state={detail,mask,replacement,palette,finish,maskImage,records:new WeakMap(),canvases:new Set([maskImage]),disposed:false};
      states.set(surface,state);
      surface.disposeSoftware=()=>{if(state.disposed)return;state.disposed=true;for(const c of state.canvases)c.width=c.height=1;state.canvases.clear();states.delete(surface);};
    }
    if(state.disposed)return null;
    let record=state.records.get(map);
    if(!record){
      // Preserve the supplied eye/ornament texels even where the local coat
      // mask is empty. The selected source atlases are at most 2048px.
      const nativeWidth=Math.max(image.width,state.replacement?.width||0,state.palette?.width||0),nativeHeight=Math.max(image.height,state.replacement?.height||0,state.palette?.height||0);
      const ratio=Math.min(1,2048/Math.max(nativeWidth,nativeHeight));
      const width=Math.max(1,Math.round(nativeWidth*ratio)),height=Math.max(1,Math.round(nativeHeight*ratio));
      const c=canvas(width,height);record={canvas:c,context:c.getContext('2d',{willReadFrequently:true}),version:-1,image:null};
      state.records.set(map,record);state.canvases.add(c);
    }
    if(record.version!==map.version||record.image!==image){
      const c=record.canvas,ctx=record.context,regions=map.userData?.petBlinkAtlasRegions;
      const eyeOnly=record.version>=0&&record.image===image&&regions?.length;
      function addDetail(x,y,width,height){
        const frame=ctx.getImageData(x,y,width,height),data=frame.data,d=state.detail,strength=surface.detailStrength??.32;
        const replacement=state.replacement;
        if((surface.kind==='rabbit-luxe'||surface.kind==='deer-smooth')&&replacement&&!state.palette&&replacement.width===d.width&&replacement.height===d.height){
          // This atlas has aligned finish/colour/detail texels. Reuse its
          // sampling offsets across all full-size eye pixels. The arithmetic
          // remains identical to the general compositor below.
          const round=Math.round,dd=d.data,rd=replacement.data,xOffsets=new Uint32Array(width);
          const repaintStrength=surface.replacementStrength??1,ys=d.height/c.height;
          for(let col=0;col<width;col++)xOffsets[col]=(((x+col)/c.width*d.width)|0)*4;
          for(let row=0;row<height;row++){
            const dy=(((y+row)*ys)|0)*d.width*4;
            for(let col=0;col<width;col++){
              const i=(row*width+col)*4,di=dy+xOffsets[col],alpha=dd[di+3],ra=rd[di+3];
              if(alpha===0)continue;
              const blend=(alpha<ra?alpha:ra)/255*repaintStrength,amount=alpha/255*strength;
              for(let k=0;k<3;k++){
                let value=data[i+k];
                if(blend>0)value=round(value+(rd[di+k]-value)*blend);
                if(amount>0){value=value*(1+amount*(dd[di+k]/255*2-1));value=round(value<0?0:value>255?255:value);}
                data[i+k]=value;
              }
            }
          }
          ctx.putImageData(frame,x,y);return;
        }
        for(let row=0;row<height;row++)for(let col=0;col<width;col++){
          const i=(row*width+col)*4,di=(Math.min(d.height-1,Math.floor((y+row)/c.height*d.height))*d.width+Math.min(d.width-1,Math.floor((x+col)/c.width*d.width)))*4;
          const palette=state.palette;
          if(palette){
            const pi=(Math.min(palette.height-1,Math.floor((y+row)/c.height*palette.height))*palette.width+Math.min(palette.width-1,Math.floor((x+col)/c.width*palette.width)))*4,blend=palette.data[pi+3]/255;
            if(blend>0)for(let k=0;k<3;k++)data[i+k]=Math.round(data[i+k]+(palette.data[pi+k]-data[i+k])*blend);
          }
          const replacement=state.replacement;
          if(replacement){
            const ri=(Math.min(replacement.height-1,Math.floor((y+row)/c.height*replacement.height))*replacement.width+Math.min(replacement.width-1,Math.floor((x+col)/c.width*replacement.width)))*4;
            const blend=Math.min(d.data[di+3],replacement.data[ri+3])/255*(surface.replacementStrength??1);
            if(blend>0)for(let k=0;k<3;k++)data[i+k]=Math.round(data[i+k]+(replacement.data[ri+k]-data[i+k])*blend);
          }
          const amount=d.data[di+3]/255*strength;if(amount<=0)continue;
          for(let k=0;k<3;k++)data[i+k]=Math.round(clamp(data[i+k]*(1+amount*(d.data[di+k]/255*2-1)),0,255));
        }
        ctx.putImageData(frame,x,y);
      }
      if(eyeOnly){
        // v142 changes only these small eye regions. Reapply any feathered
        // coat border locally instead of rescanning the entire large atlas.
        for(const [cx,cy,rx,ry]of regions){
          const dx=Math.max(0,Math.floor((cx-rx-3)/2048*c.width)),dy=Math.max(0,Math.floor((cy-ry-3)/2048*c.height));
          const dw=Math.min(c.width,Math.ceil((cx+rx+3)/2048*c.width))-dx,dh=Math.min(c.height,Math.ceil((cy+ry+3)/2048*c.height))-dy;
          ctx.drawImage(image,dx/c.width*image.width,dy/c.height*image.height,dw/c.width*image.width,dh/c.height*image.height,dx,dy,dw,dh);
          addDetail(dx,dy,dw,dh);
        }
      }else{
        ctx.clearRect(0,0,c.width,c.height);ctx.drawImage(image,0,0,c.width,c.height);
        addDetail(0,0,c.width,c.height);
      }
      record.version=map.version;record.image=image;
    }
    const m=state.mask;
    const result={image:record.canvas,maskImage:state.maskImage,surface,
      maskAt(u,v){const x=clamp(Math.floor(u*m.width),0,m.width-1),y=clamp(Math.floor((map.flipY===false?v:1-v)*m.height),0,m.height-1);return m.data[(y*m.width+x)*4+3]/255;}};
    if(state.finish)result.finishAt=(u,v)=>{
      const f=state.finish,x=clamp(Math.floor(u*f.width),0,f.width-1),y=clamp(Math.floor((map.flipY===false?v:1-v)*f.height),0,f.height-1),i=(y*f.width+x)*4;
      return[f.data[i]/255,f.data[i+1]/255,f.data[i+2]/255,f.data[i+3]/255];
    };
    return result;
  }
  global.SpiritPetSurfaceCanvas=Object.freeze({version:143,prepare});
})(typeof window!=='undefined'?window:globalThis);
