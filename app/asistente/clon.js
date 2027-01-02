// La voz del asistente (la que eligió Metra, muestra 15, que se llama Alex): respuestas GRABADAS de antemano con esa voz.
// Las graba servidor/voz-respuestas (VoxCPM2, en un servidor, gratis); la página solo las reproduce, también sin internet.
// Cada grabación se busca por el texto exacto que dice el asistente: si los datos cambian, cambia el texto y se vuelve a grabar.
// Si una respuesta todavía no está grabada, la voz dice una frase grabada que lo explica: nunca dice algo distinto a lo escrito.

const LETRA = { A: "a", B: "be", C: "ce", D: "de", E: "e", F: "efe", G: "ge", H: "hache", I: "i", J: "jota", K: "ka", L: "ele", M: "eme", N: "ene", O: "o", P: "pe", Q: "cu", R: "erre", S: "ese", T: "te", U: "u", V: "ve", W: "doble ve", X: "equis", Y: "ye", Z: "zeta" };
// Cómo se dicen los nombres que la voz lee mal (solo para la voz; en pantalla se ven como la liga los escribe).
const FONETICA = { Barcel: "Barsél", Sinpot: "Sinpót", XI: "Once" };
const ORD = { "1ra": "Primera", "2da": "Segunda", "3ra": "Tercera", "4ta": "Cuarta" };
// Lo que se manda a la voz, para que se entienda: sin «F.C.», siglas deletreadas, ordinales dichos y pausas donde hay punto y coma.
export function paraClon(t) {
  return String(t || "")
    .replace(new RegExp("\\b(" + Object.keys(FONETICA).join("|") + ")\\b", "g"), (m) => FONETICA[m])
    .replace(/\s+F\.?\s?C\.?(?=[\s,.;:)]|$)/g, "") // «Barcel F.C.» se dice «Barcel»
    .replace(/\b(\d)(ra|da|ta)\b/gi, (m) => ORD[m.toLowerCase()] || m)
    .replace(/\b(?:[A-Z]\.\s?){2,}/g, (m) => m.replace(/[.\s]/g, "").split("").map((c) => LETRA[c] || c).join(", ") + " ")
    .replace(/\b[A-Z]{2,4}\b/g, (m) => m.split("").map((c) => LETRA[c] || c).join(", "))
    .replace(/\s*;\s*/g, ". ").replace(/\s*\(([^)]*)\)/g, ", $1,").replace(/ +([,.:;?!])/g, "$1").replace(/,([.?!])/g, "$1").replace(/ {2,}/g, " ").trim()
    .replace(/([^.?!])$/, "$1.").replace(/,([.?!])/g, "$1").replace(/,\s*,/g, ",");
}
// Huella corta del texto (FNV-1a): el nombre del archivo de audio.
export function clave(t) { let h = 0x811c9dc5; for (const c of paraClon(t)) { h ^= c.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(36); }
export const SIN_GRABAR = "Perdón, esa todavía no la tengo en voz. Te la dejé escrita.";

// ---------- en la página ----------
const BASE = typeof location !== "undefined" ? new URL("../../data/voz/", import.meta.url).href : "", CAJA = "voz-asistente-v1";
let indice = null;
async function leerIndice() {
  if (indice) return indice;
  try { const r = await fetch(BASE + "indice.json", { cache: "no-cache" }); if (r.ok) { indice = await r.json(); guardarTodo(indice); } } catch (e) { /* sin red */ }
  if (!indice) { try { const c = await caches.open(CAJA), r = await c.match(BASE + "indice.json"); if (r) indice = await r.json(); } catch (e) { /* sin caché */ } }
  return indice || { voz: "", archivos: {} };
}
// Deja todas las grabaciones en el aparato, para que se oigan sin internet.
async function guardarTodo(ix) {
  try {
    const c = await caches.open(CAJA); await c.put(BASE + "indice.json", new Response(JSON.stringify(ix), { headers: { "content-type": "application/json" } }));
    for (const f of new Set(Object.values(ix.archivos || {}))) { const u = BASE + f; if (!(await c.match(u))) { const r = await fetch(u).catch(() => null); if (r && r.ok) await c.put(u, r); } }
  } catch (e) { /* se intenta la próxima vez */ }
}
async function audioDe(f) {
  const u = BASE + f; let r = null;
  try { r = await (await caches.open(CAJA)).match(u); } catch (e) { /* sin caché */ }
  if (!r) { r = await fetch(u).catch(() => null); if (r && r.ok) { try { await (await caches.open(CAJA)).put(u, r.clone()); } catch (e) { /* lleno */ } } }
  return r && r.ok ? URL.createObjectURL(await r.blob()) : null;
}
export async function grabada(texto) { return !!(await leerIndice()).archivos[clave(texto)]; }
export async function hay() { return Object.keys((await leerIndice()).archivos || {}).length > 0; }
let sonando = null;
export function callar() { if (sonando) { sonando.pause(); sonando.dispatchEvent(new Event("ended")); sonando = null; } }
// Reproduce la respuesta grabada; devuelve una promesa que termina cuando acaba. grabada: si era la respuesta exacta.
export async function decir(texto) {
  callar(); const ix = await leerIndice(), f = ix.archivos[clave(texto)], g = f || ix.archivos[clave(SIN_GRABAR)];
  if (!g) return { grabada: false, sono: false };
  const u = await audioDe(g); if (!u) return { grabada: !!f, sono: false };
  const a = new Audio(u); sonando = a;
  await new Promise((ok) => { a.addEventListener("ended", ok, { once: true }); a.addEventListener("error", ok, { once: true }); a.play().catch(ok); });
  URL.revokeObjectURL(u); if (sonando === a) sonando = null; return { grabada: !!f, sono: true };
}
