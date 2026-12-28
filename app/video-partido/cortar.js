// Corta las jugadas y arma los resúmenes, dentro del celular. Usa Mediabunny (la misma pieza que ya arma el video de la jornada; licencia MPL-2.0).
// Si lo grabado ya viene en H.264, el clip se saca copiando el pedazo tal cual: tarda un segundo y no pierde calidad. Si no, se vuelve a codificar.
import { dePartido, blobDe, poner, traer } from "./guardado.js";
import { ventana, TIPOS } from "./marcas.js";
const MB = "https://esm.sh/mediabunny@1.66.8", AAC = "https://esm.sh/@mediabunny/aac-encoder@1.66.8?deps=mediabunny@1.66.8";
const pieza = () => import(/* @vite-ignore */ MB);
async function conAAC(M, op) { if (!(await M.canEncodeAudio("aac", op))) { try { (await import(/* @vite-ignore */ AAC)).registerAacEncoder(); } catch (e) { console.warn("AAC de respaldo:", e); } } return M.getFirstEncodableAudioCodec(["aac", "opus"], op); }

// El tramo donde cabe la ventana [a, b]; si no cabe completa en ninguno, el que más tenga de ella.
export function tramoDe(ts, a, b, ahora = Date.now()) { let mejor = null, m = 0; for (const t of ts) { const h = t.hasta || ahora, j = Math.min(b, h) - Math.max(a, t.desde), centro = Math.min((a + b) / 2 - t.desde, h - (a + b) / 2); if (j > m + 500 || (Math.abs(j - m) <= 500 && mejor && centro > mejor.centro)) { mejor = { t, centro }; m = Math.max(m, j); } } return mejor && m > 1500 ? mejor.t : null; }

// Saca de un video (Blob o archivo) lo que va del segundo a al b. Devuelve { blob, dura, copia }.
export async function cortar(blob, a, b, { siempre = false } = {}) {
  const M = await pieza(), en = new M.Input({ formats: M.ALL_FORMATS, source: new M.BlobSource(blob) });
  try {
    const v = await en.getPrimaryVideoTrack(), s = await en.getPrimaryAudioTrack(); if (!v) throw new Error("cortar:sin video"); const cero = await v.getFirstTimestamp(), A = Math.max(0, a) + cero, B = b + cero, cod = await v.getCodec();
    if (cod !== "avc" || siempre) return await recodifica(M, en, s, A, B);
    const sal = new M.Output({ format: new M.Mp4OutputFormat({ fastStart: "in-memory" }), target: new M.BufferTarget() }), pv = new M.EncodedPacketSink(v), ini = (await pv.getKeyPacket(A)) || (await pv.getFirstKeyPacket()); if (!ini) throw new Error("cortar:sin cuadros");
    const t0 = ini.timestamp, fv = new M.EncodedVideoPacketSource("avc"), meta = { decoderConfig: await v.getDecoderConfig() }; sal.addVideoTrack(fv, { rotation: await v.getRotation() }); let fa = null, op = null, codA = s && (await s.getCodec());
    if (s) { if (codA === "aac") { fa = new M.EncodedAudioPacketSource("aac"); sal.addAudioTrack(fa); } else { op = { numberOfChannels: await s.getNumberOfChannels(), sampleRate: await s.getSampleRate() }; const c = await conAAC(M, op); if (c) { fa = new M.AudioSampleSource({ codec: c, bitrate: 128e3 }); sal.addAudioTrack(fa); } } }
    await sal.start(); let fin = t0;
    const ponV = async () => { let uno = true; for await (const p of pv.packets(ini)) { if (p.timestamp > B) break; await fv.add(p.clone({ timestamp: Math.max(0, p.timestamp - t0) }), uno ? meta : undefined); uno = false; fin = Math.max(fin, p.timestamp + p.duration); } fv.close(); };
    const ponA = async () => { if (!fa) return; if (codA === "aac") { const pa = new M.EncodedPacketSink(s), m2 = { decoderConfig: await s.getDecoderConfig() }; let p = await pa.getPacket(t0), uno = true; if (!p) p = await pa.getFirstPacket(); if (p) for await (const x of pa.packets(p)) { if (x.timestamp > B) break; if (x.timestamp < t0) continue; await fa.add(x.clone({ timestamp: x.timestamp - t0 }), uno ? m2 : undefined); uno = false; } }
      else for await (const x of new M.AudioSampleSink(s).samples(t0, B)) { if (x.timestamp >= t0) { x.setTimestamp(x.timestamp - t0); await fa.add(x); } x.close(); } fa.close(); };
    await Promise.all([ponV(), ponA()]); await sal.finalize();
    return { blob: new Blob([sal.target.buffer], { type: "video/mp4" }), dura: fin - t0, copia: true, previo: A - t0 };
  } finally { en.dispose && en.dispose(); }
}
async function recodifica(M, en, s, A, B) {
  const sal = new M.Output({ format: new M.Mp4OutputFormat({ fastStart: "in-memory" }), target: new M.BufferTarget() }); if (s) await conAAC(M, { numberOfChannels: await s.getNumberOfChannels(), sampleRate: await s.getSampleRate() });
  const c = await M.Conversion.init({ input: en, output: sal, trim: { start: A, end: B }, video: { codec: "avc", height: Math.min(1080, await (await en.getPrimaryVideoTrack()).getDisplayHeight()), fit: "contain", bitrate: M.QUALITY_HIGH }, audio: { codec: "aac" } }); await c.execute();
  return { blob: new Blob([sal.target.buffer], { type: "video/mp4" }), dura: B - A, copia: false, previo: 0 };
}
export async function foto(blob, t) { const M = await pieza(), en = new M.Input({ formats: M.ALL_FORMATS, source: new M.BlobSource(blob) }); try { const v = await en.getPrimaryVideoTrack(), cero = await v.getFirstTimestamp(), w = await new M.CanvasSink(v, { width: 640 }).getCanvas(cero + t); if (!w) return null; const c = document.createElement("canvas"); c.width = w.canvas.width; c.height = w.canvas.height; c.getContext("2d").drawImage(w.canvas, 0, 0); return c.toDataURL("image/jpeg", .82); } catch (e) { return null; } finally { en.dispose && en.dispose(); } }

// El clip de una marca, desde lo que grabó este celular o desde un video traído de otra cámara ({ archivo, desde }: a qué hora empieza ese video).
export async function clipDe(m, { partido, archivo = null, desde = 0 } = {}) {
  let b = archivo, base = desde; const [a, z] = ventana(m);
  if (!b) { const t = tramoDe(await dePartido("tramos", partido), a, z); if (!t) return null; b = await blobDe(t); base = t.desde; }
  if (z <= base) return null; const r = await cortar(b, (a - base) / 1000, (z - base) / 1000); if (r.dura < 1) return null;
  const c = { id: m.id, partido, marca: m.id, tipo: m.tipo, blob: r.blob, dura: r.dura, peso: r.blob.size, copia: r.copia, creado: Date.now(), poster: await foto(r.blob, Math.min(r.dura - .2, TIPOS[m.tipo].antes + r.previo)) };
  await poner("clips", c); return c;
}

// El partido completo en un solo archivo: pega los tramos copiando los cuadros, sin repetir lo encimado. escribe: a dónde (un archivo del celular o la memoria).
export async function completo(partido, { escribe = null, avance = () => {} } = {}) {
  const M = await pieza(), ts = (await dePartido("tramos", partido)).filter((t) => t.desde).sort((a, b) => a.desde - b.desde); if (!ts.length) return null;
  const destino = escribe ? new M.StreamTarget(escribe) : new M.BufferTarget(), sal = new M.Output({ format: new M.Mp4OutputFormat({ fastStart: escribe ? false : "in-memory" }), target: destino }); let fv = null, fa = null, codA = null, op = null, T = 0, listo = 0;
  for (let i = 0; i < ts.length; i++) {
    const en = new M.Input({ formats: M.ALL_FORMATS, source: new M.BlobSource(await blobDe(ts[i])) }); try {
      const v = await en.getPrimaryVideoTrack(), s = await en.getPrimaryAudioTrack(); if (!v) continue; if ((await v.getCodec()) !== "avc") throw new Error("completo:formato");
      const pv = new M.EncodedPacketSink(v), cero = await v.getFirstTimestamp(), falta = i && listo > ts[i].desde ? (listo - ts[i].desde) / 1000 : 0; let ini = await pv.getKeyPacket(cero + falta); if (!ini) ini = await pv.getFirstKeyPacket(); if (!ini) continue; if (ini.timestamp < cero + falta - .05) ini = (await pv.getNextKeyPacket(ini)) || ini; const t0 = ini.timestamp;
      if (!fv) { fv = new M.EncodedVideoPacketSource("avc"); sal.addVideoTrack(fv); if (s) { codA = await s.getCodec(); if (codA === "aac") fa = new M.EncodedAudioPacketSource("aac"); else { op = { numberOfChannels: await s.getNumberOfChannels(), sampleRate: await s.getSampleRate() }; const c = await conAAC(M, op); if (c) fa = new M.AudioSampleSource({ codec: c, bitrate: 128e3 }); } if (fa) sal.addAudioTrack(fa); } await sal.start(); }
      let uno = true, fin = T; const mv = { decoderConfig: await v.getDecoderConfig() };
      await Promise.all([(async () => { for await (const p of pv.packets(ini)) { await fv.add(p.clone({ timestamp: T + Math.max(0, p.timestamp - t0) }), uno ? mv : undefined); uno = false; fin = Math.max(fin, T + p.timestamp - t0 + p.duration); } })(),
        (async () => { if (!fa || !s) return; if (codA === "aac") { const pa = new M.EncodedPacketSink(s), ma = { decoderConfig: await s.getDecoderConfig() }; let p = (await pa.getPacket(t0)) || (await pa.getFirstPacket()), u = true; if (p) for await (const x of pa.packets(p)) { if (x.timestamp < t0) continue; await fa.add(x.clone({ timestamp: T + x.timestamp - t0 }), u ? ma : undefined); u = false; } } else for await (const x of new M.AudioSampleSink(s).samples(t0)) { if (x.timestamp >= t0) { x.setTimestamp(T + x.timestamp - t0); await fa.add(x); } x.close(); } })()]);
      T = fin; listo = ts[i].hasta || Date.now(); avance((i + 1) / ts.length);
    } finally { en.dispose && en.dispose(); }
  }
  if (!fv) return null; fv.close(); if (fa) fa.close(); await sal.finalize(); return { dura: T, blob: escribe ? null : new Blob([sal.target.buffer], { type: "video/mp4" }) };
}

// Resumen: portada con el nombre, y las jugadas una tras otra con su letrero. Sirve para el partido y para las jugadas de un jugador.
export async function resumen(clips, { titulo, sub = "", letrero = () => "", ancho = 1280, alto = 720, avance = () => {}, senal } = {}) {
  const M = await pieza(), c = document.createElement("canvas"); c.width = ancho; c.height = alto; const g = c.getContext("2d", { alpha: false }), sal = new M.Output({ format: new M.Mp4OutputFormat({ fastStart: "in-memory" }), target: new M.BufferTarget() }), fps = 30, vc = await M.getFirstEncodableVideoCodec(["avc", "vp9"], { width: ancho, height: alto }); if (!vc) throw new Error("resumen:codificador");
  const fv = new M.CanvasSource(c, { codec: vc, bitrate: M.QUALITY_HIGH, keyFrameInterval: 2 }), op = { numberOfChannels: 2, sampleRate: 48000 }, ca = await conAAC(M, op), fa = ca ? new M.AudioBufferSource({ codec: ca, bitrate: 128e3 }) : null; sal.addVideoTrack(fv, { frameRate: fps }); if (fa) sal.addAudioTrack(fa); await sal.start();
  let T = 0, sT = 0; const F = (px) => `italic 900 ${px}px Archivo, "Arial Black", sans-serif`, k = alto / 720, calla = async (s) => { if (!fa || s <= 0) return; await fa.add(new AudioBuffer({ length: Math.max(1, Math.round(s * 48000)), numberOfChannels: 2, sampleRate: 48000 })); sT += s; };
  const franjas = (y, h, x, w) => [["#ff7800", 0, .36], ["#fff", .38, .26], ["#2038ff", .66, .34]].forEach(([col, a, b]) => { g.fillStyle = col; g.fillRect(x + w * a, y, w * b, h); });
  const parte = (t, max, px) => { g.font = F(px); const o = [""]; String(t).toUpperCase().split(" ").forEach((p) => { const l = (o[o.length - 1] + " " + p).trim(); if (g.measureText(l).width <= max || !o[o.length - 1]) o[o.length - 1] = l; else o.push(p); }); return o; };
  const portada = (p) => { g.fillStyle = "#050506"; g.fillRect(0, 0, ancho, alto); const gr = g.createLinearGradient(0, 0, ancho, alto); gr.addColorStop(0, "rgba(0,24,214,.55)"); gr.addColorStop(.6, "rgba(0,24,214,0)"); g.fillStyle = gr; g.fillRect(0, 0, ancho, alto); const e = 1 - Math.pow(1 - Math.min(1, p * 2.2), 3); g.textAlign = "left"; g.textBaseline = "alphabetic"; const L = parte(titulo, ancho * .84, 78 * k); g.globalAlpha = e; g.fillStyle = "#fff"; L.forEach((l, i) => g.fillText(l, ancho * .08 - (1 - e) * 60 * k, alto * .5 + (i - (L.length - 1) / 2) * 84 * k)); const y = alto * .5 + ((L.length - 1) / 2) * 84 * k + 26 * k; franjas(y, 9 * k, ancho * .08, ancho * .5 * e); g.font = `700 ${30 * k}px Archivo, sans-serif`; g.fillStyle = "#d6d6de"; g.fillText(sub, ancho * .08, y + 54 * k); g.globalAlpha = 1; };
  for (let i = 0; i < fps * 2.2; i++) { portada(i / (fps * 2.2)); await fv.add(T, 1 / fps); T += 1 / fps; } await calla(T);
  for (let n = 0; n < clips.length; n++) {
    const cl = clips[n], en = new M.Input({ formats: M.ALL_FORMATS, source: new M.BlobSource(cl.blob) }); try {
      const v = await en.getPrimaryVideoTrack(), s = await en.getPrimaryAudioTrack(), cero = await v.getFirstTimestamp(), dura = Math.min(cl.dura, 14), quita = Math.max(0, cl.dura - 14) * .6, tx = letrero(cl), ini = T; let i = 0; const tiempos = (function* () { for (let q = 0; q < Math.floor(dura * fps); q++) yield cero + quita + q / fps; })();
      for await (const w of new M.CanvasSink(v, { width: ancho, height: alto, fit: "cover", poolSize: 2 }).canvasesAtTimestamps(tiempos)) { if (senal && senal.aborted) throw new Error("cancelado"); if (w) g.drawImage(w.canvas, 0, 0); if (tx) { const p = Math.min(1, i / 10), q = i / fps > dura - .4 ? (dura - i / fps) / .4 : 1; g.globalAlpha = p * Math.max(0, q); g.font = F(34 * k); const W = g.measureText(tx.toUpperCase()).width + 56 * k; g.fillStyle = "#0a0a0e"; g.fillRect(0, alto - 128 * k, W, 66 * k); franjas(alto - 58 * k, 7 * k, 0, W); g.fillStyle = "#fff"; g.textAlign = "left"; g.textBaseline = "middle"; g.fillText(tx.toUpperCase(), 28 * k, alto - 94 * k); g.globalAlpha = 1; }
        await fv.add(T, 1 / fps); T += 1 / fps; if (++i % 15 === 0) { avance((n + i / (dura * fps)) / clips.length); await new Promise((ok) => setTimeout(ok, 0)); } }
      if (fa) { let puesto = 0; if (s) { const oc = new OfflineAudioContext(2, Math.max(1, Math.round((T - ini) * 48000)), 48000); for await (const { buffer, timestamp } of new M.AudioBufferSink(s).buffers(cero + quita, cero + quita + dura)) { const nodo = oc.createBufferSource(); nodo.buffer = buffer; nodo.connect(oc.destination); nodo.start(Math.max(0, timestamp - cero - quita)); } const b = await oc.startRendering(); await fa.add(b); puesto = b.duration; sT += puesto; } await calla(T - sT); }
    } finally { en.dispose && en.dispose(); }
  }
  fv.close(); if (fa) fa.close(); await sal.finalize(); avance(1); return { blob: new Blob([sal.target.buffer], { type: "video/mp4" }), dura: T, codec: vc };
}
export const clip = (id) => traer("clips", id);
