# Graba con el clon (VoxCPM2, gratis) las frases que falten de los comerciales ya armados.
# uso: grabar.py salida/<liga> carpeta_de_referencias [tomas por frase]     (referencias: voz.wav y voz.txt, ver servidor/voz-video/referencias.tar.gpg)
# Las tomas se guardan por texto: si la frase no cambia, no se vuelve a grabar.
import json,sys,os,glob,time,hashlib
S,R=sys.argv[1:3]; N=int(sys.argv[3]) if len(sys.argv)>3 else 1; T=os.environ.get('COM_TOMAS') or S+'/tomas'; m=None
for g in sorted(glob.glob(S+'/c[0-9]/guion.json')):
    G=json.load(open(g)); v=G['voz']; os.makedirs(f'{T}/{v}',exist_ok=True)
    for t in range(N):
        for x in G['lineas']:
            f=f"{T}/{v}/{hashlib.sha1(x.encode()).hexdigest()[:10]}-{t}.wav"
            if os.path.exists(f): continue
            if m is None:
                from voxcpm import VoxCPM; import soundfile as sf
                m=VoxCPM.from_pretrained('openbmb/VoxCPM2',load_denoiser=False); sr=getattr(m.tts_model,'sample_rate',48000)
            a=time.time(); w=m.generate(text=x,prompt_wav_path=f'{R}/{v}.wav',prompt_text=open(f'{R}/{v}.txt').read().strip(),cfg_value=2.0,inference_timesteps=10); sf.write(f,w,sr); print(f,x,round(len(w)/sr,2),'s en',round(time.time()-a),flush=True)
