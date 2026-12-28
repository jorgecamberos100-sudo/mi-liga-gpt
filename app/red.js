// ¿De verdad hay internet? El navegador solo sabe si hay wifi, no si el wifi sirve: se pregunta con un archivo chiquito que nunca sale de lo guardado
// (sw.js deja pasar «viva»). Lo usan la llamada (para elegir la voz y el oído de adentro) y los enlaces que abren otro sitio.
import { toast } from "./ui.js";

let hay = typeof navigator === "undefined" || navigator.onLine !== false, vuelo = null;
export const sinSenal = () => !hay || navigator.onLine === false;
export function haySenal(ms = 2500) {
  if (navigator.onLine === false) { hay = false; return Promise.resolve(false); }
  return vuelo || (vuelo = (async () => {
    const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
    try { hay = (await fetch(new URL("../robots.txt?viva=" + Date.now(), import.meta.url), { cache: "no-store", signal: c.signal })).status < 500; } catch (e) { hay = false; }
    clearTimeout(t); vuelo = null; return hay;
  })());
}

// Lo que abre otro sitio (Facebook, WhatsApp, el mapa) no puede funcionar sin internet: se dice, en lugar de dejar una página de error.
const QUIEN = [[/facebook\.com|fb\.com/i, "Facebook"], [/wa\.me|whatsapp/i, "WhatsApp"], [/maps\.app|google\.[a-z.]+\/maps/i, "El mapa"]];
export const nombreDe = (u) => (QUIEN.find(([r]) => r.test(u)) || [0, "Ese enlace"])[1];
export function vigila() {
  addEventListener("offline", () => { hay = false; }); addEventListener("online", () => haySenal());
  document.addEventListener("visibilitychange", () => { if (!document.hidden) haySenal(); });
  document.addEventListener("click", (e) => {
    const a = e.target.closest && e.target.closest('a[href^="http"]'); if (!a || !sinSenal()) return;
    if (new URL(a.href).origin === location.origin) return;
    e.preventDefault(); toast(`${nombreDe(a.href)} necesita internet. Lo demás de la página sigue funcionando.`, true); haySenal();
  }, true);
  haySenal();
}
