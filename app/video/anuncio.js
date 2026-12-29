// Arma un comercial de la liga: plantilla (app/video/comercial.js) + voz grabada (Rodrigo, Mauricio o Emiliano, app/video/locutores.js)
// + una de las instrumentales de Metra (data/musica, ya cortadas y ecualizadas) que baja sola cuando habla la voz.
// Esas instrumentales son solo para comerciales de partidos que vienen o eventos; el de resultados usa la pista del noticiero.
// Todo en el aparato, como el video de la jornada. Si la voz no tiene grabada alguna frase, esa frase sale solo con su letrero.
import { disponibles } from "./comercial.js";

export const PISTAS = [1, 2, 3, 4, 5, 6].map((n) => ({ id: n, archivo: `comercial-${n}.m4a` }));
const U = (f) => new URL(f, import.meta.url).href;
const MIN = { golpe: 2.2, dato: 2.8, goleador: 3, marcador: 3, fecha: 2.8, duelo: 3.2, cierre: 3.6 };

async function pista(n, ac) {
  const u = U(`../../data/musica/comercial-${n}.m4a`), c = await caches.open("musica-comercial-v1").catch(() => null);
  let r = c ? await c.match(u) : null; if (!r) { r = await fetch(u); if (r.ok && c) await c.put(u, r.clone()).catch(() => 0); }
  if (!r.ok) throw new Error("no llegó la música");
  return ac.decodeAudioData(await r.arrayBuffer());
}

// La mezcla: la música va pareja, baja bajo la voz y se apaga al final. Si la pista es más corta que el comercial, vuelve a empezar.
async function mezcla({ dura, voces, musica, cortes = [], sr = 48000 }) {
  const ctx = new OfflineAudioContext(2, Math.ceil(sr * (dura + .1)), sr);
  const master = ctx.createDynamicsCompressor(); master.threshold.value = -10; master.ratio.value = 3; master.attack.value = .005; master.release.value = .18; master.connect(ctx.destination);
  const mus = ctx.createGain(), base = .8; mus.connect(master); mus.gain.setValueAtTime(base, 0);
  voces.forEach((v) => { mus.gain.setTargetAtTime(base * .3, Math.max(0, v.desde - .15), .06); mus.gain.setTargetAtTime(base, v.desde + v.buffer.duration + .05, .2); });
  mus.gain.setTargetAtTime(0, Math.max(0, dura - 1.2), .3);
  // si la pista es más corta, la siguiente vuelta entra encimada 1.5 s con un fundido, para que no se note el corte
  const X = Math.min(1.5, musica.duration / 4), paso = musica.duration - X;
  for (let t = 0, n = 0; t < dura; t += paso, n++) {
    const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = musica; s.connect(g).connect(mus);
    if (n) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + X); }
    if (t + musica.duration < dura) { g.gain.setValueAtTime(1, t + paso); g.gain.linearRampToValueAtTime(0, t + musica.duration); }
    s.start(t);
  }
  // efectos propios, hechos aquí con ruido y tonos (nada grabado de otros): un barrido que sube al empezar,
  // un «whoosh» que entra a cada corte y un golpe grave cuando cae la escena nueva
  const fx = ctx.createGain(); fx.gain.value = .55; fx.connect(master);
  const ruidoB = ctx.createBuffer(1, sr * 2, sr), d = ruidoB.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const barrido = (t, largo, f0, f1, vol) => { if (t < 0) return; const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = ruidoB; f.type = "bandpass"; f.Q.value = 1.4;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + largo); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + largo * .8); g.gain.linearRampToValueAtTime(0, t + largo);
    s.connect(f).connect(g).connect(fx); s.start(t, Math.random()); s.stop(t + largo + .05); };
  const golpe = (t, vol) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(38, t + .35); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + .45); o.connect(g).connect(fx); o.start(t); o.stop(t + .5); };
  barrido(0, .55, 300, 5000, .5); golpe(.5, .9);
  cortes.forEach((t) => { if (t > .6 && t < dura - .2) { barrido(t - .32, .36, 900, 7000, .55); golpe(t, .75); } });
  const vg = ctx.createGain(); vg.gain.value = 1.25; vg.connect(master);
  voces.forEach((v) => { const b = ctx.createBufferSource(); b.buffer = v.buffer; b.connect(vg); b.start(v.desde); });
  return ctx.startRendering();
}

// plantilla: id de comercial.js · locutor: id o «turno» · pista: 1 a 6 o «sola» (la que mejor dure)
export async function hacer({ L, Ts, plantilla, locutor = "turno", pista: np = "sola", ahora = Date.now(), ancho = 1080, alto = 1920, avance = () => {}, senal }) {
  const P = disponibles(L, Ts, ahora).find((x) => x.id === plantilla); if (!P) throw new Error("A la liga le faltan datos para ese comercial.");
  const LOC = await import("./locutores.js"), textos = P.escenas.map((e) => e.texto);
  const id = locutor === "turno" ? (await LOC.paraGuion(textos)) || LOC.siguiente() : locutor;
  avance("Poniendo la voz", .05);
  const bs = await LOC.audios(id, textos), sinVoz = bs.filter((b) => !b).length;
  let t = 0; const E = P.escenas.map((e, i) => { const b = bs[i], pre = i === 0 ? .5 : .25, dura = Math.max(MIN[e.tipo] || 3, b ? b.duration + pre + .35 : (MIN[e.tipo] || 3) + e.texto.length / 40), x = { ...e, desde: t, dura, voz: b ? { desde: pre, dura: b.duration } : null, buf: b }; t += dura; return x; });
  const dura = t;
  const voces = E.filter((e) => e.buf).map((e) => ({ buffer: e.buf, desde: e.desde + e.voz.desde }));
  let audio, n = 0;
  avance("Mezclando la música", .12);
  if (P.musica === "noticiero") { // resultados: la pista del noticiero; mientras no llegue, la música del video de la jornada
    const M = await import("./musica.js"), fondo = await M.noticiero(); n = fondo ? "noticiero" : "jornada";
    audio = await M.mezclar({ dura, voces, cortes: E.slice(1).map((e) => e.desde), volumen: .8, fondo });
  } else {
    const ac = new OfflineAudioContext(2, 1, 48000), pistas = [];
    for (const p of PISTAS) pistas.push(await pista(p.id, ac).catch(() => null));
    n = np === "sola" ? (pistas.map((b, i) => [b, i]).filter(([b]) => b).sort((a, b) => Math.abs(a[0].duration - dura - 1) - Math.abs(b[0].duration - dura - 1))[0] || [null, 0])[1] + 1 : +np;
    const musica = pistas[n - 1]; if (!musica) throw new Error("no llegó la música");
    audio = await mezcla({ dura, voces, musica, cortes: E.slice(1).map((e) => e.desde) });
  }
  const { preparar } = await import("./escenas-comercial.js"), dib = await preparar(L, Ts, E, { ancho, alto });
  const cod = await import("./codificar.js");
  const r = await cod.crear({ lienzo: dib.lienzo, dibujar: dib.dibujar, dura, audio, senal, avance: (p) => avance(`Armando el comercial: ${Math.round(p * 100)}%`, .15 + p * .85) });
  if (!sinVoz) LOC.usada(id);
  return { ...r, dura, plantilla: P.nombre, locutor: LOC.nombre(id), pista: n, sinVoz, texto: P.escenas.map((e) => e.texto).join(" ") };
}
