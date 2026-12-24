// Video resumen de la jornada — módulo autónomo, carga diferida.
// Quien lo usa lo importa solo al tocar el botón:
//   const { abrirVideo } = await import("./video/index.js");
//   abrirVideo({ liga, torneos, torneoActual, alCompartirImagen });
//   liga: L de archivo() · torneos: [T,...] ya cargados · torneoActual: T|null
//   alCompartirImagen(tipo, T): opcional, p. ej. compartir.js abrir(tipo,T)
// Obra negra: overlay propio con variables CSS existentes (--azul/--naranja)
// y respaldo; no depende de sheet/ui. Nada se publica solo, nada sube a la nube.
import { resumenAlcance, planEscenas, escenaEn, jornadasDe } from "./datos.js";
import { guionDesde, guionATexto, textoAGuion, estimaciones, textoCompartir, ORDEN } from "./guion.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const imagen = (src) => new Promise((ok) => { if (!src) return ok(null);
  const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });

let raiz = null, estado = null;
function estilos() {
  if (document.getElementById("vid-estilos")) return;
  const s = document.createElement("style"); s.id = "vid-estilos";
  s.textContent = `
  .vid-fondo{position:fixed;inset:0;z-index:90;background:rgba(0,0,0,.66);overflow:auto;padding:14px}
  .vid-caja{max-width:560px;margin:0 auto;background:var(--ventana,#14141c);color:var(--tx,#fff);
    font-family:Archivo,system-ui,sans-serif;padding:18px;border-top:5px solid var(--naranja,#ff7800)}
  .vid-caja h3{margin:0 0 4px;font:italic 900 24px Archivo,sans-serif;text-transform:uppercase}
  .vid-caja label{display:block;margin:12px 0 5px;font-weight:700;font-size:14px}
  .vid-caja select,.vid-caja textarea{width:100%;box-sizing:border-box;padding:11px;font:500 15px Archivo,sans-serif;
    background:var(--campo,#22222e);color:var(--tx,#fff);border:1px solid var(--line,#333)}
  .vid-alc{display:flex;gap:6px;flex-wrap:wrap}.vid-alc button{flex:1;padding:11px 6px;border:0;cursor:pointer;
    font:800 14px Archivo,sans-serif;background:var(--campo,#22222e);color:var(--tx,#fff)}
  .vid-alc button[aria-pressed="true"]{background:var(--azul,#0018d6);color:#fff}
  .vid-btn{display:block;width:100%;margin:14px 0 0;padding:15px;border:0;cursor:pointer;
    font:900 16px Archivo,sans-serif;background:var(--naranja,#ff7800);color:#0a0a0a}
  .vid-btn.sec{background:var(--campo,#22222e);color:var(--tx,#fff)}
  .vid-btn[disabled]{opacity:.45;cursor:default}
  .vid-fila{display:flex;gap:8px}.vid-fila .vid-btn{flex:1}
  .vid-nota{font-size:13.5px;line-height:1.45;color:var(--tx2,#c9c9d4)}
  .vid-barra{height:10px;background:var(--campo,#22222e);margin:10px 0 4px}
  .vid-barra i{display:block;height:100%;width:0;background:var(--naranja,#ff7800);transition:width .2s}
  .vid-prev{width:100%;max-height:62vh;object-fit:contain;background:#000}
  .vid-x{float:right;border:0;background:none;color:inherit;font-size:26px;cursor:pointer;line-height:1}`;
  document.head.append(s);
}

export function cerrarVideo() {
  if (estado && estado.control) estado.control.abort();
  if (estado) estado.urls.forEach((u) => URL.revokeObjectURL(u));
  if (raiz) raiz.remove(); raiz = null; estado = null;
}

export function abrirVideo({ liga, torneos, torneoActual, alCompartirImagen } = {}) {
  cerrarVideo(); estilos();
  const lista = (torneos && torneos.length ? torneos : [torneoActual]).filter(Boolean);
  estado = { liga: liga || {}, torneos: lista, alCompartirImagen, urls: [], control: null,
             alcance: { tipo: torneoActual ? "division" : "liga", torneoId: torneoActual && torneoActual.id } };
  raiz = document.createElement("div"); raiz.className = "vid-fondo";
  raiz.innerHTML = `<div class="vid-caja" role="dialog" aria-modal="true" aria-label="Video resumen">
    <button type="button" class="vid-x" data-v="cerrar" aria-label="Cerrar">×</button>
    <h3>Video resumen</h3>
    <p class="vid-nota">Se arma en este navegador con los datos ya publicados. Nada se sube ni se publica solo: tú lo compartes.</p>
    <label>Alcance</label>
    <div class="vid-alc" role="group" aria-label="Alcance">
      <button type="button" data-alc="liga">Toda la liga</button>
      <button type="button" data-alc="division">División / categoría</button>
      <button type="button" data-alc="jornada">Una jornada</button>
    </div>
    <div data-v="sel-torneo"><label>División / categoría</label>
      <select data-v="torneo">${lista.map((T) => `<option value="${esc(T.id)}">${esc(T.nombre)}</option>`).join("")}</select></div>
    <div data-v="sel-jornada" hidden><label>Jornada</label><select data-v="jornada"></select></div>
    <label>Guion (una línea por escena, editable)</label>
    <textarea data-v="guion" rows="7" maxlength="1600"></textarea>
    <label><input type="checkbox" data-v="voz"> Voz narrada (opcional)</label>
    <p class="vid-nota" data-v="aviso-voz" hidden></p>
    <label>Volumen de la música</label>
    <input type="range" data-v="volumen" min="0" max="100" value="45" style="width:100%">
    <label>Tamaño</label>
    <select data-v="calidad"><option value="720">720 × 1280 (rápido, recomendado en celular)</option>
      <option value="1080">1080 × 1920 (más pesado)</option></select>
    <button type="button" class="vid-btn" data-v="generar">Generar video</button>
    <div data-v="progreso" hidden><div class="vid-barra"><i data-v="barra"></i></div>
      <p class="vid-nota" data-v="detalle" role="status"></p>
      <button type="button" class="vid-btn sec" data-v="cancelar">Cancelar</button></div>
    <div data-v="resultado"></div>
  </div>`;
  document.body.append(raiz);
  const q = (s) => raiz.querySelector(`[data-v="${s}"]`);
  if (estado.alcance.torneoId) q("torneo").value = estado.alcance.torneoId;

  const torneoSel = () => lista.find((T) => T.id === q("torneo").value) || lista[0];
  function refrescar() {
    raiz.querySelectorAll("[data-alc]").forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.alc === estado.alcance.tipo)));
    q("sel-torneo").hidden = estado.alcance.tipo === "liga";
    q("sel-jornada").hidden = estado.alcance.tipo !== "jornada";
    if (estado.alcance.tipo === "jornada") {
      const js = jornadasDe(torneoSel());
      q("jornada").innerHTML = js.map((j) => `<option>${esc(j)}</option>`).join("");
      if (js.length) q("jornada").value = js[js.length - 1];
    }
    estado.resumen = resumenAlcance({ liga: estado.liga, torneos: lista, alcance: alcanceActual() });
    estado.guion = guionDesde(estado.liga, estado.resumen);
    q("guion").value = guionATexto(estado.guion);
    q("generar").disabled = !lista.length;
    if (!lista.length) q("detalle").textContent = "Todavía no hay torneos con datos para armar el video.";
  }
  const alcanceActual = () => ({ tipo: estado.alcance.tipo,
    torneoId: torneoSel() && torneoSel().id, jornada: q("jornada").value || undefined });
  raiz.querySelectorAll("[data-alc]").forEach((b) => b.onclick = () => { estado.alcance.tipo = b.dataset.alc; refrescar(); });
  q("torneo").onchange = refrescar; q("jornada").onchange = refrescar;
  q("voz").onchange = async () => {
    q("aviso-voz").hidden = !q("voz").checked;
    if (q("voz").checked && !q("aviso-voz").textContent) {
      const { AVISO_DESCARGA } = await import("./voz.js"); q("aviso-voz").textContent = AVISO_DESCARGA;
    }
  };
  q("cerrar").onclick = cerrarVideo;
  q("cancelar").onclick = () => estado.control && estado.control.abort();
  q("generar").onclick = () => generar(q, alcanceActual).catch((e) => {
    if (e && e.name === "AbortError") mostrar(q, `<p class="vid-nota">Cancelado. No se generó nada.</p>`);
    else mostrar(q, `<p class="vid-nota">No se pudo: ${esc(e && e.message || e)}. La imagen de abajo sí quedó lista.</p>`);
  }).finally(() => { q("progreso").hidden = true; q("generar").disabled = false; });
  refrescar();
  return raiz;
}
const mostrar = (q, html) => { q("resultado").innerHTML = html; };

async function generar(q, alcanceActual) {
  const { liga, torneos } = estado;
  estado.resumen = resumenAlcance({ liga, torneos, alcance: alcanceActual() });
  const ids = ORDEN.filter((id) => guionDesde(liga, estado.resumen)[id]);
  const guion = textoAGuion(q("guion").value, ids);
  estado.guion = guion;
  estado.control = new AbortController();
  const signal = estado.control.signal;
  q("generar").disabled = true; q("progreso").hidden = false; mostrar(q, "");
  const avance = ({ hecho, total, detalle }) => {
    q("barra").style.width = (total ? Math.min(100, hecho * 100 / total) : 0) + "%";
    if (detalle) q("detalle").textContent = detalle;
  };
  avance({ hecho: 0, total: 1, detalle: "Preparando escenas…" });

  const [{ pintarEscena, tema }, { mezclarAudio }, { codificarVideo, blobDeCanvas }] =
    await Promise.all([import("./escenas.js"), import("./musica.js"), import("./codificar.js")]);

  // Imágenes reales si existen: escudo de liga, escudos/fotos de equipo, foto del goleador (con permiso).
  const T = estado.resumen.principal && estado.resumen.principal.torneo;
  const nombres = [...new Set([...estado.resumen.resultados, ...estado.resumen.proximos]
    .flatMap((p) => [p.local, p.visita]))];
  const { escudoDe } = await import("../reforma/escudos.js").catch(() => ({ escudoDe: () => ({}) }));
  const imagenes = new Map(await Promise.all(nombres.map(async (n) => {
    const e = T && T.equipos.find((x) => x.nombre === n);
    return [n, await imagen((e && (e.escudo || e.foto)) || escudoDe(T, n).foto)];
  })));
  const escudoLiga = await imagen(liga.escudo || new URL("../../img/marca/escudo.png", import.meta.url).href);
  const fotoGoleador = estado.resumen.goleador && estado.resumen.goleador.foto
    ? await imagen(estado.resumen.goleador.foto) : null;

  const ancho = Number(q("calidad").value) || 720;
  const canvas = document.createElement("canvas"); canvas.width = ancho; canvas.height = ancho * 16 / 9;
  const x = canvas.getContext("2d");
  const ctx = { W: canvas.width, H: canvas.height, liga, resumen: estado.resumen, guion,
                imagenes, escudoLiga, fotoGoleador, tema: tema(liga) };
  try { await document.fonts.load('italic 900 60px Archivo', "ÁÑ09"); } catch { /* fuente de respaldo */ }

  // Voz opcional: si falla, música + textos sin voz (aviso honesto, no se detiene).
  let voces = [], avisoVoz = "";
  if (q("voz").checked) {
    try {
      const { sintetizar } = await import("./voz.js");
      voces = await sintetizar(ids.map((id) => ({ id, texto: guion[id] })), { onProgress: avance, signal });
    } catch (e) {
      if (e && e.name === "AbortError") throw e;
      avisoVoz = "La voz no se pudo generar en este navegador; el video salió con música y textos.";
      voces = [];
    }
  }
  const durVoz = voces.length
    ? Object.fromEntries(voces.map((v) => [v.id, v.buffer.duration])) : estimaciones(guion);
  const plan = planEscenas(estado.resumen, durVoz);
  const pintar = (t) => { const e = escenaEn(plan, t);
    pintarEscena(x, ctx, e.id, Math.min(1, (t - e.inicio) / e.duracion)); };
  pintar(0);
  const poster = await blobDeCanvas(canvas); // imagen siempre, pase lo que pase

  avance({ hecho: 0, total: 1, detalle: "Mezclando música" + (voces.length ? " y voz" : "") + "…" });
  const audioBuffer = await mezclarAudio({
    duracion: plan.total, volumenMusica: Number(q("volumen").value) / 100,
    voces: voces.map((v) => ({ buffer: v.buffer,
      inicio: (plan.escenas.find((e) => e.id === v.id) || { inicio: 0 }).inicio })),
    cortes: plan.escenas.map((e) => e.inicio),
  });
  if (signal.aborted) throw new DOMException("Cancelado", "AbortError");

  const { video, extension, metodo, aviso } =
    await codificarVideo({ canvas, plan, pintar, audioBuffer, signal, onProgress: avance });
  pintar(0);
  presentar(q, { video, extension, metodo, aviso: [avisoVoz, aviso].filter(Boolean).join(" "), poster, guion });
}

function presentar(q, { video, extension, metodo, aviso, poster, guion }) {
  const { liga, resumen } = estado;
  const base = `resumen-${(resumen.principal && resumen.principal.torneo.id) || "liga"}`;
  const texto = textoCompartir(liga, resumen, guion);
  const urlVideo = video && URL.createObjectURL(video), urlPoster = poster && URL.createObjectURL(poster);
  [urlVideo, urlPoster].forEach((u) => u && estado.urls.push(u));
  const archivo = video && new File([video], `${base}.${extension}`, { type: video.type });
  const puedeCompartir = archivo && navigator.canShare && (() => { try { return navigator.canShare({ files: [archivo] }); } catch { return false; } })();
  mostrar(q, `
    ${urlVideo ? `<video class="vid-prev" src="${urlVideo}" controls playsinline poster="${urlPoster || ""}"></video>`
               : urlPoster ? `<img class="vid-prev" src="${urlPoster}" alt="Imagen del resumen">` : ""}
    ${aviso ? `<p class="vid-nota">${esc(aviso)}</p>` : ""}
    ${video ? `<p class="vid-nota">Listo (${esc(metodo)}, ${(video.size / 1048576).toFixed(1)} MB). Nada se publicó: compártelo tú.</p>` : ""}
    <label>Texto para la publicación</label>
    <textarea data-v="texto" rows="4" maxlength="900">${esc(texto)}</textarea>
    <div class="vid-fila">
      ${puedeCompartir ? `<button type="button" class="vid-btn" data-v="compartir">Compartir</button>` : ""}
      ${video ? `<button type="button" class="vid-btn ${puedeCompartir ? "sec" : ""}" data-v="guardar">Guardar video</button>` : ""}
    </div>
    <div class="vid-fila">
      <button type="button" class="vid-btn sec" data-v="copiar">Copiar texto</button>
      ${poster ? `<button type="button" class="vid-btn sec" data-v="guardar-img">Guardar imagen</button>` : ""}
    </div>
    ${estado.alCompartirImagen && resumen.principal ? `<div class="vid-fila">
      ${resumen.principal.lider ? `<button type="button" class="vid-btn sec" data-v="img-tabla">Imagen de la tabla</button>` : ""}
      ${resumen.goleador ? `<button type="button" class="vid-btn sec" data-v="img-goleo">Imagen del goleo</button>` : ""}
    </div>` : ""}`);
  const bajar = (url, nombre) => { const a = document.createElement("a");
    a.href = url; a.download = nombre; document.body.append(a); a.click(); a.remove(); };
  const boton = (nombre, fn) => { const b = q(nombre); if (b) b.onclick = fn; };
  boton("compartir", async () => { try { await navigator.share({ files: [archivo], text: q("texto").value }); }
    catch (e) { if (e && e.name !== "AbortError") bajar(urlVideo, archivo.name); } });
  boton("guardar", () => bajar(urlVideo, archivo.name));
  boton("guardar-img", () => bajar(urlPoster, base + ".jpg"));
  boton("copiar", async () => { try { await navigator.clipboard.writeText(q("texto").value);
    q("copiar").textContent = "Texto copiado"; } catch { q("texto").select(); } });
  boton("img-tabla", () => estado.alCompartirImagen("tabla", resumen.principal.torneo));
  boton("img-goleo", () => estado.alCompartirImagen("goleo", resumen.principal.torneo));
}
