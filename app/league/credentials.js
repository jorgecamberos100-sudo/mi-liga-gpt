// Credenciales de la liga: abrirlas en la vitrina e imprimirlas a su tamaño real (54 × 85.6 mm, el de una tarjeta de banco).
// Solo llevan lo necesario: nombre, número, equipo, torneo, foto y folio. No llevan documento ni fecha de nacimiento.
// El diseño está en app/credencial.js.
import { frente, vuelta, estilos, credId } from "../credencial.js";
import { abrir } from "../vitrina.js";
export { credId };

// Lo que usa la sección Jugadores: enseña las credenciales y desde ahí se imprimen.
export const printCredentials = (cards, brand, league) => abrir(cards.map((c) => ({ tipo: "jugador", ...c, brand, league })), { titulo: "Credenciales", papel: true });

// La hoja: cada credencial con su frente y su vuelta juntos, para recortar, doblar por la raya y enmicar. Cuatro por hoja carta o A4, a lo ancho.
export async function imprimir(items) {
  await estilos();
  let root = document.getElementById("print-root");
  if (!root) { root = document.createElement("div"); root.id = "print-root"; document.body.appendChild(root); }
  root.innerHTML = `<div class="cr-hoja">${items.map((c) => `<div class="cr-par">${frente(c, c.brand, c.league)}${vuelta(c, c.brand, c.league)}</div>`).join("")}</div>`;
  await Promise.all([...root.querySelectorAll("img")].map((i) => (i.decode ? i.decode().catch(() => {}) : Promise.resolve())));
  const clean = () => { root.innerHTML = ""; window.removeEventListener("afterprint", clean); };
  window.addEventListener("afterprint", clean); window.print();
}
