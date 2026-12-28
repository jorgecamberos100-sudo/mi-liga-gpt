// Las reglas del torneo que ajusta el encargado: tarjetas que suspenden, liguilla, cierre de altas y costos. Se abren desde Torneos > Reglas.
// Ninguna viene puesta: lo que se deja vacío no se aplica ni sale en la página.
import { esc } from "../util.js";
import { api } from "../cloud.js";
import { card, btn, dshort, toast } from "../ui.js";
import * as sheet from "../sheet.js";
import { TIEBREAKERS } from "./standings.js";

const pesos = (n) => "$" + (+n).toLocaleString("es-MX", { maximumFractionDigits: 2 }), cuantos = (n, uno, mas) => `${n} ${+n === 1 ? uno : mas}`;
export const FASES = { 2: "La final", 4: "Semifinal", 8: "Cuartos de final", 16: "Octavos de final" };

// Las reglas ya definidas, en frases cortas: [título, texto]. Las usa el panel y también la página (con lo que la liga dejó ver).
export function enCorto(t) {
  const c = t.conf || {}, o = [];
  if (c.yellow_every) o.push(["Amarillas", `Cada ${c.yellow_every === 1 ? "amarilla" : c.yellow_every + " amarillas"}, ${cuantos(c.yellow_games, "partido", "partidos")} de suspensión.${c.yellow_reset ? " En liguilla la cuenta empieza de cero." : ""}`]);
  if (c.red_games) o.push(["Roja", `${cuantos(c.red_games, "partido", "partidos")} de suspensión.${c.double_yellow ? " Dos amarillas en el mismo partido cuentan como roja." : ""}`]);
  if (c.min_games) o.push(["Para jugar liguilla", `Hay que haber jugado al menos ${cuantos(c.min_games, "partido", "partidos")}.`]);
  if (c.reg_close) o.push(["Altas de jugadores y credenciales", `Hasta el ${dshort(c.reg_close)}. Hasta ese día se juega con INE; después, solo con credencial.`]);
  if (c.ko_teams) o.push(["Liguilla", `Pasan ${c.ko_teams} equipos${c.ko_legs ? (c.ko_legs === 2 ? ", a ida y vuelta" : ", a un partido") : ""}${c.ko_final_legs && c.ko_final_legs !== c.ko_legs ? (c.ko_final_legs === 2 ? "; la final, a ida y vuelta" : "; la final, a un partido") : ""}.`]);
  if (c.ko_tie) o.push(["Empate en el global", c.ko_tie === "seed" ? "Pasa el que quedó mejor en la tabla." : "Se define en penales."]);
  // protestas
  if (c.protest_days) o.push(["Protestas", `El equipo tiene ${cuantos(c.protest_days, "día", "días")} para protestar desde que la liga pone el marcador.`]);
  // equipo que no se presenta
  if (c.noshow_goals) o.push(["Equipo que no se presenta", `Pierde ${c.noshow_goals} - 0.${c.noshow_serve ? " Ese partido también descuenta suspensiones." : ""}`]);
  if (c.show_tb && (t.tiebreakers || []).length) o.push(["Empate en puntos", t.tiebreakers.map((x) => TIEBREAKERS[x]).filter(Boolean).join(", luego ") + "."]);
  return o;
}

export function tarjeta(t, puede) {
  const c = t.conf || {}, l = enCorto(t), k = c.costs || [];
  return card("Reglas que ajusta la liga", `${l.length || k.length ? `<dl class="rg">${l.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join("")}${k.length ? `<div><dt>Costos${c.show_costs ? "" : " (solo aquí)"}</dt><dd>${k.map((x) => `${esc(x.c)}: ${pesos(x.a)}`).join("<br>")}</dd></div>` : ""}</dl>`
      : `<p>Todavía no hay reglas puestas. La app no supone ninguna: escribe las de tu liga y se aplican solas.</p>`}
    ${c.private ? `<p class="hint">Este torneo no sale en la página: solo lo ven sus equipos.</p>` : ""}
    ${puede ? `<div class="row-acts">${btn(l.length || k.length ? "Cambiar reglas" : "Poner las reglas", 'data-la="conf"')}</div>` : ""}`, "rg-c");
}

const num = (n, et, v, ph = "Sin definir") => `<label>${et}<input name="${n}" type="number" inputmode="numeric" min="1" max="60" value="${v ?? ""}" placeholder="${ph}"></label>`;
const elige = (n, et, ops, v) => `<label>${et}<select name="${n}"><option value="">Sin definir</option>${ops.map(([k, x]) => `<option value="${k}"${String(v) === String(k) ? " selected" : ""}>${x}</option>`).join("")}</select></label>`;
const marca = (n, et, v) => `<label class="opt iz"><input type="checkbox" name="${n}"${v ? " checked" : ""}><span>${et}</span></label>`;
const costo = (x = {}) => `<div class="two rg-k"><input name="k_c" maxlength="60" placeholder="Ej. Arbitraje" aria-label="Concepto" value="${esc(x.c || "")}"><input name="k_a" type="number" min="0" max="100000" step="0.01" inputmode="decimal" placeholder="$" aria-label="Costo" value="${x.a ?? ""}"></div>`;

let T = null, C = null;
export function abrir(ctx, t) {
  T = t; C = ctx; const c = t.conf || {};
  sheet.open("Reglas del torneo", t.name, `<form data-qform="conf" class="fld rg-f"><p class="hint">Lo que dejes vacío no se aplica ni se enseña.</p>
    <fieldset><legend>Tarjetas que suspenden</legend><div class="two">${num("yellow_every", "Cada cuántas amarillas", c.yellow_every)}${num("yellow_games", "Partidos que no juega", c.yellow_games)}</div>
      ${num("red_games", "Partidos por una roja", c.red_games)}
      ${marca("double_yellow", "Dos amarillas en el mismo partido cuentan como roja", c.double_yellow)}${marca("yellow_reset", "En liguilla la cuenta de amarillas empieza de cero", c.yellow_reset)}
      ${marca("manual_serve", "Yo descuento a mano los partidos cumplidos (si no, se descuenta uno cada vez que su equipo juega)", c.manual_serve)}${marca("hide_sanctions", "No enseñar los sancionados en la página", c.hide_sanctions)}</fieldset>
    <fieldset><legend>Liguilla</legend><div class="two">${elige("ko_teams", "Cuántos pasan", [[2, "2 equipos"], [4, "4 equipos"], [8, "8 equipos"], [16, "16 equipos"]], c.ko_teams)}${num("min_games", "Partidos mínimos por jugador", c.min_games)}</div>
      <div class="two">${elige("ko_legs", "Cada cruce", [[2, "Ida y vuelta"], [1, "Un partido"]], c.ko_legs)}${elige("ko_final_legs", "La final", [[2, "Ida y vuelta"], [1, "Un partido"]], c.ko_final_legs)}</div>
      ${elige("ko_tie", "Si el global queda empatado", [["pens", "Penales"], ["seed", "Pasa el mejor de la tabla"]], c.ko_tie)}
      ${marca("ko_reseed", "En cada ronda se reacomodan: el mejor de la tabla contra el último que siga", c.ko_reseed)}</fieldset>
    <fieldset><legend>Altas de jugadores y credenciales</legend><label>Fecha límite para registrar y tener credencial<input name="reg_close" type="date" value="${esc(c.reg_close || "")}"></label><p class="hint">Hasta ese día los equipos registran jugadores nuevos y en la mesa se juega enseñando la INE u otra identificación oficial. Después, los equipos ya no mandan jugadores y sin credencial no se juega. La liga sí puede registrarlos en su oficina.</p></fieldset>
    <!-- protestas -->
    <fieldset><legend>Protestas</legend>${num("protest_days", "Días para protestar un marcador", c.protest_days, "Sin límite")}<p class="hint">Cada equipo confirma o protesta desde su panel. El marcador solo lo cambia la liga.</p></fieldset>
    <!-- equipo que no se presenta -->
    <fieldset><legend>Equipo que no se presenta</legend>${num("noshow_goals", "Goles para el que sí llegó", c.noshow_goals)}${marca("noshow_serve", "Ese partido también cuenta para cumplir suspensiones", c.noshow_serve)}</fieldset>
    <!-- costos -->
    <fieldset><legend>Costos</legend><p class="hint">La inscripción se pone en «Editar» el torneo. Aquí van los demás.</p><div id="rg-ks">${(c.costs || []).map(costo).join("")}${costo()}</div>
      <button type="button" class="btn sm ghost" data-qj="costo">+ Otro costo</button>${marca("show_costs", "Enseñar los costos en la página", c.show_costs)}</fieldset>
    <fieldset><legend>En la página</legend>${marca("show_tb", "Enseñar el orden de desempate de la tabla", c.show_tb)}${marca("private", "Torneo solo para sus equipos: no sale en la página", c.private)}</fieldset>
    <button class="btn" type="submit">Guardar reglas</button></form>`);
}
sheet.wireNs("q", (k) => { if (k === "costo") { const n = document.getElementById("rg-ks"); if (n.children.length < 8) n.insertAdjacentHTML("beforeend", costo()); else toast("Caben 8 costos."); } }, (k, f, fd) => {
  if (k !== "conf") return;
  sheet.guard(async () => {
    const c = {}; for (const n of ["yellow_every", "yellow_games", "red_games", "min_games", "ko_teams", "ko_legs", "ko_final_legs", "ko_tie", "reg_close"]) if (fd.get(n)) c[n] = /^\d+$/.test(fd.get(n)) ? +fd.get(n) : fd.get(n);
    for (const n of ["double_yellow", "yellow_reset", "manual_serve", "ko_reseed", "show_tb", "show_costs", "hide_sanctions", "private"]) if (fd.get(n)) c[n] = true;
    // protestas
    if (fd.get("protest_days")) c.protest_days = +fd.get("protest_days");
    // equipo que no se presenta
    if (fd.get("noshow_goals")) c.noshow_goals = +fd.get("noshow_goals"); if (fd.get("noshow_serve")) c.noshow_serve = true;
    const a = fd.getAll("k_a"); c.costs = fd.getAll("k_c").map((x, i) => ({ c: x.trim(), a: +a[i] })).filter((x) => x.c || x.a);
    await api.setTournamentRules(C.id, T.id, c); sheet.close(); toast("Reglas guardadas"); C.reload();
  });
});
