// Quién jugó y de quién es cada gol o tarjeta. En el resultado y en el acta se elige de la lista del equipo en lugar de escribir el nombre,
// y se toca a los que jugaron. Si el equipo no tiene jugadores registrados, todo se captura como siempre.
import { esc } from "../util.js";
import { api } from "../cloud.js";
import { toast } from "../ui.js";
import { normName } from "./personas.js";
import { cuantos } from "./persona.js";

let R = [];   // la lista del partido abierto
// Los que se escanearon en la mesa ese día salen ya marcados, si en su equipo todavía no se ha dicho quién jugó.
export async function cargar(l, mid) {
  const [r, mesa] = await Promise.all([api.matchRoster(l, mid).catch(() => []), api.matchCheckins ? api.matchCheckins(l, mid).catch(() => []) : []]); R = r;
  const ya = new Set(R.filter((x) => x.played).map((x) => x.team_id)), vino = new Set(mesa.map((x) => x.player_id));
  R.forEach((x) => { if (!ya.has(x.team_id) && vino.has(x.player_id)) { x.played = true; x.mesa = true; } });
  return R;
}
export const olvida = () => { R = []; };
// La lista del equipo en el partido abierto (para la captura rápida).
export const delEquipo = (t) => R.filter((x) => x.team_id === t);
const de = (t) => R.filter((x) => x.team_id === t), et = (x) => (x.number != null ? "#" + x.number + " " : "") + x.name;

// El campo del jugador en un renglón de gol o tarjeta. e: { player, player_id }. Un nombre escrito que coincide con uno solo del equipo queda elegido.
export function campo(team, e = {}) {
  const L = de(team), n = normName(e.player), iguales = n ? L.filter((x) => normName(x.name) === n) : [], el = L.find((x) => x.player_id === e.player_id) || (iguales.length === 1 ? iguales[0] : null), otro = !L.length || (!!n && !el);
  return `<span class="ev-j">${L.length ? `<select name="ev_pid" aria-label="Jugador"><option value="">Elige al jugador</option>${L.map((x) => `<option value="${esc(x.player_id)}"${el === x ? " selected" : ""}>${esc(et(x))}</option>`).join("")}<option value="otro"${otro ? " selected" : ""}>Otro: escribir el nombre</option></select>` : ""}
    <input name="ev_player" maxlength="60" placeholder="Jugador" aria-label="Nombre del jugador" value="${esc(el ? "" : e.player || "")}"${otro ? "" : " hidden"}></span>`;
}
export function leer(fila) {
  const s = fila.querySelector("[name=ev_pid]"), x = s && R.find((y) => y.player_id === s.value);
  return x ? { player: x.name, player_id: x.player_id } : { player: s && s.value !== "otro" ? "" : fila.querySelector("[name=ev_player]").value.trim() };
}
// Renglón con gol o tarjeta pero sin decir de quién: se avisa en vez de perderlo.
export function completos(f) {
  const v = [...f.querySelectorAll(".ev")].find((r) => r.querySelector("[name=ev_pid]") && !leer(r).player); if (!v) return true;
  toast("Falta decir de quién es un gol o una tarjeta. Elígelo de la lista.", true); v.scrollIntoView({ block: "center" }); v.querySelector("select[name=ev_pid]").focus(); return false;
}

const boton = (x) => `<button type="button" class="jg${x.susp ? " susp" : ""}" data-jg="${esc(x.player_id)}" aria-pressed="${!!x.played}">${x.number != null ? `<i>${esc(x.number)}</i>` : ""}<span>${esc(x.name)}${x.susp ? "<small>Suspendido</small>" : ""}</span></button>`;
export function lista(equipos, previo) {
  const con = equipos.filter((t) => de(t.id).length); if (!con.length) return "";
  if (previo) R.forEach((x) => { x.played = (previo[x.team_id] || []).includes(x.player_id); });
  return `<h3>¿Quién jugó?</h3><p class="hint">Toca a los que jugaron; así se cuentan sus partidos. Si no lo sabes, déjalo en blanco y no pasa nada.${R.some((x) => x.mesa) ? " Ya salen marcados los que se escanearon en la mesa." : ""}</p>` + con.map((t) => `<div class="jgs" data-t="${esc(t.id)}"><div class="jgs-h"><b>${esc(t.name)}</b><span aria-live="polite"></span></div>
    <div class="jgs-a"><button type="button" class="btn sm ghost" data-jga="todos">Todos</button>${de(t.id).some((x) => x.last) ? `<button type="button" class="btn sm ghost" data-jga="last">Los del partido pasado</button>` : ""}<button type="button" class="btn sm ghost" data-jga="nadie">Quitar</button></div>
    <div class="jgs-l">${de(t.id).map(boton).join("")}</div></div>`).join("");
}
const cuenta = (g) => { const n = g.querySelectorAll('[aria-pressed="true"]').length; g.querySelector(".jgs-h span").textContent = n ? cuantos(n, "jugó", "jugaron") : "Sin lista"; };
export const contar = (f) => f.querySelectorAll(".jgs").forEach(cuenta);
// { equipo: [ids] } de los equipos con lista en la pantalla.
export const jugaron = (f) => Object.fromEntries([...f.querySelectorAll(".jgs")].map((g) => [g.dataset.t, [...g.querySelectorAll('[aria-pressed="true"]')].map((b) => b.dataset.jg)]));
// Solo se guarda lo que cambió: un equipo sin marcar nunca queda como «no jugó nadie».
export async function guardar(l, mid, f) {
  for (const [t, ids] of Object.entries(jugaron(f))) { const antes = de(t).filter((x) => x.played).map((x) => x.player_id); if (ids.slice().sort().join() !== antes.sort().join()) await api.setMatchPlayers(l, mid, t, ids); }
}

const pon = (b, v) => b.setAttribute("aria-pressed", v);
document.addEventListener("click", (e) => {
  const j = e.target.closest("[data-jg]"), a = e.target.closest("[data-jga]"); if (!j && !a) return; const g = (j || a).closest(".jgs");
  if (j) { const v = j.getAttribute("aria-pressed") !== "true"; pon(j, v); if (v && j.classList.contains("susp")) toast("Ojo: está suspendido. Si de verdad jugó, queda anotado.", true); }
  else g.querySelectorAll("[data-jg]").forEach((b) => { const x = R.find((y) => y.player_id === b.dataset.jg); pon(b, a.dataset.jga === "todos" ? !x.susp && !x.gone : a.dataset.jga === "last" ? x.last && !x.susp : false); });
  cuenta(g);
});
document.addEventListener("change", (e) => {
  const f = e.target.closest(".ev"); if (!f) return;
  if (e.target.name === "ev_team") { const v = f.querySelector(".ev-j"); if (v) v.outerHTML = campo(e.target.value, { player: f.querySelector("[name=ev_player]").value }); }
  if (e.target.name !== "ev_pid") return;
  const i = f.querySelector("[name=ev_player]"); i.hidden = e.target.value !== "otro"; if (!i.hidden) i.focus();
  // Quien metió gol o recibió tarjeta, jugó.
  const b = document.querySelector(`.jgs [data-jg="${CSS.escape(e.target.value || "-")}"]`); if (b) { pon(b, true); cuenta(b.closest(".jgs")); }
});

// Sanciones: al elegir el equipo, sus jugadores salen en una lista.
export async function paraSancion(l, f) {
  const t = f.querySelector("[name=team]").value, c = f.querySelector("[data-quien]"); if (!c) return; const L = t ? await api.teamPlayers(l, t).catch(() => []) : []; if (f.querySelector("[name=team]").value !== t) return;
  c.innerHTML = (L.length ? `<label>Jugador<select name="pid"><option value="">Todo el equipo</option>${L.map((x) => `<option value="${esc(x.player_id)}">${esc(et(x))}${x.gone ? " (ya no está)" : ""}</option>`).join("")}<option value="otro">Otro: escribir el nombre</option></select></label>` : "") + `<label${L.length ? " hidden" : ""}>${L.length ? "Nombre del jugador" : "Jugador (opcional si es del equipo)"}<input name="player" maxlength="60"></label>`;
  const s = c.querySelector("select"); if (s) s.onchange = () => { const i = c.querySelector("[name=player]"); i.closest("label").hidden = s.value !== "otro"; if (s.value === "otro") i.focus(); else i.value = ""; };
}
