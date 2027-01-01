// El estudio: junta plantilla, datos, jugadores, escudo y voz, y deja listo un lienzo que se dibuja segundo por segundo.
// Todo corre en el aparato. Las piezas (jugadores, escudo, letras) se bajan una vez y quedan guardadas para usarse sin internet.
import { crearPintor } from "./lienzo.js";
import { abreClip } from "./clips.js";
const RAIZ = new URL("../../../", import.meta.url).href, CAJA = "estudio-v3"; // subirle el número cuando cambie un clip o una voz sin cambiar de nombre: así el aparato suelta lo viejo y baja lo nuevo
if (typeof caches !== "undefined") caches.keys().then((k) => k.filter((x) => /^estudio-v\d+$/.test(x) && x !== CAJA).forEach((x) => caches.delete(x))).catch(() => 0);
export const U = (f) => (/^(https?:|data:|blob:)/.test(f) ? f : RAIZ + f);
// Baja un archivo y lo guarda en el aparato; sin señal, sale de lo guardado
export async function trae(f, tipo = "blob", fresco = false) { const u = U(f), c = !/^https?:/.test(u) ? null : typeof caches !== "undefined" ? await caches.open(CAJA).catch(() => null) : null; let r = c && !fresco ? await c.match(u) : null; if (!r) { r = await fetch(u, fresco ? { cache: "no-cache" } : undefined).catch(() => null); if (r && r.ok && c) c.put(u, r.clone()).catch(() => 0); if ((!r || !r.ok) && c) r = await c.match(u); } if (!r || !r.ok) throw new Error("no llegó " + f); return r[tipo](); }
export async function guardado(f) { try { return !!(await (await caches.open(CAJA)).match(U(f))); } catch (e) { return false; } }
const imagen = async (f) => createImageBitmap(await trae(f));

// ---------- los jugadores: qué hace cada uno y hacia dónde mira (1 derecha, -1 izquierda) ----------
export const PAPELES = { tiro: [2, 26], chilena: [1, 16], festejo: [7, 24, 25], portero: [20, 23], ataja: [10], corre: [12, 15, 22], cabeza: [11, 18], pecho: [5, 19], barrida: [13, 27], capitan: [14], roja: [0], amarilla: [4], banderin: [6], senala: [8], linea: [9], pasto: [3, 17, 21] };
const MIRA = { 0: 1, 1: 1, 2: 1, 4: 1, 5: 1, 6: -1, 7: 1, 8: -1, 9: -1, 10: -1, 11: 1, 12: 1, 13: -1, 14: -1, 15: -1, 16: -1, 18: -1, 19: 1, 20: -1, 22: 1, 23: -1, 24: 1, 25: 1, 26: -1, 27: -1, 3: 1, 17: 1, 21: 1 };
const dos = (n) => String(n).padStart(2, "0"), lz = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
// Pinta la ropa del color de la liga (la prenda viene en gris con su máscara), y si se pide, a dos tintas o con orilla blanca
function viste(im, mk, col, duo, filo) {
  let c = lz(im.width, im.height), x = c.getContext("2d"); x.drawImage(im, 0, 0);
  if (mk && col) { const t = lz(mk.width, mk.height), y = t.getContext("2d"); y.drawImage(mk, 0, 0); y.globalCompositeOperation = "source-in"; y.fillStyle = col; y.fillRect(0, 0, t.width, t.height); x.globalCompositeOperation = "multiply"; x.drawImage(t, 0, 0, c.width, c.height); x.globalCompositeOperation = "source-over"; }
  if (duo) { const [os, cl] = duo; x.globalCompositeOperation = "saturation"; x.fillStyle = "#808080"; x.fillRect(0, 0, c.width, c.height); x.globalCompositeOperation = "color-dodge"; x.fillStyle = "#303030"; x.fillRect(0, 0, c.width, c.height); x.globalCompositeOperation = "multiply"; x.fillStyle = cl; x.fillRect(0, 0, c.width, c.height); x.globalCompositeOperation = "lighten"; x.fillStyle = os; x.fillRect(0, 0, c.width, c.height); x.globalCompositeOperation = "destination-in"; x.drawImage(im, 0, 0); x.globalCompositeOperation = "source-over"; }
  if (filo) { const s = lz(c.width, c.height), y = s.getContext("2d"); y.drawImage(c, 0, 0); y.globalCompositeOperation = "source-in"; y.fillStyle = "#fff"; y.fillRect(0, 0, s.width, s.height); const o = lz(c.width + filo * 2, c.height + filo * 2), z = o.getContext("2d"); for (let i = 0; i < 20; i++) z.drawImage(s, filo + Math.cos(i * .31416) * filo * .92, filo + Math.sin(i * .31416) * filo * .92); z.drawImage(c, filo, filo); c = o; }
  return c;
}
// Un clip del escudo, a su velocidad original (vienen a 30 cuadros por segundo: los que faltaban se calcularon siguiendo el movimiento, para que no se repita ninguno), acomodado para que el escudo quede al centro. cual: "e" = entra y se luce, "s" = se va
const abiertos = (f, C, o) => (C[f] ||= abreClip(f, o).catch(() => null));
async function clip(n, cual, C, W, H, junto) { // junto: entra y sale con el mismo clip, así que la salida queda en el mismo lugar y tamaño
  const ix = W > H ? (await trae("data/estudio/indice.json", "json")).escudos[n] || {} : {}, c = await abiertos(`data/estudio/escudos/${n}.bin`, C, ix.ancho === true ? 0 : ix.ancho || 0); if (!c || !c.cab[cual]) return null; const { cab } = c, [a, z] = cab[cual], caja = cual === "s" && !junto && cab.cajaS ? cab.cajaS : cab.caja, HO = W > H, ac = cab.w > cab.h, s = HO ? Math.max(W / cab.w * (ac ? 1 : 0), (H * (ix.alto || .74)) / caja[2]) : ac ? 1.08 : 1.5;
  return { n: z - a, vel: (cab.fps || 24) / 30, fps: cab.fps || 24, w: cab.w, h: cab.h, s, caja, x0: HO ? W / 2 - (caja[0] + caja[2] / 2) * s : (W - cab.w * s) / 2, y0: HO && ac ? (H - cab.h * s) / 2 : HO ? H * .47 - (caja[1] + caja[2] * .47) * s : (H - cab.h * s) / 2 - (ac ? 120 : 0), src: (i) => `clip:data/estudio/escudos/${n}.bin:${a + i}`, num: n };
}
let letras = null;
export const conLetras = () => (letras ||= Promise.all([["Titular", "titular", "900"], ["Texto", "texto", "800"]].map(async ([n, f]) => { const l = new FontFace(n, await trae(`data/estudio/letras/${f}.woff2`, "arrayBuffer")); await l.load(); document.fonts.add(l); })));

const E = "img/entrada/";
export const FOTOS = { noche: E + "aerea.webp", dia: E + "dia/dron.webp", porteria: E + "luces-ancho.webp", luces: E + "luces.webp", cancha: E + "aerea-ancha.webp", tarde: E + "dia/pasto.webp" };
// datos: lo de guion.js (con T, los tiempos). reparto: { papel: número de jugador }, entra y sale: números de clip (o null). ancho, alto: tamaño del video.
export async function preparar({ plantilla, datos: D, reparto = {}, entra = null, sale = null, cierre = null, noti = null, abre = true, escudo, circulo = null, ancho = 1080, alto = 1920, balance = 0, cinta = null }) {
  const HO = ancho > alto, W = HO ? 1920 : 1080, H = HO ? 1080 : 1920;
  const [mod, { default: motor }, { default: gsap }, ix] = await Promise.all([import(`./plantillas/index.js`).then((m) => (HO && m.default[plantilla + "h"] ? m.default[plantilla + "h"] : m.default[plantilla])()) /* cNh: la misma plantilla, acomodada a lo ancho */, import("./plantillas/motor.js"), import("./plantillas/gsap.js"), trae("data/estudio/indice.json", "json"), conLetras()]);
  const usa = mod.usa || Object.keys(PAPELES), C = { principal: "#0018d6", segundo: "#ff6a00", ...(D.C || {}) }, base = {}, crudos = {}, bits = new Map(); let error = null;
  await Promise.all(usa.map(async (r) => { const L = PAPELES[r], n = L.includes(reparto[r]) ? reparto[r] : L[0], k = dos(n), z = ix.jugadores[n].zona; base[r] = { n, im: await imagen(`data/estudio/jugadores/j${k}.webp`), mk: z ? await imagen(`data/estudio/jugadores/m${k}.webp`) : null }; }));
  const [es, ci, tr, ...ft] = await Promise.all([imagen(escudo || "icons/icon-192.png"), circulo ? imagen(circulo) : null, mod.trofeo === false ? null : imagen("data/estudio/trofeo.webp"), ...(mod.fotos || []).map((f) => imagen(FOTOS[f]))]), fotos = Object.fromEntries((mod.fotos || []).map((f, i) => [f, ft[i]])), hechas = { "a/escudo.png": es, "a/circulo.png": ci || es, "a/trofeo.png": tr }; for (const f in fotos) hechas["foto:" + f] = fotos[f];
  // los escudos que ya subieron los equipos; los demás llevan el parche con sus iniciales
  await Promise.all(Object.values(D.escudos || {}).filter((e) => e.foto).map(async (e) => { e.img = await imagen(e.foto).catch(() => null); }));
  const ropa = { segundo: C.segundo, principal: C.principal, claro: "#f4f5f8", oscuro: "#22242e" }, tonos = (c) => pin.tono(c);
  const clips = {}, [cE, cS, cC] = await Promise.all([entra ? clip(entra, "e", clips, W, H) : null, sale ? clip(sale, "s", clips, W, H, sale === entra) : null, cierre ? clip(cierre, "e", clips, W, H) : null]);
  // los clips del noticiero: { nombre: archivo } → { nombre: { n, w, h, src, toca } }
  const cN = Object.fromEntries((await Promise.all(Object.entries(noti || {}).map(async ([k, f]) => { const c = await abiertos(`data/estudio/noticiero/${f}.bin`, clips); return [k, c && { n: c.total, vel: (c.cab.fps || 24) / 30, fps: c.cab.fps || 24, w: c.cab.w, h: c.cab.h, toca: c.cab.toca, src: (i) => `clip:data/estudio/noticiero/${f}.bin:${i}`, num: f }]; }))).filter((x) => x[1]));
  const pide = {}, cual = (k) => { const i = k.lastIndexOf(":"); return [clips[k.slice(5, i)], +k.slice(i + 1)]; }, imagenes = new Proxy(hechas, { get(o, k) { if (typeof k !== "string") return undefined; if (k.startsWith("clip:")) { const q = bits.get(k); return q; } if (!o[k] && pide[k]) { const q = pide[k]; o[k] = viste(q.b.im, q.b.mk, q.col, q.duo, q.filo); } return o[k]; } });
  const pin = crearPintor({ ancho, alto, W, H, colores: D.C, imagenes }), win = { ANCHO: W, ALTO: H };
  win.D = { ...D, colores: [tonos("#0018d6"), tonos("#ff6a00")], tono: tonos, circulo: ci || es, fotos, noti: cN, sello: { entra: cE, sale: cS, cierre: cC || cE, sigue: !!(cE && cS && cE.num === cS.num), alto: es.height / es.width }, jugador(papel, o = {}) { const b = base[papel]; if (!b) throw new Error("la plantilla no pidió al jugador " + papel); const col = ropa[o.c || (balance ? "principal" : "segundo")] || o.c, duo = o.duo ? o.duo.map(tonos) : null, filo = o.filo || 0, src = `j:${papel}:${b.n}:${col}:${duo || ""}:${filo}`; pide[src] = { b, col, duo, filo }; return { src, w: b.im.width + filo * 2, h: b.im.height + filo * 2, mira: MIRA[b.n] || 1, n: b.n }; } };
  const M = motor(win, pin.doc, gsap), G = M.capa(pin.raiz, 1), raizReal = pin.raiz; G.style.overflow = "hidden"; const doc = { ...pin.doc, getElementById: (i) => (i === "root" ? G : null) };
  const Metal = mod.metal ? (await import("./plantillas/metal.js")).default : null; if (Metal) await Metal.listo(U("data/estudio/letras/titular.ttf"));
  mod.default(win, doc, gsap, M, Metal, { log: (...a) => { error = a.join(" "); } }); for (let i = 0; i < 200 && !win.__timelines && !error; i++) await new Promise((r) => setTimeout(r, 5)); if (error) throw new Error(error);
  const tl = win.__timelines.root, fin = tl.duration(), son = M.son.splice(0).map((s) => s.slice()), O = abre && mod.abre !== false ? M.abreDura() : 0, ini = Math.max(0, O - .5), ap = gsap.timeline({ paused: true }); if (O) M.abreSello(ap, raizReal, 90); const sonA = M.son.splice(0), dura = fin + ini;
  // la franja de resultados corre sin parar, ajena a los cortes; entra después de la apertura y se va antes del cierre
  const fr = cinta && !mod.sinCinta ? M.franja(cinta[1] - cinta[0], { derecha: true, giro: D.giro }) : null, sua = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  const ir = (t, sub = 0) => { win.SUB = sub > 0; if (fr) { const u = t - ini, k = Math.min(sua((u - cinta[0]) / .55), sua((cinta[1] - u) / .4)); pin.franja = k > 0 ? { alto: fr.alto, k, pinta: (x) => fr.pinta(x, u - cinta[0]) } : null; } if (O) { ap.time(Math.min(t, ap.duration())); } tl.time(Math.min(fin - .001, Math.max(0, t - ini))); };
  const faltan = () => { const F = []; const anda = (n) => { for (const h of n.hijos) { if (h.style.display === "none") continue; if (h.tag === "img" && typeof h.src === "string" && h.src.startsWith("clip:") && h.style.visibility !== "hidden" && h.opacity > 0 ) F.push(h.src); if (h.hijos.length) anda(h); } }; anda(raizReal); return F; };
  // Los cuadros de los clips se abren justo antes de usarse y se sueltan después, para no llenar la memoria del celular
  async function abreCuadros(t, tomas, ab, fps) { const usa = new Map(); for (let j = 0; j < tomas; j++) { ir(t + (j * ab) / (fps * tomas), j); for (const k of faltan()) { const [p, i] = cual(k), c = await p; if (!c) continue; if (!usa.has(c)) usa.set(c, new Set()); usa.get(c).add(i); const b = c.ya(i) || (await c.cuadro(i)); if (b) bits.set(k, b); } } for (const f in clips) { const c = await clips[f]; if (c) c.deja(usa.get(c) || []); } }
  const S = { lienzo: pin.lienzo, dura, ini, tomas: 1, viajes: (M.viajes || []).map(([a, b]) => [a + ini, b + ini]), son: [...sonA, ...son.map((s) => [s[0], s[1] + ini, ...s.slice(2)])],
    pasa: (t) => ir(t, 0), // mueve todo a ese segundo sin pintarlo
    async dibujar(t, tomas = S.tomas, ab = .5, fps = 30) { bits.clear(); await abreCuadros(t, tomas, ab, fps); pin.dibujar(ir, t, tomas, ab, fps); },
    async mira(t, f) { if (t != null) { bits.clear(); await abreCuadros(t, 1, .5, 30); ir(t); } pin.mira(f); },
    limpia() { bits.clear(); if (win.Balon) win.Balon.suelta(); for (const f in clips) clips[f].then((c) => c && c.suelta()); const anda = (n) => { if (n.lienzo) { const g = n.lienzo.getContext("webgl") || n.lienzo.getContext("webgl2"), e = g && g.getExtension("WEBGL_lose_context"); if (e) e.loseContext(); } n.hijos.forEach(anda); }; try { anda(raizReal); } catch (e) { /* nada que soltar */ } tl.kill(); ap.kill(); } };
  return S;
}
