# Lector de actas con servicio externo, con la dirección y las respuestas fingidas: viene apagado y así debe seguir en app/config.js.
import asyncio, sys
from lib import *
from pngs import png

async def main():
    p, br, pg = await browser()
    async def pon(resp, estado=200):
        await pg.evaluate(f"""(async () => {{ (await import(new URL("app/config.js", document.baseURI).href)).OCR.server = "https://lector.invalid/x"; if (!window.__f) window.__f = window.fetch.bind(window);
          window.fetch = async (u, o) => {{ if (!String(u).startsWith("https://lector.invalid")) return window.__f(u, o); window.__pide = o.body; return new Response(JSON.stringify({resp}), {{ status: {estado} }}); }}; return 0; }})()""")
    async def ir(r): await pg.evaluate(f"(() => {{ location.hash = {r!r}; }})()"); await pg.wait_for_timeout(900)
    await pg.goto(R + "?modo=app#/w/inicio"); await pg.wait_for_selector(".ap-n a"); await pg.wait_for_function("(JSON.parse(localStorage.getItem('demo-db') || '{}').tourn || []).length > 0")
    L = await pg.evaluate("JSON.parse(localStorage.getItem('demo-db')).leagues[0].id"); await pg.evaluate("""(() => { const d = JSON.parse(localStorage.getItem("demo-db")); d.session = "sr-u-liga"; localStorage.setItem("demo-db", JSON.stringify(d)); })()""")
    await pg.goto(R + f"?modo=app#/liga/{L}/ajustes"); await pg.wait_for_selector("form[data-lf=privacy]"); check("apagado: ni se menciona en Ajustes", await pg.locator("[name=reader]").count() == 0)
    await pon('{ text: "Marcador: 2 - 1\\nGol: Pepe Prueba (LOCAL)" }'); tid = await pg.evaluate("(JSON.parse(localStorage.getItem('demo-db')).lmatches || []).find((m) => m.status !== 'played' && JSON.parse(localStorage.getItem('demo-db')).tourn.find((t) => t.id === m.tournament_id && t.status === 'published')).tournament_id")
    async def acta():
        await ir(f"#/liga/{L}/inicio"); await ir(f"#/liga/{L}/torneos")
        if await pg.locator("[data-la=back]").count(): await pg.click("[data-la=back]"); await pg.wait_for_timeout(500)
        await pg.click(f"[data-la=open][data-id='{tid}']"); await pg.wait_for_selector("[data-la=tab]"); await pg.click("[data-la=tab][data-v=calendario]"); await pg.wait_for_selector("[data-la=acta]"); await pg.locator("[data-la=acta]").first.click(); await pg.wait_for_selector("#sheet input[type=file]")
    await acta(); await pg.set_input_files("#sheet input[name=photo]", png((240, 240, 240))); await pg.click("#sheet button:text-is('Subir foto')"); await pg.wait_for_selector("#sheet img.acta-img")
    check("puesto pero sin aceptar en el aviso: no se ofrece y dice dónde", await pg.locator("#sheet button:text-is('Leer con el servicio')").count() == 0 and "Privacidad" in await pg.inner_text("#eng-note")); await pg.click("#sheet .x")
    await ir(f"#/liga/{L}/ajustes"); await pg.wait_for_selector("[name=reader]"); await pg.fill("form[data-lf=privacy] textarea[name=notice]", "Aviso de prueba de la liga. Usamos los datos solo para organizar el torneo y publicar resultados de cada jornada.")
    await pg.fill("form[data-lf=privacy] input[name=contact]", "prueba@liga.invalid"); await pg.check("[name=reader]"); await pg.click("form[data-lf=privacy] button[type=submit]"); await toast(pg, "Aviso guardado"); await pg.wait_for_timeout(700)
    av = await pg.input_value("form[data-lf=privacy] textarea[name=notice]"); check("al aceptarlo, el aviso lo dice y conserva lo que ya tenía", all(x in av for x in ["Aviso de prueba de la liga", "servicio externo", "una persona de la liga lo revisa"]))
    await acta(); await pg.locator("#sheet button:text-is('Revisar')").first.click(); await pg.wait_for_selector("#sheet button:text-is('Leer con el servicio')")
    await pon('{ error: "lleno" }', 503); await pg.click("#sheet button:text-is('Leer con el servicio')"); await toast(pg, "No se pudo leer"); t = await pg.inner_text("#eng-note")
    check("saturado: lo explica y deja el celular y la captura a mano", "lleno" in t and "a mano" in t and await pg.locator("#sheet button:text-is('Leer con el celular (OCR)')").count() == 1 and await pg.locator("#sheet input[name=hg]").count() == 1, t)
    await pon('{ text: "Marcador: 2 - 1\\nGol: Pepe Prueba" }'); await pg.click("#sheet button:text-is('Leer con el servicio')"); await pg.wait_for_selector("#sheet .ev [name=visto]")
    check("manda solo qué acta es, no la foto", "acta" in await pg.evaluate("window.__pide") and len(await pg.evaluate("window.__pide")) < 80)
    check("lo leído queda como borrador, con casilla en cada dato", await pg.input_value("#sheet input[name=hg]") == "2" and await pg.locator("#sheet [name=visto]").count() == 2)
    await pg.click("#sheet [data-kj=confirm]"); await toast(pg, "marca el marcador y el renglón"); check("sin revisarlo no se registra", await pg.evaluate("JSON.parse(localStorage.getItem('demo-db')).actas.filter((a) => a.status === 'confirmed').length") == 0)
    ok = summary(pg); await br.close(); await p.stop(); sys.exit(0 if ok else 1)
asyncio.run(main())
