// El fondo: una cámara con dos puntos en la cancha.
//   dron   la cancha desde arriba, con el escudo de la liga llenando el círculo central
//   balon  a ras del pasto, con la portería y el balón a la vista: una sola foto que llena la pantalla
//   aerea  la misma toma de arriba, puesta justo donde va la cancha de la alineación
// Entre los dos va un recorrido de una sola toma: al entrar a una sección baja, al volver al inicio sube.
// El recorrido ES el cambio de pantalla: arranca con el toque y la sección ya está puesta cuando termina.
// Entre una sección y otra la cámara se queda abajo: en la página pasa una bandera con las franjas del escudo, que va destapando la sección nueva.
//
// El recorrido no depende de que el celular quiera reproducir video (ahorro de batería, de datos, "menos movimiento"):
//   1. video/dron-balon.mp4 y video/balon-dron.mp4   880 x 1560, 60 cuadros por segundo, 1.1 s
//   2. video/cuadros-a.bin y cuadros-b.bin           los mismos cuadros en fotos ligeras, que se dibujan uno tras otro
//   3. si ni eso llegó (sin señal), la cámara se mueve sobre la foto de arriba y aparece la de abajo
// El primer cuadro es dron.webp y el último es el recorte RECORTE de pasto.webp.
//
// A qué altura queda la portería lo decide reforma.css con .esc-g: su orilla de arriba es el travesaño
// y su alto es la altura del círculo central en la toma del dron. La foto crece lo justo para llenar la pantalla.
//
// De noche y de día: mismas tomas, mismas medidas; las de día viven en img/entrada/dia y video/dia (ver tema.js).
//
// Una liga puede traer su propio recorrido, con su escudo pintado en la cancha ("recorrido": "propio"), o usar el común:
// la misma cancha sin escudo, y el suyo se pone encima del círculo.
import { esDia, alCambiar } from "./tema.js"; import { enciende, apaga } from "./suave.js";
import { LIGA, MARCA } from "../config.js";
const PROPIO = MARCA.recorrido === "propio", URLDE = (f) => new URL("../../" + f, import.meta.url).href, dia = () => (esDia() ? "dia/" : "");
const IMG = (f) => ((/^(dron|acostada)(-\d+\.avif|\.webp)$/.test(f) || f === "centro.webp") && PROPIO ? LIGA.carpeta + "img/" : URLDE("img/entrada/")) + dia() + f, VID = (f) => (PROPIO ? LIGA.carpeta + "video/" : URLDE("video/")) + dia() + f;
const VIDEO = { baja: "dron-balon.mp4", sube: "balon-dron.mp4" }, CUADROS = { a: "cuadros-a.bin", b: "cuadros-b.bin" }, ULTIMO = 32, DURA = 1100;
const TOMA = { w: 704, h: 1248, cx: 358.5, cy: 633 };                       // las medidas con las que se acomoda la toma (el video trae 1.25 veces más puntos por lado) y el centro del círculo central
const PASTO = { f: "pasto.webp", w: 1344, h: 2986, g: 1186, medio: 665 };    // la foto completa; g: el travesaño, medio: a la mitad entre la portería y el balón
// En pantallas grandes la misma foto va con el doble de puntos, pero solo el tramo que ahí se ve (de la fila y a la y + h, en las medidas de PASTO).
const ANCHA = { f: "pasto-ancho.webp", y: 640, h: 2000 }; let sinAncha = false;
const RECORTE = { x: 30.05, y: 59.97, w: 1289.72 };                          // qué pedazo de esa foto es el último cuadro
const JUEGO = { x: 107, y: 246.1, w: 505.3 };                                // el rectángulo de juego en la toma del dron, en las medidas del video
const ancho = matchMedia("(min-aspect-ratio: 1/1)");
// En pantallas anchas la cancha va acostada y llena la portada de orilla a orilla: img/entrada/acostada.webp es la misma toma del dron, girada, con el escudo derecho.
// largo y alto: lo que esa foto trae a cada lado del círculo central, en las medidas de TOMA (solo pasto: nada de lo que rodea la cancha). pasto: lo mismo, a lo ancho, en la toma parada.
const LLENA = () => (esDia() ? { largo: 440, alto: 270, pasto: 268 } : { largo: 402, alto: 264, pasto: 253 }), GIRO = 400; let sinAcostada = false;
// En pantalla ancha solo cabe una franja de la toma: la cámara la va siguiendo para que siempre se vea por dónde pasa (escudo, pasto, portería, balón) y nunca el puro cielo. [momento, altura de la toma que va al centro]
const PASA = () => (esDia() ? [[.34, .47], [.5, .34], [.64, .5], [.82, .66]] : [[.34, .53], [.48, .32], [.64, .38], [.82, .62]]);
// Y donde aparece la portería, en pantalla ancha el video se quedaba corto de puntos y se veía borroso: a media bajada, con la cámara corriendo sobre el pasto,
// sigue la foto grande. La cámara llega viendo el pasto y se levanta hasta el balón y la portería. De regreso, al revés. CAMBIO: en qué momento pasa de una a otra.
const CAMBIO = [.38, .48];
function levanta(c0 = CAMBIO[0]) {
  const W = caja.clientWidth, H = caja.clientHeight, L = lugares().foto, f = L.w / PASTO.w, i = $(".esc-foto img"), tope = i.dataset.h ? (+i.dataset.y + +i.dataset.h - 4) * f : L.h, ox = L.w * .5, oy = L.h * .45;
  const cerca = (u) => 1 + .34 * (1 - u) ** 1.8, alto = (z) => H * .5 - (H * .5 - L.y) * z, baja = Math.max(0, Math.min(1.3 * H, alto(1.34) - H + tope * 1.34)); // baja: cuánto pasto hay por debajo de lo que se ve al final
  // En la página, en computadora, la cámara se levanta en la primera mitad y con eso la portería entra de un solo golpe: el resto de la toma ya se ve completa, con su travesaño y cielo arriba, y solo se aleja un poco.
  // En pantallas bajitas (laptop chica) además aguanta un poco más abajo, para que el balón siga asomado junto con la portería; baja a su lugar cuando ya entra el contenido. 1586: la orilla de arriba del balón en la foto.
  const pc = W >= 1024 && !enApp(), n = pc ? 25 : 10, trav = L.y + PASTO.g * f, bajita = pc ? trav - Math.max(trav - 112, H - 80 - (1586 - PASTO.g) * f) : 0, aguanta = bajita > 8 ? bajita : 0, sua = (k) => k * k * (3 - 2 * k);
  const falta = (u) => (pc ? 1 - sua(Math.min(1, u / (aguanta ? .46 : .52))) : (1 - u) ** 2.2), frena = (u) => aguanta * (1 - sua(Math.max(0, (u - .62) / .38)));
  return Array.from({ length: n + 1 }, (_, i) => { const u = i / n, t = c0 + (1 - c0) * u, z = cerca(u); if (i === n) return [1, "none"];
    const x = W / 2 - (W / 2 - L.x) * z, y = Math.max(H - tope * z, Math.min(0, alto(z) - baja * falta(u) - frena(u)));
    return [t, `translate(${(x - L.x - ox * (1 - z)).toFixed(1)}px, ${(y - L.y - oy * (1 - z)).toFixed(1)}px) scale(${z.toFixed(4)})`]; });
}
const acostada = () => ancho.matches && !sinAcostada;
const enApp = () => document.body.classList.contains("modo-app"), ahorra = () => !!(navigator.connection && navigator.connection.saveData);
let vid = {}, F = [], pide = {};
let caja = null, paso = null, retrato = null, punto = null, lugar = null, saltar = null, turno = 0, ultima = "", sinVideo = false;
const $ = (s) => caja.querySelector(s), espera = (ms) => new Promise((ok) => setTimeout(ok, ms, false));

function montar() {
  if (caja) return;
  caja = document.createElement("div"); caja.id = "escena"; caja.setAttribute("aria-hidden", "true");
  caja.innerHTML = `<b class="esc-g"></b><div class="esc-alto"><img alt="" decoding="async"></div><div class="esc-foto"><img alt="" decoding="async"></div><div class="esc-cerca"><div class="esc-toma"><img class="esc-dron" alt="" decoding="async" fetchpriority="high" width="${TOMA.w}" height="${TOMA.h}">${PROPIO ? "" : `<img class="esc-liga" alt="" src="${LIGA.carpeta}img/escudo.webp">`}<canvas width="${PROPIO ? 540 : 360}" height="${PROPIO ? 957 : 638}"></canvas><video data-v="baja" muted playsinline preload="none"></video><video data-v="sube" muted playsinline preload="none"></video><canvas class="esc-suelo" width="1344" height="845"></canvas></div><img class="esc-acostada" alt="" decoding="async" fetchpriority="high"></div><i class="esc-luz"></i>`;
  document.body.prepend(caja);
  ancho.addEventListener("change", () => { if (punto) poner(punto); }); addEventListener("resize", () => { if (punto === "balon") ponFoto(); acomodar(); });
  const baja = () => document.body.classList.toggle("leyendo", scrollY > 40); addEventListener("scroll", baja, { passive: true }); baja(); // al bajar por la página, la cancha se oscurece pareja
  if (!DEDO) addEventListener("scroll", () => { if (!pendiente) pendiente = requestAnimationFrame(alDedo); }, { passive: true }); // donde el navegador no lo hace solo
  addEventListener("scroll", () => { if (!pxPend) pxPend = requestAnimationFrame(parallax); }, { passive: true });
  alCambiar(cambiaTema);
  alCargar(estiloCopia); // ver estiloCopia: es trabajo pesado y la portada no lo necesita para verse
  // Tocar durante el recorrido lo termina. Si el toque fue en un enlace o un botón, además hace lo suyo; en cualquier otra parte, solo adelanta la cámara.
  addEventListener("click", (e) => { if (!saltar) return; if (!(e.target.closest && e.target.closest("a[href], button, summary, label, input, select, textarea"))) { e.preventDefault(); e.stopPropagation(); } saltar(); }, true);
}

// ---------- el acercamiento con el dedo, en el inicio ----------
// Al deslizar en el inicio la cancha se acerca al escudo, a la par del dedo, y al regresar se aleja. Solo con la pantalla parada (celular y tableta).
// Lo mueve el propio navegador atado al desplazamiento (reforma.css, "cerca"): no pasa por la página, así que no se traba aunque el celular esté ocupado.
// Con los navegadores que no lo tienen se hace aquí, una vez por cuadro. Al tocar un botón, el recorrido sale desde donde esté la cámara.
const DEDO = !!(window.CSS && CSS.supports && CSS.supports("animation-timeline: scroll()")), CERCA = 1.7; let pendiente = 0;
function alDedo() { pendiente = 0; if (saltar || punto !== "dron" || ancho.matches) return; $(".esc-cerca").style.transform = `scale(${(1 + (CERCA - 1) * Math.min(1, Math.max(0, scrollY / innerHeight))).toFixed(4)})`; }
// La toma tal como se ve en este momento, ya con lo que se haya acercado.
let zoom = 1;
function tomaCerca(t) {
  apaga(); const c = $(".esc-cerca"), z = new DOMMatrixReadOnly(getComputedStyle(c).transform).a; c.style.transform = ""; zoom = z > 1.001 ? z : 1;
  const m = /translate\((-?[\d.]+)px, (-?[\d.]+)px\) scale\(([\d.]+)\)/.exec(t || ""); if (!(z > 1.001) || !m) return "";
  const [ox, oy] = centro; return T({ x: ox + z * (m[1] - ox), y: oy + z * (m[2] - oy), s: m[3] * z });
}

// ---------- dónde queda la toma en la pantalla ----------
let centro = [0, 0];
// Parallax: al bajar por la página la cancha sube más despacio que el contenido, para que se sienta la profundidad. Para eso la foto trae un 5 %
// de sobra abajo (el travesaño sigue en su lugar). Con ahorro de datos o «menos movimiento» se mueve menos, pero no se quita.
const PX = 1.05, menosMov = matchMedia("(prefers-reduced-motion: reduce)"); let sobra = 0, px = -1, pxPend = 0;
function parallax() {
  pxPend = 0; const k = menosMov.matches || ahorra() ? .04 : .12, v = punto === "balon" ? Math.min(sobra, 90, Math.max(0, scrollY) * k) : 0;
  if (Math.abs(v - px) < .5) return; px = v; document.body.style.setProperty("--px", v.toFixed(1) + "px");
}
const T = (p) => `translate(${p.x.toFixed(2)}px, ${p.y.toFixed(2)}px) scale(${p.s.toFixed(5)})`;
function lugares() {
  const W = caja.clientWidth, H = caja.clientHeight, b = H / TOMA.h, g = $(".esc-g"), cy = g.offsetHeight, P = PASTO, oy0 = g.offsetTop; let d;
  const N = LLENA(); let plana = null;
  if (acostada()) { // la foto cubre la pantalla completa, con el escudo a la mitad (en tabletas y celulares acostados, un poco a la derecha del menú)
    const x = W * (W >= 1024 || enApp() ? .5 : .6), k = Math.max(Math.max(x, W - x) / N.largo, H / 2 / N.alto), y = Math.min(N.alto * k, Math.max(H - N.alto * k, cy));
    plana = { k, w: N.largo * 2 * k, h: N.alto * 2 * k, x: x - N.largo * k, y: y - N.alto * k }; d = { s: Math.max(W / 2 / N.pasto * 1.14, k), x, y }; d.x = Math.min(N.pasto * d.s, Math.max(W - N.pasto * d.s, x));
  } else if (W < 640) d = { s: Math.max(b, W / TOMA.w) * 1.02, x: W * .51, y: cy }; // el celular se queda como estaba
  else d = { s: Math.max(b * 1.02, W / 2 / N.pasto), x: W * .5, y: cy }; // tableta parada: el pasto va de orilla a orilla
  const f = Math.max(W / P.w, ((H - oy0) * PX) / (P.h - P.g)), ox = Math.min(0, Math.max(W - P.w * f, W / 2 - P.medio * f)), oy = oy0 - P.g * f; // la foto llena la pantalla, con el travesaño donde dice el diseño
  const lleno = Math.max(W / TOMA.w, b);
  return { W, H, centro: [d.x, d.y], plana, foto: { w: P.w * f, h: P.h * f, x: ox, y: oy }, dron: T({ s: d.s, x: d.x - TOMA.cx * d.s, y: d.y - TOMA.cy * d.s }), aerea: enCancha(W), balon: T({ s: RECORTE.w * f / TOMA.w, x: ox + RECORTE.x * f, y: oy + RECORTE.y * f }), pasa: PASA().map(([t, c]) => { const s = W / TOMA.w * 1.14; return [t, T({ s, x: -W * .07, y: Math.min(0, Math.max(H - TOMA.h * s, cy - c * TOMA.h * s)) })]; }), medio: ancho.matches ? T({ s: W / TOMA.w * 1.12, x: -W * .06, y: 0 }) : T({ s: lleno, x: (W - TOMA.w * lleno) / 2, y: 0 }) };
}
// La toma aérea, encimada en la cancha donde se acomodan los jugadores (o donde va a quedar, si todavía no se dibuja).
function enCancha(W) {
  const n = document.querySelector(".pitch"), q = n && n.offsetWidth ? n.getBoundingClientRect() : { left: 16, top: 330, width: W - 32 }, s = q.width / JUEGO.w;
  return T({ s, x: q.left - JUEGO.x * s, y: q.top - JUEGO.y * s });
}
function acomodar() {
  if (!caja || !caja.clientWidth) return; const L = lugares(), f = $(".esc-foto");
  f.style.cssText = `width:${L.foto.w.toFixed(1)}px;height:${L.foto.h.toFixed(1)}px;left:${L.foto.x.toFixed(1)}px;top:${L.foto.y.toFixed(1)}px`;
  sobra = Math.max(0, L.foto.y + L.foto.h - caja.clientHeight); px = -1; parallax();
  centro = L.centro; $(".esc-cerca").style.transformOrigin = `${centro[0].toFixed(1)}px ${centro[1].toFixed(1)}px`;
  if (L.plana) { const a = L.plana; $(".esc-acostada").style.cssText = `width:${a.w.toFixed(1)}px;height:${a.h.toFixed(1)}px;left:${a.x.toFixed(1)}px;top:${a.y.toFixed(1)}px`; }
  $(".esc-toma").style.transform = ultima = L[punto || "dron"]; retrataFondo();
}
function poner(p) {
  punto = p; caja.dataset.punto = p;
  if (p === "dron") poner1(); else if (p === "balon") ponFoto(); else { poner1(); ponAlto(); }
  acomodar();
}
const pone = (sel, f) => { const i = $(sel), s = IMG(f); if (i.getAttribute("src") !== s) i.src = s; };
// La toma de arriba llega primero en una versión de 1080 puntos de ancho (AVIF): en el celular se ve igual de nítida y pesa la mitad,
// así la portada aparece antes. Ya cargada la página, se cambia sola por la completa (más detalle al acercarse con el dedo o en pantallas
// de muchos puntos). En computadora, y donde el navegador no la sabe abrir, va la completa desde el principio. index.html pide la misma.
const AVIF = "fetchPriority" in HTMLImageElement.prototype; let dronCompleto = false;
// La medida que pide esta pantalla (la foto llena el alto: ancho de la foto = alto de la pantalla x 1619/2870), en puntos reales: la más chica que alcanza.
const MEDIDA = () => { const n = Math.max(innerWidth, innerHeight * 0.5641) * (devicePixelRatio || 1); return n <= 940 ? "dron-940.avif" : n <= 1080 ? "dron-1080.avif" : n <= 1350 ? "dron-1350.avif" : "dron.webp"; };
const DRON = () => (dronCompleto || !AVIF || ancho.matches ? "dron.webp" : MEDIDA());
function completarDron() {
  if (dronCompleto) return; dronCompleto = true; const i = $(".esc-dron"), s = IMG("dron.webp"); if (!i || i.getAttribute("src") === s) return;
  const n = new Image(); n.src = s; n.decode().then(() => { if (!/dron-\d+\.avif/.test(i.getAttribute("src") || "")) return; i.src = s; const c = $(".esc-centro"); if (c) c.dataset.de = i.src; }).catch(() => {});
}
let planaCompleta = false; const PLANA = () => (AVIF && !planaCompleta && caja.clientWidth * (devicePixelRatio || 1) <= 2000 ? "acostada-1920.avif" : "acostada.webp");
const ponPlana = () => { const i = $(".esc-acostada"); caja.classList.toggle("ancha", acostada()); if (!acostada()) return; i.onerror = () => { if (/avif/.test(i.src)) { i.src = IMG("acostada.webp"); return; } sinAcostada = true; ponPlana(); acomodar(); }; pone(".esc-acostada", PLANA()); }; // si no está (otra liga), va la toma de siempre
const poner1 = (ya) => { ponPlana(); const i = $(".esc-dron"); i.onerror = () => { if (/dron-\d+\.avif/.test(i.src)) { dronCompleto = true; i.src = IMG("dron.webp"); } }; const va = () => { pone(".esc-dron", DRON()); ponCentro(); }; if (ya || !acostada() || i.getAttribute("src")) va(); }, // acostada: la parada no se ve, así que ni se baja; si la ligera no está (otra liga), va la completa
  ponAlto = () => pone(".esc-alto img", ancho.matches && !ahorra() && caja.clientWidth * (devicePixelRatio || 1) > 1650 ? "aerea-ancha.webp" : "aerea.webp"); // la ancha: el tramo de en medio, con más puntos
// El escudo y las letras del centro, con casi el doble de detalle: al deslizar en el inicio la cámara se acerca justo ahí. Va encima de la toma, en el mismo lugar,
// y llega después de ella. Si no está (otra liga) o hay ahorro de datos, se ve la toma sola.
const ponCentro = () => { const i = $(".esc-dron"), s = i.src; let c = $(".esc-centro"); if (!PROPIO || ancho.matches || ahorra() || (c && c.dataset.de === s)) return; if (!c) { c = document.createElement("img"); c.className = "esc-centro"; c.alt = ""; c.decoding = "async"; i.after(c); } c.classList.remove("ve"); c.dataset.de = s; c.onload = () => c.classList.add("ve"); llega(i, 20000).then(() => { if (c.dataset.de === s) c.src = IMG("centro.webp"); }); };
// Cuál de las dos fotos toca: la grande, si la pantalla pide más puntos de los que trae la otra y su tramo alcanza a cubrirla.
const cual = () => { const L = lugares().foto, k = PASTO.h / L.h, a = -L.y * k; return !sinAncha && !ahorra() && L.w * (devicePixelRatio || 1) > (ancho.matches ? 1380 : 1900) && a >= ANCHA.y + 20 && a + caja.clientHeight * k <= ANCHA.y + ANCHA.h - 20 ? ANCHA : { f: PASTO.f, y: 0, h: PASTO.h }; };
const ponFoto = () => {
  const i = $(".esc-foto img"), c = cual(), s = IMG(c.f); if (i.dataset.de !== s) { i.dataset.de = s; const n = new Image(), va = () => { if (i.dataset.de !== s) return; i.style.top = c.y / PASTO.h * 100 + "%"; i.style.height = c.h / PASTO.h * 100 + "%"; i.dataset.y = c.y; i.dataset.h = c.h; i.src = s; }; if (!i.getAttribute("src")) va(); else { n.onload = () => { va(); ponSuelo(); retrataFondo(); }; n.src = s; } }
  if (c === ANCHA) i.onerror = () => { sinAncha = true; ponFoto(); }; ponSuelo();
};
// El resto del pasto, que asoma debajo del video al final de la bajada: un pedazo de la misma foto, con la orilla de arriba desvanecida.
// Se dibuja una sola vez, antes del toque: hacerlo a medio recorrido (foto entera y máscara sobre el video) es lo que lo trababa.
const SUELO = { y: 2141, h: 845, orilla: .243 }; let suelo = "";
async function ponSuelo() {
  const i = $(".esc-foto img"), s = i.src; if (suelo === s) return; suelo = s;
  if (!(await llega(i, 20000)) || i.src !== s) { if (suelo === s) suelo = ""; return; }
  try { await i.decode(); } catch (e) { /* se pinta igual */ }
  if (i.src !== s) return;
  const c = $(".esc-suelo"), x = c.getContext("2d"), g = x.createLinearGradient(0, 0, 0, c.height * SUELO.orilla); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "#000");
  x.globalCompositeOperation = "copy"; const y0 = +i.dataset.y, k = i.naturalWidth / PASTO.w, h = Math.min(SUELO.h, y0 + +i.dataset.h - SUELO.y); x.drawImage(i, 0, (SUELO.y - y0) * k, i.naturalWidth, h * k, 0, 0, c.width, c.height * h / SUELO.h); x.globalCompositeOperation = "destination-in"; x.fillStyle = g; x.fillRect(0, 0, c.width, c.height);
}
// El aparato pasó de claro a oscuro, o al revés, con la página abierta: mismas tomas, con la otra luz.
function cambiaTema() { if (saltar) saltar(); vid = {}; F = []; pide = {}; caja.querySelectorAll("video").forEach((v) => { v.removeAttribute("src"); v.dataset.listo = ""; }); if (punto) { poner(punto); preparar(); } }
const llega = (i, ms) => (i.complete && i.naturalWidth ? Promise.resolve(true) : Promise.race([new Promise((ok) => { i.addEventListener("load", () => ok(true), { once: true }); i.addEventListener("error", () => ok(false), { once: true }); }), espera(ms)]));

// ---------- el recorrido, listo antes del toque ----------
// Prueba de una vez si este celular deja correr el video. Si no, se quedan los cuadros.
function cargar(v) {
  const trae = (f) => fetch(VID(f)).then((r) => (r.ok ? r.blob() : Promise.reject(new Error("video")))), grande = ancho.matches && !ahorra() && caja.clientWidth * (devicePixelRatio || 1) > 1650;
  // en computadora grande, el mismo recorrido con más puntos: ahí el cielo del ligero se veía en cuadritos. Si no está, el de siempre.
  return vid[v] || (vid[v] = (grande ? trae(VIDEO[v].replace(".", "-ancho.")).catch(() => trae(VIDEO[v])) : trae(VIDEO[v])).then(async (b) => {
    const n = $(`[data-v="${v}"]`); n.muted = true; n.preload = "auto"; n.src = URL.createObjectURL(b.type ? b : new Blob([b], { type: "video/mp4" })); n.load();
    while (saltar) await espera(200); // ya va corriendo un recorrido: no estorbar
    let toque = false; const ok = await Promise.race([n.play().then(() => true), espera(1500)]).catch((e) => { toque = e && e.name === "NotAllowedError"; return false; });
    if (saltar && saltar.v === v) { n.dataset.listo = ok ? 1 : ""; return ok; }
    n.pause(); try { n.currentTime = 0; } catch (e) { /* sin cambio */ }
    if (ok || toque) n.dataset.listo = ok ? 1 : "toque"; else sinVideo = true; // con ahorro de batería no corre solo, pero con el toque de la persona sí
    return ok;
  }).catch(() => { delete vid[v]; return false; }));
}
// Los cuadros: a trae uno de cada cuatro (llega muy pronto), b los demás. 
function cuadros(k) {
  return pide[k] || (pide[k] = fetch(VID(CUADROS[k])).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error("cuadros")))).then(async (b) => {
    const d = new DataView(b), n = d.getUint8(0); let o = 1 + n * 5;
    await Promise.all(Array.from({ length: n }, (x, i) => { const q = d.getUint8(1 + i * 5), l = d.getUint32(2 + i * 5, true), t = new Blob([new Uint8Array(b, o, l)], { type: "image/webp" }); o += l; return foto(t).then((im) => { F[q] = im; }); }));
    return true;
  }).catch(() => { delete pide[k]; return false; }));
}
const foto = (t) => (window.createImageBitmap ? createImageBitmap(t).catch(() => suelta(t)) : suelta(t));
const suelta = (t) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = URL.createObjectURL(t); });
function dibuja(p) {
  const c = $("canvas"), x = c.getContext("2d"), q = Math.max(0, Math.min(1, p)) * ULTIMO; let a = Math.floor(q), z = Math.ceil(q);
  while (a > 0 && !F[a]) a--; while (z < ULTIMO && !F[z]) z++;
  if (!F[a] && !F[z]) return false;
  const junto = z - a < 2; // con todos los cuadros va uno tras otro, nítido; con pocos, se mezclan
  x.globalAlpha = 1; x.drawImage((junto && q - a > .5 ? F[z] : F[a]) || F[z] || F[a], 0, 0, c.width, c.height);
  if (F[a] && F[z] && !junto) { x.globalAlpha = (q - a) / (z - a); x.drawImage(F[z], 0, 0, c.width, c.height); }
  return true;
}
// El movimiento suave de la portada en computadora (suave.js): cuando ya se ve y está quieta.
// Y como de cerca se piden más puntos, la foto acostada se cambia por la completa, ya abierta, sin que se note.
const completarPlana = () => { if (planaCompleta || ahorra() || !acostada()) return; const n = new Image(); n.src = IMG("acostada.webp"); n.decode().then(() => { planaCompleta = true; if (!saltar && punto === "dron") pone(".esc-acostada", PLANA()); }).catch(() => {}); };
// Un rato después de que la portada ya se ve, la foto del pasto se deja dibujada (sin que se note) para que la bajada no espere por ella.
const tibia = () => setTimeout(() => { if (acostada() && punto === "dron" && $(".esc-foto img").naturalWidth) caja.classList.add("tibia"); }, 2500);
const suaviza = () => { completarPlana(); tibia(); if (punto === "dron" && lugar === "inicio") enciende($(".esc-cerca"), () => punto === "dron" && lugar === "inicio" && !saltar).catch(() => {}); };
async function preparar() {
  addEventListener("scroll", completarDron, { once: true, passive: true }); setTimeout(completarDron, 6000);
  if (acostada() && document.body.classList.contains("sitio")) { if (punto !== "balon") ponFoto(); else poner1(); return; } // pantalla ancha: la bajada va con las dos fotos grandes (vuelo), sin videos
  await cuadros("a");
  if (ahorra()) sinVideo = true;                                      // con ahorro de datos: solo los cuadros, que sirven de ida y de regreso
  if (punto !== "balon") { ponFoto(); if (!sinVideo) await cargar("baja"); } else { poner1(); if (!sinVideo) await cargar("sube"); }
  if (sinVideo || caja.querySelector('[data-listo="toque"]')) await cuadros("b");
}

// En la app no hay bandera: la toma se acerca un poco.
// Igual que la bandera: empieza a moverse cuando la sección ya está dibujada, para que no dé un salto a la mitad.
let acerca = null;
function acercar() {
  const f = $(".esc-foto"); if (!f.animate) return () => {};
  const a = acerca = f.animate([{ transform: "scale(1.16)" }, { transform: "none" }], { duration: 900, easing: "cubic-bezier(.2,.7,.2,1)" }); a.pause();
  const fin = new Promise((ok) => { pasa = ok; }), mia = pasa, i = document.createElement("i"); entera = fin; i.className = "ps-aviso"; i.setAttribute("aria-hidden", "true"); document.body.append(i);
  const va = () => { i.remove(); if (a.playState === "paused") a.play(); }, ya = () => { if (pasa === mia) quitaPaso(); }; setTimeout(() => { va(); setTimeout(ya, 700); }, 1500);
  return async (tarjetas) => { await dibujada(i, tarjetas); if (pasa !== mia) return i.remove(); calmado = fin; await dosCuadros(); va(); setTimeout(ya, 700); };
}

// ---------- la bandera, entre una sección y otra de la página ----------
// Una sola, de corrido: delante sigue la sección anterior y detrás ya está la nueva. La anterior es una copia, encima de la nueva y con su mismo fondo,
// recortada por una orilla inclinada que avanza con la bandera. Todo son desplazamientos, para que el celular los mueva sin volver a pintar.
const INCLINA = 22, MEDIDAS = ["--tm", "--enc", "--g", "--gh", "--alto", "--cy", "--tit"];
// Cómo estaba la pantalla justo antes de cambiar (al tocar, antes de que cambie nada).
export function retratar() {
  if (!caja || punto !== "balon" || enApp()) { retrato = null; return; }
  const e = getComputedStyle(document.body);
  retrato = { y: scrollY, clase: document.body.className.replace(/\b(viajando|llegando|fijo)\b/g, ""), foto: $(".esc-foto").style.cssText, luz: MEDIDAS.map((m) => `${m}:${e.getPropertyValue(m)}`).join(";") };
}
const quitaPaso = () => { if (paso) { paso.remove(); paso = null; if (fondo) fondo.c.remove(); } if (acerca && acerca.playState === "paused") acerca.play(); acerca = null; if (pasa) { pasa(); pasa = calmado = entera = null; } };
// Mientras la bandera va pasando no se mete nada nuevo en la pantalla: quien llegue tarde con una tarjeta espera aquí a que termine.
let calmado = null, entera = null, pasa = null;
// Se cumple cuando la sección nueva ya está: sus tarjetas, sus imágenes a la vista y su primer dibujo. Si algo tarda, no se espera más de un momento.
function dibujada(aviso, tarjetas) {
  const aLaVista = () => [...document.getElementById("app").querySelectorAll("img")].filter((i) => i.getAttribute("src") && !i.closest(".espera") && i.getBoundingClientRect().top < innerHeight * 1.2);
  // Una animación que no se ve: cuando el celular avisa que ya la lleva él, es que terminó de dibujar lo que hay en pantalla.
  const lista = aviso.animate([{ opacity: .001 }, { opacity: .002 }], { duration: 900 }).ready.catch(() => {});
  return Promise.race([Promise.all([lista, Promise.resolve(tarjetas).then(() => Promise.all(aLaVista().map((i) => i.decode().catch(() => {}))))]), espera(tarjetas ? 420 : 260)]);
}
const dosCuadros = () => Promise.race([new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))), espera(150)]); // con la página tapada no hay cuadros: que no se quede puesta
export const calma = () => calmado || Promise.resolve();
// Lo que cuesta dibujar espera a que la bandera haya pasado, desde antes de que arranque.
export const despues = () => entera || Promise.resolve();
// La foto del pasto que lleva la copia: un retrato de lo que se ve, tomado con la pantalla quieta. Copiar la foto entera al momento del toque
// hacía que el celular la pidiera y la abriera otra vez, justo cuando arrancaba la bandera.
let fondo = null, alRato = 0;
const claveFondo = (css = $(".esc-foto").style.cssText) => [$(".esc-foto img").src, caja.clientWidth, caja.clientHeight, devicePixelRatio, css].join("|");
function retrataFondo() {
  clearTimeout(alRato); if (punto !== "balon" || enApp()) return;
  alRato = setTimeout(async () => {
    const i = $(".esc-foto img"); if (saltar || paso) return retrataFondo(); if (punto !== "balon" || !caja.clientWidth || (fondo && fondo.clave === claveFondo())) return;
    if (!(await llega(i, 20000))) return; try { await i.decode(); } catch (e) { return; }
    if (saltar || paso) return retrataFondo(); if (punto !== "balon") return;
    const L = lugares().foto, n = L.h / PASTO.h, k = Math.min(devicePixelRatio || 1, i.naturalWidth / L.w), c = document.createElement("canvas"), x = c.getContext("2d"); c.className = "ps-foto";
    c.width = Math.round(caja.clientWidth * k); c.height = Math.round(caja.clientHeight * k); x.imageSmoothingQuality = "high"; x.drawImage(i, L.x * k, (L.y + i.dataset.y * n) * k, L.w * k, i.dataset.h * n * k); fondo = { c, clave: claveFondo() };
  }, 500);
}
// La copia de un panel que se va, mientras pasa la bandera hacia la página de la liga: las reglas del panel dicen «body:not(.sitio)», y el cuerpo
// ya es la página. Aquí se escriben otra vez para la copia, con el mismo peso, una sola vez y cuando la pantalla está quieta.
let copiaLista = false;
function estiloCopia() {
  if (copiaLista) return; copiaLista = true;
  const partes = (sel) => { const r = []; let d = 0, a = ""; for (const ch of sel) { if (ch === "(") d++; if (ch === ")") d--; if (ch === "," && !d) { r.push(a); a = ""; } else a += ch; } return r.concat(a); };
  const uno = (sel) => partes(sel).map((x) => { const m = /^(\s*(?:html\S*\s+)?)(\S*:not\(\.sitio\)\S*)(.*)$/.exec(x); if (!m) return null; // html.dia va antes: también envuelve a la copia
    const c = m[2] === ":where(body:not(.sitio))" ? ":where(#paso .ps-recta):not(.sitio)" : ":where(#paso .ps-recta)" + m[2].replace(/^body/, ""); return m[1] + c + m[3]; }).filter(Boolean).join(", ");
  const de = (reglas) => [...reglas].map((r) => r.selectorText ? ((x) => (x ? `${x}{${r.style.cssText}}` : ""))(uno(r.selectorText)) : r.media && r.cssRules ? ((x) => (x ? `@media ${r.media.mediaText}{${x}}` : ""))(de(r.cssRules)) : "").join("");
  let t = ""; for (const h of document.styleSheets) { try { t += de(h.cssRules); } catch (e) { /* hoja de otro sitio */ } }
  const st = document.createElement("style"); st.id = "ps-copia"; st.textContent = t; document.head.append(st);
}
function barrer(n) {
  estiloCopia(); // ya está hecho casi siempre; si alguien toca antes de que cargue la página, se hace aquí
  const app = document.getElementById("app"), r = retrato; retrato = null;
  if (!r || !app || !app.firstElementChild || !app.animate) { poner(n); return () => {}; }
  const copia = app.cloneNode(true); copia.querySelectorAll("[name]").forEach((x) => x.removeAttribute("name")); copia.querySelectorAll("video, iframe, .cj, .vl").forEach((x) => x.remove());
  const m = document.createElement("div"); m.id = "paso"; m.setAttribute("aria-hidden", "true"); m.inert = true;
  m.innerHTML = `<div class="ps-sesgo"><div class="ps-corte"><div class="ps-mira"><div class="ps-recta ${r.clase}" style="${r.luz}"><div class="ps-fondo"><div class="esc-foto" style="${r.foto}"></div><i class="esc-luz"></i></div><div class="ps-hoja"></div></div></div></div></div><div class="ps-sesgo"><i class="ps-bandera"></i></div><i class="ps-aviso"></i>`;
  if (fondo && fondo.clave === claveFondo(r.foto)) m.querySelector(".esc-foto").replaceWith(fondo.c); else m.querySelector(".esc-foto").append($(".esc-foto img").cloneNode());
  const hoja = m.querySelector(".ps-hoja"); hoja.append(copia);
  document.body.append(m); hoja.scrollTop = r.y; paso = m; entera = new Promise((ok) => { pasa = ok; });
  const W = document.documentElement.clientWidth, H = innerHeight, t = Math.tan(INCLINA * Math.PI / 180) * H, b = m.querySelector(".ps-bandera"), B = b.offsetWidth, corte = m.querySelector(".ps-corte"), mira = m.querySelector(".ps-mira");
  corte.style.width = mira.style.width = mira.firstElementChild.style.width = hoja.style.width = W + "px"; corte.style.width = W + t + "px";
  // La inclinación está fija (reforma.css, .ps-sesgo y .ps-recta) y lo único que se anima es el desplazamiento: si se anima también la inclinación,
  // el celular vuelve a dibujar la copia entera al arrancar. Y va inclinada desde que se pone: derecha taparía por completo a la sección nueva,
  // y lo que está tapado no lo dibuja hasta que la bandera lo destapa.
  const x0 = -B / 2, x1 = W + t + B / 2, en = (x) => [[corte, x], [mira, -x], [b, x - B / 2]].map(([e, v]) => [e, `translateX(${v}px)`]), v0 = en(x0), v1 = en(x1);
  v0.forEach(([e, v]) => { e.style.transform = v; });
  poner(n);
  return async (tarjetas) => {
    await dibujada(m.querySelector(".ps-aviso"), tarjetas); if (paso !== m) return; calmado = entera; await dosCuadros(); if (paso !== m) return;
    const o = { duration: W < 700 ? 620 : 760, easing: "linear", fill: "both" }, [, , a] = v0.map(([e, v], i) => e.animate([{ transform: v }, { transform: v1[i][1] }], o)), ya = () => { if (paso === m) quitaPaso(); };
    a.finished.then(ya, () => {}); setTimeout(ya, o.duration + 500); // si el celular congela la animación, la página sigue
  };
}

// La cámara baja derecho hacia el escudo: de la cancha acostada de la portada a la toma con la que empieza el recorrido (y de regreso, al volver al inicio).
// Las dos fotos se mueven juntas con el escudo del mismo tamaño y en el mismo lugar, así que al cambiar una por la otra el escudo ni se nota.
function girar(entra) {
  const a = $(".esc-acostada"), t = $(".esc-toma"), L = lugares(), P = L.plana; if (!P || !a.animate || !(a.complete && a.naturalWidth)) return null;
  const N = LLENA(), ox = P.x + N.largo * P.k, oy = P.y + N.alto * P.k, [cx, cy] = L.centro, s = +/scale\(([\d.]+)\)/.exec(L.dron)[1];
  const A = (x, y, z) => `translate(${x - ox}px, ${y - oy}px) scale(${z / P.k})`, B = (x, y, z) => `translate(${x}px, ${y}px) scale(${z}) translate(${-TOMA.cx}px, ${-TOMA.cy}px)`;
  const o = { duration: GIRO, easing: entra ? "cubic-bezier(.4,0,.7,.7)" : "cubic-bezier(.3,.3,.6,1)", fill: "both" }, va = (l) => (entra ? l : l.reverse());
  const z = entra ? zoom : 1, x0 = cx + (ox - cx) * z, y0 = cy + (oy - cy) * z; // si ya se había acercado al bajar por la portada, sale desde ahí
  const an = [a.animate(va([{ transform: A(x0, y0, P.k * z) }, { transform: A(cx, cy, s) }]), o), t.animate(va([{ transform: B(x0, y0, P.k * z) }, { transform: B(cx, cy, s) }]), o),
    a.animate(entra ? [{ opacity: 1 }, { opacity: 1, offset: .82 }, { opacity: 0 }] : [{ opacity: 0 }, { opacity: 1, offset: .18 }, { opacity: 1 }], { duration: GIRO, fill: "both" })];
  return { an, fin: Promise.race([Promise.all(an.map((x) => x.finished)).catch(() => {}), espera(GIRO + 250)]), quita: () => an.forEach((x) => x.cancel()) };
}
// La bajada en pantalla ancha, sin video: la cámara vuela sobre la foto grande de la cancha (se acerca al escudo, sigue hacia el pasto y se va levantando) y de ahí
// pasa a la foto grande del pasto (levanta). Todo son fotos nítidas y lo mueve la tarjeta de video; los videos se quedan para celular, tableta y la alineación.
const VUELO = GIRO + DURA, CRUCE = [.5, .6];
function vuelo() {
  const L = lugares(), P = L.plana, N = LLENA(), ox = P.x + N.largo * P.k, oy = P.y + N.alto * P.k, [cx, cy] = L.centro, D = 1000, K = [];
  for (let i = 0; i <= 20; i++) { const u = i / 20, e = u * u * (3 - 2 * u), z = zoom * (1 - u) + (1 + 2.1 * u ** 1.5) * u, v = Math.max(0, (u - .28) / .72) ** 1.6; // z: qué tan cerca; v: cuánto se ha ido del escudo hacia el pasto, y levantado
    const q = [165 * P.k * v, -95 * P.k * v], x = cx + (ox - cx) * zoom + (L.W * .5 - cx) * e * .6, y = cy + (oy - cy) * zoom + (L.H * .62 - cy) * v;
    K.push([u * CRUCE[1], `translate(${(x - ox).toFixed(1)}px, ${(y - oy).toFixed(1)}px) perspective(${D}px) translateZ(${(D - D / z).toFixed(1)}px) rotateX(${(34 * v).toFixed(2)}deg) rotateZ(${(-7 * v).toFixed(2)}deg) translate(${(-q[0]).toFixed(1)}px, ${(-q[1]).toFixed(1)}px)`]); }
  return K;
}
let giro = null; const quitaGiro = () => { if (giro) { giro.quita(); giro = null; } };

// Arranca el recorrido y regresa enseguida: la sección se pone debajo mientras la cámara se mueve.
function rodar(v, n) {
  const desde0 = punto, x = $(`[data-v="${v}"]`), lienzo = $("canvas"), toma = $(".esc-toma"), yo = ++turno, body = document.body.classList, sube = n !== "balon", cerca = punto === "dron" ? tomaCerca(ultima) : "", antes = cerca || ultima, L = lugares();
  const sigo = () => yo === turno, de = sube ? L.balon : L[punto === "aerea" ? "aerea" : "dron"], relojes = [], ac = $(".esc-acostada"), ft = $(".esc-foto"), fi = $(".esc-foto img"), vuela = acostada() && n !== "aerea" && desde0 !== "aerea" && !!ft.animate && ac.complete && !!ac.naturalWidth && fi.complete && !!fi.naturalWidth, LARGO = vuela ? VUELO : DURA; let anima = null, inicio = 0, con = "";
  const desde = punto; quitaGiro(); ponFoto(); poner1(!vuela); if (n === "aerea") ponAlto(); acomodar(); toma.style.transform = (desde === "dron" && acostada() ? L.dron : antes) || de;
  caja.classList.add("rueda", v); body.add("viajando");
  // De día no hay negro que esconda la orilla de la foto: en celular la toma empieza a llenar la pantalla desde el toque, sin esperar al video.
  const claro = document.documentElement.classList.contains("dia") && !ancho.matches;
  if (claro && !sube && toma.animate) anima = toma.animate([{ transform: antes || de }, { transform: L.medio }], { duration: 170, easing: "ease-out", fill: "both" });
  // Lo que pasa al final (el pasto de abajo, la foto real, la luz y el desvanecido del video) va en la misma línea de tiempo que la cámara y se
  // deja programado desde el principio: el celular lo corre aparte, sin esperar a que la página termine de acomodarse.
  const capas = [], foto2 = $(n === "balon" ? ".esc-foto img" : n === "dron" ? (vuela ? ".esc-acostada" : ".esc-dron") : ".esc-alto img"), SUAVE = 240, TODO = LARGO + SUAVE;
  const capa = (e, pasos) => { if (e.animate) capas.push(e.animate(pasos.map(([opacity, ms]) => ({ opacity, offset: ms / TODO })), { duration: TODO, fill: "both" })); };
  const fin = () => {
    if (!sigo()) return; turno++; relojes.forEach(clearTimeout); saltar = null; if (con === "cuadros") dibuja(sube ? 0 : 1);
    const lista = foto2.complete && foto2.naturalWidth, mio = turno; caja.classList.add("quieta"); quitaGiro(); poner(n);
    if (n === "dron" && !corta && !vuela) { giro = girar(false); if (giro) { const g = giro; g.fin.then(() => { if (giro === g) quitaGiro(); }); } }
    body.remove("viajando"); caja.classList.remove("rueda", "llega", "fija", "gira", "parada"); if (!lista) caja.classList.add("aguarda"); // con mala señal se queda el último cuadro hasta que llegue la foto
    if (anima) anima.cancel(); capas.forEach((a) => a.cancel());
    const limpia = () => { if (mio !== turno) return; caja.classList.remove("aguarda", v); lienzo.classList.remove("ve"); x.classList.remove("ve"); x.pause(); try { x.currentTime = 0; } catch (e) { /* sin cambio */ } };
    if (lista) limpia(); else llega(foto2, 20000).then(limpia);
    setTimeout(() => { if (mio !== turno) return; caja.classList.remove("quieta"); body.remove("llegando"); preparar(); suaviza(); }, 300); // lo pesado, ya con todo quieto
  };
  let corta = false; saltar = () => { corta = true; fin(); }; saltar.v = v; caja.classList.remove("quieta"); body.add("llegando");
  let junto = false;
  const cuadro = (t) => {
    if (!sigo() || !inicio) return; const p = (t - inicio) / LARGO;
    if (con === "video" && p > .24 && p < .8 && x.currentTime < .06 && F[0]) { x.classList.remove("ve"); con = "cuadros"; lienzo.classList.add("ve"); } // dijo que sí, pero no avanza
    if (con === "cuadros") dibuja(sube ? 1 - p : p);
    if (!junto && p > .42) { // a media toma el encuadre está quieto: aquí se empareja con el reloj del video, para que los dos frenen juntos
      junto = true; const tarde = con === "video" ? Math.min(260, Math.max(0, t - inicio - x.currentTime * 1000)) : 0;
      if (tarde > 12) { inicio += tarde; [anima, ...capas].forEach((a) => { if (a && a.currentTime != null) a.currentTime = Math.max(0, a.currentTime - tarde); }); }
      cierra(performance.now() - inicio); if (con === "video") return;
    }
    if (p < 1.02) requestAnimationFrame(cuadro);
  };
  // La sección aparece junto con el freno de la cámara; luego el video se desvanece sobre la foto real, que ya está en su lugar.
  let cerrado = false; const cierra = (va) => { if (cerrado) return; cerrado = true; if (con !== "fija") caja.dataset.punto = n; relojes.push(setTimeout(() => { if (sigo()) { body.remove("viajando"); if (!sube) caja.classList.add("llega"); } }, LARGO - 260 - va), setTimeout(fin, (con === "fija" ? LARGO : TODO) + 30 - va)); };
  const arranca = (medio) => {
    con = medio; if (con === "cuadros") { dibuja(sube ? 1 : 0); lienzo.classList.add("ve"); } else if (con === "video") x.classList.add("ve"); else if (con !== "vuelo") caja.classList.add("fija");
    // El encuadre se acomoda solo mientras se ve la cancha desde arriba; el resto del camino la toma llena la pantalla.
    const aqui = getComputedStyle(toma).transform;
    if (anima) anima.cancel();
    const pasos = (L) => sube ? ancho.matches ? [[aqui, 0], ...L.pasa.map(([t, m]) => [m, 1 - t]).reverse(), [L[n], 1]] : [[aqui, 0], [L.medio, .36], [L.medio, claro ? .85 : .6], [L[n], 1]] : con === "fija" ? [[aqui, 0], [T({ s: caja.clientHeight / TOMA.h * 2.6, x: caja.clientWidth / 2 - TOMA.cx * caja.clientHeight / TOMA.h * 2.6, y: -caja.clientHeight * 1.05 }), 1]] : ancho.matches ? [[aqui, 0], ...L.pasa.map(([t, m]) => [m, t]), [L.balon, 1]] : [[aqui, 0], [L.medio, claro ? .14 : .36], [L.medio, .56], [L.balon, 1]];
    const suave = (L) => pasos(L).map(([transform, offset], i, todos) => ({ transform, offset, easing: !ancho.matches || con === "fija" ? "cubic-bezier(.45,.05,.45,1)" : i === 0 ? "cubic-bezier(.4,0,.8,.7)" : i === todos.length - 2 ? "cubic-bezier(.2,.4,.4,1)" : "linear" }));
    if (toma.animate && !vuela) anima = toma.animate(suave(L), { duration: LARGO, fill: "both" });
    if (con !== "fija" && foto2.complete && foto2.naturalWidth) {
      const nitida = vuela || ancho.matches && (n === "balon" || desde === "balon") && !!ft.animate && !!($(".esc-foto img").complete && $(".esc-foto img").naturalWidth);
      const N = .001, a = LARGO * .5, b = a + 30, S = $(".esc-suelo"); // .001 y no 0: así el celular la tiene lista antes de que se vea
      if (nitida) { // el video tapa a la foto hasta el cambio
        const [c0, c1] = (vuela ? CRUCE : CAMBIO).map((t) => LARGO * t), P = levanta(vuela ? CRUCE[0] : undefined), Q = sube ? P.map(([t, m]) => [1 - t, m]).reverse() : P;
        capa(ft, sube ? [[1, 0], [1, LARGO - c0], [N, LARGO - c0 + 20], [N, TODO]] : [[N, 0], [N, c0 - 20], [1, c0], [1, TODO]]);
        if (vuela) { const V = vuelo().map(([t, m]) => ({ transform: m, offset: (sube ? 1 - t : t) * LARGO / TODO, easing: "linear" })); if (sube) { V.reverse().unshift({ ...V[0], offset: 0 }); V.push({ transform: "none", offset: 1 }); } else V.push({ ...V[V.length - 1], offset: 1 }); capas.push(ac.animate(V, { duration: TODO, fill: "both" })); capa(toma, [[N, 0], [N, TODO]]); }
        capa(vuela ? ac : toma, sube ? [[N, 0], [N, LARGO - c1], [1, LARGO - c0], ...(n === "dron" ? [] : [[1, LARGO]]), [n === "dron" ? 1 : N, TODO]] : [[1, 0], [1, c0], [N, c1], [N, TODO]]);
        const k = Q.map(([t, transform]) => ({ transform, offset: t * LARGO / TODO, easing: "linear" })); if (sube) k.push({ transform: k[k.length - 1].transform, offset: 1 }); else { k.unshift({ transform: k[0].transform, offset: 0 }); k.push({ transform: "none", offset: 1 }); }
        capas.push(ft.animate(k, { duration: TODO, fill: "both" }));
      } else {
      capa(ft, sube ? [[1, 0], [1, a], [N, b], [N, TODO]] : [[N, 0], [N, a], [1, b], [1, TODO]]);
      capa(S, sube ? [[1, 0], [1, LARGO * .34], [N, LARGO * .36], [N, TODO]] : [[N, 0], [N, LARGO * .62], [1, LARGO * .64], [1, TODO]]);
      if (n === "aerea") capa($(".esc-alto"), [[N, 0], [N, a], [1, b], [1, TODO]]);
      }
      if (!nitida || (n === "dron" && !vuela)) capa(n === "dron" ? (con === "video" ? x : lienzo) : toma, [[1, 0], [1, LARGO], [N, TODO]]);
      capa($(".esc-luz"), [[1, 0], [0, LARGO * .28], [0, LARGO * .76], [1, LARGO], [1, TODO]]);
    }
    inicio = performance.now(); requestAnimationFrame(cuadro);
    if (n === "aerea") relojes.push(setTimeout(() => { if (sigo() && anima) try { anima.effect.setKeyframes(suave(lugares())); } catch (e) { /* se acomoda al llegar */ } }, LARGO * .5)); // la cancha de la alineación ya está puesta: la cámara termina justo encima
    relojes.push(setTimeout(() => { if (sigo()) cierra(performance.now() - inicio); }, LARGO * .6)); // por si el celular dejó de avisar los cuadros
  };
  if (sube) zoom = 1;
  if (vuela) return arranca("vuelo"); // no espera nada: las dos fotos ya están
  (async () => {
    const hay = () => (x.dataset.listo && !sinVideo) || F[0];
    if (desde === "dron" && !sube && (giro = girar(true))) { caja.classList.add("gira"); if (!hay()) cuadros("a"); await giro.fin; caja.classList.remove("gira"); if (!sigo()) return; quitaGiro(); caja.classList.add("parada"); }
    if (!hay()) { // el toque llegó antes que el recorrido: la cámara empieza a moverse y se le une en cuanto llega
      if (toma.animate) anima = toma.animate([{ transform: antes || de }, { transform: sube || cerca ? L.medio : L.dron.replace(/scale\(([\d.]+)\)/, (m, s) => `scale(${(s * 1.06).toFixed(4)})`) }], { duration: 2600, easing: "ease-out", fill: "both" });
      await Promise.race([cuadros("a"), espera(1600)]); if (!sigo()) return;
    }
    if (x.dataset.listo && !sinVideo) {
      let si = false; try { x.currentTime = 0; si = await Promise.race([x.play().then(() => true), espera(260)]); } catch (e) { sinVideo = true; }
      if (!sigo()) return; if (si) return arranca("video"); x.pause();
    }
    if (F[0]) { cuadros("b"); return arranca("cuadros"); }
    arranca("fija");
  })();
}

// Lleva la cámara al punto que toca. Devuelve lo que hay que llamar cuando la pantalla nueva ya está puesta.
//   En la app la cámara baja y sube igual; entre sección y sección se queda en el pasto, sin franjas, para que responda como app.
//   Y si la app abre directo en un panel, primero se ve la cancha desde arriba y de ahí baja.
//   La alineación es la excepción: ahí la cámara sube, porque la cancha se ve desde arriba.
//   clave: a dónde se entra; si es el mismo lugar (cambiar de torneo o de pestaña) la cámara no se mueve.
export async function ir(clave) {
  montar(); if (saltar) saltar(); quitaPaso(); document.body.classList.add("con-escena");
  const app = enApp(), n = clave === "inicio" ? "dron" : clave === "aerea" ? "aerea" : "balon", primera = !punto, igual = lugar === clave; lugar = clave;
  if (primera) {
    if (app && n === "balon") { poner("dron"); rodar("baja", n); return () => {}; }
    poner(n); llega($(n === "dron" ? acostada() ? ".esc-acostada" : ".esc-dron" : n === "balon" ? ".esc-foto img" : ".esc-alto img"), 4000).then(() => alCargar(() => { preparar(); suaviza(); })); return acomodar;
  }
  if (n === punto) { // de una sección a otra
    if (igual || n !== "balon" || app || clave === "panel") { if (n === "balon") ponFoto(); acomodar(); }
    if (igual || n !== "balon") return acomodar;
    if (app) return acercar();
    return barrer(n);
  }
  if (n !== "balon" && punto !== "balon") { apaga(); $(".esc-cerca").style.transform = ""; poner(n); return acomodar; } // de una toma de arriba a la otra
  rodar(n === "balon" ? "baja" : "sube", n); return () => {};
}
// Lo pesado del recorrido (cuadros, videos y la foto del pasto) se pide cuando la página ya terminó de cargar, para que no le quite señal
// a lo primero que se ve. Si alguien toca antes, el recorrido arranca igual y se le une en cuanto llega (ver rodar).
function alCargar(f) { const va = () => (window.requestIdleCallback || ((g) => setTimeout(g, 300)))(f, { timeout: 1200 }); if (document.readyState === "complete") va(); else addEventListener("load", va, { once: true }); }
// La portada sin esperar los datos de la liga: la cancha desde arriba se pone en cuanto arranca la página (es lo más grande que se ve,
// y index.html ya la pidió antes que el código). Después ir("inicio") la encuentra en su lugar y no la mueve.
export function previa() {
  montar(); if (punto) return; document.body.classList.add("con-escena");
  poner("dron"); lugar = "inicio"; llega($(acostada() ? ".esc-acostada" : ".esc-dron"), 4000).then(() => alCargar(() => { preparar(); suaviza(); }));
}
export function quitar() { if (saltar) saltar(); apaga(); quitaPaso(); document.body.classList.remove("con-escena", "viajando"); lugar = null; }
