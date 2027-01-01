# Pasa las tomas de graba-estudio.py a la plataforma: recorta orillas y pausas largas, acelera un poco, les da cuerpo de locutor y las guarda en m4a.
# uso: procesa-estudio.py estudio.json carpeta_de_tomas data/estudio/voces
#   deja {voz}/{clave}.m4a y un indice.json con { voz: { clave: segundos } }
import sys,json,os,subprocess,hashlib,numpy as np
from scipy import signal as S
from scipy.ndimage import uniform_filter1d
SR=48000; L=json.load(open(sys.argv[1])); T,O=sys.argv[2:4]; TEMPO=dict(estadio=1.12,cabina=1.12,cancha=1.15,metra=1.06,jorge=1.05)
def lee(f,tempo): return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-af',f'atempo={tempo}','-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout,'f4').astype(float)
def recorta(x,hueco,cola):
    # quita el silencio de las orillas y acorta las pausas largas de en medio. La última letra de una palabra («Reforma») baja mucho antes de callarse: se corta hasta que de verdad ya no suena (40 dB abajo, o donde ya solo queda el ruido de fondo de la muestra), no antes
    e=uniform_filter1d(np.abs(x),int(.03*SR)); t=np.percentile(e,97); v=e>t*.03; u=np.where(e>t*.06)[0]; w=np.where(e>np.clip(np.percentile(e,5)*1.5,t*.01,t*.05))[0]; a=max(0,u[0]-int(.05*SR)); fin=u[-1]; lim=min(len(x),fin+int(.34*SR)); w=w[(w>=fin)&(w<lim)]; b=min(len(x),(w[-1] if len(w) else fin)+int(cola*SR)); x=x[a:b].copy(); v=v[a:b]; out=[]; i=0; H=int(hueco*SR)
    d=np.diff(np.concatenate([[0],(~v).astype(int),[0]])); ini,fin=np.where(d==1)[0],np.where(d==-1)[0]
    for p,q in zip(ini,fin):
        if q-p>H and p>0 and q<len(x):
            m=H//2; k=int(.01*SR); s1=x[i:p+m].copy(); s1[-k:]*=np.linspace(1,0,k); out.append(s1); i=q-m; x[i:i+k]=x[i:i+k]*np.linspace(0,1,k)
    out.append(x[i:]); return np.concatenate(out)
ix=json.load(open(O+'/indice.json')) if os.path.exists(O+'/indice.json') else {}; n=0
for q in L:
    v,t,k=q['voz'],q['t'],q['k']; f=f"{T}/{v}/{hashlib.sha1(t.encode()).hexdigest()[:10]}.wav"; s=f'{O}/{v}/{k}.m4a'
    if not os.path.exists(f) or (os.path.exists(s) and k in ix.get(v,{}) and os.path.getmtime(s)>os.path.getmtime(f)): continue
    pieza=q['clase']=='pieza'; x=recorta(lee(f,TEMPO[v]),.17 if v!='metra' else .22,.05 if pieza else .07); c=int(.012*SR); x[:c]*=np.linspace(0,1,c); c=int(.05*SR); x[-c:]*=np.cos(np.linspace(0,np.pi/2,c))**2
    x=S.sosfilt(S.butter(2,(85 if v!='metra' else 55)/(SR/2),'high',output='sos'),x); x+=(.32 if v!='metra' else .2)*S.sosfilt(S.butter(1,[2400/(SR/2),6500/(SR/2)],'band',output='sos'),x) # presencia
    ev=np.sqrt(np.maximum(0,uniform_filter1d(x**2,int(.03*SR))))+1e-6; g=np.minimum(1,(.12/ev)**.55); x=x*uniform_filter1d(g,int(.02*SR)); x*=.135/np.sqrt((x**2).mean()); x=np.tanh(x*1.05)/1.05
    os.makedirs(f'{O}/{v}',exist_ok=True); subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-c:a','aac','-b:a','72k','-movflags','+faststart',s],input=x.astype('f4').tobytes(),check=True); ix.setdefault(v,{})[k]=round(len(x)/SR,3); n+=1
json.dump(ix,open(O+'/indice.json','w'),separators=(',',':'),sort_keys=True); print('nuevas',n,{v:len(d) for v,d in ix.items()})
