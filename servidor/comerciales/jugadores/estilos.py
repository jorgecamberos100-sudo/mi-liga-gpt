import sys; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__))); from vestir import *
fuego=dict(neg=.06,bla=.90,nitido=1.05,grano=.08,filo='#ffffff',lado=(-6,7),zonas=dict(
 piel=[(0,'#3a0600'),(.3,'#d42e00'),(.62,'#ff7a1a'),(1,'#fff0c8')],playera=[(0,'#2a0300'),(.32,'#b82000'),(.66,'#ff5000'),(1,'#ffc070')],
 short=[(0,'#0c0000'),(.45,'#560a00'),(.8,'#a81c00'),(1,'#ff8040')],media=[(0,'#2a0300'),(.35,'#c02400'),(.7,'#ff5a00'),(1,'#ffd8a0')],zapato=[(0,'#0a0000'),(.5,'#7a1200'),(1,'#ff9a50')],pelo=[(0,'#0a0000'),(.6,'#5a0a00'),(1,'#ff7a30')],detalle=[(0,'#7a1800'),(.4,'#ffa860'),(1,'#ffffff')]))
azul=dict(neg=.07,bla=1.0,nitido=1.1,grano=.07,filo='#ffffff',lado=(-6,7),zonas=dict(
 piel=[(0,'#15161b'),(.3,'#5d6068'),(.65,'#b9bcc3'),(1,'#ffffff')],playera=[(0,'#000640'),(.35,'#0016b8'),(.7,'#1236ff'),(1,'#88a8ff')],
 short=[(0,'#22242b'),(.4,'#9a9da6'),(1,'#ffffff')],media=[(0,'#000640'),(.35,'#0018d6'),(1,'#6f90ff')],zapato=[(0,'#3a1400'),(.45,'#ff6a00'),(1,'#ffd0a0')],pelo=[(0,'#050507'),(.6,'#3a3c44'),(1,'#c0c2c8')],detalle=[(0,'#5a2000'),(.35,'#ff7400'),(1,'#ffc890')]))
# todo en azul rey, para la toma de un solo color
mono=dict(neg=.07,bla=1.0,nitido=1.1,grano=.10,filo='#9db4ff',filo_px=4,lado=(-4,5),zonas={k:[(0,'#00031f'),(.3,'#000f8a'),(.62,'#2a50ff'),(1,'#eef2ff')] for k in('piel','playera','short','media','zapato','pelo','detalle')}); mono['zonas']['detalle']=[(0,'#5a2000'),(.35,'#ff7400'),(1,'#ffd9b0')]; mono['zonas']['short']=[(0,'#00021a'),(.45,'#00085a'),(1,'#5d7dff')]
# el trofeo, en dorado naranja con base azul rey
trofeo=dict(neg=.04,bla=.85,nitido=.8,grano=.06,filo='#ffffff',lado=(-6,7),zonas={k:[(0,'#3a0c00'),(.25,'#b83a00'),(.55,'#ff8a00'),(.8,'#ffcf60'),(1,'#fffbe6')] for k in('playera','piel','media','zapato','pelo')}|dict(short=[(0,'#000640'),(.4,'#0018d6'),(1,'#a8bcff')],detalle=[(0,'#5a1c00'),(.4,'#ffb040'),(1,'#ffffff')]))
if __name__=='__main__':
    d=__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'..','figuras','')
    from concurrent.futures import ProcessPoolExecutor as X
    with X(3) as x:
        for r in [x.submit(viste,'out/trofeo',trofeo,8,3,d+'trofeo.png'),x.submit(viste,'out/portero',fuego,9,3,d+'portero-fuego.png'),x.submit(viste,'out/remate',azul,8,3,d+'tiro-color.png'),x.submit(viste,'out/disparo',azul,8,3,d+'carga-color.png'),x.submit(viste,'out/disparo',mono,6,3,d+'tiro-azul.png'),x.submit(viste,'out/portero',azul,9,3,d+'portero-azul.png'),x.submit(viste,'out/chilena',azul,9,3,d+'chilena-azul.png'),x.submit(viste,'out/festejo',azul,9,3,d+'festejo-azul.png')]: print(r.result())
    e=Image.open('/mnt/project-files/mi-liga/escudo/liga-reforma-original.png'); print(e.size,e.mode); e.convert('RGBA').save(d+'escudo.png')
