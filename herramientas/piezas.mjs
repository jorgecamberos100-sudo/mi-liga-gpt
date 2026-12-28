// Guarda junto con la página las herramientas libres que antes se bajaban de otros sitios (leer la hoja, quitar el fondo, leer códigos, armar el video, la voz y el oído).
// Así, para dejar un aparato listo sin internet solo hace falta esta página: no depende de que otros sitios estén abiertos o de que la red los deje pasar.
// El código de la app no cambia: sigue pidiendo las direcciones de siempre y sw.js contesta con esta copia (lista COPIA). Si la copia fallara, se usa el sitio original.
// Lo corre herramientas/armar.mjs. Versiones fijas: las de npm las comprueba npm; los modelos, con su huella.
// Los archivos grandes van en partes de 4 MB (publicar/local/p/): Cloudflare no acepta archivos de más de 25 MB.
import { build } from "esbuild";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const PARTE = 4 * 1024 * 1024, JD = "https://cdn.jsdelivr.net/npm/", JS = "text/javascript; charset=utf-8", BIN = "application/octet-stream", WASM = "application/wasm", JSON_ = "application/json";
const NPM = { "tesseract.js": "5.1.1", "tesseract.js-core": "5.1.1", "@tesseract.js-data/spa": "1.0.0", "@mediapipe/tasks-vision": "0.10.14", "jsqr": "1.4.0", "mediabunny": "1.66.8", "@mediabunny/aac-encoder": "1.66.8", "@mintplex-labs/piper-tts-web": "1.0.5", "onnxruntime-web": "1.18.0", "@diffusionstudio/piper-wasm": "1.0.0", "@xenova/transformers": "2.17.2" };
const MB = `https://esm.sh/mediabunny@${NPM.mediabunny}`;
// Tal cual vienen: [dirección que pide la app, archivo dentro del paquete, tipo]
const TAL = [
  [`${JD}tesseract.js@5.1.1/dist/tesseract.esm.min.js`, "tesseract.js/dist/tesseract.esm.min.js", JS], [`${JD}tesseract.js@5.1.1/dist/worker.min.js`, "tesseract.js/dist/worker.min.js", JS],
  [`${JD}tesseract.js-core@5.1.1/tesseract-core-simd-lstm.wasm.js`, "tesseract.js-core/tesseract-core-simd-lstm.wasm.js", JS], [`${JD}tesseract.js-core@5.1.1/tesseract-core-lstm.wasm.js`, "tesseract.js-core/tesseract-core-lstm.wasm.js", JS],
  [`${JD}@tesseract.js-data/spa/4.0.0_best_int/spa.traineddata.gz`, "@tesseract.js-data/spa/4.0.0_best_int/spa.traineddata.gz", BIN],
  [`${JD}@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs`, "@mediapipe/tasks-vision/vision_bundle.mjs", JS], [`${JD}@mediapipe/tasks-vision@0.10.14/wasm/vision_wasm_internal.js`, "@mediapipe/tasks-vision/wasm/vision_wasm_internal.js", JS], [`${JD}@mediapipe/tasks-vision@0.10.14/wasm/vision_wasm_internal.wasm`, "@mediapipe/tasks-vision/wasm/vision_wasm_internal.wasm", WASM],
  [`https://cdnjs.cloudflare.com/ajax/libs/onnxruntime-web/1.18.0/ort-wasm-simd.wasm`, "onnxruntime-web/dist/ort-wasm-simd.wasm", WASM],
  [`${JD}@diffusionstudio/piper-wasm@1.0.0/build/piper_phonemize.wasm`, "@diffusionstudio/piper-wasm/build/piper_phonemize.wasm", WASM], [`${JD}@diffusionstudio/piper-wasm@1.0.0/build/piper_phonemize.data`, "@diffusionstudio/piper-wasm/build/piper_phonemize.data", BIN],
  [`${JD}@xenova/transformers@2.17.2/dist/transformers.min.js`, "@xenova/transformers/dist/transformers.min.js", JS], [`${JD}@xenova/transformers@2.17.2/dist/ort-wasm-simd.wasm`, "@xenova/transformers/dist/ort-wasm-simd.wasm", WASM],
];
// Las que venían de un sitio que las prepara para el navegador: se preparan aquí, en una sola pieza cada una.
const JUNTAS = [
  [`${JD}jsqr@1.4.0/+esm`, 'import q from "jsqr"; export default (q && q.default) || q;'],
  [MB, 'export * from "mediabunny";'],
  [`https://esm.sh/@mediabunny/aac-encoder@1.66.8?deps=mediabunny@1.66.8`, 'export * from "@mediabunny/aac-encoder";', true], // usa la misma copia de Mediabunny
  [`https://esm.sh/@mintplex-labs/piper-tts-web@1.0.5?deps=onnxruntime-web@1.18.0`, 'export * from "@mintplex-labs/piper-tts-web";'],
];
const HF = "https://huggingface.co/", V = "es/es_MX/ald/medium/es_MX-ald-medium.onnx", W = (m, sha, enc, dec) => [...["config.json", "tokenizer.json", "tokenizer_config.json", "preprocessor_config.json", "generation_config.json"].map((f) => [`${HF}Xenova/${m}/resolve/main/${f}`, `${HF}Xenova/${m}/resolve/${sha}/${f}`, null, JSON_]), [`${HF}Xenova/${m}/resolve/main/onnx/encoder_model_quantized.onnx`, `${HF}Xenova/${m}/resolve/${sha}/onnx/encoder_model_quantized.onnx`, enc, BIN], [`${HF}Xenova/${m}/resolve/main/onnx/decoder_model_merged_quantized.onnx`, `${HF}Xenova/${m}/resolve/${sha}/onnx/decoder_model_merged_quantized.onnx`, dec, BIN]];
// Modelos: [dirección que pide la app, la misma con su versión fija, huella sha256, tipo]
const MODELOS = [
  ["https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite", null, null, BIN],
  [`${HF}diffusionstudio/piper-voices/resolve/main/${V}`, null, "019b3803293c93e34a206dd2e53a3889209a514e786fd7144f7b70196c579b63", BIN], [`${HF}diffusionstudio/piper-voices/resolve/main/${V}.json`, null, null, JSON_],
  ...W("whisper-tiny", "5332fcc35e32a33b86612b9a57a89be7906102b1", "fd9d995b9dcb0520f0dbf6cf68651af639fc385f594d9d876e69ca2802dc438e", "6c0c125986b007d2e3734bec84c18bda0152071b90b87fadac6d7764499927a0"),
  ...W("whisper-base", "64da57285918e20ea79ea5c88eed7197933abaa8", "3e345e977b55620a37c0c2b2af0644e019afdfad562dcf71eb929bb7274285f9", "a6beb6baabb66f00b6a686d828c95ffca6146d51900cbad0266cad38f64cf861"),
];

export async function traer(P) {
  const T = mkdtempSync(path.join(tmpdir(), "piezas-")), N = path.join(T, "node_modules"), D = path.join(P, "local/p"), COPIA = {}; mkdirSync(D, { recursive: true }); writeFileSync(path.join(T, "package.json"), "{}");
  execFileSync("npm", ["i", "--ignore-scripts", "--no-audit", "--no-fund", "--no-package-lock", "--legacy-peer-deps", "--omit=optional", ...Object.entries(NPM).map(([n, v]) => `${n}@${v}`)], { cwd: T, stdio: ["ignore", "ignore", "inherit"] });
  const pon = (url, b, tipo) => { const h = createHash("sha256").update(b).digest("hex").slice(0, 16), n = Math.ceil(b.length / PARTE); for (let i = 0; i < n; i++) { const f = path.join(D, `${h}.${i}`); if (!existsSync(f)) writeFileSync(f, b.subarray(i * PARTE, (i + 1) * PARTE)); } COPIA[new URL(url).href] = [tipo, b.length, "local/p/" + h, n]; };
  for (const [url, f, tipo] of TAL) pon(url, readFileSync(path.join(N, f)), tipo);
  for (const [url, codigo, fuera] of JUNTAS) {
    const r = await build({ absWorkingDir: T, stdin: { contents: codigo, resolveDir: T, loader: "js" }, bundle: true, write: false, format: "esm", platform: "browser", target: "es2022", minify: true, legalComments: "inline", logLevel: "error", external: ["fs", "path", "os", "util", "crypto", "perf_hooks", "worker_threads", "node:*"], loader: { ".wasm": "binary" },
      plugins: fuera ? [{ name: "misma-copia", setup(b) { b.onResolve({ filter: /^mediabunny$/ }, () => ({ path: MB, external: true })); } }] : [] });
    pon(url, Buffer.from(r.outputFiles[0].contents), JS);
  }
  for (const [url, fija, huella, tipo] of MODELOS) {
    const r = await fetch(fija || url); if (!r.ok) throw new Error(`no llegó ${url}: ${r.status}`); const b = Buffer.from(await r.arrayBuffer());
    if (huella && createHash("sha256").update(b).digest("hex") !== huella) throw new Error("no es el archivo esperado: " + url); pon(url, b, tipo);
  }
  writeFileSync(path.join(P, "local/LICENCIAS.txt"), AVISO + Object.keys(NPM).map((n) => { const f = ["LICENSE", "LICENSE.md", "LICENSE.txt", "license"].map((x) => path.join(N, n, x)).find(existsSync); return `\n\n===== ${n} ${NPM[n]} =====\n` + (f ? readFileSync(f, "utf8") : "Licencia: " + JSON.parse(readFileSync(path.join(N, n, "package.json"), "utf8")).license); }).join(""));
  const mb = Object.values(COPIA).reduce((s, x) => s + x[1], 0) / 1048576; console.log(`local/: ${Object.keys(COPIA).length} herramientas y modelos, ${Math.round(mb)} MB`);
  for (const [u, x] of Object.entries(COPIA)) console.log(`  ${(x[1] / 1048576).toFixed(1)} MB  ${u}`);
  return COPIA;
}
const AVISO = `Herramientas libres que esta página guarda para funcionar sin internet. Van sin cambios; cada una conserva su licencia.
- Tesseract.js, tesseract.js-core y sus datos de español: Apache 2.0. https://github.com/naptha/tesseract.js
- MediaPipe Tasks Vision y su modelo Selfie Segmenter: Apache 2.0. https://github.com/google-ai-edge/mediapipe
- jsQR: Apache 2.0. https://github.com/cozmo/jsQR
- Mediabunny y su codificador AAC: MPL 2.0; la parte de FFmpeg, LGPL 2.1. https://github.com/Vanilagy/mediabunny
- ONNX Runtime Web: MIT. https://github.com/microsoft/onnxruntime
- piper-tts-web: MIT. https://github.com/Mintplex-Labs/piper-tts-web
- piper_phonemize con espeak-ng: GPL 3.0 (https://www.gnu.org/licenses/gpl-3.0.txt). Corre como programa aparte. Su código fuente completo: https://github.com/rhasspy/piper-phonemize y https://github.com/espeak-ng/espeak-ng
- Voz es_MX-ald-medium de Piper: https://huggingface.co/rhasspy/piper-voices
- Transformers.js: Apache 2.0. https://github.com/huggingface/transformers.js
- Whisper, de OpenAI: MIT. https://github.com/openai/whisper
`;
