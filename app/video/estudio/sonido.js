// El sonido de los videos del estudio: voz grabada de antemano, música de la liga y efectos, mezclados en el aparato. Nada se manda a ningún lado.
// La voz: por cada renglón se usa la frase entera; si no está grabada, una más corta o una fija, también enteras (en pedazos suena cortada: es lo último). Nunca dice algo distinto a lo publicado.
import { clave } from "../../asistente/clon.js";
import { trae, guardado } from "./estudio.js";
const SR = 48000, HUECO = .05;
let indice = null, tabla = null;
const leeIndice = async () => (indice ||= await trae("data/estudio/voces/indice.json", "json", true).catch(() => ({}))), leeTabla = async () => (tabla ||= await trae("data/estudio/musica.json", "json"));
export const olvida = () => { indice = tabla = null; };

// «las semifinales de la Primera Fuerza de la Liga Reforma» → «las semifinales de la Liga Reforma»: también es cierto, y esa sí está grabada
const sinDivision = (t) => { const g = t.replace(/\bla (?:\p{Lu}\p{L}+ )+de la Liga/gu, "la Liga"); return g === t ? [] : [g]; };
// Qué se graba para este renglón con esta voz: { que, archivos, dur, texto } o null si no hay nada grabado
export function escoge(ix, voz, l) {
  const V = ix[voz] || {}, de = (t) => { const k = clave(t), d = V[k]; return d ? { k, d: Array.isArray(d) ? d[0] : d, eco: Array.isArray(d) ? d.slice(1) : null, t } : null; };
  for (const [que, T] of [["entera", [l.ent]], ["corta", l.med ? [l.med] : []], ["general", sinDivision(l.ent)], ["fija", l.sin ? [l.sin] : []], ["piezas", l.pz || []]]) { const P = T.map(de); if (T.length && P.every(Boolean)) return { que, voz, archivos: P.map((p) => `data/estudio/voces/${voz}/${p.k}.m4a`), durs: P.map((p) => p.d), dur: P.reduce((s, p) => s + p.d, 0) + HUECO * (P.length - 1), texto: P.map((p) => p.t).join(" "), eco: P.length === 1 && P[0].eco ? P[0].eco : null }; }
  return null;
}
// Cuántas frases le faltan a esta voz (enteras), y cuántas no puede decir de ninguna forma
export const faltantes = (ix, v, lineas) => lineas.reduce(([a, b], l) => { const q = escoge(ix, v, l); return [a + (!q || q.que !== "entera"), b + !q]; }, [0, 0]);
// De estas voces, las que mejor cubren el guion: un comercial lleva una sola voz, así que no se escoge una a la que le falten frases si hay otra completa. reparto: quién dice cada renglón cuando la opción es una pareja («una+otra», el noticiero)
export async function cubren(voces, lineas, reparto = (v) => lineas.map(() => v)) { const ix = await leeIndice(), F = voces.map((o) => { const V = reparto(o); return [...new Set(V)].reduce((s, v) => { const [a, b] = faltantes(ix, v, lineas.filter((_, i) => V[i] === v)); return s + b * 100 + a; }, 0); }), m = Math.min(...F); return voces.filter((_, i) => F[i] === m); }
// voces: el nombre de la voz de cada renglón. suplentes: quién la dice si a esa voz le falta la frase (en el noticiero, solo las dos voces de ese video; en un comercial, nadie más)
// En el índice cada frase trae lo que dura o [lo que dura, cuándo empieza "Reforma", cuándo acaba]: con eso se le pone el eco a la firma.
export async function voz(lineas, voces, suplentes = []) {
  const ix = await leeIndice(), V = lineas.map((l, i) => escoge(ix, voces[i], l) || suplentes.map((v) => escoge(ix, v, l)).find(Boolean) || null);
  if (typeof navigator === "undefined" || navigator.onLine !== false) return V;
  return Promise.all(V.map(async (v) => (v && (await Promise.all(v.archivos.map(guardado))).every(Boolean) ? v : null))); // sin internet: solo lo que ya está en el aparato
}

const golpes = {}; // un efecto se abre una vez
const abre = async (f) => new OfflineAudioContext(1, 1, SR).decodeAudioData(await trae(f, "arrayBuffer"));
const ADELANTO = { barrido: .23, entra: .12, sube: .9 };

// La firma: "Reforma" se queda sonando como por teléfono, cada vez más lejos y de un lado al otro
function firma(ctx, sal, b, en, [de, a]) {
  const s = ctx.createBufferSource(), env = ctx.createGain(), agudo = ctx.createBiquadFilter(), grave = ctx.createBiquadFilter(), medio = ctx.createBiquadFilter(), roce = ctx.createWaveShaper(), dl = ctx.createDelay(1), vuelta = ctx.createGain(), fuerza = ctx.createGain(), lado = ctx.createStereoPanner(), larga = Math.max(.15, a - de);
  s.buffer = b; agudo.type = "highpass"; agudo.frequency.value = 480; grave.type = "lowpass"; grave.frequency.value = 2700; medio.type = "peaking"; medio.frequency.value = 1500; medio.gain.value = 7; roce.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * 2.6) / Math.tanh(2.6));
  const paso = Math.max(.24, Math.min(.42, larga * .62)); dl.delayTime.value = paso; vuelta.gain.value = .52; fuerza.gain.value = .5;
  env.gain.setValueAtTime(0, en); env.gain.linearRampToValueAtTime(1, en + .03); env.gain.setValueAtTime(1, en + larga); env.gain.linearRampToValueAtTime(0, en + larga + .08); for (let i = 0; i < 9; i++) lado.pan.setValueAtTime(i % 2 ? .55 : -.55, en + paso * (i + 1));
  s.connect(env).connect(agudo).connect(grave).connect(medio).connect(roce).connect(dl); dl.connect(vuelta).connect(dl); dl.connect(fuerza).connect(lado).connect(sal); s.start(en, de, larga + .1);
}
// La música respira: suena más fuerte cuando nadie habla y baja sola antes de que entre la voz
const FUERTE = 1.32, BAJA = .29;

// Por dónde pasa la pista para durar lo que el video: [[de, a], …], siempre desde su arranque y acabando en su final verdadero. Los brincos salen de la tabla (musica.json): son los lugares donde no se nota.
export function camino(t, dura) {
  const L = t.t.filter((r) => r[0] <= dura - .02 && r[0] > dura - .8), simple = (r) => (r[1] === r[2] ? [[0, t.u]] : [[0, r[1]], [r[2], t.u]]), uno = (L.length ? L : t.t).slice().sort((a, b) => (L.length ? b[3] - a[3] : Math.abs(a[0] - dura) - Math.abs(b[0] - dura)))[0];
  if (L.length && uno[3] >= .6) return simple(uno);
  // más largo que la tabla, o el brinco se notaría: junta varias vueltas, sin entrar nunca al desvanecido del final
  const V = t.t.filter((r) => r[1] > r[2] + 3 && r[1] <= t.u * .83).sort((a, b) => b[3] - a[3]), falta = dura - t.u; let mejor = null;
  const prueba = (J) => { const x = falta - J.reduce((s, j) => s + j[1] - j[2], 0); if (x < .02 || x > .7) return; let pos = 0; for (const j of J) { if (j[1] <= pos + 2.5) return; pos = j[2]; } const n = Math.min(...J.map((j) => j[3])) - J.length * .02; if (!mejor || n > mejor.n) mejor = { n, J }; };
  if (falta > 0) for (let k = 2; k <= 14; k++) for (const base of k > 2 ? V.slice(0, 10) : [null]) { const B = base ? Array(k - 2).fill(base) : []; if (base && falta - (k - 2) * (base[1] - base[2]) < 0) continue; for (const a of V) for (const b of V) prueba([...B, a, b]); }
  if (L.length && (!mejor || uno[3] >= mejor.n)) return simple(uno); if (!mejor) return simple(uno);
  const S = []; let de = 0; for (const j of mejor.J) { S.push([de, j[1]]); de = j[2]; } S.push([de, t.u]); return S;
}
// dura: segundos del video. lineas: [{ desde, v, firma }] con v de voz() y firma: true donde el nombre de la liga lleva eco. son: [[efecto, t, fuerza, lado]] del estudio. pista: "1".."6" o "n". Devuelve el AudioBuffer listo.
export async function mezcla({ dura, lineas = [], son = [], pista = null }) {
  const N = Math.ceil(SR * dura), ctx = new OfflineAudioContext(2, N, SR), sal = ctx.createGain(); sal.connect(ctx.destination);
  const tipos = [...new Set(son.map((s) => s[0]))]; await Promise.all(tipos.map(async (k) => { golpes[k] ||= await abre(`data/estudio/efectos/${k}.wav`).catch(() => null); }));
  const T = pista ? await leeTabla().catch(() => null) : null, mu = T && T[pista] ? await abre(pista === "n" ? "data/musica/noticiero.m4a" : `data/musica/comercial-${pista}.m4a`).catch(() => null) : null;
  // cuándo hay alguien hablando
  const habla = []; for (const l of lineas) if (l.v) { const B = await Promise.all(l.v.archivos.map((f) => abre(f).catch(() => null))); let t = l.desde; B.forEach((b, i) => { if (b) { const s = ctx.createBufferSource(); s.buffer = b; s.connect(sal); s.start(Math.max(0, t)); if (l.firma && l.v.eco) firma(ctx, sal, b, Math.max(0, t) + l.v.eco[0], l.v.eco); } t += l.v.durs[i] + HUECO; }); habla.push([l.desde, l.desde + l.v.dur]); }
  const baja = (p, alto, bajo) => { p.setValueAtTime(alto, 0); const J = []; for (const [a, b] of habla.sort((x, y) => x[0] - y[0])) { const u = J[J.length - 1]; if (u && a - u[1] < .5) u[1] = Math.max(b, u[1]); else J.push([a, b]); } let ant = 0; for (const [a, b] of J) { const x = Math.max(ant, a - .28), y = Math.max(x + .01, a - .02), z = Math.min(dura - .02, b + .06), w = Math.min(dura - .01, b + .4); p.setValueAtTime(alto, x); p.linearRampToValueAtTime(bajo, y); if (z > y) { p.setValueAtTime(bajo, z); if (w > z) p.linearRampToValueAtTime(alto, w); } ant = w; } };
  if (mu) {
    const t = T[pista], g = ctx.createGain(), cf = .02, base = t.g; baja(g.gain, base * (pista === "n" ? 1.12 : FUERTE), base * BAJA); const fin = ctx.createGain(); fin.gain.setValueAtTime(1, Math.max(0, dura - .22)); fin.gain.linearRampToValueAtTime(0, dura - .005); g.connect(fin).connect(sal);
    const tramo = (de, a, en, ult) => { const s = ctx.createBufferSource(), q = ctx.createGain(); s.buffer = mu; if (en > 0) { q.gain.setValueAtTime(0, en); q.gain.linearRampToValueAtTime(1, en + cf); } if (!ult) { q.gain.setValueAtTime(1, en + (a - de)); q.gain.linearRampToValueAtTime(0, en + (a - de) + cf); } s.connect(q).connect(g); s.start(en, de, a - de + (ult ? 0 : cf)); };
    let en = 0; camino(t, dura).forEach(([de, a], i, C) => { tramo(de, a, en, i === C.length - 1); en += a - de; });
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
