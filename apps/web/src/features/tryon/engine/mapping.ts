// Pixel coordinates in the original camera image. The display alone can mirror them.
import type {PoseFrame} from './pose-data.ts';
export type P={x:number;y:number};
export type Fit={width:number;length:number;sleeveWidth:number;style:'long'|'short'};
export const baseFit:Fit={width:130,length:105,sleeveWidth:100,style:'long'};
const sub=(a:P,b:P):P=>({x:a.x-b.x,y:a.y-b.y});
const move=(a:P,d:P,s:number):P=>({x:a.x+s*d.x,y:a.y+s*d.y});
const mix=(a:P,b:P,t=.5)=>move(a,sub(b,a),t);
const len=(d:P)=>Math.hypot(d.x,d.y);
const unit=(d:P)=>({x:d.x/len(d),y:d.y/len(d)});
const dot=(a:P,b:P)=>a.x*b.x+a.y*b.y;
const perp=(d:P)=>({x:-d.y,y:d.x});
const deg=180/Math.PI;
const angle=(d:P)=>Math.atan2(d.y,d.x)*deg;
const distance=(a:P,b:P)=>len(sub(a,b));
const clamp=(n:number,l:number,h:number)=>Math.min(h,Math.max(l,n));
function strip(a:P,b:P,ra:number,rb:number) {
  const d=unit(sub(b,a)),n=perp(d);
  return {start:a,end:b,lengthPx:distance(a,b),directionDeg:angle(d),radiusStart:ra,radiusEnd:rb,
    polygon:[move(a,n,-ra),move(b,n,-rb),move(b,n,rb),move(a,n,ra)]};
}
type Strip=ReturnType<typeof strip>;
type Sleeve={state:'missing'|'partial'|'complete';upper:Strip|null;lower:Strip|null;bendDeg:number|null;cuff:P|null};
function sleeve(s:P,e:P|null,w:P|null,span:number,fit:Fit):Sleeve {
  const size=span*fit.sleeveWidth/100;
  const ok=(a:P,b:P)=>distance(a,b)>.045*span&&distance(a,b)<1.65*span;
  if(!e||!ok(s,e))return {state:'missing',upper:null,lower:null,bendDeg:null,cuff:null};
  const validWrist=w&&ok(e,w)?w:null;
  const bendDeg=validWrist?Math.acos(clamp(dot(unit(sub(e,s)),unit(sub(validWrist,e))),-1,1))*deg:null;
  if(fit.style==='short'){
    const cuff=mix(s,e,.62);
    return {state:'complete',upper:strip(s,cuff,.164*size,.14*size),lower:null,cuff,bendDeg};
  }
  const upper=strip(s,e,.164*size,.117*size);
  return validWrist?{state:'complete',upper,lower:strip(e,validWrist,.117*size,.087*size),bendDeg,cuff:validWrist}
    :{state:'partial',upper,lower:null,bendDeg:null,cuff:null};
}
export type Block='absent'|'torso'|'turned'|'unknown'|'geometry'|'stale';
export function buildMap(f:PoseFrame,fit:Fit=baseFit,now=f.timestampMs){
  const {width:w,height:h}=f.source;
  const base={schemaVersion:1,timestampMs:f.timestampMs,source:f.source,space:'source-px',fit};
  const block=(reason:Block)=>({...base,reason,data:null});
  if(!Number.isFinite(now-f.timestampMs)||now-f.timestampMs>500||now<f.timestampMs)return block('stale');
  if(!f.validAll)return block('absent');
  const at=(i:number)=>{
    const p=f.landmarks[i];
    return p&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1?{x:p.x*w,y:p.y*h}:null;
  };
  const L=at(11),R=at(12),HL=at(23),HR=at(24);
  if(!L||!R||!HL||!HR)return block('torso');
  if(f.facing!=='front')return block(f.facing==='turned'?'turned':'unknown');
  const shoulder=mix(L,R),hip=mix(HL,HR),center=mix(shoulder,hip);
  const span=distance(L,R),hips=distance(HL,HR),height=distance(shoulder,hip);
  if(![span,hips,height,w,h].every(Number.isFinite)||w<=0||h<=0||span<Math.max(12,.045*Math.min(w,h))
    ||hips<span*.24||hips>span*1.6||height<span*.55||height>span*2.9)return block('geometry');
  const across=unit(sub(L,R)),down=unit(sub(hip,shoulder)),hipAxis=unit(sub(HL,HR));
  if(across.x<=0||down.y<.35||dot(perp(across),down)<.55||dot(hipAxis,across)<.6||dot(perp(hipAxis),down)<.55)return block('geometry');
  const axes={center,shoulder,hip,across,down,hipAxis,shoulderDeg:angle(across),tiltDeg:angle(down)-90,spanPx:span,hipPx:hips,torsoPx:height};
  const half=span*fit.width/200;
  const hem=mix(shoulder,hip,fit.length/100);
  const row=(t:number,x:number)=>move(mix(shoulder,hip,t),unit(mix(across,hipAxis,clamp(t,0,1))),x);
  const side=(sign:number)=>({
    collar:move(move(shoulder,across,sign*.194*span),down,-.145*span),
    shoulder:move(move(shoulder,across,sign*half),down,-.096*span),
    armpit:row(.235,sign*half*.94),
    waist:row(.64,sign*Math.max(half*.87,hips*.59)),
    hem:move(hem,hipAxis,sign*Math.max(half*.94,hips*.64))
  });
  const left=side(1),right=side(-1),neck=move(shoulder,down,.008*span);
  const outline=[neck,left.collar,left.shoulder,left.armpit,left.waist,left.hem,hem,right.hem,right.waist,right.armpit,right.shoulder,right.collar];
  const sleeves={left:sleeve(L,at(13),at(15),span,fit),right:sleeve(R,at(14),at(16),span,fit)};
  const armAnchors=(arm:Sleeve)=>({
    elbow:arm.upper&&fit.style==='long'?arm.upper.end:null,cuff:arm.cuff,
    cuffEdges:arm.cuff?(arm.lower??arm.upper)!.polygon.slice(1,3):null
  });
  const anchors={neck,hem,left:{...left,...armAnchors(sleeves.left)},right:{...right,...armAnchors(sleeves.right)}};
  const bounds=[...outline];
  for(const sleeve of Object.values(sleeves)){
    for(const segment of [sleeve.upper,sleeve.lower])if(segment){
      bounds.push(...segment.polygon);
      const {start:p,radiusStart:r}=segment;
      bounds.push({x:p.x-r,y:p.y-r},{x:p.x+r,y:p.y+r});
    }
  }
  const clipped=bounds.some(p=>p.x<0||p.x>w||p.y<0||p.y>h);
  const complete=sleeves.left.state==='complete'&&sleeves.right.state==='complete';
  return {...base,reason:null,data:{axes,anchors,outline,sleeves,clipped,complete,ready:complete&&!clipped}};
}
export type BodyMap=ReturnType<typeof buildMap>;
export function motion(a:BodyMap|null,b:BodyMap):number|null{
  if(!a?.data||!b.data||b.timestampMs-a.timestampMs>250||a.source.width!==b.source.width||a.source.height!==b.source.height)return null;
  const prev=a.data.outline;
  return b.data.outline.reduce((sum,p,i)=>sum+distance(prev[i],p),0)/prev.length;
}
export type MapSample={ms:number;ready:boolean;torso:boolean;movement:number|null;errorPx:number|null};
export function mapStats(samples:MapSample[]){
  const times=samples.map(s=>s.ms).sort((a,b)=>a-b);
  const avg=(values:number[])=>values.length?values.reduce((a,b)=>a+b,0)/values.length:null;
  const pct=(k:'ready'|'torso')=>samples.length?100*samples.filter(s=>s[k]).length/samples.length:0;
  return {count:samples.length,meanMs:avg(times),p95Ms:times.length?times[Math.ceil(.95*times.length)-1]:null,
    readyPct:pct('ready'),torsoPct:pct('torso'),motionPx:avg(samples.flatMap(s=>s.movement??[])),offsetPx:avg(samples.flatMap(s=>s.errorPx??[]))};
}
// Mean shift introduced by smoothing at the four torso joints. No ground-truth labels.
export function offset(f:PoseFrame){
  const out:number[]=[];
  for(const i of [11,12,23,24]){
    const a=f.landmarks[i],b=f.rawLandmarks[i];
    if(a&&b)out.push(Math.hypot((a.x-b.x)*f.source.width,(a.y-b.y)*f.source.height));
  }
  return out.length===4?out.reduce((a,b)=>a+b,0)/4:null;
}
