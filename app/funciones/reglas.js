// Reglas por torneo: guardar y leer. Dos motores con la misma interfaz, como en cloud.js.
import { limpia } from "../league/conf.js";

export const real = ({ sb, ok }) => ({
  async setTournamentRules(l, tid, c) { ok(await sb.rpc("set_tournament_rules", { l, tid, c })); },
});

export const prueba = ({ db, save, ensure, isLeagueAdmin, log, alDia }) => ({
  async setTournamentRules(l, tid, c) {
    const d = db(); ensure(isLeagueAdmin(d, l, "tournaments")); const t = d.tourn.find((x) => x.id === tid && x.league_id === l); ensure(t, "Torneo no encontrado"); ensure(t.status !== "finished", "El torneo ya terminó");
    const before = t.conf || {}; t.conf = limpia(c); t.updated_at = new Date().toISOString();
    log(d, l, "tournament.rules", { tournament: tid, before, after: t.conf });
    if (alDia) alDia(d, tid);
    save(d);
  },
});
