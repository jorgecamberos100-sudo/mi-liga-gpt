# De la página de la liga a un panel, y de un panel a otro: nada se queda tapando la pantalla.
import asyncio, sys
from lib import *

async def main():
    p, br, pg = await browser()
    for ruta, sel in (("?modo=web#/w/entrar", ".web"), ("?modo=app#/w/entrar", ".ap")):
        await pg.goto(R + ruta); await pg.wait_for_selector(sel); await pg.wait_for_timeout(1500)
        for rol in ("liga", "admin", "jugador"):
            await pg.evaluate("location.hash = '#/w/entrar'"); await pg.wait_for_selector(f"[data-rol={rol}]"); await pg.wait_for_timeout(1600)
            await pg.click(f"[data-rol={rol}]"); await pg.wait_for_selector(".top h1"); await pg.wait_for_timeout(1600)
            tapa = await pg.evaluate("(() => { const x = document.elementFromPoint(innerWidth / 2, innerHeight / 2); return document.getElementById('franjas').classList.contains('ve') || !!(x && x.closest('#franjas')); })()")
            check(f"{ruta[1:9]}: el panel de {rol} queda a la vista", not tapa)
    ok = summary(pg); await br.close(); await p.stop(); sys.exit(0 if ok else 1)
asyncio.run(main())
