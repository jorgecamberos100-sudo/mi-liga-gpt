# Guía para cualquier IA que trabaje aquí

Esta es la guía que vale. Si otro documento dice algo distinto, gana esta. Lo de `docs/viejo/` y `PROGRESO.md` es historia.

## Qué es
La página y la app de la Liga Reforma (futbol amateur, Tijuana): torneos, tablas, credenciales, alineaciones, panel del encargado y videos. Es JavaScript sin librerías. La página y la app instalada salen del mismo código; la app es la misma dirección con `?modo=app`.

Dueño: Metra. Háblale en español sencillo, sin palabras técnicas. Usa solo el celular.

## La rama que vale
**`claude/cloudflare`**. Es la publicada. Parte siempre de lo último de esa rama y guarda ahí. Las demás son historia o trabajo sin terminar. `main` es una copia vieja y no publica nada.

## Cómo llega un cambio a la página
1. Guardas en `claude/cloudflare`.
2. GitHub la arma y la entrega sola (`.github/workflows/cloudflare.yml`), con el código abierto o privado. Tarda unos minutos. Si algo falla, la página se queda como estaba.
3. La app instalada lo toma al abrirse con internet. No hay que reinstalar.

No hay que subir nada a mano ni usar claves. `publicar/` se arma sola: no la edites ni la guardes.

Hay dos maneras de guardar:
- **Por el Taller** (`taller/`): la página privada de Metra. Ahí escoge la IA, pide el cambio y lo deshace. La IA se conecta o contesta con copiar y pegar. Desde ahí no se ven datos de personas.
- **Directo en GitHub**, si tu programa ya entra a este repositorio. Un commit por cambio, con un mensaje que diga en español qué cambia para quien usa la página.

## Reglas de Metra
- Lo que pide es para **agregar**. No quites ni cambies lo que ya existe, salvo que pida ese cambio.
- El diseño está aprobado. Usa los colores, letras y piezas que ya hay. El escudo de la liga va tal cual.
- La página web y la app no son iguales: revisa las dos.
- Todo se ve bien en celular y computadora, en claro y en oscuro. Nada de fotos pixeleadas.
- No inventes datos. Lo que la liga no ha publicado o definido queda vacío.
- La página no menciona «Mi Liga», ni el Taller, ni ninguna IA: eso es solo para el dueño.
- Costo cero. No agregues servicios de paga.

## Dónde está cada cosa
Cada archivo empieza con un comentario que dice qué hace. Léelo antes de cambiarlo.

| Parte | Lugar |
|---|---|
| Portada, menús y secciones de la página | `app/reforma/` (`sitio.js`; la cámara está en `escena.js`) |
| Arranque y direcciones | `app/main.js` |
| Panel del encargado | `app/league/` |
| Panel del equipo | `app/panel-equipo.js`, `app/teamadmin.js`, `app/views/` |
| Funciones por tema (sanciones, liguilla, mesa…) | `app/funciones/` |
| Credenciales | `app/credencial.js`, `app/vitrina.js` |
| Asistente | `app/asistente/` |
| Comerciales y noticiero | `app/video/` |
| Estilos | `styles/` (`reforma.css` es la página) |
| Funcionar sin internet | `sw.js` |
| Lo que publica y protege la página | `cloudflare/`, `wrangler.jsonc`, `herramientas/armar.mjs` |
| Datos publicados por la liga | `data/liga/` |

Para ubicar un botón o un letrero, busca su texto tal como se ve. Si agregas un archivo en `app/` que se usa al abrir la página, súmalo a la lista `BASE` de `sw.js`.

## Cómo probar
Sin instalar nada: `sh tests/check_syntax.sh`, `sh tests/check_secrets.sh` y `for f in tests/unit/test_*.mjs; do node $f; done`.
Para verla: `python3 -m http.server 8765` y abre `http://localhost:8765/` y `http://localhost:8765/?modo=app`.
Para armarla como Cloudflare: el comando `build` de `wrangler.jsonc`.
Después de publicar, comprueba el cambio en la página antes de decir que quedó.

## Qué no tocar sin que Metra lo pida
- `cloudflare/`, `wrangler.jsonc`, `herramientas/`, `.github/`, `taller/`: un error ahí tira la página o abre una puerta.
- `data/`: nombres y resultados reales. No los copies a otro lado ni se los des a otro servicio.
- `servidor/voz-*` y `data/voz*`: voces de Metra y de sus amigos. Las muestras van cifradas. No las copies, no las subas a otro sitio ni hagas voces nuevas con ellas.
- `app/config.js` y `supabase/`: las cuentas reales están preparadas en `claude/cuentas-encendidas` y **apagadas**. Metra dijo que todavía no.
- Nunca pongas claves, contraseñas, correos ni teléfonos en el código. El código es privado y así se queda.

## Deshacer
Cada cambio es un commit: `git revert <commit>` en `claude/cloudflare` y se publica solo. En el Taller, el botón Deshacer hace lo mismo.

Más detalle por tema en `docs/`.
