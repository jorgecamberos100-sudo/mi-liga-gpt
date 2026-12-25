"""Seguridad de la base: todas las tablas cerradas por reglas, nadie vacía tablas, y la verificación en dos pasos
para administradores (de liga y de equipo). Uso: python3 tests/db/test_seguridad.py"""
import sys, json
sys.path.insert(0, __import__("os").path.dirname(__file__))
from harness import *

def con_codigo(who, sql):   # como si la persona hubiera entrado con su código de dos pasos (aal2)
    ok, o = psql(f"set role authenticated; set request.uid='{UID[who]}'; set request.aal='aal2'; {sql}")
    return o.replace("SET\n", "").replace("SET", "").strip() if ok else "ERR: " + o

start()
try:
    ana, beto = user("ana", "ana@x.com"), user("beto")
    print("Base cerrada")
    check("todas las tablas tienen reglas por fila (RLS)", psql("select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r' and not c.relrowsecurity")[1] == "0")
    tablas = psql("select string_agg(c.relname, ' ') from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r'")[1].split()
    check("hay tablas que revisar", len(tablas) > 30, len(tablas))
    malas = [t for t in tablas for r in ("anon", "authenticated") if psql(f"select has_table_privilege('{r}', 'public.{t}', 'TRUNCATE')")[1] == "t"]
    check("nadie desde la app puede vaciar una tabla (TRUNCATE)", not malas, malas[:5])
    check("vaciar una tabla falla también al intentarlo", fails("anon", "truncate public.league_players", "permission denied") and fails("beto", "truncate public.payments", "permission denied"))
    check("un visitante no lee jugadores de la liga", val("anon", "select count(*) from league_players") in ("0", "") or fails("anon", "select count(*) from league_players"))
    check("las funciones con permisos especiales fijan su ruta de búsqueda", psql("select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.prosecdef and not exists (select 1 from unnest(coalesce(p.proconfig,'{}')) x where x like 'search_path=%')")[1] == "0")
    check("repetir el archivo deja todo igual", psql(f=SCHEMA)[0] and psql("select has_table_privilege('anon', 'public.league_players', 'TRUNCATE')")[1] == "f")

    print("Verificación en dos pasos")
    L = val("ana", "select create_league('Liga Dos Pasos')")
    check("sin dos pasos activados, el encargado administra como siempre", val("ana", f"select is_league_admin('{L}')") == "t")
    psql(f"insert into auth.mfa_factors (user_id, status) values ('{ana}', 'unverified')")
    check("un código empezado y no confirmado no cambia nada", val("ana", f"select is_league_admin('{L}')") == "t")
    psql(f"update auth.mfa_factors set status = 'verified' where user_id = '{ana}'")
    check("ya activada: solo con contraseña NO administra", val("ana", f"select is_league_admin('{L}')") == "f")
    check("ya activada: solo con contraseña no crea invitaciones", fails("ana", f"select create_invite('{L}','x')", "sin permiso"))
    check("ya activada: solo con contraseña no maneja a los administradores", fails("ana", f"select league_admins_list('{L}')", "sin permiso"))
    check("ya activada: con su código sí administra", con_codigo("ana", f"select is_league_admin('{L}')") == "t")
    check("con su código crea invitaciones", len(con_codigo("ana", f"select create_invite('{L}','Temporada')")) == 14)
    check("el código de otra persona no le sirve a nadie más", val("beto", f"select is_league_admin('{L}')") == "f" and con_codigo("beto", f"select is_league_admin('{L}')") == "f")
    t = json.loads(val("beto", "select create_team('Los Halcones', 7)"))
    c, e = t.get("club") or t.get("club_id"), t.get("team") or t.get("team_id")
    if c and e:
        check("administrador de equipo sin dos pasos administra", val("beto", f"select is_admin('{c}','{e}')") == "t")
        psql(f"insert into auth.mfa_factors (user_id, status) values ('{beto}', 'verified')")
        check("administrador de equipo con dos pasos: sin código no", val("beto", f"select is_admin('{c}','{e}')") == "f")
        check("administrador de equipo con dos pasos: con código sí", con_codigo("beto", f"select is_admin('{c}','{e}')") == "t")
    else:
        check("se creó el equipo de prueba", False, t)
finally:
    stop()
sys.exit(0 if summary() else 1)
