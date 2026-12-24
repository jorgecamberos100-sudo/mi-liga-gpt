// Suspensiones: qué tarjetas la causan según las reglas del torneo y cuántos partidos van cumplidos. Funciones puras (se prueban sin navegador).
// Las mismas reglas viven en la base: card_triggers, sanction_served y sync_suspensions (supabase/schema.sql).
import { normName } from "./personas.js";

const cuando = (m) => String(m.starts_at || m.updated_at || ""), clave = (e) => e.player_id || normName(e.player);
// Cada tarjeta (o acumulación) que suspende: { match_id, team_id, player_id, player, origin: "red" | "yellow", games, total }.
export function disparos(t, matches, events) {
  const c = t.conf || {}, M = new Map(matches.filter((m) => m.tournament_id === t.id && m.status === "played").map((m) => [m.id, m])), por = new Map();
  for (const e of events) {
    if (!M.has(e.match_id) || !["yellow", "red"].includes(e.kind)) continue;
    const k = [e.match_id, e.team_id, clave(e)].join("|"), x = por.get(k) || { match_id: e.match_id, team_id: e.team_id, player_id: e.player_id || null, player: e.player, y: 0, r: 0 }; x[e.kind === "red" ? "r" : "y"] += e.n || 1; por.set(k, x);
  }
  const l = [...por.values()].sort((a, b) => cuando(M.get(a.match_id)).localeCompare(cuando(M.get(b.match_id))) || a.match_id.localeCompare(b.match_id)), van = new Map(), out = [];
  for (const { y, r, ...x } of l) {
    const doble = !!c.double_yellow && y >= 2, suma = doble ? 0 : y, fase = c.yellow_reset && (M.get(x.match_id).stage || "league") === "knockout" ? "k" : "r", k = (x.player_id || x.team_id + "|" + clave(x)) + "|" + fase, antes = van.get(k) || 0, total = antes + suma; van.set(k, total);
    if (c.red_games && (r > 0 || doble)) out.push({ ...x, origin: "red", games: c.red_games, total: 0 });
    if (c.yellow_every && c.yellow_games) { const n = Math.floor(total / c.yellow_every) - Math.floor(antes / c.yellow_every); if (n > 0) out.push({ ...x, origin: "yellow", games: n * c.yellow_games, total }); }
  }
  return out;
}
// Partidos que su equipo ya jugó sin él desde la falta (o desde el día que dijo la liga). dia: fecha local de un instante, "2026-12-20".
export function cumplidos(s, matches, played, dia) {
  const f = s.match_id && matches.find((m) => m.id === s.match_id);
  return matches.filter((m) => m.tournament_id === s.tournament_id && m.status === "played" && [m.home_id, m.away_id].includes(s.team_id)
    && (f ? m.id !== f.id && cuando(m) > cuando(f) : s.starts_on ? dia(cuando(m)) >= s.starts_on : cuando(m) > String(s.created_at))
    && !(s.player_id && played.some((p) => p.match_id === m.id && p.player_id === s.player_id))).length;
}
export const motivo = (x, ronda) => (x.origin === "red" ? "Tarjeta roja" : `Acumuló ${x.total} ${x.total === 1 ? "amarilla" : "amarillas"}`) + (ronda ? ", " + ronda : "");
