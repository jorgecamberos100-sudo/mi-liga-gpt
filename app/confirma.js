// El marcador que capturó la liga, confirmado por los equipos. En el panel del equipo: confirmar o protestar. En el de la liga: qué partidos ya confirmaron y cuáles están en protesta.
import { esc } from "./util.js";
import { api } from "./cloud.js";
import { chip, dshort, toast } from "./ui.js";
import * as sheet from "./sheet.js";
import { MOTIVOS } from "./funciones/confirma.js";

const COMO = { open: "La liga todavía no la revisa", in_review: "La liga la está revisando", accepted: "La liga te dio la razón", rejected: "La liga no la aceptó" };
const contra = (m) => (m.home === false ? "en casa de " : "contra ") + m.rival; // dice quién jugó en casa, porque el marcador va en ese orden
const RATO = 21 * 864e5, reciente = (m) => !m.starts_at || new Date(m.starts_at).getTime() > Date.now() - RATO, marca = (m) => (m.home ? `${m.gf} - ${m.gc}` : `${m.gc} - ${m.gf}`); // primero los goles del que jugó en casa, como en el calendario del equipo
const btns = (m, k) => `<div class="cf-b"><button type="button" class="btn sm" data-cf="si" data-id="${esc(m.id)}">Sí, confirmar</button>${k.can_protest ? `<button type="button" class="btn sm ghost" data-cf="no" data-id="${esc(m.id)}">No estoy de acuerdo</button>` : ""}</div>`;
const protesta = (p) => `<div class="cf-p ${p.status}"><b>Tu protesta: ${esc(COMO[p.status])}</b><p>${esc(MOTIVOS[p.reason] || "")}${p.detail ? `. ${esc(p.detail)}` : ""}</p>${p.resolution ? `<p><b>Resolución:</b> ${esc(p.resolution)}</p>` : ""}<small>Enviada el ${esc(dshort(p.at))}</small>${["open", "in_review"].includes(p.status) ? `<div class="cf-b"><button type="button" class="btn sm ghost" data-cf="retira" data-id="${esc(p.id)}">Retirar protesta</button></div>` : ""}</div>`;
function estado(m, k) {
  const p = k.protest, abierta = p && ["open", "in_review"].includes(p.status), l = p ? protesta(p) : ""; if (abierta) return l;
  if (k.state === "ok") return l + `<p class="cf-ok">Ya confirmaste este marcador</p>`; if (!k.open) return l;
  if (k.state === "old") return l + `<p><b>La liga corrigió el marcador a ${marca(m)}.</b> ¿Está bien?</p>` + btns(m, k);
  return l + (reciente(m) || p ? `<p>¿Está bien el marcador que puso la liga?</p>` + btns(m, k) : `<button type="button" class="link" data-cf="ver" data-id="${esc(m.id)}">Revisar marcador</button>`);
}

let M = new Map(), C = null;
export async function monta(root, ctx, l, view) {
  if (!["inicio", "partidos"].includes(view) || !ctx.live.admin) return; const r = await api.teamChecks(ctx.clubId, ctx.team.id).catch(() => []); if (!root.isConnected) return;
  C = ctx; const ms = l.flatMap((o) => o.matches.map((m) => ({ ...m, o }))); M = new Map(r.map((k) => [k.match_id, { k, m: ms.find((m) => m.id === k.match_id) }]).filter(([, x]) => x.m));
  if (view === "partidos") return M.forEach(({ k, m }, id) => { const li = root.querySelector(`.ofi-l li[data-m="${CSS.escape(id)}"]`), h = estado(m, k); if (li && h) { li.classList.add("con-cf"); li.insertAdjacentHTML("beforeend", `<div class="cf">${h}</div>`); } });
  // En inicio, solo lo que espera al equipo: el último marcador sin confirmar.
  const x = [...M.values()].filter(({ k, m }) => k.open && k.state !== "ok" && !k.protest && reciente(m)).sort((a, b) => String(b.m.starts_at || "").localeCompare(String(a.m.starts_at || "")))[0]; if (!x) return;
  const c = root.querySelector(`[data-of="${CSS.escape(x.m.o.tournament.id)}"]`); if (!c) return; const a = c.querySelector(".row-acts:last-child");
  (a || c).insertAdjacentHTML(a ? "beforebegin" : "beforeend", `<div class="cf"><p><b>${esc([x.m.round, contra(x.m)].filter(Boolean).join(", "))}: ${marca(x.m)}</b></p>${x.k.state === "old" ? "<p>La liga corrigió este marcador. ¿Está bien?</p>" : "<p>Es el marcador que puso la liga. ¿Está bien?</p>"}${btns(x.m, x.k)}</div>`);
}
const forma = ({ m, k }) => sheet.open("No estoy de acuerdo", `${m.round ? m.round + " · " : ""}${contra(m)}, ${marca(m)}`, `<form data-cform="no" class="fld"><input type="hidden" name="id" value="${esc(m.id)}"><fieldset class="cf-m"><legend>¿Qué pasó?</legend>${Object.entries(MOTIVOS).map(([v, t], i) => `<label class="opt"><input type="radio" name="why" value="${v}"${i ? "" : " checked"}><span>${esc(t)}</span></label>`).join("")}</fieldset>
  <label>Cuéntale a la liga<textarea name="detail" rows="4" maxlength="1000" placeholder="Por ejemplo, cuál fue el marcador y quién lo vio"></textarea></label><p class="hint">Se abre una protesta en la liga. El marcador no cambia hasta que ella lo decida, y aquí ves su respuesta.</p><button class="btn" type="submit">Enviar protesta</button></form>`);
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-cf]"); if (!b || !C) return; const { clubId: c, team: { id: t } } = C, k = b.dataset.cf, x = M.get(b.dataset.id);
  if (k === "no") return forma(x);
  if (k === "ver") return sheet.open("Marcador de la liga", `${x.m.round ? x.m.round + " · " : ""}${contra(x.m)}`, `<p class="cf-g">${marca(x.m)}</p><p>¿Está bien el marcador que puso la liga?</p>${btns(x.m, x.k)}`);
  if (k === "retira" && !confirm("¿Retirar tu protesta? El marcador se queda como lo puso la liga.")) return;
  b.disabled = true; const va = k === "si" ? api.confirmResult(c, t, x.m.id, x.m.home ? x.m.gf : x.m.gc, x.m.home ? x.m.gc : x.m.gf) : api.withdrawProtest(c, t, b.dataset.id);
  va.then(() => { sheet.close(); toast(k === "si" ? "Marcador confirmado" : "Protesta retirada"); sheet.reload(); }, async (err) => { b.disabled = false; toast((await import("./cloud.js")).friendly(err), true); });
});
sheet.wireNs("c", () => {}, (k, f, fd) => sheet.guard(async () => { await api.protestResult(C.clubId, C.team.id, fd.get("id"), fd.get("why"), fd.get("detail").trim()); sheet.close(); toast("Protesta enviada a la liga"); sheet.reload(); }));

// Panel de la liga: lo que se ve en cada partido del calendario.
export function marcas(checks, m) {
  const x = m.status === "played" && checks && checks[m.id]; if (!x) return "";
  return (x.protest ? chip("En protesta", "due") : "") + (x.ok.length === 2 ? chip("Confirmado por los dos", "ok") : x.ok.length ? chip("Confirmó un equipo", "na") : "");
}
export async function aviso(ctx) {
  if (!ctx.can("sanctions")) return ""; const n = (await api.disputes(ctx.id).catch(() => [])).filter((x) => x.by_team && x.status === "open").length;
  return n ? `<a class="sq-a cf-a" href="#/liga/${esc(ctx.id)}/sanciones"><b>${n}</b><span>${n === 1 ? "protesta por revisar" : "protestas por revisar"}</span></a>` : "";
}
