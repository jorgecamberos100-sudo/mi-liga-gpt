// Mi Liga — la entrada: foto aérea real de la cancha y, al entrar, foto real a ras del pasto.
// Encima va el escudo de cada liga: pintado en el círculo central y proyectado en el cielo.
import { pinturaDeLiga, relieveDeLiga, firmaDe } from "./escudos.js";
import { tomasDe } from "./tomas.js";

const host = document.getElementById("escena"), $ = (s) => host.querySelector(s);
const aerea = $(".aerea"), pasto = $(".pasto"), cielo = $(".cielo"), pintura = $(".pintura");
const calmado = matchMedia("(prefers-reduced-motion: reduce)");
let toma = null, firma = "", fotos = null, reloj = 0;

function cubrir(caja, foto, crece, x, y) { // la foto cubre la pantalla; x,y: qué parte queda a la vista
  const w = innerWidth, h = host.clientHeight || innerHeight, a = foto.medida[0] / foto.medida[1], W = Math.max(w, h * a * crece), H = W / a;
  const izq = Math.min(0, Math.max(w - W, x(W, w))), arr = Math.min(0, Math.max(h - H, y(H, h)));
  caja.style.cssText = `width:${W}px;height:${H}px;left:${izq}px;top:${arr}px`; return [W, H, izq, arr];
}
function acomodar() {
  if (!fotos) return; const alto = innerWidth / innerHeight < 1.05, [cx, cy, r] = fotos.aerea.circulo;
  const [W, H] = cubrir(aerea, fotos.aerea, alto ? 1.2 : 1, (W, w) => w / 2 - cx * W, (H, h) => h * (alto ? .47 : .46) - cy * H);
  aerea.style.transformOrigin = `${cx * 100}% ${cy * 100}%`;
  const lado = r * W * 1.62; pintura.style.cssText = `width:${lado}px;height:${lado}px;left:${cx * W - lado / 2}px;top:${cy * H - lado / 2}px`;
  cubrir(pasto, fotos.pasto, 1.16, (W, w) => alto ? -fotos.pasto.x * W : (w - W) / 2, (H, h) => alto ? 0 : -H * .22);
}
function vestir(L) {
  const f = firmaDe(L) + JSON.stringify(L.entrada || 0); if (f === firma) return; firma = f; fotos = tomasDe(L);
  for (const [caja, k] of [[aerea, "aerea"], [pasto, "pasto"]]) { const i = caja.querySelector("img"); if (i.src !== fotos[k].src) i.src = fotos[k].src; }
  host.style.setProperty("--acento", L.colors.accent); $(".cielo b").textContent = L.name; $(".cielo span").textContent = [L.days, L.venue].filter(Boolean).join(" · ");
  pintura.classList.remove("lista"); pinturaDeLiga(L).then((c) => { if (f !== firma) return; const x = pintura.getContext("2d"); x.clearRect(0, 0, 900, 900); x.drawImage(c, 0, 0); pintura.classList.add("lista"); }).catch(() => {});
  relieveDeLiga(L).then((r) => { if (f === firma) $(".cielo img").src = r.escudo; }).catch(() => {});
  acomodar();
}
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
