// Sonda: ¿qué camino usa este navegador para crear el video y si la voz carga? (playwright de npm, servidor de pruebas en el puerto 4000)
import { chromium } from "playwright";
const B = process.env.BASE || "http://localhost:4000/";
const br = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] }); const p = await br.newPage();
const log = []; p.on("pageerror", (e) => log.push("ERR " + e.message)); p.on("console", (m) => (m.type() === "error" || m.type() === "warning") && log.push(m.type() + " " + m.text().slice(0, 400)));
await p.goto(B + "?modo=web#/w/inicio"); await p.waitForTimeout(1500);
log.push(await p.evaluate(async (voz) => {
  const out = [], c = await import("/app/video/codificar.js"); out.push("puede " + JSON.stringify(c.puede()));
  try {
    const M = await import("https://cdn.jsdelivr.net/npm/mediabunny@1.66.8/dist/bundles/mediabunny.min.mjs"); out.push("mediabunny cargó");
    const o = new M.Output({ format: new M.Mp4OutputFormat(), target: new M.BufferTarget() });
    out.push("video mp4: " + o.format.getSupportedVideoCodecs() + " → " + (await M.getFirstEncodableVideoCodec(o.format.getSupportedVideoCodecs(), { width: 1080, height: 1920 })));
    out.push("audio mp4: " + o.format.getSupportedAudioCodecs() + " → " + (await M.getFirstEncodableAudioCodec(["aac", "opus"], { numberOfChannels: 2, sampleRate: 48000 })));
  } catch (e) { out.push("mediabunny falló: " + e.message); }
  const lz = document.createElement("canvas"); lz.width = 360; lz.height = 640; const x = lz.getContext("2d");
  const dib = (t) => { x.fillStyle = "#123"; x.fillRect(0, 0, 360, 640); x.fillStyle = "#f80"; x.fillRect(t * 100, 300, 60, 60); };
  try { const oc = new OfflineAudioContext(2, 48000 * 2, 48000), os = oc.createOscillator(); os.connect(oc.destination); os.start(); const audio = await oc.startRendering();
    const t0 = performance.now(), r = await c.crear({ lienzo: lz, dibujar: dib, dura: 2, audio }); out.push(`crear: ${r.via} ${r.codec} audio ${r.audioCodec} ${Math.round(r.blob.size / 1024)} KB en ${Math.round(performance.now() - t0)} ms`); } catch (e) { out.push("crear falló: " + e.message); }
  if (voz) { try { const v = await import("/app/video/voz.js"); out.push("voz disponible " + (await v.disponible())); const t0 = performance.now(); await v.preparar((q) => {}); const b = await v.decir("Hola, este es el resumen de la jornada en la Liga Reforma."); out.push(`voz: ${b ? Math.round(b.size / 1024) + " KB " + b.type : "nada"} en ${Math.round(performance.now() - t0)} ms`); } catch (e) { out.push("voz falló: " + (e.stack || e.message).slice(0, 600)); } }
  return out.join("\n");
}, process.argv[2] === "voz"));
console.log(log.join("\n")); await br.close();
