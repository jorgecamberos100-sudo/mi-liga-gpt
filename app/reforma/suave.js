// La portada en computadora, con el movimiento suave: Lenis suaviza la rueda del ratón y GSAP lleva la cámara, que se acerca al escudo a la par de lo que se baja.
// Solo en la página (no en la app), en pantalla ancha y con ratón: el celular ya lo hace solo, con el dedo (escena.js, «el acercamiento con el dedo»).
// Con «menos movimiento» o ahorro de datos ni se baja. Se apaga al salir de la portada: en las pantallas de trabajo la rueda es la de siempre.
let vivo = null;
export const cabe = () => document.body.classList.contains("modo-web") && matchMedia("(min-width: 1024px) and (min-aspect-ratio: 1/1) and (hover: hover) and (pointer: fine)").matches
  && !matchMedia("(prefers-reduced-motion: reduce)").matches && !(navigator.connection && navigator.connection.saveData);
const APARTE = "#sheet, .as-p, .lla, .vt, dialog, textarea, select, [data-lenis-prevent]"; // lo que se desliza por su cuenta
export async function enciende(capa, sigue) {
  if (vivo || !cabe()) return;
  const { gsap, CSSPlugin, Lenis } = await import("../../piezas/movimiento.js"); if (vivo || !cabe() || !sigue()) return;
  gsap.registerPlugin(CSSPlugin); gsap.ticker.lagSmoothing(0);
  const lenis = new Lenis({ autoRaf: false, lerp: .11, prevent: (n) => !!(n.matches && n.matches(APARTE)) }), late = (t) => lenis.raf(t * 1000), z = { v: 1 };
  const pinta = () => { capa.style.transform = z.v > 1.0005 ? `scale(${z.v.toFixed(4)})` : ""; }, va = gsap.quickTo(z, "v", { duration: .55, ease: "power3.out", onUpdate: pinta });
  const mueve = () => { if (!sigue()) return apaga(); va(1 + .3 * Math.min(1, Math.max(0, scrollY / innerHeight))); };
  addEventListener("scroll", mueve, { passive: true }); gsap.ticker.add(late); if (scrollY > 2) mueve();
  vivo = () => { removeEventListener("scroll", mueve); gsap.ticker.remove(late); gsap.killTweensOf(z); lenis.destroy(); }; // la cámara se queda donde va: de ahí sale el recorrido
}
export function apaga() { if (vivo) { vivo(); vivo = null; } }
