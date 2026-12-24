// La foto de la credencial, acomodada sola: la cara completa y centrada en su lugar (de los hombros hacia arriba), sin que la corten
// la orilla, las franjas ni el escudo. Sirve para cualquier foto que suban, de celular o de archivo.
//
// Cómo encuentra la cara: busca la mancha de piel más grande en la foto (colores de piel en YCbCr, que sirven para cualquier tono)
// y mide su ancho desde la frente hacia abajo. Si no la encuentra con seguridad (foto rara, fondo color piel, imagen de otro sitio
// que no deja leerse), usa el encuadre de una foto de credencial normal: cara al centro y un poco arriba. Nunca deforma la foto.
//
// El recuadro de la foto (.cr-fw) mide 42 × 57.2 mm de tarjeta y empieza abajo de la etiqueta «Jugador»; la cara va con su centro
// a 15 mm de la orilla izquierda y 24 mm de arriba de la credencial, y unos 19 mm de ancho: a la izquierda del escudo y arriba de las franjas,
// con la barbilla y el cuello completos (antes iba a 27 mm y la franja cortaba la papada).
const META = { x: .452, y: .268, w: .45 }, FW = 42, FH = 57.2, NORMAL = { cx: .5, cy: .4, fw: .5 };
const hechas = new Map();   // src → cara encontrada (o null), para no buscarla dos veces

// fuente: una imagen, el video de la cámara o un lienzo; nw y nh, su tamaño. Devuelve { cx, cy, fw, top, luz } en partes del ancho y el alto, o null.
export function caraEn(k, nw = k.naturalWidth, nh = k.naturalHeight, x0 = 0, y0 = 0, cw = nw, ch = nh) {
  const W = 120, H = Math.round((ch * W) / cw); if (!H || H < 40 || H > 480) return null;
  const c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(k, x0, y0, cw, ch, 0, 0, W, H);
  let d; try { d = x.getImageData(0, 0, W, H).data; } catch (e) { return null; }
  const N = W * H, m = new Uint8Array(N);
  for (let i = 0; i < N; i++) { const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2], y = .299 * r + .587 * g + .114 * b, cb = 128 - .1687 * r - .3313 * g + .5 * b, cr = 128 + .5 * r - .4187 * g - .0813 * b; m[i] = cb >= 77 && cb <= 127 && cr >= 135 && cr <= 173 && r > g && r > b && y > 38 ? 1 : 0; }
  // La mancha más grande que esté hacia el centro y en la parte de arriba.
  const lab = new Int32Array(N), pila = []; let mejor = null, n = 0;
  for (let i = 0; i < N; i++) {
    if (!m[i] || lab[i]) continue; n++; let area = 0, x0 = W, x1 = 0, y0 = H, sx = 0; pila.push(i); lab[i] = n;
    while (pila.length) { const j = pila.pop(), px = j % W, py = (j / W) | 0; area++; sx += px; if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py;
      for (const v of [j - 1, j + 1, j - W, j + W]) if (v >= 0 && v < N && m[v] && !lab[v] && Math.abs((v % W) - px) <= 1) { lab[v] = n; pila.push(v); } }
    const cx = sx / area / W, valor = area * (1 - Math.abs(cx - .5));
    if (area >= N * .015 && cx > .15 && cx < .85 && y0 < H * .7 && (!mejor || valor > mejor.valor)) mejor = { n, valor, y0, area, luz: 0 };
  }
  if (!mejor || mejor.area > N * .6) return null;
  let luz = 0; for (let i = 0; i < N; i++) if (lab[i] === mejor.n) luz += .299 * d[i * 4] + .587 * d[i * 4 + 1] + .114 * d[i * 4 + 2]; luz /= mejor.area;   // qué tan iluminada está la cara (0 a 255)
  // Desde la frente hacia abajo: el ancho de la cara es el renglón más ancho antes de llegar al cuello.
  let ancho = 0, suma = 0, filas = 0, y = mejor.y0;
  for (; y < H; y++) { let a = W, b = -1; for (let px = 0; px < W; px++) if (lab[y * W + px] === mejor.n) { if (px < a) a = px; b = px; }
    if (b < 0) { if (filas > 6) break; continue; } ancho = Math.max(ancho, b - a + 1); suma += (a + b) / 2; filas++; if (filas > 6 && y - mejor.y0 > ancho * 1.05) break; }   // de la frente a la barbilla mide como su ancho, con orejas
  if (ancho < W * .12 || ancho > W * .85) return null;
  return { cx: suma / filas / W, cy: (mejor.y0 + Math.min(y - mejor.y0, ancho * 1.05) * .5) / H, fw: ancho / W, top: mejor.y0 / H, bajo: Math.min(H, mejor.y0 + ancho * 1.05) / H, luz };
}

// Qué decirle a quien toma la foto, según dónde quedó la cara (medida en el recuadro que se guarda, de 4 × 5).
// Da { ok, t }: ok si la cara está completa, centrada y con luz.
export function juzga(f, luzFoto) {
  if (luzFoto != null && luzFoto < 55) return { ok: false, t: "Falta luz. Busca un lugar más iluminado." };
  if (!f) return { ok: false, t: "Pon la cara dentro del óvalo, de frente." };
  if (f.luz < 92) return { ok: false, t: "Falta luz en la cara. Ponte de frente a la luz." };
  if (f.fw < .3) return { ok: false, t: "Acércate un poco." };
  if (f.fw > .62) return { ok: false, t: "Aléjate un poco." };
  if (Math.abs(f.cx - .5) > .1 || f.cy < .3 || f.cy > .58) return { ok: false, t: "Centra la cara en el óvalo." };
  if (f.top < .05) return { ok: false, t: "Que se vea toda la cabeza: baja un poco el celular." };
  if (f.bajo > .9) return { ok: false, t: "Que se vean los hombros: aléjate un poco." };
  return { ok: true, t: "Así está bien. Toma la foto." };
}
// Lee la foto aparte, con permiso para leer sus puntos; la que se ve en la credencial no cambia aunque esto falle.
const busca = (src) => {
  if (!hechas.has(src)) hechas.set(src, new Promise((ok) => { const k = new Image(); k.crossOrigin = "anonymous"; k.decoding = "async";
    k.onload = () => { try { ok(caraEn(k)); } catch (e) { ok(null); } }; k.onerror = () => ok(null); k.src = src; }));
  return hechas.get(src);
};

function pon(im, f) {
  const nw = im.naturalWidth, nh = im.naturalHeight; if (!nw || !nh) return;
  const cubre = Math.max(FW / nw, FH / nh), s = Math.min(Math.max((META.w * FW) / (f.fw * nw), cubre), cubre * 2.6), wi = nw * s, hi = nh * s;
  const izq = Math.min(0, Math.max(FW - wi, META.x * FW - f.cx * nw * s)), arr = Math.min(0, Math.max(FH - hi, META.y * FH - f.cy * nh * s));
  Object.assign(im.style, { width: ((wi / FW) * 100).toFixed(2) + "%", height: "auto", left: ((izq / FW) * 100).toFixed(2) + "%", top: ((arr / FH) * 100).toFixed(2) + "%" });
  im.classList.add("ok");
}

export async function encuadra(im) {
  if (!im || im.dataset.enc === im.currentSrc + "") return; if (!im.complete || !im.naturalWidth) await new Promise((ok) => { im.addEventListener("load", ok, { once: true }); im.addEventListener("error", ok, { once: true }); });
  if (!im.naturalWidth) return; pon(im, NORMAL); pon(im, (await busca(im.currentSrc || im.src)) || NORMAL); im.dataset.enc = im.currentSrc + "";
}
export const encuadraTodo = (root) => Promise.all([...root.querySelectorAll("img.cr-fo")].map(encuadra));

// Cada foto de credencial que se carga en la página se acomoda sola.
if (typeof document !== "undefined") document.addEventListener("load", (e) => { const t = e.target; if (t && t.classList && t.classList.contains("cr-fo")) encuadra(t); }, true);
