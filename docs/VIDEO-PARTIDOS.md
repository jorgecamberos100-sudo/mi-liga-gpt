# Video de los partidos (preparado y apagado)

La liga transmite sus partidos con un celular y le vende el servicio a sus equipos. Incluye transmisión en vivo, grabación completa, jugadas cortadas solas, resumen, estadísticas, mapa de tiros y las jugadas de cada jugador. Sirve en la página y en la app.

Mientras `FUNCIONES.videoPartidos` esté en `false` (app/config.js) no se ve, no se descarga y `#/video` no abre.

## Encenderlo
1. **Base de datos:** correr `supabase/video.sql` después de `supabase/schema.sql`. Se puede repetir. Crea las tablas `video_*`, sus funciones y el espacio privado `partidos`. Se quita con `supabase/video-quitar.sql` (borra lo guardado).
2. **Transmisión:** en Cloudflare, Realtime, crear una aplicación SFU. En el Worker poner `VIVO_APP` (su identificador), `VIVO_SECRETO` (**como secreto**, nunca en el repositorio) y `BASE` = `{"url":"…","key":"clave pública"}`. Sin esas tres, `/api/vivo/` contesta «apagado».
   - No se ha comprobado si Cloudflare pide tarjeta al crear la aplicación. Si la pide, no seguir: la regla es costo cero sin tarjeta.
3. **Interruptor:** `videoPartidos: true` en `app/config.js` **y** `const VIDEO_PARTIDOS = true` en `sw.js` (la prueba `test_sinred` avisa si no coinciden). Subir el número de `CACHE`.
4. **Aviso de privacidad:** decir que los partidos se graban y se transmiten a los equipos que tienen el servicio, y pedir permiso del papá o la mamá en categorías de menores.
5. Probar con dos celulares de verdad y una cancha antes de cobrar.

Para apagarlo: regresar el paso 3. Lo guardado no se pierde.

## Cómo está hecho
| Pieza | Qué hace |
|---|---|
| `app/video-partido/camara.js`, `seguir.js` | Cámara, marcador encima y toma que sigue el movimiento (recorta la imagen; el celular va fijo en un tripié) |
| `grabar.js`, `guardado.js` | Graba en partes de 3 minutos que se enciman, dentro del celular; si se cierra la app no se pierde lo anterior |
| `cortar.js` | Corta jugadas sin volver a comprimir, junta el partido completo y arma resúmenes, dentro del celular |
| `vivo.js`, `cloudflare/vivo.js` | Transmisión por Cloudflare Realtime. El servidor pregunta a la base antes de entregar nada; no existe un enlace que se pueda pasar |
| `marcas.js`, `analisis.js` | Reloj, marcador, posesión, estadísticas, gráfica y mapa |
| `datos.js`, `supabase/video.sql` | Paquetes, precios, qué equipo lo tiene y hasta cuándo |
| `pantallas.js`, `cancha.js` | Pantallas de la liga, del equipo, del jugador y de quien graba; «Traer video de otra cámara» |

Quién puede: transmite y marca quien tiene permiso de resultados; cambia precios y activa equipos quien tiene permiso de finanzas; ve solo el equipo que lo tiene vigente.

## Límites
- **Transmisión:** 1,000 GB gratis al mes en toda la cuenta; después cobran 0.05 dólares por GB. Un partido de 95 minutos gasta por persona que lo ve 0.6, 1.1 o 2.1 GB según la calidad. A los 950 GB ya no entra nadie nuevo. Es una cuenta propia aproximada, sumada cada minuto; el dato oficial está en el panel de Cloudflare.
- **Datos del celular que transmite:** lo mismo que gasta una persona que ve.
- **Jugadas:** Supabase gratis guarda 1 GB, entre 100 y 170 jugadas. Conviene borrar las del torneo pasado. También regala 5 GB de descarga al mes: alcanza para ver jugadas unas 600 veces al mes (de 6 a 9 MB cada una). Es el primer tope que se va a sentir si varios equipos lo usan.
- **Partido completo:** se queda en el celular que grabó (1.5, 2.9 o 5 GB según la calidad). Se comparte con su enlace de Google Drive.
- **No usar YouTube para lo que se cobra:** sus reglas para programadores (III.F.3) prohíben cobrar por ver un video de YouTube puesto dentro de otra página.

## Pruebas
`node tests/unit/test_video_partido.mjs` y `PUERTO_PRUEBA=5438 python3 tests/db/test_video.py`; las dos van en `tests/run_all.sh`.

## Al unirlo con las cuentas reales
Se aplica casi solo. Hay cuatro choques chicos, todos de «dejar las dos cosas»: `app/config.js` (agregar `videoPartidos: false` a la línea de esa rama), `cloudflare/proteger.js` (dejar las dos rutas), `tests/run_all.sh` y `tests/unit/test_sinred.mjs` (dejar la versión de esa rama y agregarle `|| apagado(f)`).
