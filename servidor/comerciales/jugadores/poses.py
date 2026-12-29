import numpy as np, mh
L,R='.L','.R'
def dedos(P,l,c=30):
    s=1 if l=='.L' else -1
    for f in range(2,6):
        for k in (1,2,3): P[f'finger{f}-{k}{l}']=dict(flex=c)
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
    P={}; tronco(P,[(X,12),(Y,34),(Z,-6)]); cabeza(P,[(Y,-26),(X,16)])
    P['pelvis.R']=dict(r=[(X,-14)])
    P['upperleg01.R']=dict(dir=(.10,.10,1)); P['upperleg02.R']=dict(dir=(.10,.10,1)); P['lowerleg01.R']=dict(dir=(.20,.42,1)); P['lowerleg02.R']=dict(dir=(.20,.42,1)); pie(P,R,(.22,.25,1))
    P['upperleg01.L']=dict(dir=(.10,-1,.12)); P['upperleg02.L']=dict(dir=(.10,-1,.12)); P['lowerleg01.L']=dict(dir=(.02,-1,-.62)); P['lowerleg02.L']=dict(dir=(.02,-1,-.62)); pie(P,L,(.05,-.75,.62)); punta(P,L,(0,-.15,1))
    P['clavicle.L']=dict(r=[(Z,4)]); P['clavicle.R']=dict(r=[(Z,-14)])
    for b in ('upperarm01.L','upperarm02.L'): P[b]=dict(dir=(.75,-.28,-.75))
    for b in ('lowerarm01.L','lowerarm02.L'): P[b]=dict(dir=(.45,-.10,-1))
    for b in ('upperarm01.R','upperarm02.R'): P[b]=dict(dir=(-.55,.42,.80))
    for b in ('lowerarm01.R','lowerarm02.R'): P[b]=dict(dir=(-.25,.62,.85))
    dedos(P,L,22); dedos(P,R,26); return P,mh.rot(X,np.radians(-14))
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
    dedos(P,L,14); dedos(P,R,14); return P,np.eye(3)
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
    dedos(P,L,16); dedos(P,R,16); return P,mh.rot(X,np.radians(-78))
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
    pie(P,L,(.05,-1,.18)); dedos(P,L,85); dedos(P,R,85); return P,mh.rot(Y,np.radians(0))
TODAS=dict(disparo=disparo,portero=portero,chilena=chilena,festejo=festejo)
