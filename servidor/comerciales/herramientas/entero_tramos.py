# ESCUDO=ruta del escudo oficial en png (se calcan las letras del clip 17)
import os,numpy as np,cv2
# refs: (cuadro completo, desde y hasta dónde se sigue, desde y hasta dónde se completa, caja de la palabra en ese cuadro). circulo: dónde está el círculo en ese cuadro
_L={}
def letras17(rf):
    if 'L' not in _L: # las puras letras (sin el fuego de alrededor): se calca del escudo oficial
        import entero as E; from PIL import Image
        o=np.asarray(Image.open(os.environ['ESCUDO']).convert('RGBA')); e=900/o.shape[1]; o=cv2.resize(o,None,fx=e,fy=e,interpolation=cv2.INTER_AREA); c,F=E.T.abre(E.RAIZ+'/data/estudio/escudos/17.bin'); H,n=E.casa(E.rasgos(o),E.rasgos(E.T.une(c,F[104]))); print('  letras: puntos',n)
        L=cv2.warpPerspective(cv2.dilate(o[...,3],np.ones((7,7))).astype('f4')/255,H,(720,1280)); _L['L']=cv2.GaussianBlur(L,(0,0),1.2)
        g=np.random.default_rng(7); N=sum(cv2.GaussianBlur(g.standard_normal((1280,720)).astype('f4'),(0,0),q)*q for q in (5,11,22)); N=(N-N.mean())/N.std(); _L['N']=N
    return _L['L'],_L['N']
def brasa17(i,rf): # las letras se forman a pedazos como las de en medio, y el fuego de alrededor prende cuando prende el del clip
    L,N=letras17(rf); u=np.clip((i-25)/8,0,1)*5.2-2.6; q=np.clip((u-N)/.35,0,1) if i<34 else 1; f=np.clip((i-54)/18,0,1); f=f*f*(3-2*f)
    return rf*(L*q+(1-L)*f)[...,None].astype('f4')
DISCO=(354,455,262)
def extra17(i,G,HH,z,cy): # abajo el fuego se estira; a los lados la llama del aro sigue con la de un cuadro de más adelante, sin espejos
    import entero as E
    h,w=G[i].shape[:2]; P=E.PD; K=sorted(HH); H=HH[max(i,K[0])][0] if i<K[0] else HH[i][0] if i in HH else HH[K[-1]][0]; T=lambda M:E.TR@M
    pt=cv2.perspectiveTransform(np.float32([[[355,952],[DISCO[0],DISCO[1]],[DISCO[0]+DISCO[2],DISCO[1]]]]),H)[0]; y0=float(min(max(pt[0,1],930),1010)); ab=E.estira(G[i],z,cy,y0,y0+80)
    d=np.zeros((h,w),'f4'); cv2.circle(d,DISCO[:2],DISCO[2]+2,1,-1); d=cv2.GaussianBlur(d,(0,0),2); D=cv2.warpPerspective(d,T(H),(w+2*P,h+2*P))
    an=None; u=np.clip((i-32)/10,0,1)
    if i<46:
        s=min(i+34,K[-1]); Hs=HH[s][0]; g=E.pre(G[s]); m=np.zeros((h,w),'f4'); cv2.ellipse(m,DISCO[:2],(DISCO[2]+110,DISCO[2]+150),0,0,360,1,-1); m=cv2.GaussianBlur(m,(0,0),5); y=np.arange(h); m=m*(np.clip((y-330)/90,0,1)*np.clip((690-y)/60,0,1)).astype('f4')[:,None]
        ms=cv2.warpPerspective(m,Hs,(w,h)); an=cv2.warpPerspective(g*ms[...,None],T(H@np.linalg.inv(Hs)),(w+2*P,h+2*P),flags=cv2.INTER_CUBIC).clip(0,1); k=.9*np.clip((29-i)/2,0,1); t=cv2.GaussianBlur(an[...,:3].max(2),(0,0),5)[...,None]; t=an[...,3:]*(.62+.38*t)*np.float32([1,.5,.07]); Dk=cv2.GaussianBlur(D,(0,0),5)[...,None]*k; an[...,:3]=an[...,:3]*(1-Dk)+t*Dk; x=np.arange(w+2*P)-P; an=an*np.where(x>w/2,1,0).astype('f4')[None,:,None]*(1-np.clip((i-38)/8,0,1))
    return dict(abajo=ab,anillo=an,disco=(D,u))
CF={3:dict(sin=1,refs=[(30,22,50,30,50,[80,775,690,1050]),(104,54,118,58,104,[15,770,700,1000])],circulo={30:(350,513,240,285),104:(350,500,260,260)}),
 6:dict(suave=1,refs=[(50,40,126,44,122,[75,710,705,1010])],circulo={50:(362,432,266,316)}),
 9:dict(suave=1,mascara=[(94,746),(255,724),(262,702),(470,702),(478,722),(622,736),(640,800),(645,880),(500,882),(480,905),(215,915),(200,892),(64,896),(66,872),(86,850)],salto=.83,funde=110,solo=1,blanco=1,refs=[(140,46,160,46,140,[70,705,640,905])],circulo={140:(352,500,240,240)}),
 17:dict(min=.68,fubajo=866,cy=900,piso=980,extra=extra17,abre=(21,31),sinrelleno=1,tinte=(.8,1.6),mezcla=brasa17,refs=[(104,23,118,24,90,[20,690,705,950])],circulo={104:(355,455,320,340)}),
 15:dict(suave=1,salto=1.5,tinte=(.9,1.12),todo=1,debajo=1,min=.55,v=11,refs=[(126,100,178,128,175,[45,735,660,970])],circulo={126:(330,494,250,252)},suelta=[(152,193)])}
