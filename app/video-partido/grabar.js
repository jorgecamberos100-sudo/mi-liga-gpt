// Graba el partido en tramos de tres minutos que se enciman un poco: así cada jugada cabe completa en alguno, se puede cortar sin esperar al final
// y un partido de 90 minutos no depende de un solo archivo enorme. Se guarda cada 2 segundos (guardado.js).
import { poner, borrarTramo, dePartido } from "./guardado.js";
import { ventana, esJugada } from "./marcas.js";

export const TRAMO = 180000, ENCIMA = 26000;   // la jugada más larga dura 22 segundos
const TIPOS = ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4;codecs=avc1.42E01E,opus", "video/webm;codecs=h264,opus", "video/mp4", "video/webm;codecs=vp8,opus", "video/webm"];
export const formato = () => (typeof MediaRecorder === "undefined" ? null : TIPOS.find((t) => MediaRecorder.isTypeSupported(t)) || "");

export class Grabadora {
  // todo: guardar el partido completo; si no, solo los tramos donde hubo jugadas (ocupa mucho menos).
  constructor({ salida, partido, kbps = 3500, todo = true, marcas = () => [], tramo = TRAMO, encima = ENCIMA, falla = () => {} }) { Object.assign(this, { salida, partido, kbps, todo, marcas, tramo, encima, falla, activos: [], viva: false, bytes: 0 }); this.mime = formato(); this.sesion = Date.now().toString(36); this.n = 0; }
  async iniciar() { if (this.mime == null) throw new Error("grabar:no"); this.viva = true; this.desde = Date.now(); await this.abre(); }
  async abre() {
    if (!this.viva) return; const id = `${this.partido}:${this.sesion}:${String(this.n++).padStart(3, "0")}`, r = new MediaRecorder(this.salida, { ...(this.mime ? { mimeType: this.mime } : {}), videoBitsPerSecond: this.kbps * 1000, audioBitsPerSecond: 96000, videoKeyFrameIntervalDuration: 2000 });
    const t = { id, partido: this.partido, sesion: this.sesion, desde: Date.now(), hasta: null, mime: r.mimeType || this.mime || "video/webm" }, a = { t, r, n: 0, cola: Promise.resolve() };
    a.fin = new Promise((ok) => { r.onstop = () => { a.cola = a.cola.then(() => poner("tramos", { ...t, hasta: t.hasta || Date.now(), listo: true })).catch(() => {}); a.cola.then(ok); }; });
    r.onstart = () => { t.desde = Date.now(); }; r.onerror = (e) => this.falla(e.error || e);
    r.ondataavailable = (e) => { if (!e.data || !e.data.size) return; const n = a.n++, b = e.data; this.bytes += b.size; a.cola = a.cola.then(async () => { if (!n) await poner("tramos", { ...t }); await poner("trozos", { tramo: id, n, blob: b }); }).catch((x) => { if (!this.lleno) { this.lleno = true; this.falla(x); } }); };
    r.start(2000); this.activos.push(a);
    a.reloj = [setTimeout(() => this.abre(), this.tramo - this.encima), setTimeout(() => this.cierra(a), this.tramo)];
  }
  async cierra(a) { a.reloj.forEach(clearTimeout); a.t.hasta = Date.now(); if (a.r.state !== "inactive") a.r.stop(); await a.fin; this.activos = this.activos.filter((x) => x !== a); if (!this.todo) await this.limpia(); }
  // Sin partido completo: se borra el tramo que ya cerró y donde no pasó nada.
  async limpia(fin = false) { const js = this.marcas().filter(esJugada).map(ventana), ts = (await dePartido("tramos", this.partido)).filter((t) => t.sesion === this.sesion && t.listo); for (const t of ts) if ((fin || Date.now() - t.hasta > 60000) && !js.some(([a, b]) => b > t.desde && a < t.hasta)) await borrarTramo(t.id); }
  async parar() { this.viva = false; await Promise.all(this.activos.slice().map((a) => this.cierra(a))); if (!this.todo) await this.limpia(true); }
}
