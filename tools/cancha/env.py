import numpy as np
from PIL import Image
D='/tmp/as/3d-demo-data/hdri/'
sky=np.load(D+'wasteland_clouds_puresky_2k.npy').copy(); g=np.load(D+'noon_grass_2k.npy').copy()
H,W,_=sky.shape
L=sky.mean(2,keepdims=True); cap=2.6; sky*=np.minimum(1,cap/np.maximum(L,1e-6))
# arboles reales: noon_grass, mascara por color (cielo azul)
b=g[...,2]; r=g[...,0]; gr=g[...,1]; blue=(b/np.maximum(gr,1e-5)); m=np.clip((1.22-blue)/.12,0,1)
el=90-(np.arange(H)+.5)/H*180; m[el>40]=0; eo=el
m=m[...,None]
trees=g/np.median(g[el>40].mean(1))*np.median(sky[el>5].mean(1))
SH=int(W*(0.0/360)); 
tint=np.array([1.12,.98,.80])*0.62
haze=np.array([.60,.62,.60])*np.median(sky[(el>2)&(el<12)].mean(1))
t=trees*tint*1.12*.965+haze*.035
import sys
roll=int(sys.argv[1]) if len(sys.argv)>1 else 0
t=np.roll(t,roll,1); m=np.roll(m,roll,1)
def up(a):
    out=np.stack([np.asarray(Image.fromarray(a[...,c].astype(np.float32),'F').resize((W*2,H*2),Image.BICUBIC)) for c in range(a.shape[2])],2); return np.maximum(out,0)
from PIL import ImageFilter
m=np.asarray(Image.fromarray((m[...,0]*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(.9)),np.float32)[...,None]/255; m=up(m); m=np.clip((m-.5)*1.5+.5,0,1); sky=up(sky); t=up(t); H*=2; W*=2
e=sky*(1-m)+t*m
el=90-(np.arange(H)+.5)/H*180; low=el<-0.6; e[low]=np.array([.055,.085,.03])*1.3
e.astype(np.float32).tofile('env.bin')
v=e*1.1; v=v*(1+v/9)/(1+v); Image.fromarray((np.clip(v,0,1)**(1/2.2)*255).astype(np.uint8)).save('env.jpg',quality=88)
# paleta: colores reales de hoja
el2=(eo<-18)&(eo>-60); p=g[el2].reshape(-1,3); L=p.mean(1); ok=(p[:,1]>p[:,0]*1.02)&(p[:,1]>p[:,2]*1.2)&(L>np.percentile(L,35))&(L<np.percentile(L,97)); p=p[ok]; rng=np.random.default_rng(3); p=p[rng.integers(0,len(p),4096)]; p=p/np.median(p[:,1]); print('paleta',np.median(p,0),np.percentile(p,[10,90],axis=0)); p.astype(np.float32).tofile('pal.bin')
