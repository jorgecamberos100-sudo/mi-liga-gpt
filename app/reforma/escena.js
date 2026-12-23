// El fondo: una cámara con dos puntos en la cancha.
//   dron   la cancha desde arriba, con el escudo de la liga llenando el círculo central
//   balon  a ras del pasto, con la portería y el balón a la vista: una sola foto que llena la pantalla
//   aerea  la misma toma de arriba, puesta justo donde va la cancha de la alineación
// Entre los dos va un recorrido de una sola toma: al entrar a una sección baja, al volver al inicio sube.
// El recorrido ES el cambio de pantalla: arranca con el toque y la sección ya está puesta cuando termina.
// Entre una sección y otra la cámara se queda abajo: en la página pasan las tres franjas del escudo y la toma se acerca un poco.
//
// El recorrido no depende de que el celular quiera reproducir video (ahorro de batería, de datos, "menos movimiento"):
//   1. video/dron-balon.mp4 y video/balon-dron.mp4   704 x 1248, 60 cuadros por segundo, 1.1 s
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
import { esDia, alCambiar } from "./tema.js";
import { LIGA, MARCA } from "../config.js";
const PROPIO = MARCA.recorrido === "propio", URLDE = (f) => new URL("../../" + f, import.meta.url).href, dia = () => (esDia() ? "dia/" : "");
const IMG = (f) => (f === "dron.webp" && PROPIO ? LIGA.carpeta + "img/" : URLDE("img/entrada/")) + dia() + f, VID = (f) => (PROPIO ? LIGA.carpeta + "video/" : URLDE("video/")) + dia() + f;
const VIDEO = { baja: "dron-balon.mp4", sube: "balon-dron.mp4" }, CUADROS = { a: "cuadros-a.bin", b: "cuadros-b.bin" }, ULTIMO = 32, DURA = 1100;
const TOMA = { w: 704, h: 1248, cx: 358.5, cy: 633 };                       // medidas del video y centro del círculo central
const PASTO = { f: "pasto.webp", w: 1344, h: 2986, g: 1186, medio: 665 };    // la foto completa; g: el travesaño, medio: a la mitad entre la portería y el balón
const RECORTE = { x: 30.05, y: 59.97, w: 1289.72 };                          // qué pedazo de esa foto es el último cuadro
const JUEGO = { x: 107, y: 246.1, w: 505.3 };                                // el rectángulo de juego en la toma del dron, en las medidas del video
const ancho = matchMedia("(min-aspect-ratio: 1/1)");
const enApp = () => document.body.classList.contains("modo-app"), ahorra = () => !!(navigator.connection && navigator.connection.saveData);
let vid = {}, F = [], pide = {};
let caja = null, franjas = null, punto = null, lugar = null, saltar = null, turno = 0, ultima = "", sinVideo = false;
const $ = (s) => caja.querySelector(s), espera = (ms) => new Promise((ok) => setTimeout(ok, ms, false));

function montar() {
  if (caja) return;
  caja = document.createElement("div"); caja.id = "escena"; caja.setAttribute("aria-hidden", "true");
  caja.innerHTML = `<b class="esc-g"></b><div class="esc-alto"><img alt="" decoding="async"></div><div class="esc-foto"><img alt="" decoding="async"></div><div class="esc-toma"><img class="esc-piso" alt="" decoding="async"><img class="esc-dron" alt="" decoding="async" fetchpriority="high" width="${TOMA.w}" height="${TOMA.h}">${PROPIO ? "" : `<img class="esc-liga" alt="" src="${LIGA.carpeta}img/escudo.webp">`}<canvas width="360" height="638"></canvas><video data-v="baja" muted playsinline preload="none"></video><video data-v="sube" muted playsinline preload="none"></video></div><i class="esc-luz"></i>`;
  franjas = document.createElement("div"); franjas.id = "franjas"; franjas.setAttribute("aria-hidden", "true"); franjas.innerHTML = "<i></i>";
  document.body.prepend(caja); document.body.append(franjas);
  ancho.addEventListener("change", () => { if (punto) poner(punto); }); addEventListener("resize", acomodar);
  const baja = () => document.body.classList.toggle("leyendo", scrollY > 40); addEventListener("scroll", baja, { passive: true }); baja(); // al bajar por la página, la cancha se oscurece pareja
  alCambiar(cambiaTema);
  // Tocar durante el recorrido lo termina. Si el toque fue en un enlace o un botón, además hace lo suyo; en cualquier otra parte, solo adelanta la cámara.
  addEventListener("click", (e) => { if (!saltar) return; if (!(e.target.closest && e.target.closest("a[href], button, summary, label, input, select, textarea"))) { e.preventDefault(); e.stopPropagation(); } saltar(); }, true);
}

// ---------- dónde queda la toma en la pantalla ----------
const T = (p) => `translate(${p.x.toFixed(2)}px, ${p.y.toFixed(2)}px) scale(${p.s.toFixed(5)})`;
function lugares() {
  const W = caja.clientWidth, H = caja.clientHeight, b = H / TOMA.h, g = $(".esc-g"), cy = g.offsetHeight, P = PASTO, oy0 = g.offsetTop; let d;
  if (matchMedia("(min-width: 1024px)").matches) d = { s: b * (enApp() ? 1.4 : 1.16), x: W * (enApp() ? .5 : .735), y: cy };
  else {
    // En tableta, de noche los bordes de la foto se pierden en lo negro; de día se verían, así que ahí la foto llena la pantalla (acostada no hace falta: la orilla ya se difumina).
    const m = W >= 640, lado = m && !enApp(), dia = document.documentElement.classList.contains("dia") && !(lado && W > innerHeight);
    d = { s: Math.max(b, W / TOMA.w) * (!m ? 1.02 : !dia ? .82 : lado ? 1.2 : 1.02), x: W * (lado ? dia ? .6 : .66 : .51), y: cy };
  }
  const f = Math.max(W / P.w, (H - oy0) / (P.h - P.g)), ox = Math.min(0, Math.max(W - P.w * f, W / 2 - P.medio * f)), oy = oy0 - P.g * f; // la foto llena la pantalla, con el travesaño donde dice el diseño
  const lleno = Math.max(W / TOMA.w, b);
  return { foto: { w: P.w * f, h: P.h * f, x: ox, y: oy }, dron: T({ s: d.s, x: d.x - TOMA.cx * d.s, y: d.y - TOMA.cy * d.s }), aerea: enCancha(W), balon: T({ s: RECORTE.w * f / TOMA.w, x: ox + RECORTE.x * f, y: oy + RECORTE.y * f }), medio: ancho.matches ? T({ s: W / TOMA.w * 1.12, x: -W * .06, y: 0 }) : T({ s: lleno, x: (W - TOMA.w * lleno) / 2, y: 0 }) };
}
// La toma aérea, encimada en la cancha donde se acomodan los jugadores (o donde va a quedar, si todavía no se dibuja).
function enCancha(W) {
  const n = document.querySelector(".pitch"), q = n && n.offsetWidth ? n.getBoundingClientRect() : { left: 16, top: 330, width: W - 32 }, s = q.width / JUEGO.w;
  return T({ s, x: q.left - JUEGO.x * s, y: q.top - JUEGO.y * s });
}
function acomodar() {
  if (!caja || !caja.clientWidth) return; const L = lugares(), f = $(".esc-foto");
  f.style.cssText = `width:${L.foto.w.toFixed(1)}px;height:${L.foto.h.toFixed(1)}px;left:${L.foto.x.toFixed(1)}px;top:${L.foto.y.toFixed(1)}px`;
  $(".esc-toma").style.transform = ultima = L[punto || "dron"];
}
function poner(p) {
  punto = p; caja.dataset.punto = p;
  if (p === "dron") { poner1(); if (ancho.matches) setTimeout(ponAlto, 1500); } else if (p === "balon") ponFoto(); else { poner1(); ponAlto(); }
  acomodar();
}
const pone = (sel, f) => { const i = $(sel), s = IMG(f); if (i.getAttribute("src") !== s) i.src = s; };
const poner1 = () => pone(".esc-dron", "dron.webp"), ponAlto = () => pone(".esc-alto img", "aerea.webp");
const ponFoto = () => { pone(".esc-foto img", PASTO.f); pone(".esc-piso", PASTO.f); };
// El aparato pasó de claro a oscuro, o al revés, con la página abierta: mismas tomas, con la otra luz.
function cambiaTema() { if (saltar) saltar(); vid = {}; F = []; pide = {}; caja.querySelectorAll("video").forEach((v) => { v.removeAttribute("src"); v.dataset.listo = ""; }); if (punto) { poner(punto); preparar(); } }
const llega = (i, ms) => (i.complete && i.naturalWidth ? Promise.resolve(true) : Promise.race([new Promise((ok) => { i.addEventListener("load", () => ok(true), { once: true }); i.addEventListener("error", () => ok(false), { once: true }); }), espera(ms)]));

// ---------- el recorrido, listo antes del toque ----------
// Prueba de una vez si este celular deja correr el video. Si no, se quedan los cuadros.
function cargar(v) {
  return vid[v] || (vid[v] = fetch(VID(VIDEO[v])).then((r) => (r.ok ? r.blob() : Promise.reject(new Error("video")))).then(async (b) => {
    const n = $(`[data-v="${v}"]`); n.muted = true; n.preload = "auto"; n.src = URL.createObjectURL(b.type ? b : new Blob([b], { type: "video/mp4" })); n.load();
    while (saltar) await espera(200); // ya va corriendo un recorrido: no estorbar
    const ok = await Promise.race([n.play().then(() => true), espera(1500)]).catch(() => false);
    if (saltar && saltar.v === v) { n.dataset.listo = ok ? 1 : ""; return ok; }
    n.pause(); try { n.currentTime = 0; } catch (e) { /* sin cambio */ }
    if (ok) n.dataset.listo = 1; else sinVideo = true;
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
async function preparar() {
  await cuadros("a");
  if (ahorra()) sinVideo = true;                                      // con ahorro de datos: solo los cuadros, que sirven de ida y de regreso
  if (punto !== "balon") { ponFoto(); if (!sinVideo) await cargar("baja"); } else { poner1(); if (!sinVideo) await cargar("sube"); }
  if (sinVideo) await cuadros("b");
}

async function barrer(n) {
  const b = franjas.firstChild; franjas.classList.add("ve"); ponFoto(); const lista = llega($(".esc-foto img"), 2500);
  await Promise.race([espera(700), b.animate([{ transform: "translateX(-100%) skewX(-34deg)" }, { transform: "translateX(-50%) skewX(-34deg)" }], { duration: 330, easing: "cubic-bezier(.5,0,.6,1)", fill: "forwards" }).finished]).catch(() => {}); // si el celular congela la animación, la página sigue
  await lista; poner(n); acercar();
  return () => Promise.race([espera(700), b.animate([{ transform: "translateX(-50%) skewX(-34deg)" }, { transform: "translateX(0%) skewX(-34deg)" }], { duration: 380, easing: "cubic-bezier(.3,.5,.2,1)", fill: "forwards" }).finished]).catch(() => {}).then(() => franjas.classList.remove("ve"));
}
const acercar = () => { const f = $(".esc-foto"); if (f.animate) f.animate([{ transform: "scale(1.16)" }, { transform: "none" }], { duration: 900, easing: "cubic-bezier(.2,.7,.2,1)" }); };

// Arranca el recorrido y regresa enseguida: la sección se pone debajo mientras la cámara se mueve.
function rodar(v, n) {
  const x = $(`[data-v="${v}"]`), lienzo = $("canvas"), toma = $(".esc-toma"), yo = ++turno, body = document.body.classList, sube = n !== "balon", antes = ultima, L = lugares();
  const sigo = () => yo === turno, de = sube ? L.balon : L[punto === "aerea" ? "aerea" : "dron"], relojes = []; let anima = null, inicio = 0, con = "";
  ponFoto(); poner1(); if (n === "aerea") ponAlto(); acomodar(); toma.style.transform = antes || de;
  caja.classList.add("rueda", v); body.add("viajando");
  // De día no hay negro que esconda la orilla de la foto: en celular la toma empieza a llenar la pantalla desde el toque, sin esperar al video.
  const claro = document.documentElement.classList.contains("dia") && !ancho.matches;
  if (claro && !sube && toma.animate) anima = toma.animate([{ transform: antes || de }, { transform: L.medio }], { duration: 170, easing: "ease-out", fill: "both" });
  const fin = () => {
    if (!sigo()) return; turno++; relojes.forEach(clearTimeout); saltar = null; if (con === "cuadros") dibuja(sube ? 0 : 1); poner(n);
    if (anima) anima.cancel(); body.remove("viajando"); caja.classList.remove("rueda", "llega", "fija", "suelo"); caja.classList.add("asienta");
    const mio = turno, limpia = () => { if (mio !== turno) return; caja.classList.remove("asienta", "aguarda", v); lienzo.classList.remove("ve"); x.classList.remove("ve"); x.pause(); try { x.currentTime = 0; } catch (e) { /* sin cambio */ } preparar(); };
    const f = $(n === "balon" ? ".esc-foto img" : n === "dron" ? ".esc-dron" : ".esc-alto img");
    if (f.complete && f.naturalWidth) setTimeout(limpia, 260); else { caja.classList.add("aguarda"); llega(f, 20000).then(limpia); } // con mala señal se queda el último cuadro hasta que llegue la foto
  };
  saltar = fin; saltar.v = v;
  const cuadro = (t) => {
    if (!sigo() || !inicio) return; const p = (t - inicio) / DURA;
    if (con === "video" && p > .24 && p < .8 && x.currentTime < .06 && F[0]) { x.classList.remove("ve"); con = "cuadros"; lienzo.classList.add("ve"); } // dijo que sí, pero no avanza
    if (con === "cuadros") dibuja(sube ? 1 - p : p);
    if (con !== "fija") caja.classList.toggle("suelo", sube ? p < .36 : p > .64);
    requestAnimationFrame(cuadro);
  };
  const arranca = (medio) => {
    con = medio; if (con === "cuadros") { dibuja(sube ? 1 : 0); lienzo.classList.add("ve"); } else if (con === "video") x.classList.add("ve"); else caja.classList.add("fija");
    // El encuadre se acomoda solo mientras se ve la cancha desde arriba; el resto del camino la toma llena la pantalla.
    const aqui = getComputedStyle(toma).transform;
    if (anima) anima.cancel();
    const pasos = (L) => sube ? [[aqui, 0], [L.medio, .36], [L.medio, claro ? .85 : .6], [L[n], 1]] : con === "fija" ? [[aqui, 0], [T({ s: caja.clientHeight / TOMA.h * 2.6, x: caja.clientWidth / 2 - TOMA.cx * caja.clientHeight / TOMA.h * 2.6, y: -caja.clientHeight * 1.05 }), 1]] : [[aqui, 0], [L.medio, claro ? .14 : .36], [L.medio, .56], [L.balon, 1]];
    const suave = (L) => pasos(L).map(([transform, offset]) => ({ transform, offset, easing: "cubic-bezier(.45,.05,.45,1)" }));
    if (toma.animate) anima = toma.animate(suave(L), { duration: DURA, fill: "both" });
    inicio = performance.now(); requestAnimationFrame(cuadro);
    if (n === "aerea") relojes.push(setTimeout(() => { if (sigo() && anima) try { anima.effect.setKeyframes(suave(lugares())); } catch (e) { /* se acomoda al llegar */ } }, DURA * .5)); // la cancha de la alineación ya está puesta: la cámara termina justo encima
    relojes.push(setTimeout(() => { if (sigo()) { body.remove("viajando"); if (!sube) caja.classList.add("llega"); } }, DURA - 260), setTimeout(fin, DURA + 30)); // la sección aparece junto con el freno de la cámara
  };
  (async () => {
    const hay = () => (x.dataset.listo && !sinVideo) || F[0];
    if (!hay()) { // el toque llegó antes que el recorrido: la cámara empieza a moverse y se le une en cuanto llega
      if (toma.animate) anima = toma.animate([{ transform: antes || de }, { transform: sube ? L.medio : L.dron.replace(/scale\(([\d.]+)\)/, (m, s) => `scale(${(s * 1.06).toFixed(4)})`) }], { duration: 2600, easing: "ease-out", fill: "both" });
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
  montar(); if (saltar) saltar(); document.body.classList.add("con-escena");
  const app = enApp(), n = clave === "inicio" ? "dron" : clave === "aerea" ? "aerea" : "balon", primera = !punto, igual = lugar === clave; lugar = clave;
  if (primera) {
    if (app && n === "balon") { poner("dron"); rodar("baja", n); return () => {}; }
    poner(n); llega($(n === "dron" ? ".esc-dron" : n === "balon" ? ".esc-foto img" : ".esc-alto img"), 4000).then(preparar); return acomodar;
  }
  if (n === punto) { // de una sección a otra
    if (igual || n !== "balon" || app || clave === "panel") { if (n === "balon") ponFoto(); acomodar(); }
    if (igual || n !== "balon") return acomodar;
    if (app) { acercar(); return () => {}; }
    return barrer(n);
  }
  if (n !== "balon" && punto !== "balon") { poner(n); return acomodar; } // de una toma de arriba a la otra
  rodar(n === "balon" ? "baja" : "sube", n); return () => {};
}
export function quitar() { if (saltar) saltar(); document.body.classList.remove("con-escena", "viajando"); lugar = null; }
