import { FUNCIONES } from "./config.js";
import { enZona, diaDe } from "./hora.js";

// Ayudas para partidos: próximo, último y textos de fecha.
export function sorted(team) {
  return (team.matches || []).slice().sort((a, b) => new Date(a.date) - new Date(b.date));
}

export function nextMatch(team) {
  const now = Date.now() - 3 * 3600e3; // sigue siendo "próximo" hasta 3 horas después de empezar
  return sorted(team).find((m) => !m.score && new Date(m.date).getTime() >= now) || null;
}

export function lastPlayed(team) {
  return sorted(team).filter((m) => m.score).pop() || null;
}

export function whenText(iso) {
  const d = new Date(iso);
  const day = d.toLocaleDateString("es-MX", enZona(iso, { weekday: "long", day: "numeric", month: "long" }));
  const time = d.toLocaleTimeString("es-MX", enZona(iso, { hour: "numeric", minute: "2-digit" }));
  return day.charAt(0).toUpperCase() + day.slice(1) + " · " + time;
}

export function daysLeft(iso) {
  const n = diaDe(iso) - diaDe(Date.now());
  return n <= 0 ? "Hoy" : n === 1 ? "Mañana" : `En ${n} días`;
}

export function versus(m, clubName) {
  return m.home === false ? `${m.rival} vs ${clubName}` : m.home === true ? `${clubName} vs ${m.rival}` : `vs ${m.rival}`;
}

// Goles en el mismo orden que los nombres de versus(): de visita, primero el rival.
export const goles = (m) => (m.home === false ? [m.score.against, m.score.for] : [m.score.for, m.score.against]);

export function result(m) {
  if (!m.score) return null;
  const { for: f, against: a } = m.score;
  return { text: goles(m).join(" - "), kind: f > a ? "win" : f < a ? "loss" : "draw", label: f > a ? "Ganamos" : f < a ? "Perdimos" : "Empate" };
}

// Asistencia del partido: de la app (cuentas) o, si no hay, de la encuesta del grupo guardada en el archivo.
export function attendanceOf(m, live) {
  if (!FUNCIONES.asistencia) return null;
  const out = { va: [], no: [], duda: [], source: null };
  const rows = live && live.approved ? (live.avail || []).filter((a) => a.match_id === m.id) : [];
  if (rows.length) { rows.forEach((a) => out[a.answer] && out[a.answer].push(a.player_id)); out.source = "app"; return out; }
  const a = m.attendance; if (!a) return null;
  return { va: a.va || [], no: a.no || [], duda: a.duda || [], source: a.source || "encuesta" };
}
