import {useLayoutEffect,useRef,useMemo} from 'react';
import type {PoseFrame} from './pose-data';
import {transformFor,apply,type Garment} from './garment';
import type {BodyMap} from './mapping';
import {drawPatch,type Patch} from './mesh';
type P={x:number;y:number};
const mix=(a:P,b:P,t:number):P=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
export function PantsOverlay({frame,image,mirror,map,garment}:{frame:PoseFrame|null;image:HTMLImageElement;mirror:boolean;map:BodyMap|null;garment:Garment|null}){
 const ref=useRef<HTMLCanvasElement>(null);
 const outline=useMemo(()=>{
  const w=image.naturalWidth,h=image.naturalHeight;
  if(!w||!h)return null;
  const c=document.createElement('canvas');c.width=w;c.height=h;
  const ctx=c.getContext('2d',{willReadFrequently:true});if(!ctx)return null;
  ctx.drawImage(image,0,0);const data=ctx.getImageData(0,0,w,h).data;
  let top=h,bottom=-1;
  const rows=Array.from({length:h},(_,y)=>{
   let left=w,right=0;
   for(let x=0;x<w;x++)if(data[(y*w+x)*4+3]>80){left=Math.min(left,x);right=Math.max(right,x);}
   if(left<right){top=Math.min(top,y);bottom=y;}
   return left<right?{left,right}:{left:0,right:w};
  });
  if(bottom<=top)return null;
  // Smooth tiny alpha holes and loose threads in the outer contour.
  const smooth=rows.map((r,y)=>{
   const near=rows.slice(Math.max(0,y-4),Math.min(h,y+5));
   const med=(v:number[])=>v.sort((a,b)=>a-b)[Math.floor(v.length/2)];
   return {left:med(near.map(q=>q.left)),right:med(near.map(q=>q.right))};
  });
  return {rows:smooth,w,h,top,bottom};
 },[image]);
 useLayoutEffect(()=>{
  const c=ref.current;if(!c||!frame)return;
  const w=frame.source.width,h=frame.source.height;c.width=w;c.height=h;
  const ctx=c.getContext('2d');if(!ctx)return;
  const p=frame.landmarks;if([23,24].some(i=>!p[i]))return;
  const pt=(i:number):P=>({x:p[i]!.x*w,y:p[i]!.y*h});
  const l=pt(23),r=pt(24),center=mix(l,r,.5),span=Math.hypot(l.x-r.x,l.y-r.y);
  const shoulders=p[11]&&p[12]?Math.hypot((p[11]!.x-p[12]!.x)*w,(p[11]!.y-p[12]!.y)*h):span;
  if(span<10)return;
  // Same hip center and shoulder/hip width basis as the shirt hem.
  let half=Math.max(shoulders*1.16*.96,span*1.65)/2;
  let waistHalf=half*.88;
  let waist=center;
  // Match the actual rendered shirt hem when available. Keep the waistband under it.
  if(map&&garment&&map.data){
   const m=transformFor(map,garment.profile);
   if(m){
    const pr=garment.profile;
    const a=apply(m,{x:pr.seams.left[Math.round(pr.hemY)]??0,y:pr.hemY});
    const b=apply(m,{x:pr.seams.right[Math.round(pr.hemY)]??pr.width,y:pr.hemY});
    const hem=mix(a,b,.5);
    const hemWidth=Math.hypot(a.x-b.x,a.y-b.y);
    if(Number.isFinite(hemWidth)&&hemWidth>span*.65&&hemWidth<span*2.5){
     // Keep the waistband tucked beneath the shirt; thighs retain the full silhouette.
     half=Math.max(span*.78,Math.min(span*1.08,hemWidth*.52));
     waistHalf=Math.min(half,hemWidth*.46);
     waist={x:center.x*.7+hem.x*.3,y:Math.min(center.y-span*.08,hem.y-span*.06)};
    }
   }
  }
  const axis={x:(l.x-r.x)/span,y:(l.y-r.y)/span};
  const iw=image.naturalWidth,ih=image.naturalHeight;
  if(!iw||!ih||!outline)return;
  ctx.save();if(mirror){ctx.translate(w,0);ctx.scale(-1,1);}
  for(const side of [0,1]){
   const ki=side===0?26:25,ai=side===0?28:27;
   if(!p[ki])continue;
   const hip=side===0?r:l,knee=pt(ki);
   // When the ankle is outside the frame, extend the visible leg along
   // the hip-to-knee direction until the image boundary.
   const ank=p[ai]?pt(ai):{x:knee.x+(knee.x-hip.x)*1.05,y:knee.y+(knee.y-hip.y)*1.05};
   const visibleEnd=1;
   if(knee.y<=hip.y||ank.y<=knee.y)continue;
   const sign=side===0?-1:1;
   const edge=(t:number,u:number):P=>{
    // t=0 waist, t=.52 knee, t=1 hem.
    const legTop={x:center.x+axis.x*sign*half*.5,y:center.y+axis.y*sign*half*.5};
    const hem={x:ank.x+(ank.x-knee.x)*.035,y:ank.y+(ank.y-knee.y)*.035};
    const k=t<.52?mix(legTop,knee,t/.52):mix(knee,hem,(t-.52)/.48);
    const blend=Math.min(1,t/.34);
    // Narrow the waistband beneath the shirt, then retain coverage over the thighs.
    const ease=Math.min(1,t/.18);
    const localHalf=waistHalf+(half-waistHalf)*(ease*ease*(3-2*ease));
    const waistX=sign*localHalf*.5;
    const radius=localHalf*.5*(1-.20*t);
    const offset=(u-.5)*2*radius;
    const baseX=waist.x+axis.x*waistX,baseY=waist.y+axis.y*waistX;
    const q={x:baseX+(k.x-baseX)*blend,y:baseY+(k.y-baseY)*blend};
    return {x:q.x+axis.x*offset,y:q.y+axis.y*offset};
   };
   const n=24;
   for(let j=0;j<n;j++){
    const a=j/n,b=(j+1)/n;
    if(a>=visibleEnd)break;
    const sourceEdges=(t:number)=>{
     const row=outline.rows[Math.min(ih-1,Math.max(0,Math.round(outline.top+t*(outline.bottom-outline.top))))];
     return side===0?[Math.min(row.left,iw/2-1),iw/2]:[iw/2,Math.max(row.right,iw/2+1)];
    };
    const [al,ar]=sourceEdges(a),[bl,br]=sourceEdges(b);
    const ay=outline.top+a*(outline.bottom-outline.top),by=outline.top+b*(outline.bottom-outline.top);
    const patch:Patch={src:[{x:al,y:ay},{x:ar,y:ay},{x:br,y:by},{x:bl,y:by}],dst:[edge(a,0),edge(a,1),edge(b,1),edge(b,0)]};
    drawPatch(ctx,image,patch);
   }
  }
  ctx.restore();
 },[frame,image,mirror,map,garment,outline]);
 return <canvas ref={ref} className="pose-canvas" aria-label="Quần theo từng chân"/>;
}
