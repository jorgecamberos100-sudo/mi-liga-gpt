"""Regresión: la página de la liga abre primero y los equipos siguen funcionando igual, con cuentas y sin ellas."""
import asyncio, sys, os
sys.path.insert(0, os.path.dirname(__file__))
from lib import *

async def main():
    p, br, pg = await browser()
    for base, label in ((S, "sin cuentas"), (R, "presentación")):
        # la página: portada, torneos y su menú
        await pg.goto(base + "?modo=web"); await pg.wait_for_selector(".ban .ops")
        check(f"[{label}] la raíz abre la página de la liga", "LIGA REFORMA" in (await pg.inner_text(".cab-e")).upper())
        check(f"[{label}] los tres torneos son el menú principal", await pg.locator(".tor li").count() == 3)
        check(f"[{label}] la portada tiene resultados, inscripciones, categorías y patrocinadores", all([await pg.locator(x).count() for x in ("h2:text-is('Resultados')", ".insc", ".bn", ".patr")]))
        await pg.click(".ops .op-resultados"); await pg.wait_for_selector("h2:text-is('Filtrar partidos')"); await pg.wait_for_function("!document.body.classList.contains('viajando')")
        check(f"[{label}] cada torneo tiene su propio menú", await pg.locator(".tm .sts a").count() == 6)
        for v, txt in (("resumen", "Tabla general"), ("liga", "Tabla general"), ("goleo", "Goleadores"), ("equipos", "8 equipos"), ("sancionados", "Jugadores sancionados")):
            await pg.goto(base + f"?modo=web#/w/t/primera/{v}"); await pg.wait_for_selector(f"h2:text-is('{txt}')"); check(f"[{label}] 1ra Fuerza: {v}", True)
        for v in ("torneos", "info", "inscripciones", "patrocinios", "entrar"):
            await pg.goto(base + f"?modo=web#/w/{v}"); await pg.wait_for_selector(".por-t h1"); check(f"[{label}] página {v}", len(await pg.inner_text("#cu")) > 40)
        # la app: barra abajo
        await pg.goto(base + "?modo=app#/w/inicio"); await pg.wait_for_selector(".ap-n")
        check(f"[{label}] la app lleva su barra y no el encabezado de la página", await pg.locator(".ap-n a").count() == 5 and await pg.locator(".cab").count() == 0)
        # los equipos (en la presentación se entra con el acceso de administrador de equipo, y solo se ve el suyo)
        if base == R:
            await pg.goto(R + "?modo=web#/w/entrar"); await pg.wait_for_selector("[data-rol=admin]"); await pg.click("[data-rol=admin]"); await pg.wait_for_selector(".cl-who:has-text('Administrador')")
        for v in ("inicio", "partidos", "plantel", "alineacion", "finanzas"):
            await pg.goto(base + f"?modo=app#/muestra/principal/{v}"); await pg.wait_for_selector(".tabbar")
            check(f"[{label}] equipo: {v}", len(await pg.locator("#view").inner_text()) > 20)
        check(f"[{label}] el equipo conserva sus finanzas de archivo", "$" in await pg.locator("#view").inner_text())
        if base == S:
            await pg.goto(base + "?modo=app#/ejemplo/primera/plantel")
            try: await pg.wait_for_function("getComputedStyle(document.documentElement).getPropertyValue('--ink').trim() === '#0a1428'", timeout=8000); okc = True
            except Exception: okc = False
            check(f"[{label}] otro equipo conserva sus colores", okc)
        cuentas = base == R
        check(f"[{label}] botón de cuenta {'visible' if cuentas else 'oculto'}", (await pg.locator(".top-acc:not(.liga)").count() == 1) == cuentas)
    # accesos de muestra: cada quien llega a lo suyo
    for rol, señal in (("liga", "h1:has-text('Liga Reforma')"), ("admin", ".cl-who:has-text('Administrador')"), ("jugador", ".cl-who:has-text('Gabo')")):
        await pg.goto(R + "?modo=web#/w/entrar"); await pg.wait_for_selector(f"[data-rol={rol}]"); await pg.click(f"[data-rol={rol}]")
        await pg.wait_for_selector(señal); check(f"entra como {rol}", True)
    texto = (await pg.inner_text("body")).lower()
    check("nada habla de planes ni de precios de la app", not any(x in texto for x in ("mxn/mes", "equipo pro", "liga pro", "marca blanca")))
    ok = summary(pg); await br.close(); await p.stop(); sys.exit(0 if ok else 1)
asyncio.run(main())
