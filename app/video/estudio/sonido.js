// El sonido de los videos del estudio: voz grabada de antemano, música de la liga y efectos, mezclados en el aparato. Nada se manda a ningún lado.
// La voz: por cada renglón se usa la frase entera; si no está grabada, una más corta o una fija, también enteras (en pedazos suena cortada: es lo último). Nunca dice algo distinto a lo publicado.
import { clave } from "../../asistente/clon.js";
import { trae, guardado } from "./estudio.js";
import { AMIGOS } from "./guion.js";
const SR = 48000, HUECO = .05;
let indice = null, tabla = null;
const leeIndice = async () => (indice ||= await trae("data/estudio/voces/indice.json", "json", true).catch(() => ({}))), leeTabla = async () => (tabla ||= await trae("data/estudio/musica.json", "json"));
export const olvida = () => { indice = tabla = null; };

// Qué se graba para este renglón con esta voz: { que, archivos, dur, texto } o null si no hay nada grabado
export function escoge(ix, voz, l) {
  const V = ix[voz] || {}, de = (t) => { const k = clave(t); return V[k] ? { k, d: V[k], t } : null; };
  for (const [que, T] of [["entera", [l.ent]], ["corta", l.med ? [l.med] : []], ["fija", l.sin ? [l.sin] : []], ["piezas", l.pz || []]]) { const P = T.map(de); if (T.length && P.every(Boolean)) return { que, voz, archivos: P.map((p) => `data/estudio/voces/${voz}/${p.k}.m4a`), durs: P.map((p) => p.d), dur: P.reduce((s, p) => s + p.d, 0) + HUECO * (P.length - 1), texto: P.map((p) => p.t).join(" ") }; }
  return null;
}
// voces: el nombre de la voz de cada renglón (si a esa voz le falta la frase, la dice otro de los amigos)
export async function voz(lineas, voces) {
  const ix = await leeIndice(), V = lineas.map((l, i) => escoge(ix, voces[i], l) || (AMIGOS.includes(voces[i]) ? AMIGOS.map((v) => escoge(ix, v, l)).find(Boolean) || null : null));
  if (typeof navigator === "undefined" || navigator.onLine !== false) return V;
  return Promise.all(V.map(async (v) => (v && (await Promise.all(v.archivos.map(guardado))).every(Boolean) ? v : null))); // sin internet: solo lo que ya está en el aparato
}

const golpes = {}; // un efecto se abre una vez
const abre = async (f) => new OfflineAudioContext(1, 1, SR).decodeAudioData(await trae(f, "arrayBuffer"));
const ADELANTO = { barrido: .23, entra: .12, sube: .9 };

// dura: segundos del video. lineas: [{ desde, v }] con v de voz(). son: [[efecto, t, fuerza, lado]] del estudio. pista: "1".."6" o "n". Devuelve el AudioBuffer listo.
export async function mezcla({ dura, lineas = [], son = [], pista = null }) {
  const N = Math.ceil(SR * dura), ctx = new OfflineAudioContext(2, N, SR), sal = ctx.createGain(); sal.connect(ctx.destination);
  const tipos = [...new Set(son.map((s) => s[0]))]; await Promise.all(tipos.map(async (k) => { golpes[k] ||= await abre(`data/estudio/efectos/${k}.wav`).catch(() => null); }));
  const T = pista ? await leeTabla().catch(() => null) : null, mu = T && T[pista] ? await abre(pista === "n" ? "data/musica/noticiero.m4a" : `data/musica/comercial-${pista}.m4a`).catch(() => null) : null;
  // cuándo hay alguien hablando
  const habla = []; for (const l of lineas) if (l.v) { const B = await Promise.all(l.v.archivos.map((f) => abre(f).catch(() => null))); let t = l.desde; B.forEach((b, i) => { if (b) { const s = ctx.createBufferSource(); s.buffer = b; s.connect(sal); s.start(Math.max(0, t)); } t += l.v.durs[i] + HUECO; }); habla.push([l.desde, l.desde + l.v.dur]); }
  const baja = (p, alto, bajo) => { p.setValueAtTime(alto, 0); const J = []; for (const [a, b] of habla.sort((x, y) => x[0] - y[0])) { const u = J[J.length - 1]; if (u && a - u[1] < .55) u[1] = Math.max(b, u[1]); else J.push([a, b]); } let ant = 0; for (const [a, b] of J) { const x = Math.max(ant, a - .22), y = Math.max(x + .01, a - .02), z = Math.min(dura - .02, b + .10), w = Math.min(dura - .01, b + .42); p.setValueAtTime(alto, x); p.linearRampToValueAtTime(bajo, y); if (z > y) { p.setValueAtTime(bajo, z); if (w > z) p.linearRampToValueAtTime(alto, w); } ant = w; } };
  if (mu) {
    // el renglón de la tabla que mejor le queda: acaba justo en el final de la pista
    const t = T[pista], L = t.t.filter((r) => r[0] <= dura - .02 && r[0] > dura - .8), r = (L.length ? L : t.t).slice().sort((a, b) => (L.length ? b[3] - a[3] : Math.abs(a[0] - dura) - Math.abs(b[0] - dura)))[0], g = ctx.createGain(), cf = .02, base = t.g; baja(g.gain, base, base * .335); const fin = ctx.createGain(); fin.gain.setValueAtTime(1, Math.max(0, dura - .22)); fin.gain.linearRampToValueAtTime(0, dura - .005); g.connect(fin).connect(sal);
    const tramo = (de, a, en, ult) => { const s = ctx.createBufferSource(), q = ctx.createGain(); s.buffer = mu; if (en > 0) { q.gain.setValueAtTime(0, en); q.gain.linearRampToValueAtTime(1, en + cf); } if (!ult) { q.gain.setValueAtTime(1, en + (a - de)); q.gain.linearRampToValueAtTime(0, en + (a - de) + cf); } s.connect(q).connect(g); s.start(en, de, a - de + (ult ? 0 : cf)); };
    if (r[1] === r[2]) tramo(0, t.u, 0, true); else { tramo(0, r[1], 0, false); tramo(r[2], t.u, r[1], true); }
  }
  const fx = ctx.createGain(); baja(fx.gain, .42, .42 * .65); fx.connect(sal);
  for (const [k, t, f = 1, lado = 0] of son) { const b = golpes[k]; if (!b) continue; let en = t - (ADELANTO[k] || 0), de = 0; if (en < 0) { de = -en; en = 0; } if (en >= dura || de >= b.duration) continue; const s = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner(); s.buffer = b; g.gain.value = f * 1.414; p.pan.value = Math.max(-1, Math.min(1, lado)); s.connect(g).connect(p).connect(fx); s.start(en, de); }
  return nivela(await ctx.startRendering());
}
// Volumen de transmisión: -14 LUFS (el de redes sociales) sin que nada truene
export async function nivela(b, meta = -14, techo = .87) {
  const l = await volumen(b), g = Number.isFinite(l) ? Math.min(6, Math.pow(10, (meta - l) / 20)) : 1, n = b.length, C = [b.getChannelData(0), b.getChannelData(1)], pico = new Float32Array(n); for (let i = 0; i < n; i++) pico[i] = Math.max(Math.abs(C[0][i]), Math.abs(C[1][i])) * g;
  // limitador que ve venir el golpe 4 ms antes
  const V = Math.round(.004 * SR), S = Math.exp(-1 / (.09 * SR)), cola = new Int32Array(n + 1); let a = 0, z = 0, r = 1; const suave = new Float32Array(V).fill(1); let suma = V, j = 0;
  for (let i = 0; i < n + V; i++) { if (i < n) { while (z > a && pico[cola[z - 1]] <= pico[i]) z--; cola[z++] = i; } while (a < z && cola[a] < i - V) a++; const q = a < z ? pico[cola[a]] : 0, obj = q > techo ? techo / q : 1; r = obj < r ? obj : obj + (r - obj) * S; suma += r - suave[j]; suave[j] = r; j = (j + 1) % V; const k = i - V; if (k >= 0) { const f = g * Math.min(1, suma / V); for (const c of C) c[k] = Math.max(-.98, Math.min(.98, c[k] * f)); } }
  return b;
}
// Volumen percibido (LUFS, ITU-R BS.1770)
export async function volumen(b) {
  const o = new OfflineAudioContext(2, b.length, SR), s = o.createBufferSource(); s.buffer = b; const k1 = o.createIIRFilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, .73248077421585]), k2 = o.createIIRFilter([1, -2, 1], [1, -1.99004745483398, .99007225036621]); s.connect(k1).connect(k2).connect(o.destination); s.start(); const r = await o.startRendering(), A = r.getChannelData(0), B = r.getChannelData(1), h = SR / 10, P = []; for (let i = 0; i + h <= A.length; i += h) { let q = 0; for (let j = i; j < i + h; j++) q += A[j] * A[j] + B[j] * B[j]; P.push(q / h); }
  const M = []; for (let i = 0; i + 4 <= P.length; i++) M.push((P[i] + P[i + 1] + P[i + 2] + P[i + 3]) / 4); const lu = (x) => -.691 + 10 * Math.log10(x), med = (L) => L.reduce((s, x) => s + x, 0) / L.length, G = M.filter((x) => lu(x) > -70); if (!G.length) return -Infinity; const t = lu(med(G)) - 10, H = G.filter((x) => lu(x) > t); return lu(med(H.length ? H : G));
}
