# Quien abre la app por primera vez: cada persona encuentra lo suyo sin que nadie le explique.
import asyncio, sys, re
from lib import *

ANCHO = "document.documentElement.scrollWidth - document.documentElement.clientWidth"
async def main():
    p, br, pg = await browser()
    async def sesion(rol):
        await pg.evaluate(f"""(() => {{ const d = JSON.parse(localStorage.getItem("demo-db")); d.session = {('"sr-u-' + rol + '"') if rol else 'null'}; localStorage.setItem("demo-db", JSON.stringify(d)); }})()""")
    vez = [0]
    async def ve(ruta, espera, modo="app"):   # el número hace que cargue desde cero, como quien la abre
        vez[0] += 1; await pg.goto(R + f"?modo={modo}&vez={vez[0]}#/{ruta}"); await pg.wait_for_selector(espera); await pg.wait_for_timeout(900); return await pg.inner_text("#app")
    await pg.goto(R + "?modo=app#/w/inicio"); await pg.wait_for_selector(".ap-n a"); await pg.wait_for_function("(JSON.parse(localStorage.getItem('demo-db') || '{}').leagues || []).length > 0"); L = await pg.evaluate("JSON.parse(localStorage.getItem('demo-db')).leagues[0].id")
    # --- visitante
    for m in ("web", "app"):
        await ve("w/t/primera/liga", ".tb.pos", m)
        check(f"visitante ({m}): los puntos se ven sin mover la tabla", await pg.evaluate("[...document.querySelectorAll('.tb-w')].every((n) => { const c = n.querySelector('tr td:last-child').getBoundingClientRect(), w = n.getBoundingClientRect(); return c.right <= w.right + 1; })"))
    await ve("w/t/primera/liga", ".sts", "web"); check("visitante: la pestaña dice Tabla", "Tabla" in await pg.inner_text(".sts"))
    # --- jugador
    await sesion("jugador"); t = await ve("cuenta", ".cl-card"); check("jugador: Mi cuenta lo lleva a su equipo, no le pide crear uno", "TU EQUIPO" in t.upper() and "Crear equipo" not in t)
    await pg.click(".cl-row[href*='muestra/principal']"); await pg.wait_for_selector("[data-cl=profile]"); check("jugador: de ahí llega a su foto", True)
    await ve("cuenta", ".cl-card"); await pg.click(".top-acc.liga"); await pg.wait_for_selector(".ap-n a"); check("jugador: de Mi cuenta hay regreso a la liga", True)
    # --- administrador de equipo
    await sesion("admin"); await ve("muestra/principal/inicio", "[data-cl=admin]"); await pg.click("[data-cl=admin]"); await pg.wait_for_selector("#sheet .sp"); t = await pg.inner_text("#sheet")
    check("administrador: no le pide anotar partidos que ya tienen marcador", "No hay partidos pendientes" in t); check("administrador: la ventana cabe en el celular", await pg.evaluate("(() => { const s = document.querySelector('#sheet .sp'); return s.scrollWidth - s.clientWidth; })()") <= 1); await pg.click("#sheet .x")
    await ve("muestra/principal/plantel", ".con-liga"); await pg.click("[data-cl=regliga]"); await pg.wait_for_selector("#sheet form[data-dform=send]"); check("administrador: desde Plantel registra a un jugador en la liga", True); await pg.click("#sheet .x")
    # --- encargado
    await sesion("liga"); t = await ve(f"liga/{L}/inicio", ".pasos li"); hechos = await pg.locator(".pasos .ok").count(); check("encargado: ve por dónde empezar", "3 de 5" in t and hechos == 3)
    await pg.click(".pasos a[href$='ajustes/privacidad']"); await pg.wait_for_selector("form[data-lf=privacy]"); await pg.wait_for_timeout(2600)
    check("encargado: el paso lo deja en su parte de Ajustes", await pg.evaluate("(() => { const r = document.getElementById('aj-privacidad').getBoundingClientRect(); return r.top > -20 && r.top < innerHeight * .6; })()"))
    await pg.fill("form[data-lf=privacy] [name=notice]", "Aviso de prueba de la liga: pedimos nombre y fecha de nacimiento para registrar a cada jugador en su equipo."); await pg.fill("form[data-lf=privacy] [name=contact]", "liga@prueba.mx"); await pg.click("form[data-lf=privacy] button[type=submit]"); await pg.wait_for_timeout(900)
    await pg.click("[data-la=ir][data-v=datos]"); await pg.fill("form[data-lf=page] [name=play]", "Domingos de prueba"); await pg.click("form[data-lf=page] button[type=submit]"); await toast(pg, "ya se ve en la página")
    await ve(f"liga/{L}/inicio", ".tls"); check("encargado: con todo hecho la tarjeta ya no estorba", await pg.locator(".pasos").count() == 0)
    t = await ve(f"liga/{L}/sanciones", ".cl-card"); check("encargado: desde Sanciones sabe dónde se sube un acta", "Ir a Torneos" in t)
    await ve(f"liga/{L}/ajustes", ".otra"); check("encargado: el código para otras páginas va guardado", await pg.evaluate("!document.querySelector('.snip').checkVisibility()"))
    c = await pg.evaluate("getComputedStyle(document.querySelector('.opt input[type=checkbox]:checked + span'), '::before').content"); check("las casillas marcadas llevan palomita", "✓" in c, c)
    check("sin desbordamiento", await pg.evaluate(ANCHO) <= 1)
    await ve(f"liga/{L}/equipos", "form[data-lf=invite]"); await pg.click("form[data-lf=invite] button[type=submit]"); await pg.wait_for_selector(".inv .code"); code = await pg.inner_text(".inv .code"); wa = await pg.get_attribute(".inv a[href*='wa.me']", "href")
    check("el mensaje para el delegado dice los pasos", all(x in wa for x in ["1.", "2.", "3."]) and code in wa, wa)
    ok = summary(pg); await br.close(); await p.stop(); sys.exit(0 if ok else 1)
asyncio.run(main())
