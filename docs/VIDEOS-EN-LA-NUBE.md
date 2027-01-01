# Videos armados en la nube

El encargado toca «Comercial» o «Noticiero» y ya puede cerrar la página o apagar la pantalla. El video lo arma un navegador de Cloudflare con el mismo código que usa el celular, y al terminar llega un aviso.

## Cómo va
1. `app/video/estudio/nube.js` manda los datos de la liga a `/api/videos`.
2. `cloudflare/nube.js` los guarda y abre `nube.html` en el navegador de Cloudflare (Browser Run).
3. `app/video/nube-obra.js` arma el video (`director.js`) y lo entrega en pedazos.
4. Se guarda siete días. El aviso sale vacío, por él no pasa ningún dato: el celular despierta y pregunta qué video quedó (`sw.js`).

## Costo: cero
- Plan gratis de Cloudflare: 10 minutos de navegador al día. Sin tarjeta, al acabarse solo contesta que no.
- Cuando no hay nube (se acabaron los minutos, falló, o la página está en otro sitio), el celular arma el video como siempre.

## Llaves
No hay ninguna en la página ni en el repositorio. Las de los avisos se crean solas la primera vez y se quedan en Cloudflare. Cada trabajo lleva su ficha al azar, que deja de servir cuando termina.

## Lo que cambia contra el celular
- El estilo de metal (c7) pide gráficos 3D, que la nube gratis no presta: ese solo sale cuando arma el celular.
- En iPhone los avisos solo llegan si la página está instalada en la pantalla de inicio (regla de Apple).

## Prueba
`node --no-warnings tests/unit/test_nube.mjs`
