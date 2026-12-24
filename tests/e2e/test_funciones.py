"""Las cinco funciones recorridas como las usa la gente: sancionados, reglamento, liguilla, panel del equipo e inscripción. Todo con la liga de muestra."""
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
    await pg.goto(R); await pg.wait_for_function("(JSON.parse(localStorage.getItem('demo-db')) || {}).semilla")

    await ve("#/w/inicio", ".pie"); check("sin nada puesto no hay sección de reglamento", await pg.locator('a[href="#/w/reglamento"]').count() == 0)
    print("Reglas de la liga"); await soy("sr-u-liga"); P1 = "sr-primera"; await torneo(P1, "reglas")
    check("de entrada no hay ninguna regla puesta", "Todavía no hay reglas puestas" in await txt()); await pg.click("[data-la=conf]")
    await pg.fill("#sheet [name=yellow_every]", "2"); await pg.click("#sheet form[data-qform=conf] button[type=submit]"); await pg.wait_for_selector("#sheet .msg:not([hidden])"); check("amarillas a medias: explica qué falta", "amarillas" in (await txt("#sheet .msg")).lower(), await txt("#sheet .msg"))
    await pg.fill("#sheet [name=yellow_games]", "1"); await pg.fill("#sheet [name=red_games]", "2"); await pg.select_option("#sheet [name=ko_teams]", "4"); await pg.select_option("#sheet [name=ko_legs]", "2"); await pg.select_option("#sheet [name=ko_final_legs]", "1"); await pg.click("#sheet form[data-qform=conf] button[type=submit]"); await cierra()
    check("quedan en palabras claras", "Cada 2 amarillas, 1 partido de suspensión." in await txt() and "Pasan 4 equipos, a ida y vuelta; la final, a un partido." in await txt(), await txt())

    print("Sancionados"); eq = await db(f"(d) => d.ttems.filter((x) => x.tournament_id === '{P1}').slice(0, 2).map((x) => [x.id, x.name])"); (A, AN), (B, BN) = eq
    m = await api(f"(a) => a.leagueSaveMatch('{L}', {{ tournament: '{P1}', home: '{A}', away: '{B}', round: 'Jornada 20', starts_at: '2026-12-21T18:00:00Z' }})"); m2 = await api(f"(a) => a.leagueSaveMatch('{L}', {{ tournament: '{P1}', home: '{B}', away: '{A}', round: 'Jornada 21', starts_at: '2026-12-22T18:00:00Z' }})")
    await torneo(P1, "calendario"); await pg.click(f'[data-la=result][data-id="{m}"]'); await pg.fill("#sheet [name=hg]", "1"); await pg.fill("#sheet [name=ag]", "0"); await pg.click("[data-tj=evadd]"); await pg.fill("#evs .ev:last-child [name=ev_player]", "Rojo de Prueba"); await pg.select_option("#evs .ev:last-child [name=ev_kind]", "red"); await pg.click("#sheet form[data-tform=result] button[type=submit]"); await cierra()
    await ve(f"#/liga/{L}/sanciones"); check("la roja suspendió sola", "Rojo de Prueba" in await txt() and "Por tarjetas" in await txt(), await txt())
    await ve("#/w/t/primera/sancionados", ".snc"); s = await txt(".snc"); check("la página dice quién, de qué equipo y cuánto falta", "Rojo de Prueba" in s and AN in s and re.search(r"2\s*partidos", s), s); check("sin el motivo", "Jornada 20" not in await txt("#cu"))
    await api(f"(a) => a.recordResult('{L}', '{m2}', 0, 0, [], '')"); await ve("#/w/t/primera/sancionados", ".snc"); check("jugó su equipo: ya nada más le falta uno", re.search(r"1\s*partido\b", await txt(".snc")), await txt(".snc"))

    print("Reglamento y documentos"); await ve(f"#/liga/{L}/ajustes")
    await pg.fill("form[data-lf=rulebook] textarea", "CAPÍTULO DE PRUEBA\nArtículo 1. Regla de prueba\nTexto de prueba <b>uno</b>.\n- Punto de prueba"); await pg.click("form[data-lf=rulebook] button[type=submit]"); await pg.wait_for_timeout(700)
    pdf = {"name": "reglamento_prueba.pdf", "mimeType": "application/pdf", "buffer": b"%PDF-1.4 prueba"}; await pg.set_input_files("form[data-lf=docnew] [name=file]", pdf); await pg.click("form[data-lf=docnew] button[type=submit]"); await pg.wait_for_timeout(900); check("el archivo queda en la lista", "reglamento prueba" in await txt("#aj-reglamento"), await txt("#aj-reglamento"))
    await pg.set_input_files("form[data-lf=docnew] [name=file]", {"name": "malo.pdf", "mimeType": "application/pdf", "buffer": b"<html>no"}); await pg.click("form[data-lf=docnew] button[type=submit]"); await pg.wait_for_timeout(700); check("uno que no es de verdad PDF no entra", await db("(d) => d.ldocs.length") == 1)
    await soy(None); await ve("#/w/reglamento", ".dcs"); t = await pg.inner_text(".cu"); check("la página enseña el documento, el texto por partes y las reglas del torneo", all(x in t for x in ("reglamento prueba", "Regla de prueba", "Cada 2 amarillas")), t); check("nada de código se cuela", await pg.locator(".rl-t b").count() == 0 and "<b>uno</b>" in await pg.evaluate("document.querySelector('.cu').textContent"))
    h = await pg.get_attribute(".dcs a", "href"); check("el documento se puede abrir", await pg.evaluate("async (h) => (await (await fetch(h)).text()).slice(0, 4)", h) == "%PDF"); check("aparece en el menú y en el torneo", await pg.locator('.cj a[href="#/w/reglamento"]').count() == 1 and await pg.locator('.cj a[href="#/w/t/primera/reglamento"]').count() == 1)

    print("Liguilla"); await soy("sr-u-liga"); N = await api(f"(a) => a.createTournament('{L}', {{ name: 'Torneo de prueba', modality: 11, pts_win: 3, pts_draw: 1, pts_loss: 0, tiebreakers: ['dg'], format: 'league' }})"); ids = [await api(f"(a) => a.addTournamentTeam('{L}', '{N}', {{ name: '{n}' }})") for n in ("Uno", "Dos", "Tres", "Cuatro", "Cinco")]
    for i, (h, a, hg, ag) in enumerate([(0, 4, 5, 0), (1, 4, 4, 0), (2, 4, 3, 0), (3, 4, 2, 0)]): await api(f"(a) => a.leagueSaveMatch('{L}', {{ tournament: '{N}', home: '{ids[h]}', away: '{ids[a]}', round: 'Jornada {i+1}', starts_at: '2026-11-0{i+1}T18:00:00Z' }}).then((m) => a.recordResult('{L}', m, {hg}, {ag}, [], ''))")
    await api(f"(a) => a.setTournamentStatus('{L}', '{N}', 'published')"); await api(f"(a) => a.setTournamentRules('{L}', '{N}', {{ ko_teams: 4, ko_legs: 2, ko_final_legs: 1 }})")
    await torneo(N, "calendario"); await pg.click("[data-la=liguilla]"); await pg.wait_for_timeout(300); check("propone los cruces según la tabla", await pg.locator(".kc").count() == 2 and [await pg.input_value(f"#sheet [name={k}]") for k in ("xm0", "xp0", "xm1", "xp1")] == [ids[0], ids[3], ids[1], ids[2]])
    await pg.select_option("#sheet [name=xp0]", ids[1]); await pg.click("#sheet form[data-vform=arma] button[type=submit]"); await pg.wait_for_selector("#sheet .msg:not([hidden])"); check("equipo repetido: no deja", "repetido" in await txt("#sheet .msg")); await pg.select_option("#sheet [name=xp0]", ids[3]); await pg.click("#sheet form[data-vform=arma] button[type=submit]"); await cierra()
    check("quedan ida y vuelta en el calendario", "Semifinal, ida" in await txt() and "Semifinal, vuelta" in await txt()); ms = await db(f"(d) => Object.fromEntries(d.lmatches.filter((x) => x.tournament_id === '{N}' && x.stage === 'knockout').map((x) => [x.round + x.ko_slot, x.id]))")
    async def res(k, hg, ag, hp=None, ap=None):
        await torneo(N, "calendario"); await pg.click(f'[data-la=result][data-id="{ms[k]}"]'); await pg.wait_for_selector("#sheet [name=hg]"); await pg.fill("#sheet [name=hg]", str(hg)); await pg.fill("#sheet [name=ag]", str(ag))
        if hp is not None: await pg.fill("#sheet [name=hp]", str(hp)); await pg.fill("#sheet [name=ap]", str(ap))
        await pg.click("#sheet form[data-tform=result] button[type=submit]")
    await res("Semifinal, ida1", 1, 0); await cierra(); await res("Semifinal, vuelta1", 1, 0); await pg.wait_for_selector("#sheet .msg:not([hidden])"); check("global empatado: pide los penales", "penales" in await txt("#sheet .msg")); await pg.fill("#sheet [name=hp]", "4"); await pg.fill("#sheet [name=ap]", "3"); await pg.click("#sheet form[data-tform=result] button[type=submit]"); await cierra()
    await res("Semifinal, ida2", 2, 0); await cierra(); await res("Semifinal, vuelta2", 1, 0); await cierra(); await ve(f"#/w/t/{N}/liga", ".lls"); s = await txt(".lls"); check("la página enseña el global y quién pasó", "1 - 1" in s and "4-3 pen." in s and "1 - 2" in s and await pg.locator(".ll-e.gn").count() == 2, s)
    pj = await pg.evaluate("[...document.querySelectorAll('.tb.pos tbody tr')].map((r) => +r.cells[1].textContent).join()"); check("la liguilla no suma a la tabla", pj == "1,1,1,1,4", pj)
    await torneo(N, "calendario"); await pg.click('[data-la=liguilla][data-v="sigue"]'); await pg.check("#sheet [name=tercero]"); await pg.click("#sheet form[data-vform=arma] button[type=submit]"); await cierra(); ms = await db(f"(d) => Object.fromEntries(d.lmatches.filter((x) => x.tournament_id === '{N}' && x.stage === 'knockout').map((x) => [x.round + x.ko_slot, x.id]))"); check("arma final y tercer lugar", "Final1" in ms and "Tercer lugar1" in ms, ms)
    r = await api(f"(a) => a.recordResult('{L}', '{ms['Semifinal, vuelta1']}', 0, 3, [], '')"); check("ya no deja cambiar quién pasó", "siguiente ronda" in str(r), r); await res("Final1", 3, 1); await cierra(); await ve(f"#/w/t/{N}/liga", ".cmp"); check("y sale el campeón", "uno" in (await txt(".cmp")).lower(), await txt(".cmp"))

    print("Panel del equipo"); await soy("sr-u-admin"); await ve(EQ + "inicio", ".ofi"); s = await txt(); check("en inicio: su próximo partido, su suspendido y lo que debe", "club centro" in s.lower() and "Iker Muestra" in s and "$1,700" in s, s)
    await ve(EQ + "partidos", ".ofi"); s = await txt(".ofi"); check("en partidos: lo que viene y lo jugado", "Por jugar" in s and "Jugados" in s and "Rival de muestra" in s, s); check("sin partidos ajenos", "Club Centro vs Rival" not in s); check("lo que captura el equipo sigue ahí", await pg.locator("#view .mts").count() >= 1)
    await ve(EQ + "finanzas", ".ofi"); s = await txt(".ofi"); check("en finanzas: cargos, pagos y saldo", all(x in s for x in ("$1,700", "Inscripción", "$2,500", "Credenciales", "$1,800", "Depósito", "$500", "Pago de credenciales", "$600")), s)
    await soy("sr-u-jugador"); r = await api("(a) => a.teamOfficial('muestra', 'principal')"); check("un jugador no recibe la cuenta", r[0]["charges"] is None and r[0]["balance"] is None, r); await soy(None); check("y sin entrar, nada", "ERROR" in str(await api("(a) => a.teamOfficial('muestra', 'principal')"))); await ve("#/w/torneos", ".bns"); check("el torneo de muestra no sale en la página", "Torneo de muestra" not in await pg.inner_text("body"))

    print("Inscripción"); await ve("#/w/inscripciones", "form[data-solicita]"); await pg.click("form[data-solicita] button[type=submit]"); await pg.wait_for_selector(".sol-e:not([hidden])"); check("vacía: dice qué falta", "nombre de tu equipo" in await txt(".sol-e")); await pg.fill("[data-solicita] [name=team]", "Equipo de Prueba"); await pg.fill("[data-solicita] [name=name]", "Persona de Prueba"); await pg.fill("[data-solicita] [name=phone]", "664 000 0002"); await pg.click("form[data-solicita] button[type=submit]"); await pg.wait_for_function("(document.querySelector('.sol-e') || {}).textContent.includes('aviso')", timeout=4000); check("sin aceptar el aviso no se manda", "aviso de privacidad" in await txt(".sol-e"))
    check("el aviso se puede leer ahí mismo", await pg.locator(".sol .privacy").count() == 1); await pg.check("[data-solicita] [name=accept]", force=True); await pg.wait_for_timeout(2500); await pg.click("form[data-solicita] button[type=submit]"); await pg.wait_for_selector(".sol-ok"); check("confirma con el nombre del equipo", "Equipo de Prueba" in await txt(".sol-ok"))
    await soy("sr-u-liga"); await ve(f"#/liga/{L}/inicio", ".sq-a"); check("el encargado ve cuántas esperan", "2" in await txt(".sq-a"), await txt(".sq-a")); await pg.click(".sq-a"); await pg.wait_for_selector(".sqs"); check("con nombre y teléfono", "664 000 0002" in await txt(".sqs"), await txt(".sqs"))
    i = await db("(d) => d.treq.find((x) => x.team_name === 'Equipo de Prueba').id"); await pg.click(f'[data-la=sqsi][data-id="{i}"]'); await pg.select_option("#sheet [name=tournament]", N); await pg.click("#sheet form[data-eform=si] button[type=submit]"); await cierra(); check("al aceptar queda inscrito en el torneo", await db(f"(d) => d.ttems.some((x) => x.tournament_id === '{N}' && x.name === 'Equipo de Prueba' && x.contact.includes('6640000002'))"))
    await pg.click('[data-la=sqno]'); await pg.wait_for_timeout(500); check("y se puede rechazar", await db("(d) => d.treq.filter((x) => x.status === 'new').length") == 0)
    await pg.uncheck("form[data-lf=signup] [name=open]"); await pg.click("form[data-lf=signup] button[type=submit]"); await pg.wait_for_timeout(500); await ve("#/w/inscripciones", ".insc"); check("cerradas: el formulario se va y queda lo de siempre", await pg.locator("form[data-solicita]").count() == 0 and "Preguntar en Facebook" in await pg.inner_text(".insc"))

    print("Se ve completo en celular")
    await soy(None)
    for r, e in (("#/w/t/primera/sancionados", ".snc"), ("#/w/reglamento", ".dcs"), (f"#/w/t/{N}/liga", ".lls"), ("#/w/inscripciones", ".insc")): await ve(r, e); check(f"sin desbordarse: {r}", await pg.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"))
    err = [e for e in err if not any(x in e for x in ("amarillas", "equipo repetido", "global quedó", "no es lo que dice"))]   # los avisos que se provocaron a propósito
    check("sin errores en la consola", not err, err[:3]); print(f"\n{ok} pruebas pasaron, {bad} fallaron"); return bad
sys.exit(1 if asyncio.run(main()) else 0)
