# Calcula los tiempos de un comercial a partir de lo que dura cada frase grabada. uso: plan.py carpeta [carpeta de tomas]
import json,sys,subprocess,os,hashlib
c=sys.argv[1]; G=json.load(open(c+'/guion.json')); V=sys.argv[2] if len(sys.argv)>2 else os.environ.get('COM_TOMAS') or os.path.join(os.path.dirname(os.path.abspath(c)),'tomas'); el=G.get('tomas',{})
fs=[f"{V}/{G['voz']}/{hashlib.sha1(x.encode()).hexdigest()[:10]}-{el.get(str(i),0)}.wav" for i,x in enumerate(G['lineas'])]
fa=[x for x,f in zip(G['lineas'],fs) if not os.path.exists(f)]
if fa and not os.environ.get('SIN_VOZ'): sys.exit('Faltan por grabar: '+' | '.join(fa))
json.dump(dict(dur=1,tempo=G['tempo'],voces=[[f,0] for f in fs if os.path.exists(f)],sonidos=[]),open('/tmp/m.json','w')); m=json.loads(subprocess.run([sys.executable,os.path.join(os.path.dirname(os.path.abspath(__file__)),'sonido.py'),'/tmp/m.json'],capture_output=True,text=True).stdout)
it=iter(m); D=[next(it) if os.path.exists(f) else 2.5 for f in fs]; ini=[]; t=0
for d,p in zip(D,G['pausa']): t+=p; ini.append(t); t+=d
fin=round(t+G['cola'],2); T={k:round(max(0,ini[i]+(x*D[i] if x>0 else x if x>-5 else -9)),3) for k,(i,x) in G['T'].items()}; T['fin']=fin
json.dump(dict(T=T,voces=[[f,round(i,3)] for f,i in zip(fs,ini) if os.path.exists(f)],dur=fin,tempo=G['tempo'],musica=G['musica']),open(c+'/tiempos.json','w'),indent=1)
open(c+'/tiempos.js','w').write('window.D.T='+json.dumps(T)+';\n'); print(T,[round(x,2) for x in D])
