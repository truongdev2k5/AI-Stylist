import type {RigSpec} from './rig.ts';
import type {BodyMap,P} from './mapping.ts';
import {sealEnclosedAlpha} from './catalog-alpha.ts';
export type Side='left'|'right';
export type Row={y:number;start:number;end:number};
export type SleeveProfile={rows:Row[];length:number;meanWidth:number};
export type Profile={cuffAnchors?:Record<Side,P>;rig?:RigSpec;width:number;height:number;centerX:number;shoulderY:number;hemY:number;bodyWidth:number;shoulderWidth:number;seams:{left:number[];right:number[]};sleeves:Record<Side,SleeveProfile|null>;style:'long'|'short'};
export type Garment={catalogId?:string;name:string;image:HTMLCanvasElement;torso:HTMLCanvasElement;protection:HTMLCanvasElement;pieces:Record<Side,HTMLCanvasElement>;profile:Profile;blob:Blob};
const clamp=(n:number,a:number,b:number)=>Math.min(b,Math.max(a,n));
const median=(v:number[])=>{const s=[...v].sort((a,b)=>a-b);return s[Math.floor(s.length/2)]??0;};
export function bounds(data:Uint8ClampedArray,w:number,h:number){
 let x0=w,y0=h,x1=-1,y1=-1,clear=0,solid=0;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const a=data[(y*w+x)*4+3];if(a<16)clear++;if(a<48)continue;
  if(a>220)solid++;x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);
 }
 if(x1<x0||x1-x0<24||y1-y0<24||solid<w*h*.025)throw Error('Không tìm thấy vùng áo đủ lớn.');
 if(clear<w*h*.012)throw Error('Ảnh chưa có nền trong suốt. Dùng PNG/WebP đã tách nền từ tủ đồ.');
 return {x:x0,y:y0,width:x1-x0+1,height:y1-y0+1};
}
export function alphaRuns(data:Uint8ClampedArray,w:number,y:number):Row[]{
 const runs:Row[]=[];let start=-1;
 for(let x=0;x<=w;x++){
  const hit=x<w&&data[(y*w+x)*4+3]>=64;
  if(hit&&start<0)start=x;
  if(!hit&&start>=0){if(x-start>=Math.max(2,w*.006))runs.push({y,start,end:x-1});start=-1;}
 }
 return runs;
}
export function analyze(data:Uint8ClampedArray,w:number,h:number):Profile{
 const centerX=w/2,runs=Array.from({length:h},(_,y)=>alphaRuns(data,w,y)),core=runs.map(r=>r.find(a=>a.start<=centerX&&a.end>=centerX)??null);
 const central=core.filter((r,y)=>r&&y>h*.38&&y<h*.82) as Row[];
 if(!central.length)throw Error('Không nhận ra thân áo chính diện.');
 let hemY=0;for(const r of core)if(r&&r.end-r.start>w*.14)hemY=r.y;
 if(hemY<h*.43)throw Error('Không tìm thấy gấu thân áo.');
 const bodyRows=central.filter(r=>r.end-r.start<w*.78),lower=bodyRows.length?bodyRows:central;
 const bodyWidth=median(lower.map(r=>r.end-r.start+1));
 if(bodyWidth<w*.17||bodyWidth>w*.91)throw Error('Cần ảnh áo có hai tay phân biệt với thân.');
 const c=median(lower.map(r=>(r.start+r.end)/2)),baseL=c-bodyWidth/2,baseR=c+bodyWidth/2;
 const seams={left:[] as number[],right:[] as number[]};
 for(let y=0;y<h;y++){
  const r=core[y];let l=baseL,rgt=baseR;
  if(r&&y>h*.25&&r.end-r.start<w*.8&&Math.abs(r.start-baseL)<bodyWidth*.21&&Math.abs(r.end-baseR)<bodyWidth*.21){l=r.start-.5;rgt=r.end+.5;}
  seams.left.push(clamp(l,1,w-2));seams.right.push(clamp(rgt,2,w-1));
 }
 for(const key of ['left','right'] as const){const old=seams[key].slice(),k=Math.max(2,Math.round(h*.012));for(let y=0;y<h;y++)seams[key][y]=median(old.slice(Math.max(0,y-k),Math.min(h,y+k+1)));}
 const profiles={} as Record<Side,SleeveProfile|null>;
 for(const side of ['right','left'] as const){
  const rows:Row[]=[];
  for(let y=0;y<h;y++){
   const from=side==='right'?0:Math.floor(seams.right[y])+1,to=side==='right'?Math.ceil(seams.left[y])-1:w-1;
   let a=w,b=-1;for(let x=from;x<=to;x++)if(data[(y*w+x)*4+3]>=64){a=Math.min(a,x);b=Math.max(b,x);}
   if(b-a>Math.max(2,w*.018))rows.push({y,start:a,end:b});
  }
  if(rows.length<h*.13){profiles[side]=null;continue;}
  const groups:Row[][]=[];let group:Row[]=[];
  for(const r of rows){if(group.length&&r.y-group.at(-1)!.y>h*.035){groups.push(group);group=[];}group.push(r);}groups.push(group);
  const best=groups.sort((a,b)=>b.length-a.length)[0];
  profiles[side]={rows:best,length:best.at(-1)!.y-best[0].y,meanWidth:median(best.map(r=>r.end-r.start+1))};
 }
 const shoulderY=clamp(median(Object.values(profiles).flatMap(s=>s?[s.rows[0].y+h*.018]:[])),h*.025,h*.17);
 const style=Object.values(profiles).some(s=>s&&s.rows.at(-1)!.y>shoulderY+(hemY-shoulderY)*.68)?'long':'short';
 if(!profiles.left||!profiles.right)throw Error('Thiếu vùng tay áo, cần ảnh áo chính diện trải phẳng.');
 return {width:w,height:h,centerX:c,shoulderY,hemY,bodyWidth,shoulderWidth:bodyWidth,style,seams,sleeves:profiles};
}
function canvas(w:number,h:number){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
export async function prepareGarment(blob:Blob,name:string,rig?:RigSpec,detailBlob?:Blob):Promise<Garment>{
 if(blob.size>100*1024*1024||!['image/png','image/webp','image/jpeg'].includes(blob.type))throw Error('Chọn JPG/PNG/WebP nền trong suốt, tối đa 100 MB.');
 const url=URL.createObjectURL(blob);
 try{
  const img=new Image();img.src=url;await img.decode();
  if(img.naturalWidth*img.naturalHeight>100000000)throw Error('Ảnh quá lớn (100 triệu pixel).');
  const scale=Math.min(1,1000/Math.max(img.naturalWidth,img.naturalHeight)),w=Math.round(img.naturalWidth*scale),h=Math.round(img.naturalHeight*scale);
  const tmp=canvas(w,h),ctx=tmp.getContext('2d',{willReadFrequently:true})!;ctx.drawImage(img,0,0,w,h);
  const b=bounds(ctx.getImageData(0,0,w,h).data,w,h),image=canvas(b.width,b.height),ic=image.getContext('2d',{willReadFrequently:true})!;
  ic.drawImage(tmp,b.x,b.y,b.width,b.height,0,0,b.width,b.height);
  const raw=ic.getImageData(0,0,b.width,b.height);
  if(rig?.repairInteriorAlpha&&detailBlob){
   const detailUrl=URL.createObjectURL(detailBlob);
   try{
    const original=new Image();original.src=detailUrl;await original.decode();
    if(original.naturalWidth===img.naturalWidth&&original.naturalHeight===img.naturalHeight){
     const dc=canvas(b.width,b.height),dctx=dc.getContext('2d')!;
     dctx.drawImage(original,b.x/scale,b.y/scale,b.width/scale,b.height/scale,0,0,b.width,b.height);
     sealEnclosedAlpha(raw.data,b.width,b.height,dctx.getImageData(0,0,b.width,b.height).data);ic.putImageData(raw,0,0);
    }
   }finally{URL.revokeObjectURL(detailUrl);}
  }
  const p=analyze(raw.data,b.width,b.height);
  if(rig){p.rig=rig;p.style=rig.style;}
  else p.rig={top:[(p.centerX-p.shoulderWidth*.5)/p.width,p.shoulderY/p.height],pit:[(p.centerX-p.bodyWidth*.5)/p.width,Math.min(.48,p.shoulderY/p.height+.28)],hemX:(p.centerX-p.bodyWidth*.55)/p.width,cuff:[.08,p.style==='short'?.36:.94],endY:p.style==='short'?.48:1,style:p.style};
  const torso=canvas(b.width,b.height),tc=torso.getContext('2d')!,body=tc.createImageData(b.width,b.height);
  const sides={left:canvas(b.width,b.height),right:canvas(b.width,b.height)},sideData={left:new ImageData(b.width,b.height),right:new ImageData(b.width,b.height)};
  for(let y=0;y<b.height;y++)for(let x=0;x<b.width;x++){
   const i=(y*b.width+x)*4;
   const spec=p.rig!,v=y/b.height;
   const t=clamp((v-spec.top[1])/Math.max(.01,spec.pit[1]-spec.top[1]),0,1);
   const boundary=v<=spec.pit[1]?spec.top[0]+(spec.pit[0]-spec.top[0])*t:spec.pit[0]+(spec.hemX-spec.pit[0])*clamp((v-spec.pit[1])/(1-spec.pit[1]),0,1);
   const left=boundary*b.width,right=(1-boundary)*b.width;
   const dst=v<=spec.endY?(x<left?sideData.right:x>right?sideData.left:body):body;
   dst.data.set(raw.data.subarray(i,i+4),i);
  }
  tc.putImageData(body,0,0);
  const protection=canvas(b.width,b.height),pc=protection.getContext('2d')!,mask=pc.createImageData(b.width,b.height);
  for(let i=3;i<body.data.length;i+=4)if(body.data[i]>0)mask.data[i]=255;
  pc.putImageData(mask,0,0);
  // Shared shoulder cloth is a bounded overlap, not a stretched seam-to-pit strip.
  // The final compositor restores the torso silhouette over these moving pixels.
  for(const side of ['right','left'] as const){
   const spec=p.rig!,cx=(side==='left'?1-spec.top[0]:spec.top[0])*p.width,cy=spec.top[1]*p.height;
   const radius=Math.min(p.shoulderWidth*.13,Math.hypot((spec.top[0]-spec.pit[0])*p.width,(spec.top[1]-spec.pit[1])*p.height)*.28);
   for(let y=Math.max(0,Math.floor(cy-radius));y<=Math.min(p.height-1,Math.ceil(cy+radius));y++)for(let x=Math.max(0,Math.floor(cx-radius));x<=Math.min(p.width-1,Math.ceil(cx+radius));x++)if((x-cx)**2+(y-cy)**2<=radius*radius){const i=(y*p.width+x)*4;sideData[side].data.set(raw.data.subarray(i,i+4),i);}
  }
  p.cuffAnchors={} as Record<Side,P>;
  for(const side of ['left','right'] as const){
   const pixels=sideData[side].data,spec=p.rig!;
   let maxY=0;for(let y=0;y<p.height;y++)for(let x=0;x<p.width;x++)if(pixels[(y*p.width+x)*4+3]>=128)maxY=Math.max(maxY,y);
   let target={x:(side==='left'?1-spec.cuff[0]:spec.cuff[0])*p.width,y:spec.cuff[1]*p.height};
   if(p.style==='long'&&!rig){
    let sx=0,sy=0,count=0;
    for(let y=Math.max(0,maxY-Math.max(3,Math.round(p.height*.02)));y<=maxY;y++)for(let x=0;x<p.width;x++)if(pixels[(y*p.width+x)*4+3]>=128){sx+=x;sy+=y;count++;}
    if(count)target={x:sx/count,y:sy/count};
   }
   let best=Infinity,anchor=target;
   for(let y=0;y<p.height;y++)for(let x=0;x<p.width;x++)if(pixels[(y*p.width+x)*4+3]>=128){const error=(x-target.x)**2+(y-target.y)**2;if(error<best){best=error;anchor={x,y};}}
   p.cuffAnchors[side]=anchor;
   sides[side].getContext('2d')!.putImageData(sideData[side],0,0);
  }
  return {name,image,torso,protection,pieces:sides,profile:p,blob};
 }finally{URL.revokeObjectURL(url);}
}
export type Transform=[number,number,number,number,number,number];
export function transformFor(map:BodyMap,p:Profile):Transform|null{
 if(!map.data)return null;
 const a=map.data.axes,sx=a.spanPx*map.fit.width/100/p.shoulderWidth,sy=a.torsoPx*map.fit.length/100/Math.max(1,p.hemY-p.shoulderY);
 const x=a.across.x*sx,y=a.across.y*sx,u=a.down.x*sy,v=a.down.y*sy;
 return [x,y,u,v,a.shoulder.x-x*p.centerX-u*p.shoulderY,a.shoulder.y-y*p.centerX-v*p.shoulderY];
}
export const apply=(m:Transform,p:P):P=>({x:m[0]*p.x+m[2]*p.y+m[4],y:m[1]*p.x+m[3]*p.y+m[5]});
