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

Los botones **Crear comercial** y **Crear noticiero (top 10)** arman el video en el aparato de quien los toca, sin servidor y sin costo. No reemplazan nada de lo de arriba: usan las mismas escenas.

- Escenas: `c1` a `c8` (comerciales de lo que sigue) y `n1` (noticiero). Al cambiar una hay que correr `node servidor/comerciales/herramientas/plataforma.mjs`, que las pasa a `app/video/estudio/plantillas/`.
- Revisión de encuadre (`tests/revision/encuadre.*`): arma cada video sin grabarlo y avisa si un dato se sale de la pantalla, se encima con otro, queda tapado o pierde una letra cuando la toma ya está quieta. Correrla después de cambiar una escena: `PUPPETEER=… CHROME=… node tests/revision/encuadre.mjs [estilos] [momentos] [nombres] [vueltas] [procesos]`, o abrir `tests/revision/encuadre.html?todo` en cualquier navegador. En las escenas: `lim: [izq, der]` pone los topes de un letrero contando su inclinación; `adorno` marca una letra de fondo que no es dato; `detras`, una palabra que va detrás del jugador a propósito; `M.viajes` y `M.salto`, los tramos en que la cámara se mete en las letras.
- Qué dice cada video y con qué datos: `app/video/estudio/guion.js`. Solo usa lo que la liga ya publicó; si falta un dato, esa parte cambia por otra que sí se puede contar.
- Turnos (estilo, escudo que entra, escudo que sale, jugadores, música): `app/video/estudio/rueda.js`. Nada se repite hasta que ya salieron los demás.
- Jugadores, escudos en movimiento, música y voces: `data/estudio/`. El video siempre cierra con el escudo oficial.
- Voces: `servidor/voz-video/estudio.mjs` hace la lista de frases, `graba-estudio.py` las graba y `procesa-estudio.py` las deja listas. Con el secreto `VOZ_CLAVE`, `voz-video.yml` graba solo lo que falte cuando cambian los datos.
- Si falta una frase con un nombre nuevo, el video usa otra más corta o una general, ya grabada entera; nunca un dato equivocado.
- Pruebas: `node tests/unit/test_estudio.mjs`.
