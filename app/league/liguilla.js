// Liguilla de un torneo de liga: fases, ida y vuelta, global, quién pasa y la ronda que sigue. Funciones puras (se prueban sin navegador).
// La fase sale de lo que dice la jornada del partido («Cuartos, ida», «Final»). Las mismas reglas viven en la base: ko_phase, ko_leg_of, ko_decide y ko_tie_winner.
import { bracketOrder, isPow2 } from "./bracket.js";

export const NOMBRE = { 1: "Dieciseisavos", 2: "Octavos", 3: "Cuartos", 4: "Semifinal", 5: "Tercer lugar", 6: "Final", 0: "Consolación" };
const CORTO = { 1: "16avos", 2: "Octavos", 3: "Cuartos", 4: "Semifinal", 5: "Tercer lugar", 6: "Final" }, CODIGO = { 16: 1, 8: 2, 4: 3, 2: 4, 1: 6 };   // por número de cruces
export const jornadaDe = (fase, pierna) => CORTO[fase] + (pierna ? (pierna === 1 ? ", ida" : ", vuelta") : "");

// 1 a 6, 0 si es de liguilla pero no de una fase con llaves (consolación), o null si es jornada normal.
export function fase(ronda) {
  const r = String(ronda || "").toLowerCase();
  return /consolaci/.test(r) ? 0 : /dieciseisavos|16avos/.test(r) ? 1 : /octavos|8vos/.test(r) ? 2 : /cuartos|4tos/.test(r) ? 3 : /semi/.test(r) ? 4 : /tercer|3er|bronce/.test(r) ? 5 : /final/.test(r) ? 6 : /liguilla/.test(r) ? 0 : null;
}
export const pierna = (m) => m.ko_leg || (/\bida\b/i.test(m.round || "") ? 1 : /vuelta/i.test(m.round || "") ? 2 : null);
const vale = (m) => m.status !== "canceled", de = (m) => fase(m.round), jug = (m) => m.status === "played";
const mismos = (a, b) => (a.home_id === b.home_id && a.away_id === b.away_id) || (a.home_id === b.away_id && a.away_id === b.home_id);
const orden = (a, b) => (pierna(a) || 9) - (pierna(b) || 9) || String(a.starts_at || "9999").localeCompare(String(b.starts_at || "9999"));
// Los partidos del mismo cruce (ida y vuelta), en orden.
export const delCruce = (m, todos) => todos.filter((x) => vale(x) && (x.tournament_id === m.tournament_id) && de(x) === de(m) && mismos(x, m)).sort(orden);

// Junta los partidos de un cruce: global, penales y quién pasa. a es el local del último partido, para leerlo como sale en el rol.
export function junta(ps, conf = {}) {
  const u = ps[ps.length - 1], a = u.home_id, b = u.away_id, de_ = (m, t) => (m.home_id === t ? m.home_goals : m.away_goals), jugados = ps.filter(jug), con = (k) => ps.find((m) => m[k] != null);
  const sem = (t) => { const m = ps.find((x) => (x.home_id === t ? x.home_seed : x.away_seed) != null); return m ? (m.home_id === t ? m.home_seed : m.away_seed) : null; };
  const ga = jugados.reduce((s, m) => s + de_(m, a), 0), gb = jugados.reduce((s, m) => s + de_(m, b), 0), sa = sem(a), sb = sem(b), f = de(u);
  const completo = jugados.length === ps.length && !(ps.length === 1 && pierna(u) === 1), pm = ps.slice().reverse().find((m) => m.home_pens != null && m.home_pens !== m.away_pens), pens = pm ? (pm.home_id === a ? [pm.home_pens, pm.away_pens] : [pm.away_pens, pm.home_pens]) : null;
  let gana = null, por = null;
  if (completo) { if (ga !== gb) { gana = ga > gb ? a : b; por = "goles"; } else if (pens) { gana = pens[0] > pens[1] ? a : b; por = "penales"; } else if (conf.ko_tie === "seed" && sa && sb) { gana = sa < sb ? a : b; por = "tabla"; } }
  return { fase: f, slot: (con("ko_slot") || {}).ko_slot ?? null, a, b, sa, sb, ps, jugados: jugados.length, ga, gb, pens: por === "penales" ? pens : null, completo, gana, por, dos: ps.length > 1 || pierna(u) != null };
}
export function cruces(ms, conf = {}) {
  const out = [], ko = ms.filter((m) => vale(m) && m.stage === "knockout" && de(m) != null), vistos = new Set();
  for (const m of ko) { if (vistos.has(m)) continue; const ps = de(m) === 0 ? [m] : delCruce(m, ko); ps.forEach((x) => vistos.add(x)); out.push(junta(ps, conf)); }
  return out.sort((x, y) => x.fase - y.fase || (x.slot ?? 99) - (y.slot ?? 99) || orden(x.ps[0], y.ps[0]));
}
// Las fases en orden, cada una con sus cruces. La consolación va aparte.
export function fases(ms, conf = {}) { const c = cruces(ms, conf), o = []; [1, 2, 3, 4, 5, 6].forEach((f) => { const x = c.filter((y) => y.fase === f); if (x.length) o.push({ fase: f, nombre: NOMBRE[f], cruces: x }); }); return o; }
export const campeon = (ms, conf = {}) => { const f = cruces(ms, conf).filter((x) => x.fase === 6); return f.length === 1 ? f[0].gana : null; };

// ¿Qué pasa con los penales al guardar este marcador? "no": no van. "si": hacen falta. "opcional": quizá (no se sabe si falta la vuelta).
export function penales(m, todos, hg, ag, conf = {}) {
  if (fase(m.round) === 0) return hg === ag ? "opcional" : "no";
  const otros = delCruce(m, todos).filter((x) => x.id !== m.id), p = pierna(m);
  if (otros.some((x) => !jug(x)) || p === 1 || (!p && otros.some((x) => String(x.starts_at || "") > String(m.starts_at || "")))) return "no";
  const g = otros.reduce((s, x) => s + (x.home_id === m.home_id ? x.home_goals - x.away_goals : x.away_goals - x.home_goals), hg - ag); if (g) return "no";
  const c = junta([...otros, m].sort(orden), {}); if (conf.ko_tie === "seed" && c.sa && c.sb) return "no";
  return otros.length || p === 2 ? "si" : "opcional";
}
// ¿Alguno de los dos ya tiene partido en una ronda de más adelante?
export const yaSigue = (m, todos) => todos.some((x) => vale(x) && x.tournament_id === m.tournament_id && x.stage === "knockout" && fase(x.round) > fase(m.round) && fase(m.round) > 0 && [x.home_id, x.away_id].some((t) => t === m.home_id || t === m.away_id));

// Cruces de la primera ronda con los clasificados en orden (el 1 y el 2 solo se topan en la final). Cada uno: { slot, mejor, peor, sm, sp }.
export function arma(ids) {
  const n = ids.length; if (!isPow2(n) || n > 32) throw new Error("Para la liguilla se necesitan 2, 4, 8 o 16 equipos");
  const o = bracketOrder(n), out = [];
  for (let i = 0; i < n; i += 2) { const [x, y] = [o[i], o[i + 1]].sort((p, q) => p - q); out.push({ slot: i / 2 + 1, mejor: ids[x - 1], peor: ids[y - 1], sm: x, sp: y }); }
  return { fase: CODIGO[n / 2], cruces: out };
}
// La ronda que sigue, cuando ya se sabe quién pasó en todos los cruces de la última. null si todavía no toca.
export function sigue(ms, conf = {}) {
  const fs = fases(ms, conf).filter((f) => f.fase !== 5), u = fs[fs.length - 1]; if (!u || u.fase === 6) return null;
  const c = u.cruces, n = c.length; if (n < 2 || n % 2 || c.some((x) => !x.gana) || CODIGO[n / 2] == null) return null;
  const de2 = (id, x) => ({ id, s: id === x.a ? x.sa : x.sb }), g = c.map((x) => de2(x.gana, x)), haySem = g.every((x) => x.s), par = [];
  if (conf.ko_reseed && haySem) { const o = g.slice().sort((x, y) => x.s - y.s), b = bracketOrder(o.length); for (let i = 0; i < b.length; i += 2) par.push([o[b[i] - 1], o[b[i + 1] - 1]]); } else for (let i = 0; i < n; i += 2) par.push([g[i], g[i + 1]]);
  const cr = par.map(([x, y], i) => { const [p, q] = haySem && y.s < x.s ? [y, x] : [x, y]; return { slot: i + 1, mejor: p.id, peor: q.id, sm: p.s, sp: q.s }; });
  const f = CODIGO[n / 2], per = f === 6 ? c.map((x) => de2(x.gana === x.a ? x.b : x.a, x)) : null;
  return { fase: f, cruces: cr, tercero: per && { slot: 1, mejor: per[0].id, peor: per[1].id, sm: per[0].s, sp: per[1].s } };
}
// Los partidos por crear. A dos partidos: el mejor de la tabla cierra en casa (la vuelta).
export function partidos(cs, f, dos, ida = null, vuelta = null) {
  const m = (c, casa, leg, at) => { const loc = casa === "mejor"; return { stage: "knockout", round: jornadaDe(f, leg), ko_slot: c.slot, ko_leg: leg || null, home: loc ? c.mejor : c.peor, away: loc ? c.peor : c.mejor, home_seed: (loc ? c.sm : c.sp) || null, away_seed: (loc ? c.sp : c.sm) || null, starts_at: at || null }; };
  return cs.flatMap((c) => (dos ? [m(c, "peor", 1, ida), m(c, "mejor", 2, vuelta)] : [m(c, "mejor", 0, ida)]));
}
// Jugadores que no juntan los partidos mínimos. lista: [{ team_id, name, n }] con los partidos que llevan en la fase regular.
export const sinMinimo = (lista, min) => (min ? lista.filter((x) => x.n < min) : []);
