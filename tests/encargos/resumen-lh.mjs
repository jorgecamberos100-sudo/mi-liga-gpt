// Junta las corridas de Lighthouse: mediana de cada número y lo que falla en accesibilidad, buenas prácticas y SEO.
import fs from "fs";
const O = process.argv[2] || "salida", med = (a) => { const s = a.filter((x) => x != null).sort((x, y) => x - y); return s.length ? s[(s.length - 1) >> 1] : null; };
const out = {};
for (const m of ["web", "app"]) {
  const R = fs.readdirSync(O).filter((f) => f.startsWith(`lh-${m}-`) && f.endsWith(".json")).map((f) => JSON.parse(fs.readFileSync(`${O}/${f}`, "utf8")));
  if (!R.length) continue; const c = (k) => med(R.map((r) => r.categories[k] && Math.round(r.categories[k].score * 100))), a = (k) => med(R.map((r) => r.audits[k] && r.audits[k].numericValue));
  const malos = {}; for (const r of R) for (const [k, v] of Object.entries(r.audits)) if (v.score !== null && v.score < 0.9 && v.scoreDisplayMode !== "informative" && v.scoreDisplayMode !== "notApplicable" && v.scoreDisplayMode !== "manual") malos[k] = (malos[k] || 0) + 1;
  const r0 = R[0], lcpEl = r0.audits["largest-contentful-paint-element"], items = lcpEl && lcpEl.details && (lcpEl.details.items || []).flatMap((i) => i.items || [i]).map((i) => (i.node && (i.node.snippet || i.node.selector)) || i.phase && `${i.phase} ${Math.round(i.timing)}ms`).filter(Boolean);
  out[m] = { corridas: R.length, rendimiento: c("performance"), accesibilidad: c("accessibility"), buenas_practicas: c("best-practices"), seo: c("seo"),
    fcp_ms: a("first-contentful-paint"), lcp_ms: a("largest-contentful-paint"), tbt_ms: a("total-blocking-time"), cls: a("cumulative-layout-shift"), si_ms: a("speed-index"),
    lcp_elemento: items, bytes: a("total-byte-weight"), pide_antes: (r0.audits["render-blocking-resources"] || r0.audits["render-blocking-insight"] || {}).displayValue || "",
    fallan: Object.entries(malos).map(([k, n]) => `${k} (${n}/${R.length}): ${r0.audits[k].title}${r0.audits[k].displayValue ? " · " + r0.audits[k].displayValue : ""}`) };
}
fs.writeFileSync(`${O}/lighthouse.json`, JSON.stringify(out, null, 1));
for (const [m, v] of Object.entries(out)) console.log(`lighthouse ${m}: rendimiento ${v.rendimiento}, LCP ${Math.round(v.lcp_ms)} ms, TBT ${Math.round(v.tbt_ms)} ms, CLS ${v.cls && v.cls.toFixed(3)}, accesibilidad ${v.accesibilidad}, buenas prácticas ${v.buenas_practicas}, SEO ${v.seo}`);
