"""Offline single-garment extraction with native-resolution alpha output."""
from pathlib import Path
import os, sys, ast, argparse, json
root = Path(__file__).resolve().parent
sys.path = [p for p in sys.path if Path(p or '.').resolve() != root]
os.environ['HF_HUB_OFFLINE'] = '1'
import numpy as np
import torch
from PIL import Image, ImageOps, ImageDraw
from scipy import ndimage as ndi
from pymatting import estimate_alpha_cf, estimate_foreground_ml
from transformers import SegformerImageProcessor, SegformerForSemanticSegmentation
from huggingface_hub import hf_hub_download
import onnxruntime as ort
from sam2.build_sam import build_sam2
from sam2.sam2_image_predictor import SAM2ImagePredictor
sys.path.insert(0, str(root))
import instance_helpers as instances


def resize_float(a, size):
    return np.asarray(Image.fromarray(a.astype('float32')).resize(size, Image.Resampling.BILINEAR))


def guided_alpha(rgb, alpha):
    # Local linear guidance transfers image edges to the upsampled alpha.
    gray = np.asarray(Image.fromarray(rgb).convert('L'),dtype=np.float32)/255
    r = max(2, round(min(gray.shape)*.002))
    mean = lambda a: ndi.uniform_filter(a, size=2*r+1, mode='reflect')
    mg, ma = mean(gray), mean(alpha)
    var = mean(gray*gray)-mg*mg
    cov = mean(gray*alpha)-mg*ma
    a = cov/(var+0.0001)
    b = ma-a*mg
    out = np.clip(mean(a)*gray+mean(b),0,1)
    # Preserve firm foreground and background away from the uncertain edge.
    out[alpha > .995] = 1
    out[alpha < .005] = 0
    return out


def sample(mask, n):
    dist = ndi.distance_transform_edt(mask)
    pts=[]
    radius=max(12,min(mask.shape)//10)
    for _ in range(n):
        y,x=np.unravel_index(dist.argmax(),dist.shape)
        if dist[y,x]<2: break
        pts.append([int(x),int(y)])
        dist[max(0,y-radius):y+radius,max(0,x-radius):x+radius]=0
    return pts


def segment(img, processor, model, sam, whole_upper=False):
    detections=instances.predict(img)
    if not detections: raise ValueError('No garment detected')
    # Input is expected to show one garment. Pick the most confident detection.
    _,score,cls,box=max(detections,key=lambda x:x[1])
    sem_cls=3 if whole_upper else 3 if cls<6 else 5 if cls==8 else 6 if cls<9 else 4
    with torch.inference_mode():
        logits=model(**processor(images=img,return_tensors='pt')).logits
        probabilities=logits.softmax(1)
        selected=probabilities[:,sem_cls:sem_cls+1]
        if sem_cls==4:
            selected=selected+probabilities[:,7:8]  # dress ribbons and belts
        prob=torch.nn.functional.interpolate(selected,
            size=(img.height,img.width),mode='bilinear',align_corners=False)[0,0].cpu().numpy()
    h,w=prob.shape
    if whole_upper:
        # Use the complete top segmentation. A detector may return just one
        # sleeve as its highest-scoring box, so it must not crop this mask.
        mask=prob>.38
        labels,n=ndi.label(mask)
        if not n: raise ValueError('No upper garment pixels')
        sizes=np.bincount(labels.ravel()); sizes[0]=0
        mask &= sizes[labels] >= max(25,round(sizes.max()*.0015))
        ys,xs=np.where(mask)
        pad=max(4,round(min(h,w)*.015))
        x1=max(0,int(xs.min())-pad);x2=min(w,int(xs.max())+pad+1)
        y1=max(0,int(ys.min())-pad);y2=min(h,int(ys.max())+pad+1)
        pos=sample(mask & (prob>.75),10)
        neg=sample(~ndi.binary_dilation(mask,iterations=8),10)
        if pos and neg:
            sam.set_image(np.asarray(img).copy())
            masks,_,_=sam.predict(box=np.array([x1,y1,x2-1,y2-1]),
                point_coords=np.array(pos+neg),
                point_labels=np.array([1]*len(pos)+[0]*len(neg)),multimask_output=True)
            def agreement(m):
                m=m.astype(bool)
                return (m & mask).sum()/max(1,(m|mask).sum())
            proposal=max(masks,key=agreement).astype(bool)
            if agreement(proposal)>.65:
                mask=(mask & (prob>.70)) | (proposal & (prob>.20))
        return mask,prob,'whole_upper',float(score)
    pad=round(min(h,w)*.05)
    x1,y1,x2,y2=np.clip(np.rint(box).astype(int)+[-pad,-pad,pad,pad],[0,0,0,0],[w,h,w,h])
    roi=np.zeros((h,w),bool);roi[y1:y2,x1:x2]=True
    mask=(prob>.45)&roi
    if not mask.any(): mask=instances_mask(detections,cls)&roi
    if not mask.any(): raise ValueError('Empty garment mask')
    # SAM supplies a boundary proposal. Semantic confidence retains holes and
    # protects against adding a hanger, skin or the display form.
    pos=sample(mask & (prob>.8),6)
    neg=sample((~ndi.binary_dilation(mask,iterations=8)) & roi,8)
    if pos and neg:
        sam.set_image(np.asarray(img).copy())
        masks,scores,_=sam.predict(box=np.array([x1,y1,x2-1,y2-1]),
            point_coords=np.array(pos+neg),point_labels=np.array([1]*len(pos)+[0]*len(neg)),
            multimask_output=True)
        def rank(m):
            m=m.astype(bool)
            return (m & mask).sum()/max(1,(m|mask).sum())
        proposal=max(masks,key=rank).astype(bool)
        if rank(proposal)>.70:
            mask=(mask & (prob>.78)) | (proposal & (prob>.22) & roi)
    if sem_cls==4:
        # Recover blue ribbon tails when the dress parser labels them as background.
        rgb=np.asarray(img,dtype=float)/255
        blue=(rgb[:,:,2]>rgb[:,:,0]+.035)&(rgb[:,:,1]>rgb[:,:,0]+.015)
        yy,xx=np.ogrid[:h,:w]
        waist=(yy>y1+(y2-y1)*.20)&(yy<y1+(y2-y1)*.62)&(xx>x1+(x2-x1)*.22)&(xx<x1+(x2-x1)*.78)
        candidate=blue & waist & roi & ndi.binary_dilation(mask,iterations=5)
        labels,n=ndi.label(candidate)
        if n:
            sizes=np.bincount(labels.ravel())
            ribbon=candidate & (sizes[labels]>30)
            mask |= ribbon
            prob=np.where(ribbon,np.maximum(prob,.76),prob)
    return mask,prob,instances.names[cls],float(score)


def instances_mask(items,cls):
    return max((i for i in items if i[2]==cls),key=lambda x:x[1])[0]


def matte(img, mask, prob, original, category, pale_crochet=False):
    rgb=np.asarray(img,dtype=np.float64)/255
    radius=max(3,round(min(mask.shape)*.006))
    fg=ndi.binary_erosion(mask,iterations=radius) & (prob>.65)
    bg=(~ndi.binary_dilation(mask,iterations=radius)) | ((prob<.08)&~mask)
    trimap=np.full(mask.shape,.5,dtype=np.float64)
    trimap[fg]=1;trimap[bg]=0
    if not fg.any() or not bg.any(): raise ValueError('Insufficient matting seeds')
    alpha=np.clip(estimate_alpha_cf(rgb,trimap),0,1)
    if pale_crochet:
        # Pale neutral yarn on warm wood/brick. Reduce opacity of warm
        # background seen through crochet holes without inventing yarn.
        red,green,blue=rgb.transpose(2,0,1)
        ratio=blue/np.maximum(red,.01)
        t=np.clip((ratio-.67)/(.84-.67),0,1)
        weight=t*t*(3-2*t)
        alpha *= weight
    gray=rgb.mean(axis=2)
    inside=ndi.binary_erosion(mask,iterations=radius)
    if inside.any():
        dark_fraction=(gray[inside]<.28).mean()
        light_fraction=(gray[inside]>.50).mean()
        # Open dark lace can contain many background-colored holes.
        # Limit this treatment to textured, high-contrast dark regions.
        chroma=rgb.max(axis=2)-rgb.min(axis=2)
        neutral_dark=(inside & (gray<.28) & (chroma<.12)).sum()/inside.sum()
        if category in ('short_sleeve_top','long_sleeve_top') and neutral_dark>.18 and light_fraction>.18:
            local_mean=ndi.uniform_filter(gray,size=9)
            local_var=ndi.uniform_filter(gray*gray,size=9)-local_mean**2
            textured=inside & (local_var>.008)
            background=ndi.maximum_filter(gray,size=15)
            opacity=np.clip((background-gray)/np.maximum(background-.07,.15),0,1)
            opacity=np.clip(opacity*1.35,0,1)
            alpha[textured]*=opacity[textured]
    foreground=np.clip(estimate_foreground_ml(rgb,alpha),0,1)
    # Keep original pixel texture. Transfer only the estimated color correction.
    correction=(foreground-rgb)*(1-alpha[...,None])
    size=original.size
    native=np.asarray(original)
    up=guided_alpha(native,resize_float(alpha,size))
    out=np.empty((*up.shape,4),dtype=np.uint8)
    for c in range(3):
        channel=native[:,:,c].astype(np.float32)/255
        channel+=resize_float(correction[:,:,c],size)
        out[:,:,c]=np.rint(np.clip(channel,0,1)*255).astype(np.uint8)
    out[:,:,3]=np.rint(up*255).astype(np.uint8)
    out[out[:,:,3]==0,:3]=0
    return Image.fromarray(out,'RGBA')


def preview(cut, path):
    thumb=cut.copy()
    thumb.thumbnail((620,620),Image.Resampling.LANCZOS)
    canvas=Image.new('RGB',(1280,660),'white')
    for i,color in enumerate(((245,245,245),(36,52,70))):
        tile=Image.new('RGBA',(640,660),(*color,255))
        tile.alpha_composite(thumb,((640-thumb.width)//2,(660-thumb.height)//2))
        canvas.paste(tile.convert('RGB'),(640*i,0))
    canvas.save(path,quality=94)


def main():
    p=argparse.ArgumentParser()
    p.add_argument('images',nargs='+',type=Path)
    p.add_argument('--output',required=True,type=Path)
    p.add_argument('--whole-upper',action='store_true',help='Use the complete upper-garment mask without a detector crop')
    p.add_argument('--pale-crochet',action='store_true',help='Experimental warm-background suppression for pale crochet')
    args=p.parse_args();args.output.mkdir(parents=True,exist_ok=True)
    torch.set_num_threads(4)
    processor=SegformerImageProcessor.from_pretrained('fashn-ai/fashn-human-parser',local_files_only=True)
    model=SegformerForSemanticSegmentation.from_pretrained('fashn-ai/fashn-human-parser',local_files_only=True).eval()
    opt=ort.SessionOptions();opt.intra_op_num_threads=2
    session=ort.InferenceSession(hf_hub_download('HasanKabir23/Yolov26s-DeepFashion2','best.onnx',local_files_only=True),
        sess_options=opt,providers=['CPUExecutionProvider'])
    inp=session.get_inputs()[0]
    instances.session,instances.inp=session,inp
    instances.height,instances.width=inp.shape[2:4]
    instances.names=ast.literal_eval(session.get_modelmeta().custom_metadata_map['names'])
    sam=SAM2ImagePredictor(build_sam2('configs/sam2.1/sam2.1_hiera_l.yaml',str(root/'sam2.1_hiera_large.pt'),device='cpu'))
    report=[]
    for path in args.images:
        try:
            original=ImageOps.exif_transpose(Image.open(path)).convert('RGB')
            work=original.copy();work.thumbnail((1600,1600),Image.Resampling.LANCZOS)
            with torch.inference_mode():
                mask,prob,cls,score=segment(work,processor,model,sam,args.whole_upper)
            cut=matte(work,mask,prob,original,cls,args.pale_crochet)
            cut.save(args.output/(path.stem+'-cutout.png'))
            preview(cut,args.output/(path.stem+'-preview.jpg'))
            report.append(dict(file=path.name,category=cls,score=round(score,3),
                               output_size=original.size,quality='visual review required'))
            print(path.name,cls,original.size,flush=True)
        except Exception as exc:
            report.append(dict(file=path.name,status='failed',error=str(exc)))
            print(path.name,'FAILED',str(exc),flush=True)
        (args.output/'report.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
    (args.output/'report.json').write_text(json.dumps(report,indent=2),encoding='utf-8')

if __name__=='__main__': main()
