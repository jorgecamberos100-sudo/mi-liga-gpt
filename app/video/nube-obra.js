// Lo que corre en el navegador de la nube: pide el trabajo, arma el video (director.js, el mismo del celular) y lo entrega en pedazos.
// Son varias páginas a la vez, cada una con su procesador: la primera reparte el video por tramos, las demás (k = 1, 2…) le ayudan. Si una ayudante no abre o se atora, la primera hace su parte.
const q = new URLSearchParams(location.search), id = q.get("id"), ficha = q.get("ficha"), k0 = +q.get("k") || 0, PEDAZO = 1.95e6, canal = new BroadcastChannel("obra-" + id), manda = (m) => canal.postMessage({ de: k0, ...m });
const va = async (que, body, h = {}) => { for (let i = 0; ; i++) { try { const r = await fetch(`/api/videos/${id}/${que}`, { method: body === undefined ? "GET" : "POST", headers: { "x-ficha": ficha, ...h }, body }); if (r.ok || r.status === 409 || r.status === 400) return r; throw new Error(que + " " + r.status); } catch (e) { if (i > 3) throw e; await new Promise((ok) => setTimeout(ok, 700 * (i + 1))); } } };
const de64 = (u) => fetch(u).then((r) => r.blob());
// La que ayuda: dice que está lista, hace los tramos que le tocan y se queda esperando más
const ayudante = { ayuda: async ({ S, dura, receta }) => {
  const { tramo } = await import("./codificar.js"); let cola = Promise.resolve(), fin; const acabo = new Promise((ok) => (fin = ok)), hola = setInterval(() => manda({ hola: receta }), 1500);
  canal.onmessage = ({ data: m }) => { if (m.fin) return fin(); if (m.para !== k0) return; clearInterval(hola); cola = cola.then(async () => { S.tomas = m.tomas; let n = 0; try { const r = await tramo({ lienzo: S.lienzo, dibujar: (t) => S.dibujar(t), dura, fps: m.fps, de: m.tramo[0], a: m.tramo[1], cada: () => { if (++n % 20 === 0) manda({ van: 20 }); } }); manda({ ya: m.n, r }); } catch (e) { manda({ no: m.n, por: String(e) }); } }); };
  manda({ hola: receta }); await acabo; clearInterval(hola);
} };
// La que reparte
const ESPERA = 25e3, jefa = { meta: {}, hechos: {}, async reparte(B, hazlo, avance, fps = 30) {
  const R = Array(B.length), libre = B.map((_, n) => n), G = new Map(), toma = () => libre.shift(); let falta = B.length, despierta = () => {};
  const da = (k) => { const g = G.get(k), n = toma(); if (n === undefined) { g.n = null; return; } g.n = n; g.visto = performance.now(); manda({ para: k, n, tramo: B[n], fps, tomas: this.meta.tomas }); };
  const pierde = (k) => { const g = G.get(k); if (g.n !== null && !R[g.n]) libre.unshift(g.n); g.n = null; g.fuera = true; despierta(); };
  canal.onmessage = ({ data: m }) => {
    if (m.hola !== undefined && !G.has(m.de)) { if (m.hola !== this.meta.receta) return console.warn("esa página armó otra cosa"); G.set(m.de, { n: null, visto: performance.now() }); return da(m.de); }
    const g = G.get(m.de); if (!g || g.fuera) return; g.visto = performance.now();
    if (m.van) avance(m.van); if (m.no !== undefined) { console.warn(m.por); return pierde(m.de); }
    if (m.ya !== undefined) { if (!R[m.ya]) { R[m.ya] = m.r; falta--; this.hechos[m.de] = (this.hechos[m.de] || 0) + 1; } da(m.de); despierta(); }
  };
  try {
    while (falta > 0) {
      for (const [k, g] of G) if (!g.fuera && g.n !== null && performance.now() - g.visto > ESPERA) pierde(k);
      const n = toma(); if (n === undefined) { await new Promise((ok) => { despierta = ok; setTimeout(ok, 1000); }); continue; }
      let c = 0; R[n] = await hazlo(B[n], () => { if (++c % 20 === 0) avance(20); }); falta--; this.hechos[0] = (this.hechos[0] || 0) + 1;
    }
  } finally { manda({ fin: 1 }); } return R;
} };
(async () => {
  const t0 = performance.now(), d = await (await va("datos")).json(), k = "estudio-turnos-" + (d.L.id || "liga"); if (d.turnos) localStorage.setItem(k, d.turnos); else localStorage.removeItem(k);
  const { hacer, TAMANOS } = await import("./estudio/director.js"); let ult = 0, ocupado = false;
  const r = await hacer({ equipo: k0 ? ayudante : jefa, L: d.L, Ts: d.Ts, tipo: d.tipo, formato: d.formato, division: d.division || null, ...(d.dia !== undefined ? { dia: d.dia } : {}), estilo: d.estilo || null, tam: TAMANOS[d.formato === "horizontal" ? "horizontal" : "vertical"][0], ahora: d.ahora || Date.now(), escudo: d.escudo || null, avance: (t, p) => { document.getElementById("t").textContent = t; if (k0 || ocupado || performance.now() - ult < 6000) return; ult = performance.now(); ocupado = true; va("avance", JSON.stringify({ t, p })).catch(() => 0).finally(() => (ocupado = false)); } });
  if (k0) return; const n = Math.ceil(r.blob.size / PEDAZO), T1 = performance.now(); let i = 0; await Promise.all([0, 1, 2, 3].map(async () => { while (i < n) { const j = i++; await va("parte", r.blob.slice(j * PEDAZO, (j + 1) * PEDAZO), { "x-parte": String(j) }); } }));
  // la portada, chica: va junto con los datos del video
  const im = await createImageBitmap(await de64(r.poster)), e = Math.min(1, 640 / Math.max(im.width, im.height)), c = new OffscreenCanvas(im.width * e, im.height * e); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); const po = await c.convertToBlob({ type: "image/jpeg", quality: .8 }), poster = await new Promise((ok) => { const f = new FileReader(); f.onload = () => ok(f.result); f.readAsDataURL(po); });
  await va("listo", JSON.stringify({ partes: n, tam: r.blob.size, info: { mime: r.blob.type, ext: r.ext, titulo: r.titulo, texto: r.texto, nombre: r.nombre, dura: r.dura, ancho: r.ancho, alto: r.alto, sinVoz: r.sinVoz, audio: r.audio, poster, turnos: localStorage.getItem(k), receta: r.receta, segundos: { total: Math.round((performance.now() - t0) / 1000), entrega: Math.round((performance.now() - T1) / 1000) }, tomas: r.tomas, cuadro: Math.round(r.ms), via: r.via, tramos: jefa.hechos } }));
})().catch((e) => { document.getElementById("t").textContent = String(e); if (k0) return manda({ no: -1, por: String(e) }); return va("fallo", String(e && e.stack || e)).catch(() => 0); });
