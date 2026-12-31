# «Generar contenido» y «Mi semana»: dos botones y nada que escoger a fuerza; la semana se arma, se guarda y avisa a su hora. No crea videos (eso lo revisa tests/revision).
import asyncio, sys
from lib import *
async def main():
    p, br, pg = await browser()
    await pg.goto(R + "?modo=web#/w/entrar"); await pg.wait_for_selector("[data-rol=liga]"); await pg.click("[data-rol=liga]"); await pg.wait_for_selector("[data-estudio]")
    check("en el panel están Generar contenido y, aparte, Mi semana", await pg.locator("[data-estudio=menu]").count() == 1 and await pg.locator("[data-estudio=semana]").count() == 1)
    await pg.click("[data-estudio=menu]"); await pg.wait_for_selector("#sheet [data-gj=promo]"); t = await pg.inner_text("#sheet")
    check("solo trae Comercial y Noticiero, con el formato y la división ya marcados", all(x in t for x in ["Comercial", "Noticiero", "Vertical", "Horizontal", "Toda la liga"]) and await pg.locator("#sheet [aria-checked=true]").count() == 2, t[:300])
    check("no deja escoger voz, estilo ni día, y las tablas no están ahí", await pg.locator("#sheet select, #sheet audio, #sheet input").count() == 0 and not any(x in t.lower() for x in ["voz", "estilo", "tabla", "semana"]), t[:300])
    await pg.click("#sheet [data-gj=formato][data-v=horizontal]"); await pg.wait_for_selector("#sheet [data-gj=formato][data-v=horizontal][aria-checked=true]")
    await pg.click("#sheet [data-gj=division][data-v=intermedia]"); await pg.wait_for_selector("#sheet [data-gj=division][data-v=intermedia][aria-checked=true]"); check("formato y división se cambian en la misma pantalla", await pg.locator("#sheet [data-gj=promo], #sheet [data-gj=noticias]").count() == 2)
    check("la hoja cabe a lo ancho en el celular", await pg.evaluate("document.querySelector('#sheet .sp').scrollWidth - document.querySelector('#sheet .sp').clientWidth") <= 1)
    await pg.click("#sheet .x"); await pg.click("[data-estudio=semana]"); await pg.wait_for_selector("#sheet .vs-i")
    n = await pg.locator("#sheet .vs-i").count(); check("la semana recomienda hasta cinco, con su día y su porqué", 0 < n <= 5 and await pg.locator("#sheet .vs-i time").count() == n, n)
    await pg.click("#sheet [data-hj=ritmo][data-v='8']"); await pg.wait_for_function("document.querySelectorAll('#sheet .vs-i').length > 5"); check("con más ritmo salen más", True)
    i = pg.locator("#sheet .vs-i", has_text="Tabla de").first; await i.locator("[data-hj=una]").click(); await pg.wait_for_selector("#sheet .vs-i.lista", timeout=30000); check("la imagen de la tabla queda lista y guardada", True)
    l = pg.locator("#sheet .vs-i.lista").first; await l.locator("[data-hj=cambiar]").click(); await pg.wait_for_selector("#sheet [data-sc=cuando]"); await pg.evaluate("(() => { const i = document.querySelector('#sheet [data-sc=cuando]'); i.value = new Date(Date.now() - 36e5 - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 16); i.dispatchEvent(new Event('change', { bubbles: true })); })()"); await pg.wait_for_timeout(600)
    await pg.click("#sheet .x"); await pg.reload(); await pg.wait_for_selector("#va [data-va=semana]", timeout=20000); await pg.click("#va [data-va=semana]"); await pg.wait_for_selector("#sheet [name=vstexto]"); check("a su hora el panel avisa y la abre lista para compartir", "Tabla general de" in await pg.input_value("#sheet [name=vstexto]"))
    await pg.click("#sheet [data-hj=hecha]"); await pg.wait_for_selector("#sheet .vs-i.publicada"); check("se anota como publicada", True); check("dice claro que nada se publica solo todavía", "preparado y apagado" in await pg.inner_text("#sheet"))
    ok = summary(pg); await br.close(); await p.stop(); sys.exit(0 if ok else 1)
asyncio.run(main())
