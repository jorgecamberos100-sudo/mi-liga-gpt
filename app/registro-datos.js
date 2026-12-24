// Registro único, historial, identidad y credencial en la cancha: lo que se le pide a la base. Dos motores con la misma interfaz, como en cloud.js:
//   real(...)  -> funciones SQL de supabase/schema.sql («Registro único e historial de cada jugador»)
//   prueba(...) -> las mismas reglas en este navegador, para la versión de muestra
import { normName, docKey, docHint, parecidos, dudas, dudosa, pareja, SERIAS } from "./league/personas.js";
import { puede } from "./league/puede.js";
import { proximo } from "./funciones/semaforo.js";
import { ponFolios, prefijoGuardado } from "./funciones/credencial.js";

export const PERMISO_CANCHA = "gate";
const REPETIDO = "Registro repetido: se unió con el otro";
export const TABLAS = { lteams: "league_teams", tourn: "tournaments", ttems: "tournament_teams", lmatches: "league_matches", lplayers: "league_players", lregs: "player_registrations", mevents: "match_events", mplay: "match_players", sanc: "sanctions", disp: "disputes", chg: "league_charges", mov: "league_movements", pmer: "player_merges", rlk: "roster_links", tprof: "player_training_profiles", tplans: "player_training_plans", ldocs: "league_docs", treq: "team_requests", rchk: "result_checks" };

export function real({ sb, ok }) {
  const rpc = async (f, a) => ok(await sb.rpc(f, a));
  return {
    playerCandidates: (l, p) => rpc("player_candidates", { l, p }),
    playerDoubts: (l) => rpc("player_doubts", { l }),
    playersDistinct: (l, x, y) => rpc("players_distinct", { l, x, y }),
    mergePlayers: (l, keep, gone) => rpc("merge_players", { l, keep, gone }),
    undoMerge: (l, mid) => rpc("undo_merge", { l, mid }),
    recentMerges: (l) => rpc("recent_merges", { l }),
    teamPlayers: (l, tt) => rpc("team_players", { l, ttid: tt }),
    setIdentityCheck: (l, pid, kind) => rpc("set_identity_check", { l, pid, kind: kind || null }),
    matchRoster: (l, mid) => rpc("match_roster", { l, mid }),
    setMatchPlayers: (l, mid, team, ids) => rpc("set_match_players", { l, mid, ttid: team, ids }),
    unlinkedRecords: (l) => rpc("unlinked_records", { l }),
    linkRecords: (l, eids, sids, pid) => rpc("link_records", { l, eids, sids, pid: pid || null }),
    playerHistory: (l, pid) => rpc("player_history", { l, pid }),
    myHistory: (c, t) => rpc("my_history", { c, t }),
    checkCard: (t) => rpc("check_card", { p_token: t }),
    renewCard: (l, rid) => rpc("renew_card", { l, rid }),
    exportLeague: (l) => rpc("export_league", { l }),
  };
}

const azar = () => { const b = new Uint8Array(10); crypto.getRandomValues(b); return [...b].map((x) => x.toString(16).padStart(2, "0")).join(""); };
export const nuevoCodigo = azar;
const hoy = () => new Date().toISOString();

// Piezas que también usan las funciones que ya existían en la muestra (alta, edición, resultados, sanciones y borrado de datos).
export function piezas({ ensure, uuid, regRules }) {
  const L = (d, l) => d.lplayers.filter((x) => x.league_id === l), pdis = (d) => d.pdis || (d.pdis = []);
  const quien = (d, l, p) => ({ norm: normName(p.name), birth_date: p.birth_date || null, doc: regRules(d, l).doc === "off" ? null : docKey(p.doc_id) });
  const distintos = (d, x, y) => { const k = pareja(x, y); if (x !== y && !pdis(d).includes(k)) d.pdis.push(k); };
  const vivo = (d, l, id) => { const p = d.lplayers.find((x) => x.id === id && x.league_id === l && x.status !== "merged" && !String(x.norm).startsWith("eliminado-")); ensure(p, "Jugador no encontrado"); return p; };
  // Encuentra o crea al jugador del padrón (upsert_player). oficina: con duda se detiene hasta que digan quién es; de fuera: se crea aparte y decide la liga.
  const alta = (d, l, p, st, oficina, tt) => {
    const r = regRules(d, l), nm = String(p.name || "").trim().slice(0, 80), bd = p.birth_date || null, q = quien(d, l, p), dn = q.doc, same = oficina ? p.same || null : null;
    ensure(nm.length >= 2, "Escribe el nombre del jugador"); ensure(r.doc !== "required" || dn, "Esta liga pide documento de identidad"); ensure(bd, "Indica la fecha de nacimiento");
    ensure(bd > "1900-01-01" && bd <= hoy().slice(0, 10), "Datos no válidos");
    const m = parecidos(L(d, l), q), seguro = (m.find((x) => x.level === "sure") || {}).player_id || null; let id = seguro;
    if (same && same !== "new") { ensure(!seguro || seguro === same, "Ese documento ya es de otro jugador"); id = same; }
    else if (same === "new") ensure(!dn || !L(d, l).some((x) => x.doc_norm === dn), "Ese documento ya es de otro jugador");
    if (!id && !same) {
      if (oficina) ensure(!m.some((x) => ["doc", "exact", "twin"].includes(x.level)), "Posible duplicado: di si es la misma persona");
      else {
        const iguales = m.filter((x) => ["exact", "twin"].includes(x.level)), eq = (i) => d.ttems.find((x) => x.id === i) || {};
        if (iguales.length === 1 && iguales[0].level === "exact" && d.lregs.some((x) => x.player_id === iguales[0].player_id && (x.team_id === tt || (eq(x.team_id).link_id && eq(x.team_id).link_id === eq(tt).link_id)))) id = iguales[0].player_id;
      }
    }
    const doc = docHint(p.doc_id);
    if (id) {
      const x = vivo(d, l, id); ensure(!same || !dn || !x.doc_norm || x.doc_norm === dn, "El documento no coincide con el que tiene ese jugador");
      if (oficina) { x.doc_id = x.doc_id || doc; x.doc_norm = x.doc_norm || dn; x.birth_date = x.birth_date || bd; } return x;
    }
    const taken = !!dn && L(d, l).some((x) => x.doc_norm === dn);
    ponFolios(d, l); const x = { id: uuid(), league_id: l, folio: 1 + Math.max(0, ...L(d, l).map((y) => y.folio || 0)), name: nm, norm: q.norm, birth_date: bd, doc_id: doc, doc_norm: taken ? null : dn, doc_dup: taken, doc_try: taken ? dn : null, photo_path: null, status: st, created_at: hoy(), updated_at: hoy() };
    d.lplayers.push(x); if (same === "new") parecidos(L(d, l), q, x.id).forEach((y) => distintos(d, x.id, y.player_id)); return x;
  };
  const conDuda = (d, l, p) => dudosa(L(d, l), pdis(d), p);
  // Si queda igual a otro registro del que nadie ha dicho que es distinto, no se guarda.
  const choca = (d, l, n) => parecidos(L(d, l).filter((x) => x.id !== n.id), { norm: n.norm, birth_date: n.birth_date, doc: n.doc_norm }, n.id).some((m) => ["exact", "twin"].includes(m.level) && !pdis(d).includes(pareja(n.id, m.player_id)));
  // De quién es un gol, una tarjeta o una sanción: el elegido de la lista o, si solo se escribió, el único de ese equipo con ese nombre completo.
  const deQuien = (d, team, pid, nm) => {
    if (pid) { ensure(d.lregs.some((r) => r.team_id === team && r.player_id === pid && r.status !== "rejected"), "Ese jugador no es de ese equipo"); return pid; }
    const n = normName(nm), ids = n ? [...new Set(d.lregs.filter((r) => r.team_id === team && ["active", "removed"].includes(r.status)).map((r) => r.player_id))].filter((i) => (d.lplayers.find((p) => p.id === i) || {}).norm === n) : []; return ids.length === 1 ? ids[0] : null;
  };
  const nombre = (d, pid, nm) => String((pid && (d.lplayers.find((x) => x.id === pid) || {}).name) || nm || "").trim().slice(0, 60);
  // Lo revisado deja de valer si cambian los datos con los que se comparó.
  const revisada = (antes, n) => { if (antes.id_checked_at && (antes.norm !== n.norm || antes.birth_date !== n.birth_date || antes.photo_path !== n.photo_path || (antes.doc_norm && antes.doc_norm !== n.doc_norm))) Object.assign(n, { id_kind: null, id_checked_at: null, id_checked_by: null }); return n; };
  const olvidar = (d, pid) => {
    d.pmer = (d.pmer || []).filter((m) => m.keep_id !== pid && m.gone_id !== pid);
    d.lplayers.filter((x) => x.merged_into === pid).forEach((x) => Object.assign(x, { name: "Jugador eliminado", norm: "eliminado-" + x.id, birth_date: null, doc_id: null, doc_norm: null, doc_try: null, photo_path: null, photo_new: null }));
    Object.assign(d.lplayers.find((x) => x.id === pid), { doc_dup: false, doc_try: null, id_kind: null, id_checked_at: null, id_checked_by: null });
  };
  return { alta, conDuda, choca, deQuien, nombre, revisada, olvidar, vivo, distintos, quien };
}

export function prueba(H) {
  const { db, save, ensure, isLeagueAdmin, log, uuid, approved, demoRate } = H, P = piezas(H);
  const eq = (d, i) => d.ttems.find((x) => x.id === i) || {}, to = (d, i) => d.tourn.find((x) => x.id === i) || {}, correo = (d, u) => (d.users.find((x) => x.id === u) || {}).email || null;
  const reg = (d, l) => ensure(isLeagueAdmin(d, l, "registration")), jugados = (d) => new Map(d.lmatches.filter((m) => m.status === "played").map((m) => [m.id, m]));
  const suspension = (d, l, pid) => {
    const h = hoy().slice(0, 10), s = d.sanc.filter((x) => x.league_id === l && x.player_id === pid && x.status === "active" && ["suspension", "expulsion"].includes(x.kind) && (!x.ends_on || x.ends_on >= h) && (!x.starts_on || x.starts_on <= h)).sort((a, b) => (b.kind === "expulsion") - (a.kind === "expulsion"))[0];
    return s ? { id: s.id, kind: s.kind, matches: s.matches, ends_on: s.ends_on, done: H.van(d, s) } : null;
  };
  // Cómo está un jugador hoy. m: el partido que se revisa; sin él, el próximo de su equipo. En liguilla cuenta también el mínimo de partidos.
  const estado = (d, r, m = proximo(d, r.team_id)) => {
    const l = r.league_id, p = d.lplayers.find((x) => x.id === r.player_id), T = eq(d, r.team_id), tn = to(d, r.tournament_id), s = suspension(d, l, p.id), min = (tn.conf || {}).min_games, reg = new Set(d.lmatches.filter((x) => x.tournament_id === tn.id && x.stage !== "knockout").map((x) => x.id)), J = (d.mplay || []).filter((x) => reg.has(x.match_id));
    return puede({ reg: r.status, equipo: T.status, torneo: tn.status, foto: !!p.photo_path, susp: s,
      porUnir: d.sanc.some((x) => x.league_id === l && !x.player_id && x.status === "active" && ["suspension", "expulsion"].includes(x.kind) && (!x.ends_on || x.ends_on >= hoy().slice(0, 10)) && normName(x.player) === p.norm && (!x.team_id || x.team_id === r.team_id)),
      liguilla: min && m && m.stage === "knockout" && (tn.format || "league") === "league" ? { min, n: J.filter((x) => x.player_id === p.id).length, marcado: J.some((x) => x.team_id === r.team_id) } : null });
  };
  if (H.alEstado) H.alEstado(estado);
  const historia = (d, l, pid, todo) => {
    const pl = d.lplayers.find((x) => x.id === pid && x.league_id === l); ensure(pl, "Jugador no encontrado"); d.mplay = d.mplay || [];
    const J = jugados(d), ev = d.mevents.filter((e) => e.player_id === pid && J.has(e.match_id)), pj = new Map([...d.mplay.filter((x) => x.player_id === pid && J.has(x.match_id)), ...ev].map((x) => [x.match_id, x.team_id]));
    const regs = d.lregs.filter((r) => r.player_id === pid && r.status !== "rejected" && r.note !== REPETIDO), suma = (t, k) => ev.filter((e) => e.team_id === t && e.kind === k).reduce((a, e) => a + (e.n || 1), 0);
    const rows = [...new Set([...regs.map((r) => r.team_id), ...pj.values()])].map((t) => {
      const T = eq(d, t), tn = to(d, T.tournament_id), rs = regs.filter((r) => r.team_id === t).sort((a, b) => a.created_at.localeCompare(b.created_at)), ult = rs[rs.length - 1], st = !rs.length ? "acta" : rs.some((r) => r.status === "active") ? "active" : rs.some((r) => r.status === "pending") ? "pending" : "removed", hasta = st === "removed" ? ult.decided_at : null, desde = rs.length ? rs[0].created_at : null;
      const sin = !rs.length ? 0 : [...J.values()].filter((m) => !m.absent_id && [m.home_id, m.away_id].includes(t) && (!m.starts_at || (m.starts_at >= new Date(new Date(desde) - 864e5).toISOString() && (!hasta || m.starts_at <= hasta))) && !d.mplay.some((w) => w.match_id === m.id && w.team_id === t) && !pj.has(m.id)).length;
      return { tournament_id: tn.id, tournament: tn.name, season: tn.season, category: tn.category, team_id: t, team: T.name, number: (rs.slice().reverse().find((r) => r.number != null) || {}).number ?? null, status: st, from: desde, to: hasta, note: todo && st === "removed" ? ult.note : null, open: tn.status !== "finished", pj: [...pj].filter(([, x]) => x === t).length, sin_lista: sin, goals: suma(t, "goal"), own: suma(t, "own_goal"), yellow: suma(t, "yellow"), red: suma(t, "red"), _o: [tn.created_at || "", desde || ""] };
    }).sort((a, b) => b._o[0].localeCompare(a._o[0]) || b._o[1].localeCompare(a._o[1])).map(({ _o, ...x }) => x);
    const matches = [...pj].map(([id, t]) => { const m = J.get(id), casa = m.home_id === t, mios = ev.filter((e) => e.match_id === id), s = (k) => mios.filter((e) => e.kind === k).reduce((a, e) => a + (e.n || 1), 0);
      return { id, at: m.starts_at, round: m.round, tournament_id: m.tournament_id, team_id: t, team: eq(d, t).name, rival: eq(d, casa ? m.away_id : m.home_id).name, home: casa, gf: casa ? m.home_goals : m.away_goals, gc: casa ? m.away_goals : m.home_goals, goals: s("goal"), yellow: s("yellow"), red: s("red"), events: todo ? mios.map((e) => e.id) : null }; }).sort((a, b) => String(b.at || "").localeCompare(String(a.at || "")));
    const sanctions = d.sanc.filter((s) => s.league_id === l && s.player_id === pid && (todo || s.status !== "revoked")).slice().reverse().map((s) => ({ id: s.id, kind: s.kind, reason: s.reason, status: s.status, matches: s.matches, points: s.points, starts_on: s.starts_on, ends_on: s.ends_on, at: s.created_at, team: eq(d, s.team_id).name || null }));
    return { player: { id: pl.id, name: pl.name, photo_path: todo ? pl.photo_path : null, status: pl.status, since: [pl, ...d.lplayers.filter((x) => x.merged_into === pid)].map((x) => x.created_at).sort()[0], checked_at: pl.id_checked_at || null, checked_kind: todo ? pl.id_kind || null : null, checked_by: todo ? correo(d, pl.id_checked_by) : null },
      susp: suspension(d, l, pid), rows, matches, sanctions, merges: todo ? (d.pmer || []).filter((m) => m.keep_id === pid && !m.undone_at).slice().reverse().map((m) => ({ id: m.id, name: (d.lplayers.find((x) => x.id === m.gone_id) || {}).name, at: m.at, by: correo(d, m.merged_by) })) : null };
  };
  return {
    async playerCandidates(l, p) {
      const d = db(); reg(d, l);
      return parecidos(d.lplayers.filter((x) => x.league_id === l), P.quien(d, l, p)).map((m) => { const x = d.lplayers.find((y) => y.id === m.player_id); return { id: x.id, name: x.name, birth_date: x.birth_date, photo_path: x.photo_path, status: x.status, level: m.level, teams: [...new Set(d.lregs.filter((r) => r.player_id === x.id && ["active", "removed"].includes(r.status)).slice().reverse().map((r) => [eq(d, r.team_id).name, to(d, r.tournament_id).season].filter(Boolean).join(" · ")))].slice(0, 3) }; });
    },
    async playerDoubts(l) { const d = db(); reg(d, l); return dudas(d.lplayers.filter((x) => x.league_id === l), d.pdis || []); },
    async playersDistinct(l, x, y) { const d = db(); reg(d, l); P.vivo(d, l, x); P.vivo(d, l, y); P.distintos(d, x, y); log(d, l, "player.distinct", { player: x, other: y }); save(d); },
    async mergePlayers(l, keep, gone) {
      const d = db(); reg(d, l); ensure(keep !== gone, "Datos no válidos"); const k = P.vivo(d, l, keep), g = P.vivo(d, l, gone), abierto = (r) => ["pending", "active"].includes(r.status); d.mplay = d.mplay || [];
      ensure(!d.mplay.some((x) => x.player_id === keep && d.mplay.some((y) => y.player_id === gone && y.match_id === x.match_id)), "Los dos jugaron el mismo partido: no pueden ser la misma persona");
      const F = ["birth_date", "doc_id", "doc_norm", "photo_path", "photo_src", "photo_new", "status", "id_kind", "id_checked_at", "id_checked_by"], foto = (p) => Object.fromEntries(F.map((f) => [f, p[f] ?? null])), closed = [];
      const pares = d.lregs.filter((r) => r.player_id === gone && abierto(r)).map((r) => [r, d.lregs.find((o) => o.player_id === keep && o.tournament_id === r.tournament_id && abierto(o))]).filter(([, o]) => o);
      pares.forEach(([r, o]) => ensure(o.team_id === r.team_id, "Ese jugador ya está inscrito en " + eq(d, o.team_id).name));
      pares.forEach(([r, o]) => { const x = o.status === "pending" && r.status === "active" ? o : r; closed.push({ id: x.id, status: x.status, note: x.note }); Object.assign(x, { status: "removed", note: REPETIDO }); });
      const ids = (a) => a.filter((x) => x.player_id === gone), mv = { closed, regs: ids(d.lregs).map((x) => x.id), events: ids(d.mevents).map((x) => x.id), played: ids(d.mplay).map((x) => x.match_id), sanctions: ids(d.sanc).map((x) => x.id), children: d.lplayers.filter((x) => x.merged_into === gone).map((x) => x.id),
        links: ids(d.rlk).filter((x) => !d.rlk.some((y) => y.player_id === keep && y.club_id === x.club_id && y.team_id === x.team_id)).map((x) => ({ c: x.club_id, t: x.team_id, m: x.member_player })), training: ids(d.tprof).length > 0 && !d.tprof.some((x) => x.player_id === keep), before: foto(k), gone: foto(g) };
      [d.lregs, d.mevents, d.mplay, d.sanc].forEach((t) => ids(t).forEach((x) => { x.player_id = keep; })); ids(d.rlk).filter((x) => mv.links.some((y) => y.c === x.club_id && y.t === x.team_id)).forEach((x) => { x.player_id = keep; }); if (mv.training) [d.tprof, d.tplans].forEach((t) => ids(t).forEach((x) => { x.player_id = keep; }));
      d.lplayers.filter((x) => x.merged_into === gone).forEach((x) => { x.merged_into = keep; }); (d.pdis || []).filter((x) => x.split("|").includes(gone)).forEach((x) => P.distintos(d, keep, x.split("|").find((y) => y !== gone)));
      const lleva = !k.doc_norm && g.doc_norm; Object.assign(k, { birth_date: k.birth_date || g.birth_date, doc_id: lleva ? g.doc_id : k.doc_id ?? null, doc_norm: k.doc_norm || g.doc_norm || null, photo_src: !k.photo_path && g.photo_path ? g.photo_src : k.photo_src, photo_path: k.photo_path || g.photo_path || null, photo_new: k.photo_new || g.photo_new || null, status: [k.status, g.status].includes("active") ? "active" : k.status, updated_at: hoy() });
      Object.assign(g, { status: "merged", merged_into: keep, doc_norm: lleva ? null : g.doc_norm, updated_at: hoy() }); mv.after = foto(k);
      const m = { id: uuid(), league_id: l, keep_id: keep, gone_id: gone, moved: mv, merged_by: d.session, at: hoy(), undone_at: null }; (d.pmer = d.pmer || []).push(m); log(d, l, "player.merge", { player: keep, other: gone, merge: m.id }); save(d); return m.id;
    },
    async undoMerge(l, mid) {
      const d = db(); reg(d, l); const m = (d.pmer || []).find((x) => x.id === mid && x.league_id === l && !x.undone_at); ensure(m, "Esa unión ya se deshizo"); const k = d.lplayers.find((x) => x.id === m.keep_id), g = d.lplayers.find((x) => x.id === m.gone_id), v = m.moved;
      ensure(g.merged_into === k.id && k.status !== "merged", "Primero deshaz la unión más nueva de ese jugador");
      const vuelve = (t, si) => t.filter((x) => x.player_id === k.id && si(x)).forEach((x) => { x.player_id = g.id; });
      vuelve(d.lregs, (x) => v.regs.includes(x.id)); vuelve(d.mevents, (x) => v.events.includes(x.id)); vuelve(d.mplay || [], (x) => v.played.includes(x.match_id)); vuelve(d.sanc, (x) => v.sanctions.includes(x.id)); vuelve(d.rlk, (x) => v.links.some((y) => y.c === x.club_id && y.t === x.team_id && y.m === x.member_player)); if (v.training) { vuelve(d.tprof, () => true); vuelve(d.tplans, () => true); }
      v.closed.forEach((c) => { const r = d.lregs.find((x) => x.id === c.id); if (r && r.status === "removed" && r.note === REPETIDO) Object.assign(r, { status: c.status, note: c.note, number: d.lregs.some((x) => x !== r && x.team_id === r.team_id && x.number === r.number && x.status === "active") ? null : r.number }); });
      d.lplayers.filter((x) => v.children.includes(x.id) && x.merged_into === k.id).forEach((x) => { x.merged_into = g.id; });
      const activo = (p, si) => (d.lregs.some((r) => r.player_id === p.id && r.status === "active") ? "active" : si);
      for (const f of Object.keys(v.before)) if (f !== "status" && (k[f] ?? null) === v.after[f]) k[f] = v.before[f]; k.status = activo(k, v.before.status); Object.assign(g, { merged_into: null, doc_norm: v.gone.doc_norm, status: activo(g, v.gone.status) });
      Object.assign(m, { undone_at: hoy(), undone_by: d.session }); log(d, l, "player.unmerge", { player: k.id, other: g.id, merge: mid }); save(d);
    },
    async recentMerges(l) { const d = db(), n = (i) => (d.lplayers.find((x) => x.id === i) || {}).name; reg(d, l); return (d.pmer || []).filter((m) => m.league_id === l && !m.undone_at).slice(-20).reverse().map((m) => ({ id: m.id, keep_id: m.keep_id, keep: n(m.keep_id), gone: n(m.gone_id), at: m.at })); },
    async teamPlayers(l, tt) {
      const d = db(); ensure(isLeagueAdmin(d, l, "sanctions") || isLeagueAdmin(d, l, "registration")); const por = new Map();
      d.lregs.filter((r) => r.league_id === l && r.team_id === tt && ["active", "removed"].includes(r.status)).forEach((r) => { const y = por.get(r.player_id); if (!y || r.status === "active" || y.status !== "active") por.set(r.player_id, r); });
      return [...por.values()].map((r) => ({ player_id: r.player_id, name: (d.lplayers.find((x) => x.id === r.player_id) || {}).name, number: r.number, gone: r.status !== "active" })).sort((a, b) => a.gone - b.gone || (a.number ?? 999) - (b.number ?? 999) || a.name.localeCompare(b.name, "es"));
    },
    async setIdentityCheck(l, pid, kind) { const d = db(); reg(d, l); const p = P.vivo(d, l, pid); ensure(!kind || p.photo_path, "Primero pon su foto"); Object.assign(p, { id_kind: kind || null, id_checked_at: kind ? hoy() : null, id_checked_by: kind ? d.session : null }); log(d, l, kind ? "player.id_check" : "player.id_clear", { player: pid, kind: kind || null }); save(d); },
    async matchRoster(l, mid) {
      const d = db(); ensure(isLeagueAdmin(d, l, "results")); const m = d.lmatches.find((x) => x.id === mid && x.league_id === l); ensure(m, "Partido no encontrado"); d.mplay = d.mplay || [];
      const pasado = (t) => { const z = d.lmatches.filter((x) => x.tournament_id === m.tournament_id && x.id !== mid && x.status === "played" && [x.home_id, x.away_id].includes(t) && d.mplay.some((w) => w.match_id === x.id && w.team_id === t)).sort((a, b) => String(b.starts_at || "").localeCompare(String(a.starts_at || "")))[0]; return z && z.id; };
      return [m.home_id, m.away_id].flatMap((t) => { const ant = pasado(t), por = new Map(); d.lregs.filter((r) => r.team_id === t && ["active", "removed"].includes(r.status)).forEach((r) => { const y = por.get(r.player_id); if (!y || r.status === "active" || y.status !== "active") por.set(r.player_id, r); });
        return [...por.values()].map((r) => ({ team_id: t, player_id: r.player_id, name: (d.lplayers.find((x) => x.id === r.player_id) || {}).name, number: r.number, gone: r.status !== "active", susp: suspension(d, l, r.player_id), played: d.mplay.some((x) => x.match_id === mid && x.player_id === r.player_id), last: !!ant && d.mplay.some((x) => x.match_id === ant && x.player_id === r.player_id) }))
          .filter((x) => !x.gone || x.played || d.mevents.some((e) => e.match_id === mid && e.player_id === x.player_id)).sort((a, b) => (a.number ?? 999) - (b.number ?? 999) || a.name.localeCompare(b.name, "es")); });
    },
    async setMatchPlayers(l, mid, team, ids) {
      const d = db(); ensure(isLeagueAdmin(d, l, "results")); const m = d.lmatches.find((x) => x.id === mid && x.league_id === l); ensure(m, "Partido no encontrado"); ensure(m.status === "played", "Primero captura el resultado"); ensure(to(d, m.tournament_id).status !== "finished", "El torneo ya terminó"); ensure([m.home_id, m.away_id].includes(team) && ids.length <= 60, "Datos no válidos");
      ids = [...new Set(ids)]; ensure(ids.every((i) => d.lregs.some((r) => r.team_id === team && r.player_id === i && ["active", "removed"].includes(r.status))), "Ese jugador no es de ese equipo"); d.mplay = (d.mplay || []).filter((x) => !(x.match_id === mid && x.team_id === team)).concat(ids.map((i) => ({ match_id: mid, player_id: i, team_id: team, league_id: l }))); log(d, l, "match.players", { match: mid, team, after: ids.length }); if (H.alDia) H.alDia(d, m.tournament_id); save(d); return ids.length;
    },
    async unlinkedRecords(l) {
      const d = db(); reg(d, l); const por = new Map(), M = new Map(d.lmatches.map((m) => [m.id, m]));
      const pone = (t, nm, at, f) => { const k = t + "|" + normName(nm), x = por.get(k) || { team_id: t, team: eq(d, t).name || null, tournament: to(d, eq(d, t).tournament_id).name || null, season: to(d, eq(d, t).tournament_id).season || null, name: nm, n: 0, last: null, goals: null, yellow: null, red: null, sanctions: 0, events: [], sids: [] }; x.n++; if (at && (!x.last || at > x.last)) x.last = at; f(x); por.set(k, x); };
      d.mevents.filter((e) => e.league_id === l && !e.player_id).forEach((e) => pone(e.team_id, e.player, (M.get(e.match_id) || {}).starts_at, (x) => { if (["goal", "yellow", "red"].includes(e.kind)) { const c = { goal: "goals", yellow: "yellow", red: "red" }[e.kind]; x[c] = (x[c] || 0) + (e.n || 1); } x.events.push(e.id); }));
      d.sanc.filter((s) => s.league_id === l && !s.player_id && s.player).forEach((s) => pone(s.team_id, s.player, s.created_at, (x) => { x.sanctions++; x.sids.push(s.id); }));
      return [...por.values()].sort((a, b) => String(b.last || "").localeCompare(String(a.last || "")) || a.name.localeCompare(b.name, "es")).slice(0, 200);
    },
    async linkRecords(l, eids, sids, pid) { const d = db(); reg(d, l); if (pid) P.vivo(d, l, pid); let n = 0; d.mevents.filter((e) => e.league_id === l && eids.includes(e.id)).forEach((e) => { e.player_id = pid || null; n++; }); d.sanc.filter((s) => s.league_id === l && sids.includes(s.id)).forEach((s) => { s.player_id = pid || null; n++; }); log(d, l, "player.link", { player: pid || null, events: eids.length, sanctions: sids.length }); save(d); return n; },
    async playerHistory(l, pid) { const d = db(); reg(d, l); return historia(d, l, (d.lplayers.find((x) => x.id === pid) || {}).merged_into || pid, true); },
    async myHistory(c, t) { const d = db(), m = approved(d, c, t); return m && m.player_id ? d.rlk.filter((x) => x.club_id === c && x.team_id === t && x.member_player === m.player_id).map((x) => { const lg = d.leagues.find((y) => y.id === x.league_id); return { league_id: lg.id, league: lg.name, history: historia(d, lg.id, x.player_id, false) }; }) : []; },
    async checkCard(token) {
      const d = db(); if (!d.session) return { error: "login" }; if (!demoRate(d, "gate:" + d.session, 200, 600)) return { error: "rate" };
      const r = d.lregs.find((x) => x.token && x.token === String(token || "").toLowerCase().replace(/[^a-z0-9]/g, "")); if (!r) return { error: d.ladmins.some((a) => a.user_id === d.session && a.status === "active" && (a.role === "owner" || a.perms.some((x) => ["*", "gate", "registration"].includes(x)))) ? "invalid" : "perm" };
      const l = r.league_id; if (!isLeagueAdmin(d, l, "gate") && !isLeagueAdmin(d, l, "registration")) return { error: "perm" };
      if (ponFolios(d, l)) save(d); const p = d.lplayers.find((x) => x.id === r.player_id), T = eq(d, r.team_id), tn = to(d, r.tournament_id);
      return { league_id: l, league: d.leagues.find((x) => x.id === l).name, name: p.name, photo_path: p.photo_path, number: r.number, team: T.name, tournament: tn.name, season: tn.season, ...estado(d, r), checked: !!p.id_checked_at, folio: p.folio, card_v: r.card_v || 1, prefix: prefijoGuardado(d, l) };
    },
    async renewCard(l, rid) { const d = db(); reg(d, l); const r = d.lregs.find((x) => x.id === rid && x.league_id === l && x.status === "active"); ensure(r, "Registro no encontrado"); r.token = azar(); r.card_v = (r.card_v || 1) + 1; log(d, l, "card.renew", { registration: rid }); save(d); },
    async exportLeague(l) {
      const d = db(); ensure(d.ladmins.some((a) => a.league_id === l && a.user_id === d.session && a.role === "owner" && a.status === "active")); const lg = d.leagues.find((x) => x.id === l), tables = { player_distinct: (d.pdis || []).map((x) => ({ a: x.split("|")[0], b: x.split("|")[1], league_id: l })) };
      for (const [k, t] of Object.entries(TABLAS)) tables[t] = (d[k] || []).filter((x) => x.league_id === l); lg.settings = { ...(lg.settings || {}), backup_at: hoy() }; log(d, l, "backup.export", { players: tables.league_players.length, matches: tables.league_matches.length }); save(d); return { formato: "mi-liga/1", at: hoy(), league: lg, tables };
    },
  };
}
export { SERIAS };
