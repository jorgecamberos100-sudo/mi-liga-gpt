// Datos de la página de la liga. Junta dos fuentes en un solo modelo:
//   1) lo que la liga ya publicó (ligas/<liga>/liga.json): se muestra con la fecha en que se publicó
//   2) lo que los encargados capturan en su panel: en cuanto hay resultados capturados, mandan esos
import { LIGA } from "../config.js";
import { on, init, api } from "../cloud.js";
import { standings, scorers } from "../league/standings.js";
import { hasKO, hasGroups } from "../league/bracket.js";
import { norm } from "../util.js";
import { cuenta } from "./llaves.js";

const URLJ = LIGA.carpeta + "liga.json";
export const slug = (s) => norm(s).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export const SEMBRADO = "sr-"; // prefijo de los torneos que se cargaron desde el archivo

let liga = null;
export async function archivo() {
  if (!liga) { const r = await fetch(URLJ, { cache: "no-store" }); if (!r.ok) throw new Error("No se pudo cargar la liga"); liga = await r.json(); }
  return liga;
}

const base = (t) => ({
  id: t.id, nombre: t.nombre, temporada: t.temporada || "", formato: t.formato || "league", fase: t.fase || "", fuente: t.fuente || "",
  equipos: (t.equipos || []).map((e) => (typeof e === "string" ? { id: slug(e), nombre: e } : { id: slug(e.nombre), ...e })),
  partidos: (t.partidos || []).map((p, i) => ({ id: t.id + "-" + i, ...p, gl: p.gl ?? null, gv: p.gv ?? null, estado: p.gl != null ? "played" : p.estado || "scheduled" })),
  total: t.total || 0, tabla: t.tabla || null, goleo: t.goleo || [], goleoArchivo: true, sancionados: t.sancionados || [], raw: null,
});

// Lista corta para menús: torneos del archivo y los que la liga haya creado y publicado en su panel.
export async function torneos() {
  const L = await archivo(), out = L.torneos.map((t) => ({ id: t.id, nombre: t.nombre, fase: t.fase || "", api: SEMBRADO + t.id }));
  (await publicados(L.id)).slice().reverse().forEach((t) => { const o = out.find((x) => x.id === t.ref || x.api === t.id); if (o) { o.nombre = t.name; o.reglas = !!t.rules; } else out.push({ reglas: !!t.rules, id: t.id, nombre: t.name, fase: t.season || "", api: t.id }); });
  // en qué fase va cada uno, si ya se abrió
  out.forEach((o) => { if (vistas.has(o.id)) o.fase = vistas.get(o.id); });
  return out;
}
// Lo que la liga tiene publicado en su panel. Cada torneo del archivo se reconoce por su nombre corto (ref). Si la base no contesta, la página sigue con el archivo.
let pub = null, cuandoPub = 0;
function publica(l) {
  if (!pub || Date.now() - cuandoPub > 4000) { cuandoPub = Date.now(); pub = init().then(() => api.publicLeague(l)).catch(() => null); }
  return pub;
}
const publicados = async (l) => (on && ((await publica(l)) || {}).tournaments) || [];

export async function torneo(id) {
  const L = await archivo(), f = L.torneos.find((t) => t.id === id), T = f ? base(f) : base({ id, nombre: "" });
  if (!T.temporada) T.temporada = L.temporada || "";
  let d = null;
  if (on) { const v = (await publicados(L.id)).find((t) => t.ref === id || t.id === id); if (v) d = await api.publicTournament(L.id, v.id).catch(() => null); }
  if (!d || d.error) return f ? cerrar(T) : null;
  const nom = new Map(d.teams.map((x) => [x.id, x.name])), deArchivo = T.partidos, previo = (l, v, j) => deArchivo.find((p) => p.local === l && p.visita === v && (!j || p.jornada === j)) || {};
  const equipo = new Map(T.equipos.map((e) => [e.nombre, e]));
  T.nombre = d.tournament.name; T.formato = d.tournament.format || "league"; if (d.tournament.season) T.temporada = d.tournament.season; T.raw = d;
  T.reglas = !!d.tournament.rules || Object.keys(d.tournament.conf || {}).length > 0;
  T.equipos = d.teams.filter((x) => x.status !== "withdrawn").map((x) => equipo.get(x.name) || { id: slug(x.name), nombre: x.name });
  T.partidos = d.matches.map((m) => { const l = nom.get(m.home_id) || "", v = nom.get(m.away_id) || "", p = previo(l, v, m.round);
    return { id: m.id, local: l, visita: v, fecha: m.starts_at, sede: m.venue, jornada: m.round || (m.stage === "knockout" ? p.jornada || "Eliminatoria" : ""), llave: m.ko_slot, pierna: m.ko_leg, sl: m.home_seed, sv: m.away_seed, ko: m.stage === "knockout", estado: m.status, gl: m.status === "played" ? m.home_goals : null, gv: m.status === "played" ? m.away_goals : null, pl: m.home_pens, pv: m.away_pens, global: p.global || null, cuando: m.starts_at ? null : p.cuando || null, pub: p.pub || null }; }).concat(deArchivo.filter((p) => p.aparte));
  const regular = d.matches.filter((m) => m.stage !== "knockout"), capt = regular.some((m) => m.status === "played");
  if (capt && !hasGroups(d.tournament)) T.tabla = { completa: true, filas: standings(d.tournament, d.teams, regular, d.events, d.adjust || []).map((r) => ({ equipo: r.name, pj: r.pj, g: r.g, e: r.e, p: r.p, gf: r.gf, gc: r.gc, dg: r.dg, pts: r.pts })) };
  if (d.scorers && d.events.some((e) => e.kind === "goal")) { T.goleo = scorers(d.teams, d.matches, d.events).map((s) => ({ jugador: s.player, equipo: s.team, goles: s.goals })); T.goleoArchivo = false; }
  T.partidos.forEach((p) => { const a = (d.absent || {})[p.id]; if (a) p.ausente = nom.get(a) || ""; });
  if ((d.sanctioned || []).length) T.sancionados = d.sanctioned.map((s) => ({ jugador: s.player || "Todo el equipo", equipo: nom.get(s.team_id) || "", partidos: s.left, hasta: s.until, fuera: s.out }));
  return cerrar(T);
}

// Para ordenar: la fecha del partido o, si la liga no la publicó, la del aviso donde salió (esa no se muestra como fecha del partido).
export const cuando = (p) => { const f = p.fecha || p.pub; return f ? new Date(f).toISOString() : "9999"; };

const vistas = new Map();   // en qué fase va cada torneo ya abierto, para los menús
function cerrar(T) {
  T.partidos.sort((a, b) => cuando(a).localeCompare(cuando(b)));
  cuenta(T, ((T.raw || {}).tournament || {}).conf); if (T.fases.length) vistas.set(T.id, T.fase);
  T.eliminatoria = hasKO({ format: T.formato }) || T.partidos.some((p) => p.llave != null);
  return T;
}

// Teléfono, horarios y fotos que la liga pone desde su panel. Lo que no haya puesto no se enseña.
export async function pagina() {
  if (!on) return {};
  const p = await publica((await archivo()).id); if (!p || p.error) return {};
  return {
    ...(p.page || {}),
    // inscripciones
    signup: p.signup || null,
    // reglamento
    rulebook: p.rulebook || null, docs: p.docs || [], reglas: !!p.rulebook || (p.docs || []).length > 0 || (p.tournaments || []).some((t) => t.rules),
  };
}
export const jugado = (p) => p.estado === "played";
export const paso = (p) => !jugado(p) && (p.fecha || p.pub) && new Date(p.fecha || p.pub).getTime() < Date.now() - 2 * 3600e3;
