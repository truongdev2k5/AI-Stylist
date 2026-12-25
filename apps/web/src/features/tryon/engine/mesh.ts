import type {BodyMap,P} from './mapping.ts';
import {apply,transformFor,type Profile,type Side,type Transform} from './garment.ts';
type Quad=[P,P,P,P];
export type Patch={src:Quad;dst:Quad};
const mix=(a:P,b:P,t:number):P=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
const distance=(a:P,b:P)=>Math.hypot(a.x-b.x,a.y-b.y);
const clamp=(n:number,a:number,b:number)=>Math.min(b,Math.max(a,n));
export function sleeveMesh(map:BodyMap,p:Profile,side:Side,steps=24):Patch[]{
 const d=map.data,prof=p.sleeves[side];if(!d||!prof)return [];
 const arm=d.sleeves[side],upper=arm.upper,lower=arm.lower;
 if(!upper)return [];
 const s=upper.start,e=upper.end,w=lower?.end??e;
 const short=map.fit.style==='short',partial=!short&&!lower;
 const drift=d.axes.spanPx*.20,sign=side==='left'?1:-1;
 const cap={x:s.x-sign*d.axes.across.x*drift-d.axes.down.x*drift*.5,y:s.y-sign*d.axes.across.y*drift-d.axes.down.y*drift*.5};
 const l1=distance(s,e),l2=distance(e,w);
 const corner=Math.min(l1,l2)*.22,pre=lower?mix(e,s,corner/l1):e,post=lower?mix(e,w,corner/l2):e;
 const end=partial?.5:1;
 const path=(t:number):P=>{
   if(t<.12)return mix(cap,s,t/.12);
   if(short||partial)return mix(s,e,clamp((t-.12)/(end-.12),0,1));
   if(t<.43)return mix(s,pre,(t-.12)/.31);
   if(t>.62)return mix(post,w,(t-.62)/.38);
   const u=(t-.43)/.19;return mix(mix(pre,e,u),mix(e,post,u),u);
 };
 const edge=(t:number,sign:number):P=>{
  const a=path(Math.max(0,t-.004)),b=path(Math.min(end,t+.004)),q=path(t);
  const dx=b.x-a.x,dy=b.y-a.y,n=Math.hypot(dx,dy)||1;
  const row=prof.rows[Math.min(prof.rows.length-1,Math.round(t*(prof.rows.length-1)))];
  const width=(row.end-row.start+1)*d.axes.spanPx*map.fit.width/100/p.shoulderWidth*map.fit.sleeveWidth/100;
  const r=clamp(width*.5,d.axes.spanPx*.13,d.axes.spanPx*.24)*(t<.12?.95+.05*t/.12:1);
  return {x:q.x+dy/n*r*sign,y:q.y-dx/n*r*sign};
 }
 const count=Math.max(6,Math.round(steps*end)),patches:Patch[]=[];
 for(let i=0;i<count;i++){
  const a=end*i/count,b=end*(i+1)/count;
  patches.push({src:[{x:0,y:384*a},{x:128,y:384*a},{x:128,y:384*b},{x:0,y:384*b}],dst:[edge(a,-1),edge(a,1),edge(b,1),edge(b,-1)]});
 }
 return patches;
}
export function affine(src:[P,P,P],dst:[P,P,P]):Transform|null{
 const [s0,s1,s2]=src,[d0,d1,d2]=dst;
 const ax=s1.x-s0.x,ay=s1.y-s0.y,bx=s2.x-s0.x,by=s2.y-s0.y,det=ax*by-ay*bx;
 if(Math.abs(det)<1e-7)return null;
 const ux=d1.x-d0.x,uy=d1.y-d0.y,vx=d2.x-d0.x,vy=d2.y-d0.y;
 const xx=(ux*by-vx*ay)/det,xy=(uy*by-vy*ay)/det,yx=(vx*ax-ux*bx)/det,yy=(vy*ax-uy*bx)/det;
 const m:Transform=[xx,xy,yx,yy,d0.x-xx*s0.x-yx*s0.y,d0.y-xy*s0.x-yy*s0.y];
 return m.every(Number.isFinite)?m:null;
}
export function drawPatch(ctx:CanvasRenderingContext2D,texture:CanvasImageSource,patch:Patch){
 for(const ids of [[0,1,2],[0,2,3]] as const){
  const src=ids.map(i=>patch.src[i]) as [P,P,P],dst=ids.map(i=>patch.dst[i]) as [P,P,P],m=affine(src,dst);if(!m)continue;
  // Small overlap prevents subpixel cracks at shared triangle edges.
  const c={x:(dst[0].x+dst[1].x+dst[2].x)/3,y:(dst[0].y+dst[1].y+dst[2].y)/3};
  const pts=dst.map(p=>{const n=distance(c,p)||1;return {x:p.x+(p.x-c.x)/n*.06,y:p.y+(p.y-c.y)/n*.06};});
  ctx.save();ctx.beginPath();ctx.moveTo(pts[0].x,pts[0].y);for(const p of pts.slice(1))ctx.lineTo(p.x,p.y);ctx.closePath();ctx.clip();ctx.transform(...m);ctx.drawImage(texture,0,0);ctx.restore();
 }
}


// The torso is a protected layer. Sleeve UVs reference the original cloth pixels.
export function garmentMesh(map:BodyMap,p:Profile,_quality=24):Patch[]{
 const m=transformFor(map,p);if(!m)return [];
 const src:Quad=[{x:0,y:0},{x:p.width,y:0},{x:p.width,y:p.height},{x:0,y:p.height}];
 return [{src,dst:src.map(q=>apply(m,q)) as Quad}];
}

// Fit the torso between the shoulder and hip axes. Arm motion is handled
// separately, so raising a wrist cannot pull the waist or hem sideways.
export function fittedTorsoMesh(map:BodyMap,p:Profile,quality=24):Patch[]{
 const m=transformFor(map,p),axes=map.data?.axes;if(!m||!axes)return [];
 const ratio=clamp(axes.hipPx/axes.spanPx/.8,.82,1.22);
 if(Math.abs(ratio-1)<.0001&&distance(axes.across,axes.hipAxis)<.0001)return garmentMesh(map,p);
 const deform=(q:P):P=>{
  const t=clamp((q.y-p.shoulderY)/Math.max(1,p.hemY-p.shoulderY),0,1);
  const u=t*t*(3-2*t),center=apply(m,{x:p.centerX,y:q.y});
  const rest=apply(m,q),dx=rest.x-center.x,dy=rest.y-center.y;
  const ax=axes.across.x*(1-u)+axes.hipAxis.x*u,ay=axes.across.y*(1-u)+axes.hipAxis.y*u;
  const n=Math.hypot(ax,ay)||1,scale=1+(ratio-1)*u;
  const lateral=dx*axes.across.x+dy*axes.across.y;
  return {x:center.x+lateral*ax/n*scale,y:center.y+lateral*ay/n*scale};
 };
 const nx=Math.max(8,Math.min(24,Math.round(quality/2))),ny=nx*2;
 const rows=Array.from({length:ny+1},(_,y)=>Array.from({length:nx+1},(_,x)=>{
  const src={x:x*p.width/nx,y:y*p.height/ny};return {src,dst:deform(src)};
 }));
 const patches:Patch[]=[];
 for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
  const v=[rows[y][x],rows[y][x+1],rows[y+1][x+1],rows[y+1][x]];
  patches.push({src:v.map(q=>q.src) as Quad,dst:v.map(q=>q.dst) as Quad});
 }
 return patches;
}

function sleeveDeformer(map:BodyMap,p:Profile,side:Side){
 const m=transformFor(map,p),arm=map.data?.sleeves[side],spec=p.rig;
 if(!m||!arm?.upper||!spec)return null;
 const point=(q:[number,number]):P=>({x:(side==='left'?1-q[0]:q[0])*p.width,y:q[1]*p.height});
 const top=point(spec.top),pit=point(spec.pit),tip=p.cuffAnchors?.[side]??point(spec.cuff),root=apply(m,top);
 const vx=tip.x-top.x,vy=tip.y-top.y,length=Math.hypot(vx,vy)||1,ux=vx/length,uy=vy/length;
 const elbow=arm.upper.end,cuff=arm.lower?.end??elbow,short=map.fit.style==='short',partial=!short&&!arm.lower;
 const path=(t:number):P=>{
  if(short)return mix(root,cuff,t);
  if(partial)return mix(root,elbow,t*2);
  if(t<.42)return mix(root,mix(root,elbow,.84),t/.42);
  if(t>.58)return mix(mix(elbow,cuff,.16),cuff,(t-.58)/.42);
  const u=(t-.42)/.16;return mix(mix(mix(root,elbow,.84),elbow,u),mix(elbow,mix(elbow,cuff,.16),u),u);
 };
 const scale=map.data!.axes.spanPx*map.fit.width/100/p.shoulderWidth*map.fit.sleeveWidth/100;
 const deform=(q:P):P=>{
  if(short){
   // Rotate the sleeve around its seam. Blend only across the seam width,
   // keeping the outer sleeve and cuff together, including puff sleeves.
   const restTop=apply(m,top),restTip=apply(m,tip);
   const ax=restTip.x-restTop.x,ay=restTip.y-restTop.y;
   const target=arm.upper!.end,tx=target.x-restTop.x,ty=target.y-restTop.y;
   const a=Math.atan2(ty,tx)-Math.atan2(ay,ax),cs=Math.cos(a),sn=Math.sin(a);
   const scale=Math.hypot(tx,ty)/(Math.hypot(ax,ay)||1);
   const rest=apply(m,q),dx=rest.x-restTop.x,dy=rest.y-restTop.y;
   const rotated={x:restTop.x+scale*(cs*dx-sn*dy),y:restTop.y+scale*(sn*dx+cs*dy)};
   const v=q.y/p.height, t=clamp((v-spec.top[1])/Math.max(.01,spec.pit[1]-spec.top[1]),0,1);
   const seam=(spec.top[0]+(spec.pit[0]-spec.top[0])*t)*p.width;
   const outside=side==='right'?seam-q.x:q.x-(p.width-seam);
   const tipT=clamp((tip.y/p.height-spec.top[1])/Math.max(.01,spec.pit[1]-spec.top[1]),0,1);
   const tipSeam=(spec.top[0]+(spec.pit[0]-spec.top[0])*tipT)*p.width;
   const tipOutside=side==='right'?tipSeam-tip.x:tip.x-(p.width-tipSeam);
   const blendWidth=Math.max(1,Math.min(p.width*.10,tipOutside*.5));
   const u=clamp(outside/blendWidth,0,1),weight=u*u*(3-2*u);
   return mix(rest,rotated,weight);
  }
  const dx=q.x-top.x,dy=q.y-top.y,t=(dx*ux+dy*uy)/length,cross=-dx*uy+dy*ux;
  const center=path(t),a=path(t-.001),b=path(t+.001),n=distance(a,b)||1;
  const target={x:center.x-(b.y-a.y)/n*cross*scale,y:center.y+(b.x-a.x)/n*cross*scale};
  const u=clamp(t/.10,0,1),blend=u*u*(3-2*u);
  return mix(apply(m,q),target,blend);
 };
 return {m,top,pit,tip,deform,partial,project:(q:P)=>((q.x-top.x)*ux+(q.y-top.y)*uy)/length};
}
export function articulatedSleeveMesh(map:BodyMap,p:Profile,side:Side,quality=32):Patch[]{
 const rig=sleeveDeformer(map,p,side);if(!rig)return [];
 const nx=Math.max(24,quality),ny=Math.max(24,Math.round(nx*p.height/p.width));
 const out:Patch[]=[];
 const rows=Array.from({length:ny+1},(_,y)=>Array.from({length:nx+1},(_,x)=>{
  const src={x:x*p.width/nx,y:y*p.height/ny};return {src,dst:rig.deform(src)};
 }));
 for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
  const v=[rows[y][x],rows[y][x+1],rows[y+1][x+1],rows[y+1][x]];
  if(rig.partial&&v.some(q=>rig.project(q.src)>.5))continue;
  out.push({src:v.map(q=>q.src) as Quad,dst:v.map(q=>q.dst) as Quad});
 }
 return out;
}
// No mesh may bridge a fixed torso pit to a moving sleeve edge.
// The sleeve overlaps the existing shoulder cloth at its pivot instead.
export function sleeveRootBridge(_map:BodyMap,_p:Profile,_side:Side):Patch[]{return [];}
