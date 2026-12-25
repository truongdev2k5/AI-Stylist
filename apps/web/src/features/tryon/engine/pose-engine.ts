import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision';
const HASH='59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a';
export type Delegate='CPU'|'GPU';
function embeddedAsset(id:string):Uint8Array<ArrayBuffer>|null {
  const node=document.getElementById('embedded-'+id);
  if(!node)return null;
  const raw=atob(node.textContent!.trim()), data=new Uint8Array(raw.length);
  for(let i=0;i<raw.length;i++)data[i]=raw.charCodeAt(i);
  return data;
}
let portableFileset:{wasmLoaderPath:string;wasmBinaryPath:string}|null=null;
async function assets(){
  if(document.getElementById('embedded-model')){
    if(!portableFileset){
      const mode=await FilesetResolver.isSimdSupported()?'simd':'nosimd';
      const loader=embeddedAsset(mode+'-js')!, binary=embeddedAsset(mode+'-wasm')!;
      portableFileset={wasmLoaderPath:URL.createObjectURL(new Blob([loader],{type:'application/javascript'})),wasmBinaryPath:URL.createObjectURL(new Blob([binary],{type:'application/wasm'}))};
    }
    return {vision:portableFileset,model:embeddedAsset('model')!.buffer};
  }
  const base=new URL(import.meta.env.BASE_URL,document.baseURI);
  const [vision,res]=await Promise.all([FilesetResolver.forVisionTasks(new URL('pose/wasm',base).href),fetch(new URL('pose/models/pose_landmarker_lite.task',base))]);
  if(!res.ok)throw new Error('Không tải được model cục bộ.');
  return {vision,model:await res.arrayBuffer()};
}
export async function loadPoseEngine(delegate:Delegate){
  const {vision,model}=await assets();
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',model)),b=>b.toString(16).padStart(2,'0')).join('');
  if(digest!==HASH)throw new Error('Model sai SHA-256. Hãy giải nén lại ZIP.');
  const create=(d:Delegate)=>PoseLandmarker.createFromOptions(vision,{baseOptions:{modelAssetBuffer:new Uint8Array(model),delegate:d},runningMode:'VIDEO',numPoses:1,minPoseDetectionConfidence:.55,minPosePresenceConfidence:.55,minTrackingConfidence:.55,outputSegmentationMasks:false});
  try{return {engine:await create(delegate),delegate};}
  catch(error){if(delegate==='CPU')throw error;return {engine:await create('CPU'),delegate:'CPU' as const};}
}
