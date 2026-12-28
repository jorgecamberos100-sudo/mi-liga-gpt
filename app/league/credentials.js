// Credenciales de la liga: abrirlas en la vitrina e imprimirlas a su tamaño real (54 × 85.6 mm, el de una tarjeta de banco).
// Solo llevan lo necesario: nombre, número, equipo, torneo, foto y folio. No llevan documento ni fecha de nacimiento.
// El diseño está en app/credencial.js.
import { frente, vuelta, estilos, credId, encuadraTodo, nitidas } from "../credencial.js";
import { abrir } from "../vitrina.js";
export { credId };

// Lo que usa la sección Jugadores: enseña las credenciales y desde ahí se imprimen.
export const printCredentials = (cards, brand, league) => abrir(cards.map((c) => ({ tipo: "jugador", ...c, brand, league })), { titulo: "Credenciales", papel: true });

// La hoja: cada credencial con su frente y su vuelta juntos, para recortar, doblar por la raya y enmicar. Cuatro por hoja carta o A4, a lo ancho.
// o.modo = "duplex": para impresora de los dos lados. Nueve por hoja carta a lo alto: una hoja con los frentes y la siguiente con las
// vueltas en espejo (cada renglón al revés), para que al voltear la hoja por el lado largo cada vuelta caiga detrás de su frente.
// Las dos llevan marcas de corte en las esquinas de cada credencial. La plataforma acomoda sola: no hay que elegir lugares.
export const POR_HOJA = { doblar: 4, duplex: 9 };
const marcas = '<i class="cr-cm" aria-hidden="true"></i>';
export function hojaDuplex(items, cara) {
  const pags = []; for (let i = 0; i < items.length; i += 9) pags.push(items.slice(i, i + 9));
  return pags.map((p) => { const filas = []; for (let i = 0; i < p.length; i += 3) filas.push(p.slice(i, i + 3)); const llena = (f) => [...f, ...Array(3 - f.length).fill(null)];
    const una = (lado) => `<div class="cr-dx">${filas.map((f) => { const x = llena(f); return (lado === "v" ? x.reverse() : x).map((c) => (c ? `<div class="cr-un">${marcas}${lado === "v" ? cara.vuelta(c) : cara.frente(c)}</div>` : `<div class="cr-un vac"></div>`)).join(""); }).join("")}</div>`;
    return una("f") + una("v"); }).join("");
}
export async function imprimir(items, o = {}) {
  await estilos();
  let root = document.getElementById("print-root");
  if (!root) { root = document.createElement("div"); root.id = "print-root"; document.body.appendChild(root); }
  const cara = { frente: (c) => frente(c, c.brand, c.league), vuelta: (c) => vuelta(c, c.brand, c.league) };
  root.innerHTML = o.modo === "duplex" ? hojaDuplex(items, cara) : `<div class="cr-hoja">${items.map((c) => `<div class="cr-par">${marcas}${cara.frente(c)}${cara.vuelta(c)}</div>`).join("")}</div>`; nitidas(root);
  await Promise.all([...root.querySelectorAll("img")].map((i) => (i.decode ? i.decode().catch(() => {}) : Promise.resolve())));
  await encuadraTodo(root);   // la cara de cada foto, completa y en su lugar, antes de mandar a imprimir
  const clean = () => { root.innerHTML = ""; window.removeEventListener("afterprint", clean); };
  window.addEventListener("afterprint", clean); window.print();
}
