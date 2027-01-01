// Convierte los cuadros y el audio en un archivo MP4, dentro del celular. No sube nada a ningún lado.
// Camino principal: Mediabunny (licencia MPL-2.0) con el codificador del propio aparato (WebCodecs): rápido y con buena calidad.
// Respaldo: la grabadora del navegador (MediaRecorder), que tarda lo mismo que dura el video.
// Si ninguno se puede, lo dice: quien llama ofrece la imagen de siempre.
// Las dos piezas por esm.sh, fijas en la misma versión, para que el codificador AAC se registre en la misma copia de Mediabunny.
const MB = "https://esm.sh/mediabunny@1.66.8";
// AAC hecho con libavcodec en WebAssembly (MPL-2.0; la parte de FFmpeg es LGPL-2.1, que permite vender). Solo se baja si el aparato no trae AAC propio.
const AAC = "https://esm.sh/@mediabunny/aac-encoder@1.66.8?deps=mediabunny@1.66.8";

// Las deja guardadas en el aparato, para armar el video también sin internet (app/sinred.js).
export const piezas = () => Promise.all([import(/* @vite-ignore */ MB), import(/* @vite-ignore */ AAC)]);

export class Cancelado extends Error { constructor() { super("cancelado"); this.name = "Cancelado"; } }
// Que se vea limpio en pantalla completa: con menos peso, el humo, el fuego y lo oscuro salen en cuadritos.
// 6 Mbps a 1080x1920 (unos 22 MB por cada 30 s) y proporcional en otros tamaños; los de más de 75 s van a 4.5 para que se puedan mandar. Nunca menos de 2.5. Audio a 128 kbps.
export const pesoVideo = (w, h, dura = 0) => Math.round(Math.max(2.5e6, (dura > 75 ? 4.5e6 : 6e6) * Math.sqrt((w * h) / (1080 * 1920))));
const AUDIO_BPS = 128e3;
// Un respiro para la pantalla. Con la página tapada (otra aplicación adelante) los relojes del navegador van a uno por segundo: ahí se usa un mensaje, que no se frena
const canal = typeof MessageChannel === "function" ? new MessageChannel() : null, turno = () => new Promise((ok) => { if (canal && typeof document !== "undefined" && document.hidden) { canal.port1.onmessage = () => ok(); canal.port2.postMessage(0); } else setTimeout(ok, 0); });
const para = (s) => { if (s && s.aborted) throw new Cancelado(); };

export function puede() {
  const wc = typeof VideoEncoder === "function", mr = typeof MediaRecorder === "function" && typeof HTMLCanvasElement !== "undefined" && !!HTMLCanvasElement.prototype.captureStream;
  return { wc, mr, alguno: wc || mr };
}

// dibujar(t) pinta el cuadro del segundo t en "lienzo" (puede tardarse: si devuelve una promesa, se espera). audio: AudioBuffer (o null). avance(0..1).
export async function crear({ lienzo, dibujar, dura, fps = 30, audio = null, avance = () => {}, senal, respira = 6, equipo = null }) {
  const p = puede(); let error = null;
  if (equipo) try { return await entreVarios({ lienzo, dibujar, dura, fps, audio, avance, senal, respira, equipo }); } catch (e) { if (e instanceof Cancelado) throw e; console.warn("entre varios no se pudo:", e); }
  if (p.wc) { try { return await conMediabunny({ lienzo, dibujar, dura, fps, audio, avance, senal, respira }); } catch (e) { if (e instanceof Cancelado) throw e; error = e; console.warn("Mediabunny no pudo:", e); } }
  if (p.mr) return grabadora({ lienzo, dibujar, dura, fps, audio, avance, senal });
  throw error || new Error("Este navegador no puede crear videos.");
}

const abreAudio = async (M, out, audio) => {
  if (!audio) return null;
  // AAC primero: es el que aceptan Facebook, WhatsApp e iPhone sin problema. Si el aparato no lo trae, se usa el de WebAssembly.
  const op = { numberOfChannels: audio.numberOfChannels, sampleRate: audio.sampleRate };
  if (!(await M.canEncodeAudio("aac", op))) { try { (await import(/* @vite-ignore */ AAC)).registerAacEncoder(); } catch (e) { console.warn("AAC de respaldo no cargó:", e); } }
  const ac = await M.getFirstEncodableAudioCodec(["aac", "opus"].filter((c) => out.format.getSupportedAudioCodecs().includes(c)), op);
  if (!ac) return null; const as = new M.AudioBufferSource({ codec: ac, bitrate: AUDIO_BPS }); out.addAudioTrack(as); return { as, ac };
};
const abreVideo = async (M, out, lienzo, dura, mas = {}) => {
  const vc = await M.getFirstEncodableVideoCodec(["avc", "hevc", "vp9", "av1"].filter((c) => out.format.getSupportedVideoCodecs().includes(c)), { width: lienzo.width, height: lienzo.height }); if (!vc) throw new Error("sin codificador de video");
  return { vc, vs: new M.CanvasSource(lienzo, { codec: vc, bitrate: pesoVideo(lienzo.width, lienzo.height, dura), keyFrameInterval: 2, latencyMode: "quality", ...mas }) };
};

async function conMediabunny({ lienzo, dibujar, dura, fps, audio, avance, senal, respira = 6 }) {
  const M = await import(/* @vite-ignore */ MB); para(senal);
  const out = new M.Output({ format: new M.Mp4OutputFormat({ fastStart: "in-memory" }), target: new M.BufferTarget() });
  const { vc, vs } = await abreVideo(M, out, lienzo, dura); out.addVideoTrack(vs, { frameRate: fps });
  const a = await abreAudio(M, out, audio);
  await out.start();
  const n = Math.round(dura * fps);
  for (let i = 0; i < n; i++) {
    para(senal); const t = i / fps, d = dibujar(t); if (d && d.then) await d; await vs.add(t, 1 / fps);
    if (i % respira === 0) { avance(i / n * .97); await turno(); } // deja respirar a la pantalla (el automático, más seguido)
  }
  if (a) await a.as.add(audio);
  vs.close(); if (a) a.as.close(); para(senal);
  await out.finalize(); avance(1);
  return { blob: new Blob([out.target.buffer], { type: "video/mp4" }), ext: "mp4", via: "mediabunny", codec: vc, audio: !!a, audioCodec: a && a.ac };
}

// ---------- entre varias páginas a la vez (solo en la nube: app/video/nube-obra.js) ----------
// Un tramo del video, del cuadro de al cuadro a, ya codificado: { vc, cfg, P: [{ b, clave, t, d }] }
export async function tramo({ lienzo, dibujar, dura, fps = 30, de, a, cada = () => {} }) {
  const M = await import(/* @vite-ignore */ MB), P = []; let cfg = null; const out = new M.Output({ format: new M.Mp4OutputFormat({ fastStart: false }), target: new M.NullTarget() });
  const { vc, vs } = await abreVideo(M, out, lienzo, dura, { onEncodedPacket: (p, m) => { if (m && m.decoderConfig) cfg = m.decoderConfig; P.push({ b: p.data.slice(), clave: p.type === "key", t: p.timestamp, d: p.duration }); } }); out.addVideoTrack(vs, { frameRate: fps }); await out.start();
  for (let i = de; i < a; i++) { const d = dibujar(i / fps); if (d && d.then) await d; await vs.add((i - de) / fps, 1 / fps); cada(); if (i % 3 === 0) await turno(); }
  vs.close(); await out.finalize(); if (!P.length || P.length !== a - de || !P[0].clave || !cfg) throw new Error("tramo incompleto");
  return { vc, cfg: { codec: cfg.codec, codedWidth: cfg.codedWidth, codedHeight: cfg.codedHeight, colorSpace: cfg.colorSpace && { primaries: cfg.colorSpace.primaries, transfer: cfg.colorSpace.transfer, matrix: cfg.colorSpace.matrix, fullRange: cfg.colorSpace.fullRange }, description: cfg.description ? new Uint8Array(cfg.description.buffer || cfg.description).slice() : undefined }, P };
}
// equipo.reparte(tramos, hazlo, cada): hace todos los tramos entre las páginas que haya (la mía con hazlo) y los devuelve en orden
async function entreVarios({ lienzo, dibujar, dura, fps, audio, avance, senal, equipo }) {
  const M = await import(/* @vite-ignore */ MB), n = Math.round(dura * fps), L = Math.max(1, Math.round(n / (fps * 6))), B = Array.from({ length: L }, (_, k) => [Math.round(n * k / L), Math.round(n * (k + 1) / L)]); let hechos = 0;
  const R = await equipo.reparte(B, ([de, a], cada) => tramo({ lienzo, dibujar: (t) => { para(senal); return dibujar(t); }, dura, fps, de, a, cada }), (m) => { hechos += m; avance(hechos / n * .97); }); para(senal);
  const igual = (x, y) => String(x.cfg.description) === String(y.cfg.description) && x.cfg.codec === y.cfg.codec; if (!R.every((r) => igual(r, R[0]))) throw new Error("los tramos no casan");
  const out = new M.Output({ format: new M.Mp4OutputFormat({ fastStart: "in-memory" }), target: new M.BufferTarget() }), vs = new M.EncodedVideoPacketSource(R[0].vc); out.addVideoTrack(vs, { frameRate: fps }); const au = await abreAudio(M, out, audio); await out.start();
  const s = au ? au.as.add(audio) : null; for (let k = 0; k < L; k++) for (const p of R[k].P) await vs.add(new M.EncodedPacket(p.b, p.clave ? "key" : "delta", p.t + B[k][0] / fps, 1 / fps), { decoderConfig: R[0].cfg });
  await s; vs.close(); if (au) au.as.close(); await out.finalize(); avance(1);
  return { blob: new Blob([out.target.buffer], { type: "video/mp4" }), ext: "mp4", via: "entre varios", codec: R[0].vc, audio: !!au, audioCodec: au && au.ac };
}

async function grabadora({ lienzo, dibujar, dura, fps, audio, avance, senal }) {
  const tipos = ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"], tipo = tipos.find((t) => MediaRecorder.isTypeSupported(t)) || "";
  // captureStream(0) + requestFrame: cada cuadro dibujado entra al video (algunos navegadores no capturan un lienzo que no se ve)
  const d0 = dibujar(0); if (d0 && d0.then) await d0; const vid = lienzo.captureStream(0), pistas = [...vid.getVideoTracks()], cuadro = () => { const v = pistas[0]; if (v && v.requestFrame) v.requestFrame(); }; let ac = null, src = null;
  if (audio) { ac = new AudioContext({ sampleRate: audio.sampleRate }); const dest = ac.createMediaStreamDestination(); src = ac.createBufferSource(); src.buffer = audio; src.connect(dest); pistas.push(...dest.stream.getAudioTracks()); }
  const rec = new MediaRecorder(new MediaStream(pistas), { mimeType: tipo || undefined, videoBitsPerSecond: pesoVideo(lienzo.width, lienzo.height, dura), audioBitsPerSecond: AUDIO_BPS }), partes = [];
  rec.ondataavailable = (e) => e.data.size && partes.push(e.data);
  const listo = new Promise((ok) => (rec.onstop = ok));
  rec.start(500); if (src) { await ac.resume(); src.start(); }
  const t0 = performance.now(); let parado = false;
  await new Promise((ok, no) => {
    const paso = async () => {
      if (senal && senal.aborted) { parado = true; return no(new Cancelado()); }
      const t = (performance.now() - t0) / 1000; if (t >= dura) return ok();
      const d = dibujar(t); if (d && d.then) await d; cuadro(); avance(t / dura * .97); requestAnimationFrame(() => paso().catch(no));
    };
    requestAnimationFrame(() => paso().catch(no));
  }).finally(() => { try { rec.stop(); } catch (e) { /* ya paró */ } if (ac) ac.close(); });
  await listo; if (parado) throw new Cancelado(); avance(1);
  const t = rec.mimeType || tipo || "video/webm";
  return { blob: new Blob(partes, { type: t }), ext: /mp4/.test(t) ? "mp4" : "webm", via: "grabadora", codec: t, audio: !!audio };
}
