"""Lo agregado por funciones: reglas de la liga, sancionados, reglamento, liguilla, lo oficial del equipo e inscripciones.
Uso: PUERTO_PRUEBA=5437 python3 tests/db/test_funciones.py"""
import sys, json, os
sys.path.insert(0, os.path.dirname(__file__))
from harness import *

J = lambda **k: json.dumps(k)
start()
try:
    user("ana"); user("gus"); user("dana"); user("paco"); user("beto"); user("ajeno"); user("fin")
    L = val("ana", "select create_league('Liga Prueba')"); js = lambda who, sql: json.loads(val(who, sql))
    q("srv", f"insert into league_admins (league_id,user_id,role,perms) values ('{L}','{UID['gus']}','admin',array['registration']), ('{L}','{UID['fin']}','admin',array['finance'])")
    aviso = "Aviso de privacidad de prueba. Usamos tus datos solo para registrarte en la liga y organizar los partidos."
    val("ana", f"select set_privacy('{L}','{J(notice=aviso, contact='x@liga.mx')}')"); val("ana", f"select set_public_page('{L}','{J(enabled=True, names='full')}')")
    def torneo(n, *eq, **k):
        t = val("ana", f"select create_tournament('{L}','{J(name=n, modality=11, **k)}')"); e = {x: val("ana", f"select add_tournament_team('{L}','{t}','{x}')") for x in eq}; val("ana", f"select set_tournament_status('{L}','{t}','published')"); return t, e
    reglas = lambda t, who="ana", **k: q(who, f"select set_tournament_rules('{L}','{t}','{J(**k)}')")
    pub = lambda t, who="anon": js(who, f"select public_tournament('{L}','{t}')")
    partido = lambda t, h, a, ronda, cuando, **k: val("ana", f"select league_save_match('{L}','{J(tournament=t, home=h, away=a, round=ronda, starts_at=cuando, **k)}')")
    def captura(m, hg, ag, ev=(), pens=None, who="ana"): return q(who, f"select record_result('{L}','{m}',{hg},{ag},'{json.dumps(list(ev))}',null{',%s,%s' % pens if pens else ''})")
    def marca(*a, **k):
        ok, o = captura(*a, **k); assert ok, o; return o
    def mano(**k): o = val("ana", f"select save_sanction('{L}','{J(**k)}')"); assert len(o) == 36, o; return o
    alta = lambda tt, n, num=None: val("srv", "select player_id from player_registrations where id='" + val("gus", f"select office_register('{L}','{tt}','{json.dumps(dict(name=n, birth_date='1995-01-0' + str(1 + len(n) % 9), number=num, consent=dict(accepted=True, by='self', version=1)))}')") + "'")

    print("Reglas que ajusta la liga")
    T, E = torneo("Apertura", "Rayos", "Lobos", "Toros", "Pumas")
    check("sin tocar nada no hay reglas", pub(T)["tournament"]["conf"] == {})
    check("sin permiso de torneos no se cambian", not reglas(T, "gus", red_games=1)[0] and not reglas(T, "ajeno", red_games=1)[0])
    for malo in [dict(red_games=0), dict(red_games="x"), dict(ko_teams=6), dict(ko_tie="volado"), dict(private="si"), dict(reg_close="2026-13-40"), dict(costs=[dict(c="<b>x</b>", a=5)]), dict(costs=[dict(c="Arbitraje", a=-1)]), dict(costs=[dict(c="Arbitraje")]), dict(yellow_every=5)]: check(f"se rechaza {malo}", not reglas(T, **malo)[0])
    ok, o = reglas(T, min_games=3, manual_serve=True, costs=[dict(c="Arbitraje", a=350)]); check("se guardan", ok, o)
    c = pub(T)["tournament"]["conf"]; check("la página recibe solo lo público, sin costos", c == {"min_games": 3}, c)
    reglas(T, show_costs=True, costs=[dict(c="Arbitraje", a=350)]); val("ana", f"select update_tournament('{L}','{T}','{J(fee=1500)}')"); c = pub(T)["tournament"]["conf"]; check("con permiso salen los costos, la inscripción primero", [(x["c"], x["a"]) for x in c["costs"]] == [("Inscripción", 1500), ("Arbitraje", 350)], c)
    reglas(T, private=True); check("un torneo privado no sale en la página", pub(T).get("error") == "not_found" and js("anon", f"select public_league('{L}')")["tournaments"] == [] and pub(T, "dana").get("error") == "not_found")
    check("la liga sí ve cómo queda", pub(T, "ana")["preview"] is True)
    link = lambda: val("ana", f"select create_reg_link('{L}','{E['Rayos']}')"); reg = lambda code, n: js("anon", f"select register_by_link('{code}','{json.dumps(dict(name=n, birth_date='1990-01-01', consent=dict(accepted=True, by='self', version=1)))}')")
    k = link(); reglas(T, reg_close="2020-01-01"); r = reg(k, "Tarde Pérez"); check("altas cerradas: el enlace ya no registra", "ya cerraron" in r.get("message", ""), r); check("y la liga sí puede", len(alta(E["Rayos"], "Oficina Pérez")) == 36)
    reglas(T, reg_close="2099-01-01"); check("con fecha por venir sí registra", reg(k, "Tiempo Pérez").get("ok") is True); reglas(T)

    # -- 1. sancionados
    print("Sancionados y suspensión por tarjetas")
    S, B = torneo("Tarjetas", "Uno", "Dos", "Tres"); ev = lambda t, kind, who, n=1: dict(team=B[t], player=who, kind=kind, n=n)
    sus = lambda: sorted((x["player"], x["left"]) for x in pub(S)["sanctioned"]); fila = lambda c, w: val("srv", f"select {c} from sanctions where tournament_id='{S}' and player='{w}' order by created_at desc limit 1")
    m1 = partido(S, B["Uno"], B["Dos"], "Jornada 1", "2026-01-04T18:00:00Z"); m2 = partido(S, B["Uno"], B["Tres"], "Jornada 2", "2026-01-11T18:00:00Z"); m3 = partido(S, B["Dos"], B["Uno"], "Jornada 3", "2026-01-18T18:00:00Z"); m4 = partido(S, B["Dos"], B["Tres"], "Jornada 4", "2026-01-25T18:00:00Z")
    marca(m1, 1, 0, [ev("Uno", "red", "Raúl Roja")]); check("sin regla, una roja no suspende a nadie", sus() == [])
    ok, o = reglas(S, red_games=2, yellow_every=2, yellow_games=1); check("al poner la regla se aplica a lo ya jugado", ok and sus() == [("Raúl Roja", 2)], (o, sus()))
    p = pub(S)["sanctioned"][0]; check("la página no recibe el motivo ni la evidencia", set(p) == {"player", "team_id", "left", "until", "out"}, p)
    marca(m2, 0, 0, [ev("Uno", "yellow", "Ama Dos")]); check("su equipo jugó: le falta uno", sus() == [("Raúl Roja", 1)], sus())
    marca(m3, 1, 1, [ev("Uno", "yellow", "ama dos"), ev("Dos", "yellow", "Otro Dos")]); check("cumplió, y la segunda amarilla suspende aunque cambien las mayúsculas", sus() == [("ama dos", 1)] and fila("status", "Raúl Roja") == "served", sus())
    val("ana", f"select clear_result('{L}','{m3}')"); check("al borrar ese resultado todo regresa", sus() == [("Raúl Roja", 1)], sus())
    marca(m3, 1, 1, [ev("Uno", "yellow", "ama dos")]); check("y al capturarlo otra vez no se duplica", sus() == [("ama dos", 1)] and val("srv", f"select count(*) from sanctions where tournament_id='{S}'") == "2", sus())
    marca(m1, 1, 0, []); check("si la roja estaba mal, se quita sola", fila("status", "Raúl Roja") in ("revoked", "served"), fila("status", "Raúl Roja")); marca(m1, 1, 0, [ev("Uno", "red", "Raúl Roja")])
    sid = fila("id", "ama dos"); val("ana", f"select set_sanction_status('{L}','{sid}','revoked','Se revisó')"); marca(m4, 0, 0, []); check("lo que la liga perdonó no revive", sus() == [], sus())
    reglas(S, red_games=2, yellow_every=2, yellow_games=1, hide_sanctions=True); marca(m4, 0, 0, [ev("Dos", "red", "Nuevo Dos")]); check("la liga puede no mostrarlos", sus() == [] and fila("status", "Nuevo Dos") == "active"); reglas(S, red_games=2, yellow_every=2, yellow_games=1); check("y volver a mostrarlos", sus() == [("Nuevo Dos", 2)], sus())
    val("ana", f"select set_public_page('{L}','{J(enabled=True, names='initials')}')"); check("respeta cómo salen los nombres", sus() == [("Nuevo D.", 2)], sus()); val("ana", f"select set_public_page('{L}','{J(enabled=True, names='off')}')"); check("con nombres apagados no sale nadie", sus() == []); val("ana", f"select set_public_page('{L}','{J(enabled=True, names='full')}')")
    mano(team=B["Tres"], player="Mano Tres", kind="suspension", reason="Asunto interno", matches=3, starts_on="2026-01-20"); check("una puesta a mano cuenta desde su fecha", ("Mano Tres", 2) in sus(), sus()); check("el motivo no se filtra", "Asunto interno" not in json.dumps(pub(S)))
    mano(team=B["Tres"], player="Vieja Tres", kind="suspension", reason="Otra cosa", ends_on="2020-01-01"); mano(team=B["Tres"], player="Multa Tres", kind="multa", reason="Otra cosa", amount=100); mano(team=B["Tres"], player="Fuera Tres", kind="expulsion", reason="Otra cosa"); n = [x["player"] for x in pub(S)["sanctioned"]]; check("ni vencidas ni multas; la expulsión sí", "Vieja Tres" not in n and "Multa Tres" not in n and "Fuera Tres" in n, n)
    reglas(S, red_games=1, manual_serve=True); R, C = torneo("Doble", "Ay", "Be"); reglas(R, red_games=1, double_yellow=True, yellow_every=2, yellow_games=1); a = partido(R, C["Ay"], C["Be"], "Jornada 1", "2026-02-01T18:00:00Z"); marca(a, 0, 0, [dict(team=C["Ay"], player="Doble Ay", kind="yellow", n=2)]); check("doble amarilla: una sola suspensión, como roja", [(x["player"], x["left"]) for x in pub(R)["sanctioned"]] == [("Doble Ay", 1)] and val("srv", f"select origin from sanctions where tournament_id='{R}'") == "red", pub(R)["sanctioned"])
    check("cuentas del panel solo con permiso", not q("gus", f"select sanctions_served('{L}')")[0] and len(js("ana", f"select sanctions_served('{L}')")) > 3)
    check("nadie de fuera llama lo de adentro", all(not q(w, f"select {f}")[0] for w in ("anon", "ajeno") for f in (f"sync_suspensions('{S}')", f"public_sanctions('{S}','full')", f"card_triggers('{S}')")))

    # -- 2. reglamento
    print("Reglamento y documentos")
    D, F = torneo("Documentos", "Uno", "Dos"); lig = lambda: js("anon", f"select public_league('{L}')"); reg_t = lambda t: next(x["rules"] for x in lig()["tournaments"] if x["id"] == t)
    check("sin nada, la página no recibe nada", lig()["rulebook"] is None and lig()["docs"] == [] and reg_t(D) is False)
    check("sin permiso de ajustes no se toca", not q("gus", f"select set_league_rulebook('{L}','Hola')")[0] and not q("gus", f"select league_rulebook('{L}')")[0] and not q("anon", f"select set_league_rulebook('{L}','Hola')")[0])
    val("ana", f"select set_league_rulebook('{L}','  Artículo 1. Prueba  ')"); check("el texto sale en la página", lig()["rulebook"]["text"] == "Artículo 1. Prueba")
    check("demasiado largo no", not q("ana", f"select set_league_rulebook('{L}', repeat('a', 40001))")[0]); val("ana", f"select set_league_rulebook('{L}','')"); check("vacío lo quita", lig()["rulebook"] is None)
    ruta_d = lambda n, l=L, e="pdf": f"{l}/00000000-0000-4000-8000-{n:012d}.{e}"; doc = lambda who="ana", **k: q(who, f"select add_league_doc('{L}','{J(**dict(dict(title='Reglamento', path=ruta_d(1), mime='application/pdf', size=5), **k))}')")
    ok, o = doc(); check("se agrega un documento y sale", ok and [x["title"] for x in lig()["docs"]] == ["Reglamento"], o)
    for malo in [dict(title="x"), dict(title="<b>hola</b>"), dict(path="otra-liga/" + ruta_d(2).split("/")[1]), dict(path=f"{L}/../x.pdf"), dict(path=ruta_d(3, e="html")), dict(path=ruta_d(4), mime="text/html"), dict(path=ruta_d(5), size=10485761), dict(path=ruta_d(6), tournament="00000000-0000-4000-8000-000000000000")]: check(f"se rechaza {malo}", not doc(**malo)[0])
    sube = lambda who, p: q(who, f"insert into storage.objects (bucket_id,name) values ('league-docs','{p}')")[0]
    check("solo la liga sube al almacén, y en su carpeta", sube("ana", ruta_d(1)) and not sube("gus", ruta_d(7)) and not sube("anon", ruta_d(7)) and not sube("ana", ruta_d(7, "otra-liga")) and not sube("ana", ruta_d(7, e="html")))
    check("nadie lee la tabla directo", not q("ana", "select * from league_docs")[0] and not q("anon", "select * from league_docs")[0])
    doc(title="Rol de juego", path=ruta_d(8), tournament=D); check("el de un torneo marca ese torneo", reg_t(D) is True and len(lig()["docs"]) == 2); reglas(D, private=True); check("si el torneo es privado, su documento no sale", len(lig()["docs"]) == 1); reglas(D)
    val("ana", f"select update_tournament('{L}','{D}','{J(rules='Se juega con balón del cinco')}')"); check("el reglamento del torneo sale en su página", pub(D)["tournament"]["rules"] == "Se juega con balón del cinco")
    i = lig()["docs"][0]["id"]; check("solo la liga lo quita", not q("gus", f"select remove_league_doc('{L}','{i}')")[0] and val("ana", f"select remove_league_doc('{L}','{i}')") == ruta_d(1) and len(lig()["docs"]) == 1)
    check("van en el respaldo", len(js("ana", f"select export_league('{L}')")["tables"]["league_docs"]) == 1)

    # -- 3. liguilla
    print("Liguilla de una liga")
    Q, H = torneo("Liguilla", "Uno", "Dos", "Tres", "Cuatro"); col = lambda m, c="stage,ko_round,ko_slot,ko_leg": val("srv", f"select concat_ws('|',{c}) from league_matches where id='{m}'")
    par = lambda a, b, r, **k: dict(home=H[a], away=H[b], round=r, stage="knockout", **k); crea = lambda *ms, t=Q: q("ana", f"select league_create_matches('{L}','{t}','{json.dumps(list(ms))}')")
    id_ = lambda r, a, t=Q: val("srv", f"select id from league_matches where tournament_id='{t}' and round='{r}' and '{a}' in (home_id, away_id) and status<>'canceled'")
    fases = {"Jornada 5": "", "J3": "", "Dieciseisavos": "1", "Octavos de final": "2", "Cuartos, ida": "3", "Semifinal": "4", "Tercer lugar": "5", "Gran final": "6", "Final de consolación": "0", "Liguilla": "0", "": ""}
    check("la fase sale del nombre de la jornada", all(val("srv", f"select ko_phase('{k}')") == v for k, v in fases.items()), {k: val("srv", f"select ko_phase('{k}')") for k in fases})
    j = partido(Q, H["Uno"], H["Dos"], "Jornada 1", "2026-03-01T18:00:00Z"); check("jornada normal cuenta para la tabla", col(j, "stage") == "league")
    s = partido(Q, H["Uno"], H["Dos"], "Semifinal", "2026-03-08T18:00:00Z"); check("si dice Semifinal no cuenta para la tabla", col(s) == "knockout|4", col(s))
    ed = lambda m, r, **k: q("ana", f"select league_save_match('{L}','{J(id=m, round=r, **k)}')"); ed(s, "Jornada 2"); check("al cambiarle la jornada vuelve a contar", col(s) == "league"); ed(s, "Final, vuelta", home=H["Tres"]); check("y al regresar, entra a su fase con su pierna y sus equipos", col(s) == "knockout|6|2" and col(s, "home_id") == H["Tres"], col(s)); val("ana", f"select league_delete_match('{L}','{s}')")
    check("una fase que no existe se rechaza", not crea(par("Uno", "Dos", "Jornada 9"))[0] and not crea(par("Uno", "Dos", "Final", ko_leg=3))[0] and not crea(par("Uno", "Dos", "Final", ko_slot=99))[0])
    ok, o = crea(par("Cuatro", "Uno", "Semifinal, ida", ko_slot=1, ko_leg=1, home_seed=4, away_seed=1, starts_at="2026-04-01T18:00:00Z"), par("Uno", "Cuatro", "Semifinal, vuelta", ko_slot=1, ko_leg=2, home_seed=1, away_seed=4, starts_at="2026-04-08T18:00:00Z"), par("Tres", "Dos", "Semifinal, ida", ko_slot=2, ko_leg=1, home_seed=3, away_seed=2, starts_at="2026-04-01T20:00:00Z"), par("Dos", "Tres", "Semifinal, vuelta", ko_slot=2, ko_leg=2, home_seed=2, away_seed=3, starts_at="2026-04-08T20:00:00Z")); check("se arman ida y vuelta en la misma llave", ok and o == "4", o)
    check("la llave no se repite", "lm_ko_slot" in crea(par("Uno", "Dos", "Semifinal, ida b", ko_slot=1, ko_leg=1))[1])
    i1, v1, i2, v2 = id_("Semifinal, ida", H["Uno"]), id_("Semifinal, vuelta", H["Uno"]), id_("Semifinal, ida", H["Dos"]), id_("Semifinal, vuelta", H["Dos"]); gana = lambda m: val("srv", f"select ko_tie_winner(m) from league_matches m where id='{m}'")
    ok, o = captura(i1, 1, 1); check("la ida puede quedar empatada, y sin penales", ok and col(i1, "home_pens") == "" and gana(i1) == "", o); marca(i1, 2, 1, pens=(4, 3)); check("si mandan penales en la ida, no se guardan", col(i1, "home_pens") == "")
    ok, o = captura(v1, 1, 0); check("global empatado: pide penales aunque el partido no haya empatado", not ok and "global" in o, o); marca(v1, 1, 0, pens=(5, 4)); check("pasa el que ganó los penales", gana(v1) == H["Uno"] and gana(i1) == H["Uno"])
    marca(v1, 2, 2, pens=(9, 8)); check("si el global no empata, los penales no cuentan aunque la vuelta empate", gana(v1) == H["Cuatro"] and col(v1, "home_pens") == ""); marca(v1, 3, 0)
    marca(i2, 0, 0); marca(v2, 1, 1, pens=(2, 3)); check("la otra llave se define en penales", gana(v2) == H["Tres"])
    crea(par("Uno", "Tres", "Final", ko_slot=1, home_seed=1, away_seed=3), par("Dos", "Cuatro", "Tercer lugar", ko_slot=1)); f = id_("Final", H["Uno"])
    ok, o = captura(v1, 4, 0); check("con la final armada se puede corregir el marcador si pasa el mismo", ok, o); ok, o = captura(v1, 0, 2); check("pero no si cambia quién pasa", not ok and "siguiente ronda" in o and col(v1, "home_goals,away_goals") == "4|0", o)
    check("ni borrar el resultado", not q("ana", f"select clear_result('{L}','{i1}')")[0]); ok, o = captura(f, 1, 1); check("final a un partido empatada se guarda sin campeón", ok and gana(f) == "", o); marca(f, 1, 1, pens=(3, 1)); check("con penales ya hay campeón", gana(f) == H["Uno"])
    reglas(Q, ko_tie="seed"); marca(f, 1, 1); check("si la liga dice que pasa el mejor de la tabla, no pide penales", gana(f) == H["Uno"] and col(f, "home_pens") == "")
    w = partido(Q, H["Uno"], H["Dos"], "Consolación", "2026-04-20T18:00:00Z"); check("consolación: puede empatar y no arma llaves", captura(w, 2, 2)[0] and col(w, "stage,ko_round") == "knockout")
    ms = pub(Q)["matches"]; check("la página recibe la fase, la pierna y el lugar", all(k in ms[0] for k in ("ko_leg", "home_seed", "away_seed")))
    p1, p2 = alta(H["Uno"], "Ana Juega", 1), alta(H["Uno"], "Eva Casi", 2); marca(j, 1, 0); q("ana", f"select set_match_players('{L}','{j}','{H['Uno']}','{json.dumps([p1])}')"); q("ana", f"select set_match_players('{L}','{f}','{H['Uno']}','{json.dumps([p1, p2])}')")
    check("los partidos de liguilla no suman para el mínimo", {x["name"]: x["n"] for x in js("ana", f"select tournament_games('{L}','{Q}')")} == {"Ana Juega": 1, "Eva Casi": 0} and not q("fin", f"select tournament_games('{L}','{Q}')")[0])

    FC, W = torneo("Cargada", "Sinpot X", "MAV X")      # como entra al cargar una liga: ronda 1 para la ida, 2 para la vuelta, y la ida sin llave
    ins = lambda r, h, a, n, sl, st, g: val("srv", f"insert into league_matches (tournament_id,league_id,round,home_id,away_id,status,home_goals,away_goals,stage,ko_round,ko_slot) values ('{FC}','{L}','{r}','{W[h]}','{W[a]}','{st}',{g},'knockout',{n},{sl}) returning id").split("\n")[0]
    ins("Cuartos, ida", "Sinpot X", "MAV X", 1, "null", "played", "2,2"); vc = ins("Cuartos, vuelta", "Sinpot X", "MAV X", 2, 4, "scheduled", "null,null")
    check("la ida y la vuelta cargadas quedan en el mismo cruce", val("srv", f"select string_agg(ko_round||'/'||ko_leg, ' ' order by ko_leg) from league_matches where tournament_id='{FC}'") == "3/1 3/2")
    ok, o = captura(vc, 1, 1); check("y el global empatado pide penales", not ok and "global" in o, o); check("con penales se sabe quién pasó", captura(vc, 1, 1, pens=(3, 4))[0] and val("srv", f"select ko_tie_winner(m) from league_matches m where id='{vc}'") == W["MAV X"])
    # -- 4. lo oficial del equipo
    print("Lo oficial de la liga en el panel del equipo")
    O, K = torneo("Oficial", "Propio", "Ajeno", "Tercero"); q("srv", f"insert into members (club_id,team_id,user_id,player_id,display_name,role,status) values ('cl','eq','{UID['dana']}','p1','Dana','admin','approved'), ('cl','eq','{UID['paco']}','p2','Paco','player','approved'), ('cl','eq','{UID['ajeno']}','p3','Ajeno','player','pending')")
    ofi = lambda who="dana": js(who, "select team_official('cl','eq')"); check("sin vínculo no hay nada", ofi() == [])
    lt = val("srv", f"insert into league_teams (league_id,club_id,team_id,team_name,status) values ('{L}','cl','eq','Propio','approved') returning id").split("\n")[0]; val("srv", f"update tournament_teams set link_id='{lt}' where id='{K['Propio']}'")
    a = partido(O, K["Propio"], K["Ajeno"], "Jornada 1", "2026-05-01T18:00:00Z"); b = partido(O, K["Tercero"], K["Propio"], "Jornada 2", "2026-05-08T18:00:00Z"); partido(O, K["Ajeno"], K["Tercero"], "Jornada 3", "2026-05-15T18:00:00Z"); marca(a, 2, 1); marca(b, 3, 0)
    o = ofi(); check("ve sus partidos y ninguno ajeno, con el marcador de su lado", len(o) == 1 and [(m["rival"], m["home"], m["gf"], m["gc"]) for m in o[0]["matches"]] == [("Ajeno", True, 2, 1), ("Tercero", False, 0, 3)], o)
    mano(team=K["Propio"], player="Uno Propio", kind="suspension", reason="Nota interna secreta", evidence="Otra nota", matches=2); mano(team=K["Ajeno"], player="Uno Ajeno", kind="suspension", reason="Otra", matches=2)
    s = ofi()[0]["sanctions"]; check("ve a su suspendido sin el motivo escrito, y no al de otro", [(x["player"], x["left"]) for x in s] == [("Uno Propio", 2)] and "secreta" not in json.dumps(ofi()) and "Otra nota" not in json.dumps(ofi()), s)
    for e, n in (("Propio", 1000), ("Ajeno", 777)): r = q("srv", f"insert into league_charges (league_id,tournament_id,team_id,concept,amount) values ('{L}','{O}','{K[e]}','Cargo {e}',{n})"); assert r[0], r[1]
    q("srv", f"insert into league_movements (league_id,tournament_id,team_id,kind,concept,amount) values ('{L}','{O}','{K['Propio']}','payment','Abono',400), ('{L}','{O}',null,'expense','Gasto interno',50)")
    o = ofi()[0]; check("quien administra ve lo que debe su equipo, y solo eso", o["balance"] == 600 and [x["concept"] for x in o["charges"]] == ["Cargo Propio"] and [x["concept"] for x in o["payments"]] == ["Abono"] and "777" not in json.dumps(o), o)
    p = ofi("paco")[0]; check("un jugador ve partidos pero no la cuenta", len(p["matches"]) == 2 and p["charges"] is None and p["payments"] is None and p["balance"] is None)
    check("quien no está aprobado o no es del equipo no ve nada", all(not q(w, "select team_official('cl','eq')")[0] for w in ("ajeno", "beto", "anon")))
    reglas(O, private=True); check("aunque el torneo sea privado, su equipo sí lo ve", ofi()[0]["tournament"]["open"] is False and len(ofi()[0]["matches"]) == 2); val("srv", f"update league_teams set status='rejected' where id='{lt}'"); check("si la liga quita el vínculo, deja de verlo", ofi() == [])

    # -- 6. semáforo
    print("Quién puede jugar")
    F6, Z = torneo("Semáforo", "Mío", "Rival", "Otro"); q("srv", f"insert into members (club_id,team_id,user_id,player_id,display_name,role,status) values ('s6','eq','{UID['dana']}','p1','Dana','admin','approved'), ('s6','eq','{UID['paco']}','p2','Paco','player','approved')")
    l6 = val("srv", f"insert into league_teams (league_id,club_id,team_id,team_name,status) values ('{L}','s6','eq','Mío','approved') returning id").split("\n")[0]; val("srv", f"update tournament_teams set link_id='{l6}' where id='{Z['Mío']}'")
    foto = lambda pid: val("srv", f"update league_players set photo_path='{L}/x.jpg' where id='{pid}'"); J1, J2, J3 = (alta(Z["Mío"], n, i) for i, n in enumerate(("Uno Listo", "Dos Susp", "Tres Sinfoto"), 1)); alta(Z["Rival"], "Ajeno Secreto", 9); foto(J1); foto(J2)
    listos = lambda who="dana": js(who, "select team_ready('s6','eq')"); check("sin partido por jugar no hay nada", listos() == [])
    pv = partido(F6, Z["Mío"], Z["Rival"], "Jornada 1", "2026-01-10T18:00:00Z"); marca(pv, 1, 0); m6 = partido(F6, Z["Rival"], Z["Mío"], "Jornada 2", "2099-01-10T18:00:00Z"); partido(F6, Z["Mío"], Z["Otro"], "Jornada 3", "2099-02-10T18:00:00Z")
    mano(team=Z["Mío"], player="Dos Susp", player_id=J2, kind="suspension", reason="Nota secreta", matches=2); o = listos(); ve = {x["name"]: (x["can"], x["why"]) for x in o[0]["players"]}
    check("para su próximo partido, cada quien con su motivo", len(o) == 1 and o[0]["match_id"] == m6 and ve == {"Uno Listo": ("yes", []), "Dos Susp": ("no", ["suspendido"]), "Tres Sinfoto": ("check", ["sin_foto"])}, o)
    check("nunca los del rival ni el motivo escrito", "Ajeno Secreto" not in json.dumps(o) and "secreta" not in json.dumps(o)); check("solo quien administra el equipo", all(not q(w, "select team_ready('s6','eq')")[0] for w in ("paco", "beto", "anon")))
    r = js("gus", f"select match_ready('{L}','{m6}')"); check("la liga ve a los dos equipos", [len(x["players"]) for x in r] == [1, 3] and not q("dana", f"select match_ready('{L}','{m6}')")[0] and not q("fin", f"select match_ready('{L}','{m6}')")[0], r)
    tk = lambda pid: val("srv", f"select token from player_registrations where player_id='{pid}' and tournament_id='{F6}'"); card6 = lambda pid: js("ana", f"select check_card('{tk(pid)}')")
    igual = lambda: all((lambda c: (c["can"], c["why"]) == {x["name"]: (x["can"], x["why"]) for x in listos()[0]["players"]}[c["name"]])(card6(i)) for i in (J1, J2, J3)); check("la credencial dice lo mismo", igual())
    val("srv", f"update league_matches set starts_at='2098-01-01', round='Semifinal', stage='knockout', ko_round=4 where id='{m6}'"); check("en liguilla sin mínimo puesto no se inventa nada", {x["name"]: x["can"] for x in listos()[0]["players"]}["Uno Listo"] == "yes")
    reglas(F6, min_games=2); x = {y["name"]: y for y in listos()[0]["players"]}["Uno Listo"]; check("con mínimo pero sin lista de quién jugó: por revisar", (x["can"], x["why"]) == ("check", ["sin_cuenta"]), x)
    val("ana", f"select set_match_players('{L}','{pv}','{Z['Mío']}','{json.dumps([J1])}')"); x = {y["name"]: y for y in listos()[0]["players"]}["Uno Listo"]; check("le falta uno: no puede y dice cuántos lleva", (x["can"], x["games"], x["min"]) == ("no", 1, 2), x); check("y la credencial también", igual())
    reglas(F6, min_games=1); check("ya los juntó: puede", {y["name"]: y["can"] for y in listos()[0]["players"]}["Uno Listo"] == "yes")

    # -- 7. resultado confirmado

    # -- 8. no se presenta
    # -- 5. inscripciones
    print("Solicitudes de inscripción")
    ver = lambda: js("anon", f"select public_league('{L}')")["signup"]; v0 = js("anon", f"select public_league('{L}')"); pide = lambda ip="1.1.1.1", who="anon", **k: json.loads(psql(f"set request.headers='{J(**{'x-forwarded-for': ip})}'; select set_config('request.uid','',false); set role anon; select request_team('{L}','{json.dumps({**dict(team='Los Nuevos', wants='Liguilla', name='Rosa Prueba', phone='(664) 000-0001', note='Hola', accept=True, version=1, sitio='', secs=20), **k})}');")[1].strip().split("\n")[-1])
    check("cerradas mientras la liga no las abra", ver() is None and pide().get("error") == "cerrada"); lista = lambda who="ana": js(who, f"select team_requests_list('{L}')")
    check("sin permiso no se abren ni se ven", not q("gus", f"select set_signup('{L}','{J(open=True)}')")[0] and not q("gus", f"select team_requests_list('{L}')")[0] and not q("anon", f"select team_requests_list('{L}')")[0] and not q("ana", "select * from team_requests")[0])
    abre = lambda **k: q("ana", f"select set_signup('{L}','{J(open=True, **k)}')"); abre(note="Trae a tu equipo"); check("abiertas: la página recibe el aviso y la nota", ver()["note"] == "Trae a tu equipo" and ver()["privacy"]["version"] == 1, ver())
    abre(until="2020-01-01"); check("pasada la fecha se cierran solas", ver() is None and pide().get("error") == "cerrada"); abre()
    for k, malo in dict(corto=dict(team="x"), sin_nombre=dict(name=""), tel=dict(phone="123"), enlace=dict(note="visita https://x.com"), codigo=dict(team="<b>x</b>"), largo=dict(note="a" * 301), sin_aceptar=dict(accept=False), aviso_viejo=dict(version=0), rapido=dict(secs=1), sin_tiempo=dict(secs=None)).items(): r = pide(ip="2.2.2." + str(len(k)), **malo); check(f"no pasa: {k}", r.get("error") == "datos" and r.get("message"), r)
    check("al robot se le contesta igual y no se guarda", pide(sitio="spam") == {"ok": True} and lista()["list"] == [])
    check("una solicitud buena llega", pide() == {"ok": True} and [(x["team_name"], x["phone"], x["status"]) for x in lista()["list"]] == [("Los Nuevos", "6640000001", "new")], lista()); pide(team="los  nuevos", note="Otra vez"); check("mandarla dos veces no la repite", len(lista()["list"]) == 1 and lista()["list"][0]["note"] == "Otra vez")
    n = [pide(ip="3.3.3.3", team=f"Muchos {i}", phone=f"66400001{i:02d}").get("error") for i in range(7)]; check("desde la misma conexión, cinco por hora", n == [None] * 5 + ["rate"] * 2, n); check("otra conexión sí puede", pide(ip="4.4.4.4", team="Otro Más", phone="6640000099") == {"ok": True})
    check("la página nunca enseña quién pidió", "6640000001" not in json.dumps(js("anon", f"select public_league('{L}')")) and "Rosa" not in json.dumps(js("anon", f"select public_league('{L}')")))
    rid = lambda t: next(x["id"] for x in lista()["list"] if x["team_name"].lower().startswith(t)); I, _ = torneo("Inscritos", "Ya Está", fee=1500); dec = lambda i, y, t="null", c="false", who="ana": q(who, f"select decide_team_request('{L}','{i}',{y},{t},{c})")
    check("sin permiso no se contesta", not dec(rid("los"), "true", who="gus")[0]); ok, o = dec(rid("los"), "true", f"'{I}'", "true"); check("aceptar lo inscribe con su contacto y su cargo", ok and val("srv", f"select name||'|'||contact from tournament_teams where id='{o}'") == "los nuevos|Rosa Prueba, 6640000001" and val("srv", f"select concept||'|'||amount from league_charges where team_id='{o}'") == "Inscripción|1500.00", o)
    check("ya contestada no se contesta dos veces", not dec(rid("los"), "false")[0]); pide(ip="5.5.5.5", team="Ya está", phone="6640000055"); check("si ese nombre ya está en el torneo, avisa y no se pierde", "ya está inscrito" in dec(rid("ya"), "true", f"'{I}'")[1] and next(x["status"] for x in lista()["list"] if x["team_name"] == "Ya está") == "new")
    check("aceptar sin torneo todavía", dec(rid("otro"), "true")[0]); x = rid("muchos"); dec(x, "false"); val("srv", f"update team_requests set decided_at = now() - interval '91 days' where id='{x}'"); check("la rechazada se borra sola a los 90 días", x not in [y["id"] for y in lista()["list"]]); y = rid("ya"); val("ana", f"select delete_team_request('{L}','{y}')"); check("la liga puede borrar una", y not in [z["id"] for z in lista()["list"]])
    q("srv", f"update leagues set settings = settings - 'privacy' where id='{L}'"); check("sin aviso de privacidad no se abren", ver() is None and not abre()[0])
    d = json.loads(val("ana", f"select export_league('{L}')")); check("van en el respaldo", len(d["tables"]["team_requests"]) >= 5)

    ok = summary()
finally:
    stop()
sys.exit(0 if ok else 1)
