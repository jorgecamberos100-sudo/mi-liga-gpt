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

    print("Mesa del día de partido")
    T3, (A3, B3, C3) = torneo("Mesa", "Rayos", "Lobos", "Toros")
    ra = alta(A3, "Raúl Mesa", "1994-01-01", number=5, photo_path=foto); rb = alta(B3, "Beni Mesa", "1993-02-02", number=8); rc = alta(C3, "Ciro Mesa", "1992-03-03", number=3)
    q("srv", f"update league_players set photo_path = '{F}/p-2.jpg' where id in ('{de(rb)}','{de(rc)}')")
    m0 = val("srv", f"insert into league_matches (tournament_id, league_id, round, home_id, away_id, starts_at) values ('{T3}','{L}','J2','{A3}','{C3}', now() + interval '6 days') returning id").split()[0]
    gp = js("mesa", f"select gate_matches('{L}')"); check("si hoy no hay partido, salen los próximos", any(x["id"] == m0 and x.get("soon") for x in gp), gp)
    m1 = val("srv", f"insert into league_matches (tournament_id, league_id, round, home_id, away_id, starts_at) values ('{T3}','{L}','J1','{A3}','{B3}', now() + interval '1 hour') returning id").split()[0]
    gm = js("mesa", f"select gate_matches('{L}')"); check("en la mesa salen los partidos de hoy", any(x["id"] == m1 for x in gm) and not any(x["id"] == m0 for x in gm), gm)
    ci = lambda tok, who="mesa": js(who, f"select gate_checkin('{L}','{m1}','{tok}')")
    a1 = ci(tk(ra)); check("una credencial válida sale en verde y queda presente", a1.get("can") == "yes" and a1.get("present") is True and a1.get("count") == 1, a1)
    check("trae la foto guardada, no la impresa", a1.get("photo_path") == foto)
    check("escanearla otra vez no la cuenta doble", ci(tk(ra)).get("again") is True and js("mesa", f"select match_checkins_list('{L}','{m1}')").__len__() == 1)
    rx = alta(A3, "Juan Pérez", "1995-03-10", number=19, same=de(r1)); x1 = ci(tk(r1))
    check("con la credencial de otro torneo, sale con su registro de este partido (su folio es de por vida)", x1.get("team_id") == A3 and x1.get("present") is True and x1.get("otra_credencial") is True, x1)
    c1 = ci(tk(rc)); check("un jugador de otro equipo sale en rojo y no queda presente", c1.get("can") == "no" and "otro_partido" in c1.get("why", []) and c1.get("present") is False, c1)
    q("srv", f"update player_registrations set status = 'pending' where id = '{rb}'")
    b1 = ci(tk(rb)); check("uno sin aprobar sale en rojo", b1.get("can") == "no" and b1.get("present") is False, b1)
    check("una credencial vieja no sirve", ci("0000000000aaaaaaaaaa") == {"error": "invalid"})
    check("solo con permiso de cancha", not q("ajeno", f"select gate_checkin('{L}','{m1}','{tk(ra)}')")[0] and not q("gus", f"select gate_checkin('{L}','{m1}','{tk(ra)}')")[0])
    val("mesa", f"select gate_undo('{L}','{m1}','{de(ra)}')"); check("se puede quitar si se escaneó por error", not any(x["player_id"] == de(ra) for x in js("mesa", f"select match_checkins_list('{L}','{m1}')")))

    print("Credenciales impresas")
    pv = lambda rid: val("srv", f"select coalesce(printed_v::text,'') from player_registrations where id='{rid}'")
    check("al principio ninguna está impresa", pv(r2) == "")
    check("solo con permiso de registro", not q("mesa", f"select mark_printed('{L}','[\"{r2}\"]')")[0])
    check("se marcan las que se imprimieron", val("gus", f"select mark_printed('{L}','[\"{r2}\",\"{r3}\"]')") == "2" and pv(r2) == "1")
    val("gus", f"select renew_card('{L}','{r2}')"); check("al reponerla vuelve a quedar por imprimir (su versión subió)", val("srv", f"select card_v > coalesce(printed_v,0) from player_registrations where id='{r2}'") == "t")
    check("se puede volver a imprimir", val("gus", f"select mark_printed('{L}','[\"{r2}\"]')") == "1" and pv(r2) == "2")

    print("Cargo en el equipo")
    rol = lambda rid: val("srv", f"select role from player_registrations where id='{rid}'")
    check("si no se dice, es jugador", rol(r2) == "player")
    r5 = alta(A1, "Beto Capi", "1990-02-02", number=5, role="captain"); check("en la oficina se registra con su cargo", rol(r5) == "captain")
    r6 = alta(A1, "Raro Rol", "1990-03-03", role="presidente"); check("un cargo que no existe queda como jugador", rol(r6) == "player")
    check("solo con permiso de registro se cambia", not q("mesa", f"select set_registration_role('{L}','{r2}','coach')")[0])
    val("gus", f"select set_registration_role('{L}','{r2}','coach')"); check("el encargado lo cambia a DT", rol(r2) == "coach")
    check("la credencial que ve el equipo y la de la cancha dicen su cargo", js("mesa", f"select check_card('{tk(r5)}')").get("role") == "captain")

    print("Fecha límite: antes se juega con INE")
    cierre = lambda dias: q("srv", f"update tournaments set conf = coalesce(conf,'{{}}'::jsonb) || jsonb_build_object('reg_close', to_char((now() at time zone 'America/Tijuana')::date + {dias}, 'YYYY-MM-DD')) where id = '{T3}'")
    ine = lambda rid, conf="false", who="mesa": js(who, f"select gate_ine('{L}','{m1}','{rid}',{conf})")
    cierre(3); ro = js("mesa", f"select gate_roster('{L}','{m1}')")
    check("en la mesa salen los dos equipos con su gente y la fecha límite", ro["ine"] is True and ro["deadline"] and len(ro["teams"]) == 2 and any(p["id"] == rb for t in ro["teams"] for p in t["players"]), ro)
    b2 = ine(rb); check("antes de la fecha, sin credencial y aún sin aprobar: amarillo «Juega con INE», todavía no presente", b2.get("can") == "ine" and b2.get("present") is False and "pendiente_ine" in b2.get("why", []), b2)
    b3 = ine(rb, "true"); check("cuando el encargado confirma que vio la INE, queda presente", b3.get("present") is True and any(x["player_id"] == de(rb) and x["can"] == "ine" for x in js("mesa", f"select match_checkins_list('{L}','{m1}')")), b3)
    q("srv", f"insert into sanctions (league_id, team_id, player_id, player, kind, reason, status, matches) values ('{L}','{A3}','{de(ra)}','Raúl Mesa','suspension','Roja','active',2)")
    s1 = ine(ra); check("un suspendido no juega aunque traiga INE", s1.get("can") == "no" and "suspendido" in s1.get("why", []), s1)
    g1 = js("mesa", f"select gate_guest('{L}','{m1}','{B3}','Nuevo  Jugador')"); check("un jugador nuevo sin registro juega con su INE y queda su nombre", g1.get("can") == "ine" and g1.get("name") == "Nuevo Jugador", g1)
    check("el invitado sale en la lista del partido", any(g["name"] == "Nuevo Jugador" for g in js("mesa", f"select gate_roster('{L}','{m1}')")["guests"]))
    check("no se anota en un equipo que no juega", not q("mesa", f"select gate_guest('{L}','{m1}','{C3}','Otro Nuevo')")[0])
    cierre(-1)
    b4 = ine(rb); check("después de la fecha, sin credencial no juega (rojo)", b4.get("can") == "no" and "sin_credencial" in b4.get("why", []) and b4.get("present") is False, b4)
    check("después de la fecha ya no se anota a nadie nuevo", js("mesa", f"select gate_guest('{L}','{m1}','{B3}','Tarde Nuevo')").get("can") == "no")
    check("la mesa sin INE solo con permiso de cancha", not q("ajeno", f"select gate_ine('{L}','{m1}','{rb}',false)")[0] and not q("gus", f"select gate_roster('{L}','{m1}')")[0])

    print("Registro con INE")
    chk = lambda rid: val("srv", f"select coalesce(id_kind,'') || '|' || (id_checked_at is not null)::text || '|' || coalesce(doc_id,'') from league_players where id='{de(rid)}'")
    ri = alta(A1, "Iván Ine", "1999-09-09", photo_path=foto, id_kind="ine"); check("en la oficina, si revisó su INE y tiene foto, queda «INE revisada» con fecha (sin guardar su número)", chk(ri) == "ine|true|", chk(ri))
    rj = alta(A1, "Jorge Sinfoto", "1998-08-08", id_kind="ine"); check("sin foto no se marca (la marca va con la cara)", chk(rj) == "|false|", chk(rj))
except BaseException:
    import traceback; traceback.print_exc(); import harness; harness.failed += 1; print("  FALLA la prueba se interrumpió con una excepción (arriba)")
finally:
    ok = summary(); stop(); sys.exit(0 if ok else 1)
