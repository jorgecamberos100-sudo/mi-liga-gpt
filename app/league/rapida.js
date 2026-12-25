// Captura rápida del resultado: un toque por gol, dos por tarjeta. Pensada para que el encargado, solo y desde su celular,
// capture un partido en segundos con la hoja del árbitro en la mano.
//   Toca al jugador que metió gol. Para una tarjeta (o un autogol), toca primero el botón de la tarjeta y luego al jugador.
//   Cada toque arma abajo su renglón de «Goles y tarjetas» (se puede corregir o quitar ahí mismo) y el marcador se suma solo.
// Si el equipo no tiene jugadores registrados, el botón del equipo abre el renglón con el equipo ya puesto y el cursor en el nombre.
// No guarda nada por su cuenta: todo sale en el mismo formulario y se guarda con «Guardar resultado», como siempre.
import { esc } from "../util.js";
import { delEquipo } from "./jugaron.js";

const TIPOS = [["goal", "Gol"], ["yellow", "Amarilla"], ["red", "Roja"], ["own_goal", "Autogol"]];
let M = null, fila = null, nombre = null;
const et = (x) => (x.number != null ? `<i>${esc(x.number)}</i>` : "") + `<span>${esc(x.name)}</span>`;

// m: el partido; tname: id → nombre; renglon(m, e): el HTML de un renglón de gol o tarjeta (el mismo de la captura de siempre).
export function bloque(m, tname, renglon) {
  M = m; fila = renglon; nombre = tname;
  const eq = [m.home_id, m.away_id].map((id) => ({ id, name: tname(id), L: delEquipo(id) }));
  return `<div class="rap" data-rap><h3>Captura rápida</h3><p class="hint">Toca al que metió gol. Para una tarjeta o un autogol, toca primero cuál y luego al jugador. El marcador se suma solo y cada toque queda abajo, donde lo puedes corregir.</p>
    <div class="rap-k" role="group" aria-label="Qué anotar">${TIPOS.map(([k, v], i) => `<button type="button" class="rap-b" data-rk="${k}" aria-pressed="${!i}">${v}</button>`).join("")}</div>
    ${eq.map((t) => `<div class="rap-t" data-t="${esc(t.id)}"><b>${esc(t.name)}</b><div class="rap-l">${t.L.length ? t.L.map((x) => `<button type="button" class="rap-j" data-rj="${esc(x.player_id)}" data-n="${esc(x.name)}">${et(x)}<u aria-live="polite"></u></button>`).join("") : ""}<button type="button" class="rap-j otro" data-rj="" data-n="">${t.L.length ? "Otro jugador" : `Anotar a un jugador de ${esc(t.name)}`}</button></div></div>`).join("")}</div>`;
}

const tipo = (f) => (f.querySelector("[data-rk][aria-pressed=true]") || {}).dataset?.rk || "goal";
// El marcador sale de los renglones: goles del equipo más autogoles del rival. Si alguien ya escribió otro número a mano, se respeta.
export function sumar(f) {
  if (!M || !f.querySelector("[data-rap]")) return;
  const n = { [M.home_id]: 0, [M.away_id]: 0 };
  f.querySelectorAll(".ev").forEach((r) => { const t = r.querySelector("[name=ev_team]").value, k = r.querySelector("[name=ev_kind]").value; if (k === "goal") n[t]++; else if (k === "own_goal") n[t === M.home_id ? M.away_id : M.home_id]++; });
  [["hg", M.home_id], ["ag", M.away_id]].forEach(([c, t]) => { const i = f.querySelector(`[name=${c}]`); if (!i || (i.value !== "" && i.value !== i.dataset.auto)) return; i.value = i.dataset.auto = String(n[t]); });
  f.querySelectorAll(".rap-j[data-rj]").forEach((b) => { if (!b.dataset.rj) return; const k = [...f.querySelectorAll(".ev")].filter((r) => (r.querySelector("[name=ev_pid]") || {}).value === b.dataset.rj).map((r) => r.querySelector("[name=ev_kind]").value);
    const g = k.filter((x) => x === "goal").length, u = b.querySelector("u"); u.textContent = [g ? `${g} gol${g > 1 ? "es" : ""}` : "", k.includes("yellow") ? "amarilla" : "", k.includes("red") ? "roja" : ""].filter(Boolean).join(" · "); b.classList.toggle("con", !!u.textContent); });
}

document.addEventListener("click", (e) => {
  const k = e.target.closest("[data-rk]"), j = e.target.closest("[data-rj]"); if (!k && !j) return; const f = (k || j).closest("form"); if (!f || !M) return;
  if (k) { f.querySelectorAll("[data-rk]").forEach((b) => b.setAttribute("aria-pressed", b === k)); return; }
  const t = j.closest(".rap-t").dataset.t, kind = tipo(f), evs = f.querySelector("#evs");
  evs.insertAdjacentHTML("beforeend", fila(M, { team_id: t, player_id: j.dataset.rj || null, player: j.dataset.n || "", kind }));
  const r = evs.lastElementChild;
  if (j.dataset.rj) { const s = r.querySelector("[name=ev_pid]"); if (s) s.dispatchEvent(new Event("change", { bubbles: true })); } // así también queda como que jugó
  else { const s = r.querySelector("[name=ev_pid]"); if (s) { s.value = "otro"; s.dispatchEvent(new Event("change", { bubbles: true })); } const i = r.querySelector("[name=ev_player]"); i.hidden = false; i.focus(); }
  if (kind !== "goal") f.querySelector('[data-rk="goal"]').click(); // la tarjeta es para un solo toque; luego vuelve a gol
  sumar(f);
});
// Si se cambia o se quita un renglón a mano, el marcador y las marcas se vuelven a contar.
document.addEventListener("change", (e) => { const f = e.target.closest("form"); if (f && e.target.closest(".ev")) sumar(f); });
