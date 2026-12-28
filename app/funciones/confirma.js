// Resultado confirmado por los dos equipos. Quien administra un equipo confirma el marcador que capturó la liga o abre una protesta, que cae en Sanciones.
// Nada de esto cambia el marcador ni detiene la tabla: eso lo decide la liga. Dos motores con la misma interfaz.
export const MOTIVOS = { marcador: "El marcador no es ese", goles: "Falta o sobra un gol o una tarjeta", jugador: "Jugó alguien que no debía", otro: "Otro motivo" };
export const real = ({ sb, ok }) => ({
  async teamChecks(c, t) { return ok(await sb.rpc("team_checks", { c, t })) || []; },   // [{ match_id, state: "ok" | "old" | null, open, protest: { id, status, reason, detail, resolution, at } | null }]
  async confirmResult(c, t, mid, h, a) { ok(await sb.rpc("confirm_result", { c, t, mid, h, a })); },
  async protestResult(c, t, mid, why, detail) { ok(await sb.rpc("protest_result", { c, t, mid, why, detail: detail || null })); },
  async withdrawProtest(c, t, id) { ok(await sb.rpc("withdraw_protest", { c, t, did: id })); },
  async resultChecks(l, tid) { return ok(await sb.rpc("result_checks_of", { l, tid })) || {}; },   // { partido: { ok: [equipos que lo confirmaron], protest: n } }
});

const ABIERTA = ["open", "in_review"], hoy = () => new Date().toISOString();
export const prueba = ({ db, save, ensure, isAdmin, isLeagueAdmin, log, uuid, lneed }) => {
  const mios = (d, c, t) => d.ttems.filter((x) => { const l = x.link_id && d.lteams.find((y) => y.id === x.link_id); return l && l.status === "approved" && l.club_id === c && l.team_id === t; });
  const lado = (d, c, t, mid) => { const m = d.lmatches.find((x) => x.id === mid), T = m && mios(d, c, t).find((x) => [m.home_id, m.away_id].includes(x.id)); ensure(isAdmin(d, c, t) && T); ensure(m.status === "played", "Ese partido todavía no tiene resultado"); const tn = d.tourn.find((x) => x.id === m.tournament_id); ensure(tn.status !== "finished", "El torneo ya terminó"); return { m, T, tn }; };
  const igual = (r, m) => r.home === m.home_goals && r.away === m.away_goals && (r.home_pens ?? null) === (m.home_pens ?? null) && (r.away_pens ?? null) === (m.away_pens ?? null);
  const suya = (d, m, T) => d.disp.filter((x) => x.by_team && x.match_id === m.id && x.team_id === T.id && x.status !== "withdrawn").slice(-1)[0] || null;
  const aTiempo = (m, tn) => { const n = (tn.conf || {}).protest_days; return !n || Date.now() < new Date(m.updated_at).getTime() + n * 864e5; };
  const cabe = (m, tn, p) => tn.status !== "finished" && aTiempo(m, tn) && !(p && (ABIERTA.includes(p.status) || String(p.resolved_at) >= String(m.updated_at)));
  return {
    async teamChecks(c, t) {
      const d = db(); ensure(isAdmin(d, c, t));
      return mios(d, c, t).flatMap((T) => d.lmatches.filter((m) => m.status === "played" && [m.home_id, m.away_id].includes(T.id)).map((m) => {
        const r = (d.rchk || []).find((x) => x.match_id === m.id && x.team_id === T.id), p = suya(d, m, T), tn = d.tourn.find((x) => x.id === m.tournament_id); if (!tn || tn.status === "draft") return null;
        return { match_id: m.id, state: r ? (igual(r, m) ? "ok" : "old") : null, open: tn.status !== "finished", can_protest: cabe(m, tn, p), protest: p ? { id: p.id, status: p.status, reason: p.reason, detail: p.detail, resolution: p.resolution, at: p.created_at } : null };
      }).filter(Boolean));
    },
    async confirmResult(c, t, mid, h, a) {
      const d = db(), { m, T } = lado(d, c, t, mid), p = suya(d, m, T); ensure(h === m.home_goals && a === m.away_goals, "La liga cambió el marcador"); ensure(!p || !ABIERTA.includes(p.status), "Primero retira tu protesta");
      d.rchk = (d.rchk || []).filter((x) => !(x.match_id === mid && x.team_id === T.id)).concat({ match_id: mid, team_id: T.id, league_id: m.league_id, home: h, away: a, home_pens: m.home_pens ?? null, away_pens: m.away_pens ?? null, created_by: d.session, created_at: hoy() }); log(d, m.league_id, "result.confirm", { match: mid, team: T.id }); save(d);
    },
    async protestResult(c, t, mid, why, detail) {
      const d = db(), { m, T, tn } = lado(d, c, t, mid), x = String(detail || "").trim().slice(0, 1000), p = suya(d, m, T), nom = (i) => (d.ttems.find((y) => y.id === i) || {}).name; await lneed(m.league_id, "sanctions");
      ensure(MOTIVOS[why], "Datos no válidos"); ensure(why !== "otro" || x.length >= 5, "Cuéntale a la liga qué pasó"); ensure(!p || !ABIERTA.includes(p.status), "Ya tienes una protesta abierta"); ensure(aTiempo(m, tn), "Ya pasó el plazo para protestar"); ensure(cabe(m, tn, p), "La liga ya resolvió tu protesta");
      const r = { id: uuid(), league_id: m.league_id, tournament_id: m.tournament_id, match_id: mid, sanction_id: null, team_id: T.id, kind: "protest", by_team: true, reason: why, subject: `${m.round ? m.round + ", " : ""}${nom(m.home_id)} ${m.home_goals} - ${m.away_goals} ${nom(m.away_id)}. ${MOTIVOS[why]}`.slice(0, 120), detail: x || null, status: "open", resolution: null, resolved_by: null, resolved_at: null, created_by: d.session, created_at: hoy(), updated_at: hoy() };
      d.disp.push(r); d.rchk = (d.rchk || []).filter((y) => !(y.match_id === mid && y.team_id === T.id)); log(d, m.league_id, "dispute.file", { dispute: r.id, kind: "protest", match: mid, team: T.id }); save(d);
    },
    async withdrawProtest(c, t, id) {
      const d = db(), p = d.disp.find((x) => x.id === id && x.by_team); ensure(isAdmin(d, c, t) && p && mios(d, c, t).some((x) => x.id === p.team_id)); ensure(ABIERTA.includes(p.status), "La liga ya resolvió tu protesta");
      const before = { status: p.status, resolution: p.resolution }; Object.assign(p, { status: "withdrawn", resolved_by: d.session, resolved_at: hoy(), updated_at: hoy() }); log(d, p.league_id, "dispute.resolve", { dispute: id, before, after: { status: "withdrawn", resolution: null } }); save(d);
    },
    async resultChecks(l, tid) {
      const d = db(); ensure(isLeagueAdmin(d, l)); const o = {}, de = (i) => (o[i] ||= { ok: [], protest: 0 });
      d.lmatches.filter((m) => m.league_id === l && m.tournament_id === tid && m.status === "played").forEach((m) => { (d.rchk || []).filter((r) => r.match_id === m.id && igual(r, m)).forEach((r) => de(m.id).ok.push(r.team_id)); const n = d.disp.filter((x) => x.match_id === m.id && ABIERTA.includes(x.status)).length; if (n) de(m.id).protest = n; }); return o;
    },
  };
};
