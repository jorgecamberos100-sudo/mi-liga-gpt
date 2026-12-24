// Quita el fondo de la foto del jugador en el mismo celular, gratis y sin mandarla a ningún lado, y le pone detrás los colores de la liga.
//
// Herramienta: MediaPipe Image Segmenter de Google, con su modelo «selfie segmenter». Las dos son de licencia Apache 2.0, que permite
// usarlas en un producto que se vende (hay que conservar su aviso de licencia; ver docs/LICENCIAS.md). Se bajan de internet la primera
// vez que se toma una foto y el celular las guarda para las siguientes. Si no hay internet o el aparato no puede, la foto se queda
// tal como se tomó: nunca se pierde.
const VER = "0.10.14";
export const LIB = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VER}`;
export const MODELO = "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite";

let listo = null;
// Se puede llamar antes (al abrir la cámara) para que, cuando se tome la foto, ya esté lista.
export function prepara() {
  if (!listo) listo = (async () => {
    const v = await import(/* no la empaqueta nadie: se baja al usarla */ `${LIB}/vision_bundle.mjs`);
    const archivos = await v.FilesetResolver.forVisionTasks(`${LIB}/wasm`);
    return v.ImageSegmenter.createFromOptions(archivos, { baseOptions: { modelAssetPath: MODELO, delegate: "CPU" }, runningMode: "IMAGE", outputCategoryMask: false, outputConfidenceMasks: true });
  })().catch((e) => { listo = null; throw e; });
  return listo;
}

const hex = (c) => (/^#[0-9a-f]{6}$/i.test(c || "") ? c : null);
const mez = (a, b, t) => "#" + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, "0")).join("");
// Los mismos tonos que lleva la credencial detrás de la foto, para que la persona se funda con ella.
export function coloresLiga(color) {
  const css = typeof document === "undefined" ? null : getComputedStyle(document.documentElement);
  const a = hex(color) || hex(css && css.getPropertyValue("--azul").trim()) || "#1d3b8f";   // si la página no dice su color
  return { arriba: mez(a, "#ffffff", .08), medio: mez(a, "#02030d", .22), abajo: mez(a, "#02030d", .62) };
}

// Qué tanto de cada punto es persona (0 a 1), al tamaño de la foto. Revisa que el centro sea persona y las esquinas no.
function mascara(r, W, H) {
  const ms = r.confidenceMasks || []; if (!ms.length) return null;
  const m = ms[ms.length > 1 ? 1 : 0], mw = m.width, mh = m.height, f = m.getAsFloat32Array();
  const en = (x, y) => f[Math.min(mh - 1, Math.round(y * (mh - 1))) * mw + Math.min(mw - 1, Math.round(x * (mw - 1)))];
  const centro = (en(.5, .45) + en(.5, .6) + en(.45, .5) + en(.55, .5)) / 4, esquinas = (en(.02, .02) + en(.98, .02)) / 2, al = centro < esquinas;
  let suma = 0; const k = document.createElement("canvas"); k.width = mw; k.height = mh; const x = k.getContext("2d"), d = x.createImageData(mw, mh);
  for (let i = 0; i < mw * mh; i++) { let c = al ? 1 - f[i] : f[i]; c = Math.min(1, Math.max(0, (c - .28) / .44)); suma += c; d.data[i * 4 + 3] = Math.round(c * 255); }
  x.putImageData(d, 0, 0); ms.forEach((q) => q.close && q.close());
  const parte = suma / (mw * mh); if (parte < .08 || parte > .9) return null;   // no encontró a la persona con seguridad
  const s = document.createElement("canvas"); s.width = W; s.height = H; const y = s.getContext("2d");
  y.filter = `blur(${Math.max(1, Math.round(W / 420))}px)`; y.drawImage(k, 0, 0, W, H); y.filter = "none";   // orilla suave, sin dientes
  return s;
}

// src: lienzo con la foto. Devuelve otro lienzo del mismo tamaño con la persona sobre los colores de la liga, o null si no se pudo.
// prueba: otro recortador con el mismo uso (solo para las páginas de prueba).
export async function quitaFondo(src, color, prueba) {
  const seg = prueba || await prepara(), W = src.width, H = src.height;
  const m = mascara(seg.segment(src), W, H); if (!m) return null;
  const p = document.createElement("canvas"); p.width = W; p.height = H; const px = p.getContext("2d");
  px.drawImage(src, 0, 0); px.globalCompositeOperation = "destination-in"; px.drawImage(m, 0, 0);
  const o = document.createElement("canvas"); o.width = W; o.height = H; const x = o.getContext("2d"), t = coloresLiga(color);
  const g = x.createRadialGradient(W * .5, H * .22, 0, W * .5, H * .3, H * .95); g.addColorStop(0, t.arriba); g.addColorStop(.42, t.medio); g.addColorStop(1, t.abajo);
  x.fillStyle = g; x.fillRect(0, 0, W, H); x.drawImage(p, 0, 0);
  return o;
}
