# Marca en el índice de voces en qué momento se dice "Reforma" en las frases que lo llevan: ahí entra el eco de la firma del noticiero.
# uso: eco-estudio.py estudio.json data/estudio/voces [palabra]     deja { voz: { clave: [dura, empieza, acaba] } }; se corre después de procesa-estudio.py y no repite lo ya marcado
import sys,json,re,unicodedata,numpy as np,subprocess
from faster_whisper import WhisperModel
L=json.load(open(sys.argv[1])); O=sys.argv[2]; P=(sys.argv[3] if len(sys.argv)>3 else 'reforma').lower(); ix=json.load(open(O+'/indice.json')); oido=None; n=0; faltan=[]
llano=lambda s: re.sub('[^a-z]','',''.join(c for c in unicodedata.normalize('NFD',s.lower()) if unicodedata.category(c)!='Mn'))
for q in L:
    v,k=q['voz'],q['k']; d=ix.get(v,{}).get(k)
    if d is None or isinstance(d,list) or P not in llano(q['t']) or not re.match(r'Esto (es|fue) (el top|lo mejor)',q['t']): continue # solo la entrada y la despedida llevan eco
    oido=oido or WhisperModel('mobiuslabsgmbh/faster-whisper-large-v3-turbo',device='cpu',compute_type='int8',cpu_threads=2)
    x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f'{O}/{v}/{k}.m4a','-ac','1','-ar','16000','-f','f32le','-'],capture_output=True).stdout,'f4')
    W=[w for s in oido.transcribe(x,language='es',word_timestamps=True,condition_on_previous_text=False,initial_prompt='Liga Reforma Tijuana.')[0] for w in s.words]
    m=[w for w in W if llano(w.word).startswith(P[:5])]
    if m: w=m[-1]; ix[v][k]=[d,round(max(0,w.start),3),round(min(d,w.end),3)]; n+=1
    else: faltan.append(q['t'])
json.dump(ix,open(O+'/indice.json','w'),separators=(',',':'),sort_keys=True); print('marcadas',n,'sin encontrar',faltan)
