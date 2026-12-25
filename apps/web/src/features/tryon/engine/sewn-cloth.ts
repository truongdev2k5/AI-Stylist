import type {Garment,Side} from './garment';
import type {BodyMap,P} from './mapping';
import type {Patch} from './mesh';
import type {ClothRenderer} from './cloth-renderer';
import {sleevePath} from './continuous-cloth';
import type {RigSpec} from './rig';
const clamp=(v:number,a=0,b=1)=>Math.max(a,Math.min(b,v));
const mix=(a:P,b:P,t:number):P=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
const add=(a:P,b:P):P=>({x:a.x+b.x,y:a.y+b.y});
const mul=(a:P,t:number):P=>({x:a.x*t,y:a.y*t});
const sub=(a:P,b:P):P=>({x:a.x-b.x,y:a.y-b.y});
const unit=(v:P):P=>mul(v,1/(Math.hypot(v.x,v.y)||1));
const smooth=(t:number)=>{t=clamp(t);return t*t*(3-2*t);};
type Chart={top:P;pit:P;outer:P[];inner:P[];limits:{lo:number;hi:number}[];texture:HTMLCanvasElement};
type Atlas={spec:RigSpec;edges:Record<Side,number[]>;sides:Record<Side,Chart>};
const cache=new WeakMap<Garment,Atlas>();
function atlas(g:Garment):Atlas{
 const hit=cache.get(g);if(hit)return hit;
 const p=g.profile,w=p.width,h=p.height;
 const id=g.catalogId??g.name;
 const s:RigSpec={...p.rig!,pit:[...p.rig!.pit]};
 const d=g.image.getContext('2d')!.getImageData(0,0,w,h).data;
 const solid=(x:number,y:number)=>x>=0&&x<w&&y>=0&&y<h&&d[(Math.round(y)*w+Math.round(x))*4+3]>64;
 const core=Array.from({length:h},(_,y)=>{
  const cx=Math.round(p.centerX);if(!solid(cx,y))return null;
  let lo=cx,hi=cx;while(solid(lo-1,y))lo--;while(solid(hi+1,y))hi++;
  let l=lo-1,r=hi+1;while(l>=0&&!solid(l,y))l--;while(r<w&&!solid(r,y))r++;
  return {lo,hi,split:l>=0&&r<w&&lo-l>w*.008&&r-hi>w*.008};
 });
 // A visible source armpit gap is a stronger anchor than an approximate
 // annotation. This prevents detached sleeve remnants on long tunics.
 for(let y=Math.ceil((s.top[1]+.045)*h);id!=='28'&&y<s.pit[1]*h;y++){
  const r=core[y];if(r?.split&&core[y+1]?.split&&core[y+2]?.split&&r.lo>w*.12&&r.lo<w*.4){
   s.pit=[(r.lo+w-1-r.hi)/2/w,y/h];break;
  }
 }
 const edges={right:[],left:[]} as Record<Side,number[]>;
 for(let y=0;y<h;y++){
  const v=y/h;
  const f=v<s.pit[1]?s.top[0]+(s.pit[0]-s.top[0])*clamp((v-s.top[1])/(s.pit[1]-s.top[1])):
   s.pit[0]+(s.hemX-s.pit[0])*clamp((v-s.pit[1])/(p.hemY/h-s.pit[1]));
  let lo=f*w,hi=(1-f)*w;
  const r=core[y];if(id!=='28'&&v>s.pit[1]&&r?.split){lo=Math.max(lo,r.lo-.5);hi=Math.min(hi,r.hi+.5);}
  if(v>=s.top[1]&&v<=s.pit[1]){
   let l=Math.round(lo),r=Math.round(hi);
   while(l<p.centerX&&!solid(l,y))l++;
   while(r>p.centerX&&!solid(r,y))r--;
   if(l<p.centerX)lo=Math.max(lo,l);
   if(r>p.centerX)hi=Math.min(hi,r);
  }
  edges.right.push(lo);edges.left.push(hi);
 }
 const sides={} as Record<Side,Chart>;
 for(const side of ['right','left'] as const){
  const right=side==='right',sign=right?-1:1;
  const top={x:(right?s.top[0]:1-s.top[0])*w,y:s.top[1]*h};
  if(id!=='17')for(let y=0;y<h*.35;y++)if(solid(top.x,y)){top.y=y;break;}
  const pit={x:(right?s.pit[0]:1-s.pit[0])*w,y:s.pit[1]*h};
  const cuffY=p.cuffAnchors?.[side]?.y??s.cuff[1]*h;
  const cuffOuter=s.cuffEdge?{x:(right?s.cuffEdge[0][0]:1-s.cuffEdge[0][0])*w,y:s.cuffEdge[0][1]*h}:null;
  const cuffInner=s.cuffEdge?{x:(right?s.cuffEdge[1][0]:1-s.cuffEdge[1][0])*w,y:s.cuffEdge[1][1]*h}:null;
  const outer:P[]=[],inner:P[]=[];
  const bounds=(y:number)=>{
   const yy=clamp(Math.round(y),0,h-1),edge=edges[side][yy];let lo=w,hi=-1;
   for(let x=0;x<w;x++)if((right?x<=edge:x>=edge)&&solid(x,yy)){lo=Math.min(lo,x);hi=Math.max(hi,x);}
   if(hi<lo){const x=(right?s.cuff[0]:1-s.cuff[0])*w;return {o:x-sign*w*.04,i:x+sign*w*.04};}
   return {o:right?lo:hi,i:right?hi:lo};
  };
  for(let i=0;i<=80;i++){
   const u=i/80,endY=cuffOuter&&cuffInner?(cuffOuter.y+cuffInner.y)/2:cuffY;
   const center=(top.y+pit.y)/2+(endY-(top.y+pit.y)/2)*u;
   const spread=id==='28'?.08:1;
   const delta=(pit.y-top.y)*spread*(1-smooth(u/(s.style==='long'?.30:.70)))+(cuffOuter&&cuffInner?(cuffInner.y-cuffOuter.y)*smooth((u-.65)/.35):0);
   const yo=center-delta/2,yi=center+delta/2;
   const bo=bounds(yo),bi=bounds(yi),blend=smooth(u/.14);
   const o={x:top.x+(bo.o-top.x)*blend,y:yo},innerPoint={x:pit.x+(bi.i-pit.x)*blend,y:yi};
   if(cuffOuter)o.x+=(cuffOuter.x-o.x)*smooth((u-.8)/.2);
   if(cuffInner)innerPoint.x+=(cuffInner.x-innerPoint.x)*smooth((u-.8)/.2);
   outer.push(o);inner.push(innerPoint);
  }
  const limits=Array.from({length:h},(_,y)=>{const b=bounds(y);return {lo:Math.min(b.o,b.i),hi:Math.max(b.o,b.i)};});
  // Unwrap the existing sleeve into a bounded chart. Transparent edge
  // samples use the nearest photographed fabric on the same source row.
  // The original asset and the torso pixels are never altered.
  const texture=document.createElement('canvas');texture.width=512;texture.height=128;
  const tc=texture.getContext('2d')!,td=tc.createImageData(texture.width,texture.height);
  const at=(arr:P[],u:number)=>{const k=clamp(u)*80,i=Math.min(79,Math.floor(k));return mix(arr[i],arr[i+1],k-i);};
  for(let x=0;x<texture.width;x++)for(let y=0;y<texture.height;y++){
   const u=x/(texture.width-1),v=y/(texture.height-1),q=mix(at(outer,u),at(inner,u),v);
   if(id==='52'||id==='55')q.y-=h*.035*(1-smooth(u/.25))*smooth((v-.35)/.65);
   let yy=clamp(Math.round(q.y),0,h-1),lim=limits[yy];
   const sleeveX=clamp(Math.round(q.x),Math.ceil(lim.lo+1),Math.floor(lim.hi-1));
   const joinBlend=(id==='52'||id==='55')?1-smooth(u/.35):0;
   const joinX=edges[side][yy]+(right?-w*.045:w*.045);
   let xx=clamp(Math.round(sleeveX+(joinX-sleeveX)*joinBlend),0,w-1);
   let si=(yy*w+xx)*4;
   if(d[si+3]<200){
    for(let r=1;r<w*.22;r++){
     const a=xx-r,b=xx+r;
     if(a>=lim.lo&&d[(yy*w+a)*4+3]>=200){xx=a;break;}
     if(b<=lim.hi&&d[(yy*w+b)*4+3]>=200){xx=b;break;}
    }
    si=(yy*w+xx)*4;
   }
   const di=(y*texture.width+x)*4;
   td.data[di]=d[si];td.data[di+1]=d[si+1];td.data[di+2]=d[si+2];td.data[di+3]=255;
  }
  tc.putImageData(td,0,0);
  sides[side]={top,pit,outer,inner,limits,texture};
 }
 const out={spec:s,edges,sides};cache.set(g,out);return out;
}
function meshGrid(nx:number,ny:number,point:(u:number,v:number)=>{src:P;dst:P}):Patch[]{
 const rows=Array.from({length:nx+1},(_,x)=>Array.from({length:ny+1},(_,y)=>point(x/nx,y/ny)));
 const mesh:Patch[]=[];
 for(let x=0;x<nx;x++)for(let y=0;y<ny;y++){
  const q=[rows[x][y],rows[x+1][y],rows[x+1][y+1],rows[x][y+1]];
  mesh.push({src:q.map(p=>p.src) as Patch['src'],dst:q.map(p=>p.dst) as Patch['dst']});
 }return mesh;
}
const seamLayers=new WeakMap<CanvasRenderingContext2D,HTMLCanvasElement>();
// Close only narrow breaks beside the armpit, using fabric pixels from both
// sides of the same row. The torso silhouette and source artwork stay intact.
function closeSmallUnderarmGaps(ctx:CanvasRenderingContext2D,centers:P[],span:number){
 const maxGap=Math.max(3,Math.round(span*.31));
 for(const center of centers){
  const x0=Math.max(0,Math.floor(center.x-span*.28)),y0=Math.max(0,Math.floor(center.y-span*.24));
  const x1=Math.min(ctx.canvas.width,Math.ceil(center.x+span*.28)),y1=Math.min(ctx.canvas.height,Math.ceil(center.y+span*.24));
  const width=x1-x0,height=y1-y0;if(width<3||height<1)continue;
  const image=ctx.getImageData(x0,y0,width,height),src=image.data,dst=new Uint8ClampedArray(src);
  for(let y=0;y<height;y++)for(let x=1;x<width-1;x++){
   if(y0+y<center.y-span*.10||y0+y>center.y+span*.16)continue;
   const at=(y*width+x)*4;if(src[at+3]>=220)continue;
   let left=x-1,right=x+1;
   while(left>=0&&x-left<=maxGap&&src[(y*width+left)*4+3]<200)left--;
   while(right<width&&right-x<=maxGap&&src[(y*width+right)*4+3]<200)right++;
   if(left<0||right>=width||right-left-1>maxGap||src[(y*width+left)*4+3]<200||src[(y*width+right)*4+3]<200)continue;
   const a=(y*width+left)*4,b=(y*width+right)*4,t=(x-left)/(right-left);
   for(let c=0;c<3;c++)dst[at+c]=Math.round(src[a+c]*(1-t)+src[b+c]*t);
   dst[at+3]=255;
  }
  image.data.set(dst);ctx.putImageData(image,x0,y0);
 }
}
export function renderSewn(ctx:CanvasRenderingContext2D,g:Garment,map:BodyMap,gpu:ClothRenderer,span?:number){
 if(!map.data||!g.profile.rig)return;
 const p=g.profile,a=map.data.axes,m=atlas(g),s=m.spec,w=p.width,h=p.height,bspan=span??a.spanPx;
 const shirt=g.catalogId??g.name;
 const repair=shirt==='52'||shirt==='55';
 let target=ctx;
 if(repair){
  let layer=seamLayers.get(ctx);
  if(!layer){layer=document.createElement('canvas');seamLayers.set(ctx,layer);}
  if(layer.width!==ctx.canvas.width||layer.height!==ctx.canvas.height){layer.width=ctx.canvas.width;layer.height=ctx.canvas.height;}
  target=layer.getContext('2d',{willReadFrequently:true})!;target.clearRect(0,0,layer.width,layer.height);
 }
 const seamCenters:P[]=[];
 const sx=bspan*(shirt==='17'?1.06:1.28)*map.fit.width/130/(w*(1-2*s.top[0]));
 // One shared armhole edge belongs to both charts. No copied fabric patch.
 const bodyPoint=(q:P):P=>{
  const y=q.y,top=s.top[1]*h,pit=s.pit[1]*h,hem=p.hemY;
  const high=(g.catalogId==='11'||g.name==='11')?-.40:-.29;
  let dy=y<=top?bspan*(high+(-.19-high)*y/Math.max(1,top)):
   y<=pit?bspan*(-.19+.46*(y-top)/(pit-top)):
   bspan*.27+(a.torsoPx*map.fit.length/100-bspan*.27-bspan*.22)*(y-pit)/(hem-pit);
  const shoulderSpread=shirt==='17'?1+.24*(1-smooth((y-top)/Math.max(1,pit-top))):1;
  return add(add(a.shoulder,mul(a.across,(q.x-p.centerX)*sx*shoulderSpread)),mul(a.down,dy));
 };
 const mesh:Patch[]=[];
 for(const side of ['right','left'] as const){
  const c=m.sides[side],arm=map.data.sleeves[side];if(!arm.upper)continue;
  if(repair){const iy=clamp(Math.round(c.pit.y),0,h-1);seamCenters.push(bodyPoint({x:m.edges[side][iy],y:c.pit.y}));}
  const sign=side==='left'?1:-1;
  const path=sleevePath(arm.upper.start,arm.upper.end,arm.lower?.end??arm.upper.end,!!arm.lower);
  const cap=s.style==='short'?.65:.27;
  const partial=s.style==='long'&&!arm.lower;
  const sleevePoint=(u:number,v:number)=>{
   const src={x:u*c.texture.width,y:v*c.texture.height},t=partial?u/.54:u;
   const center=path(t),dir=unit(sub(path(t+.001),path(t-.001))),normal=mul({x:dir.y,y:-dir.x},sign);
   const puff=(g.catalogId==='07'||g.name==='07')?.065*Math.sin(Math.PI*u):0;
   const broadCuff=s.cuffEdge?.[0]&&['52','54','55'].includes(shirt)? .075*smooth((u-.68)/.32):0;
   const underarmFullness=(shirt==='52'?.04:shirt==='55'?.055:['28','31'].includes(shirt)?.035:0)*(1-smooth(u/.35));
   const radius=bspan*map.fit.sleeveWidth/100*((s.style==='short'?.18-.02*u:.19-.075*u)+puff+broadCuff+underarmFullness);
   const lowered=Math.max(0,dir.y);
   const flare=['01','11','31'].includes(shirt)?bspan*.055*lowered*Math.sin(Math.PI*u):0;
   const coverFactor=shirt==='52'?.065:shirt==='55'?.08+.07*lowered:shirt==='28'?.07:shirt==='31'?.055:0;
   const underCover=bspan*coverFactor*smooth(u/.18)*(1-smooth((u-.70)/.30))*smooth((v-.35)/.65);
   const tube=add(add(center,mul(normal,flare)),mul(normal,radius*(1-2*v)-underCover));
   const seamTop=shirt==='31'?s.top[1]*h:c.top.y;
   const seamY=seamTop+(c.pit.y-seamTop)*v;
   const seamX=m.edges[side][clamp(Math.round(seamY),0,h-1)];
   const start=bodyPoint({x:seamX,y:seamY});
   const startTube=add(path(0),mul(normal,radius*(1-2*v)));
   const dst=add(tube,mul(sub(start,startTube),1-smooth(u/cap)));
   return {src,dst};
  };
  const sleeveMesh=meshGrid(80,12,sleevePoint).filter((_,i)=>!partial||Math.floor(i/12)/80<=.54);
  target.drawImage(gpu.render(c.texture,sleeveMesh,ctx.canvas.width,ctx.canvas.height),0,0);
 }
 // The torso keeps its original side and hem silhouette; only the armhole
 // chart coordinates move to share the sleeve root.
 mesh.push(...meshGrid(30,100,(u,v)=>{
  const y=v*h,iy=clamp(Math.round(y),0,h-1);
  const lo=m.edges.right[iy],hi=m.edges.left[iy],src={x:lo+(hi-lo)*u,y};
  return {src,dst:bodyPoint(src)};
 }));
 target.drawImage(gpu.render(g.image,mesh,ctx.canvas.width,ctx.canvas.height),0,0);
 if(repair){closeSmallUnderarmGaps(target,seamCenters,bspan);ctx.drawImage(target.canvas,0,0);}
}
