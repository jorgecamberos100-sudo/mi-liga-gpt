# Encargos medibles de Mi Liga

Cada encargo se mide con un número, en un navegador de verdad, gratis en GitHub (repositorio público).
Corre solo en las ramas `claude/encargos*` (`.github/workflows/encargos.yml`) y el resultado queda en el registro del trabajo.

| Encargo | Qué mide | Cómo |
|---|---|---|
| 1. Velocidad | Lighthouse móvil, pantalla de 360x800, mediana de 5 corridas, página web (`?modo=web`) y app (`?modo=app`) | `lighthouse.sh`, `resumen-lh.mjs` |
| 2. Clics rápidos | Del toque al primer cambio en pantalla («responde») y a la sección quieta («lista»), mediana de 5 toques, con el procesador normal y 4 veces más lento | `medir.mjs` (clics) |
| 3. Roles | Qué ve el visitante, el encargado, el administrador y el jugador en las mismas 10 pantallas, y qué queda al salir | `medir.mjs` (roles) |
| 4. Datos | Tabla, partidos y goleo en pantalla contra `data/liga/reforma.json` | `medir.mjs` (datos) |
| 5. Captura | 10 resultados de prueba: la tabla y el goleo se mueven bien; corregir deja registro y no borra el partido | `medir.mjs` (captura) |
| 6. Sin errores | Errores de JavaScript y desplazamiento de lado en 40 pantallas, 360x800 y 1280x800, clara y oscura, web y app | `medir.mjs` (errores) |
| 7. Trabajo del encargado | Toques, listas y letras por partido, y un tiempo estimado de persona (1 s por toque, 2 s por lista, 0.35 s por letra, más lo que tarda la página) | `medir.mjs` (captura) |

Para medir solo una parte, el mensaje del cambio lleva `[solo:lh,captura]` (o `[solo:ninguno]`).
Para comparar versiones en la misma corrida: `[comparar:<commit>,<commit>]`.

El servidor de prueba (`servidor.cjs`) sirve el proyecto como Vercel: comprimido y con las cabeceras de `vercel.json`.

## Lo que ya se comparó (Lighthouse móvil, página web, 3 corridas)

| Versión | Rendimiento | Primera pintura | LCP | CLS |
|---|---|---|---|---|
| Antes de los encargos (7aede35) | 66 a 71 | 1.4 s | 14.2 s | 0.007 |
| Cancha sin esperar los datos, sin la foto del pasto moviéndose, foto de 1080 puntos (0966427) | 68 | 2.7 s | 7.1 s | 0.006 |
| Lo mismo sin la lista de 65 módulos (6862854) | 73 | 1.4 s | 6.5 s | 0.006 |
| Lo mismo con la letra sin detener la pintura (839f90b) | 72 | 1.7 s | 7.1 s | 0.006 |
