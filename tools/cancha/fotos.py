# revela lo que ya terminó
import sys,os; sys.path.insert(0,'/tmp/rt')
import numpy as np
from rev import rev
from PIL import Image,ImageFilter
D='/root/mi-liga-gpt/img/'
def f(n,W,H,a,o,t=None,q=80):
    p=f'/tmp/rt/{n}.bin'
    if not os.path.exists(p) or os.path.getsize(p)!=W*H*16: print('falta',n); return
    I=Image.fromarray((rev(p,W,H,.62,a)*255+.5).astype(np.uint8)); I.save(f'/tmp/rt/{n}.png'); I=I.resize(t,1) if t else I; I.save(D+o,quality=q,method=6); print(o,os.path.getsize(D+o))
f('P0',1080,2340,1,'aerea.webp'); f('P1',1080,2340,0,'tierra.webp',q=82); f('W0',1920,1080,1,'aerea-ancha.webp',q=76); f('W1',1920,1080,0,'tierra-ancha.webp',q=78); f('B',1400,700,.9,'pasto.webp',(1200,600),62)
