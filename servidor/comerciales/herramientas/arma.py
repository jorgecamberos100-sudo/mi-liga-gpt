# Arma los comerciales de CUALQUIER liga a partir de estas tres plantillas: datos, escudo y colores. No toca las plantillas.
# uso: arma.py liga [carpeta de salida]   -> salida/<liga>/c1 c2 c3, listas para haz.sh y saca.sh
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
def texto(s):
    if igual: return s
    s=re.sub(r'#[0-9a-fA-F]{6}\b',lambda m:'#%02x%02x%02x'%tuple(pinta([int(m[0][i:i+2],16) for i in(1,3,5)])),s)
    return re.sub(r'rgba\((\d+), ?(\d+), ?(\d+)',lambda m:'rgba(%d,%d,%d'%tuple(pinta([int(m[i]) for i in(1,2,3)])),s)
[shutil.rmtree(f'{S}/{x}',ignore_errors=True) for x in('c1','c2','c3','comun','figuras')]; os.makedirs(S+'/figuras'); # las tomas de voz se conservan
shutil.copytree(B+'/comun',S+'/comun'); open(S+'/comun/balon.js','w').write(texto(open(B+'/comun/balon.js').read()))
for f in glob.glob(B+'/figuras/*.png'):
    b=os.path.basename(f)
    if b=='escudo.png': shutil.copy(f"{B}/{L['escudo']}",S+'/figuras/escudo.png'); continue
    if igual: shutil.copy(f,S+'/figuras'); continue
    i=np.asarray(Image.open(f).convert('RGBA')).astype(float)/255; j=np.dstack([mapa(i[...,:3]),i[...,3]]); Image.fromarray((j.clip(0,1)*255).round().astype('u1')).save(S+'/figuras/'+b)
subprocess.run([sys.executable,A+'/datos.py',n],check=True,stdout=subprocess.DEVNULL)
# numeros con letra, para la voz
U='cero uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciséis diecisiete dieciocho diecinueve veinte veintiuno veintidós veintitrés veinticuatro veinticinco veintiséis veintisiete veintiocho veintinueve'.split(); DZ=' '.join(['x x x treinta cuarenta cincuenta sesenta setenta ochenta noventa']).split()
def letra(k,eq=False):
    k=int(k)
    if k>=2000: return 'dos mil'+(' '+letra(k-2000) if k>2000 else '')
    if k>=100: return ('cien' if k==100 else 'ciento '+letra(k-100,eq)) if k<200 else str(k)
    r=U[k] if k<30 else DZ[k//10]+(' y '+U[k%10] if k%10 else '')
    return re.sub('uno$','ún' if r.startswith('veinti') else 'un',r) if eq else r
D=json.loads(open(f'{B}/c1/datos.js').read()[9:].rstrip().rstrip(';')); tit=lambda s:s[:1].upper()+s[1:]
V=dict(liga=D['liga'],ciudad=D['ciudad'].title(),temporada=re.sub(r'\d{4}',lambda m:letra(m[0]),D['temporada'].title()),equipos=letra(D['equipos'],1),Equipos=tit(letra(D['equipos'],1)),quedan=letra(D['quedan']),Semis=tit(letra(D['semis'])),categorias=letra(len(D['categorias'])),ida_a=letra(D['ida']['a']),ida_b=letra(D['ida']['b']),ida_mes=D['ida']['mes'].lower(),vta_a=letra(D['vta']['a']),vta_b=letra(D['vta']['b']),final=letra(D['final']['n']),final_mes=D['final']['mes'].lower(),Final_dia=D['final']['dia'].capitalize(),lema=L['lema_voz'])
for c in ('c1','c2','c3'):
    d=f'{S}/{c}'; os.makedirs(d); os.symlink('../figuras',d+'/a'); os.symlink('../comun',d+'/comun')
    for f in ('index.html','escenas.js'): open(f'{d}/{f}','w').write(texto(open(f'{B}/{c}/{f}').read()))
    shutil.copy(f'{B}/{c}/datos.js',d)
    g=json.load(open(f'{B}/{c}/guion.json')); g['lineas']=[x.format(**V) for x in g['lineas']]; json.dump(g,open(d+'/guion.json','w'),ensure_ascii=False,indent=1)
print('listo',S)
