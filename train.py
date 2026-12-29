"""MNIST comparison with separate validation and test partitions."""
import hashlib
import json
import sys
import urllib.request
from pathlib import Path

import numpy as np
import torch
from torch import nn
from torch.nn import functional as F

ROOT = Path(__file__).parent
URL = 'https://storage.googleapis.com/tensorflow/tf-keras-datasets/mnist.npz'
SHA = '731c5ac602752760c8e48fbffcf8c3b850d9dc2a2aedcf2cc48468fc17b673d1'


def dataset():
    path = Path(sys.argv[1]) if len(sys.argv)>1 else Path.home()/'.cache/inkdigit/mnist.npz'
    if not path.exists():
        path.parent.mkdir(exist_ok=True, parents=True)
        urllib.request.urlretrieve(URL, path)
    if hashlib.sha256(path.read_bytes()).hexdigest()!=SHA:
        raise ValueError('Unexpected MNIST archive')
    with np.load(path) as d:
        return [torch.from_numpy(d['x_'+s]).float()[:,None]/255 for s in ('train','test')] + [
            torch.from_numpy(d['y_'+s]).long() for s in ('train','test')]


def network(kind):
    if kind=='dense':
        return nn.Sequential(nn.Flatten(),nn.Linear(784,96),nn.ReLU(),nn.Linear(96,10))
    return nn.Sequential(nn.Conv2d(1,12,3,padding=1),nn.ReLU(),nn.MaxPool2d(2),
        nn.Conv2d(12,24,3,padding=1),nn.ReLU(),nn.MaxPool2d(2),
        nn.Flatten(),nn.Linear(1176,48),nn.ReLU(),nn.Linear(48,10))


def vary(x):
    n=len(x)
    m=torch.eye(2,3).repeat(n,1,1)+torch.randn(n,2,3)*.075
    grid=F.affine_grid(m,x.shape,align_corners=False)
    x=F.grid_sample(x,grid,align_corners=False)
    return x+(F.max_pool2d(x,3,1,1)-x)*torch.rand(n,1,1,1)*.55


@torch.no_grad()
def score(net,x,y):
    pred=torch.cat([net(b) for b in x.split(256)]).argmax(1)
    return round((pred==y).sum().item()*100/len(y),3)


def fit(kind,x,y):
    torch.manual_seed(42)
    net=network(kind)
    opt=torch.optim.AdamW(net.parameters(),lr=.003)
    for epoch in range(5):
        if epoch==4:
            opt.param_groups[0]['lr']=.001
        for ids in torch.randperm(len(y)).split(256):
            inputs=x[ids]
            if kind=='augmented':
                inputs=vary(inputs)
            opt.zero_grad()
            loss=F.cross_entropy(net(inputs),y[ids])
            loss.backward()
            opt.step()
        print(kind,epoch+1,round(loss.item(),4),flush=True)
    return net.eval()


def main():
    torch.set_num_threads(5)
    x,test,y,labels=dataset()
    torch.manual_seed(21)
    idx=torch.randperm(len(y))
    x,y=x[idx],y[idx]
    clean=x[55000:]
    varied=vary(clean)
    scores={}
    models={}
    for name in ['dense','cnn','augmented']:
        net=fit(name,x[:55000],y[:55000])
        models[name]=net
        scores[name]=[score(net,z,y[55000:]) for z in [clean,varied]]
        print(scores,flush=True)
    winner=max(scores,key=lambda n:sum(scores[n]))
    net=models[winner]
    metrics=dict(validation=scores,winner=winner,test=score(net,test,labels))
    print(metrics)
    weights=[(p.detach().flatten()*100000).round().int().tolist() for p in net.parameters()]
    (ROOT/'model.json').write_text(json.dumps(dict(scale=100000,weights=weights,**metrics),separators=(',',':')))
    (ROOT/'results.json').write_text(json.dumps(metrics,indent=2)+'\n')


if __name__=='__main__':
    main()
