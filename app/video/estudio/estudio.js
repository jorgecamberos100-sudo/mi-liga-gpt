// El estudio: junta plantilla, datos, jugadores, escudo y voz, y deja listo un lienzo que se dibuja segundo por segundo.
// Todo corre en el aparato. Las piezas (jugadores, escudo, letras) se bajan una vez y quedan guardadas para usarse sin internet.
import { crearPintor } from "./lienzo.js";
const RAIZ = new URL("../../../", import.meta.url).href, CAJA = "estudio-v1";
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
async function clip(n, info, cual) {
  const b = await (await trae(`data/estudio/escudos/${n}.bin`)).arrayBuffer(), dv = new DataView(b), l = dv.getUint32(0, true), cab = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, l))); let p = 4 + l; const B = cab.n.map((q) => { const r = [p, q]; p += q; return r; }), [a, z] = cab[cual], s = info.w > info.h ? 1080 / 1000 : 1.5;
  return { n: z - a, vel: cab.vel, w: cab.w, h: cab.h, s, caja: cual === "s" && cab.cajaS ? cab.cajaS : cab.caja, x0: (1080 - cab.w * s) / 2, y0: (1920 - cab.h * s) / 2 - (info.w > info.h ? 120 : 0), src: (i) => `clip:${n}:${a + i}`, blob: (i) => new Blob([new Uint8Array(b, B[i][0], B[i][1])], { type: "image/webp" }), num: n };
}
let letras = null;
export const conLetras = () => (letras ||= Promise.all([["Titular", "titular", "900"], ["Texto", "texto", "800"]].map(async ([n, f]) => { const l = new FontFace(n, await trae(`data/estudio/letras/${f}.woff2`, "arrayBuffer")); await l.load(); document.fonts.add(l); })));

// datos: lo de guion.js (con T, los tiempos). reparto: { papel: número de jugador }, entra y sale: números de clip (o null). ancho, alto: tamaño del video.
export async function preparar({ plantilla, datos: D, reparto = {}, entra = null, sale = null, abre = true, escudo, ancho = 1080, alto = 1920, balance = 0 }) {
  const [mod, { default: motor }, { default: gsap }, ix] = await Promise.all([import(`./plantillas/index.js`).then((m) => m.default[plantilla]()), import("./plantillas/motor.js"), import("./plantillas/gsap.js"), trae("data/estudio/indice.json", "json"), conLetras()]);
  const usa = mod.usa || Object.keys(PAPELES), C = { principal: "#0018d6", segundo: "#ff6a00", ...(D.C || {}) }, base = {}, crudos = {}, bits = new Map(); let error = null;
  await Promise.all(usa.map(async (r) => { const L = PAPELES[r], n = L.includes(reparto[r]) ? reparto[r] : L[0], k = dos(n), z = ix.jugadores[n].zona; base[r] = { n, im: await imagen(`data/estudio/jugadores/j${k}.webp`), mk: z ? await imagen(`data/estudio/jugadores/m${k}.webp`) : null }; }));
  const [es, tr] = await Promise.all([imagen(escudo || "icons/icon-192.png"), mod.trofeo === false ? null : imagen("data/estudio/trofeo.webp")]), hechas = { "a/escudo.png": es, "a/trofeo.png": tr }, ropa = { segundo: C.segundo, principal: C.principal, claro: "#f4f5f8", oscuro: "#22242e" }, tonos = (c) => pin.tono(c);
  const [cE, cS] = await Promise.all([entra ? clip(entra, ix.escudos[entra], "e") : null, sale ? clip(sale, ix.escudos[sale], "s") : null]), clips = { ...(cE ? { [cE.num]: cE } : {}) }; if (cS && !clips[cS.num]) clips[cS.num] = cS;
  const pide = {}, imagenes = new Proxy(hechas, { get(o, k) { if (typeof k !== "string") return undefined; if (k.startsWith("clip:")) return bits.get(k); if (!o[k] && pide[k]) { const q = pide[k]; o[k] = viste(q.b.im, q.b.mk, q.col, q.duo, q.filo); } return o[k]; } });
  const pin = crearPintor({ ancho, alto, colores: D.C, imagenes }), win = {};
  win.D = { ...D, sello: { entra: cE, sale: cS, alto: es.height / es.width }, jugador(papel, o = {}) { const b = base[papel]; if (!b) throw new Error("la plantilla no pidió al jugador " + papel); const col = ropa[o.c || (balance ? "principal" : "segundo")] || o.c, duo = o.duo ? o.duo.map(tonos) : null, filo = o.filo || 0, src = `j:${papel}:${b.n}:${col}:${duo || ""}:${filo}`; pide[src] = { b, col, duo, filo }; return { src, w: b.im.width + filo * 2, h: b.im.height + filo * 2, mira: MIRA[b.n] || 1, n: b.n }; } };
  const M = motor(win, pin.doc, gsap), G = M.capa(pin.raiz, 1), raizReal = pin.raiz; G.style.overflow = "hidden"; const doc = { ...pin.doc, getElementById: (i) => (i === "root" ? G : null) };
  const Metal = mod.metal ? (await import("./plantillas/metal.js")).default : null; if (Metal) await Metal.listo(U("data/estudio/letras/titular.ttf"));
  mod.default(win, doc, gsap, M, Metal, { log: (...a) => { error = a.join(" "); } }); for (let i = 0; i < 200 && !win.__timelines && !error; i++) await new Promise((r) => setTimeout(r, 5)); if (error) throw new Error(error);
  const tl = win.__timelines.root, fin = tl.duration(), son = M.son.splice(0).map((s) => s.slice()), O = abre && mod.abre !== false ? M.abreDura() : 0, ini = Math.max(0, O - .5), ap = gsap.timeline({ paused: true }); let capa = null;
  if (O) capa = M.abreSello(ap, raizReal, 90); const sonA = M.son.splice(0), dura = fin + ini;
  const ir = (t) => { if (O) { ap.time(Math.min(t, ap.duration())); } tl.time(Math.min(fin - .001, Math.max(0, t - ini))); };
  const faltan = () => { const F = []; const anda = (n) => { for (const h of n.hijos) { if (h.style.display === "none") continue; if (h.tag === "img" && typeof h.src === "string" && h.src.startsWith("clip:") && h.style.visibility !== "hidden" && h.opacity > 0 && !bits.has(h.src)) F.push(h.src); if (h.hijos.length) anda(h); } }; anda(raizReal); return F; };
  // Los cuadros de los clips se abren justo antes de usarse y se sueltan después, para no llenar la memoria del celular
  async function abreCuadros(t, tomas, ab, fps) { for (let j = 0; j < tomas; j++) { ir(t + (j * ab) / (fps * tomas)); for (const k of faltan()) { const [, n, i] = k.split(":"); bits.set(k, await createImageBitmap(clips[n].blob(+i))); } } while (bits.size > 10) { const k = bits.keys().next().value; bits.get(k).close(); bits.delete(k); } }
  const S = { lienzo: pin.lienzo, dura, ini, tomas: 1, viajes: (M.viajes || []).map(([a, b]) => [a + ini, b + ini]), son: [...sonA, ...son.map((s) => [s[0], s[1] + ini, ...s.slice(2)])],
    async dibujar(t, tomas = S.tomas, ab = .5, fps = 30) { await abreCuadros(t, tomas, ab, fps); pin.dibujar(ir, t, tomas, ab, fps); },
    async mira(t, f) { if (t != null) { await abreCuadros(t, 1, .5, 30); ir(t); } pin.mira(f); },
    limpia() { for (const b of bits.values()) b.close(); bits.clear(); const anda = (n) => { if (n.lienzo) { const g = n.lienzo.getContext("webgl") || n.lienzo.getContext("webgl2"), e = g && g.getExtension("WEBGL_lose_context"); if (e) e.loseContext(); } n.hijos.forEach(anda); }; try { anda(raizReal); } catch (e) { /* nada que soltar */ } tl.kill(); ap.kill(); } };
  return S;
}
