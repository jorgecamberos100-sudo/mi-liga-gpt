"""Video de los partidos (supabase/video.sql): quién transmite, quién ve, los pases que vende la liga, los clips y cómo se quita todo.
Uso: PUERTO_PRUEBA=5438 python3 tests/db/test_video.py"""
import sys, json, os, uuid
sys.path.insert(0, os.path.dirname(__file__))
from harness import *

J = lambda **k: json.dumps(k)
RAIZ = os.path.join(HERE, "..", "..", "supabase"); VIDEO, QUITAR = os.path.join(RAIZ, "video.sql"), os.path.join(RAIZ, "video-quitar.sql")
start()
try:
    antes = val("srv", "select string_agg(p.oid::regprocedure::text, ',' order by 1) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where nspname='public'")
    for n in (1, 2): ok, o = psql(f=VIDEO); check(f"video.sql se aplica (vez {n})", ok, o)
    for u in ("ana", "res", "fin", "otro", "rayo", "lobo", "toro", "ajeno"): user(u)
    js = lambda who, sql: json.loads(val(who, sql)); L = val("ana", "select create_league('Liga Prueba')"); L2 = val("otro", "select create_league('Otra Liga')")
    q("srv", f"insert into league_admins (league_id,user_id,role,perms) values ('{L}','{UID['res']}','admin',array['results']), ('{L}','{UID['fin']}','admin',array['finance'])")
    T = val("ana", f"select create_tournament('{L}','{J(name='Apertura', modality=11)}')"); E = {x: val("ana", f"select add_tournament_team('{L}','{T}','{x}')") for x in ("Rayos", "Lobos", "Toros")}; val("ana", f"select set_tournament_status('{L}','{T}','published')")
    for k, n, u in (("c1", "Rayos", "rayo"), ("c2", "Lobos", "lobo"), ("c3", "Toros", "toro")):
        x = val("srv", f"insert into league_teams (league_id,club_id,team_id,team_name,status) values ('{L}','{k}','eq','{n}','approved') returning id").split("\n")[0]; val("srv", f"update tournament_teams set link_id='{x}' where id='{E[n]}'")
        val("srv", f"insert into members (club_id,team_id,user_id,display_name,role,status) values ('{k}','eq','{UID[u]}','{u}','player','approved')")
    par = lambda h, a, r: val("ana", f"select league_save_match('{L}','{J(tournament=T, home=E[h], away=E[a], round=r, starts_at='2026-12-28T18:00:00Z')}')")
    M, M2 = par("Rayos", "Lobos", "J1"), par("Rayos", "Toros", "J2"); S = "sesion_cloudflare_123"
    inc = lambda who, m=M: sorted(js(who, f"select video_partido('{m}')")["incluye"])
    pase = lambda who="ana", l=None, **k: q(who, f"select video_pon_pase('{l or L}','{J(**{**dict(equipo=E['Rayos'], paquete='En vivo', incluye=['vivo'], precio=150, desde='2026-01-01'), **k})}')")

    print("Tablas cerradas")
    check("nadie lee ni escribe las tablas directo", all(fails(w, f"select * from {t}", "permission denied") for w in ("anon", "rayo", "ana") for t in ("video_pases", "video_vivos", "video_clips", "video_marcas", "video_uso", "video_viendo", "video_servicio")))
    check("sin cuenta no se llama ninguna función", all(fails("anon", s, "permission denied") for s in (f"select video_partido('{M}')", f"select video_entrar('{M}')", "select video_en_vivo()", f"select video_pases_de('{L}')", f"select video_puede_emitir('{M}')")))

    print("El servicio que vende la liga")
    paqs = [dict(id="a", nombre="En vivo", por="partido", precio=150, incluye=["vivo"])]; sv = lambda who, **k: q(who, f"select video_guarda_servicio('{L}','{J(**k)}')")
    check("cambia precios el dueño y quien lleva el dinero", sv("ana", paquetes=paqs, nota="Se paga en la mesa")[0] and sv("fin", paquetes=paqs, nota="Se paga en la mesa")[0])
    check("no los cambia quien solo captura, un equipo ni otra liga", all(not sv(w, paquetes=paqs)[0] for w in ("res", "rayo", "otro", "ajeno")))
    check("se rechazan paquetes mal hechos", all(not sv("ana", paquetes=p)[0] for p in ([], [dict(nombre="X", por="partido", incluye=["vivo"])], [dict(nombre="En vivo", por="siempre", incluye=["vivo"])], [dict(nombre="En vivo", por="mes", incluye=["todo"])], [dict(nombre="En vivo", por="mes", precio=-1, incluye=["vivo"])])))
    check("el equipo ve los paquetes y precios de su liga", js("rayo", f"select video_servicio_de('{L}')")["paquetes"][0]["precio"] == 150); check("uno de fuera no", fails("ajeno", f"select video_servicio_de('{L}')", "sin permiso"))

    print("Transmitir")
    ab = lambda who, m=M, s=S: q(who, f"select video_abrir('{m}','{s}',array['video','audio'],1500)")
    check("solo la liga transmite", val("ana", f"select video_puede_emitir('{M}')") == "t" and val("res", f"select video_puede_emitir('{M}')") == "t" and all(val(w, f"select video_puede_emitir('{M}')") == "f" for w in ("fin", "rayo", "otro", "ajeno")))
    check("nadie más abre una transmisión", all(not ab(w)[0] for w in ("fin", "rayo", "otro", "ajeno")) and ab("res")[0]); check("una sesión rara se rechaza", not ab("ana", s="../../x y")[0])
    check("un partido que no existe no se abre", not ab("ana", str(uuid.uuid4()))[0])

    print("Ver: solo quien lo tiene")
    ent = lambda who, m=M: js(who, f"select video_entrar('{m}')")
    check("sin pase: no entra y no recibe la sesión", ent("rayo") == {"error": "sin_servicio"}, ent("rayo")); check("el de fuera tampoco", ent("ajeno") == {"error": "sin_servicio"} and fails("ajeno", f"select video_partido('{M}')", "sin permiso"))
    p = js("rayo", f"select video_partido('{M}')"); check("sabe que se está jugando, para que lo pida", p["vivo"]["hasta"] is None and p["incluye"] == [] and p["marcas"] == [] and S not in json.dumps(p), p)
    ok, o = pase(); check("la liga activa a un equipo", ok, o); PID = json.loads(o)["id"]
    check("no lo activa quien solo captura, el propio equipo ni otra liga", all(not pase(w)[0] for w in ("res", "rayo", "otro")) and not pase("otro", l=L2)[0])
    e = ent("rayo"); check("ese equipo entra", e.get("sesion") == S and e["pistas"] == ["video", "audio"], e); check("el rival, que no lo compró, no", ent("lobo") == {"error": "sin_servicio"} and inc("lobo") == [])
    check("la liga siempre lo ve", ent("ana").get("sesion") == S and len(inc("ana")) == 5); check("en otro partido suyo también vale", inc("rayo", M2) == ["vivo"] and ent("rayo", M2) == {"error": "no_hay"})
    pase(id=PID, partido=M2); check("un pase de un partido vale solo en ese", inc("rayo") == [] and inc("rayo", M2) == ["vivo"], (inc("rayo"), inc("rayo", M2)))
    check("un pase para un partido que no juega se rechaza", not pase(equipo=E["Lobos"], partido=M2)[0]); check("un equipo de otra liga se rechaza", not pase("otro", l=L2)[0])
    pase(id=PID, partido=None); val("srv", f"update video_pases set hasta='2026-01-31' where id='{PID}'"); check("vencido: deja de ver", inc("rayo") == [] and js("rayo", f"select video_latido('{M}','ve')") == {"fuera": True})
    val("srv", f"update video_pases set hasta=null, desde='2099-01-01' where id='{PID}'"); check("antes de empezar todavía no", inc("rayo") == [])
    val("srv", f"update video_pases set desde='2026-01-01' where id='{PID}'"); check("la lista de quién lo tiene la ve la liga, no el equipo", len(js("fin", f"select video_pases_de('{L}')")) == 1 and fails("rayo", f"select video_pases_de('{L}')", "sin permiso") and fails("otro", f"select video_pases_de('{L}')", "sin permiso"))
    val("srv", "update league_teams set status='removed' where club_id='c1'"); check("si la liga quita al equipo, se acabó", inc("ana") and ent("rayo") == {"error": "sin_servicio"}); val("srv", "update league_teams set status='approved' where club_id='c1'")
    val("srv", f"update members set status='pending' where user_id='{UID['rayo']}'"); check("quien no está aprobado en su equipo no ve", ent("rayo") == {"error": "sin_servicio"}); val("srv", f"update members set status='approved' where user_id='{UID['rayo']}'")

    print("Lo que se gasta y el tope")
    ent("rayo"); val("srv", f"update video_viendo set visto=now()-interval '60 seconds' where user_id='{UID['rayo']}'"); q("rayo", f"select video_latido('{M}','ve')"); g = float(val("ana", f"select (video_uso_de('{L}')->>'gb')::numeric"))
    check("un minuto a 1500 kbps suma 0.011 GB", abs(g - 0.01125) < .0006, g); val("srv", f"update video_viendo set visto=now()-interval '3 hours' where user_id='{UID['rayo']}'"); q("rayo", f"select video_latido('{M}','ve')"); check("un celular dormido no infla la cuenta", float(val("ana", f"select (video_uso_de('{L}')->>'gb')::numeric")) - g < .02)
    check("quien transmite ve cuántos hay", js("ana", f"select video_latido('{M}','emite')")["viendo"] >= 1); val("srv", "update video_uso set gb=950"); check("a los 950 GB ya no entra nadie nuevo: nunca se llega a pagar", ent("rayo") == {"error": "lleno"}); val("srv", "update video_uso set gb=1")

    print("Marcas y clips")
    mk = lambda who, i, m=M, **k: q(who, f"select video_marca('{m}','{J(**{**dict(id=i, tipo='gol', equipo='l', jugador='Beto', x=.9, y=.5, en=1798480000000, min=3), **k})}')"); I, I2 = str(uuid.uuid4()), str(uuid.uuid4())
    check("marca solo la liga", mk("res", I)[0] and not mk("rayo", I2)[0] and not mk("fin", I2)[0]); check("repetir la misma (sin señal) no la duplica", mk("res", I, jugador="Beto Ruiz")[0] and len(js("ana", f"select video_partido('{M}')")["marcas"]) == 1)
    check("datos raros se rechazan", not mk("ana", I2, tipo="<b>")[0] and not mk("ana", I2, x=7)[0] and not mk("ana", I2, equipo="z")[0]); ruta = f"{L}/{M}/{I}.mp4"
    cl = lambda who, r=ruta: q(who, f"select video_clip('{M}','{J(id=I, ruta=r, dura=21.5, peso=4000000, poster=None)}')"); check("el clip lo guarda la liga y en su lugar", cl("res")[0] and not cl("rayo")[0] and not cl("ana", f"{L2}/{M}/{I}.mp4")[0])
    val("srv", f"insert into storage.objects (bucket_id,name) values ('partidos','{ruta}')"); ve = lambda w: val(w, "select count(*) from storage.objects where bucket_id='partidos'")
    check("con «En vivo» no se bajan las jugadas", ve("rayo") == "0" and js("rayo", f"select video_partido('{M}')")["clips"] == []); pase(id=PID, incluye=["vivo", "clips"]); check("con jugadas, sí", ve("rayo") == "1" and len(js("rayo", f"select video_partido('{M}')")["clips"]) == 1, ve("rayo"))
    check("el rival, el de fuera y sin cuenta, no", all(ve(w) == "0" or "ERR" in ve(w) for w in ("lobo", "ajeno", "otro", "anon")), [ve(w) for w in ("lobo", "ajeno", "otro", "anon")])
    up = lambda w, n: q(w, f"insert into storage.objects (bucket_id,name) values ('partidos','{n}')")[0]; check("sube archivos solo la liga y solo a su carpeta", up("res", f"{L}/{M}/{I2}.mp4") and not up("rayo", f"{L}/{M}/{I2}.mp4") and not up("ana", f"{L2}/{M}/{I2}.mp4") and not up("ana", f"{L}/{M}/x.html"))
    check("borrar tampoco es de los equipos", (q("rayo", "delete from storage.objects where bucket_id='partidos'"), val("srv", "select count(*) from storage.objects where bucket_id='partidos'"))[1] == "2")
    en = lambda w, u: q(w, f"select video_enlace('{M}','{u}')"); check("enlace del partido completo: solo https y solo lo ve quien lo compró", en("ana", "https://drive.google.com/x")[0] and not en("ana", "javascript:alert(1)")[0] and not en("rayo", "https://x.mx")[0] and js("rayo", f"select video_partido('{M}')")["enlace"] is None and (pase(id=PID, incluye=["partido"]), js("rayo", f"select video_partido('{M}')")["enlace"])[1] == "https://drive.google.com/x")

    print("Cerrar")
    ab("ana"); check("en vivo sale en la lista del equipo y no en la de otros", js("rayo", "select video_en_vivo()") == [M] and js("ajeno", "select video_en_vivo()") == [] and js("toro", "select video_en_vivo()") == [])
    check("un equipo no puede cerrarla", fails("rayo", f"select video_cerrar('{M}')", "sin permiso")); pase(id=PID, incluye=["vivo"]); q("res", f"select video_cerrar('{M}')"); check("al terminar, quien veía se entera", js("rayo", f"select video_latido('{M}','ve')") == {"fin": True} and ent("rayo") == {"error": "no_hay"})
    check("quitar el pase quita el acceso", q("fin", f"select video_quita_pase('{L}','{PID}')")[0] and inc("rayo") == [])

    print("Quitarlo todo")
    ok, o = psql(f=QUITAR); check("video-quitar.sql se aplica", ok, o); quedan = val("srv", "select string_agg(p.oid::regprocedure::text, ',' order by 1) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where nspname='public'")
    check("la base queda como antes", quedan == antes and val("srv", "select count(*) from pg_tables where tablename like 'video%'") == "0" and val("srv", "select count(*) from pg_policies where policyname like 'partidos%'") == "0"); check("y lo de la liga sigue", val("srv", "select count(*) from league_matches") == "2"); ok, o = psql(f=QUITAR); check("quitar dos veces no truena", ok, o)
finally: stop()
sys.exit(0 if summary() else 1)
