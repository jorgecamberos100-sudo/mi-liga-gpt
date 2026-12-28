// La pantalla de quien graba en la cancha: transmite, graba y marca jugadas con un toque, todo a la vez. También trae videos de otras cámaras.
// Pensada para una sola persona, de pie, con sol y con el celular en un tripié: botones grandes, y nada que obligue a dejar de ver el partido.
import { esc, store } from "../util.js";
import { toast, card } from "../ui.js";
import { friendly } from "../cloud.js";
import * as sheet from "../sheet.js";
import { base, partido as unPartido, conEscudos, jugadores, puede, quien } from "./datos.js";
import { TIPOS, esJugada, reloj, mmss, marcador, minuto } from "./marcas.js";
import { Camara, CALIDAD, gigas, camaras } from "./camara.js";
import { Grabadora, formato } from "./grabar.js";
import { Transmision } from "./vivo.js";
import { espacio, persistente, borrarPartido, dePartido } from "./guardado.js";
import { sacaTodas, IC } from "./pantallas.js";
import { LINEAS } from "./analisis.js";

const I = {
  gol: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7.500l3.600 2.600-1.400 4.300H9.800l-1.400-4.300z"/>', tiro: '<path d="M3 19V6h18v13M8 6v13M16 6v13M3 12h18"/>', fuera: '<path d="M3 19V9h13v10M18.500 3.500l3 3m0-3l-3 3"/>', atajada: '<path d="M7 20v-5l-2.500-4 1.700-1.200L9 12V5.500a1.300 1.300 0 0 1 2.600 0V11 4.300a1.300 1.300 0 0 1 2.600 0V11 5.500a1.300 1.300 0 0 1 2.600 0V15l-1.500 5z"/>',
  jugada: '<path d="M12 3.500l2.600 5.400 5.900.8-4.300 4.100 1 5.900L12 16.900l-5.200 2.800 1-5.900L3.500 9.700l5.900-.8z"/>', corner: '<path d="M6 21V4l10 3.500L6 11M6 21h13"/>', falta: '<path d="M4 13h9l6-4v3a7 7 0 0 1-7 7h-1a7 7 0 0 1-7-6zM10 13V8h3"/>', amarilla: '<rect x="7" y="4" width="10" height="15" rx="1.500"/>', roja: '<rect x="7" y="4" width="10" height="15" rx="1.500"/>',
};
const ic = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true" class="t-${k}">${I[k]}</svg>`, corto = (n) => (n.length > 16 ? n.split(" ").slice(-1)[0] : n), nueva = () => crypto.randomUUID();
const CFG = "video-partido-camara", FASE = { antes: ["inicia", "Empezar el partido"], "1T": ["descanso", "Descanso"], descanso: ["segundo", "Segundo tiempo"], "2T": ["termina", "Terminar"], final: ["", "Terminado"] };
let S = null;   // la sesión abierta

export async function camara(app, y, id) {
  const p = await unPartido(y, id), nada = (t, x) => { app.innerHTML = `<header class="top"><div class="top-t"><h1>Cámara</h1></div></header><div id="view" class="view vp">${card(t, `<p>${x}</p><div class="row-acts"><a class="btn" href="#/video/liga/partidos">Regresar</a></div>`)}</div>`; };
  if (!puede(y, "results") || !p) return nada("Esta cámara es de la liga", "La abre el encargado, o el ayudante que tenga permiso de capturar resultados.");
  if (S && S.p.id === id) return S.ver(); const d = await base.deUno(y, p), E = await conEscudos([p]), c = { transmite: true, graba: "todo", calidad: "normal", mitad: 45, ...(store(CFG) || {}) }, r = reloj(d.marcas, Date.now(), c.mitad), sigue = !["antes", "final"].includes(r.fase), e = await espacio(), cabe = (k) => (e ? Math.floor(e.libre / (CALIDAD[k].graba * 1000 / 8 * 60)) : null);
  app.innerHTML = `<header class="top"><div class="top-t"><h1>${sigue ? "Seguir el partido" : "Antes de empezar"}</h1><p>${esc(p.torneo)}</p></div><span class="top-ac"><a class="top-acc liga" href="#/video/liga/partidos" aria-label="Regresar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.500 5.500L8 12l6.500 6.500"/></svg></a></span></header>
  <div id="view" class="view vp"><section class="vp-hero"><div class="vp-duelo"><span>${E(p.local)}<b>${esc(p.local)}</b></span><i>${sigue ? `${marcador(d.marcas).l} - ${marcador(d.marcas).v}` : "vs"}</i><span>${E(p.visita)}<b>${esc(p.visita)}</b></span></div>${r.fase === "final" ? `<p class="vp-q">Este partido ya se grabó. Si sigues, se agrega a lo que ya hay.</p>` : ""}</section>
    <form class="s cl-card fld vp-pre2" id="vp-prep">
      <div class="vp-inc"><label class="opt iz"><input type="checkbox" name="transmite"${c.transmite ? " checked" : ""}><span><b>Transmitir en vivo</b><small>Lo ven los equipos que tienen el servicio.</small></span></label></div>
      <fieldset><legend>Qué se guarda en este celular</legend><div class="pickgrid tres">${[["todo", "Todo el partido"], ["jugadas", "Solo jugadas"], ["no", "Nada"]].map(([k, n]) => `<label class="opt"><input type="radio" name="graba" value="${k}"${c.graba === k ? " checked" : ""}><span>${n}</span></label>`).join("")}</div></fieldset>
      <fieldset><legend>Calidad</legend><div class="pickgrid tres">${Object.entries(CALIDAD).map(([k, q]) => `<label class="opt"><input type="radio" name="calidad" value="${k}"${c.calidad === k ? " checked" : ""}><span>${q.n}</span></label>`).join("")}</div></fieldset>
      <label>Minutos de cada tiempo<input type="number" name="mitad" min="5" max="45" value="${c.mitad}" inputmode="numeric" required></label><p class="hint" id="vp-cuesta"></p>
      <button class="btn vp-g" type="submit">${IC.camara}Prender la cámara</button><p class="msg" role="alert" hidden></p></form>
    ${card("Para que salga bien", `<ul class="vp-tips"><li>Pon el celular acostado, en un tripié alto, a media cancha.</li><li>Conéctalo a una batería externa y quita el ahorro de batería.</li><li>Avisa a los dos equipos que el partido se graba.</li></ul>`)}</div>`;
  const f = document.getElementById("vp-prep"), pon = () => { const q = CALIDAD[f.calidad.value], m = f.mitad.value * 2 + 5, L = []; if (f.transmite.checked) L.push(`Transmitir gasta unos ${gigas(q.kbps, m).toFixed(1)} GB de tus datos.`); if (f.graba.value === "todo") { const n = cabe(f.calidad.value); L.push(`Grabar todo ocupa unos ${gigas(q.graba, m).toFixed(1)} GB${n == null ? "" : n < m ? `, y a este celular solo le caben ${n} minutos. Mejor elige «Solo jugadas»` : ""}.`); } document.getElementById("vp-cuesta").textContent = L.join(" "); };
  f.addEventListener("change", pon); f.addEventListener("input", pon); pon();
  f.onsubmit = async (ev) => { ev.preventDefault(); const b = f.querySelector("button.vp-g"), msg = f.querySelector(".msg"); b.disabled = true; msg.hidden = true; const cfg = { transmite: f.transmite.checked, graba: f.graba.value, calidad: f.calidad.value, mitad: +f.mitad.value || 45 }; store(CFG, cfg);
    try { S = new Sesion({ y, p, cfg, marcas: d.marcas }); await S.abrir(); } catch (e2) { console.error(e2); if (S) S.suelta(); S = null; msg.hidden = false; msg.textContent = /NotAllowed|Security/.test(e2.name || "") ? "El celular no dio permiso de usar la cámara. Dáselo en los ajustes del navegador para esta página y vuelve a intentar." : /NotFound|camara:no/.test((e2.name || "") + e2.message) ? "Este aparato no tiene una cámara que se pueda usar." : friendly(e2); } finally { b.disabled = false; } };
}

class Sesion {
  constructor(o) { Object.assign(this, o, { ultima: null, viendo: 0, estado: "", timers: [] }); }
  async abrir() {
    const q = CALIDAD[this.cfg.calidad]; this.cam = new Camara({ partido: this.p, calidad: this.cfg.calidad, marcas: () => this.marcas, mitad: this.cfg.mitad }); await this.cam.abrir();
    const [el, ev] = await Promise.all([this.p.local, this.p.visita].map((n) => import("./datos.js").then((m) => m.escudo(n)))); this.cam.conEscudos({ l: el.foto, v: ev.foto }); if (document.fonts) document.fonts.load('italic 900 34px Archivo').then(() => { this.cam.sello = ""; }).catch(() => {});
    if (this.cfg.graba !== "no" && formato() != null) { persistente(); this.gr = new Grabadora({ salida: this.cam.salida, partido: this.p.id, kbps: q.graba, todo: this.cfg.graba === "todo", marcas: () => this.marcas, falla: (e) => { this.av = /quota/i.test(String(e && (e.name || e.message))) ? "Ya no cabe más video en el celular. Las jugadas siguen marcándose" : "La grabación tuvo un problema"; this.pinta(); } }); await this.gr.iniciar(); }
    await base.abre(this.p, { kbps: q.kbps, solo: !this.cfg.transmite }).catch((e) => console.warn(e));
    if (this.cfg.transmite) { this.tr = new Transmision({ salida: this.cam.salida, partido: this.p.id, kbps: q.kbps, alto: q.alto, altoReal: Math.min(this.cam.lienzo.width, this.cam.lienzo.height), estado: (e) => { if (e === "viendo") this.viendo = this.tr.viendo; else this.estado = e; this.pinta(); } }); this.tr.iniciar().catch((e) => { console.warn("transmisión:", e); if (e.motivo === "apagado" || e.motivo === "sin_permiso") { this.estado = e.motivo; this.tr.viva = false; this.pinta(); } else this.tr.otraVez(); }); }
    jugadores(this.y, this.p.id).then((r) => { this.gente = r || []; }); this.ver(); this.timers.push(setInterval(() => this.pinta(), 1000)); this.vuelve = () => { if (!document.hidden && this.cam.viva) { this.cam.despierto(); this.cam.video.play().catch(() => {}); } }; document.addEventListener("visibilitychange", this.vuelve);
    this.nocierre = (e) => { e.preventDefault(); e.returnValue = ""; }; addEventListener("beforeunload", this.nocierre);
  }
  ver() {
    if (!this.caja) { const c = (this.caja = document.createElement("div")); c.id = "vp-cam"; const L = esc(corto(this.p.local)), V = esc(corto(this.p.visita)); c.innerHTML = `<div class="vc-pan"></div>
      <div class="vc-arr"><button type="button" class="vc-x" data-c="salir" aria-label="Cerrar la cámara"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button><p class="vc-es" role="status"></p><div class="vc-he"><button type="button" data-c="modo"></button><button type="button" data-c="otra" aria-label="Cambiar de cámara">Cámara</button><button type="button" data-c="mudo"></button></div></div>
      <div class="vc-av" hidden></div><div class="vc-de" hidden></div>
      <div class="vc-aba"><button type="button" class="vc-gol l" data-m="gol" data-e="l"><b>Gol</b><small>${L}</small></button><div class="vc-med"><div class="vc-fi">${["tiro", "fuera", "atajada", "jugada", "corner", "falta", "amarilla", "roja"].map((k) => `<button type="button" data-m="${k}">${ic(k)}<small>${{ tiro: "Tiro a gol", fuera: "Desviado", atajada: "Atajada", jugada: "Jugadón", corner: "Esquina", falta: "Falta", amarilla: "Amarilla", roja: "Roja" }[k]}</small></button>`).join("")}</div><div class="vc-fa"><div class="vc-ba" role="group" aria-label="Quién tiene el balón"><span>Balón</span><button type="button" data-b="l" aria-pressed="false">${L}</button><button type="button" data-b="v" aria-pressed="false">${V}</button></div><button type="button" class="vc-t" data-c="fase"></button></div></div><button type="button" class="vc-gol v" data-m="gol" data-e="v"><b>Gol</b><small>${V}</small></button></div>`;
      c.querySelector(".vc-pan").append(this.cam.lienzo); c.addEventListener("click", (e) => this.toca(e)); this.dedos(c.querySelector(".vc-pan")); }
    document.body.append(this.caja); document.body.classList.add("con-cam"); this.pinta(); if (navigator.vibrate) this.vibra = (n) => { try { navigator.vibrate(n); } catch (e) { /* no vibra */ } };
  }
  pinta() {
    if (!this.caja) return; const $ = (s) => this.caja.querySelector(s), r = reloj(this.marcas, Date.now(), this.cfg.mitad), T = this.tr && this.tr.viva, t = { vivo: `En vivo${this.viendo ? `, ${this.viendo} viendo` : ""}`, abriendo: "Conectando", debil: "Señal débil", reconecta: "Sin señal. Sigue grabando y se vuelve a conectar solo", apagado: "La transmisión no está activada. Solo se graba", sin_permiso: "Tu cuenta no puede transmitir. Solo se graba" }[this.estado];
    const es = $(".vc-es"), x = this.av || (this.cfg.transmite ? t || "Conectando" : this.gr ? "Grabando" : "Solo marcando"); es.textContent = x; es.className = "vc-es" + (T && this.estado === "vivo" && !this.av ? " vivo" : this.av || (T && this.estado !== "vivo") ? " mal" : "");
    $("[data-c=fase]").textContent = FASE[r.fase][1]; $("[data-c=fase]").disabled = r.fase === "final"; $("[data-c=fase]").classList.toggle("ya", r.fase === "antes"); $("[data-c=modo]").textContent = { fija: "Toma fija", sigue: "Sigue sola", dedo: "Con el dedo" }[this.cam.modo]; $("[data-c=mudo]").textContent = this.cam.sonido ? "Con sonido" : "Sin sonido";
    const de = (this.marcas.filter((m) => m.tipo === "balon").sort((a, b) => b.en - a.en)[0] || {}).equipo; this.caja.querySelectorAll("[data-b]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.b === de)); this.caja.classList.toggle("jugando", ["1T", "2T"].includes(r.fase));
  }
  marca(tipo, equipo = null, en = Date.now()) { const m = { id: nueva(), partido: this.p.id, tipo, equipo, jugador: null, jid: null, x: null, y: null, en, min: esJugada({ tipo }) ? minuto(this.marcas, en, this.cfg.mitad) : null }; this.marcas.push(m); this.guarda(m); this.pinta(); return m; }
  guarda(m) { Promise.resolve(base.marca(this.p, { ...m })).catch((e) => { console.warn("marca:", e); toast("No se pudo guardar la marca.", true); }); }
  toca(e) {
    const b = e.target.closest("button"); if (!b) return; const D = b.dataset; this.vibra && this.vibra(25);
    if (D.m) { if (reloj(this.marcas).fase === "antes") this.marca("inicia", null, Date.now() - 1000); if (D.e) return this.hecha(this.marca(D.m, D.e)); return this.deQuien(D.m, Date.now()); }
    if (D.b) return this.marca("balon", D.b);
    if (D.q) { const q = this.pend; this.pend = null; return q && this.hecha(this.marca(q.tipo, D.q, q.en)); }
    if (D.u) return this[D.u](b); if (D.j != null) return this.deJug(D.j);
    if (D.c === "fase") { const [k] = FASE[reloj(this.marcas).fase]; if (k === "termina") return this.termina(); if (k) this.marca(k); return; }
    if (D.c === "modo") { const M = ["fija", "sigue", "dedo"], n = M[(M.indexOf(this.cam.modo) + 1) % 3]; this.cam.pon(n); this.aviso({ fija: "Se ve toda la cancha.", sigue: "La toma sigue sola a donde hay más movimiento.", dedo: "Arrastra para mover la toma y separa los dedos para acercarla." }[n]); return this.pinta(); }
    if (D.c === "mudo") { this.cam.silencio(this.cam.sonido); return this.pinta(); }
    if (D.c === "otra") return this.otraCamara(); if (D.c === "salir") return this.termina();
  }
  aviso(t) { const a = this.caja.querySelector(".vc-av"); a.textContent = t; a.hidden = false; clearTimeout(this.ta); this.ta = setTimeout(() => { a.hidden = true; }, 4000); }
  // Después de marcar: de quién fue y dónde. Es opcional y se quita solo, para no estorbar.
  panel(html, seg = 0) { const d = this.caja.querySelector(".vc-de"); d.innerHTML = html; d.hidden = !html; clearTimeout(this.tp); if (html && seg) this.tp = setTimeout(() => this.panel(""), seg * 1000); }
  deQuien(tipo, en) { this.pend = { tipo, en }; this.panel(`<b>${TIPOS[tipo].n}, ¿de quién?</b><div class="vc-dos"><button type="button" class="l" data-q="l">${esc(this.p.local)}</button><button type="button" class="v" data-q="v">${esc(this.p.visita)}</button></div>`, 12); }
  hecha(m) { this.ultima = m; this.panel(`<b>${TIPOS[m.tipo].n}, minuto ${m.min}</b><span>${esc(m.equipo === "l" ? this.p.local : this.p.visita)}${m.jugador ? ", " + esc(m.jugador) : ""}</span><div class="vc-ex"><button type="button" data-u="quienFue">${m.jugador ? "Cambiar jugador" : "Quién fue"}</button><button type="button" data-u="donde">Dónde</button><button type="button" data-u="deshace">Deshacer</button></div>`, 9); }
  quienFue() { const t = this.ultima.equipo === "l" ? this.p.lid : this.p.vid, G = (this.gente || []).filter((x) => x.team_id === t); this.panel(`<b>Quién fue</b>${G.length ? `<div class="vc-nu">${G.map((x) => `<button type="button" data-j="${esc(x.player_id)}">${x.number != null ? `<b>${esc(x.number)}</b>` : ""}<small>${esc(x.name.split(" ")[0])}</small></button>`).join("")}</div>` : `<form class="vc-no"><input name="n" maxlength="60" placeholder="Nombre o número" autocomplete="off"><button type="submit">Listo</button></form>`}`, 25);
    const f = this.caja.querySelector(".vc-no"); if (f) { f.n.focus(); f.onsubmit = (e) => { e.preventDefault(); const n = f.n.value.trim(); if (n) { this.ultima.jugador = /^\d+$/.test(n) ? "#" + n : n; this.guarda(this.ultima); } this.hecha(this.ultima); }; } }
  deJug(id) { const x = this.gente.find((g) => g.player_id === id); if (x) { Object.assign(this.ultima, { jugador: x.name, jid: id }); this.guarda(this.ultima); } this.hecha(this.ultima); }
  donde() { this.panel(`<div class="vc-lug"><p><b>Toca el lugar</b><span>${esc(this.ultima.equipo === "l" ? this.p.local : this.p.visita)} ataca hacia la derecha</span></p><div class="vp-can vc-can"><svg viewBox="0 0 105 68" role="img" aria-label="Cancha">${LINEAS}</svg></div></div>`, 20); const s = this.caja.querySelector(".vc-can svg"); s.onclick = (e) => { e.stopPropagation(); const r = s.getBoundingClientRect(); Object.assign(this.ultima, { x: +((e.clientX - r.left) / r.width).toFixed(3), y: +((e.clientY - r.top) / r.height).toFixed(3) }); this.guarda(this.ultima); this.hecha(this.ultima); }; }
  deshace() { const m = this.ultima; this.marcas = this.marcas.filter((x) => x.id !== m.id); Promise.resolve(base.desmarca(this.p, m.id)).catch(() => {}); this.panel(""); this.aviso("Quitado"); this.pinta(); }
  dedos(z) { const P = new Map(); let d0 = 0, z0 = 1; const di = () => { const [a, b] = [...P.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
    z.addEventListener("pointerdown", (e) => { if (this.cam.modo !== "dedo") return; z.setPointerCapture(e.pointerId); P.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (P.size === 2) { d0 = di(); z0 = this.cam.enc.meta.z; } });
    z.addEventListener("pointermove", (e) => { const a = P.get(e.pointerId); if (!a) return; const r = z.getBoundingClientRect(); if (P.size === 1) this.cam.mueve((e.clientX - a.x) / r.width, (e.clientY - a.y) / r.height); P.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (P.size === 2 && d0) this.cam.acerca(z0 * di() / d0); });
    ["pointerup", "pointercancel"].forEach((k) => z.addEventListener(k, (e) => P.delete(e.pointerId))); z.addEventListener("wheel", (e) => { if (this.cam.modo === "dedo") { e.preventDefault(); this.cam.acerca(this.cam.enc.meta.z * (e.deltaY < 0 ? 1.1 : .9)); } }, { passive: false }); }
  async otraCamara() { const L = await camaras(); if (L.length < 2) return this.aviso("Este aparato solo tiene una cámara."); const i = L.findIndex((c) => c.deviceId === ((this.cam.origen.getVideoTracks()[0] || {}).getSettings() || {}).deviceId), n = L[(i + 1) % L.length]; try { await this.cam.abrir({ id: n.deviceId }); this.aviso(n.label ? n.label.replace(/\(.*?\)/g, "").trim() : "Cámara cambiada"); } catch (e) { this.aviso("Esa cámara no abrió. Sigue la anterior."); } }
  async termina() {
    const js = this.marcas.filter(esJugada).length, r = reloj(this.marcas); if (!confirm(r.fase === "2T" || r.fase === "final" ? "¿Terminar el partido? Se apaga la cámara y se sacan las jugadas." : "¿Apagar la cámara? Lo grabado se queda guardado.")) return;
    if (r.fase === "2T") this.marca("termina"); const c = this.caja; c.classList.add("fin"); this.panel(""); const dice = (t) => { let a = c.querySelector(".vc-fin"); if (!a) { a = document.createElement("div"); a.className = "vc-fin"; a.setAttribute("role", "status"); c.append(a); } a.textContent = t; }; dice("Guardando el partido");
    if (this.tr) await this.tr.parar(); if (this.gr) await this.gr.parar(); await Promise.resolve(base.cierra(this.p)).catch(() => {}); this.cam.cerrar(); let n = { n: 0 }; if (js && this.gr) n = await sacaTodas(this.p, this.marcas, dice).catch((e) => { console.warn(e); return { n: 0 }; });
    this.suelta(); S = null; toast(n.n ? `${n.n} ${n.n === 1 ? "jugada quedó" : "jugadas quedaron"} en video.` : "Partido guardado."); const h = "#/video/partido/" + this.p.id; if (location.hash === h) window.__reload(); else location.hash = h;
  }
  suelta() { this.timers.forEach(clearInterval); if (this.vuelve) document.removeEventListener("visibilitychange", this.vuelve); if (this.nocierre) removeEventListener("beforeunload", this.nocierre); if (this.cam) this.cam.cerrar(); if (this.caja) this.caja.remove(); document.body.classList.remove("con-cam"); }
}
// Si se cambia de pantalla con la cámara prendida, la cámara no se cierra: se queda encima hasta que la apaguen.
export const abierta = () => S;

// ---------- video de otra cámara (XbotGo, GoPro, otro celular) ----------
let O = null;
export function hojaOtra(p, d, listo) {
  O = { p, marcas: d.marcas.slice(), listo, desde: null }; sheet.open("Video de otra cámara", `${p.local} contra ${p.visita}`, `<div class="vp-ot"><p>Sirve el video de cualquier cámara, también de las que siguen el balón solas. El video completo se queda en tu aparato: de ahí salen las jugadas.</p><label class="btn vp-ar">Elegir el video<input type="file" accept="video/*" class="sr"></label><div id="vo"></div></div>`);
  document.querySelector("#sheet .vp-ar input").onchange = (e) => { const f = e.target.files[0]; if (f) conArchivo(f); };
}
function conArchivo(f) {
  if (O.url) URL.revokeObjectURL(O.url); O.archivo = f; O.url = URL.createObjectURL(f); const ya = O.marcas.some((m) => m.tipo === "inicia");
  document.getElementById("vo").innerHTML = `<video src="${O.url}" controls playsinline preload="metadata"></video><p id="vo-t">${ya ? "Pon el video justo en el silbatazo inicial y toca el botón. Con eso, todo lo que marcaste cae en su lugar." : "Pon el video justo en el silbatazo inicial y toca el botón. Luego marca las jugadas mientras lo ves."}</p><button type="button" class="btn" data-vpj="aqui">Aquí empieza el partido</button><div id="vo-m" hidden><div class="vo-e" role="group" aria-label="De qué equipo"><button type="button" data-vpj="eq" data-e="l" aria-pressed="true">${esc(O.p.local)}</button><button type="button" data-vpj="eq" data-e="v" aria-pressed="false">${esc(O.p.visita)}</button></div><label class="vo-j">Quién fue, si lo sabes<span id="vo-j"></span></label><div class="vo-f">${Object.keys(TIPOS).map((k) => `<button type="button" data-vpj="ev" data-k="${k}">${ic(k)}<small>${TIPOS[k].n}</small></button>`).join("")}</div><ol class="vp-lin" id="vo-l"></ol><button type="button" class="btn" data-vpj="sacar">Sacar las jugadas</button></div>`; O.eq = "l"; voQuien();
  if (!O.gente) quien().then((y) => jugadores(y, O.p.id)).then((r) => { if (O) { O.gente = r || []; voQuien(); } }).catch(() => {});
}
const voQuien = () => { const c = document.getElementById("vo-j"); if (!c) return; const t = O.eq === "l" ? O.p.lid : O.p.vid, G = (O.gente || []).filter((x) => x.team_id === t); c.innerHTML = G.length ? `<select><option value="">Sin nombre</option>${G.map((x) => `<option value="${esc(x.player_id)}">${esc([x.number, x.name].filter((z) => z != null).join(" · "))}</option>`).join("")}</select>` : `<input maxlength="60" placeholder="Nombre o número" autocomplete="off">`; };
const voLista = () => { const l = document.getElementById("vo-l"); if (l) l.innerHTML = O.marcas.filter(esJugada).sort((a, b) => a.en - b.en).map((m) => `<li class="${m.equipo || ""}"><i>${m.min || ""}'</i><b>${TIPOS[m.tipo].n}</b><span>${esc([m.jugador, m.equipo === "l" ? O.p.local : O.p.visita].filter(Boolean).join(", "))}</span></li>`).join(""); };
export async function hoja(k, t) {
  const v = document.querySelector("#vo video"); if (!O || !v) return;
  if (k === "aqui") { let ini = O.marcas.find((m) => m.tipo === "inicia"); if (!ini) { ini = { id: nueva(), partido: O.p.id, tipo: "inicia", equipo: null, en: O.p.fecha ? new Date(O.p.fecha).getTime() : Date.now() - (v.duration || 0) * 1000 }; O.marcas.push(ini); await base.marca(O.p, ini); } O.desde = ini.en - v.currentTime * 1000; document.getElementById("vo-m").hidden = false; t.textContent = "Volver a poner el inicio"; t.classList.add("ghost"); document.getElementById("vo-t").textContent = "Listo. Si falta alguna jugada, pausa el video donde pasó y tócala."; return voLista(); }
  if (k === "eq") { O.eq = t.dataset.e; document.querySelectorAll("#vo [data-e]").forEach((b) => b.setAttribute("aria-pressed", b === t)); return voQuien(); }
  if (k === "ev") { const q = document.querySelector("#vo-j > *"), va = q ? q.value.trim() : "", g = (O.gente || []).find((x) => x.player_id === va); if (q) q.value = ""; const en = O.desde + v.currentTime * 1000, m = { id: nueva(), partido: O.p.id, tipo: t.dataset.k, equipo: O.eq, jugador: g ? g.name : va || null, jid: g ? va : null, x: null, y: null, en, min: minuto(O.marcas, en, (store(CFG) || {}).mitad || 45) }; O.marcas.push(m); await base.marca(O.p, m); return voLista(); }
  if (k === "sacar") return sheet.guard(async () => { v.pause(); t.disabled = true; await base.abre(O.p, { solo: true }); await base.cierra(O.p); const r = await sacaTodas(O.p, O.marcas, (x) => { t.textContent = x; }, { archivo: O.archivo, desde: O.desde }); URL.revokeObjectURL(O.url); sheet.close(); toast(r.n ? `${r.n} ${r.n === 1 ? "jugada lista" : "jugadas listas"}.` : "No salieron jugadas nuevas de ese video.", !r.n); const f = O.listo; O = null; f(); });
}
export { borrarPartido, dePartido };
