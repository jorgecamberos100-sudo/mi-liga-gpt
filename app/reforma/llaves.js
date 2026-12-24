// La liguilla en la página: cada cruce con su global, quién pasó y el campeón. Junta los partidos del torneo (nombres de equipo como clave).
import { esc } from "../util.js";
import { cruces, fases, campeon, fase, pierna, NOMBRE } from "../league/liguilla.js";

const LARGO = { 1: "Dieciseisavos de final", 2: "Octavos de final", 3: "Cuartos de final" };
const nombre = (f) => LARGO[f] || NOMBRE[f];
const aBase = (p) => ({ p, id: p.id, tournament_id: 0, stage: p.ko || p.ronda != null || p.llave != null ? "knockout" : "league", round: p.jornada, home_id: p.local, away_id: p.visita, home_goals: p.gl, away_goals: p.gv, home_pens: p.pl ?? null, away_pens: p.pv ?? null, status: p.estado, starts_at: p.fecha || p.pub, ko_slot: p.llave, ko_leg: p.pierna, home_seed: p.sl, away_seed: p.sv });
// Pone al torneo sus llaves, el global de la ida en cada vuelta pendiente y en qué fase va.
export function cuenta(T, conf = {}) {
  const ms = T.partidos.map(aBase), cs = cruces(ms, conf); T.fases = fases(ms, conf); T.campeon = campeon(ms, conf);
  cs.filter((c) => c.jugados && !c.completo && c.fase).forEach((c) => c.ps.filter((m) => m.status !== "played").forEach((m) => { m.p.global = m.home_id === c.a ? `${c.ga} - ${c.gb}` : `${c.gb} - ${c.ga}`; }));
  const u = T.fases.filter((f) => f.fase !== 5).pop(); if (!u) return;
  const pend = u.cruces.flatMap((c) => c.ps).filter((m) => m.status !== "played" && pierna(m)).map(pierna), va = pend.includes(1) ? 1 : pend.length ? 2 : 0;
  if (T.campeon) T.fase = "Campeón: " + T.campeon; else if (fase(T.fase) !== u.fase || (va && pierna({ round: T.fase }) !== va)) T.fase = nombre(u.fase) + (va ? (va === 1 ? ", ida" : ", vuelta") : "");
}
const pd = (m, a) => (m.home_id === a ? `${m.home_goals}-${m.away_goals}` : `${m.away_goals}-${m.home_goals}`);
function centro(c, cuando) {
  if (!c.jugados) return `<b>vs</b>${cuando ? `<small>${esc(cuando)}</small>` : ""}`;
  if (!c.completo) return `<b>${c.ga} - ${c.gb}</b><small>${pierna(c.ps.find((m) => m.status === "played")) === 1 ? "Global de ida" : "Global parcial"}</small>`;
  const pen = c.pens ? `, ${c.pens[0]}-${c.pens[1]} pen.` : "", cierre = !c.gana ? "Falta definir quién pasa" : c.por === "tabla" ? "Pasa por su lugar en la tabla" : "";
  return `<b>${c.ga} - ${c.gb}</b><small>${c.dos ? `Global (${c.ps.map((m) => (pierna(m) === 1 ? "ida " : "vuelta ") + pd(m, c.a)).join(", ")}${pen})` : "Final" + pen}</small>${cierre ? `<small>${cierre}</small>` : ""}`;
}
// escudo(nombre) y liga(nombre, dentro) vienen de la página. solo: nada más la fase en curso.
export function html(T, { escudo, fecha, solo = false }) {
  const fs = (T.fases || []).slice().reverse(); if (!fs.length) return ""; const ver = solo ? fs.slice(0, 1) : fs;
  const eq = (c, t, s, v) => `<span class="ll-e${v ? " v" : ""}${c.gana ? (c.gana === t ? " gn" : " fu") : ""}">${v ? "" : escudo(t)}<b>${esc(t)}${s ? `<small>${s}.º de la tabla</small>` : ""}</b>${v ? escudo(t) : ""}</span>`;
  const ul = (f) => `<ul class="lls">${f.cruces.map((c) => { const m = c.ps.find((x) => x.status !== "played"); return `<li class="ll">${eq(c, c.a, c.sa)}<span class="ll-c">${centro(c, m && m.p && m.p.fecha ? fecha(m.p.fecha) : "")}</span>${eq(c, c.b, c.sb, true)}</li>`; }).join("")}</ul>`;
  const ch = T.campeon ? `<div class="cmp">${escudo(T.campeon)}<p><small>Campeón</small><b>${esc(T.campeon)}</b></p></div>` : "";
  return ch + (ver.length === 1 ? ul(ver[0]) : `<div class="fs-k">${ver.map((f) => `<div><h3>${esc(nombre(f.fase))}</h3>${ul(f)}</div>`).join("")}</div>`);
}
