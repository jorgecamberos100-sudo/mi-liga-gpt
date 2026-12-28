// La voz del video. Pieza intercambiable: cualquier otra voz sirve si cumple estas cuatro funciones
//   disponible() -> si este navegador la puede usar
//   lista()      -> si ya está bajada en este aparato
//   preparar(f)  -> la baja una sola vez (f recibe 0 a 1)
//   decir(texto) -> Blob WAV con la frase
// Hoy: Piper con la voz «es_MX-ald-medium» (español de México), corriendo dentro del navegador (piper-tts-web, licencia MIT).
// Licencias, revisadas el 24-dic-2026:
//   voz es_MX-ald-medium: modelo de Piper (MIT); datos de entrenamiento con licencia Unlicense (dominio público); base rdh CC0.
//   piper-tts-web (MIT) · onnxruntime-web (MIT) · piper_phonemize con espeak-ng (GPL-3.0: se usa tal cual, desde su sitio público, sin cambios).
// Nada de eso prohíbe vender: la GPL solo pide que ese pedazo siga siendo libre, y no se modifica ni se mete en nuestro código.
// Peso: unos 63 MB la primera vez (la voz) más unos 14 MB de los motores; después queda guardada en el aparato.
export const NOMBRE = "Voz de Piper (español de México)";
export const PESO_MB = 77;
const VOZ = "es_MX-ald-medium";
// esm.sh resuelve la pieza onnxruntime-web que la librería pide por nombre; se fija la 1.18.0, la misma de sus archivos wasm.
const LIB = "https://esm.sh/@mintplex-labs/piper-tts-web@1.0.5?deps=onnxruntime-web@1.18.0";
let P = null;
const lib = () => (P = P || import(/* @vite-ignore */ LIB));

export const disponible = () => typeof WebAssembly === "object" && typeof navigator !== "undefined" && !!(navigator.storage && navigator.storage.getDirectory);
// La librería guarda la voz en el almacenamiento privado del navegador (carpeta «piper», con el nombre del archivo).
// La bajamos nosotros, revisando que llegue completa: si llega mal no se guarda (la librería guardaría un archivo vacío o una página de error).
const HF = "https://huggingface.co/diffusionstudio/piper-voices/resolve/main/es/es_MX/ald/medium/";
const ARCHIVOS = [[VOZ + ".onnx", 50e6], [VOZ + ".onnx.json", 1e3]];
async function carpeta() { return (await navigator.storage.getDirectory()).getDirectoryHandle("piper", { create: true }); }
async function guardada(nombre, minimo) { try { const f = await (await (await carpeta()).getFileHandle(nombre)).getFile(); return f.size >= minimo; } catch (e) { return false; } }
export async function lista() { for (const [n, m] of ARCHIVOS) if (!(await guardada(n, m))) return false; return true; }
export async function preparar(avance = () => {}) {
  if (await lista()) return avance(1);
  const visto = {}, total = () => { const v = Object.values(visto), a = v.reduce((s, x) => s + x[0], 0), b = v.reduce((s, x) => s + x[1], 0); return b ? Math.min(.99, a / b) : 0; };
  for (const [n, m] of ARCHIVOS) {
    if (await guardada(n, m)) continue;
    const r = await fetch(HF + n); if (!r.ok) throw new Error(`la voz no se pudo bajar (${r.status})`);
    const largo = +(r.headers.get("Content-Length") || 0) || m, lector = r.body.getReader(), partes = []; let llevo = 0;
    for (;;) { const { done, value } = await lector.read(); if (done) break; partes.push(value); llevo += value.length; visto[n] = [llevo, Math.max(largo, llevo)]; avance(total()); }
    if (llevo < m) throw new Error("la voz llegó incompleta");
    const h = await (await carpeta()).getFileHandle(n, { create: true }), w = await h.createWritable(); await w.write(new Blob(partes)); await w.close();
    if (!(await guardada(n, m))) throw new Error("no se pudo guardar la voz en este aparato");
  }
  avance(1);
}
export async function decir(texto) { const t = await lib(); return t.predict({ text: texto, voiceId: VOZ }); }
export async function borrar() { for (const [n] of ARCHIVOS) { try { await (await carpeta()).removeEntry(n); } catch (e) { /* no estaba */ } } }
