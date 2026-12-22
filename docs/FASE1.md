# Mi Liga — Reporte de Fase 1

Diseño aprobado por George el 2026-12-21 (imágenes premium: oscuro casi negro,
verde césped profundo, dorado fino, sans condensada). Esta fase entrega la app
completa en modo de prueba local, lista para enseñarse en un celular.

## Herramientas aplicadas (principios, sin instalar nada)

Orden registrado: Taste construye → DESIGN.md referencia → Impeccable
pule/audita → Playwright prueba. Ninguna está instalada como skill en este
entorno y Taste traía auditorías de seguridad mixtas: no se instaló nada.

- **Taste (dirección de arte):** dirección anti-genérico tomada de las imágenes
  aprobadas; jerarquía editorial deportiva, mucho aire, un solo acento dorado,
  nada de plantilla de tarjetas en serie sin jerarquía.
- **Refero / DESIGN.md:** sistema de tokens tipo Apple (contención, hairlines,
  elevación casi invisible, un acento) adaptado al verde/dorado aprobado.
  Contrato escrito en `DESIGN.md` del repo.
- **Impeccable + Hallmark (auditoría anti-diseño-IA):** se auditó cada pantalla
  contra brillo neón, degradados genéricos, franjas laterales de color
  (0 en el CSS), todo en mayúsculas, gris ilegible, emojis como iconos y
  tarjetas dentro de tarjetas. La primera ronda de capturas marcó títulos de
  sección en mayúsculas doradas y pestañas desbordadas a 360px: corregido.
- **Power Design (checklist):** jerarquía, aire, contraste, consistencia y
  proporciones revisadas pantalla por pantalla (360px sin scroll lateral,
  botones de 48px, marcador de 48px, texto mínimo 13px, cuerpo 16px).
- **Playwright:** capturas reales 360×800 de cada pantalla en oscuro, claves en
  claro, tableta y escritorio; recorrido completo automatizado (ejemplo, tabla,
  goleo, organizador captura 2–1 con reparto manual, tabla se mueve, WhatsApp,
  delegado con alineación 2-3-1 de 7, jugador confirma Voy, cambio de
  nombre/colores recolorea, tema claro manual, crear liga en 4 pasos, registro
  de menor pide tutor). Primera carga local medida: ~0.5 s.

## Pieza 3D premium (solo portada)

- **Three.js** (herramienta 3D de la lista de George) solo en la portada/entrada,
  donde vende. Nada de 3D en pantallas de trabajo (tabla, capturar, plantel).
- Escudo de liga verde/dorado con balón facetado y laurel fino, procedural
  (`app/fase1/hero3d.js`), luz suave de estudio, sin neón, rotación sutil que
  responde al arrastre con el dedo y respeta «reducir movimiento» del celular.
  Claro y oscuro con el mismo sistema; colores desde la marca de la liga.
- Carga diferida: Three.js se importa desde CDN (jsDelivr, versión fija
  0.160.0) después de pintar la portada, para no frenar la primera carga
  (medida local con Playwright: portada útil en ~0.53 s oscuro / ~0.58 s claro,
  360×800, sin scroll lateral, botón principal de 52px).
- Respaldo: el escudo SVG se ve mientras carga y si WebGL, el CDN o la señal
  fallan, la portada queda completa igual. Límite honesto: la primera visita
  necesita señal para bajar Three.js del CDN; después el service worker lo
  guarda en caché y el 3D abre sin señal. Sin señal en la primera visita se
  ve el escudo SVG, no una pantalla rota.
- **img2threejs y Scroll World no se usaron**: img2threejs cuesta 80–180 mil
  tokens por reconstrucción y Scroll World exige generar video con costo;
  la pieza procedural con Three.js da el acabado premium sin ese gasto.

## Estándar base de apps (George, 2026-12-21)

- Cumplido: Google un toque como principal (demo en Fase 1), sesión persistente,
  cerrar sesión y borrar cuenta en Ajustes, PWA instalable con icono/nombre,
  safe areas, acomodo celular/tableta/escritorio, claro/oscuro automático y
  manual con contraste AA verificado en pares clave, rejilla de 8, botones 48px,
  una acción principal por pantalla, Archivo (encargo específico) con escala
  fija y números tabulares, un set de iconos de línea, paleta corta,
  transiciones cortas con respeto a reducir movimiento, vibración ligera al
  tocar, estados vacío/error/sin señal/éxito y esqueleto al cargar,
  confirmación antes de borrar/rechazar con deshacer, WhatsApp donde aplica,
  listas por partes, nombres para lector de pantalla, teclado en tabla,
  español de México, pesos $1,250.00 MXN, aviso de privacidad accesible,
  sin claves en código, ninguna notificación al abrir.
- Preparado apagado: acceso con celular y código por SMS
  (`SMS_AUTH_ENABLED = false` en `app/config.js`, no se envía nada).
- Fase 2: Google real, nube con respaldo, permisos validados en base de datos,
  notificaciones con permiso en su momento, publicación definitiva.

## Versatilidad de categorías

Categorías por torneo, equipo en una categoría, partidos entre categorías y
tres modos de puntos: cuentan normal, no dan puntos, o reparto manual por
partido con motivo obligatorio e historial. Tabla por categoría y general.
La liga de ejemplo trae Categoría A y B mezcladas en el mismo calendario y un
partido cruzado ya capturado con reparto manual. Pruebas en
`tests/unit/test_categories.mjs` (12 pruebas).

## Límites honestos

- Modo de prueba local: los datos viven en el navegador de cada quien. La base
  real, Google de verdad y Cloudflare Pages son Fase 2.
- La objeción del delegado funciona en el ejemplo; en Fase 2 necesita su
  función en la base (hoy solo la registra la liga).
- Las fotos de jugadores son iniciales; la foto real llega con la base.
- El motor anterior se conserva intacto en el repo para Fase 2; las pantallas
  de Fase 1 son nuevas y no dependen de él en tiempo de ejecución.

## Verificación de entrega (2026-12-22)

- Recorrido Playwright re-corrido de principio a fin a 360×800: entrada
  (primera carga local ~0.8 s), ejemplo, tabla general y por categoría, goleo,
  organizador captura 2–1 en partido entre categorías con reparto manual y
  motivo, tabla se mueve, delegado con alineación 2-3-1 de 7, jugador confirma
  Voy, claro/oscuro manual, recolor al guardar marca. Sin errores JS y sin
  scroll lateral.
- Proporciones corregidas tras mirar capturas: encabezado de liga compacto en
  fila (antes héroe repetido que empujaba la tabla), goleadores en dos
  columnas, tabla con columnas fijas sin cortar PTS ni nombres.
- Pruebas: sintaxis y sin-secretos en verde; unitarias del motor intactas en
  verde (bracket 20, chat 25, entrenamiento 44, OCR 21, printout 8, rating 24,
  report 9, standings 19, forms) + categorías 12. No se corrieron en esta
  entrega las suites de base de datos ni e2e del motor anterior (las pantallas
  nuevas no dependen de él en tiempo de ejecución); quedan para la revisión.
