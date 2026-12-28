"""Maneja el celular simulado de mobile-agent-testers con un modelo chico y gratis (GLM-4.6V-Flash en la misma máquina).
El programa original le pide al modelo conversaciones largas, y sin tarjeta gráfica no avanza. Aquí se le enseña una pantalla a la vez y contesta una sola acción corta.
Uso, desde la carpeta de mobile-agent-testers: python3 maneja.py PERSONA PASOS MINUTOS  (el navegador ya abierto con scripts/web/browser.py)"""
import base64, json, re, subprocess, sys, time, urllib.request
from pathlib import Path
QUIEN, PASOS, MINUTOS = sys.argv[1], int(sys.argv[2]), float(sys.argv[3])
YO = next(p for p in json.load(open("personas.json")) if p["id"] == QUIEN); SAL = Path("results") / QUIEN; SAL.mkdir(parents=True, exist_ok=True)
CUENTA = Path("cuenta.txt").read_text(); INICIO = time.time(); URL = "http://127.0.0.1:8090/v1/chat/completions"
ACC = ["tocar", "escribir", "elegir", "bajar", "subir", "atras", "terminar"]
FORMA = {"type": "object", "properties": {"veo": {"type": "string", "maxLength": 140}, "problema": {"type": "string", "maxLength": 200}, "accion": {"type": "string", "enum": ACC}, "numero": {"type": "integer"}, "texto": {"type": "string", "maxLength": 200}}, "required": ["veo", "problema", "accion", "numero", "texto"]}
SISTEMA = f"""Eres una persona que usa por primera vez la página de una liga de futbol en su celular. Contestas siempre en español.
Quién eres: {YO['profile']}
Lo que quieres lograr: {YO['goal']}
Es tu primera vez: todavía NO tienes cuenta, la tienes que crear con estos datos (inventados, son para usarse aquí):
{CUENTA}
Cada vez ves la pantalla de tu celular y la lista numerada de lo que se puede tocar. Contesta una sola acción:
- "tocar": toca el control con ese numero. - "escribir": pone "texto" en el campo con ese numero. - "elegir": en una lista desplegable (dice options), escoge UNA sola opción, escrita en "texto" (por ejemplo: Portero), nunca la lista completa.
- "bajar" / "subir": mueve la pantalla. - "atras": regresa. - "terminar": solo cuando ya lograste todo o de plano no se puede; di por qué en "texto".
En "veo" di en una frase qué hay en la pantalla. En "problema" pon algo SOLO si ves en esta pantalla un problema real: texto cortado o encimado, botón tapado, letra que no se lee, una palabra que no entiendes, algo que tocaste y no hizo nada. Si no hay, déjalo vacío.
Llena un campo a la vez. Si algo no está, baja la pantalla. No repitas una acción que no hizo nada."""
corre = lambda *a: subprocess.run(a, capture_output=True, text=True, timeout=90)

def pregunta(mensajes, tokens, forma=None):
    d = {"model": "glm", "messages": mensajes, "temperature": 0.2, "max_tokens": tokens, "cache_prompt": True, "chat_template_kwargs": {"enable_thinking": False}}
    if forma: d["response_format"] = {"type": "json_schema", "json_schema": {"name": "accion", "schema": forma, "strict": True}}
    r = urllib.request.urlopen(urllib.request.Request(URL, json.dumps(d).encode(), {"content-type": "application/json"}), timeout=900)
    return json.load(r)["choices"][0]["message"]["content"]

def mira(n, sin=()):
    s = corre("python3", "scripts/web/screen.py", str(SAL), f"{n:02d}").stdout; controles, textos, otros = [], [], []
    for l in s.splitlines():
        m = re.match(r'- (field|button|text) "(.*)" centre=\((-?\d+),(-?\d+)\)$', l)
        if m and m[1] == "button" and m[2] in sin: textos.append(m[2][:70])
        elif m and m[1] != "text": controles.append((m[1], m[2], m[3], m[4]))
        elif m: textos.append(m[2][:70])
        elif l.startswith(("scrolled", "SINCE", "  ")) or "error" in l.lower(): otros.append(l[:160])
    lista = "\n".join(f'{i}. {"campo" if k == "field" else "botón"} "{t[:110]}"' for i, (k, t, *_ ) in enumerate(controles[:45], 1))
    return s, controles, f"Se puede tocar:\n{lista or '(nada)'}\n" + (f"Movimiento: {'; '.join(otros[:4])}\n" if otros else "") + f"Textos: {' | '.join(textos[:22])}"

ultimo = ""; pasos, antes, historia, fin, sin = [], None, [], "", set()  # sin: controles que ya se tocaron en esta pantalla y no hicieron nada
for n in range(1, PASOS + 1):
    if time.time() - INICIO > MINUTOS * 60: fin = "Se acabó el tiempo"; break
    crudo, controles, vista = mira(n, sin); cuerpo = re.sub(r"^screenshot:.*\n", "", crudo)
    if pasos: pasos[-1]["cambio"] = cuerpo != antes; historia[-1] += "" if cuerpo != antes else " → NO CAMBIÓ NADA" + (". Ya no hay más abajo: toca otra cosa" if "bajar" in historia[-1] else "")
    if pasos and cuerpo != antes: sin = set()
    elif pasos and ultimo: sin.add(ultimo); controles = [q for q in controles if q[0] == "field" or q[1] not in sin]; vista = "Se puede tocar:\n" + "\n".join(f'{i}. {"campo" if q[0] == "field" else "botón"} "{q[1][:110]}"' for i, q in enumerate(controles[:45], 1)) + "\n" + vista.split("\n")[-1]
    antes = cuerpo; png = SAL / f"{n:02d}.png"
    if not png.exists(): fin = "No se pudo ver la pantalla: " + crudo[:200]; break
    img = base64.b64encode(png.read_bytes()).decode()
    m = [{"role": "system", "content": SISTEMA}, {"role": "user", "content": [{"type": "text", "text": f"Lo que ya hiciste:\n" + ("\n".join(historia[-12:]) or "(nada, acabas de abrir la página)") + f"\n\nPantalla {n}.\n{vista}"}, {"type": "image_url", "image_url": {"url": "data:image/png;base64," + img}}]}]
    t = time.time()
    try: a = json.loads(pregunta(m, 320, FORMA))
    except Exception as e: a = {"veo": "", "problema": "", "accion": "bajar", "numero": 0, "texto": f"(el modelo no contestó bien: {type(e).__name__})"}
    k, i, x = a["accion"], a["numero"], a["texto"]; c = controles[i - 1] if 0 < i <= len(controles) else None; res = ""; ultimo = c[1] if c and (k == "tocar" or (k == "elegir" and c[0] == "button")) else ""
    if k == "elegir" and c and c[0] == "button": k = "tocar"  # el modelo a veces dice «elegir» para un botón
    if k == "terminar": fin = x
    elif k in ("tocar", "escribir", "elegir") and not c: res = "ese número no existe"
    elif k == "tocar": res = corre("bash", "scripts/web/gesture.sh", "tap", c[2], c[3]).stdout
    elif k == "elegir": res = corre("bash", "scripts/web/gesture.sh", "choose", c[2], c[3], x).stdout
    elif k == "escribir": corre("bash", "scripts/web/gesture.sh", "tap", c[2], c[3]); res = corre("python3", "scripts/web/type.py", x).stdout
    else: res = corre("bash", "scripts/web/gesture.sh", *{"bajar": ["scroll", "down"], "subir": ["scroll", "up"], "atras": ["back"]}[k]).stdout
    que = f'{n}. {k}' + (f' "{c[1][:50]}"' if c and k in ("tocar", "escribir", "elegir") else "") + (f' con "{x[:60]}"' if k in ("escribir", "elegir") else "") + (f" ({res.strip()[:80]})" if "fail" in res.lower() or "no existe" in res else "")
    historia.append(que); pasos.append({"n": n, "veo": a["veo"], "problema": a["problema"], "accion": que, "segundos": round(time.time() - t), "cambio": True}); time.sleep(1.2)
    (SAL / "pasos.json").write_text(json.dumps(pasos, ensure_ascii=False, indent=1))
    if fin: break
opinion = ""
try: opinion = pregunta([{"role": "system", "content": SISTEMA}, {"role": "user", "content": "Ya terminaste de usar la página. Esto hiciste:\n" + "\n".join(historia) + ("\nTerminaste porque: " + fin if fin else "") + "\n\nEn español y en menos de 110 palabras: ¿lograste lo que querías, paso por paso? ¿Qué se te hizo difícil? ¿Qué calificación le das del 1 al 10?"}], 260)
except Exception as e: opinion = f"(sin opinión: {type(e).__name__})"
(SAL / "reporte.md").write_text(f"# {QUIEN}: {YO['device']['name']}\n\n{YO['goal']}\n\n**Terminó:** {fin or 'se acabaron los pasos'} · {len(pasos)} pantallas en {round((time.time() - INICIO) / 60)} min\n\n## Lo que dice\n{opinion}\n\n## Problemas que anotó (revisar cada uno en su captura)\n" + ("\n".join(f"- Pantalla {p['n']:02d}: {p['problema']}" for p in pasos if p["problema"].strip()) or "- Ninguno") + "\n\n## Paso por paso\n" + "\n".join(f"- {p['accion']}{'' if p['cambio'] else '  (no cambió nada)'} — {p['veo']}" for p in pasos) + "\n")
print(f"{QUIEN}: {len(pasos)} pantallas, {sum(1 for p in pasos if p['problema'].strip())} problemas anotados; {fin[:200]}")
