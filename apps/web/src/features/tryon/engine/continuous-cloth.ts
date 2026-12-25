import type {BodyMap,P} from './mapping';
import type {Side} from './garment';
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
const sub=(a:P,b:P):P=>({x:a.x-b.x,y:a.y-b.y});
const add=(a:P,b:P):P=>({x:a.x+b.x,y:a.y+b.y});
const mul=(a:P,n:number):P=>({x:a.x*n,y:a.y*n});
const dot=(a:P,b:P)=>a.x*b.x+a.y*b.y;
const norm=(a:P)=>Math.hypot(a.x,a.y);
const unit=(a:P):P=>mul(a,1/(norm(a)||1));
const mix=(a:P,b:P,t:number):P=>add(a,mul(sub(b,a),t));
// Estimate body scale from the torso and hips, with a slow shoulder calibration.
// Repeated renders of the same pose do not advance the filter.
export class TorsoScale {
 private last=-Infinity;
 private key='';
 private ratio=0;
 private value=0;
 update(map:BodyMap):number|undefined{
  if(!map.data)return undefined;
  const a=map.data.axes,t=map.timestampMs,key=map.source.width+'x'+map.source.height;
  const proxy=.40*a.torsoPx/1.3+.60*a.hipPx/.85;
  if(!Number.isFinite(proxy)||proxy<=0)return a.spanPx;
  if(key!==this.key||t<this.last||t-this.last>1000||!this.ratio){
   this.key=key;this.last=t;this.ratio=a.spanPx/proxy;this.value=a.spanPx;
  }else if(t>this.last){
   const dt=clamp(t-this.last,0,100);
   const down=(side:Side)=>{
    const u=map.data!.sleeves[side].upper;
    if(!u)return false;
    const v=unit(sub(u.end,u.start));
    return dot(v,a.down)>.72;
   };
   if(down('left')&&down('right')){
    const observed=clamp(a.spanPx/proxy,this.ratio*.90,this.ratio*1.10);
    this.ratio+=(observed-this.ratio)*(1-Math.exp(-dt/12000));
   }
   const predicted=proxy*this.ratio;
   const target=.92*predicted+.08*clamp(a.spanPx,predicted*.95,predicted*1.05);
   this.value+=(target-this.value)*(1-Math.exp(-dt/180));
   this.last=t;
  }
  return this.value;
 }
}

// Smooth, arc-length-like path through the elbow. Extrapolation is intentional
// for the edge of a cuff and keeps the fabric from folding back on itself.
export function sleevePath(root:P,elbow:P,end:P,bent:boolean){
 const l1=norm(sub(elbow,root)),l2=norm(sub(end,elbow));
 if(!bent||l1<1||l2<1){
  const d=sub(end,root);return (t:number)=>add(root,mul(d,t));
 }
 const split=clamp(l1/(l1+l2),.28,.72),r=Math.min(l1,l2)*.24;
 const v1=unit(sub(elbow,root)),v2=unit(sub(end,elbow));
 const before=sub(elbow,mul(v1,r)),after=add(elbow,mul(v2,r));
 const lo=split*(1-r/l1),hi=split+(1-split)*r/l2;
 return (t:number):P=>{
  if(t<lo)return mix(root,before,t/lo);
  if(t>hi)return mix(after,end,(t-hi)/(1-hi));
  const u=(t-lo)/(hi-lo);
  return mix(mix(before,elbow,u),mix(elbow,after,u),u);
 };
}
