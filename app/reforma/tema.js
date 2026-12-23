// Versión oscura y versión clara, según el ajuste del aparato de cada persona. También si lo cambia con la página abierta.
//
// HAY_DIA prende la versión clara. Está apagada mientras no estén las tomas de la cancha con luz de sol, y todos ven la oscura.
// Para prenderla: poner las tomas de día en img/entrada/dia (dron.webp, aerea.webp, pasto.webp, circulo.webp) y en video/dia
// (dron-balon.mp4, balon-dron.mp4, cuadros-a.bin, cuadros-b.bin), con las mismas medidas que las de noche, y correr
// node herramientas/dia.mjs, que revisa que estén completas y prende la versión en index.html.
// index.html pone la clase antes de pintar nada, para que al abrir no parpadee en el otro color.
const raiz = document.documentElement, claro = matchMedia("(prefers-color-scheme: light)"), avisa = [];
export const HAY_DIA = raiz.dataset.dia === "si";
export const esDia = () => raiz.classList.contains("dia");
export const alCambiar = (f) => avisa.push(f);
export function barra() { const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = esDia() ? "#ffffff" : "#050506"; }
const pon = () => { const d = HAY_DIA && claro.matches; if (d === esDia()) return; raiz.classList.toggle("dia", d); barra(); avisa.forEach((f) => f()); };
if (claro.addEventListener) claro.addEventListener("change", pon); else claro.addListener(pon);
