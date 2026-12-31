// «Generar contenido»: un solo botón para todo lo que la liga publica. Se escoge el formato y de quién es, y de ahí salen el comercial, el noticiero, las tablas y la semana programada.
// Cada video se arma solo y distinto; al terminar se ve, se comparte, se guarda o se programa.
// Nada se publica solo y nada se guarda en la nube.
import { esc } from "../../util.js";
import { archivo, pagina, torneos, torneo } from "../../reforma/datos.js";
import { toast, copyText } from "../../ui.js";
import * as sheet from "../../sheet.js";
import { sinSenal, haySenal } from "../../red.js";
import { Cancelado } from "../codificar.js";

const TX = { promo: ["Comercial de la liga", "Lo que sigue, listo para redes", "Creando el comercial"], noticias: ["Noticiero de la liga", "El top 10 de la jornada", "Creando el noticiero"] };
let S = null;
const caja = () => document.querySelector("#sheet .vr.vk"), pinta = (h) => { const c = caja(); if (c) { c.innerHTML = h; const b = c.closest(".cl-body, .sp"); if (b) b.scrollTop = 0; } };
const minutos = (s) => (s < 50 ? "menos de un minuto" : s < 95 ? "un minuto" : `${Math.round(s / 60)} minutos`);
const estilos = async () => (await import("../../asistente/flotante.js")).estilo();
// Lo que la liga tiene publicado, tal como lo ve cualquiera
export const datosLiga = async () => { const L = { ...(await archivo()), pag: await pagina().catch(() => ({})) }, Ts = (await Promise.all((await torneos()).map((t) => torneo(t.id).catch(() => null)))).filter(Boolean); return { L, Ts }; };

// tipo: "menu" (el botón «Generar contenido»), o directo "promo" / "noticias". alcance: el torneo desde donde se tocó, para que ya salga escogido.
export async function abrir(tipo = "menu", alcance = null) {
  if (S && S.ctl) S.ctl.abort(); // solo uno a la vez
  await estilos(); const menu = !TX[tipo]; S = { tipo: menu ? "promo" : tipo, url: null, ctl: null, formato: "vertical", division: alcance && alcance !== "liga" ? alcance : null, dia: null, estilo: null, menu };
  sheet.open(menu ? "Generar contenido" : TX[tipo][0], menu ? "Para tus redes y tu página" : TX[tipo][1], `<div class="vr vk"><p class="hint">Leyendo los datos de la liga…</p></div>`); return menu ? elegir() : crear();
}

// ---------- el menú: formato, de quién, y qué se quiere hacer ----------
const VOCES = [["c", "Opción C · La voz oficial sola", "Una sola voz cuenta todo el noticiero."], ["b", "Opción B · La voz oficial abre y cierra", "Las noticias las cuentan dos de las tres voces."], ["a", "Opción A · Las tres voces de siempre", "Dos por noticiero, y cambian de un video a otro."]];
const chips = (k, lista, val, aria) => `<div class="vr-chips" role="radiogroup" aria-label="${aria}">${lista.map(([v, n]) => `<button type="button" role="radio" aria-checked="${String(v ?? "") === String(val ?? "")}" data-gj="${k}" data-v="${esc(v ?? "")}">${esc(n)}</button>`).join("")}</div>`;
async function elegir() {
  const yo = S; try { if (!S.L) Object.assign(S, await datosLiga()); } catch (e) { console.error(e); return aviso("No se pudieron leer los datos de la liga. Revisa tu internet.", null, "menu"); }
  const [{ que, modoVoz }, { hayDatos }] = await Promise.all([import("./director.js"), import("../../compartir.js")]); if (S !== yo || !caja()) return;
  if (S.division && !S.Ts.some((t) => t.id === S.division)) S.division = null; const Q = que(S.L, S.Ts, { division: S.division, ahora: Date.now(), formato: S.formato }), T = S.Ts.find((t) => t.id === S.division) || S.Ts[0], modo = modoVoz(), de = S.division ? T.nombre : "toda la liga";
  if (S.dia && !Q.dias.some((d) => d.clave === S.dia)) S.dia = null; if (S.estilo && !Q.estilos.some((e) => e[0] === S.estilo)) S.estilo = null;
  pinta(`<section class="vr-paso"><h4>Formato</h4>${chips("formato", [["vertical", "Vertical"], ["horizontal", "Horizontal"]], S.formato, "Formato del video")}<p class="hint">${S.formato === "vertical" ? "Para historias, reels y TikTok." : "Para Facebook, YouTube y la página web."}</p></section>
    <section class="vr-paso"><h4>¿De quién?</h4>${chips("division", [[null, "Toda la liga"], ...S.Ts.map((t) => [t.id, t.nombre])], S.division, "De qué división")}</section>
    <section class="vr-paso vr-tarj"><h4>Comercial</h4><p>${Q.promo ? `Anuncia lo que sigue: ${esc(Q.promo.titulo.toLowerCase())}, de ${esc(de)}.` : "Todavía no hay partidos ni fechas por jugar publicados."}</p>
      ${Q.promo ? `<label class="vr-pub"><span>Estilo</span><select data-gc="estilo"><option value="">El que toca (cambia solo)</option>${Q.estilos.map(([k, n]) => `<option value="${k}"${k === S.estilo ? " selected" : ""}>${esc(n)}</option>`).join("")}</select></label>` : ""}
      <div class="row-acts"><button type="button" class="btn" data-gj="promo"${Q.promo ? "" : " disabled"}>Generar comercial</button></div></section>
    <section class="vr-paso vr-tarj"><h4>Noticiero Top 10</h4><p>${Q.noticias ? `Lo más importante de ${esc((Q.noticias.jornada.titulo || "la jornada").toLowerCase())}, de ${esc(de)}, contado del ${Q.noticias.lista.length} al 1.` : "Todavía no hay una jornada con resultados."}</p>
      ${Q.dias.length > 1 ? `<label class="vr-pub"><span>Qué partidos</span><select data-gc="dia"><option value="">Toda la jornada</option>${Q.dias.map((d) => `<option value="${esc(d.clave)}"${d.clave === S.dia ? " selected" : ""}>Solo ${esc(String(d.titulo).toLowerCase())}</option>`).join("")}</select></label>` : ""}
      <details class="vr-voces"><summary>Voz: ${esc(VOCES.find((v) => v[0] === modo)[1])}</summary>${VOCES.map(([v, n, d]) => `<div class="vr-voz"><label class="vr-sw"><input type="radio" name="gvoz" value="${v}" data-gc="voz"${v === modo ? " checked" : ""}><span><b>${esc(n)}</b><small>${esc(d)}</small></span></label><audio controls preload="none" src="data/estudio/muestras/${v}.m4a" aria-label="Muestra de la ${esc(n)}"></audio></div>`).join("")}</details>
      <div class="row-acts"><button type="button" class="btn" data-gj="noticias"${Q.noticias ? "" : " disabled"}>Generar noticiero</button></div></section>
    <section class="vr-paso vr-tarj"><h4>Tablas para compartir</h4><p>La imagen de ${esc(T ? T.nombre : "la división")}, con el escudo de la liga.${S.division ? "" : " Escoge arriba otra división para cambiarla."}</p>
      <div class="row-acts"><button type="button" class="btn ghost" data-gj="tabla"${hayDatos("tabla", T) ? "" : " disabled"}>Tabla general</button><button type="button" class="btn ghost" data-gj="goleo"${hayDatos("goleo", T) ? "" : " disabled"}>Goleadores</button><button type="button" class="btn ghost" data-gj="resumen">Video resumen</button></div></section>
    <section class="vr-paso vr-tarj"><h4>Mi semana</h4><p>Te recomienda qué publicar y qué día, arma los videos juntos y los deja listos para Facebook, Instagram y TikTok.</p><div class="row-acts"><button type="button" class="btn" data-gj="semana">Programar mi semana</button></div></section>`);
}
document.addEventListener("change", async (e) => { const t = e.target.closest && e.target.closest("#sheet [data-gc]"); if (!t || !S) return; const k = t.dataset.gc; if (k === "voz") { (await import("./director.js")).modoVoz(t.value); const s = t.closest("details").querySelector("summary"); s.textContent = "Voz: " + VOCES.find((v) => v[0] === t.value)[1]; } else S[k] = t.value || null; });
document.addEventListener("play", (e) => { if (e.target.matches && e.target.matches("#sheet audio")) document.querySelectorAll("#sheet audio").forEach((a) => a !== e.target && a.pause()); }, true); // solo una muestra a la vez

async function crear() {
  const yo = S, ctl = new AbortController(); S.ctl = ctl;
  pinta(`<div class="vr-paso vr-hace"><h4>${TX[S.tipo][2]}</h4><div class="vr-bar" role="progressbar" aria-label="Avance" aria-valuemin="0" aria-valuemax="100"><i></i></div><p class="vr-txt" aria-live="polite">Leyendo los datos de la liga…</p><p class="hint">Deja esta pantalla abierta. No se sube nada: todo se hace en tu aparato, sin costo.</p><div class="row-acts"><button type="button" class="btn ghost" data-gj="cancelar">Cancelar</button></div></div>`);
  globalThis.__estudio = (globalThis.__estudio || 0) + 1; // el video automático de la jornada espera mientras tanto
  try {
    if (!S.L) Object.assign(yo, await datosLiga()); const { hacer } = await import("./director.js");
    if (ctl.signal.aborted) throw new Cancelado();
    const r = await hacer({ L: yo.L, Ts: yo.Ts, tipo: yo.tipo, formato: yo.formato, division: yo.division, dia: yo.tipo === "noticias" ? yo.dia : null, estilo: yo.tipo === "promo" ? yo.estilo : null, senal: ctl.signal, escudo: yo.L.escudo || null, avance });
    if (S !== yo) return; if (S.url) URL.revokeObjectURL(S.url); S.url = URL.createObjectURL(r.blob);
    const lim = (x) => String(x).toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""), file = new File([r.blob], `${S.tipo === "noticias" ? "noticiero" : "comercial"}-${lim(r.titulo)}.${r.ext}`, { type: r.blob.type }); let menu = false; try { menu = !!navigator.canShare && navigator.canShare({ files: [file] }); } catch (e) { /* sin menú */ }
    S.file = file; S.hecho = r; S.ctl = null;
    pinta(`<div class="vr-paso vr-ok"><div class="vr-v${r.ancho > r.alto ? " vr-ancho" : ""}"><video src="${S.url}" poster="${r.poster}" controls playsinline preload="metadata"></video></div>
      <p class="vr-dat">${Math.round(r.dura)} segundos · ${(r.blob.size / 1048576).toFixed(1)} MB · estilo «${esc(r.nombre)}»</p>
      ${r.sinVoz ? `<p class="hint">${r.sinVoz === 1 ? "Una frase salió" : r.sinVoz + " frases salieron"} sin voz porque todavía no se graba. En pantalla sí se lee.</p>` : ""}${r.audio ? "" : `<p class="hint">Este navegador no pudo ponerle sonido. Ábrelo en Chrome para que salga con voz y música.</p>`}
      <div class="row-acts">${menu ? '<button type="button" class="btn" data-gj="compartir">Compartir</button>' : ""}<button type="button" class="btn${menu ? " ghost" : ""}" data-gj="guardar">Guardar video</button></div>
      <div class="row-acts"><button type="button" class="btn ghost" data-gj="otro">Crear otro diferente</button><button type="button" class="btn ghost" data-gj="copiar">Copiar texto</button></div>
      <div class="row-acts"><button type="button" class="btn ghost" data-gj="programar">Programar para otro día</button><button type="button" class="btn ghost" data-gj="menu">Generar otra cosa</button></div>
      <label class="vr-pub"><span>Texto de la publicación</span><textarea name="vktexto" rows="6" maxlength="3000">${esc(r.texto)}</textarea></label>
      <p class="hint">Nada se publica solo: tú eliges dónde compartirlo.</p></div>`);
  } catch (e) {
    if (e instanceof Cancelado) { if (S === yo) { S.ctl = null; aviso("Lo detuviste antes de terminar.", "Volver a crearlo"); } return; }
    console.error(e); if (S !== yo) return; S.ctl = null;
    if (e.message === "SIN_PARTIDOS") return aviso("La liga todavía no tiene publicado lo que sigue. Pon los próximos partidos con su fecha, o las fechas de la liguilla en el calendario, y vuelve a tocar el botón.");
    if (e.message === "SIN_RESULTADOS") return aviso("Todavía no hay una jornada con resultados. Captura los marcadores y vuelve a tocar el botón.");
    aviso(sinSenal() ? "Sin internet no se pudieron bajar las piezas del video. Ábrelo una vez con señal y después funciona también sin ella." : "No se pudo crear el video en este aparato.", "Volver a intentar");
  } finally { globalThis.__estudio--; }
}
const aviso = (t, b, k = "otro") => pinta(`<div class="vr-paso"><p>${esc(t)}</p><div class="row-acts">${b ? `<button type="button" class="btn" data-gj="${k}">${esc(b)}</button>` : ""}<button type="button" class="btn ghost" data-gj="menu">Volver a Generar contenido</button></div></div>`);
function avance(txt, p, falta) { const c = caja(); if (!c) { if (S && S.ctl) S.ctl.abort(); return; } const b = c.querySelector(".vr-bar"), t = c.querySelector(".vr-txt"); if (b) { b.firstChild.style.width = Math.round(p * 100) + "%"; b.setAttribute("aria-valuenow", Math.round(p * 100)); } if (t) t.textContent = txt + (falta > 8 ? `. Falta${falta < 95 ? "" : "n"} ${minutos(falta)}` : ""); }

const texto = () => (document.querySelector("#sheet [name=vktexto]") || {}).value || "";
sheet.wireNs("g", async (k, el) => {
  if (!S) return;
  if (k === "formato" || k === "division") { S[k] = el.dataset.v || (k === "formato" ? "vertical" : null); return elegir(); }
  if (k === "menu") { const { formato, division } = S; await abrir("menu", division); if (S && formato !== "vertical") { S.formato = formato; return elegir(); } return; }
  if (k === "promo" || k === "noticias") { S.tipo = k; return crear(); }
  if (k === "tabla" || k === "goleo") return (await import("../../compartir.js")).abrir(k, S.Ts.find((t) => t.id === S.division) || S.Ts[0]);
  if (k === "resumen") return (await import("../index.js")).abrir({ alcance: S.division || "liga" });
  if (k === "semana") return (await import("./semana.js")).abrir({ L: S.L, Ts: S.Ts });
  if (k === "programar") return (await import("./semana.js")).guarda({ tipo: S.tipo, formato: S.formato, division: S.division, dia: S.dia, estilo: S.estilo, hecho: { ...S.hecho, texto: texto() }, archivo: S.file.name }, { L: S.L, Ts: S.Ts });
  if (k === "cancelar") { if (S.ctl) S.ctl.abort(); return; }
  if (k === "otro") return crear();
  if (k === "copiar") return toast((await copyText(texto())) ? "Texto copiado" : "No se pudo copiar; selecciónalo y cópialo a mano.");
  if (k === "guardar") { const a = document.createElement("a"); a.href = S.url; a.download = S.file.name; document.body.append(a); a.click(); a.remove(); return toast("Video guardado"); }
  if (k === "compartir") { if (sinSenal()) { haySenal(); return toast("Sin internet no se puede publicar. Toca «Guardar video» y publícalo cuando tengas señal.", true); } const c = copyText(texto()); try { await navigator.share({ files: [S.file], text: texto() }); } catch (e) { if (e && e.name !== "AbortError") toast("Tu aparato no abrió el menú. Guarda el video y súbelo desde la aplicación.", true); } await c; }
}, () => {});
