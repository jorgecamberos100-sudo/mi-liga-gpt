# De qué se habla en el comercial: lo siguiente que se juega en la liga, sin inventar nada.
# momento(d, hoy, corto) -> dict.  modo 'partidos': hay partidos con fecha por venir (cualquier jornada).  modo 'fase': solo se conocen las fechas de la ronda (semifinales o final) y todavía no los rivales.
import re,datetime as F
DIAS='LUNES MARTES MIÉRCOLES JUEVES VIERNES SÁBADO DOMINGO'.split(); MES='ENERO FEBRERO MARZO ABRIL MAYO JUNIO JULIO AGOSTO SEPTIEMBRE OCTUBRE NOVIEMBRE DICIEMBRE'.split()
U='cero uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciséis diecisiete dieciocho diecinueve veinte veintiuno veintidós veintitrés veinticuatro veinticinco veintiséis veintisiete veintiocho veintinueve'.split(); DZ='x x x treinta cuarenta cincuenta sesenta setenta ochenta noventa'.split()
def letra(k,eq=False):
    k=int(k)
    if k>=2000: return 'dos mil'+(' '+letra(k-2000) if k>2000 else '')
    if k>=100: return ('cien' if k==100 else 'ciento '+letra(k-100,eq)) if k<200 else str(k)
    r=U[k] if k<30 else DZ[k//10]+(' y '+U[k%10] if k%10 else ''); return re.sub('uno$','ún' if r.startswith('veinti') else 'un',r) if eq else r
SIGLA=dict(zip('ABCDEFGHIJKLMNÑOPQRSTUVWXYZ','a be ce de e efe ge hache i jota ka ele eme ene eñe o pe cu erre ese te u ve doblevé equis ye zeta'.split()))
FON={'Barcel':'Barsél','Sinpot':'Sinpót','XI':'Once','1ra':'Primera','2da':'Segunda','3ra':'Tercera','4ta':'Cuarta'} # cómo se dicen los nombres que la voz lee mal
def dicho(n):
    # nombre de equipo o categoría, como se dice en voz alta: sin «F.C.» y con las siglas deletreadas
    if not re.match(r'^([A-ZÑ]\.)+$',n): n=re.sub(r'\s*\bF\.?\s?C\.?$','',n)
    n=re.sub(r'\b((?:[A-ZÑ]\.){2,})',lambda m:' '.join(SIGLA[c] for c in m[1] if c!='.')+' ',n); return re.sub(r'\w+',lambda m:FON.get(m[0],m[0]),n).strip()
y=lambda L:', '.join(L[:-1])+(' y ' if len(L)>1 else '')+L[-1]
def hora(f): h=f.hour%12 or 12; return f"{h}:{f.minute:02d} {'AM' if f.hour<12 else 'PM'}"
def hora_voz(f): h=f.hour%12 or 12; return ('a la ' if h==1 else 'a las ')+('una' if h==1 else letra(h))+(' y media' if f.minute==30 else ' y cuarto' if f.minute==15 else ' '+('y ' if f.minute<30 else '')+letra(f.minute) if f.minute else '')+(' de la mañana' if f.hour<12 else ' de la tarde' if f.hour<19 else ' de la noche')
def momento(d,hoy,corto):
    T=d['torneos']; pos={(t['nombre'],f['equipo']):(i+1,f) for t in T for i,f in enumerate(t['tabla']['filas'])}
    P=[]
    for t in T:
        for p in t['partidos']:
            if p.get('gl') is not None or not p.get('fecha'): continue
            f=F.datetime.fromisoformat(p['fecha']); 
            if hoy<=f.date()<=hoy+F.timedelta(9): P.append((f,t,p))
    P.sort(key=lambda x:x[0]); gol=sorted((g|dict(cat=t['nombre']) for t in T for g in t['goleo']),key=lambda g:-g['goles'])
    lid=[dict(eq=corto(t['tabla']['filas'][0]['equipo']),voz=dicho(t['tabla']['filas'][0]['equipo']),cat=t['nombre'].upper(),catv=dicho(t['nombre']),pts=t['tabla']['filas'][0]['pts'],gf=t['tabla']['filas'][0]['gf'],g=t['tabla']['filas'][0]['g']) for t in T]
    if P:
        p0=[x for x in P if 'onsolaci' not in x[2]['jornada']] or P; nom={}
        for _,_,p in p0: nom[p['jornada']]=nom.get(p['jornada'],0)+1
        j=max(nom,key=nom.get); a,b=p0[0][0].date(),p0[-1][0].date(); m=re.match(r'Jornada (\d+)',j)
        if m: tit,cor,gig,tv,num='JORNADA '+m[1],'JORNADA','JORNADA','la jornada '+letra(m[1]),m[1]
        else: base,_,v=j.partition(', '); tit=(base+(' · '+v if v else '')).upper(); cor=base.split()[0].upper(); gig=cor; tv='los '+base.lower()+' de final'+(' de '+v if v else '') if base.lower() in('cuartos','octavos') else 'las '+base.lower()+(' de '+v if v else '') if base.lower().startswith('semi') else 'la '+base.lower(); num=''
        # el partido estelar: el de rivales mejor colocados; si es vuelta, manda el global más cerrado
        def peso(x):
            f,t,p=x; q=[pos.get((t['nombre'],e),(99,{'pts':0}))[1]['pts'] for e in(p['local'],p['visita'])]; g=[int(n) for n in re.findall(r'\d+',p.get('global',''))]; return (abs(g[0]-g[1]) if len(g)==2 else abs(q[0]-q[1])/6,-sum(q),f)
        f,t,p=min(p0,key=peso); g=re.findall(r'\d+',p.get('global',''))
        def lado(e): i,r=pos.get((t['nombre'],e),(0,{})); return dict(eq=corto(e),voz=dicho(e),pts=r.get('pts'),pos=i,gf=r.get('gf'))
        es=dict(tipo='partido',a=lado(p['local']),b=lado(p['visita']),dia=DIAS[f.weekday()],n=f.day,mes=MES[f.month-1],hora=hora(f),cat=t['nombre'].upper(),catv=dicho(t['nombre']),glob='-'.join(g) if len(g)==2 else '',cuando=f"{DIAS[f.weekday()].lower()} {letra(f.day)}, {hora_voz(f)}")
        L=[dict(a=corto(p['local']),b=corto(p['visita']),dia=DIAS[f.weekday()][:3]+' '+str(f.day),hora=hora(f),cat=t['nombre'].upper(),glob='-'.join(re.findall(r'\d+',p.get('global','')))) for f,t,p in p0]
        return dict(modo='partidos',titulo=tit,corto=cor,gigante=gig,titv=tv,num=num,a=a.day,b=b.day,da=DIAS[a.weekday()],db=DIAS[b.weekday()],mes=MES[b.month-1],mes_a=MES[a.month-1],faltan=(a-hoy).days,dias=(b-a).days+1,n=len(p0),lista=L,estelar=es,lideres=lid,goleo=[dict(j=g['jugador'].upper(),voz=g['jugador'],goles=g['goles'],cat=g['cat'].upper(),eq=corto(g['equipo'])) for g in gol],clave=f'{a.isoformat()}')
    # sin partidos con rival: la siguiente ronda del calendario
    c=d['calendario']; an=int(re.search(r'de (\d{4})',c)[1]); R=[]; m=re.search(r'ida del (\d+) al (\d+) de (\w+), vuelta del (\d+) al (\d+)',c); n=re.search(r'[Ff]inal: \w+ (\d+) de (\w+)',c); k=len(T)
    if m: i=MES.index(m[3].upper())+1; R+=[('SEMIFINALES','SEMIS','IDA',F.date(an,i,int(m[1])),F.date(an,i,int(m[2])),2*k),('SEMIFINALES','SEMIS','VUELTA',F.date(an,i,int(m[4])),F.date(an,i,int(m[5])),2*k)]
    if n: x=F.date(an,MES.index(n[2].upper())+1,int(n[1])); R.append(('GRAN FINAL','FINAL','',x,x,k))
    R=[r for r in R if r[4]>=hoy]
    if not R: return None
    tit,cor,v,a,b,np=R[0]; g=[dict(j=g['jugador'].upper(),voz=g['jugador'],goles=g['goles'],cat=g['cat'].upper(),catv=dicho(g['cat']),eq=corto(g['equipo'])) for g in gol]
    es=dict(tipo='goleo',a=dict(eq=g[0]['j'],voz=g[0]['voz'],num=g[0]['goles'],de=g[0]['eq'],cat=g[0]['cat']),b=dict(eq=g[1]['j'],voz=g[1]['voz'],num=g[1]['goles'],de=g[1]['eq'],cat=g[1]['cat']),glob=f"{g[0]['goles']}-{g[1]['goles']}")
    return dict(modo='fase',titulo=tit+(' · '+v if v else ''),corto=cor,gigante=cor,vuelta=v,titv=('la '+tit.lower() if cor=='FINAL' else 'las semifinales'+(' de '+v.lower() if v=='VUELTA' else '')),num='',a=a.day,b=b.day,da=DIAS[a.weekday()],db=DIAS[b.weekday()],mes=MES[b.month-1],mes_a=MES[a.month-1],faltan=(a-hoy).days,dias=(b-a).days+1,n=np,vivos=np*2,lista=[],estelar=es,lideres=lid,goleo=g,rondas=[dict(t=r[0]+(' '+r[2] if r[2] else ''),a=r[3].day,b=r[4].day,mes=MES[r[4].month-1],dia=DIAS[r[3].weekday()]) for r in R],clave=a.isoformat())
