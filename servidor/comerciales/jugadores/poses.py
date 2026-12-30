import numpy as np, mh
L,R='.L','.R'
def dedos(P,l,c=30):
    s=1 if l=='.L' else -1
    for f in range(2,6):
        for k in (1,2,3): P[f'finger{f}-{k}{l}']=dict(flex=c)
def puno(P,l):
    # puño cerrado con el pulgar encima de los dedos
    for f in range(2,6): P[f'finger{f}-1{l}']=dict(flex=82); P[f'finger{f}-2{l}']=dict(flex=104); P[f'finger{f}-3{l}']=dict(flex=70)
    P['finger1-1'+l]=dict(mano=(.80,.10,.60)); P['finger1-2'+l]=dict(mano=(.42,.62,.66)); P['finger1-3'+l]=dict(mano=(-.05,1,.18))
def suelta(P,l,k=1.):
    # mano natural: dedos medio doblados, mas el meñique
    for f in range(2,6): P[f'finger{f}-1{l}']=dict(flex=k*(16+6*(f-2))); P[f'finger{f}-2{l}']=dict(flex=k*(34+5*(f-2))); P[f'finger{f}-3{l}']=dict(flex=k*20)
def abierta(P,l):
    for f in range(2,6): P[f'finger{f}-1{l}']=dict(flex=6); P[f'finger{f}-2{l}']=dict(flex=16); P[f'finger{f}-3{l}']=dict(flex=12)
def pie(P,l,d): 
    P['foot'+l]=dict(dir=d)
def punta(P,l,d):
    for k in range(1,6): P[f'toe{k}-1{l}']=dict(dir=d)
def tronco(P,rs):
    # reparte la rotacion en la espalda: rs=[(eje,grados)]
    n=['spine05','spine04','spine03','spine02','spine01']
    for b in n: P[b]=dict(r=[(e,a/5) for e,a in rs])
def cabeza(P,rs):
    for b in ('neck01','neck02','neck03','head'): P[b]=dict(r=[(e,a/4) for e,a in rs])
X,Y,Z=(1,0,0),(0,1,0),(0,0,1)
def disparo():
    # el instante antes de pegarle: cadera abierta, pierna derecha cargada atras, tronco girado al lado contrario y brazo izquierdo volando
    P={}; tronco(P,[(X,-16),(Y,52),(Z,-12)]); cabeza(P,[(X,34),(Y,-22),(Z,8)])
    for b in ('upperleg01.R','upperleg02.R'): P[b]=dict(dir=(-.30,-.62,-.80))
    for b in ('lowerleg01.R','lowerleg02.R'): P[b]=dict(dir=(-.05,.38,-1))
    pie(P,R,(.05,.75,-.55)); punta(P,R,(0,.9,-.4))
    for b in ('upperleg01.L','upperleg02.L'): P[b]=dict(dir=(.10,-.86,.52))
    for b in ('lowerleg01.L','lowerleg02.L'): P[b]=dict(dir=(.16,-1,-.24))
    pie(P,L,(.10,-.30,1))
    P['clavicle.L']=dict(r=[(Z,16)]); P['clavicle.R']=dict(r=[(Z,6)])
    for b in ('upperarm01.L','upperarm02.L'): P[b]=dict(dir=(.95,.25,-.35))
    for b in ('lowerarm01.L','lowerarm02.L'): P[b]=dict(dir=(.95,.60,.05))
    for b in ('upperarm01.R','upperarm02.R'): P[b]=dict(dir=(-.55,-.80,.35))
    for b in ('lowerarm01.R','lowerarm02.R'): P[b]=dict(dir=(-.10,-.28,1))
    suelta(P,L,1.1); puno(P,R); return P,mh.rot(Y,np.radians(-34))@mh.rot(X,np.radians(-14))@mh.rot(Z,np.radians(-14))
def remate():
    # despues de pegarle: la pierna sigue hasta arriba y el cuerpo se va para atras, en el aire
    P={}; tronco(P,[(X,20),(Y,36),(Z,-10)]); cabeza(P,[(Y,-24),(X,14)])
    for b in ('upperleg01.R','upperleg02.R'): P[b]=dict(dir=(.22,.28,1))
    for b in ('lowerleg01.R','lowerleg02.R'): P[b]=dict(dir=(.34,.42,1))
    pie(P,R,(.36,.30,1))
    for b in ('upperleg01.L','upperleg02.L'): P[b]=dict(dir=(.05,-1,.05))
    for b in ('lowerleg01.L','lowerleg02.L'): P[b]=dict(dir=(.0,-.80,-.75))
    pie(P,L,(.05,-1,.05)); punta(P,L,(0,-.6,.6))
    P['clavicle.L']=dict(r=[(Z,10)]); P['clavicle.R']=dict(r=[(Z,-14)])
    for b in ('upperarm01.L','upperarm02.L'): P[b]=dict(dir=(.70,-.05,.62))
    for b in ('lowerarm01.L','lowerarm02.L'): P[b]=dict(dir=(.20,.18,1))
    for b in ('upperarm01.R','upperarm02.R'): P[b]=dict(dir=(-.85,.10,-.62))
    for b in ('lowerarm01.R','lowerarm02.R'): P[b]=dict(dir=(-.62,.62,-.70))
    suelta(P,L); suelta(P,R); return P,mh.rot(X,np.radians(-20))@mh.rot(Z,np.radians(8))
def portero():
    # lance: cuerpo estirado, los dos brazos hacia el balon
    P={}; tronco(P,[(Z,14),(X,-10),(Y,14)]); cabeza(P,[(Z,16),(X,-16),(Y,16)])
    for b in ('upperarm01.L','upperarm02.L'): P[b]=dict(dir=(.42,1,.25))
    for b in ('lowerarm01.L','lowerarm02.L'): P[b]=dict(dir=(.22,1,.30))
    P['clavicle.L']=dict(r=[(Z,22)])
    for b in ('upperarm01.R','upperarm02.R'): P[b]=dict(dir=(-.25,.95,.62))
    for b in ('lowerarm01.R','lowerarm02.R'): P[b]=dict(dir=(.42,1,.42))
    P['clavicle.R']=dict(r=[(Z,-22)])
    for b in ('upperleg01.L','upperleg02.L'): P[b]=dict(dir=(.10,-1,-.22))
    for b in ('lowerleg01.L','lowerleg02.L'): P[b]=dict(dir=(-.10,-1,-.62))
    pie(P,L,(-.05,-1,-.15))
    for b in ('upperleg01.R','upperleg02.R'): P[b]=dict(dir=(-.42,-.50,.90))
    for b in ('lowerleg01.R','lowerleg02.R'): P[b]=dict(dir=(-.32,-1,-.62))
    pie(P,R,(-.2,-1,-.05))
    abierta(P,L); abierta(P,R); return P,np.eye(3)
def chilena():
    P={}; tronco(P,[(X,22),(Y,-10)]); cabeza(P,[(X,24)])
    for b in ('upperleg01.R','upperleg02.R'): P[b]=dict(dir=(-.05,.62,1))
    for b in ('lowerleg01.R','lowerleg02.R'): P[b]=dict(dir=(.0,1,.80))
    pie(P,R,(0,1,.95))
    for b in ('upperleg01.L','upperleg02.L'): P[b]=dict(dir=(.22,-.55,1))
    for b in ('lowerleg01.L','lowerleg02.L'): P[b]=dict(dir=(.10,-1,-.15))
    pie(P,L,(.05,-1,.35))
    for b in ('upperarm01.L','upperarm02.L'): P[b]=dict(dir=(.95,-.12,-.35))
    for b in ('lowerarm01.L','lowerarm02.L'): P[b]=dict(dir=(.75,-.55,-.45))
    for b in ('upperarm01.R','upperarm02.R'): P[b]=dict(dir=(-.85,-.10,-.75))
    for b in ('lowerarm01.R','lowerarm02.R'): P[b]=dict(dir=(-.5,-.45,-1))
    suelta(P,L); suelta(P,R); return P,mh.rot(X,np.radians(-78))
def festejo():
    P={}; tronco(P,[(X,-12),(Y,10)]); cabeza(P,[(X,-14)])
    for b in ('upperarm01.L','upperarm02.L'): P[b]=dict(dir=(.62,.95,.18))
    for b in ('lowerarm01.L','lowerarm02.L'): P[b]=dict(dir=(.10,1,.10))
    P['clavicle.L']=dict(r=[(Z,20)])
    for b in ('upperarm01.R','upperarm02.R'): P[b]=dict(dir=(-.85,-.35,.25))
    for b in ('lowerarm01.R','lowerarm02.R'): P[b]=dict(dir=(-.10,.45,1))
    for b in ('upperleg01.R','upperleg02.R'): P[b]=dict(dir=(-.18,-.25,1))
    for b in ('lowerleg01.R','lowerleg02.R'): P[b]=dict(dir=(-.05,-1,-.30))
    pie(P,R,(-.05,-.8,.7))
    for b in ('upperleg01.L','upperleg02.L'): P[b]=dict(dir=(.10,-1,-.15))
    for b in ('lowerleg01.L','lowerleg02.L'): P[b]=dict(dir=(.05,-1,-.55))
    pie(P,L,(.05,-1,.18)); puno(P,L); puno(P,R); return P,mh.rot(Y,np.radians(0))
TODAS=dict(disparo=disparo,remate=remate,portero=portero,chilena=chilena,festejo=festejo)
