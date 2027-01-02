// Guarda la página en el celular desde la primera visita, para que abra sin internet.
// Con señal siempre pide la versión más nueva; la copia guardada solo se usa si no hay red o si tarda demasiado.
const CACHE = "reforma-v116-a7f84028d", LETRA = "letra-v1", HERR = "herramientas-v1";
// Lo que hace falta para abrir la página y la app. tests/unit/test_sinred.mjs comprueba que la lista esté completa.
const BASE = ["./","manifest.webmanifest","manifest-dia.webmanifest","styles/app.css","styles/reforma.css","styles/historial.css","icons/favicon.png","icons/icon-192.png","icons/apple-touch-icon.png","icons/escudo-generico.svg","data/clubs.json","data/liga/reforma.json","data/clubs/muestra/club.json","data/clubs/muestra/players.json","data/clubs/muestra/escudo.svg","data/clubs/muestra/teams/principal.json","img/marca/escudo.webp","img/marca/escudo-borde.webp","img/muestra/1.webp","img/muestra/2.webp","img/muestra/3.webp","img/muestra/4.webp","img/muestra/5.webp","img/muestra/6.webp","img/muestra/7.webp","img/muestra/8.webp","img/muestra/9.webp","img/entrada/dron.webp","img/entrada/acostada-1920.avif","img/entrada/dron-940.avif","img/entrada/dron-1080.avif","img/entrada/dron-1350.avif","img/entrada/pasto.webp","img/entrada/aerea.webp","img/entrada/circulo.webp","styles/credencial.css","styles/funciones.css","styles/asistente.css","piezas/oido.js","piezas/movimiento.js","armado/anuncio-OD7KSIQO.js","armado/auto-TTTKSEJE.js","armado/c1-676RPXHD.js","armado/c10-2O62PIGW.js","armado/c11-NKIKOZMC.js","armado/c12-AN6XN4ZZ.js","armado/c13-HBX3DVS3.js","armado/c14-6ZLJNJPO.js","armado/c1h-YDYPGCNM.js","armado/c2-7QMWP2OG.js","armado/c2h-CLRNSM5E.js","armado/c3-YRPORFT5.js","armado/c3h-BKYQF5RV.js","armado/c4-VI7HYMUN.js","armado/c4h-BPDMNCBR.js","armado/c5-ITREEH4H.js","armado/c5h-UJKJNXSK.js","armado/c6-VCNIGAYF.js","armado/c6h-3X6R3WER.js","armado/c7-T23JZXGD.js","armado/c7h-ORHJJTNU.js","armado/c8-ZH6BJVXL.js","armado/c8h-LBITQQVZ.js","armado/c9-PMEPF6EQ.js","armado/chat-LUNZ2KM4.js","armado/chunk-2C2POR33.js","armado/chunk-2XQJM42S.js","armado/chunk-3YXS2R4Z.js","armado/chunk-4WE77VUM.js","armado/chunk-5GXCUSNX.js","armado/chunk-6LFASQIA.js","armado/chunk-76G5RP2E.js","armado/chunk-7P3DGUXQ.js","armado/chunk-BL2EDUIY.js","armado/chunk-C3DM3LIC.js","armado/chunk-CZ4YYZA5.js","armado/chunk-D6KYGWTE.js","armado/chunk-DH7F6EGE.js","armado/chunk-E32KDN5U.js","armado/chunk-E6OB2CBO.js","armado/chunk-EU7GOJ4G.js","armado/chunk-FUF7RJNN.js","armado/chunk-GHZOSIFT.js","armado/chunk-HBPOZUY4.js","armado/chunk-HPH4RA7Q.js","armado/chunk-KA3JICE4.js","armado/chunk-KLXPYIR6.js","armado/chunk-L6R3F3LM.js","armado/chunk-LNM752MY.js","armado/chunk-LSPT6XET.js","armado/chunk-M6TZH377.js","armado/chunk-RC6FYFUI.js","armado/chunk-RGZ5WAMO.js","armado/chunk-RKTTR5GB.js","armado/chunk-SNLXGUTE.js","armado/chunk-T5KGIBA5.js","armado/chunk-TJBNDODB.js","armado/chunk-UYSUWWVE.js","armado/chunk-V27YG5J6.js","armado/chunk-V5WSPJPO.js","armado/chunk-WOT6VMZA.js","armado/chunk-WQCHB6LQ.js","armado/chunk-XE6CDSFL.js","armado/chunk-XIJV6S27.js","armado/chunk-XW2DAL44.js","armado/chunk-Y2KN4YTQ.js","armado/chunk-Z2SN4BJS.js","armado/chunk-ZZ6NCOFQ.js","armado/clon-YA3HIEG4.js","armado/cloud-NL5BA5NO.js","armado/codificar-HBYJABUJ.js","armado/comercial-7IQSGW5K.js","armado/compartir-YCBEG5NK.js","armado/datos-RKJ5LB2X.js","armado/delegate-UJS7THJ3.js","armado/director-KDQ6NHYV.js","armado/engines-BXYMT4C5.js","armado/entrenamiento-7P7CJNSB.js","armado/escenas-comercial-DD2AJSHS.js","armado/escenas-reforma-4TTG3HKL.js","armado/facebook-YXI3OE26.js","armado/flotante-INUGOMT2.js","armado/fondo-QZCOM2PB.js","armado/gsap-5HS3VJ57.js","armado/guion-QCZP723L.js","armado/ine-QMAAK2GU.js","armado/inscribe-BQI2ZX6K.js","armado/llamada-XEBOUXFL.js","armado/locutores-SP4NVZM3.js","armado/main.js","armado/mesa-SRTEWBMA.js","armado/metal-C3V65OQR.js","armado/miscredenciales-BV4EBUMC.js","armado/motor-K4SR3GXY.js","armado/movimiento-TY4ETRQW.js","armado/musica-4CIQVMFH.js","armado/n1-QXREMR6I.js","armado/n2-N7MPCW2K.js","armado/n3-JBK4BGTO.js","armado/oido-7OJA5J5G.js","armado/pantalla-MEDFVN7O.js","armado/plantillas-24NZ6JZC.js","armado/platform-MOLVOVOE.js","armado/printout-6KUKJGUO.js","armado/public-2EFG7HXN.js","armado/qr-3UOSIM5H.js","armado/red-BRUQ7ZP3.js","armado/redes-M6V2MNF3.js","armado/reforma/escena.js","armado/reforma/modo.js","armado/reglamento-7XEGTPCF.js","armado/semana-NI62PPPN.js","armado/semilla-TDF7QTN4.js","armado/sheet-C7QBQWP4.js","armado/sinred-5CGHTTCO.js","armado/ui-P6OPM5HS.js","armado/video-I7P56O5P.js","armado/voz-SVOD2O3Z.js"];
// El recorrido de la cámara en cuadros: también sin señal. Si no alcanzan a bajar, la página abre igual.
const DESPUES = ["video/cuadros-a.bin", "video/cuadros-b.bin", "img/marca/escudo.png" /* de día */, "img/entrada/dia/dron.webp", "img/entrada/dia/acostada-1920.avif", "img/entrada/dia/dron-940.avif", "img/entrada/dia/dron-1080.avif", "img/entrada/dia/dron-1350.avif", "img/entrada/dia/aerea.webp", "img/entrada/dia/pasto.webp", "img/entrada/dia/circulo.webp", "img/entrada/dia/arboles.webp", "video/dia/cuadros-a.bin", "video/dia/cuadros-b.bin"];
DESPUES.push("img/entrada/centro.webp", "img/entrada/dia/centro.webp"); // el escudo del centro, de cerca
const FUENTE = /^https:\/\/fonts\.(googleapis|gstatic)\.com\//;
// Todo lo demás que usa la página en alguna pantalla: con esto y lo de arriba, el aparato la tiene completa (app/sinred.js lo pide cuando ya se ve la página).
const COMPLETO = [
  "data/musica/comercial-1.m4a", "data/musica/comercial-2.m4a", "data/musica/comercial-3.m4a", "data/musica/comercial-4.m4a", "data/musica/comercial-5.m4a", "data/musica/comercial-6.m4a", "data/musica/noticiero.m4a",
  "1ra-fuerza.html", "2da-fuerza.html", "amistosos-de-fin-de-ano.html", "intermedia.html", "informacion.html", "inscripciones.html", "icons/icon-512.png",
  "data/clubs/ejemplo/club.json", "data/clubs/ejemplo/escudo.svg", "data/clubs/ejemplo/players.json", "data/clubs/ejemplo/teams/primera.json",
  "data/clubs/muestra/fotos/andres.webp", "data/clubs/muestra/fotos/andres-hd.webp", "data/clubs/muestra/fotos/gabo.webp", "data/clubs/muestra/fotos/gabo-hd.webp", "data/clubs/muestra/fotos/luis.webp", "data/clubs/muestra/fotos/luis-hd.webp",
  "img/entrada/acostada.webp", "img/entrada/dia/acostada.webp", "img/entrada/aerea-ancha.webp", "img/entrada/pasto-ancho.webp", "img/entrada/luces.webp", "img/entrada/luces-ancho.webp", "img/entrada/dia/aerea-ancha.webp", "img/entrada/dia/pasto-ancho.webp",
  "video/dron-balon.mp4", "video/balon-dron.mp4", "video/dron-balon-ancho.mp4", "video/balon-dron-ancho.mp4", "video/dia/dron-balon.mp4", "video/dia/balon-dron.mp4", "video/dia/dron-balon-ancho.mp4", "video/dia/balon-dron-ancho.mp4",
];
// Las herramientas libres que trabajan en el aparato (leer la hoja y la INE, quitar el fondo de la foto, leer el código, armar el video, la voz y el oído
// de la llamada): se guardan la primera vez que se bajan. Todas van con su versión fija, así que lo guardado siempre sirve.
const HERRAMIENTA = /^https:\/\/(cdn\.jsdelivr\.net\/npm\/|esm\.sh\/|cdnjs\.cloudflare\.com\/ajax\/libs\/onnxruntime-web\/|storage\.googleapis\.com\/mediapipe-models\/)/;
// La copia de esas herramientas que va junto con la página: { dirección: [tipo, tamaño, dónde, partes] }. La llena herramientas/piezas.mjs al armar.
const COPIA = {"https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.esm.min.js":["text/javascript; charset=utf-8",67175,"local/p/2537be686335e4b2",1],"https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/worker.min.js":["text/javascript; charset=utf-8",123724,"local/p/aca1229639fc9907",1],"https://cdn.jsdelivr.net/npm/tesseract.js-core@5.1.1/tesseract-core-simd-lstm.wasm.js":["text/javascript; charset=utf-8",3938657,"local/p/ce20eda9533cbed1",1],"https://cdn.jsdelivr.net/npm/tesseract.js-core@5.1.1/tesseract-core-lstm.wasm.js":["text/javascript; charset=utf-8",3938277,"local/p/8f04aa0cc81e7bde",1],"https://cdn.jsdelivr.net/npm/@tesseract.js-data/spa/4.0.0_best_int/spa.traineddata.gz":["application/octet-stream",2100190,"local/p/40be52f97b5d4eb7",1],"https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs":["text/javascript; charset=utf-8",136870,"local/p/e77f281f9619150d",1],"https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm/vision_wasm_internal.js":["text/javascript; charset=utf-8",209826,"local/p/9440cf0cc0cea218",1],"https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm/vision_wasm_internal.wasm":["application/wasm",9423986,"local/p/f82a8e6c05e08a44",3],"https://cdnjs.cloudflare.com/ajax/libs/onnxruntime-web/1.18.0/ort-wasm-simd.wasm":["application/wasm",10595041,"local/p/f533b5f21790563d",3],"https://cdn.jsdelivr.net/npm/@diffusionstudio/piper-wasm@1.0.0/build/piper_phonemize.wasm":["application/wasm",635212,"local/p/b777cd107a91d2bc",1],"https://cdn.jsdelivr.net/npm/@diffusionstudio/piper-wasm@1.0.0/build/piper_phonemize.data":["application/octet-stream",18077249,"local/p/29f1025eb23a5b5c",5],"https://cdn.jsdelivr.net/npm/@xenova/transformers@2.17.2/dist/transformers.min.js":["text/javascript; charset=utf-8",897938,"local/p/bcf7cf304e51f470",1],"https://cdn.jsdelivr.net/npm/@xenova/transformers@2.17.2/dist/ort-wasm-simd.wasm":["application/wasm",10014674,"local/p/9bd07bababc65f53",3],"https://cdn.jsdelivr.net/npm/jsqr@1.4.0/+esm":["text/javascript; charset=utf-8",131044,"local/p/47e1cdef1e4cf2fd",1],"https://esm.sh/mediabunny@1.66.8":["text/javascript; charset=utf-8",799188,"local/p/b30eeb0d57fd4c30",1],"https://esm.sh/@mediabunny/aac-encoder@1.66.8?deps=mediabunny@1.66.8":["text/javascript; charset=utf-8",1133132,"local/p/d2916145e24458fd",1],"https://esm.sh/@mintplex-labs/piper-tts-web@1.0.5?deps=onnxruntime-web@1.18.0":["text/javascript; charset=utf-8",346552,"local/p/47cf34f1a63239ed",1],"https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite":["application/octet-stream",249537,"local/p/191ac9529ae506ee",1],"https://huggingface.co/diffusionstudio/piper-voices/resolve/main/es/es_MX/ald/medium/es_MX-ald-medium.onnx":["application/octet-stream",63201294,"local/p/019b3803293c93e3",16],"https://huggingface.co/diffusionstudio/piper-voices/resolve/main/es/es_MX/ald/medium/es_MX-ald-medium.onnx.json":["application/json",4889,"local/p/efab736e62e5321d",1],"https://huggingface.co/Xenova/whisper-tiny/resolve/main/config.json":["application/json",2248,"local/p/2b2e4e519084e0ea",1],"https://huggingface.co/Xenova/whisper-tiny/resolve/main/tokenizer.json":["application/json",2480466,"local/p/27fc476bfe7f1729",1],"https://huggingface.co/Xenova/whisper-tiny/resolve/main/tokenizer_config.json":["application/json",282683,"local/p/2a4c4281cf9f51ac",1],"https://huggingface.co/Xenova/whisper-tiny/resolve/main/preprocessor_config.json":["application/json",339,"local/p/a6a76d28c93edb27",1],"https://huggingface.co/Xenova/whisper-tiny/resolve/main/generation_config.json":["application/json",3716,"local/p/68ac791fcb499946",1],"https://huggingface.co/Xenova/whisper-tiny/resolve/main/onnx/encoder_model_quantized.onnx":["application/octet-stream",10124910,"local/p/fd9d995b9dcb0520",3],"https://huggingface.co/Xenova/whisper-tiny/resolve/main/onnx/decoder_model_merged_quantized.onnx":["application/octet-stream",30727765,"local/p/6c0c125986b007d2",8],"https://huggingface.co/Xenova/whisper-base/resolve/main/config.json":["application/json",2248,"local/p/d1d347fdb422e634",1],"https://huggingface.co/Xenova/whisper-base/resolve/main/tokenizer.json":["application/json",2480466,"local/p/27fc476bfe7f1729",1],"https://huggingface.co/Xenova/whisper-base/resolve/main/tokenizer_config.json":["application/json",282683,"local/p/2a4c4281cf9f51ac",1],"https://huggingface.co/Xenova/whisper-base/resolve/main/preprocessor_config.json":["application/json",339,"local/p/a6a76d28c93edb27",1],"https://huggingface.co/Xenova/whisper-base/resolve/main/generation_config.json":["application/json",3776,"local/p/3bba359e33fdd6dc",1],"https://huggingface.co/Xenova/whisper-base/resolve/main/onnx/encoder_model_quantized.onnx":["application/octet-stream",23200850,"local/p/3e345e977b55620a",6],"https://huggingface.co/Xenova/whisper-base/resolve/main/onnx/decoder_model_merged_quantized.onnx":["application/octet-stream",53707539,"local/p/a6beb6baabb66f00",13]};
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

self.addEventListener("fetch", (e) => {
  const req = e.request; if (req.method !== "GET") return;
  if (FUENTE.test(req.url)) return e.respondWith(tipo(req).catch(() => salir(req)));
  if (HERRAMIENTA.test(req.url)) return e.respondWith(tipo(req, HERR).catch(() => salir(req)));
  if (COPIA[req.url]) return e.respondWith(deAqui(req.url).then((r) => r || salir(req))); // la voz y el oído: la app los guarda por su lado, aquí solo se entregan
  const u = new URL(req.url), partes = !!(req.headers && req.headers.has("range"));
  if (u.origin === location.origin && /\/(api\/|nube\.html)/.test(u.pathname)) return; // los videos de la nube: siempre al sitio, nada guardado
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

// Terminó un video en la nube (cloudflare/nube.js). El aviso llega vacío: aquí se pregunta cuál quedó, y al tocarlo se abre.
self.addEventListener("push", (e) => e.waitUntil((async () => {
  let v = null; try { const r = await fetch(dir("api/videos"), { cache: "no-store", credentials: "include" }), j = await r.json(); v = j.videos.filter((x) => x.acabo && (x.estado === "listo" || x.estado === "fallo")).sort((a, b) => b.acabo - a.acabo)[0] || null; } catch (err) { /* sin señal: aviso general */ }
  const que = v && v.info && v.info.tipo === "noticias" ? "noticiero" : "comercial", ok = !v || v.estado === "listo";
  await self.registration.showNotification(!v ? "Tu video está listo" : ok ? `Tu ${que} está listo` : `No se pudo armar tu ${que}`, { body: ok ? (v && v.info.titulo ? `${v.info.titulo[0]}${v.info.titulo.slice(1).toLowerCase()}. ` : "") + "Tócalo para verlo y compartirlo." : "Ábrelo y vuelve a tocar el botón: se arma en tu celular.", icon: dir("icons/icon-192.png"), tag: "video" + (v ? "-" + v.id : ""), data: { video: v && ok ? v.id : "" }, lang: "es" });
})()));
self.addEventListener("notificationclick", (e) => { e.notification.close(); const id = (e.notification.data || {}).video || ""; e.waitUntil((async () => { const L = await self.clients.matchAll({ type: "window", includeUncontrolled: true }), c = L.find((x) => x.visibilityState === "visible") || L[0]; if (c) { try { await c.focus(); } catch (err) { /* ya estaba al frente */ } return c.postMessage({ que: "video", id }); } return self.clients.openWindow(dir("./") + (id ? "?video=" + encodeURIComponent(id) : "")); })()); });
