// El escudo de cada equipo. Si la liga aún no lo sube, un parche con sus iniciales y siempre los mismos colores.
import { MARCA } from "../config.js";

export const iniciales = (n) => { const w = String(n).replace(/\b(f\.?c\.?|dep\.?|deportivo|club)\b\.?/gi, " ").replace(/[^\p{L}\p{N}. ]/gu, "").trim().split(/\s+/).filter(Boolean); return ((w.length > 1 ? w[0][0] + w[1][0] : (w[0] || n).replace(/\./g, "").slice(0, 2)) || "").toUpperCase(); };
const K = MARCA.colores, PAL = [[K.principal, K.sobrePrincipal], [K.acento, K.sobreAcento], ["#f3f5fb", K.principal], ["#33333f", K.acentoClaro]];
export function escudoDe(T, nombre) {
  const e = T && T.equipos.find((x) => x.nombre === nombre), k = [...String(nombre)].reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 7) % PAL.length;
  return { foto: (e && e.escudo) || "", fondo: PAL[k][0], letra: PAL[k][1], iniciales: iniciales(nombre) };
}
// Los que siguen: quien ya está en una llave o, si todavía no hay llaves, los primeros ocho.
export function pasaLiguilla(T, nombre, i) { const c = T.partidos.filter((p) => p.llave != null); return c.length ? c.some((p) => p.local === nombre || p.visita === nombre) : i < 8; }
