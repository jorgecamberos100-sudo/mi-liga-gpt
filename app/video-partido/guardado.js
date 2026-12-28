// Lo que queda en el aparato: el video del partido en pedazos, y los clips ya cortados. Nada de esto sale del celular por sí solo.
// Cada pedazo se guarda cada par de segundos: si se apaga el celular o se cierra la página, lo grabado hasta ahí no se pierde.
const BD = "video-partido";
let abierta = null;
const bd = () => abierta || (abierta = new Promise((ok, no) => {
  const r = indexedDB.open(BD, 1);
  r.onupgradeneeded = () => { const d = r.result; d.createObjectStore("tramos", { keyPath: "id" }).createIndex("partido", "partido"); d.createObjectStore("trozos", { keyPath: ["tramo", "n"] }); d.createObjectStore("clips", { keyPath: "id" }).createIndex("partido", "partido"); };
  r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); abierta = null; }; ok(r.result); }; r.onerror = () => { abierta = null; no(r.error); };
}));
export async function tx(tienda, modo, fn) { const d = await bd(); return new Promise((ok, no) => { const t = d.transaction(tienda, modo), r = fn(t.objectStore(tienda)); t.oncomplete = () => ok(r && r.result); t.onerror = t.onabort = () => no(t.error || new Error("guardar")); }); }
export const poner = (tienda, v) => tx(tienda, "readwrite", (s) => s.put(v));
export const traer = (tienda, k) => tx(tienda, "readonly", (s) => s.get(k));
export const quitar = (tienda, k) => tx(tienda, "readwrite", (s) => s.delete(k));
export const dePartido = (tienda, p) => tx(tienda, "readonly", (s) => (p == null ? s.getAll() : s.index("partido").getAll(p))).then((x) => x || []);
const RANGO = (tramo) => IDBKeyRange.bound([tramo, 0], [tramo, Infinity]);
export async function blobDe(tramo) { const t = await traer("tramos", tramo.id || tramo), ps = await tx("trozos", "readonly", (s) => s.getAll(RANGO(t.id))); return new Blob((ps || []).map((x) => x.blob), { type: t.mime }); }
export const borrarTramo = async (id) => { await tx("trozos", "readwrite", (s) => s.delete(RANGO(id))); await quitar("tramos", id); };
export async function borrarPartido(p, { clips = false } = {}) { for (const t of await dePartido("tramos", p)) await borrarTramo(t.id); if (clips) for (const c of await dePartido("clips", p)) await quitar("clips", c.id); }
// Cuánto cabe. persistente: que el navegador no lo borre solo por falta de espacio.
export async function espacio() { try { const e = await navigator.storage.estimate(); return { usado: e.usage || 0, libre: Math.max(0, (e.quota || 0) - (e.usage || 0)) }; } catch (e) { return null; } }
export const persistente = async () => { try { return await navigator.storage.persist(); } catch (e) { return false; } };
