# Graba con el clon (VoxCPM2, gratis) lo que lista estudio.mjs. Lo ya grabado no se repite.
# uso: graba-estudio.py estudio.json carpeta_de_tomas carpeta_de_referencias
#   referencias: estadio|cabina|cancha .wav y .txt (servidor/voz-video/referencias.tar.gpg); jorge.wav (la voz oficial del noticiero)
# - Las frases enteras se graban de una en una; las piezas, en grupos separados por pausas, y luego se cortan.
# - Cada toma se escucha sola (faster-whisper) y se queda la que mejor se entiende. Las que no salen se apuntan en faltan.json.
import json,sys,os,time,re,difflib,unicodedata,hashlib,numpy as np,soundfile as sf
from math import gcd; from scipy.signal import resample_poly
L=json.load(open(sys.argv[1])); T,R=sys.argv[2:4]; TOPE=float(os.environ.get('MINUTOS','1e9'))*60; T0=time.time()
PRO=int(os.environ.get('PROCESOS','1')) # varios a la vez comparten el modelo en memoria: rinde mucho más que darle más núcleos a uno
import torch; PRO>1 and torch.set_num_threads(1)
from voxcpm import VoxCPM; from faster_whisper import WhisperModel
# La memoria del modelo viene para textos larguísimos y se recorre entera en cada paso; con frases cortas basta la octava parte: sale lo mismo, mucho más rápido.
from voxcpm.modules.minicpm4.model import MiniCPMModel; _sc=MiniCPMModel.setup_cache; MiniCPMModel.setup_cache=lambda self,b,l,d,t:_sc(self,b,min(l,1024),d,t)
m=VoxCPM.from_pretrained('openbmb/VoxCPM2',load_denoiser=False,optimize=False); SR=getattr(m.tts_model,'sample_rate',48000)
NUM={k:str(i) for i,k in enumerate('cero uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciseis diecisiete dieciocho diecinueve veinte veintiuno veintidos veintitres veinticuatro veinticinco veintiseis veintisiete veintiocho veintinueve'.split())}|{'treinta':'30','cuarenta':'40','cincuenta':'50','sesenta':'60','setenta':'70','ochenta':'80','noventa':'90','un':'1','veintiun':'21','ten':'10','primera':'1','segunda':'2','primer':'1','1ra':'1','2da':'2'}
def llano(s):
    s=''.join(c for c in unicodedata.normalize('NFD',s.lower()) if unicodedata.category(c)!='Mn'); s=re.sub(r'(\d)-(\d)',r'\1 a \2',s); s=re.sub(r'dos mil (\w+)',lambda k:'20'+NUM.get(k[1],k[1]),re.sub(r'[^a-z0-9ñ ]',' ',s)); s=re.sub(r'\b(treinta|cuarenta) y (\w+)\b',lambda k:str(int(NUM[k[1]])+int(NUM.get(k[2],0))),s); s=s.replace('futbol','futbol'); return [NUM.get(w,w) for w in s.split()]
def f(v,t): return f"{T}/{v}/{hashlib.sha1(t.encode()).hexdigest()[:10]}.wav"
def oye(w,sin=False): # con aire a los lados y el tema dicho: sin eso el oído se queda a medias y se tiran tomas buenas
    g=gcd(SR,16000); y=resample_poly(np.concatenate([np.zeros(int(.5*SR)),w,np.zeros(int(1.2*SR))]),16000//g,SR//g).astype('f4'); 
    with pesado:
        s,_=oido.transcribe(y,language='es',condition_on_previous_text=False,without_timestamps=sin,initial_prompt='Noticias del fútbol de la liga.'); return ' '.join(k.text for k in s).strip()
def suena(L):
    # como suena, no como se escribe: los nombres de equipos el oído los escribe a su manera
    s=''.join(L)
    for a,b in (('qu','k'),('ch','x'),('ll','y'),('ce','se'),('ci','si'),('ea','i'),('ee','i'),('ph','f'),('th','t'),('sh','x'),('c','k'),('q','k'),('z','s'),('v','b'),('w','u'),('h',''),('y','i'),('j','g')): s=s.replace(a,b)
    return re.sub(r'(.)\1',r'\1',s)
def par(x,t): a,b=llano(x),llano(t); return max(difflib.SequenceMatcher(None,' '.join(a),' '.join(b)).ratio()-(.1 if a[:1]!=b[:1] else 0),difflib.SequenceMatcher(None,suena(a),suena(b)).ratio()-.01)
def nota(w,x): # el oído a veces se queda a medias en frases con pausa: si no cuadra, se escucha otra vez de corrido
    q=nota1(w,x,oye(w)); return q if q[0]>.91 else max(q,nota1(w,x,oye(w,True)),key=lambda z:z[0])
def nota1(w,x,t):
    t=re.sub(r'\br\.? ?b\.? ?f\w*\.?(?: ?c\.?)?(?:,? (?:se|eche|que|ce)\b)?','erre be efe ce',t,flags=re.I) if 'erre be efe ce' in x.lower() else t; t=re.sub(r'\bm\.? ?a\.? ?[bv]\b\.?','mav',t,flags=re.I); t=re.sub(r'\bma[bv] ?-?retro\b','mav retro',t,flags=re.I); t=re.sub(r'\barquis ?t[ií][mn]\b|\barquist ?t?[ií][mn]\b','arquis team',t,flags=re.I) # las siglas, como las escriba el oído
    x=x.replace('de ele a','de elea') if re.search('elea',t.lower()) else x; a,b=llano(x),llano(t); fin=bool(a and b) and max(difflib.SequenceMatcher(None,suena(a[-1:]),suena(b[-1:])).ratio(),difflib.SequenceMatcher(None,suena(a[-2:]),suena(b[-2:])).ratio())>.6
    ini=bool(a and b) and (a[0]==b[0] or (not (a[0]+b[0]).isdigit() and difflib.SequenceMatcher(None,suena(a[:1]),suena(b[:1])).ratio()>.6) or suena(a[:2])==suena(b[:2]))
    return par(x,t)-(0 if fin else .3)-(0 if ini else .25),t # si no se oye la última palabra, está mocha; si la primera es otra, le sobra o le falta algo al empezar
def silencios(w,mn):
    h=int(.01*SR); e=np.sqrt(np.convolve(w**2,np.ones(h*2)/(h*2),'same'))[::h]; q=e<max(.015*np.abs(w).max(),.09*np.sqrt((w**2).mean())); O=[]; i=0
    while i<len(q):
        if q[i]:
            j=i
            while j<len(q) and q[j]: j+=1
            if j-i>=mn: O.append((i,j))
            i=j
        i+=1
    return O,h,len(q)
_enc=m.tts_model.audio_vae.encode; _me={}
def encode(x,*a,**k): # la muestra de cada voz se escucha una sola vez
    c=(tuple(x.shape),float(x.sum()),float(x.abs().max())); 
    if c not in _me: _me[c]=_enc(x,*a,**k)
    return _me[c].clone()
m.tts_model.audio_vae.encode=encode
import multiprocessing as mp,fcntl,tempfile,resource
class Turno: # candado en un archivo: si el sistema mata a uno de los que graban, se suelta solo y los demás siguen
    r=tempfile.mktemp(prefix='graba-')
    def __enter__(self): self.f=open(self.r,'w'); fcntl.flock(self.f,fcntl.LOCK_EX)
    def __exit__(self,*a): self.f.close()
pesado=Turno(); _dec=m.tts_model.audio_vae.decode # lo que más memoria pide (volverlo sonido y escucharlo) va de uno en uno
def decode(*a,**k):
    with pesado: return _dec(*a,**k)
m.tts_model.audio_vae.decode=decode
ENTRADA='Escuchen bien esto. '; CODA=' Así es.' # la frase va en medio: si es lo último que se dice, a veces el clon se calla antes de acabar la última letra («Reform»). Luego se recorta
def final(w): # qué tanto suena todavía al acabar, contra lo más fuerte (en dB): arriba de -34 quedó cortada, salvo que eso sea el puro ruido de fondo de la muestra (la voz «cancha» lo trae)
    r=np.sqrt(np.maximum(1e-12,np.convolve(w**2,np.ones(480)/480,'same'))); a=max(1e-6,np.percentile(r,97)); k=20*np.log10(r[-max(1,int(.014*SR)):].mean()/a); return -60 if k<20*np.log10(np.percentile(r,5)/a)+5 and k<-25 else k
def sincoda(w): # quita la coda por la última pausa, dejando el final de la frase con su aire
    S,h,n=silencios(w,5); S=[(a,b) for a,b in S if n-b>18 and n-b<130 and a>30]; return [w[:min((a+b)//2+2,a+26)*h] for a,b in sorted(S,key=lambda s:s[0]-s[1])[:2]]
def genera(v,x):
    if not os.path.exists(f'{R}/{v}.txt'): return sincoda(np.asarray(m.generate(text=x+CODA,reference_wav_path=f'{R}/{v}.wav',cfg_value=2.0,inference_timesteps=10)).astype(float)) # las voces sin transcripción (jorge, metra) se clonan solo con el audio
    w=np.asarray(m.generate(text=ENTRADA+x+CODA,prompt_wav_path=f'{R}/{v}.wav',prompt_text=open(f'{R}/{v}.txt').read().strip(),cfg_value=2.0,inference_timesteps=10)).astype(float); S,h,_=silencios(w,8); C=sorted([(b-a,b) for a,b in S if 60<b<270],reverse=True)[:3]; return [f for _,b in C for f in sincoda(w[max(0,b-5)*h:])]
def guarda(v,t,w): os.makedirs(f'{T}/{v}',exist_ok=True); sf.write(f(v,t),w,SR)
def linea(v,t,N=int(os.environ.get("INTENTOS","3"))):
    mejor=(-1,None,'')
    for k in range(N):
        a=time.time()
        for w in genera(v,t):
            n,o=nota(w,t); n-=.4*bool(re.search(r'as[ií] es\W*$',o.lower()))+(.2 if final(w)>-34 else 0)+(.2 if len(t)*SR/len(w)>20.5 else 0); esp=len(t)/15; n-=max(0,len(w)/SR/esp-(1.35 if len(t)>34 else 1.9))*(1 if len(t)>34 else .3)+(.5 if re.search('escuch|bien esto',o.lower()) else 0) # si se tardó de más, trae pausas raras o la frase de entrada
            if n>mejor[0]: mejor=(n,w,o)
            if n>.91: break
        if mejor[0]>.91: break
    ok=mejor[0]>.79; print(v,'LINEA',round(mejor[0],2),f'{time.time()-a:.0f}s',('' if ok else 'NO SALIO ')+t,'|',mejor[2],flush=True)
    if ok: guarda(v,t,mejor[1])
    else: faltan.append([v,t,round(mejor[0],2)])
def grupo(v,G,N=3):
    pend=list(G)
    for k in range(N):
        if not pend: return
        a=time.time(); x=' '.join(q.rstrip('.:,')+'.' for q in pend); hechas=[]
        for w in genera(v,x)[:1]:
            S,h,n=silencios(w,10); S=[s for s in S if s[0]>8 and s[1]<n-3]; S=sorted(sorted(S,key=lambda s:s[0]-s[1])[:len(pend)-1]); cor=[0]+[(p+q)//2 for p,q in S]+[n]
            for i in range(len(cor)-1):
                y=w[cor[i]*h:cor[i+1]*h]; 
                if len(y)<.2*SR: continue
                t=oye(y)
                if re.search('escuch|bien esto',t.lower()): continue
                r=[(par(p,t),p) for p in pend if p not in hechas]
                if r and max(r)[0]>=(.86 if len(max(r)[1])>9 else .74): p=max(r)[1]; guarda(v,p,y); hechas.append(p)
        print(v,'GRUPO',len(hechas),'de',len(pend),f'{time.time()-a:.0f}s',flush=True); pend=[p for p in pend if p not in hechas]
    for p in pend: faltan.append([v,p,0])
def tanda(v,G): # tres o cuatro frases de un jalón, cada una completa y con su pausa: la entrada y la coda se pagan una sola vez. Se cortan por la pausa que hay entre una y otra, y cada una se revisa como si fuera sola; la que no pase se graba aparte
    a=time.time(); solo=os.path.exists(f'{R}/{v}.txt'); x=' '.join(q if q[-1] in '.!?' else q+'.' for q in G); bien=[]
    w=np.asarray(m.generate(text=(ENTRADA if solo else '')+x+CODA,reference_wav_path=None if solo else f'{R}/{v}.wav',prompt_wav_path=f'{R}/{v}.wav' if solo else None,prompt_text=open(f'{R}/{v}.txt').read().strip() if solo else None,cfg_value=2.0,inference_timesteps=10)).astype(float)
    g=gcd(SR,16000); y=np.concatenate([np.zeros(4800),resample_poly(w,16000//g,SR//g),np.zeros(8000)]).astype('f4') # con aire a los lados: pegado al borde, el oído a veces no oye nada
    with pesado: W=[k for z in oido.transcribe(y,language='es',condition_on_previous_text=False,word_timestamps=True,initial_prompt='Noticias del fútbol de la liga.')[0] for k in (z.words or [])]
    O=[]; H=[]
    for k in W:
        for q in llano(k.word): H.append(q); O.append(k)
    E=[]; D=[]
    for i,q in enumerate(([ENTRADA] if solo else [])+list(G)+[CODA]): z=llano(q); E+=z; D+=[i]*len(z)
    P={}; 
    for t,i1,i2,j1,j2 in difflib.SequenceMatcher(None,E,H,autojunk=False).get_opcodes():
        for i in range(i1,i2):
            if i2-i1 and j2>j1: P[i]=min(j2-1,j1+(i-i1)*(j2-j1)//(i2-i1))
    S,h,n=silencios(w,4); cor=[]
    for b in range(max(D)):
        i=max(k for k,q in enumerate(D) if q==b); A=P.get(i); B=P.get(i+1)
        if A is None and B is None: cor.append(None); continue
        t0=(O[A].end if A is not None else O[B].start-.5)-.3; t1=(O[B].start if B is not None else O[A].end+.5)-.3; C=[(q-p,p,q) for p,q in S if q*.01>t0-.35 and p*.01<t1+.35]; cor.append(max(C)[1:] if C else None)
    if not solo: cor=[(0,0)]+cor
    if os.environ.get('GUARDA_TANDAS'): os.makedirs('/tmp/tandas',exist_ok=True); z=f'/tmp/tandas/{v}-{int(a)}'; sf.write(z+'.wav',w,SR); json.dump({'G':G,'cor':[c and [float(q) for q in c] for c in cor],'W':[[k.word,float(k.start),float(k.end)] for k in W],'S':[[int(p),int(q)] for p,q in S]},open(z+'.json','w'),ensure_ascii=False)
    for i,t in enumerate(G):
        if cor[i] is None or cor[i+1] is None or cor[i+1][0]-cor[i][1]<20: continue
        p,q=cor[i+1]; y=w[max(0,cor[i][1]-5)*h:min((p+q)//2+2,p+26)*h]; k,o=nota(y,t); esp=len(t)/15; k-=(.2 if final(y)>-34 else 0)+(.2 if len(t)*SR/len(y)>20.5 else 0)+max(0,len(y)/SR/esp-(1.35 if len(t)>34 else 1.9))*(1 if len(t)>34 else .3)
        print(v,'  TANDA',round(k,2),t,'|',o,flush=True)
        if k>.91: guarda(v,t,y); bien.append(t)
    print(v,'TANDA',len(bien),'de',len(G),f'{time.time()-a:.0f}s',flush=True)
    for t in G:
        if t not in bien: linea(v,t)
L=[x for x in L if not os.path.exists(f(x['voz'],x['t'])) and os.path.exists(f"{R}/{x['voz']}.wav")]; # la voz que no traiga muestra se queda con lo ya grabado
print('por grabar',len(L),flush=True)
V={}; [V.setdefault(x['voz'],[]).append(x['t']) for x in L if x['clase']=='pieza']; C=[(v,P[i:i+7]) for v,P in V.items() for i in range(0,len(P),7)]; C.sort(key=lambda c:V[c[0]].index(c[1][0]))
TAREAS=[]; Q={} # de la misma voz, hasta cuatro frases o 230 letras por tanda, en el orden de la lista
JUNTAS=int(os.environ.get('JUNTAS','4'))
for x in [x for x in L if x['clase']=='linea']:
    q=Q.get(x['voz'])
    if q is None or len(q)>=JUNTAS or sum(map(len,q))+len(x['t'])>230: q=Q[x['voz']]=[]; TAREAS.append((tanda,x['voz'],q))
    q.append(x['t'])
TAREAS=[(k,v,q) if len(q)>1 else (linea,v,q[0]) for k,v,q in TAREAS]
TAREAS+=[(grupo,v,G) for v,G in C]
turno=mp.Value('i',0); CARGA=int(os.environ.get('CARGA','600')) # cuántos MB puede engordar cada uno antes de relevarlo por otro limpio
import gc,ctypes; suelta=getattr(ctypes.CDLL(None),'malloc_trim',None) # devolver al sistema la memoria que ya no se usa
def pesa(): return int(open('/proc/self/statm').read().split()[1])*4//1024
def trabaja(n,vez):
    global oido,faltan
    torch.manual_seed(1000+n+vez*97+int(T0)%1000)
    os.environ.get('HILOS') and torch.set_num_threads(int(os.environ['HILOS'])) # ya separados: antes de separarse se traban
    oido=WhisperModel('small',device='cpu',compute_type='int8',cpu_threads=1 if PRO>1 else 0); faltan=[]; hechas=0; base=None
    while time.time()-T0<TOPE:
        with turno.get_lock(): i=turno.value; turno.value+=1
        if i>=len(TAREAS): break
        q,v,t=TAREAS[i]
        try: q(v,t)
        except Exception as e: print('ERROR',v,t,repr(e)[:200],flush=True)
        hechas+=1; gc.collect(); suelta and suelta(0); base=base or pesa()
        os.environ.get('GUARDA_TANDAS') and print('PESO',n,vez,base,pesa(),flush=True)
        if PRO>1 and pesa()-base>CARGA: break
    os.makedirs(T,exist_ok=True); json.dump(faltan,open(f'{T}/faltan-{n}-{vez}.json','w'),ensure_ascii=False,indent=1)
if PRO==1: trabaja(0,0)
else:
    hijos={}; vez=0
    def nace(n):
        h=os.fork()
        if h: hijos[h]=n; return
        try: trabaja(n,vez)
        finally: os._exit(0)
    for n in range(PRO): nace(n)
    while hijos:
        h,_=os.wait(); n=hijos.pop(h,None)
        if n is not None and turno.value<len(TAREAS) and time.time()-T0<TOPE: vez+=1; nace(n)
import glob
F=[x for g in glob.glob(f'{T}/faltan-*-*.json') for x in json.load(open(g))]; json.dump(F,open(T+'/faltan.json','w'),ensure_ascii=False,indent=1); print('FIN, faltan',len(F))
