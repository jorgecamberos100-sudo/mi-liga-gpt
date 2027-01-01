// «Generar contenido»: se toca, se escoge Comercial o Noticiero, y el video se arma solo, distinto cada vez. La voz, el estilo, la música y de qué día es los decide la plataforma y van cambiando.
// El formato y de quién es ya vienen escogidos (vertical, toda la liga); se pueden cambiar en la misma pantalla. Al terminar se ve, se comparte o se guarda.
// Lo arma la nube (nube.js): se puede cerrar la página o apagar la pantalla y llega un aviso. Si no hay nube, lo arma este aparato. Los videos de la nube se borran solos a los siete días. Nada se publica solo.
import { esc } from "../../util.js";
import { archivo, pagina, torneos, torneo } from "../../reforma/datos.js";
import { toast, copyText } from "../../ui.js";
import * as sheet from "../../sheet.js";
import { sinSenal, haySenal } from "../../red.js";
import { Cancelado } from "../codificar.js";
import * as nube from "./nube.js";

const TX = { promo: ["Comercial de la liga", "Lo que sigue, listo para redes", "Creando el comercial"], noticias: ["Noticiero de la liga", "Lo mejor de la jornada", "Creando el noticiero"] };
const QUE = (t) => (t === "noticias" ? "noticiero" : "comercial");
let S = null;
const caja = () => document.querySelector("#sheet .vr.vk"), pinta = (h) => { const c = caja(); if (c) { c.innerHTML = h; const b = c.closest(".cl-body, .sp"); if (b) b.scrollTop = 0; } };
const minutos = (s) => (s < 50 ? "menos de un minuto" : s < 95 ? "un minuto" : `${Math.round(s / 60)} minutos`);
const estilos = async () => (await import("../../asistente/flotante.js")).estilo();
// Lo que la liga tiene publicado, tal como lo ve cualquiera
export const datosLiga = async () => { const L = { ...(await archivo()), pag: await pagina().catch(() => ({})) }, Ts = (await Promise.all((await torneos()).map((t) => torneo(t.id).catch(() => null)))).filter(Boolean); return { L, Ts }; };

// tipo: "menu" (el botón «Generar contenido»), directo "promo" / "noticias", o "semana" («Mi semana», semana.js)
export async function abrir(tipo = "menu") {
  const deNube = /^video:(.+)$/.exec(tipo); if (S && S.ctl && !deNube) { if (tipo === "menu") { await hoja(S.tipo); pintaObra(S); return; } S.ctl.abort(); } // uno a la vez; si ya se está armando uno, se vuelve a él
  if (tipo === "semana") { S = null; return (await import("./semana.js")).abrir(await datosLiga()); }
  const menu = !TX[tipo] && !deNube; if (menu && S && S.hecho && !S.visto) { await hoja(S.tipo); return listo(S); } // terminó con la hoja cerrada
  S = { tipo: menu || deNube ? "promo" : tipo, url: null, ctl: null, formato: "vertical", division: null }; await hoja(menu ? null : S.tipo); return deNube ? deLaNube(deNube[1]) : menu ? elegir() : crear();
}
async function hoja(tipo) { await estilos(); sheet.open(tipo ? TX[tipo][0] : "Generar contenido", tipo ? TX[tipo][1] : "Se arma solo y cada vez sale distinto", `<div class="vr vk"><p class="hint">Leyendo los datos de la liga…</p></div>`); }

// ---------- qué se quiere: Comercial o Noticiero. Se toca y se genera ----------
const chips = (k, lista, val, aria) => `<div class="vr-chips" role="radiogroup" aria-label="${aria}">${lista.map(([v, n]) => `<button type="button" role="radio" aria-checked="${String(v ?? "") === String(val ?? "")}" data-gj="${k}" data-v="${esc(v ?? "")}">${esc(n)}</button>`).join("")}</div>`;
async function elegir() {
  const yo = S; try { if (!S.L) Object.assign(S, await datosLiga()); } catch (e) { console.error(e); return aviso("No se pudieron leer los datos de la liga. Revisa tu internet.", "Volver a intentar", "menu"); }
  const { que } = await import("./director.js"); if (S !== yo || !caja()) return; if (S.division && !S.Ts.some((t) => t.id === S.division)) S.division = null; const Q = que(S.L, S.Ts, { division: S.division, ahora: Date.now() });
  pinta(`<section class="vr-paso vr-dos"><button type="button" class="btn vr-g" data-gj="promo"${Q.promo ? "" : " disabled"}><b>Comercial</b><small>${Q.promo ? `Anuncia ${esc(Q.promo.titv)}` : "Todavía no hay partidos por jugar"}</small></button>
      <button type="button" class="btn vr-g" data-gj="noticias"${Q.noticias ? "" : " disabled"}><b>Noticiero</b><small>${Q.noticias ? `Lo mejor de ${esc(Q.noticias.jornada.voz || "la jornada")}` : "Todavía no hay resultados"}</small></button></section>
    <section class="vr-paso vr-ya">${chips("formato", [["vertical", "Vertical"], ["horizontal", "Horizontal"]], S.formato, "Formato del video")}${chips("division", [[null, "Toda la liga"], ...S.Ts.map((t) => [t.id, t.nombre])], S.division, "De qué división")}</section><section class="vr-paso vr-nube" hidden></section>`);
  const N = await nube.estado(), c = caja() && caja().querySelector(".vr-nube"), V = N ? N.videos.filter((v) => v.estado !== "fallo" && !(v.info || {}).publica).slice(0, 6) : []; if (S !== yo || !c || !V.length) return; // los que ya están hechos o se están armando
  c.innerHTML = `<h4>Tus videos</h4><ul class="vs-l">${V.map((v) => `<li class="vs-i">${v.info.poster && v.estado === "listo" ? `<img src="${v.info.poster}" alt="">` : "<i>···</i>"}<time>${esc(cuando(v.creado))}</time><b>${esc(v.info.titulo ? `${v.info.tipo === "noticias" ? "Noticiero" : "Comercial"}: ${v.info.titulo.toLowerCase()}` : v.info.tipo === "noticias" ? "Noticiero" : "Comercial")}</b><small>${v.estado === "listo" ? `${Math.round(v.info.dura)} segundos · ${v.info.formato}` : "Armándose…"}</small><div class="row-acts"><button type="button" class="btn sm${v.estado === "listo" ? "" : " ghost"}" data-gj="nube" data-v="${esc(v.id)}">${v.estado === "listo" ? "Ver y compartir" : "Ver avance"}</button></div></li>`).join("")}</ul><p class="hint">Se guardan siete días.</p>`; c.hidden = false;
}
const cuando = (ms) => { const d = new Date(ms), h = new Date(), m = d.toLocaleTimeString("es-MX", { hour: "numeric", minute: "2-digit" }); return d.toDateString() === h.toDateString() ? `Hoy, ${m}` : `${d.toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long" }).replace(/^./, (c) => c.toUpperCase())}, ${m}`; };

// Lo que se ve mientras se arma. En la nube ya no hace falta la pantalla; en el aparato, sí
function pintaObra(s) {
  const n = s.enNube; pinta(`<div class="vr-paso vr-hace"><h4>${TX[s.tipo][2]}</h4><div class="vr-bar" role="progressbar" aria-label="Avance" aria-valuemin="0" aria-valuemax="100"><i></i></div><p class="vr-txt" aria-live="polite">${n ? "Empezando…" : "Leyendo los datos de la liga…"}</p>
    <p class="hint">${n ? `Ya puedes cerrar la página o apagar la pantalla: el video se sigue armando.${nube.avisa() ? " Te avisamos cuando esté." : ""}` : n === false ? "Deja esta pantalla abierta: este se arma en tu aparato. No se sube nada y no cuesta." : "Un momento…"}</p>
    <div class="row-acts">${n && nube.sePuedeAvisar() && !nube.avisa() && Notification.permission !== "denied" ? '<button type="button" class="btn" data-gj="avisame">Avisarme cuando esté</button>' : ""}<button type="button" class="btn ghost" data-gj="cancelar">Cancelar</button></div></div>`); if (s.ult) avance(...s.ult);
}
async function crear() {
  const yo = S, ctl = new AbortController(); S.ctl = ctl; S.enNube = undefined; S.ult = null; S.hecho = null; S.visto = false; pintaObra(S); const permiso = nube.avisa() || (nube.sePuedeAvisar() && Notification.permission === "default") ? nube.avisame() : null; // se pide una sola vez, al tocar el botón
  globalThis.__estudio = (globalThis.__estudio || 0) + 1; // el video automático de la jornada espera mientras tanto
  try {
    if (!S.L) Object.assign(yo, await datosLiga()); if (ctl.signal.aborted) throw new Cancelado(); let r = null;
    const q = (await import("./director.js")).que(yo.L, yo.Ts, { division: yo.division }); if (yo.tipo === "promo" && !q.promo) throw new Error("SIN_PARTIDOS"); if (yo.tipo === "noticias" && !q.noticias) throw new Error("SIN_RESULTADOS");
    const t = await nube.pide({ L: yo.L, Ts: yo.Ts, tipo: yo.tipo, formato: yo.formato, division: yo.division, escudo: yo.L.escudo || null });
    if (t) { yo.enNube = t.id; if (S === yo) pintaObra(yo); if (permiso) permiso.then(() => S === yo && yo.ctl && pintaObra(yo)); r = await sigueNube(yo, ctl, t.id); if (ctl.signal.aborted) throw new Cancelado(); }
    if (!r) { // sin nube, o la nube no pudo: aquí mismo
      yo.enNube = false; yo.ult = null; if (S === yo) pintaObra(yo); const { hacer } = await import("./director.js"); r = await hacer({ L: yo.L, Ts: yo.Ts, tipo: yo.tipo, formato: yo.formato, division: yo.division, senal: ctl.signal, escudo: yo.L.escudo || null, avance }); if (document.hidden || !caja()) nube.avisoLocal(`Tu ${QUE(yo.tipo)} está listo`, "Tócalo para verlo y compartirlo."); }
    if (S !== yo) return; S.ctl = null; S.hecho = r; if (caja()) listo(S); else toast(`Tu ${QUE(yo.tipo)} está listo. Ábrelo en «Generar contenido».`);
  } catch (e) {
    if (e instanceof Cancelado) { if (S === yo) { S.ctl = null; aviso("Lo detuviste antes de terminar.", "Volver a crearlo"); } return; }
    console.error(e); if (S !== yo) return; S.ctl = null;
    if (e.message === "SIN_PARTIDOS") return aviso("La liga todavía no tiene publicado lo que sigue. Pon los próximos partidos con su fecha, o las fechas de la liguilla en el calendario, y vuelve a tocar el botón.");
    if (e.message === "SIN_RESULTADOS") return aviso("Todavía no hay una jornada con resultados. Captura los marcadores y vuelve a tocar el botón.");
    if (e.message === "NO_BAJO") return aviso(`Tu ${QUE(yo.tipo)} ya está armado, pero no alcanzó a bajar. Revisa tu internet y ábrelo en «Tus videos».`, "Ver tus videos", "menu");
    aviso(sinSenal() ? "Sin internet no se pudieron bajar las piezas del video. Ábrelo una vez con señal y después funciona también sin ella." : "No se pudo crear el video en este aparato.", "Volver a intentar");
  } finally { globalThis.__estudio--; }
}
async function sigueNube(yo, ctl, id) { const t = await nube.espera(id, (v) => S === yo && avance(v.estado === "fila" ? "Espera su turno" : v.texto || "Empezando", v.avance || .01), ctl.signal); if (!t || ctl.signal.aborted) return null; const baja = (x) => S === yo && avance(`Trayendo el video: ${Math.round(x * 100)}%`, .9 + x / 10); baja(0); return nube.trae(t, yo.L, baja).catch((e) => { throw Object.assign(new Error("NO_BAJO"), { cause: e }); }); }
// Uno que ya se pidió: el del aviso, o el que se escogió en la lista
async function deLaNube(id) {
  const yo = S, ctl = new AbortController(); S.ctl = ctl; S.enNube = id; const t = await nube.uno(id); if (S !== yo) return; if (!t || !t.ok || t.estado === "fallo") { S.ctl = null; return aviso(sinSenal() ? "Sin internet no se puede traer el video." : "Ese video ya no está. Los videos se guardan siete días.", "Generar otro", "menu"); }
  S.tipo = t.info.tipo; S.formato = t.info.formato; S.division = t.info.division; await hoja(S.tipo); pintaObra(S); try { const r = await sigueNube(yo, ctl, id); if (S !== yo) return; S.ctl = null; if (ctl.signal.aborted) return elegir(); if (!r) return aviso("No se pudo armar.", "Volver a intentar", "otro"); S.hecho = r; if (caja()) listo(S); } catch (e) { console.error(e); if (S === yo) { S.ctl = null; aviso("No llegó el video. Revisa tu internet.", "Volver a intentar", "menu"); } }
}
// El video terminado
function listo(s) {
  const r = s.hecho; s.visto = true; if (s.url) URL.revokeObjectURL(s.url); s.url = URL.createObjectURL(r.blob);
  const lim = (x) => String(x).toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""), file = new File([r.blob], `${QUE(s.tipo)}-${lim(r.titulo)}.${r.ext}`, { type: r.blob.type }); let menu = false; try { menu = !!navigator.canShare && navigator.canShare({ files: [file] }); } catch (e) { /* sin menú */ }
  s.file = file;
  pinta(`<div class="vr-paso vr-ok"><div class="vr-v${r.ancho > r.alto ? " vr-ancho" : ""}"><video src="${s.url}" poster="${r.poster}" controls playsinline preload="metadata"></video></div>
      <p class="vr-dat">${Math.round(r.dura)} segundos · ${(r.blob.size / 1048576).toFixed(1)} MB</p>
      ${r.sinVoz ? `<p class="hint">${r.sinVoz === 1 ? "Una frase salió" : r.sinVoz + " frases salieron"} sin voz porque todavía no se graba. En pantalla sí se lee.</p>` : ""}${r.audio ? "" : `<p class="hint">Este navegador no pudo ponerle sonido. Ábrelo en Chrome para que salga con voz y música.</p>`}
      <div class="row-acts">${menu ? '<button type="button" class="btn" data-gj="compartir">Compartir</button>' : ""}<button type="button" class="btn${menu ? " ghost" : ""}" data-gj="guardar">Guardar video</button></div>
      <div class="row-acts"><button type="button" class="btn ghost" data-gj="otro">Crear otro diferente</button><button type="button" class="btn ghost" data-gj="copiar">Copiar texto</button></div>
      <label class="vr-pub"><span>Texto de la publicación</span><textarea name="vktexto" rows="6" maxlength="3000">${esc(r.texto)}</textarea></label>
      <p class="hint">Nada se publica solo: tú eliges dónde compartirlo.</p></div>`);
}
const aviso = (t, b, k = "otro") => pinta(`<div class="vr-paso"><p>${esc(t)}</p>${b ? `<div class="row-acts"><button type="button" class="btn" data-gj="${k}">${esc(b)}</button></div>` : ""}</div>`);
function avance(txt, p, falta) { if (S) S.ult = [txt, p, falta]; const c = caja(); if (!c) return; /* con la hoja cerrada se sigue armando */ const b = c.querySelector(".vr-bar"), t = c.querySelector(".vr-txt"); if (b) { b.firstChild.style.width = Math.round(p * 100) + "%"; b.setAttribute("aria-valuenow", Math.round(p * 100)); } if (t) t.textContent = txt + (falta > 8 ? `. Falta${falta < 95 ? "" : "n"} ${minutos(falta)}` : ""); }

const texto = () => (document.querySelector("#sheet [name=vktexto]") || {}).value || "";
sheet.wireNs("g", async (k, el) => {
  if (!S) return;
  if (k === "formato" || k === "division") { S[k] = el.dataset.v || (k === "formato" ? "vertical" : null); return elegir(); }
  if (k === "menu") return elegir();
  if (k === "promo" || k === "noticias") { S.tipo = k; return crear(); }
  if (k === "cancelar") { if (S.ctl) S.ctl.abort(); if (S.enNube) nube.borra(S.enNube); return; }
  if (k === "avisame") { const r = await nube.avisame(); if (S && S.ctl) pintaObra(S); return toast(r === "si" ? "Listo: te avisamos cuando esté" : r === "no" ? "Los avisos están bloqueados para esta página. Se prenden en los permisos del navegador." : "Este navegador no deja mandar avisos. El video queda en «Generar contenido».", r !== "si"); }
  if (k === "nube") { const id = el.dataset.v; if (S.ctl) S.ctl.abort(); return deLaNube(id); }
  if (k === "otro") return crear();
  if (k === "copiar") return toast((await copyText(texto())) ? "Texto copiado" : "No se pudo copiar; selecciónalo y cópialo a mano.");
  if (k === "guardar") { const a = document.createElement("a"); a.href = S.url; a.download = S.file.name; document.body.append(a); a.click(); a.remove(); return toast("Video guardado"); }
  if (k === "compartir") { if (sinSenal()) { haySenal(); return toast("Sin internet no se puede publicar. Toca «Guardar video» y publícalo cuando tengas señal.", true); } const c = copyText(texto()); try { await navigator.share({ files: [S.file], text: texto() }); } catch (e) { if (e && e.name !== "AbortError") toast("Tu aparato no abrió el menú. Guarda el video y súbelo desde la aplicación.", true); } await c; }
}, () => {});
