// El delegado de un equipo vinculado registra a sus jugadores en la liga. Lo que manda queda pendiente de aprobación según las reglas de la liga.
import { esc } from "../util.js";
import { api } from "../cloud.js";
import { row, chip, empty, toast, dshort } from "../ui.js";
import * as sheet from "../sheet.js";
import { consentFields, consentFrom } from "../consent.js";
import { loadClub } from "../data.js";
import * as foto from "../foto.js";
import * as camara from "../camara.js";
import * as ine from "../ine.js";
import { shrinkImage } from "../ui.js";
import { opcionesCargo } from "../funciones/credencial.js";

const ST = { pending: ["due", "Pendiente"], active: ["ok", "Activo"], rejected: ["na", "Rechazado"], removed: ["na", "Baja"] };
let ctx = null;

export async function open(c, t) {
  ctx = { c, t };
  const [targets, mine, club] = await Promise.all([api.delegateTargets(c, t), api.delegateRegistrations(c, t), loadClub(c).catch(() => ({ players: [] }))]);
  const pv = targets.length && targets[0].privacy, pide = targets.some((x) => x.rules.photo === "required") ? "required" : targets.some((x) => x.rules.photo && x.rules.photo !== "off") ? "optional" : "";   // aviso de la liga del primer torneo (la base lo revisa por cada liga)
  const body = !targets.length ? empty("Tu equipo todavía no está inscrito en un torneo de la liga. Cuando la liga lo inscriba, podrás registrar aquí a tus jugadores.")
    : `<form data-dform="send" class="fld"><label>Torneo<select name="tt">${targets.map((x) => `<option value="${esc(x.id)}">${esc(x.league)} · ${esc(x.tournament)} · ${esc(x.team)}</option>`).join("")}</select></label>
      ${(club.players || []).length ? `<label>¿Quién es en tu equipo? (para que su foto salga también en su credencial)<select name="member"><option value="">No está en la lista</option>${club.players.map((p) => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join("")}</select></label>` : ""}
      <label>Nombre completo del jugador<input name="name" required minlength="2" maxlength="80"></label>
      <label>Cargo en el equipo<select name="role">${opcionesCargo()}</select></label>
      <div class="two"><label>Fecha de nacimiento<input name="birth" type="date" required max="${new Date().toISOString().slice(0, 10)}"></label>
      ${targets.every((x) => x.rules.doc === "off") ? "" : `<label>Documento${targets.some((x) => x.rules.doc === "required") ? " (la liga lo pide)" : " (opcional)"}<input name="doc" maxlength="30"></label>`}</div>
      ${pide && (club.players || []).length ? `<label>Foto del jugador${pide === "required" ? " (la liga la pide)" : " (opcional)"}<input type="file" name="photo" accept="image/*" capture="user"></label>
      <p class="hint">Se toma en este momento, con el jugador enfrente: no se puede elegir de la galería. El celular quita el fondo solo. Para mandarla, elige arriba quién es en tu equipo.</p>` : ""}
      <p class="hint">La liga revisa y aprueba cada registro; si pide foto, usa la que el jugador ya subió en tu equipo, te la solicitará o la tomará en oficina.</p>
      ${consentFields(pv || null, "attest")}
      <button class="btn" type="submit"${pv ? "" : " disabled"}>Enviar a la liga</button></form>`;
  sheet.open("Registrar jugadores en la liga", "", body + (mine.length ? `<h3>Lo que has enviado</h3>${mine.map((m) => { const st = ST[m.status] || ["na", m.status || "—"]; return row(m.name, `${m.team} · ${dshort(m.created_at)}${m.number != null ? " · #" + m.number : ""}`, chip(st[1], st[0])); }).join("")}` : ""));
  camara.pon(document.querySelector("#sheet form[data-dform]"), { soloCamara: true, color: targets[0] && targets[0].color }); ine.pon(document.querySelector("#sheet form[data-dform]"));
}
sheet.wireNs("d", () => {}, (k, f, fd) => {
  sheet.guard(async () => {
    const ph = fd.get("photo"), tiene = ph && ph.size > 0, orig = camara.originalDe(f);
    if (tiene && !fd.get("member")) throw new Error("Para mandar la foto, elige quién es en tu equipo.");
    const nueva = tiene ? await shrinkImage(ph, 1000, 0.86) : null, original = nueva && orig ? await shrinkImage(orig, 1000, 0.86).catch(() => null) : null;   // antes de mandar nada, que no falle a medias
    const r = await api.delegateRegister(ctx.c, ctx.t, fd.get("tt"), { name: fd.get("name").trim(), birth_date: fd.get("birth") || null, doc_id: (fd.get("doc") || "").trim() || null, role: fd.get("role") || "player", consent: consentFrom(fd) });
    const dijo = fd.get("member") ? await foto.conRegistro(ctx.c, ctx.t, r.registration, fd.get("member"), nueva, original) : "";
    toast(dijo === foto.FALLO ? "Enviado a la liga, pero la foto no se pudo mandar: tómala otra vez desde la tarjeta del jugador" : "Enviado a la liga: queda pendiente de aprobación"); await open(ctx.c, ctx.t);
  });
});
