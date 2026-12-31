# Pasa las tomas de graba-estudio.py a la plataforma: recorta orillas y pausas largas, acelera un poco, les da cuerpo de locutor y las guarda en m4a.
# uso: procesa-estudio.py estudio.json carpeta_de_tomas data/estudio/voces
#   deja {voz}/{clave}.m4a y un indice.json con { voz: { clave: segundos } }
import sys,json,os,subprocess,hashlib,numpy as np
from scipy import signal as S
from scipy.ndimage import uniform_filter1d
SR=48000; L=json.load(open(sys.argv[1])); T,O=sys.argv[2:4]; TEMPO=dict(estadio=1.12,cabina=1.12,cancha=1.15,metra=1.06,jorge=1.05)
def lee(f,tempo): return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-af',f'atempo={tempo}','-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout,'f4').astype(float)
def recorta(x,hueco,cola):
    # quita el silencio de las orillas y acorta las pausas largas de en medio
    e=uniform_filter1d(np.abs(x),int(.03*SR)); v=e>np.percentile(e,97)*.09; u=np.where(v)[0]; a,b=max(0,u[0]-int(.04*SR)),min(len(x),u[-1]+int(cola*SR)); x=x[a:b]; v=v[a:b]; out=[]; i=0; H=int(hueco*SR)
    d=np.diff(np.concatenate([[0],(~v).astype(int),[0]])); ini,fin=np.where(d==1)[0],np.where(d==-1)[0]
    for p,q in zip(ini,fin):
        if q-p>H and p>0 and q<len(x):
            m=H//2; k=int(.01*SR); s1=x[i:p+m].copy(); s1[-k:]*=np.linspace(1,0,k); out.append(s1); i=q-m; x[i:i+k]=x[i:i+k]*np.linspace(0,1,k)
    out.append(x[i:]); return np.concatenate(out)
ix=json.load(open(O+'/indice.json')) if os.path.exists(O+'/indice.json') else {}; n=0
for q in L:
    v,t,k=q['voz'],q['t'],q['k']; f=f"{T}/{v}/{hashlib.sha1(t.encode()).hexdigest()[:10]}.wav"; s=f'{O}/{v}/{k}.m4a'
    if not os.path.exists(f) or (os.path.exists(s) and k in ix.get(v,{}) and os.path.getmtime(s)>os.path.getmtime(f)): continue
    pieza=q['clase']=='pieza'; x=recorta(lee(f,TEMPO[v]),.17 if v!='metra' else .22,.06 if pieza else .09); c=int(.012*SR); x[:c]*=np.linspace(0,1,c); x[-c:]*=np.linspace(1,0,c)
    x=S.sosfilt(S.butter(2,(85 if v!='metra' else 55)/(SR/2),'high',output='sos'),x); x+=(.32 if v!='metra' else .2)*S.sosfilt(S.butter(1,[2400/(SR/2),6500/(SR/2)],'band',output='sos'),x) # presencia
    ev=np.sqrt(np.maximum(0,uniform_filter1d(x**2,int(.03*SR))))+1e-6; g=np.minimum(1,(.12/ev)**.55); x=x*uniform_filter1d(g,int(.02*SR)); x*=.135/np.sqrt((x**2).mean()); x=np.tanh(x*1.05)/1.05
    os.makedirs(f'{O}/{v}',exist_ok=True); subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-c:a','aac','-b:a','72k','-movflags','+faststart',s],input=x.astype('f4').tobytes(),check=True); ix.setdefault(v,{})[k]=round(len(x)/SR,3); n+=1
json.dump(ix,open(O+'/indice.json','w'),separators=(',',':'),sort_keys=True); print('nuevas',n,{v:len(d) for v,d in ix.items()})
