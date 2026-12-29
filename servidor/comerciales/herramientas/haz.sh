#!/bin/bash
# Prepara un comercial: tiempos segun la voz, efectos segun las escenas y mezcla final. uso: haz.sh carpeta
set -e; . "$(dirname "$0")/rutas.sh"; C=$(realpath "$1"); TMP=$(mktemp -d /tmp/haz-XXXX)
$COM_PY $AQUI/plan.py $C; node $AQUI/saca-sonidos.mjs $C $TMP/son.json; $COM_PY - $C $TMP <<'P'
import json,sys,subprocess,os
c,t=sys.argv[1:]; p=json.load(open(c+'/tiempos.json')); m=p['musica']
f=f"{os.environ['REPO']}/data/musica/comercial-{m['pista']}.m4a"; L=float(subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',f],capture_output=True,text=True).stdout)
p['musica']=dict(archivo=f,baja=m.get('baja',9),tramos=m.get('tramos') or [[m.get('desde',0),min(L,m.get('desde',0)+p['dur'])]]); p['sonidos']=json.load(open(t+'/son.json')); json.dump(p,open(t+'/plan.json','w'))
P
$COM_PY $AQUI/sonido.py $TMP/plan.json $C/audio.wav; rm -rf $TMP
