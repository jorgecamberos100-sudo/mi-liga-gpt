// Mi Liga — la entrada: toma aérea de la cancha y bajada al pasto.
// Las tomas se calcularon con un trazador de rayos (ver tools/cancha). Aquí se pone encima,
// en su lugar exacto, el logo pintado en el pasto y el escudo en el cielo de cada liga.
import { pinturaDeLiga, relieveDeLiga, firmaDe } from "./escudos.js";
import { ALTA, ANCHA, CUADROS } from "./camara.js";

const host = document.getElementById("escena"), set = host.querySelector(".set"), $ = (s) => host.querySelector(s);
const pintura = $(".pintura"), cielo = $(".cielo"), video = $(".bajada");
const calmado = matchMedia("(prefers-reduced-motion: reduce)"), LADO = 5.5; // medio lado del logo, en metros
let toma = null, firma = "", ancho = false, W = 0, H = 0, t0 = 0, enCamino = false, videoListo = null, guardia = 0;

const v = { dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cruz: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]] };
/* cámara = [px,py,pz, fx,fy,fz, ux,uy,uz, ángulo] */
function lente(c) { const f = c.slice(3, 6), u = c.slice(6, 9); return { p: c.slice(0, 3), f, u, r: v.cruz(f, u), t: Math.tan(c[9] / 2) }; }
function enPasto(c) { // homografía del cuadro del logo a la pantalla
  const L = lente(c), a = W / H, X = ancho ? [0, -1, 0] : [1, 0, 0], Y = ancho ? [1, 0, 0] : [0, 1, 0], o = [0, 0, .02].map((k, i) => k - L.p[i]);
  const esq = o.map((k, i) => k - X[i] * LADO + Y[i] * LADO), ex = X.map((k) => k * 2 * LADO / 900), ey = Y.map((k) => -k * 2 * LADO / 900);
  const fila = (q) => { const x = v.dot(q, L.r), y = v.dot(q, L.u), z = v.dot(q, L.f); return [W * (.5 * z + x / (2 * L.t * a)), H * (.5 * z - y / (2 * L.t)), z]; };
  const A = fila(ex), B = fila(ey), C = fila(esq), n = C[2];
  return `matrix3d(${[A[0], A[1], 0, A[2], B[0], B[1], 0, B[2], 0, 0, n, 0, C[0], C[1], 0, C[2]].map((k) => (k / n).toFixed(9)).join(",")})`;
}
let rumbo = null;
function enCielo(c) { // el escudo está fijo en un punto del cielo: entra a cuadro cuando la cámara se levanta
  const L = lente(c), a = W / H, x = v.dot(rumbo.d, L.r), y = v.dot(rumbo.d, L.u), z = v.dot(rumbo.d, L.f); if (z < .05) return null;
  return [W * (.5 + x / z / (2 * L.t * a)), H * (.5 - y / z / (2 * L.t)), rumbo.t / L.t];
}
function acomodar() {
  const w = innerWidth, h = host.clientHeight || innerHeight; ancho = w / h > 1.05; const a = ancho ? 16 / 9 : 540 / 1170; W = Math.max(w, h * a); H = W / a;
  set.style.cssText = `width:${W}px;height:${H}px;left:${(w - W) / 2}px;top:${ancho ? (h - H) / 2 : (h - H) * .5}px`;
  const fin = lente((ancho ? ANCHA : ALTA)[1]), px = ancho ? .655 : .60, py = ancho ? .30 : .285, as = W / H; rumbo = { t: fin.t, d: fin.f.map((k, i) => k + fin.r[i] * (2 * px - 1) * fin.t * as + fin.u[i] * (1 - 2 * py) * fin.t) };
  cielo.style.width = (ancho ? W * .20 : W * .47) + "px"; poner((ancho ? ANCHA : ALTA)[toma ? 1 : 0], toma ? 1 : 0);
}
function poner(c, k) { // k: avance 0..1
  const baja = c[5] < -.12; pintura.style.transform = enPasto(c); pintura.style.opacity = baja ? Math.min(1, (.62 - k) / .1).toFixed(3) : 0;
  const s = enCielo(c); if (s) cielo.style.transform = `translate(${s[0].toFixed(1)}px,${s[1].toFixed(1)}px) translate(-50%,-50%) scale(${s[2].toFixed(4)})`; cielo.style.opacity = s && k > .55 ? 1 : 0;
}
function quieta(n) { enCamino = false; clearTimeout(guardia); host.dataset.toma = n ? "pasto" : "aerea"; host.classList.remove("bajando"); poner((ancho ? ANCHA : ALTA)[n], n); }
function traerVideo() { // se baja completo antes de usarlo: así no se corta a media toma
  if (!videoListo) videoListo = fetch("img/bajada.mp4").then((r) => { if (!r.ok) throw 0; return r.blob(); }).then((b) => { video.src = URL.createObjectURL(b); video.load(); return new Promise((ok) => { video.oncanplaythrough = video.onloadeddata = () => ok(true); }); }).catch(() => { videoListo = null; return false; });
  return videoListo;
}
async function bajar() {
  enCamino = true; const turno = ++t0; let puede = false; if (!ancho && !calmado.matches) puede = await Promise.race([traerVideo(), new Promise((r) => setTimeout(() => r(false), 1200))]);
  if (turno !== t0) return; if (!puede) return quieta(1);
  const cuadro = (seg) => { if (turno !== t0 || !enCamino) return; const i = Math.min(CUADROS.length - 1, Math.max(0, seg * 24)); const a = Math.floor(i); poner(CUADROS[a], a / (CUADROS.length - 1)); };
  try { video.currentTime = 0; await video.play(); } catch (e) { return quieta(1); }
  if (turno !== t0) return; host.classList.add("bajando"); guardia = setTimeout(() => turno === t0 && enCamino && quieta(1), 4600);
  if (video.requestVideoFrameCallback) { const s = (_, m) => { cuadro(m.mediaTime + .001); if (turno === t0 && enCamino) video.requestVideoFrameCallback(s); }; video.requestVideoFrameCallback(s); }
  else { const s = () => { cuadro(video.currentTime); if (turno === t0 && enCamino) requestAnimationFrame(s); }; requestAnimationFrame(s); }
  video.onended = () => { if (turno === t0) quieta(1); };
}
function vestir(L) {
  const f = firmaDe(L); if (f === firma) return; firma = f; pintura.classList.remove("lista"); cielo.classList.remove("lista");
  pinturaDeLiga(L).then((c) => { if (f !== firma) return; const x = pintura.getContext("2d"); x.clearRect(0, 0, 900, 900); x.drawImage(c, 0, 0); pintura.classList.add("lista"); }).catch(() => {});
  relieveDeLiga(L).then((r) => { if (f !== firma) return; cielo.onload = () => cielo.classList.add("lista"); cielo.src = r.cielo; }).catch(() => {});
}
/* nueva: 0 aérea, 1 al pasto, null oculta. Devuelve true si habrá bajada de cámara. */
export function ponerToma(nueva, L) {
  const antes = toma; host.hidden = nueva === null; if (nueva === null) { toma = null; t0++; video.pause(); return false; }
  toma = nueva; vestir(L); if (antes === null) acomodar();
  if (antes === 0 && nueva === 1) { bajar(); return !ancho && !calmado.matches; }
  if (antes !== nueva) { t0++; video.pause(); quieta(nueva); }
  if (nueva === 0 && !ancho && !navigator.connection?.saveData) setTimeout(traerVideo, 500);
  return false;
}
addEventListener("resize", () => { if (toma !== null && !enCamino) acomodar(); });
