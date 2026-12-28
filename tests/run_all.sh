#!/bin/sh
# Corre todas las pruebas: base de datos (PostgreSQL temporal), unitarias y de navegador (modo demo).
# Requiere: PostgreSQL 16, Node, Python con Playwright. Desde la raíz del repositorio: sh tests/run_all.sh
cd "$(dirname "$0")/.." || exit 1
fail=0
run() { echo "== $1"; shift; "$@" > /tmp/run_all.out 2>&1 || { fail=1; tail -15 /tmp/run_all.out; }; tail -1 /tmp/run_all.out; }
run "Sintaxis de módulos" sh tests/check_syntax.sh
run "Sin secretos" sh tests/check_secrets.sh
run "Versiones de librerías" sh tests/check_versiones.sh
run "Base de datos" python3 tests/db/test_db.py
run "Una liga con cuentas reales" env PUERTO_PRUEBA=5434 python3 tests/db/test_liga.py
run "La app conectada a la base" python3 tests/real/test_app_real.py
run "Poner otra liga" node tests/unit/test_otra_liga.mjs
run "Base de datos sin planes" python3 tests/db/test_sin_planes.py
run "Registro único e historial en la base" python3 tests/db/test_historial.py
run "Lo agregado por funciones en la base" python3 tests/db/test_funciones.py
run "Credenciales en la base" python3 tests/db/test_credencial.py
run "Seguridad de la base (dos pasos, tablas cerradas)" env PUERTO_PRUEBA=5436 python3 tests/db/test_seguridad.py
run "Copia de seguridad que se regresa completa" env PUERTO_PRUEBA=5437 python3 tests/db/test_respaldo.py
run "Cuentas reales sin señal" node tests/unit/test_sinsenal.mjs
run "Olvidé mi contraseña" node tests/unit/test_recupera.mjs
run "La página reparte lo público" node tests/unit/test_reparto.mjs
run "Formaciones" node tests/unit/test_forms.mjs
run "Botones de las hojas" node tests/unit/test_hojas.mjs
run "Posiciones y goleo" node tests/unit/test_standings.mjs
run "Reglas de la liga" node tests/unit/test_conf.mjs
# sancionados
run "Suspensión por tarjetas" node tests/unit/test_tarjetas.mjs
# reglamento
run "Reglamento escrito" node tests/unit/test_texto.mjs
# liguilla
run "Liguilla con ida, vuelta y global" node tests/unit/test_liguilla.mjs
# inscripciones
run "Solicitud de inscripción" node tests/unit/test_inscripcion.mjs
# semáforo
run "Quién puede jugar" node tests/unit/test_puede.mjs
# registro
run "Registro único" node tests/unit/test_personas.mjs
run "Código de la credencial" node tests/unit/test_qr.mjs
run "Saldos y CSV" node tests/unit/test_report.mjs
run "Lectura de actas" node tests/unit/test_ocr.mjs
run "Asistente de la liga" node tests/unit/test_chat.mjs
run "Grupos y eliminatorias" node tests/unit/test_bracket.mjs
run "Reportes imprimibles" node tests/unit/test_printout.mjs
run "Calificación y MVP" node tests/unit/test_rating.mjs
run "Planes de entrenamiento" node tests/unit/test_entrenamiento.mjs
run "Hora de la liga" node tests/unit/test_hora.mjs
run "Seguridad de la cuenta (intentos y dos pasos)" node tests/unit/test_seguridad.mjs
run "Orden del marcador" node tests/unit/test_marcador.mjs
run "Folio de por vida" node tests/unit/test_folio.mjs
run "Cámara: cara, centro y luz" node tests/unit/test_camara.mjs
run "Mesa: código de la credencial" node tests/unit/test_mesa.mjs
run "Registro con INE: solo nombre y fecha" node tests/unit/test_ine.mjs
run "Abrir sin internet" node tests/unit/test_sinred.mjs
run "Asistente: escribir y llamar" node tests/unit/test_asistente.mjs
run "Oído propio de la llamada (sin internet)" node tests/unit/test_oido.mjs
run "Video resumen de la jornada" node tests/unit/test_video.mjs
(sh tests/e2e/serve.sh >/dev/null 2>&1 &) ; sleep 1
for t in test_links test_regress test_team test_auth_google test_tournaments test_league_admin test_players test_public test_actas test_mobile test_integral test_formats test_reports test_entrenamiento test_franjas test_toque test_detalles test_historial test_funciones test_partido test_credenciales test_actas_servicio; do run "Navegador: $t" python3 tests/e2e/$t.py; done
pkill -f "puente.cjs . 8765" 2>/dev/null
[ $fail = 0 ] && echo "TODO EN VERDE" || echo "HAY FALLAS"; exit $fail
