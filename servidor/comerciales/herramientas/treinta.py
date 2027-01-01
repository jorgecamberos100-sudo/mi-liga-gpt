# Pasa los clips (escudos, entradas y números del noticiero) de 24 a 30 cuadros por segundo sin cambiar lo que duran: los cuadros que faltan se calculan siguiendo el movimiento. Así no se repite un cuadro de cada cinco (el tironcito al entrar y salir).
# uso: treinta.py carpeta_de_salida clip.bin …     (necesita opencv-python-headless y scipy; los que ya están en la salida no se repiten)
import sys,os,json,struct,base64,subprocess,numpy as np,cv2
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import conteo as C
cv2.setNumThreads(1)
def abre(f):
    b=open(f,'rb').read(); l=struct.unpack('<I',b[:4])[0]; c=json.loads(b[4:4+l]); d=base64.b64decode(c['desc']); n=d[5]&31; p=6; ps=b''
    for _ in range(n): s=struct.unpack('>H',d[p:p+2])[0]; ps+=b'\0\0\0\1'+d[p+2:p+2+s]; p+=2+s
    n=d[p]; p+=1
    for _ in range(n): s=struct.unpack('>H',d[p:p+2])[0]; ps+=b'\0\0\0\1'+d[p+2:p+2+s]; p+=2+s
    o=ps; p=4+l
    for s in c['n']:
        q=p; e=p+s
        while q<e: z=struct.unpack('>I',b[q:q+4])[0]; o+=b'\0\0\0\1'+b[q+4:q+4+z]; q+=4+z
        p=e
    r=subprocess.run(['ffmpeg','-v','error','-f','h264','-r','24','-i','-','-vf','scale=in_color_matrix=bt709:in_range=tv','-vsync','0','-f','rawvideo','-pix_fmt','rgb24','-'],input=o,capture_output=True).stdout
    return c,np.frombuffer(r,'u1').reshape(-1,c['eh'],c['ew'],3)
def une(c,f): # cuadro empacado -> color+transparencia juntos (h,w,4)
    w,h,a=c['w'],c['h'],c.get('alfa')
    return np.dstack([f[:h,:w],f[:h,w:2*w,1]]) if a==1 else np.dstack([f[:h,:w],f[h:2*h,:w,1]]) if a==2 else f
def separa(c,g):
    a=c.get('alfa'); A=np.repeat(g[...,3:4],3,2) if a else None
    return np.hstack([g[...,:3],A]) if a==1 else np.vstack([g[...,:3],A]) if a==2 else g
D=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); D.setUseSpatialPropagation(True); D.setFinestScale(1)
def gris(g): y=cv2.cvtColor(g[...,:3],cv2.COLOR_RGB2GRAY).astype('f4'); y=y if g.shape[2]<4 else y*.8+g[...,3]*.2; return y.clip(0,255).astype('u1')
def medio(A,B,t,fl=None):
    h,w=A.shape[:2]; a,b=gris(A),gris(B); F,G=fl or (D.calc(a,b,None),D.calc(b,a,None)); X,Y=np.meshgrid(np.arange(w,dtype='f4'),np.arange(h,dtype='f4'))
    # el flujo visto desde el instante t (dos pasos, para que las orillas no se queden atrás)
    U=F.copy(); V=G.copy()
    for _ in range(3): U=cv2.remap(F,X-t*U[...,0],Y-t*U[...,1],cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE); V=cv2.remap(G,X-(1-t)*V[...,0],Y-(1-t)*V[...,1],cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
    P=cv2.remap(A,X-t*U[...,0],Y-t*U[...,1],cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE).astype('f4'); Q=cv2.remap(B,X-(1-t)*V[...,0],Y-(1-t)*V[...,1],cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE).astype('f4')
    d=cv2.GaussianBlur(np.abs(P-Q).max(2),(0,0),3); z=np.clip((d-14)/26,0,1)[...,None]; w1=np.full_like(z,t); w1=w1*(1-z)+(1. if t>.5 else 0.)*z # donde no coinciden, manda el más cercano: nunca doble imagen
    return (P*(1-w1)+Q*w1).clip(0,255).round().astype('u1'), float((d>40).mean())
def suave(c,F,a,z): # de los cuadros [a,z) a 30 por segundo, mismo tiempo
    L=[une(c,F[i]) for i in range(a,z)]; n=len(L); m=int(round(n*1.25)); O=[]; M=[]
    for j in range(m):
        x=min(n-1,j*.8); i=int(x+1e-6); t=x-i
        if t<.02 or i+1>=n: O.append(L[i])
        else: g,e=medio(L[i],L[i+1],t); O.append(g); M.append(round(e,3))
    return O,M
def brinco(c,F,a,z): # a muchos clips les falta uno de cada cinco cuadros desde que se hicieron (eran de 30 y salieron de 24): cada cuarto paso es el doble. Dice cuál es, o nada si van parejos
    G=[cv2.resize(cv2.cvtColor(une(c,F[i])[...,:3].copy(),cv2.COLOR_BGR2GRAY),None,fx=.25,fy=.25,interpolation=cv2.INTER_AREA).astype('i2') for i in range(a,z)]; L=np.log(np.array([np.abs(p-q).mean() for p,q in zip(G,G[1:])])+.02)
    if len(L)<10: return None
    R=L-np.convolve(np.pad(L,2,'edge'),[.125,.25,.25,.25,.125],'valid'); m=[float(np.median(R[i::4])) for i in range(4)]; p=int(np.argmax(m)); x=np.exp(m[p]-np.mean([m[i] for i in range(4) if i!=p])); ok=np.mean([(R[i:i+4].argmax()+i)%4==p for i in range(0,len(R)-4,4)])
    return p if x>1.22 and ok>=.5 else None
def completa(c,F,a,z,p): # se quedan todos los cuadros originales y solo se calcula el que falta en cada brinco
    O=[]; M=[]
    for i in range(a,z):
        A=une(c,F[i]); O.append(A)
        if (i-a)%4==p and i+1<z: g,e=medio(A,une(c,F[i+1]),.5); O.append(g); M.append(round(e,3))
    return O,M
def hazlo(f,o,crf=17):
    import time; T=time.time(); c,F=abre(f); tr=[(k,c[k]) for k in ('e','s') if c.get(k)] or [('e',[0,len(F)])]; L=[]; N={}; mal=[]
    for k,(a,z) in tr:
        p=brinco(c,F,a,z); O,M=suave(c,F,a,z) if p is None else completa(c,F,a,z,p); print(k,'parejo' if p is None else f'completa {p}',end=' '); N[k]=[len(L),len(L)+len(O)]; L+=O; mal+=M
    w,h,X,K,cod,D=C.codifica([separa(c,g) for g in L],crf,30,15); c.update(N); c.update(fps=30,ew=w,eh=h,codec=cod,desc=D,k=K); 
    c['n']=[len(x) for x in X]; j=json.dumps(c).encode(); open(o,'wb').write(struct.pack('<I',len(j))+j+b''.join(X)); print(os.path.basename(f),len(F),'->',len(L),N,round(os.path.getsize(f)/1e6,2),'->',round(os.path.getsize(o)/1e6,2),'MB peor',max(mal or [0]),cod,round(time.time()-T),'s',flush=True)
if __name__=='__main__':
    sal=sys.argv[1]; os.makedirs(sal,exist_ok=True)
    for f in sys.argv[2:]:
        o=f'{sal}/{os.path.basename(f)}'
        if not os.path.exists(o): hazlo(f,o)
