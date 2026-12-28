// Sancionados: suspensión por tarjetas, descuento por partido jugado y la lista pública. Dos motores con la misma interfaz.
import { disparos, cumplidos, motivo } from "../league/tarjetas.js";
import { normName } from "../league/personas.js";

export const real = ({ sb, ok }) => ({
  async sanctionsServed(l) { return ok(await sb.rpc("sanctions_served", { l })) || {}; },   // { sanción: partidos cumplidos }
});

export function piezas({ uuid, log, tz, sirve = () => true }) {
  const SUSP = ["suspension", "expulsion"], hoy = () => new Date().toISOString();
  const dia = (d, l) => (v) => new Date(v).toLocaleDateString("en-CA", { timeZone: tz(d, l) }), van = (d, s) => cumplidos(s, d.lmatches.filter((m) => sirve(d, m)), d.mplay || [], dia(d, s.league_id));
  // Pone al día las suspensiones de un torneo. Se llama al guardar o borrar un resultado, la lista de quién jugó, una sanción o las reglas.
  function alDia(d, tid) {
    const t = d.tourn.find((x) => x.id === tid); if (!t || t.status === "finished") return;
    const c = t.conf || {}, l = t.league_id, D = disparos(t, d.lmatches, d.mevents), mias = d.sanc.filter((s) => s.tournament_id === tid), es = (s, x) => s.origin === x.origin && s.match_id === x.match_id && s.team_id === x.team_id && ((s.player_id && s.player_id === x.player_id) || normName(s.player) === normName(x.player));
    mias.filter((s) => s.origin).forEach((s) => {
      const sigue = D.some((x) => es(s, x));
      if (!sigue && s.status === "active") { Object.assign(s, { status: "revoked", auto_closed: true, updated_at: hoy() }); log(d, l, "sanction.status", { sanction: s.id, from: "active", to: "revoked", note: "Ya no tiene esas tarjetas" }); }
      else if (sigue && s.status === "revoked" && s.auto_closed) Object.assign(s, { status: "active", auto_closed: false, updated_at: hoy() });
    });
    D.filter((x) => !mias.some((s) => es(s, x))).forEach((x) => {
      const m = d.lmatches.find((y) => y.id === x.match_id), s = { id: uuid(), league_id: l, tournament_id: tid, team_id: x.team_id, player_id: x.player_id, player: x.player, kind: "suspension", reason: motivo(x, m.round), matches: Math.min(99, x.games), points: null, amount: null, starts_on: null, ends_on: null, evidence: null, origin: x.origin, match_id: x.match_id, auto_closed: false, status: "active", created_by: d.session, created_at: hoy(), updated_at: hoy() };
      if (van(d, s) >= s.matches) return;   // ya la habría cumplido: no se llena la lista de historia vieja
      d.sanc.push(s); log(d, l, "sanction.auto", { sanction: s.id, player: s.player, reason: s.reason });
    });
    if (!c.manual_serve) d.sanc.filter((s) => s.tournament_id === tid && s.matches && SUSP.includes(s.kind)).forEach((s) => {
      const ya = van(d, s) >= s.matches;
      if (s.status === "active" && ya) { Object.assign(s, { status: "served", auto_closed: true, updated_at: hoy() }); log(d, l, "sanction.status", { sanction: s.id, from: "active", to: "served", note: "Cumplió sus partidos" }); }
      else if (s.status === "served" && s.auto_closed && !ya) Object.assign(s, { status: "active", auto_closed: false, updated_at: hoy() });
    });
  }
  const debe = (d, s) => (s.matches == null ? null : ((d.tourn.find((x) => x.id === s.tournament_id) || {}).conf || {}).manual_serve ? s.matches : Math.max(0, s.matches - van(d, s)));
  const vigente = (d, s) => s.status === "active" && SUSP.includes(s.kind) && (!s.ends_on || s.ends_on >= dia(d, s.league_id)(Date.now()));
  // Lo público: nombre, equipo y lo que falta. Nunca el motivo, la evidencia ni notas.
  const publicos = (d, t, nombre) => ((t.conf || {}).hide_sanctions || !nombre ? [] : d.sanc.filter((s) => s.tournament_id === t.id && vigente(d, s)).map((s) => ({ player: s.player ? nombre(s.player) : null, team_id: s.team_id, left: debe(d, s), until: s.ends_on || null, out: s.kind === "expulsion" }))
    .sort((a, b) => ((d.ttems.find((x) => x.id === a.team_id) || {}).name || "").localeCompare((d.ttems.find((x) => x.id === b.team_id) || {}).name || "", "es") || String(a.player || "").localeCompare(String(b.player || ""), "es")));
  return { alDia, van, debe, vigente, publicos };
}
export const prueba = ({ db, ensure, isLeagueAdmin }, SU) => ({
  async sanctionsServed(l) { const d = db(); ensure(isLeagueAdmin(d, l, "sanctions")); return Object.fromEntries(d.sanc.filter((s) => s.league_id === l && s.matches && ["suspension", "expulsion"].includes(s.kind)).map((s) => [s.id, SU.van(d, s)])); },
});
