# El cierre del noticiero llena la pantalla, parado y acostado: el escudo queda donde estaba y alrededor siguen las chispas, el humo y la luz del mismo clip sobre un fondo propio, sin recuadros ni franjas.
# uso: ESCUDO=escudo-oficial.png cierre.py s1|s5|s7 v|h salida.bin [cuadros de prueba]     Parte de s1, s5 y s7 como venían (commit 9ab4778)
import sys,os,json,struct,numpy as np,cv2
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import entero as E; from PIL import Image; T,C=E.T,E.C
K={'s1':dict(desde=0,quita=(46,40,70,40),cerca=.66,v=(1.75,.45),h=(1.78,.46)),'s5':dict(desde=0,quita=(4,4,4,4),cerca=.82,v=(1.5,.45),h=(1.13,.47)),'s7':dict(desde=8,quita=(0,0,0,0),cerca=.82,v=(1.5,None),h=(1.12,.47))} # quita: arriba, izquierda, abajo, derecha (el marco de la tele del clip 1)
def sua(a): a=np.clip(a,0,1); return a*a*(3-2*a)
def main(k,f,sal,nn=None):
    q=K[k]; c,F=T.abre(f'{E.RAIZ}/data/estudio/noticiero/{k}.bin'); F=F[q['desde']:]; n=len(F); h,w=F.shape[1:3]; W,H=(1080,1920) if f=='v' else (1920,1080); s,py=q[f]
    o=np.asarray(Image.open(os.environ['ESCUDO']).convert('RGBA')); e=900/o.shape[1]; o=cv2.resize(o,None,fx=e,fy=e,interpolation=cv2.INTER_AREA); P=E.rasgos(o); bb=np.argwhere(o[...,3]>60); (y0,x0),(y1,x1)=bb.min(0),bb.max(0); esq=np.array([[x0,y0],[x1,y0],[x1,y1],[x0,y1]],'f4')
    Q={}
    for i in range(n):
        g=np.dstack([F[i],np.full((h,w),255,'u1')]); ra=E.rasgos(g); m,c2=E.casa(P,ra) if ra[1] is not None and len(ra[1])>3 else (None,0)
        if c2>=25: z=cv2.perspectiveTransform(esq[None],m)[0]; Q[i]=z if abs((z[1,0]-z[0,0])/(x1-x0)/((z[3,1]-z[0,1])/(y1-y0))-1)<.06 else None
    Q={i:z for i,z in Q.items() if z is not None}; I=sorted(Q); print(k,f,n,'escudo seguido en',len(I),'de',n); X=np.array([Q[i] for i in I]).reshape(len(I),8); X=np.stack([np.interp(range(n),I,cv2.medianBlur(X[:,j:j+1].astype('f4'),3)[:,0]) for j in range(8)],1).reshape(n,4,2)
    fin=X[-1]; print('  escudo al final',fin[0].round(),fin[2].round(),'ancho',round(fin[1,0]-fin[0,0])); cx,cy=fin[:,0].mean(),fin[:,1].mean(); M=np.array([[s,0,W/2-s*cx],[0,s,(H*py-s*cy) if py else (H-h*s)/2]]); 
    if not py: M[0,2]=(W-w*s)/2
    a,l,b,r=q['quita']; lleno=M[0,2]<=0 and M[1,2]<=0 and w*s+M[0,2]>=W-1 and h*s+M[1,2]>=H-1; print('  llena solo' if lleno else '  se completa')
    R=np.random.default_rng(3); pa=[(R.uniform(0,W),R.uniform(0,H),R.uniform(-14,14),R.uniform(-60,-16),R.uniform(1.2,3.6),R.uniform(0,6.3),R.random()<.3) for _ in range(150 if f=='h' else 110)]; Y,XX=np.mgrid[0:H,0:W].astype('f4'); rr=np.hypot((XX-W/2)/(W*.62),(Y-H*(py or .45))/(H*.62)); glo=(1-sua(rr/1.25))[...,None]; fo=glo*np.array([.028,.045,.16],'f4')+np.exp(-((rr-.15)/.55)**2)[...,None]*np.array([.05,.018,.0],'f4'); O=[]
    ux,uy=M[0,2]+s*cx,M[1,2]+s*cy; dx,dy=XX-ux,Y-uy; rad=np.hypot(dx,dy)+1e-3; co,se=dx/rad,dy/rad; ex=np.where(dx<0,ux-(M[0,2]+s*(l+10)),M[0,2]+s*(w-r-10)-ux); ey=np.where(dy<0,uy-(M[1,2]+s*(a+10)),M[1,2]+s*(h-b-10)-uy); ee=((np.abs(co)/ex)**5+(np.abs(se)/ey)**5)**(-.2); r0=q['cerca']*ee; t=np.maximum(rad-r0,0); r2=np.where(rad>r0,r0+(ee-r0)*(1-np.exp(-t/(ee-r0))),rad); mx=((ux+co*r2-M[0,2])/s).astype('f4'); my=((uy+se*r2-M[1,2])/s).astype('f4'); lj=sua(t/(.5*min(W,H)*.6))[...,None].astype('f4'); ca=(1-.45*sua(t/(.75*max(W,H)*.6)))[...,None].astype('f4')
    k2=max(W/(w-l-r-16),H/(h-a-b-16))*1.02; M2=np.array([[k2,0,W/2-k2*((l+w-r)/2)],[0,k2,H*.47-k2*((a+h-b)/2)]]); M2[1,2]=min(0-k2*(a+8),max(M2[1,2],H-k2*(h-b-8)))
    for i in (nn or range(n)):
        S=F[i].astype('f4')/255; A=cv2.warpAffine(S,M,(W,H),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE).clip(0,1)
        if lleno: O.append((A*255).round().astype('u1')); continue
        # el escudo, aparte, para que nada le caiga encima y para que no se repita en el fondo
        z=X[i]; HH=cv2.getPerspectiveTransform(esq,z.astype('f4')); es=cv2.warpPerspective(cv2.dilate(o[...,3],np.ones((15,15))),HH,(w,h)).astype('f4')/255; es=cv2.GaussianBlur(es,(0,0),2.5); d=1-np.clip(es*1.6,0,1); es2=cv2.warpAffine(es,M,(W,H),flags=cv2.INTER_LINEAR)[...,None]
        sf=S*d[...,None]; N=sum(E.suavo(sf,g)*k for g,k in((14,1),(45,.08),(120,.004)))/sum(E.suavo(d,g)*k for g,k in((14,1),(45,.08),(120,.004)))[...,None]; L=sf+N*(1-d[...,None])
        V=cv2.remap(L.astype('f4'),mx,my,cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE).clip(0,1); V=V*(1-lj)+cv2.GaussianBlur(V,(0,0),2.2)*lj; V*=ca # cerca del escudo el clip tal cual; hacia afuera se estira desde el centro hasta la orilla de la pantalla
        ma=1-lj; V=V*(1-es2)+A*es2
        ch=np.zeros((H,W,3),'f4'); t=i/30
        for x,y,vx,vy,ra_,fa,az in pa:
            p=(x+vx*t,(y+vy*t)%H); br=(.35+.65*np.sin(fa+t*5)**2); cv2.circle(ch,(int(p[0]*8),int(p[1]*8)),int(ra_*8),(.25*br,.45*br,1.*br) if az else (1.*br,.5*br,.14*br),-1,cv2.LINE_AA,3)
        ch=ch+cv2.GaussianBlur(ch,(0,0),5)*.9; su=(fo+ch*.8*(1-ma*.75))*(1-es2); V=1-(1-V.clip(0,1))*(1-su.clip(0,1)); R0=np.random.default_rng(i); V=V+(R0.random((H,W,1),'f4')-.5)/255*1.6; O.append((V.clip(0,1)*255).round().astype('u1'))
    if nn:
        tw=300 if f=='v' else 480; th=round(H*tw/W); cc=4 if f=='h' else 7; S=Image.new('RGB',(cc*(tw+4),-(-len(O)//cc)*(th+4)),(0,120,0))
        for j,g in enumerate(O): S.paste(Image.fromarray(g).resize((tw,th)),(j%cc*(tw+4),j//cc*(th+4)))
        S.save(sal,quality=90); return
    w2,h2,Xs,Kk,cod,De=C.codifica(O,19,30,15); c.update(w=W,h=H,ew=w2,eh=h2,codec=cod,desc=De,k=Kk,e=[0,n],fps=30,n=[len(x) for x in Xs]); j=json.dumps(c).encode(); open(sal,'wb').write(struct.pack('<I',len(j))+j+b''.join(Xs)); print(sal,n,round((len(j)+sum(map(len,Xs)))/1e6,2),'MB',cod,c.get('toca'))
if __name__=='__main__': main(sys.argv[1],sys.argv[2],sys.argv[3],[int(x) for x in sys.argv[4].split(',')] if len(sys.argv)>4 else None)
