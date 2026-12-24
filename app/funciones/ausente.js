// Equipo que no se presenta. La liga lo marca en el resultado: gana el que sí llegó con el marcador de sus reglas (o el que ella escriba), nadie suma partidos ni goles, y se deshace borrando o corrigiendo el resultado.
export const real = ({ sb, ok }) => ({
  async recordNoShow(l, mid, team, hg, ag, note, hp = null, ap = null) { ok(await sb.rpc("record_noshow", { l, mid, absent: team, hg, ag, note: note || null, hp, ap })); },
  async teamAbsent(c, t) { return ok(await sb.rpc("team_absent", { c, t })) || {}; },   // { partido: true si faltó mi equipo, false si faltó el rival }
});

let quien = null;   // el equipo que falta en el resultado que se está guardando
export const piezas = { deEste: () => quien, sirve: (d, m) => !m.absent_id || !!((d.tourn.find((x) => x.id === m.tournament_id) || {}).conf || {}).noshow_serve };
export const publicos = (ms) => Object.fromEntries(ms.filter((m) => m.absent_id).map((m) => [m.id, m.absent_id]));
export const prueba = ({ db, save, ensure, isLeagueAdmin, isAdmin, log, graba }) => ({
  async recordNoShow(l, mid, team, hg, ag, note, hp = null, ap = null) {
    let d = db(); ensure(isLeagueAdmin(d, l, "results")); const m = d.lmatches.find((x) => x.id === mid && x.league_id === l); ensure(m, "Partido no encontrado"); ensure([m.home_id, m.away_id].includes(team), "Datos no válidos"); ensure(team === m.home_id ? ag > hg : hg > ag, "Gana el equipo que sí llegó");
    quien = team; try { await graba(l, mid, hg, ag, [], note, hp, ap); } finally { quien = null; }
    d = db(); d.mplay = (d.mplay || []).filter((x) => x.match_id !== mid); log(d, l, "result.noshow", { match: mid, team }); save(d);
  },
  async teamAbsent(c, t) {
    const d = db(); ensure(isAdmin(d, c, t) || d.members.some((m) => m.club_id === c && m.team_id === t && m.user_id === d.session && m.status === "approved")); const mios = new Set(d.ttems.filter((x) => { const l = x.link_id && d.lteams.find((y) => y.id === x.link_id); return l && l.status === "approved" && l.club_id === c && l.team_id === t; }).map((x) => x.id));
    return Object.fromEntries(d.lmatches.filter((m) => m.absent_id && (mios.has(m.home_id) || mios.has(m.away_id))).map((m) => [m.id, mios.has(m.absent_id)]));
  },
});
