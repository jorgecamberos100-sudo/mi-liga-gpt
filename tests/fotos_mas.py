"""Más pantallas para fotos.py: identidad, cancha, quién jugó y respaldo."""
L = "liga-reforma-tijuana"; P = lambda n: f"00000000-0000-4000-8000-{n:012d}"; V = lambda n: "#/v/muestra" + str(n).zfill(13)
async def clic(pg, s): await pg.locator(s).first.scroll_into_view_if_needed(); await pg.locator(s).first.click(); await pg.wait_for_timeout(600)
async def baja(pg, s): await pg.locator(s).first.evaluate("n => n.scrollIntoView({block:'start'})")
async def jug(pg):
    await clic(pg, 'button[data-la=open][data-id="sr-muestra"]'); await clic(pg, '[data-la=tab][data-v=calendario]'); await clic(pg, '[data-la=result][data-id="sr-muestra-h11"]'); await baja(pg, ".jgs")
async def idr(pg): await clic(pg, '[data-idr=abre]')
async def cod(pg): await clic(pg, '[data-cz=ver]')
async def cam(pg): await clic(pg, '.pl[data-n="dani cisneros"] [data-la=edit]'); await clic(pg, ".cam-p button"); await pg.wait_for_timeout(900)
async def cam2(pg): await cam(pg); await clic(pg, '[data-cam=si]'); await clic(pg, '[data-cam=usa]')
async def resp(pg): await baja(pg, "#aj-respaldo")
MAS = {
  "quien-jugo": ("liga", f"#/liga/{L}/torneos", jug, False), "identificacion": ("liga", f"#/liga/{L}/jugadores/{P(103)}", idr, False), "codigo": ("liga", f"#/liga/{L}/jugadores/{P(101)}", cod, False),
  "camara": ("liga", f"#/liga/{L}/jugadores", cam, False), "camara-lista": ("liga", f"#/liga/{L}/jugadores", cam2, False), "respaldo": ("liga", f"#/liga/{L}/ajustes", resp, False),
  "cancha-si": ("liga", V(101), None, True), "cancha-no": ("liga", V(106), None, True), "cancha-revisa": ("liga", V(111), None, True), "cancha-sin-cuenta": (None, V(101), None, True), "cancha-mala": ("liga", "#/v/noexiste", None, True),
}
