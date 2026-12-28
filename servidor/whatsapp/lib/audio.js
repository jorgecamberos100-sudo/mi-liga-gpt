// Audio de la llamada: WhatsApp manda voz a 48 kHz; el reconocedor quiere 16 kHz y la voz Piper sale a 22.05 kHz.
// Todo en PCM de 16 bits. Sin dependencias, para probarlo con node.
export function remuestrear(x, de, a) { // Int16Array -> Int16Array, interpolación lineal
  if (de === a) return Int16Array.from(x);
  const n = Math.floor(x.length * a / de), y = new Int16Array(n), k = de / a;
  for (let i = 0; i < n; i++) { const p = i * k, j = Math.floor(p), f = p - j; y[i] = Math.round(x[j] * (1 - f) + (x[Math.min(j + 1, x.length - 1)] || 0) * f); }
  return y;
}
export function aMono(estereo) { const y = new Int16Array(estereo.length >> 1); for (let i = 0; i < y.length; i++) y[i] = (estereo[2 * i] + estereo[2 * i + 1]) >> 1; return y; }
export const energia = (x) => { let s = 0; for (const v of x) s += v * v; return Math.sqrt(s / Math.max(1, x.length)); };

// Detecta cuándo la persona habló y ya se calló: cuadros de 20 ms. Devuelve el trozo hablado o null.
export function crearOido({ tasa = 16000, umbral = 600, silencioMs = 700, minimoMs = 300, maximoMs = 15000 } = {}) {
  const cuadro = tasa / 50; let buf = [], hablando = false, callado = 0, largo = 0;
  return {
    meter(x) { // Int16Array mono a `tasa`
      const listos = [];
      for (let i = 0; i + cuadro <= x.length; i += cuadro) {
        const c = x.subarray(i, i + cuadro), voz = energia(c) > umbral;
        if (voz) { hablando = true; callado = 0; }
        if (hablando) { buf.push(Int16Array.from(c)); largo += 20; if (!voz) callado += 20; }
        if (hablando && (callado >= silencioMs || largo >= maximoMs)) {
          if (largo - callado >= minimoMs) { const t = new Int16Array(buf.reduce((a, b) => a + b.length, 0)); let o = 0; for (const b of buf) { t.set(b, o); o += b.length; } listos.push(t); }
          buf = []; hablando = false; callado = 0; largo = 0;
        }
      }
      return listos;
    },
    hablando: () => hablando,
  };
}
export function aWav(x, tasa) {
  const b = Buffer.alloc(44 + x.length * 2);
  b.write("RIFF", 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(tasa, 24); b.writeUInt32LE(tasa * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(x.length * 2, 40);
  Buffer.from(x.buffer, x.byteOffset, x.length * 2).copy(b, 44); return b;
}
export function deWav(b) { // solo PCM 16 bits mono, como sale de sherpa-onnx
  let p = 12, tasa = 16000;
  while (p < b.length - 8) { const id = b.toString("ascii", p, p + 4), n = b.readUInt32LE(p + 4);
    if (id === "fmt ") tasa = b.readUInt32LE(p + 12);
    if (id === "data") { const d = b.subarray(p + 8, p + 8 + n); return { tasa, pcm: new Int16Array(d.buffer.slice(d.byteOffset, d.byteOffset + d.length)) }; }
    p += 8 + n + (n & 1); }
  throw new Error("WAV sin datos");
}
// Trozos de 20 ms a 48 kHz para mandarlos por la llamada (Opus usa 960 muestras por cuadro).
export function cuadros48(x, tasa) { const y = remuestrear(x, tasa, 48000), out = []; for (let i = 0; i < y.length; i += 960) { const c = new Int16Array(960); c.set(y.subarray(i, i + 960)); out.push(c); } return out; }
