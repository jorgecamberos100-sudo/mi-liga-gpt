> **Documento viejo.** Se guarda como historia. Lo que vale hoy está en `AGENTS.md`: la rama es `claude/cloudflare` y publica Cloudflare, no GitHub Pages.

# Revisión de la página de la Liga Reforma Tijuana

Sigue estas instrucciones de principio a fin y responde siempre en español, con palabras sencillas.

## Qué se revisa

La rama `claude/liga-reforma` de este repositorio: una página web de la liga que, instalada en el celular, funciona como app. No revises `main` ni las demás ramas: son versiones anteriores. `GEMINI.md` y `README.md` describen la versión anterior; para rutas y pantallas manda lo que dice este archivo.

## Reglas

- **No cambies el código.** No corrijas nada, no toques esta rama ni ninguna otra, no unas ramas y no abras solicitudes de cambio.
- Lo único que puedes subir es tu reporte, como se explica en «Cómo entregarlo».
- No des por probado algo que solo leíste. Si no lo abriste y lo usaste, dilo.
- No copies claves ni datos personales en el reporte: di en qué archivo y línea están.

## Cómo abrir la página

No hay que instalar ni compilar nada. Desde la carpeta del proyecto, en la rama `claude/liga-reforma`:

```
python3 -m http.server 8765
```

- Página web: `http://localhost:8765/index.html?modo=web`
- Como si estuviera instalada: `http://localhost:8765/index.html?modo=app`
- Varios tamaños a la vez: `http://localhost:8765/tests/vista.html?p=390x844:web:w/inicio,390x844:app:w/inicio`
- Computadora: `http://localhost:8765/tests/vista.html?p=1440x900:web:w/inicio`

Todo vive en ese navegador: no hay base de datos conectada y nada de lo que captures sale de ahí. Para empezar de cero, borra los datos del sitio.

Entrar con cuentas de prueba, con un toque y sin contraseña: `#/w/entrar`, y luego Encargado de la liga, Administrador de equipo o Jugador.

## Qué probar

Haz todo en tres tamaños: celular (390 x 844), tableta (820 x 1180) y computadora (1440 x 900). En celular, también con `?modo=app`.

1. **Recorrido completo.** Toca cada botón, opción, pestaña y enlace de la página: Torneos, Resultados, Equipos, Goleo, Información y Entrar; la barra azul con los tres torneos y, en computadora, la lista que despliega cada uno; el menú propio de cada torneo (Resumen, Liga, Resultados, Goleo, Equipos, Sancionados); la ficha de un equipo; Inscripciones, Patrocinadores, pie de página, compartir, ubicación y menú de tres rayas. Anota lo que no responda, lleve a otro lado o se vea cortado.
2. **El recorrido de la cámara** (`app/reforma/escena.js`).
   - Al tocar una opción en el inicio, la cámara baja de la cancha al balón y la sección aparece al llegar. Al volver al inicio, sube. Dura poco más de un segundo.
   - Revisa que no brinque al arrancar ni al terminar, que no se quede en negro, que tocar la pantalla lo adelante y que tocar varias opciones muy rápido no lo trabe.
   - En la página web, entre una sección y otra no hay video: pasan tres franjas de color. En la app la cámara se queda en el pasto.
   - Si la app abre directo en un panel, primero se ve la cancha desde arriba y de ahí baja.
   - El fondo es una sola foto que llena toda la pantalla: a ras de pasto en las secciones y los paneles, y la toma aérea en el inicio y en la alineación. No debe haber franja, corte ni bloque negro, ni al llegar ni al bajar.
   - En la alineación, los jugadores van sobre la misma foto aérea que está de fondo.
   - Versión clara: está lista pero apagada (faltan las tomas de día). Por ahora todos ven la oscura, tenga como tenga el aparato.
   - Al llegar a cada sección y a cada panel deben verse la portería y el balón completos y con luz, arriba del contenido. En las pantallas de trabajo de los paneles la toma va más chica, junto al título.
   - El recorrido debe correr completo también con «reducir movimiento», con ahorro de batería y con ahorro de datos. Si el aparato no deja reproducir el video, la página dibuja los mismos cuadros desde `video/cuadros-a.bin` y `cuadros-b.bin`. Pruébalo sobre todo en Chrome de Android.
   - Fallas a propósito con `tests/vista.html`: la última parte de cada pantalla acepta `p` (no deja correr el video), `r` (red lenta), `d` (ahorro de datos), `n` (no llega el recorrido) y `t` (toque apenas aparece). Ejemplo: `tests/vista.html?p=390x844:web:w/inicio::1::rpt`
3. **Cada tipo de cuenta.** Entra como liga, como equipo y como jugador. Usa cada sección de su panel: crear, editar y borrar lo que se pueda. Recarga y revisa que se haya guardado.
4. **Alineación** (`#/muestra/principal/alineacion`).
   - Como administrador: cambia de formación, mueve jugadores con el dedo o el ratón, cambia un jugador por otro, vacía la cancha, restablece posiciones y recarga.
   - Sube el escudo del equipo con imágenes redondas, alargadas y con fondo blanco. Debe verse pintado en el pasto, y los nombres deben seguir leyéndose. Quítalo y revisa que desaparezca.
   - Como jugador: debe ver la alineación y el escudo, sin poder cambiarlos.
5. **Letras.** Tamaño y contraste sobre la foto, los paneles y los botones. Nombres largos sin encimarse ni cortarse.
6. **Velocidad y peso.** Cuánto pesa la primera carga, cuánto tarda en verse el inicio con datos móviles simulados y si algo se descarga sin usarse.
7. **Sin red.** La página guarda en el celular todo lo del inicio desde la primera visita (`sw.js`). Abre el inicio una sola vez, espera unos segundos, corta la red y ábrela de nuevo como página y como app: deben abrir las dos, con sus secciones, su letra y el recorrido en cuadros. `node tests/servidor.cjs . 4000` y luego `http://localhost:4000/corte` hace esa prueba sola.
8. **Errores.** Revisa la consola del navegador y las peticiones de red en cada pantalla.
9. **Pruebas automáticas.** Corre `sh tests/run_all.sh`. Necesita Node, PostgreSQL 16 y Python con Playwright. Si no puedes instalar un navegador para Playwright, `tests/puente/LEEME.md` explica cómo correr las mismas pruebas en uno que ya esté abierto. Si falta algo para correrlas, dilo.

La liga que se ve al entrar es la versión de presentación: la enciende `MUESTRA` en `app/config.js`.

## Seguridad

- Busca claves, contraseñas o datos personales en los archivos y en el historial.
- Lee `supabase/` (tablas y permisos) y `app/cloud.js`, y comprueba qué puede ver y cambiar cada tipo de cuenta: liga, administrador de equipo, jugador y alguien sin cuenta. Señala cualquier caso en que uno pueda ver o cambiar lo de otro.
- Revisa lo que se puede subir (escudos y fotos) y los textos que escribe la gente: que no permitan meter código en la página.

## Lo que no es una falla

- Los espacios de Inscripciones y Patrocinadores que llevan al Facebook de la liga: están listos para que la liga los llene (campos `inscripciones` y `patrocinadores` de `data/liga/reforma.json`).
- «Reducir movimiento» no quita el recorrido: es a propósito.
- Datos que la liga todavía no ha publicado: partidos de vuelta, sancionados, plantillas y escudos de los equipos. Donde faltan salen avisos o iniciales.
- Que se entre sin contraseña con cuentas de prueba, y que el equipo «Equipo de muestra» y sus jugadores no sean reales.
- Que lo capturado se guarde solo en ese navegador.

## El reporte

Escribe `REPORTE-ANTIGRAVITY.md` con esto:

1. **Resumen:** en tres líneas, cómo está la página y qué es lo más urgente.
2. **Fallas,** de la más grave a la más leve. En cada una:
   - dónde está (pantalla, tamaño y archivo);
   - los pasos para verla;
   - qué pasa y qué debería pasar;
   - qué tan grave es: impide usarla, estorba o es un detalle;
   - el arreglo que sugieres, sin aplicarlo.
3. **Resultado de las pruebas automáticas:** cuáles pasaron, cuáles no y por qué.
4. **Velocidad:** los números que mediste.
5. **Lo que no pudiste probar** y por qué.

## Cómo entregarlo

Crea una rama nueva llamada `antigravity/revision-1` a partir de `claude/liga-reforma`, agrega solo el archivo `REPORTE-ANTIGRAVITY.md` y súbela. No cambies ningún otro archivo.

Si no puedes subirla, escribe el reporte completo en tu respuesta para poder copiarlo.
