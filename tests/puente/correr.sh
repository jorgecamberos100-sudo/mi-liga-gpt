#!/bin/sh
# Corre las pruebas de tests/e2e en el navegador que tenga abierto /puente. Resultado en /tmp/e2e.txt
cd "$(dirname "$0")/../.." || exit 1
[ $# = 0 ] && set -- $(ls tests/e2e/test_*.py | sed 's|.*/||; s|\.py$||')
: > /tmp/e2e.txt
for t in "$@"; do echo "== $t" >> /tmp/e2e.txt; PYTHONPATH=tests/puente PYTHONDONTWRITEBYTECODE=1 timeout 600 python3 "tests/e2e/$t.py" >> /tmp/e2e.txt 2>&1; echo "-- salida $?" >> /tmp/e2e.txt; done
echo FIN >> /tmp/e2e.txt
