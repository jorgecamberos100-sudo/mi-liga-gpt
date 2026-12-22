# Mi Liga: sistema de diseño

Mi Liga es la página web de una liga y, detrás de la misma puerta, la plataforma
de sus encargados. Son dos ambientes con la misma marca.

| | Página pública (`/`, `/liga/*`) | Plataforma (`/org`, `/delegado`, `/jugador`) |
|---|---|---|
| Trabajo | Lucir la liga | Resolver algo rápido en la cancha |
| Forma | Cancha real de fondo, títulos anchos y grandes, menú de sitio web y pie de página | Barra con textura de pasto, tarjetas, listas y botones grandes, barra inferior |

La hoja es `styles/app.css`. Si algo cambia allí, se corrige aquí.

## Reglas

1. **La cancha es la imagen de la marca.** Tomas de la entrada (`docs/FASE1.md`) y pasto
   `img/pasto.webp` en los encabezados. No se usan fotos de banco ni ilustraciones sueltas.
2. **El color es de cada liga.** `--league` sale de su logo; el JS calcula `--league-ink`
   (texto encima), `--league-text` (texto sobre fondo claro u oscuro, con contraste) y
   `--league-deep`. Rojo, ámbar y verde de estado nunca toman el color de la liga.
3. **Claro y oscuro automáticos**, según el celular. Se puede fijar en Más, Tema.
   De día en la cancha se lee mejor el claro.
4. **Una letra, Archivo**, incluida en el proyecto. Ancha (112%) y pesada en títulos;
   angosta (cerca de 80%) y con cifras parejas en marcadores y tablas; normal en lo demás.
   Texto de 16px, apoyo de 14 a 15px, mínimo 13px.
5. **Esquinas:** 14px en botones y campos, 22px en tarjetas. **Margen lateral:** 20px en
   celular, 32px desde 700px.
6. **Toque mínimo de 44px**, 52px en botones principales. Nada se desborda a 360px.
7. **Escudos.** El de la liga es una pieza con relieve (`app/fase1/relieve.js`): oro, esmalte
   y balón. Los de equipo se dibujan en `app/fase1/escudos.js`, con forma y símbolo propios.
   Nunca se deforman.
8. **Un botón principal por decisión.** El verde de WhatsApp solo es para WhatsApp.
9. **Palabras de la liga:** «Encargado de la liga», «Encargado de equipo», «Jornada 5»,
   «12:00 p. m.». En pantalla no se escribe «delegado», «organizador» ni «J5».
10. Sin emojis como iconos, brillos neón, tarjetas dentro de tarjetas, franjas laterales
    de color ni títulos de sección en mayúsculas.

## Movimiento

La entrada usa dos fotos reales de noche (`app/fase1/tomas.js`): aérea y a ras del pasto. El paso de una a otra es el único movimiento grande. Lo demás son
transiciones cortas. Con «reducir movimiento» la toma cambia sin viaje de cámara.
