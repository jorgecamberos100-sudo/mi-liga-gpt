// Mi Liga — la entrada: monta la escena 3D detrás de la página y la mueve según la pantalla.
// Primero se ve una imagen fija hecha con la misma escena; el 3D entra encima cuando está listo.
// Si el celular no puede con el 3D, se queda la imagen fija y todo lo demás funciona igual.
import { lienzosDeLiga } from "./escudos.js";

const host = document.getElementById("escena");
let escena = null, cargando = null, fallo = false, firma = "", toma = 0, visible = false;
const firmaDe = (L) => [L.name, L.logoText, L.colors.primary, L.colors.accent, (L.logoData || "").length].join("|");

async function montar(L, inicio) {
  const [{ crearEscena }, z] = await Promise.all([import("./escena3d.js"), lienzosDeLiga(L)]);
  const q = new URLSearchParams(location.search).get("q");
  escena = crearEscena(host, { ...z, colors: L.colors, start: inicio, quality: q ? +q : 0 });
  firma = firmaDe(L);
  requestAnimationFrame(() => requestAnimationFrame(() => host.classList.add("lista")));
}
/* nueva: 0 aérea, 1 al pasto, null oculta. Devuelve true si habrá movimiento de cámara. */
export function ponerToma(nueva, L, logoHtml) {
  visible = nueva !== null;
  host.hidden = !visible;
  if (!visible) { escena?.pausar(true); return false; }
  const antes = toma; toma = nueva; host.dataset.toma = nueva ? "pasto" : "aerea";
  if (firmaDe(L) !== host.dataset.firma) { host.dataset.firma = firmaDe(L); host.querySelector(".fija-logo").innerHTML = logoHtml; host.querySelector(".fija-nombre").textContent = L.name; }
  if (escena && firma !== firmaDe(L)) { escena.cerrar(); escena = null; host.classList.remove("lista"); }
  if (escena) { escena.pausar(false); if (escena.toma !== nueva) escena.ir(nueva); return antes !== nueva; }
  if (!cargando && !fallo) {
    const arrancar = () => { cargando = montar(L, toma).then(() => { if (!visible) escena.pausar(true); else if (escena.toma !== toma) escena.ir(toma); })
      .catch((e) => { fallo = true; console.info("Entrada sin 3D:", e && e.message); }).finally(() => { cargando = null; }); };
    "requestIdleCallback" in window ? requestIdleCallback(arrancar, { timeout: 500 }) : setTimeout(arrancar, 60);
  }
  return false;
}
/* Con la cancha fuera de la vista no se dibuja nada: cero gasto de batería. */
addEventListener("scroll", () => { if (escena && visible) escena.pausar(scrollY > innerHeight * 0.9); }, { passive: true });
