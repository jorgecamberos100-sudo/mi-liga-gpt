# Un futbolista en pose, con playera y short de tela simulada. uso: jugador.py pose giroCamara salida [muestras] [alto px]
from escena import *; import poses
nombre,sal=sys.argv[1],sys.argv[2]; cfg=dict(a.split('=') for a in sys.argv[3:]); N=int(cfg.get('n',20)); FIN=N+int(cfg.get('asienta',12)); SIM=cfg.get('sim','1')=='1'
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene
import tipos; c=tipos.crea(cfg.get('tipo','a'),{'grito':tipos.GRITO,'esfuerzo':tipos.ESFUERZO}.get(cfg.get('gesto','')))
ro=c.ropa('outfit_male_casualsuit04'); sh=c.ropa('shoes_shoes06'); ha=c.ropa(c.tipo['pelo']) if c.tipo['pelo']!='rapado' else None; ce=c.ropa(c.tipo['ceja']); di=c.ropa('teeth_teeth_base')
PO,rz=poses.TODAS[nombre]()
from scipy.spatial.transform import Rotation as Ro, Slerp
def mezcla(t):
    # la pose a medio camino: se interpola cada rotacion del mundo
    return t
R1=mh.pose(c,PO,rz); 
def pose_t(t):
    if t>=1: return R1
    # interpola rotaciones locales
    M1=R1[0]; loc=np.zeros_like(M1); ix={n:i for i,n in enumerate(c.nb)}
    M=np.zeros_like(M1); H={}; T=np.zeros((len(c.nb),3)); rzt=Ro.from_rotvec(Ro.from_matrix(rz).as_rotvec()*t).as_matrix(); W0=[None]*len(c.nb)
    for n in c.orden:
        p=c.bones[n]['parent']; A=rz.T@M1[ix[n]]; B=(rz.T@M1[ix[p]]) if p else np.eye(3); l=Ro.from_matrix(B.T@A).as_rotvec()*t
        Rp=W0[ix[p]] if p else np.eye(3); Rn=Rp@Ro.from_rotvec(l).as_matrix(); W0[ix[n]]=Rn
        H[n]=(H[p]+Rp@(c.h[n]-c.h[p])) if p else c.h[n].copy()
        M[ix[n]]=rzt@Rn; T[ix[n]]=rzt@(H[n]-Rn@c.h[n]-c.h['root'])+c.h['root']
    return M,T
# --- prendas a partir de la ropa CC0: la playera es la parte de arriba; el short, la mezclilla cortada y abierta
fs,fu=caras(ro); import collections
par=list(range(len(ro['v'])))
def fi(a):
    while par[a]!=a: par[a]=par[par[a]]; a=par[a]
    return a
for f in fs:
    for x in f[1:]: par[fi(x)]=fi(f[0])
g=collections.defaultdict(list)
for i,f in enumerate(fs): g[fi(f[0])].append(i)
G=sorted(g.values(),key=len,reverse=True)
def parte(ids,cond=lambda f:True):
    ids=[i for i in ids if cond(fs[i])]; us=sorted({x for i in ids for x in fs[i]}); m={a:k for k,a in enumerate(us)}
    return dict(v=ro['v'][us].copy(),W=ro['W'][us],f=[[m[x] for x in fs[i]] for i in ids],u=[fu[i] for i in ids],uv=ro['uv'])
ys=[(len(i),ro['v'][[x for k in i for x in fs[k]]][:,1].mean(),ro['v'][[x for k in i for x in fs[k]]][:,1].min(),ro['v'][[x for k in i for x in fs[k]]][:,1].max()) for i in G]; print('partes',ys[:8])
hip=c.h['upperleg01.L'][1]; rod=c.h['lowerleg01.L'][1]
arriba=[i for k,i in enumerate(G) if ys[k][1]>hip+1]; abajo=[i for k,i in enumerate(G) if ys[k][1]<=hip+1]
playera=parte([i for a in arriba for i in a]); corte=rod+(hip-rod)*.20
short=parte([i for a in abajo for i in a],lambda f:np.mean([ro['v'][x][1] for x in f])>corte)
def subdiv(p):
    v,W=p['v'].tolist(),list(p['W']); uv=p['uv'].tolist(); ev,eu={},{}; F,U=[],[]
    def md(d,L,a,b,X=None):
        k=(min(a,b),max(a,b))
        if k not in d: d[k]=len(L); L.append([(x+y)/2 for x,y in zip(L[a],L[b])]); X is not None and X.append((X[a]+X[b])/2)
        return d[k]
    for f,u in zip(p['f'],p['u']):
        n=len(f); e=[md(ev,v,f[i],f[(i+1)%n],W) for i in range(n)]; q=[md(eu,uv,u[i],u[(i+1)%n]) for i in range(n)]
        cc=len(v); v.append(np.mean([v[x] for x in f],0).tolist()); W.append(np.mean([W[x] for x in f],0)); cu=len(uv); uv.append(np.mean([uv[x] for x in u],0).tolist())
        for i in range(n): F.append([f[i],e[i],cc,e[i-1]]); U.append([u[i],q[i],cu,q[i-1]])
    return dict(v=np.array(v),W=np.array(W),f=F,u=U,uv=np.array(uv))
for _ in range(int(cfg.get('fino',2))): playera=subdiv(playera); short=subdiv(short)
print('caras playera',len(playera['f']),'short',len(short['f']))
# holgura
def abre(p,ejes,cuanto):
    from collections import defaultdict
    n=np.zeros_like(p['v']); 
    for f in p['f']:
        a=np.cross(p['v'][f[1]]-p['v'][f[0]],p['v'][f[-1]]-p['v'][f[0]]); a/=np.linalg.norm(a)+1e-9
        for x in f: n[x]+=a
    n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-9; p['v']+=n*cuanto(p['v'])[:,None]
cad=c.h['spine03'][1]; abre(playera,None,lambda v:.10+.16*np.clip((c.h['spine01'][1]-v[:,1])/(c.h['spine01'][1]-hip),0,1)+.14*np.clip((abs(v[:,0])-1.9)/1.0,0,1))
abre(short,None,lambda v:.05+.62*np.clip((hip+.9-v[:,1])/(hip+.9-corte),0,1)**.8)
fal=np.clip((c.h['spine03'][1]-playera['v'][:,1])/(c.h['spine03'][1]-playera['v'][:,1].min()),0,1)*(abs(playera['v'][:,0])<2.6); playera['v'][:,1]-=fal*float(cfg.get('largo',.35))
# --- medias: la pierna, un poco mas gruesa, de debajo de la rodilla al tobillo
tob=c.h['foot.L'][1]; med_top=rod-.35
Fb=[(f.tolist() if f[3]!=f[0] else f[:3].tolist(),u.tolist() if f[3]!=f[0] else u[:3].tolist()) for f,u in zip(c.fv,c.fu) if f.max()<13380]
qz=sh['quita']; Fb=[(f,u) for f,u in Fb if not (any(x in qz for x in f) and max(c.v[x][1] for x in f)<tob+.75)]
nb=np.zeros_like(c.v)
for f,_ in Fb:
    a=np.cross(c.v[f[1]]-c.v[f[0]],c.v[f[-1]]-c.v[f[0]]); a/=np.linalg.norm(a)+1e-9
    for x in f: nb[x]+=a
nb/=np.linalg.norm(nb,axis=1,keepdims=True)+1e-9
esm=lambda f:all(c.v[x][1]<med_top for x in f) and all(abs(c.v[x][0])<4 for x in f)
Fp=Fb
S['guante']=0.
if cfg.get('guante')=='1':
    iw=[i for i,n in enumerate(c.nb) if n.startswith(('wrist','finger','metacarpal'))]; wm=c.W[:,iw].sum(1); mu=abs(c.h['wrist.L'][0]); S['guante']=float(mu)
    c.v+=nb*(np.clip((wm-.3)/.5,0,1)*.085+.05*np.clip((wm-.3)/.5,0,1)*(abs(c.v[:,0])<mu+.35))[:,None]
def compacta(v,W,F):
    us=sorted({x for f,_ in F for x in f}); m={a:k for k,a in enumerate(us)}; return v[us],W[us],[[m[x] for x in f] for f,_ in F],[u for _,u in F]
gr=float(cfg.get('piel',.8))
M=dict(piel=mat('piel',(1,1,1),.42,cfg.get('tono','skin_young_caucasian_male.jpg')),playera=mat('playera',(.8,.8,.8),.75),short=mat('short',(.8,.8,.8),.8),media=mat('media',(.8,.8,.8),.85),zapato=mat('zapato',(.8,.8,.8),.3,'outfit_shoes06.jpg'),ceja=mat('ceja',(1,1,1),.6,ce['m']['material']['diffuse'],True),diente=mat('diente',(.95,.95,.92),.2),ojo=mat('ojo',(.9,.9,.9),.2))
if ha: M['pelo']=mat('pelo',(1,1,1),.5,ha['m']['material']['diffuse'],True)
barba(M['piel']); obs={}
def pon(n,v,W,f,u,uv,m):
    o=malla(n,mh.piel(v,W,pose_t(0)),f,M[m],uv,u); at=o.data.attributes.new('reposo','FLOAT_VECTOR','POINT'); at.data.foreach_set('vector',np.asarray(v,'f4').ravel()); obs[n]=(o,v,W); return o
v,W,f,u=compacta(c.v,c.W,Fp); o=pon('piel',v,W,f,u,c.uv,'piel'); at=o.data.attributes.new('barba','FLOAT','POINT'); at.data.foreach_set('value',c.barba[sorted({x for q,_ in Fp for x in q})].astype('f4'))
f,u=caras(sh); pon('zapato',sh['v'],sh['W'],f,u,sh['uv'],'zapato'); 
if ha: f,u=caras(ha); pon('pelo',ha['v'],ha['W'],f,u,ha['uv'],'pelo')
for n,x in (('ceja',ce),('diente',di)): f,u=caras(x); pon(n,x['v'],x['W'],f,u,x['uv'],n)
ey=c.ropa('eyes_low-poly'); f,u=caras(ey); M['ojos']=mat('ojos',(1,1,1),.2,'eyes_brown.png'); pon('ojos',ey['v'],ey['W'],f,u,ey['uv'],'ojos')
v,W,f,u=compacta(c.v,c.W,[x for x in Fb]); M['nada']=mat('nada',(1,1,1)); cu=pon('choque',v,W,f,u,c.uv,'nada')
pl=pon('playera',playera['v'],playera['W'],playera['f'],playera['u'],playera['uv'],'playera'); so=pon('short',short['v'],short['W'],short['f'],short['u'],short['uv'],'short')
def animar(o,v,W):
    o.shape_key_add(name='b'); k=o.data.shape_keys; k.use_relative=False
    for i in range(1,N+1):
        kb=o.shape_key_add(name=str(i),from_mix=False); kb.data.foreach_set('co',P3(mh.piel(v,W,PT[i])).ravel())
    fr=[b.frame for b in k.key_blocks]; k.eval_time=0; k.keyframe_insert('eval_time',frame=1); k.eval_time=fr[-1]; k.keyframe_insert('eval_time',frame=1+N)
    try:
        for fc in k.animation_data.action.layers[0].strips[0].channelbags[0].fcurves:
            for p in fc.keyframe_points: p.interpolation='LINEAR'
    except Exception as e: print('fc',e)
if SIM:
    PT=[pose_t((1-math.cos(math.pi*i/N))/2) for i in range(N+1)]; S.frame_start=1; S.frame_end=FIN
    for n in ('choque','playera','short'): animar(*obs[n])
    cu.modifiers.new('c','COLLISION'); cu.collision.thickness_outer=.006; cu.collision.cloth_friction=8
    def tela(o,v,W,pin,rig):
        vg=o.vertex_groups.new(name='pin'); [vg.add([i],float(p),'REPLACE') for i,p in enumerate(pin) if p>0]
        m=o.modifiers.new('t','CLOTH'); s=m.settings; s.quality=6; s.mass=.18; s.tension_stiffness=s.compression_stiffness=18; s.shear_stiffness=8; s.bending_stiffness=rig; s.air_damping=1.2; s.vertex_group_mass='pin'; s.pin_stiffness=1
        m.collision_settings.collision_quality=3; m.collision_settings.distance_min=.006; m.collision_settings.use_self_collision=False; m.point_cache.frame_end=FIN
    v=short['v']; top=v[:,1].max(); tela(so,v,short['W'],np.where(v[:,1]>top-.45,1,0),.6)
    mc=so.modifiers.new('c','COLLISION'); so.collision.thickness_outer=.008; so.collision.cloth_friction=6
    v=playera['v']; cue=v[:,1].max(); d=np.linalg.norm(v-np.array([0,c.h['neck01'][1],c.h['neck01'][2]]),axis=1); tela(pl,v,playera['W'],np.where(d<1.05,1,np.where(d<1.5,.25,0)),.35)
    grav=[float(x) for x in cfg.get('grav','0,0,-6').split(',')]; S.gravity=grav
    import time; a=time.time()
    for fr in range(1,FIN+1): S.frame_set(fr)
    print('tela',round(time.time()-a),'s')
    dg=bpy.context.evaluated_depsgraph_get()
    for n in ('playera','short'):
        o=obs[n][0]; me=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); q=bpy.data.objects.new(n+'_f',me); bpy.context.collection.objects.link(q); obs[n]=(q,None,None); bpy.data.objects.remove(o)
PTf=pose_t(1)
for n in list(obs):
    o,v,W=obs[n]
    if v is not None and n!='choque':
        if o.data.shape_keys: o.shape_key_clear()
        o.data.vertices.foreach_set('co',P3(mh.piel(v,W,PTf)).ravel()); o.data.update()
bpy.data.objects.remove(cu)
for n in ('playera','short'):
    o=obs[n][0]; m=o.modifiers.new('g','SOLIDIFY'); m.thickness=.004; m.offset=1; m=o.modifiers.new('s','SUBSURF'); m.levels=m.render_levels=1
for n in ('piel',): m=obs[n][0].modifiers.new('s','SUBSURF'); m.levels=m.render_levels=1
S['med']=float(med_top); S['tob']=float(tob); S['pecho']=float(c.h['spine01'][1]); S['cadera']=float(hip); S['corte']=float(corte); S['hombro']=float(c.h['upperarm01.L'][0]); S['cuello']=float(c.h['neck01'][1]); S['codo']=[float(x) for x in c.h['lowerarm01.L']]; S['hom']=[float(x) for x in c.h['upperarm01.L']]
bpy.ops.wm.save_as_mainfile(filepath=sal+'.blend')
