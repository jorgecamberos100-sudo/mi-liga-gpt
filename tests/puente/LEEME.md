# Pruebas de navegador sin instalar un navegador

Las pruebas de `tests/e2e` están escritas para Playwright. Donde no se puede instalar, este puente las corre tal cual en
cualquier navegador que ya esté abierto (también el de un celular):

1. `node tests/puente/puente.cjs . 8765` sirve el proyecto y el puente.
2. Abrir `http://localhost:8765/puente` en el navegador y dejarlo abierto.
3. `sh tests/puente/correr.sh` corre todas y deja el resultado en `/tmp/e2e.txt`. Con nombres (`test_team test_links`) corre solo esas.

`playwright/async_api.py` imita lo que usan las pruebas: manda cada paso al puente y la página lo hace dentro de un marco.
Dos direcciones solo existen aquí: `/con-planes/` es el mismo proyecto con los planes encendidos y sin la liga cargada (la mayoría de las
pruebas empiezan de cero y también revisan los planes, aunque la liga no los vea), y `/sin-cuentas/` es la página sin base de datos.
