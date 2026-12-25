import {transformFor,type Garment} from './garment';
import type {BodyMap} from './mapping';
import {garmentMesh,fittedTorsoMesh,articulatedSleeveMesh,drawPatch} from './mesh';
import type {ClothRenderer} from './cloth-renderer';

export function compositeGarment(ctx:CanvasRenderingContext2D,g:Garment,map:BodyMap,gpu:ClothRenderer|null,quality=32){
 const m=transformFor(map,g.profile);if(!m)return;
 const draw=(image:HTMLCanvasElement,mesh:ReturnType<typeof garmentMesh>)=>{
  if(gpu){try{ctx.drawImage(gpu.render(image,mesh,ctx.canvas.width,ctx.canvas.height),0,0);return;}catch{/* Canvas fallback uses the same layer order. */}}
  for(const patch of mesh)drawPatch(ctx,image,patch);
 };
 // No seam strip, stretched connector or full-image texture is drawn here.
 for(const side of ['right','left'] as const)draw(g.pieces[side],articulatedSleeveMesh(map,g.profile,side,quality));
 // The same deformation must be used for the mask and the visible torso.
 const torso=fittedTorsoMesh(map,g.profile,quality);
 if(torso.length===1){
  ctx.save();ctx.transform(...m);ctx.globalCompositeOperation='destination-out';ctx.drawImage(g.protection,0,0);ctx.restore();
  ctx.save();ctx.transform(...m);ctx.drawImage(g.torso,0,0);ctx.restore();return;
 }
 ctx.save();ctx.globalCompositeOperation='destination-out';draw(g.protection,torso);ctx.restore();
 draw(g.torso,torso);
}
