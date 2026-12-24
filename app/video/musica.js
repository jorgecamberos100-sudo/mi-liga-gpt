// Música y efectos generados con WebAudio, composición propia de este módulo:
// sin archivos, sin derechos de terceros. Patrón original (bajo + arpegio +
// percusión suave) sobre una progresión sencilla; ducking bajo la voz.

// Notas (Hz) de la progresión: La menor – Fa – Do – Sol, arpegio ascendente.
const ACORDES = [[110, 220, 261.63, 329.63], [87.31, 174.61, 220, 261.63],
                 [130.81, 261.63, 329.63, 392], [98, 196, 246.94, 293.66]];
const PASO = 60 / 112 / 2; // corcheas a 112 bpm

function ruido(ctx, segundos = 1) {
  const b = ctx.createBuffer(1, ctx.sampleRate * segundos, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}
function tono(ctx, dest, { f, t, dur, tipo = "sine", vol = .2, barrido = 0 }) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = tipo; o.frequency.setValueAtTime(f, t);
  if (barrido) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + barrido), t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .012);
  g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g).connect(dest); o.start(t); o.stop(t + dur + .05);
}
function golpeRuido(ctx, dest, buffer, { t, dur, vol, filtro, tipoFiltro = "highpass" }) {
  const s = ctx.createBufferSource(); s.buffer = buffer;
  const f = ctx.createBiquadFilter(); f.type = tipoFiltro; f.frequency.value = filtro;
  const g = ctx.createGain(); g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  s.connect(f).connect(g).connect(dest); s.start(t); s.stop(t + dur + .05);
}

// Programa la pista completa en cualquier BaseAudioContext (offline o en vivo).
// vozIntervalos: [{inicio,fin}] para bajar la música (ducking) mientras se habla.
// cortes: segundos donde cambia la escena (efecto whoosh + golpe).
export function programarMusica(ctx, dest, { duracion, volumen = .5, vozIntervalos = [], cortes = [] }) {
  const master = ctx.createGain(); master.gain.value = Math.max(0, Math.min(1, volumen)) * .9;
  master.connect(dest);
  const duck = ctx.createGain(); duck.gain.value = 1; duck.connect(master);
  for (const v of vozIntervalos) { // baja a ~22% bajo la voz, con rampas suaves
    duck.gain.setValueAtTime(1, Math.max(0, v.inicio - .25));
    duck.gain.linearRampToValueAtTime(.22, v.inicio + .05);
    duck.gain.setValueAtTime(.22, Math.max(v.inicio + .05, v.fin - .1));
    duck.gain.linearRampToValueAtTime(1, v.fin + .35);
  }
  const nb = ruido(ctx);
  for (let paso = 0, t = 0; t < duracion; paso++, t = paso * PASO) {
    const acorde = ACORDES[Math.floor(paso / 8) % ACORDES.length], enCompas = paso % 8;
    const fundido = Math.min(1, t / 1.2, Math.max(0, (duracion - t) / 1.5)); // entra/sale suave
    if (enCompas === 0 || enCompas === 4)
      tono(ctx, duck, { f: acorde[0], t, dur: PASO * 3.4, tipo: "triangle", vol: .34 * fundido });
    tono(ctx, duck, { f: acorde[1 + (paso % 3)] * 2, t, dur: PASO * 1.7, tipo: "sine", vol: .10 * fundido });
    if (enCompas % 2 === 0) golpeRuido(ctx, duck, nb, { t, dur: .05, vol: .05 * fundido, filtro: 6000 });
    if (enCompas === 4) golpeRuido(ctx, duck, nb, { t, dur: .16, vol: .10 * fundido, filtro: 1400, tipoFiltro: "bandpass" });
  }
  for (const t of cortes) { if (t <= 0 || t >= duracion) continue;
    golpeRuido(ctx, master, nb, { t: Math.max(0, t - .18), dur: .3, vol: .12, filtro: 900, tipoFiltro: "bandpass" });
    tono(ctx, master, { f: 72, t, dur: .28, tipo: "sine", vol: .30, barrido: -38 }); // golpe de escena
  }
  // cierre: acorde final
  ACORDES[0].forEach((f) => tono(ctx, master, { f: f * 2, t: Math.max(0, duracion - 1.1), dur: 1.1, tipo: "triangle", vol: .08 }));
  return master;
}

// Mezcla final offline: música (con ducking) + voz por escena. Devuelve AudioBuffer.
export async function mezclarAudio({ duracion, volumenMusica = .5, voces = [], cortes = [], sampleRate = 48000 }) {
  const ctx = new OfflineAudioContext(2, Math.ceil(duracion * sampleRate), sampleRate);
  const intervalos = voces.map((v) => ({ inicio: v.inicio, fin: v.inicio + v.buffer.duration }));
  programarMusica(ctx, ctx.destination, { duracion, volumen: volumenMusica, vozIntervalos: intervalos, cortes });
  for (const v of voces) {
    const s = ctx.createBufferSource(); s.buffer = v.buffer;
    const g = ctx.createGain(); g.gain.value = 1;
    s.connect(g).connect(ctx.destination); s.start(v.inicio + .25);
  }
  return ctx.startRendering();
}
