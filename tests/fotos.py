"""Toma capturas de las pantallas del registro y el historial, en claro y oscuro, celular y computadora.
Uso (con el proyecto en http://localhost:8765, o BASE=<otra>): python3 tests/fotos.py <carpeta> [pantalla ...]"""
import asyncio, sys, os
from playwright.async_api import async_playwright
B = os.environ.get("BASE", "http://localhost:8765/"); OUT = sys.argv[1]; SOLO = sys.argv[2:]; L = "liga-reforma-tijuana"
P = lambda n: f"00000000-0000-4000-8000-{n:012d}"
async def clic(pg, s): await pg.locator(s).first.click(); await pg.wait_for_timeout(500)
async def pick(pg, s): await pg.locator(s).first.scroll_into_view_if_needed(); await clic(pg, s)
async def res(pg):
    await clic(pg, 'button[data-la=open][data-id="sr-muestra"]'); await clic(pg, '[data-la=tab][data-v=calendario]'); await pick(pg, '[data-la=result][data-id="sr-muestra-h11"]')
async def cmp(pg): await pick(pg, "[data-dj=ver]")
async def apr(pg): await pick(pg, "[data-la=approve]")
async def suelto(pg): await pick(pg, "[data-hj=de]")
PANT = { # nombre: (acceso, ruta, pasos, página completa)
  "jugadores": ("liga", f"#/liga/{L}/jugadores", None, True), "comparar": ("liga", f"#/liga/{L}/jugadores", cmp, False), "sueltos": ("liga", f"#/liga/{L}/jugadores", suelto, False),
  "historial": ("liga", f"#/liga/{L}/jugadores/{P(101)}", None, True), "historial-suspendido": ("liga", f"#/liga/{L}/jugadores/{P(106)}", None, True), "historial-cambio": ("liga", f"#/liga/{L}/jugadores/{P(105)}", None, True),
  "resultado": ("liga", f"#/liga/{L}/torneos", res, False), "mi-historial": ("jugador", "#/mi-historial/muestra/principal", None, True), "equipo": ("jugador", "#/muestra/principal/inicio", None, True),
}
try:
    from fotos_mas import MAS; PANT.update(MAS)
except ImportError: pass
MODOS = {"cel-oscura": ("dark", 390, 844, 2, ""), "cel-clara": ("light", 390, 844, 2, ""), "compu-oscura": ("dark", 1366, 820, 1, ""), "compu-clara": ("light", 1366, 820, 1, ""), "app-oscura": ("dark", 390, 844, 2, "app")}
async def una(br, sem, modo, nom):
    async with sem:
        c, w, h, k, app = MODOS[modo]; acc, ruta, pasos, full = PANT[nom]
        cx = await br.new_context(viewport={"width": w, "height": h}, device_scale_factor=k, color_scheme=c, has_touch=w < 500, reduced_motion="reduce"); pg = await cx.new_page(); err = []
        pg.on("pageerror", lambda e: err.append(str(e))); pg.on("console", lambda m: m.type == "error" and "fonts" not in m.text and err.append(m.text)); pg.on("dialog", lambda d: d.accept())
        try:
            await pg.goto(B + ("?modo=app" if app else "")); await pg.wait_for_function("localStorage.getItem('demo-db')"); await pg.evaluate("""(a) => { const d = JSON.parse(localStorage.getItem('demo-db')); d.session = a ? 'sr-u-' + a : null; localStorage.setItem('demo-db', JSON.stringify(d)); }""", acc)
            await pg.goto("about:blank"); await pg.goto(B + ("?modo=app" if app else "") + ruta); await pg.wait_for_selector("#view", timeout=15000); await pg.wait_for_timeout(1200)
            if pasos: await pasos(pg)
            await pg.wait_for_timeout(500); ancho = await pg.evaluate("document.documentElement.scrollWidth - innerWidth")
            if ancho > 0: err.append(f"se sale {ancho}px")
        except Exception as e: err.append("PASO " + str(e)[:300])
        alto = await pg.evaluate("document.documentElement.scrollHeight") if full else h
        await pg.screenshot(path=f"{OUT}/{nom}-{modo}.png", full_page=full, clip={"x": 0, "y": 0, "width": w, "height": min(alto, 5200)}); await cx.close(); print(nom, modo, err or "bien", flush=True)
async def main():
    os.makedirs(OUT, exist_ok=True)
    async with async_playwright() as p:
        br = await p.chromium.launch(args=["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"]); sem = asyncio.Semaphore(5)
        await asyncio.gather(*[una(br, sem, m, n) for n in PANT if not SOLO or n in SOLO for m in MODOS])
asyncio.run(main())
