import {useEffect,useLayoutEffect,useRef} from 'react';
import {transformFor,type Garment} from './garment';
import type {BodyMap} from './mapping';
import type {PoseFrame} from './pose-data';
import {compositeGarment} from './composite';
import {TorsoScale} from './continuous-cloth';
import {renderSewn} from './sewn-cloth';
import {ClothRenderer} from './cloth-renderer';
export type RenderOptions={opacity:number;articulate:boolean;occlusion:boolean;quality:number;offsetX?:number;offsetY?:number};
export function GarmentOverlay({garment,map,frame,mirror,options,video,onRender}:{garment:Garment;map:BodyMap;frame:PoseFrame|null;mirror:boolean;options:RenderOptions;video:HTMLVideoElement|null;onRender?:(ms:number)=>void}){
 const gpu=useRef<ClothRenderer|null>(null);
 const scale=useRef<TorsoScale|null>(null);
 if(!scale.current)scale.current=new TorsoScale();
 useEffect(()=>()=>{gpu.current?.dispose();gpu.current=null;},[]);
 const ref=useRef<HTMLCanvasElement>(null), layer=useRef<HTMLCanvasElement|null>(null);
 useLayoutEffect(()=>{
  const c=ref.current,ctx=c?.getContext('2d');if(!c||!ctx)return;const start=performance.now();
  if(c.width!==map.source.width||c.height!==map.source.height){c.width=map.source.width;c.height=map.source.height;}
  ctx.clearRect(0,0,c.width,c.height);const m=transformFor(map,garment.profile);if(!m)return;
  if(!layer.current)layer.current=document.createElement('canvas');const l=layer.current;
  if(l.width!==c.width||l.height!==c.height){l.width=c.width;l.height=c.height;}
  const lc=l.getContext('2d')!;lc.clearRect(0,0,l.width,l.height);
  if(options.articulate){
   try{if(!gpu.current)gpu.current=new ClothRenderer();}catch{/* Canvas fallback. */}
   if(gpu.current){try{renderSewn(lc,garment,map,gpu.current,scale.current!.update(map));}catch{lc.clearRect(0,0,l.width,l.height);compositeGarment(lc,garment,map,null);}}
   else compositeGarment(lc,garment,map,null);
  }else{lc.save();lc.transform(...m);lc.drawImage(garment.image,0,0);lc.restore();}
  ctx.save();if(mirror){ctx.translate(c.width,0);ctx.scale(-1,1);}ctx.globalAlpha=options.opacity;ctx.drawImage(l,(options.offsetX??0)*(map.data?.axes.spanPx??0)/100,(options.offsetY??0)*(map.data?.axes.spanPx??0)/100);ctx.restore();
  onRender?.(performance.now()-start);
 },[garment,map,frame,mirror,options,video,onRender]);
 return <canvas ref={ref} className="pose-canvas garment-canvas" aria-label="Ảnh trang phục ảo"/>;
}
