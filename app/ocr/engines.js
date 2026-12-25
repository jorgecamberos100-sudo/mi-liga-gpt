// Motores para leer la foto de un acta. Todos devuelven TEXTO; nunca deciden nada oficial.
//   manual  -> sin lectura automática: la persona captura mirando la foto. Siempre disponible, sin costo.
//   browser -> OCR en el celular con Tesseract.js (la foto no sale del teléfono; descarga el motor y el idioma la primera vez). Sin costo.
//   server  -> un servicio propio (por ejemplo una función de Supabase) que recibe la imagen y responde {"text": "..."}.
//              Se activa poniendo su dirección en OCR.server de config.js y cuando la liga lo acepta en Ajustes > Privacidad. NO viene desplegado: ver docs/ACTAS.md.
import { OCR } from "../config.js";

export const ENGINES = {
  manual: { label: "A mano", note: "Capturas el marcador mirando la foto." },
  browser: { label: "Leer con el celular (OCR)", note: "Se lee en tu teléfono; la primera vez descarga el motor y puede tardar. La letra a mano suele leerse mal: revisa todo." },
  server: { label: "Leer con el servicio", note: "La foto sale a un servicio externo que solo devuelve el texto. Toma nada más la hoja del acta, sin identificaciones. Revisa cada dato." },
};

export const available = (acepta = true) => ["manual", ...(typeof Worker !== "undefined" ? ["browser"] : []), ...(OCR && OCR.server && acepta ? ["server"] : [])];
// La liga tiene servicio puesto pero todavía no lo acepta en su aviso de privacidad.
export const faltaAviso = (acepta) => !!(OCR && OCR.server) && !acepta;

export async function readBrowser(blob, load = () => import("https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.esm.min.js")) {
  const m = await load(), createWorker = m.createWorker || (m.default && m.default.createWorker);   // el archivo de jsdelivr lo trae dentro de «default»
  const w = await createWorker("spa");
  try { const r = await w.recognize(blob); return String(r.data.text || ""); } finally { await w.terminate(); }
}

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
  if (engine === "browser") return readBrowser(blob);
  if (engine === "server") { if (!(OCR && OCR.server)) throw new Error("El servicio de lectura no está configurado."); return readServer(OCR.server, acta, token); }
  return "";
}
