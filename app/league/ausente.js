// En la hoja del resultado: cuál equipo no llegó. Pone el marcador de las reglas del torneo; si la liga no lo ha definido, se lo pide. También la marca que sale en el calendario y en el panel del equipo.
import { esc } from "../util.js";
import { api } from "../cloud.js";
import { chip } from "../ui.js";

export function campo(t, m, tname) {
  const n = (t.conf || {}).noshow_goals;
  return `<label>¿Llegaron los dos equipos?<select name="ausente" data-ns data-h="${esc(m.home_id)}" data-n="${n || ""}"><option value="">Sí, se jugó</option>${[m.home_id, m.away_id].map((i) => `<option value="${esc(i)}"${m.absent_id === i ? " selected" : ""}>No llegó ${esc(tname(i))}</option>`).join("")}</select></label>
    <p class="hint ns-h" hidden>${n ? `Marcador de tus reglas: ${n} - 0 para el que sí llegó. Lo puedes cambiar aquí.` : "Tus reglas todavía no dicen con cuánto gana el que sí llegó. Escríbelo aquí, o ponlo en la pestaña Reglas para que salga solo."} Nadie suma partidos, goles ni tarjetas.</p>`;
}
const ajusta = (s, pone) => {
  const f = s.closest("form"), si = !!s.value, n = +s.dataset.n; f.classList.toggle("nsp", si); f.querySelector(".ns-h").hidden = !si; if (!pone || !si) return;
  const casa = s.value === s.dataset.h; f.elements.hg.value = n ? (casa ? 0 : n) : ""; f.elements.ag.value = n ? (casa ? n : 0) : ""; if (!n) (casa ? f.elements.ag : f.elements.hg).focus();
};
export const alAbrir = () => { const s = document.querySelector("#sheet [data-ns]"); if (s) ajusta(s, false); };
document.addEventListener("change", (e) => { if (e.target.matches && e.target.matches("[data-ns]")) ajusta(e.target, true); });
export const marca = (m, tname) => (m.status === "played" && m.absent_id ? chip("No llegó " + tname(m.absent_id), "due") : "");

// Panel del equipo.
export async function monta(root, ctx, view) {
  if (view !== "partidos") return; const r = await api.teamAbsent(ctx.clubId, ctx.team.id).catch(() => ({})); if (!root.isConnected) return;
  Object.entries(r).forEach(([id, yo]) => { const s = root.querySelector(`.ofi-l li[data-m="${CSS.escape(id)}"] > span`); if (s) s.insertAdjacentHTML("beforeend", `<small class="ns-t">${yo ? "Tu equipo no se presentó" : "El rival no se presentó"}</small>`); });
}
