# Mi Liga — Sistema de diseño (Fase 1)

Dirección aprobada por George el 2026-12-21 (imágenes `*premium*.webp`):
**ultra premium tipo Apple Sports / Nike Run Club**. Oscuro casi negro,
degradado sutil verde césped profundo, acentos dorados finos, sans
condensada gruesa en títulos, mucho aire, bordes redondeados, sombras
suaves, cero saturación, sin marco de iPhone.

La implementación vive en `styles/app.css`. Este documento es el contrato:
si algo en pantalla no se puede explicar con una regla de aquí, sobra.

---

## 1. Tokens de color

### Oscuro (`html[data-theme="dark"]`, dirección principal)

| Token | Valor | Uso |
|---|---|---|
| `--bg` | `#050807` | Fondo casi negro, nunca negro puro plano |
| `--bg-grad-a/b/c` | `#07120c` → `#050807`, halo `#0a1f14` | Degradado sutil verde césped profundo, de arriba |
| `--surface` | `#0c110e` | Tarjetas y listas |
| `--surface-2` | `#111713` | Parte alta del degradado de tarjeta, campos de pestañas |
| `--surface-3` | `#171f1a` | Encabezados de tabla, chips de resultado, interruptor apagado |
| `--surface-raised` | `#141b16` | Toast, segmento activo |
| `--ink` | `#f5f2ea` | Texto principal (porcelana cálida, no blanco duro) |
| `--ink-2` | `#d8dcd2` | Texto secundario fuerte, celdas |
| `--muted` | `#a9b4a6` | Texto de apoyo, siempre legible (nunca gris decorativo) |
| `--faint` | `#8b978a` | Solo iconos inactivos y placeholders |
| `--hairline` | blanco cálido 9% | Bordes hairline de 1px |
| `--hairline-strong` | blanco cálido 16% | Bordes que deben leerse (campos, ghost) |
| `--gold-line` | dorado 38% | Contorno dorado fino: pestaña activa, 1er lugar, goleador, credencial |
| `--shadow-soft/lift` | negro 36–42%, difuso amplio | Elevación casi invisible, sin brillo |

### Claro (`html[data-theme="light"]`, mismo sistema)

Fondo claro cálido `#f6f3ec`, superficies `#fffdf8`/`#fbf8f0`, tinta
`#14201a` (negro verdoso), apoyo `#4f6055`, hairlines en tinta 10–18%.
El verde profundo y el dorado fino se quedan; el dorado de texto baja a
`#8a6d2f` para que se lea con sol en la cancha. No es una inversión
automática: es el mismo sistema con otra luz.

El JS resuelve el tema (automático según el celular o manual) y pone
`html[data-theme="dark"|"light"]`. Sin JS, el CSS sigue
`prefers-color-scheme`. La app nunca diseña una sola versión fija.

### Marca fija (no cambia con la liga)

| Token | Oscuro | Claro | Uso |
|---|---|---|---|
| `--gold` | `#c9a45c` | `#8a6d2f` | Acento firma: títulos de sección, reglas finas, foco, 1er lugar |
| `--gold-soft` | `#d8bc82` | `#a5853f` | Dorado legible sobre oscuro (pestaña activa, goles) |
| `--green` | `#1d5c3d` | `#17573a` | Verde césped de marca |
| `--green-deep` | `#0c2e1f` | `#0c2e1f` | Fondos profundos: pestaña activa, barra sin conexión |
| `--danger` | `#e0655a` | `#b93a30` | Errores y acciones destructivas. **Fijo**: jamás toma el color de la liga |
| `--ok` / `--warn` | `#57b97e` / `#d9a84e` | `#1e7a46` / `#96690f` | Estados, siempre acompañados de texto |
| `--wa` | `#1f7a4d` | `#1c7a47` | WhatsApp sobrio, sin verde chillón |

### Color de liga variable

Cada liga recolorea la app al instante desde su logo:

- `--league`: color dominante del logo/escudo de la liga (lo pone el JS).
- `--league-ink`: `#ffffff` o `#000000`, el que el JS calcule con mejor
  contraste sobre `--league`. Nunca se adivina en CSS.

`--league` se usa **solo** donde la liga manda: botón principal
(`.btn-primary`), chip activo, interruptor encendido y un halo tenue en la
credencial. Todo lo demás (dorado, verde, peligro, superficies, texto)
queda fijo, para que la app se siga reconociendo como Mi Liga aunque la
liga sea roja, azul o amarilla. Si el color de la liga es muy claro, el
texto encima va en negro vía `--league-ink`; si es muy saturado, se usa
tal cual solo en el botón, nunca como fondo de pantalla.

---

## 2. Tipografía

**Archivo variable local** (`../fonts/Archivo-subset.woff2`,
`font-weight 100 900`, `font-stretch 62% 125%`). Sin CDN, sin Google
Fonts: la app funciona sin conexión y no filtra datos.

- **Títulos `.display`**: `font-stretch: 78%`, peso 800, tracking leve
  negativo (`-0.015em`), interlínea 1.04. Condensada gruesa tipo
  Apple Sports, no tipografía de videojuego.
- **Escala**: H1 `clamp(34px, 9vw, 52px)` · H2 `clamp(26px, 7vw, 36px)` ·
  H3 21px · cuerpo 16px · apoyo 14–15px · **mínimo absoluto 13px** en
  toda la hoja (etiquetas de navegación, insignias, nombres en cancha).
- **Títulos de sección** (`.section-title`): 13px, peso 750, tracking
  `0.14em`, mayúsculas, dorado. Es el único uso sistemático de
  mayúsculas; el resto del texto va en caja normal.
- **Números tabulares** (`font-variant-numeric: tabular-nums`) en tabla,
  marcador, KPI, goles, cantidades y metadatos de partido: las cifras no
  bailan al actualizarse.
- Campos de formulario a 16px: evita el zoom automático en iOS.

---

## 3. Espaciado, radios y proporciones

- **Espaciado** en escala de 4: 4 / 8 / 12 / 16 / 20 / 24 / 32 / 40 / 48 /
  64. Aire generoso entre secciones (24px en móvil, más en escritorio);
  la densidad se gana con jerarquía, no apretando.
- **Radios**: 10 (chico) · 16 (campos, filas) · 22 (tarjetas de lista) ·
  28 (tarjetas grandes, hero) · píldora (botones, chips, insignias).
  Radio grande = superficie importante; no todo lleva el mismo radio.
- **360px sin scroll lateral**: `overflow-x: hidden`, columnas con
  `minmax(0, 1fr)`, tabla con scroll horizontal interno contenido,
  asistencia pasa a una columna bajo 400px, relleno lateral 16px.
- **Botones mínimo 48px de alto** (principal 52px). `.btn-sm` reduce
  relleno y letra, nunca la altura táctil. Chips, pestañas, segmentos,
  enlace de regreso y botones de cantidad también ≥48px: se usa en la
  cancha, con sol, prisa y una mano.
- **Marcador `.score-num`: 48px** exactos, condensado peso 800.
- **Escudos `.shield` nunca deformados**: `aspect-ratio 4/5` fijo,
  `svg/img` al 100% con `object-fit: contain`. Tamaños: 28 / 44 / 72 /
  104px (`.sm` / base / `.lg` / `.xl`).
- **Safe areas**: `env(safe-area-inset-*)` en barra superior, barra
  inferior, contenido, hoja inferior y toast.
- **Escritorio ≥900px**: menú lateral izquierdo `.sidebar` fijo (264px),
  sin barra inferior, contenido `max-width: 1040px` centrado, KPI a
  4 columnas, hoja inferior centrada como diálogo.
- **Foco visible**: contorno dorado de 2px con desplazamiento en todo
  elemento interactivo. **Movimiento reducido**:
  `prefers-reduced-motion` apaga animaciones y transiciones.

---

## 4. Qué se aplicó de cada herramienta

Principios aplicados, nada instalado.

- **Taste — dirección de arte anti-genérico.** La identidad sale del
  fútbol nocturno real (césped profundo, luz de estadio, dorado de
  trofeo), no de una plantilla SaaS. Un solo momento héroe por pantalla
  (el escudo de la liga, el goleador con 14, el marcador), y el resto
  callado. Si una pantalla pudiera ser de cualquier app, está mal.
- **Refero / DESIGN.md de Apple** (`~/workspace/vdm-presencia/apple-design.md`).
  Tokens con nombre y rol, contención: un solo acento protagonista por
  vista, hairlines de 1px en vez de bordes gruesos, elevación casi
  invisible (sombra difusa amplia o nada), porcelana cálida en vez de
  blanco duro sobre oscuro, radios grandes solo en superficies
  importantes, tracking negativo leve en titulares.
- **Impeccable / Hallmark — lo que se evitó.** Nada de brillo neón ni
  resplandores, nada de degradados genéricos morados, nada de tarjetas
  redondeadas en serie sin jerarquía (las listas respiran sobre el fondo
  con hairlines; la tarjeta se usa cuando agrupa de verdad), nada de
  franjas laterales de color para marcar estado, nada de todo en
  mayúsculas, nada de gris ilegible, nada de emojis como iconos, nada de
  tarjetas dentro de tarjetas.
- **Power Design — proporciones.** Jerarquía por tamaño y peso antes que
  por color; aire como elemento de diseño; contraste verificado en ambos
  temas (texto de apoyo legible, dorado oscurecido en claro); consistencia
  de radios, alturas táctiles y escala tipográfica en toda la app.

---

## 5. Prohibidos (anti-diseño-IA)

1. Brillo neón, resplandores (`box-shadow` de color saturado) y degradados
   morados/azules genéricos.
2. Franjas laterales de color en tarjetas o filas para indicar estado.
   El estado se dice con texto e insignia, o con contorno completo fino.
3. Tarjetas redondeadas en serie sin jerarquía, y tarjetas dentro de
   tarjetas. Si todo es tarjeta, nada es importante.
4. Todo en mayúsculas. Solo títulos de sección e insignias cortas.
5. Gris ilegible: ningún texto por debajo de `--muted`, ningún tamaño
   menor a 13px.
6. Emojis como iconos. Iconos SVG de trazo fino, dorados o en tinta.
7. Marco de iPhone o de cualquier teléfono en la interfaz o en la
   portada. `.phone-preview` es solo la pantalla, sin bisel.
8. Más de un botón principal por pantalla. `.btn-primary` (color de liga)
   manda; `.btn-ghost` acompaña; `.btn-wa` solo para WhatsApp.
9. Color de liga como fondo de pantalla o en textos largos. Solo botón
   principal, chip activo, interruptor y halo tenue de credencial.
10. Escudos deformados, fotos estiradas, marcadores que cambian de ancho.
11. Sombras duras o elevación teatral. Sombra suave y amplia, o hairline.
12. Saturación: ningún color chillón fuera del escudo de cada equipo.
    El verde de WhatsApp también va sobrio.

---

## 6. Clases (contrato con la app)

Definidas todas en `styles/app.css`, con estados `hover` (solo con
puntero), `active` y `disabled` donde aplica:

- **Layout**: `.app-shell .sidebar .side-brand .side-nav .main .topbar
  .topbar-title .content .bottom-nav .nav-item(.active) .fab-space`
- **Marca/hero**: `.hero .hero-badge .display .league-head .league-logo
  .example-tag .phone-preview .feature-row`
- **Navegación interna**: `.tabs .tab(.active) .segmented .seg(.active)
  .back-link`
- **Tarjetas/listas**: `.card .card-flat .list .list-row .list-main
  .list-title .list-sub .chev .kpi-grid .kpi .kpi-num .kpi-label
  .pending-row .section-title .section-head`
- **Partidos**: `.fixture .fixture-teams .fixture-team .fixture-vs
  .fixture-meta .shield(.sm,.lg,.xl) .score .score-num .score-sep
  .live-dot .result-chip`
- **Tabla/goleo**: `.table-wrap .table .pos .pos-first .pts .row-detail
  .scorer-hero .scorer-rank .avatar(.lg) .goals-big`
  (columna de equipo: `th.team-col` / `td.team-col` + `.team-cell`)
- **Botones/formas**: `.btn .btn-primary .btn-ghost .btn-wa .btn-danger
  .btn-block .btn-sm .chip(.active) .badge(.gold,.danger,.ok,.warn)
  .field .label .input .select .textarea .hint .error-text .switch-row
  .stepper .step-dot(.active,.done) .qty .qty-btn`
- **Equipo/cancha**: `.pitch .pitch-line(.frame,.halfway,.center-circle,
  .box-top,.box-bottom) .player-dot .player-photo .player-name
  .player-num .attend-grid .attend-col .credencial .cred-head`
  (`.player-dot` se posiciona con `left/top` en % desde el HTML)
- **Estados**: `.empty .skeleton .toast .sheet-backdrop .sheet
  .offline-bar .divider .gold-rule .sr-only .print-area`
- **Utilidades mínimas**: `.muted .small .strong .center .row .spacer
  .mt .mb`

Notas de uso: `.example-tag` marca la liga de ejemplo con honestidad
(borde punteado, texto claro). `.gold-rule` es la firma dorada: una por
pantalla, máximo. Al imprimir (credenciales, actas) solo sale
`.print-area` y el contenido, sin navegación.
