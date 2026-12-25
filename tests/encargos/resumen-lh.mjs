// Junta las corridas de Lighthouse: mediana de cada número y lo que falla en accesibilidad, buenas prácticas y SEO.
import fs from "fs";
const O = process.argv[2] || "salida", med = (a) => { const s = a.filter((x) => x != null).sort((x, y) => x - y); return s.length ? s[(s.length - 1) >> 1] : null; };
const out = {};
for (const m of ["web", "app"]) {
  const R = fs.readdirSync(O).filter((f) => f.startsWith(`lh-${m}-`) && f.endsWith(".json")).map((f) => JSON.parse(fs.readFileSync(`${O}/${f}`, "utf8")));
  if (!R.length) continue; const c = (k) => med(R.map((r) => r.categories[k] && Math.round(r.categories[k].score * 100))), a = (k) => med(R.map((r) => r.audits[k] && r.audits[k].numericValue));
  const malos = {}; for (const r of R) for (const [k, v] of Object.entries(r.audits)) if (v.score !== null && v.score < 0.9 && v.scoreDisplayMode !== "informative" && v.scoreDisplayMode !== "notApplicable" && v.scoreDisplayMode !== "manual") malos[k] = (malos[k] || 0) + 1;
  const r0 = R[0], rc = R.slice().sort((x, y) => (y.audits["cumulative-layout-shift"].numericValue || 0) - (x.audits["cumulative-layout-shift"].numericValue || 0))[0], lcpEl = r0.audits["largest-contentful-paint-element"], items = lcpEl && lcpEl.details && (lcpEl.details.items || []).flatMap((i) => i.items || [i]).map((i) => (i.node && (i.node.snippet || i.node.selector)) || i.phase && `${i.phase} ${Math.round(i.timing)}ms`).filter(Boolean);
  out[m] = { corridas: R.length, rendimiento: c("performance"), accesibilidad: c("accessibility"), buenas_practicas: c("best-practices"), seo: c("seo"),
    fcp_ms: a("first-contentful-paint"), lcp_ms: a("largest-contentful-paint"), tbt_ms: a("total-blocking-time"), cls: a("cumulative-layout-shift"), si_ms: a("speed-index"),
    lcp_elemento: items, bytes: a("total-byte-weight"), pide_antes: (r0.audits["render-blocking-resources"] || r0.audits["render-blocking-insight"] || {}).displayValue || "",
    trabajo: ((r0.audits["mainthread-work-breakdown"] || {}).details || { items: [] }).items.slice(0, 6).map((i) => `${i.groupLabel || i.group} ${Math.round(i.duration)}`),
    scripts: ((r0.audits["bootup-time"] || {}).details || { items: [] }).items.slice(0, 8).map((i) => `${String(i.url).replace(/^https?:\/\/[^/]+\//, "")} ${Math.round(i.total)} (js ${Math.round(i.scripting)})`),
    largas: ((r0.audits["long-tasks"] || {}).details || { items: [] }).items.slice(0, 10).map((i) => `${String(i.url).replace(/^https?:\/\/[^/]+\//, "")} @${Math.round(i.startTime)} ${Math.round(i.duration)}ms`),
    red: ((r0.audits["network-requests"] || {}).details || { items: [] }).items.filter((i) => i.transferSize > 20000 || /dron|main\.js|reforma\.json|fonts/.test(i.url)).slice(0, 25).map((i) => `${String(i.url).replace(/^https?:\/\/[^/]+\//, "").slice(0, 60)} ${Math.round(i.networkRequestTime)}-${Math.round(i.networkEndTime)} ${Math.round(i.transferSize / 1024)}KB ${i.priority}`),
    cls_todas: R.map((r) => +(r.audits["cumulative-layout-shift"].numericValue || 0).toFixed(3)), lcp_todas: R.map((r) => Math.round(r.audits["largest-contentful-paint"].numericValue)),
    movidas: ((rc.audits["layout-shifts"] || {}).details || { items: [] }).items.slice(0, 6).map((i) => `${(i.node && (i.node.selector || i.node.snippet) || "").slice(0, 120)} ${i.score != null ? i.score.toFixed(3) : ""}`),
    fallan: Object.entries(malos).map(([k, n]) => `${k} (${n}/${R.length}): ${r0.audits[k].title}${r0.audits[k].displayValue ? " · " + r0.audits[k].displayValue : ""}`) };
}
fs.writeFileSync(`${O}/lighthouse.json`, JSON.stringify(out, null, 1));
for (const [m, v] of Object.entries(out)) console.log(`lighthouse ${m}: rendimiento ${v.rendimiento}, FCP ${Math.round(v.fcp_ms)} ms, LCP ${Math.round(v.lcp_ms)} ms, TBT ${Math.round(v.tbt_ms)} ms, CLS ${v.cls && v.cls.toFixed(3)} (${v.cls_todas}), LCPs ${v.lcp_todas}, accesibilidad ${v.accesibilidad}, buenas prácticas ${v.buenas_practicas}, SEO ${v.seo}`);
