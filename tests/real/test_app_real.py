"""Levanta la base temporal, carga la liga y corre la app conectada a ella (tests/real/app_real.mjs). Uso: python3 tests/real/test_app_real.py"""
import os, sys, subprocess
os.environ.setdefault("PUERTO_PRUEBA", "5435"); AQUI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(AQUI, "..", "db"))
from harness import *
start(); r = 1
try:
    d = open(os.path.join(AQUI, "../../ligas/liga-reforma-tijuana/liga.json"), encoding="utf-8").read(); cod = val("srv", "select install_league('" + d.replace("'", "''") + "')")
    r = subprocess.run(["node", "--no-warnings", os.path.join(AQUI, "app_real.mjs")], env={**os.environ, "CODIGO": cod}).returncode
finally: stop(); sys.exit(r)
