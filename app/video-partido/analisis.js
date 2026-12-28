// El análisis del partido en pantalla: marcador de estadísticas, quién apretó en cada tramo y el mapa de dónde fue cada jugada.
// Los colores van con el equipo (naranja el local, azul la visita) y siempre con su nombre al lado: nunca se distinguen solo por el color.
import { esc } from "../util.js";
import { estadisticas, empuje, TIPOS, esJugada, mmss } from "./marcas.js";

const seg = (t, f) => `<section class="vp-s"><h3>${t}</h3>${f}</section>`;
export const nombres = (p) => `<p class="vp-ley"><span class="l">${esc(p.local)}</span><span class="v">${esc(p.visita)}</span></p>`;
export function tablaHTML(ms, p, ahora) {
  const F = estadisticas(ms, ahora); if (!ms.some(esJugada)) return "";
  return `<table class="vp-est"><caption class="sr">Estadísticas de ${esc(p.local)} contra ${esc(p.visita)}</caption><thead class="sr"><tr><th>${esc(p.local)}</th><th>Dato</th><th>${esc(p.visita)}</th></tr></thead><tbody>${F.map(([k, n, a, b, u = ""]) => { const t = a + b || 1; return `<tr><td${a > b ? ' class="mas"' : ""}>${a}${u}</td><th scope="row">${n}<i aria-hidden="true"><b class="l" style="width:${a / t * 100}%"></b><b class="v" style="width:${b / t * 100}%"></b></i></th><td${b > a ? ' class="mas"' : ""}>${b}${u}</td></tr>`; }).join("")}</tbody></table>`;
}
// Hacia arriba el local, hacia abajo la visita: más alto es que en esos cinco minutos llegó más.
export function empujeHTML(ms, p) {
  const E = empuje(ms), M = Math.max(1, ...E.flatMap((x) => [x.l, x.v])); if (E.every((x) => !x.l && !x.v)) return "";
  const W = 640, H = 170, m = H / 2, w = W / E.length, h = (v) => v / M * (m - 14), G = ms.filter((x) => x.tipo === "gol" && x.equipo);
  return seg("Quién apretó y cuándo", `<div class="vp-emp"><svg viewBox="0 0 ${W} ${H + 20}" role="img" aria-label="Llegadas de cada equipo cada cinco minutos">${E.map((x, i) => `<g data-t="${`Del ${x.desde} al ${x.desde + 5}: ${esc(p.local)} ${x.l}, ${esc(p.visita)} ${x.v}`}"><rect class="toca" x="${i * w}" y="0" width="${w}" height="${H}"/>${x.l ? `<path class="l" d="${barra(i * w + 3, m - 1, w - 6, h(x.l), 1)}"/>` : ""}${x.v ? `<path class="v" d="${barra(i * w + 3, m + 1, w - 6, h(x.v), -1)}"/>` : ""}</g>`).join("")}<line x1="0" x2="${W}" y1="${m}" y2="${m}"/>
    ${G.map((g) => { const x = Math.min(W - 8, ((g.min || 1) - 1) / (E.length * 5) * W + w / 10); return `<circle class="gol ${g.equipo}" cx="${x}" cy="${g.equipo === "l" ? 8 : H - 8}" r="6"><title>Gol, minuto ${g.min}</title></circle>`; }).join("")}${[0, 15, 30, 45, 60, 75, 90].filter((t) => t <= E.length * 5).map((t) => `<text x="${Math.min(W - 1, t / (E.length * 5) * W)}" y="${H + 16}" text-anchor="${t === 0 ? "start" : t >= E.length * 5 ? "end" : "middle"}">${t}'</text>`).join("")}</svg><p class="vp-tip" aria-live="polite">El círculo es un gol. Toca una barra para ver el tramo.</p></div>`);
}
const barra = (x, y, w, h, s) => { const r = Math.min(4, h, w / 2); return s > 0 ? `M${x} ${y}V${y - h + r}Q${x} ${y - h} ${x + r} ${y - h}H${x + w - r}Q${x + w} ${y - h} ${x + w} ${y - h + r}V${y}Z` : `M${x} ${y}V${y + h - r}Q${x} ${y + h} ${x + r} ${y + h}H${x + w - r}Q${x + w} ${y + h} ${x + w} ${y + h - r}V${y}Z`; };
// La cancha: el local ataca hacia la derecha y la visita hacia la izquierda, todo el partido, para poder comparar.
export const enCancha = (m) => (m.equipo === "v" ? { x: 1 - m.x, y: 1 - m.y } : { x: m.x, y: m.y });
export function mapaHTML(ms, p) {
  const J = ms.filter((m) => esJugada(m) && m.x != null && m.equipo); if (!J.length) return "";
  return seg("Dónde fue cada jugada", `<div class="vp-can"><svg viewBox="0 0 105 68" role="group" aria-label="Mapa de jugadas. El local ataca a la derecha.">${LINEAS}${J.map((m) => { const q = enCancha(m), x = q.x * 105, y = q.y * 68, g = m.tipo === "gol"; return `<g class="p ${m.equipo} ${m.tipo}" tabindex="0" role="button" data-vp="salta" data-id="${esc(m.id)}" aria-label="${esc(`${TIPOS[m.tipo].n}, minuto ${m.min}${m.jugador ? ", " + m.jugador : ""}`)}"><circle class="toca" cx="${x}" cy="${y}" r="5"/>${m.tipo === "fuera" ? `<path d="M${x - 1.5} ${y - 1.5}l3 3m0-3l-3 3"/>` : `<circle cx="${x}" cy="${y}" r="${g ? 2.4 : 1.7}"/>`}${g ? `<circle class="n" cx="${x}" cy="${y}" r=".9"/>` : ""}</g>`; }).join("")}</svg></div>
    <p class="vp-sim"><span><i class="gol"></i>Gol</span><span><i></i>Otra jugada</span><span><i class="x"></i>Tiro desviado</span></p>`);
}
export const LINEAS = `<g class="lin"><rect x=".6" y=".6" width="103.8" height="66.8"/><path d="M52.5 .6V67.4"/><circle cx="52.5" cy="34" r="9.15"/><path d="M.6 13.8H17V54.2H.6M104.4 13.8H88V54.2H104.4M.6 24.8H6.1V43.2H.6M104.4 24.8H98.9V43.2H104.4M17 26.7a9.150 9.150 0 0 1 0 14.6M88 26.7a9.150 9.150 0 0 0 0 14.6"/></g>`;
export const lineaHTML = (ms) => { const J = ms.filter(esJugada).sort((a, b) => a.en - b.en); return J; };
export { mmss };
