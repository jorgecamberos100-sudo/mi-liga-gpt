# Mucha gente a la vez (Grafana k6)

Mide cuánta gente aguanta la base real **usando solo ligas de prueba** (`prueba-nube-N`): los dos programas se niegan a correr contra otra liga.

- `prepara.mjs` entra con cuentas inventadas, arma el calendario completo de una temporada (272 partidos, la mitad ya jugados) y seis equipos.
- `carga.js` hace de visitantes (abren la página y ven dos torneos), equipos con su cuenta y encargados capturando resultados, cada quien con pausas como una persona. Si algo se atora, se para sola.
- Se corre poniendo `[carga:NN]` en el mensaje del cambio (usa las ligas NN a NN+3, sin estrenar, una por máquina de GitHub). Opciones en el mismo mensaje: `etapas=25,50,100,150 seg=45 pausa=10`, por máquina.

Cada conexión tiene un tope propio de 3,000 consultas públicas cada 10 minutos: por eso son cuatro máquinas y por eso la prueba es corta.

## Resultados (28-dic-2026, plan gratis de Supabase)

- 600 visitantes, 92 equipos y 8 encargados capturando, todos a la vez: 14,650 consultas, **ninguna falló**; la mitad contestó en 0.13 s o menos y 95 de cada 100 en menos de 0.4 s.
- 600 visitantes entrando **de golpe, en 8 segundos**, con lo público armándose para cada quien: se atoraba (esperas de 10 a 20 segundos). De ahí salió `public_cache`: lo público se arma una vez y se reparte.
