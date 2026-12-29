import sys,glob,os; from faster_whisper import WhisperModel
import soundfile as sf,numpy as np
m=WhisperModel('small',device='cpu',compute_type='int8',cpu_threads=2)
for f in sys.argv[1:]:
    x,sr=sf.read(f) if f.endswith('.wav') else (np.zeros(2)+1,1); x=x if x.ndim==1 else x.mean(1); e=np.convolve(np.abs(x),np.ones(960)/960,'same'); u=np.where(e>e.max()*.035)[0]
    import subprocess; y16=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-ac','1','-ar','16000','-f','f32le','-'],capture_output=True).stdout,'f4'); s,_=m.transcribe(y16,language='es',word_timestamps=True); w=[y for g in s for y in g.words]
    print(os.path.basename(f),'util',round(u[0]/sr,2),round(u[-1]/sr,2),'|',' '.join(f"{y.word.strip()}@{y.start:.2f}" for y in w),flush=True)
