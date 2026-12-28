// Revisión mirando del video sin codificarlo: dibuja cuadros sueltos de cada escena y los junta en una sola imagen.
// Uso (playwright de npm, servidor de pruebas en el puerto 4000): node tests/revision/cuadros-video.mjs [torneo|liga] [segundos separados por coma]
import { chromium } from "playwright";
import fs from "fs";
const B = process.env.BASE || "http://localhost:4000/", O = process.env.SALIDA || "/tmp/revision/"; fs.mkdirSync(O, { recursive: true });
const alcance = process.argv[2] || "primera", ts = (process.argv[3] || "1.5,3.5,6,8,11,13,16,18.5,21,23.5,26,28.5,31,33.5").split(",").map(Number), tema = process.argv[4] || "dark";
const br = await chromium.launch(); const p = await br.newPage({ viewport: { width: 1400, height: 1000 }, colorScheme: tema });
const log = []; p.on("pageerror", (e) => log.push("ERR " + e.message)); p.on("console", (m) => m.type() === "error" && log.push("console " + m.text().slice(0, 300)));
await p.goto(B + "?modo=web#/w/inicio"); await p.waitForTimeout(2500);
log.push(await p.evaluate(async ({ ts, alcance }) => {
  const { archivo, torneos, torneo } = await import("/app/reforma/datos.js"), { armar, ULTIMA } = await import("/app/video/datos.js"), { escribir } = await import("/app/video/guion.js"), { preparar } = await import("/app/video/escenas.js");
  const L = await archivo(), Ts = (await Promise.all((await torneos()).map((t) => torneo(t.id)))).filter(Boolean);
  const R = armar({ L, Ts, alcance, jornada: alcance === "liga" ? ULTIMA : "Cuartos, ida" }); let t = 0; const E = escribir(R).map((e) => { const x = { ...e, desde: t, dura: 5, voz: null }; t += 5; return x; });
  const d = await preparar(R, E, { ancho: 540, alto: 960 }), out = [], caja = document.createElement("div");
  caja.style.cssText = "position:fixed;inset:0;z-index:99999;background:#333;display:flex;flex-wrap:wrap;gap:4px;align-content:flex-start;padding:4px"; document.body.append(caja);
  for (const s of ts) { try { d.dibujar(s); } catch (e) { out.push("falla en " + s + ": " + e.stack); } const c = document.createElement("canvas"); c.width = 190; c.height = 338; c.getContext("2d").drawImage(d.lienzo, 0, 0, 190, 338); caja.append(c); }
  return "escenas: " + E.map((e) => e.tipo).join(",") + "\n" + out.join("\n");
}, { ts, alcance }));
await p.screenshot({ path: O + "cuadros.png" }); fs.writeFileSync(O + "cuadros.txt", log.join("\n")); console.log(log.join("\n")); await br.close();
