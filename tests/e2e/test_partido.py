"""Antes y después del partido: semáforo, resultado confirmado por los equipos y equipo que no se presenta. Todo con la liga de muestra."""
import asyncio, json, re, sys, os
sys.path.insert(0, os.path.dirname(__file__))
from playwright.async_api import async_playwright
from lib import R, IGNORE
L = "liga-reforma-tijuana"; T = "sr-muestra"; EQ = "#/muestra/principal/"
ok = bad = 0
def check(n, c, i=""):
    global ok, bad
    if c: ok += 1; print("  ok  ", n)
    else: bad += 1; print("  FALLA", n, "->", str(i)[:400])
async def main():
    p = await async_playwright().start(); br = await p.chromium.launch(); pg = await br.new_page(viewport={"width": 390, "height": 844}, reduced_motion="reduce"); pg.set_default_timeout(8000); err = []
    pg.on("pageerror", lambda e: err.append(str(e))); pg.on("console", lambda m: m.type == "error" and not any(i in m.text for i in IGNORE) and err.append(m.text)); pg.on("dialog", lambda d: d.accept())
    db = lambda js: pg.evaluate("(f) => { const d = JSON.parse(localStorage.getItem('demo-db')); const r = eval(f)(d); localStorage.setItem('demo-db', JSON.stringify(d)); return r === undefined ? null : r; }", js)
    api = lambda js: pg.evaluate("async (f) => { const { api } = await import(new URL('app/cloud.js', location.href).href); try { return await eval(f)(api); } catch (e) { return 'ERROR ' + e.message; } }", js)
    async def ve(ruta, espera="#view .cl-card"): await pg.goto("about:blank"); await pg.goto(R + ruta); await pg.wait_for_selector(espera); await pg.wait_for_timeout(450)
    async def soy(q): await db(f"(d) => {{ d.session = {json.dumps(q)}; }}")
    async def txt(s="#view"): return re.sub(r"\s+", " ", await pg.inner_text(s))
    async def cierra(): await pg.wait_for_function("document.getElementById('sheet').hidden"); await pg.wait_for_timeout(400)
    async def torneo(tid, tab): await ve(f"#/liga/{L}/torneos"); await pg.click(f'button[data-la=open][data-id="{tid}"]'); await pg.wait_for_timeout(350); await pg.click(f"[data-la=tab][data-v={tab}]"); await pg.wait_for_timeout(350)
    async def cal(): await torneo(T, "calendario")
    fila = lambda q: pg.locator("#view .cl-row", has_text=q)
    await pg.goto(R); await pg.wait_for_function("(JSON.parse(localStorage.getItem('demo-db')) || {}).semilla")

    print("Semáforo"); IK = await db("(d) => d.lplayers.find((p) => p.name === 'Iker Muestra').id"); await soy("sr-u-liga"); await api(f"(a) => a.saveSanction('{L}', {{ team: '{T}-eq', player: 'Iker Muestra', player_id: '{IK}', kind: 'suspension', reason: 'Motivo interno', matches: 2 }})")
    await soy("sr-u-admin"); await ve(EQ + "inicio", ".sm-r"); s = await txt(".sm-c"); check("en inicio: cuántos pueden, cuántos no y cuántos por revisar", all(x in s for x in ("pueden jugar", "no puede", "por revisar")), s)
    await pg.click("[data-semaforo]"); await pg.wait_for_selector("#sheet .sm-l"); s = await txt("#sheet"); check("el suspendido sale primero, con su motivo en palabras", "Iker Muestra" in await txt("#sheet .sm-l li.no") and "Suspendido 2 partidos" in s and "No puede jugar" in s, s); check("sin el motivo interno ni gente del rival", "Motivo interno" not in s and "Visita" not in s.split("Ver")[0].split("jugar?")[-1][60:], s)
    check("sin foto: por revisar, con texto y no solo color", "Revísalo antes" in s and "no tiene su foto" in s); await pg.click("#sheet .x"); tk = await db("(d) => d.lregs.filter((r) => r.team_id === 'sr-muestra-eq' && r.status === 'active' && r.token).map((r) => [r.token, d.lplayers.find((p) => p.id === r.player_id).name])")
    r = {x["name"]: x["can"] for x in (await api("(a) => a.teamReady('muestra', 'principal')"))[0]["players"]}; await soy("sr-u-liga"); c = [((await api(f"(a) => a.checkCard('{k}')"))["can"], r[n]) for k, n in tk[:6]]; check("la credencial dice lo mismo", len(c) and all(a == b for a, b in c), c)
    await cal(); await pg.click("[data-la=listos]"); await pg.wait_for_selector("#sheet .sm-e"); check("la liga ve a los dos equipos y elige el partido", await pg.locator("#sheet .sm-e").count() == 2 and "Iker Muestra" in await txt("#sheet"), await txt("#sheet")); await pg.click("#sheet .x")
    await soy("sr-u-jugador"); await ve(EQ + "inicio", ".ofi"); check("un jugador no ve la lista de sus compañeros", await pg.locator(".sm-c").count() == 0 and "ERROR" in str(await api("(a) => a.teamReady('muestra', 'principal')")))

    print("Resultado confirmado"); await soy("sr-u-admin"); await ve(EQ + "inicio", ".cf"); s = await txt(".ofi > .cf"); check("en inicio pregunta por el último marcador", "¿Está bien?" in s and "contra" in s, s)
    await ve(EQ + "partidos", ".con-cf"); n = await pg.locator(".con-cf [data-cf=si]").count(); await pg.locator(".con-cf [data-cf=si]").first.click(); await pg.wait_for_selector(".cf-ok"); check("se confirma con un toque", await pg.locator(".cf-ok").count() == 1 and await pg.locator(".con-cf [data-cf=si]").count() == n - 1)
    await pg.locator(".con-cf [data-cf=ver]").first.click(); await pg.wait_for_selector("#sheet [data-cf=no]"); check("uno de hace semanas se revisa sin estorbar", "¿Está bien" in await txt("#sheet")); await pg.click("#sheet [data-cf=no]"); await pg.wait_for_selector("#sheet form[data-cform=no]"); await pg.locator("#sheet .opt", has_text="Otro motivo").locator("input").check(); await pg.click("#sheet form[data-cform=no] button[type=submit]"); await pg.wait_for_selector("#sheet .msg:not([hidden])"); check("«otro» pide contar qué pasó", "qué pasó" in await txt("#sheet .msg"), await txt("#sheet .msg"))
    await pg.fill("#sheet [name=detail]", "Quedó uno a uno, lo vio el árbitro"); await pg.click("#sheet form[data-cform=no] button[type=submit]"); await cierra(); await pg.wait_for_selector(".cf-p.open"); check("la protesta queda a la vista del equipo", "La liga todavía no la revisa" in await txt(".cf-p") and "Quedó uno a uno" in await txt(".cf-p"))
    await soy("sr-u-liga"); await ve(f"#/liga/{L}/inicio", ".cf-a"); check("el encargado recibe el aviso", "protesta por revisar" in await txt(".cf-a")); await cal(); s = await txt(); check("y lo ve en su partido", "En protesta" in s and "Confirmó un equipo" in s, s); antes = await db(f"(d) => d.lmatches.filter((m) => m.tournament_id === '{T}').map((m) => [m.home_goals, m.away_goals])")
    await ve(f"#/liga/{L}/sanciones"); await pg.locator(".cl-row", has_text="La mandó el equipo").locator("[data-la=resolve]").click(); await pg.select_option("#sheet [name=status]", "rejected"); await pg.fill("#sheet [name=res]", "El acta firmada dice otra cosa"); await pg.click("#sheet form[data-sform=resolve] button[type=submit]"); await cierra()
    check("resolver no mueve ningún marcador", antes == await db(f"(d) => d.lmatches.filter((m) => m.tournament_id === '{T}').map((m) => [m.home_goals, m.away_goals])")); await soy("sr-u-admin"); await ve(EQ + "partidos", ".cf-p"); check("el equipo lee la resolución", "El acta firmada dice otra cosa" in await txt(".cf-p.rejected") and await pg.locator(".cf-p.rejected + p + .cf-b [data-cf=no]").count() == 0, await txt(".cf-p"))

    print("Equipo que no se presenta"); await soy("sr-u-liga"); tabla0 = (await api(f"(a) => a.publicTournament('{L}', '{T}')")); await cal(); m = await db(f"(d) => d.lmatches.find((m) => m.tournament_id === '{T}' && m.status === 'scheduled' && m.away_id === '{T}-eq' || m.tournament_id === '{T}' && m.status === 'scheduled').id")
    H = await db(f"(d) => d.lmatches.find((m) => m.id === '{m}').home_id"); await pg.click(f'[data-la=result][data-id="{m}"]'); await pg.select_option("#sheet [name=ausente]", H); check("sin regla: no inventa el marcador y lo pide", await pg.input_value("#sheet [name=hg]") == "" and await pg.input_value("#sheet [name=ag]") == "" and "todavía no dicen" in await txt("#sheet"))
    check("se esconden goles y quién jugó", not await pg.is_visible("#sheet [data-tj=evadd]")); await pg.click("#sheet .x"); await pg.click("[data-la=tab][data-v=reglas]"); await pg.wait_for_timeout(300); await pg.click("[data-la=conf]"); await pg.fill("#sheet [name=noshow_goals]", "2"); await pg.click("#sheet form[data-qform=conf] button[type=submit]"); await cierra(); check("la regla queda en palabras", "Pierde 2 - 0" in await txt(), await txt())
    await pg.click("[data-la=tab][data-v=calendario]"); await pg.wait_for_timeout(300); await pg.click(f'[data-la=result][data-id="{m}"]'); await pg.select_option("#sheet [name=ausente]", H); check("con la regla, el marcador sale solo", await pg.input_value("#sheet [name=hg]") == "0" and await pg.input_value("#sheet [name=ag]") == "2")
    await pg.click("#sheet form[data-tform=result] button[type=submit]"); await cierra(); check("se marca en el calendario", "No llegó" in await txt(), await txt()); r = await api(f"(a) => a.publicTournament('{L}', '{T}')"); x = [y for y in r["matches"] if y["id"] == m][0]; check("cuenta como jugado, sin goleadores", x["status"] == "played" and x["away_goals"] == 2 and not [e for e in r["events"] if e["match_id"] == m] and r["absent"] == {m: H})
    await soy("sr-u-admin"); await ve(EQ + "partidos", ".ns-t"); check("el equipo lo ve en su calendario", "no se presentó" in await txt(".ns-t")); await soy("sr-u-liga")
    x = await db("(d) => { const m = d.lmatches.filter((m) => m.tournament_id === 'sr-primera' && m.status === 'played').sort((a, b) => String(b.starts_at).localeCompare(String(a.starts_at)))[0]; return [m.id, m.home_id]; }"); r = await api(f"(a) => a.recordNoShow('{L}', '{x[0]}', '{x[1]}', 0, 2, '')"); check("se puede corregir uno ya jugado", not r, r); await ve("#/w/t/primera/resultados", ".pt"); check("y en la página se dice quién", "No se presentó" in await pg.inner_text("body"))
    await cal(); await pg.click(f'[data-la=result][data-id="{m}"]'); await pg.click("#sheet [data-tj=clear]"); await cierra(); check("borrar el resultado lo deshace", await db(f"(d) => {{ const x = d.lmatches.find((m) => m.id === '{m}'); return x.absent_id === null && x.status === 'scheduled'; }}") and "No llegó" not in await txt())

    print("Cabe en el celular"); await soy("sr-u-admin")
    for r, e in ((EQ + "inicio", ".sm-r"), (EQ + "partidos", ".con-cf")): await ve(r, e); check(f"sin desbordarse: {r}", await pg.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"))
    err = [e for e in err if not any(x in e for x in ("qué pasó", "Sin permiso", "permiso"))]
    check("sin errores en la consola", not err, err[:3]); print(f"\n{ok} pruebas pasaron, {bad} fallaron"); return bad
sys.exit(1 if asyncio.run(main()) else 0)
