// El fondo de la página web: una cámara con tres puntos en la cancha. Cada opción que se toca la lleva a otro punto.
//   dron   la cancha desde arriba, con el escudo en el círculo central
//   balon  a ras del pasto, con el balón cerca
//   cielo  la portería y las torres de luz
// Entre punto y punto va un VIDEO de una sola toma. Mientras el video no exista, NO se imita el viaje con la foto:
// pasan las tres franjas del escudo y la toma cambia de golpe.
//
// Para poner los videos: subirlos a video-entrada/ con estos nombres. Se usan solos, sin tocar código.
//   celular (vertical):    dron-balon.mp4   balon-dron.mp4   balon-cielo.mp4   cielo-balon.mp4
//   computadora (a lo ancho): los mismos con -ancho antes de .mp4 (dron-balon-ancho.mp4 …)
// El primer cuadro y el último de cada uno deben coincidir con la foto de donde sale y a donde llega.
const IMG = (f) => new URL("../../img/entrada/" + f, import.meta.url).href;
// ?videos=prueba usa clips de ensayo (barras de color) para comprobar el recorrido antes de tener los buenos.
const CARPETA = new URLSearchParams(location.search).get("videos") === "prueba" ? "tests/video-prueba/" : "video-entrada/";
const VID = (f) => new URL("../../" + CARPETA + f, import.meta.url).href;
const FOTO = { dron: ["cancha-con-escudo.jpg", "cancha-ancha.jpg"], balon: ["3-balon-cerca.jpg", "balon-ancho.jpg"], cielo: ["luces.jpg", "luces-ancho.jpg"] };
const VIDEOS = ["dron-balon", "balon-dron", "balon-cielo", "cielo-balon"];
const SIGUE = { dron: "balon", balon: "cielo", cielo: "balon" };
const ancho = matchMedia("(min-aspect-ratio: 1/1)"), calmado = matchMedia("(prefers-reduced-motion: reduce)");
const hay = {}, vistos = new Set();
let caja = null, franjas = null, punto = null, lugar = null, saltar = null;

const foto = (p) => IMG(FOTO[p][ancho.matches ? 1 : 0]);
const nombre = (t) => t + (ancho.matches ? "-ancho" : "") + ".mp4";

function montar() {
  if (caja) return;
  caja = document.createElement("div"); caja.id = "escena"; caja.setAttribute("aria-hidden", "true");
  caja.innerHTML = '<div class="esc-cam"><img alt="" decoding="async"><video muted playsinline preload="none"></video></div><i class="esc-luz"></i>';
  franjas = document.createElement("div"); franjas.id = "franjas"; franjas.setAttribute("aria-hidden", "true"); franjas.innerHTML = "<i></i>";
  document.body.prepend(caja); document.body.append(franjas);
  ancho.addEventListener("change", () => { if (punto) poner(punto); });
  addEventListener("click", (e) => { if (saltar) { e.preventDefault(); e.stopPropagation(); saltar(); } }, true); // tocar durante el viaje lo adelanta
}
function poner(p) { punto = p; caja.dataset.punto = p; const i = caja.querySelector("img"), s = foto(p); if (i.getAttribute("src") !== s) i.src = s; }
const traer = (p) => new Promise((ok) => { const i = new Image(); i.onload = i.onerror = ok; i.src = foto(p); setTimeout(ok, 2500); });

// ¿Ya está el video de ese tramo? Se pregunta una vez por archivo.
function existe(t) {
  const f = nombre(t); if (!(f in hay)) hay[f] = fetch(VID(f), { method: "HEAD" }).then((r) => r.ok && /video/.test(r.headers.get("content-type") || "")).catch(() => false);
  return hay[f];
}
function preparar() { VIDEOS.filter((t) => t.startsWith(punto + "-")).forEach((t) => existe(t)); Object.values(SIGUE[punto] ? [SIGUE[punto]] : []).forEach(traer); }

async function barrer(n) {
  if (calmado.matches) { poner(n); return () => {}; }
  const b = franjas.firstChild; franjas.classList.add("ve"); const lista = traer(n);
  await b.animate([{ transform: "translateX(-100%) skewX(-34deg)" }, { transform: "translateX(-50%) skewX(-34deg)" }], { duration: 330, easing: "cubic-bezier(.5,0,.6,1)", fill: "forwards" }).finished;
  await lista; poner(n);
  return () => b.animate([{ transform: "translateX(-50%) skewX(-34deg)" }, { transform: "translateX(0%) skewX(-34deg)" }], { duration: 380, easing: "cubic-bezier(.3,.5,.2,1)", fill: "forwards" }).finished.then(() => franjas.classList.remove("ve"));
}
function rodar(t, n) {
  return new Promise((ok) => {
    const v = caja.querySelector("video"); let vivo = true;
    const fin = (bien) => { if (!vivo) return; vivo = false; clearTimeout(reloj); saltar = null; v.onended = v.ontimeupdate = v.onerror = null; if (bien) { poner(n); vistos.add(t); caja.classList.add("asienta"); setTimeout(() => caja.classList.remove("asienta"), 1300); } v.pause(); caja.classList.remove("rueda"); ok(bien); };
    const reloj = setTimeout(() => fin(false), 6000);
    v.onended = () => fin(true); v.onerror = () => fin(false); v.src = VID(nombre(t)); v.playbackRate = vistos.has(t) ? 1.6 : 1;
    v.play().then(() => { clearTimeout(reloj); caja.classList.add("rueda"); saltar = () => fin(true); }).catch(() => fin(false));
  });
}

// Lleva la cámara al punto que toca. Devuelve lo que hay que llamar cuando la pantalla nueva ya está puesta.
//   clave: a dónde se entra; si es el mismo lugar (cambiar de torneo o de pestaña) la cámara no se mueve.
export async function ir(clave) {
  montar(); if (saltar) saltar(); document.body.classList.add("con-escena");
  const n = clave === "inicio" ? "dron" : lugar === clave ? punto : SIGUE[punto] || "balon";
  const primera = !punto, igual = lugar === clave; lugar = clave;
  if (primera) { poner(n); setTimeout(preparar, 1200); return () => {}; }
  if (igual || n === punto) return () => {};
  const t = punto + "-" + n;
  if (!calmado.matches && VIDEOS.includes(t) && await existe(t)) {
    document.body.classList.add("viajando"); await traer(n);
    if (await rodar(t, n)) return () => { document.body.classList.remove("viajando"); preparar(); };
    document.body.classList.remove("viajando");
  }
  const salir = await barrer(n);
  return () => { salir(); preparar(); };
}
export function quitar() { document.body.classList.remove("con-escena", "viajando"); lugar = null; }
