// Lo oficial de la liga para el equipo que ya está vinculado: sus partidos, sus suspendidos y, para quien lo administra, lo que debe. Solo lo suyo.
// Devuelve [{ tournament, league, team, matches, sanctions, charges, payments, balance }]. charges, payments y balance van en null si no administra el equipo.
export const real = ({ sb, ok }) => ({ async teamOfficial(c, t) { return ok(await sb.rpc("team_official", { c, t })) || []; } });

export const prueba = ({ db, ensure, approved, isAdmin, pubSettings, publica }, SU) => ({
  async teamOfficial(c, t) {
    const d = db(); ensure(approved(d, c, t)); const ad = isAdmin(d, c, t), n2 = (x) => Math.round(x * 100) / 100, nom = (id) => (d.ttems.find((x) => x.id === id) || {}).name || "";
    return d.ttems.filter((x) => { const l = x.link_id && d.lteams.find((y) => y.id === x.link_id); return l && l.status === "approved" && l.club_id === c && l.team_id === t; }).map((x) => {
      const T = d.tourn.find((y) => y.id === x.tournament_id); if (!T || T.status === "draft") return null; const mio = (y) => y.team_id === x.id && y.status === "active";
      const ch = ad ? d.chg.filter(mio) : [], pg = ad ? d.mov.filter((y) => mio(y) && y.kind === "payment") : [];
      return { tournament: { id: T.id, name: T.name, season: T.season, status: T.status, conf: publica(T.conf, T.fee, T.fee_note), rules: T.rules || null, open: !(T.conf || {}).private && !!pubSettings(d, T.league_id).enabled, created_at: T.created_at },
        league: { id: T.league_id, name: d.leagues.find((y) => y.id === T.league_id).name }, team: { id: x.id, name: x.name, status: x.status },
        matches: d.lmatches.filter((m) => m.tournament_id === T.id && [m.home_id, m.away_id].includes(x.id)).map((m) => { const h = m.home_id === x.id; return { id: m.id, round: m.round, starts_at: m.starts_at, venue: m.venue, status: m.status, stage: m.stage || "league", home: h, rival: nom(h ? m.away_id : m.home_id), gf: h ? m.home_goals : m.away_goals, gc: h ? m.away_goals : m.home_goals, pf: (h ? m.home_pens : m.away_pens) ?? null, pc: (h ? m.away_pens : m.home_pens) ?? null }; }).sort((a, b) => String(a.starts_at || "9999").localeCompare(String(b.starts_at || "9999"))),
        sanctions: d.sanc.filter((s) => s.team_id === x.id && (SU.vigente(d, s) || (s.kind === "puntos" && s.status === "active"))).map((s) => ({ player: s.player || null, kind: s.kind, origin: s.origin || null, left: SU.debe(d, s), until: s.ends_on || null, points: s.points || null })),
        charges: ad ? ch.map((y) => ({ concept: y.concept, amount: +y.amount, due_on: y.due_on || null, created_at: y.created_at })) : null, payments: ad ? pg.map((y) => ({ concept: y.concept, amount: +y.amount, paid_on: y.paid_on })) : null,
        balance: ad ? n2(ch.reduce((a, y) => a + +y.amount, 0) - pg.reduce((a, y) => a + +y.amount, 0)) : null };
    }).filter(Boolean).sort((a, b) => (a.tournament.status === "finished") - (b.tournament.status === "finished") || String(b.tournament.created_at).localeCompare(String(a.tournament.created_at)));
  },
});
