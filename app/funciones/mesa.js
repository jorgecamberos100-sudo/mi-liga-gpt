// Mesa del día de partido (supabase/schema.sql, «11. Mesa»): el encargado escanea cada credencial y la asistencia queda sola.
// Rojo (no puede jugar) nunca queda presente. Los presentes salen ya marcados en «¿Quién jugó?» al capturar el resultado.
import { prefijoGuardado, ponFolios } from "./credencial.js";

// El código que va dentro del QR: el enlace …#/v/<código>, o el código solo si se escribió a mano.
export const deCodigo = (t) => { const s = String(t || "").trim(), m = /#\/v\/([A-Za-z0-9]{6,60})/.exec(s); return (m ? m[1] : s).toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 60); };

export const real = ({ sb, ok }) => ({
  async gateMatches(l) { return ok(await sb.rpc("gate_matches", { l })) || []; },
  async gateCheckin(l, mid, token) { return ok(await sb.rpc("gate_checkin", { l, mid, p_token: deCodigo(token) })); },
  async matchCheckins(l, mid) { return ok(await sb.rpc("match_checkins_list", { l, mid })) || []; },
  async gateUndo(l, mid, pid) { ok(await sb.rpc("gate_undo", { l, mid, pid })); },
  async gateRoster(l, mid) { return ok(await sb.rpc("gate_roster", { l, mid })); },
  async gateIne(l, mid, rid, confirm) { return ok(await sb.rpc("gate_ine", { l, mid, rid, confirm: !!confirm })); },
  async gateGuest(l, mid, tid, name) { return ok(await sb.rpc("gate_guest", { l, mid, tid, p_name: name })); },
  async gateGuestUndo(l, gid) { ok(await sb.rpc("gate_guest_undo", { l, gid })); },
});
// La fecha límite es el «Último día para dar de alta» de las reglas del torneo. Hasta ese día (o si no hay) se juega con INE.
export const ineOk = (cierre, hoy) => !cierre || hoy <= cierre;
const DURO = ["baja", "suspendido", "retirado", "terminado", "minimo"];

export const prueba = ({ db, save, ensure, isLeagueAdmin, log, demoRate, estado, hoyDe = () => new Date().toISOString().slice(0, 10) }) => {
  const H = 36 * 3600e3, puede = (d, l) => isLeagueAdmin(d, l, "gate") || isLeagueAdmin(d, l, "results");
  return {
    async gateMatches(l) {
      const d = db(); ensure(puede(d, l), "Sin permiso"); const ya = Date.now(), T = (i) => d.ttems.find((x) => x.id === i) || {}, vivo = (m) => m.league_id === l && (d.tourn.find((x) => x.id === m.tournament_id) || {}).status !== "finished";
      const uno = (soon) => (m) => ({ id: m.id, starts_at: m.starts_at || null, venue: m.venue || null, round: m.round || null, status: m.status, tournament: (d.tourn.find((x) => x.id === m.tournament_id) || {}).name, ...(soon ? { soon: true } : {}),
        home_id: m.home_id, home: T(m.home_id).name, away_id: m.away_id, away: T(m.away_id).name, checked: (d.mcheck || []).filter((c) => c.match_id === m.id).length });
      const hoy = d.lmatches.filter((m) => vivo(m) && m.starts_at && Math.abs(new Date(m.starts_at) - ya) <= H).sort((a, b) => a.starts_at.localeCompare(b.starts_at)).map(uno(false));
      if (hoy.length) return hoy;   // si no hay hoy, los próximos por jugar
      return d.lmatches.filter((m) => vivo(m) && m.status === "scheduled" && (!m.starts_at || new Date(m.starts_at) > ya)).sort((a, b) => (a.starts_at || "9").localeCompare(b.starts_at || "9")).slice(0, 6).map(uno(true));
    },
    async gateCheckin(l, mid, token) {
      const d = db(); ensure(isLeagueAdmin(d, l, "gate"), "Sin permiso"); if (!demoRate(d, "gate:" + d.session, 200, 600)) return { error: "rate" };
      const m = d.lmatches.find((x) => x.id === mid && x.league_id === l); ensure(m, "Partido no encontrado");
      const tk = deCodigo(token), r = tk && d.lregs.find((x) => x.token === tk && x.league_id === l); if (!r) return { error: "invalid" };
      if (ponFolios(d, l)) save(d); const p = d.lplayers.find((x) => x.id === r.player_id), T = d.ttems.find((x) => x.id === r.team_id) || {};
      const v = { name: p.name, photo_path: p.photo_path, number: r.number ?? null, team: T.name, team_id: r.team_id, player_id: p.id, checked: !!p.id_checked_at, folio: p.folio, card_v: r.card_v || 1, prefix: prefijoGuardado(d, l), league: (d.leagues.find((x) => x.id === l) || {}).name };
      let rr = r;   // su folio es de por vida: si trae la credencial de otro torneo, se busca su registro en este partido
      if (![m.home_id, m.away_id].includes(r.team_id)) { rr = d.lregs.filter((x) => x.player_id === p.id && x.league_id === l && ["active", "pending"].includes(x.status) && [m.home_id, m.away_id].includes(x.team_id)).sort((a, b) => (b.status === "active") - (a.status === "active") || String(b.created_at).localeCompare(String(a.created_at)))[0];
        if (!rr) return { ...v, can: "no", why: ["otro_partido"], present: false }; Object.assign(v, { number: rr.number ?? null, team: (d.ttems.find((x) => x.id === rr.team_id) || {}).name, team_id: rr.team_id, card_v: rr.card_v || 1, otra_credencial: true }); }
      const e = { ...v, ...estado(d, rr, m) }; if (!["yes", "check"].includes(e.can)) return { ...e, present: false };
      d.mcheck = d.mcheck || []; const ya = d.mcheck.find((c) => c.match_id === mid && c.player_id === p.id);
      if (ya) Object.assign(ya, { can: e.can, at: new Date().toISOString(), by: d.session }); else { d.mcheck.push({ match_id: mid, player_id: p.id, team_id: rr.team_id, league_id: l, card_v: rr.card_v || 1, can: e.can, by: d.session, at: new Date().toISOString() }); log(d, l, "match.checkin", { match: mid, player: p.id, team: rr.team_id }); }
      save(d); return { ...e, present: true, again: !!ya, count: d.mcheck.filter((c) => c.match_id === mid && c.team_id === rr.team_id).length };
    },
    async matchCheckins(l, mid) { const d = db(); ensure(puede(d, l), "Sin permiso"); return (d.mcheck || []).filter((c) => c.match_id === mid && c.league_id === l).sort((a, b) => a.at.localeCompare(b.at)).map((c) => ({ player_id: c.player_id, team_id: c.team_id, name: (d.lplayers.find((x) => x.id === c.player_id) || {}).name, can: c.can, at: c.at })); },
    async gateRoster(l, mid) {
      const d = db(); ensure(isLeagueAdmin(d, l, "gate"), "Sin permiso"); const m = d.lmatches.find((x) => x.id === mid && x.league_id === l); ensure(m, "Partido no encontrado");
      const cierre = ((d.tourn.find((x) => x.id === m.tournament_id) || {}).conf || {}).reg_close || null, ya = (pid) => (d.mcheck || []).some((c) => c.match_id === mid && c.player_id === pid);
      return { deadline: cierre, ine: ineOk(cierre, hoyDe(d, l)), guests: (d.mguest || []).filter((g) => g.match_id === mid).map(({ id, team_id, name, at }) => ({ id, team_id, name, at })),
        teams: [m.home_id, m.away_id].map((tid) => ({ team_id: tid, team: (d.ttems.find((x) => x.id === tid) || {}).name, players: d.lregs.filter((r) => r.team_id === tid && ["active", "pending"].includes(r.status)).map((r) => { const p = d.lplayers.find((x) => x.id === r.player_id) || {}; return { id: r.id, player_id: p.id, name: p.name, number: r.number ?? null, role: r.role || "player", status: r.status, present: ya(p.id) }; })
          .sort((a, b) => (a.number ?? 999) - (b.number ?? 999) || String(a.name).localeCompare(String(b.name))) })) };
    },
    async gateIne(l, mid, rid, confirm) {
      const d = db(); ensure(isLeagueAdmin(d, l, "gate"), "Sin permiso"); if (!demoRate(d, "gate:" + d.session, 200, 600)) return { error: "rate" };
      const m = d.lmatches.find((x) => x.id === mid && x.league_id === l); ensure(m, "Partido no encontrado"); const tn = d.tourn.find((x) => x.id === m.tournament_id) || {}, cierre = (tn.conf || {}).reg_close || null;
      const r = d.lregs.find((x) => x.id === rid && x.league_id === l && ["active", "pending"].includes(x.status) && [m.home_id, m.away_id].includes(x.team_id)); ensure(r, "Jugador no encontrado");
      if (ponFolios(d, l)) save(d); const p = d.lplayers.find((x) => x.id === r.player_id), st = estado(d, r, m);
      const v = { name: p.name, photo_path: p.photo_path, number: r.number ?? null, role: r.role || "player", team: (d.ttems.find((x) => x.id === r.team_id) || {}).name, team_id: r.team_id, player_id: p.id, folio: p.folio, prefix: prefijoGuardado(d, l), league: (d.leagues.find((x) => x.id === l) || {}).name, deadline: cierre, sin_credencial: true, susp: st.susp };
      const duro = (st.why || []).filter((w) => DURO.includes(w)); if (duro.length) return { ...v, can: "no", why: duro, present: false };
      if (!ineOk(cierre, hoyDe(d, l))) return { ...v, can: "no", why: ["sin_credencial"], present: false };
      const e = { ...v, can: "ine", why: r.status === "pending" ? ["ine", "pendiente_ine"] : ["ine"] }; if (!confirm) return { ...e, present: false };
      d.mcheck = d.mcheck || []; const ya = d.mcheck.find((c) => c.match_id === mid && c.player_id === p.id);
      if (ya) Object.assign(ya, { can: "ine", at: new Date().toISOString(), by: d.session }); else { d.mcheck.push({ match_id: mid, player_id: p.id, team_id: r.team_id, league_id: l, card_v: null, can: "ine", by: d.session, at: new Date().toISOString() }); log(d, l, "match.checkin", { match: mid, player: p.id, team: r.team_id, ine: true }); }
      save(d); return { ...e, present: true, again: !!ya, count: d.mcheck.filter((c) => c.match_id === mid && c.team_id === r.team_id).length };
    },
    async gateGuest(l, mid, tid, name) {
      const d = db(); ensure(isLeagueAdmin(d, l, "gate"), "Sin permiso"); const m = d.lmatches.find((x) => x.id === mid && x.league_id === l); ensure(m, "Partido no encontrado"); ensure([m.home_id, m.away_id].includes(tid), "Ese equipo no juega este partido");
      const cierre = ((d.tourn.find((x) => x.id === m.tournament_id) || {}).conf || {}).reg_close || null; if (!ineOk(cierre, hoyDe(d, l))) return { can: "no", why: ["sin_credencial"], deadline: cierre };
      const n = String(name || "").replace(/\s+/g, " ").trim().slice(0, 80); ensure(n.length >= 2, "Escribe su nombre");
      const g = { id: crypto.randomUUID(), match_id: mid, team_id: tid, league_id: l, name: n, at: new Date().toISOString() }; (d.mguest = d.mguest || []).push(g); log(d, l, "match.guest", { match: mid, team: tid }); save(d); return { can: "ine", id: g.id, name: n };
    },
    async gateGuestUndo(l, gid) { const d = db(); ensure(isLeagueAdmin(d, l, "gate"), "Sin permiso"); d.mguest = (d.mguest || []).filter((g) => !(g.id === gid && g.league_id === l)); save(d); },
    async gateUndo(l, mid, pid) { const d = db(); ensure(isLeagueAdmin(d, l, "gate"), "Sin permiso"); const n = (d.mcheck || []).length; d.mcheck = (d.mcheck || []).filter((c) => !(c.match_id === mid && c.player_id === pid && c.league_id === l)); if (d.mcheck.length !== n) { log(d, l, "match.checkin_undo", { match: mid, player: pid }); save(d); } },
  };
};
