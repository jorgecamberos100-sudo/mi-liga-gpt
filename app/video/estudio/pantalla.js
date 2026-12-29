// La pantalla de un clic: se toca «Crear comercial» o «Crear noticiero» y el video se arma solo, distinto cada vez. Al terminar se ve, se comparte o se guarda.
// Nada se publica solo y nada se guarda en la nube.
import { esc } from "../../util.js";
import { archivo, pagina, torneos, torneo } from "../../reforma/datos.js";
import { toast, copyText } from "../../ui.js";
import * as sheet from "../../sheet.js";
import { sinSenal, haySenal } from "../../red.js";
import { Cancelado } from "../codificar.js";

const TX = { promo: ["Comercial de la liga", "Lo que sigue, listo para redes", "Creando el comercial"], noticias: ["Noticiero de la liga", "El top 10 de la jornada", "Creando el noticiero"] };
let S = null;
const caja = () => document.querySelector("#sheet .vr.vk"), pinta = (h) => { const c = caja(); if (c) c.innerHTML = h; };
const minutos = (s) => (s < 50 ? "menos de un minuto" : s < 95 ? "un minuto" : `${Math.round(s / 60)} minutos`);

export async function abrir(tipo = "promo") {
  if (S && S.ctl) S.ctl.abort(); // solo uno a la vez
  tipo = TX[tipo] ? tipo : "promo"; (await import("../../asistente/flotante.js")).estilo(); sheet.open(TX[tipo][0], TX[tipo][1], `<div class="vr vk"></div>`); S = { tipo, url: null, ctl: null }; return crear();
}
async function crear() {
  const yo = S, ctl = new AbortController(); S.ctl = ctl;
  pinta(`<div class="vr-paso vr-hace"><h4>${TX[S.tipo][2]}</h4><div class="vr-bar" role="progressbar" aria-label="Avance" aria-valuemin="0" aria-valuemax="100"><i></i></div><p class="vr-txt" aria-live="polite">Leyendo los datos de la liga…</p><p class="hint">Deja esta pantalla abierta. No se sube nada: todo se hace en tu aparato, sin costo.</p><div class="row-acts"><button type="button" class="btn ghost" data-kj="cancelar">Cancelar</button></div></div>`);
  globalThis.__estudio = (globalThis.__estudio || 0) + 1; // el video automático de la jornada espera mientras tanto
  try {
    const L = { ...(await archivo()), pag: await pagina().catch(() => ({})) }, Ts = (await Promise.all((await torneos()).map((t) => torneo(t.id).catch(() => null)))).filter(Boolean), { hacer } = await import("./director.js");
    if (ctl.signal.aborted) throw new Cancelado();
    const r = await hacer({ L, Ts, tipo: S.tipo, senal: ctl.signal, escudo: L.escudo || null, avance });
    if (S !== yo) return; if (S.url) URL.revokeObjectURL(S.url); S.url = URL.createObjectURL(r.blob);
    const lim = (x) => String(x).toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""), file = new File([r.blob], `${S.tipo === "noticias" ? "noticiero" : "comercial"}-${lim(r.titulo)}.${r.ext}`, { type: r.blob.type }); let menu = false; try { menu = !!navigator.canShare && navigator.canShare({ files: [file] }); } catch (e) { /* sin menú */ }
    S.file = file; S.ctl = null;
    pinta(`<div class="vr-paso vr-ok"><div class="vr-v"><video src="${S.url}" poster="${r.poster}" controls playsinline preload="metadata"></video></div>
      <p class="vr-dat">${Math.round(r.dura)} segundos · ${(r.blob.size / 1048576).toFixed(1)} MB · estilo «${esc(r.nombre)}»</p>
      ${r.sinVoz ? `<p class="hint">${r.sinVoz === 1 ? "Una frase salió" : r.sinVoz + " frases salieron"} sin voz porque todavía no se graba. En pantalla sí se lee.</p>` : ""}${r.audio ? "" : `<p class="hint">Este navegador no pudo ponerle sonido. Ábrelo en Chrome para que salga con voz y música.</p>`}
      <div class="row-acts">${menu ? '<button type="button" class="btn" data-kj="compartir">Compartir</button>' : ""}<button type="button" class="btn${menu ? " ghost" : ""}" data-kj="guardar">Guardar video</button></div>
      <div class="row-acts"><button type="button" class="btn ghost" data-kj="otro">Crear otro diferente</button><button type="button" class="btn ghost" data-kj="copiar">Copiar texto</button></div>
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
const aviso = (t, b) => pinta(`<div class="vr-paso"><p>${esc(t)}</p>${b ? `<div class="row-acts"><button type="button" class="btn" data-kj="otro">${esc(b)}</button></div>` : ""}</div>`);
function avance(txt, p, falta) { const c = caja(); if (!c) { if (S && S.ctl) S.ctl.abort(); return; } const b = c.querySelector(".vr-bar"), t = c.querySelector(".vr-txt"); if (b) { b.firstChild.style.width = Math.round(p * 100) + "%"; b.setAttribute("aria-valuenow", Math.round(p * 100)); } if (t) t.textContent = txt + (falta > 8 ? `. Falta ${minutos(falta)}` : ""); }

const texto = () => (document.querySelector("#sheet [name=vktexto]") || {}).value || "";
sheet.wireNs("k", async (k) => {
  if (!S) return;
  if (k === "cancelar") { if (S.ctl) S.ctl.abort(); return; }
  if (k === "otro") return crear();
  if (k === "copiar") return toast((await copyText(texto())) ? "Texto copiado" : "No se pudo copiar; selecciónalo y cópialo a mano.");
  if (k === "guardar") { const a = document.createElement("a"); a.href = S.url; a.download = S.file.name; document.body.append(a); a.click(); a.remove(); return toast("Video guardado"); }
  if (k === "compartir") { if (sinSenal()) { haySenal(); return toast("Sin internet no se puede publicar. Toca «Guardar video» y publícalo cuando tengas señal.", true); } const c = copyText(texto()); try { await navigator.share({ files: [S.file], text: texto() }); } catch (e) { if (e && e.name !== "AbortError") toast("Tu aparato no abrió el menú. Guarda el video y súbelo desde la aplicación.", true); } await c; }
}, () => {});
