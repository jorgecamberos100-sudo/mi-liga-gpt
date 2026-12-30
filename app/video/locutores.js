// Las voces de los videos de la liga (28-dic, Metra): tres voces de amigos suyos, con su permiso, clonadas con VoxCPM2.
// Se turnan solas, una por video (Rodrigo, luego Mauricio, luego Emiliano…; sus carpetas siguen con los nombres de antes: estadio, cabina, cancha), o el encargado elige una por su nombre.
// Las frases del guion se GRABAN de antemano en un servidor (servidor/voz-video, gratis en GitHub); aquí solo se reproducen,
// también sin internet. Cada grabación se busca por el texto exacto de la escena: si el encargado cambia una frase,
// esa frase sale sin voz (con su letrero), nunca con algo distinto a lo escrito.
import { clave } from "../asistente/clon.js";

export const LOCUTORES = [
  { id: "estadio", nombre: "Rodrigo" },
  { id: "cabina", nombre: "Mauricio" },
  { id: "cancha", nombre: "Emiliano" },
];
export const nombre = (id) => (LOCUTORES.find((l) => l.id === id) || {}).nombre || id;

// ---------- el turno ----------
const TURNO = "video-locutor-turno";
const leer = () => { try { return localStorage.getItem(TURNO) || ""; } catch (e) { return ""; } };
// La que sigue después de la última usada (la primera vez, Estadio).
export function siguiente(ultima = leer()) { const i = LOCUTORES.findIndex((l) => l.id === ultima); return LOCUTORES[(i + 1) % LOCUTORES.length].id; }
export function usada(id) { try { localStorage.setItem(TURNO, id); } catch (e) { /* sin almacenamiento: el turno empieza otra vez */ } }
// El orden a probar: la que toca y, si no tiene el guion grabado, las otras en su turno.
export const orden = (ultima = leer()) => { const a = siguiente(ultima), i = LOCUTORES.findIndex((l) => l.id === a); return LOCUTORES.map((_, k) => LOCUTORES[(i + k) % LOCUTORES.length].id); };

// ---------- las grabaciones ----------
const BASE = typeof location !== "undefined" ? new URL("../../data/voz-video/", import.meta.url).href : "", CAJA = "voz-video-v1";
const indices = {};
async function indice(id) {
  if (indices[id]) return indices[id];
  const u = BASE + id + "/indice.json"; let ix = null;
  try { const r = await fetch(u, { cache: "no-cache" }); if (r.ok) { ix = await r.json(); try { await (await caches.open(CAJA)).put(u, new Response(JSON.stringify(ix), { headers: { "content-type": "application/json" } })); } catch (e) { /* lleno */ } guardarTodo(id, ix); } } catch (e) { /* sin red */ }
  if (!ix) { try { const r = await (await caches.open(CAJA)).match(u); if (r) ix = await r.json(); } catch (e) { /* sin caché */ } }
  return (indices[id] = ix || { voz: id, archivos: {} });
}
// Deja en el aparato todas las grabaciones de esa voz, para que el video lleve voz también sin internet.
async function guardarTodo(id, ix) {
  try { const c = await caches.open(CAJA); for (const f of new Set(Object.values(ix.archivos || {}))) { const u = BASE + id + "/" + f; if (!(await c.match(u))) { const r = await fetch(u).catch(() => null); if (r && r.ok) await c.put(u, r); } } } catch (e) { /* se intenta la próxima vez */ }
}
async function bytes(id, f) {
  const u = BASE + id + "/" + f; let r = null;
  try { r = await (await caches.open(CAJA)).match(u); } catch (e) { /* sin caché */ }
  if (!r) { r = await fetch(u).catch(() => null); if (r && r.ok) { try { await (await caches.open(CAJA)).put(u, r.clone()); } catch (e) { /* lleno */ } } }
  return r && r.ok ? r.arrayBuffer() : null;
}
// Cuántas de estas frases tiene grabadas esa voz.
export async function cuantas(id, textos) { const ix = await indice(id); return textos.filter((t) => t && ix.archivos[clave(t)]).length; }
export async function hay() { for (const l of LOCUTORES) if (Object.keys((await indice(l.id)).archivos || {}).length) return true; return false; }
// Las frases ya como audio (AudioBuffer), en el mismo orden; null donde no hay grabación.
export async function audios(id, textos, ac = new OfflineAudioContext(1, 1, 24000)) {
  const ix = await indice(id), out = [];
  for (const t of textos) {
    const f = t && ix.archivos[clave(t)]; let b = null;
    if (f) { const ab = await bytes(id, f).catch(() => null); if (ab) b = await ac.decodeAudioData(ab).catch(() => null); }
    out.push(b);
  }
  return out;
}
// Para el video automático: la voz que toca y que tenga TODO el guion grabado (si ninguna lo tiene, el video sale sin voz, como antes).
export async function paraGuion(textos, ultima = leer()) {
  for (const id of orden(ultima)) if ((await cuantas(id, textos)) === textos.filter(Boolean).length && textos.length) return id;
  return null;
}
