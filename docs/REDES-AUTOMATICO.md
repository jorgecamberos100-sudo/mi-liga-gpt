# Publicar solas en Facebook, Instagram y TikTok (preparado y apagado)

## Qué funciona hoy, sin permiso y sin costo
En **Generar contenido → Mi semana**, la plataforma recomienda qué publicar y qué día, arma los videos juntos, los guarda en el aparato del encargado y avisa a la hora. Se comparte con un toque, o se deja programado en la aplicación de cada red (los pasos vienen ahí mismo). Nada se publica solo.

## Qué ya está hecho para que salgan sin tocar nada
| Pieza | Dónde | Estado |
|---|---|---|
| Lo que manda el panel | `app/video/estudio/redes.js` (`ENCENDIDO = false`) | Lista y apagada |
| El que guarda, espera la hora y publica | `cloudflare/publicador.js` | Listo, sin subir |
| Pruebas contra redes de mentira | `tests/unit/test_publicador.mjs` | Pasan |
| Contra las redes de verdad | | **Sin probar**: hace falta el permiso |

## Qué falta (en este orden)
1. **Cuentas reales de la liga encendidas.** El publicador solo acepta al encargado con su sesión (`esEncargado`). Sin eso no se enciende.
2. **Abrir la página a todos** (quitar la clave) o al menos la política de privacidad: Meta y TikTok la revisan.
3. **Una aplicación en Meta** (developers.facebook.com), a nombre del dueño. Abrir la cuenta de desarrollador y aceptar sus reglas le toca a él.
4. **Una aplicación en TikTok** (developers.tiktok.com), igual a su nombre.
5. **Pedir la revisión** con los textos de abajo y un video de pantalla de la función.
6. Crear el KV `REDES` y los secretos `LLAVE`, `META_ID`, `META_SECRETO`, `TIKTOK_ID`, `TIKTOK_SECRETO`, `ORIGEN`; unir `publicador.js` a `proteger.js` (dos líneas, están en su encabezado) y el reloj de cada minuto; poner `ENCENDIDO = true`.
7. El encargado toca **Conectar Facebook e Instagram** y **Conectar TikTok** una sola vez.

## Costo
Las redes no cobran por publicar. En Cloudflare cabe en el plan gratis: el video se guarda en pedazos en KV (1 GB en total) y se borra al publicarse. Pedir la revisión tampoco cuesta. Pueden pedir verificar el negocio con documentos.

## Lo que pide cada red
**Facebook** (reels de la página). Permisos `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`. Quien conecta debe poder crear contenido en la página.

**Instagram**. La cuenta debe ser profesional y estar unida a la página de Facebook. Permisos `instagram_basic`, `instagram_content_publish`. La red no guarda la fecha: por eso el publicador espera la hora. Las imágenes de tablas se comparten a mano, porque Instagram las pide en una dirección pública.

**TikTok**. Permiso `video.publish`. **Mientras no aprueben la revisión, TikTok solo deja publicar en privado.** Para aprobarla pide que, antes de cada envío, la pantalla enseñe el nombre de la cuenta, deje escoger quién lo ve (sin nada escogido de antemano), si se permiten comentarios, dúos y Stitch, si es contenido comercial, y el aviso de su confirmación de uso de música. Esa pantalla se agrega al pedir la revisión. Tope aproximado: 15 publicaciones al día por cuenta.

## Textos para pedir el permiso
Van en inglés porque así los revisan.

**Meta, `pages_manage_posts`:** "League administrators use our platform to create match previews, results videos and standings for their amateur football league. After connecting their own Facebook Page, they choose a finished video, edit its caption, pick a date and time, and we publish it to that Page on their behalf. We only publish content the administrator has reviewed and scheduled."

**Meta, `pages_read_engagement` y `pages_show_list`:** "Used once, when the administrator connects, to show which Page will receive the videos and to obtain that Page's access token."

**Meta, `instagram_basic` e `instagram_content_publish`:** "Used to publish the same reviewed and scheduled video as a reel on the league's Instagram professional account linked to its Page."

**TikTok, `video.publish`:** "League administrators create original highlight and preview videos of their own amateur league inside our web app, preview them, edit the title, choose the privacy level and interaction settings, and explicitly consent before we post to the TikTok account they connected."

**Qué enseñar en el video de pantalla:** entrar como encargado, Generar contenido, armar un video, Mi semana, conectar la red, escoger fecha, y el video ya publicado en la cuenta de prueba.

## De dónde salió
Documentación de Meta sobre publicar en Instagram y reels de páginas, y de TikTok sobre publicación directa, consultada el 30 de diciembre de 2026. Pueden cambiar: revisarla otra vez al pedir el permiso.
