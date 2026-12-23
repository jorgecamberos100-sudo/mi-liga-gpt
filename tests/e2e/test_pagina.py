# Datos y fotos de la página: la liga los cambia en Ajustes y el público los ve; lo vacío no deja hueco.
import asyncio, sys, re
from lib import *
from pngs import png

async def main():
    p, br, pg = await browser()
    async def sesion(rol):
        await pg.evaluate(f"""(() => {{ const d = JSON.parse(localStorage.getItem("demo-db")); d.session = {('"sr-u-' + rol + '"') if rol else 'null'}; localStorage.setItem("demo-db", JSON.stringify(d)); }})()""")
    async def ve(ruta, modo="web"):
        await pg.goto(R + f"?modo={modo}#/w/{ruta}"); await pg.wait_for_selector(".cu .tj, .cu .insc"); await pg.wait_for_timeout(900); return await pg.inner_text("#app")
    await pg.goto(R + "?modo=app#/w/inicio"); await pg.wait_for_selector(".ap-n a"); await pg.wait_for_function("(JSON.parse(localStorage.getItem('demo-db') || '{}').leagues || []).length > 0"); L = await pg.evaluate("JSON.parse(localStorage.getItem('demo-db')).leagues[0].id")
    txt = await ve("info"); check("sin datos no hay huecos ni títulos vacíos", not re.search("habla con la liga|días y horas de juego|en fotos", txt, re.I) and await pg.locator("a[href^='tel:'], a[href*='wa.me']").count() == 0)
    async def ajustes():
        await sesion("liga"); await pg.goto(R + "?modo=app#/w/inicio"); await pg.wait_for_selector(".ap-n a"); await pg.goto(R + f"?modo=app#/liga/{L}/ajustes"); await pg.wait_for_selector("form[data-lf=page]"); await pg.wait_for_timeout(500)
    F = "form[data-lf=page] "
    await ajustes(); await pg.fill(F + "[name=phone]", "llamame"); await pg.click(F + "button[type=submit]"); await toast(pg, "Revisa el teléfono"); check("un teléfono con letras no se guarda y se explica", True); pg.errors[:] = [e for e in pg.errors if "teléfono" not in e]
    await pg.fill(F + "[name=phone]", "664 000 0000"); await pg.check(F + "[name=whatsapp]"); await pg.fill(F + "[name=play]", "Domingos de prueba"); await pg.fill(F + "[name=office]", "Martes de prueba"); await pg.set_input_files(F + "[name=nuevas]", [png((20, 60, 200)), png((230, 120, 20))]); await pg.click(F + "button[type=submit]"); await toast(pg, "ya se ve en la página"); await pg.wait_for_timeout(900)
    check("las fotos quedan en el panel", await pg.locator(F + ".ft img").count() == 2); await pg.fill(F + "[name=text0]", "La final"); await pg.click(F + "button[type=submit]"); await toast(pg, "ya se ve en la página"); await pg.wait_for_timeout(900)
    await sesion(None); txt = await ve("info"); check("el público ve teléfono y horarios", all(x in txt for x in ["664 000 0000", "Domingos de prueba", "Martes de prueba"]))
    check("los botones llaman y abren WhatsApp al número correcto", await pg.locator(".cu a[href='tel:+526640000000']").count() == 1 and await pg.locator(".cu a[href='https://wa.me/526640000000']").count() == 1)
    check("se ven las fotos, con su texto", await pg.locator(".gal img").count() == 2 and "La final" in txt); await pg.click("[data-foto='0']"); await pg.wait_for_selector("#sheet .foto-g"); check("la foto se abre en grande", True); await pg.click("#sheet .x")
    check("sin desbordamiento en el celular", await pg.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth") <= 1)
    await ve("inicio"); check("también salen en la portada", await pg.locator(".gal img").count() == 2); txt = await ve("info", "app"); check("y en la app", "664 000 0000" in txt and await pg.locator(".gal img").count() == 2)
    await ve("inscripciones"); check("para inscribirse se pregunta por WhatsApp", await pg.locator(".insc a[href*='wa.me/526640000000?text=']").count() == 1)
    await ajustes(); await pg.check(F + "[name=fuera1]"); await pg.fill(F + "[name=phone]", ""); await pg.click(F + "button[type=submit]"); await toast(pg, "ya se ve en la página"); await sesion(None); txt = await ve("info"); check("lo que se quita deja de verse", await pg.locator(".gal img").count() == 1 and "664 000" not in txt and await pg.locator("a[href^='tel:']").count() == 0)
    ok = summary(pg); await br.close(); await p.stop(); sys.exit(0 if ok else 1)
asyncio.run(main())
