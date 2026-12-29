# Graba con el clon (VoxCPM2, gratis) las frases que falten de los comerciales ya armados.
# uso: grabar.py salida/<liga> carpeta_de_referencias [intentos por frase]     (referencias: voz.wav y voz.txt, ver servidor/voz-video/referencias.tar.gpg)
# - Se guardan por texto: si la frase no cambia, no se vuelve a grabar.
# - El clon a veces se come el arranque. Por eso graba una entrada corta antes de la frase y la corta despues.
# - Cada toma se escucha sola (faster-whisper, si esta instalado) y se queda la que mejor se entiende.
import json,sys,os,glob,time,hashlib,re,difflib,unicodedata,numpy as np
S,R=sys.argv[1:3]; N=int(sys.argv[3]) if len(sys.argv)>3 else 3; T=os.environ.get('COM_TOMAS') or S+'/tomas'; solo=os.environ.get('SOLO','').split(',') if os.environ.get('SOLO') else None
ENTRADA='Escuchen bien esto. '; m=oido=None
NUM={k:str(i) for i,k in enumerate('cero uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciseis diecisiete dieciocho diecinueve veinte veintiuno veintidos veintitres veinticuatro veinticinco veintiseis veintisiete veintiocho veintinueve'.split())}|{'treinta':'30','cuarenta':'40','cincuenta':'50','sesenta':'60','setenta':'70','ochenta':'80','noventa':'90','un':'1'}
def llano(s):
    s=''.join(c for c in unicodedata.normalize('NFD',s.lower()) if unicodedata.category(c)!='Mn'); s=re.sub('dos mil (\\w+)',lambda k:'20'+NUM.get(k[1],k[1]),re.sub(r'[^a-z0-9ñ ]',' ',s)); return [NUM.get(w,w) for w in s.split()]
def corta(w,sr):
    # quita la entrada: los silencios entre .7 y 2.4 s donde pudo acabar, del mas largo al mas corto
    h=int(.01*sr); e=np.sqrt(np.convolve(w**2,np.ones(h*2)/(h*2),'same'))[::h]; q=e<max(.02*np.abs(w).max(),.10*np.sqrt((w**2).mean())); sil=[]; i=60
    while i<min(260,len(q)):
        if q[i]:
            j=i
            while j<len(q) and q[j]: j+=1
            if j-i>=8: sil.append((j-i,j))
            i=j
        i+=1
    return [(w[max(0,b-5)*h:],a*10) for a,b in sorted(sil,reverse=True)[:3]]
def nota(w,sr,x):
    global oido
    if oido is None:
        try: from faster_whisper import WhisperModel; oido=WhisperModel('small',device='cpu',compute_type='int8')
        except ImportError: oido=False
    if not oido: return 1,''
    from math import gcd; from scipy.signal import resample_poly; g=gcd(sr,16000); y=resample_poly(np.concatenate([np.zeros(int(.3*sr)),w]),16000//g,sr//g).astype('f4'); s,_=oido.transcribe(y,language='es'); t=' '.join(k.text for k in s); a,b=llano(x),llano(t)
    return difflib.SequenceMatcher(None,' '.join(a),' '.join(b)).ratio()-(.15 if a[:1]!=b[:1] else 0),t.strip()
for g in sorted(glob.glob(S+'/c[0-9]/guion.json')):
    G=json.load(open(g)); v=G['voz']; os.makedirs(f'{T}/{v}',exist_ok=True)
    if solo and v not in solo: continue
    for x in G['lineas']:
        f=f"{T}/{v}/{hashlib.sha1(x.encode()).hexdigest()[:10]}-0.wav"
        if os.path.exists(f): continue
        import soundfile as sf
        if m is None:
            from voxcpm import VoxCPM; m=VoxCPM.from_pretrained('openbmb/VoxCPM2',load_denoiser=False); sr=getattr(m.tts_model,'sample_rate',48000)
        mejor=(-1,None,'')
        for k in range(N):
            a=time.time(); w=np.asarray(m.generate(text=ENTRADA+x,prompt_wav_path=f'{R}/{v}.wav',prompt_text=open(f'{R}/{v}.txt').read().strip(),cfg_value=2.0,inference_timesteps=10)).astype(float); cortes=corta(w,sr)
            if not cortes: print('sin pausa',x,flush=True); continue
            for y,ga in cortes:
                n,t=nota(y,sr,x); print(v,k,round(n,2),f'{len(y)/sr:.1f}s pausa {ga}ms en {time.time()-a:.0f}s |',t,flush=True)
                if n>mejor[0]: mejor=(n,y,t)
                if n>.93: break
            if mejor[0]>.93: break
        if mejor[1] is None: sys.exit('No salió: '+x)
        sf.write(f,mejor[1],sr)
