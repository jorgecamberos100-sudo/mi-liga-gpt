// ¿Se ve igual que la versión publicada? Toma la misma pantalla en las dos y cuenta los puntos distintos. Página y app, celular y computadora, de noche y de día.
// ANTES y AHORA: direcciones de las dos versiones ya armadas. Las que cambian quedan lado a lado en salida/.
import { chromium } from "playwright"; import { mkdirSync, writeFileSync } from "node:fs";
const A = process.env.ANTES, B = process.env.AHORA; mkdirSync("salida", { recursive: true });
const RUTAS = ["#/w/inicio", "#/w/torneos", "#/w/t/primera/liga", "#/w/t/primera/resultados", "#/w/t/primera/goleo", "#/w/t/segunda/liga", "#/w/info", "#/w/reglamento", "#/w/patrocinios", "#/w/inscripciones", "#/w/ayuda", "#/w/entrar", "?demo#/muestra/principal/inicio", "?demo#/muestra/principal/alineacion", "?demo#/muestra/principal/plantel"];
const APARATOS = [["celular-noche", 390, 844, true, "dark", false], ["celular-dia", 390, 844, true, "light", false], ["app-noche", 390, 844, true, "dark", true], ["app-dia", 390, 844, true, "light", true], ["compu-noche", 1440, 900, false, "dark", false], ["compu-dia", 1440, 900, false, "light", false]];
const SOLO = process.env.APARATO, MIOS = APARATOS.filter((a) => !SOLO || a[0] === SOLO);
const b = await chromium.launch(), cmp = await b.newPage(); let iguales = 0; const otros = [];
const toma = async (W, r, [, w, h, movil, tema, app]) => {
  const x = await b.newContext({ viewport: { width: w, height: h }, isMobile: movil, hasTouch: movil, colorScheme: tema, locale: "es-MX", timezoneId: "America/Tijuana", reducedMotion: "reduce", serviceWorkers: "block" });
  await x.addInitScript((app) => { Object.defineProperty(navigator, "connection", { value: { type: "cellular", saveData: false, addEventListener() {} } }); if (app) Object.defineProperty(navigator, "standalone", { value: true }); }, app);
  const p = await x.newPage(), t0 = Date.now(); await p.goto(W + r, { waitUntil: "load" }); await p.waitForTimeout(5000); await p.addStyleTag({ content: "*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}" }); await p.waitForTimeout(400);
  const s = await p.screenshot({ type: "png" }); await x.close(); if (Date.now() - t0 > 15000) console.log("LENTA", W, r, Math.round((Date.now() - t0) / 1000) + " s"); return s.toString("base64");
};
const dif = (a, c) => cmp.evaluate(async ([a, c]) => {
  const im = async (s) => { const i = new Image(); i.src = "data:image/png;base64," + s; await i.decode(); const k = document.createElement("canvas"); k.width = i.width; k.height = i.height; const g = k.getContext("2d"); g.drawImage(i, 0, 0); return g.getImageData(0, 0, k.width, k.height); };
  const p = await im(a), q = await im(c); let n = 0; for (let i = 0; i < p.data.length; i += 4) if (Math.abs(p.data[i] - q.data[i]) + Math.abs(p.data[i + 1] - q.data[i + 1]) + Math.abs(p.data[i + 2] - q.data[i + 2]) > 36) n++; return n / (p.data.length / 4) * 100;
}, [a, c]);
for (const ap of MIOS) { const todas = await Promise.all([0, 1, 2].map(async (k) => { const o = []; for (let i = k; i < RUTAS.length; i += 3) { const r = RUTAS[i], [x, y] = [await toma(A, r, ap), await toma(B, r, ap)]; o.push([r, x, y]); } return o; }));
  for (const [r, x, y] of todas.flat()) { const d = await dif(x, y); if (d < 0.05) { iguales++; continue; } otros.push([ap[0], r, d]); const n = `salida/${ap[0]}-${r.replace(/[^a-z0-9]+/gi, "-")}`; writeFileSync(n + "-antes.png", Buffer.from(x, "base64")); writeFileSync(n + "-ahora.png", Buffer.from(y, "base64")); } }
console.log(`IGUALES ${iguales} de ${RUTAS.length * MIOS.length}`); for (const [a, r, d] of otros) console.log("DISTINTA", a, r, d.toFixed(2) + "%"); await b.close();
