// El historial de un jugador: todo lo que ha hecho en la liga, por temporada, torneo y equipo. El encargado ve el de todos; cada jugador, solo el suyo.
//   #/liga/<liga>/jugadores/<jugador>   lo abre quien registra jugadores
//   #/mi-historial/<club>/<equipo>      lo abre el propio jugador desde su equipo
// Un partido cuenta cuando está en la lista de quién jugó, o cuando metió gol o recibió tarjeta. Si de un partido no hay lista, se dice; no se inventa.
import { esc } from "../util.js";
import { api, friendly } from "../cloud.js";
import { card, chip, row, btn, empty, dshort, toast } from "../ui.js";
import * as sheet from "../sheet.js";
import { cara, foto, nacio, cuantos } from "./persona.js";
import { normName } from "./personas.js";

const TIPO = { amonestacion: "Amonestación", suspension: "Suspensión", multa: "Multa", puntos: "Descuento de puntos", expulsion: "Expulsión" }, ESTADO = { active: ["due", "Vigente"], served: ["ok", "Cumplida"], revoked: ["na", "Revocada"] };
const suma = (a, k) => a.reduce((t, x) => t + (x[k] || 0), 0);
// Lo que otras pantallas agregan junto al nombre: (historial, ctx) => { chip, acto }
export const MAS = [];
let H = null;   // { h, todo, temp, mas, ctx, url, extra }

export const suspendido = (s) => (!s ? "" : s.kind === "expulsion" ? "Expulsado de la liga" : [s.matches && `Suspendido ${cuantos(s.matches, "partido", "partidos")}. Su equipo ${s.done ? "ya jugó " + s.done : "no ha jugado"} desde entonces${s.done >= s.matches ? "; si ya la cumplió, la liga la cierra en Sanciones" : ""}`, s.ends_on && `Suspendido hasta el ${nacio(s.ends_on)}`].filter(Boolean).join(". ") || "Suspendido");
const tarjetas = (x) => (x.yellow ? `<i class="tjt am" role="img" aria-label="${cuantos(x.yellow, "amarilla", "amarillas")}">${x.yellow > 1 ? x.yellow : ""}</i>` : "") + (x.red ? `<i class="tjt ro" role="img" aria-label="${cuantos(x.red, "roja", "rojas")}">${x.red > 1 ? x.red : ""}</i>` : "");
const dato = (n, t, cls = "") => `<div class="${cls}"><b>${n}</b><span>${t}</span></div>`;
const FASE = { active: "", pending: "Por aprobar", acta: "Solo aparece en actas" };

function cuerpo() {
  const { h, todo, temp, mas } = H, p = h.player, temps = [...new Set(h.rows.map((r) => r.season || "Sin temporada"))], R = h.rows.filter((r) => !temp || (r.season || "Sin temporada") === temp), eqs = new Set(R.map((r) => r.team_id)), M = h.matches.filter((m) => eqs.has(m.team_id)), sin = suma(R, "sin_lista");
  const porT = (temp ? [temp] : temps).map((t) => [t, R.filter((r) => (r.season || "Sin temporada") === t)]);
  const totales = `<div class="hj-n">${dato(suma(R, "pj"), "Partidos", "gr")}${dato(suma(R, "goals"), "Goles", "gr")}${dato(suma(R, "yellow"), "Amarillas", "am")}${dato(suma(R, "red"), "Rojas", "ro")}${dato(new Set(R.map((r) => normName(r.team))).size, "Equipos")}${dato(temp ? R.length : temps.length, temp ? "Registros" : "Temporadas")}</div>${sin ? `<p class="hint hj-sin">${sin === 1 ? "De 1 partido de su equipo no hay" : `De ${sin} partidos de su equipo no hay`} lista de quién jugó, así que no se ${sin === 1 ? "cuenta" : "cuentan"} aquí.</p>` : ""}`;
  const filtro = temps.length > 1 ? `<div class="seg-tabs hj-t" role="tablist" aria-label="Temporada">${["", ...temps].map((t) => `<button type="button" data-hj="temp" data-v="${esc(t)}" role="tab" aria-selected="${t === temp}">${esc(t || "Todas")}</button>`).join("")}</div>` : "";
  const filas = porT.map(([t, rs]) => `<div class="hj-s"><h3>${esc(t)}</h3>${rs.map((r) => `<article class="hj-e${r.status === "removed" ? " baja" : ""}"><div><b>${esc(r.team)}${r.number != null ? ` <em>#${esc(r.number)}</em>` : ""}</b><small>${esc([r.tournament, r.category].filter(Boolean).join("\u00a0· "))}</small>${r.status === "removed" ? `<small>Salió del equipo el ${esc(dshort(r.to))}${r.note ? ": " + esc(r.note) : ""}</small>` : FASE[r.status] ? `<small>${FASE[r.status]}</small>` : ""}</div>
    <dl>${[["pj", "PJ", "Partidos jugados"], ["goals", "G", "Goles"], ["yellow", "A", "Amarillas"], ["red", "R", "Rojas"]].map(([k, c, n]) => `<div class="${r[k] ? "" : "cero"}"><dt><abbr title="${n}">${c}</abbr></dt><dd>${r[k]}</dd></div>`).join("")}</dl></article>`).join("")}</div>`).join("");
  const LM = mas ? M : M.slice(0, 8), res = (m) => (m.gf > m.gc ? "win" : m.gf < m.gc ? "loss" : "draw");
  const partidos = M.length ? `<div class="hj-ms">${LM.map((m) => `<div class="hj-m"><span class="hj-r ${res(m)}"><b>${m.home === false ? `${m.gc} - ${m.gf}` : `${m.gf} - ${m.gc}`}</b></span><span class="hj-q"><b>${m.home === false ? "en casa de " : m.home ? "vs " : ""}${esc(m.rival)}</b><small>${esc([m.at && dshort(m.at), m.round, m.team].filter(Boolean).join("\u00a0· "))}</small></span><span class="hj-h">${m.goals ? `<i class="gl" role="img" aria-label="${cuantos(m.goals, "gol", "goles")}">${cuantos(m.goals, "gol", "goles")}</i>` : ""}${tarjetas(m)}</span>${todo && m.events && m.events.length ? `<button type="button" class="link" data-hj="ajeno" data-id="${esc(m.id)}">No es suyo</button>` : ""}</div>`).join("")}</div>${M.length > LM.length ? `<div class="row-acts">${btn(`Ver los ${M.length}`, 'data-hj="mas"', "ghost")}</div>` : ""}` : empty("Todavía no tiene partidos anotados.");
  const sanc = h.sanctions.length ? card("Sanciones", h.sanctions.map((s) => row(`${TIPO[s.kind] || s.kind}: ${s.reason}`, [dshort(s.at), s.team, s.matches && cuantos(s.matches, "partido", "partidos"), s.ends_on && "hasta el " + nacio(s.ends_on)].filter(Boolean).join(" · "), chip(ESTADO[s.status][1], ESTADO[s.status][0]))).join("")) : "";
  const unidos = todo && (h.merges || []).length ? card("Registros que se unieron a este", h.merges.map((m) => row(m.name, `Se unió el ${dshort(m.at)}${m.by ? " · " + m.by : ""}`, btn("Deshacer", `data-hj="undo" data-id="${esc(m.id)}"`, "ghost"))).join("")) : "";
  return card("Totales", filtro + totales, "hj-tot") + card("Temporadas y equipos", filas || empty("Todavía no está en ningún equipo.")) + card("Partidos", partidos) + sanc + unidos;
}

const portada = (p, url, chips, acts, susp) => `<section class="hj"><div class="hj-f">${cara(url, p.name)}</div><div class="hj-i"><h2 style="--l:${Math.max(6, ...p.name.split(/\s+/).map((w) => w.length))}">${esc(p.name)}</h2><p>En la liga desde ${esc(new Date(p.since).toLocaleDateString("es-MX", { month: "long", year: "numeric" }))}</p></div>${susp || chips || acts ? `<div class="hj-p">${susp ? `<p class="hj-x">${esc(suspendido(susp))}</p>` : ""}${chips ? `<div class="hj-c">${chips}</div>` : ""}${acts ? `<div class="row-acts">${acts}</div>` : ""}</div>` : ""}</section>`;
const pinta = () => { const n = document.getElementById("hj-b"); if (n) n.innerHTML = cuerpo(); };

// La liga: el de cualquiera de sus jugadores.
export async function deLaLiga(ctx, pid) {
  const h = await api.playerHistory(ctx.id, pid), url = await foto(h.player.photo_path); H = { h, todo: true, temp: "", mas: false, ctx };
  const ex = MAS.map((f) => f(h, ctx) || {}), X = (k) => ex.map((x) => x[k] || "").join("");
  return `<a class="hj-v" href="#/liga/${esc(ctx.id)}/jugadores">Todos los jugadores</a>` + portada(h.player, url, X("chip"), X("acto"), h.susp) + `<div id="hj-b" class="hj-b">${cuerpo()}</div>`;
}
// El jugador: el suyo, en cada liga donde ya unió su registro.
export async function mio(c, t, url) {
  const L = await api.myHistory(c, t), atras = `<a class="hj-v" href="#/${esc(c)}/${esc(t)}/inicio">Regresar a mi equipo</a>`;
  if (!L.length) return atras + card("Tu historial", `<p>Para verlo, primero une tu registro de la liga: abre <b>Mi perfil</b> en tu equipo y escribe tu nombre y tu fecha de nacimiento como los tiene la liga.</p>`);
  const i = Math.max(0, L.findIndex((x) => x.league_id === (H && H.lid))), x = L[i]; H = { h: x.history, todo: false, temp: "", mas: false, lid: x.league_id };
  return atras + (L.length > 1 ? `<div class="seg-tabs">${L.map((y, k) => `<button type="button" data-hj="liga" data-v="${esc(y.league_id)}" aria-selected="${k === i}">${esc(y.league)}</button>`).join("")}</div>` : "") + portada(x.history.player, url, chip(x.league, "na"), "", x.history.susp) + `<div id="hj-b" class="hj-b">${cuerpo()}</div><p class="hint">Solo tú y la liga ven esta página. Si algo no es tuyo o falta un partido, dile a la liga.</p>`;
}

// Goles y tarjetas de actas viejas que solo traen un nombre: la liga dice de quién son. Se puede corregir después desde el historial.
let U = [], J = [];
export async function sinDueno(ctx, players) {
  U = await api.unlinkedRecords(ctx.id).catch(() => []); J = players; H = { ...(H || {}), ctx }; if (!U.length) return "";
  return card("Goles y tarjetas sin dueño", `<p>En estas actas solo quedó escrito un nombre. Di de quién son para que cuenten en su historial.</p>` + U.slice(0, 15).map((x, i) => row(x.name, [x.team, x.season, cosas(x)].filter(Boolean).join(" · "), btn("Decir de quién son", `data-hj="de" data-i="${i}"`))).join("") + (U.length > 15 ? `<p class="hint">Y ${U.length - 15} más. Salen conforme resuelves estos.</p>` : ""));
}
const cosas = (x) => [x.goals && cuantos(x.goals, "gol", "goles"), x.yellow && cuantos(x.yellow, "amarilla", "amarillas"), x.red && cuantos(x.red, "roja", "rojas"), x.sanctions && cuantos(x.sanctions, "sanción", "sanciones")].filter(Boolean).join(", ");
async function deQuien(i) {
  const x = U[i], T = await api.teamPlayers(H.ctx.id, x.team_id).catch(() => []), ini = normName(x.name).split(" ")[0], ids = new Set(T.map((y) => y.player_id)), otros = J.filter((y) => !ids.has(y.id)), op = (y, id, e) => `<button type="button" class="cl-row" data-hj="es" data-i="${i}" data-id="${esc(id)}" data-n="${esc(normName(y.name))}"><span><b>${esc(y.name)}</b><small>${esc(e)}</small></span></button>`;
  const cerca = (y) => (normName(y.name).split(" ").some((w) => w.startsWith(ini) || w[0] === ini[0]) ? 0 : 1);
  sheet.open("¿De quién son?", `«${x.name}» en ${x.team || "la liga"}: ${cosas(x)}`, `<label class="fld-inline">Buscar<input type="search" data-hjb placeholder="Nombre del jugador"></label><div id="hj-o">${T.length ? `<h3>Jugaron en ${esc(x.team)}</h3>${T.slice().sort((a, b) => cerca(a) - cerca(b)).map((y) => op(y, y.player_id, y.number != null ? "Número " + y.number : "Sin número")).join("")}` : ""}
    ${otros.length ? `<h3>Otros de la liga</h3>${otros.slice(0, 400).map((y) => op(y, y.id, y.birth_date ? "Nació el " + nacio(y.birth_date) : "")).join("")}` : ""}</div>`);
}
document.addEventListener("input", (e) => { if (!e.target.matches("[data-hjb]")) return; const q = normName(e.target.value); document.querySelectorAll("#hj-o [data-n]").forEach((b) => { b.hidden = !!q && !b.dataset.n.includes(q); }); });

const hace = {
  temp(d) { H.temp = d.v; H.mas = false; pinta(); }, mas() { H.mas = true; pinta(); }, liga(d) { H.lid = d.v; window.__reload(); },
  de: (d) => deQuien(+d.i),
  async es(d) { const x = U[+d.i]; await api.linkRecords(H.ctx.id, x.events, x.sids, d.id); sheet.close(); toast("Listo, ya cuentan en su historial"); H.ctx.reload(); },
  async ajeno(d) { const m = H.h.matches.find((x) => x.id === d.id); if (!confirm(`¿Quitar de este jugador lo del partido contra ${m.rival}? Los goles y tarjetas del partido no se borran: quedan sin dueño para que digas de quién son.`)) return; await api.linkRecords(H.ctx.id, m.events, [], null); toast("Quedaron sin dueño. Los encuentras en Jugadores."); H.ctx.reload(); },
  async undo(d) { if (!confirm("¿Separar otra vez estos dos registros? Cada uno recupera sus datos, goles y tarjetas.")) return; await api.undoMerge(H.ctx.id, d.id); toast("Separados otra vez"); H.ctx.reload(); },
};
document.addEventListener("click", (e) => {
  const t = e.target.closest("[data-hj]"); if (!t || !H) return; const f = async () => hace[t.dataset.hj](t.dataset);
  if (t.closest("#sheet")) sheet.guard(f); else f().catch((x) => toast(friendly(x), true));
});
