# Llena los comerciales con los datos de una liga: lee ligas/<liga>.json (nombre, ciudad, escudo, lema, colores) y los datos publicados por la liga.
# uso: datos.py reforma   -> escribe datos.js en cada carpeta de comercial. HOY=2026-12-16 arma como si fuera ese día
import json,sys,os,re,glob,datetime as F
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from momento import momento
HOY=F.date.fromisoformat(os.environ['HOY']) if os.environ.get('HOY') else F.date.today()
B=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'); L=json.load(open(f'{B}/ligas/{sys.argv[1]}.json')); d=json.load(open(f"{B}/../../{L['datos']}"))
DIAS='LUNES MARTES MIÉRCOLES JUEVES VIERNES SÁBADO DOMINGO'.split(); MES='ENERO FEBRERO MARZO ABRIL MAYO JUNIO JULIO AGOSTO SEPTIEMBRE OCTUBRE NOVIEMBRE DICIEMBRE'.split()
corto=lambda e: re.sub(r'\s*\bF\.?\s?C\.?$','',re.sub(r'^(Deportivo|Club|Atlético)\s+','',e)).strip().upper()
c=d['calendario']; a=int(re.search(r'de (\d{4})',c).group(1)); m=re.search(r'ida del (\d+) al (\d+) de (\w+), vuelta del (\d+) al (\d+)',c); n=re.search(r'[Ff]inal: \w+ (\d+) de (\w+)',c)
if not(m and n): sys.exit('El calendario de la liga no trae las fechas de semifinales y final: no se arma el comercial con fechas inventadas.')
i=MES.index(m[3].upper())+1; dia=lambda x,mm=i: DIAS[F.date(a,mm,int(x)).weekday()]; k=MES.index(n[2].upper())+1
if F.date(a,k,int(n[1]))<HOY and not os.environ.get('SIN_FECHA'): sys.exit('La final ya pasó: no se anuncia.')
T=d['torneos']; mar=[];tab=[];gol=[]
for t in T:
    # la jornada mas nueva con marcador; si ya hay liguilla, la ultima ronda jugada
    p=[p for p in t['partidos'] if 'gl' in p and 'onsolaci' not in p['jornada']]; p=[x for x in p if 'ronda' in x] or p; cu=lambda x:x.get('fecha') or x.get('pub') or ''; u=max(p,key=cu)['jornada']; p=[x for x in p if x['jornada']==u]
    for x in p: g=[(x['local'],x['gl']),(x['visita'],x['gv'])]; g.sort(key=lambda y:-y[1]); mar.append([corto(g[0][0]),str(g[0][1]),str(g[1][1]),corto(g[1][0]),t['nombre']])
    f=t['tabla']['filas'][0]; tab.append([corto(f['equipo']),str(f['pts']),t['nombre'].upper()]); q=t['goleo'][0]; gol.append([q['jugador'].upper(),str(q['goles']),t['nombre'].upper()])
mar.sort(key=lambda x:(int(x[2])-int(x[1]),-int(x[1]),-T.index(next(t for t in T if t['nombre']==x[4])))); mar=[x[:4] for x in mar[:3]]; tab.sort(key=lambda x:-int(x[1])); gol.sort(key=lambda x:-int(x[1]))
D=dict(liga=L['liga'],uno=L['uno'],dos=L['dos'],ciudad=L['ciudad'],temporada=d['temporada'].upper(),equipos=sum(len(t['equipos']) for t in T),quedan=4*len(T),semis=4,categorias=[t['nombre'].upper() for t in T],
 ida=dict(a=m[1],b=m[2],da=dia(m[1]),db=dia(m[2]),mes=m[3].upper()),vta=dict(a=m[4],b=m[5]),vuelta=f'VUELTA: {m[4]} AL {m[5]} DE {m[3].upper()}',final=dict(n=n[1],dia=dia(n[1],k),mes=n[2].upper()),sede=d['sede'].upper(),lema=L['lema'],M=momento(d,HOY,corto),marcador=mar,tabla=tab,goleo=gol,C=L['colores'])
for x in sorted(glob.glob(f'{B}/c[0-9]')): open(x+'/datos.js','w').write('window.D='+json.dumps(D,ensure_ascii=False,indent=1)+';\n')
print(json.dumps(D,ensure_ascii=False))
