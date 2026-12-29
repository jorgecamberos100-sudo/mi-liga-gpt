# Arma el audio de un comercial: voz, musica que baja bajo la voz y efectos propios hechos con numeros (barridos, golpes, rayones).
# uso: sonido.py plan.json salida.wav     plan: {dur, voces:[[archivo,t]], musica:{archivo, tramos:[[desde,hasta]]}, sonidos:[[tipo,t,fuerza,lado]]}
import sys,json,subprocess,numpy as np
from scipy import signal as S
from scipy.ndimage import maximum_filter1d,uniform_filter1d
SR=48000; P=json.load(open(sys.argv[1])); TEMPO=P.get('tempo',1.06); N=int(P['dur']*SR); rng=np.random.default_rng(4)
def lee(f,mono=False):
    r=subprocess.run(['ffmpeg','-v','error','-i',f]+(['-af',f'atempo={TEMPO}'] if mono else [])+['-ac','1' if mono else '2','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout; x=np.frombuffer(r,'f4').astype(float); return x if mono else x.reshape(-1,2)
def pon(m,x,t,g=1,pan=0):
    i=int(t*SR); x=np.asarray(x); 
    if x.ndim==1: x=np.stack([x*np.cos((pan+1)*np.pi/4)*1.414,x*np.sin((pan+1)*np.pi/4)*1.414],1)
    if i<0: x=x[-i:]; i=0
    n=min(len(x),len(m)-i); 
    if n>0: m[i:i+n]+=x[:n]*g
def env(n,a,d): t=np.arange(n)/SR; return np.minimum(1,t/a)*np.exp(-np.maximum(0,t-a)/d)
def barrido(d=.38,f0=300,f1=4200,cima=.6):
    n=int(d*SR); x=rng.normal(size=n); t=np.linspace(0,1,n); out=np.zeros(n); B=6
    e=np.where(t<cima,(t/cima)**2.2,((1-t)/(1-cima))**1.5)
    for k in range(B): # banda que sube: se suman bandas con peso que viaja
        fc=f0*(f1/f0)**(k/(B-1)); so=S.butter(2,[fc*.7/(SR/2),min(.95,fc*1.4/(SR/2))],'band',output='sos'); c=(k/(B-1)); out+=S.sosfilt(so,x)*np.exp(-((np.minimum(1,t/cima)-c)**2)/.05)
    out*=e; return out/np.abs(out).max()
def golpe(g=1):
    n=int(.55*SR); t=np.arange(n)/SR; f=48+95*np.exp(-t*26); s=np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t*7.5); c=S.sosfilt(S.butter(2,[900/(SR/2),6500/(SR/2)],'band',output='sos'),rng.normal(size=n))*np.exp(-t*60)*.9; x=np.tanh((s+c)*1.6); return x/np.abs(x).max()
def boom():
    n=int(1.3*SR); t=np.arange(n)/SR; f=34+70*np.exp(-t*9); s=np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t*3.2); r=S.sosfilt(S.butter(2,1400/(SR/2),output='sos'),rng.normal(size=n))*np.exp(-t*7)*1.3; x=np.tanh((s+r*.6)*1.5); return x/np.abs(x).max()
def tic():
    n=int(.05*SR); t=np.arange(n)/SR; x=S.sosfilt(S.butter(2,[1800/(SR/2),9000/(SR/2)],'band',output='sos'),rng.normal(size=n))*np.exp(-t*130); return x/np.abs(x).max()
def raya():
    n=int(.26*SR); t=np.linspace(0,1,n); x=S.sosfilt(S.butter(2,[2500/(SR/2),8000/(SR/2)],'band',output='sos'),rng.normal(size=n))*(1+.6*np.sign(np.sin(2*np.pi*70*t)))*np.sin(np.pi*t)**.7; return x/np.abs(x).max()
def pelota():
    n=int(.22*SR); t=np.arange(n)/SR; x=np.sin(2*np.pi*(130+190*np.exp(-t*40))*t)*np.exp(-t*24)+.5*S.sosfilt(S.butter(2,[700/(SR/2),3500/(SR/2)],'band',output='sos'),rng.normal(size=n))*np.exp(-t*70); return x/np.abs(x).max()
def sube(d=.9):
    n=int(d*SR); t=np.linspace(0,1,n); x=S.sosfilt(S.butter(2,[1200/(SR/2),9000/(SR/2)],'band',output='sos'),rng.normal(size=n))*t**3; return x/np.abs(x).max()
F=dict(barrido=(lambda:barrido(),.30),entra=(lambda:barrido(.26,500,6000,.45),.17),golpe=(golpe,.40),boom=(boom,.62),tic=(tic,.13),raya=(raya,.15),pelota=(pelota,.55),sube=(sube,.20))
def recorta(x,hueco=.17):
    # quita el silencio de las orillas y acorta las pausas largas de en medio
    e=uniform_filter1d(np.abs(x),int(.03*SR)); v=e>np.percentile(e,97)*.09; u=np.where(v)[0]; a,b=max(0,u[0]-int(.04*SR)),min(len(x),u[-1]+int(.09*SR)); x=x[a:b]; v=v[a:b]; out=[]; i=0; H=int(hueco*SR)
    d=np.diff(np.concatenate([[0],(~v).astype(int),[0]])); ini,fin=np.where(d==1)[0],np.where(d==-1)[0]
    for p,q in zip(ini,fin):
        if q-p>H and p>0 and q<len(x):
            m=H//2; k=int(.01*SR); s1=x[i:p+m].copy(); s1[-k:]*=np.linspace(1,0,k); out.append(s1); i=q-m
            x[i:i+k]=x[i:i+k]*np.linspace(0,1,k)
    out.append(x[i:]); return np.concatenate(out)
fx=np.zeros((N,2)); 
for s in P['sonidos']:
    f,g=F[s[0]]; x=f(); off={'barrido':.23,'entra':.12,'sube':.9}.get(s[0],0); pon(fx,x,s[1]-off,g*(s[2] if len(s)>2 else 1),s[3] if len(s)>3 else 0)
vz=np.zeros(N)
if len(sys.argv)<3:
    print(json.dumps([round(len(recorta(lee(f,True)))/SR,3) for f,t in P['voces']])); sys.exit()
for f,t in P['voces']:
    x=lee(f,True); x=recorta(x); k=int(.012*SR); x[:k]*=np.linspace(0,1,k); x[-k:]*=np.linspace(1,0,k)
    x=S.sosfilt(S.butter(2,85/(SR/2),'high',output='sos'),x); x+=.32*S.sosfilt(S.butter(1,[2400/(SR/2),6500/(SR/2)],'band',output='sos'),x) # presencia
    # compresor sencillo, como locucion de television
    ev=np.sqrt(np.maximum(0,uniform_filter1d(x**2,int(.03*SR))))+1e-6; g=np.minimum(1,(.12/ev)**.55); g=uniform_filter1d(g,int(.02*SR)); x=x*g; x/=np.sqrt((x**2).mean()); i=int(t*SR); n=min(len(x),N-i); vz[i:i+n]+=x[:n]*.135
def empata(M,dur):
    # la pista dura otra cosa que el comercial: se busca el corte donde la musica se parece mas a si misma, para que empiece en su arranque y acabe en su final verdadero
    h=int(.01*SR); m=M.mean(1); q=np.stack([np.sqrt(np.maximum(0,uniform_filter1d(S.sosfilt(S.butter(2,b,'band',fs=SR,output='sos'),m)**2,h*2)))[::h] for b in((40,160),(200,900),(1500,7000))]); q=np.log(q+1e-3); q=np.maximum(0,np.diff(q,axis=1)); q=uniform_filter1d(q,3,axis=1); u=np.where(np.abs(m)>.004)[0][-1]/SR; L=q.shape[1]; w=130; mejor=(-9,0,0)
    for sal in np.arange(u-dur+.05,u-dur+.75,.01): # cuanto se salta (o se repite)
        d=int(round(sal/.01))
        for s in range(int(max(4,4-sal)/.01),int((min(u,dur)-5)/.01)):
            if s+d-w<0 or s+d+w>=L or s+w>=L or s%3: continue
            x=q[:,s-w:s+w]; y=q[:,s+d-w:s+d+w]; r=(x*y).sum()/np.sqrt((x*x).sum()*(y*y).sum()+1e-9)
            if r>mejor[0]: mejor=(r,s*.01,s*.01+d*.01)
    print('musica: corte en %.2f -> %.2f, parecido %.2f'%(mejor[1],mejor[2],mejor[0])); return [[0,mejor[1]],[mejor[2],u]]
mu=np.zeros((N,2)); M=lee(P['musica']['archivo']); i=0; TR=P['musica'].get('tramos') or empata(M,P['dur']); cf=int(.02*SR)
for a,b in TR:
    x=M[int(a*SR):int(b*SR)+cf].copy(); 
    if i: x[:cf]*=np.linspace(0,1,cf)[:,None]
    x[-cf:]*=np.linspace(1,0,cf)[:,None]; n=min(len(x),N-i); mu[i:i+n]+=x[:n]; i+=int((b-a)*SR)
mu/=np.sqrt((mu**2).mean())+1e-9
en=np.sqrt(np.maximum(0,uniform_filter1d(vz**2,int(.06*SR)))); act=(en>.02).astype(float); act=maximum_filter1d(act,int(.30*SR)); act=uniform_filter1d(act,int(.16*SR)); gm=10**(-P['musica'].get('baja',9.5)/20); gan=1+(gm-1)*act
k=int(.22*SR); fin=np.ones(N); fin[-k:]=np.linspace(1,0,k)**1.2
mix=vz[:,None]*1.0+mu*.135*gan[:,None]*fin[:,None]+fx*.42*(1-.35*act)[:,None]*fin[:,None]
mix=np.tanh(mix*1.35)/1.12; mix/=max(1,np.abs(mix).max()/.97)
out=sys.argv[2]; p=subprocess.Popen(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','2','-i','-','-af','loudnorm=I=-14:TP=-1.2:LRA=9','-ar','48000',out],stdin=subprocess.PIPE); p.communicate(mix.astype('f4').tobytes()); print('audio',out,P['dur'])
