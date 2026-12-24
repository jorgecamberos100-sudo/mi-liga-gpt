// Convierte lo que la liga escribió en partes con título, párrafos y listas. Función pura; todo sale escapado.
import { esc } from "../util.js";
const TIT = /^(t[ií]tulo|cap[ií]tulo|secci[oó]n|anexo|transitorios?)\b/i, ART = /^(art(?:[ií]culo|\.)\s*\d+[^\s.:-]*\s*[.:-]*)\s*(.*)$/i;
const esTitulo = (r) => r.length <= 90 && (/^#+\s/.test(r) || TIT.test(r) || (/[A-ZÁÉÍÓÚÑ]{4}/.test(r) && r === r.toUpperCase()));
export function partes(t) {
  const out = [{ titulo: "", b: [] }]; let l = null;
  for (const r0 of String(t || "").split("\n")) {
    const r = r0.trim(), a = ART.exec(r); if (!r) { l = null; continue; }
    if (esTitulo(r) || (a && a[2].length <= 60 && !/[.;]$/.test(a[2]))) { out.push({ titulo: r.replace(/^#+\s*/, ""), b: [] }); l = null; continue; }
    const v = /^[-•*]\s+(.*)$/.exec(r), b = out[out.length - 1].b;
    if (v) { if (!l) b.push((l = { lista: [] })); l.lista.push(v[1]); continue; }
    l = null; b.push(a ? { fuerte: a[1].trim(), texto: a[2] } : { texto: r });
  }
  return out.filter((p) => p.titulo || p.b.length);
}
export const html = (b) => b.map((x) => (x.lista ? `<ul>${x.lista.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>` : `<p>${x.fuerte ? `<b>${esc(x.fuerte)}</b> ` : ""}${esc(x.texto)}</p>`)).join("");
