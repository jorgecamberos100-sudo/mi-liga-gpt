#!/bin/sh
# Servidor local para las pruebas en navegador (puerto 8765), desde la raíz del repositorio.
cd "$(dirname "$0")/../.." && exec node tests/puente/puente.cjs . 8765
