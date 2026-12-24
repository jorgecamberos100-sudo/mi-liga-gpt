# Una sola foto: el jugador la sube en su perfil y sale en su tarjeta y en su credencial de la liga, lista para imprimir.
# Recorre la versión de muestra con los tres accesos, y al final un equipo nuevo cuyo registro se une a mano.
import asyncio, sys, base64, struct, zlib
from lib import *

def png(rgb, n=40):
    raw = b"".join(b"\0" + bytes(rgb) * n for _ in range(n)); ch = lambda t, d: struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d))
    return {"name": "foto.png", "mimeType": "image/png", "buffer": b"\x89PNG\r\n\x1a\n" + ch(b"IHDR", struct.pack(">IIBBBBB", n, n, 8, 2, 0, 0, 0)) + ch(b"IDAT", zlib.compress(raw)) + ch(b"IEND", b"")}
ROJA, VERDE, GRIS = png((200, 30, 30)), png((30, 160, 60)), png((120, 120, 120))
PRINT = "window.__printed = null; window.print = () => { window.__printed = document.getElementById('print-root').innerHTML; }; 0"

async def main():
    p, br, pg = await browser()
    base = lambda: pg.evaluate("JSON.parse(localStorage.getItem('demo-db'))")
    async def entra(rol, ruta):
        await pg.evaluate(f"""(() => {{ const d = JSON.parse(localStorage.getItem("demo-db")); d.session = "sr-u-{rol}"; localStorage.setItem("demo-db", JSON.stringify(d)); }})()""")
        await pg.goto(R + "?modo=app#/w/inicio"); await pg.wait_for_selector(".ap-n a"); await pg.goto(R + "?modo=app#" + ruta); await pg.wait_for_timeout(1800)
    async def sube(img):
        await pg.click("text=Mi foto y posiciones"); await pg.wait_for_selector("#sheet input[type=file]"); txt = await pg.inner_text("#sheet")
        if img: await pg.set_input_files("#sheet input[type=file]", img)
        return txt
    async def credencial(nombre):
        await pg.evaluate(PRINT); await pg.locator(f".pl:has-text('{nombre}')").locator("button:text-is('Credencial')").click(); await pg.click("#vitrina [data-vt=una]"); await pg.wait_for_function("window.__printed"); await pg.click("#vitrina [data-vt=x]"); return await pg.evaluate("window.__printed")
    foto = lambda d, n="Gabo Muestra": next(x for x in d["lplayers"] if x["name"] == n)

    await pg.goto(R + "?modo=app#/w/inicio"); await pg.wait_for_selector(".ap-n a"); await pg.wait_for_function("(JSON.parse(localStorage.getItem('demo-db') || '{}').rlk || []).length > 0"); L = (await base())["leagues"][0]["id"]
    # La muestra trae retratos de Gabo y Andrés en la liga; esta prueba recorre el camino desde cero, así que empieza sin ellos.
    await pg.evaluate("""(() => { const d = JSON.parse(localStorage.getItem('demo-db')); d.lplayers.filter((x) => ['Gabo Muestra', 'Andrés Muestra'].includes(x.name) && /muestra[.]webp#/.test(x.photo_path || '')).forEach((x) => { x.photo_path = null; x.photo_src = 'league'; }); localStorage.setItem('demo-db', JSON.stringify(d)); })()""")
    check("el torneo de muestra no sale en la página pública", "muestra" not in (await pg.inner_text("#app")).lower())
    # --- jugador
    await entra("jugador", "/muestra/principal/inicio"); txt = await sube(ROJA)
    check("el aviso dice que la verán su equipo y la liga", "tu equipo" in txt and "administración de la liga" in txt and "credencial" in txt, txt[:300])
    await pg.click("#sheet button[type=submit]"); await toast(pg, "en tu credencial")
    await pg.goto(R + "?modo=app#/muestra/principal/plantel"); await pg.wait_for_timeout(1500); src = await pg.locator("img.fc-ph[src^='data:image']").first.get_attribute("src")
    check("la foto sale en su tarjeta", (src or "").startswith("data:image/jpeg"))
    # --- liga
    await entra("liga", f"/liga/{L}/jugadores"); await pg.wait_for_selector(".pl:has-text('Gabo Muestra')")
    check("la liga la ve en el padrón y sabe de quién vino", await pg.locator(".pl:has-text('Gabo Muestra') .pl-ph img").count() == 1 and "Foto del jugador" in await pg.inner_text(".pl:has-text('Gabo Muestra')"))
    html = await credencial("Gabo Muestra"); check("la credencial lista para imprimir lleva exactamente esa foto", src in html and "Sin foto" not in html)
    check("la de quien no ha subido foto sigue diciendo que falta", "Sin foto" in await credencial("Andrés Muestra"))
    # --- el jugador la cambia: la liga decide
    await entra("jugador", "/muestra/principal/inicio"); await sube(VERDE); await pg.click("#sheet button[type=submit]"); await toast(pg, "La liga revisará")
    await entra("liga", f"/liga/{L}/jugadores"); await pg.wait_for_selector("text=Fotos nuevas de jugadores")
    check("mientras decide, la credencial conserva la anterior", src in await credencial("Gabo Muestra")); check("ve las dos fotos juntas", await pg.locator(".ph2 .pl-ph img").count() == 2)
    await pg.click("button:text-is('Usar la nueva')"); await toast(pg, "Foto cambiada"); await pg.wait_for_timeout(900); html = await credencial("Gabo Muestra")
    check("al aceptarla, la credencial la usa", src not in html and "data:image/jpeg" in html and await pg.locator(".ph2").count() == 0)
    # --- la liga sigue pudiendo tomar la foto en oficina
    await pg.locator(".pl:has-text('Gabo Muestra')").locator("button:text-is('Editar')").click(); await pg.wait_for_selector("#sheet input[name=photo]"); await pg.set_input_files("#sheet input[name=photo]", GRIS); await pg.click("#sheet button[type=submit]"); await toast(pg, "Guardado"); await pg.wait_for_timeout(900)
    x = foto(await base()); check("la foto tomada en oficina queda en la credencial", x["photo_src"] == "league" and x["photo_new"] is None and x["photo_path"].split("#")[1] in await credencial("Gabo Muestra"))
    # --- un jugador que se une a mano: la foto que ya tenía en su equipo se va a la credencial
    await pg.evaluate("""(() => { const d = JSON.parse(localStorage.getItem("demo-db")); d.rlk = d.rlk.filter((x) => x.member_player !== "p1"); localStorage.setItem("demo-db", JSON.stringify(d)); })()""")
    await entra("admin", "/muestra/principal/inicio"); txt = await sube(ROJA); check("sin unir, el aviso explica qué pasa si lo une", "Si unes tu registro" in txt and "Nombre completo" in txt, txt[:300])
    await pg.click("#sheet button[type=submit]"); await pg.wait_for_timeout(1500); check("sin unirse, la foto se queda solo en el equipo", foto(await base(), "Andrés Muestra")["photo_path"] is None)
    await sube(None); await pg.fill("#sheet input[name=ln0]", "Andres Muestra"); await pg.fill("#sheet input[name=lb0]", "1990-01-01"); await pg.click("#sheet button[type=submit]"); await pg.wait_for_selector("#sheet .msg:has-text('No encontramos ese registro')")
    check("con una fecha que no es la suya, se le explica", True); pg.errors[:] = [e for e in pg.errors if "roster" not in e]
    await pg.fill("#sheet input[name=lb0]", "1994-04-12"); await pg.click("#sheet button[type=submit]"); await toast(pg, "en tu credencial")
    x = foto(await base(), "Andrés Muestra"); check("unido con su nombre y fecha, su foto ya está en la credencial sin subirla otra vez", x["photo_src"] == "player" and (x["photo_path"] or "").startswith(L + "/"))
    check("sin desbordamiento horizontal en móvil", await pg.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth") <= 1)
    ok = summary(pg); await br.close(); await p.stop(); sys.exit(0 if ok else 1)
asyncio.run(main())
