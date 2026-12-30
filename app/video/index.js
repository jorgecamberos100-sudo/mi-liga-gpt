// Video resumen de la jornada, como las imágenes para Facebook (app/compartir.js): lo arma el propio celular con los datos que la liga ya tiene.
// Pasos: elegir qué (toda la liga o una categoría) y qué jornada → revisar el guion → crear → ver, compartir o guardar.
// Nada se publica solo y nada se guarda en la nube. Este módulo baja solo cuando se toca el botón.
import { esc } from "../util.js";
import { archivo, pagina, torneos, torneo } from "../reforma/datos.js";
import { toast, copyText } from "../ui.js";
import * as sheet from "../sheet.js";
import { sinSenal, haySenal } from "../red.js";
import { alcances, jornadas, armar, ULTIMA } from "./datos.js";
import { escribir, paraVoz, publicacion } from "./guion.js";

const NOMBRE_ESC = { portada: "Portada", resultados: "Resultados", goleo: "Goleo", lider: "Líder", ultimo: "La parte baja", proximos: "Lo que viene", cierre: "Cierre" };
const MIN = { portada: 3.4, resultados: 4.4, goleo: 4.6, lider: 4.6, ultimo: 3.8, proximos: 4.6, cierre: 3.8 };
let S = null; // lo que se está armando

const sencillo = () => (navigator.deviceMemory && navigator.deviceMemory <= 3) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency < 4);
const caja = () => document.querySelector("#sheet .vr");
const pinta = (html) => { const c = caja(); if (c) c.innerHTML = html; };

export async function abrir({ alcance = "liga" } = {}) {
  (await import("../asistente/flotante.js")).estilo();
  sheet.open("Video resumen", "De la jornada, listo para compartir", `<div class="vr"><p class="hint">Cargando los datos de la liga…</p></div>`);
  const L = { ...(await archivo()), pag: await pagina().catch(() => ({})) }, Ts = (await Promise.all((await torneos()).map((t) => torneo(t.id).catch(() => null)))).filter(Boolean);
  const voz = await import("./voz.js"), cod = await import("./codificar.js");
  S = { L, Ts, alcance: Ts.some((t) => t.id === alcance) ? alcance : "liga", jornada: null, otra: 0, E: null, R: null, voz, cod, conVoz: false /* la voz va apagada hasta que se escoja una que guste (28-dic); la casilla sigue para quien la quiera */, musica: 70, url: null, ctl: null };
  S.vozLista = S.conVoz && (await voz.lista());
  // Las voces de los videos (Estadio, Cabina, Cancha): si ya hay grabaciones, el video lleva voz, por turno o la que se elija.
  S.coms = (await import("./comercial.js")).disponibles(L, Ts); S.plantilla = S.coms[0] ? S.coms[0].id : null;
  S.loc = await import("./locutores.js"); S.locutor = "turno"; if (await S.loc.hay().catch(() => false)) S.conVoz = true;
  if (!cod.puede().alguno) return sinVideo("Este navegador no puede crear videos.");
  elegir();
}

// ---------- 1. qué y cuál jornada ----------
function elegir() {
  const js = jornadas(S.Ts, S.alcance); if (!S.jornada || !js.some((j) => j.id === S.jornada)) S.jornada = js[0] ? js[0].id : null;
  pinta(`<div class="vr-paso"><h4>De un clic</h4><p class="hint">Se arma solo con lo que la liga tiene publicado, y cada vez sale distinto.</p><div class="row-acts"><button type="button" class="btn" data-estudio="promo">Crear comercial</button><button type="button" class="btn" data-estudio="noticias">Crear noticiero (top 10)</button></div></div>
    <div class="vr-paso"><h4>¿De qué es el video?</h4><div class="vr-chips" role="radiogroup" aria-label="Qué entra en el video">${alcances(S.Ts).map((a) => `<button type="button" role="radio" aria-checked="${a.id === S.alcance}" data-vj="alcance" data-v="${esc(a.id)}">${esc(a.nombre)}</button>`).join("")}</div>
    <label class="vr-pub"><span>Jornada</span><select data-vj="jornada">${js.length ? js.map((j) => `<option value="${esc(j.id)}"${j.id === S.jornada ? " selected" : ""}>${esc(j.nombre)}</option>`).join("") : "<option>Sin partidos jugados</option>"}</select></label>
    <div class="vr-op"><label class="vr-sw"><input type="checkbox" data-vj="voz"${S.conVoz ? " checked" : ""}${S.voz.disponible() || S.locutor !== "piper" ? "" : " disabled"}><span><b>Con voz</b><small>${S.locutor !== "piper" ? "Las voces de la liga ya vienen grabadas: no se baja nada." : !S.voz.disponible() ? "Este navegador no puede usar la voz: el video sale con música y letreros." : S.vozLista ? "La voz ya está en este aparato." : `La primera vez se bajan unos ${S.voz.PESO_MB} MB (mejor con wifi). Después queda guardada.`}</small></span></label>
    <label class="vr-pub"><span>Voz</span><select data-vj="locutor">${[["turno", "Por turno: " + S.loc.nombre(S.loc.siguiente()) + " (luego cambia sola)"], ...S.loc.LOCUTORES.map((l) => [l.id, l.nombre]), ["piper", "Voz de la computadora"]].map(([v, n]) => `<option value="${v}"${v === S.locutor ? " selected" : ""}>${esc(n)}</option>`).join("")}</select></label>
    <label class="vr-vol"><span><b>Música</b><small>Baja sola cuando habla la voz</small></span><input type="range" min="0" max="100" step="5" value="${S.musica}" data-vj="musica" aria-label="Volumen de la música"></label></div>
    <div class="row-acts"><button type="button" class="btn" data-vj="guion"${js.length ? "" : " disabled"}>Escribir el guion</button></div>
    ${js.length ? "" : `<p class="hint">Esta categoría todavía no tiene partidos jugados para resumir.</p>`}</div>
    ${S.coms.length ? `<div class="vr-paso"><h4>Comercial para redes</h4><p class="hint">Unos 30 segundos, con la voz que elegiste arriba y música de comercial. Solo dice lo que la liga tiene publicado.</p>
    <label class="vr-pub"><span>Comercial</span><select data-vj="plantilla">${S.coms.map((c) => `<option value="${esc(c.id)}"${c.id === S.plantilla ? " selected" : ""}>${esc(c.nombre)}</option>`).join("")}</select></label>
    <div class="row-acts"><button type="button" class="btn ghost" data-vj="comercial">Crear comercial</button></div></div>` : ""}`);
}

// ---------- comercial para redes (app/video/anuncio.js) ----------
async function comercial() {
  const ctl = new AbortController(); S.ctl = ctl;
  pinta(`<div class="vr-paso vr-hace"><h4>Creando el comercial</h4><div class="vr-bar" role="progressbar" aria-label="Avance"><i></i></div><p class="vr-txt">Preparando…</p><p class="hint">Deja esta pantalla abierta. No se sube nada: todo se hace en tu aparato.</p><div class="row-acts"><button type="button" class="btn ghost" data-vj="cancelar">Cancelar</button></div></div>`);
  try {
    const [ancho, alto] = sencillo() ? [720, 1280] : [1080, 1920];
    const r = await (await import("./anuncio.js")).hacer({ L: S.L, Ts: S.Ts, plantilla: S.plantilla || S.coms[0].id, locutor: S.locutor === "piper" ? "turno" : S.locutor, ancho, alto, senal: ctl.signal, avance });
    if (S.url) URL.revokeObjectURL(S.url); S.url = URL.createObjectURL(r.blob);
    const file = new File([r.blob], `comercial-${(S.plantilla || "liga").toLowerCase()}.${r.ext}`, { type: r.blob.type }); let menu = false; try { menu = !!navigator.canShare && navigator.canShare({ files: [file] }); } catch (e) { /* sin menú */ }
    S.file = file; S.menu = menu;
    pinta(`<div class="vr-paso vr-ok"><div class="vr-v"><video src="${S.url}" controls playsinline preload="metadata"></video></div>
      <p class="vr-dat">${Math.round(r.dura)} segundos · ${(r.blob.size / 1048576).toFixed(1)} MB · voz ${esc(r.locutor)}</p>
      ${r.sinVoz ? `<p class="hint">${r.sinVoz === 1 ? "Una frase salió" : r.sinVoz + " frases salieron"} sin voz porque ${esc(r.locutor)} todavía no la tiene grabada: sale con su letrero.</p>` : ""}
      <label class="vr-pub"><span>Texto de la publicación</span><textarea name="vrtexto" rows="5" maxlength="1500">${esc(r.texto)}</textarea></label>
      <div class="row-acts">${menu ? '<button type="button" class="btn" data-vj="compartir">Compartir</button>' : ""}<button type="button" class="btn${menu ? " ghost" : ""}" data-vj="guardar">Guardar video</button><button type="button" class="btn ghost" data-vj="copiar">Copiar texto</button></div>
      <p class="hint">Nada se publica solo: tú eliges dónde compartirlo.</p><div class="row-acts"><button type="button" class="btn ghost sm" data-vj="otravez">Hacer otro</button></div></div>`);
  } catch (e) {
    if (e instanceof S.cod.Cancelado) { toast("Comercial cancelado"); return elegir(); }
    console.error(e); sinVideo("No se pudo crear el comercial en este aparato.");
  } finally { S.ctl = null; }
}

// ---------- 2. el guion, que el encargado puede cambiar ----------
function guion(rehacer = true) {
  S.R = armar({ L: S.L, Ts: S.Ts, alcance: S.alcance, jornada: S.jornada || ULTIMA });
  if (!S.R.hay) return pinta(`<p class="hint">No hay partidos jugados en esa jornada.</p><div class="row-acts"><button type="button" class="btn ghost" data-vj="atras">Atrás</button></div>`);
  if (rehacer || !S.E) S.E = escribir(S.R, S.otra);
  pinta(`<div class="vr-paso"><h4>El guion</h4><p class="hint">Esto es lo que dice la voz y lo que sale escrito. Cámbialo si quieres: los números y nombres vienen de lo publicado.</p>
    <ol class="vr-g">${S.E.map((e, i) => `<li><span>${esc(NOMBRE_ESC[e.tipo] || e.tipo)}${e.datos.bloque ? " · " + esc(e.datos.bloque.T.nombre) : ""}</span><textarea data-ve="${i}" rows="${Math.min(5, Math.ceil(e.texto.length / 48) + 1)}" maxlength="500">${esc(e.texto)}</textarea></li>`).join("")}</ol>
    <div class="row-acts"><button type="button" class="btn" data-vj="crear">Crear video</button><button type="button" class="btn ghost" data-vj="otra">Otra redacción</button><button type="button" class="btn ghost" data-vj="atras">Atrás</button></div></div>`);
}

// ---------- 3. crear ----------
function avance(txt, p) { const c = caja(); if (!c) return; const b = c.querySelector(".vr-bar i"), t = c.querySelector(".vr-txt"); if (b) b.style.width = Math.round(p * 100) + "%"; if (t) t.textContent = txt; }
async function crear() {
  document.querySelectorAll("#sheet [data-ve]").forEach((t) => { const e = S.E[+t.dataset.ve]; if (e && t.value.trim()) { e.texto = t.value.trim(); e.trozos = null; } });
  const ctl = new AbortController(); S.ctl = ctl; const sig = ctl.signal, ojo = () => { if (sig.aborted) throw new S.cod.Cancelado(); };
  pinta(`<div class="vr-paso vr-hace"><h4>Creando el video</h4><div class="vr-bar" role="progressbar" aria-label="Avance"><i></i></div><p class="vr-txt">Preparando…</p><p class="hint">Deja esta pantalla abierta. No se sube nada: todo se hace en tu aparato.</p><div class="row-acts"><button type="button" class="btn ghost" data-vj="cancelar">Cancelar</button></div></div>`);
  const t0 = performance.now(); let notas = [];
  try {
    // la voz, frase por frase
    const voces = [];
    let locutor = null;
    if (S.conVoz && S.locutor !== "piper") {
      try {
        avance("Poniendo la voz", .1); const textos = S.E.map((e) => e.texto);
        locutor = S.locutor === "turno" ? (await S.loc.paraGuion(textos)) || S.loc.siguiente() : S.locutor;
        const bs = await S.loc.audios(locutor, textos); bs.forEach((b, i) => { if (b) voces[i] = b; });
        const faltan = bs.filter((b) => !b).length;
        if (faltan === bs.length) { notas.push(`La voz ${S.loc.nombre(locutor)} todavía no tiene grabado este guion: el video salió con música y letreros.`); locutor = null; }
        else if (faltan) notas.push(`${faltan === 1 ? "Una frase" : faltan + " frases"} del guion ${faltan === 1 ? "salió" : "salieron"} sin voz: la voz ${S.loc.nombre(locutor)} solo dice el guion que arma la liga, y esa frase cambió o todavía no se graba.`);
      } catch (e) { if (e instanceof S.cod.Cancelado) throw e; console.warn("voz", e); voces.length = 0; locutor = null; notas.push("No se pudo poner la voz: el video salió con música y letreros."); }
    }
    if (S.conVoz && S.locutor === "piper" && S.voz.disponible()) {
      try {
        if (!(await S.voz.lista())) await S.voz.preparar((p) => avance(`Bajando la voz (una sola vez): ${Math.round(p * S.voz.PESO_MB)} de ${S.voz.PESO_MB} MB`, p * .3));
        const ac = new OfflineAudioContext(1, 1, 22050);
        for (let i = 0; i < S.E.length; i++) { ojo(); avance(`Grabando la voz: ${i + 1} de ${S.E.length}`, .3 + .2 * (i / S.E.length)); const wav = await S.voz.decir(paraVoz(S.E[i].texto)); voces[i] = await ac.decodeAudioData(await wav.arrayBuffer()); }
      } catch (e) { if (e instanceof S.cod.Cancelado) throw e; console.warn("voz", e); voces.length = 0; notas.push("No se pudo usar la voz en este aparato: el video salió con música y letreros."); }
    }
    ojo();
    // tiempos: cada escena dura lo que su voz, o lo que necesita para leerse
    let E = S.E.map((e, i) => ({ ...e, dura: Math.max(MIN[e.tipo] || 4, voces[i] ? voces[i].duration + (e.tipo === "portada" ? 1.7 : .9) : (MIN[e.tipo] || 4) + Math.min(3, e.texto.length / 70)) + (e.tipo === "resultados" ? Math.max(0, e.datos.bloque.partidos.length - 4) * .25 : 0), voz: voces[i] ? { desde: e.tipo === "portada" ? 1.25 : .45, dura: voces[i].duration } : null, buf: voces[i] }));
    const total = () => E.reduce((s, e) => s + e.dura, 0);
    for (const quita of ["ultimo", "proximos"]) if (total() > 62) E = E.filter((e) => e.tipo !== quita);
    if (total() > 62) E.forEach((e) => { if (e.buf) e.dura = Math.max(e.buf.duration + (e.tipo === "portada" ? 1.4 : .5), 2.6); }); // último recurso: menos pausa entre frases
    if (total() > 66) notas.push(`El video quedó de ${Math.round(total())} segundos porque hay mucho que contar. Si lo quieres más corto, elige una sola categoría o recorta el guion.`);
    if (total() < 30) { const k = 30 / total(); E.forEach((e) => (e.dura *= k)); }
    let t = 0; E.forEach((e) => { e.desde = t; t += e.dura; }); const dura = t;
    avance("Mezclando la música", .52);
    const { mezclar } = await import("./musica.js");
    const audio = await mezclar({ dura, voces: E.filter((e) => e.buf).map((e) => ({ buffer: e.buf, desde: e.desde + e.voz.desde })), cortes: E.slice(1).map((e) => e.desde), volumen: S.musica / 100, fondo: await (await import("./musica.js")).noticiero() }); // la pista del noticiero de Metra, cuando llegue
    ojo(); avance("Preparando los cuadros", .55);
    const [ancho, alto] = sencillo() ? [720, 1280] : [1080, 1920];
    const { preparar } = await import("./escenas-reforma.js"), dib = await preparar(S.R, E, { ancho, alto });
    try { dib.dibujar(Math.min(2.2, dura / 2)); S.poster = dib.lienzo.toDataURL("image/jpeg", .82); } catch (e) { S.poster = ""; } // la vista previa muestra la portada ya armada, no el primer cuadro vacío
    const r = await S.cod.crear({ lienzo: dib.lienzo, dibujar: dib.dibujar, dura, audio, senal: sig, avance: (p) => avance(`Armando el video: ${Math.round(p * 100)}%`, .55 + p * .45) });
    if (locutor && voces.some(Boolean)) S.loc.usada(locutor); // el siguiente video toca otra voz
    S.res = { ...r, dura, ancho, alto, seg: (performance.now() - t0) / 1000, voz: voces.some(Boolean), locutor: locutor && voces.some(Boolean) ? S.loc.nombre(locutor) : "" };
    listo(notas);
  } catch (e) {
    if (e instanceof S.cod.Cancelado) { toast("Video cancelado"); return guion(false); }
    console.error(e); sinVideo("No se pudo crear el video en este aparato.");
  } finally { S.ctl = null; }
}

// ---------- 4. listo ----------
function listo(notas) {
  if (S.url) URL.revokeObjectURL(S.url); S.url = URL.createObjectURL(S.res.blob);
  const mb = (S.res.blob.size / 1048576).toFixed(1), file = new File([S.res.blob], `resumen-${(S.R.jornada || "jornada").toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}.${S.res.ext}`, { type: S.res.blob.type });
  let menu = false; try { menu = !!navigator.canShare && navigator.canShare({ files: [file] }); } catch (e) { /* sin menú */ }
  S.file = file; S.menu = menu;
  pinta(`<div class="vr-paso vr-ok"><div class="vr-v"><video src="${S.url}"${S.poster ? ` poster="${S.poster}"` : ""} controls playsinline preload="metadata"></video></div>
    <p class="vr-dat">${Math.round(S.res.dura)} segundos · ${mb} MB · ${S.res.ancho} × ${S.res.alto}${S.res.voz ? " · con voz" + (S.res.locutor ? " " + esc(S.res.locutor) : "") : " · con música y letreros"}</p>
    ${notas.map((n) => `<p class="hint">${esc(n)}</p>`).join("")}
    <label class="vr-pub"><span>Texto de la publicación</span><textarea name="vrtexto" rows="5" maxlength="1500">${esc(publicacion(S.R, S.E))}</textarea></label>
    <div class="row-acts">${menu ? '<button type="button" class="btn" data-vj="compartir">Compartir</button>' : ""}<button type="button" class="btn${menu ? " ghost" : ""}" data-vj="guardar">Guardar video</button><button type="button" class="btn ghost" data-vj="copiar">Copiar texto</button></div>
    <p class="hint">Nada se publica solo: tú eliges dónde compartirlo. Para la página de la liga en Facebook, cambia a la página antes de publicar.</p>
    <div class="row-acts"><button type="button" class="btn ghost sm" data-vj="otravez">Hacer otro</button></div></div>`);
}
function sinVideo(motivo) {
  pinta(`<div class="vr-paso"><p>${esc(motivo)} Puedes compartir la imagen de la tabla o del goleo, como siempre.</p><div class="row-acts"><button type="button" class="btn" data-vj="imagen" data-v="tabla">Imagen de la tabla</button><button type="button" class="btn ghost" data-vj="imagen" data-v="goleo">Imagen del goleo</button></div></div>`);
}

const texto = () => (document.querySelector("#sheet [name=vrtexto]") || {}).value || "";
sheet.wireNs("v", async (k, el) => {
  if (!S) return;
  if (k === "alcance") { S.alcance = el.dataset.v; S.jornada = null; return elegir(); }
  if (k === "voz") { S.conVoz = el.checked; return; }
  if (k === "locutor") { S.locutor = el.value; if (!S.conVoz) { S.conVoz = true; const c = document.querySelector("#sheet [data-vj=voz]"); if (c) c.checked = true; } return; }
  if (k === "guion") { S.otra = 0; return guion(); }
  if (k === "otra") { S.otra++; return guion(); }
  if (k === "atras") return elegir();
  if (k === "crear") return crear();
  if (k === "cancelar") { if (S.ctl) S.ctl.abort(); return; }
  if (k === "otravez") return elegir();
  if (k === "comercial") return comercial();
  if (k === "copiar") return toast((await copyText(texto())) ? "Texto copiado" : "No se pudo copiar; selecciónalo y cópialo a mano.");
  if (k === "guardar") { const a = document.createElement("a"); a.href = S.url; a.download = S.file.name; document.body.append(a); a.click(); a.remove(); return toast("Video guardado"); }
  if (k === "compartir") { if (sinSenal()) { haySenal(); return toast("Sin internet no se puede publicar. Toca «Guardar video» y publícalo cuando tengas señal.", true); } const c = copyText(texto()); try { await navigator.share({ files: [S.file], text: texto() }); } catch (e) { if (e && e.name !== "AbortError") toast("Tu aparato no abrió el menú. Guarda el video y súbelo desde la aplicación.", true); } await c; return; }
  if (k === "imagen") { const T = S.Ts.find((t) => t.id === S.alcance) || S.Ts[0]; return (await import("../compartir.js")).abrir(el.dataset.v, T); }
}, () => {});
// La jornada y el volumen cambian sin tocar botones.
document.addEventListener("change", (e) => { const t = e.target; if (!S || !t.closest || !t.closest("#sheet .vr")) return; if (t.dataset.vj === "jornada") S.jornada = t.value; if (t.dataset.vj === "musica") S.musica = +t.value; if (t.dataset.vj === "plantilla") S.plantilla = t.value; if (t.dataset.vj === "locutor") { S.locutor = t.value; S.conVoz = true; elegir(); } });
document.addEventListener("input", (e) => { const t = e.target; if (S && t.dataset && t.dataset.vj === "musica" && t.closest("#sheet .vr")) S.musica = +t.value; });
