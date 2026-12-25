import {buildMap,mapStats,motion,offset,type MapSample,type BodyMap,type Fit} from './mapping';
import { useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { loadPoseEngine, type Delegate } from './pose-engine';
import { PoseProcessor, summarize, type PoseFrame, type Sample } from './pose-data';
import {FrameCadence} from './frame-cadence';

type TimedSample=Sample & {mapping:MapSample};
const summary=(samples:TimedSample[],elapsed:number)=>({...summarize(samples,elapsed),mapping:mapStats(samples.map(s=>s.mapping))});
export type PoseStats = ReturnType<typeof summary>;
export type Benchmark = { delegate:Delegate; durationMs:number; stats:PoseStats; tauMs:number; inputWidth:number; threshold:number; fit:Fit };
type Config = { enabled:boolean; delegate:Delegate; tauMs:number; inputWidth:number; threshold:number; fit:Fit };
export function usePose(video:RefObject<HTMLVideoElement|null>,live:boolean,config:Config){
  const opts=useRef(config);opts.current=config;
  const record=useRef<{start:number;samples:TimedSample[];delegate:Delegate;tauMs:number;inputWidth:number;threshold:number;fit:Fit}|null>(null);
  const activeDelegate=useRef<Delegate>('CPU');
  const [status,setStatus]=useState('Chờ bật camera.');
  const [output,setOutput]=useState<{frame:PoseFrame;map:BodyMap}|null>(null);
  const frame=output?.frame??null;
  const map=output?.map??null;
  const [stats,setStats]=useState<PoseStats|null>(null);
  const [benchmark,setBenchmark]=useState<Benchmark|null>(null);
  const [remaining,setRemaining]=useState(0);
  const [running,setRunning]=useState(false);
  const [revision,setRevision]=useState(0);
  function startBenchmark(){
    if(!running||!frame||record.current)return;
    const cfg=opts.current;
    record.current={start:performance.now(),samples:[],delegate:activeDelegate.current,tauMs:cfg.tauMs,inputWidth:cfg.inputWidth,threshold:cfg.threshold,fit:cfg.fit};setRemaining(15);setBenchmark(null);
  }
  function retry(){setRevision(n=>n+1);}
  useEffect(()=>{
    setOutput(null);setStats(null);setRunning(false);setRemaining(0);record.current=null;setBenchmark(null);
    if(!live||!config.enabled){setStatus(live?'Đã tắt nhận diện.':'Chờ bật camera.');return;}
    const v=video.current;if(!v)return;
    let cancelled=false,raf=0,engine:Awaited<ReturnType<typeof loadPoseEngine>>['engine']|null=null;
    let windowStart=performance.now(),samples:TimedSample[]=[],lastTime=-1,lastInfer=-Infinity,lastWidth=0,lastHeight=0,lastConfig='';
    let previous:BodyMap|null=null;
    const process=new PoseProcessor(),cadence=new FrameCadence(),input=document.createElement('canvas'),ctx=input.getContext('2d',{alpha:false});
    function clearPose(){
      previous=null;process.reset();cadence.reset();setOutput(null);setStats(null);samples=[];windowStart=performance.now();lastTime=-1;
      record.current=null;setRemaining(0);
    }
    const onVisibility=()=>{clearPose();};
    document.addEventListener('visibilitychange',onVisibility);
    setStatus('Đang tải MediaPipe Pose Lite…');
    (async()=>{
      try{
        const loaded=await loadPoseEngine(config.delegate);
        if(cancelled){loaded.engine.close();return;}
        engine=loaded.engine;activeDelegate.current=loaded.delegate;
        setStatus('Đang nhận diện · '+loaded.delegate+(loaded.delegate!==config.delegate?' (GPU không khả dụng)':''));
        setRunning(true);windowStart=performance.now();
        const tick=()=>{
          if(cancelled||!engine)return;
          const now=performance.now(),cfg=opts.current;
          if(!document.hidden&&ctx&&v.readyState>=2&&v.videoWidth>0&&v.currentTime!==lastTime&&cadence.ready(now,lastInfer)){
            lastTime=v.currentTime;lastInfer=now;
            try {
              const signature=[cfg.tauMs,cfg.threshold,cfg.inputWidth,cfg.fit.width,cfg.fit.length,cfg.fit.sleeveWidth,cfg.fit.style].join('/');
              if(signature!==lastConfig||lastWidth!==v.videoWidth||lastHeight!==v.videoHeight){
                setBenchmark(null);samples=[];windowStart=now;setStats(null);
                previous=null;process.reset();lastConfig=signature;lastWidth=v.videoWidth;lastHeight=v.videoHeight;
                if(record.current){record.current=null;setRemaining(0);}
              }
              const scale=Math.min(1,cfg.inputWidth/Math.max(v.videoWidth,v.videoHeight)),w=Math.max(1,Math.round(v.videoWidth*scale)),h=Math.max(1,Math.round(v.videoHeight*scale));
              if(input.width!==w||input.height!==h){input.width=w;input.height=h;}
              const begin=performance.now();
              ctx.drawImage(v,0,0,w,h);
              const result=engine.detectForVideo(input,begin);
              const ms=performance.now()-begin;
              cadence.observe(ms,now);
              const next=process.process(result.landmarks[0]??[],result.worldLandmarks[0]??[],v.videoWidth,v.videoHeight,begin,cfg.tauMs,cfg.threshold);
              const t=performance.now(),current=buildMap(next,cfg.fit,t);
              const mapping={ms:performance.now()-t,ready:!!current.data?.ready,torso:!!current.data,movement:motion(previous,current),errorPx:offset(next)};
              // Do not blend a back-facing pose into the next valid front view.
              if(current.reason==='turned'||current.reason==='absent'||current.reason==='stale')process.reset();
              previous=current;
              setOutput({frame:next,map:current});
              const sample={ms,mapping,upperReady:next.upperReady,front:next.facing==='front',rawMotionPx:next.rawMotionPx,smoothMotionPx:next.smoothMotionPx};
              samples.push(sample);if(record.current)record.current.samples.push(sample);
              if(now-windowStart>=1000){setStats(summary(samples,now-windowStart));samples=[];windowStart=now;}
            }catch(error){
              setStatus('Lỗi nhận diện: '+(error instanceof Error?error.message:String(error)));setOutput(null);setStats(null);setRunning(false);record.current=null;setRemaining(0);engine.close();engine=null;return;
            }
          }else if(!document.hidden&&now-lastInfer>500&&Number.isFinite(lastInfer)){
            // Never retain stale landmarks while the webcam has stopped producing frames.
            clearPose();lastTime=v.currentTime;lastInfer=-Infinity;
          }
          const rec=record.current;
          if(rec){
            const elapsed=performance.now()-rec.start;
            if(elapsed>=15000){setBenchmark({delegate:rec.delegate,durationMs:elapsed,stats:summary(rec.samples,elapsed),tauMs:rec.tauMs,inputWidth:rec.inputWidth,threshold:rec.threshold,fit:rec.fit});record.current=null;setRemaining(0);}
            else setRemaining(Math.ceil((15000-elapsed)/1000));
          }
          raf=requestAnimationFrame(tick);
        };
        raf=requestAnimationFrame(tick);
      }catch(error){if(!cancelled){setStatus('Không tải được MediaPipe: '+(error instanceof Error?error.message:String(error)));setRunning(false);}}
    })();
    return()=>{cancelled=true;cancelAnimationFrame(raf);document.removeEventListener('visibilitychange',onVisibility);engine?.close();record.current=null;};
  },[live,config.enabled,config.delegate,revision,video]);
  return {status,map:live&&config.enabled?map:null,frame:live&&config.enabled?frame:null,stats,benchmark,remaining,running,startBenchmark,retry};
}
