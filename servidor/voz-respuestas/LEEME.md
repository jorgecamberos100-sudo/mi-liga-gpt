# Respuestas del asistente grabadas con la voz de la liga

La voz elegida por Metra el 28-dic es la muestra 15 (VoxCPM2, Apache-2.0, clonando la voz de referencia que él mandó, de una persona que según él dio permiso). VoxCPM2 es muy pesado para un celular (2 mil millones de parámetros), así que las respuestas se **graban de antemano** en un servidor y la página solo las reproduce (`app/asistente/clon.js`), también sin internet.

## Cómo se graba
1. Servir la página (`node tests/servidor.cjs . 4000`) y sacar las respuestas de hoy: `node servidor/voz-respuestas/preguntas.mjs http://localhost:4000/ respuestas.json`
   (frases fijas, las 6 preguntas comunes, costos, teléfono, categorías, y por categoría y por equipo: tabla, goleo, próximos, resultados, cuándo juega, cómo le fue, en qué lugar va).
2. Grabar lo que falte: `VOZ_REF=ref.wav VOZ_REF_TEXTO="lo que dice" python servidor/voz-respuestas/grabar.py respuestas.json data/voz`
   Solo graba lo nuevo (cada grabación se llama por la huella del texto), y si se corta sigue donde quedó.
3. Publicar `data/voz/` con la página.

El audio de referencia NO va en el repositorio (es público).

## Medidas (28-dic, servidor de 4 núcleos, sin tarjeta de video)
Unas 150 respuestas distintas con los datos de hoy; ~1 s de voz tarda ~8 s en grabarse. Todo de cero: ~2 h. Al cambiar una jornada cambian unas 20-40 respuestas: ~15-30 min. Cada respuesta pesa ~40-80 KB.

## Lo que falta para que se regrabe solo
Hace falta una máquina que corra los pasos 1-3 cuando cambian los datos. Gratis y sin tarjeta: GitHub Actions (el repositorio ya usa) — gratis sin límite mientras el repositorio sea público; si se vuelve privado, 2,000 minutos al mes gratis (alcanza para ~60 jornadas). Para eso el audio de referencia tendría que guardarse como secreto de GitHub (cifrado), un paso de una sola vez. No está hecho.

## Respuestas que no están grabadas (preguntas libres)
No encontré forma gratis y razonable de decirlas al momento con esta voz: en el celular no corre, y un servidor gratis sin tarjeta (por ejemplo un Space gratuito de Hugging Face, 2 núcleos) tardaría alrededor de un minuto por respuesta, y habría que subir la voz a ese servicio. Por eso, si una respuesta no está grabada, la voz dice: "Esta respuesta todavía no la tengo grabada en voz. La tienes escrita en la pantalla." Nunca dice una respuesta distinta a la que está escrita.
