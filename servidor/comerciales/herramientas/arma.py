# Arma los comerciales de CUALQUIER liga a partir de estas plantillas: datos, escudo y colores. No toca las plantillas.
# uso: arma.py liga [carpeta de salida]   -> salida/<liga>/c1 c2 c3..., listas para haz.sh y saca.sh
# Los colores: todo lo azul de la plantilla pasa al color principal de la liga y todo lo naranja al segundo (escenas, jugadores, balon y trofeo).
import sys,os,re,json,shutil,subprocess,colorsys,glob,numpy as np
from PIL import Image
A=os.path.dirname(os.path.abspath(__file__)); B=os.path.realpath(A+'/..'); n=sys.argv[1]; L=json.load(open(f'{B}/ligas/{n}.json')); S=sys.argv[2] if len(sys.argv)>2 else f'{B}/salida/{n}'
BASE=dict(principal='#0018d6',segundo='#ff6a00'); hx=lambda h:np.array([int(h[i:i+2],16) for i in(1,3,5)],float)/255
M1=np.array([[.4122214708,.5363325363,.0514459929],[.2119034982,.6806995451,.1073969566],[.0883024619,.2817188376,.6299787005]]); M2=np.array([[.2104542553,.7936177850,-.0040720468],[1.9779984951,-2.4285922050,.4505937099],[.0259040371,.7827717662,-.8086757660]])
def lab(c): l=np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4); return np.cbrt(l@M1.T)@M2.T
def rgb(o): l=((o@np.linalg.inv(M2).T)**3)@np.linalg.inv(M1).T; l=np.clip(l,0,1); return np.where(l<=.0031308,l*12.92,1.055*l**(1/2.4)-.055)
def mapa(c):
    # c: arreglo (...,3) 0-1. Cada familia de color gira al color de la liga conservando luces y sombras
    o=lab(c); C=np.hypot(o[...,1],o[...,2]); h=np.degrees(np.arctan2(o[...,2],o[...,1]))%360; r=o.copy()
    for k,(a,b) in dict(principal=(235,300),segundo=(15,100)).items():
        d,e=lab(hx(BASE[k])),lab(hx(L['colores'][k])); w=((h>=a)&(h<=b)&(C>.02)).astype(float); cd,ce=np.hypot(*d[1:]),np.hypot(*e[1:]); g=np.arctan2(e[2],e[1])-np.arctan2(d[2],d[1]); q=ce/cd
        x=(o[...,1]*np.cos(g)-o[...,2]*np.sin(g))*q; y=(o[...,1]*np.sin(g)+o[...,2]*np.cos(g))*q; t=np.clip(o[...,0],1e-4,1); p=np.log(np.clip(e[0],.05,.97))/np.log(d[0]); r[...,0]=r[...,0]*(1-w)+t**p*w; r[...,1]=r[...,1]*(1-w)+x*w; r[...,2]=r[...,2]*(1-w)+y*w
    return rgb(r)
igual=all(L['colores'][k].lower()==v for k,v in BASE.items())
def pinta(v): return [round(x*255) for x in mapa(np.array(v,float)[None]/255)[0].clip(0,1)]
MEDIO='#8f1f7d' # el color de en medio de los degradados: mezcla viva de los dos de la liga
def mezcla():
    a,b=lab(hx(L['colores']['principal'])),lab(hx(L['colores']['segundo'])); m=(a+b)/2; ca,cb=np.hypot(*a[1:]),np.hypot(*b[1:]); d=np.hypot(*m[1:]); k=min(2.2,.72*(ca+cb)/2/max(d,.02)); m[1:]*=k; m[0]*=.92; return '#%02x%02x%02x'%tuple(round(x*255) for x in rgb(m).clip(0,1))
def texto(s):
    if igual: return s
    s=s.replace(MEDIO,'@MEDIO@')
    s=re.sub(r'#[0-9a-fA-F]{6}\b',lambda m:'#%02x%02x%02x'%tuple(pinta([int(m[0][i:i+2],16) for i in(1,3,5)])),s)
    return re.sub(r'rgba\((\d+), ?(\d+), ?(\d+)',lambda m:'rgba(%d,%d,%d'%tuple(pinta([int(m[i]) for i in(1,2,3)])),s)
CS=sorted(os.path.basename(x) for x in glob.glob(B+'/c[0-9]') if os.path.exists(x+'/escenas.js')); [shutil.rmtree(f'{S}/{x}',ignore_errors=True) for x in CS+['comun','figuras']]; os.makedirs(S+'/figuras'); # las tomas de voz se conservan
shutil.copytree(B+'/comun',S+'/comun'); open(S+'/comun/balon.js','w').write(texto(open(B+'/comun/balon.js').read()))
for f in glob.glob(B+'/figuras/*.png'):
    b=os.path.basename(f)
    if b=='escudo.png': shutil.copy(f"{B}/{L['escudo']}",S+'/figuras/escudo.png'); continue
    if igual: shutil.copy(f,S+'/figuras'); continue
    i=np.asarray(Image.open(f).convert('RGBA')).astype(float)/255; j=np.dstack([mapa(i[...,:3]),i[...,3]]); Image.fromarray((j.clip(0,1)*255).round().astype('u1')).save(S+'/figuras/'+b)
subprocess.run([sys.executable,A+'/datos.py',n],check=True,stdout=subprocess.DEVNULL)
# numeros con letra, para la voz
sys.path.insert(0,A); from momento import letra,dicho,y as junta
D=json.loads(open(f'{B}/{CS[0]}/datos.js').read()[9:].rstrip().rstrip(';')); tit=lambda s:s[:1].upper()+s[1:]
V=dict(liga=D['liga'],ciudad=D['ciudad'].title(),temporada=re.sub(r'\d{4}',lambda m:letra(m[0]),D['temporada'].title()),equipos=letra(D['equipos'],1),Equipos=tit(letra(D['equipos'],1)),quedan=letra(D['quedan']),Semis=tit(letra(D['semis'])),categorias=letra(len(D['categorias'])),ida_a=letra(D['ida']['a']),ida_b=letra(D['ida']['b']),ida_mes=D['ida']['mes'].lower(),vta_a=letra(D['vta']['a']),vta_b=letra(D['vta']['b']),final=letra(D['final']['n']),final_mes=D['final']['mes'].lower(),Final_dia=D['final']['dia'].capitalize(),lema=L['lema_voz'],sede=D['sede'].title())
m=D['M']
if m:
    es=m['estelar']; V|=dict(momento=m['titv'],Momento=tit(m['titv']),da=m['da'].lower(),db=m['db'].lower(),Da=m['da'].capitalize(),a=letra(m['a']),b=letra(m['b']),mes=m['mes'].lower(),n=letra(m['n'],1),N=tit(letra(m['n'],1)),dias=letra(m['dias'],1),Dias=tit(letra(m['dias'],1)),fechas=('el '+m['da'].lower()+' '+letra(m['a'])+' de '+m['mes'].lower()) if m['dias']==1 else 'del '+letra(m['a'])+(' de '+m['mes_a'].lower() if m['mes_a']!=m['mes'] else '')+' al '+letra(m['b'])+' de '+m['mes'].lower(),
     A=es['a']['voz'],B=es['b']['voz'],cuando=es.get('cuando',''),Cuando=tit(es.get('cuando','')),ecat=es.get('catv',''),ga=letra(es['a'].get('num',0)),gb=letra(es['b'].get('num',0)),vivos=letra(m.get('vivos',0),1),Vivos=tit(letra(m.get('vivos',0),1)),
     lideres='. '.join('En '+x['catv']+', '+x['voz'] for x in m['lideres'])+'.',goleadores=junta([x['voz'] for x in m['goleo'][:3]]),categorias_dichas=junta([dicho(x) for x in [z['cat'].title().replace('Ra ','ra ').replace('Da ','da ') for z in m['lideres']]]))
def lineas(g):
    # una plantilla puede traer un guion para cada momento: 'partidos' (ya hay rivales) o 'fase' (solo fechas)
    L=g['lineas']
    if isinstance(L,dict): L=L[m['modo']]; [g.__setitem__(k,g[k][m['modo']]) for k in('T','pausa') if m['modo'] in g[k]]
    return [x.format(**V) for x in L]
for c in CS:
    d=f'{S}/{c}'; os.makedirs(d); os.symlink('../figuras',d+'/a'); os.symlink('../comun',d+'/comun')
    for f in ('index.html','escenas.js'): open(f'{d}/{f}','w').write(texto(open(f'{B}/{c}/{f}').read()))
    shutil.copy(f'{B}/{c}/datos.js',d)
    g=json.load(open(f'{B}/{c}/guion.json')); g['lineas']=lineas(g); json.dump(g,open(d+'/guion.json','w'),ensure_ascii=False,indent=1)
print('listo',S)
