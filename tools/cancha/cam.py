import json,glob
D='/tmp/rt/'
def c(p): j=json.load(open(p)); return [round(v,5) for v in j['p']+j['f']+j['up']+[j['fov']]]
n=66; o="// Posición de la cámara en cada toma. La escribe tools/cancha/cam.py; no se edita a mano.\n"
o+="export const ALTA = "+json.dumps([c(D+'fr/0.json'),c(D+'fr/65.json')],separators=(',',':'))+";\nexport const ANCHA = "+json.dumps([c(D+'W0.json'),c(D+'W1.json')],separators=(',',':'))+";\nexport const CUADROS = ["+",\n".join(json.dumps(c(D+f'fr/{i}.json'),separators=(',',':')) for i in range(n))+"];\n"
open('/root/mi-liga-gpt/app/fase1/camara.js','w').write(o)
