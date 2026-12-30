// La música del video y la mezcla con la voz. La música la toca el propio navegador con osciladores y ruido:
// no es una grabación de nadie, así que no tiene derechos de autor que pagar ni pedir. Ritmo de transmisión deportiva.
// Cuando habla la voz, la música baja sola.
const BPM = 120, PULSO = 60 / BPM, COMPAS = PULSO * 4;
// La menor – Fa – Do – Sol: raíz del bajo y acorde de cada compás.
const ACORDES = [[57, [57, 60, 64]], [53, [53, 57, 60]], [48, [55, 60, 64]], [55, [55, 59, 62]]];
const hz = (n) => 440 * Math.pow(2, (n - 69) / 12);

function ruido(ctx, seg = 1) { const b = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * seg), ctx.sampleRate), d = b.getChannelData(0); let s = 7; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = (s / 2147483647) * 2 - 1; } return b; }

// Arma toda la mezcla en un contexto sin bocinas (OfflineAudioContext) y devuelve el audio listo para el video.
// voces: [{ buffer, desde }] · cortes: segundos donde cambia la escena (golpe de transición) · volumen: 0 a 1 de la música
// fondo (opcional): una pista de verdad (la del noticiero de Metra) en lugar de la música hecha con osciladores.
export async function mezclar({ dura, voces = [], cortes = [], volumen = .7, voz = 1, sr = 48000, fondo = null }) {
  if (fondo) return conPista({ dura, voces, volumen, voz, sr, fondo });
  const ctx = new OfflineAudioContext(2, Math.ceil(sr * (dura + .2)), sr), N = ruido(ctx, 2);
  const master = ctx.createDynamicsCompressor(); master.threshold.value = -14; master.ratio.value = 3.5; master.attack.value = .004; master.release.value = .2; master.connect(ctx.destination);
  const mus = ctx.createGain(), base = .5 * volumen; mus.connect(master);
  // la música baja mientras habla la voz
  mus.gain.setValueAtTime(base, 0);
  voces.forEach((v) => { const a = Math.max(0, v.desde - .18), b = v.desde + v.buffer.duration; mus.gain.setTargetAtTime(base * .28, a, .07); mus.gain.setTargetAtTime(base, b + .05, .25); });
  mus.gain.setTargetAtTime(0, Math.max(0, dura - 1.4), .35);

  const golpe = (t, f0, f1, d, g) => { const o = ctx.createOscillator(), e = ctx.createGain(); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d * .9); e.gain.setValueAtTime(g, t); e.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(e).connect(mus); o.start(t); o.stop(t + d + .02); };
  const chas = (t, frec, q, d, g, tipo = "bandpass") => { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), e = ctx.createGain(); s.buffer = N; f.type = tipo; f.frequency.value = frec; f.Q.value = q; e.gain.setValueAtTime(g, t); e.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(f).connect(e).connect(mus); s.start(t, Math.random() * 1.2); s.stop(t + d + .02); };
  const nota = (t, n, d, g, tipo = "sawtooth", corte = 900) => { const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.setValueAtTime(corte * 2.2, t); f.frequency.exponentialRampToValueAtTime(corte, t + d * .6); f.Q.value = 2;
    const e = ctx.createGain(); e.gain.setValueAtTime(.0001, t); e.gain.exponentialRampToValueAtTime(g, t + .012); e.gain.exponentialRampToValueAtTime(.0005, t + d); f.connect(e).connect(mus);
    [-6, 6].forEach((det) => { const o = ctx.createOscillator(); o.type = tipo; o.frequency.value = hz(n); o.detune.value = det; o.connect(f); o.start(t); o.stop(t + d + .03); }); };

  // entrada: un barrido que sube hasta el primer golpe
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), e = ctx.createGain(); s.buffer = N; s.loop = true; f.type = "bandpass"; f.Q.value = 4; f.frequency.setValueAtTime(300, 0); f.frequency.exponentialRampToValueAtTime(6000, 1.1); e.gain.setValueAtTime(.001, 0); e.gain.exponentialRampToValueAtTime(.32, 1.05); e.gain.exponentialRampToValueAtTime(.001, 1.25); s.connect(f).connect(e).connect(mus); s.start(0); s.stop(1.3);
  const T0 = 1.2; golpe(T0, 120, 34, 1.1, 1.1); chas(T0, 5000, .6, 1.2, .5, "highpass");
  for (let t = T0, b = 0; t < dura - .8; t += PULSO / 2, b++) {
    const enC = b % 8, c = ACORDES[Math.floor(b / 8) % 4], fuerte = enC % 2 === 0;
    if (fuerte) golpe(t, 150, 46, .32, .95);                                  // bombo en cada tiempo
    if (enC === 2 || enC === 6) chas(t, 1900, .9, .2, .55);                  // palmada en 2 y 4
    chas(t + (fuerte ? 0 : .012), 9000, .7, fuerte ? .05 : .035, fuerte ? .12 : .18, "highpass"); // platillo cerrado en octavos
    nota(t, c[0] - 12 + (enC === 7 ? 7 : 0), PULSO * .46, .2, "sawtooth", 420); // bajo que empuja
    if (enC === 1 || enC === 4 || enC === 7) c[1].forEach((n) => nota(t, n + 12, PULSO * .38, .045, "square", 2200)); // acordes cortados, a contratiempo
  }
  cortes.forEach((t) => { if (t > T0 + .5 && t < dura - .3) { golpe(t, 90, 30, .9, .9); chas(t, 3200, .5, .8, .32, "highpass"); } });

  const vg = ctx.createGain(); vg.gain.value = voz * 1.15; vg.connect(master);
  voces.forEach((v) => { const b = ctx.createBufferSource(); b.buffer = v.buffer; b.connect(vg); b.start(v.desde); });
  return ctx.startRendering();
}

// La mezcla con una pista grabada: va pareja, baja bajo la voz, vuelve a empezar si es más corta y se apaga al final.
async function conPista({ dura, voces, volumen, voz, sr, fondo }) {
  const ctx = new OfflineAudioContext(2, Math.ceil(sr * (dura + .1)), sr);
  const master = ctx.createDynamicsCompressor(); master.threshold.value = -10; master.ratio.value = 3; master.attack.value = .005; master.release.value = .18; master.connect(ctx.destination);
  const mus = ctx.createGain(), base = volumen * 1.1; mus.connect(master); mus.gain.setValueAtTime(base, 0);
  voces.forEach((v) => { mus.gain.setTargetAtTime(base * .3, Math.max(0, v.desde - .15), .06); mus.gain.setTargetAtTime(base, v.desde + v.buffer.duration + .05, .2); });
  mus.gain.setTargetAtTime(0, Math.max(0, dura - 1.2), .3);
  for (let t = 0; t < dura; t += fondo.duration) { const s = ctx.createBufferSource(); s.buffer = fondo; s.connect(mus); s.start(t); }
  const vg = ctx.createGain(); vg.gain.value = voz * 1.25; vg.connect(master);
  voces.forEach((v) => { const b = ctx.createBufferSource(); b.buffer = v.buffer; b.connect(vg); b.start(v.desde); });
  return ctx.startRendering();
}
// La pista del noticiero (resultados de la jornada), cuando Metra la mande: data/musica/noticiero.m4a. Si no está, null (sigue la de osciladores).
export async function noticiero() {
  try {
    const u = new URL("../../data/musica/noticiero.m4a", import.meta.url).href, c = await caches.open("musica-comercial-v1").catch(() => null);
    let r = c ? await c.match(u) : null; if (!r) { r = await fetch(u); if (!r.ok) return null; if (c) await c.put(u, r.clone()).catch(() => 0); }
    return await new OfflineAudioContext(2, 1, 48000).decodeAudioData(await r.arrayBuffer());
  } catch (e) { return null; }
}
