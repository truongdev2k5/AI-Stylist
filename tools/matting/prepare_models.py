from pathlib import Path
import argparse, hashlib, shutil, urllib.request
from huggingface_hub import hf_hub_download

SAM_SHA='2647878d5dfa5098f2f8649825738a9345572bae2d4350a2468587ece47dd318'
SAM_URL='https://dl.fbaipublicfiles.com/segment_anything_2/092824/sam2.1_hiera_large.pt'
def sha(path):
    h=hashlib.sha256()
    with open(path,'rb') as f:
        for b in iter(lambda:f.read(8*1024*1024),b''):h.update(b)
    return h.hexdigest()
def main():
    p=argparse.ArgumentParser()
    p.add_argument('--models-dir',type=Path,default=Path(__file__).resolve().parent/'models')
    p.add_argument('--sam-source',type=Path,help='Dùng checkpoint SAM 2.1 Large đã có')
    p.add_argument('--offline',action='store_true',help='Chỉ dùng bộ nhớ đệm Hugging Face và --sam-source')
    a=p.parse_args();a.models_dir.mkdir(parents=True,exist_ok=True)
    files=[('fashn-ai/fashn-human-parser','1f80c34dbab321c5730dda5c3fea279fd3e97498',f,'parser/'+f) for f in ['config.json','preprocessor_config.json','model.safetensors']]
    files.append(('HasanKabir23/Yolov26s-DeepFashion2','670bd8b4a9a94c687c85df0b1376497c40a3759b','best.onnx','best.onnx'))
    for repo,rev,name,dest in files:
        target=a.models_dir/dest;target.parent.mkdir(parents=True,exist_ok=True)
        if target.exists():continue
        source=hf_hub_download(repo,name,revision=rev,local_files_only=a.offline)
        shutil.copyfile(source,target)
    sam=a.models_dir/'sam2.1_hiera_large.pt'
    if not sam.exists():
        if a.sam_source:shutil.copyfile(a.sam_source,sam)
        elif a.offline:raise SystemExit('Cần --sam-source khi chạy --offline')
        else:
            temp=sam.with_suffix('.part')
            try:
                urllib.request.urlretrieve(SAM_URL,temp)
                if sha(temp)!=SAM_SHA:raise ValueError('SHA-256 của SAM không khớp')
                temp.replace(sam)
            finally:
                if temp.exists():temp.unlink()
    if sha(sam)!=SAM_SHA:raise SystemExit('SHA-256 của SAM không khớp')
    print('Đã chuẩn bị mô hình tại',a.models_dir)
if __name__=='__main__':main()
