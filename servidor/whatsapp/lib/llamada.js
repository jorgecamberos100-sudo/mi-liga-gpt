// Una llamada de WhatsApp de punta a punta. WhatsApp manda una oferta WebRTC; aquí se contesta con werift (WebRTC en JavaScript, MIT)
// y el audio Opus se abre y se arma con opusscript (MIT). SIN PROBAR con una llamada real: ver LEEME.md.
// Flujo: oferta -> respuesta (pre_accept y accept) -> saluda -> escucha -> entiende -> contesta -> ... -> cuelga.
import { aMono, remuestrear, crearOido, cuadros48, energia } from "./audio.js";

export async function contestarLlamada({ oferta, meta, numero, id, voz, conversacion, minutos = 4, alTerminar = () => {}, log = () => {} }) {
  const { RTCPeerConnection, RTCRtpCodecParameters, MediaStreamTrack, RtpPacket, RtpHeader } = await import("werift");
  const OpusScript = (await import("opusscript")).default;
  const opusIn = new OpusScript(48000, 1, OpusScript.Application.VOIP), opusOut = new OpusScript(48000, 1, OpusScript.Application.VOIP);
  const pc = new RTCPeerConnection({
    iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
    codecs: { audio: [new RTCRtpCodecParameters({ mimeType: "audio/opus", clockRate: 48000, channels: 2 })] },
  });
  const salida = new MediaStreamTrack({ kind: "audio" });
  let terminado = false, cola = [], seq = Math.floor(Math.random() * 6e4), ts = Math.floor(Math.random() * 1e9), pt = 111, pensando = false;
  const oido = crearOido();

  pc.onTrack.subscribe((t) => t.onReceiveRtp.subscribe((rtp) => {
    if (terminado) return;
    let pcm; try { pcm = new Int16Array(new Uint8Array(opusIn.decode(rtp.payload)).buffer); } catch { return; }
    // si la persona habla mientras el bot habla, el bot se calla (se puede interrumpir)
    if (cola.length && energia(pcm) > 900) cola = [];
    for (const trozo of oido.meter(remuestrear(pcm, 48000, 16000))) atender(trozo);
  }));

  await pc.setRemoteDescription({ type: "offer", sdp: oferta });
  const tr = pc.getTransceivers().find((x) => x.kind === "audio");
  if (tr) { tr.setDirection?.("sendrecv"); await tr.sender.replaceTrack(salida); const c = (tr.codecs || []).find((x) => /opus/i.test(x.mimeType)); if (c) pt = c.payloadType; }
  const respuesta = await pc.createAnswer(); await pc.setLocalDescription(respuesta);
  await esperarIce(pc);
  const sdp = pc.localDescription.sdp;
  await meta.preAceptar(numero, id, sdp);
  await meta.aceptar(numero, id, sdp);
  log("llamada aceptada", id);

  // reloj de 20 ms que manda el audio que haya en la cola
  const reloj = setInterval(() => {
    if (terminado) return;
    const c = cola.shift(); if (!c) return;
    const pay = opusOut.encode(Buffer.from(c.buffer), 960);
    salida.writeRtp(new RtpPacket(new RtpHeader({ payloadType: pt, sequenceNumber: seq = (seq + 1) & 0xffff, timestamp: ts = (ts + 960) >>> 0, marker: false }), pay));
  }, 20);
  const decir = async (t) => { if (!t || terminado) return; const { tasa, pcm } = await voz.hablar(t); cola.push(...cuadros48(pcm, tasa)); };
  const fin = setTimeout(async () => { await decir(conversacion.tiempo()); setTimeout(colgar, 6000); }, minutos * 60e3);

  async function atender(trozo) {
    if (pensando || terminado) return; pensando = true;
    try {
      const texto = await voz.oir(trozo); log("oí", texto);
      const r = await conversacion.responder(texto); await decir(r.voz);
      if (r.colgar) setTimeout(colgar, Math.max(2500, cola.length * 20 + 800));
    } catch (e) { log("error", e.message); } finally { pensando = false; }
  }
  async function colgar() {
    if (terminado) return; terminado = true; clearInterval(reloj); clearTimeout(fin);
    try { await meta.colgar(numero, id); } catch {}
    try { await pc.close(); } catch {}
    alTerminar();
  }
  pc.connectionStateChange.subscribe((s) => { if (s === "failed" || s === "closed") colgar(); });
  await decir(conversacion.saludo());
  return { colgar };
}
function esperarIce(pc, ms = 3000) {
  if (pc.iceGatheringState === "complete") return Promise.resolve();
  return new Promise((ok) => { const t = setTimeout(ok, ms); pc.iceGatheringStateChange.subscribe((s) => { if (s === "complete") { clearTimeout(t); ok(); } }); });
}
