"""Copia de seguridad: se saca cifrada, se regresa en una base vacía y se comprueba que tenga todo.
Uso: python3 tests/db/test_respaldo.py   (los guiones son herramientas/respaldo.sh y herramientas/comprobar-respaldo.sh)"""
import sys, os, json, tempfile, subprocess
os.environ.setdefault("PUERTO_PRUEBA", "5437")
sys.path.insert(0, os.path.dirname(__file__))
from harness import *
RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
url = lambda db: f"postgresql://postgres@/{db}?host={SOCK}&port={PORT}"
def corre(guion, *args, **env):
    r = subprocess.run(["sh", os.path.join(RAIZ, "herramientas", guion), *args], capture_output=True, text=True, env={**os.environ, **env})
    return r.returncode, (r.stdout + r.stderr).strip()

start()
try:
    user("ana", "ana@x.com"); user("beto")
    L = val("ana", "select create_league('Liga Respaldo')")
    for i in range(3): val("ana", f"select create_invite('{L}','Temporada {i}')")
    val("beto", "select create_team('Los Halcones', 7)")
    d = tempfile.mkdtemp()
    c, o = corre("respaldo.sh", d, BASE=url("t"), CLAVE="una frase de prueba bastante larga")
    check("se saca la copia", c == 0, o); print("   ", o)
    copia = [os.path.join(d, f) for f in os.listdir(d) if f.endswith(".dump.gpg")]
    check("la copia queda cifrada (no se lee sin la frase)", copia and b"Liga Respaldo" not in open(copia[0], "rb").read() and b"ana@x.com" not in open(copia[0], "rb").read())
    conteo = open(os.path.join(d, "conteo.txt")).read()
    check("el conteo incluye las tablas de la app y las cuentas", "public.leagues 1" in conteo and "auth.users 2" in conteo and "public.league_invites 3" in conteo, conteo[:300])
    psql("create database vacia", db="postgres")
    c, o = corre("comprobar-respaldo.sh", copia[0], os.path.join(d, "conteo.txt"), PRUEBA=url("vacia"), CLAVE="una frase de prueba bastante larga")
    check("la copia regresa completa en una base vacía", c == 0, o); print("   ", o)
    check("lo regresado se puede leer: la liga y su encargada", psql("select l.name || ' / ' || u.email from leagues l join league_admins a on a.league_id = l.id join auth.users u on u.id = a.user_id", db="vacia")[1] == "Liga Respaldo / ana@x.com")
    check("lo regresado conserva las reglas por fila", psql("select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r' and not c.relrowsecurity", db="vacia")[1] == "0")
    psql("create database vacia2", db="postgres")
    c, o = corre("comprobar-respaldo.sh", copia[0], os.path.join(d, "conteo.txt"), PRUEBA=url("vacia2"), CLAVE="frase equivocada")
    check("con la frase equivocada no abre", c != 0, o)
    with open(os.path.join(d, "conteo.txt"), "a") as f: f.write("public.inventada 9\n")
    psql("create database vacia3", db="postgres")
    c, o = corre("comprobar-respaldo.sh", copia[0], os.path.join(d, "conteo.txt"), PRUEBA=url("vacia3"), CLAVE="una frase de prueba bastante larga")
    check("si falta algo, la comprobación lo dice", c != 0 and "NO COINCIDE" in o, o[:200])
finally:
    stop()
sys.exit(0 if summary() else 1)
