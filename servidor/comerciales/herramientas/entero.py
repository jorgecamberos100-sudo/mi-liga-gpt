# El escudo cabe entero: a los clips que vienen con la palabra cortada por los lados se les completa lo que falta con otro cuadro del mismo clip, y la cámara se abre lo justo para que quepa.
# uso: entero.py carpeta_de_salida 3 6 9 15 17     Parte de los clips como venían antes de este arreglo (commit 9ab4778): sobre los ya arreglados no se vuelve a correr. Los datos de cada clip están en entero_tramos.py
import sys,json,struct,os,numpy as np,cv2
AQ=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,AQ); RAIZ=os.path.abspath(AQ+'/../../..'); import treinta as T, conteo as C
cv2.setNumThreads(4); PD=340; AN=330 # cuánto se agranda el lienzo por lado; media palabra, lo más que puede medir en pantalla
S=cv2.SIFT_create(4000,contrastThreshold=.02); BM=cv2.BFMatcher()
# ref: cuadros completos de donde se toma lo que falta, con el tramo que cubre cada uno. caja: dónde está la palabra en ese cuadro
def pre(g): a=g.astype('f4')/255; a[...,:3]=np.minimum(a[...,:3],a[...,3:]); return a
def rasgos(g): al=g[...,3]; y=cv2.cvtColor(g[...,:3].copy(),cv2.COLOR_RGB2GRAY); return S.detectAndCompute(np.clip(y.astype('f4')+(255-al)*.45,0,255).astype('u1'),(al>150).astype('u1')*255)
def casa(P,Q):
    if P[1] is None or Q[1] is None: return None,0
    m=[p for p,q in BM.knnMatch(P[1],Q[1],k=2) if p.distance<.78*q.distance]
    if len(m)<8: return None,0
    h,s=cv2.findHomography(np.float32([P[0][p.queryIdx].pt for p in m]),np.float32([Q[0][p.trainIdx].pt for p in m]),cv2.RANSAC,3,maxIters=5000); return h,int(s.sum()) if s is not None else 0
def sigue(G,ref,a,z):
    P={ref:rasgos(G[ref])}; R={ref:np.eye(3)}
    for rumbo in (range(ref+1,z),range(ref-1,a-1,-1)):
        ant=ref
        for i in rumbo:
            P[i]=rasgos(G[i]); hd,nd=casa(P[ref],P[i]); hp,n2=casa(P[ant],P[i])
            if nd>=60 or (nd>=25 and nd>=.3*n2): R[i]=hd
            elif hp is not None and n2>=12: R[i]=hp@R[ant]
            else: print('  se pierde en',i); break
            ant=i
    # parejo: las esquinas de la palabra se suavizan en el tiempo para que lo agregado no tiemble
    return R
def parejo(R,q,s=1.2,corte=0):
    if corte and min(R)<corte<=max(R): A,B=parejo({i:R[i] for i in R if i<corte},q,s),parejo({i:R[i] for i in R if i>=corte},q,s); return {**A[0],**B[0]},{**A[1],**B[1]}
    K=sorted(R); X=np.array([cv2.perspectiveTransform(q[None],R[i])[0] for i in K]); W=np.zeros_like(X)
    for n in range(len(K)):
        w=np.exp(-.5*((np.array(K)-K[n])/s)**2); w/=w.sum(); m=(np.array(K)-K[n])@w; v=(w*(np.array(K)-K[n]-m)**2).sum(); u=w*(1-m*(np.array(K)-K[n]-m)/max(v,1e-6)); W[n]=np.tensordot(u,X,1) # recta local, para no atrasarse en las orillas
    return {i:cv2.getPerspectiveTransform(q.astype('f4'),W[n].astype('f4')) for n,i in enumerate(K)},{i:W[n] for n,i in enumerate(K)}
TR=np.array([[1,0,PD],[0,1,PD],[0,0,1]],'f8')
def suavo(a,s):
    k=max(1,int(s/6)); b=cv2.resize(a,None,fx=1/k,fy=1/k,interpolation=cv2.INTER_AREA); return cv2.resize(cv2.GaussianBlur(b,(0,0),s/k),(a.shape[1],a.shape[0]),interpolation=cv2.INTER_LINEAR)
def estira(g,z,cy,y0,y1,ancho=.5): # lo de abajo (fuego, humo) se estira hasta la orilla nueva en vez de repetirse en espejo: en medio no se mueve y se va abriendo hacia las orillas
    h,w=g.shape[:2]; yy,xx=np.mgrid[-PD:h+PD,-PD:w+PD].astype('f4'); mx=w/2*(1/z-1); my=(h-cy)*(1/z-1)
    def inv(d,L,m): # de la distancia en el lienzo grande a la del cuadro: derivada 1 en medio, llega justo a la orilla
        t=np.linspace(0,1,400); f=L*t+m*t**2.2; return np.interp(d,f,L*t,right=L*9).astype('f4')
    a=np.clip((yy-y0)/(y1-y0),0,1); a=a*a*(3-2*a); dx=np.abs(xx-w/2); sx=inv(dx,w/2-1,mx)
    fx=dx*(1-a)+np.where(sx>w,dx+1e4,sx)*a; ys=yy.copy(); b=yy>y0; ys[b]=y0+inv(yy[b]-y0,h-1-y0,my)
    F=cv2.remap(pre(g),w/2+np.sign(xx-w/2)*fx,ys,cv2.INTER_CUBIC,borderMode=cv2.BORDER_CONSTANT,borderValue=(0,0,0,0)).clip(0,1); q=np.clip((w/2-fx)/120,0,1); q=q*q*(3-2*q); q=q*(1-a)+a*np.maximum(q,np.clip(a*3-2,0,1)); return F*np.where(yy>y0,q,0)[...,None],a
def completa(g,H,rf,fu=None,sin=0,piso=0,lejos=170,orilla=0,debajo=0,tinte=(.45,2.2),sinrelleno=0,funde=0,abajo=None,anillo=None,disco=None,suave=0):
    h,w=g.shape[:2]; o=pre(g); E=cv2.warpPerspective(rf,TR@H,(w+2*PD,h+2*PD),flags=cv2.INTER_CUBIC).clip(0,1) if H is not None else np.zeros((h+2*PD,w+2*PD,4),'f4')
    m=np.zeros((h,w),'f4') if fu is None else cv2.warpPerspective(fu,H,(w,h)); lim=1-cv2.dilate((m>.02).astype('f4'),np.ones((5,5))) # el escudo no se repite afuera: solo el humo, el fuego y la luz, y donde estaba el escudo se rellena con lo de alrededor
    if orilla: y=np.arange(w); q=np.clip(np.minimum(y,w-1-y)/orilla,0,1); q=(q*q*(3-2*q)).astype('f4')[None]; mw=cv2.GaussianBlur(cv2.warpPerspective(rf[...,3],H,(w,h)) if H is not None else m,(0,0),3); ab=np.clip((np.arange(h)-(piso or 1e6)+40)/80,0,1).astype('f4')[:,None]; o=o*np.maximum(np.maximum(q,mw),ab)[...,None]
    d=suavo(lim,34); d2=suavo(lim,90); fo=o*lim[...,None]; fi=suavo(fo,34); f2=suavo(fo,90)/np.maximum(d2,.05)[...,None]; fi=(fi+f2*.12)/(d+.12)[...,None]; l2=np.clip(cv2.GaussianBlur(lim,(0,0),12)*2-1,0,1)[...,None]; l3=cv2.GaussianBlur(cv2.erode(lim,np.ones((3,3)),iterations=18),(0,0),16)[...,None]; fo=(fo*l3 if sinrelleno else fo*l2+fi*(1-l2))*(0 if sin else 1)
    if suave: # lo de afuera sigue a la orilla y se va difuminando: una luz o un humo cortado se alarga, no se repite en espejo
        B=cv2.copyMakeBorder(suavo(fo,5),PD,PD,PD,PD,cv2.BORDER_REPLICATE); yy,xx=np.mgrid[-PD:h+PD,-PD:w+PD].astype('f4'); ds=np.maximum(np.maximum(-xx,xx-w+1),np.maximum(-yy,yy-h+1)); u=np.clip(ds/50,0,1)[...,None]; v=np.clip((ds-50)/90,0,1)[...,None]; B=(B*(1-u)+suavo(B,16)*u)*(1-v)+suavo(B,44)*v; B=B*np.array(suave if isinstance(suave,tuple) else (1,1,1,1),'f4')
        B[PD:-PD,PD:-PD]=fo*0+suavo(fo,4)
    else: B=cv2.copyMakeBorder(fo,PD,PD,PD,PD,cv2.BORDER_REFLECT)
    b=cv2.GaussianBlur(B,(0,0),3); u=np.ones(B.shape[:2],'f4'); u[PD:-PD,PD:-PD]=0; u=cv2.GaussianBlur(u,(0,0),12)[...,None]; B=B*(1-u)+b*u
    yy,xx=np.mgrid[-PD:h+PD,-PD:w+PD].astype('f4'); ds=np.maximum(np.maximum(-xx,xx-w+1),-yy); ds=ds if piso else np.maximum(ds,yy-h+1); t=1-np.clip(ds/lejos,0,1); t=t if not piso else np.where(yy>piso,1,t); t=cv2.GaussianBlur((t*t*(3-2*t)).astype('f4'),(0,0),8); B*=t[...,None]
    if abajo is not None: B=abajo[0]+B*(1-abajo[1][...,None])*(1-abajo[0][...,3:])*disco[1]
    if anillo is not None: B=anillo+B*(1-anillo[...,3:])
    for lado in (0,1): # color de lo agregado = el del cuadro junto al corte
        x0=PD if lado==0 else PD+w-70; s=slice(x0,x0+70); oo=o[:,x0-PD:x0-PD+70]; ee=E[PD:-PD,s]; k=((oo[...,3]>.85)&(ee[...,3]>.85)).astype('f4')[...,None]
        if k.sum()<400: continue
        u=cv2.GaussianBlur((oo[...,:3]*k).sum(1)[:,None],(1,0),sigmaX=.1,sigmaY=14,ksize=None) if 0 else None
        f=lambda q:cv2.GaussianBlur(q.reshape(h,1,-1).repeat(3,1),(0,0),sigmaX=.5,sigmaY=18)[:,1]
        num=f((oo[...,:3]*k).sum(1)); den=f((ee[...,:3]*k).sum(1)); gg=((oo[...,:3]*k).sum((0,1))+1)/((ee[...,:3]*k).sum((0,1))+1); ga=np.where(den>.6,num/np.maximum(den,.6),gg).clip(*tinte); ga=np.vstack([np.repeat(ga[:1],PD,0),ga,np.repeat(ga[-1:],PD,0)])
        q=slice(0,PD+w//2) if lado==0 else slice(PD+w//2,None); E[:,q,:3]=np.minimum(E[:,q,:3]*ga[:,None],E[:,q,3:])
    X=E+B*(1-E[...,3:]); r=np.zeros(X.shape[:2],'f4'); r[PD+3:-PD-3,PD+3:-PD-3]=1; r=cv2.GaussianBlur(r,(0,0),1); u=np.zeros(X.shape[:2],'f4'); u[PD:-PD,PD:-PD]=1; r=np.minimum(r,u)
    if H is not None: # cerca del corte, donde la palabra sí coincide, se pasa poco a poco de lo agregado a lo original
        x=np.arange(w+2*PD)-PD; c=np.clip(np.minimum(x-2,w-3-x)/10,0,1).astype('f4')[None]; r=np.where(E[...,3]>.5,np.minimum(r,c),r)
    if abajo is not None: # por los lados, arriba del fuego, el cuadro se funde con lo de afuera; el escudo y las letras no
        x=np.arange(w+2*PD)-PD; c=np.clip(np.minimum(x,w-1-x)/(60 if anillo is None else 16),0,1).astype('f4')[None]; c=c*c*(3-2*c); r=np.minimum(r,np.maximum(c,np.maximum(disco[0],np.where(E[...,3]>.5,1,0)))); r=r*(1-np.clip(abajo[1]*6,0,1))
    if funde and H is not None: x=np.arange(w+2*PD)-PD; c=np.clip(np.minimum(x,w-1-x)/funde,0,1).astype('f4')[None]; r=np.minimum(r,np.maximum(c*c*(3-2*c),np.where((E[...,3]>.5)&(np.minimum(x,w-1-x)[None]>12),1,0)))
    O=np.zeros_like(X); O[PD:-PD,PD:-PD]=o; O=O+X*(1-O[...,3:]) if debajo else O; return O*r[...,None]+X*(1-r[...,None])
def arma(k,cf,prueba=None,ruta=RAIZ+'/data/estudio/escudos/'):
    c,F=T.abre(f'{ruta}{k}.bin'); G=[T.une(c,f) for f in F]; w,h=c['w'],c['h']; n=len(G); HH={}; ext={}; rr={}
    for ref,a,z,ua,uz,cj in cf['refs']:
        q=np.array([[cj[0],cj[1]],[cj[2],cj[1]],[cj[2],cj[3]],[cj[0],cj[3]]],'f4'); R,Q=parejo(sigue(G,ref,a,z),q,cf.get('s',1.2),c['s'][0] if c.get('s') else 0); rf=pre(G[ref]); qd=cf.get('fuera',{}).get(ref)
        M=np.zeros((h,w),'f4'); m=cf.get('m',26); cv2.rectangle(M,(int(cj[0])-m,int(cj[1])-m),(int(cj[2])+m,int(cj[3])+m),1,-1); 
        if cf.get('todo'): ce=cf['circulo'][ref]; cv2.ellipse(M,(ce[0],ce[1]),(ce[2]+4,ce[3]+4),0,0,360,1,-1)
        if cf.get('mascara'): M[:]=0; cv2.fillPoly(M,[np.array(cf['mascara'],'i4')],1); M=cv2.erode(cv2.dilate(M,np.ones((9,9))),np.ones((3,3)))
        M=cv2.GaussianBlur(M,(0,0),2 if cf.get('mascara') else 7); rf=rf*M[...,None]
        if cf.get('solo'): rf=rf*np.clip((cv2.GaussianBlur(rf[...,3:],(0,0),1)-.8)/.15,0,1)[...,None]
        if cf.get('blanco'): mn,mx=rf[...,:3].min(2),rf[...,:3].max(2); rf[...,:3]*=(1-.72*np.clip((mn-.35)/.2,0,1)*np.clip((.45-(mx-mn))/.2,0,1))[...,None]
        ce=cf.get('circulo',{}).get(ref); fu=np.zeros((h,w),'f4')
        t=np.linspace(0,6.283,60); bj=cf.get('fubajo',cj[3]+14); pt=np.concatenate([np.stack([ce[0]+np.cos(t)*ce[2],ce[1]+np.sin(t)*ce[3]],1),[[cj[0]-14,cj[1]-10],[cj[2]+14,cj[1]-10],[cj[2]+14,bj],[cj[0]-14,bj]]]).astype('f4'); cv2.fillConvexPoly(fu,cv2.convexHull(pt).round().astype('i4'),1)
        for i in R:
            if ua<=i<uz: HH[i]=(R[i],rf,fu); 
            if ua<=i<uz or i not in ext: ext[i]=Q[i]
    A=np.ones(n); 
    for i,q in ext.items():
        y=max(w/2-q[:,0].min(),q[:,0].max()-w/2); A[i]=min(1,AN/y)
    for a,z in cf.get('suelta',[]): A[a:z]=1
    A=np.maximum(A,cf.get('min',.5)); v=cf.get('v',9); Z=np.ones(n); ke=np.exp(-.5*(np.arange(-v,v+1)/(v/2.2))**2); ke/=ke.sum()
    tr=[c['e']]+([c['s']] if c.get('s') else []); rz=c['cajaS'][2]/c['caja'][2] if c.get('cajaS') else 1; rz=cf.get('salto',rz)
    def una(A): L=len(A); B=np.array([A[max(0,i-v):i+v+1].min() for i in range(L)]); return np.convolve(np.pad(B,v,'edge'),ke,'valid')
    if len(tr)>1: # la salida empieza del mismo tamaño en que terminó la entrada
        (a,b),(p,q)=tr; Z[p:q]=una(A[p:q]); Z[a:b]=una(np.append(A[a:b-1],min(A[b-1],Z[p]*rz))); f=(Z[b-1]/rz)/Z[p]; u=np.clip(1-np.arange(q-p)/12,0,1); u=u*u*(3-2*u); Z[p:q]*=1+(min(f,1)-1)*u
    else: Z[:]=una(A)
    if cf.get('abre'): a,z=cf['abre']; u=np.clip((np.arange(n)-a)/(z-a),0,1); u=u*u*(3-2*u); Z=Z*u+1-u # antes de que se formen las letras la cámara no se abre
    if cf.get('fijo'): Z[:]=cf['fijo']
    print(k,'abre a',round(Z.min(),3),'en',int(Z.argmin()),'caja',c['caja'],c.get('cajaS')); cy=cf.get('cy',h*.5); O=[]
    for i in (prueba or range(n)):
        z=Z[i]; mas=cf['extra'](i,G,HH,z,cy) if cf.get('extra') and Z[i]<=.9995 else {}
        if i not in HH and Z[i]>.9995: O.append(G[i]); continue
        H,rf,fu=HH.get(i) or (None,None,None); rf=cf['mezcla'](i,rf) if H is not None and cf.get('mezcla') else rf; X=completa(G[i],H,rf,fu,**{q:cf[q](i) if callable(cf[q]) else cf[q] for q in ('sin','piso','lejos','orilla','debajo','tinte','sinrelleno','funde','suave') if q in cf},**mas); M=np.array([[z,0,w/2-z*(w/2+PD)],[0,z,cy-z*(cy+PD)]]); Y=cv2.warpAffine(X,M,(w,h),flags=cv2.INTER_AREA if z<.5 else cv2.INTER_CUBIC,borderValue=(0,0,0,0)).clip(0,1); Y[...,:3]=np.minimum(Y[...,:3],Y[...,3:]); O.append((Y*255).round().astype('u1'))
    if prueba: return O,Z
    mv=lambda b,i:[round(w/2+(b[0]-w/2)*Z[i],1),round(cy+(b[1]-cy)*Z[i],1),round(b[2]*Z[i],1)]
    c['caja']=mv(c['caja'],c['e'][1]-1); 
    if c.get('cajaS'): c['cajaS']=mv(c['cajaS'],c['s'][0])
    return c,O
def guarda(c,O,f,crf=17):
    w,h,X,K,cod,D=C.codifica([T.separa(c,g) for g in O],crf,30,15); c.update(ew=w,eh=h,codec=cod,desc=D,k=K,n=[len(x) for x in X]); j=json.dumps(c).encode(); open(f,'wb').write(struct.pack('<I',len(j))+j+b''.join(X)); print(f,len(O),round(os.path.getsize(f)/1e6,2),'MB',cod)
def hoja(O,nn,f,tw=230,C0=8,fd=(110,150,110)):
    from PIL import Image,ImageDraw
    th=round(O[0].shape[0]*tw/O[0].shape[1]); L=Image.new('RGB',(C0*(tw+4),-(-len(O)//C0)*(th+4)))
    for j,g in enumerate(O):
        a=g[...,3:]/255.; m=Image.fromarray((np.minimum(g[...,:3],g[...,3:])+(1-a)*np.array(fd)).clip(0,255).astype('u1')).resize((tw,th)); ImageDraw.Draw(m).text((3,3),str(nn[j]),fill=(255,255,0)); L.paste(m,(j%C0*(tw+4),j//C0*(th+4)))
    L.save(f,quality=88)
if __name__=='__main__':
    from entero_tramos import CF
    for k in map(int,sys.argv[2:]): c,O=arma(k,CF[k]); guarda(c,O,f'{sys.argv[1]}/{k}.bin')
