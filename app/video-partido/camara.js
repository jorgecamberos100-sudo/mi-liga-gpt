// La cámara: toma la imagen del celular (o de una cámara conectada), elige el pedazo que se enseña y le pinta el marcador encima.
// Lo que sale de aquí (camara.salida) es lo mismo que se graba y lo que ven los equipos en vivo, así el marcador queda en todo.
import { CHICO, gris, busca, Encuadre } from "./seguir.js";
import { reloj, mmss, marcador } from "./marcas.js";
import { iniciales } from "../reforma/escudos.js";

export const CALIDAD = {
  ahorro: { n: "Ahorro de datos", alto: 540, kbps: 800, graba: 1800 },
  normal: { n: "Normal", alto: 720, kbps: 1500, graba: 3500 },
  alta: { n: "Alta", alto: 1080, kbps: 3000, graba: 6000 },
};
export const gigas = (kbps, min) => kbps * 60 * min / 8 / 1e6;   // lo que gasta: GB por cada aparato

export async function camaras() { try { return (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "videoinput"); } catch (e) { return []; } }

export class Camara {
  constructor({ partido, calidad = "normal", marcas = () => [], mitad = 45 }) {
    Object.assign(this, { partido, calidad, marcas, mitad, modo: "fija", viva: false, sonido: true });
    this.lienzo = document.createElement("canvas"); this.g = this.lienzo.getContext("2d", { alpha: false }); this.video = document.createElement("video"); this.video.muted = true; this.video.playsInline = true;
    this.enc = new Encuadre(1); this.chico = document.createElement("canvas"); this.chico.width = CHICO.w; this.chico.height = CHICO.h; this.gc = this.chico.getContext("2d", { willReadFrequently: true }); this.escudos = {}; this.letrero = document.createElement("canvas"); this.sello = "";
  }
  async abrir({ id, lado = "environment" } = {}) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error("camara:no");
    const pide = { ...(id ? { deviceId: { exact: id } } : { facingMode: { ideal: lado } }), width: { ideal: this.modo === "sigue" || this.calidad === "alta" ? 3840 : 1920 }, height: { ideal: this.modo === "sigue" || this.calidad === "alta" ? 2160 : 1080 }, frameRate: { ideal: 30, max: 30 } };
    const audio = { echoCancellation: false, noiseSuppression: false, autoGainControl: true };
    let s; try { s = await navigator.mediaDevices.getUserMedia({ video: pide, audio }); } catch (e) { if (e && /NotAllowed|Security/.test(e.name)) throw e; s = await navigator.mediaDevices.getUserMedia({ video: { ...pide, width: undefined, height: undefined }, audio: false }); } // sin micrófono, o con una cámara que no acepta esa medida
    const antes = this.origen; this.origen = s; this.video.srcObject = s; await this.video.play().catch(() => {}); if (antes) antes.getTracks().forEach((t) => t.stop());
    this.oye(); this.viva = true; this.mide(); if (!this.salida) { this.pinta(); this.salida = this.lienzo.captureStream(30); this.salida.getVideoTracks()[0].contentHint = "motion"; if (this.audio) this.salida.addTrack(this.audio.stream.getAudioTracks()[0]); this.anda(); }
    this.lado = lado; this.id = id || null; await this.despierto(); return this;
  }
  // El audio pasa por un mezclador para poder cambiar de cámara sin cortar lo que se graba o se transmite.
  oye() {
    const a = this.origen.getAudioTracks()[0]; if (!a && this.audio) return;
    try { if (!this.audio) { const c = new AudioContext(), d = c.createMediaStreamDestination(), v = c.createGain(); v.connect(d); this.audio = { c, v, stream: d.stream }; }
      if (this.audio.n) this.audio.n.disconnect(); if (a) { this.audio.n = this.audio.c.createMediaStreamSource(new MediaStream([a])); this.audio.n.connect(this.audio.v); } this.audio.c.resume(); this.tieneAudio = !!a; } catch (e) { console.warn("audio de la cámara:", e); }
  }
  silencio(si) { this.sonido = !si; if (this.audio) this.audio.v.gain.value = si ? 0 : 1; }
  // La salida siempre va a lo ancho si el celular está acostado, y a lo alto si está parado. No se agranda más de lo que da la cámara.
  mide() {
    const w = this.video.videoWidth || 1280, h = this.video.videoHeight || 720, corto = Math.min(CALIDAD[this.calidad].alto, w < h ? w : h), k = corto / Math.min(w, h), W = Math.round(w * k / 2) * 2, H = Math.round(h * k / 2) * 2;
    if (this.fijo) return; if (W !== this.lienzo.width || H !== this.lienzo.height) { this.lienzo.width = W; this.lienzo.height = H; this.sello = ""; }
  }
  pon(modo) { this.modo = modo; this.enc.meta = { ...this.enc.meta, z: modo === "sigue" ? 1.6 : modo === "dedo" ? Math.max(1.3, this.enc.meta.z) : 1 }; if (modo === "fija") this.enc.meta = { x: .5, y: .5, z: 1 }; this.previo = null; }
  // Con el dedo: arrastrar mueve la toma y separar los dedos la acerca.
  mueve(dx, dy) { const c = this.enc.caja(); this.enc.meta.x = Math.max(0, Math.min(1, this.enc.meta.x - dx * c.w)); this.enc.meta.y = Math.max(0, Math.min(1, this.enc.meta.y - dy * c.h)); }
  acerca(z) { this.enc.meta.z = Math.max(1, Math.min(3, z)); }
  anda() {
    let t0 = performance.now(), mira = 0; const v = this.video, sigue = () => (v.requestVideoFrameCallback ? v.requestVideoFrameCallback(paso) : requestAnimationFrame(paso)), paso = () => {
      if (!this.viva) return; const t = performance.now(), dt = (t - t0) / 1000; t0 = t; this.cuadros = (this.cuadros || 0) + 1;
      if (this.modo === "sigue" && t - mira > 180) { const a = this.mira(); this.enc.apunta(a, (t - mira) / 1000); mira = t; }
      this.pinta(dt); sigue();
    }; sigue();
    this.reserva = setInterval(() => { if (this.viva && performance.now() - t0 > 900) this.pinta(.1); }, 1000);   // si la cámara se traba un momento, el video no se queda sin cuadros
  }
  mira() { this.gc.drawImage(this.video, 0, 0, CHICO.w, CHICO.h); const a = gris(this.gc.getImageData(0, 0, CHICO.w, CHICO.h).data), p = this.previo; this.previo = a; return p ? busca(p, a, CHICO, 1 / this.enc.meta.z) : null; }
  pinta(dt = 0) {
    const g = this.g, W = this.lienzo.width, H = this.lienzo.height, vw = this.video.videoWidth, vh = this.video.videoHeight; if (!vw) { g.fillStyle = "#050506"; g.fillRect(0, 0, W, H); return; }
    const c = this.enc.avanza(dt, this.modo === "dedo" ? 3 : 1); let sw = vw * c.w, sh = vh * c.h, sx = vw * c.x, sy = vh * c.y; const R = W / H, r = sw / sh; // si la cámara cambió de forma (giraron el celular), se recorta parejo en vez de estirar
    if (Math.abs(r - R) > .01) { if (r > R) { const n = sh * R; sx += (sw - n) / 2; sw = n; } else { const n = sw / R; sy += (sh - n) / 2; sh = n; } }
    g.drawImage(this.video, sx, sy, sw, sh, 0, 0, W, H); this.letras();
    const k = Math.min(W, H) / 1080; g.drawImage(this.letrero, Math.round(36 * k), Math.round(32 * k));
  }
  // El marcador se dibuja una vez y se vuelve a dibujar solo cuando cambia algo.
  letras() {
    const ms = this.marcas(), r = reloj(ms, Date.now(), this.mitad), m = marcador(ms), k = Math.min(this.lienzo.width, this.lienzo.height) / 1080, reloj1 = { antes: "PREVIA", descanso: "DESCANSO", final: "FINAL" }[r.fase] || mmss(r.seg), sello = [m.l, m.v, r.fase, reloj1, k, Object.keys(this.escudos).length].join("|"); if (sello === this.sello) return; this.sello = sello;
    dibujaMarcador(this.letrero, { partido: this.partido, m, r, texto: reloj1, k: Math.max(k, .5), escudos: this.escudos, ancho: this.lienzo.width - 72 * k });
  }
  async conEscudos(urls) { await Promise.all(["l", "v"].map(async (e) => { if (!urls[e]) return; const i = new Image(); if (/^https?:/.test(urls[e])) i.crossOrigin = "anonymous"; i.src = urls[e]; try { await i.decode(); this.escudos[e] = i; } catch (x) { /* sin escudo: iniciales */ } })); this.sello = ""; }
  async despierto() { try { if (navigator.wakeLock && (!this.vela || this.vela.released)) this.vela = await navigator.wakeLock.request("screen"); } catch (e) { /* no se puede: el celular puede apagarse solo */ } }
  cerrar() { this.viva = false; clearInterval(this.reserva); [this.origen, this.salida].forEach((s) => s && s.getTracks().forEach((t) => t.stop())); if (this.audio) this.audio.c.close().catch(() => {}); if (this.vela) this.vela.release().catch(() => {}); this.video.srcObject = null; }
}

const COL = { azul: "#0018d6", naranja: "#ff7800", negro: "#0a0a0e", blanco: "#ffffff" };
const LETRA = (px, cond = true) => `italic 900 ${px}px Archivo, "Arial Black", sans-serif`;
// El marcador, con las tres franjas del escudo de la liga. Se usa en la transmisión, en lo grabado y en los clips.
export function dibujaMarcador(c, { partido, m, r, texto, k, escudos = {}, ancho = 1800 }) {
  const g = c.getContext("2d"), A = 84 * k, pad = 20 * k, esc = 62 * k, inc = 16 * k; g.font = LETRA(34 * k);
  const corta = (t, max) => { t = String(t).toUpperCase(); if (g.measureText(t).width <= max) return t; while (t.length > 3 && g.measureText(t + "…").width > max) t = t.slice(0, -1); return t.trim() + "…"; };
  // Los nombres largos primero se hacen un poco más chicos; solo si ni así caben, se cortan.
  const libre = Math.min(380 * k, Math.max(110 * k, (ancho - (esc * 2 + 150 * k + pad * 6 + 190 * k)) / 2)), masAncho = Math.max(g.measureText(partido.local.toUpperCase()).width, g.measureText(partido.visita.toUpperCase()).width), px = 34 * k * Math.max(.62, Math.min(1, libre / masAncho)); g.font = LETRA(px);
  const tl = corta(partido.local, libre), tv = corta(partido.visita, libre), wl = g.measureText(tl).width, wv = g.measureText(tv).width;
  g.font = LETRA(34 * k); const wt = Math.max(130 * k, g.measureText(texto).width + pad * 2), bl = pad + esc + pad * .7 + wl + pad, bm = 156 * k, bv = pad + wv + pad * .7 + esc + pad, W = bl + bm + bv + wt + inc * 2;
  c.width = Math.ceil(W); c.height = Math.ceil(A + 10 * k);
  const caja = (x, w, color) => { g.fillStyle = color; g.beginPath(); g.moveTo(x + inc, 0); g.lineTo(x + w + inc, 0); g.lineTo(x + w, A); g.lineTo(x, A); g.closePath(); g.fill(); };
  caja(0, bl, COL.negro); caja(bl + bm, bv, COL.negro); caja(bl, bm, COL.azul); caja(bl + bm + bv, wt, COL.naranja);
  [[COL.naranja, 0], [COL.blanco, .38], [COL.azul, .66]].forEach(([col, a], i) => { g.fillStyle = col; const x = (bl + bm + bv) * a, w = (bl + bm + bv) * [.36, .26, .34][i]; g.fillRect(x, A + 3 * k, w, 6 * k); });
  g.textBaseline = "middle"; const y = A / 2 + 2 * k, dibEsc = (e, x, nom) => { const im = escudos[e]; if (im) { const s = Math.min(esc / im.width, esc / im.height); g.drawImage(im, x + (esc - im.width * s) / 2, (A - im.height * s) / 2, im.width * s, im.height * s); return; }
    g.fillStyle = e === "l" ? COL.naranja : "#f3f5fb"; g.beginPath(); g.arc(x + esc / 2, A / 2, esc * .46, 0, 7); g.fill(); g.fillStyle = e === "l" ? "#0a0a0a" : COL.azul; g.textAlign = "center"; g.font = LETRA(24 * k); g.fillText(iniciales(nom), x + esc / 2 - 1 * k, y); };
  dibEsc("l", pad + inc * .5, partido.local); dibEsc("v", bl + bm + bv - pad - esc + inc * .5, partido.visita);
  g.fillStyle = COL.blanco; g.font = LETRA(px); g.textAlign = "left"; g.fillText(tl, pad + esc + pad * .7 + inc * .5, y); g.fillText(tv, bl + bm + pad + inc * .5, y);
  g.textAlign = "center"; g.font = LETRA(56 * k); g.fillText(`${m.l} - ${m.v}`, bl + bm / 2 + inc * .5, y); g.fillStyle = "#0a0a0a"; g.font = LETRA(34 * k); g.fillText(texto, bl + bm + bv + wt / 2 + inc * .5, y);
  return c;
}
