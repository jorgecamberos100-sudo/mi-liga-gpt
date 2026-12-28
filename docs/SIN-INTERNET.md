# Mi Liga sin internet

**Una visita con internet en cada aparato basta.** Después la página y la app funcionan completas sin señal: secciones, recorrido de la cámara, paneles,
alineación, captura, lectura de la hoja y de la INE, credenciales, quitar el fondo, mesa del partido, impresión, imagen para Facebook, video con voz, asistente y llamada.

## Cómo queda guardado
1. `sw.js` guarda la página, las fotos y el recorrido al abrirla.
2. `app/sinred.js` empieza unos segundos después, sin quitarle velocidad a la primera carga: baja lo que falta, una herramienta a la vez y solo cuando nadie está tocando,
   y **prueba cada una en ese aparato** (lee un letrero, dice una palabra, recorta una foto…).
3. Al pie de cada pantalla un renglón dice cuánto lleva y, al final, **«Listo para usarse sin internet»**.
4. Las herramientas salen de la misma dirección que la página, en partes de 4 MB: si se corta la bajada, sigue donde se quedó.
5. En cada visita se revisa que siga completo. Si el navegador borró algo por falta de espacio, o salió una versión nueva, se vuelve a completar solo.

Son unos 200 MB por aparato. Por eso no se le baja a cualquiera que entra a ver la tabla: solo a quien abre el panel de la liga (y a todos mientras es la versión de presentación).
Con datos del celular o ahorro de datos no empieza solo: sale el botón «Guardar ahora».

## Lo que sí necesita internet
- Publicar en Facebook, mandar un WhatsApp y abrir el mapa: abren otro sitio. La imagen, el texto y el video se arman y se guardan sin señal; los enlaces avisan en lugar de dar error.
- Con cuentas reales, que lo capturado en un aparato aparezca en los demás.

## La llamada
Con internet, el oído y la voz son los del navegador, como siempre. Sin internet entran los guardados: Whisper entiende la voz y, si el aparato no trae una voz en español propia, habla Piper.
El audio no sale del aparato ni se guarda.

## Cómo se prueba
`tests/revision/sin-internet.html?haz=piezas`, `?haz=funciones` y `?haz=recorre` cortan la red dentro de `sw.js` y usan la página completa solas.
`tests/revision/hojas.html` mide la lectura de la hoja.
