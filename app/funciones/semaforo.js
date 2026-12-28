// Semáforo antes del partido: cada jugador en puede, no puede o revisar, con su motivo. El equipo ve solo a los suyos; la liga, a los dos.
// Lo que decide es la misma regla de la credencial (app/league/puede.js; en la base, player_status).
export const real = ({ sb, ok }) => ({
  async teamReady(c, t) { return ok(await sb.rpc("team_ready", { c, t })) || []; },        // [{ tournament_id, match_id, players: [{ name, number, can, why, susp, games, min }] }] del próximo partido
  async matchReady(l, mid) { return ok(await sb.rpc("match_ready", { l, mid })) || []; },   // [{ team_id, players }] de los dos equipos
});

const vivo = (m) => m.status === "scheduled" && (!m.starts_at || new Date(m.starts_at).getTime() > Date.now() - 4 * 36e5);
export const proximo = (d, tt) => d.lmatches.filter((m) => [m.home_id, m.away_id].includes(tt) && vivo(m)).sort((a, b) => String(a.starts_at || "9999").localeCompare(String(b.starts_at || "9999")))[0] || null;
export const prueba = ({ db, ensure, isAdmin, isLeagueAdmin, estado }) => {
  const lista = (d, tt, m) => d.lregs.filter((r) => r.team_id === tt && ["active", "pending"].includes(r.status)).map((r) => ({ name: (d.lplayers.find((p) => p.id === r.player_id) || {}).name || "", number: r.number ?? null, ...estado(d, r, m) }))
    .sort((a, b) => (a.number ?? 999) - (b.number ?? 999) || a.name.localeCompare(b.name, "es"));
  return {
    async teamReady(c, t) {
      const d = db(); ensure(isAdmin(d, c, t));
      return d.ttems.filter((x) => { const l = x.link_id && d.lteams.find((y) => y.id === x.link_id); return l && l.status === "approved" && l.club_id === c && l.team_id === t; }).map((x) => {
        const T = d.tourn.find((y) => y.id === x.tournament_id), m = proximo(d, x.id); return T && !["draft", "finished"].includes(T.status) && m ? { tournament_id: T.id, match_id: m.id, players: lista(d, x.id, m) } : null;
      }).filter(Boolean);
    },
    async matchReady(l, mid) {
      const d = db(); ensure(["gate", "registration", "results"].some((p) => isLeagueAdmin(d, l, p))); const m = d.lmatches.find((x) => x.id === mid && x.league_id === l); ensure(m, "Partido no encontrado");
      return [m.home_id, m.away_id].map((t) => ({ team_id: t, players: lista(d, t, m) }));
    },
  };
};
