// Oír y hablar sin internet ni cobro: programas de sherpa-onnx (Apache-2.0) en el mismo servidor.
//   hablar: voz Piper es_MX (la misma que escoja Metra para el botón Llamar)
//   oir:    Whisper small (MIT), en español
// Es una pieza intercambiable: cualquier otra con las mismas dos funciones sirve.
import { execFile } from "node:child_process";
import { writeFile, readFile, rm, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { aWav, deWav } from "./audio.js";
const correr = (bin, args, env) => new Promise((ok, mal) => execFile(bin, args, { env: { ...process.env, ...env }, timeout: 30000, maxBuffer: 8e6 }, (e, so, se) => (e ? mal(e) : ok(so + se))));

export function crearVoz({ bin, lib = "", hablaModelo, hablaTokens, hablaDatos, oirEncoder, oirDecoder, oirTokens, hilos = 2, velocidad = 1 }) {
  const env = lib ? { LD_LIBRARY_PATH: lib } : {};
  return {
    async hablar(texto) {
      const d = await mkdtemp(join(tmpdir(), "voz-")), f = join(d, "r.wav");
      try {
        await correr(join(bin, "sherpa-onnx-offline-tts"), [`--vits-model=${hablaModelo}`, `--vits-tokens=${hablaTokens}`, `--vits-data-dir=${hablaDatos}`, `--vits-length-scale=${1 / velocidad}`, `--num-threads=${hilos}`, `--output-filename=${f}`, String(texto).slice(0, 600)], env);
        return deWav(await readFile(f));
      } finally { await rm(d, { recursive: true, force: true }); }
    },
    async oir(pcm16k) {
      const d = await mkdtemp(join(tmpdir(), "oir-")), f = join(d, "q.wav");
      try {
        await writeFile(f, aWav(pcm16k, 16000));
        const s = await correr(join(bin, "sherpa-onnx-offline"), [`--whisper-encoder=${oirEncoder}`, `--whisper-decoder=${oirDecoder}`, `--tokens=${oirTokens}`, "--whisper-language=es", `--num-threads=${hilos}`, f], env);
        const m = s.match(/"text":\s*"([^"]*)"/); return m ? m[1].trim() : "";
      } finally { await rm(d, { recursive: true, force: true }); }
    },
  };
}
