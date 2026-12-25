export type Joint = { x: number; y: number; z: number; visibility: number };
export type Points = (Joint | null)[];
export type Facing = 'front' | 'turned' | 'unknown';
export const UPPER = [11,12,13,14,15,16,23,24] as const;
export const TORSO = [11,12,23,24] as const;
export const UPPER_BONES = [[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24]];
export const ALL_BONES = [[0,1],[1,2],[2,3],[3,7],[0,4],[4,5],[5,6],[6,8],[9,10],...UPPER_BONES,[15,17],[15,19],[15,21],[17,19],[16,18],[16,20],[16,22],[18,20],[23,25],[25,27],[27,29],[29,31],[27,31],[24,26],[26,28],[28,30],[30,32],[28,32]];
export const LABELS: Record<number,string> = {11:'Vai T',12:'Vai P',13:'Khuỷu T',14:'Khuỷu P',15:'Cổ tay T',16:'Cổ tay P',23:'Hông T',24:'Hông P'};
export function valid(p: Joint | null | undefined, threshold=.55): p is Joint {
  return !!p && [p.x,p.y,p.z,p.visibility].every(Number.isFinite) && p.visibility >= threshold && p.x>=0 && p.x<=1 && p.y>=0 && p.y<=1;
}
export function normalize(points: readonly Joint[], threshold=.55): Points {
  return Array.from({length:33},(_,i)=>valid(points[i],threshold)?{...points[i]}:null);
}
const mid = (a:Joint,b:Joint) => ({x:(a.x+b.x)/2,y:(a.y+b.y)/2,z:(a.z+b.z)/2,visibility:Math.min(a.visibility,b.visibility)});
const dist = (a:Joint,b:Joint,w:number,h:number) => Math.hypot((a.x-b.x)*w,(a.y-b.y)*h);
export type Measures = { shoulderPx:number|null; hipPx:number|null; torsoPx:number|null; leftUpperPx:number|null; leftLowerPx:number|null; rightUpperPx:number|null; rightLowerPx:number|null; shoulderTorsoRatio:number|null; shoulderMid:Joint|null; hipMid:Joint|null };
export function measure(p:Points,w:number,h:number):Measures{
  const [a,b,l,r,u,v,c,d]=UPPER.map(i=>p[i]);
  const span=(x:Joint|null,y:Joint|null)=>x&&y?dist(x,y,w,h):null;
  const shoulderMid=a&&b?mid(a,b):null, hipMid=c&&d?mid(c,d):null;
  const shoulderPx=span(a,b),torsoPx=span(shoulderMid,hipMid);
  return {shoulderPx,hipPx:span(c,d),torsoPx,leftUpperPx:span(a,l),leftLowerPx:span(l,u),rightUpperPx:span(b,r),rightLowerPx:span(r,v),shoulderTorsoRatio:shoulderPx!==null&&torsoPx&&torsoPx>1?shoulderPx/torsoPx:null,shoulderMid,hipMid};
}
// Anatomical left is normally screen-right in an unmirrored front-facing camera.
export function facing(p:Points,world:readonly Joint[]):{state:Facing; shoulderYawDeg:number|null}{
  const a=p[11],b=p[12],wa=world[11],wb=world[12];
  if(!a||!b||!wa||!wb||![wa.x,wa.z,wb.x,wb.z].every(Number.isFinite))return {state:'unknown',shoulderYawDeg:null};
  const dx=wa.x-wb.x,dz=wa.z-wb.z;
  if(Math.hypot(dx,dz)<.05)return {state:'unknown',shoulderYawDeg:null};
  const yaw=Math.atan2(Math.abs(dz),Math.abs(dx))*180/Math.PI;
  return {state:a.x>b.x&&yaw<=30?'front':'turned',shoulderYawDeg:yaw};
}
export class JointSmoother {
  private previous:Points=[];
  private rawPrevious:Points=[];
  private velocity:number[]=[];
  private at=-Infinity;
  reset(){this.previous=[];this.rawPrevious=[];this.velocity=[];this.at=-Infinity;}
  update(raw:Points,time:number,tauMs:number):Points{
    const dt=time-this.at;
    const fresh=dt<=0||dt>250;
    const a=raw[11],b=raw[12];
    const span=a&&b?Math.max(.05,Math.hypot(a.x-b.x,a.y-b.y)):.2;
    const speeds:number[]=[];
    const next=raw.map((p,i)=>{
      if(!p){speeds[i]=0;return null;}
      const last=this.previous[i];
      const prev=this.rawPrevious[i];
      const measured=!fresh&&prev?Math.hypot(p.x-prev.x,p.y-prev.y)/span*1000/dt:0;
      const blend=fresh?1:1-Math.exp(-dt/45);
      const speed=(this.velocity[i]??0)*(1-blend)+measured*blend;
      speeds[i]=speed;
      if(!last||fresh||tauMs<=0)return {...p};
      // Suppress small stationary noise and respond faster to deliberate motion.
      const adaptiveTau=tauMs/(1+Math.max(0,speed-.35)*2);
      const responsive=1-Math.exp(-dt/adaptiveTau);
      const mix=(a:number,b:number)=>a+(b-a)*responsive;
      return {...p,x:mix(last.x,p.x),y:mix(last.y,p.y),z:mix(last.z,p.z)};
    });
    this.previous=next;this.rawPrevious=raw;this.velocity=speeds;this.at=time;return next;
  }
}
export function meanMotion(a:Points,b:Points,w:number,h:number):number|null{
  const values=UPPER.flatMap(i=>a[i]&&b[i]?[dist(a[i]!,b[i]!,w,h)]:[]);
  return values.length?values.reduce((s,n)=>s+n,0)/values.length:null;
}
export type PoseFrame = {
  schemaVersion:1; timestampMs:number; source:{width:number;height:number;mirrored:false};
  landmarks:Points; rawLandmarks:Points; validUpper:number; validAll:number; torsoReady:boolean; upperReady:boolean;
  facing:Facing; shoulderYawDeg:number|null; measures:Measures; rawMotionPx:number|null; smoothMotionPx:number|null;
};
export class PoseProcessor {
  private smooth=new JointSmoother();
  private rawPrevious:Points=[];private previous:Points=[];private last=-Infinity;
  reset(){this.smooth.reset();this.rawPrevious=[];this.previous=[];this.last=-Infinity;}
  process(points:readonly Joint[],world:readonly Joint[],w:number,h:number,now:number,tauMs:number,threshold=.55):PoseFrame{
    if(now-this.last>250)this.reset();
    const raw=normalize(points,threshold),landmarks=this.smooth.update(raw,now,tauMs), orientation=facing(raw,world);
    const frame:PoseFrame={schemaVersion:1,timestampMs:now,source:{width:w,height:h,mirrored:false},landmarks,rawLandmarks:raw,
      validUpper:UPPER.filter(i=>!!landmarks[i]).length,validAll:landmarks.filter(Boolean).length,torsoReady:TORSO.every(i=>!!landmarks[i]),upperReady:UPPER.every(i=>!!landmarks[i]),
      facing:orientation.state,shoulderYawDeg:orientation.shoulderYawDeg,measures:measure(landmarks,w,h),
      rawMotionPx:meanMotion(this.rawPrevious,raw,w,h),smoothMotionPx:meanMotion(this.previous,landmarks,w,h)};
    this.rawPrevious=raw;this.previous=landmarks;this.last=now;
    return frame;
  }
}
export type Sample={ms:number;upperReady:boolean;front:boolean;rawMotionPx:number|null;smoothMotionPx:number|null};
export function summarize(samples:Sample[],elapsedMs:number){
  const mean=(values:number[])=>values.length?values.reduce((a,b)=>a+b,0)/values.length:null;
  const sorted=samples.map(s=>s.ms).sort((a,b)=>a-b);
  return {count:samples.length,fps:elapsedMs>0?samples.length*1000/elapsedMs:0,meanMs:mean(sorted),p95Ms:sorted.length?sorted[Math.ceil(sorted.length*.95)-1]:null,
    upperPct:samples.length?100*samples.filter(s=>s.upperReady).length/samples.length:0,frontPct:samples.length?100*samples.filter(s=>s.front).length/samples.length:0,
    rawMotionPx:mean(samples.flatMap(s=>s.rawMotionPx===null?[]:[s.rawMotionPx])),smoothMotionPx:mean(samples.flatMap(s=>s.smoothMotionPx===null?[]:[s.smoothMotionPx]))};
}
