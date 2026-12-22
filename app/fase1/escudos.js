// Mi Liga — escudos dibujados con código. Cada equipo sale distinto por forma,
// partición y emblema, con filo doble y un brillo suave de esmalte.
import { FORMA, hojas, balonPlano, piezas, escudoEnRelieve, logoEnRelieve, letrasEnRelieve, equipoEnRelieve } from "./relieve.js";
let seq = 0;
const FORMAS = {
  clasico: "M50 4C63 11 78 14 93 14v44c0 30-20 47-43 58C27 105 7 88 7 58V14c15 0 30-3 43-10z",
  recto: "M8 8h84v54c0 27-18 43-42 54C26 105 8 89 8 62z",
  corte: "M20 6h60l13 16v40c0 26-19 43-43 54C26 105 7 88 7 62V22z",
  redondo: "M50 9a50 50 0 1 1 0 100 50 50 0 0 1 0-100z",
  punta: "M50 3l18 9 24-2v50c0 28-19 45-42 56C27 105 8 88 8 60V10l24 2z",
  rombo: "M50 3l40 24v46L50 117 10 73V27z",
};
const EMBLEMAS = {
  mezquite: '<path d="M50 92V58M50 74L34 60M50 68l17-14M50 62L40 48M50 60l9-14" stroke="C" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M26 56c-6-9 0-18 9-18 1-10 14-14 20-7 9-5 20 2 18 12 8 3 8 14-1 16-5 4-11 3-14 0-6 5-14 4-17-1-5 3-11 2-15-2z" fill="C"/>',
  faro: '<path d="M42 92l4-44h8l4 44zM43 38h14v8H43zM50 26l9 10H41z" fill="C"/><path d="M61 40l24-9v18zM39 40l-24-9v18z" fill="C" opacity=".55"/>',
  cumbres: '<path d="M14 80l22-38 12 18 8-12 30 32z" fill="C"/><path d="M36 42l-8 14 6-3 5 5 4-6z" fill="K" opacity=".35"/><path d="M50 24l2.6 5.6 6 .7-4.5 4 1.300 6-5.400-3-5.400 3 1.300-6-4.500-4 6-.7z" fill="C"/>',
  halcones: '<path d="M50 84C44 68 30 58 12 54c10-3 19-2 26 1-8-8-18-13-28-15 18-3 32 3 40 15 8-12 22-18 40-15-10 2-20 7-28 15 7-3 16-4 26-1-18 4-32 14-38 30z" fill="C"/><circle cx="50" cy="44" r="6" fill="C"/>',
  furia: '<path d="M52 24c4 14 22 22 22 42 0 15-11 26-24 26S26 81 26 67c0-10 6-17 11-22 0 7 3 11 7 12-2-12 1-24 8-33z" fill="C"/><path d="M50 60c2 7 10 10 10 18 0 6-4 10-10 10s-10-4-10-10c0-5 3-8 5-10 1 3 2 4 4 4-1-4-1-8 1-12z" fill="K" opacity=".55"/>',
  barrio: '<path d="M22 86V52l12-9v43zM38 86V34h13v52zM55 86V46h10v40zM69 86V56l9-7v37z" fill="C"/><path d="M42 42h5v5h-5zM42 53h5v5h-5zM42 64h5v5h-5zM58 53h4v5h-4zM26 58h4v5h-4z" fill="K" opacity=".6"/>',
  leones: '<path d="M50 26l9 6 11-1 1 11 8 8-6 9 2 11-11 3-6 9-8-4-8 4-6-9-11-3 2-11-6-9 8-8 1-11 11 1z" fill="C"/><path d="M38 46l8 4-3 4zM62 46l-8 4 3 4zM50 54l5 10-5 5-5-5zM42 72h16l-8 6z" fill="K"/>',
  puerto: '<path d="M50 34a6 6 0 1 0-.1-12.100A6 6 0 0 0 50 34zm-3 1h6v9h12v6H53v34c10-2 17-9 18-18l-6 3 9-14 7 15-5-2c-2 15-13 25-26 25S26 83 24 68l-5 2 7-15 9 14-6-3c1 9 8 16 18 18V50H35v-6h12z" fill="C"/>',
  balon: '<circle cx="50" cy="58" r="25" fill="none" stroke="C" stroke-width="5"/><path d="M50 46l11 8-4 13H43l-4-13zM50 33v13M74 50l-13 4M65 78l-8-11M35 78l8-11M26 50l13 4" fill="C" stroke="C" stroke-width="4" stroke-linejoin="round"/>',
};
const FICHA = {
  mezquite: ["clasico", "liso"], faro: ["punta", "mitad"], cumbres: ["corte", "liso"], halcones: ["recto", "pico"],
  furia: ["clasico", "banda"], barrio: ["recto", "liso"], leones: ["redondo", "liso"], puerto: ["rombo", "liso"],
};
const lum = (h) => { const n = parseInt(String(h).replace("#", ""), 16) || 0; return (0.2126 * (n >> 16 & 255) + 0.7152 * (n >> 8 & 255) + 0.0722 * (n & 255)) / 255; };
export const tono = (hex, f) => { // f<0 oscurece, f>0 aclara
  const n = parseInt(String(hex).replace("#", ""), 16) || 0, c = [n >> 16 & 255, n >> 8 & 255, n & 255].map((v) => Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f));
  return "#" + c.map((v) => v.toString(16).padStart(2, "0")).join("");
};
const FONDO = {
  liso: () => "",
  mitad: (c) => `<path d="M50 0h60v130H50z" fill="${c}"/>`,
  pico: (c) => `<path d="M0 0h100v24L50 52 0 24z" fill="${c}"/>`,
  banda: (c) => `<path d="M-6 96L82-8h26L6 120z" fill="${c}"/>`,
  palos: (c) => `<path d="M22 0h14v130H22zM64 0h14v130H64z" fill="${c}"/>`,
};
function base(forma, c1, c2, fondo, dentro) {
  const id = "e" + (seq++).toString(36), d = FORMAS[forma];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 120" width="100" height="120" aria-hidden="true"><defs><clipPath id="${id}c"><path d="${d}"/></clipPath><linearGradient id="${id}g" x1="0" y1="0" x2=".9" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".34"/><stop offset=".42" stop-color="#fff" stop-opacity=".04"/><stop offset="1" stop-color="#000" stop-opacity=".30"/></linearGradient></defs><path d="${d}" fill="${c2}"/><g clip-path="url(#${id}c)"><g transform="translate(50 60) scale(.885 .895) translate(-50 -60)"><path d="${d}" fill="${c1}"/><g clip-path="url(#${id}c)">${fondo}</g>${dentro}</g></g><path d="${d}" fill="url(#${id}g)"/></svg>`;
}
function ficha(t) { // forma, colores y emblema de un equipo
  let h = 0; for (const ch of String(t.id || t.name)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const c1 = t.color || "#14532d"; let c2 = t.color2 || "#e8e4d8"; if (Math.abs(lum(c1) - lum(c2)) < 0.22) c2 = lum(c1) > 0.42 ? "#17191a" : "#f1ede2";
  const f = FICHA[t.id] || [Object.keys(FORMAS)[h % 6], ["liso", "pico", "palos", "banda"][(h >> 4) % 4]];
  const s = String(t.short || t.name || "?").slice(0, 3).toUpperCase().replace(/[<&>]/g, "");
  const d = EMBLEMAS[t.id] || `<text x="50" y="${s.length > 2 ? 70 : 74}" text-anchor="middle" font-family="Archivo,Arial,sans-serif" font-weight="900" font-size="${s.length > 2 ? 32 : 42}" fill="C">${s}</text>`;
  return { c1, c2, forma: f[0], fondo: f[1], sub: tono(c1, lum(c1) > 0.3 ? -0.22 : 0.16), d };
}
export function escudoEquipo(t) {
  const f = ficha(t); return base(f.forma, f.c1, f.c2, FONDO[f.fondo](f.sub), f.d.replaceAll('"C"', `"${f.c2}"`).replaceAll('"K"', `"${tono(f.c1, -0.35)}"`));
}
/* Escudo plano de la liga sin logo propio: el mismo diseño que la pieza con relieve.
   Se ve un instante antes que ella y es el que se pinta en el pasto. */
export function escudoLiga(L) {
  const c1 = L.colors.primary, o = tono(L.colors.accent, .12), w = "#f7f5ee", n = "#15181a", id = "l" + (seq++).toString(36), s = String(L.logoText || L.name || "ML").slice(0, 3).toUpperCase().replace(/[<&>]/g, ""), k = (e) => `translate(50 60) scale(${e}) translate(-50 -60)`;
  const b = balonPlano(50, 64, 17);
  let rayos = ""; for (let i = 0; i < 24; i++) { const a = i * 15 * Math.PI / 180, b = a + .131; rayos += `M50 64L${(50 + 90 * Math.cos(a)).toFixed(1)} ${(64 + 90 * Math.sin(a)).toFixed(1)}L${(50 + 90 * Math.cos(b)).toFixed(1)} ${(64 + 90 * Math.sin(b)).toFixed(1)}z`; }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 120" width="100" height="120" aria-hidden="true"><defs><clipPath id="${id}"><path d="${FORMA}" transform="${k(".828 .838")}"/></clipPath></defs>
  <path d="${FORMA}" fill="${o}"/><path d="${FORMA}" fill="${tono(c1, -.5)}" transform="${k(".895 .9")}"/><path d="${FORMA}" fill="${o}" transform="${k(".855 .863")}"/>
  <g clip-path="url(#${id})"><path d="M0 0h100v120H0z" fill="${c1}"/><path d="${rayos}" fill="${tono(c1, .14)}"/><path d="M0 0h100v32H0z" fill="${tono(c1, -.45)}"/><path d="M0 32.200h100" stroke="${o}" stroke-width="1.700"/></g>
  <g>${hojas().replaceAll('"#fff"', `"${o}"`)}</g><text x="51" y="28.300" text-anchor="middle" font-family="Archivo,Arial,sans-serif" font-weight="900" font-size="16.500" letter-spacing="2" fill="${o}">${s}</text>
  <circle cx="50" cy="64" r="17" fill="${w}"/><path d="${b.gajos}" fill="${n}" stroke="${n}" stroke-width=".5" stroke-linejoin="round"/><path d="${b.costuras}" stroke="${n}" stroke-width=".9" fill="none"/></svg>`;
}

/* ---------- escudo con relieve ---------- */
const cargar = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
const lienzo = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
const deSvg = (s) => cargar("data:image/svg+xml;charset=utf-8," + encodeURIComponent(s));
const alfa = (x, W, H) => { const d = x.getImageData(0, 0, W, H).data, f = new Float32Array(W * H); for (let i = 0; i < f.length; i++) f[i] = d[i * 4 + 3] / 255; return f; };
let obrero = null, turno = 0; const esperan = new Map();
function calcular(d) {
  const aqui = () => d.que === "equipo" ? equipoEnRelieve(d, d.W, d.H) : d.que === "escudo" ? escudoEnRelieve(d.mapas, d.letras, d.colores, d.W, d.H) : d.que === "logo" ? logoEnRelieve(d.rgba, d.W, d.H) : letrasEnRelieve(d.m, d.W, d.H);
  try {
    if (!obrero) { obrero = new Worker(new URL("./relieve.js", import.meta.url), { type: "module" }); obrero.onmessage = ({ data: r }) => { esperan.get(r.id)?.[0](r.o); esperan.delete(r.id); }; obrero.onerror = () => { obrero = false; for (const [, f] of esperan) f[1](); esperan.clear(); }; }
    const id = ++turno; return new Promise((ok, no) => { esperan.set(id, [ok, no]); obrero.postMessage({ ...d, id }); }).catch(aqui);
  } catch (e) { return Promise.resolve(aqui()); }
}
export const firmaDe = (L) => [L.name, L.logoText, L.colors.primary, L.colors.accent, (L.logoData || "").length, (L.logoData || "").slice(-40)].join("|");
const letra = (x, s) => { x.font = `900 ${s}px "Archivo", Arial, sans-serif`; };
const fuenteLista = (t) => Promise.race([document.fonts.load('900 90px "Archivo"', t), new Promise((r) => setTimeout(r, 1500))]).catch(() => {});
function renglones(x, nombre, ancho, s) { // una o dos líneas parejas
  const p = nombre.split(" "); letra(x, s); let l = [nombre];
  if (p.length > 1 && x.measureText(nombre).width > ancho * .8) { let dif = 1e9; for (let n = 1; n < p.length; n++) { const a = p.slice(0, n).join(" "), b = p.slice(n).join(" "), d = Math.abs(x.measureText(a).width - x.measureText(b).width); if (d < dif) { dif = d; l = [a, b]; } } }
  while (s > 40 && Math.max(...l.map((t) => x.measureText(t).width)) > ancho) { s -= 4; letra(x, s); }
  return [l, s];
}
const aBlob = (c) => new Promise((ok) => c.toBlob(ok, "image/webp", .92));
async function hacer(L) {
  await fuenteLista(L.name); const W = 640, H = 768, c = lienzo(W, H), x = c.getContext("2d", { willReadFrequently: true }); let o;
  if (L.logoData) { const i = await cargar(L.logoData), k = Math.min((W - 24) / i.width, (H - 24) / i.height), w = i.width * k, h = i.height * k; x.drawImage(i, (W - w) / 2, (H - h) / 2, w, h); o = await calcular({ que: "logo", rgba: x.getImageData(0, 0, W, H).data, W, H }); }
  else {
    const mapas = {}; for (const [k, s] of Object.entries(piezas())) { x.clearRect(0, 0, W, H); x.drawImage(await deSvg(s), 0, 0, W, H); mapas[k] = alfa(x, W, H); }
    x.clearRect(0, 0, W, H); x.fillStyle = "#fff"; x.textAlign = "center"; x.textBaseline = "alphabetic"; const s = String(L.logoText || L.name || "ML").slice(0, 3).toUpperCase(); letra(x, 104); try { x.letterSpacing = "12px"; } catch (e) { /* opcional */ } x.fillText(s, W / 2 + 6, H * .236);
    o = await calcular({ que: "escudo", mapas, letras: alfa(x, W, H), colores: L.colors, W, H });
  }
  x.putImageData(new ImageData(o, W, H), 0, 0);
  // escudo y nombre juntos, para el cielo
  const G = lienzo(1000, 1240), g = G.getContext("2d", { willReadFrequently: true }), T = lienzo(1000, 380), t = T.getContext("2d", { willReadFrequently: true }); const [l, s] = renglones(t, L.name, 940, 190);
  t.fillStyle = "#fff"; t.textAlign = "center"; l.forEach((q, i) => t.fillText(q, 500, s * .82 + i * s * .92)); t.putImageData(new ImageData(await calcular({ que: "letras", m: alfa(t, 1000, 380), W: 1000, H: 380 }), 1000, 380), 0, 0);
  g.drawImage(c, 160, 0, 680, 816); g.shadowColor = "rgba(10, 34, 66, .42)"; g.shadowBlur = 26; g.shadowOffsetY = 6; g.drawImage(T, 0, 850);
  return { escudo: await aBlob(c), cielo: await aBlob(G) };
}
/* Devuelve { escudo, cielo } como direcciones de imagen. Se guarda para no repetir el cálculo. */
const listos = new Map(), VER = "r1";
export const relieveListo = (L) => listos.get(firmaDe(L));
export async function relieveDeLiga(L) {
  const f = firmaDe(L); if (listos.has(f)) return listos.get(f);
  if (L.id === "ejemplo" || (!L.logoData && f === EJEMPLO)) { const r = { escudo: "img/escudo-ejemplo.webp", cielo: "img/cielo-ejemplo.webp" }; listos.set(f, r); return r; }
  let caja = null; const dir = (k) => "./_escudo/" + VER + "/" + k + "/" + encodeURIComponent(f).slice(-900);
  try { caja = await caches.open("mi-liga-escudos"); const a = await caja.match(dir("escudo")), b = await caja.match(dir("cielo")); if (a && b) { const r = { escudo: URL.createObjectURL(await a.blob()), cielo: URL.createObjectURL(await b.blob()) }; listos.set(f, r); return r; } } catch (e) { caja = null; }
  const h = await hacer(L); if (caja) { caja.put(dir("escudo"), new Response(h.escudo)).catch(() => {}); caja.put(dir("cielo"), new Response(h.cielo)).catch(() => {}); }
  const r = { escudo: URL.createObjectURL(h.escudo), cielo: URL.createObjectURL(h.cielo) }; listos.set(f, r); return r;
}
export const EJEMPLO = "Liga La Central|LC|#14532d|#c9a227|0|";

/* Logo pintado en el pasto: la pintura deja asomar hojas y agarra la luz del sol. */
export async function pinturaDeLiga(L) {
  const N = 900, c = lienzo(N, N), x = c.getContext("2d", { willReadFrequently: true });
  const i = L.logoData ? await cargar(L.logoData) : await deSvg(escudoLiga(L).replace('width="100" height="120"', 'width="750" height="900"')), k = Math.min(N / i.width, N / i.height), w = i.width * k, h = i.height * k; x.drawImage(i, (N - w) / 2, (N - h) / 2, w, h);
  const d = x.getImageData(0, 0, N, N), a = d.data; let r = 7; const az = () => ((r = (r * 16807) % 2147483647) - 1) / 2147483646;
  const G = 60, man = new Float32Array((G + 2) * (G + 2)).map(az), suaveR = (px, py) => { const u = px / N * G, v = py / N * G, m = u | 0, n = v | 0, s = u - m, t = v - n; return (man[n * (G + 2) + m] * (1 - s) + man[n * (G + 2) + m + 1] * s) * (1 - t) + (man[(n + 1) * (G + 2) + m] * (1 - s) + man[(n + 1) * (G + 2) + m + 1] * s) * t; };
  for (let y = 0; y < N; y++) for (let q = 0; q < N; q++) { const j = (y * N + q) * 4; if (!a[j + 3]) continue; const f = az(), g = suaveR(q, y), hoja = f < .10 + .20 * g ? .30 : f < .34 ? .72 : .93, l = .74 + .30 * az() + .12 * (g - .5); a[j] = a[j] * l * 1.02 + 6; a[j + 1] = a[j + 1] * l + 9; a[j + 2] = a[j + 2] * l * .90 + 2; a[j + 3] *= hoja; }
  x.putImageData(d, 0, 0); return c;
}

/* Escudos de equipo con relieve, uno por uno y sin estorbar a la página. */
const equipos = new Map(), claveEq = (t) => ["q1", t.id, t.short, t.color, t.color2].join("|");
export const equipoListo = (t) => equipos.get(claveEq(t));
export async function relieveDeEquipo(t) {
  const k = claveEq(t); if (equipos.has(k)) return equipos.get(k); let caja = null; const dir = "./_escudo/" + encodeURIComponent(k);
  try { caja = await caches.open("mi-liga-escudos"); const a = await caja.match(dir); if (a) { equipos.set(k, URL.createObjectURL(await a.blob())); return equipos.get(k); } } catch (e) { caja = null; }
  const W = 320, H = 384, c = lienzo(W, H), x = c.getContext("2d", { willReadFrequently: true }), f = ficha(t), forma = FORMAS[f.forma], esc = 'transform="translate(50 60) scale(.875 .885) translate(-50 -60)"', hoja = (d) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 120" width="${W}" height="${H}">${d}</svg>`;
  const pinta = async (d) => { x.clearRect(0, 0, W, H); x.drawImage(await deSvg(hoja(d)), 0, 0, W, H); };
  await pinta(`<path d="${forma}"/>`); const silueta = alfa(x, W, H); await pinta(`<path d="${forma}" ${esc}/>`); const interior = alfa(x, W, H);
  await pinta(`<path d="M0 0h100v120H0z" fill="${f.c1}"/><g ${esc}>${FONDO[f.fondo](f.sub)}</g>`); const p = x.getImageData(0, 0, W, H).data, campo = new Float32Array(W * H * 3);
  for (let y = 0; y < H; y++) for (let q = 0; q < W; q++) { const i = y * W + q, l = 1.28 - Math.hypot(q / W - .62, y / H - .30) * .95; for (let z = 0; z < 3; z++) campo[i * 3 + z] = Math.pow(p[i * 4 + z] / 255, 2.2) * l; }
  await pinta(`<path d="M0 0h100v120H0z" fill="#000"/><g ${esc}>${f.d.replaceAll('"C"', '"#fff"').replaceAll('"K"', '"#000"').replace(/opacity="[^"]*"/g, "")}</g>`); const e = x.getImageData(0, 0, W, H).data, emblema = new Float32Array(W * H); for (let i = 0; i < emblema.length; i++) emblema[i] = e[i * 4] / 255;
  const o = await calcular({ que: "equipo", silueta, interior, emblema, campo, metal: f.c2, W, H }); x.putImageData(new ImageData(o, W, H), 0, 0); const b = await aBlob(c); if (caja) caja.put(dir, new Response(b)).catch(() => {});
  equipos.set(k, URL.createObjectURL(b)); return equipos.get(k);
}
