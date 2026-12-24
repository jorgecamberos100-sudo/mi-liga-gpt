// La liga revisa una vez la identificación del jugador: compara su cara, su nombre y su fecha con el documento, y queda marcado quién lo revisó y cuándo.
// No se guarda imagen ni número del documento. Si después cambian su foto, su nombre o su fecha, hay que revisarlo otra vez (lo quita la base).
import { esc } from "../util.js";
import { api } from "../cloud.js";
import { chip, btn, dshort, toast } from "../ui.js";
import * as sheet from "../sheet.js";
import { cara, foto, nacio } from "./persona.js";
import { MAS } from "./historial.js";

export const CON = { ine: "INE", pasaporte: "Pasaporte", licencia: "Licencia", escolar: "Credencial de la escuela", acta: "Acta de nacimiento", otra: "Otra con foto" };
let I = null;   // { ctx, p }
export const marca = (p) => (p.id_checked_at ? chip("Identidad revisada", "ok") : "");

async function abre(ctx, p) {
  I = { ctx, p }; const u = await foto(p.photo_path);
  if (!u) return sheet.open("Revisar su identificación", p.name, `<p>Primero ponle su foto, porque la identificación se compara con ella. Está en <b>Editar</b>, en la lista de jugadores.</p>`);
  sheet.open("Revisar su identificación", "Pídesela al jugador y compárala con esto", `<div class="idr">${cara(u, p.name)}<dl><div><dt>Nombre</dt><dd>${esc(p.name)}</dd></div><div><dt>Nació el</dt><dd>${esc(nacio(p.birth_date) || "Sin fecha")}</dd></div></dl></div>
    <form data-iform="revisa" class="fld"><ul class="idl"><li>La cara de la foto es la de la persona que tienes enfrente y la de su identificación.</li><li>El nombre y la fecha son los mismos.</li></ul>
    <fieldset class="perms"><legend>¿Con qué se identificó?</legend>${Object.entries(CON).map(([k, t]) => `<label class="opt"><input type="radio" name="kind" value="${k}" required><span>${t}</span></label>`).join("")}</fieldset>
    <button class="btn" type="submit">Todo coincide, marcar como revisada</button><p class="hint">No guardamos foto ni número del documento: solo con qué se identificó, quién lo revisó y cuándo. Si algo no coincide, cierra y no lo marques.</p></form>`);
}
sheet.wireNs("i", () => {}, (k, f, fd) => sheet.guard(async () => { await api.setIdentityCheck(I.ctx.id, I.p.id, fd.get("kind")); sheet.close(); toast("Identificación revisada"); I.ctx.reload(); }));

// En su historial, junto al nombre.
MAS.push((h, ctx) => { const p = h.player; I = { ctx, p, h };
  return { chip: p.checked_at ? chip(`Identidad revisada con ${p.checked_kind === "ine" ? "INE" : (CON[p.checked_kind] || "identificación").toLowerCase()} el ${dshort(p.checked_at)}${p.checked_by ? ", por " + p.checked_by : ""}`, "ok") : chip("Identidad sin revisar", "na"), acto: p.checked_at ? btn("Quitar revisión", 'data-idr="quita"', "ghost") : btn("Revisar su identificación", 'data-idr="abre"') }; });
document.addEventListener("click", async (e) => {
  const t = e.target.closest("[data-idr]"); if (!t || !I) return; const { ctx, p } = I;
  if (t.dataset.idr === "abre") { const r = await api.registry(ctx.id); return abre(ctx, r.players.find((x) => x.id === p.id)); }
  if (confirm("¿Quitar la marca de identidad revisada?")) { await api.setIdentityCheck(ctx.id, p.id, null); toast("Listo, queda sin revisar"); ctx.reload(); }
});
