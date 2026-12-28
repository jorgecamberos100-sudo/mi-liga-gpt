// Motores para leer la foto de un acta. Todos devuelven TEXTO; nunca deciden nada oficial.
//   manual  -> sin lectura automática: la persona captura mirando la foto. Siempre disponible, sin costo.
//   browser -> OCR en el celular con Tesseract.js (la foto no sale del teléfono; descarga el motor y el idioma la primera vez). Sin costo.
//   server  -> un servicio propio (por ejemplo una función de Supabase) que recibe la imagen y responde {"text": "..."}.
//              Se activa poniendo su dirección en OCR.server de config.js. NO viene desplegado: ver docs/ACTAS.md.
import { OCR } from "../config.js";

export const ENGINES = {
  manual: { label: "A mano", note: "Capturas el marcador mirando la foto." },
  browser: { label: "Leer con el celular (OCR)", note: "Se lee en tu teléfono; puede tardar unos segundos. La letra a mano suele leerse mal: revisa todo." },
  server: { label: "Leer con el servicio", note: "La foto se envía al servicio de lectura configurado por la liga." },
};

export const available = () => ["manual", ...(typeof Worker !== "undefined" ? ["browser"] : []), ...(OCR && OCR.server ? ["server"] : [])];

const NPM = "https://cdn.jsdelivr.net/npm/", TESS = NPM + "tesseract.js@5.1.1/dist/", NUCLEO = NPM + "tesseract.js-core@5.1.1/";
// Las piezas del lector las pide la página, no el lector por su cuenta: así salen siempre de lo guardado (sw.js) aunque no haya internet, en cualquier navegador.
const SIMD = () => WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]));
let listas = null;
const piezas = () => (listas = listas || Promise.all([TESS + "worker.min.js", NUCLEO + (SIMD() ? "tesseract-core-simd-lstm.wasm.js" : "tesseract-core-lstm.wasm.js")].map(async (u) => {
  const r = await fetch(u); if (!r.ok) throw new Error("no llegó el lector (" + r.status + ")"); return URL.createObjectURL(new Blob([await r.text()], { type: "text/javascript" }));
})).then(([w, n]) => ({ workerPath: w, corePath: n + "#nucleo.js" })).catch((e) => { listas = null; throw e; }));   // si algo falla, el lector lo intenta a su manera
const opciones = () => piezas().catch(() => ({}));

export async function readBrowser(blob, load) {
  const m = await (load ? load() : import("https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.esm.min.js")), createWorker = m.createWorker || (m.default && m.default.createWorker);   // el archivo de jsdelivr lo trae dentro de «default»
  const w = load ? await createWorker("spa") : await createWorker("spa", 1, await opciones());
  try { const r = await w.recognize(blob); return String(r.data.text || ""); } finally { await w.terminate(); }
}

// Contrato del servicio: POST de la imagen con el token de la sesión; responde JSON {"text": "..."}.
export async function readServer(url, blob, token, fetchFn = fetch) {
  const r = await fetchFn(url, { method: "POST", headers: { "Content-Type": blob.type || "image/jpeg", Authorization: "Bearer " + token }, body: blob });
  if (!r.ok) throw new Error("El servicio de lectura respondió con error (" + r.status + ").");
  const j = await r.json();
  if (!j || typeof j.text !== "string") throw new Error("El servicio de lectura respondió algo inesperado.");
  return j.text.slice(0, 8000);
}

export async function read(engine, blob, token) {
  if (engine === "browser") return readBrowser(blob);
  if (engine === "server") { if (!(OCR && OCR.server)) throw new Error("El servicio de lectura no está configurado."); return readServer(OCR.server, blob, token); }
  return "";
}
