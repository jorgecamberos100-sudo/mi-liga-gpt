// Mi semana: la plataforma recomienda qué publicar y qué día (plan.js), arma los videos juntos y los deja listos. Todo queda guardado en el aparato del encargado; nada se sube a ningún lado.
// A la hora de cada publicación el panel avisa y se comparte con un toque. Que se publiquen solas está preparado y apagado hasta tener el permiso de cada red (redes.js y docs/REDES-AUTOMATICO.md).
import { esc } from "../../util.js";
import { toast, copyText, saveFile } from "../../ui.js";
import * as sheet from "../../sheet.js";
import { sinSenal, haySenal } from "../../red.js";
import { semana, calendario, nombreDia, nombreHora, RITMOS, REDES } from "./plan.js";
import { ENCENDIDO, conectadas, enviar } from "./redes.js";
import { Cancelado } from "../codificar.js";
import * as nube from "./nube.js";

// ---------- guardado en el aparato ----------
const bd = () => new Promise((ok, no) => { const r = indexedDB.open("contenido", 1); r.onupgradeneeded = () => r.result.createObjectStore("semana", { keyPath: "id" }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
async function tx(modo, fn) { const d = await bd(); return new Promise((ok, no) => { const t = d.transaction("semana", modo), r = fn(t.objectStore("semana")); t.oncomplete = () => { d.close(); ok(r && r.result); }; t.onerror = t.onabort = () => { d.close(); no(t.error); }; }); }
export const todas = () => tx("readonly", (s) => s.getAll()).then((x) => (x || []).sort((a, b) => a.cuando - b.cuando)).catch(() => []);
const pon = (x) => tx("readwrite", (s) => s.put(x)), quita = (id) => tx("readwrite", (s) => s.delete(id));
const gusto = (o) => { let g = { cuantos: 5 }; try { g = { ...g, ...JSON.parse(localStorage.getItem("semana-gusto") || "{}") }; if (o) localStorage.setItem("semana-gusto", JSON.stringify(g = { ...g, ...o })); } catch (e) { /* sin almacenamiento */ } return g; };
const viejas = async () => { for (const p of await todas()) if (p.cuando < Date.now() - 10 * 864e5) await quita(p.id); }; // los videos pesan: a los diez días se van solos

let S = null;
const caja = () => document.querySelector("#sheet .vr.vs"), pinta = (h) => { const c = caja(); if (c) c.innerHTML = h; }, urls = [];
const suelta = () => { while (urls.length) URL.revokeObjectURL(urls.pop()); };
const TIPO = { promo: "PROMO", noticias: "TOP 10", tabla: "TABLA", goleo: "GOLEO" }, FORMATO = { vertical: "vertical", horizontal: "horizontal", imagen: "imagen" };
const paraCampo = (ms) => { const d = new Date(ms - new Date(ms).getTimezoneOffset() * 6e4); return d.toISOString().slice(0, 16); };

export async function abrir(o = null) {
  if (S && S.ctl) S.ctl.abort(); await (await import("../../asistente/flotante.js")).estilo();
  sheet.open("Mi semana", "Qué publicar y qué día", `<div class="vr vs"><p class="hint">Preparando tu semana…</p></div>`);
  S = { ...(o || (await (await import("./pantalla.js")).datosLiga())), ctl: null, abierta: null }; await viejas();
  if (gusto().regla !== 2 || !(await todas()).some((p) => p.cuando > Date.now())) { await recomienda(); gusto({ regla: 2 }); } return lista(); // regla 2: un solo noticiero por división; las semanas recomendadas antes se rehacen una vez
}
async function recomienda() {
  const { que } = await import("./director.js"), P = semana({ L: S.L, Ts: S.Ts, cuantos: gusto().cuantos, estilos: que(S.L, S.Ts).estilos.map((e) => e[0]) }), ya = await todas();
  for (const p of ya) if (p.estado === "nueva" && !p.propia) await quita(p.id); // las que ya tienen video o puso el encargado se respetan
  for (const p of P) if (!ya.some((y) => y.id === p.id && (y.estado !== "nueva" || y.propia))) await pon(p);
}
async function lista() {
  await recoge(); const P = await todas(), enNube = P.filter((p) => p.estado === "nube"), faltan = P.filter((p) => p.estado === "nueva" && !p.espera), listas = P.filter((p) => p.estado === "lista"), con = conectadas(); suelta();
  const foto = (p) => (p.poster ? `<img src="${p.poster}" alt="">` : `<i>${TIPO[p.tipo] || ""}</i>`), quien = (p) => (p.division ? (S.Ts.find((t) => t.id === p.division) || {}).nombre || "" : "Toda la liga");
  const fila = (p) => { const ab = S.abierta === p.id; return `<li class="vs-i ${p.estado}" data-id="${esc(p.id)}">${foto(p)}<time>${esc(nombreDia(p.cuando))} · ${esc(nombreHora(p.cuando))}</time><b>${esc(p.titulo)}</b><small>${esc([quien(p), FORMATO[p.formato]].filter(Boolean).join(" · "))}${p.estado === "publicada" ? " · Ya publicada" : ""}</small><small>${esc(p.estado === "nube" ? "Se está armando. Puedes cerrar la página: aquí queda." : p.espera || p.porque || "")}</small>
      ${ab ? `<label class="vr-pub" style="grid-column:1/-1"><span>Día y hora</span><input type="datetime-local" value="${paraCampo(p.cuando)}" data-sc="cuando"></label><div class="vr-chips" aria-label="Redes">${REDES.map(([k, n]) => `<button type="button" role="checkbox" aria-checked="${(p.redes || []).includes(k)}" data-hj="red" data-v="${k}">${n}</button>`).join("")}</div>
      ${p.tipo === "promo" || p.tipo === "noticias" ? `<div class="vr-chips" aria-label="Formato">${["vertical", "horizontal"].map((f) => `<button type="button" role="radio" aria-checked="${p.formato === f}" data-hj="formato" data-v="${f}">${f === "vertical" ? "Vertical" : "Horizontal"}</button>`).join("")}</div>` : ""}` : ""}
      <div class="row-acts">${p.estado === "lista" || p.estado === "publicada" ? `<button type="button" class="btn sm" data-hj="ver">Ver y compartir</button>` : p.espera || p.estado === "nube" ? "" : `<button type="button" class="btn sm" data-hj="una">Armar</button>`}<button type="button" class="btn sm ghost" data-hj="cambiar">${ab ? "Listo" : "Cambiar"}</button><button type="button" class="btn sm ghost" data-hj="quitar">Quitar</button></div></li>`; };
  pinta(`<section class="vr-paso"><h4>¿Cuánto quieres publicar?</h4><div class="vr-chips" role="radiogroup" aria-label="Cuántas publicaciones">${RITMOS.map(([n, t]) => `<button type="button" role="radio" aria-checked="${gusto().cuantos === n}" data-hj="ritmo" data-v="${n}">${esc(t)}</button>`).join("")}</div><p class="hint">Es una recomendación según tus resultados y tus próximos partidos. Puedes cambiar el día, quitar o agregar.</p></section>
    <section class="vr-paso"><div class="row-acts">${faltan.length ? `<button type="button" class="btn" data-hj="todas">Armar ${faltan.length === 1 ? "la que falta" : `las ${faltan.length} de una vez`}</button>` : ""}${P.some((p) => p.cuando > Date.now()) ? `<button type="button" class="btn ghost" data-hj="calendario">Recordarme en mi calendario</button>` : ""}<button type="button" class="btn ghost" data-hj="agregar">Agregar otra</button></div>
    ${P.length ? `<ul class="vs-l">${P.map(fila).join("")}</ul>` : `<p>Todavía no hay resultados ni partidos por jugar publicados. En cuanto los captures, aquí sale tu semana.</p>`}</section>
    <section class="vr-paso vr-tarj"><h4>Que se publiquen solas</h4><p>${ENCENDIDO ? (con.length ? `Conectadas: ${esc(con.map((k) => REDES.find((r) => r[0] === k)[1]).join(", "))}. Las que estén listas salen a su hora.` : "Conecta tus cuentas para que salgan a su hora sin tocar nada.") : "Ya está preparado y apagado: Facebook, Instagram y TikTok piden revisar y aprobar la plataforma antes de dejarla publicar por ti. Mientras tanto te avisa a la hora y lo compartes con un toque, o lo dejas programado en cada red así:"}</p>
    ${ENCENDIDO ? `<div class="row-acts"><button type="button" class="btn ghost" data-hj="conectar" data-v="facebook">Conectar Facebook e Instagram</button><button type="button" class="btn ghost" data-hj="conectar" data-v="tiktok">Conectar TikTok</button></div>` : `<details class="vs-como"><summary>Dejarlo programado en cada red</summary><p><b>Instagram</b> (cuenta de empresa o de creador)</p><ol><li>Guarda el video y ábrelo en Instagram como reel.</li><li>Antes de publicar, abre <b>Configuración avanzada</b> y prende <b>Programar</b>.</li><li>Escoge el día y la hora.</li></ol><p><b>Facebook</b>, desde la aplicación Meta Business Suite</p><ol><li>Toca <b>Crear publicación</b> y agrega el video.</li><li>Escoge <b>Programar</b>, el día y la hora. Ahí también puedes marcar Instagram.</li></ol><p><b>TikTok</b>, desde la aplicación TikTok Studio</p><ol><li>Toca <b>Subir</b> y agrega el video.</li><li>Toca <b>Programar</b> y escoge hasta 30 días adelante.</li></ol></details>`}</section>
    <div class="row-acts"><button type="button" class="btn ghost" data-hj="menu">Volver a Generar contenido</button></div>`); S.p = null; if (enNube.length) vigila();
}

// ---------- armar ----------
// Los videos se le piden a la nube, para no tener la pantalla abierta; los que no acepte, y las imágenes, los arma este aparato.
async function recoge() { // trae los que la nube ya terminó
  let n = 0; for (const p of await todas()) { if (p.estado !== "nube") continue; const t = await nube.uno(p.nube); if (!t) break; if (t.estado === "listo") { try { const r = await nube.trae(t, S && S.L); await pon({ ...p, ...pieza(p, r), estado: "lista", nube: null }); n++; } catch (e) { console.warn(e); } } else if (t.http === 404 || t.estado === "fallo") await pon({ ...p, estado: "nueva", nube: null }); } return n;
}
let reloj = 0; const vigila = () => { clearTimeout(reloj); reloj = setTimeout(async () => { if (!caja() || !S) return; const n = S.ctl ? 0 : await recoge(); if (!caja() || !S) return; if (n && !S.p) { toast(n === 1 ? "Quedó lista una publicación" : `Quedaron listas ${n} publicaciones`); return lista(); } if ((await todas()).some((p) => p.estado === "nube")) vigila(); }, 6000); };
async function arma(P) {
  if (S.ctl) return; const ctl = new AbortController(), yo = S; S.ctl = ctl; let hechas = 0, malas = 0, alla = 0; globalThis.__estudio = (globalThis.__estudio || 0) + 1; if (P.some((p) => p.tipo === "promo" || p.tipo === "noticias")) nube.avisame(); const resto = [];
  try {
    for (const p of P) { const t = p.tipo === "promo" || p.tipo === "noticias" ? await nube.pide({ L: yo.L, Ts: yo.Ts, tipo: p.tipo, formato: p.formato, division: p.division, dia: p.dia, estilo: p.estilo, escudo: yo.L.escudo || null, publica: p.id }) : null; if (t) { await pon({ ...p, estado: "nube", nube: t.id }); alla++; } else resto.push(p); }
    for (const p of resto) {
      pinta(`<div class="vr-paso vr-hace"><h4>Armando tu semana</h4><p class="vr-dat">${hechas + malas + 1} de ${resto.length}: ${esc(p.titulo)}</p><div class="vr-bar" role="progressbar" aria-label="Avance"><i></i></div><p class="vr-txt" aria-live="polite">Preparando…</p><p class="hint">${alla ? `${alla === 1 ? "Otra se arma" : `Otras ${alla} se arman`} aparte. ` : ""}Deja esta pantalla abierta mientras termina ${resto.length === 1 ? "esta" : "el resto"}. Cada video queda guardado en cuanto está.</p><div class="row-acts"><button type="button" class="btn ghost" data-hj="detener">Detener</button></div></div>`);
      try { await pon({ ...p, ...(await una(p, yo, ctl.signal)), estado: "lista" }); hechas++; } catch (e) { if (e instanceof Cancelado || ctl.signal.aborted) break; console.error(e); malas++; }
      if (!caja()) { ctl.abort(); break; } // cerró la hoja: lo hecho ya quedó guardado
    }
  } finally { globalThis.__estudio--; yo.ctl = null; }
  if (S !== yo || !caja()) return; if (alla) toast(`${alla === 1 ? "Se está armando una publicación" : `Se están armando ${alla} publicaciones`}. Ya puedes cerrar la página.`); else if (hechas) toast(hechas === 1 ? "Quedó lista una publicación" : `Quedaron listas ${hechas} publicaciones`); if (malas) toast(malas === 1 ? "Una no se pudo armar. Toca «Armar» para intentarla otra vez." : `${malas} no se pudieron armar. Toca «Armar» para intentarlas otra vez.`, true); return lista();
}
const pieza = (p, r) => ({ blob: r.blob, poster: r.poster, texto: r.texto, archivo: `${p.tipo === "noticias" ? "noticiero" : "comercial"}-${p.id.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.${r.ext}`, ancho: r.ancho > r.alto });
async function una(p, { L, Ts }, senal) {
  if (p.tipo === "tabla" || p.tipo === "goleo") {
    const C = await import("../../compartir.js"), T = Ts.find((t) => t.id === p.division) || Ts[0], c = await C.pintar(p.tipo, T), blob = await new Promise((ok) => c.toBlob(ok, "image/jpeg", .93)), m = document.createElement("canvas"); m.width = 216; m.height = 288; const k = Math.max(216 / c.width, 288 / c.height); m.getContext("2d").drawImage(c, (216 - c.width * k) / 2, 0, c.width * k, c.height * k);
    return { blob, poster: m.toDataURL("image/jpeg", .8), texto: C.texto(p.tipo, T, L), archivo: `${p.tipo}-${T.id}.jpg` };
  }
  const { hacer } = await import("./director.js"), r = await hacer({ L, Ts, tipo: p.tipo, formato: p.formato, division: p.division, dia: p.dia, estilo: p.estilo, senal, escudo: L.escudo || null, avance: (t, q) => { const c = caja(), b = c && c.querySelector(".vr-bar i"), x = c && c.querySelector(".vr-txt"); if (!c && S && S.ctl) return S.ctl.abort(); if (b) b.style.width = Math.round(q * 100) + "%"; if (x) x.textContent = t; } });
  return pieza(p, r);
}
// ---------- ver y compartir ----------
async function ver(p) {
  suelta(); const u = URL.createObjectURL(p.blob); urls.push(u); const file = new File([p.blob], p.archivo, { type: p.blob.type }); let menu = false; try { menu = !!navigator.canShare && navigator.canShare({ files: [file] }); } catch (e) { /* sin menú */ } S.p = p; S.file = file; S.url = u;
  pinta(`<div class="vr-paso"><p class="vr-dat">${esc(nombreDia(p.cuando))} · ${esc(nombreHora(p.cuando))} · ${esc((p.redes || []).map((k) => REDES.find((r) => r[0] === k)[1]).join(", ") || "sin red escogida")}</p><div class="vr-v${p.ancho ? " vr-ancho" : ""}">${p.blob.type.startsWith("image") ? `<img src="${u}" alt="" style="max-width:100%;max-height:60vh">` : `<video src="${u}" poster="${p.poster || ""}" controls playsinline preload="metadata"></video>`}</div>
    <label class="vr-pub"><span>Texto de la publicación</span><textarea name="vstexto" rows="6" maxlength="3000">${esc(p.texto || "")}</textarea></label>
    <div class="row-acts">${menu ? '<button type="button" class="btn" data-hj="compartir">Compartir</button>' : ""}<button type="button" class="btn${menu ? " ghost" : ""}" data-hj="guardar">Guardar</button><button type="button" class="btn ghost" data-hj="copiar">Copiar texto</button></div>
    <div class="row-acts">${p.estado === "publicada" ? "" : '<button type="button" class="btn ghost" data-hj="hecha">Ya la publiqué</button>'}<button type="button" class="btn ghost" data-hj="lista">Volver a mi semana</button></div><p class="hint">Nada se publica solo: tú decides dónde sale.</p></div>`);
}
const texto = () => (document.querySelector("#sheet [name=vstexto]") || {}).value || "";
sheet.wireNs("h", async (k, el) => {
  if (!S) return; const li = el.closest("[data-id]"), p = li ? (await todas()).find((x) => x.id === li.dataset.id) : S.p, v = el.dataset.v;
  if (li && !p) return lista(); // la lista cambió mientras tocaba
  if (k === "ritmo") { gusto({ cuantos: +v }); await recomienda(); return lista(); }
  if (k === "todas") return arma((await todas()).filter((x) => x.estado === "nueva" && !x.espera)); if (k === "una") return arma([p]); if (k === "detener") return S.ctl && S.ctl.abort();
  if (k === "cambiar") { S.abierta = S.abierta === p.id ? null : p.id; return lista(); } if (k === "quitar") { await quita(p.id); return lista(); }
  if (k === "red") { const R = new Set(p.redes || []); R.has(v) ? R.delete(v) : R.add(v); await pon({ ...p, redes: [...R], propia: true }); return lista(); }
  if (k === "formato") { if (p.formato !== v) await pon({ ...p, formato: v, propia: true, estado: "nueva", blob: null, poster: null }); return lista(); } // el video se arma otra vez en ese tamaño
  if (k === "calendario") { const P = (await todas()).filter((x) => x.cuando > Date.now() && x.estado !== "publicada"); saveFile("mi-semana.ics", calendario(P, S.L.nombre || "Mi liga", location.origin + location.pathname), "text/calendar;charset=utf-8"); return toast("Abre el archivo que se guardó y tu calendario agrega los avisos."); }
  if (k === "agregar" || k === "menu") return (await import("./pantalla.js")).abrir("menu"); if (k === "lista") return lista(); if (k === "ver") return ver(p);
  if (k === "conectar") return (await import("./redes.js")).conectar(v);
  if (k === "copiar") return toast((await copyText(texto())) ? "Texto copiado" : "No se pudo copiar; selecciónalo y cópialo a mano.");
  if (k === "guardar") { const a = document.createElement("a"); a.href = S.url; a.download = S.file.name; document.body.append(a); a.click(); a.remove(); return toast("Guardado en tu aparato"); }
  if (k === "hecha") { await pon({ ...S.p, estado: "publicada", texto: texto() }); toast("Anotada como publicada"); return lista(); }
  if (k === "compartir") { if (sinSenal()) { haySenal(); return toast("Sin internet no se puede publicar. Guárdalo y publícalo cuando tengas señal.", true); } const c = copyText(texto()); try { await navigator.share({ files: [S.file], text: texto() }); } catch (e) { if (e && e.name !== "AbortError") toast("Tu aparato no abrió el menú. Guárdalo y súbelo desde la aplicación.", true); } await c; }
}, () => {});
document.addEventListener("change", async (e) => { const t = e.target.closest && e.target.closest('#sheet [data-sc="cuando"]'); if (!t || !S || !t.value) return; const p = (await todas()).find((x) => x.id === t.closest("[data-id]").dataset.id), c = +new Date(t.value); if (p && c) { await pon({ ...p, cuando: c, propia: true }); toast("Cambiado al " + nombreDia(c).toLowerCase()); } });

// La que ya toca publicar: el panel la enseña con un botón (app/video/auto.js)
export const toca = async () => (await todas()).find((p) => p.estado === "lista" && p.cuando <= Date.now() && p.cuando > Date.now() - 3 * 864e5) || null;
export async function abrirUna(id) { await abrir(); const p = (await todas()).find((x) => x.id === id); return p && p.blob ? ver(p) : null; }
// Con el permiso de las redes ya dado: manda al servidor las que están listas, para que él las publique a su hora
export async function manda() { if (!ENCENDIDO || !conectadas().length) return 0; let n = 0; for (const p of await todas()) if (p.estado === "lista" && !p.enviada && p.cuando > Date.now()) { await enviar(p); await pon({ ...p, enviada: true }); n++; } return n; }
