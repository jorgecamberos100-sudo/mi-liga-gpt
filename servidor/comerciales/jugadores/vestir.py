# Viste una figura con los colores de la liga. uso: vestir.py base salida estilo colores.json  -> salida.png (figura con filo de papel recortado) 
import sys,json,numpy as np
from PIL import Image,ImageFilter
from scipy import ndimage as nd
def hx(h): return np.array([int(h[i:i+2],16) for i in (1,3,5)],float)/255
def rampa(k,cs):
    # cs: lista (pos,color)
    p=[c[0] for c in cs]; return np.stack([np.interp(k,p,[hx(c[1])[i] for c in cs]) for i in range(3)],-1)
def viste(base,E,filo=7,semilla=3,salida=None):
    L=np.asarray(Image.open(base+'-luz.png').convert('RGBA')).astype(float)/255; Z=np.asarray(Image.open(base+'-zonas.png').convert('RGBA')).astype(float)/255
    m=60; L=np.pad(L,((m,m),(m,m),(0,0))); Z=np.pad(Z,((m,m),(m,m),(0,0))); A=L[...,3]; k=L[...,0]
    z=(Z[...,:3]>.5); code=z[...,0]*4+z[...,1]*2+z[...,2]*1; mz=(code!=4)&(code!=3)&(Z[...,0]+Z[...,1]<1.3)&(Z[...,2]>.12)&(Z[...,0]>.12)&(Z[...,1]>.12); code=np.where(mz,np.where(Z[...,0]>.55,4,3),code); N={4:'piel',2:'playera',1:'short',6:'media',5:'zapato',3:'pelo',7:'detalle'}
    cerca=nd.binary_dilation(code==3,iterations=max(4,k.shape[0]//110)); q=cerca&(code==7); code=np.where(q,np.where(k<.35,3,4),code) # orillas del pelo: ni una pizca del color de los vivos
    k=np.clip((k-E.get('neg',.04))/(E.get('bla',.80)-E.get('neg',.04)),0,1)
    b=nd.gaussian_filter(k,14); k=np.clip(k+(k-b)*E.get('nitido',.55),0,1) # contraste local, como foto de prensa
    rng=np.random.default_rng(semilla); g=nd.gaussian_filter(rng.normal(size=k.shape),.7); k=np.clip(k+g*E.get('grano',.07),0,1)
    C=np.zeros(k.shape+(3,))
    for c,n in N.items():
        M=code==c; 
        if M.any(): C[M]=rampa(k[M],E['zonas'].get(n,E['zonas']['piel']))
    # filo claro irregular
    d=nd.distance_transform_edt(A<.5); r=nd.gaussian_filter(rng.normal(size=k.shape),26); r=r/np.abs(r).max(); R=filo*(1+.75*r); 
    if E.get('lado'): # mas grueso hacia un lado
        dx,dy=E['lado']; S=nd.shift((A>.5).astype(float),(dy,dx),order=1); d2=nd.distance_transform_edt(S<.5); d=np.minimum(d,d2)
    F=np.clip(R-d+.5,0,1); 
    al=A[...,None]; fo=np.ones_like(C)*hx(E.get('filo','#ffffff')); out=C*al+fo*(1-al); a=np.maximum(A,F)
    Image.fromarray((np.dstack([out,a]).clip(0,1)*255).astype('u1')).save(salida); return salida
