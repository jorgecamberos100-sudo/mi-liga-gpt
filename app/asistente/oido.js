// El oído propio de la llamada: entiende la voz dentro del aparato, sin internet y sin mandar el audio a nadie.
// El del navegador (Google o Apple) sigue siendo el primero cuando hay internet, porque es más rápido; este entra cuando no hay.
// Herramienta: Whisper (MIT) por Transformers.js (Apache 2.0). En celular va el modelo chico; en computadora el mediano, que entiende mejor.
const LIB = "https://cdn.jsdelivr.net/npm/@xenova/transformers@2.17.2/dist/transformers.min.js";
const chico = () => { const n = navigator; return !!((n.userAgentData && n.userAgentData.mobile) || /android|iphone|ipad|mobile/i.test(n.userAgent) || (n.maxTouchPoints > 1 && /mac/i.test(n.platform || "")) || (n.deviceMemory && n.deviceMemory < 4)); };
export const MODELO = () => (chico() ? "Xenova/whisper-tiny" : "Xenova/whisper-base");
export const pesoMB = () => (chico() ? 52 : 88);
const AC = typeof window !== "undefined" && (window.AudioContext || window.webkitAudioContext);
export const disponible = () => typeof Worker === "function" && typeof WebAssembly === "object" && typeof caches === "object" && !!AC && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
// Transformers.js guarda el modelo en el aparato; aquí solo se mira si ya está completo.
export async function lista() { try { const k = (await (await caches.open("transformers-cache")).keys()).map((r) => r.url), m = MODELO(); return ["config.json", "tokenizer.json", "preprocessor_config.json", "encoder_model_quantized.onnx", "decoder_model_merged_quantized.onnx"].every((f) => k.some((u) => u.includes(m) && u.endsWith(f))); } catch (e) { return false; } }

let W = null, n = 0; const pend = new Map();
function pide(que, audio, avance) {
  if (!W) {
    W = new Worker(new URL("../../piezas/oido.js", import.meta.url).href, { type: "module" });
    const falla = (m) => { for (const p of pend.values()) p.no(new Error(m)); pend.clear(); if (W) W.terminate(); W = null; };
    W.onerror = (e) => falla(e.message || "el oído no abrió");
    W.onmessage = ({ data: d }) => { const p = pend.get(d.id); if (!p) return; if (d.avance) return p.avance && p.avance(d.avance); pend.delete(d.id); d.error ? p.no(new Error(d.error)) : p.ok(d); };
  }
  return new Promise((ok, no) => { const id = ++n; pend.set(id, { ok, no, avance }); W.postMessage({ id, que, lib: LIB, modelo: MODELO(), audio }, audio ? [audio.buffer] : []); });
}
export async function preparar(avance = () => {}) {
  const visto = {}, total = pesoMB() * 1048576;
  await pide("listo", null, (a) => { visto[a.archivo] = a.llevo; avance(Math.min(.98, Object.values(visto).reduce((s, x) => s + x, 0) / total)); });
  avance(1);
}
export const entender = async (audio) => limpia((await pide("oye", audio)).texto);
export function soltar() { if (W && !pend.size) { W.terminate(); W = null; } }
// Con silencio o ruido, Whisper a veces inventa despedidas de video. Eso no lo dijo nadie.
export const limpia = (t) => { const x = String(t || "").replace(/\[[^\]]*\]|\([^)]*\)|\*[^*]*\*|♪/g, " ").replace(/\s+/g, " ").trim(); return /subt[ií]tulos|amara\.org|gracias por ver|suscr[ií]b/i.test(x) || !/[a-záéíóúñ0-9]{2}/i.test(x) ? "" : x; };

// Corta por frases: empieza al oír la voz y termina con un rato de silencio. Números por ventanas de 1024 muestras a 16 kHz (64 ms). Es puro, para probarlo.
export function cortador({ silencio = 14, minimo = 4, maximo = 190, nada = 125 } = {}) {
  let ruido = .006, dentro = false, voz = 0, callado = 0, k = 0; const antes = [], frase = [];
  return (v) => {
    let s = 0; for (let i = 0; i < v.length; i++) s += v[i] * v[i]; const r = Math.sqrt(s / v.length), habla = r > Math.max(.011, ruido * 2.8); k++;
    if (!dentro) {
      if (!habla) ruido = ruido * .94 + Math.min(r, .03) * .06;
      antes.push(v); if (antes.length > 6) antes.shift();
      voz = habla ? voz + 1 : 0;
      if (voz >= 2) { dentro = true; frase.push(...antes); callado = 0; return { que: "empieza" }; }
      return k > nada ? { que: "nada" } : null;
    }
    frase.push(v); if (habla) { voz++; callado = 0; } else callado++;
    if (callado < silencio && frase.length < maximo) return null;
    if (voz < minimo) { dentro = false; voz = 0; frase.length = 0; antes.length = 0; return null; } // un golpe, no una frase
    const a = new Float32Array(frase.reduce((t, x) => t + x.length, 0)); let o = 0; for (const x of frase) { a.set(x, o); o += x.length; }
    return { que: "frase", audio: a };
  };
}
// Baja el sonido del micrófono a 16 kHz, que es lo que entiende el modelo (algunos aparatos solo graban a 44 o 48 mil).
export function a16k(x, hz) { if (hz === 16000) return new Float32Array(x); const k = hz / 16000, y = new Float32Array(Math.floor(x.length / k)); for (let i = 0; i < y.length; i++) { const a = Math.floor(i * k), b = Math.min(x.length, Math.floor((i + 1) * k)); let s = 0; for (let j = a; j < b; j++) s += x[j]; y[i] = s / Math.max(1, b - a); } return y; }

// Escucha una frase. avisa: { empieza(), piensa(), texto(t), nada(), error(e) }. Devuelve { parar() }.
export function escuchar(avisa) {
  let vivo = true, flujo = null, ac = null, nodo = null, resto = new Float32Array(0); const corta = cortador();
  const suelta = () => { try { if (nodo) { nodo.onaudioprocess = null; nodo.disconnect(); } if (flujo) flujo.getTracks().forEach((t) => t.stop()); if (ac && ac.state !== "closed") ac.close(); } catch (e) { /* ya estaba suelto */ } };
  (async () => {
    try {
      flujo = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); if (!vivo) return suelta();
      ac = new AC(); if (ac.state === "suspended") await ac.resume(); const src = ac.createMediaStreamSource(flujo); nodo = ac.createScriptProcessor(4096, 1, 1);
      nodo.onaudioprocess = async (e) => {
        if (!vivo) return; const x = a16k(e.inputBuffer.getChannelData(0), ac.sampleRate), t = new Float32Array(resto.length + x.length); t.set(resto); t.set(x, resto.length); let i = 0;
        for (; i + 1024 <= t.length && vivo; i += 1024) {
          const r = corta(t.slice(i, i + 1024)); if (!r) continue;
          if (r.que === "empieza") avisa.empieza && avisa.empieza();
          if (r.que === "nada") { vivo = false; suelta(); return avisa.nada(); }
          if (r.que === "frase") { vivo = false; suelta(); avisa.piensa && avisa.piensa(); let txt = ""; try { txt = await entender(r.audio); } catch (err) { return fin || avisa.error(err); } return fin || (txt ? avisa.texto(txt) : avisa.nada()); }
        }
        resto = t.slice(i);
      };
      src.connect(nodo); nodo.connect(ac.destination);
    } catch (e) { const s = vivo; vivo = false; suelta(); if (s) avisa.error(e); }
  })();
  let fin = false; return { parar() { fin = true; vivo = false; suelta(); } };
}
