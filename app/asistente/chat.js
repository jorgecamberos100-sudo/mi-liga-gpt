// El asistente por escrito. Se pone en la sección de Ayuda, en la portada y en la ventanita del botón flotante.
import { esc } from "../util.js";
import { preguntar, motor } from "./datos.js";
import { SUGERENCIAS } from "./motor.js";

export const ICONO = {
  chat: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5h16v10.5H9.5L5 20v-4H4z"/><path d="M8 9.5h8M8 12.5h5"/></svg>',
  tel: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h3.5l1.6 4.6-2.2 1.7a12 12 0 0 0 5.8 5.8l1.7-2.2L21 14.5V18a3 3 0 0 1-3.2 3A16.5 16.5 0 0 1 3 6.2 3 3 0 0 1 6 3z"/></svg>',
  enviar: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12l16-8-6 16-2.5-6.5z"/></svg>',
  oir: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/></svg>',
  x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  wa: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1.3-4.2A8.2 8.2 0 1 1 8.4 18.8z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-1 1a4 4 0 0 1-2-2l1-1-1-2z"/></svg>',
  mapa: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s6.5-6 6.5-11a6.5 6.5 0 1 0-13 0c0 5 6.5 11 6.5 11z"/><circle cx="12" cy="10" r="2.3"/></svg>',
  fb: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 8.5h2.6V5H14c-2.5 0-4 1.6-4 4v2H7.6v3.5H10V21h3.6v-6.5h2.6l.6-3.5h-3.2V9.3c0-.5.2-.8.4-.8z" fill="currentColor" stroke="none"/></svg>',
  link: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
};
// Los botones que acompañan una respuesta (llamar, WhatsApp, mapa…). Solo direcciones que la liga publicó.
export const botones = (acc) => (acc || []).filter((a) => /^(tel:|https:\/\/)/.test(a.href)).map((a) => `<a class="as-acc" href="${esc(a.href)}"${a.tipo === "tel" ? "" : ' target="_blank" rel="noopener"'}>${ICONO[a.tipo] || ICONO.link}<span>${esc(a.etiqueta)}</span></a>`).join("");

const LIMITE = 40; // preguntas por visita, para que nadie la sature

// opts.llamar: qué hacer al tocar «Llamar» (lo pone el botón flotante). opts.titulo y opts.compacto para la ventanita.
export function montarChat(el, opts = {}) {
  let n = 0, ocupado = false;
  el.innerHTML = `<section class="as-chat${opts.compacto ? " compacto" : ""}" aria-label="Asistente de la liga">
    ${opts.compacto ? "" : `<header class="as-h"><span class="as-av" aria-hidden="true">${ICONO.chat}</span><div><h2>${esc(opts.titulo || "Pregúntale a la liga")}</h2><p>Asistente automático · contesta con lo publicado en esta página</p></div>${opts.llamar ? `<button type="button" class="as-llamar" data-as="llamar">${ICONO.tel}<span>Llamar</span></button>` : ""}</header>`}
    <div class="as-log" role="log" aria-live="polite" aria-label="Conversación"></div>
    <div class="as-ideas" aria-label="Preguntas comunes">${SUGERENCIAS.map((i) => `<button type="button" data-q="${esc(i)}">${esc(i)}</button>`).join("")}</div>
    <form class="as-f"><input name="q" maxlength="300" placeholder="Escribe tu pregunta" aria-label="Tu pregunta" autocomplete="off" enterkeyhint="send"><button type="submit" aria-label="Enviar">${ICONO.enviar}</button></form>
    <p class="as-nota">Es un asistente automático: puede equivocarse. Para algo importante, confirma con la liga. No guarda lo que escribes.</p></section>`;
  const log = el.querySelector(".as-log"), form = el.querySelector("form"), ideas = el.querySelector(".as-ideas");
  const oir = (voz) => `<button type="button" class="as-oir" data-oir="${esc(voz)}" aria-label="Escuchar la respuesta">${ICONO.oir}<span>Escuchar</span></button>`; // con la voz grabada de la liga (clon.js)
  const dice = (quien, txt, extra = "", voz = null) => { log.insertAdjacentHTML("beforeend", `<div class="as-m ${quien}"><p>${esc(txt)}</p>${quien === "bot" && voz ? oir(voz) : ""}${extra}</div>`); log.scrollTop = log.scrollHeight; };
  motor().then((m) => { if (!log.children.length) { const h = `Hola, soy el asistente de ${m.nombreLiga}. Pregúntame por tu equipo, la tabla, los partidos, el goleo o cómo inscribirte.`; dice("bot", h, "", h); } }).catch(() => dice("bot", "No pude cargar los datos de la liga. Revisa tu internet y vuelve a intentar."));
  async function pregunta(q) {
    q = String(q || "").trim(); if (!q || ocupado) return;
    if (n >= LIMITE) return dice("bot", "Llegaste al máximo de preguntas de esta visita. Vuelve a abrir la página para seguir.");
    n++; ocupado = true; dice("yo", q); ideas.hidden = true;
    log.insertAdjacentHTML("beforeend", '<div class="as-m bot es" aria-label="Escribiendo"><i></i><i></i><i></i></div>'); log.scrollTop = log.scrollHeight;
    const [r] = await Promise.all([preguntar(q).catch(() => null), new Promise((ok) => setTimeout(ok, 380))]);
    log.querySelector(".es")?.remove(); ocupado = false;
    if (!r) return dice("bot", "No pude contestar ahora. Revisa tu internet y vuelve a intentar.");
    dice("bot", r.texto, `${botones(r.acciones)}${(r.sugerencias || []).length ? `<div class="as-sug">${r.sugerencias.map((s) => `<button type="button" data-q="${esc(s)}">${esc(s)}</button>`).join("")}</div>` : ""}`, r.voz || r.texto);
  }
  form.onsubmit = (e) => { e.preventDefault(); const q = form.q.value; form.q.value = ""; pregunta(q); };
  el.addEventListener("click", (e) => {
    const b = e.target.closest("[data-q]"); if (b && el.contains(b)) return pregunta(b.dataset.q);
    if (e.target.closest('[data-as="llamar"]') && opts.llamar) opts.llamar();
    const o = e.target.closest("[data-oir]"); if (o && el.contains(o)) escuchar(o);
  });
  // Escuchar: la respuesta con la voz grabada de la liga; otro toque la detiene.
  async function escuchar(b) {
    const voz = await import("./clon.js");
    if (b.classList.contains("on")) { voz.callar(); return; }
    el.querySelectorAll(".as-oir.on").forEach((x) => x.classList.remove("on")); voz.callar();
    b.classList.add("on"); b.querySelector("span").textContent = "Detener";
    try { await voz.decir(b.dataset.oir); } finally { b.classList.remove("on"); b.querySelector("span").textContent = "Escuchar"; }
  }
  return { pregunta, foco: () => form.q.focus({ preventScroll: true }) };
}
