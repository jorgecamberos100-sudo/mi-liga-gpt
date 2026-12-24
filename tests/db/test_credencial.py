"""Credenciales: folio de por vida y versión, impresión marcada, mesa del día de partido (asistencia al escanear) y foto original.
Uso: PUERTO_PRUEBA=5438 python3 tests/db/test_credencial.py"""
import sys, json, os
sys.path.insert(0, os.path.dirname(__file__))
from harness import *

J = lambda **k: json.dumps(k)
start()
try:
    user("ana", "ana@x.com"); user("gus"); user("mesa"); user("ajeno"); user("dana")
    L = val("ana", "select create_league('Liga Reforma Tijuana')"); js = lambda who, sql: json.loads(val(who, sql))
    q("srv", f"insert into league_admins (league_id,user_id,role,perms) values ('{L}','{UID['gus']}','admin',array['registration']), ('{L}','{UID['mesa']}','admin',array['gate'])")
    val("ana", f"""select set_privacy('{L}','{J(notice="Aviso de privacidad de prueba. Usamos tus datos solo para registrarte en la liga y organizar los partidos.", contact="x@liga.mx")}')""")
    def torneo(n, *eq):
        t = val("ana", f"""select create_tournament('{L}','{J(name=n, season="2026", modality=11)}')"""); return t, [val("ana", f"select add_tournament_team('{L}','{t}','{e}')") for e in eq]
    P = lambda name, birth, **k: json.dumps({"name": name, "birth_date": birth, "consent": {"accepted": True, "by": "self", "version": 1}, **k})
    alta = lambda tt, *a, **k: val("gus", f"select office_register('{L}','{tt}','{P(*a, **k)}')")
    de = lambda rid: val("srv", f"select player_id from player_registrations where id='{rid}'")
    folio = lambda pid: int(val("srv", f"select folio from league_players where id='{pid}'"))
    tk = lambda rid: val("srv", f"select token from player_registrations where id='{rid}'")
    T1, (A1, B1) = torneo("Apertura", "Rayos", "Lobos"); T2, (A2, B2) = torneo("Clausura", "Rayos", "Lobos")

    print("Folio de por vida")
    r1 = alta(A1, "Juan Pérez", "1995-03-10", number=9); r2 = alta(A1, "Luis Gómez", "1996-04-11", number=10); r3 = alta(B1, "Iker Ruiz", "1997-05-12", number=4)
    check("cada jugador nuevo recibe el siguiente folio de la liga", [folio(de(r)) for r in (r1, r2, r3)] == [1, 2, 3])
    r4 = alta(B2, "Juan Pérez", "1995-03-10", number=7, same=de(r1)); check("si regresa en otro equipo, conserva su folio", de(r4) == de(r1) and folio(de(r4)) == 1)
    L2 = val("dana", "select create_league('Otra Liga')"); q("srv", f"insert into league_players (league_id,name,norm,birth_date,status) values ('{L2}','Ana Uno','ana uno','1990-01-01','pending')")
    check("cada liga cuenta sus propios folios", val("srv", f"select folio from league_players where league_id='{L2}'") == "1")
    q("srv", f"update league_players set folio = 99 where id='{de(r1)}'"); check("el folio no se cambia", folio(de(r1)) == 1)
    c = js("mesa", f"select check_card('{tk(r1)}')"); check("en la cancha sale su folio y la versión de su credencial", c.get("folio") == 1 and c.get("card_v") == 1, c)

    print("Versión de la credencial")
    viejo = tk(r1); val("gus", f"select renew_card('{L}','{r1}')")
    check("al reponerla sube la versión", val("srv", f"select card_v from player_registrations where id='{r1}'") == "2")
    check("la versión vieja ya no sirve", js("mesa", f"select check_card('{viejo}')") == {"error": "invalid"} and js("mesa", f"select check_card('{tk(r1)}')").get("card_v") == 2)

    print("Prefijo del folio")
    check("sin prefijo propio no hay ninguno guardado", val("ana", f"select card_prefix('{L}')") in ("", None))
    check("solo con permiso de ajustes", not q("gus", f"select set_card_prefix('{L}','LR')")[0])
    check("no más de 4 letras", "1 a 4" in str(q("ana", f"select set_card_prefix('{L}','REFORMA')")[1]))
    val("ana", f"select set_card_prefix('{L}','l-r')"); check("se guarda limpio y en mayúsculas", js("mesa", f"select check_card('{tk(r1)}')").get("prefix") == "LR")

    print("Foto original")
    import uuid as _u
    F = f"{L}/{_u.uuid4()}"; foto, orig = f"{F}/p-1.jpg", f"{F}/p-1-original.jpg"
    sube = lambda path: q("srv", f"insert into storage.objects (bucket_id, name) values ('player-photos','{path}')")
    po = lambda pid: val("srv", f"select coalesce(photo_orig,'') from league_players where id='{pid}'")
    sube(foto); r5 = alta(A1, "Beto Foto", "1998-06-13", number=11, photo_path=foto); p5 = de(r5)
    check("sin la original subida no se guarda nada", val("gus", f"select keep_photo_orig('{L}','{foto}')") == "f" and po(p5) == "")
    sube(orig); check("con la original subida se guarda junto a su foto", val("gus", f"select keep_photo_orig('{L}','{foto}')") == "t" and po(p5) == orig)
    check("alguien sin permiso no la toca", not q("ajeno", f"select keep_photo_orig('{L}','{foto}')")[0])
    check("no acepta la original como si fuera la foto", not q("gus", f"select keep_photo_orig('{L}','{orig}')")[0])
    val("gus", f"""select update_league_player('{L}','{p5}','{J(photo_path=orig)}')"""); check("si la foto cambia (aunque sea por la original), ya no queda otra original", po(p5) == "")
    check("el jugador también puede subir su original", val("srv", "select bool_and(prosrc like '%(-original)?%') from pg_proc where proname='member_can_photo'") == "t")
except BaseException:
    import traceback; traceback.print_exc(); import harness; harness.failed += 1; print("  FALLA la prueba se interrumpió con una excepción (arriba)")
finally:
    ok = summary(); stop(); sys.exit(0 if ok else 1)
