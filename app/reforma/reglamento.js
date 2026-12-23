// Página de Reglamento: el texto de la liga por partes, las reglas de cada torneo y los documentos para abrir. Lo que la liga no haya puesto no sale.
import { esc } from "../util.js";
import { partes, html } from "./texto.js";
import { enCorto } from "../league/reglas.js";
import { pesa } from "../league/reglamento.js";

const HOJA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/></svg>', FOTO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v14H4z"/><path d="M4 16l5-5 4 4 3-3 4 4"/><circle cx="15.500" cy="9" r="1.300"/></svg>';
const pesos = (n) => "$" + (+n).toLocaleString("es-MX", { maximumFractionDigits: 2 });
const tj = (t, c, cls = "") => `<section class="tj ${cls}"><header class="tj-h"><h2>${esc(t)}</h2></header>${c}</section>`;
export function escrito(t) {
  const p = partes(t); if (!p.length) return "";
  const suelto = p[0].titulo ? "" : `<div class="rl-t">${html(p[0].b)}</div>`, con = p.filter((x) => x.titulo);
  return suelto + (con.length ? `<div class="rl">${con.map((x, i) => (x.b.length ? `<details${con.length === 1 || (i === 0 && !suelto) ? " open" : ""}><summary>${esc(x.titulo)}</summary><div class="rl-t">${html(x.b)}</div></details>` : `<h3>${esc(x.titulo)}</h3>`)).join("")}</div>` : "");
}
export const documentos = (ds) => (ds.length ? `<ul class="dcs">${ds.map((x) => `<li><a href="${esc(x.url)}" target="_blank" rel="noopener">${x.mime === "application/pdf" ? HOJA : FOTO}<span><b>${esc(x.title)}</b><small>${x.mime === "application/pdf" ? "PDF" : "Imagen"} · ${pesa(x.size)}</small></span><i>Abrir</i></a></li>`).join("")}</ul>` : "");
// Las reglas de un torneo que la liga dejó ver.
function delTorneo(T) {
  const t = (T.raw || {}).tournament; if (!t) return "";
  const l = enCorto(t), k = (t.conf || {}).costs || [], d = l.concat(k.length ? [["Costos", k]] : []);
  return (d.length ? `<dl class="rg rg-p">${d.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${Array.isArray(b) ? b.map((x) => `${esc(x.c)}: <b>${pesos(x.a)}</b>${x.n ? `, ${esc(x.n)}` : ""}`).join("<br>") : esc(b)}</dd></div>`).join("")}</dl>` : "") + escrito(t.rules);
}
export const hayReglas = (t) => !!t && (!!t.rules || Object.keys(t.conf || {}).length > 0);
export function vTorneo(T, pag, ligaTiene) {
  const ds = (pag.docs || []).filter((x) => x.tournament_id === (T.raw && T.raw.tournament.id)), r = delTorneo(T);
  return `${r ? tj("Reglas de este torneo", r) : ""}${ds.length ? tj("Documentos", documentos(ds)) : ""}${ligaTiene ? `<p class="rl-g"><a class="btn" href="#/w/reglamento">Reglamento de la liga</a></p>` : ""}` || tj("Reglamento", `<p class="vacio">La liga todavía no publica las reglas de este torneo.</p>`);
}
export function vLiga(pag, Ts) {
  const e = escrito((pag.rulebook || {}).text), ds = (pag.docs || []).filter((x) => !x.tournament_id), t = Ts.map((T) => [T, delTorneo(T), (pag.docs || []).filter((x) => T.raw && x.tournament_id === T.raw.tournament.id)]).filter((x) => x[1] || x[2].length);
  if (!e && !ds.length && !t.length) return tj("Reglamento", `<p class="vacio">La liga todavía no publica su reglamento.</p>`);
  return `${ds.length ? tj("Documentos de la liga", documentos(ds)) : ""}${e ? tj("Reglamento de la liga", e + (pag.rulebook.at ? `<p class="fte">Actualizado el ${esc(new Date(pag.rulebook.at).toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Tijuana" }))}</p>` : "")) : ""}${t.map(([T, r, d]) => tj(T.nombre, r + documentos(d))).join("")}`;
}
