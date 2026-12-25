// Opt-in repair for catalog cutouts known to contain opaque cloth. Never run
// this on arbitrary uploads: lace, mesh and intentional openings must survive.
export function sealEnclosedAlpha(data:Uint8ClampedArray,w:number,h:number,source?:Uint8ClampedArray):number{
 if(!source||source.length!==data.length)return 0;
 const outside=new Uint8Array(w*h),queue=new Int32Array(w*h);let head=0,tail=0;
 const push=(n:number)=>{if(!outside[n]&&data[n*4+3]<220){outside[n]=1;queue[tail++]=n;}};
 for(let x=0;x<w;x++){push(x);push((h-1)*w+x);}
 for(let y=0;y<h;y++){push(y*w);push(y*w+w-1);}
 while(head<tail){const n=queue[head++],x=n%w,y=Math.floor(n/w);if(x)push(n-1);if(x<w-1)push(n+1);if(y)push(n-w);if(y<h-1)push(n+w);}
 const fill:number[]=[];for(let n=0;n<w*h;n++)if(!outside[n]&&data[n*4+3]<220)fill.push(n);
 // Refuse a surprising repair area; this is not a background removal model.
 if(fill.length>w*h*.035)return 0;
 for(const n of fill){
  const i=n*4;
  data[i]=source[i];data[i+1]=source[i+1];data[i+2]=source[i+2];
  data[i+3]=255;
 }
 return fill.length;
}
