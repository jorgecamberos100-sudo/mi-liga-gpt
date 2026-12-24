// Equipos > Quieren inscribirse: las solicitudes que llegan de la página. El encargado las acepta (y si quiere, de una vez las mete a un torneo) o las rechaza.
import { esc } from "../util.js";
import { api } from "../cloud.js";
import { card, chip, row, btn, empty, dshort, toast } from "../ui.js";
import * as sheet from "../sheet.js";

let S = null, C = null;
const wa = (x, liga) => `https://wa.me/${x.phone.length === 10 ? "52" + x.phone : x.phone}?text=${encodeURIComponent(`Hola, ${x.contact_name}. Te escribo de ${liga} por la solicitud de ${x.team_name}.`)}`;
const tel = (p) => (p.length === 10 ? `${p.slice(0, 3)} ${p.slice(3, 6)} ${p.slice(6)}` : p);
export async function tarjeta(ctx) {
  if (!ctx.can("teams")) return ""; const r = await api.teamRequests(ctx.id).catch(() => null); if (!r) return ""; S = r; C = ctx;
  const n = r.list.filter((x) => x.status === "new"), h = r.list.filter((x) => x.status !== "new"), g = r.signup;
  const una = (x) => `<li class="sq"><div><b>${esc(x.team_name)}</b><p>${esc([x.wants, x.contact_name, tel(x.phone)].filter(Boolean).join(" · "))}</p>${x.note ? `<p class="sq-n">${esc(x.note)}</p>` : ""}<small>Llegó el ${esc(dshort(x.created_at))}</small></div><div class="row-acts">${btn("Aceptar", `data-la="sqsi" data-id="${esc(x.id)}"`)}<a class="btn sm ghost" href="${esc(wa(x, ctx.l.name))}" target="_blank" rel="noopener">WhatsApp</a>${btn("Rechazar", `data-la="sqno" data-id="${esc(x.id)}"`, "ghost")}</div></li>`;
  return (n.length ? card(`Quieren inscribirse (${n.length})`, `<ul class="sqs">${n.map(una).join("")}</ul>`) : "")
    + card("Inscripciones en la página", `<p>${g.open ? "Están abiertas: los equipos mandan su solicitud desde la página y te llega aquí." : "Están cerradas. Si las abres, la página enseña un formulario corto y las solicitudes te llegan aquí."}</p>
      ${r.notice ? "" : `<p class="hint">Antes de abrirlas, publica tu aviso de privacidad en <a href="#/liga/${esc(ctx.id)}/ajustes/privacidad">Ajustes</a>, porque el formulario pide nombre y teléfono.</p>`}
      <form data-lf="signup" class="fld"><label class="opt iz"><input type="checkbox" name="open"${g.open ? " checked" : ""}${r.notice || g.open ? "" : " disabled"}><span>Recibir solicitudes desde la página</span></label>
      <label>Hasta qué día (opcional)<input type="date" name="until" value="${esc(g.until || "")}"></label><label>Lo que deben saber: requisitos, costo, fechas (opcional)<textarea name="note" rows="3" maxlength="400">${esc(g.note || "")}</textarea></label><button class="btn" type="submit">Guardar</button></form>
      ${g.open ? `<div class="row-acts"><a class="btn sm ghost" href="#/w/inscripciones">Ver cómo se ve</a></div>` : ""}
      ${h.length ? `<details class="cl-list"><summary>Ya contestadas (${h.length})</summary>${h.map((x) => row(x.team_name, `${x.contact_name} · ${tel(x.phone)} · ${dshort(x.decided_at)}`, chip(x.status === "accepted" ? "Aceptada" : "Rechazada", x.status === "accepted" ? "ok" : "na") + btn("Borrar", `data-la="sqdel" data-id="${esc(x.id)}"`, "ghost"))).join("")}<p class="hint">Las rechazadas se borran solas a los 90 días.</p></details>` : ""}`);
}
const find = (id) => S.list.find((x) => x.id === id);
export const actions = {
  async sqsi(ctx, el) {
    const x = find(el.dataset.id), ts = ctx.can("tournaments") ? (await api.tournaments(ctx.id)).filter((t) => t.status !== "finished") : [], cob = ts.filter((t) => t.fee > 0), va = ts.find((t) => t.name === x.wants);
    sheet.open("Aceptar a " + x.team_name, `${x.contact_name} · ${tel(x.phone)}`, `<form data-eform="si" class="fld"><input type="hidden" name="id" value="${esc(x.id)}">
      ${ts.length ? `<label>Inscribirlo en<select name="tournament"><option value="">Todavía en ninguno</option>${ts.map((t) => `<option value="${esc(t.id)}"${va === t ? " selected" : ""}>${esc(t.name)}</option>`).join("")}</select></label>` : `<p>Se marca como aceptada. ${ctx.can("tournaments") ? "Todavía no hay torneos para inscribirlo." : "Quien lleva los torneos lo inscribe."}</p>`}
      ${cob.length && ctx.can("finance") ? `<label class="opt iz"><input type="checkbox" name="charge"><span>Anotarle la inscripción en Finanzas (${cob.map((t) => `${esc(t.name)}: $${esc((+t.fee).toLocaleString("es-MX"))}`).join(", ")})</span></label>` : ""}
      <p class="hint">Su teléfono queda guardado como contacto del equipo; solo lo ve la liga. Avísale tú por WhatsApp o por teléfono.</p><button class="btn" type="submit">Aceptar equipo</button></form>`);
  },
  async sqno(ctx, el) { const x = find(el.dataset.id); if (!confirm(`¿Rechazar la solicitud de ${x.team_name}?`)) return; await api.decideTeamRequest(ctx.id, x.id, { yes: false }); toast("Solicitud rechazada"); ctx.reload(); },
  async sqdel(ctx, el) { if (!confirm("¿Borrar esta solicitud y sus datos?")) return; await api.deleteTeamRequest(ctx.id, el.dataset.id); toast("Solicitud borrada"); ctx.reload(); },
};
export const forms = { async signup(ctx, f, fd) { await api.setSignup(ctx.id, { open: fd.get("open") === "on", until: fd.get("until") || null, note: fd.get("note") }); toast(fd.get("open") ? "Inscripciones abiertas" : "Inscripciones cerradas"); ctx.reload(); } };
sheet.wireNs("e", () => {}, (k, f, fd) => sheet.guard(async () => {
  const t = fd.get("tournament") || null; if (fd.get("charge") && !t) throw new Error("Elige el torneo para anotar la inscripción");
  await api.decideTeamRequest(C.id, fd.get("id"), { yes: true, tournament: t, charge: !!fd.get("charge") }); sheet.close(); toast(t ? "Equipo inscrito" : "Solicitud aceptada"); C.reload();
}));
// Cuántas esperan respuesta, para avisar en el inicio del panel.
export async function aviso(ctx) {
  if (!ctx.can("teams")) return ""; const n = (await api.teamRequests(ctx.id).catch(() => ({ list: [] }))).list.filter((x) => x.status === "new").length;
  return n ? `<a class="sq-a" href="#/liga/${esc(ctx.id)}/equipos"><b>${n}</b><span>${n === 1 ? "equipo quiere inscribirse" : "equipos quieren inscribirse"}</span></a>` : "";
}
