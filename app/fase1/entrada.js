// Mi Liga — la entrada: foto aérea real de la cancha y, al entrar, foto real a ras del pasto.
// Encima va el escudo de cada liga: pintado en el círculo central y proyectado en el cielo.
import { pinturaDeLiga, relieveDeLiga, firmaDe } from "./escudos.js";
import { tomasDe, fotoPropia } from "./tomas.js";

const host = document.getElementById("escena"), $ = (s) => host.querySelector(s);
const aerea = $(".aerea"), pasto = $(".pasto"), cielo = $(".cielo"), pintura = $(".pintura");
const calmado = matchMedia("(prefers-reduced-motion: reduce)");
let toma = null, firma = "", fotos = null, reloj = 0, propia; // propia: undefined sin buscar, null no hay

function cubrir(caja, foto, crece, x, y) { // la foto cubre la pantalla; x,y: qué parte queda a la vista
  const w = innerWidth, h = host.clientHeight || innerHeight, a = foto.medida[0] / foto.medida[1], W = Math.max(w, h * a * crece), H = W / a;
  const izq = Math.min(0, Math.max(w - W, x(W, w))), arr = Math.min(0, Math.max(h - H, y(H, h)));
  caja.style.cssText = `width:${W}px;height:${H}px;left:${izq}px;top:${arr}px`; return [W, H, izq, arr];
}
function alLado(f) { // pantalla ancha con foto vertical: la foto va a la derecha, sin estirarse, y se funde con la noche
  const w = innerWidth, h = innerHeight, W = Math.max(w * .6, h * .5), H = W * f.medida[1] / f.medida[0], y = Math.min(0, Math.max(h - H, h * .62 - .52 * H));
  pasto.style.cssText = `width:${W}px;height:${H}px;right:0;top:${y}px`; pasto.style.setProperty("--ver", `${-y}px`);
}
function acomodar() {
  if (!fotos) return; const ancha = innerWidth / innerHeight > 1.05, alto = !ancha, [cx, cy, r] = fotos.aerea.circulo;
  const [W, H] = cubrir(aerea, fotos.aerea, alto ? 1.2 : 1, (W, w) => w / 2 - cx * W, (H, h) => h * (alto ? .47 : .46) - cy * H);
  aerea.style.transformOrigin = `${cx * 100}% ${cy * 100}%`;
  const lado = r * W * 1.62; pintura.style.cssText = `width:${lado}px;height:${lado}px;left:${cx * W - lado / 2}px;top:${cy * H - lado / 2}px`;
  const f = fotos.pasto, [px, py] = f.centro, vertical = f.medida[0] < f.medida[1];
  if (ancha && vertical) alLado(f); else cubrir(pasto, f, 1, (W, w) => w / 2 - px * W, (H, h) => h / 2 - py * H);
  pasto.classList.toggle("al-lado", ancha && vertical); pasto.style.transformOrigin = `${f.balon[0] * 100}% ${f.balon[1] * 100}%`;
}
function vestir(L) {
  const f = firmaDe(L) + JSON.stringify(L.entrada || 0); if (f === firma) return; firma = f; fotos = tomasDe(L); if (propia) fotos.pasto = propia;
  const buscar = propia === undefined; if (buscar) { propia = null; fotoPropia().then((p) => { propia = p; firma = ""; vestir(L); }); }
  for (const [caja, k] of [[aerea, "aerea"], [pasto, "pasto"]]) { const i = caja.querySelector("img"); if (k === "pasto" && buscar) continue; if (i.src !== fotos[k].src) i.src = fotos[k].src; }
  host.style.setProperty("--acento", L.colors.accent); $(".cielo b").textContent = L.name; $(".cielo span").textContent = [L.days, L.venue].filter(Boolean).join(" · ");
  pintura.classList.remove("lista"); pinturaDeLiga(L).then((c) => { if (f !== firma) return; const x = pintura.getContext("2d"); x.clearRect(0, 0, 900, 900); x.drawImage(c, 0, 0); pintura.classList.add("lista"); }).catch(() => {});
  relieveDeLiga(L).then((r) => { if (f === firma) $(".cielo img").src = r.escudo; }).catch(() => {});
  acomodar();
}
/* Tras cambiar la foto en Ajustes. */
export function otraFoto() { propia = undefined; firma = ""; }
/* nueva: 0 aérea, 1 al pasto, null oculta. Devuelve true si la cámara va a bajar. */
export function ponerToma(nueva, L) {
  const antes = toma; clearTimeout(reloj); host.hidden = nueva === null; toma = nueva; if (nueva === null) return false;
  vestir(L); if (antes === null) acomodar();
  const viaje = antes === 0 && nueva === 1 && !calmado.matches;
  host.classList.toggle("bajando", viaje); host.dataset.toma = nueva ? "pasto" : "aerea";
  if (viaje) reloj = setTimeout(() => host.classList.remove("bajando"), 2600);
  return viaje;
}
addEventListener("resize", () => { if (toma !== null) acomodar(); });
