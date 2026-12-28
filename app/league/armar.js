// Armar la liguilla desde la tabla: el encargado ve los cruces, los cambia si hace falta, pone fechas y se crean los partidos. También la ronda que sigue.
import { esc } from "../util.js";
import { api } from "../cloud.js";
import { btn, toast } from "../ui.js";
import * as sheet from "../sheet.js";
import { deCampo } from "../hora.js";
import { standings } from "./standings.js";
import { arma, sigue, partidos, fases, sinMinimo, NOMBRE, pierna, delCruce } from "./liguilla.js";

const liga = (t) => (t.format || "league") === "league", regular = (ms) => ms.filter((m) => (m.stage || "league") === "league" && m.status !== "canceled");
export const TITULO = { 1: "Dieciseisavos de final", 2: "Octavos de final", 3: "Cuartos de final", 4: "Semifinal", 5: "Tercer lugar", 6: "Final" };
const tabla = (D) => standings(D.t, D.teams, D.matches.filter((m) => (m.stage || "league") === "league"), D.events, D.adjust || []).filter((r) => !r.withdrawn);

// Botones del calendario, según en qué va el torneo.
export function botones(t, d, may) {
  if (!liga(t)) return []; const c = t.conf || {}, fs = fases(d.matches, c), o = [];
  if (may.s && d.teams.filter((x) => x.status === "active").length >= 2) {
    if (!fs.length && d.matches.length) o.push(btn("Armar liguilla", 'data-la="liguilla"', "ghost"));
    const s = sigue(d.matches, c); if (s) o.push(btn("Armar " + NOMBRE[s.fase].toLowerCase(), 'data-la="liguilla" data-v="sigue"'));
    const u = fs[fs.length - 1]; if (u && u.cruces.every((x) => !x.jugados)) o.push(btn("Quitar " + u.nombre.toLowerCase(), `data-la="koquita" data-v="${u.fase}"`, "ghost"));
  }
  if (c.min_games) o.push(btn("Quién puede jugar la liguilla", 'data-la="minimos"', "ghost"));
  return o;
}

let D = null, C = null, E = null;   // torneo abierto, contexto y lo que se está armando
const dos = (f) => { const c = D.t.conf || {}; return f === 6 ? (c.ko_final_legs || c.ko_legs || 1) === 2 : f === 5 ? false : c.ko_legs === 2; };
const selEq = (n, v) => `<select name="${n}" aria-label="Equipo">${E.eq.map((x) => `<option value="${esc(x.id)}"${x.id === v ? " selected" : ""}>${x.pos}. ${esc(x.name)}</option>`).join("")}</select>`;
const cruce = (c, i, k = "x") => `<div class="kc"><b>${k === "3" ? "3er" : i + 1}</b>${selEq(k + "m" + i, c.mejor)}<i>vs</i>${selEq(k + "p" + i, c.peor)}</div>`;
function pinta() {
  const el = document.getElementById("kc-l"); if (!el) return; const n = +(document.querySelector("form[data-lvform=arma] [name=n]") || {}).value;
  if (!E.sigue) { E.r = null; if (n) E.r = arma(E.eq.slice(0, n).map((x) => x.id)); }
  const r = E.r, d2 = document.querySelector("form[data-lvform=arma] [name=dos]").value === "2";
  el.innerHTML = r ? `<h3>${TITULO[r.fase]}</h3>${r.cruces.map((c, i) => cruce(c, i)).join("")}<p class="hint">${d2 ? "El primero de cada cruce recibe la vuelta." : "El de la izquierda es el local."} Puedes cambiar cualquier equipo.</p>${r.tercero ? `<label class="opt iz"><input type="checkbox" name="tercero"><span>También el partido por el tercer lugar</span></label>${cruce(r.tercero, 0, "3")}` : ""}` : `<p class="hint">Elige cuántos pasan y aquí salen los cruces.</p>`;
  document.getElementById("kc-v").hidden = !d2; document.getElementById("kc-i").firstChild.textContent = d2 ? "Fecha y hora de la ida (opcional)" : "Fecha y hora (opcional)";
}
export function abrir(ctx, data, modo) {
  D = data; C = ctx; const eq = tabla(D).map((r, i) => ({ id: r.id, name: r.name, pos: i + 1 })), c = D.t.conf || {}, r = modo === "sigue" ? sigue(D.matches, c) : null; E = { eq, r, sigue: !!r };
  if (modo === "sigue" && !r) return toast("Falta algún resultado para saber quién pasa.", true);
  const reg = regular(D.matches), faltan = reg.filter((m) => m.status !== "played").length, ops = [2, 4, 8, 16].filter((n) => n <= eq.length), f2 = r ? dos(r.fase) : c.ko_legs === 2;
  sheet.open(r ? "Armar " + NOMBRE[r.fase].toLowerCase() : "Armar liguilla", D.t.name, `<form data-lvform="arma" class="fld">
    ${!r && faltan ? `<p class="kc-o">${faltan === 1 ? "Falta 1 partido" : `Faltan ${faltan} partidos`} de la fase regular. La tabla todavía puede cambiar.</p>` : ""}
    <div class="two">${r ? "" : `<label>Cuántos pasan<select name="n"><option value="">Elige</option>${ops.map((n) => `<option value="${n}"${n === c.ko_teams ? " selected" : ""}>${n} equipos</option>`).join("")}</select></label>`}
      <label>Cada cruce<select name="dos"><option value="1">Un partido</option><option value="2"${f2 ? " selected" : ""}>Ida y vuelta</option></select></label></div>
    <div id="kc-l"></div>
    <label id="kc-i">Fecha y hora (opcional)<input name="ida" type="datetime-local"></label><label id="kc-v">Fecha y hora de la vuelta (opcional)<input name="vuelta" type="datetime-local"></label>
    <p class="hint">Todos los partidos se crean con esa fecha y después la cambias uno por uno en el calendario. Los de liguilla no cuentan para la tabla ni para el mínimo de partidos.</p>
    <button class="btn" type="submit">Crear los partidos</button></form>`);
  pinta(); document.querySelector("form[data-lvform=arma]").onchange = (e) => { if (["n", "dos"].includes(e.target.name)) pinta(); };
}
sheet.wireNs("lv", () => {}, (k, f, fd) => sheet.guard(async () => {
  if (!E.r) throw new Error("Elige cuántos equipos pasan"); const d2 = fd.get("dos") === "2", at = (n) => (fd.get(n) ? deCampo(fd.get(n)).toISOString() : null), lugar = (id) => (E.eq.find((x) => x.id === id) || {}).pos;
  // Si el encargado no movió el equipo, conserva el lugar con el que entró; si lo cambió, el de la tabla.
  const lee = (c, i, p = "x") => { const m = fd.get(p + "m" + i), q = fd.get(p + "p" + i); return { slot: c.slot, mejor: m, peor: q, sm: m === c.mejor ? c.sm : lugar(m), sp: q === c.peor ? c.sp : lugar(q) }; };
  const cs = E.r.cruces.map((c, i) => lee(c, i)), ids = cs.flatMap((c) => [c.mejor, c.peor]); if (new Set(ids).size !== ids.length) throw new Error("Hay un equipo repetido en los cruces");
  let ms = partidos(cs, E.r.fase, d2, at("ida"), at("vuelta")); if (at("ida") && at("vuelta") && at("vuelta") <= at("ida") && d2) throw new Error("La vuelta debe ser después de la ida");
  if (fd.get("tercero")) { const t = lee(E.r.tercero, 0, "3"); if (t.mejor === t.peor || ids.includes(t.mejor) || ids.includes(t.peor)) throw new Error("Hay un equipo repetido en los cruces"); ms = ms.concat(partidos([t], 5, false, at("ida"))); }
  await api.leagueCreateMatches(C.id, D.t.id, ms); sheet.close(); toast(TITULO[E.r.fase] + ": partidos creados"); C.reload();
}));
export async function quita(ctx, data, f) {
  const u = fases(data.matches, data.t.conf).find((x) => x.fase === +f); if (!u || !confirm(`¿Quitar ${u.nombre.toLowerCase()}? Se borran sus partidos, que todavía no se juegan.`)) return;
  for (const m of u.cruces.flatMap((x) => x.ps)) await api.leagueDeleteMatch(ctx.id, m.id); toast("Partidos quitados"); ctx.reload();
}

// Los que no juntan el mínimo de partidos que puso la liga.
export async function minimos(ctx, data) {
  const min = (data.t.conf || {}).min_games, l = await api.tournamentGames(ctx.id, data.t.id), hay = l.some((x) => x.n), no = sinMinimo(l, min);
  sheet.open("Quién puede jugar la liguilla", `Mínimo ${min} ${min === 1 ? "partido" : "partidos"} en la fase regular`, !hay ? `<p>Todavía no se ha marcado quién jugó en los partidos, así que no hay cuenta. Se marca al capturar cada resultado.</p>`
    : data.teams.filter((t) => t.status === "active" && l.some((x) => x.team_id === t.id)).map((t) => { const n = no.filter((x) => x.team_id === t.id), si = l.filter((x) => x.team_id === t.id).length - n.length; return `<h3>${esc(t.name)}</h3><p class="hint">${si === 1 ? "1 sí puede" : si + " sí pueden"}${n.length ? "" : ", todos cumplen"}.</p>${n.length ? `<ul class="kc-n">${n.map((x) => `<li><span>${esc(x.name)}</span><b>${x.n} de ${min}</b></li>`).join("")}</ul>` : ""}`; }).join(""));
}
// En la hoja del resultado de un partido de liguilla: quiénes de los dos equipos no cumplen.
export async function avisoMinimo(ctx, t, m) {
  const min = (t.conf || {}).min_games; if (!liga(t) || !min || m.stage !== "knockout") return "";
  const l = (await api.tournamentGames(ctx.id, t.id).catch(() => [])).filter((x) => [m.home_id, m.away_id].includes(x.team_id)); if (!l.some((x) => x.n)) return "";
  const n = sinMinimo(l, min); return n.length ? `<p class="kc-o">No juntan los ${min} partidos mínimos: ${esc(n.map((x) => `${x.name} (${x.n})`).join(", "))}.</p>` : "";
}
// Lo que dice la hoja del resultado sobre los penales y el global.
export function ayudaPenales(t, m, ms) {
  if (!liga(t)) return "Eliminatoria: si empatan, escribe los penales (no pueden quedar iguales).";
  const o = delCruce(m, ms).filter((x) => x.id !== m.id && x.status === "played"), g = o.reduce((s, x) => [s[0] + (x.home_id === m.home_id ? x.home_goals : x.away_goals), s[1] + (x.home_id === m.home_id ? x.away_goals : x.home_goals)], [0, 0]);
  if (pierna(m) === 1) return "Es la ida: deja los penales en blanco."; const seed = (t.conf || {}).ko_tie === "seed" && m.home_seed && m.away_seed;
  return (o.length ? `Llevan ${g[0]}-${g[1]} de la ida. ` : "") + (seed ? "Si el global queda empatado, pasa el mejor de la tabla." : "Escribe los penales solo si el global queda empatado.");
}
