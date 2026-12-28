// La transmisión en vivo, del celular en la cancha al de cada equipo. Dos caminos con la misma interfaz:
//   nube   -> Cloudflare Realtime: el celular sube el video una sola vez y Cloudflare lo reparte. La llave vive en el servidor (cloudflare/vivo.js),
//             que antes de entregar nada pregunta a la base si ese equipo tiene el servicio. No hay un enlace que se pueda pasar a otros.
//   aparato -> versión de presentación: del navegador que transmite a otra ventana del mismo navegador, sin servidor.
import { mode } from "../cloud.js";
import { base } from "./datos.js";

const HIELO = [{ urls: "stun:stun.cloudflare.com:3478" }];
const pc = () => new RTCPeerConnection({ iceServers: HIELO, bundlePolicy: "max-bundle" });
const juntos = (p, ms = 2500) => (p.iceGatheringState === "complete" ? Promise.resolve() : new Promise((ok) => { const t = setTimeout(ok, ms); p.addEventListener("icegatheringstatechange", () => { if (p.iceGatheringState === "complete") { clearTimeout(t); ok(); } }); }));
const enNube = () => mode === "supabase";
async function pide(ruta, cuerpo, metodo = "POST") {
  const llave = await base.token(); const r = await fetch("/api/vivo/" + ruta, { method: metodo, headers: { "content-type": "application/json", authorization: "Bearer " + llave }, body: JSON.stringify(cuerpo) }), d = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error("vivo:" + (d.error || r.status)); e.motivo = d.error || String(r.status); throw e; } return d;
}
// Primero H.264, que es el que los celulares hacen con su propia pieza: gasta menos batería.
function prefiere(t) { try { const c = RTCRtpSender.getCapabilities("video").codecs, h = c.filter((x) => /h264/i.test(x.mimeType)); if (h.length && t.setCodecPreferences) t.setCodecPreferences([...h, ...c.filter((x) => !h.includes(x))]); } catch (e) { /* el que traiga */ } }
// Al abrir se cuida la nitidez (si no, el navegador empieza en 320 y tarda en subir); a los 12 segundos ya reparte entre nitidez y fluidez según la señal.
async function tope(envio, kbps, alto, altoReal, cuida = true) { try { const p = envio.getParameters(); if (!p.encodings || !p.encodings.length) p.encodings = [{}]; p.encodings[0].maxBitrate = kbps * 1000; p.encodings[0].scaleResolutionDownBy = Math.max(1, altoReal / alto); p.degradationPreference = cuida ? "maintain-resolution" : "balanced"; await envio.setParameters(p); if (cuida) setTimeout(() => tope(envio, kbps, alto, altoReal, false), 12000); } catch (e) { /* se queda como está */ } }

// Sin esto, los primeros segundos salen borrosos: el navegador empieza con muy poca calidad y va subiendo.
export const arranca = (sdp, kbps) => sdp.replace(/(a=fmtp:\d+ [^\r\n]*(?:profile-level-id|packetization-mode)[^\r\n]*)/g, `$1;x-google-start-bitrate=${Math.round(kbps * .8)};x-google-max-bitrate=${kbps}`);

// ---------- quien transmite ----------
export class Transmision {
  constructor({ salida, partido, kbps = 1500, alto = 720, altoReal = 720, estado = () => {} }) { Object.assign(this, { salida, partido, kbps, alto, altoReal, avisa: estado, viva: false, viendo: 0, intento: 0 }); }
  async iniciar() { this.viva = true; this.avisa("abriendo"); if (enNube()) await this.nube(); else this.aparato(); }
  async nube() {
    const p = (this.p = pc()), v = this.salida.getVideoTracks()[0], a = this.salida.getAudioTracks()[0], tv = p.addTransceiver(v, { direction: "sendonly" }), ta = a && p.addTransceiver(a, { direction: "sendonly" }); prefiere(tv);
    p.onconnectionstatechange = () => { if (!this.viva || this.p !== p) return; if (p.connectionState === "connected") { this.intento = 0; this.avisa("vivo"); } if (p.connectionState === "disconnected") this.avisa("debil"); if (p.connectionState === "failed") this.otraVez(); };
    await p.setLocalDescription(await p.createOffer()); await juntos(p);
    const r = await pide("publicar", { partido: this.partido, sdp: p.localDescription.sdp, pistas: [{ mid: tv.mid, nombre: "video" }, ...(ta ? [{ mid: ta.mid, nombre: "audio" }] : [])] });
    await p.setRemoteDescription({ type: "answer", sdp: arranca(r.sdp, this.kbps) }); await tope(tv.sender, this.kbps, this.alto, this.altoReal);
    clearInterval(this.late); this.late = setInterval(() => base.latido(this.partido, "emite").then((x) => { if (x && x.viendo != null) { this.viendo = x.viendo; this.avisa("viendo"); } }).catch(() => {}), 30000);
  }
  // Se cayó la señal del celular: vuelve a entrar solo, cada vez con más calma, sin que nadie toque nada. Lo que se graba no se detiene.
  otraVez() { this.avisa("reconecta"); const p = this.p; this.p = null; if (p) p.close(); clearTimeout(this.t); this.t = setTimeout(() => { if (this.viva) this.nube().catch(() => this.otraVez()); }, Math.min(20000, 1500 * 2 ** this.intento++)); }
  aparato() {
    this.canal = new BroadcastChannel("vivo:" + this.partido); this.gente = new Map(); const di = (m) => this.canal.postMessage({ de: "emite", ...m });
    this.canal.onmessage = async ({ data: m }) => {
      if (!this.viva || m.de !== "ve") return;
      if (m.que === "quiero") { const viejo = this.gente.get(m.id); if (viejo) viejo.close(); const p = pc(); this.gente.set(m.id, p); this.salida.getTracks().forEach((t) => { const s = p.addTrack(t, this.salida); if (t.kind === "video") setTimeout(() => tope(s, this.kbps, this.alto, this.altoReal), 500); });
        p.onconnectionstatechange = () => { if (["failed", "closed", "disconnected"].includes(p.connectionState)) this.gente.delete(m.id); this.viendo = [...this.gente.values()].filter((x) => x.connectionState === "connected").length; this.avisa("viendo"); };
        await p.setLocalDescription(await p.createOffer()); await juntos(p, 1500); di({ que: "oferta", para: m.id, sdp: p.localDescription.sdp }); }
      if (m.que === "respuesta") { const p = this.gente.get(m.id); if (p && p.signalingState === "have-local-offer") await p.setRemoteDescription({ type: "answer", sdp: arranca(m.sdp, this.kbps) }); }
      if (m.que === "adios") { const p = this.gente.get(m.id); if (p) p.close(); this.gente.delete(m.id); this.viendo = this.gente.size; this.avisa("viendo"); }
    };
    di({ que: "abrio" }); this.avisa("vivo");
  }
  async parar() { this.viva = false; clearInterval(this.late); clearTimeout(this.t); if (this.p) this.p.close(); if (this.gente) this.gente.forEach((p) => p.close()); if (this.canal) { this.canal.postMessage({ de: "emite", que: "cerro" }); setTimeout(() => this.canal.close(), 300); } this.avisa("fuera"); }
}

// ---------- quien ve ----------
export class Vista {
  constructor({ partido, video, estado = () => {} }) { Object.assign(this, { partido, video, avisa: estado, viva: true, intento: 0 }); }
  async abrir() { this.avisa("abriendo"); if (enNube()) await this.nube(); else this.aparato(); }
  pone(p) { const s = new MediaStream(); p.ontrack = (e) => { s.addTrack(e.track); if (this.video.srcObject !== s) this.video.srcObject = s; this.video.play().catch(() => {}); };
    p.onconnectionstatechange = () => { if (!this.viva || this.p !== p) return; if (p.connectionState === "connected") { this.intento = 0; this.avisa("vivo"); } if (p.connectionState === "disconnected") this.avisa("debil"); if (p.connectionState === "failed") this.otraVez(); }; }
  async nube() {
    const p = (this.p = pc()); this.pone(p); let r; try { r = await pide("ver", { partido: this.partido }); } catch (e) { p.close(); if (["sin_servicio", "lleno", "no_hay", "apagado"].includes(e.motivo)) return this.avisa(e.motivo); return this.otraVez(); }
    await p.setRemoteDescription({ type: "offer", sdp: r.sdp }); await p.setLocalDescription(await p.createAnswer()); await juntos(p); await pide("contestar", { boleto: r.boleto, sdp: p.localDescription.sdp }, "PUT"); this.de = r.de;
    // Conectado pero sin imagen (quien transmite volvió a entrar con otra sesión): a los 10 segundos se vuelve a pedir.
    let ult = -1, sin = 0; clearInterval(this.ojo); this.ojo = setInterval(() => { const v = this.video; if (this.p !== p) return; if (document.hidden || (v.paused && v.readyState > 2)) { sin = 0; return; } sin = v.currentTime === ult ? sin + 1 : 0; ult = v.currentTime; if (sin >= 4) this.otraVez(); }, 2500);
    clearInterval(this.late); this.late = setInterval(() => base.latido(this.partido, "ve").then((x) => { if (!x) return; if (x.fin) { this.cierra(); this.avisa("fuera"); } else if (x.fuera) { this.cierra(); this.avisa("sin_servicio"); } else if (x.de && x.de !== this.de) this.otraVez(); }).catch(() => {}), 60000);
  }
  otraVez() { if (!this.viva) return; this.avisa("reconecta"); this.cierra(); clearTimeout(this.t); this.t = setTimeout(() => { if (this.viva) this.nube().catch(() => this.otraVez()); }, Math.min(15000, 1200 * 2 ** this.intento++)); }
  aparato() {
    const id = Math.random().toString(36).slice(2); this.canal = new BroadcastChannel("vivo:" + this.partido); const di = (m) => this.canal.postMessage({ de: "ve", id, ...m }), quiero = () => di({ que: "quiero" });
    this.canal.onmessage = async ({ data: m }) => { if (m.de !== "emite" || !this.viva) return;
      if (m.que === "abrio") quiero(); if (m.que === "cerro") { this.cierra(); this.avisa("fuera"); }
      if (m.que === "oferta" && m.para === id) { if (this.p) this.p.close(); const p = (this.p = pc()); this.pone(p); await p.setRemoteDescription({ type: "offer", sdp: m.sdp }); await p.setLocalDescription(await p.createAnswer()); await juntos(p, 1500); di({ que: "respuesta", sdp: p.localDescription.sdp }); } };
    this.adios = () => di({ que: "adios" }); addEventListener("pagehide", this.adios); quiero();
  }
  cierra() { clearInterval(this.late); clearInterval(this.ojo); if (this.p) { const p = this.p; this.p = null; p.close(); } this.video.srcObject = null; }
  salir() { this.viva = false; clearTimeout(this.t); if (this.adios) { removeEventListener("pagehide", this.adios); this.adios(); } this.cierra(); if (this.canal) setTimeout(() => this.canal.close(), 200); }
}
