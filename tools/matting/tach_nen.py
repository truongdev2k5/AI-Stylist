"""Local garment matting CLI. See README.md for scope and limitations."""
from pathlib import Path
import argparse, os, sys, ast, json
ROOT=Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT/'vendor'))
sys.path.insert(0,str(ROOT))
os.environ['HF_HUB_OFFLINE']='1'
import numpy as np
import torch
import onnxruntime as ort
from PIL import Image, ImageOps
from scipy import ndimage as ndi
from transformers import SegformerImageProcessor, SegformerForSemanticSegmentation
from sam2.build_sam import build_sam2
from sam2.sam2_image_predictor import SAM2ImagePredictor
import matting_core as core
import instance_helpers as instances

def semantic_mask(img, processor, model, sam, target):
    cls={'upper':3,'blazer':3,'dress':4,'pants':6}[target]
    logits=model(**processor(images=img,return_tensors='pt')).logits
    p=logits.softmax(1)
    selected=p[:,cls:cls+1]
    if cls==4: selected=selected+p[:,7:8]
    prob=torch.nn.functional.interpolate(selected,size=(img.height,img.width),mode='bilinear',align_corners=False)[0,0].numpy()
    mask=prob>(.42 if target=='pants' else .38)
    labels,n=ndi.label(mask);sizes=np.bincount(labels.ravel());sizes[0]=0
    if not n: raise ValueError('Không tìm thấy trang phục thuộc loại đã chọn')
    mask &= sizes[labels]>=max(25,round(sizes.max()*(.015 if target=='pants' else .0015)))
    ys,xs=np.where(mask)
    if not len(xs): raise ValueError('Vùng trang phục quá nhỏ')
    pad=max(4,round(min(img.size)*.015));h,w=mask.shape
    box=np.array([max(0,xs.min()-pad),max(0,ys.min()-pad),min(w-1,xs.max()+pad),min(h-1,ys.max()+pad)])
    pos=core.sample(mask & (prob>.75),10);neg=core.sample(~ndi.binary_dilation(mask,iterations=8),10)
    if pos and neg:
        sam.set_image(np.asarray(img).copy())
        masks,_,_=sam.predict(box=box,point_coords=np.array(pos+neg),point_labels=np.array([1]*len(pos)+[0]*len(neg)),multimask_output=True)
        def agreement(m):return (m.astype(bool)&mask).sum()/max(1,(m.astype(bool)|mask).sum())
        proposal=max(masks,key=agreement).astype(bool)
        if agreement(proposal)>.65:mask=(mask & (prob>.70)) | (proposal & (prob>.20))
    return mask,prob,target

def remove_grey_inner(cut):
    # Experimental heuristic for dark blazers over a grey inner shirt.
    a=np.array(cut.convert('RGBA'));rgb=a[:,:,:3].astype(float)/255;alpha=a[:,:,3].astype(float)/255
    h,w=alpha.shape;yy,xx=np.ogrid[:h,:w];gray=rgb.mean(2);chroma=rgb.max(2)-rgb.min(2)
    cand=(gray>.28)&(chroma<.16)&(alpha>.25)&(xx>w*.34)&(xx<w*.66)&(yy>h*.08)&(yy<h*.74)
    labels,n=ndi.label(cand);sizes=np.bincount(labels.ravel());sizes[0]=0
    if n:
        chosen=labels==int(sizes.argmax())
        chosen |= (gray>.28)&(chroma<.16)&(alpha>.25)&(xx>w*.465)&(xx<w*.535)&(yy>h*.62)&(yy<h*.93)
        chosen=ndi.binary_closing(chosen,iterations=2)
        removal=ndi.gaussian_filter(ndi.binary_dilation(chosen,iterations=2).astype(float),1.2)
        a[:,:,3]=np.rint(a[:,:,3]*(1-np.clip(removal,0,1))).astype('uint8')
    return Image.fromarray(a)

def main():
    p=argparse.ArgumentParser(description='Tách một trang phục từ ảnh')
    p.add_argument('images',nargs='+',type=Path)
    p.add_argument('--output',type=Path,default=Path('ket-qua'))
    p.add_argument('--models-dir',type=Path,default=ROOT/'models')
    p.add_argument('--target',choices=['auto','upper','blazer','dress','pants'],default='auto')
    p.add_argument('--preview',action='store_true')
    p.add_argument('--pale-crochet',action='store_true',help='Lọc nền ấm thử nghiệm cho len móc sáng màu')
    args=p.parse_args();args.output.mkdir(parents=True,exist_ok=True)
    torch.set_num_threads(4)
    processor=SegformerImageProcessor.from_pretrained(str(args.models_dir/'parser'),local_files_only=True)
    model=SegformerForSemanticSegmentation.from_pretrained(str(args.models_dir/'parser'),local_files_only=True).eval()
    sam=SAM2ImagePredictor(build_sam2('configs/sam2.1/sam2.1_hiera_l.yaml',str(args.models_dir/'sam2.1_hiera_large.pt'),device='cpu'))
    if args.target=='auto':
        opt=ort.SessionOptions();opt.intra_op_num_threads=2
        session=ort.InferenceSession(str(args.models_dir/'best.onnx'),sess_options=opt,providers=['CPUExecutionProvider'])
        instances.session=session;instances.inp=session.get_inputs()[0]
        instances.height,instances.width=instances.inp.shape[2:4]
        instances.names=ast.literal_eval(session.get_modelmeta().custom_metadata_map['names'])
    report=[];failed=False
    for path in args.images:
        try:
            original=ImageOps.exif_transpose(Image.open(path)).convert('RGB')
            work=original.copy();work.thumbnail((1600,1600),Image.Resampling.LANCZOS)
            with torch.inference_mode():
                if args.target=='auto':mask,prob,category,score=core.segment(work,processor,model,sam)
                else:mask,prob,category=semantic_mask(work,processor,model,sam,args.target)
            cut=core.matte(work,mask,prob,original,category,args.pale_crochet)
            if args.target=='blazer':cut=remove_grey_inner(cut)
            cut.save(args.output/(path.stem+'-cutout.png'))
            if args.preview:core.preview(cut,args.output/(path.stem+'-preview.jpg'))
            report.append({'file':str(path),'status':'processed','target':args.target,'quality':'visual review required'})
        except Exception as exc:
            failed=True;report.append({'file':str(path),'status':'failed','error':str(exc)})
        print(json.dumps(report[-1],ensure_ascii=False),flush=True)
    (args.output/'report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
    if failed:sys.exit(1)
if __name__=='__main__':main()
