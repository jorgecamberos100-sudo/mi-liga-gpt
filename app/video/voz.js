// Voz opcional en el navegador — PIEZA INTERCAMBIABLE.
// Interfaz que debe cumplir cualquier motor que reemplace a este archivo:
//   sintetizar(lineas:[{id,texto}], {onProgress, signal}) -> [{id, buffer:AudioBuffer}]
// Si algo falla, lanza y el video se genera con música + textos, sin voz.
//
// Motor actual: Piper (voz es_MX-ald-medium) vía @mintplex-labs/piper-tts-web,
// cargado por CDN solo cuando el encargado activa la voz. Descarga única:
// la voz pesa ~63 MB y el runtime (onnxruntime-web + fonemizador) ~29 MB más;
// queda guardado en el navegador (OPFS) para las siguientes veces.
//
// Licencias verificadas 2026-12-23 (ver docs/VIDEO-RESUMEN.md, sin inventar):
//  - Motor Piper actual (OHF-Voice/piper1-gpl): GPL-3.0-or-later. El repo
//    original rhasspy/piper era MIT y está archivado.
//  - Paquete @mintplex-labs/piper-tts-web: declara MIT en package.json, pero
//    su fonemizador (@diffusionstudio/piper-wasm) contiene espeak-ng, que es
//    GPL-3.0-or-later. No tratar el conjunto como "MIT limpio".
//  - Voz es_MX-ald-medium: su MODEL_CARD dice dataset con Unlicense, pero la
//    cadena de entrenamiento es dudosa (fine-tune de davefx, a su vez de
//    lessac, cuyo dataset es solo para investigación; versiones recientes
//    dicen reentrenada desde una base CC0, y el propio proyecto advierte que
//    el dataset parece audio de vlog sin permiso claro del hablante).
//    Piper NO otorga licencia sobre las voces. Uso comercial: no confirmado.
// Por eso la voz es opcional, apagada por defecto y vive solo en este archivo:
// quitarla = borrar este archivo y su import dinámico en index.js.

export const VOZ_ID = "es_MX-ald-medium";
export const AVISO_DESCARGA = "La voz se descarga una sola vez en este navegador: la voz pesa unos 63 MB y el motor unos 29 MB más (en total cerca de 92 MB la primera vez). Después queda guardada y ya no se descarga. Sin voz, el video sale con música y textos.";

const CDN = "https://cdn.jsdelivr.net/npm/@mintplex-labs/piper-tts-web@1.0.5/+esm";
let modulo = null;

async function cargar() {
  if (!modulo) modulo = await import(/* @vite-ignore */ CDN);
  return modulo;
}
export async function vozGuardada() {
  try { const tts = await cargar(); const s = await tts.stored(); return (s || []).includes(VOZ_ID); }
  catch { return false; }
}

export async function sintetizar(lineas, { onProgress = () => {}, signal } = {}) {
  const tts = await cargar();
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  const salida = [];
  for (let i = 0; i < lineas.length; i++) {
    if (signal && signal.aborted) throw new DOMException("Cancelado", "AbortError");
    const { id, texto } = lineas[i];
    if (!texto || !texto.trim()) continue;
    onProgress({ fase: "voz", hecho: i, total: lineas.length, detalle: `Voz: escena ${i + 1} de ${lineas.length}` });
    const wav = await tts.predict({ text: texto, voiceId: VOZ_ID }, (p) => {
      if (p && p.total) onProgress({ fase: "descarga-voz", hecho: p.loaded, total: p.total,
        detalle: `Descargando la voz… ${Math.round(p.loaded * 100 / p.total)}%` });
    });
    const buffer = await ctx.decodeAudioData(await wav.arrayBuffer());
    salida.push({ id, buffer });
  }
  await ctx.close().catch(() => {});
  if (!salida.length) throw new Error("La voz no generó audio");
  return salida;
}
