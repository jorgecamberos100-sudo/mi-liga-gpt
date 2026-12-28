// Prueba opcional con los programas de verdad (sherpa-onnx): pregunta hablada -> oído -> texto -> motor -> voz.
// Uso: node pruebas/voz-real.mjs <carpeta-con-sherpa-y-modelos>
import { crearVoz } from "../lib/voz.js";
import { crearOido, remuestrear } from "../lib/audio.js";
import { crearConversacion } from "../lib/guion.js";
import { crearDatos } from "../lib/datos.js";
import { fileURLToPath } from "node:url";
const D = process.argv[2], S = `${D}/sherpa-onnx-v1.12.20-linux-x64-shared/sherpa-onnx-v1.12.20-linux-x64-shared`, P = `${D}/vits-piper-es_MX-claude-high/vits-piper-es_MX-claude-high`, W = `${D}/wh/sherpa-onnx-whisper-small`;
const voz = crearVoz({ bin: S + "/bin", lib: S + "/lib", hablaModelo: P + "/es_MX-claude-high.onnx", hablaTokens: P + "/tokens.txt", hablaDatos: P + "/espeak-ng-data", oirEncoder: W + "/small-encoder.int8.onnx", oirDecoder: W + "/small-decoder.int8.onnx", oirTokens: W + "/small-tokens.txt" });
const c = crearConversacion({ motor: crearDatos(fileURLToPath(new URL("../../../ligas/liga-reforma-tijuana/liga.json", import.meta.url))), nombreLiga: "Liga Reforma Tijuana" });
for (const q of ["¿Quién va primero en primera fuerza?", "¿Quién es el goleador?", "Eso es todo, adiós"]) {
  let t = Date.now(); const { tasa, pcm } = await voz.hablar(q); // la "persona" que llama
  const a48 = remuestrear(pcm, tasa, 48000), con = new Int16Array(a48.length + 48000); con.set(a48); // + 1 s de silencio
  const trozos = crearOido().meter(remuestrear(con, 48000, 16000));
  t = Date.now(); const oido = await voz.oir(trozos[0]); const tOir = Date.now() - t;
  t = Date.now(); const r = await c.responder(oido); const tMotor = Date.now() - t;
  t = Date.now(); const s = await voz.hablar(r.voz); const tVoz = Date.now() - t;
  console.log(JSON.stringify({ pregunta: q, trozos: trozos.length, oyo: oido, contesta: r.voz.slice(0, 90), colgar: r.colgar, ms: { oir: tOir, motor: tMotor, voz: tVoz }, segundos: +(s.pcm.length / s.tasa).toFixed(1) }));
}
