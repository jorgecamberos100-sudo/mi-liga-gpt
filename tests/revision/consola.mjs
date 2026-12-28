// Lee la consola del navegador en las pantallas principales (avisos y errores), en web y app, celular y computadora.
// Uso (playwright de npm, servidor de pruebas en el puerto 4000): node tests/revision/consola.mjs
import { chromium } from "playwright";
const B = process.env.BASE || "http://localhost:4000/";
const rutas = ["w/inicio", "w/t/primera/tabla", "w/t/primera/resultados", "w/t/intermedia/goleo", "w/info", "w/ayuda", "muestra/principal/inicio", "muestra/principal/alineacion", "muestra/principal/finanzas", "liga/liga-reforma-tijuana/inicio", "liga/liga-reforma-tijuana/ajustes"];
const br = await chromium.launch(), visto = new Map();
for (const [modo, w, h, movil] of [["web", 390, 844, true], ["app", 390, 844, true], ["web", 1440, 900, false]]) for (const tema of ["oscura", "clara"]) {
  const c = await br.newContext({ viewport: { width: w, height: h }, isMobile: movil, hasTouch: movil, locale: "es-MX", timezoneId: "America/Tijuana", colorScheme: tema === "clara" ? "light" : "dark" }), p = await c.newPage();
  let donde = "";
  p.on("console", (m) => { if (!["warning", "error"].includes(m.type())) return; const k = m.type() + " " + m.text().slice(0, 220); if (!visto.has(k)) visto.set(k, new Set()); visto.get(k).add(donde); });
  p.on("pageerror", (e) => { const k = "pageerror " + e.message.slice(0, 220); if (!visto.has(k)) visto.set(k, new Set()); visto.get(k).add(donde); });
  for (const r of rutas) { donde = `${modo} ${w} ${tema} ${r}`; try { await p.goto(B + `?modo=${modo}&tema=${tema}#/${r}`, { waitUntil: "load" }); await p.waitForTimeout(2200); await p.evaluate(() => scrollTo(0, document.body.scrollHeight)); await p.waitForTimeout(600); } catch (e) { const k = "no abrió " + e.message.slice(0, 120); if (!visto.has(k)) visto.set(k, new Set()); visto.get(k).add(donde); } }
  await c.close();
}
for (const [k, s] of visto) console.log(`${k}\n    en ${s.size} pantallas, por ejemplo: ${[...s].slice(0, 3).join(" | ")}`);
console.log(`${visto.size} avisos distintos`); await br.close();
