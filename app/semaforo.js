// El semáforo antes del partido, dibujado: en el panel del equipo (su próximo partido) y en el de la liga (los dos equipos). Color siempre con texto.
import { esc } from "./util.js";
import { api } from "./cloud.js";
import { dtime, toast } from "./ui.js";
import * as sheet from "./sheet.js";
import { suspendido } from "./league/historial.js";

export const LETRERO = { yes: "Puede jugar", no: "No puede jugar", check: "Revísalo antes", ine: "Juega con INE" };
const POR = {
  baja: "Ya no está en este equipo: se le dio de baja.", pendiente: "La liga todavía no aprueba su registro.", retirado: "Su equipo ya no está en el torneo.", terminado: "Este torneo ya terminó.",
  sin_foto: "La liga no tiene su foto. Pídele una identificación.", por_unir: "Hay una suspensión con su mismo nombre y nadie ha dicho si es suya. Pregunta en la liga.",
  otro_partido: "Su equipo no juega este partido. Revisa que sea el partido correcto.",
  ine: "Todavía no trae credencial. Antes de la fecha límite juega enseñando su INE u otra identificación oficial: revísala y confirma.",
  pendiente_ine: "Su registro todavía no lo aprueba la liga.",
  sin_credencial: "Ya pasó la fecha límite para tener credencial: sin credencial no puede jugar.",
  sin_cuenta: "Es liguilla y en su equipo no se ha marcado quién jugó, así que no se sabe si junta sus partidos.",
};
const partidos = (n) => `${n} ${n === 1 ? "partido" : "partidos"}`;
export const motivos = (r, propio) => r.why.map((w) => (w === "suspendido" ? suspendido(r.susp) + "." : w === "minimo" ? `Le faltan partidos para la liguilla: lleva ${r.games} y la liga pide ${r.min}.` : propio && w === "sin_foto" ? "La liga no tiene su foto. Que lleve su identificación." : POR[w])).filter(Boolean);

const VARIOS = { yes: ["puede jugar", "pueden jugar"], no: ["no puede", "no pueden"], check: ["por revisar", "por revisar"] };
const parte = (l) => ["no", "check", "yes"].map((k) => [k, l.filter((x) => x.can === k)]);
export const resumen = (l) => `<ul class="sm-r">${parte(l).slice().reverse().filter(([k, x]) => x.length || k === "yes").map(([k, x]) => `<li class="${k}"><b>${x.length}</b><span>${VARIOS[k][x.length === 1 ? 0 : 1]}</span></li>`).join("")}</ul>`;
const uno = (propio) => (x) => `<li class="${x.can}"><span><b>${x.number != null ? `<em>#${esc(x.number)}</em> ` : ""}${esc(x.name)}</b>${motivos(x, propio).map((w) => `<small>${esc(w)}</small>`).join("")}</span><strong>${LETRERO[x.can]}</strong></li>`;
export function lista(l, nada, propio) {
  if (!l.length) return `<p class="hint">${esc(nada)}</p>`; const [[, no], [, rev], [, si]] = parte(l);
  return resumen(l) + (no.length || rev.length ? `<ul class="sm-l">${[...no, ...rev].map(uno(propio)).join("")}</ul>` : "") + (si.length ? `<details class="cl-list"${no.length || rev.length ? "" : " open"}><summary>${si.length === 1 ? "El que puede jugar" : `Los ${si.length} que pueden jugar`}</summary><ul class="sm-l">${si.map(uno(propio)).join("")}</ul></details>` : "");
}
const PIE = `<p class="hint">Así están hoy, con lo que tiene la liga. Es lo mismo que sale al escanear su credencial.</p>`;

let E = [];
// Panel del equipo: debajo del próximo partido. Solo para quien lo administra.
export async function monta(root, ctx, l, view) {
  if (!["inicio", "partidos"].includes(view) || !ctx.live.admin) return; const r = await api.teamReady(ctx.clubId, ctx.team.id).catch(() => []); if (!root.isConnected) return;
  E = r.map((x) => { const o = l.find((y) => y.tournament.id === x.tournament_id); return { ...x, o, m: o && o.matches.find((m) => m.id === x.match_id) }; }).filter((x) => x.m);
  E.forEach((x) => { const c = root.querySelector(`[data-of="${CSS.escape(x.tournament_id)}"]`); if (!c || !x.players.length) return;
    const h = `<div class="sm-c"><h3>¿Quién puede jugar${view === "inicio" ? "" : " contra " + esc(x.m.rival)}?</h3>${resumen(x.players)}<button type="button" class="btn sm ghost" data-semaforo="${esc(x.match_id)}">Ver a cada jugador</button></div>`, a = c.querySelector(".ofi-n") || c.querySelector(".ofi-l"); if (a) a.insertAdjacentHTML("afterend", h); });
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-semaforo]"), x = b && E.find((y) => y.match_id === b.dataset.semaforo); if (!x) return;
  sheet.open("¿Quién puede jugar?", [`${x.o.team.name} vs ${x.m.rival}`, x.m.round, x.m.starts_at && dtime(x.m.starts_at)].filter(Boolean).join("\u00a0· "), lista(x.players, "La liga todavía no tiene jugadores registrados de tu equipo.", true) + PIE);
});

// Panel de la liga: se elige el partido y salen los dos equipos.
let L = null;
const pinta = async (id) => {
  const c = document.getElementById("sm-x"), m = L.ms.find((x) => x.id === id); if (!c || !m) return; c.innerHTML = '<p class="hint">Un momento…</p>';
  const r = await api.matchReady(L.l, id); if (!c.isConnected || c.dataset.id !== id) return;
  c.innerHTML = r.map((x) => `<section class="sm-e"><h3>${esc(L.nom(x.team_id))}</h3>${lista(x.players, "No tiene jugadores registrados en la liga.")}</section>`).join("") + PIE;
};
export const hay = (ms) => ms.some((m) => m.status === "scheduled");
export function abrir(l, ms, nom) {
  const p = ms.filter((m) => m.status === "scheduled").sort((a, b) => String(a.starts_at || "9999").localeCompare(String(b.starts_at || "9999"))), ya = p.find((m) => m.starts_at && new Date(m.starts_at).getTime() > Date.now() - 4 * 36e5) || p[0]; if (!ya) return toast("No hay partidos por jugar.");
  L = { l, ms: p, nom };
  sheet.open("¿Quién puede jugar?", "Los dos equipos, antes del partido", `<label class="fld">Partido<select id="sm-p">${p.map((m) => `<option value="${esc(m.id)}"${m === ya ? " selected" : ""}>${esc([m.round, `${nom(m.home_id)} vs ${nom(m.away_id)}`, m.starts_at && dtime(m.starts_at)].filter(Boolean).join(" · "))}</option>`).join("")}</select></label><div id="sm-x" data-id="${esc(ya.id)}" aria-live="polite"></div>`);
  const ve = (id) => { document.getElementById("sm-x").dataset.id = id; sheet.guard(() => pinta(id)); }; document.getElementById("sm-p").onchange = (e) => ve(e.target.value); ve(ya.id);
}
