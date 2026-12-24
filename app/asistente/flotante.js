// El botón del asistente, siempre a la mano en todas las pantallas. Al tocarlo da dos opciones: escribir o llamar.
// Lo pesado (motor, llamada) baja solo cuando se usa.
import { ICONO } from "./chat.js";

const CSS = new URL("../../styles/asistente.css", import.meta.url).href;
let fab = null, menu = null, panel = null, chat = null;
export const estilo = () => new Promise((ok) => {
  const ya = document.querySelector('link[href$="styles/asistente.css"]'); if (ya) return ya.sheet ? ok() : ya.addEventListener("load", ok, { once: true });
  const l = document.createElement("link"); l.rel = "stylesheet"; l.href = CSS; l.onload = ok; l.onerror = ok; document.head.append(l);
});

export async function llamar() { cerrarMenu(); await estilo(); (await import("./llamada.js")).llamar(); }
export async function escribir() {
  cerrarMenu(); await estilo();
  if (!panel) {
    panel = document.createElement("div"); panel.className = "as-p"; panel.setAttribute("role", "dialog"); panel.setAttribute("aria-label", "Escríbele a la liga");
    panel.innerHTML = `<div class="as-p-bd" data-ap="x"></div><div class="as-p-c"><header class="as-p-h"><span class="as-av" aria-hidden="true">${ICONO.chat}</span><div><b>Pregúntale a la liga</b><small>Asistente automático</small></div><button type="button" class="as-llamar" data-ap="llamar">${ICONO.tel}<span>Llamar</span></button><button type="button" class="as-p-x" data-ap="x" aria-label="Cerrar">${ICONO.x}</button></header><div class="as-p-b"></div></div>`;
    document.body.append(panel);
    panel.addEventListener("click", (e) => { const b = e.target.closest("[data-ap]"); if (!b) return; if (b.dataset.ap === "x") return cerrarPanel(); cerrarPanel(); llamar(); });
    panel.addEventListener("keydown", (e) => { if (e.key === "Escape") cerrarPanel(); });
    chat = (await import("./chat.js")).montarChat(panel.querySelector(".as-p-b"), { compacto: true });
  }
  panel.hidden = false; requestAnimationFrame(() => panel.classList.add("ab")); document.body.classList.add("con-panel");
  if (matchMedia("(pointer: fine)").matches) chat.foco();
}
function cerrarPanel() { if (!panel) return; panel.classList.remove("ab"); document.body.classList.remove("con-panel"); setTimeout(() => { if (!panel.classList.contains("ab")) panel.hidden = true; }, 240); fab && fab.focus({ preventScroll: true }); }
function cerrarMenu() { if (!menu || menu.hidden) return; menu.classList.remove("ab"); fab.setAttribute("aria-expanded", "false"); setTimeout(() => { if (!menu.classList.contains("ab")) menu.hidden = true; }, 200); }
function abrirMenu() { menu.hidden = false; void menu.offsetWidth; requestAnimationFrame(() => menu.classList.add("ab")); fab.setAttribute("aria-expanded", "true"); menu.querySelector("button").focus({ preventScroll: true }); }

// Que no tape la barra de abajo de la app ni la de los paneles, ni la tira de marcadores de la portada.
let pend = 0;
const pronto = () => { if (!pend) pend = requestAnimationFrame(() => { pend = 0; acomodar(); }); };
function acomodar() {
  if (!fab) return;
  const n = [...document.querySelectorAll(".ap-n, .tabbar")].find((x) => getComputedStyle(x).position === "fixed" && x.getBoundingClientRect().height);
  const r = n && n.getBoundingClientRect();
  let abajo = r && r.top < innerHeight ? Math.max(0, innerHeight - r.top) : 0;
  // La tira de marcadores llega al borde de abajo en la primera pantalla: mientras el botón la pisaría, va encima de ella.
  const t = document.querySelector(".mrc"), alto = fab.offsetHeight || 58, base = 18;
  if (t) { const q = t.getBoundingClientRect(), techo = innerHeight - abajo - base - alto; if (q.height && q.bottom > techo && q.top < innerHeight - abajo) abajo = Math.max(abajo, innerHeight - q.top - base + 10); }
  document.documentElement.style.setProperty("--fab-b", Math.round(abajo) + "px");
  const fuera = /^#\/?embed/.test(location.hash); fab.hidden = fuera; if (fuera) { cerrarMenu(); cerrarPanel(); }
}

export async function montarFlotante() {
  if (fab || /^#\/?embed/.test(location.hash) || window !== top && !/[?&]modo=/.test(location.search)) return;
  await estilo();
  fab = document.createElement("button"); fab.type = "button"; fab.className = "as-fab"; fab.setAttribute("aria-label", "Asistente de la liga: escribir o llamar"); fab.setAttribute("aria-expanded", "false"); fab.setAttribute("aria-haspopup", "menu");
  fab.innerHTML = `<span class="as-fab-i">${ICONO.chat}</span><span class="as-fab-t">¿Dudas?</span>`;
  menu = document.createElement("div"); menu.className = "as-menu"; menu.hidden = true; menu.setAttribute("role", "menu");
  menu.innerHTML = `<p>Pregúntale a la liga</p><button type="button" role="menuitem" data-op="escribir">${ICONO.chat}<span><b>Escribir</b><small>Te contesta al momento</small></span></button><button type="button" role="menuitem" data-op="llamar">${ICONO.tel}<span><b>Llamar</b><small>Habla con el asistente, sin costo</small></span></button>`;
  document.body.append(menu, fab);
  fab.onclick = () => (menu.hidden ? abrirMenu() : cerrarMenu());
  menu.onclick = (e) => { const b = e.target.closest("[data-op]"); if (b) (b.dataset.op === "llamar" ? llamar : escribir)(); };
  document.addEventListener("click", (e) => { if (!menu.hidden && !menu.contains(e.target) && !fab.contains(e.target)) cerrarMenu(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") cerrarMenu(); });
  addEventListener("hashchange", () => { cerrarMenu(); setTimeout(acomodar, 60); }); addEventListener("resize", pronto); addEventListener("scroll", pronto, { passive: true });
  // la app pinta su barra un momento después (y dentro de otros bloques): se vuelve a medir cada vez que cambia algo adentro
  new MutationObserver(pronto).observe(document.getElementById("app"), { childList: true, subtree: true });
  acomodar(); setTimeout(acomodar, 400);
}
