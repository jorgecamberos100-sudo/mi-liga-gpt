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
    # -- 2. reglamento

    # -- 3. liguilla
    # -- 4. lo oficial del equipo

    # -- 6. semáforo
    # -- 7. resultado confirmado

    # -- 8. no se presenta
    # -- 5. inscripciones

    # -- 6. semáforo

    # -- 7. resultado confirmado

    # -- 8. no se presenta

    ok = summary()
finally:
    stop()
sys.exit(0 if ok else 1)
