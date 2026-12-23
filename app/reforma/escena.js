// El fondo de la página web: una cámara con tres puntos en la cancha.
//   dron   la cancha desde arriba, con el escudo de la liga llenando el círculo central
//   balon  a ras del pasto, con el balón cerca
//   cielo  la portería y las torres de luz
// Entre el dron y el balón va un video de una sola toma: al entrar a una sección baja, al volver al inicio sube.
// El video ES el cambio de pantalla: arranca con el toque y la sección ya está puesta cuando termina.
// Entre una sección y otra la cámara no vuelve a subir: pasan las tres franjas del escudo.
//
// El recorrido se arma con los guiones de la carpeta de edición; aquí llegan los dos sentidos ya hechos:
//   video/dron-balon.mp4  y  video/balon-dron.mp4   (704 x 1248, 60 cuadros por segundo, 1.1 s)
// Su cuadro de arriba es dron.webp y su cuadro de abajo es el recorte RECORTE de la foto del balón.
// Una liga puede traer su propio recorrido, con su escudo pintado en la cancha ("recorrido": "propio"), o usar el común:
// la misma cancha sin escudo, y el suyo se pone encima del círculo.
import { LIGA, MARCA } from "../config.js";
const PROPIO = MARCA.recorrido === "propio", URLDE = (f) => new URL("../../" + f, import.meta.url).href, IMG = (f) => (f === "dron.webp" && PROPIO ? LIGA.carpeta + "img/" : URLDE("img/entrada/")) + f;
const FOTO = { balon: ["balon.webp", "balon-ancho.webp"], cielo: ["luces.webp", "luces-ancho.webp"] };
const CV = PROPIO ? LIGA.carpeta + "video/" : URLDE("video/"), VIDEO = { baja: CV + "dron-balon.mp4", sube: CV + "balon-dron.mp4" };
const SIGUE = { dron: "balon", balon: "cielo", cielo: "balon" };
const TOMA = { w: 704, h: 1248, cx: 358.5, cy: 633 };                       // medidas del video y centro del círculo central
const RECORTE = { x: 30.05, y: 59.97, w: 1289.72, ax: 0, ay: 1080, aw: 1344, ah: 840 }; // qué pedazo de la foto es el último cuadro (x, y, w) y cuál es la foto a lo ancho (a…)
const ancho = matchMedia("(min-aspect-ratio: 1/1)"), calmado = matchMedia("(prefers-reduced-motion: reduce)");
const enApp = () => document.body.classList.contains("modo-app"), ACERCA = 1.42; // igual que .modo-app .esc-foto en reforma.css
const vid = {};
let caja = null, franjas = null, punto = null, lugar = null, saltar = null, turno = 0;

const foto = (p) => IMG(FOTO[p][ancho.matches ? 1 : 0]);

function montar() {
  if (caja) return;
  caja = document.createElement("div"); caja.id = "escena"; caja.setAttribute("aria-hidden", "true");
  caja.innerHTML = `<img class="esc-foto" alt="" decoding="async"><div class="esc-toma"><img alt="" decoding="async" fetchpriority="high" width="${TOMA.w}" height="${TOMA.h}">${PROPIO ? "" : `<img class="esc-liga" alt="" src="${LIGA.carpeta}img/escudo.webp">`}<video data-v="baja" muted playsinline preload="none"></video><video data-v="sube" muted playsinline preload="none"></video></div><i class="esc-luz"></i>`;
  franjas = document.createElement("div"); franjas.id = "franjas"; franjas.setAttribute("aria-hidden", "true"); franjas.innerHTML = "<i></i>";
  document.body.prepend(caja); document.body.append(franjas);
  ancho.addEventListener("change", () => { if (punto) poner(punto); }); addEventListener("resize", acomodar);
  addEventListener("click", (e) => { if (saltar) { e.preventDefault(); e.stopPropagation(); saltar(); } }, true); // tocar durante el recorrido lo termina
}

// ---------- dónde queda la toma en la pantalla ----------
// dron: la cancha entera a la vista, con el círculo central en un punto fijo. balon: encima de la foto del balón, al pixel.
function lugares() {
  const W = caja.clientWidth, H = caja.clientHeight, b = H / TOMA.h; let d, a;
  if (matchMedia("(min-width: 1024px)").matches) d = { s: b * 1.4, x: W * .735, y: H * .47 };
  else { const s = Math.max(b, W / TOMA.w) * (W >= 640 ? .82 : 1.02); d = { s, x: W * (W >= 640 ? .66 : .51), y: H * (W >= 640 ? .32 : .315) }; }
  if (ancho.matches) { const f = Math.max(W / RECORTE.aw, H / RECORTE.ah), ox = (W - RECORTE.aw * f) / 2, oy = (H - RECORTE.ah * f) / 2; a = { s: RECORTE.w * f / TOMA.w, x: ox + (RECORTE.x - RECORTE.ax) * f, y: oy + (RECORTE.y - RECORTE.ay) * f }; }
  else { const s = Math.max(W / TOMA.w, b); a = { s, x: (W - TOMA.w * s) / 2, y: (H - TOMA.h * s) / 2 }; }
  if (enApp() && !ancho.matches) { const k = ACERCA; a = { s: a.s * k, x: W / 2 - (W / 2 - a.x) * k, y: H - (H - a.y) * k }; } // en la app la portería y el balón quedan más arriba
  const t = (p) => `translate(${p.x.toFixed(2)}px, ${p.y.toFixed(2)}px) scale(${p.s.toFixed(5)})`;
  return { dron: t({ s: d.s, x: d.x - TOMA.cx * d.s, y: d.y - TOMA.cy * d.s }), balon: t(a), medio: ancho.matches ? t({ s: W / TOMA.w * 1.12, x: -W * .06, y: 0 }) : enApp() ? t({ ...a, y: 0 }) : t(a) };
}
function acomodar() { if (caja && caja.clientWidth) caja.querySelector(".esc-toma").style.transform = lugares()[punto === "dron" || !punto ? "dron" : "balon"]; }
function poner(p) {
  punto = p; caja.dataset.punto = p; const i = caja.querySelector(".esc-foto"), t = caja.querySelector(".esc-toma img");
  if (p === "dron") { if (!t.getAttribute("src")) t.src = IMG("dron.webp"); } else if (i.getAttribute("src") !== foto(p)) i.src = foto(p);
  acomodar();
}
const traer = (p) => new Promise((ok) => { const i = new Image(); i.onload = i.onerror = ok; i.src = p === "dron" ? IMG("dron.webp") : foto(p); setTimeout(ok, 2500); });

// ---------- video listo antes del toque ----------
function cargar(v) {
  if (calmado.matches || (navigator.connection && navigator.connection.saveData)) return Promise.resolve(false);
  return vid[v] || (vid[v] = fetch(VIDEO[v]).then((r) => (r.ok ? r.blob() : Promise.reject(new Error("video")))).then((b) => new Promise((ok) => {
    const n = caja.querySelector(`[data-v="${v}"]`); n.muted = true; n.preload = "auto"; n.onloadeddata = () => { n.dataset.listo = 1; ok(true); }; n.onerror = () => ok(false); n.src = URL.createObjectURL(b.type ? b : new Blob([b], { type: "video/mp4" })); n.load();
  })).catch(() => { delete vid[v]; return false; }));
}
async function preparar() {
  if (punto === "dron") { await cargar("baja"); await traer("balon"); cargar("sube"); }
  else { await cargar("sube"); await traer("dron"); poner1("dron"); traer(SIGUE[punto]); }
}
const poner1 = () => { const t = caja.querySelector(".esc-toma img"); if (!t.getAttribute("src")) t.src = IMG("dron.webp"); };

async function barrer(n) {
  if (calmado.matches) { poner(n); return () => {}; }
  const b = franjas.firstChild; franjas.classList.add("ve"); const lista = traer(n);
  await b.animate([{ transform: "translateX(-100%) skewX(-34deg)" }, { transform: "translateX(-50%) skewX(-34deg)" }], { duration: 330, easing: "cubic-bezier(.5,0,.6,1)", fill: "forwards" }).finished;
  await lista; poner(n);
  return () => b.animate([{ transform: "translateX(-50%) skewX(-34deg)" }, { transform: "translateX(0%) skewX(-34deg)" }], { duration: 380, easing: "cubic-bezier(.3,.5,.2,1)", fill: "forwards" }).finished.then(() => franjas.classList.remove("ve"));
}

// Arranca el recorrido y regresa enseguida: la sección se pone debajo mientras la cámara se mueve.
async function rodar(v, n) {
  const x = caja.querySelector(`[data-v="${v}"]`), toma = caja.querySelector(".esc-toma"), yo = ++turno, L = lugares(), body = document.body.classList;
  if (!x.dataset.listo) return false;
  if (n !== "dron" && caja.querySelector(".esc-foto").getAttribute("src") !== foto(n)) caja.querySelector(".esc-foto").src = foto(n);
  try { x.currentTime = 0; await x.play(); } catch (e) { return false; }
  const dura = (x.duration || 1.1) * 1000; let anima = null, reloj = null;
  x.classList.add("ve"); caja.classList.add("rueda", v); body.add("viajando");
  // El encuadre se acomoda solo mientras se ve la cancha desde arriba; el resto del camino el video llena la pantalla.
  const pasos = [[L.dron, 0], [L.medio, .36], [L.medio, .5], [L.balon, .86], [L.balon, 1]], cuadros = pasos.map(([transform, offset]) => ({ transform, offset, easing: "cubic-bezier(.45,.05,.45,1)" }));
  if (toma.animate) anima = toma.animate(n === "dron" ? cuadros.map((c) => ({ ...c, offset: 1 - c.offset })).reverse() : cuadros, { duration: dura, fill: "both" });
  const fin = () => {
    if (yo !== turno) return; turno++; clearTimeout(reloj); clearTimeout(asoma); saltar = null; x.onended = null; poner(n);
    if (anima) anima.cancel(); body.remove("viajando"); caja.classList.remove("rueda", "llega"); caja.classList.add("asienta");
    setTimeout(() => { caja.classList.remove("asienta", v); x.classList.remove("ve"); x.pause(); try { x.currentTime = 0; } catch (e) { /* sin cambio */ } }, 260); preparar();
  };
  const asoma = setTimeout(() => { if (yo === turno) { body.remove("viajando"); if (n !== "dron") caja.classList.add("llega"); } }, dura - 260); // la sección aparece junto con el freno de la cámara
  reloj = setTimeout(fin, dura + 400); x.onended = fin; saltar = fin;
  return true;
}

// Lleva la cámara al punto que toca. Devuelve lo que hay que llamar cuando la pantalla nueva ya está puesta.
//   En la app la cámara baja y sube igual; entre sección y sección se queda en el pasto, sin franjas, para que responda como app.
//   Y si la app abre directo en un panel, primero se ve la cancha desde arriba y de ahí baja.
//   clave: a dónde se entra; si es el mismo lugar (cambiar de torneo o de pestaña) la cámara no se mueve.
export async function ir(clave) {
  montar(); if (saltar) saltar(); document.body.classList.add("con-escena");
  const app = enApp(), abajo = app && punto && punto !== "dron" ? punto : SIGUE[punto] || "balon", n = clave === "inicio" ? "dron" : lugar === clave ? punto : abajo;
  const primera = !punto, igual = lugar === clave; lugar = clave;
  if (primera && app && n !== "dron" && !calmado.matches) { poner("dron"); entrada(n); return () => {}; }
  if (primera) { poner(n); const t = caja.querySelector(".esc-toma img"); if (n !== "dron" || t.complete) setTimeout(preparar, 500); else t.onload = () => setTimeout(preparar, 150); return () => {}; }
  if (igual || n === punto) return () => {};
  if (!calmado.matches && (n === "dron" || punto === "dron") && await rodar(n === "dron" ? "sube" : "baja", n)) return () => {};
  const salir = await barrer(n);
  return () => { salir(); preparar(); };
}
// Al abrir la app en un panel: la cancha desde arriba y la bajada. Si la red está lenta no se espera: aparece el panel.
async function entrada(n) {
  const yo = turno, b = document.body.classList; b.add("viajando"); traer(n);
  await Promise.race([cargar("baja"), new Promise((ok) => setTimeout(ok, 1400))]);
  if (yo !== turno || punto !== "dron" || !b.contains("con-escena")) return;
  if (!await rodar("baja", n)) { poner(n); b.remove("viajando"); preparar(); }
}
export function quitar() { document.body.classList.remove("con-escena", "viajando"); lugar = null; }
