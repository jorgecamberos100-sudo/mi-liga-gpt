# Herramientas libres que usa la plataforma

Todas se pueden usar en un producto que se vende. Ninguna manda las fotos a otro lado: trabajan en el mismo celular.

| Para qué | Herramienta | Licencia | De dónde se baja |
|---|---|---|---|
| Quitar el fondo de la foto del jugador | MediaPipe Tasks Vision (Google), versión 0.10.14 | Apache 2.0 | cdn.jsdelivr.net/npm/@mediapipe/tasks-vision |
| El modelo que reconoce a la persona en la foto | Selfie Segmenter de MediaPipe | Apache 2.0 | storage.googleapis.com/mediapipe-models |
| Leer el código de la credencial donde el celular no trae lector propio | jsQR | Apache 2.0 | cdn.jsdelivr.net/npm/jsqr |

Al armar la página se copian junto con ella (herramientas/piezas.mjs, carpeta `local/`, con sus licencias en `local/LICENCIAS.txt`), así que el aparato las recibe de la misma dirección y no de esos sitios. Se bajan una vez y el aparato las guarda (sw.js, caché «herramientas»; ver docs/SIN-INTERNET.md). Si no hay internet y nunca se bajaron,
la foto se guarda tal como se tomó y el código se puede escribir a mano.

Apache 2.0 pide conservar el aviso de licencia y de autor de cada una; como se cargan desde su propio sitio, sin cambios, el aviso va con ellas.
Texto de la licencia: https://www.apache.org/licenses/LICENSE-2.0

## Tesseract.js (leer la INE en el registro y las actas)
- Qué hace: lee el texto de la foto de la INE en el mismo celular, para llenar nombre y fecha de nacimiento. La foto no sale del teléfono ni se guarda.
- De dónde: cdn.jsdelivr.net (tesseract.js 5.1.1) y su idioma español, que se descargan la primera vez.
- Licencia: Apache 2.0. Permite uso comercial.

## Whisper (el oído de la llamada sin internet)
- Qué hace: pasa a texto lo que se dice en la llamada, dentro del aparato, cuando no hay internet. El audio no sale ni se guarda.
- De dónde: Transformers.js 2.17.2 (cdn.jsdelivr.net, @xenova/transformers) y los modelos Xenova/whisper-tiny (celular) y Xenova/whisper-base (computadora) de huggingface.co.
- Licencia: Transformers.js, Apache 2.0; Whisper de OpenAI, MIT en su repositorio y Apache 2.0 en su página de modelos. Todas permiten uso comercial.
