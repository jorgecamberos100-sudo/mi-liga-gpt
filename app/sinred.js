// Deja TODO guardado en el aparato con una sola visita con internet, para que después funcione completo sin señal.
// La página, las fotos y el recorrido los guarda sw.js al abrir. Aquí se completa lo demás, cuando la página ya se ve y nadie está tocando:
// el lector de la hoja, el que quita el fondo, el lector de códigos, el que arma el video, la voz y el oído de la llamada.
// Cada herramienta se baja y además se PRUEBA aquí mismo (lee un letrero, dice una palabra…): «listo» quiere decir que funcionó en este aparato, no que se bajó.
// Pesa bastante, así que no se le carga a cualquiera que entra a ver la tabla: solo a quien lleva la liga (y a todos en la versión de presentación, que está cerrada).
// Con datos del celular o ahorro de datos no empieza solo: deja un botón.
import { esc, store } from "./util.js";
import { MUESTRA } from "./config.js";
import { toast } from "./ui.js";
import { haySenal } from "./red.js";

const K = "sinred", VERSION = 1, HERR = "herramientas-v1";
const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));
const enHerr = async (...rx) => { const k = (await (await caches.open(HERR)).keys()).map((r) => r.url); return rx.every((r) => k.some((u) => r.test(u))); };
const pregunta = (d, ms = 20000) => new Promise((ok, no) => { const sw = navigator.serviceWorker.controller; if (!sw) return no(new Error("todavía no")); const c = new MessageChannel(), t = setTimeout(() => no(new Error("no contestó")), ms); c.port1.onmessage = (e) => { clearTimeout(t); ok(e.data); }; sw.postMessage(d, [c.port2]); });
const lienzo = (w, h, f) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, w, h); f && f(x); return c; };

// mb: lo que baja la primera vez. hay: si sigue guardada. hacer: bajarla y probarla.
const PIEZAS = [
  { id: "pagina", nombre: "la página completa", mb: 26, hay: async () => { const f = await pregunta({ que: "faltan" }); return f.letra && !f.faltan.length; },
    async hacer(av) { for (let v = 0; v < 2; v++) { const f = await pregunta({ que: "faltan" }), n = f.faltan.length; if (!f.letra) await pregunta({ que: "letra" }, 60000); if (!n) return; let i = 0; for (const u of f.faltan) { await fetch(u).then((r) => r.arrayBuffer()).catch(() => {}); av(++i / n); } } if ((await pregunta({ que: "faltan" })).faltan.length) throw new Error("faltan archivos de la página"); } },
  { id: "hoja", nombre: "la lectura de la hoja y de la INE", mb: 7, hay: () => enHerr(/tesseract\.js@/, /tesseract\.js-core@/),
    async hacer() { const { readBrowser } = await import("./ocr/engines.js"), c = lienzo(900, 200, (x) => { x.fillStyle = "#000"; x.font = "90px Arial, sans-serif"; x.fillText("Marcador 2 - 1", 60, 130); }); const t = await readBrowser(await new Promise((ok) => c.toBlob(ok, "image/png"))); if (!/marcador/i.test(t)) throw new Error("leyó: " + t.slice(0, 40)); } },
  { id: "codigo", nombre: "el lector de credenciales", mb: 1, hay: () => enHerr(/jsqr@/), async hacer() { const { JSQR } = await import("./league/mesa.js"); if (typeof (await import(/* fija en mesa.js */ JSQR)).default !== "function") throw new Error("sin lector"); } },
  { id: "fondo", nombre: "el fondo de la foto", mb: 10, hay: () => enHerr(/@mediapipe\/tasks-vision/, /selfie_segmenter/), async hacer() { const s = await (await import("./fondo.js")).prepara(), r = s.segment(lienzo(256, 256)); if (!r || !(r.confidenceMasks || []).length) throw new Error("sin recorte"); r.confidenceMasks.forEach((m) => m.close && m.close()); } },
  { id: "video", nombre: "el video de la jornada", mb: 2, hay: () => enHerr(/mediabunny@/, /aac-encoder@/), async hacer() { const [m] = await (await import("./video/codificar.js")).piezas(); if (!m.Output) throw new Error("sin armador"); } },
  { id: "estudio", nombre: "los videos de «Generar contenido»", mb: 206, hay: async () => (await import("./video/estudio/director.js")).completo(), async hacer(av) { await (await import("./video/estudio/director.js")).guardaTodo(av); } },
  { id: "voz", nombre: "la voz", mb: 92, puede: async () => (await import("./video/voz.js")).disponible(), hay: async () => (await (await import("./video/voz.js")).lista()) && enHerr(/piper-tts-web@/, /onnxruntime-web/, /piper_phonemize\.data/),
    async hacer(av) { const v = await import("./video/voz.js"); await v.preparar((p) => av(p * .8)); const w = await v.decir("Listo."); if (!w || w.size < 4000) throw new Error("sin voz"); } },
  { id: "oido", nombre: "el oído de la llamada", mb: 60, puede: async () => (await import("./asistente/oido.js")).disponible(), hay: async () => (await (await import("./asistente/oido.js")).lista()) && enHerr(/@xenova\/transformers@/),
    async hacer(av) { const o = await import("./asistente/oido.js"); this.mb = o.pesoMB(); await o.preparar(av); await o.entender(new Float32Array(16000)); o.soltar(); } },
];
let E = { e: "nada" }, corriendo = false, lista = null;
const leer = () => { const s = store(K); return s && s.v === VERSION ? s : { v: VERSION, ok: {} }; }, anotar = (f) => { const s = leer(); f(s); store(K, s); };

// Qué falta de verdad en este aparato (el navegador puede borrar lo guardado si le falta espacio: por eso se mira cada vez).
async function revisar() {
  const ok = leer().ok; lista = [];
  for (const p of PIEZAS) { if (p.puede && !(await p.puede().catch(() => false))) continue; const hay = !!ok[p.id] && (await p.hay().catch(() => false)); lista.push({ p, hay, av: hay ? 1 : 0 }); }
  return lista.filter((x) => !x.hay);
}
const cuenta = () => { const T = lista.reduce((s, x) => s + x.p.mb, 0), v = lista.reduce((s, x) => s + x.p.mb * x.av, 0); return { T, v, p: T ? v / T : 0 }; };
const conDatos = () => { const c = navigator.connection || {}; return !!c.saveData || c.type === "cellular"; };
let toque = 0; const quieto = async () => { while (Date.now() - toque < 3500 || document.hidden || document.body.matches(".en-llamada, .viajando, .llegando") || !(document.getElementById("sheet") || { hidden: true }).hidden) await espera(700); };

export async function guardarTodo(pedido = false) {
  if (corriendo) return; corriendo = true;
  try {
    const faltan = await revisar(); if (!faltan.length) return pon({ e: "listo" });
    if (!(await haySenal())) return pon({ e: "falta" });
    if (!pedido && conDatos()) return pon({ e: "espera" });
    anotar((s) => { s.si = 1; }); if (navigator.storage && navigator.storage.persist && !/firefox/i.test(navigator.userAgent)) navigator.storage.persist().catch(() => {}); // que el aparato no lo borre por falta de espacio
    let mal = [], lleno = false;
    for (const x of faltan) {
      if (!pedido) await quieto(); pon({ e: "guardando", que: x.p.nombre });
      try { let vivo = Date.now(), reloj; // si una parte se queda sin avanzar 4 minutos, sigue con la que viene: que una no detenga a las demás
        await Promise.race([x.p.hacer((f) => { vivo = Date.now(); x.av = Math.min(.99, f); pon({ e: "guardando", que: x.p.nombre }); }), new Promise((_, no) => { reloj = setInterval(() => { if (Date.now() - vivo > 240000) no(new Error("se quedó sin avanzar")); }, 5000); })]).finally(() => clearInterval(reloj)); if (!(await x.p.hay())) throw new Error("no hubo espacio"); x.av = 1; anotar((s) => { s.ok[x.p.id] = Date.now(); }); }
      catch (err) { console.warn("sin internet:", x.p.id, err); x.av = 0; mal.push(x.p.nombre); if (/espacio|quota/i.test(String((err && (err.name + err.message)) || err))) lleno = true; }
    }
    if (mal.length) return pon({ e: "falla", mal, lleno });
    pon({ e: "listo" }); toast("Listo: este aparato ya funciona completo sin internet.");
  } finally { corriendo = false; }
}

// ---------- lo que se ve: un renglón al pie de cada pantalla ----------
const TXT = {
  guardando: () => { const c = cuenta(); return [`Guardando en este aparato: ${Math.round(c.p * 100)}%`, `Para que funcione sin internet. Ahora ${/^l[oa]s /.test(E.que) ? "van" : "va"} ${E.que}. Deja la página abierta.`]; },
  listo: () => ["Listo para usarse sin internet", "Todo quedó guardado y probado en este aparato."],
  espera: () => [`Falta guardar ${Math.round(cuenta().T - cuenta().v)} MB para usarla sin internet`, "Estás con datos del celular. Con wifi se guarda sola."],
  falta: () => ["Falta guardar una parte en este aparato", "Se completa sola en cuanto haya internet."],
  falla: () => [E.lleno ? "A este aparato le falta espacio" : "Lista sin internet, menos una parte", `${E.lleno ? "Libera espacio e intenta otra vez. Falta" : "En este aparato no quedó"}: ${E.mal.join(", ")}.`],
};
let cajita = null; // se guarda aquí y no se busca por nombre: la bandera entre secciones hace una copia de la pantalla
function pinta() {
  let c = cajita; if (!TXT[E.e] || document.body.classList.contains("embed")) { if (c) c.remove(); return; }
  const donde = document.querySelector("#app .pie") || document.querySelector("#app .ap .cu") || document.getElementById("app"); if (!donde) return;
  if (!c) { c = cajita = document.createElement("aside"); c.id = "sr-g"; c.setAttribute("aria-label", "Uso sin internet"); c.addEventListener("click", (e) => { if (e.target.closest("button")) guardarTodo(true); }); }
  if (c.parentElement !== donde || donde.lastElementChild !== c) donde.append(c);
  const [a, b] = TXT[E.e](), h = `<i aria-hidden="true"></i><p><b>${esc(a)}</b><small>${esc(b)}</small></p>${E.e === "espera" ? '<button type="button" class="btn sm">Guardar ahora</button>' : E.e === "falla" ? '<button type="button" class="btn sm">Intentar otra vez</button>' : ""}${E.e === "guardando" ? `<span class="sr-b"><i style="transform:scaleX(${cuenta().p.toFixed(3)})"></i></span>` : ""}`;
  if (c.dataset.h !== h) { c.dataset.h = h; c.dataset.e = E.e; c.innerHTML = h; }
}
let pend = 0; const pon = (x) => { E = x; if (!pend) pend = setTimeout(() => { pend = 0; pinta(); }, 120); };
export const estado = () => ({ ...E, piezas: (lista || []).map((x) => ({ id: x.p.id, av: x.av })) });

// Se arranca cuando la página ya se ve y el recorrido ya tuvo tiempo de bajar.
export function montar() {
  if (!("serviceWorker" in navigator) || !("caches" in window) || window !== top) return;
  for (const t of ["pointerdown", "keydown", "scroll", "touchmove"]) addEventListener(t, () => { toque = Date.now(); }, { passive: true, capture: true });
  let t = 0; new MutationObserver(() => { if (!t) t = setTimeout(() => { t = 0; if (E.e !== "nada") pinta(); }, 300); }).observe(document.getElementById("app"), { childList: true });
  const quiere = () => MUESTRA || leer().si || /^#\/?liga\//.test(location.hash);
  let ya = false; const va = async () => { if (ya || !quiere()) return; ya = true; await navigator.serviceWorker.ready; for (let i = 0; i < 40 && !navigator.serviceWorker.controller; i++) await espera(500); await espera(6000); guardarTodo().catch((e) => { console.warn(e); ya = false; }); };
  va(); addEventListener("hashchange", va); addEventListener("online", () => { if (["falta", "falla", "espera"].includes(E.e)) guardarTodo(); });
  navigator.connection && navigator.connection.addEventListener && navigator.connection.addEventListener("change", () => { if (E.e === "espera" && !conDatos()) guardarTodo(); });
}
