# Mucha gente a la vez (Grafana k6)

Mide cuánta gente aguanta la base real **usando solo ligas de prueba** (`prueba-nube-N`): los dos programas se niegan a correr contra otra liga.

- `prepara.mjs` entra con cuentas inventadas, arma el calendario completo de una temporada (272 partidos, la mitad ya jugados) y seis equipos.
- `carga.js` hace de visitantes (abren la página y ven dos torneos), equipos con su cuenta y encargados capturando resultados, cada quien con pausas como una persona. Si algo se atora, se para sola.
- Se corre poniendo `[carga:NN]` en el mensaje del cambio (usa las ligas NN a NN+3, sin estrenar, una por máquina de GitHub). Opciones en el mismo mensaje: `etapas=25,50,100,150 seg=45 pausa=10`, por máquina.

Cada conexión tiene un tope propio de 3,000 consultas públicas cada 10 minutos: por eso son cuatro máquinas y por eso la prueba es corta.

## Resultados (28-dic-2026, plan gratis de Supabase)

- 600 visitantes, 92 equipos y 8 encargados capturando, todos a la vez: 14,650 consultas, **ninguna falló**; la mitad contestó en 0.13 s o menos y 95 de cada 100 en menos de 0.4 s.
- Los mismos 700 entrando **de golpe, en 8 segundos, con la base en reposo** (07:48 UTC, ya con las correcciones de abajo): ningún visitante esperó más de 2.5 s. Los equipos con cuenta y los encargados sí lo sintieron en el arranque: hasta 15 s. En esos primeros 35 s fallaron 570 de 4,530 peticiones; en los 27 s siguientes, **0 de 3,720**.
- Antes de corregir se atoraba por completo (esperas de 20 s). No era que la máquina gratis se cansara: después de cuatro horas de descanso pasó igual. Lo que lo resolvió: `public_cache` (lo público se arma una vez), topes sin fila, y sobre todo que la página que reparte (`cloudflare/proteger.js`) mande **una sola** pregunta aunque su copia esté vieja; antes, con la copia vieja, preguntaban todos a la vez.
- El arranque lento de las cuentas es probablemente porque la base en reposo tiene casi todas sus conexiones cerradas y las abre todas juntas (no está medido por separado). Desde entonces la app vuelve a pedir sola lo que solo se lee (`app/reparto.js`); la prueba de carga no incluye esos reintentos.
- El reparto se midió con una copia de `proteger.js` en cada máquina de prueba, no dentro de Cloudflare.
