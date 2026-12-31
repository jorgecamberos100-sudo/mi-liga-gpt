# Compartir en Facebook: la imagen se arma con los datos de la tabla pública y nada se publica solo. El menú del celular y las ventanas van fingidos: aquí no se abre Facebook.
import asyncio, sys
from lib import *

FINGE = """(menu) => { window.__va = null; window.__abre = []; window.__copia = ""; window.__baja = "";
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (t) => { window.__copia = t; } } });
  Object.defineProperty(navigator, "canShare", { configurable: true, value: menu ? (d) => !!(d && d.files && d.files.length) : undefined });
  Object.defineProperty(navigator, "share", { configurable: true, value: async (d) => { window.__va = { claves: Object.keys(d), tipo: d.files[0].type, nombre: d.files[0].name, pesa: d.files[0].size }; } });
  if (!window.__mm) window.__mm = window.matchMedia.bind(window); window.matchMedia = (q) => (/pointer: coarse/.test(q) ? { matches: menu, addEventListener() {}, removeEventListener() {} } : window.__mm(q));
  window.open = (u) => { window.__abre.push(u); return null; };
  HTMLAnchorElement.prototype.click = function () { window.__baja = this.download; }; return 0; }"""

async def main():
    p, br, pg = await browser()
    async def sesion(rol):
        await pg.evaluate(f"""(() => {{ const d = JSON.parse(localStorage.getItem("demo-db")); d.session = {('"sr-u-' + rol + '"') if rol else 'null'}; localStorage.setItem("demo-db", JSON.stringify(d)); }})()""")
    async def finge(menu): await pg.evaluate(f"({FINGE})({'true' if menu else 'false'})")
    await pg.goto(R + "?modo=app#/w/inicio"); await pg.wait_for_selector(".ap-n a"); await pg.wait_for_function("(JSON.parse(localStorage.getItem('demo-db') || '{}').leagues || []).length > 0"); L = await pg.evaluate("JSON.parse(localStorage.getItem('demo-db')).leagues[0].id")
    # --- el público y el jugador no ven el botón
    await sesion(None); await pg.goto(R + "?modo=web#/w/t/primera/liga"); await pg.wait_for_selector("table"); await pg.wait_for_timeout(800)
    check("el público no ve el botón", await pg.locator("[data-estudio]").count() == 0)
    # --- la liga, desde su panel
    await sesion("liga"); await pg.goto(R + "?modo=app#/w/inicio"); await pg.wait_for_selector(".ap-n a")
    tid = await pg.evaluate("(JSON.parse(localStorage.getItem('demo-db')).tourn || []).find((t) => t.status !== 'draft' && !(t.conf || {}).private).id")
    await pg.goto(R + f"?modo=app#/liga/{L}/torneos"); await pg.click(f"[data-la=open][data-id='{tid}']"); await pg.wait_for_selector("[data-la=tab]"); await pg.click("[data-la=tab][data-v=tabla]"); await pg.wait_for_selector("[data-la=contenido]"); await finge(True); await pg.click("[data-la=contenido]"); await pg.click("#sheet [data-gj=tabla]"); await pg.wait_for_selector("#sheet .fbk-v img", timeout=20000)
    med = await pg.evaluate("(async () => { const i = document.querySelector('#sheet .fbk-v img'); await i.decode(); return [i.naturalWidth, i.naturalHeight]; })()"); check("se arma una imagen de buen tamaño", med[0] == 1080 and med[1] >= 1080, med)
    txt = await pg.input_value("#sheet [name=fbtexto]"); fila = await pg.evaluate("""(async () => { const m = await import(new URL("app/reforma/datos.js", document.baseURI).href), a = (await m.torneos()).find((x) => x.api === %r), T = await m.torneo(a.id); return [T.nombre, T.tabla.filas[0].equipo, String(T.tabla.filas[0].pts)]; })()""" % tid)
    check("el texto lleva los mismos datos que la tabla", all(x in txt for x in fila), f"{fila} {txt}")
    check("dice cómo publicar en la página de la liga", "página de la liga" in await pg.inner_text("#sheet") and "Nada se publica" in await pg.inner_text("#sheet"))
    check("la hoja cabe a lo ancho en el celular", await pg.evaluate("document.querySelector('#sheet .sp').scrollWidth - document.querySelector('#sheet .sp').clientWidth") <= 1)
    await pg.fill("#sheet [name=fbtexto]", "Mi texto cambiado"); await pg.click("[data-xj=publicar]"); await pg.wait_for_function("window.__va"); va = await pg.evaluate("window.__va")
    check("en el celular abre el menú de compartir solo con la imagen", va["claves"] == ["files"] and va["tipo"] == "image/jpeg" and va["pesa"] > 40000, va)
    check("y el texto, con el cambio del encargado, queda copiado", await pg.evaluate("window.__copia") == "Mi texto cambiado")
    # --- el celular no abre el menú: la imagen queda guardada
    await pg.evaluate("Object.defineProperty(navigator, 'share', { configurable: true, value: async () => { throw new TypeError('no'); } }); 0"); await pg.click("[data-xj=publicar]"); await toast(pg, "quedó guardada"); check("si el celular no abre el menú, la imagen queda guardada", (await pg.evaluate("window.__baja")).endswith(".jpg"))
    await pg.click("#sheet .x")
    # --- goleo, y sin menú de compartir (computadora)
    await pg.click("[data-la=tab][data-v=goleo]"); await pg.wait_for_selector("[data-la=contenido]"); await finge(False); await pg.click("[data-la=contenido]"); await pg.click("#sheet [data-gj=goleo]"); await pg.wait_for_selector("#sheet .fbk-v img", timeout=20000)
    check("sin menú de compartir, el botón lo dice", "Guardar imagen y abrir Facebook" in await pg.inner_text("#sheet")); await pg.click("[data-xj=publicar]"); await toast(pg, "texto copiado")
    ab = await pg.evaluate("[window.__abre, window.__baja, window.__copia, window.__va]"); check("guarda la imagen, copia el texto y abre el Facebook de la liga", len(ab[0]) == 1 and ab[0][0].startswith("https://www.facebook.com/") and ab[1].startswith("goleo-") and "Goleo de" in ab[2] and ab[3] is None, ab)
    await pg.click("#sheet .x")
    # --- y desde la página pública, ya con su sesión
    await pg.goto(R + "?modo=web#/w/t/primera/goleo"); await pg.wait_for_selector("[data-estudio]"); await finge(True); await pg.click("[data-estudio]"); await pg.click("#sheet [data-gj=goleo]"); await pg.wait_for_selector("#sheet .fbk-v img", timeout=20000); check("también sale en la página pública cuando entró el encargado", True)
    ok = summary(pg); await br.close(); await p.stop(); sys.exit(0 if ok else 1)
asyncio.run(main())
