// El video de la jornada, solo: en cuanto una jornada de una categoría queda con todos sus resultados, el celular del encargado
// arma el guion y el video (y la imagen de la tabla) sin que toque nada, y le deja un aviso con un solo botón para compartir.
// - Corre en el propio aparato, sin costo y también sin internet (las piezas quedan guardadas; app/sinred.js).
// - Va despacio a propósito para no trabar la página. Si la app se cierra a medias, vuelve a empezar ese video al abrirla.
// - Nada se publica solo. La publicación directa en Facebook está preparada y apagada (app/video/facebook.js).
// - El botón manual «Video resumen de la jornada» se queda igual, para volver a armarlo o cambiar el guion.
import { esc } from "../util.js";
import { miPanel } from "../reforma/semilla.js";
import { sinSenal, haySenal } from "../red.js";
import { toast, copyText } from "../ui.js";
import { jornadas, armar } from "./datos.js";

const K = "video-auto-v1", BD = "video-auto", MIN = { portada: 3.4, resultados: 4.4, goleo: 4.6, lider: 4.6, ultimo: 3.8, proximos: 4.6, cierre: 3.8 };
const jugado = (p) => p.estado === "played" || (p.gl != null && p.gv != null);
const leer = () => { try { return JSON.parse(localStorage.getItem(K)) || {}; } catch (e) { return {}; } };
const guardarEstado = (s) => { try { localStorage.setItem(K, JSON.stringify(s)); } catch (e) { /* sin almacenamiento */ } };
export const esEncargado = () => miPanel().startsWith("#/liga/") || location.hash.startsWith("#/liga/");

// ---------- dónde se guardan los videos hechos (en el aparato, nunca en la nube) ----------
const bd = () => new Promise((ok, no) => { const r = indexedDB.open(BD, 1); r.onupgradeneeded = () => r.result.createObjectStore("hechos", { keyPath: "clave" }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
async function tx(modo, fn) { const d = await bd(); return new Promise((ok, no) => { const t = d.transaction("hechos", modo), s = t.objectStore("hechos"), r = fn(s); t.oncomplete = () => ok(r && r.result); t.onerror = () => no(t.error); }); }
export const hechos = () => tx("readonly", (s) => s.getAll()).then((xs) => (xs || []).sort((a, b) => b.creado - a.creado)).catch(() => []);
const poner = (v) => tx("readwrite", (s) => s.put(v));

// Qué jornada toca: la más reciente de cada categoría que ya tenga todos sus partidos con resultado. Su «firma» cambia si se corrige un marcador.
export function pendientes(Ts) {
  return Ts.filter(Boolean).flatMap((T) => {
    const j = jornadas([T], T.id).find((x) => { const ps = T.partidos.filter((p) => p.jornada === x.id && p.estado !== "canceled"); return ps.length && ps.every(jugado); });
    if (!j) return [];
    const ps = T.partidos.filter((p) => p.jornada === j.id && jugado(p)), firma = j.id + "|" + ps.map((p) => `${p.local}:${p.gl}-${p.gv}:${p.pl ?? ""}-${p.pv ?? ""}:${p.visita}`).join(";");
    return [{ clave: T.id + "|" + j.id, alcance: T.id, jornada: j.id, categoria: T.nombre, firma }];
  });
}

let corriendo = null, otraVez = false, espera = 0, ultima = 0;
// revisar(): mira si hay una jornada nueva y, si la hay, arma su video. Se llama al abrir el panel y después de guardar un resultado.
export function revisar({ pronto = false } = {}) {
  if (!esEncargado()) return; ultima = Date.now();
  clearTimeout(espera); espera = setTimeout(() => { if (corriendo) { otraVez = true; return; } corriendo = trabajar().catch((e) => console.warn("video automático:", e)).finally(() => { corriendo = null; if (otraVez) { otraVez = false; revisar({ pronto: true }); } }); }, pronto ? 15000 : 4000); // da tiempo de capturar los demás partidos
}

async function trabajar() {
  const { archivo, pagina, torneos, torneo } = await import("../reforma/datos.js");
  const L = { ...(await archivo()), pag: await pagina().catch(() => ({})) }, Ts = (await Promise.all((await torneos()).map((t) => torneo(t.id).catch(() => null)))).filter(Boolean);
  const est = leer(); est.hechas = est.hechas || {};
  for (const j of pendientes(Ts)) {
    if (est.hechas[j.clave] === j.firma) continue;
    est.armando = { ...j, desde: Date.now() }; guardarEstado(est); pintar();
    try {
      const v = await hacer(L, Ts, j);
      await poner(v); est.hechas[j.clave] = j.firma; est.nuevo = j.clave;
      (await import("./facebook.js")).publicar(v).catch((e) => console.warn("Facebook automático:", e)); // apagado mientras Meta no lo apruebe
    } catch (e) { console.warn("No se pudo armar el video de", j.clave, e); est.falla = { clave: j.clave, cuando: Date.now() }; }
    delete est.armando; guardarEstado(est); pintar();
  }
}

// Lo mismo que el botón manual, sin pedir nada (con la voz que toca si ya está grabada): guion, tiempos, música, cuadros y MP4. También la imagen de la tabla.
async function hacer(L, Ts, j) {
  const { escribir, publicacion } = await import("./guion.js"), cod = await import("./codificar.js");
  if (!cod.puede().alguno) throw new Error("Este navegador no puede crear videos.");
  const R = armar({ L, Ts, alcance: j.alcance, jornada: j.jornada }); if (!R.hay) throw new Error("sin partidos");
  let E = escribir(R, 0).map((e) => ({ ...e, dura: (MIN[e.tipo] || 4) + Math.min(3, e.texto.length / 70) + (e.tipo === "resultados" ? Math.max(0, e.datos.bloque.partidos.length - 4) * .25 : 0), voz: null, buf: null }));
  // La voz: la que toca en el turno (Estadio, Cabina, Cancha) si ya tiene grabado todo este guion; si no, sin voz, como antes.
  let locutor = null, LOC = null;
  try {
    LOC = await import("./locutores.js"); const textos = E.map((e) => e.texto); locutor = await LOC.paraGuion(textos);
    if (locutor) {
      const bs = await LOC.audios(locutor, textos);
      if (bs.every(Boolean)) E = E.map((e, i) => ({ ...e, dura: Math.max(MIN[e.tipo] || 4, bs[i].duration + (e.tipo === "portada" ? 1.7 : .9)) + (e.tipo === "resultados" ? Math.max(0, e.datos.bloque.partidos.length - 4) * .25 : 0), voz: { desde: e.tipo === "portada" ? 1.25 : .45, dura: bs[i].duration }, buf: bs[i] }));
      else locutor = null;
    }
  } catch (e) { console.warn("voz del video", e); locutor = null; }
  const total = () => E.reduce((s, e) => s + e.dura, 0);
  for (const quita of ["ultimo", "proximos"]) if (total() > 62) E = E.filter((e) => e.tipo !== quita);
  if (locutor && total() > 62) E.forEach((e) => { if (e.buf) e.dura = Math.max(e.buf.duration + (e.tipo === "portada" ? 1.4 : .5), 2.6); });
  if (total() < 30) { const k = 30 / total(); E.forEach((e) => (e.dura *= k)); }
  let t = 0; E.forEach((e) => { e.desde = t; t += e.dura; }); const dura = t;
  const MU = await import("./musica.js"), audio = await MU.mezclar({ dura, voces: E.filter((e) => e.buf).map((e) => ({ buffer: e.buf, desde: e.desde + e.voz.desde })), cortes: E.slice(1).map((e) => e.desde), volumen: .7, fondo: await MU.noticiero() }); // la pista del noticiero de Metra, cuando llegue
  const sencillo = (navigator.deviceMemory && navigator.deviceMemory <= 3) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency < 4), [ancho, alto] = sencillo ? [720, 1280] : [1080, 1920];
  const dib = await (await import("./escenas-reforma.js")).preparar(R, E, { ancho, alto });
  dib.dibujar(Math.min(2.2, dura / 2)); const poster = dib.lienzo.toDataURL("image/jpeg", .8);
  const r = await cod.crear({ lienzo: dib.lienzo, dibujar: async (t) => { while (globalThis.__estudio) await new Promise((ok) => setTimeout(ok, 700)); dib.dibujar(t); } /* si el encargado pidió un video de un clic, este espera */, dura, audio, respira: 2, avance: (p) => avanzar(p) });
  const nombre = `resumen-${(j.categoria + "-" + j.jornada).toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}.${r.ext}`;
  let imagen = null; try { const T = Ts.find((x) => x.id === j.alcance), c = await import("../compartir.js"); if (c.hayDatos("tabla", T)) { const lz = await c.pintar("tabla", T); imagen = await new Promise((ok) => lz.toBlob(ok, "image/jpeg", .93)); } } catch (e) { console.warn("imagen de la tabla:", e); }
  if (locutor) LOC.usada(locutor); // la próxima vez toca la siguiente
  return { clave: j.clave, categoria: j.categoria, jornada: j.jornada, firma: j.firma, creado: Date.now(), blob: r.blob, nombre, poster, texto: publicacion(R, E), dura, imagen, visto: false, locutor: locutor ? LOC.nombre(locutor) : "" };
}

// ---------- el aviso en el panel del encargado ----------
let avance = 0;
function avanzar(p) { avance = p; const b = document.querySelector("#va .va-bar i"); if (b) b.style.width = Math.round(p * 100) + "%"; }
const caja = () => { let c = document.getElementById("va"); if (!c) { c = document.createElement("aside"); c.id = "va"; c.setAttribute("aria-live", "polite"); document.body.append(c); estilo(); } return c; };
function estilo() {
  if (document.getElementById("va-css")) return; const s = document.createElement("style"); s.id = "va-css";
  s.textContent = `#va{position:fixed;left:12px;right:12px;bottom:calc(150px + env(safe-area-inset-bottom));z-index:60;max-width:440px;margin:0 auto;font-family:Archivo,system-ui,sans-serif;color:#fff}
#va:empty,body:has(#sheet:not([hidden])) #va{display:none}.va-c{display:flex;gap:12px;align-items:center;background:rgba(7,10,30,.96);border:1px solid rgba(255,255,255,.12);border-radius:18px;padding:12px;box-shadow:0 14px 40px rgba(0,0,0,.5)}
.va-c img{width:58px;height:103px;object-fit:cover;border-radius:10px;flex:none}.va-t{flex:1;min-width:0}.va-t b{display:block;font:italic 800 16px/1.2 Archivo,sans-serif}.va-t small{display:block;opacity:.8;font-size:13px;margin-top:2px}
.va-bar{height:6px;border-radius:3px;background:rgba(255,255,255,.15);margin-top:8px;overflow:hidden}.va-bar i{display:block;height:100%;width:0;background:var(--naranja,#ff7800);transition:width .4s}
.va-a{display:flex;gap:8px;margin-top:8px;flex-wrap:wrap}.va-a .btn{min-height:40px}.va-x{background:none;border:0;color:#fff;opacity:.7;font-size:22px;line-height:1;padding:6px;align-self:flex-start;cursor:pointer}
body.modo-web #va{bottom:16px;left:16px;right:96px;width:auto;max-width:420px;margin:0}
.va-mini{padding:8px 8px 8px 14px;border-radius:14px;gap:8px}.va-mini b{font-size:14px}.va-mini .va-bar{margin-top:6px;height:4px}.va-mini .va-x{align-self:center;font-size:20px;padding:4px 8px}
body.va-on::after{content:"";display:block;height:calc(var(--va-h, 0px) + 28px)}`;
  document.head.append(s);
}
const enPanel = () => location.hash.startsWith("#/liga/") && !/\/mesa(\/|$)/.test(location.hash); // solo en el panel: ni en la portada, ni encima de la foto al revisar credenciales. En lo demás el video se sigue armando sin aviso
export async function pintar() {
  if (!enPanel()) { const c = document.getElementById("va"); if (c) c.innerHTML = ""; return espacio(); }
  const est = leer(), c = caja();
  // Mientras se arma: una tira chica (no tapa botones) que se puede esconder; el video se sigue armando.
  if (est.armando) { let oculto = false; try { oculto = sessionStorage.getItem("va-oculto") === est.armando.clave; } catch (e) { /* sin almacenamiento */ }
    c.innerHTML = oculto ? "" : `<div class="va-c va-mini" title="${esc(est.armando.categoria)} · ${esc(est.armando.jornada)}"><div class="va-t"><b>Armando el video de la jornada</b><div class="va-bar"><i style="width:${Math.round(avance * 100)}%"></i></div></div><button type="button" class="va-x" data-va="ocultar" aria-label="Esconder aviso">×</button></div>`; return espacio(); }
  const hs = await hechos(), nuevos = hs.filter((x) => !x.visto), v = nuevos[0]; // el más reciente sin cerrar; al cerrarlo sale el siguiente
  // Sin video de jornada por ver: si ya toca publicar algo de la semana programada (app/video/estudio/semana.js), se avisa aquí
  if (!v) { const p = await (await import("./estudio/semana.js")).toca().catch(() => null); if (!enPanel()) return espacio();
    c.innerHTML = p ? `<div class="va-c"><img src="${p.poster}" alt=""><div class="va-t"><b>Ya toca publicar</b><small>${esc(p.titulo)}</small><div class="va-a"><button type="button" class="btn sm" data-va="semana" data-v="${esc(p.id)}">Ver y compartir</button></div></div></div>` : ""; return espacio(); }
  c.innerHTML = `<div class="va-c" data-clave="${esc(v.clave)}"><img src="${v.poster}" alt=""><div class="va-t"><b>Tu video de la jornada está listo</b><small>${esc(v.categoria)} · ${esc(v.jornada)} · ${Math.round(v.dura)} s${nuevos.length > 1 ? ` · hay ${nuevos.length - 1} más` : ""}</small>
    <div class="va-a"><button type="button" class="btn sm" data-va="compartir">Compartir</button>${v.imagen ? '<button type="button" class="btn sm ghost" data-va="imagen">Imagen de la tabla</button>' : ""}<button type="button" class="btn sm ghost" data-va="ver">Ver</button></div></div>
    <button type="button" class="va-x" data-va="cerrar" aria-label="Cerrar aviso">×</button></div>`;
  espacio();
}
// Deja al final de la página un espacio del alto del aviso, para que ningún botón quede debajo de él.
function espacio() { const c = document.getElementById("va"), h = c && c.firstElementChild ? c.offsetHeight : 0; document.documentElement.style.setProperty("--va-h", h + "px"); document.body.classList.toggle("va-on", h > 0); }

async function compartir(archivo, texto) {
  if (sinSenal()) { haySenal(); bajar(archivo); return toast("Sin internet no se puede publicar. Lo guardé en tu celular para subirlo cuando tengas señal.", true); }
  const ok = texto ? copyText(texto) : Promise.resolve(false); let menu = false; try { menu = !!navigator.canShare && navigator.canShare({ files: [archivo] }); } catch (e) { /* sin menú */ }
  if (!menu) { bajar(archivo); return toast((await ok) ? "Lo guardé en tu celular y copié el texto: súbelo en Facebook o WhatsApp y pega el texto." : "Lo guardé en tu celular: súbelo en Facebook o WhatsApp."); }
  try { await navigator.share({ files: [archivo], text: texto || undefined }); if (await ok) toast("El texto también quedó copiado, por si Facebook no lo pone solo."); } catch (e) { if (e && e.name !== "AbortError") { bajar(archivo); toast("Tu celular no abrió el menú. Lo guardé para que lo subas."); } }
}
function bajar(f) { const u = URL.createObjectURL(f), a = document.createElement("a"); a.href = u; a.download = f.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); }

document.addEventListener("click", async (e) => {
  const b = e.target.closest && e.target.closest("#va [data-va]"); if (!b) return;
  if (b.dataset.va === "ocultar") { const a = leer().armando; try { if (a) sessionStorage.setItem("va-oculto", a.clave); } catch (er) { /* sin almacenamiento */ } return pintar(); }
  if (b.dataset.va === "semana") return (await import("./estudio/semana.js")).abrirUna(b.dataset.v);
  const cl = (b.closest("[data-clave]") || {}).dataset, v = (await hechos()).find((x) => cl && x.clave === cl.clave); if (!v) return pintar();
  const k = b.dataset.va;
  if (k === "compartir") return compartir(new File([v.blob], v.nombre, { type: v.blob.type }), v.texto);
  if (k === "imagen" && v.imagen) return compartir(new File([v.imagen], v.nombre.replace(/\.\w+$/, "") + "-tabla.jpg", { type: "image/jpeg" }), "");
  if (k === "ver") { const sheet = await import("../sheet.js"), u = URL.createObjectURL(v.blob); sheet.open("Video de la jornada", `${v.categoria} · ${v.jornada}`, `<div class="vr"><div class="vr-v"><video src="${u}" poster="${v.poster}" controls playsinline preload="metadata"></video></div><label class="vr-pub"><span>Texto de la publicación</span><textarea rows="5" readonly>${esc(v.texto)}</textarea></label></div>`); (await import("../asistente/flotante.js")).estilo(); return; }
  if (k === "cerrar") { v.visto = true; await poner(v); return pintar(); }
});

// Al abrir: reanuda lo que se quedó a medias y mira si hay jornada nueva.
export function iniciar() {
  const est = leer(); if (est.armando) { delete est.armando; guardarEstado(est); } // se cerró a medias: se vuelve a armar desde el principio
  pintar(); revisar();
  window.addEventListener("hashchange", () => { pintar(); if (esEncargado() && !corriendo && Date.now() - ultima > 300000) revisar(); }); // al moverse por el panel, cada 5 minutos a lo más
  window.addEventListener("online", () => revisar());
}
