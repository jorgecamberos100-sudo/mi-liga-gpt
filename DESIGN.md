# Mi Liga: sistema de diseño

Mi Liga es la página web de una liga y, detrás de la misma puerta, la plataforma
de sus encargados. Son dos ambientes con la misma marca.

| | Página pública (`/`, `/liga/*`) | Plataforma (`/org`, `/delegado`, `/jugador`) |
|---|---|---|
| Trabajo | Lucir la liga | Resolver algo rápido en la cancha |
| Forma | Cancha real de noche al fondo, títulos altos y angostos, menú de sitio web y pie de página | Barra negra, renglones, listas y botones grandes, barra inferior |

La hoja es `styles/app.css`. Si algo cambia allí, se corrige aquí.

## Reglas

1. **La cancha es la imagen de la marca.** Dos fotos reales de noche en la entrada
   (`docs/FASE1.md`). Las barras y encabezados son negros y cierran con la doble franja (`--puno`).
2. **Un solo color fuerte, el de cada liga.** El JS toma el más vivo de sus dos colores y
   calcula `--fuerte` (relleno), `--fuerte-ink` (texto encima), `--fuerte-texto` (texto sobre el
   fondo del tema) y `--fuerte-noche` (sobre negro). Va en botones, primer lugar y enlaces.
   Rojo, ámbar y verde de estado nunca toman el color de la liga.
3. **Noche es el tema de la casa.** Claro se elige a mano para leer con sol (menú o Más, Tema).
4. **Tres letras.** Saira Extra Condensed (`--alta`) en títulos y cifras, en mayúsculas;
   Saira Condensed (`--angosta`) en nombres, botones, etiquetas y barras; Archivo en textos
   corridos. Texto de 16px o más, mínimo 13px.
5. **Esquinas:** 4px en botones y campos, 6px en cajas, con línea de 1px y sin sombra.
   **Margen lateral:** 20px en celular, 32px desde 700px.
6. **Toque mínimo de 44px**, 52px en botones principales. Nada se desborda a 360px.
7. **Escudos.** El de la liga es una pieza con relieve (`app/fase1/relieve.js`): oro, esmalte
   y balón. Los de equipo se dibujan en `app/fase1/escudos.js`, con forma y símbolo propios.
   Nunca se deforman.
8. **Un botón principal por decisión.** El verde de WhatsApp solo es para WhatsApp.
9. **Palabras de la liga:** «Encargado de la liga», «Encargado de equipo», «Jornada 5»,
   «12:00 p. m.». En pantalla no se escribe «delegado», «organizador» ni «J5».
10. Sin emojis como iconos, brillos neón, tarjetas dentro de tarjetas, franjas laterales
    de color ni degradados de relleno.

## Movimiento

La entrada usa dos fotos reales de noche (`app/fase1/tomas.js`): aérea y a ras del pasto. El paso de una a otra es el único movimiento grande. Lo demás son
transiciones cortas. Con «reducir movimiento» la toma cambia sin viaje de cámara.
