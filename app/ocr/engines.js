// Motores para leer la foto de un acta. Todos devuelven TEXTO; nunca deciden nada oficial.
//   manual  -> sin lectura automática: la persona captura mirando la foto. Siempre disponible, sin costo.
//   browser -> OCR en el celular con Tesseract.js (la foto no sale del teléfono; descarga el motor y el idioma la primera vez). Sin costo.
//   server  -> un servicio propio (por ejemplo una función de Supabase) que recibe la imagen y responde {"text": "..."}.
//              Se activa poniendo su dirección en OCR.server de config.js y cuando la liga lo acepta en Ajustes > Privacidad. NO viene desplegado: ver docs/ACTAS.md.
import { OCR } from "../config.js";

export const ENGINES = {
  manual: { label: "A mano", note: "Capturas el marcador mirando la foto." },
  browser: { label: "Leer con el celular (OCR)", note: "Se lee en tu teléfono; puede tardar unos segundos. La letra a mano suele leerse mal: revisa todo." },
  server: { label: "Leer con el servicio", note: "La foto sale a un servicio externo que solo devuelve el texto. Toma nada más la hoja del acta, sin identificaciones. Revisa cada dato." },
};

export const available = (acepta = true) => ["manual", ...(typeof Worker !== "undefined" ? ["browser"] : []), ...(OCR && OCR.server && acepta ? ["server"] : [])];
// La liga tiene servicio puesto pero todavía no lo acepta en su aviso de privacidad.
export const faltaAviso = (acepta) => !!(OCR && OCR.server) && !acepta;

const NPM = "https://cdn.jsdelivr.net/npm/", TESS = NPM + "tesseract.js@5.1.1/dist/", NUCLEO = NPM + "tesseract.js-core@5.1.1/";
// Las piezas del lector las pide la página, no el lector por su cuenta: así salen siempre de lo guardado (sw.js) aunque no haya internet, en cualquier navegador.
const SIMD = () => WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]));
let listas = null;
const piezas = () => (listas = listas || Promise.all([TESS + "worker.min.js", NUCLEO + (SIMD() ? "tesseract-core-simd-lstm.wasm.js" : "tesseract-core-lstm.wasm.js")].map(async (u) => {
  const r = await fetch(u); if (!r.ok) throw new Error("no llegó el lector (" + r.status + ")"); return URL.createObjectURL(new Blob([await r.text()], { type: "text/javascript" }));
})).then(([w, n]) => ({ workerPath: w, corePath: n + "#nucleo.js" })).catch((e) => { listas = null; throw e; }));   // si algo falla, el lector lo intenta a su manera
const opciones = () => piezas().catch(() => ({}));

export async function readBrowser(blob, load, { derecha = false } = {}) {
  const m = await (load ? load() : import("https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.esm.min.js")), createWorker = m.createWorker || (m.default && m.default.createWorker);   // el archivo de jsdelivr lo trae dentro de «default»
  const w = load ? await createWorker("spa") : await createWorker("spa", 1, await opciones());
  try { const r = await (derecha ? w.recognize(blob, { rotateAuto: true }) : w.recognize(blob)); return String(r.data.text || ""); } finally { await w.terminate(); }
}

// La foto de la hoja antes de leerla: se le quita la sombra (cada punto se compara con el papel que lo rodea), se borran las rayas claras del formato y la tinta queda negra.
// Solo cambia la copia que ve el lector; la foto que se guarda y se compara es la original.
export async function limpiaHoja(blob, lado = 2000) {
  const b = await createImageBitmap(blob), s = Math.min(1.6, lado / Math.max(b.width, b.height)), W = Math.round(b.width * s), H = Math.round(b.height * s), k = document.createElement("canvas"); k.width = W; k.height = H;
  const x = k.getContext("2d", { willReadFrequently: true }); x.imageSmoothingQuality = "high"; x.drawImage(b, 0, 0, W, H); b.close && b.close();
  const d = x.getImageData(0, 0, W, H), p = d.data, g = new Uint8Array(W * H); for (let i = 0, j = 0; j < g.length; i += 4, j++) g[j] = (p[i] * 77 + p[i + 1] * 150 + p[i + 2] * 29) >> 8;
  // el papel: el tono claro de cada cuadrito (percentil 85), suavizado entre vecinos
  const C = Math.max(16, Math.round(Math.max(W, H) / 48)), cx = Math.ceil(W / C), cy = Math.ceil(H / C), papel = new Float32Array(cx * cy), cuenta = new Uint32Array(256);
  for (let v = 0; v < cy; v++) for (let u = 0; u < cx; u++) { cuenta.fill(0); let n = 0; for (let yy = v * C; yy < Math.min(H, (v + 1) * C); yy += 2) for (let xx = u * C; xx < Math.min(W, (u + 1) * C); xx += 2) { cuenta[g[yy * W + xx]]++; n++; } let q = 0, t = 0; while (t < 255 && (q += cuenta[t]) < n * .85) t++; papel[v * cx + u] = Math.max(30, t); }
  const P = (u, v) => papel[Math.min(cy - 1, Math.max(0, v)) * cx + Math.min(cx - 1, Math.max(0, u))];
  for (let yy = 0, j = 0; yy < H; yy++) { const fy = yy / C - .5, v = Math.floor(fy), ty = fy - v; for (let xx = 0; xx < W; xx++, j++) { const fx = xx / C - .5, u = Math.floor(fx), tx = fx - u, f = (P(u, v) * (1 - tx) + P(u + 1, v) * tx) * (1 - ty) + (P(u, v + 1) * (1 - tx) + P(u + 1, v + 1) * tx) * ty; const c = Math.max(0, Math.min(255, (g[j] / f - .42) / .33 * 255)); p[j * 4] = p[j * 4 + 1] = p[j * 4 + 2] = c; p[j * 4 + 3] = 255; } }
  x.putImageData(d, 0, 0); return new Promise((ok) => k.toBlob((r) => { k.width = k.height = 0; ok(r); }, "image/png"));
}
export const leeHoja = async (blob) => readBrowser(await limpiaHoja(blob).catch(() => blob), undefined, { derecha: true });

// Cuando el servicio no puede, la captura sigue: la foto ya está guardada y quedan el lector del celular y la captura a mano.
const SIGUE = " Puedes leerla con el celular o capturarla a mano; la foto ya quedó guardada.";
const FALLO = { lleno: "El lector gratis está lleno en este momento.", tope: "Ya se usaron las lecturas de hoy.", apagado: "El lector con servicio no está encendido.", aviso: "Falta aceptar la lectura con servicio externo en Ajustes, en Privacidad.", ilegible: "El servicio no alcanzó a leer el acta.", foto: "No se pudo abrir la foto del acta.", sesion: "Tu sesión se cerró. Entra otra vez.", permiso: "Tu cuenta no tiene permiso para leer esta acta." };
export class SinLectura extends Error {}

// Contrato del servicio: POST {"acta": "<id>"} con el token de la sesión (el servicio toma la foto guardada, así nadie lo usa para leer otra cosa); responde JSON {"text": "..."} o {"error": "<motivo>"}.
export async function readServer(url, acta, token, fetchFn = fetch) {
  const r = await fetchFn(url, { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + token }, body: JSON.stringify({ acta }) }).catch(() => null);
  if (!r) throw new SinLectura("No se pudo llegar al lector." + SIGUE);
  if (!r.ok) { const e = await r.json().catch(() => null); throw new SinLectura(((e && FALLO[e.error]) || `El servicio de lectura respondió con error (${r.status}).`) + SIGUE); }
  const j = await r.json();
  if (!j || typeof j.text !== "string") throw new Error("El servicio de lectura respondió algo inesperado.");
  return j.text.slice(0, 8000);
}

export async function read(engine, blob, token, acta) {
  if (engine === "browser") return leeHoja(blob);
  if (engine === "server") { if (!(OCR && OCR.server)) throw new Error("El servicio de lectura no está configurado."); return readServer(OCR.server, acta, token); }
  return "";
}
