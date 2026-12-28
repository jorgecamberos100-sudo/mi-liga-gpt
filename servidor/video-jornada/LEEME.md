# Video resumen de la jornada en el servidor (HyperFrames + earshot) — se agrega, no reemplaza

El video que ya arma la página en el celular (app/video/) sigue igual. Esto es otra forma: el servidor arma el MP4 solo, sin pasos de nadie.
- `correr.sh <carpeta-liga> <torneo> <salida.mp4> [con-voz|sin-voz]`: guion (solo datos publicados) → voz opcional → armado → MP4 vertical 1080×1920.
- `guion.mjs`: escenas portada, resultados, tabla (5), líder de goleo y cierre. Una escena sin datos se salta.
- `componer.mjs`: proyecto de HyperFrames con los colores y el escudo de la liga, el fondo de la cancha y animaciones GSAP.
- `voz.py` (opcional): locutor con VoxCPM2 a partir de `voz-referencia.wav` (voz creada por el mismo modelo con una descripción; no es de una persona real) y tono bajado con rubberband. **En pausa: Metra rechazó todas las voces probadas.**
- `plantilla/assets/`: sonidos hechos con earshot (silbato, whoosh, golpe, éxito, público), libres para uso comercial; gsap.min.js.

## Licencias
- HyperFrames (heygen-com/hyperframes): Apache-2.0, "no per-render fees or commercial-use thresholds".
- earshot (Leonxlnx/earshot): código MIT; lo que renderiza es de quien lo renderiza, libre para uso comercial.
- GSAP 3.15: licencia estándar de GSAP (gratis, incluye uso comercial).
- Remotion **no** se usó: su licencia gratis es solo para personas o empresas de hasta 3 empleados; una liga más grande tendría que pagar.

## Medido (servidor de pruebas, 4 núcleos, sin tarjeta de video)
- Sin voz: 28 s de video, 15.2 MB, se armó en 1 min 51 s.
- Con voz: 36.8 s, 18.4 MB, 2 min 27 s de armado más ~11 min para grabar las 5 voces.
## No probado
Que Facebook y WhatsApp lo acepten; que corra en el servidor gratis de Oracle (ARM); otras ligas y otros torneos.
