// Codificación en el navegador, sin nube: Mediabunny (CDN, carga diferida)
// produce MP4 avc/aac vía WebCodecs; si el navegador no puede, respaldo
// MediaRecorder en tiempo real; si tampoco, se entrega la imagen y un aviso
// claro. La imagen (portada) siempre se genera.
// Mediabunny: MPL-2.0 (ver docs/VIDEO-RESUMEN.md). Ojo: el AAC puede depender
// de que el navegador sepa codificarlo; si no, este módulo cae al respaldo.

const CDN = "https://cdn.jsdelivr.net/npm/mediabunny@1.66.2/+esm";
export const FPS = 30;
const cancelado = (signal) => signal && signal.aborted;
const pausa = () => new Promise((r) => setTimeout(r, 0));

async function conMediabunny({ canvas, plan, pintar, audioBuffer, signal, onProgress }) {
  const M = await import(/* @vite-ignore */ CDN);
  if (!M.Output || !M.CanvasSource) throw new Error("Mediabunny no cargó completo");
  const output = new M.Output({ format: new M.Mp4OutputFormat({ fastStart: "in-memory" }),
                                target: new M.BufferTarget() });
  const video = new M.CanvasSource(canvas, { codec: "avc", bitrate: 6_000_000, keyFrameInterval: 2 });
  output.addVideoTrack(video, { frameRate: FPS });
  let audio = null;
  if (audioBuffer) {
    audio = new M.AudioBufferSource({ codec: "aac", bitrate: 160_000 });
    output.addAudioTrack(audio);
  }
  await output.start();
  try {
    if (audio) await audio.add(audioBuffer);
    const cuadros = Math.round(plan.total * FPS);
    for (let i = 0; i < cuadros; i++) {
      if (cancelado(signal)) throw new DOMException("Cancelado", "AbortError");
      pintar(i / FPS);
      await video.add(i / FPS, 1 / FPS);
      if (i % 15 === 0) { onProgress({ fase: "video", hecho: i, total: cuadros,
        detalle: `Armando el MP4… ${Math.round(i * 100 / cuadros)}%` }); await pausa(); }
    }
    await output.finalize();
  } catch (e) { try { await output.cancel(); } catch { /* ya cerrado */ } throw e; }
  const buffer = output.target.buffer;
  if (!buffer || !buffer.byteLength) throw new Error("El MP4 salió vacío");
  return new Blob([buffer], { type: "video/mp4" });
}

async function conMediaRecorder({ canvas, plan, pintar, audioBuffer, signal, onProgress }) {
  if (typeof MediaRecorder === "undefined" || !canvas.captureStream)
    throw new Error("Este navegador no puede grabar video (sin MediaRecorder)");
  const tipos = ["video/mp4;codecs=avc1,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm"];
  const mime = tipos.find((t) => { try { return MediaRecorder.isTypeSupported(t); } catch { return false; } });
  if (!mime) throw new Error("Este navegador no ofrece un formato de video grabable");
  const stream = canvas.captureStream(FPS);
  let ctx = null, fuente = null;
  if (audioBuffer) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    const dest = ctx.createMediaStreamDestination();
    fuente = ctx.createBufferSource(); fuente.buffer = audioBuffer;
    fuente.connect(dest); dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
  }
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 6_000_000 });
  const pedazos = []; rec.ondataavailable = (e) => e.data.size && pedazos.push(e.data);
  const fin = new Promise((ok, mal) => { rec.onstop = ok; rec.onerror = () => mal(new Error("La grabación falló")); });
  rec.start(250); if (fuente) fuente.start();
  const t0 = performance.now();
  try {
    for (;;) {
      if (cancelado(signal)) throw new DOMException("Cancelado", "AbortError");
      const t = (performance.now() - t0) / 1000;
      if (t >= plan.total) break;
      pintar(t);
      onProgress({ fase: "video", hecho: t, total: plan.total,
        detalle: `Grabando el video en tiempo real… ${Math.round(t)} de ${Math.round(plan.total)} s` });
      await new Promise((r) => requestAnimationFrame(r));
    }
    pintar(plan.total - 1 / FPS);
  } finally { try { rec.stop(); } catch { /* ya parado */ } if (ctx) ctx.close().catch(() => {}); }
  await fin;
  const blob = new Blob(pedazos, { type: mime.split(";")[0] });
  if (!blob.size) throw new Error("La grabación salió vacía");
  return blob;
}

// Devuelve {video:Blob|null, extension, metodo, aviso} — nunca lanza por
// falta de codificador (sí propaga la cancelación del usuario).
export async function codificarVideo(args) {
  try {
    const video = await conMediabunny(args);
    return { video, extension: "mp4", metodo: "Mediabunny (MP4)", aviso: "" };
  } catch (e1) {
    if (e1 && e1.name === "AbortError") throw e1;
    try {
      const video = await conMediaRecorder(args);
      const ext = video.type.includes("mp4") ? "mp4" : "webm";
      return { video, extension: ext, metodo: "MediaRecorder",
               aviso: ext === "webm" ? "Tu navegador no pudo hacer MP4; el video salió en WebM (Facebook y WhatsApp a veces no lo aceptan). La imagen sí va lista." : "" };
    } catch (e2) {
      if (e2 && e2.name === "AbortError") throw e2;
      return { video: null, extension: "", metodo: "ninguno",
               aviso: `Este navegador no pudo generar el video (${(e2 && e2.message) || e1.message}). Te dejamos la imagen lista para compartir; prueba en Chrome de Android o computadora para el MP4.` };
    }
  }
}

export const blobDeCanvas = (canvas, tipo = "image/jpeg", calidad = .92) =>
  new Promise((ok) => canvas.toBlob(ok, tipo, calidad));
