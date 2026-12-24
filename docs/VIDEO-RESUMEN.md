# Video resumen de la jornada (Parte 1)

Módulo autónomo en `app/video/`, carga diferida: nada de esto se descarga
hasta que el encargado toca el botón y la pantalla hace
`const { abrirVideo } = await import("./video/index.js")`.

```js
abrirVideo({ liga, torneos, torneoActual, alCompartirImagen });
// liga: L de archivo() · torneos: [T, ...] ya cargados · torneoActual: T|null
// alCompartirImagen(tipo, T): opcional; p. ej. compartir.js abrir(tipo, T)
```

Alcance: toda la liga, una división/categoría o una jornada.
Corrección de George (2026-12-23): **no se dibujan escenas nuevas**. El
video captura las vistas que la página ya muestra —encabezado, tarjeta de
resultados, tabla, goleo, pie— con sus estilos reales (`captura.js` clona
el DOM con estilos computados y lo pasa a imagen en el navegador) y hace
recorrido con zoom, acercamiento y resaltado naranja sobre la fila que
importa (primer resultado, goleador, líder, último con respeto, próximo
partido). Si una tarjeta no está en pantalla, tabla/goleo usan el lienzo
que ya arma `app/compartir.js`; si ni eso se puede, la escena muestra la
portada real y se avisa. Lo que no existe se salta; nunca se inventa. Guion editable (una línea por escena). Canvas vertical
720×1280 o 1080×1920, 30 fps, 30–60 s. Preview con Compartir
(`navigator.share` con archivo), Guardar, Copiar texto e imagen siempre.
Nada se publica solo y nada sube a la nube: todo se arma en el navegador.

Privacidad de menores: el nombre del goleador solo sale si
`liga.permiteMenoresPublicos === true` o `jugador.menor !== true`; la foto
además exige `jugador.fotoPublica === true` siempre. Sin permiso se muestra
equipo y goles, sin nombre ni foto.

## Archivos

| Archivo | Qué hace |
|---|---|
| `app/video/index.js` | UI (overlay propio, variables `--azul`/`--naranja` con respaldo), avance/cancelar, preview |
| `app/video/datos.js` | Puro: alcance, resumen, privacidad, plan/duración de escenas |
| `app/video/guion.js` | Puro: guion desde datos reales, texto para compartir |
| `app/video/captura.js` | Captura las tarjetas reales de la página (clon DOM + estilos) y la matemática de cámara/zoom |
| `app/video/escenas.js` | Recorrido/zoom/resaltado sobre las capturas + subtítulo del guion |
| `app/video/musica.js` | Música y efectos generados con WebAudio (composición propia, sin derechos), volumen y ducking bajo la voz |
| `app/video/voz.js` | Voz opcional Piper, **pieza intercambiable** (ver licencias) |
| `app/video/codificar.js` | Mediabunny por CDN (MP4 avc/aac) → respaldo MediaRecorder → imagen + aviso claro |
| `tests/unit/test_video.mjs` | Tests puros de datos/guion/privacidad/duración |

## Licencias (verificadas 2026-12-23; no es asesoría legal)

- **Mediabunny** (`mediabunny@1.66.2`, CDN jsDelivr, carga diferida):
  **MPL-2.0**. Uso comercial permitido; si se modifica su código, esos
  archivos se comparten bajo MPL-2.0. Aquí no se modifica ni se incluye en
  el repo: se importa por CDN al generar. Ojo: codificar AAC/AVC depende de
  WebCodecs del navegador; si el navegador no puede, se cae al respaldo.
- **Motor Piper actual** (`OHF-Voice/piper1-gpl`): **GPL-3.0-or-later**.
  El repo original `rhasspy/piper` era MIT y está archivado; no confundirlos.
- **Paquete web** `@mintplex-labs/piper-tts-web@1.0.5`: declara **MIT** en
  su `package.json`, pero su fonemizador (`@diffusionstudio/piper-wasm`)
  contiene **espeak-ng, GPL-3.0-or-later**. El conjunto no es "MIT limpio".
- **Voz `es_MX-ald-medium`**: su `MODEL_CARD` dice dataset con **Unlicense**,
  pero Piper **no otorga licencia sobre las voces** y la cadena de
  entrenamiento es dudosa: fine-tune de `davefx`, a su vez derivado de
  `lessac`, cuyo dataset es solo para investigación (versiones recientes
  dicen reentrenada desde una base CC0). Además el propio proyecto advierte
  que el dataset parece audio de vlog sin permiso claro del hablante.
  **Uso comercial de esta voz: no confirmado.**
- Música/efectos: generados por código propio en `musica.js`; sin archivos
  ni derechos de terceros.

Por eso la voz es opcional, apagada por defecto, con aviso de descarga
(~63 MB la voz + ~29 MB de runtime la primera vez; queda en el navegador)
y vive solo en `voz.js`: si falla o no convence la licencia, el video sale
con música + textos, y quitarla es borrar ese archivo y su import dinámico.

## Límites honestos

- Piper en navegador no se probó en un celular real en esta parte: el
  paquete web es un fork con cadena de mantenimiento débil, su peer
  `onnxruntime-web` puede fallar al cargarse por CDN (`+esm`), y en
  navegadores sin OPFS/WASM la descarga puede repetirse o fallar. Todo eso
  cae al modo sin voz, no rompe el video.
- Mediabunny necesita WebCodecs con encoder AVC y AAC: Chrome/Edge de
  Android y escritorio suelen poder; Safari/iOS es irregular. Respaldo
  MediaRecorder graba en tiempo real (tarda lo que dura el video) y puede
  salir WebM en vez de MP4; se avisa en pantalla. Si nada funciona, se
  entrega la imagen y un aviso claro.
- 1080×1920 a 30 fps por 60 s es pesado para celulares modestos: el
  predeterminado es 720×1280.
- La captura DOM (SVG foreignObject) puede fallar en Safari viejo o con
  imágenes de otro origen: esa escena cae a la portada real con aviso, y
  si ni la portada se captura, se entrega la imagen de siempre con aviso.
- Si el goleador va oculto (menor sin permiso) no se captura la tarjeta de
  goleo porque trae su nombre: se enfoca a su equipo en la tabla.

## Quitar este commit

Es un commit aparte y autónomo: `git revert <hash>` lo quita completo.
Ningún archivo existente se tocó en esta parte; conectar el botón que llama
`abrirVideo` es trabajo de la parte siguiente.
