# Publicar solo en Facebook (preparado y apagado)

> Desde el 30 de diciembre de 2026 esto es parte de algo más grande: [REDES-AUTOMATICO.md](REDES-AUTOMATICO.md) (Facebook, Instagram y TikTok).

Hoy el video de la jornada se arma solo en el celular del encargado y le queda un aviso con un botón **Compartir** (Facebook o WhatsApp). Publicarlo sin ningún toque necesita permiso de Meta, que esta página todavía no tiene.

## Qué falta para encenderlo
1. Una app de Meta (developers.facebook.com) a nombre del dueño, con el producto "Facebook Login para empresas".
2. Pedir a Meta la revisión del permiso `pages_manage_posts` (y `pages_read_engagement`). Meta pide video de cómo se usa y política de privacidad publicada. Puede tardar días y Meta puede negarlo.
3. Cada liga entra una vez con su Facebook y elige su página: se guarda la llave de esa página en el servidor (secreto de Cloudflare), nunca en la página ni en el repositorio.
4. Hacer la ruta del servidor `/api/facebook/video`: recibe el video y el texto y los sube con la API de videos de la página (`POST /{page-id}/videos`, subida por partes si pesa más de 1 GB).
5. Cambiar `ENCENDIDO` a `true` en `app/video/facebook.js`.

Costo: la API de Facebook no cobra por publicar. Cloudflare Workers gratis alcanza para unas cuantas subidas por semana; los videos de ~18 MB caben en un envío.

Sin probar: nada de esto se ha probado contra Facebook; es el camino que pide Meta según su documentación.
