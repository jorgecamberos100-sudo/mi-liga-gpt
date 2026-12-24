// Pantalla de llamada al asistente automático. Se carga diferida (ver index.js): nada de
// esto se descarga hasta que alguien pica «Llamar», y el micrófono no se abre hasta picar
// «Llamar» dentro de la pantalla. Al colgar se apagan micrófono y voz y se borra la
// conversación de la pantalla: no se graba ni se guarda nada, ni en el navegador ni en red.
import { esc } from "../util.js";
import { LIMITS } from "../chatbot.js";
import { responder, saludo, preguntasComunes, contextoPublico, AVISO_AUDIO, norm } from "./respuestas.js";

function cargarEstilos() {
  if (document.getElementById("llamada-css")) return;
  const l = document.createElement("link");
  l.id = "llamada-css"; l.rel = "stylesheet";
  l.href = new URL("./llamada.css", import.meta.url).href;
  document.head.appendChild(l);
}

// La mejor voz en español que tenga el aparato: es-MX primero, luego es-419 / es-US / es,
// con preferencia por las voces conocidas de Google, Microsoft y Apple.
export function elegirVoz(voces) {
  const puntaje = (v) => {
    const lang = String(v.lang || "").toLowerCase().replace("_", "-");
    let p = lang === "es-mx" ? 100 : lang === "es-419" ? 82 : lang === "es-us" ? 74
      : lang.startsWith("es") ? 55 : 0;
    if (!p) return 0;
    if (/google|microsoft|sabina|dalia|paulina|monica|mónica|jorge|luciana/i.test(v.name || "")) p += 8;
    if (v.localService) p += 2;
    if (v.default) p += 1;
    return p;
  };
  return [...(voces || [])].map((v) => [puntaje(v), v]).filter(([p]) => p > 0)
    .sort((a, b) => b[0] - a[0]).map(([, v]) => v)[0] || null;
}

const INTERRUMPE = /^(espera|para|alto|detente|oye|una pregunta|perdon|perdón)\b[ ,]*/i;
// ¿Lo oído es la propia voz del asistente saliendo por la bocina? (eco)
function esEco(oido, hablado) {
  const a = norm(oido).split(" ").filter((w) => w.length > 2);
  if (!a.length || !hablado) return false;
  const b = new Set(norm(hablado).split(" "));
  return a.filter((w) => b.has(w)).length / a.length >= 0.7;
}

export function abrirPantalla(ctx, opciones = {}) {
  cargarEstilos();
  const { liga } = contextoPublico(ctx);
  const previo = document.activeElement;
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition || null;
  const tts = "speechSynthesis" in window ? window.speechSynthesis : null;
  let voz = tts ? elegirVoz(tts.getVoices()) : null;
  if (tts && tts.addEventListener) tts.addEventListener("voiceschanged", () => { voz = elegirVoz(tts.getVoices()) || voz; });

  const fondo = document.createElement("div");
  fondo.className = "llamada-fondo";
  fondo.innerHTML = `<section class="llamada" role="dialog" aria-modal="true" aria-labelledby="ll-titulo">
    <p class="ll-kicker">Asistente automático</p>
    <h2 id="ll-titulo">${esc(liga.nombre ? "Llamar a " + liga.nombre : "Llamar a la liga")}</h2>
    <p class="ll-estado" role="status" aria-live="polite"><span class="ll-punto" aria-hidden="true"></span><span class="ll-estado-txt">Listo para llamar</span><span class="ll-reloj" aria-hidden="true"></span></p>
    <p class="ll-aviso">${esc(AVISO_AUDIO)} Solo responde con la información pública de la liga; puede equivocarse, confirma con tu liga.</p>
    <div class="ll-log" role="log" aria-live="polite" aria-label="Conversación"></div>
    <div class="ll-comunes" hidden><p>Puedes picar una pregunta:</p><div class="ll-comunes-btns"></div></div>
    <form class="ll-form" hidden>
      <label class="ll-sr" for="ll-input">Escribe tu pregunta</label>
      <input id="ll-input" name="q" maxlength="300" autocomplete="off" placeholder="O escribe tu pregunta">
      <button type="submit" class="ll-btn ll-btn-suave">Preguntar</button>
    </form>
    <div class="ll-controles">
      <button type="button" class="ll-btn ll-btn-llamar">Llamar</button>
      <button type="button" class="ll-btn ll-btn-suave" data-ll="interrumpir" hidden>Interrumpir</button>
      <button type="button" class="ll-btn ll-btn-suave" data-ll="repetir" hidden>Repetir</button>
      <button type="button" class="ll-btn ll-btn-colgar" data-ll="colgar">Cerrar</button>
    </div>
  </section>`;
  document.body.appendChild(fondo);
  const $ = (s) => fondo.querySelector(s);
  const log = $(".ll-log"), estadoTxt = $(".ll-estado-txt"), punto = $(".ll-punto"), reloj = $(".ll-reloj");
  const btnLlamar = $(".ll-btn-llamar"), btnColgar = $('[data-ll="colgar"]');
  const btnInterrumpir = $('[data-ll="interrumpir"]'), btnRepetir = $('[data-ll="repetir"]');
  const form = $(".ll-form"), input = $("#ll-input"), comunes = $(".ll-comunes");

  let enLlamada = false, hablando = "", ultimoTexto = "", fallos = 0, preguntas = 0;
  let rec = null, sinMic = !SR, erroresRed = 0, inicio = 0, timer = 0, cerrada = false;
  let resolverCierre;
  const promesaCierre = new Promise((r) => { resolverCierre = r; });

  const estado = (txt, clase) => { estadoTxt.textContent = txt; punto.className = "ll-punto" + (clase ? " " + clase : ""); };
  const decirEnLog = (quien, texto) => {
    const p = document.createElement("p");
    p.className = "ll-" + quien; p.textContent = texto;
    log.appendChild(p); log.scrollTop = log.scrollHeight;
  };

  function hablar(texto, alTerminar) {
    ultimoTexto = texto || ultimoTexto;
    if (!tts || !texto) { hablando = ""; btnInterrumpir.hidden = true; if (enLlamada) estado(sinMic ? "Escribe tu pregunta" : "Te escucho…", sinMic ? "" : "escuchando"); alTerminar && alTerminar(); return; }
    tts.cancel();
    hablando = texto;
    estado("Hablando… (puedes interrumpir)", "hablando");
    btnInterrumpir.hidden = false;
    // Por frases: si interrumpen, se corta limpio y no se queda a media palabra larga.
    const frases = texto.match(/[^.!?]+[.!?]+|\S[^.!?]*$/g) || [texto];
    let quedan = frases.length;
    frases.forEach((frase) => {
      const u = new SpeechSynthesisUtterance(frase.trim());
      u.lang = "es-MX"; if (voz) u.voice = voz; u.rate = 1; u.pitch = 1;
      u.onend = u.onerror = () => { if (--quedan <= 0 && hablando === texto) { hablando = ""; btnInterrumpir.hidden = true; if (enLlamada) estado(sinMic ? "Escribe tu pregunta" : "Te escucho…", sinMic ? "" : "escuchando"); alTerminar && alTerminar(); } };
      tts.speak(u);
    });
  }
  const interrumpir = () => { if (tts) tts.cancel(); hablando = ""; btnInterrumpir.hidden = true; if (enLlamada) estado(sinMic ? "Escribe tu pregunta" : "Te escucho…", sinMic ? "" : "escuchando"); };

  function mostrarComunes() {
    if (!comunes.hidden) return;
    comunes.hidden = false;
    $(".ll-comunes-btns").innerHTML = preguntasComunes(ctx)
      .map((q) => `<button type="button" class="ll-btn ll-btn-suave" data-q="${esc(q)}">${esc(q)}</button>`).join("");
    comunes.querySelectorAll("[data-q]").forEach((b) => (b.onclick = () => preguntar(b.dataset.q)));
  }

  function preguntar(q) {
    q = String(q || "").trim(); if (!q || !enLlamada) return;
    if (++preguntas > LIMITS.perSession) {
      decirEnLog("bot", "Llegaste al máximo de preguntas de esta llamada. Cuelga y vuelve a llamar si necesitas más.");
      return hablar("Llegaste al máximo de preguntas de esta llamada. Cuelga y vuelve a llamar si necesitas más.");
    }
    decirEnLog("me", q);
    const r = responder(q, ctx);
    if (r.repetir) return hablar(ultimoTexto || saludo(ctx));
    decirEnLog("bot", r.texto);
    if (!r.entendido && ++fallos >= 2) mostrarComunes();
    if (r.entendido) fallos = 0;
    hablar(r.texto, r.despedida ? () => colgar() : null);
  }

  function escuchar() {
    if (!SR || sinMic || !enLlamada || rec) return;
    rec = new SR();
    rec.lang = "es-MX"; rec.continuous = true; rec.interimResults = true; rec.maxAlternatives = 1;
    rec.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const texto = e.results[i][0].transcript.trim();
        if (!texto) continue;
        if (!e.results[i].isFinal) { if (!hablando) estado("Te escucho: «" + texto + "»", "escuchando"); continue; }
        if (hablando) {
          if (esEco(texto, hablando)) continue; // se oyó a sí mismo por la bocina
          const m = texto.match(INTERRUMPE);
          interrumpir(); // interrumpible por voz
          const resto = m ? texto.slice(m[0].length).trim() : texto;
          if (resto) preguntar(resto); else estado("Te escucho…", "escuchando");
        } else preguntar(texto);
      }
    };
    rec.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") pasarAEscribir("No diste permiso al micrófono. No pasa nada: escribe tu pregunta aquí abajo y te respondo igual.");
      else if (e.error === "network" && ++erroresRed >= 3) pasarAEscribir("El reconocimiento de voz no está respondiendo. Escribe tu pregunta aquí abajo.");
      // no-speech / aborted: onend vuelve a escuchar solo.
    };
    rec.onend = () => { rec = null; if (enLlamada && !sinMic) setTimeout(escuchar, 250); };
    try { rec.start(); } catch (e) { rec = null; }
  }
  function pasarAEscribir(mensaje) {
    if (sinMic && mensaje) { /* ya estaba en modo escribir */ }
    sinMic = true;
    if (rec) { try { rec.stop(); } catch (e) { /* ya parado */ } rec = null; }
    form.hidden = false;
    estado("Escribe tu pregunta", "");
    if (mensaje) { decirEnLog("bot", mensaje); }
    input.focus();
  }

  function llamar() {
    if (enLlamada) return;
    enLlamada = true; inicio = Date.now();
    btnLlamar.hidden = true; btnColgar.textContent = "Colgar"; btnRepetir.hidden = false;
    form.hidden = false;
    timer = setInterval(() => {
      const s = Math.floor((Date.now() - inicio) / 1000);
      reloj.textContent = " · " + Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
    }, 1000);
    const hola = saludo(ctx);
    decirEnLog("bot", hola);
    if (sinMic) {
      decirEnLog("bot", "Este navegador no reconoce voz aquí, así que escríbeme tu pregunta y te respondo" + (tts ? " en voz alta." : " en pantalla."));
      estado("Escribe tu pregunta", "");
      hablar(hola, () => input.focus());
    } else {
      estado("Te escucho…", "escuchando");
      escuchar(); // el micrófono solo se abre aquí, al picar Llamar
      hablar(hola);
    }
    btnColgar.focus();
  }

  function colgar() {
    if (cerrada) return;
    cerrada = true; enLlamada = false;
    clearInterval(timer);
    if (rec) { try { rec.abort(); } catch (e) { /* ya parado */ } rec = null; }
    if (tts) tts.cancel();
    hablando = "";
    fondo.remove(); // la conversación se va con la pantalla: no se guarda
    if (previo && previo.focus) previo.focus();
    resolverCierre();
    if (opciones.onColgar) opciones.onColgar();
  }

  btnLlamar.onclick = llamar;
  btnColgar.onclick = colgar;
  btnInterrumpir.onclick = interrumpir;
  btnRepetir.onclick = () => hablar(ultimoTexto || saludo(ctx));
  form.onsubmit = (e) => { e.preventDefault(); const q = input.value; input.value = ""; interrumpir(); preguntar(q); };
  fondo.addEventListener("click", (e) => { if (e.target === fondo && !enLlamada) colgar(); });
  fondo.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { e.preventDefault(); colgar(); }
    if (e.key === "Tab") { // el foco se queda dentro de la llamada
      const focos = [...fondo.querySelectorAll("button:not([hidden]), input")].filter((x) => x.offsetParent !== null);
      if (!focos.length) return;
      const i = focos.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); focos[focos.length - 1].focus(); }
      else if (!e.shiftKey && i === focos.length - 1) { e.preventDefault(); focos[0].focus(); }
    }
  });
  btnLlamar.focus();
  return { cerrar: colgar, cerrada: promesaCierre, elemento: fondo };
}
