// «Generar contenido»: se toca, se escoge Comercial o Noticiero, y el video se arma solo, distinto cada vez. La voz, el estilo, la música y de qué día es los decide la plataforma y van cambiando.
// El formato y de quién es ya vienen escogidos (vertical, toda la liga); se pueden cambiar en la misma pantalla. Al terminar se ve, se comparte o se guarda.
// Nada se publica solo y nada se guarda en la nube.
import { esc } from "../../util.js";
import { archivo, pagina, torneos, torneo } from "../../reforma/datos.js";
import { oficiales } from "../../reforma/oficiales.js";
import { toast, copyText } from "../../ui.js";
import * as sheet from "../../sheet.js";
import { sinSenal, haySenal } from "../../red.js";
import { Cancelado } from "../codificar.js";

const TX = { promo: ["Comercial de la liga", "Lo que sigue, listo para redes", "Creando el comercial"], noticias: ["Noticiero de la liga", "Lo mejor de la jornada", "Creando el noticiero"] };
let S = null;
const caja = () => document.querySelector("#sheet .vr.vk"), pinta = (h) => { const c = caja(); if (c) { c.innerHTML = h; const b = c.closest(".cl-body, .sp"); if (b) b.scrollTop = 0; } };
const minutos = (s) => (s < 50 ? "menos de un minuto" : s < 95 ? "un minuto" : `${Math.round(s / 60)} minutos`);
const estilos = async () => (await import("../../asistente/flotante.js")).estilo();
// Lo que la liga tiene publicado, tal como lo ve cualquiera
export const datosLiga = async () => { const L = { ...(await archivo()), pag: await pagina().catch(() => ({})) }, Ts = (await Promise.all((await torneos()).map((t) => torneo(t.id).catch(() => null)))).filter(Boolean); return { L, Ts }; };

// tipo: "menu" (el botón «Generar contenido»), directo "promo" / "noticias", o "semana" («Mi semana», semana.js)
export async function abrir(tipo = "menu") {
  if (S && S.ctl) S.ctl.abort(); // solo uno a la vez
  if (tipo === "semana") { S = null; return (await import("./semana.js")).abrir(await datosLiga()); }
  await estilos(); const menu = !TX[tipo]; S = { tipo: menu ? "promo" : tipo, url: null, ctl: null, formato: "vertical", division: null };
  sheet.open(menu ? "Generar contenido" : TX[tipo][0], menu ? "Se arma solo y cada vez sale distinto" : TX[tipo][1], `<div class="vr vk"><p class="hint">Leyendo los datos de la liga…</p></div>`); return menu ? elegir() : crear();
}

// ---------- qué se quiere: Comercial o Noticiero. Se toca y se genera ----------
const chips = (k, lista, val, aria) => `<div class="vr-chips" role="radiogroup" aria-label="${aria}">${lista.map(([v, n]) => `<button type="button" role="radio" aria-checked="${String(v ?? "") === String(val ?? "")}" data-gj="${k}" data-v="${esc(v ?? "")}">${esc(n)}</button>`).join("")}</div>`;
async function elegir() {
  const yo = S; try { if (!S.L) Object.assign(S, await datosLiga()); } catch (e) { console.error(e); return aviso("No se pudieron leer los datos de la liga. Revisa tu internet.", "Volver a intentar", "menu"); }
  const { que } = await import("./director.js"); if (S !== yo || !caja()) return; if (S.division && !S.Ts.some((t) => t.id === S.division)) S.division = null; const Q = que(S.L, S.Ts, { division: S.division, ahora: Date.now() });
  pinta(`<section class="vr-paso vr-dos"><button type="button" class="btn vr-g" data-gj="promo"${Q.promo ? "" : " disabled"}><b>Comercial</b><small>${Q.promo ? `Anuncia ${esc(Q.promo.titv)}` : "Todavía no hay partidos por jugar"}</small></button>
      <button type="button" class="btn vr-g" data-gj="noticias"${Q.noticias ? "" : " disabled"}><b>Noticiero</b><small>${Q.noticias ? `Lo mejor de ${esc(Q.noticias.jornada.voz || "la jornada")}` : "Todavía no hay resultados"}</small></button></section>
    <section class="vr-paso vr-ya">${chips("formato", [["vertical", "Vertical"], ["horizontal", "Horizontal"]], S.formato, "Formato del video")}${chips("division", [[null, "Toda la liga"], ...oficiales(S.Ts).map((t) => [t.id, t.nombre])], S.division, "De qué división")}</section>`);
}

async function crear() {
  const yo = S, ctl = new AbortController(); S.ctl = ctl;
  pinta(`<div class="vr-paso vr-hace"><h4>${TX[S.tipo][2]}</h4><div class="vr-bar" role="progressbar" aria-label="Avance" aria-valuemin="0" aria-valuemax="100"><i></i></div><p class="vr-txt" aria-live="polite">Leyendo los datos de la liga…</p><p class="hint">Deja esta pantalla abierta. No se sube nada: todo se hace en tu aparato, sin costo.</p><div class="row-acts"><button type="button" class="btn ghost" data-gj="cancelar">Cancelar</button></div></div>`);
  globalThis.__estudio = (globalThis.__estudio || 0) + 1; // el video automático de la jornada espera mientras tanto
  try {
    if (!S.L) Object.assign(yo, await datosLiga()); const { hacer } = await import("./director.js");
    if (ctl.signal.aborted) throw new Cancelado();
    const r = await hacer({ L: yo.L, Ts: yo.Ts, tipo: yo.tipo, formato: yo.formato, division: yo.division, senal: ctl.signal, escudo: yo.L.escudo || null, avance });
    if (S !== yo) return; if (S.url) URL.revokeObjectURL(S.url); S.url = URL.createObjectURL(r.blob);
    const lim = (x) => String(x).toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""), file = new File([r.blob], `${S.tipo === "noticias" ? "noticiero" : "comercial"}-${lim(r.titulo)}.${r.ext}`, { type: r.blob.type }); let menu = false; try { menu = !!navigator.canShare && navigator.canShare({ files: [file] }); } catch (e) { /* sin menú */ }
    S.file = file; S.hecho = r; S.ctl = null;
    pinta(`<div class="vr-paso vr-ok"><div class="vr-v${r.ancho > r.alto ? " vr-ancho" : ""}"><video src="${S.url}" poster="${r.poster}" controls playsinline preload="metadata"></video></div>
      <p class="vr-dat">${Math.round(r.dura)} segundos · ${(r.blob.size / 1048576).toFixed(1)} MB</p>
      ${r.sinVoz ? `<p class="hint">${r.sinVoz === 1 ? "Una frase salió" : r.sinVoz + " frases salieron"} sin voz porque todavía no se graba. En pantalla sí se lee.</p>` : ""}${r.audio ? "" : `<p class="hint">Este navegador no pudo ponerle sonido. Ábrelo en Chrome para que salga con voz y música.</p>`}
      <div class="row-acts">${menu ? '<button type="button" class="btn" data-gj="compartir">Compartir</button>' : ""}<button type="button" class="btn${menu ? " ghost" : ""}" data-gj="guardar">Guardar video</button></div>
      <div class="row-acts"><button type="button" class="btn ghost" data-gj="otro">Crear otro diferente</button><button type="button" class="btn ghost" data-gj="copiar">Copiar texto</button></div>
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
const aviso = (t, b, k = "otro") => pinta(`<div class="vr-paso"><p>${esc(t)}</p>${b ? `<div class="row-acts"><button type="button" class="btn" data-gj="${k}">${esc(b)}</button></div>` : ""}</div>`);
function avance(txt, p, falta) { const c = caja(); if (!c) { if (S && S.ctl) S.ctl.abort(); return; } const b = c.querySelector(".vr-bar"), t = c.querySelector(".vr-txt"); if (b) { b.firstChild.style.width = Math.round(p * 100) + "%"; b.setAttribute("aria-valuenow", Math.round(p * 100)); } if (t) t.textContent = txt + (falta > 8 ? `. Falta${falta < 95 ? "" : "n"} ${minutos(falta)}` : ""); }

const texto = () => (document.querySelector("#sheet [name=vktexto]") || {}).value || "";
sheet.wireNs("g", async (k, el) => {
  if (!S) return;
  if (k === "formato" || k === "division") { S[k] = el.dataset.v || (k === "formato" ? "vertical" : null); return elegir(); }
  if (k === "menu") return elegir();
  if (k === "promo" || k === "noticias") { S.tipo = k; return crear(); }
  if (k === "cancelar") { if (S.ctl) S.ctl.abort(); return; }
  if (k === "otro") return crear();
  if (k === "copiar") return toast((await copyText(texto())) ? "Texto copiado" : "No se pudo copiar; selecciónalo y cópialo a mano.");
  if (k === "guardar") { const a = document.createElement("a"); a.href = S.url; a.download = S.file.name; document.body.append(a); a.click(); a.remove(); return toast("Video guardado"); }
  if (k === "compartir") { if (sinSenal()) { haySenal(); return toast("Sin internet no se puede publicar. Toca «Guardar video» y publícalo cuando tengas señal.", true); } const c = copyText(texto()); try { await navigator.share({ files: [S.file], text: texto() }); } catch (e) { if (e && e.name !== "AbortError") toast("Tu aparato no abrió el menú. Guarda el video y súbelo desde la aplicación.", true); } await c; }
}, () => {});
