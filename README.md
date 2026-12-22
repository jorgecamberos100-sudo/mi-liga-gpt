# Mi Liga

La página pública y el control de tu liga de fútbol amateur, en un solo lugar.
App web instalable (PWA), JavaScript simple sin compilación ni frameworks.

## Fase 1 (esta rama)

- Portada del producto, página pública de la liga sin cuenta (inicio, calendario,
  tabla, goleo, información y ficha del partido) y paneles por papel:
  organizador, delegado y jugador. Cada quien ve solo lo suyo.
- Liga de ejemplo «Liga La Central» en modo de prueba local: todo se guarda en
  el navegador y funciona sin señal después de la primera visita.
- Categorías versátiles: una liga puede mezclar categorías (A, B, C…), revolver
  partidos entre categorías y repartir los puntos a mano con motivo e historial.
  Tabla por categoría y tabla general.
- Claro y oscuro: sigue el modo del celular y trae opción manual
  Automático / Claro / Oscuro. El color de cada liga sale de su logo y recolorea
  toda la app al instante.
- Compartir por WhatsApp (resultado, jornada, tabla, invitación, registro y
  cobro) con enlace exacto de cada pantalla, sin servicio de pago.
- Sin planes, precios ni cobros de la app en esta fase. Sin registro obligatorio
  antes del valor: la página pública se ve sin cuenta.

## Cómo abrirla

Sirve la carpeta con cualquier servidor estático, por ejemplo:

```sh
python3 -m http.server 8765
```

y abre `http://localhost:8765/`. En GitHub Pages se publica igual, sin build.

## Estructura de la Fase 1

- `index.html`, `manifest.webmanifest`, `sw.js`, `icons/`: entrada e instalable.
- `app/config.js`: nombre del producto en un solo lugar y banderas
  (SMS preparado pero apagado, notificaciones apagadas, nube vacía = prueba local).
- `app/fase1/app.js`: pantallas y navegación por papel.
- `app/fase1/data.js`: liga de ejemplo determinista, fechas desde hoy.
- `app/league/categories.js`: motor puro de tabla/goleo/categorías y reparto de puntos.
- `styles/fonts.css`: Archivo variable en base64 (licencia OFL), sin CDN.
- `styles/app.css` + `DESIGN.md`: sistema de diseño claro/oscuro y color de liga.
- `tests/unit/test_categories.mjs`: pruebas del motor de categorías (`node`).

El motor anterior (base de datos, nube, planes, consentimiento y cálculos de
liga) se conserva intacto para la Fase 2, donde se conectará la base real,
la entrada con Google de verdad y la publicación definitiva. Los permisos se
validarán en la base de datos, nunca solo escondiendo botones.

Ver `docs/FASE1.md` para el reporte de entrega, herramientas aplicadas y
límites honestos de esta fase.
