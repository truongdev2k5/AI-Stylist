import numpy as np
from PIL import Image
def iou(a,b):
    lo=np.maximum(a[:2],b[:2]);hi=np.minimum(a[2:],b[2:]);inter=np.maximum(0,hi-lo).prod()
    return inter/max(1e-6,np.maximum(0,a[2:]-a[:2]).prod()+np.maximum(0,b[2:]-b[:2]).prod()-inter)

def predict(img):
    scale=min(width/img.width,height/img.height)
    nw,nh=round(img.width*scale),round(img.height*scale)
    left,top=(width-nw)//2,(height-nh)//2
    canvas=Image.new('RGB',(width,height),(114,114,114))
    canvas.paste(img.resize((nw,nh),Image.Resampling.BILINEAR),(left,top))
    tensor=np.asarray(canvas,dtype=np.float32).transpose(2,0,1)[None]/255
    outputs=session.run(None,{inp.name:tensor})
    proto=next((v for v in outputs if v.ndim==4),None)
    raw=next((v for v in outputs if v.ndim==3),None)
    if proto is None or raw is None:
        raise RuntimeError(f'Unexpected outputs: {[v.shape for v in outputs]}')
    proto=proto[0]; nm=proto.shape[0]; rows=raw[0]
    if rows.shape[0]<rows.shape[1]: rows=rows.T
    nc=len(names) if names else 13
    if rows.shape[1] == 6+nm:
        end_to_end=True
    elif rows.shape[1] == 4+nc+nm:
        end_to_end=False
    else:
        raise RuntimeError(f'Unexpected detection shape {rows.shape}, mask channels {nm}, classes {nc}')
    candidates=[]
    for row in rows:
        if end_to_end:
            box=row[:4].astype(float);score=float(row[4]);cls=int(row[5]);coef=row[6:]
        else:
            cx,cy,bw,bh=row[:4];box=np.array([cx-bw/2,cy-bh/2,cx+bw/2,cy+bh/2],float)
            cls=int(np.argmax(row[4:4+nc]));score=float(row[4+cls]);coef=row[4+nc:]
        if score<.18 or box[2]<=box[0] or box[3]<=box[1]: continue
        candidates.append((box,score,cls,coef))
    selected=[]
    for item in sorted(candidates,key=lambda x:-x[1]):
        if any(item[2]==s[2] and iou(item[0],s[0])>.55 for s in selected): continue
        selected.append(item)
    results=[]
    for box,score,cls,coef in selected:
        logits=(coef @ proto.reshape(nm,-1)).reshape(proto.shape[1:])
        mask=Image.fromarray(logits.astype('float32')).resize((width,height),Image.Resampling.BILINEAR)
        mask=np.asarray(mask).copy()
        x1,y1,x2,y2=np.clip(np.rint(box).astype(int),[0,0,0,0],[width,height,width,height])
        cropped=np.zeros_like(mask);cropped[y1:y2,x1:x2]=mask[y1:y2,x1:x2]
        restored=Image.fromarray(cropped).crop((left,top,left+nw,top+nh)).resize(img.size,Image.Resampling.BILINEAR)
        original_box = (box - np.array([left, top, left, top])) / scale
        original_box = np.clip(original_box, [0, 0, 0, 0], [img.width-1, img.height-1, img.width-1, img.height-1])
        results.append((np.asarray(restored)>0,score,cls,original_box))
    return results
