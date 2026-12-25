"""Registro único, historial, identidad y cancha, recorridos como los usa la gente, con la liga de muestra."""
import asyncio, json, re, sys, os
sys.path.insert(0, os.path.dirname(__file__))
from playwright.async_api import async_playwright
from lib import R, IGNORE
L = "liga-reforma-tijuana"; P = lambda n: f"00000000-0000-4000-8000-{n:012d}"; V = lambda n: "muestra" + str(n).zfill(13)
LUIS, LUIS2, BETO, MEMO, KIKE, NICO, IKER, TITO, TITO2 = P(101), P(102), P(103), P(104), P(105), P(106), P(107), P(123), P(199)
ok = bad = 0
def check(n, c, i=""):
    global ok, bad
    if c: ok += 1; print("  ok  ", n)
    else: bad += 1; print("  FALLA", n, "->", str(i)[:400])
async def main():
    p = await async_playwright().start(); br = await p.chromium.launch(args=["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"])
    pg = await br.new_page(viewport={"width": 390, "height": 844}, reduced_motion="reduce"); pg.set_default_timeout(8000); err = []
    pg.on("pageerror", lambda e: err.append(str(e))); pg.on("console", lambda m: m.type == "error" and not any(i in m.text for i in IGNORE) and err.append(m.text)); pg.on("dialog", lambda d: d.accept())
    db = lambda js: pg.evaluate("(f) => { const d = JSON.parse(localStorage.getItem('demo-db')); const r = eval(f)(d); localStorage.setItem('demo-db', JSON.stringify(d)); return r === undefined ? null : r; }", js)
    api = lambda js: pg.evaluate("async (f) => { const { api } = await import(new URL('app/cloud.js', location.href).href); try { return await eval(f)(api); } catch (e) { return 'ERROR ' + e.message; } }", js)
    async def ve(ruta, espera="#view .cl-card"): await pg.goto("about:blank"); await pg.goto(R + ruta); await pg.wait_for_selector(espera); await pg.wait_for_timeout(350)
    async def soy(q): await db(f"(d) => {{ d.session = {json.dumps(q)}; }}")
    async def txt(s="#view"): return re.sub(r"\s+", " ", await pg.inner_text(s))
    async def cierra(): await pg.wait_for_function("document.getElementById('sheet').hidden"); await pg.wait_for_timeout(350)
    JUG = f"#/liga/{L}/jugadores"; hist = lambda i: ve(f"{JUG}/{i}", ".hj")
    tot = lambda: pg.evaluate("Object.fromEntries([...document.querySelectorAll('.hj-n > div')].map(n => [n.querySelector('span').textContent, +n.querySelector('b').textContent]))")
    n_pl = lambda: db("(d) => d.lplayers.filter((x) => x.status !== 'merged').length")
    await pg.goto(R); await pg.wait_for_function("(JSON.parse(localStorage.getItem('demo-db')) || {}).semilla")
    print("Que nadie se mezcle ni se duplique"); await soy("sr-u-liga"); await ve(JUG)
    check("la pareja que se parece sale para decidir, con el porqué", "Mismo nombre y misma fecha de nacimiento." in await txt())
    check("los que se llaman igual llevan su fecha a la vista", "nació el 18 de febrero de 1992" in await txt() and "nació el 5 de noviembre de 2001" in await txt())
    await pg.click("[data-la=approve]"); await pg.wait_for_selector(".dos"); check("al aprobar a alguien repetido, primero pregunta quién es", "¿Son la misma persona?" in (await pg.inner_text("#sheet")).replace("\n", " ") or "MISMA PERSONA" in (await pg.inner_text("#sheet")).upper())
    antes = await n_pl(); await pg.click("#sheet [data-dj=unir]"); await cierra(); check("«es la misma»: queda un solo registro, el más viejo", await n_pl() == antes - 1 and await db(f"(d) => d.lplayers.find((x) => x.id === '{TITO2}').merged_into") == TITO)
    await ve(JUG); await pg.click("[data-dj=undo]"); await pg.wait_for_timeout(900); check("y se deshace con un toque", await n_pl() == antes and await db(f"(d) => d.lregs.filter((r) => r.player_id === '{TITO2}').length") == 1)
    await ve(JUG); await pg.click("[data-dj=ver]"); await pg.click("#sheet [data-dj=distintos]"); await cierra(); await ve(JUG); check("«son dos»: ya no se pregunta", await pg.locator("[data-dj=ver]").count() == 0)
    await pg.click("[data-la=approve]"); await pg.click("#sheet form[data-jform=approve] button[type=submit]"); await cierra(); check("y ya se puede aprobar", await db(f"(d) => d.lregs.find((r) => r.player_id === '{TITO2}').status") == "active")
    r = await api(f"(a) => a.setPrivacy('{L}', {{ notice: 'Aviso de prueba de la liga. '.repeat(4), contact: 'liga@ejemplo.mx', minors: false }})"); await ve(JUG)
    async def alta(team, nombre, nac, num=""):
        await ve(JUG); await pg.click("[data-la=reg]"); f = "#sheet form[data-jform=reg] "; await pg.select_option(f + "[name=team]", team); await pg.fill(f + "[name=name]", nombre); await pg.fill(f + "[name=birth]", nac)
        if num: await pg.fill(f + "[name=number]", num)
        await pg.check(f + "[name=accept]")
        await pg.click(f + "button[type=submit]"); await pg.wait_for_timeout(500)
    T = "sr-muestra"; antes = await n_pl(); await alta(T + "-vis", "luis pineda", "1992-02-18", "21"); check("al registrar a uno igual, enseña a quién se parece", await pg.locator(".quien .per").count() == 2, await pg.inner_text("#sheet"))
    await pg.click('.quien [data-q=""]'); check("regresar a corregir conserva lo escrito", await pg.input_value("#sheet [name=name]") == "luis pineda"); await pg.click("#sheet form[data-jform=reg] button[type=submit]"); await pg.click('.quien [data-q="new"]'); await cierra()
    check("«es otra persona»: registro aparte y sin preguntar otra vez", await n_pl() == antes + 1 and await pg.locator("[data-dj=ver]").count() == 0)
    antes = await n_pl(); await alta(T + "-25-eq", "Memo Arellano", "1989-05-21", "2"); await pg.click(f'.quien [data-q="{MEMO}"]'); await cierra(); check("el que regresa conserva su registro", await n_pl() == antes and await db(f"(d) => d.lregs.filter((r) => r.player_id === '{MEMO}').length") == 3)
    await alta(T + "-vis", "Omar Villegas", "1994-01-31"); await pg.click(".quien .per [data-q]"); await pg.wait_for_selector("#sheet .msg:not([hidden])"); check("no puede estar en dos equipos del mismo torneo", "ya está inscrito" in await pg.inner_text("#sheet .msg"), await pg.inner_text("#sheet .msg")); err[:] = [x for x in err if "ya está inscrito" not in x]

    print("Quién jugó y de quién es cada gol"); m = T + "-h13"; antes_iker = None
    await db(f"(d) => {{ Object.assign(d.lmatches.find((x) => x.id === '{m}'), {{ starts_at: new Date(Date.now() - 864e5).toISOString() }}); }}")
    await ve(f"#/liga/{L}/torneos"); await pg.click(f'button[data-la=open][data-id="{T}"]'); await pg.wait_for_timeout(300); await pg.click("[data-la=tab][data-v=calendario]"); await pg.wait_for_timeout(300); await pg.click(f'[data-la=result][data-id="{m}"]'); await pg.wait_for_selector(".jgs")
    await pg.fill("#sheet [name=hg]", "1"); await pg.fill("#sheet [name=ag]", "2"); g = f'.jgs[data-t="{T}-riv"] '; await pg.click(g + "[data-jga=todos]")
    check("«Todos» marca a todos menos al suspendido", await pg.get_attribute(g + f'[data-jg="{NICO}"]', "aria-pressed") == "false" and await pg.locator(g + '[aria-pressed="true"]').count() == 8, await pg.inner_text(g + ".jgs-h"))
    await pg.click("[data-tj=evadd]"); e = "#evs .ev:last-child "; await pg.select_option(e + "[name=ev_team]", T + "-eq"); await pg.select_option(e + "[name=ev_pid]", IKER); check("quien mete gol queda marcado como que jugó", await pg.get_attribute(f'[data-jg="{IKER}"]', "aria-pressed") == "true")
    await pg.click("[data-tj=evadd]"); await pg.select_option("#evs .ev:last-child [name=ev_team]", T + "-riv"); await pg.click("#sheet form[data-tform=result] button[type=submit]"); await pg.wait_for_timeout(300); check("un gol sin dueño no se pierde: avisa", "de quién es" in await pg.inner_text("#toast"))
    await pg.select_option("#evs .ev:last-child [name=ev_pid]", LUIS2); await pg.click("#sheet form[data-tform=result] button[type=submit]"); await cierra()
    check("los goles quedan con su persona, aunque se llame igual que otro", await db(f"(d) => d.mevents.filter((x) => x.match_id === '{m}').map((x) => x.player_id).sort().join()") == ",".join(sorted([IKER, LUIS2])))
    check("y la lista de quién jugó, guardada", await db(f"(d) => d.mplay.filter((x) => x.match_id === '{m}').length") == 9, await db(f"(d) => d.mplay.filter((x) => x.match_id === '{m}')"))
    await ve(f"#/liga/{L}/sanciones"); await pg.click("[data-la=new]"); await pg.select_option("#sheet [name=team]", T + "-eq"); await pg.wait_for_selector("#sheet [name=pid]"); await pg.select_option("#sheet [name=pid]", IKER); await pg.select_option("#sheet [name=kind]", "suspension"); await pg.fill("#sheet [name=reason]", "Prueba de suspensión"); await pg.fill("#sheet [name=games]", "1"); await pg.click("#sheet button[type=submit]"); await cierra()
    check("la sanción se elige de la lista y queda en su registro", await db("(d) => d.sanc.find((x) => x.reason === 'Prueba de suspensión').player_id") == IKER)

    print("Historial"); await hist(LUIS); t = await tot(); check("suma todas sus temporadas", t["Partidos"] >= 6 and t["Temporadas"] == 3, t)
    await pg.click('.hj-t [data-v="2025"]'); t25 = await tot(); check("y separa por temporada", 0 < t25["Partidos"] < t["Partidos"], t25)
    await hist(LUIS2); check("el otro con su mismo nombre tiene lo suyo", (await tot())["Rojas"] == 1 and t["Rojas"] == 0)
    await hist(KIKE); x = await txt(); check("el cambio de equipo a media temporada se ve con su fecha y motivo", "Salió del equipo el" in x and "Cambio de equipo" in x and (await tot())["Equipos"] == 2, x[:300])
    k = (await tot())["Goles"]; await ve(JUG); await pg.locator('.cl-row', has_text="Kike A.").locator("[data-hj=de]").click(); await pg.fill("[data-hjb]", "kike"); await pg.click(f'#hj-o [data-id="{KIKE}"]'); await cierra(); await hist(KIKE); check("los goles de un acta vieja se le asignan a su dueño", (await tot())["Goles"] == k + 2, (k, await tot()))
    await pg.click("[data-hj=mas]") if await pg.locator("[data-hj=mas]").count() else None; await pg.locator(".hj-m", has_text="2024").last.locator("[data-hj=ajeno]").click(); await pg.wait_for_timeout(900); check("y si fue un error, se le quitan sin borrarlos", (await tot())["Goles"] == k + 1)
    await soy("sr-u-jugador"); await ve("#/muestra/principal/inicio"); await pg.click("text=Mi historial en la liga"); await pg.wait_for_selector(".hj"); x = await txt(); check("el jugador ve el suyo", "GABO MUESTRA" in x.upper() and (await tot())["Goles"] == 4, await tot())
    check("sin poder corregir nada ni ver el de otro", await pg.locator("[data-hj=ajeno], [data-hj=undo], [data-idr]").count() == 0 and "ERROR" in str(await api(f"(a) => a.playerHistory('{L}', '{LUIS}')")))

    print("Identidad"); await soy("sr-u-liga"); await hist(P(109)); await pg.click("[data-idr=abre]"); await pg.wait_for_timeout(300); check("sin foto no se puede revisar", "Primero ponle su foto" in await pg.inner_text("#sheet"))
    await ve(JUG); await pg.click('.pl[data-n="dani cisneros"] [data-la=edit]'); await pg.click(".cam-p button"); await pg.wait_for_selector("[data-cam=si]:not([disabled])"); await pg.click("[data-cam=si]"); await pg.click("[data-cam=usa]"); await pg.wait_for_selector(".cam-p .cara img"); await pg.click("#sheet form button[type=submit]"); await cierra(); check("la foto se toma en el momento, con la cámara", (await db(f"(d) => d.lplayers.find((x) => x.id === '{P(109)}').photo_path || ''")).startswith(L))
    await hist(P(109)); await pg.click("[data-idr=abre]"); await pg.locator("#sheet input[value=ine]").check(force=True); await pg.click("#sheet button[type=submit]"); await pg.wait_for_timeout(900); x = await txt(".hj"); check("queda quién la revisó, cuándo y con qué", "Identidad revisada con INE" in x and "encargado de la liga" in x, x)
    await api(f"(a) => a.updateLeaguePlayer('{L}', '{P(109)}', {{ birth_date: '1999-06-26' }})"); await hist(P(109)); check("si cambian su fecha, hay que revisarla otra vez", "Identidad sin revisar" in await txt(".hj"))

    print("En la cancha"); await ve("#/v/" + V(101), ".vz"); x = await txt(); check("puede jugar: su nombre, número y equipo", "PUEDE JUGAR" in x.upper() and "NO PUEDE" not in x.upper() and "#10" in x and "Atlético Laureles" in x, x); check("sin fecha de nacimiento, documento ni contacto", not re.search(r"1992|naci|documento|@", x, re.I), x); check("y con la foto de la liga, en grande", await pg.evaluate("document.querySelector('.vz .cara img').getBoundingClientRect().width > 250"))
    await ve("#/v/" + V(106), ".vz"); x = await txt(); check("suspendido: no puede, y dice por qué", "NO PUEDE JUGAR" in x.upper() and "Suspendido 2 partidos" in x, x)
    await ve("#/v/noexiste123", ".vz"); check("un código inventado no es válido", "NO VÁLIDA" in (await txt()).upper())
    for q, n in ((None, "sin cuenta"), ("sr-u-jugador", "con la cuenta de un jugador")):
        await soy(q); await ve("#/v/" + V(101)); x = await txt(); check(f"{n} no se ve nada de la persona", "Luis" not in x and "Atlético Laureles" not in x and await pg.locator(".cara").count() == 0, x)
    await db("(d) => { d.users.push({ id: 'arb', email: 'arbitro' }); d.ladmins.push({ league_id: '%s', user_id: 'arb', role: 'admin', perms: ['gate'], status: 'active' }); d.session = 'arb'; }" % L); await ve("#/v/" + V(101), ".vz"); check("un árbitro con permiso de cancha sí la ve", "LUIS MUESTRA" in (await txt()).upper()); check("pero no el historial ni el padrón", "ERROR" in str(await api(f"(a) => a.playerHistory('{L}', '{LUIS}')")) and "ERROR" in str(await api(f"(a) => a.registry('{L}')")))
    await soy("sr-u-liga"); await hist(LUIS); await pg.click("[data-cz=ver]"); await pg.wait_for_selector(".qr"); await pg.click("[data-cz=repone]"); await cierra(); await ve("#/v/" + V(101), ".vz"); check("al reponerla, la tarjeta anterior deja de servir", "NO VÁLIDA" in (await txt()).upper())

    print("Respaldo"); await ve(f"#/liga/{L}/ajustes")
    async with pg.expect_download() as d: await pg.click("[data-la=respaldo]")
    j = json.load(open(await (await d.value).path())); check("la copia trae a todos los jugadores con su historial", len(j["tables"]["league_players"]) >= 25 and len(j["tables"]["match_events"]) > 20 and len(j["tables"]["match_players"]) > 50); await pg.wait_for_timeout(900); check("y la app recuerda cuándo fue la última", "Tu última copia es del" in await txt("#aj-respaldo"))
    await soy(None); await ve("#/w/torneos", "body.sitio"); x = await txt("body"); check("nada de esto sale en la página pública", "Muestra" not in x and "muestra" not in x and "Laureles" not in x)
    check("sin errores de JavaScript", not err, err); await br.close(); await p.stop(); print(f"\n{ok} de {ok + bad} pruebas pasaron"); sys.exit(1 if bad else 0)
asyncio.run(main())
