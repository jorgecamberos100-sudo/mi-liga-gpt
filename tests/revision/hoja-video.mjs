// Revisión mirando de un MP4 ya hecho: lo abre con Mediabunny (WebCodecs, como el celular) y junta cuadros en una imagen.
// Uso: node tests/revision/hoja-video.mjs ruta.mp4 [cuadros=12] → SALIDA/hoja.png
import { chromium } from "playwright";
import fs from "fs";
const B = process.env.BASE || "http://localhost:4000/", O = process.env.SALIDA || "/tmp/revision/", f = process.argv[2], n = +(process.argv[3] || 12);
const br = await chromium.launch(); const p = await br.newPage({ viewport: { width: 1400, height: 1000 } });
const log = []; p.on("pageerror", (e) => log.push("ERR " + e.message));
await p.route("**/__video.mp4", (r) => r.fulfill({ body: fs.readFileSync(f), contentType: "video/mp4" }));
await p.goto(B + "?modo=web#/w/inicio"); await p.waitForTimeout(800);
log.push(await p.evaluate(async (n) => {
  const M = await import("https://cdn.jsdelivr.net/npm/mediabunny@1.66.8/dist/bundles/mediabunny.min.mjs");
  const blob = await (await fetch("/__video.mp4")).blob(), inp = new M.Input({ source: new M.BlobSource(blob), formats: M.ALL_FORMATS });
  const dur = await inp.computeDuration(), vt = await inp.getPrimaryVideoTrack(), at = await inp.getPrimaryAudioTrack();
  const info = `dura ${dur.toFixed(1)} s · video ${vt && vt.codec} ${vt && vt.displayWidth}x${vt && vt.displayHeight} · audio ${at ? at.codec + " " + at.numberOfChannels + "ch" : "sin audio"} · ${Math.round(blob.size / 1024)} KB`;
  const sink = new M.CanvasSink(vt, { width: 190, height: 338, fit: "fill" }), caja = document.createElement("div");
  caja.style.cssText = "position:fixed;inset:0;z-index:99999;background:#333;display:flex;flex-wrap:wrap;gap:4px;align-content:flex-start;padding:4px;color:#ff0;font:11px sans-serif"; document.body.append(caja);
  for (let i = 0; i < n; i++) { const t = dur * (i + .5) / n, w = await sink.getCanvas(t), d = document.createElement("div"); if (w) d.append(w.canvas); d.append(t.toFixed(1) + " s"); caja.append(d); }
  return info;
}, n));
await p.screenshot({ path: O + "hoja.png" }); console.log(log.join("\n")); await br.close();
