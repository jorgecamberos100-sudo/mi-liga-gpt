// Liguilla: a qué fase entra cada partido de un torneo de liga, qué se puede guardar y cuántos partidos lleva cada jugador. Dos motores con la misma interfaz.
import { fase, pierna, penales, yaSigue, delCruce, junta } from "../league/liguilla.js";

export const real = ({ sb, ok }) => ({
  async tournamentGames(l, tid) { return ok(await sb.rpc("tournament_games", { l, tid })) || []; },   // [{ team_id, player_id, name, n }] en la fase regular
});

const entre = (v, a, b) => v == null || (Number.isInteger(v) && v >= a && v <= b), num = (v) => (v == null || v === "" ? null : +v);
// Lo que comparte la muestra con la base (ko_shape, y la parte de liguilla de record_result y clear_result).
export const piezas = ({ ensure }) => ({
  forma(d, t, m, extra = []) {
    const f = fase(m.round); if (f == null) return null; const slot = f ? num(m.ko_slot) : null, leg = f ? num(m.ko_leg) || pierna(m) : null, hs = num(m.home_seed), as = num(m.away_seed);
    ensure(entre(slot, 1, 32) && entre(leg, 1, 2) && entre(hs, 1, 64) && entre(as, 1, 64), "Datos no válidos");
    ensure(slot == null || ![...d.lmatches, ...extra].some((x) => x.tournament_id === t.id && x.id !== m.id && x.stage === "knockout" && fase(x.round) === f && x.ko_slot === slot && (x.ko_leg || 0) === (leg || 0) && x.status !== "canceled"), "lm_ko_slot");
    return { stage: "knockout", group_label: null, ko_round: f || null, ko_slot: slot, ko_leg: leg, home_seed: hs, away_seed: as };
  },
  // Devuelve los penales que se guardan, o avisa qué falta.
  revisa(d, t, m, hg, ag, hp, ap) {
    const todos = d.lmatches.filter((x) => x.tournament_id === t.id), p = penales(m, todos, hg, ag, t.conf || {}); if (p === "no") hp = ap = null;
    ensure((p !== "si" && hp == null && ap == null) || (entre(hp, 0, 99) && entre(ap, 0, 99) && hp != null && ap != null && hp !== ap), "El global quedó empatado");
    if (m.status === "played" && fase(m.round) && yaSigue(m, todos)) {
      const n = { ...m, home_goals: hg, away_goals: ag, home_pens: hp, away_pens: ap }, otra = todos.map((x) => (x.id === m.id ? n : x)), g = junta(delCruce(m, todos), t.conf).gana;
      ensure(!g || junta(delCruce(n, otra), t.conf).gana === g, "La siguiente ronda ya está armada: bórrala para corregir este resultado");
    }
    return [hp, ap];
  },
  sigue: (d, m) => yaSigue(m, d.lmatches),
});
export const prueba = ({ db, ensure, isLeagueAdmin }) => ({
  async tournamentGames(l, tid) {
    const d = db(); ensure(isLeagueAdmin(d, l, "results") || isLeagueAdmin(d, l, "tournaments")); const ms = new Set(d.lmatches.filter((m) => m.tournament_id === tid && m.stage !== "knockout").map((m) => m.id));
    return d.lregs.filter((r) => r.league_id === l && r.tournament_id === tid && r.status === "active").map((r) => ({ team_id: r.team_id, player_id: r.player_id, name: (d.lplayers.find((p) => p.id === r.player_id) || {}).name || "", n: d.mplay.filter((x) => x.player_id === r.player_id && ms.has(x.match_id)).length })).sort((a, b) => a.name.localeCompare(b.name, "es"));
  },
});
