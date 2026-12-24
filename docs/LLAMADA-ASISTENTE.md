# Llamada al asistente automático (Parte 2)

Botón **«Llamar al asistente»** en la página pública de la liga: se abre una pantalla de
llamada, la persona habla desde su celular o computadora (sin marcar ningún número y sin
pagar minutos) y un asistente automático responde por voz con la información **pública**
de esa liga. Es el modo A de `docs/ASISTENTE-LLAMADAS.md`, ya implementado.

## Archivos (el commit)

| Archivo | Qué es |
|---|---|
| `app/llamada/index.js` | Botón con carga diferida. Es lo único que se importa al pintar la página. |
| `app/llamada/pantalla.js` | Pantalla de llamada: voz (Web Speech es-MX), transcript, interrumpir, colgar, modo escribir. |
| `app/llamada/llamada.css` | Estilos de la pantalla; solo variables que ya existen (`--ink`, `--panel`, `--raise`, `--line`, `--fg/--tx`, `--muted`, `--red`, `--red-soft`, `--naranja`, `--ok`), así sigue sola el claro/oscuro y los colores de cada liga. |
| `app/llamada/respuestas.js` | Motor puro de respuestas: amplía `localAnswer` de `app/chatbot.js`. Sin DOM, sin red, sin guardar nada. |
| `tests/unit/test_llamada.mjs` | Pruebas puras: fuzzy de equipos, intenciones, privacidad. |
| `docs/LLAMADA-ASISTENTE.md` | Este documento. |

Ningún archivo existente se modifica. La pantalla, el motor y el CSS se descargan recién
cuando alguien pica el botón (import dinámico), así que la carga inicial no crece.

## Cómo se monta

Lo monta quien pinta la página pública, pasándole una función que devuelve el contexto
**al picar** (datos públicos frescos de esa liga):

```js
const { montarBotonLlamar } = await import("./llamada/index.js"); // ruta según quién importe
montarBotonLlamar(el, () => ({ datos, liga }));
// o directo, sin botón:  abrirLlamada({ datos, liga })
```

- `datos` es el `d` público de siempre: `{ tournament, teams: [{id, name}], matches:
  [{home_id, away_id, status, home_goals, away_goals, starts_at, venue, round}], events,
  adjust, scorers, goleo }`.
- `liga` es contexto de la liga **solo si ya está publicado** en su página:
  `{ nombre, telefono, whatsapp, ubicacion, costos, inscripcion, contacto,
  torneos: [{ nombre, equipos: ["Rayos", …] }] }`. Lo que la liga no publicó se deja
  fuera: el asistente dice que no lo tiene publicado y ofrece el teléfono/WhatsApp
  publicado, sin inventar cifras ni números.

Del contexto se toma una lista blanca de campos (`contextoPublico` en `respuestas.js`):
aunque el objeto traiga datos de delegados, finanzas o notas, se descartan ahí y nunca
pueden salir en una respuesta. Igual que el chat: solo datos públicos, nunca datos de
jugadores, documentos, finanzas ni sanciones.

## Qué responde

Horario y cancha del próximo partido (de un equipo o de la liga), equipos de cada
categoría, cómo inscribirse, costos y contacto si están publicados, ubicación de la
cancha, y todo lo que ya respondía el chat (tabla, posición, últimos resultados, goleo,
campeón, reglamento de puntos). Los nombres de equipos se reconocen aunque el
reconocimiento los oiga mal (Levenshtein + parecido fonético: «los rallos», «loboz»,
«deportivo korona»). Si no entiende o no tiene el dato, lo dice y ofrece el contacto
publicado; tras dos veces sin entender aparecen botones con preguntas comunes.

## La llamada, paso a paso

1. Al picar el botón se abre la pantalla con el aviso y el botón **Llamar**. El
   micrófono **no** se abre todavía.
2. Al picar **Llamar** se pide el micrófono y el saludo dice que es un **asistente
   automático** de la liga. Aviso visible antes de llamar: *«Tu voz puede enviarse a
   Google o a Apple, según tu navegador, para convertirla en texto. Esta página no
   graba ni guarda la llamada ni la conversación.»*
3. Voz en español (es-MX): se elige la mejor voz del aparato (es-MX, luego es-419 /
   es-US / es, con preferencia por voces de Google, Microsoft y Apple).
4. Se puede interrumpir con el botón **Interrumpir** o hablando («espera…», o
   simplemente preguntando otra cosa). Hay botón **Repetir** y también entiende
   «repite». La conversación se ve escrita (transcript) en la misma pantalla.
5. Si el navegador no reconoce voz, si no dan permiso al micrófono o si el
   reconocimiento falla, la **misma pantalla** pasa a escribir la pregunta y responde
   en voz alta si el aparato puede (si no, en pantalla).
6. **Colgar** apaga micrófono y voz y borra la conversación de la pantalla. Nada se
   guarda: sin `localStorage`, sin red, sin grabación.

Accesibilidad: diálogo modal con foco atrapado y `Esc` para colgar, estados anunciados
(`role="status"` / `role="log"`), botones e input de 44px o más, foco visible, y
animación apagada con `prefers-reduced-motion`. Tope de preguntas por llamada: el mismo
`LIMITS.perSession` del chat.

## `CHAT.server`: listo pero apagado

`app/config.js` trae `CHAT = { server: "" }` y así se queda. `respuestas.js` solo **lee**
esa configuración (`estadoServidor()`); esta parte **no implementa ninguna llamada de
red**: con el servidor vacío responde el motor local, y si algún día se llena, la llamada
seguirá respondiendo en local hasta que el servicio se implemente a propósito (ver
`docs/ASISTENTE.md`).

## Límites (honestos)

- **Navegador:** el reconocimiento de voz (`SpeechRecognition`) funciona bien en Chrome
  de Android y computadora. En iPhone/iPad (Safari) el soporte es limitado o nulo según
  la versión: ahí la pantalla cae sola al modo escribir + voz de respuesta. La síntesis
  de voz (TTS) sí está en casi todos.
- **Internet:** en Chrome el reconocimiento manda el audio a Google para pasarlo a
  texto (por eso el aviso); sin conexión puede fallar y se pasa a escribir. En aparatos
  Apple puede procesarlo Apple. La página en sí no graba ni guarda nada.
- **Eco:** con bocina, el asistente puede oírse a sí mismo; se filtra lo que coincide
  con lo que está diciendo, pero en ambientes ruidosos la interrupción por voz puede
  fallar. El botón **Interrumpir** siempre funciona. Con audífonos va mejor.
- **Voces:** la calidad depende del aparato; si no hay voz en español, se usa la voz por
  defecto con `lang="es-MX"`.
- **Datos:** responde solo con lo publicado que se le pasa. Horarios sin fecha u hora
  publicada se dicen «por publicar». No es un número de teléfono real (eso es el modo B,
  opcional y con costo, en `docs/ASISTENTE-LLAMADAS.md`) y por WhatsApp no se pueden
  contestar llamadas de voz con un bot.

## Cómo quitarlo

Borrar `app/llamada/`, `tests/unit/test_llamada.mjs` y este documento, y quitar la
llamada a `montarBotonLlamar` de donde se haya montado. Nada más depende de estos
archivos: el chat (`app/chatbot.js`) y el resto de la app quedan como estaban.

## Pruebas

```bash
node --check app/llamada/index.js && node --check app/llamada/pantalla.js && \
node --check app/llamada/respuestas.js && node tests/unit/test_llamada.mjs
```

Las pruebas cubren el motor puro (fuzzy, intenciones, privacidad, servidor apagado). La
voz, el micrófono, la interrupción y el claro/oscuro se prueban a mano en un celular
real (Chrome Android y Safari iPhone) antes de anunciar la función.
