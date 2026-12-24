# Las credenciales: cada quien encuentra la suya, ve el frente y la vuelta en la vitrina (sin giros), y solo la liga las imprime.
import asyncio, sys
from lib import *

async def main():
    p, br, pg = await browser()
    async def entra(rol, ruta):
        await pg.evaluate(f"""(() => {{ const d = JSON.parse(localStorage.getItem("demo-db")); d.session = "sr-u-{rol}"; localStorage.setItem("demo-db", JSON.stringify(d)); }})()""")
        await pg.goto(R + "?modo=app#/w/inicio"); await pg.wait_for_selector(".ap-n a"); await pg.goto(R + "?modo=app#" + ruta); await pg.reload(); await pg.wait_for_timeout(1800)
    txt = lambda s: pg.inner_text(s)
    cara = lambda: pg.evaluate("document.querySelector('.vt-g').dataset.cara")
    await pg.goto(R + "?modo=app#/w/inicio"); await pg.wait_for_selector(".ap-n a"); await pg.wait_for_function("(JSON.parse(localStorage.getItem('demo-db') || '{}').rlk || []).length > 0"); L = await pg.evaluate("JSON.parse(localStorage.getItem('demo-db')).leagues[0].id")
    # --- el jugador
    await entra("jugador", "/muestra/principal/inicio"); await pg.wait_for_selector(".mis-cr")
    check("el jugador encuentra su credencial en su inicio", "tu credencial" in (await txt(".mis-cr h2")).lower() and "Verla en grande" in await txt(".mis-cr"))
    check("la miniatura sí se pinta", await pg.evaluate("getComputedStyle(document.querySelector('.mis-cr .cr-mini')).visibility") == "visible")
    await pg.click(".mis-cr .btn"); await pg.wait_for_selector("#vitrina .cr-f"); await pg.wait_for_timeout(600)
    check("se abre la suya, de frente", "gabo" in (await txt("#vitrina h2")).lower() and await cara() == "frente")
    check("el jugador la ve pero no la imprime", await pg.locator("#vitrina [data-vt=una], #vitrina [data-vt=todas]").count() == 0)
    check("no gira ni se mueve: sin 3D", await pg.evaluate("!document.querySelector('#vitrina [style*=rotate], #vitrina .vt-fl, #vitrina .cr-ho')"))
    await pg.click("#vitrina [data-vt=voltear]"); await pg.wait_for_timeout(200); check("Ver vuelta enseña la vuelta al instante", await cara() == "vuelta" and await pg.is_visible("#vitrina .cr-t") and not await pg.is_visible("#vitrina .cr-f"))
    h = await pg.evaluate("document.querySelector('.vt-g').innerHTML"); check("no lleva fecha de nacimiento ni documento", "1998" not in h and "nacimiento" not in h.lower() and "documento" not in h.lower())
    check("atrás lleva el folio y el lugar del código, sin un código falso", "A700-0000" in h and await pg.locator("#vitrina .cr-co:not(.si)").count() == 1)
    await pg.click("#vitrina [data-vt=ir][data-v='1']"); await pg.wait_for_timeout(300); check("sigue la del equipo; las de sus compañeros no", "equipo de muestra" in (await txt("#vitrina h2")).lower() and "2 de 2" in await txt("#vitrina .vt-h p"))
    await pg.click("#vitrina [data-vt=x]"); check("se cierra", await pg.locator("#vitrina").count() == 0)
    # --- el administrador del equipo
    await entra("admin", "/muestra/principal/plantel"); await pg.wait_for_selector(".mis-cr"); await pg.click(".mis-cr [data-cr=todas].btn"); await pg.wait_for_selector("#vitrina .cr-f")
    check("el administrador ve la del equipo y las de todos", "1 de 19" in await txt("#vitrina .vt-h p") and await pg.locator("#vitrina .cr-eq").count() == 1); await pg.click("#vitrina [data-vt=x]")
    # --- la liga
    await entra("liga", f"/liga/{L}/credenciales"); await pg.wait_for_selector(".crs button")
    check("la liga tiene su sección, con cada equipo a la vista", await pg.locator(".tabbar a[aria-current]:has-text('Credenciales')").count() == 1 and "18 jugadores" in await txt(".crs"))
    await pg.evaluate("window.__printed = null; window.print = () => { window.__printed = document.getElementById('print-root').innerHTML; }; 0")
    await pg.click(".crs button"); await pg.wait_for_selector("#vitrina .cr-f"); await pg.click("#vitrina [data-vt=todas]"); await pg.wait_for_function("window.__printed"); h = await pg.evaluate("window.__printed")
    check("imprime la del equipo y las de sus jugadores, con frente y vuelta", h.count('class="cr-par"') == 19 and h.count('class="cr cr-t"') == 19 and h.count("cr cr-f") == 19)
    await pg.click("#vitrina [data-vt=x]"); await pg.select_option("[data-la-change=ctour]", index=1); await pg.wait_for_timeout(1500)
    check("un torneo sin registrados también enseña las de sus equipos", await pg.locator(".crs button").count() >= 6 and "Sin jugadores" in await txt(".crs"))
    check("sin desbordamiento horizontal en móvil", await pg.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth") <= 1)
    ok = summary(pg); await br.close(); await p.stop(); sys.exit(0 if ok else 1)
asyncio.run(main())
