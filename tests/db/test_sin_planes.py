"""Sin planes (como se entrega): un equipo recién creado, en una base sin liga cargada, guarda colores, finanzas, pagos y votos, sin límites ni precios.
Uso: PUERTO_PRUEBA=5435 python3 tests/db/test_sin_planes.py"""
import sys, json, os
sys.path.insert(0, os.path.dirname(__file__))
from harness import *

start()
try:
    user("ana"); user("beto"); user("intruso")
    e = json.loads(val("ana", "select create_team('Los Nuevos', 7)")); c, t = e["club"], e["team"]
    ent = json.loads(val("ana", f"select entitlement('team','{c}/{t}')"))
    check("el equipo nuevo trae todas las funciones", {"themes", "finance", "ratings"} <= set(ent["features"]), ent)
    check("sin límites y sin precios", ent["limits"] == {} and not any(k.startswith("price") for k in ent), ent)
    check("puede tener más de un equipo", "segundo" in val("ana", "select create_team('Segundo', 11)"))
    colores = json.dumps({"bg": "#050506", "panel": "#0e0e11", "raise": "#18181d", "line": "#2c2c34", "text": "#ffffff", "muted": "#b6b6c0", "primary": "#ff7800", "primarySoft": "#ff9a45", "onPrimary": "#0a0a0a"})
    r = val("ana", f"select set_theme('{c}','{t}','{colores}'::jsonb,'escudo','franjas')"); check("guarda sus colores", not r.startswith("ERR") and "#ff7800" in val("srv", f"select club from club_docs where id='{c}'"), r)
    fin = json.dumps({"cuota": 350, "liga": [{"label": "Inscripción", "costo": 2500}]})
    r = val("ana", f"select save_finance('{c}','{t}','{fin}'::jsonb)"); check("guarda sus finanzas", not r.startswith("ERR") and "finance" in val("srv", f"select data::text from team_docs where club_id='{c}'"), r)
    p1, p2 = (val("ana", f"select add_player('{c}','{t}','{n}','{i}','DC')") for i, n in enumerate(("Beto", "Caro"), 1))
    val("beto", f"select join_team('{c}','{t}','{p1}','Beto')"); val("srv", f"update members set status='approved' where user_id='{UID['beto']}'")
    r = val("beto", f"insert into payments (club_id,team_id,user_id,player_id,kind,amount) values ('{c}','{t}','{UID['beto']}','{p1}','cuota',350)"); check("un jugador manda su pago", not r.startswith("ERR"), r)
    r = val("beto", f"insert into attr_votes (club_id,team_id,voter,target,vel,tir,pas,reg,def,fis) values ('{c}','{t}','{UID['beto']}','{p2}',8,7,6,7,5,8)"); check("un jugador califica a otro", not r.startswith("ERR"), r)
    check("quien no es del equipo no puede nada de eso", fails("intruso", f"select set_theme('{c}','{t}','{colores}'::jsonb,'escudo','franjas')", "sin permiso") and fails("intruso", f"select save_finance('{c}','{t}','{fin}'::jsonb)", "sin permiso")
          and fails("intruso", f"insert into attr_votes (club_id,team_id,voter,target,vel,tir,pas,reg,def,fis) values ('{c}','{t}','{UID['intruso']}','{p2}',1,1,1,1,1,1)"))
    psql("create or replace function public.planes_activos() returns boolean language sql immutable as 'select true'")
    check("si algún día se prenden los planes, los límites vuelven", fails("ana", "select create_team('Tercero', 7)", "máximo"))
    ok = summary()
finally: stop()
sys.exit(0 if ok else 1)
