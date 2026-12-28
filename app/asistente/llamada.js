// La llamada con el asistente, por internet y sin costo: la voz y el oído son los del propio navegador.
// Saluda, escucha, contesta hablando y sigue hasta que la persona cuelga. Se le puede interrumpir.
// Si no entiende, pide repetir; a la segunda, deja en pantalla las preguntas comunes. Donde el navegador no puede escuchar, se escribe.
// No graba ni guarda nada. El navegador, para entender la voz, puede mandar el audio a Google o a Apple: se avisa en pantalla.
// Sin internet el navegador no entiende la voz: ahí contesta con el oído y la voz guardados en el aparato (oido.js y ../video/voz.js).
import { esc } from "../util.js";
import { motor, preguntar } from "./datos.js";
import { SUGERENCIAS, plano } from "./motor.js";
import { ICONO, botones } from "./chat.js";
import { haySenal, sinSenal } from "../red.js";
import * as oido from "./oido.js";
import * as piper from "../video/voz.js";
import * as clon from "./clon.js"; // la voz elegida de la liga, para lo que ya está grabado

const ESCUDO = new URL("../../img/marca/escudo.webp", import.meta.url).href;
const SR = typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition);
const IOS = typeof navigator !== "undefined" && /iphone|ipad|ipod/i.test(navigator.userAgent);
const I = {
  mic: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/></svg>',
  micx: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M4 4l16 16"/></svg>',
  teclado: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/></svg>',
  colgar: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 14.5c4.8-4.5 12.2-4.5 17 0l-2.2 2.6-3.4-1.2-.3-2.4a10 10 0 0 0-5.2 0l-.3 2.4-3.4 1.2z" fill="currentColor" stroke="none"/></svg>',
  voz: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/></svg>',
  vozx: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4zM16 9.5l5 5M21 9.5l-5 5"/></svg>',
};

// ---------- la voz del aparato: la mejor que tenga en español de México ----------
let VOZ = null, vozVista = false;
async function vozDelAparato(soloDeAqui = false) {
  if (!("speechSynthesis" in window)) return null;
  let v = speechSynthesis.getVoices();
  if (!v.length) await new Promise((ok) => { const t = setTimeout(ok, 1200); speechSynthesis.addEventListener("voiceschanged", () => { clearTimeout(t); ok(); }, { once: true }); });
  v = speechSynthesis.getVoices().filter((x) => /^es/i.test(x.lang) && (!soloDeAqui || x.localService)); // las que hablan por internet no sirven sin señal
  const nota = (x) => (/es[-_]MX/i.test(x.lang) ? 40 : /es[-_](US|419)/i.test(x.lang) ? 26 : /es[-_](CO|AR|CL|PE|VE)/i.test(x.lang) ? 18 : 8)
    + (/natural|neural|enhanced|premium|mejorad/i.test(x.name) ? 14 : 0) + (/google/i.test(x.name) ? 9 : 0) + (/paulina|m[oó]nica|sabina|dalia|jorge|juan/i.test(x.name) ? 7 : 0) + (x.localService ? 2 : 0) - (/compact|eloquence|espeak/i.test(x.name) ? 20 : 0);
  return v.sort((a, b) => nota(b) - nota(a))[0] || null;
}
// Chrome corta las frases largas: se dicen por oraciones, en fila.
const oraciones = (t) => String(t).replace(/\s+/g, " ").match(/[^.!?;]+[.!?;]*/g) || [t];
// Lo que se lee raro en voz alta.
export const paraOir = (t) => String(t).replace(/\bF\.\s?C\.?/g, "F C").replace(/\bvs\.?\b/gi, "contra").replace(/(\d+)\s*-\s*(\d+)/g, "$1 a $2").replace(/\bpts\b/gi, "puntos").replace(/\b1ra\b/gi, "primera").replace(/\b2da\b/gi, "segunda").replace(/[()]/g, ", ");

const AVISO = "No se graba ni se guarda nada. Para entender tu voz, tu navegador puede mandar el audio a Google o a Apple.", AVISO_AQUI = "Sin internet: tu voz se entiende aquí mismo, en tu aparato. No se graba ni se guarda nada.";

let abierta = null;
export async function llamar() {
  if (abierta) return abierta.foco();
  const m = await motor().catch(() => null);
  const liga = (m && m.nombreLiga) || "la liga";
  const caja = document.createElement("div"); caja.className = "lla"; caja.setAttribute("role", "dialog"); caja.setAttribute("aria-modal", "true"); caja.setAttribute("aria-label", "Llamada con el asistente de " + liga);
  caja.innerHTML = `<div class="lla-fondo" aria-hidden="true"></div>
    <header class="lla-h"><img src="${ESCUDO}" alt=""><div><b>${esc(liga)}</b><span>Asistente automático</span></div><time class="lla-t" aria-label="Duración">00:00</time></header>
    <div class="lla-c"><div class="lla-e" data-e="conectando"><i></i><i></i><i></i><img src="${ESCUDO}" alt=""></div><p class="lla-s" aria-live="polite">Llamando…</p><button type="button" class="lla-int" data-ll="interrumpir" hidden>Toca para interrumpir</button></div>
    <div class="lla-log" role="log" aria-live="polite" aria-label="Lo que se dice en la llamada"></div>
    <div class="lla-acc"></div>
    <div class="lla-ideas" hidden><p>Preguntas comunes</p><div>${SUGERENCIAS.map((s) => `<button type="button" data-q="${esc(s)}">${esc(s)}</button>`).join("")}</div></div>
    <form class="lla-f" hidden><input name="q" maxlength="300" placeholder="Escribe tu pregunta" aria-label="Escribe tu pregunta" autocomplete="off" enterkeyhint="send"><button type="submit" aria-label="Enviar">${ICONO.enviar}</button></form>
    <p class="lla-aviso">${AVISO}</p>
    <nav class="lla-b" aria-label="Controles de la llamada">
      <button type="button" data-ll="mic" aria-pressed="false"${SR ? "" : " hidden"}>${I.mic}<span>Silenciar</span></button>
      <button type="button" class="lla-x" data-ll="colgar">${I.colgar}<span>Colgar</span></button>
      <button type="button" data-ll="teclado" aria-pressed="false">${I.teclado}<span>Escribir</span></button>
      <button type="button" data-ll="voz" aria-pressed="false">${I.voz}<span>Sin voz</span></button></nav>`;
  document.body.append(caja); document.body.classList.add("en-llamada");
  const $ = (s) => caja.querySelector(s), log = $(".lla-log"), est = $(".lla-s"), ring = $(".lla-e"), form = $(".lla-f"), ideas = $(".lla-ideas"), acc = $(".lla-acc"), interr = $(".lla-int");
  const antes = document.activeElement; const inicio = Date.now();
  const reloj = setInterval(() => { const s = Math.floor((Date.now() - inicio) / 1000); $(".lla-t").textContent = String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0"); }, 1000);

  let fin = false, estado = "conectando", hablando = "", fallas = 0, silencios = 0, micOn = !!SR, mudo = !("speechSynthesis" in window), rec = null, recVivo = false, dicho = "";
  // aqui: sin internet (o sin oído del navegador) se usa lo guardado en el aparato. vozAqui: hablar con la voz guardada, si el aparato no trae una propia en español.
  let aqui = false, vozAqui = false, sonando = null, oye = null;
  const oidoListo = oido.disponible() ? oido.lista() : Promise.resolve(false), piperListo = piper.disponible() ? piper.lista().catch(() => false) : Promise.resolve(false);
  const sinRed = haySenal(1500).then(async (hay) => { if (!hay || !SR) await pasaAqui(!hay); });
  async function pasaAqui(sinInternet) {
    if (!(await oidoListo) || fin) return false;
    aqui = true; micOn = true; oido.preparar().catch(() => {}); /* se va abriendo mientras saluda */ $('[data-ll="mic"]').hidden = false; marcaMic(); if (sinInternet) $(".lla-aviso").textContent = AVISO_AQUI; if (!form.q.value) escribir(false); return true;
  }
  const pon = (e, txt) => { estado = e; ring.dataset.e = e; est.textContent = txt; interr.hidden = e !== "hablando"; };
  const dice = (quien, t) => { log.insertAdjacentHTML("beforeend", `<p class="${quien}">${esc(t)}</p>`); log.scrollTop = log.scrollHeight; };
  const escribir = (si) => { form.hidden = !si; $('[data-ll="teclado"]').setAttribute("aria-pressed", si); if (si) setTimeout(() => form.q.focus({ preventScroll: true }), 30); };
  if (mudo) { $('[data-ll="voz"]').hidden = true; }
  if (!SR) escribir(true);
  if (IOS && !SR) dice("sis", "Este navegador no puede escuchar: escribe tu pregunta y te contesto.");

  // ---- hablar ----
  async function habla(txt) {
    if (fin) return;
    if (mudo) { pon("listo", micOn ? "Te escucho" : "Escribe tu pregunta"); return; }
    hablando = plano(txt); pon("hablando", "Hablando…"); await sinRed;
    if (await clon.grabada(txt)) { if (SR && micOn && !IOS && !aqui) oir(); await clon.decir(txt); hablando = ""; if (!fin && estado === "hablando") escuchar(); return; } // grabada con la voz de la liga: también sin internet
    if (sinSenal()) { const v = await vozDelAparato(true); if (v) { VOZ = v; vozVista = false; vozAqui = false; } else vozAqui = await piperListo; } else if (vozAqui) vozAqui = false;
    if (vozAqui) { await hablaAqui(paraOir(txt)); hablando = ""; if (!fin && estado === "hablando") escuchar(); return; }
    if (!VOZ && !vozVista) { VOZ = await vozDelAparato(); vozVista = true; } // se busca una vez: si el aparato no tiene voz en español, no se espera en cada respuesta
    if (SR && micOn && !IOS && !aqui) oir(); // para poder interrumpirlo con la voz
    const partes = oraciones(paraOir(txt));
    await new Promise((ok) => {
      speechSynthesis.cancel(); let i = 0;
      let reloj = 0;
      const sig = () => {
        clearTimeout(reloj);
        if (fin || estado !== "hablando" || i >= partes.length) return ok();
        const t = partes[i++].trim(), u = new SpeechSynthesisUtterance(t); if (VOZ) { u.voice = VOZ; u.lang = VOZ.lang; } else u.lang = "es-MX"; u.rate = 1.02; u.pitch = 1;
        let ya = false; const listo = () => { if (!ya) { ya = true; sig(); } };
        u.onend = listo; u.onerror = listo; speechSynthesis.speak(u);
        reloj = setTimeout(() => { if (!ya) { speechSynthesis.cancel(); listo(); } }, 2600 + t.length * 95); // algunos aparatos nunca avisan que terminó
      };
      sig();
    });
    hablando = "";
    if (!fin && estado === "hablando") escuchar();
  }
  // La voz guardada: cada oración se prepara mientras suena la anterior.
  async function hablaAqui(txt) {
    const partes = oraciones(txt).map((t) => t.trim()).filter(Boolean); let sigue = partes.length ? piper.decir(partes[0]).catch(() => null) : null;
    for (let i = 0; i < partes.length; i++) {
      const wav = await sigue; if (fin || estado !== "hablando" || !wav) return; sigue = partes[i + 1] ? piper.decir(partes[i + 1]).catch(() => null) : null;
      await new Promise((ok) => { const u = URL.createObjectURL(wav), a = new Audio(u), ya = () => { URL.revokeObjectURL(u); if (sonando === a) sonando = null; ok(); }; sonando = a; a.onended = ya; a.onerror = ya; a.onpause = ya; a.play().catch(ya); });
    }
  }
  const callar = () => { if ("speechSynthesis" in window) speechSynthesis.cancel(); if (sonando) sonando.pause(); clon.callar(); hablando = ""; };

  // ---- escuchar ----
  function escuchar() {
    if (fin) return;
    if (aqui && micOn) return escuchaAqui();
    if (!SR || !micOn) return pon("listo", SR || aqui ? "Micrófono apagado: escribe o enciéndelo" : "Escribe tu pregunta");
    pon("escuchando", "Te escucho…"); oir();
  }
  function escuchaAqui() {
    if (oye) oye.parar(); pon("escuchando", "Te escucho…");
    oye = oido.escuchar({
      empieza() { if (estado === "escuchando") est.textContent = "Te oigo…"; }, piensa() { if (estado === "escuchando") pon("pensando", "Entendiendo…"); },
      texto(t) { oye = null; silencios = 0; est.textContent = "«" + t + "»"; atiende(t); },
      nada() { oye = null; if (fin || !micOn) return; silencios++; if (silencios === 2) return habla("¿Sigues ahí? Pregúntame lo que quieras de la liga."); if (silencios >= 4) return descansa(); escuchaAqui(); },
      error(e) { oye = null; if (fin) return; console.warn("oído", e); aqui = false; micOn = false; $('[data-ll="mic"]').hidden = true; escribir(true); dice("sis", e && e.name === "NotAllowedError" ? "No hay permiso para usar el micrófono. Escribe tu pregunta y te contesto hablando." : "No pude escuchar en este aparato. Escribe tu pregunta."); pon("listo", "Escribe tu pregunta"); },
    });
  }
  const descansa = () => { pon("listo", "Toca el micrófono para hablar"); micOn = false; marcaMic(); dice("sis", "Dejé de escuchar para cuidar tu batería. Toca el micrófono o escribe para seguir."); };
  function oir() {
    if (recVivo || fin || aqui) return;
    rec = new SR(); rec.lang = "es-MX"; rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1; dicho = "";
    rec.onresult = (e) => {
      let t = "", final = false; for (let k = e.resultIndex; k < e.results.length; k++) { t += e.results[k][0].transcript; if (e.results[k].isFinal) final = true; }
      t = t.trim(); if (!t) return;
      if (estado === "hablando") { // ¿es su propia voz la que se oye, o la persona quiere hablar?
        const w = plano(t).split(" ").filter(Boolean), suyo = w.filter((x) => hablando.includes(x)).length;
        if (w.length < 2 || suyo / w.length > .6) return;
        callar(); pon("escuchando", "Te escucho…");
      }
      dicho = t; est.textContent = "«" + t + "»";
      if (final) { silencios = 0; const q = t; dicho = ""; try { rec.abort(); } catch (x) { /* ya paró */ } recVivo = false; atiende(q); }
    };
    rec.onerror = (e) => {
      recVivo = false;
      if (e.error === "not-allowed" || e.error === "service-not-allowed") { micOn = false; $('[data-ll="mic"]').hidden = true; escribir(true); dice("sis", "No hay permiso para usar el micrófono. Escribe tu pregunta y te contesto hablando."); if (estado !== "hablando") pon("listo", "Escribe tu pregunta"); }
      else if (e.error === "network" || e.error === "language-not-supported") haySenal(1200).then((hay) => pasaAqui(!hay)).then((si) => { if (si) { if (estado !== "hablando") escuchar(); return; } micOn = false; $('[data-ll="mic"]').hidden = true; escribir(true); dice("sis", "Tu navegador no puede entender la voz ahora. Escribe tu pregunta."); if (estado !== "hablando") pon("listo", "Escribe tu pregunta"); });
    };
    rec.onend = () => {
      recVivo = false; if (fin || aqui) return;
      if (dicho && estado === "escuchando") { const q = dicho; dicho = ""; return atiende(q); } // terminó sin marcar como final
      if (estado === "hablando") { if (micOn && !IOS) setTimeout(oir, 120); return; }
      if (estado !== "escuchando" || !micOn) return;
      silencios++;
      if (silencios === 2) return habla("¿Sigues ahí? Pregúntame lo que quieras de la liga.");
      if (silencios >= 4) return descansa();
      setTimeout(oir, 150);
    };
    try { rec.start(); recVivo = true; } catch (e) { recVivo = false; }
  }
  const marcaMic = () => { const b = $('[data-ll="mic"]'); b.setAttribute("aria-pressed", !micOn); b.innerHTML = (micOn ? I.mic : I.micx) + `<span>${micOn ? "Silenciar" : "Activar"}</span>`; };

  // ---- contestar ----
  const ADIOS = /^(adios|eso es todo|es todo|ya es todo|colgar|cuelga|hasta luego|bye|nada mas|gracias adios|ya no)( gracias)?$/;
  async function atiende(q) {
    if (fin || !q.trim()) return;
    if (oye) { oye.parar(); oye = null; } callar(); dice("yo", q); acc.innerHTML = "";
    if (ADIOS.test(plano(q))) { dice("bot", "Gracias por llamar. ¡Que tengas buen día!"); await habla("Gracias por llamar. ¡Que tengas buen día!"); return colgar(); }
    pon("pensando", "Buscando…");
    const r = await preguntar(q).catch(() => null);
    if (fin) return;
    if (!r) { dice("bot", "Perdón, no pude revisar los datos. Revisa tu internet."); return habla("Perdón, no pude revisar los datos. Revisa tu internet."); }
    if (!r.entendio) fallas++; else fallas = 0;
    let txt = r.texto, voz = r.voz;
    if (!r.entendio && fallas === 1) { txt = "Perdón, no te entendí bien. ¿Me lo repites con otras palabras? Por ejemplo: ¿a qué hora juega mi equipo?"; voz = txt; }
    if (!r.entendio && fallas >= 2) { ideas.hidden = false; txt += " Te dejo en pantalla unas preguntas comunes."; voz += " Te dejo en pantalla unas preguntas comunes."; }
    dice("bot", txt); acc.innerHTML = botones(r.acciones);
    await habla(voz);
  }

  // ---- colgar ----
  function colgar() {
    if (fin) return; fin = true; callar(); try { rec && rec.abort(); } catch (e) { /* ya paró */ } if (oye) oye.parar(); setTimeout(oido.soltar, 400);
    clearInterval(reloj); document.removeEventListener("keydown", tecla); caja.classList.add("sale");
    setTimeout(() => { caja.remove(); document.body.classList.remove("en-llamada"); }, 260); abierta = null;
    if (antes && antes.focus) antes.focus({ preventScroll: true });
  }
  const tecla = (e) => { if (e.key === "Escape") colgar(); };
  document.addEventListener("keydown", tecla);
  caja.addEventListener("click", (e) => {
    const b = e.target.closest("[data-ll]"), q = e.target.closest("[data-q]");
    if (q) { ideas.hidden = true; return atiende(q.dataset.q); }
    if (!b) return;
    const k = b.dataset.ll;
    if (k === "colgar") return colgar();
    if (k === "interrumpir") { callar(); return escuchar(); }
    if (k === "teclado") return escribir(form.hidden);
    if (k === "voz") { mudo = !mudo; if (mudo) callar(); b.setAttribute("aria-pressed", mudo); b.innerHTML = (mudo ? I.vozx : I.voz) + `<span>${mudo ? "Con voz" : "Sin voz"}</span>`; if (mudo && estado === "hablando") escuchar(); return; }
    if (k === "mic") { micOn = !micOn; marcaMic(); if (!micOn) { try { rec && rec.abort(); } catch (x) { /* ya paró */ } recVivo = false; if (oye) { oye.parar(); oye = null; } if (estado === "escuchando") pon("listo", "Micrófono apagado: escribe o enciéndelo"); } else { silencios = 0; if (estado !== "hablando") escuchar(); } }
  });
  form.onsubmit = (e) => { e.preventDefault(); const q = form.q.value; form.q.value = ""; atiende(q); };

  abierta = { foco: () => caja.querySelector('[data-ll="colgar"]').focus(), colgar };
  caja.querySelector('[data-ll="colgar"]').focus({ preventScroll: true });
  // El saludo: quién contesta y qué se puede preguntar.
  const hola = `Hola, gracias por llamar a ${liga}. Te atiende el asistente automático de la liga: contesto con lo que la liga tiene publicado y no grabo nada. ¿En qué te ayudo?`;
  setTimeout(() => { if (fin) return; dice("bot", hola); habla(hola); }, 650);
  return abierta;
}
