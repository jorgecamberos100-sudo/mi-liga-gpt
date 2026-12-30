# Los cuatro futbolistas: cuerpos adultos y fuertes, cada uno con su cara, su pelo y su barba.
import numpy as np, mh
LR=lambda k,w:{'armslegs/l-'+k:w,'armslegs/r-'+k:w}
CUERPO={**LR('upperarm-shoulder-muscle-incr',.45),**LR('upperarm-muscle-incr',.7),**LR('lowerarm-muscle-incr',.7),**LR('upperleg-muscle-incr',.8),**LR('lowerleg-muscle-incr',.8),**LR('hand-scale-incr',.25),
 'torso/torso-vshape-incr':.35,'torso/torso-muscle-pectoral-incr':.5,'torso/torso-muscle-dorsi-incr':.6,'torso/torso-scale-horiz-incr':.12,'neck/neck-scale-horiz-incr':.45,'neck/neck-scale-depth-incr':.3,'neck/neck-back-scale-depth-incr':.4,
 'head/head-scale-vert-decr':.25,'head/head-scale-depth-decr':.15,'head/head-scale-horiz-decr':.12}
def cara(cuad,menton,ancho,ceja,ojo,nariz,pom,**k):
    d={'head/head-square':cuad,'head/head-rectangular':k.get('rect',.2),'chin/chin-width-incr':ancho,'chin/chin-jaw-drop-incr':k.get('quijada',.6),'chin/chin-prominent-incr':menton,'chin/chin-height-incr':k.get('alto',.3),'eyebrows/eyebrows-trans-down':ceja,'eyebrows/eyebrows-trans-forward':.6,
     'eyes/l-eye-scale-decr':ojo,'eyes/r-eye-scale-decr':ojo,'nose/nose-scale-vert-incr':nariz,'nose/nose-hump-incr':nariz*.8,'nose/nose-width1-incr':k.get('ala',.2),'cheek/l-cheek-bones-incr':pom,'cheek/r-cheek-bones-incr':pom,'cheek/l-cheek-volume-decr':.6,'cheek/r-cheek-volume-decr':.6,'forehead/forehead-trans-backward':.2,'head/head-fat-decr':.35}
    return d
def gesto(**g):
    d={}
    for k,w in g.items():
        for r in('caucasian',): d[f'expression/units/{r}/'+k.replace('_','-')]=w
    return d
ESFUERZO=gesto(eyebrows_left_down=.9,eyebrows_right_down=.9,eye_left_slit=.5,eye_right_slit=.5,mouth_retraction=.6,mouth_open=.18,nose_compression=.5)
GRITO=gesto(eyebrows_left_down=.7,eyebrows_right_down=.7,eye_left_slit=.7,eye_right_slit=.7,mouth_open=1.0,mouth_retraction=.45,nose_compression=.6)
TIPOS=dict(
 a=dict(raza=(.25,.15,.60),edad=.22,cara=cara(.6,.5,.7,.6,.45,.4,.6),pelo='hair_short02',ceja='eyebrows_eyebrow010',barba=.85),   # delantero con barba corta
 b=dict(raza=(.10,.35,.55),edad=.15,cara=cara(.35,.6,.55,.5,.4,.55,.8,rect=.5),pelo='hair_short04',ceja='eyebrows_eyebrow001',barba=.35), # portero, apenas sombra
 c=dict(raza=(.45,.10,.45),edad=.18,cara=cara(.7,.4,.8,.7,.45,.2,.6,ala=.6),pelo='hair_short01',ceja='eyebrows_eyebrow012',barba=.75),   # el de la chilena
 d=dict(raza=(.20,.30,.50),edad=.30,cara=cara(.75,.6,.9,.7,.5,.45,.5),pelo='rapado',ceja='eyebrows_eyebrow010',barba=1.0)) # el que festeja, barba cerrada
def crea(t,g=None):
    T=TIPOS[t]; c=mh.Cuerpo(musc=.86,peso=.45,alto=.62,raza=T['raza'],edad=T['edad'],extra={**CUERPO,**T['cara'],**(g or {})})
    # barba: de la patilla al menton, sin labios ni cuello
    v,h=c.v,c.h; men=c.t['jaw']; boca=(h['oris05'][1]+h['oris01'][1])/2-.02; oj=h['eye.L'][1]; x,y,z=abs(v[:,0]),v[:,1],v[:,2]; zf=c.t['jaw'][2]
    suave=lambda a,b,q:np.clip((q-a)/(b-a),0,1)
    lat=suave(zf+.35,zf-.75,z) # 0 al frente, 1 en la oreja
    techo=(boca+.17)*(1-lat)+(oj-.02)*lat; k=1-suave(techo-.10,techo+.05,y); piso=men[1]-.10+.30*lat; k*=suave(piso-.12,piso+.06,y)
    lab=((x/.27)**2+((y-boca+.02)/.115)**2); k*=np.where(z>zf,suave(.8,1.5,lab),1); k*=suave(-.35,.05,z); 
    # pelo rapado: el casco del craneo, con su linea de nacimiento
    if T['pelo']=='rapado':
        li=np.interp(z,[-1.2,-.4,.10,.5,.95,1.5],[oj-.95,oj-.75,oj-.02,oj+.22,oj+.52,oj+.66]); r=suave(li-.03,li+.05,y); oreja=(x>.74)&(z>-.35)&(z<.45)&(y<oj+.18); r[oreja]=0; c.rapado=r
    c.barba=np.clip(k,0,1)*T['barba']
    if T['pelo']=='rapado': c.barba=np.maximum(c.barba,c.rapado*.95)
    c.barba[13380:]=0; c.tipo=T; return c
