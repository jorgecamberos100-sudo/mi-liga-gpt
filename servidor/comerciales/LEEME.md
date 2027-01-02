# Comerciales de la liga (hechos con código)

Tres plantillas verticales de 1080 x 1920 para redes, hechas con HyperFrames. No usan fotos ni servicios de paga.

| Carpeta | Comercial | Voz |
|---|---|---|
| `c1` | Esto es la liga | Cabina |
| `c2` | Semifinales, ida y vuelta | Estadio |
| `c3` | La temporada y la gran final | Cancha |

## Cómo se arma para una liga

1. Se copia `ligas/reforma.json` con el nombre de la otra liga: nombre, ciudad, escudo, lema, dos colores y el archivo con sus datos.
2. `python herramientas/arma.py <liga>` llena textos, fechas, marcadores, tabla, goleo y voz, y pinta escenas, jugadores, balón y trofeo con los colores de la liga. El escudo se usa tal cual. Si faltan las fechas o la final ya pasó, se detiene y no inventa nada.
3. `python herramientas/grabar.py salida/<liga> <referencias>` graba solo las frases nuevas con la voz clonada.
4. `herramientas/haz.sh salida/<liga>/c1` acomoda las escenas al ritmo de la voz y mezcla voz, música y efectos.
5. `herramientas/saca.sh salida/<liga>/c1 video.mp4` saca el video final.

La música de `data/musica/comercial-*.m4a` es solo para comerciales de partidos o eventos por venir. La voz del asistente no se usa aquí.

## Hacerlo solo, sin costo

`automatico.yml.ejemplo` trae los pasos para que GitHub los arme gratis en este repositorio público. Está apagado: para encenderlo se copia a `.github/workflows/` y se necesita el secreto `VOZ_CLAVE`. Mientras tanto no hace nada ni toca la página.

## De qué está hecho

- `comun/motor.js`: letras que vuelan, bloques, cortes, papel rasgado, red, panal y barrido de cámara.
- `comun/balon.js`: el balón en 3D, dibujado con código.
- `figuras/`: jugadores y trofeo propios. Se hacen con `jugadores/` (cuerpos de MakeHuman, dominio público, con Blender). Solo hay que correrlo para agregar una pose.
- `herramientas/sonido.py`: barridos, golpes y rayones hechos con números, y la mezcla.
- Letras: Big Shoulders Display y Barlow Condensed (licencia libre OFL).

## Videos de un clic (dentro de la página)

El botón **Generar contenido** (`pantalla.js`) va junto a los de compartir tablas y tiene dos botones: Comercial y Noticiero. Al tocar uno se arma. El estilo, la voz y el día los decide la plataforma y van rotando; solo se puede cambiar el formato (vertical de inicio) y la división (toda la liga de inicio). **Mi semana** es un acceso aparte en el panel. Todo se arma en el aparato de quien lo toca, sin servidor y sin costo.

- Escenas: `c1` a `c8` (vertical) con su pareja a lo ancho `c1h` a `c8h` (mismo guion, voces y tiempos, otro acomodo; `estudio.js` toma la `h` sola cuando el formato es horizontal), `c9` y `c10` (golf y enfrentamientos estilo NFL; los dos formatos, medidas con `v(vertical, horizontal)`) y `n3` (noticiero, los dos formatos). `c11` a `c14`, `n1` y `n2` se conservan, pero no entran al turno (`fuera: true` en `guion.js`). Escenas extra: `ACTOS` y `armar` en `guion.js` escogen dos por video según los datos que haya, y `comun/motor4.js` las dibuja con el traje de cada estilo. Al cambiar una hay que correr `node servidor/comerciales/herramientas/plataforma.mjs`, que las pasa a `app/video/estudio/plantillas/`.
- Revisión de encuadre (`tests/revision/encuadre.*`): arma cada video sin grabarlo y avisa si un dato se sale de la pantalla, se encima con otro, queda tapado o pierde una letra cuando la toma ya está quieta. Correrla después de cambiar una escena: `PUPPETEER=… CHROME=… node tests/revision/encuadre.mjs [estilos] [momentos] [nombres] [vueltas] [procesos]`, o abrir `tests/revision/encuadre.html?todo` en cualquier navegador. En las escenas: `lim: [izq, der]` pone los topes de un letrero contando su inclinación; `adorno` marca una letra de fondo que no es dato; `detras`, una palabra que va detrás del jugador a propósito; `M.viajes` y `M.salto`, los tramos en que la cámara se mete en las letras.
- Guion del noticiero: `app/video/estudio/redaccion.js` revisa cada partido y la temporada, les pone peso y escribe las diez noticias al momento, sin inteligencia artificial de paga y sin inventar.
- Clips con transparencia (escudos, entradas oficiales, números): `clips.js` lee los `.bin` de `data/estudio/escudos` y `data/estudio/noticiero` (H.264, el color y la máscara en el mismo cuadro).
- Escudo entero: `herramientas/entero.py` completa la palabra REFORMA en los clips que venían cortados por los lados y abre la cámara lo justo. Cierres del noticiero: `herramientas/cierre.py` los hace para cada formato (`s1v`, `s1h`…), sin franjas.
- `app/video/estudio/plantillas/` se genera con `herramientas/plataforma.mjs`: los cambios van siempre en `servidor/comerciales`, no en la copia.
- Mi semana: `plan.js` recomienda qué publicar y qué día, `semana.js` lo guarda en el aparato y avisa. Publicar solas está apagado: `docs/REDES-AUTOMATICO.md`.
- Qué dice cada video y con qué datos: `app/video/estudio/guion.js`. Solo usa lo que la liga ya publicó; si falta un dato, esa parte cambia por otra que sí se puede contar.
- Turnos (estilo, escudo que entra, escudo que sale, jugadores, música): `app/video/estudio/rueda.js`. Nada se repite hasta que ya salieron los demás.
- Jugadores, escudos en movimiento, música y voces: `data/estudio/`. El video siempre cierra con el escudo oficial.
- Voces: `servidor/voz-video/estudio.mjs` hace la lista de frases, `graba-estudio.py` las graba `procesa-estudio.py` las deja listas y `eco-estudio.py` marca dónde se dice «Reforma» para el eco de la firma (`sonido.js`). Con el secreto `VOZ_CLAVE`, `voz-video.yml` graba solo lo que falte cuando cambian los datos.
- Si falta una frase con un nombre nuevo, el video usa otra más corta o una general, ya grabada entera; nunca un dato equivocado.
- Pruebas: `node tests/unit/test_estudio.mjs`, `test_plan.mjs` y `test_publicador.mjs`.
