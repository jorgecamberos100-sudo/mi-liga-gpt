// ¿Son la misma persona? Cuando alguien se parece a otro registro, la liga decide: es él (y se usa su registro) o es otra persona (y queda aparte).
// Nada se mezcla ni se duplica sin avisar, y toda unión se puede deshacer. Las reglas están en personas.js y en la base.
import { esc } from "../util.js";
import { api, friendly } from "../cloud.js";
import { card, chip, row, btn, dshort, toast } from "../ui.js";
import * as sheet from "../sheet.js";
import { POR_QUE, SERIAS } from "./personas.js";
import { persona, foto } from "./persona.js";

let D = null;   // { ctx, S, dudas }
const P = (id) => D.S.players.find((x) => x.id === id) || { name: "" };
const tn = (id) => (D.S.teams.find((t) => t.id === id) || {}).name || "", temp = (id) => (D.S.tours.find((t) => t.id === id) || {}).season;
const lineas = (p) => [p.doc_id && "Documento " + p.doc_id, equipos(p.id), "Registrado el " + dshort(p.created_at)];
const equipos = (pid) => [...new Set(D.S.regs.filter((r) => r.player_id === pid && r.status !== "rejected").map((r) => [tn(r.team_id), temp(r.tournament_id), r.status === "pending" && "por revisar"].filter(Boolean).join(" · ")))].slice(0, 3).join(" / ") || "Sin equipo";
export const deDuda = (pid) => (D ? D.dudas : []).find((x) => SERIAS.includes(x.level) && [x.a, x.b].includes(pid));
export const aviso = (pid) => (deDuda(pid) ? chip("Posible duplicado", "due") : "");

// Tarjeta en Jugadores: parejas por decidir y uniones que se pueden deshacer.
export async function tarjeta(ctx, S) {
  const [dudas, uniones] = await Promise.all([api.playerDoubts(ctx.id).catch(() => []), api.recentMerges(ctx.id).catch(() => [])]); D = { ctx, S, dudas };
  if (!dudas.length && !uniones.length) return "";
  return card("¿Son la misma persona?", (dudas.length ? `<p>${dudas.length === 1 ? "Hay una pareja que se parece." : `Hay ${dudas.length} parejas que se parecen.`} Míralas y decide: si es la misma persona se juntan sus datos, y si no, cada quien sigue con lo suyo.</p>` : "")
    + dudas.slice(0, 12).map((x) => row(P(x.a).name === P(x.b).name ? P(x.a).name : `${P(x.a).name} y ${P(x.b).name}`, POR_QUE[x.level], (SERIAS.includes(x.level) ? chip("Decide antes de aprobar", "due") : "") + btn("Comparar", `data-dj="ver" data-a="${esc(x.a)}" data-b="${esc(x.b)}" data-v="${x.level}"`))).join("")
    + (dudas.length > 12 ? `<p class="hint">Y ${dudas.length - 12} más. Salen conforme decides estas.</p>` : "")
    + (uniones.length ? `<details class="mas"${dudas.length ? "" : " open"}><summary>Registros que uniste (${uniones.length})</summary>${uniones.map((m) => row(m.keep, `Se juntó con ${m.gone} el ${dshort(m.at)}`, btn("Deshacer", `data-dj="undo" data-id="${esc(m.id)}"`, "ghost"))).join("")}</details>` : ""));
}

async function comparar(a, b, level) {
  const [x, y] = [P(a), P(b)], [fx, fy] = await Promise.all([foto(x.photo_path), foto(y.photo_path)]);
  sheet.open("¿Son la misma persona?", POR_QUE[level] || "", `<div class="dos">${persona(x, fx, lineas(x))}${persona(y, fy, lineas(y))}</div>
    <div class="dec">${btn("Sí, es la misma persona", `data-dj="unir" data-a="${esc(a)}" data-b="${esc(b)}"`)}${btn("No, son dos personas", `data-dj="distintos" data-a="${esc(a)}" data-b="${esc(b)}"`, "ghost")}</div>
    <p class="hint">Si dices que es la misma, queda un solo registro con los goles, tarjetas, partidos, sanciones y equipos de los dos. Después lo puedes deshacer. Si dices que son dos, ya no se vuelve a preguntar por ellos.</p>`);
}
// Al aprobar a alguien que se parece a otro, primero se decide quién es.
export function frena(pid) { const d = deDuda(pid); if (d) comparar(d.a, d.b, d.level); return !!d; }

// Al registrar en la oficina: si hay parecidos, pregunta sin perder lo que ya se escribió. Devuelve el registro elegido, "new", o null si regresa a corregir.
export async function quienEs(ctx, p) {
  const c = (await api.playerCandidates(ctx.id, p)).filter((x) => x.level !== "sure"); if (!c.length) return undefined;
  const caja = document.querySelector("#sheet .cl-body"), f = caja.querySelector("form"), fotos = await Promise.all(c.map((x) => foto(x.photo_path))), n = document.createElement("div");
  n.className = "quien"; n.innerHTML = `<p class="qn"><b>${c.length === 1 ? "Ya hay alguien parecido en la liga." : "Ya hay personas parecidas en la liga."}</b> ¿${esc(p.name)} es ${c.length === 1 ? "esta persona" : "alguna de ellas"}?</p>
    ${c.map((x, i) => persona(x, fotos[i], [(x.teams || []).join(" / ") || "Sin equipo", POR_QUE[x.level]], btn("Sí, es él o ella", `data-q="${esc(x.id)}"`))).join("")}
    <div class="dec">${btn("No, es otra persona", 'data-q="new"')}${btn("Regresar a corregir", 'data-q=""', "ghost")}</div><p class="hint">Si es la misma persona, se usa su registro y conserva todo su historial. Si es otra, se crea el suyo aparte aunque se llamen igual.</p>`;
  f.hidden = true; caja.append(n); n.querySelector("button").focus(); document.querySelector("#sheet .sp").scrollTop = 0;
  return new Promise((res) => { n.onclick = (e) => { const b = e.target.closest("[data-q]"); if (!b) return; n.remove(); f.hidden = false; res(b.dataset.q || null); }; });
}

const listo = (t) => { sheet.close(); toast(t); D.ctx.reload(); };
const hace = {
  ver: (d) => comparar(d.a, d.b, d.v),
  distintos: async (d) => { await api.playersDistinct(D.ctx.id, d.a, d.b); listo("Listo, cada quien con su registro"); },
  // Se queda el registro más viejo: es el que ya conocen las credenciales y los equipos.
  unir: async (d) => { const [k, g] = [P(d.a), P(d.b)].sort((x, y) => String(x.created_at).localeCompare(String(y.created_at))); try { await api.mergePlayers(D.ctx.id, k.id, g.id); } catch (e) { if (!/ya está inscrito en/.test(e.message || "")) throw e; return sheet.say("Está en dos equipos del mismo torneo. Primero rechaza su registro o dale de baja en uno, y después júntalos."); } listo("Listo, quedó un solo registro. Lo puedes deshacer aquí mismo."); },
  undo: async (d) => { if (!confirm("¿Separar otra vez estos dos registros? Cada uno recupera sus datos, goles y tarjetas.")) return; await api.undoMerge(D.ctx.id, d.id); listo("Separados otra vez"); },
};
document.addEventListener("click", (e) => {
  const t = e.target.closest("[data-dj]"); if (!t || !D) return; const f = () => hace[t.dataset.dj](t.dataset);
  if (t.closest("#sheet")) sheet.guard(f); else { t.disabled = true; Promise.resolve().then(f).catch((x) => toast(friendly(x), true)).finally(() => { t.disabled = false; }); }
});
