// Versión oscura y versión clara, según el ajuste del aparato de cada persona. También si lo cambia con la página abierta.
//
// HAY_DIA prende la versión clara. Está apagada mientras no estén las tomas de la cancha con luz de sol, y todos ven la oscura.
// Para prenderla: poner las tomas de día en img/entrada/dia (dron.webp, aerea.webp, pasto.webp, circulo.webp, inscripcion.webp) y en video/dia
// (dron-balon.mp4, balon-dron.mp4, cuadros-a.bin, cuadros-b.bin), con las mismas medidas que las de noche, y correr
// node herramientas/dia.mjs, que revisa que estén completas y prende la versión en index.html.
// index.html pone la clase antes de pintar nada, para que al abrir no parpadee en el otro color.
// Para revisar una versión sin cambiar el ajuste del aparato: ?tema=clara o ?tema=oscura en la dirección.
const fijo = (/[?&]tema=(clara|oscura)/.exec(location.search) || [])[1], raiz = document.documentElement, claro = matchMedia("(prefers-color-scheme: light)"), avisa = [];
export const HAY_DIA = raiz.dataset.dia === "si";
export const esDia = () => raiz.classList.contains("dia");
export const alCambiar = (f) => avisa.push(f);
// La barra del navegador y la pantalla que sale al abrir la app instalada también van en el color que toca.
export function barra() {
  const m = document.querySelector('meta[name="theme-color"]'), a = document.querySelector('link[rel="manifest"]');
  if (m) m.content = esDia() ? "#ffffff" : "#050506"; if (a) a.href = esDia() ? "manifest-dia.webmanifest" : "manifest.webmanifest";
}
const pon = () => { const d = HAY_DIA && (fijo ? fijo === "clara" : claro.matches); if (d === esDia()) return; raiz.classList.toggle("dia", d); barra(); avisa.forEach((f) => f()); };
if (claro.addEventListener) claro.addEventListener("change", pon); else claro.addListener(pon);
