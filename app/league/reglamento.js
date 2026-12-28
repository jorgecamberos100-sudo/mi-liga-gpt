// Ajustes > Reglamento y documentos: el encargado escribe el reglamento o sube sus archivos y salen en la página.
import { esc } from "../util.js";
import { api } from "../cloud.js";
import { card, btn, row, dshort, toast } from "../ui.js";
import * as sheet from "../sheet.js";

export const pesa = (n) => (n >= 1048576 ? (n / 1048576).toFixed(1).replace(/\.0$/, "") + " MB" : Math.max(1, Math.round(n / 1024)) + " KB");
export async function tarjeta(ctx) {
  const r = await api.rulebook(ctx.id), ts = (await api.tournaments(ctx.id)).filter((t) => t.status !== "draft"), nom = (id) => (ts.find((t) => t.id === id) || {}).name || "Un torneo", hay = r.text || r.docs.length;
  return card("Reglamento y documentos", `<p>Escribe el reglamento aquí o sube el archivo que ya tienes. Sale en la página para todo el público. Si no pones nada, la página no enseña esa parte.</p>
    <form data-lf="rulebook" class="fld"><label>Reglamento escrito<textarea name="text" rows="9" maxlength="40000" placeholder="Ej.&#10;Artículo 1. Los partidos&#10;Escribe aquí cada regla en su renglón.">${esc(r.text)}</textarea></label>
      <p class="hint">Un renglón que empiece con «Artículo», «Capítulo» o que vaya todo en MAYÚSCULAS sale como título. Con un guion al principio sale como lista.</p><button class="btn" type="submit">Guardar reglamento</button></form>
    <h3>Documentos</h3>${r.docs.length ? r.docs.map((x) => row(x.title, `${x.mime === "application/pdf" ? "PDF" : "Imagen"} · ${pesa(x.size)} · ${dshort(x.created_at)} · ${x.tournament_id ? nom(x.tournament_id) : "Toda la liga"}`, `<a class="btn sm ghost" href="${esc(x.url)}" target="_blank" rel="noopener">Abrir</a>` + btn("Quitar", `data-la="docx" data-id="${esc(x.id)}" data-v="${esc(x.title)}"`, "ghost"))).join("") : `<p class="hint">Todavía no hay documentos.</p>`}
    <form data-lf="docnew" class="fld"><label>Archivo (PDF o imagen, hasta 10 MB)<input type="file" name="file" accept="application/pdf,image/jpeg,image/png,image/webp"></label><label>Nombre con el que sale<input name="title" maxlength="80" placeholder="Ej. Reglamento de la temporada"></label>
      ${ts.length ? `<label>Es de<select name="tournament"><option value="">Toda la liga</option>${ts.map((t) => `<option value="${esc(t.id)}">${esc(t.name)}</option>`).join("")}</select></label>` : ""}<button class="btn" type="submit">Subir documento</button></form>
    <p class="hint">Cualquiera podrá abrir lo que subas. No pongas listas con datos personales de jugadores.</p>${hay ? `<div class="row-acts"><a class="btn sm ghost" href="#/w/reglamento">Ver cómo se ve</a></div>` : ""}`);
}
export const actions = {
  async docx(ctx, el) { if (!confirm(`¿Quitar «${el.dataset.v}» de la página? El archivo se borra.`)) return; await api.removeLeagueDoc(ctx.id, el.dataset.id); toast("Documento quitado"); ctx.reload(); },
};
export const forms = {
  async rulebook(ctx, f, fd) { await api.setRulebook(ctx.id, fd.get("text")); toast(fd.get("text").trim() ? "Listo, ya se ve en la página" : "Reglamento quitado de la página"); ctx.reload(); },
  async docnew(ctx, f, fd) {
    const x = fd.get("file"); if (!x || !x.size) return toast("Elige primero el archivo.", true);
    await api.addLeagueDoc(ctx.id, { title: fd.get("title").trim() || x.name.replace(/\.[a-z0-9]+$/i, "").replace(/[_<>]+/g, " ").trim().slice(0, 80), tournament_id: fd.get("tournament") || null }, x); toast("Listo, ya se ve en la página"); ctx.reload();
  },
};
