// Guarda la página en el celular desde la primera visita, para que abra sin internet.
// Con señal siempre pide la versión más nueva; la copia guardada solo se usa si no hay red o si tarda demasiado.
const CACHE = "reforma-v101", LETRA = "letra-v1", HERR = "herramientas-v1";
// La liga puesta y si trae su propio recorrido (lo escribe herramientas/poner-liga.mjs).
const LIGA = "ligas/liga-reforma-tijuana/", PROPIO = true, COMUN = PROPIO ? LIGA : "";
// Lo que hace falta para abrir la página y la app. tests/unit/test_sinred.mjs comprueba que la lista esté completa.
const BASE = [
  "./", "manifest.webmanifest", "manifest-dia.webmanifest", "styles/app.css", "styles/reforma.css", "styles/credencial.css",
  "styles/historial.css",
  LIGA + "icons/favicon.png", LIGA + "icons/icon-192.png", LIGA + "icons/apple-touch-icon.png", "icons/escudo-generico.svg",
  "data/clubs.json", LIGA + "liga.json",
  "data/clubs/muestra/club.json", "data/clubs/muestra/players.json", "data/clubs/muestra/escudo.svg", "data/clubs/muestra/teams/principal.json",
  "img/muestra/1.webp", "img/muestra/2.webp", "img/muestra/3.webp", "img/muestra/4.webp", "img/muestra/5.webp", "img/muestra/6.webp", "img/muestra/7.webp", "img/muestra/8.webp", "img/muestra/9.webp",
  LIGA + "img/escudo.webp", LIGA + "img/escudo-borde.webp",
  (PROPIO ? LIGA + "img/" : "img/entrada/") + "dron.webp", (PROPIO ? LIGA + "img/" : "img/entrada/") + "dron-940.avif", ...(PROPIO ? [LIGA + "img/acostada-1920.avif"] : []), (PROPIO ? LIGA + "img/" : "img/entrada/") + "dron-1080.avif", (PROPIO ? LIGA + "img/" : "img/entrada/") + "dron-1350.avif", "img/entrada/pasto.webp", "img/entrada/aerea.webp", "img/entrada/circulo.webp",
  "app/camara.js", "app/league/identificacion.js",
  "app/chatbot.js", "app/cloud.js", "app/cloudui.js", "app/color.js", "app/compartir.js", "app/config.js", "app/consent.js", "app/data.js", "app/entrenamiento.js",
  "app/finance.js", "app/foto.js", "app/hora.js", "app/imagen.js", "app/liga.js", "app/league/actas.js", "app/league/ajustes.js", "app/league/audit.js", "app/league/bracket.js",
  "app/league/historial.js",
  "app/league/credentials.js", "app/league/delegate.js", "app/league/equipos.js", "app/league/finanzas.js", "app/league/jugadores.js",
  "app/league/duplicados.js",
  "app/league/persona.js", "app/league/personas.js",
  "app/league/jugaron.js", "app/league/rapida.js",
  "app/league/printout.js", "app/league/report.js", "app/league/sanciones.js", "app/league/standings.js", "app/league/torneos.js",
  "app/league/respaldo.js",
  "app/league/views.js", "app/live.js", "app/main.js", "app/matches.js", "app/ocr/engines.js", "app/ocr/foto.js", "app/ocr/parse.js", "app/plans.js", "app/platform.js",
  "app/qr.js", "app/verificar.js",
  "app/public.js", "app/rating.js", "app/reparto.js", "app/reforma/datos.js", "app/reforma/escena.js", "app/reforma/escudos.js", "app/reforma/modo.js", "app/reforma/pasto.js",
  "app/registro-datos.js",
  "app/reforma/semilla.js", "app/reforma/sitio.js", "app/reforma/suave.js", "app/reforma/tema.js", "app/seguridad.js", "app/sheet.js", "app/teamadmin.js", "app/theme.js", "app/ui.js", "app/util.js",
  "app/reforma/semilla-historial.js", "app/reforma/jornadas-muestra.js",
  // credenciales nuevas (fondos y credenciales)
  "app/credencial.js", "app/encuadre.js", "app/fondo.js", "app/ine.js", "app/league/mesa.js", "app/funciones/mesa.js", "app/funciones/credencial.js", "app/league/credenciales.js", "app/miscredenciales.js", "app/vitrina.js",
  "app/views/alineacion.js", "app/views/cuentas.js", "app/views/entrenamiento.js", "app/views/inicio.js", "app/views/partidos.js",
  "app/views/plantel.js",
  // Lo agregado por funciones: un renglón por función, para que cada una se pueda quitar sola.
  "styles/funciones.css", "app/league/conf.js", "app/league/reglas.js", "app/funciones/reglas.js", "app/panel-equipo.js",
  // 1. sancionados
  "app/funciones/sancionados.js", "app/league/tarjetas.js",
  // 2. reglamento
  "app/funciones/reglamento.js", "app/league/reglamento.js", "app/reforma/reglamento.js", "app/reforma/texto.js",
  // 3. liguilla
  "app/funciones/liguilla.js", "app/league/liguilla.js", "app/league/armar.js", "app/reforma/llaves.js",
  // 4. lo oficial del equipo
  "app/funciones/equipo.js", "app/oficial.js",
  // 5. inscripciones
  "app/funciones/inscripcion.js", "app/reforma/inscribe.js", "app/league/solicitudes.js",
  // 6. semáforo
  "app/funciones/semaforo.js", "app/league/puede.js", "app/semaforo.js",
  // 7. resultado confirmado
  "app/funciones/confirma.js", "app/confirma.js",
  // 8. no se presenta
  "app/funciones/ausente.js", "app/league/ausente.js",
  // asistente (escribir o llamar) y video resumen. La voz del video y sus motores no se guardan aquí: se bajan solo si se usan.
  "styles/asistente.css", "app/asistente/chat.js", "app/asistente/datos.js", "app/asistente/flotante.js", "app/asistente/llamada.js", "app/asistente/motor.js",
  "app/video/codificar.js", "app/video/datos.js", "app/video/escenas.js", "app/video/escenas-reforma.js", "app/video/auto.js", "app/video/facebook.js", "app/video/guion.js", "app/video/index.js", "app/video/musica.js", "app/video/voz.js",
  // usarla completa sin internet: si hay señal de verdad
  "app/red.js",
  // el oído de la llamada
  "app/asistente/oido.js", "piezas/oido.js", "piezas/movimiento.js",
  // qué falta por guardar en el aparato
  "app/sinred.js",
  // cuentas reales sin señal
  "app/sinsenal.js",
];
// El recorrido de la cámara en cuadros: también sin señal. Si no alcanzan a bajar, la página abre igual.
const DESPUES = [COMUN + "video/cuadros-a.bin", COMUN + "video/cuadros-b.bin", LIGA + "img/escudo.png" /* de día */, "ligas/liga-reforma-tijuana/img/dia/dron.webp", "img/entrada/dia/aerea.webp", "img/entrada/dia/pasto.webp", "img/entrada/dia/circulo.webp", "img/entrada/dia/arboles.webp", "ligas/liga-reforma-tijuana/video/dia/cuadros-a.bin", "ligas/liga-reforma-tijuana/video/dia/cuadros-b.bin"];
if (PROPIO) DESPUES.push(LIGA + "img/dia/acostada-1920.avif", LIGA + "img/acostada.webp", LIGA + "img/dia/acostada.webp", LIGA + "img/centro.webp", LIGA + "img/dia/centro.webp"); // el escudo del centro, de cerca (solo con su propio recorrido)
const FUENTE = /^https:\/\/fonts\.(googleapis|gstatic)\.com\//;
// Todo lo demás que usa la página en alguna pantalla: con esto y lo de arriba, el aparato la tiene completa (app/sinred.js lo pide cuando ya se ve la página).
const COMPLETO = [
  "1ra-fuerza.html", "2da-fuerza.html", "intermedia.html", "informacion.html", "inscripciones.html", LIGA + "icons/icon-512.png",
  "data/clubs/ejemplo/club.json", "data/clubs/ejemplo/escudo.svg", "data/clubs/ejemplo/players.json", "data/clubs/ejemplo/teams/primera.json",
  "data/clubs/muestra/fotos/andres.webp", "data/clubs/muestra/fotos/andres-hd.webp", "data/clubs/muestra/fotos/gabo.webp", "data/clubs/muestra/fotos/gabo-hd.webp", "data/clubs/muestra/fotos/luis.webp", "data/clubs/muestra/fotos/luis-hd.webp",
  "img/entrada/aerea-ancha.webp", "img/entrada/pasto-ancho.webp", "img/entrada/luces.webp", "img/entrada/luces-ancho.webp", "img/entrada/dia/aerea-ancha.webp", "img/entrada/dia/pasto-ancho.webp",
  COMUN + "video/dron-balon.mp4", COMUN + "video/balon-dron.mp4", COMUN + "video/dia/dron-balon.mp4", COMUN + "video/dia/balon-dron.mp4",
  ...["dron-940.avif", "dron-1080.avif", "dron-1350.avif"].map((f) => (PROPIO ? LIGA + "img/dia/" : "img/entrada/dia/") + f),
  ...(PROPIO ? ["video/dron-balon-ancho.mp4", "video/balon-dron-ancho.mp4", "video/dia/dron-balon-ancho.mp4", "video/dia/balon-dron-ancho.mp4"].map((f) => LIGA + f) : []),
];
// Las herramientas libres que trabajan en el aparato (leer la hoja y la INE, quitar el fondo de la foto, leer el código, armar el video, la voz y el oído
// de la llamada): se guardan la primera vez que se bajan. Todas van con su versión fija, así que lo guardado siempre sirve.
const HERRAMIENTA = /^https:\/\/(cdn\.jsdelivr\.net\/npm\/|esm\.sh\/|cdnjs\.cloudflare\.com\/ajax\/libs\/onnxruntime-web\/|storage\.googleapis\.com\/mediapipe-models\/)/;
// La copia de esas herramientas que va junto con la página: { dirección: [tipo, tamaño, dónde, partes] }. La llena herramientas/piezas.mjs al armar.
const COPIA = {};
const HOJA = "https://fonts.googleapis.com/css2?family=Archivo:ital,wdth,wght@0,62..125,400..900;1,62..125,400..900&display=swap";

// Prueba sin internet (tests/revision/sin-internet.html): con el corte puesto nada sale a la red, como si el aparato no tuviera señal.
let cortada = false; const corte = Promise.resolve(caches.has ? caches.has("corte") : false).then((v) => (cortada = !!v)).catch(() => false);
const salir = async (q, o) => { await corte; if (cortada) throw new TypeError("sin internet (prueba)"); return fetch(q, o); };

const dir = (u) => new URL(u, self.registration.scope).href;
const traer = async (c, u) => { const r = await salir(u, { cache: "no-cache" }); if (!r.ok) throw new Error(u + " " + r.status); await c.put(u, r); };
async function letra() {
  const c = await caches.open(LETRA), r = await salir(HOJA); if (!r.ok) return;
  const t = await r.clone().text(); await c.put(HOJA, r);
  // Solo el alfabeto latino (los bloques traen su alcance); los demás no se usan.
  const urls = t.split("@font-face").filter((b) => /unicode-range:\s*U\+0000-00FF/i.test(b)).map((b) => (/url\((https:[^)]+)\)/.exec(b) || [])[1]).filter(Boolean);
  await Promise.all([...new Set(urls)].map(async (u) => { if (!(await c.match(u))) { const x = await salir(u); if (x.ok) await c.put(u, x); } }));
}

async function guardarTodo() {
  const c = await caches.open(CACHE);
  await Promise.all(BASE.map((u) => traer(c, dir(u))));
  await Promise.allSettled([letra(), ...DESPUES.map((u) => traer(c, dir(u)))]);
}
self.addEventListener("install", (e) => { self.skipWaiting(); e.waitUntil(guardarTodo()); });
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => /^(reforma|letra)-/.test(k) && k !== CACHE && k !== LETRA && k !== HERR).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

let sinRed = 0; // hasta cuándo servir primero lo guardado, para que todo salga de la misma versión
const guardado = (k) => caches.open(CACHE).then((c) => c.match(k, { ignoreSearch: true }));
async function responder(req) {
  const u = new URL(req.url), pagina = req.mode === "navigate", raiz = dir("./");
  u.search = ""; u.hash = "";
  const k = pagina && (u.href === raiz || u.href === dir("index.html")) ? raiz : u.href;
  const copia = (await guardado(k)) || (pagina && /^[^/]+\.html$/.test(u.href.slice(raiz.length)) && u.href.startsWith(raiz) ? await guardado(raiz) : undefined); // sin red, las páginas de cada torneo (solo las de la raíz) abren con la principal
  if (copia && (Date.now() < sinRed || /\.mp4$/.test(u.pathname))) return copia; // los videos guardados no se vuelven a pedir: son de esta misma versión
  const red = salir(req, pagina ? {} : { cache: "no-cache" }).then(async (r) => { if (r.ok && !r.redirected) await (await caches.open(CACHE)).put(k, r.clone()); return r; });
  if (!copia) return red;
  red.catch(() => {});
  try {
    const r = await Promise.race([red, new Promise((ok) => setTimeout(ok, pagina ? 6000 : 9000, null))]);
    if (r && r.status < 400) return r; // si el sitio contesta con error (se está publicando una versión nueva), sirve lo guardado
  } catch (err) { /* sin señal */ }
  sinRed = Date.now() + 15000;
  return copia;
}
// Junta las partes de una herramienta según van llegando, como si viniera de su sitio original. Si aquí no está, null.
// Con «c» (dónde guardar), cada parte se guarda sola en cuanto llega: son chicas, así que caben en cualquier aparato, y si se corta la bajada sigue desde la que faltaba.
const noCupo = {}; // lo que este aparato no dejó guardar, y por qué
async function deAqui(url, c) {
  const x = COPIA[url]; if (!x) return null; const [tipo, tam, donde, partes] = x; let i = 0, l, mal = false;
  const pide = async (n) => { const k = dir(`${donde}.${n}`), v = c && (await c.match(k)); if (v) return v.body.getReader(); const r = await salir(k); if (!r.ok) throw new Error("parte " + r.status); if (c) try { await c.put(k, r.clone()); } catch (e) { mal = true; noCupo[url] = `${(e && e.name) || ""}: ${(e && e.message) || e}`; } return r.body.getReader(); };
  try { l = await pide(0); } catch (e) { return null; }
  // al terminar queda un renglón con la dirección de siempre, que dice que ya están todas las partes
  const fin = async (s) => { if (c && !mal) { delete noCupo[url]; try { await c.put(url, new Response("", { headers: { "X-Partes": String(partes) } })); } catch (e) { noCupo[url] = String(e); } } s.close(); };
  return new Response(new ReadableStream({ async pull(s) { for (;;) { const { done, value } = await l.read(); if (!done) return s.enqueue(value); if (++i >= partes) return fin(s); l = await pide(i); } }, cancel() { return l.cancel(); } }), { headers: { "Content-Type": tipo, "Content-Length": String(tam) } });
}
async function tipo(req, n = LETRA) {
  const c = await caches.open(n), v = await c.match(req.url); if (v && !(v.headers && v.headers.get("X-Partes"))) return v;
  const a = await deAqui(req.url, c); if (a) return a;
  const r = await salir(req.url); if (r.ok) try { await c.put(req.url, r.clone()); } catch (e) { return salir(req.url); } return r; // sin espacio en el aparato no se guarda, pero se entrega
}

// Escudos y fotos públicas de los equipos con cuenta (la base): cada versión trae su propia dirección, así que lo guardado siempre sirve. Las privadas no pasan por aquí.
const FOTO = /^https:\/\/[a-z0-9]+\.supabase\.co\/storage\/v1\/object\/public\/photos\//, FOTOS = "fotos-v1";
async function fotoPublica(url) {
  const c = await caches.open(FOTOS), v = await c.match(url); if (v) return v;
  const r = await salir(url, { mode: "cors", credentials: "omit" }); if (r.ok) { await c.put(url, r.clone()); const k = await c.keys(); for (const x of k.slice(0, Math.max(0, k.length - 400))) await c.delete(x); } return r;
}

self.addEventListener("fetch", (e) => {
  const req = e.request; if (req.method !== "GET") return;
  if (FUENTE.test(req.url)) return e.respondWith(tipo(req).catch(() => salir(req)));
  if (FOTO.test(req.url)) return e.respondWith(fotoPublica(req.url).catch(() => salir(req)));
  if (HERRAMIENTA.test(req.url)) return e.respondWith(tipo(req, HERR).catch(() => salir(req)));
  if (COPIA[req.url]) return e.respondWith(deAqui(req.url).then((r) => r || salir(req))); // la voz y el oído: la app los guarda por su lado, aquí solo se entregan
  const u = new URL(req.url), partes = !!(req.headers && req.headers.has("range"));
  if (cortada && (u.origin !== location.origin || partes || u.searchParams.has("viva"))) return e.respondWith(Response.error());
  if (u.origin !== location.origin || u.searchParams.has("viva") || (partes && /\.mp4$/.test(u.pathname))) return; // «viva»: app/red.js pregunta si de verdad hay internet; un video pedido por partes lo maneja el navegador
  // Si el celular borró lo guardado (poco espacio), al abrir la página se vuelve a guardar.
  if (req.mode === "navigate") e.waitUntil(guardado(dir("styles/reforma.css")).then((r) => r || guardarTodo()).catch(() => {}));
  e.respondWith(responder(req));
});

// La página pregunta qué falta por guardar (app/sinred.js) y la prueba pone o quita el corte.
self.addEventListener("message", (e) => {
  const d = e.data || {}, di = (x) => e.ports && e.ports[0] && e.ports[0].postMessage(x);
  if (d.que === "faltan") e.waitUntil((async () => {
    const c = await caches.open(CACHE), faltan = [];
    for (const u of [...BASE, ...DESPUES, ...COMPLETO]) if (!(await c.match(dir(u), { ignoreSearch: true }))) faltan.push(dir(u));
    const l = await caches.open(LETRA), hoja = await l.match(HOJA), letras = (await l.keys()).length;
    di({ version: CACHE, faltan, noCupo, letra: !!hoja && letras > 1 });
  })());
  if (d.que === "letra") e.waitUntil(letra().then(() => di({ ok: true }), () => di({ ok: false })));
  if (d.que === "corte") e.waitUntil((async () => { cortada = !!d.si; if (d.si) await caches.open("corte"); else await caches.delete("corte"); di({ ok: true, cortada }); })());
});
