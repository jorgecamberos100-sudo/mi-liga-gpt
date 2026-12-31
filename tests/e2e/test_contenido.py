# «Generar contenido» y «Mi semana»: un solo botón, la división escogida cambia los datos, y la semana se arma, se guarda y avisa a su hora. No crea videos (eso lo revisa tests/revision).
import asyncio, sys
from lib import *
async def main():
    p, br, pg = await browser()
    await pg.goto(R + "?modo=web#/w/entrar"); await pg.wait_for_selector("[data-rol=liga]"); await pg.click("[data-rol=liga]"); await pg.wait_for_selector("[data-estudio]")
    check("en el panel hay un solo botón para crear contenido", await pg.locator("[data-estudio]").count() == 1 and await pg.locator("[data-fbk],[data-video]").count() == 0)
    await pg.click("[data-estudio]"); await pg.wait_for_selector("#sheet [data-gj=semana]"); t = await pg.inner_text("#sheet")
    check("trae formato, división, comercial, noticiero, tablas y semana", all(x.lower() in t.lower() for x in ["Vertical", "Horizontal", "Toda la liga", "Generar comercial", "Generar noticiero", "Tabla general", "Programar mi semana"]), t[:300])
    v = await pg.locator("#sheet [data-gc=estilo] option").count(); await pg.click("#sheet [data-gj=formato][data-v=horizontal]"); await pg.wait_for_selector("#sheet [data-gj=formato][data-v=horizontal][aria-checked=true]"); h = await pg.locator("#sheet [data-gc=estilo] option").count(); check("en horizontal solo ofrece los estilos que caben", 1 < h < v, [v, h])
    await pg.click("#sheet [data-gj=division][data-v=intermedia]"); await pg.wait_for_selector("#sheet [data-gj=division][data-v=intermedia][aria-checked=true]"); check("al escoger una división, todo habla de ella", (await pg.inner_text("#sheet")).count("Intermedia") >= 4)
    check("la hoja cabe a lo ancho en el celular", await pg.evaluate("document.querySelector('#sheet .sp').scrollWidth - document.querySelector('#sheet .sp').clientWidth") <= 1)
    m = await pg.evaluate("Promise.all([...document.querySelectorAll('#sheet audio')].map(async (a) => { const r = await fetch(a.src); return r.ok && +(await r.blob()).size > 100000; }))"); check("se pueden oír las tres muestras de voz", m == [True, True, True], m)
    await pg.click("#sheet .vr-voces summary"); await pg.check("#sheet [name=gvoz][value=a]"); check("la voz escogida se queda guardada", await pg.evaluate("localStorage.getItem('estudio-voz')") == "a")
    await pg.click("#sheet [data-gj=semana]"); await pg.wait_for_selector("#sheet .vs-i"); n = await pg.locator("#sheet .vs-i").count(); check("la semana recomienda hasta cinco, con su día y su porqué", 0 < n <= 5 and await pg.locator("#sheet .vs-i time").count() == n, n)
    await pg.click("#sheet [data-hj=ritmo][data-v='8']"); await pg.wait_for_function("document.querySelectorAll('#sheet .vs-i').length > 5"); check("con más ritmo salen más", True)
    i = pg.locator("#sheet .vs-i", has_text="Tabla de").first; await i.locator("[data-hj=una]").click(); await pg.wait_for_selector("#sheet .vs-i.lista", timeout=30000); check("la imagen de la tabla queda lista y guardada", True)
    l = pg.locator("#sheet .vs-i.lista").first; await l.locator("[data-hj=cambiar]").click(); await pg.wait_for_selector("#sheet [data-sc=cuando]"); await pg.evaluate("(() => { const i = document.querySelector('#sheet [data-sc=cuando]'); i.value = new Date(Date.now() - 36e5 - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 16); i.dispatchEvent(new Event('change', { bubbles: true })); })()"); await pg.wait_for_timeout(600)
    await pg.click("#sheet .x"); await pg.reload(); await pg.wait_for_selector("#va [data-va=semana]", timeout=20000); await pg.click("#va [data-va=semana]"); await pg.wait_for_selector("#sheet [name=vstexto]"); check("a su hora el panel avisa y la abre lista para compartir", "Tabla general de" in await pg.input_value("#sheet [name=vstexto]"))
    await pg.click("#sheet [data-hj=hecha]"); await pg.wait_for_selector("#sheet .vs-i.publicada"); check("se anota como publicada", True); check("dice claro que nada se publica solo todavía", "preparado y apagado" in await pg.inner_text("#sheet"))
    ok = summary(pg); await br.close(); await p.stop(); sys.exit(0 if ok else 1)
asyncio.run(main())
