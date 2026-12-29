# Comerciales de la liga (hechos con código)

Tres plantillas verticales de 1080 x 1920 para redes, hechas con HyperFrames. No usan fotos ni servicios de paga.

| Carpeta | Comercial | Voz |
|---|---|---|
| `c1` | Esto es la liga | Cabina |
| `c2` | Semifinales, ida y vuelta | Estadio |
| `c3` | La temporada y la gran final | Cancha |

## Cómo se arma para una liga

1. Se copia `ligas/reforma.json` con el nombre de la otra liga: nombre, ciudad, escudo, lema, dos colores y el archivo con sus datos. En `no_mostrar` van los equipos cuyos marcadores no se quieran enseñar.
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
