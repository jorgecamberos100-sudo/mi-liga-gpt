"""Puesta en marcha de una liga con cuentas reales: cargarla desde su archivo, tomarla con el código, y que cada quien vea y cambie solo lo suyo.
También compara cada llamada de app/cloud.js con la base: misma función, mismos argumentos y permiso para usarla.
Uso: PUERTO_PRUEBA=5434 python3 tests/db/test_liga.py"""
import sys, json, os, re, glob
sys.path.insert(0, os.path.dirname(__file__))
from harness import *
RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
lit = lambda x: "'" + (x if isinstance(x, str) else json.dumps(x, ensure_ascii=False)).replace("'", "''") + "'"

start()
try:
    for u in ("dueno", "otro", "adminA", "adminB", "juan", "pepe", "rival", "ayuda"): user(u)
    L = json.load(open(os.path.join(RAIZ, "ligas/liga-reforma-tijuana/liga.json"), encoding="utf-8")); l = L["id"]

    print("Cargar la liga y tomarla con el código")
    import shutil; shutil.copy(SCHEMA, "/var/tmp/schema_prueba.sql"); os.chmod("/var/tmp/schema_prueba.sql", 0o644)
    r = val("srv", "do $i$ begin execute pg_read_file('/var/tmp/schema_prueba.sql'); end $i$"); os.remove("/var/tmp/schema_prueba.sql")
    check("la base se puede instalar con una sola instrucción (como en LEEME)", not r.startswith("ERR"), r[:300])
    cod = val("srv", f"select install_league({lit(L)})")
    check("carga la liga de su archivo y da un código", re.fullmatch(r"[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}", cod), cod)
    check("todos los torneos, equipos y partidos", val("srv", f"select (select count(*) from tournaments where league_id='{l}')||'/'||(select count(*) from tournament_teams where league_id='{l}')||'/'||(select count(*) from league_matches where league_id='{l}')")
          == f"{len(L['torneos'])}/{sum(len(t['equipos']) for t in L['torneos'])}/{sum(1 for t in L['torneos'] for p in t['partidos'] if not p.get('aparte'))}")
    check("el código no queda escrito en la base", val("srv", f"select count(*) from league_claims where code_hash like '%{cod[:4]}%' and code_hash = '{cod}'") == "0")
    check("nadie con cuenta puede cargar ligas", all(fails(w, f"select install_league({lit(L)})", "permission denied") for w in ("anon", "otro")))
    check("nadie lee los códigos", all(fails(w, "select * from league_claims", "permission denied") for w in ("anon", "otro")))
    check("nadie abre otra liga en esta base", fails("otro", "select create_league('Liga Falsa')", "sin permiso"))
    pub = json.loads(val("anon", f"select public_league('{l}')"))
    check("la página ve la liga en el mismo orden del archivo", [t["ref"] for t in pub["tournaments"]] == [t["id"] for t in L["torneos"]], pub)
    pt = json.loads(val("anon", f"select public_tournament('{l}','{pub['tournaments'][0]['id']}')"))
    check("con la tabla que ya traía la liga", any(t["base"] and t["base"]["pts"] is not None for t in pt["teams"]) == any(f.get("pj") is not None for f in L["torneos"][0]["tabla"]["filas"]))
    check("código equivocado no da pista", json.loads(val("otro", "select accept_admin_invite('AAAA-BBBB-CCCC')")) == {"error": "invalid"})
    check("sin cuenta no se toma la liga", fails("anon", f"select accept_admin_invite('{cod}')", "permission denied"))
    r = json.loads(val("dueno", f"select accept_admin_invite('{cod.lower()}')"))
    check("el encargado toma su liga con el código", r.get("ok") and r["league_id"] == l, r)
    check("queda como encargado", val("dueno", "select role from my_leagues()") == "owner")
    check("el código no sirve dos veces", json.loads(val("otro", f"select accept_admin_invite('{cod}')")) == {"error": "invalid"})
    check("volver a cargar no cambia encargado ni duplica", "ya tiene encargado" in val("srv", f"select install_league({lit(L)})") and val("srv", f"select count(*) from tournaments where league_id='{l}'") == str(len(L["torneos"])))
    for i in range(8): val("rival", f"select accept_admin_invite('AAAA-BBBB-{i:04d}')")
    check("adivinar códigos se bloquea", json.loads(val("rival", "select accept_admin_invite('AAAA-BBBB-9999')")) == {"error": "throttled"})

    print("Equipos: cada administrador, el suyo")
    A = json.loads(val("adminA", "select create_team('Deportivo Corona', 11)"))["club"]; B = json.loads(val("adminB", "select create_team('Club Nacional', 11)"))["club"]
    inv = val("dueno", f"select create_invite('{l}','Equipos', null, null)")
    for w, c in (("adminA", A), ("adminB", B)): val(w, f"select request_link('{inv}','{c}','principal')")
    for x in val("dueno", "select id from league_teams order by requested_at").split(): val("dueno", f"select decide_link('{l}','{x}',true)")
    ent = lambda w, t, i: json.loads(val(w, f"select entitlement('{t}','{i}')"))
    todas = lambda a: set(val("srv", f"select string_agg(distinct f, ',') from plans p, unnest(p.features) f where p.audience='{a}'").split(","))
    check("un equipo aprobado por la liga tiene todas sus funciones", set(ent("adminA", "team", f"{A}/principal")["features"]) == todas("team"))
    print("Sin planes: todo viene incluido y no se ve ningún precio")
    N = json.loads(val("pepe", "select create_team('Recién Llegado', 7)"))["club"]; e = ent("pepe", "team", f"{N}/principal")
    check("un equipo recién creado, aún sin aprobar, también las tiene", set(e["features"]) == todas("team") and e["limits"] == {} and not any("price" in k for k in e), e)
    check("sus colores se guardan", val("pepe", f"""select set_theme('{N}','principal','{{"primary":"#123456"}}','escudo','liso')""") == "")
    check("sus finanzas se guardan", val("pepe", f"""select save_finance('{N}','principal','{{"cuota":300}}')""") == "")
    for i in range(32): val("pepe", f"select add_player('{N}','principal','Jugador {i:02d}','{i}','')")
    check("caben más de 30 jugadores", len(json.loads(val("pepe", f"select team_doc('{N}','principal')"))["roster"]) == 32)
    N2 = json.loads(val("pepe", "select create_team('Segundo Equipo', 11)")); check("puede llevar dos equipos", N2["club"] != N)
    check("la liga las tiene todas, sin tope", set(ent("dueno", "league", l)["features"]) == todas("league") and ent("dueno", "league", l)["limits"] == {})
    p1 = val("adminA", f"select add_player('{A}','principal','Juan Pérez','10','DC')"); p2 = val("adminA", f"select add_player('{A}','principal','Pepe Ruiz','7','EXT')")
    check("apartar el nombre de un equipo que no existe: rechazado", fails("rival", "select join_team('halcones','principal','','Intruso')", "equipo no encontrado"))
    check("nadie entra directo a un equipo: espera aprobación", val("juan", f"select join_team('{A}','principal','{p1}','Juan')") == "pending" and val("juan", f"select count(*) from my_teams()") == "0")
    check("no se puede reclamar un jugador que no está en el plantel", fails("pepe", f"select join_team('{A}','principal','p99','Pepe')", "jugador no encontrado"))
    val("pepe", f"select join_team('{A}','principal','{p2}','Pepe')")
    aprobar = lambda w, u: val(w, f"update members set status='approved' where club_id='{A}' and user_id='{UID[u]}' returning status")
    check("ni el jugador ni otro administrador se aprueban solos", aprobar("juan", "juan") == "" and aprobar("adminB", "juan") == "" and val("srv", f"select status from members where user_id='{UID['juan']}'") == "pending")
    check("el encargado de la liga no se mete a los equipos", aprobar("dueno", "juan") == "" and fails("dueno", f"select add_player('{A}','principal','Intruso','1','')", "sin permiso"))
    check("su administrador sí aprueba", aprobar("adminA", "juan") == "approved" and aprobar("adminA", "pepe") == "approved")
    val("juan", f"update members set role='admin' where user_id='{UID['juan']}'")
    check("un jugador no se vuelve administrador", val("srv", f"select role from members where user_id='{UID['juan']}'") == "player")
    for q1, t in ((f"select add_player('{A}','principal','X','1','')", "agregar jugadores"), (f"select update_team('{A}','principal','Robado','',11)", "cambiar el equipo"),
                  (f"""select save_match('{A}','principal','{{"date":"2027-01-10T18:00:00-08:00","rival":"Y"}}')""", "poner partidos"), (f"""select save_finance('{A}','principal','{{"cuota":1}}')""", "tocar las cuentas"),
                  (f"""select set_lineup('{A}','principal','{{"form":"4-3-3","slots":[],"pos":[]}}')""", "mover la alineación")):
        check(f"ni jugador, ni rival, ni visitante pueden {t}", all(fails(w, q1) for w in ("juan", "adminB", "otro", "anon")))

    print("Alineación y cuentas")
    lu = {"form": "4-3-3", "slots": [p1, p2, None], "pos": [None, {"x": 20.5, "y": 30}, None]}
    check("el administrador guarda la alineación", val("adminA", f"select set_lineup('{A}','principal',{lit(lu)})") == "")
    doc = lambda w: json.loads(val(w, f"select team_doc('{A}','principal')"))
    check("la ven sus jugadores", doc("juan")["lineup"]["slots"] == lu["slots"] and doc("juan")["lineup"]["pos"] == lu["pos"])
    check("no la ven rivales, visitantes ni la liga", all("lineup" not in doc(w) for w in ("adminB", "anon", "dueno")))
    check("alineación con datos raros se rechaza", all(fails("adminA", f"select set_lineup('{A}','principal',{lit(x)})", "no válidos") for x in ({"form": "<b>", "slots": [], "pos": []}, {"form": "4-3-3", "slots": [{"a": 1}], "pos": []}, {"form": "4-3-3", "slots": [], "pos": [{"x": "1", "y": 2}]}, {"form": "4-3-3", "slots": [""] * 12, "pos": []})))
    check("guardar finanzas funciona", val("adminA", f"""select save_finance('{A}','principal','{{"cuota":500}}')""") == "")
    check("las cuentas solo las ve el equipo", "finance" in doc("pepe") and all("finance" not in doc(w) for w in ("adminB", "anon", "dueno")))
    val("adminA", f"select set_finance_public('{A}','principal',true)")
    check("aunque publique sus cuentas, la alineación sigue siendo suya", "finance" in doc("anon") and "lineup" not in doc("anon"))
    pay = lambda w, pid, st="pending": q(w, f"insert into payments (club_id,team_id,user_id,player_id,kind,amount,status) values ('{A}','principal','{UID[w]}','{pid}','cuota',100,'{st}')")[0]
    check("el jugador reporta su pago, no el de otro ni ya aprobado", pay("juan", p1) and not pay("juan", p2) and not pay("juan", p1, "approved"))
    check("un jugador no ve los pagos en revisión de otro", val("pepe", "select count(*) from payments") == "0" and val("adminB", "select count(*) from payments") == "0")
    val("juan", "update payments set status='approved'")
    check("ni aprueba el suyo", val("srv", "select status from payments") == "pending")

    print("La liga: solo su encargado y quien él invite")
    tid = pub["tournaments"][0]["id"]; mid = val("srv", f"select id from league_matches where tournament_id='{tid}' and status='scheduled' limit 1")
    for q1, t in ((f"select record_result('{l}','{mid}',9,0,'[]')", "capturar resultados"), (f"select set_public_page('{l}','{{\"enabled\":false}}')", "apagar la página"), (f"select create_tournament('{l}','{{\"name\":\"Falso\"}}')", "crear torneos"),
                  (f"select create_admin_invite('{l}',array['*'],null,7)", "invitar administradores"), (f"select revoke_admin('{l}','{UID['dueno']}')", "quitar al encargado")):
        check(f"nadie más puede {t}", all(fails(w, q1) for w in ("adminA", "juan", "otro", "anon")))
    for tb in ("leagues", "league_admins", "tournaments", "tournament_teams", "league_matches", "match_events", "league_players", "league_charges", "league_movements", "sanctions", "audit_log", "league_invites", "admin_invites"):
        check(f"{tb}: ni se lee ni se escribe desde fuera", all(val(w, f"select count(*) from {tb}") in ("0",) or fails(w, f"select count(*) from {tb}") for w in ("adminA", "juan", "otro", "anon")) and all(fails(w, f"delete from {tb}") or val(w, f"with x as (delete from {tb} returning 1) select count(*) from x") == "0" for w in ("adminA", "otro", "anon")))
    check("el encargado sí captura", val("dueno", f"select record_result('{l}','{mid}',2,1,'[]')") == "", val("dueno", f"select record_result('{l}','{mid}',2,1,'[]')"))
    c2 = val("dueno", f"select create_admin_invite('{l}',array['results'],null,7)")
    check("su ayudante entra solo con lo que le dio", json.loads(val("ayuda", f"select accept_admin_invite('{c2}')")).get("ok") and fails("ayuda", f"select set_public_page('{l}','{{\"enabled\":false}}')", "sin permiso") and fails("ayuda", f"select create_admin_invite('{l}',array['*'],null,7)", "sin permiso"))

    print("Otra liga, con el mismo sistema")
    O = {"id": "liga-del-valle", "nombre": "Liga del Valle", "color": "#0a7a3c", "temporada": "2027", "torneos": [{"id": "libre", "nombre": "Libre", "equipos": ["Norte", "Sur"], "partidos": [{"jornada": "J1", "local": "Norte", "visita": "Sur"}]}]}
    if val("srv", "select count(*) from pg_proc where proname = 'ko_tie_winner'") != "0":      # con la liguilla puesta
        par = lambda q1: val("srv", f"select {q1} from league_matches m join tournament_teams a on a.id = m.home_id join tournament_teams b on b.id = m.away_id where m.league_id='{l}' and a.name='Sinpot' and b.name='Deportivo MAV' and m.stage='knockout'"); vu = par("(array_agg(m.id) filter (where m.round ~ 'vuelta'))[1]")
        check("la ida y la vuelta de los cuartos cargados son un mismo cruce", par("string_agg(m.ko_round||'/'||m.ko_leg, ' ' order by m.ko_leg)") == "3/1 3/2", par("string_agg(m.ko_round||'/'||m.ko_leg, ' ' order by m.ko_leg)"))
        check("con 2-2 de ida, un 1-1 de vuelta pide penales", fails("dueno", f"select record_result('{l}','{vu}',1,1,'[]')", "global")); val("dueno", f"select record_result('{l}','{vu}',1,1,'[]',null,4,2)"); check("y pasa quien los ganó", val("srv", f"select t.name from league_matches m join tournament_teams t on t.id = ko_tie_winner(m) where m.id='{vu}'") == "Sinpot"); val("dueno", f"select clear_result('{l}','{vu}')")
    co = val("srv", f"select install_league({lit(O)})"); check("se carga sin tocar a la primera", re.fullmatch(r"[0-9A-F-]{14}", co) and val("srv", f"select count(*) from tournaments where league_id='{l}'") == str(len(L["torneos"])))
    check("su encargado es otro y no cruza", json.loads(val("otro", f"select accept_admin_invite('{co}')")).get("ok") and fails("otro", f"select record_result('{l}','{mid}',0,5,'[]')", "sin permiso") and fails("dueno", f"select set_public_page('liga-del-valle','{{\"enabled\":false}}')", "sin permiso") and val("otro", "select string_agg(distinct league_id, ',') from tournaments") == "liga-del-valle")
    malo = json.loads(json.dumps(O)); malo["id"] = "mala"; malo["torneos"][0]["partidos"][0]["visita"] = "Nadie"
    check("un archivo con un equipo mal escrito no se carga a medias", fails("srv", f"select install_league({lit(malo)})", "no está en la lista") and val("srv", "select count(*) from leagues where id='mala'") == "0")

    print("Altas de cuentas")
    check("el tope de altas no lo llama nadie desde fuera", all(fails(w, "select signup_take('1.1.1.1')", "permission denied") for w in ("anon", "otro")))
    check("tope por conexión", [val("srv", "select signup_take('1.1.1.1')") for _ in range(101)][-2:] == ["t", "f"] and val("srv", "select signup_take('2.2.2.2')") == "t" and val("srv", "select count(*) from rate_limits where k like '%.%.%.%'") == "0")

    print("Olvidé mi contraseña")
    ini = lambda ip, m, lg=l: json.loads(val("srv", f"select recover_start('{ip}','{m}','{lg}')")); fin = lambda ip, m, c: val("srv", f"select coalesce(recover_finish('{ip}','{m}',{c}),'no')")
    duo = val("srv", "select id||'|'||email from auth.users order by email limit 1").split("|"); a1 = ini("9.1.1.1", " " + duo[1].upper() + " ")
    check("nadie de fuera pide ni usa códigos, ni ve la tabla", all(fails(w, f, "permission denied") for w in ("anon", "otro") for f in ("select recover_start('1','a@x.com')", "select recover_finish('1','a@x.com','000000')", "select recover_key('x')", "select * from recover_codes")))
    check("da un código de 6 números y el nombre de la liga, sin importar mayúsculas", re.fullmatch(r"\d{6}", a1.get("code", "")) and a1["league"] == L["nombre"], a1)
    check("en la base queda la huella, no el código", val("srv", f"select count(*) from recover_codes where hash like '%{a1['code']}%' or length(hash) <> 64") == "0")
    check("un correo sin cuenta no da código", ini("9.1.1.2", "nadie@x.com") == {})
    malo1 = "'" + ("111111" if a1["code"] != "111111" else "222222") + "'"
    check("un código malo, vacío o sin código no sirve", [fin("9.1.1.1", duo[1], x) for x in (malo1, "''", "null")] == ["no"] * 3)
    check("ni el bueno con el correo de otro", fin("9.1.1.1", "nadie@x.com", f"'{a1['code']}'") == "no")
    check("el bueno sirve una vez", fin("9.1.1.1", duo[1], f"'{a1['code']}'") == duo[0] and fin("9.1.1.1", duo[1], f"'{a1['code']}'") == "no")
    a2 = ini("9.1.1.1", duo[1]); [fin("9.1.1.1", duo[1], "'x'") for _ in range(5)]
    check("a los 5 intentos se quema, aunque luego pongan el bueno", fin("9.1.1.1", duo[1], f"'{a2['code']}'") == "no")
    a3 = ini("9.1.1.1", duo[1]); val("srv", "update recover_codes set expires = now() - interval '1 second'")
    check("vencido no sirve", fin("9.1.1.1", duo[1], f"'{a3['code']}'") == "no")
    check("al cuarto en 15 minutos para el mismo correo, espera", ini("9.1.1.9", duo[1]) == {"limit": True})
    check("y por conexión también", [ini("9.9.9.9", f"n{i}@x.com") for i in range(21)][-2:] == [{}, {"limit": True}])
    check("probar muchos códigos desde una conexión se corta", [fin("9.8.8.8", "nadie@x.com", "'1'") for _ in range(41)][-2:] == ["no", "limit"])
    check("ni el correo ni la conexión quedan escritos en los topes", val("srv", "select count(*) from rate_limits where k like '%@%' or k like '%9.1.1.%'") == "0")

    print("La app y la base hablan igual")
    src = open(os.path.join(RAIZ, "app/cloud.js"), encoding="utf-8").read(); src = src[src.index("async function supa"):src.index("function demo()")]; import glob; src += "".join(open(f, encoding="utf-8").read() for f in sorted(glob.glob(os.path.join(RAIZ, "app/funciones/*.js"))))
    llamadas = sorted(set((m[1], tuple(sorted(re.findall(r"(?:^|[,{])\s*(\w+)\s*(?=[:,}])", "{" + re.sub(r":[^,]*(?=,|$)", ":", m[2] or "") + "}")))) for m in re.finditer(r'sb\.rpc\("(\w+)"(?:, \{([^}]*)\})?\)', src)))
    check("se encontraron las llamadas", len(llamadas) > 60, len(llamadas))
    mal = 0
    for f, args in llamadas:
        fila = val("srv", f"select coalesce(array_to_string(proargnames[1:pronargs], ','), '')||'|'||pronargdefaults||'|'||has_function_privilege('authenticated', oid, 'execute') from pg_proc where proname='{f}' and pronamespace='public'::regnamespace")
        ok = False
        for x in fila.splitlines():
            nm, dfl, pr = x.split("|"); nm = [n for n in nm.split(",") if n]; ok = ok or (pr == "true" and set(args) <= set(nm) and set(nm[:len(nm) - int(dfl)]) <= set(args))
        if not ok: mal += 1; check(f"{f}({', '.join(args)})", False, fila)
    check(f"{len(llamadas)} llamadas con los argumentos y el permiso correctos", mal == 0, mal)
    print("Lo público se arma una vez y se guarda unos segundos")
    T = pub["tournaments"][0]["id"]; ver = lambda: val("anon", f"select public_tournament('{l}','{T}')"); ver()
    check("queda guardado lo que ve cualquiera", val("srv", f"select count(*) from public_cache where league_id='{l}' and k='torneo|{T}'") == "1")
    check("nadie lee ni cambia lo guardado", all(fails(w, "select * from public_cache", "permission denied") and fails(w, "delete from public_cache", "permission denied") and fails(w, f"select public_store('{l}','liga','{{}}')", "permission denied") and fails(w, f"select public_tournament_now('{l}','{T}')", "permission denied") for w in ("anon", "otro")))
    val("srv", f"update tournament_teams set name = 'Equipo Recien' where id = (select id from tournament_teams where tournament_id='{T}' limit 1)")
    check("un cambio se ve al momento", "Equipo Recien" in ver())
    val("srv", f"update tournaments set status='draft' where id='{T}'")
    check("si se quita de la página, deja de verse al momento", "not_found" in ver() and T not in val("anon", f"select public_league('{l}')"))
    val("srv", f"update tournaments set status='published' where id='{T}'")
    val("srv", f"update leagues set settings = jsonb_set(settings, '{{public,names}}', '\"off\"') where id='{l}'")
    check("si se apagan los nombres, se apagan al momento", json.loads(ver())["names"] == "off")
    check("el tope por conexión sigue", val("srv", "select bool_and(rate_ok_publico('p','x',50,600)) from generate_series(1,50)") == "t" and val("srv", "select rate_ok_publico('p','x',50,600)") == "f")
    tablas = sorted(set(re.findall(r'sb\.from\("(\w+)"\)', src)))
    check("cada tabla que lee la app existe y tiene permiso", all(val("srv", f"select has_table_privilege('authenticated','public.{t}','select')") == "t" for t in tablas), [t for t in tablas if val("srv", f"select has_table_privilege('authenticated','public.{t}','select')") != "t"])
except BaseException:
    import traceback; traceback.print_exc(); import harness; harness.failed += 1; print("  FALLA la prueba se interrumpió con una excepción (arriba)")
finally:
    ok = summary(); stop(); sys.exit(0 if ok else 1)
