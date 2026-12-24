# Herramientas libres que usa la plataforma

Todas se pueden usar en un producto que se vende. Ninguna manda las fotos a otro lado: trabajan en el mismo celular.

| Para qué | Herramienta | Licencia | De dónde se baja |
|---|---|---|---|
| Quitar el fondo de la foto del jugador | MediaPipe Tasks Vision (Google), versión 0.10.14 | Apache 2.0 | cdn.jsdelivr.net/npm/@mediapipe/tasks-vision |
| El modelo que reconoce a la persona en la foto | Selfie Segmenter de MediaPipe | Apache 2.0 | storage.googleapis.com/mediapipe-models |
| Leer el código de la credencial donde el celular no trae lector propio | jsQR | Apache 2.0 | cdn.jsdelivr.net/npm/jsqr |

Se bajan la primera vez que se usan y el celular las guarda (sw.js, caché «herramientas»). Si no hay internet y nunca se bajaron,
la foto se guarda tal como se tomó y el código se puede escribir a mano.

Apache 2.0 pide conservar el aviso de licencia y de autor de cada una; como se cargan desde su propio sitio, sin cambios, el aviso va con ellas.
Texto de la licencia: https://www.apache.org/licenses/LICENSE-2.0
