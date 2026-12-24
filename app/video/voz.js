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
export async function lista() { try { const t = await lib(); return (await t.stored()).includes(VOZ); } catch (e) { return false; } }
export async function preparar(avance = () => {}) {
  const t = await lib(); if ((await t.stored()).includes(VOZ)) return avance(1);
  const visto = {};
  await t.download(VOZ, (p) => { visto[p.url] = [p.loaded, p.total || p.loaded]; const v = Object.values(visto), a = v.reduce((s, x) => s + x[0], 0), b = v.reduce((s, x) => s + x[1], 0); avance(b ? Math.min(.99, a / b) : 0); });
  avance(1);
}
export async function decir(texto) { const t = await lib(); return t.predict({ text: texto, voiceId: VOZ }); }
export async function borrar() { try { const t = await lib(); await t.remove(VOZ); } catch (e) { /* no estaba */ } }
