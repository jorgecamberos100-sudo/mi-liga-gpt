// Cómo se muestra una persona en las pantallas del registro: su cara grande, su nombre y lo que la distingue de otra con el mismo nombre.
import { esc } from "../util.js";
import { api } from "../cloud.js";

const SILUETA = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8.500" r="4"/><path d="M4 21c1.200-4.600 4.300-7 8-7s6.800 2.400 8 7"/></svg>';
export const cara = (url, nombre = "", cls = "") => `<span class="cara ${cls}">${url ? `<img src="${esc(url)}" alt="${esc(nombre ? "Foto de " + nombre : "")}">` : SILUETA}</span>`;
export const foto = (path) => (path ? api.playerPhotoUrl(path).catch(() => null) : Promise.resolve(null));
// La fecha de nacimiento viene sin hora: se arma en UTC para que no se recorra un día.
export const nacio = (bd) => (bd ? new Date(bd + "T12:00:00Z").toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }) : "");
export const cuantos = (n, uno, varios) => n + " " + (n === 1 ? uno : varios);
export const persona = (p, url, lineas = [], acts = "", cls = "") => `<div class="per ${cls}">${cara(url, p.name)}<div><b>${esc(p.name)}</b>${[p.birth_date && "Nació el " + nacio(p.birth_date), ...lineas].filter(Boolean).map((x) => `<small>${esc(x)}</small>`).join("")}</div>${acts ? `<span class="acts">${acts}</span>` : ""}</div>`;
