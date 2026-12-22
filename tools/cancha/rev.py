import numpy as np,sys
from PIL import Image
def filmic(x):
    # curva tipo AgX sencilla: hombro largo, sin virar colores
    x=np.maximum(x,0); a=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14); return np.clip(a,0,1)
def rev(p,W,H,ex=.62,aire=0.):
    a=np.fromfile(p,np.float32).reshape(H,W,4); c=a[...,:3]*ex*(1+.16*aire)
    if aire>0:
        Y=(c@np.array([.2126,.7152,.0722]))[...,None]; c=np.maximum(Y+(c-Y)*(1+.17*aire),0)*np.array([1-.05*aire,1+.03*aire,1-.02*aire])
    if aire>0:
        Y=np.maximum(c@np.array([.2126,.7152,.0722]),1e-5)[...,None]; c=c*(Y/.22)**(-.26*aire)
    L=c@np.array([.2126,.7152,.0722]); k=filmic(L)/np.maximum(L,1e-6); m1=c*k[...,None]; m2=filmic(c); m=m1*.45+m2*.55
    return np.clip(m,0,1)**(1/2.2)
if __name__=='__main__':
    p,W,H,o=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),sys.argv[4]; ex=.62; ai=float(sys.argv[5]) if len(sys.argv)>5 else 0
    Image.fromarray((rev(p,W,H,ex,ai)*255+.5).astype(np.uint8)).save(o)
