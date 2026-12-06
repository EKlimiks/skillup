"""Rebuild the offline sketch model with Python and NumPy. Run from any directory.
Training data: Google Quick, Draw! (CC BY 4.0). Downloads only the ranges used.
"""
import base64
import concurrent.futures
import json
import struct
import tempfile
import urllib.request
from pathlib import Path

import numpy as np

CLASSES = ["giraffe", "fish", "star", "tree", "bicycle", "umbrella", "airplane", "apple"]
OTHER = ["shoe", "key", "bus", "chair", "snake", "ladder"]
TRAIN, VALID, TEST = 4000, 350, 650
ROOT = Path(__file__).resolve().parents[1]
CACHE = Path(tempfile.gettempdir()) / "skillup-quickdraw-v1"
CACHE.mkdir(exist_ok=True)


def dataset(name):
    count = TRAIN + VALID + TEST
    file = CACHE / (name + ".raw")
    if not file.exists():
        url = "https://storage.googleapis.com/quickdraw_dataset/full/numpy_bitmap/" + name + ".npy"
        req = urllib.request.Request(url, headers={"Range": f"bytes=0-{count*784+255}"})
        with urllib.request.urlopen(req, timeout=90) as response:
            data = response.read(count*784+256)
        assert data[:8] == b"\x93NUMPY\x01\x00"
        start = 10 + struct.unpack("<H", data[8:10])[0]
        chunk = data[start:start+count*784]
        assert len(chunk) == count*784
        file.write_bytes(chunk)
    images = np.frombuffer(file.read_bytes(), np.uint8).reshape(-1,28,28)
    features = np.zeros((len(images),256), np.float32)
    for i, image in enumerate(images):
        y,x = np.where(image >= 45)
        if not len(x):
            continue
        w,h = x.max()-x.min(), y.max()-y.min()
        scale = 14/max(1,w,h)
        u = np.floor((x-x.min()-w/2)*scale+8).astype(int).clip(0,15)
        v = np.floor((y-y.min()-h/2)*scale+8).astype(int).clip(0,15)
        features[i,v*16+u]=1
    return features


def main():
    names = CLASSES + OTHER
    with concurrent.futures.ThreadPoolExecutor(5) as pool:
        arrays = list(pool.map(dataset, names))
    rng = np.random.default_rng(42)
    def split(start, stop):
        # Balance the single catch-all class across its six source categories.
        x = [a[start:stop] if i<len(CLASSES) else a[start:stop:len(OTHER)] for i,a in enumerate(arrays)]
        return np.concatenate(x), np.concatenate([np.full(len(a),min(i,len(CLASSES))) for i,a in enumerate(x)])
    x,y = split(0,TRAIN)
    vx,vy = split(TRAIN,TRAIN+VALID)
    tx,ty = split(TRAIN+VALID,TRAIN+VALID+TEST)
    w = rng.normal(0,.08,(256,96)).astype("f")
    b = np.zeros(96,"f")
    u = rng.normal(0,.12,(96,9)).astype("f")
    c = np.zeros(9,"f")
    params=[w,b,u,c]
    first=[np.zeros_like(p) for p in params]
    second=[np.zeros_like(p) for p in params]
    best, step = -1, 0
    for epoch in range(32):
        for batch in np.array_split(rng.permutation(len(x)),len(x)//192):
            z=x[batch]; hidden=np.maximum(0,z@w+b); logits=hidden@u+c
            delta=np.exp(logits-logits.max(1,keepdims=True))
            delta/=delta.sum(1,keepdims=True)
            delta[np.arange(len(z)),y[batch]]-=1
            delta/=len(z)
            dh=(delta@u.T)*(hidden>0)
            step+=1
            for p,m,v,g in zip(params,first,second,[z.T@dh,dh.sum(0),hidden.T@delta,delta.sum(0)]):
                m*=.9; m+=.1*g; v*=.999; v+=.001*g*g
                p-=.001*(m/(1-.9**step))/(np.sqrt(v/(1-.999**step))+1e-8)
        accuracy=(np.argmax(np.maximum(0,vx@w+b)@u+c,1)==vy).mean()
        if accuracy>best:
            best=accuracy; weights=[p.copy() for p in params]
    def pack(a):
        scale=float(np.max(np.abs(a))/127)
        q=np.rint(a/scale).astype("i1")
        return {"scale":scale,"bytes":base64.b64encode(q.tobytes()).decode()},q.astype("f")*scale
    layers,decoded=zip(*(pack(a) for a in weights))
    w,b,u,c=decoded
    pred=np.argmax(np.maximum(0,tx@w+b)@u+c,1)
    model={"classes":CLASSES+["other"],"hidden":96,"layers":layers,
           "source":"Google Quick, Draw! Dataset, https://quickdraw.withgoogle.com/data, CC BY 4.0, https://creativecommons.org/licenses/by/4.0/",
           "testSamples":len(tx),"testCorrect":int((pred==ty).sum())}
    (ROOT/"skillup"/"sketch-model.json").write_text(json.dumps(model,separators=(",",":")),"utf-8")
    print("Held out:",model["testCorrect"],"/",len(tx),"; accuracy:",round((pred==ty).mean(),3))
    print("Giraffe recall:",round((pred[ty==0]==0).mean(),3))


if __name__=="__main__":
    main()
