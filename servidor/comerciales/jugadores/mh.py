# Lee el cuerpo, la ropa y el esqueleto de MakeHuman (CC0) y los pone en pose. Solo numpy.
import json,struct,gzip,numpy as np
A=__import__("os").environ.get("MH_DATOS","/home/user/dl/ara/package/assets/")
def pack(f):
    b=gzip.decompress(open(A+f,'rb').read()); n=struct.unpack('<I',b[4:8])[0]; j=json.loads(b[8:8+n]); o=8+n
    o=(o+3)//4*4; D={}
    ty={'Uint32Array':'<u4','Uint8Array':'u1','Float32Array':'<f4','Uint16Array':'<u2','Int16Array':'<i2'}
    for a in j['arrays']: D[a['name']]=np.frombuffer(b,ty[a['type']],a['length'],o+a['offset'])
    return j['meta'],D
class Cuerpo:
    def __init__(s,musc=.7,peso=.45,alto=.6,raza=(.25,.1,.65),extra={},edad=0):
        s.meta,s.D=pack('base.pack'); s.v=s.D['positions'].reshape(-1,3).astype('f8').copy()
        tm,T=pack('targets.pack'); s.tm=tm['targets']; s.T=T
        def sg(lo,hi): return (T[lo].astype('i4')+(T[hi].astype('i4')<<8)).astype('i2')
        s.xyz=np.stack([sg('xlo','xhi'),sg('ylo','yhi'),sg('zlo','zhi')],1).astype('f8')
        M={'averagemuscle':1-abs(musc-.5)*2,('maxmuscle' if musc>.5 else 'minmuscle'):abs(musc-.5)*2}
        W={'averageweight':1-abs(peso-.5)*2,('maxweight' if peso>.5 else 'minweight'):abs(peso-.5)*2}
        for ed,q in (('young',1-edad),('old',edad)):
            for r,w in zip(('african','asian','caucasian'),raza): s.mete(f'macrodetails/{r}-male-{ed}',w*q)
            for m,a in M.items():
                for p,b in W.items():
                    s.mete(f'macrodetails/universal-male-{ed}-{m}-{p}',a*b*q)
                    s.mete(f'macrodetails/height/male-{ed}-{m}-{p}-{"maxheight" if alto>.5 else "minheight"}',a*b*abs(alto-.5)*2*q)
                    s.mete(f'macrodetails/proportions/male-{ed}-{m}-{p}-idealproportions',a*b*.8*q)
        for k,w in extra.items(): s.mete(k,w)
        nb=sorted({x for f in s.D['faceVerts'].reshape(-1,4) if 0 in f for x in f.tolist()}-{0}); s.v[0]=s.v[nb].mean(0)*1.0+(s.D['positions'].reshape(-1,3)[0]-s.D['positions'].reshape(-1,3)[nb].mean(0))
        s.bones={b['name']:b for b in s.meta['bones']}; J=s.meta['joints']
        s.h={n:s.v[J[b['head']]].mean(0) for n,b in s.bones.items()}; s.t={n:s.v[J[b['tail']]].mean(0) for n,b in s.bones.items()}
        s.orden=[]; 
        def ag(n):
            if n in s.orden: return
            p=s.bones[n]['parent']
            if p: ag(p)
            s.orden.append(n)
        for n in s.bones: ag(n)
        fv=s.D['faceVerts'].reshape(-1,4); s.fv=fv; s.fu=s.D['faceUVs'].reshape(-1,4); s.uv=s.D['uvs'].reshape(-1,2)
        s.nb=[b['name'] for b in s.meta['bones']]
        off=s.D['wOff'].astype(int); W=np.zeros((len(s.v),len(s.nb)),'f4')
        fila=np.repeat(np.arange(len(s.v)),np.diff(off)); np.add.at(W,(fila,s.D['wBone'][:off[-1]].astype(int)),s.D['wVal'][:off[-1]])
        s.W=W/np.maximum(W.sum(1,keepdims=True),1e-6)
    def mete(s,k,w):
        if not w: return
        o,n,e=s.tm[k]; i=np.cumsum(s.T['idx'][o:o+n].astype(int)); s.v[i]+=np.cumsum(s.xyz[o:o+n],0)*e*w
    def ropa(s,f):
        m,D=pack('proxies/'+f+'.pack'); r=D['refs'].reshape(-1,3).astype(int); w=D['weights'].reshape(-1,3); o=D['offsets'].reshape(-1,3)
        e=np.array([abs(s.v[a][k]-s.v[b][k])/d for k,(a,b,d) in enumerate(m['scale'])])
        v=(s.v[r]*w[...,None]).sum(1)+o*e; W=(s.W[r]*w[...,None]).sum(1); W=np.maximum(W,0); W/=np.maximum(W.sum(1,keepdims=True),1e-6)
        return dict(v=v,W=W,fs=D['faceSizes'].astype(int),fv=D['faceVerts'].astype(int),fu=D['faceUVs'].astype(int),uv=D['uvs'].reshape(-1,2),quita=set(D['deleteVerts'].tolist()),m=m)
def rot(eje,a):
    e=np.asarray(eje,float); e/=np.linalg.norm(e); K=np.array([[0,-e[2],e[1]],[e[2],0,-e[0]],[-e[1],e[0],0]]); return np.eye(3)+np.sin(a)*K+(1-np.cos(a))*K@K
def alinea(a,b):
    a=a/np.linalg.norm(a); b=np.asarray(b,float); b=b/np.linalg.norm(b); c=np.cross(a,b); d=a@b
    if np.linalg.norm(c)<1e-8: return np.eye(3) if d>0 else rot([1,0,0] if abs(a[0])<.9 else [0,1,0],np.pi)
    return rot(c,np.arctan2(np.linalg.norm(c),d))
def pose(s,P,raiz=np.eye(3)):
    """P: hueso -> dict(dir=(x,y,z) en el mundo ANTES de la raiz, giro=grados sobre su eje) o dict(r=[(eje,grados),...]) local en ejes del mundo."""
    R,H={},{}
    for n in s.orden:
        p=s.bones[n]['parent']; Rp=R[p] if p else np.eye(3); H[n]=(H[p]+Rp@(s.h[n]-s.h[p])) if p else s.h[n].copy()
        q=P.get(n); Rn=Rp
        if q:
            if 'r' in q:
                for e,a in q['r']: Rn=rot(e,np.radians(a))@Rn
            if 'flex' in q:
                # dobla el dedo hacia la palma: eje = largo de la mano x normal de la palma
                l=n[-2:]; a=Rp@(s.t[n]-s.h[n]); k=Rp@(s.h['finger2-1'+l]-s.h['finger5-1'+l]); ax=k if l=='.L' else k
                Rn=rot(ax,np.radians(q['flex']*q.get('s',1)))@Rn
            if 'mano' in q:
                # direccion en ejes de la mano: a lo largo de los dedos, hacia el meñique, hacia la palma
                l=n[-2:]; La=Rp@(s.h['finger3-1'+l]-s.h['wrist'+l]); La/=np.linalg.norm(La); K=Rp@(s.h['finger5-1'+l]-s.h['finger2-1'+l]); K/=np.linalg.norm(K); ax=-K if l=='.L' else -K; Nn=np.cross(-K if l=='.L' else K,La)
                Rn=alinea(Rn@(s.t[n]-s.h[n]),q['mano'][0]*La+q['mano'][1]*K+q['mano'][2]*Nn)@Rn
            if 'dir' in q: Rn=alinea(Rn@(s.t[n]-s.h[n]),q['dir'])@Rn
            if 'giro' in q: Rn=rot(Rn@(s.t[n]-s.h[n]),np.radians(q['giro']))@Rn
        R[n]=Rn
    c=s.h['root']; M=np.stack([raiz@R[n] for n in s.nb]); t=np.stack([raiz@(H[n]-R[n]@s.h[n]-c)+c for n in s.nb])
    return M,t
def piel(v,W,Mt):
    M,t=Mt; return np.einsum('vb,bij,vj->vi',W,M,v,optimize=True)+W@t
