// La entrada: una cámara que avanza con cada toque. Tres paradas y dos tramos entre ellas:
//   0 la cancha desde el dron -> 1 el balón en el pasto -> 2 la portería y el cielo, con el escudo
// Cada tramo es un video de una sola toma. Mientras no exista el video, el tramo se hace con las fotos reales:
// la foto aérea se recorre en perspectiva, bajando la cámara hasta el pasto, y ahí se empalma la foto del balón.
import { esc } from "../util.js";

const IMG = (f) => new URL("../../img/entrada/" + f, import.meta.url).href;
const VID = (f) => new URL("../../video-entrada/" + f, import.meta.url).href;
const TRAMOS = [{ video: VID("dron-al-balon.mp4"), ms: 5200 }, { video: VID("balon-al-cielo.mp4"), ms: 2600 }];
const CENTRO = [0.5, 0.5]; // círculo central en la foto aérea (0 a 1)
const calmado = matchMedia("(prefers-reduced-motion: reduce)");
const suave = (t) => (1 - Math.cos(Math.PI * t)) / 2, lerp = (a, b, t) => a + (b - a) * t, lim = (t) => Math.max(0, Math.min(1, t));

export function render(L, proximos) {
  const filas = proximos.partidos.slice(0, 4).map((p) => `<li><span>${esc(p.local)}</span><b>${esc(p.marcador)}</b><span>${esc(p.visita)}</span></li>`).join("");
  return `<div class="ent" data-parada="0">
    <div class="ent-cam" aria-hidden="true"><div class="ent-3d"><div class="ent-piso"><img src="${IMG("cancha-con-escudo.jpg")}" alt="" decoding="async"></div></div>
      <div class="ent-pasto"><i></i><img src="${IMG("2-balon-en-el-pasto.jpg")}" alt="" decoding="async"></div>
      <video class="ent-v" muted playsinline preload="none"></video><video class="ent-v" muted playsinline preload="none"></video></div>
    <div class="ent-som" aria-hidden="true"></div>
    <a class="ent-salta" href="#/w/inicio">Ir a la página</a>
    <section class="ent-p" data-p="0"><h1>${esc(L.nombre)}</h1><p>${esc(L.lema)}</p><button type="button" class="ent-b" data-av>Bajar a la cancha</button></section>
    <section class="ent-p" data-p="1" inert><div class="ent-ll"><h2>${esc(proximos.titulo)}</h2><p>${esc(proximos.sub)}</p>${filas ? `<ul>${filas}</ul>` : ""}</div><button type="button" class="ent-b" data-av>Seguir</button></section>
    <section class="ent-p" data-p="2" inert><img class="ent-esc" src="${new URL("../../img/marca/escudo-borde.png", import.meta.url).href}" alt="Escudo de ${esc(L.nombre)}"><div class="ent-op"><a class="ent-b" href="#/w/inicio">Ver torneos y resultados</a><a class="ent-b lin" href="#/w/entrar">Entrar a mi panel</a></div></section>
    <ol class="ent-pt" aria-hidden="true"><li></li><li></li><li></li></ol></div>`;
}

export function bind(root) {
  const E = root.querySelector(".ent"), piso = E.querySelector(".ent-piso"), pasto = E.querySelector(".ent-pasto"), tresd = E.querySelector(".ent-3d"), vids = [...E.querySelectorAll("video")];
  let parada = 0, anim = 0, corriendo = null, W, H, a, listo = [false, false], viene = [false, false];

  // La foto aérea es el suelo. La cámara tiene posición (x, y, altura) y una inclinación (0 mira al piso, 90 al horizonte).
  function medir() { W = E.clientWidth; H = E.clientHeight; const w = Math.max(W, H * 0.5625) * (W > H ? 1 : 1.16), h = w / 0.5625; a = { w, h, P: H * 1.05 }; piso.style.cssText = `width:${w}px;height:${h}px`; tresd.style.perspective = a.P + "px"; }
  function camara(t) {
    const baja = suave(lim(t / 0.94)), mira = suave(lim((t - 0.16) / 0.72)), { w, h, P } = a;
    const alt = P * Math.pow(0.016, baja), inc = 86.5 * mira;
    const y0 = CENTRO[1] * h, x = CENTRO[0] * w + w * 0.035 * Math.sin(baja * Math.PI), y = y0 + h * 0.16 * Math.sin(lim(baja * 1.1) * Math.PI) - h * 0.13 * baja;
    piso.style.transform = `translate3d(0,0,${P}px) rotateX(${inc}deg) translate3d(${-x}px,${-y}px,${-alt}px)`;
    const nit = lim((t - 0.45) / 0.4); piso.style.filter = nit > 0.02 ? `blur(${(nit * 1.6).toFixed(2)}px)` : "";
    const emp = suave(lim((t - 0.7) / 0.26)); pasto.style.opacity = emp;
    pasto.style.transform = `translate3d(0,${lerp(-5, 0, suave(lim((t - 0.66) / 0.34)))}%,0) scale(${lerp(1.22, 1, suave(lim((t - 0.66) / 0.34)))})`;
  }
  function cielo(t) { const k = suave(t); pasto.style.transform = `translate3d(0,${k * 40}%,0) scale(${lerp(1, 1.12, k)})`; E.style.setProperty("--ent-luz", k); }

  function paneles() { E.dataset.parada = parada; E.querySelectorAll(".ent-p").forEach((s, i) => { s.inert = i !== parada; }); }
  function llegar(n) { parada = n; corriendo = null; E.classList.remove("viaja"); paneles(); }
  function fotos(n) {
    if (vids[n]) vids.forEach((v) => { v.classList.remove("ve"); });
    const f = n === 0 ? camara : cielo, ms = calmado.matches ? 0 : TRAMOS[n].ms;
    if (!ms) { f(1); return llegar(n + 1); }
    const t0 = performance.now(); corriendo = () => { cancelAnimationFrame(anim); f(1); llegar(n + 1); };
    const paso = (now) => { const t = lim((now - t0) / ms); f(t); if (t < 1) anim = requestAnimationFrame(paso); else llegar(n + 1); }; anim = requestAnimationFrame(paso);
  }
  function video(n) {
    const v = vids[n]; let vivo = true; if (v.readyState > 0) v.currentTime = 0;
    // El primer video termina exactamente en la foto del balón: al llegar queda la foto, que tiene más detalle.
    const fin = () => { if (!vivo) return; vivo = false; v.onended = null; v.pause(); if (n === 0) { camara(1); v.classList.remove("ve"); } else { vids[0].classList.remove("ve"); cielo(1); } llegar(n + 1); };
    // Si el video no arranca (señal lenta, ahorro de energía), el recorrido se hace con las fotos.
    const plan = () => { if (!vivo) return; vivo = false; clearTimeout(reloj); v.onended = null; v.pause(); v.classList.remove("ve"); fotos(n); };
    const reloj = setTimeout(plan, listo[n] ? 2500 : 5000); v.onended = fin; corriendo = () => {};
    v.play().then(() => { clearTimeout(reloj); if (!vivo) return; v.classList.add("ve"); corriendo = () => { try { v.currentTime = Math.max(0, v.duration - 0.05); } catch (e) { /* sin duración */ } fin(); }; }).catch(plan);
  }
  function avanzar() {
    if (corriendo) return corriendo(); // tocar durante el viaje lo adelanta
    if (parada > 1) return; E.classList.add("viaja"); E.dataset.parada = "v";
    const n = parada; if (calmado.matches) return fotos(n);
    if (viene[n]) video(n); else fotos(n);
  }
  // ¿Ya existen los videos? Se revisa sin estorbar; en cuanto estén en la carpeta, se usan solos.
  const traer = () => TRAMOS.forEach((t, i) => fetch(t.video, { method: "HEAD" }).then((r) => { if (r.ok && /video/.test(r.headers.get("content-type") || "")) { const v = vids[i]; viene[i] = true; v.onerror = () => { viene[i] = false; }; v.oncanplay = () => { listo[i] = true; }; v.preload = "auto"; v.src = t.video; v.load(); } }).catch(() => {}));
  // Primero la foto de la cancha, completa; después los videos, para que no le quiten velocidad.
  const foto = piso.querySelector("img"), lista = () => { foto.classList.add("ok"); traer(); };
  if (foto.complete && foto.naturalWidth) lista(); else { foto.onload = lista; foto.onerror = traer; }

  medir(); camara(0); pasto.style.opacity = 0;
  const re = () => { if (!E.isConnected) return removeEventListener("resize", re); medir(); if (parada === 0) camara(0); else if (parada === 1) camara(1); else { camara(1); cielo(1); } };
  addEventListener("resize", re);
  E.addEventListener("click", (e) => { if (e.target.closest("a")) return; if (corriendo || e.target.closest("[data-av]") || parada < 2) avanzar(); });
  E._ir = (n, t) => { if (t != null) { (n ? cielo : camara)(t); E.dataset.parada = "v"; } else { camara(1); if (n === 2) cielo(1); llegar(n); } }; // para revisar cuadros
}
