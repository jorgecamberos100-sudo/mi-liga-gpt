// Los clips de la liga (escudo en movimiento, entradas del noticiero y números) dentro del video. Vienen en H.264 en un archivo propio: cabecera JSON + muestras.
// Se abren por tramos de medio segundo con el decodificador del aparato y se sueltan después, para no llenar la memoria del celular.
import { trae } from "./estudio.js";
let puedeAbrir = null;
export const abreClips = async () => (puedeAbrir ??= typeof VideoDecoder === "undefined" ? false : await VideoDecoder.isConfigSupported({ codec: "avc1.64001f", codedWidth: 1280, codedHeight: 720 }).then((r) => !!r.supported).catch(() => false));
const lz = (w, h) => { if (typeof OffscreenCanvas !== "undefined") try { const c = new OffscreenCanvas(w, h); if (c.getContext) return c; } catch (e) { /* sigue con uno normal */ } const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
// Junta el color con su transparencia (vienen lado a lado, o una sobre otra) con la tarjeta de gráficos
function juntador(w, h, modo, orilla, pre) {
  const c = lz(w, h), g = c.getContext("webgl", { premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false }); if (!g) return juntaSinTarjeta(w, h, modo, orilla, pre); const p = g.createProgram();
  const VS = "attribute vec2 p;varying vec2 u;void main(){u=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}", FS = `precision mediump float;varying vec2 u;uniform sampler2D t;void main(){vec2 k=${modo === 1 ? "vec2(.5,1.)" : "vec2(1.,.5)"},d=${modo === 1 ? "vec2(.5,0.)" : "vec2(0.,.5)"};vec3 c=texture2D(t,u*k).rgb;float a=clamp((texture2D(t,u*k+d).g-.02)/.95,0.,1.);float o=${orilla ? `smoothstep(0.,${orilla.toFixed(3)},u.x)*smoothstep(0.,${orilla.toFixed(3)},1.-u.x)*smoothstep(0.,.05,u.y)*smoothstep(0.,.05,1.-u.y)` : "1."};gl_FragColor=vec4(${pre ? "min(c,vec3(a))" : "c*a"},a)*o;}`;
  for (const [k, s] of [[g.VERTEX_SHADER, VS], [g.FRAGMENT_SHADER, FS]]) { const o = g.createShader(k); g.shaderSource(o, s); g.compileShader(o); g.attachShader(p, o); } g.linkProgram(p); g.useProgram(p); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); const l = g.getAttribLocation(p, "p"); g.enableVertexAttribArray(l); g.vertexAttribPointer(l, 2, g.FLOAT, false, 0, 0);
  g.bindTexture(g.TEXTURE_2D, g.createTexture()); for (const [k, v] of [[g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR]]) g.texParameteri(g.TEXTURE_2D, k, v); g.viewport(0, 0, w, h);
  return { junta: async (f) => { g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, f); g.drawArrays(g.TRIANGLES, 0, 3); return c.transferToImageBitmap ? c.transferToImageBitmap() : createImageBitmap(c); }, cierra() { const e = g.getExtension("WEBGL_lose_context"); if (e) e.loseContext(); } };
}
// Lo mismo, sin tarjeta de gráficos (aparatos que no la prestan y el armado en la nube): punto por punto, mismo resultado
function juntaSinTarjeta(w, h, modo, orilla, pre) {
  const c = lz(w, h), x = c.getContext("2d", { willReadFrequently: true }), e = lz(w, h), y = e.getContext("2d", { willReadFrequently: true }); if (!x || !y) return null; const sua = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, T = new Uint8Array(256), OX = new Float32Array(w).fill(1), OY = new Float32Array(h).fill(1);
  for (let i = 0; i < 256; i++) T[i] = Math.round(Math.min(1, Math.max(0, (i / 255 - .02) / .95)) * 255); if (orilla) { for (let i = 0; i < w; i++) { const u = (i + .5) / w; OX[i] = sua(0, orilla, u) * sua(0, orilla, 1 - u); } for (let i = 0; i < h; i++) { const u = (i + .5) / h; OY[i] = sua(0, .05, u) * sua(0, .05, 1 - u); } }
  return { junta: async (f) => {
    const dx = modo === 1 ? w : 0, dy = modo === 1 ? 0 : h; x.drawImage(f, 0, 0, w, h, 0, 0, w, h); y.drawImage(f, dx, dy, w, h, 0, 0, w, h); const I = x.getImageData(0, 0, w, h), A = y.getImageData(0, 0, w, h).data, D = I.data;
    for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k += 4) { const a = T[A[k + 1]]; if (!a) { D[k + 3] = 0; continue; } if (pre && a < 255) { D[k] = D[k] * 255 / a; D[k + 1] = D[k + 1] * 255 / a; D[k + 2] = D[k + 2] * 255 / a; } D[k + 3] = orilla ? a * OX[i] * OY[j] : a; } // el lienzo guarda el color sin multiplicar: se deshace y él lo vuelve a multiplicar
    return createImageBitmap(I); }, cierra() {} };
}
// Devuelve { cab, cuadro(i), ya(i), deja(cuadros), suelta() } o null si el aparato no puede abrirlo (el video sale con el escudo dibujado)
// orilla: qué tanto se desvanece en los lados, de 0 a 1 (cuando un clip parado va en un video acostado). cab.pre: el color ya viene multiplicado por su transparencia, así las orillas del humo y del fuego salen limpias
export async function abreClip(f, orilla = 0) {
  if (!(await abreClips())) return null; const b = await trae(f, "arrayBuffer"), l = new DataView(b).getUint32(0, true), cab = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, l))), B = []; let p = 4 + l; cab.n.forEach((n) => { B.push([p, n]); p += n; });
  const desc = Uint8Array.from(atob(cab.desc), (c) => c.charCodeAt(0)), hechos = new Map(), G = cab.alfa ? juntador(cab.w, cab.h, cab.alfa, orilla, cab.pre) : null, K = cab.k; if (cab.alfa && !G) return null; let turno = Promise.resolve();
  const tramo = (i) => { let k = 0; while (k + 1 < K.length && K[k + 1] <= i) k++; return [K[k], K[k + 1] ?? B.length]; };
  async function abre(a, z) {
    const L = []; let mal = null; const d = new VideoDecoder({ output: (v) => L.push(v), error: (e) => { mal = e; } }); d.configure({ codec: cab.codec, codedWidth: cab.ew, codedHeight: cab.eh, description: desc, optimizeForLatency: true });
    for (let i = a; i < z; i++) d.decode(new EncodedVideoChunk({ type: i === a ? "key" : "delta", timestamp: i * 1000, data: new Uint8Array(b, B[i][0], B[i][1]) })); try { await d.flush(); } catch (e) { mal = mal || e; } if (d.state !== "closed") d.close();
    for (const v of L) { const i = Math.round(v.timestamp / 1000); if (!hechos.has(i)) hechos.set(i, G ? await G.junta(v) : await createImageBitmap(v)); v.close(); } if (mal && !L.length) throw mal;
  }
  const tira = (i) => { const c = hechos.get(i); if (c) c.close(); hechos.delete(i); };
  return { cab, total: B.length, ya: (i) => hechos.get(i), cuadro(i) { return (turno = turno.catch(() => 0).then(async () => { if (hechos.has(i)) return hechos.get(i); const [a, z] = tramo(i); await abre(a, z); return hechos.get(i); })); }, deja(L) { /* solo se quedan los tramos que están en pantalla */ if (!hechos.size) return; const T = [...L].map(tramo); for (const k of [...hechos.keys()]) if (!T.some(([a, z]) => k >= a && k < z)) tira(k); }, suelta() { [...hechos.keys()].forEach(tira); if (G) G.cierra(); } };
}
