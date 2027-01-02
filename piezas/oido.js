// El oído de la llamada cuando no hay internet: pasa a texto lo que se dijo, dentro del aparato (el audio no sale ni se guarda).
// Corre aparte (un «worker») para que la pantalla no se trabe mientras piensa. Lo maneja app/asistente/oido.js.
let oir = null;
onmessage = async (e) => {
  const { id, que, lib, modelo, audio } = e.data;
  try {
    if (!oir) {
      const { pipeline, env } = await import(lib); env.allowLocalModels = false; env.useBrowserCache = true;
      oir = await pipeline("automatic-speech-recognition", modelo, { quantized: true, progress_callback: (p) => p.status === "progress" && postMessage({ id, avance: { archivo: p.file, llevo: p.loaded, total: p.total } }) });
    }
    if (que === "listo") return postMessage({ id, listo: true });
    const r = await oir(audio, { language: "spanish", task: "transcribe", max_new_tokens: 60 });
    postMessage({ id, listo: true, texto: String(r.text || "").trim() });
  } catch (err) { postMessage({ id, error: String((err && err.message) || err) }); }
};
