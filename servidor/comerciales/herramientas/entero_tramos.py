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
CF={3:dict(sin=1,refs=[(30,22,50,30,50,[80,775,690,1050]),(104,54,118,58,104,[15,770,700,1000])],circulo={30:(350,513,240,285),104:(350,500,260,260)}),
 6:dict(refs=[(50,40,126,44,122,[75,710,705,1010])],circulo={50:(362,432,266,316)}),
 9:dict(mascara=[(94,746),(255,724),(262,702),(470,702),(478,722),(622,736),(640,800),(645,880),(500,882),(480,905),(215,915),(200,892),(64,896),(66,872),(86,850)],salto=.83,funde=110,solo=1,blanco=1,refs=[(140,46,160,46,140,[70,705,640,905])],circulo={140:(352,500,240,240)}),
 17:dict(min=.68,fubajo=866,cy=900,piso=980,orilla=lambda i:0 if i<24 else 14*(min(i,28)-23),abre=(16,31),sinrelleno=1,tinte=(.8,1.6),mezcla=brasa17,refs=[(104,23,118,24,90,[20,690,705,950])],circulo={104:(355,455,320,340)}),
 15:dict(salto=1.5,tinte=(.9,1.12),todo=1,debajo=1,min=.55,v=11,refs=[(126,100,178,128,175,[45,735,660,970])],circulo={126:(330,494,250,252)},suelta=[(152,193)])}
