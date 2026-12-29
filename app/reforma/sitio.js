// La página de la liga, en sus dos maneras de verse (ver modo.js):
//   web: la cancha desde el dron de fondo, las opciones a la izquierda y, al tocar una, la cámara se mueve (escena.js)
//   app: barra de abajo y directo a partidos, tabla y equipos, con el mismo recorrido de la cámara
// Las secciones y sus botones van en el orden de siempre; los datos son los mismos en las dos. Rutas:
//   #/  y  #/w/inicio   #/w/torneos   #/w/info   #/w/ayuda   #/w/entrar
//   #/w/t/<torneo>/<resumen|liga|resultados|goleo|equipos|sancionados>
//   #/w/t/<torneo>/equipo/<equipo>/<resumen|plantilla|calendario>
import { sinSenal } from "../red.js";
import { toast } from "../ui.js";
import { esc, icon, norm, store } from "../util.js";
import { applyTheme } from "../theme.js";
import { mode } from "../cloud.js";
import { mountChat } from "../chatbot.js";
import { ICONO } from "../asistente/chat.js";
import { archivo, torneos, torneo, pagina, jugado, paso, slug, cuando } from "./datos.js";
import { entrarComo, miPanel } from "./semilla.js";
import { esApp } from "./modo.js";
import { escudoDe, pasaLiguilla } from "./escudos.js";
import { html as llavesHTML } from "./llaves.js";
import * as escena from "./escena.js";

export const TEMA = { bg: "#050506", panel: "#0e0e11", raise: "#18181d", line: "#2c2c34", text: "#ffffff", muted: "#b6b6c0", primary: "#ff7800", primarySoft: "#ff9a45", onPrimary: "#0a0a0a" };
const SEC = { resumen: "Resumen", liga: "Tabla", resultados: "Resultados", goleo: "Goleo", equipos: "Equipos", sancionados: "Sancionados", reglamento: "Reglamento" };
const secs = (t) => Object.entries(SEC).filter(([k]) => k !== "reglamento" || t.reglas);   // el reglamento sale cuando la liga ya puso algo
const MARCA = (f) => new URL("../../img/marca/" + f, import.meta.url).href;
const I = {
  tel: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h3.500l1.600 4.600-2.200 1.700a12 12 0 0 0 5.800 5.800l1.700-2.200L21 14.500V18a3 3 0 0 1-3.200 3A16.500 16.500 0 0 1 3 6.200 3 3 0 0 1 6 3z"/></svg>',
  wa: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1.300-4.200A8.200 8.200 0 1 1 8.400 18.800z"/><path d="M8.500 11.500h7M8.500 8.800h7M8.500 14.200h4"/></svg>',
  menu: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M3 12h18M3 18h18"/></svg>',
  fb: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 8.5h2.6V5H14c-2.5 0-4 1.6-4 4v2H7.6v3.5H10V21h3.6v-6.5h2.6l.6-3.5h-3.2V9.300c0-.5.2-.8.4-.8z" fill="currentColor" stroke="none"/></svg>',
  pin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s6.500-6 6.500-11a6.500 6.500 0 1 0-13 0c0 5 6.500 11 6.500 11z"/><circle cx="12" cy="10" r="2.300"/></svg>',
  comp: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V4M8 7.500L12 4l4 3.500M6 12v7.500h12V12"/></svg>',
  va: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
  lupa: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.500" cy="10.500" r="6"/><path d="M15 15l5.500 5.500"/></svg>',
};
const ruta = (t, s = "resumen") => `#/w/t/${encodeURIComponent(t)}/${s}`;
const rutaEq = (t, e, s = "resumen") => `#/w/t/${encodeURIComponent(t)}/equipo/${encodeURIComponent(slug(e))}/${s}`;

// ---------- piezas ----------
const dia = (iso) => (iso ? new Date(iso).toLocaleDateString("es-MX", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/Tijuana" }).replace(/\//g, ".") : "");
const hora = (iso) => (/T/.test(iso || "") ? new Date(iso).toLocaleTimeString("es-MX", { hour: "numeric", minute: "2-digit", timeZone: "America/Tijuana" }) : "");
const largo = (iso) => (iso ? new Date(iso).toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "America/Tijuana" }) : "");
// Escudo del equipo; si la liga aún no lo sube, un parche con sus iniciales.
function escudo(T, nombre, cls = "") {
  const e = escudoDe(T, nombre); if (e.foto) return `<img class="es ${cls}" src="${esc(e.foto)}" alt="" loading="lazy">`;
  return `<span class="es ini ${cls}" style="--e:${e.fondo};--t:${e.letra}" aria-hidden="true"><i>${esc(e.iniciales)}</i></span>`;
}
const tarjeta = (t, cuerpo, { der = "", cls = "", h = "h2" } = {}) => `<section class="tj ${cls}"><header class="tj-h"><${h}>${esc(t)}</${h}>${der}</header>${cuerpo}</section>`;
const mas = (href, txt = "Más info") => `<a class="mas" href="${href}">${txt}</a>`;
// Solo para quien administra la liga y ya entró en este aparato: arma la imagen y abre Facebook (app/compartir.js).
const fbk = (tipo, hay) => (hay && miPanel().startsWith("#/liga/") ? `<p class="fbk-b"><button type="button" class="btn" data-fbk="${tipo}">Compartir en Facebook</button></p>` : "");
const compartirEnFacebook = async (tipo, T) => (await import("../compartir.js")).abrir(tipo, T);
// También solo para quien administra la liga: el video resumen de la jornada, con voz y música (app/video/).
// Y los de un clic (app/video/estudio): el comercial de lo que sigue y el noticiero con el top 10. Cada vez salen distintos.
const vid = (alcance) => (miPanel().startsWith("#/liga/") ? `<p class="fbk-b"><button type="button" class="btn" data-estudio="promo">Crear comercial</button> <button type="button" class="btn" data-estudio="noticias">Crear noticiero (top 10)</button></p><p class="fbk-b"><button type="button" class="btn" data-video="${esc(alcance)}">Video resumen de la jornada</button></p>` : "");
const vacio = (t) => `<p class="vacio">${esc(t)}</p>`;
const fuente = (T) => (T.fuente ? `<p class="fte">${esc(T.fuente)}</p>` : "");

const palabra = (n) => Math.max(...String(n).split(/\s+/).map((w) => w.length), 1); // la palabra más larga manda el tamaño, para que ningún nombre se parta
const liga = (T, n, cls, dentro) => { const l = ` style="--l:${palabra(n)}"`; return T.equipos.some((x) => x.nombre === n) ? `<a class="${cls}"${l} href="${rutaEq(T.id, n)}">${dentro}</a>` : `<span class="${cls}"${l}>${dentro}</span>`; };
function fila(T, p, cat) {
  const g = jugado(p) ? (p.gl > p.gv || (p.gl === p.gv && p.pl > p.pv) ? 1 : p.gl < p.gv || (p.gl === p.gv && p.pv > p.pl) ? 2 : 0) : 0, est = { postponed: "Pospuesto", canceled: "Cancelado" }[p.estado];
  const centro = jugado(p) ? `<b class="mc">${p.gl}-${p.gv}</b>${p.pl != null ? `<small>(${p.pl}-${p.pv} pen.)</small>` : ""}${p.ausente ? `<small class="ns">No se presentó ${esc(p.ausente)}</small>` : ""}` : paso(p) ? `<b class="mc pd" title="La fecha ya pasó y la liga no ha publicado el marcador">FALTA</b><small class="fl">el marcador</small>` : `<b class="mc">${esc(est || hora(p.fecha) || "vs")}</b>`;
  return `<li class="pt">${liga(T, p.local, "eq l" + (g === 1 ? " g" : ""), `${escudo(T, p.local)}<span>${esc(p.local)}</span>`)}
    <span class="ct">${cat ? `<small class="cat">${esc(T.nombre)}</small>` : ""}${centro}${p.fecha || p.cuando ? `<small>${esc(p.fecha ? dia(p.fecha) : p.cuando)}</small>` : ""}${p.sede ? `<small>${esc(p.sede)}</small>` : ""}${p.global && !jugado(p) ? `<small class="gb">Global de ida ${esc(p.global.replace(/ /g, "\u00a0"))}</small>` : ""}</span>
    ${liga(T, p.visita, "eq v" + (g === 2 ? " g" : ""), `<span>${esc(p.visita)}</span>${escudo(T, p.visita)}`)}</li>`;
}
const lista = (T, ps, nada) => (ps.length ? `<ul class="pts">${ps.map((p) => fila(p.T || T, p, !!p.T && !T)).join("")}</ul>` : vacio(nada));

function tabla(T, corta) {
  const t = T.tabla; if (!t || !t.filas.length) return "";
  const todo = !corta && t.filas.some((f) => f.pj != null), n = (v) => (v == null ? "" : v), dg = (v) => (v == null ? "" : (v > 0 ? "+" : "") + v), conDG = t.filas.some((f) => f.dg != null), pasa = (n, i) => pasaLiguilla(T, n, i);
  const cab = todo ? ["PJ", "G", "E", "P", "GF", "GC", "DG", "PTS"] : conDG ? ["PTS", "DG"] : ["PTS"];
  const val = (f) => (todo ? [f.pj, f.g, f.e, f.p, f.gf, f.gc, dg(f.dg), f.pts] : conDG ? [f.pts, dg(f.dg)] : [f.pts]);
  return `${t.titulo ? `<p class="sub">${esc(t.titulo)}</p>` : ""}<div class="tb-w"><table class="tb${todo ? " pos" : ""}"><thead><tr><th class="n">Equipos</th>${cab.map((c) => `<th>${c}</th>`).join("")}</tr></thead><tbody>${(corta ? t.filas.slice(0, 8) : t.filas).map((f, i) => `<tr class="${pasa(f.equipo, i) ? "z1" : "z2"}"><td class="n"><a href="${rutaEq(T.id, f.equipo)}"><i>${String(f.lugar || i + 1).padStart(2, "0")}</i>${escudo(T, f.equipo)}<span>${esc(f.equipo)}</span></a></td>${val(f).map((v, k) => `<td${cab[k] === "PTS" ? ' class="p"' : ""}>${esc(n(v))}</td>`).join("")}</tr>`).join("")}</tbody></table></div>${t.nota && !corta ? `<p class="sub">${esc(t.nota)}</p>` : ""}`;
}
function goleo(T, max) {
  const g = max ? T.goleo.slice(0, max) : T.goleo; if (!g.length) return "";
  return `<div class="tb-w"><table class="tb"><thead><tr><th class="n">Jugador</th><th class="n">Equipo</th><th>Goles</th></tr></thead><tbody>${g.map((x, i) => `<tr><td class="n"><i>${i + 1}</i><span>${esc(x.jugador)}</span></td><td class="n eqc">${esc(x.equipo)}</td><td class="p">${esc(x.goles)}</td></tr>`).join("")}</tbody></table></div>`;
}
// Lo que la liga publicó del goleo es solo el principio de la lista (sus carteles traen los primeros lugares): se dice qué falta.
// En cuanto el encargado captura los goles de los partidos, la lista sale completa de ahí y este aviso se quita solo.
const faltaGoleo = (T) => (T.goleoArchivo && T.goleo.length ? `<p class="fte fl-g"><b>FALTA</b> el resto del goleo: la liga publicó solo ${T.goleo.length === 1 ? "al primer lugar" : `los ${T.goleo.length} primeros lugares`}. Se completa solo cuando se capturan los goles de cada partido.</p>` : "");
// Los que no pueden jugar: quién, de qué equipo y cuánto le falta. Una bolita por cada partido pendiente.
const falta = (x) => { const n = x.partidos; return n ? `<span class="sn-f"><b>${esc(n)}</b><small>${n === 1 ? "partido" : "partidos"}</small>${n <= 6 ? `<i aria-hidden="true">${"<u></u>".repeat(n)}</i>` : ""}</span>` : x.hasta ? `<span class="sn-f"><small>Hasta el</small><b class="f">${esc(dia(x.hasta))}</b></span>` : `<span class="sn-f"><b class="t">${x.fuera ? "Expulsado" : "Suspendido"}</b></span>`; };
const sanc = (T, max) => { const s = max ? T.sancionados.slice(0, max) : T.sancionados; return s.length ? `<ul class="snc">${s.map((x) => `<li>${escudo(T, x.equipo)}<span class="sn-q"><b>${esc(x.jugador)}</b><small>${esc(x.equipo)}</small></span>${falta(x)}</li>`).join("")}</ul>` : ""; };

// Llaves de la liguilla: cada cruce con su global (app/reforma/llaves.js). En el resumen va solo la fase en curso.
const llaves = (T, solo) => llavesHTML(T, { escudo: (n) => escudo(T, n), fecha: dia, solo });

// ---------- marco de la página web ----------
// Encabezado en todas las páginas, con los torneos como menú principal. Cada torneo lleva abajo su propio menú.
const F3 = '<i class="f3" aria-hidden="true"></i>';
const conReg = (L) => !!(L.pag && L.pag.reglas);
const actual = (TS) => (TS.find((t) => t.id === store("liga:torneo")) || TS[0] || {}).id;
const NOMBRE = (L) => { const [a, b, ...r] = L.nombre.split(" "); return { a: a + " " + (b || ""), r: r.join(" ") }; };
// Teléfono, horarios y fotos los pone la liga en su panel (Ajustes). Lo que no haya puesto no deja hueco.
const digitos = (t) => { const d = String(t).replace(/\D/g, ""); return d.length === 10 ? "52" + d : d; };
const tel = (L) => (L.pag && L.pag.phone ? "tel:+" + digitos(L.pag.phone) : ""), wa = (L, txt = "") => (L.pag && L.pag.phone && L.pag.whatsapp ? `https://wa.me/${digitos(L.pag.phone)}${txt ? "?text=" + encodeURIComponent(txt) : ""}` : "");
const enRenglones = (t) => String(t).split(/\n+/).map((x) => x.trim()).filter(Boolean).map((x) => `<p>${esc(x)}</p>`).join("");
function cFotos(L) {
  const f = (L.pag && L.pag.photos) || []; if (!f.length) return "";
  return `<section class="sec"><h2 class="tit">${F3}La liga en fotos</h2><ul class="gal n${Math.min(f.length, 4)}">${f.map((x, i) => `<li><button type="button" data-foto="${i}" aria-label="Ver ${esc(x.text || "foto " + (i + 1))} en grande"><img src="${esc(x.url)}" alt="${esc(x.text || "")}" loading="lazy">${x.text ? `<span>${esc(x.text)}</span>` : ""}</button></li>`).join("")}</ul></section>`;
}
const redes = (L) => `<div class="rd">${tel(L) ? `<a href="${tel(L)}" aria-label="Llamar a la liga">${I.tel}</a>` : ""}${wa(L) ? `<a href="${wa(L)}" target="_blank" rel="noopener" aria-label="WhatsApp de la liga">${I.wa}</a>` : ""}<a href="${esc(L.facebook)}" target="_blank" rel="noopener" aria-label="Facebook de la liga">${I.fb}</a><button type="button" data-w="compartir" aria-label="Compartir esta página">${I.comp}</button><a href="${esc(L.mapa)}" target="_blank" rel="noopener" aria-label="Cómo llegar a la cancha">${I.pin}</a></div>`;
function opciones(TS, sec, sub = {}) {
  const t = actual(TS), O = [["torneos", "#/w/torneos", "Torneos"], ["resultados", ruta(t, "resultados"), "Resultados"], ["equipos", ruta(t, "equipos"), "Equipos"], ["goleo", ruta(t, "goleo"), "Goleo"], ["info", "#/w/info", "Información"], ["entrar", "#/w/entrar", "Entrar"]];
  const on = { resumen: "torneos", liga: "torneos", sancionados: "torneos", reglamento: "torneos" }[sec] || sec;
  return `<ul class="ops">${O.map(([k, h, n]) => `<li><a href="${h}"${k === on ? ' aria-current="page"' : ""} class="op-${k}">${F3}<b>${n}</b>${sub[k] ? `<small>${esc(sub[k])}</small>` : ""}</a></li>`).join("")}</ul>`;
}
// Los torneos: en computadora cada uno despliega sus secciones; en celular van a la vista, uno junto al otro.
const barraTorneos = (TS, T) => `<nav class="tor" aria-label="Torneos"><ul>${TS.map((t) => `<li><a href="${ruta(t.id)}"${T && T.id === t.id ? ' aria-current="page"' : ""}>${esc(t.nombre)}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10l5 5 5-5"/></svg></a><div class="tor-s"><p>${esc(t.fase || t.nombre)}</p>${secs(t).map(([k, v]) => `<a href="${ruta(t.id, k)}">${v}</a>`).join("")}</div></li>`).join("")}</ul></nav>`;
const menuTorneo = (T, sec) => `<nav class="tm" aria-label="Secciones de ${esc(T.nombre)}"><b>${esc(T.nombre)}</b><div class="sts">${secs(T).map(([k, v]) => `<a href="${ruta(T.id, k)}"${k === sec ? ' aria-current="page"' : ""}>${v}</a>`).join("")}</div></nav>`;
// por: lo que va sobre la foto. cuerpo: las tarjetas de abajo.
function marco(L, TS, cuerpo, { sec = "", por = "", T = null, sub = {} } = {}) {
  const ini = sec === "inicio", n = NOMBRE(L), hoy = new Date().getFullYear();
  const accesos = [["#/w/torneos", icon.torneos, "Torneos", "Todas las categorías"], ["#/w/info", icon.partidos, "Información", "Fechas y contacto"], ["#/w/inscripciones", icon.plantel, "Inscripciones", "Trae a tu equipo"]];
  return `<div class="web${ini ? " ini" : ""}">
    <div class="tira"><p>${esc(L.lema)}</p>${redes(L)}<span class="tira-c"><a href="#/w/entrar">Entrar</a><a href="#/w/inscripciones">Inscribir equipo</a></span></div>
    <header class="cab"><button type="button" data-w="menu" class="cab-m" aria-label="Abrir menú" aria-expanded="false">${I.menu}</button><a class="cab-e" href="#/w/inicio" aria-label="${esc(L.nombre)}, inicio"><img src="${MARCA("escudo.webp")}" alt=""><span>${esc(n.a)}<small>${esc(n.r)}</small></span></a>
      <nav class="cab-a" aria-label="Accesos">${accesos.map(([h, ic, t, s]) => `<a href="${h}"${h.endsWith("/" + sec) ? ' aria-current="page"' : ""}>${ic}<span><b>${t}</b>${s}</span></a>`).join("")}<a href="${esc(L.mapa)}" target="_blank" rel="noopener">${I.pin}<span><b>Ubicación</b>${esc(L.sede)}</span></a></nav>
      <a class="cab-c" href="#/w/entrar" aria-label="Entrar a mi panel">${icon.cuenta}</a></header>
    ${barraTorneos(TS, T)}${T ? menuTorneo(T, sec) : ""}
    <section class="por">${por}</section>
    <div class="cu" id="cu">${cuerpo}</div>
    <footer class="pie"><div class="pie-m"><img src="${MARCA("escudo.webp")}" alt="" loading="lazy"><div><p>${esc(L.nombre)}</p><p>${esc(L.lema)}</p><p>${esc(L.temporada)}</p></div></div>
      <nav aria-label="Torneos, al pie"><h3 aria-level="2">Torneos</h3>${TS.map((t) => `<a href="${ruta(t.id)}">${esc(t.nombre)}</a>`).join("")}<a href="#/w/torneos">Todos los torneos</a></nav>
      <nav aria-label="La liga"><h3 aria-level="2">La liga</h3><a href="#/w/info">Información</a>${conReg(L) ? '<a href="#/w/reglamento">Reglamento</a>' : ""}<a href="#/w/inscripciones">Inscripciones</a><a href="#/w/patrocinios">Patrocinadores</a><a href="#/w/ayuda">Ayuda: escribe o llama</a><a href="#/w/entrar">Entrar a mi panel</a></nav>
      <div class="pie-c"><h3 aria-level="2">Contacto</h3><p>${esc(L.sede)}<br>Tijuana, Baja California</p>${tel(L) ? `<p><a href="${tel(L)}">${esc(L.pag.phone)}</a></p>` : ""}${L.pag && L.pag.office ? enRenglones(L.pag.office) : ""}${redes(L)}</div>
      <p class="pie-f">${hoy} · ${esc(L.nombre)}. Tablas, marcadores y goleo publicados por la liga.</p></footer>
    <div class="vl" data-w="cerrar" hidden></div>
    <nav class="cj" data-cj="menu" aria-label="Menú principal" inert><button type="button" class="cj-x" data-w="cerrar" aria-label="Cerrar menú"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button><a class="cj-e" href="#/w/inicio"><img src="${MARCA("escudo.webp")}" alt="${esc(L.nombre)}"></a>
      ${TS.map((t) => `<details class="cj-d"${(T ? T.id : actual(TS)) === t.id ? " open" : ""}><summary>${esc(t.nombre)}</summary>${secs(t).map(([k, v]) => `<a href="${ruta(t.id, k)}"${T && T.id === t.id && k === sec ? ' aria-current="page"' : ""}>${v}</a>`).join("")}</details>`).join("")}
      <ul class="cj-t">${[["#/w/inicio", "Inicio"], ["#/w/torneos", "Todos los torneos"], ["#/w/info", "Información"], ...(conReg(L) ? [["#/w/reglamento", "Reglamento"]] : []), ["#/w/inscripciones", "Inscripciones"], ["#/w/patrocinios", "Patrocinadores"], ["#/w/ayuda", "Ayuda: escribe o llama"], ["#/w/entrar", "Entrar a mi panel"]].map(([h, t]) => `<li><a href="${h}"${h === "#/w/" + sec ? ' aria-current="page"' : ""}>${t}</a></li>`).join("")}</ul>${redes(L)}</nav></div>`;
}
// Sobre la foto: el nombre del torneo o de la página.
const porTorneo = (T) => `<div class="por-t"><h1>${esc(T.nombre)}</h1>${T.raw && T.raw.preview ? '<p class="previa">Solo tú lo ves: no está publicado</p>' : ""}<p>${esc(T.temporada)}</p>${T.fase ? `<p>${esc(T.fase)}</p>` : ""}</div>`;
const porTitulo = (h, p) => `<div class="por-t"><h1${h.length > 13 ? ' class="lg"' : ""}>${esc(h)}</h1>${p ? `<p>${esc(p)}</p>` : ""}</div>`;

// ---------- marco de la app instalada ----------
function marcoApp(L, TS, cuerpo, { sec = "inicio", T = null, titulo = "", sub = "", atras = "" } = {}) {
  const t = (T && T.id) || actual(TS), P = miPanel();
  const de = { liga: "liga", goleo: "liga", sancionados: "liga", resumen: "resultados", equipo: "equipos", torneos: "inicio", info: "inicio" }, sinTorneo = ["entrar", "info", "equipo"];
  // reglamento: el de la liga cuelga de Inicio; el de un torneo, de Tabla
  de.reglamento = T ? "liga" : "inicio"; if (!T) sinTorneo.push("reglamento");
  // inscripciones
  de.inscripciones = "inicio"; sinTorneo.push("inscripciones");
  // barra de abajo
  const on = de[sec] || sec;
  const N = [["inicio", "#/w/inicio", "Inicio", icon.inicio], ["resultados", ruta(t, "resultados"), "Partidos", icon.partidos], ["liga", ruta(t, "liga"), "Tabla", icon.torneos], ["equipos", ruta(t, "equipos"), "Equipos", icon.plantel], ["entrar", P || "#/w/entrar", "Mi panel", icon.cuenta]];
  const eleg = sinTorneo.includes(sec) ? "" : `<select class="ap-t" data-ap="${esc(sec)}" aria-label="Torneo">${TS.map((x) => `<option value="${esc(x.id)}"${x.id === t ? " selected" : ""}>${esc(x.nombre)}</option>`).join("")}</select>`;
  return `<div class="ap${sec === "inicio" ? " ap-ini" : ""}"><header class="ap-h">${atras ? `<a class="ap-a" href="${atras}" aria-label="Volver"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></a>` : `<img src="${MARCA("escudo.webp")}" alt="">`}<div><h1>${esc(titulo)}</h1>${[].concat(sub).filter(Boolean).map((x) => `<p>${esc(x)}</p>`).join("")}</div>${eleg}</header>
    <div class="cu">${cuerpo}</div>
    <nav class="ap-n" aria-label="Secciones">${N.map(([k, h, n, ic]) => `<a href="${h}"${k === on ? ' aria-current="page"' : ""}>${ic}<span>${n}</span></a>`).join("")}</nav></div>`;
}

// ---------- pantallas ----------
// En los resúmenes (inicio, portada, tablero) va solo lo que jugaron dos equipos del torneo: la liga publicó partidos de la jornada 19 de 1ra Fuerza contra equipos de otras categorías y, sin la jornada a la vista, parecían de este torneo. Esos siguen completos en Partidos.
const propio = (T, p) => !p.aparte || (T.equipos.some((e) => e.nombre === p.local) && T.equipos.some((e) => e.nombre === p.visita));
const partidosDe = (todos, porTorneo = 4) => ({
  ult: todos.flatMap((T) => T.partidos.filter((p) => jugado(p) && propio(T, p) && !/consolaci/i.test(p.jornada || "")).sort((a, b) => cuando(b).localeCompare(cuando(a))).slice(0, todos.length > 1 ? porTorneo : 6).map((p) => ({ ...p, T }))),
  prox: todos.flatMap((T) => T.partidos.map((p) => ({ ...p, T }))).filter((p) => !jugado(p) && !paso(p) && p.estado !== "canceled").sort((a, b) => cuando(a).localeCompare(cuando(b))).slice(0, 8),
});
// Con "der" va en la portada y es un resumen: el último de cada torneo (o los tres últimos, si solo hay uno) y tres por venir. "Ver todos" abre la sección completa.
const cResultados = (L, todos, der = "") => { let { ult, prox } = partidosDe(todos, der ? 1 : 2); if (der) { ult = ult.slice(0, Math.max(3, todos.length)); prox = prox.slice(0, 3); }
  return tarjeta("Resultados", `${der && todos.length > 1 ? `<p class="sub">Lo más reciente de cada torneo</p>` : ""}<div class="tabs" role="tablist"><button type="button" role="tab" aria-selected="true" data-tb="u">Últimos</button><button type="button" role="tab" aria-selected="false" data-tb="p">Próximos</button></div><div data-pn="u">${lista(todos.length > 1 ? null : todos[0], ult, "Todavía no hay partidos jugados.")}</div><div data-pn="p" hidden>${lista(todos.length > 1 ? null : todos[0], prox, L.calendario || "Todavía no están cargados los próximos partidos.")}</div>`, { cls: "ancha", der }); };
const cTorneos = (todos) => `<div class="bns">${todos.map((T) => { const n = Math.max(T.total, T.equipos.length); return `<a class="bn" href="${ruta(T.id)}"><small>${esc(T.temporada)}</small><b>${esc(T.nombre)}</b><span>${esc([n ? n + " equipos" : "", T.fase].filter(Boolean).join(" · "))}</span></a>`; }).join("")}</div>`;

// Lo primero que se ve: los marcadores de la liga sobre la cancha.
function tablero(todos) {
  const { ult } = partidosDe(todos); if (!ult.length) return "";
  return `<div class="mrc" tabindex="0" role="group" aria-label="Últimos resultados">${ult.map((p) => `<a href="${ruta(p.T.id, "resultados")}"><small>${esc(p.T.nombre)}${p.jornada ? " · " + esc(p.jornada) : ""}</small><span>${escudo(p.T, p.local, "mn")}<i>${esc(p.local)}</i><b>${p.gl}</b></span><span>${escudo(p.T, p.visita, "mn")}<i>${esc(p.visita)}</i><b>${p.gv}</b></span></a>`).join("")}</div>`;
}
function vInicio(L, todos) {
  return `${tablero(todos)}
    ${vid("liga")}<div class="dos">${cResultados(L, todos, mas(ruta(actual(todos), "resultados"), "Ver todos"))}<div class="dos-d">${cAsistente(L)}${cInscribe(L)}${cLideres(todos)}${tarjeta("Tu lugar en la liga", `<div class="lug"><p>Encargados, administradores de equipo y jugadores entran desde aquí a su panel.</p><a class="btn" href="#/w/entrar">Entrar a mi panel</a></div>`)}</div></div>
    <section class="sec"><h2 class="tit">${F3}Torneos y categorías</h2>${cTorneos(todos)}</section>
    ${cFotos(L)}${cPatrocinios(L)}<div id="pub-chat"></div>`;
}
// El líder de goleo de cada torneo, de más a menos goles.
const cLideres = (todos) => {
  const g = todos.filter((t) => t.goleo[0]).sort((a, b) => b.goleo[0].goles - a.goleo[0].goles); if (!g.length) return "";
  return tarjeta("Líderes de goleo", `${g.length > 1 ? `<p class="sub">El que va primero en cada torneo</p>` : ""}<ul class="lid">${g.map((t) => `<li><a href="${ruta(t.id, "goleo")}">${escudo(t, t.goleo[0].equipo)}<span><small>${esc(t.nombre)}</small><b>${esc(t.goleo[0].jugador)}</b>${esc(t.goleo[0].equipo)}</span><strong>${esc(t.goleo[0].goles)}</strong></a></li>`).join("")}</ul>`, { cls: "lide", der: mas(ruta(g[0].id, "goleo"), "Ver todo") });
};
// Espacios que llena la liga (campos "inscripciones" y "patrocinadores" de su archivo). Mientras no los llene, llevan a su Facebook.
const fb = (L, t, cls = "btn") => `<a class="${cls}" href="${esc(L.facebook)}" target="_blank" rel="noopener">${t}</a>`;
const abiertas = (L) => !!(L.pag && L.pag.signup);   // la liga recibe solicitudes desde la página
function cInscribe(L, aqui = false) {
  const i = L.inscripciones || {};
  // solicitud en la página: se agrega a lo que ya había para preguntar
  const pide = abiertas(L) && !aqui ? '<a class="btn" href="#/w/inscripciones">Inscribir a mi equipo</a>' : "", cls = abiertas(L) ? "btn otra" : "btn";
  const contacto = i.enlace ? `<a class="${cls}" href="${esc(i.enlace)}" target="_blank" rel="noopener">${abiertas(L) ? "Más información" : "Inscribir a mi equipo"}</a>` : wa(L) ? `<a class="${cls}" href="${esc(wa(L, `Hola, quiero inscribir a mi equipo en la ${L.nombre}.`))}" target="_blank" rel="noopener">Preguntar por WhatsApp</a>` : tel(L) ? `<a class="${cls}" href="${tel(L)}">Llamar a la liga</a>` : fb(L, "Preguntar en Facebook", cls);
  return `<section class="insc lisa"><div><small>Inscripciones</small><h2>${esc(i.titulo || `Trae a tu equipo a la ${NOMBRE(L).a}`)}</h2><p>${esc(i.texto || "Pregunta a la liga por lugares, fechas y requisitos del siguiente torneo.")}</p><p class="insc-b">${pide}${contacto}</p></div></section>`;
}
function cPatrocinios(L, titulo = true) {
  const ps = L.patrocinadores || [], libres = Math.max(0, 4 - ps.length);
  return `<section class="sec patr">${titulo ? `<h2 class="tit">${F3}Patrocinadores</h2>` : ""}<ul>${ps.map((p) => `<li><a href="${esc(p.enlace || L.facebook)}" target="_blank" rel="noopener">${p.logo ? `<img src="${esc(p.logo)}" alt="${esc(p.nombre)}" loading="lazy">` : `<b>${esc(p.nombre)}</b>`}</a></li>`).join("")}${Array.from({ length: libres }, () => `<li><a class="libre" href="${esc(L.facebook)}" target="_blank" rel="noopener">${F3}<b>Tu marca aquí</b></a></li>`).join("")}</ul></section>`;
}
// El asistente de la liga: contesta por escrito o en una llamada por internet, sin costo (app/asistente/).
const llamarAsistente = async () => (await import("../asistente/flotante.js")).llamar();
const cAsistente = (L) => `<section class="as-portada"><small>Asistente de la liga</small><h2>¿Tienes una duda? Llama o escribe</h2><p>Te contesta el asistente automático con lo que la ${esc(NOMBRE(L).a)} tiene publicado: horarios, tabla, goleo, cancha e inscripciones.</p><div class="as-dos"><button type="button" data-as-op="llamar">${ICONO.tel}Llamar</button><button type="button" data-as-op="escribir">${ICONO.chat}Escribir</button></div></section>`;
const vAyuda = (L) => `<div class="as-ayuda"><div id="as-ayuda"></div><div class="as-col">${cAsistente(L)}
  ${tel(L) || wa(L) ? tarjeta("Habla con una persona", `<div class="lug">${tel(L) ? `<p class="gr">${esc(L.pag.phone)}</p>` : ""}${L.pag && L.pag.office ? enRenglones(L.pag.office) : ""}<div class="dos-b">${tel(L) ? `<a class="btn" href="${tel(L)}">Llamar a la liga</a>` : ""}${wa(L) ? `<a class="btn" href="${wa(L)}" target="_blank" rel="noopener">WhatsApp</a>` : ""}</div></div>`) : tarjeta("Habla con una persona", `<div class="lug"><p>La liga contesta en su página de Facebook.</p><a class="btn" href="${esc(L.facebook)}" target="_blank" rel="noopener">Abrir Facebook</a></div>`)}
  ${tarjeta("La cancha", `<div class="lug"><p class="gr">${esc(L.sede)}</p><p>Tijuana, Baja California</p><a class="btn" href="${esc(L.mapa)}" target="_blank" rel="noopener">Cómo llegar</a></div>`)}</div></div>`;
const vInscribe = (L, todos, forma = "") => `${forma && esApp() ? forma + cInscribe(L, true) : cInscribe(L, !!forma) + forma}
  <section class="sec"><h2 class="tit">${F3}Categorías de la liga</h2>${cTorneos(todos)}</section>
  ${tarjeta("¿Ya estás en un equipo?", `<div class="lug"><p>Administradores y jugadores entran a su panel con su cuenta.</p><a class="btn" href="#/w/entrar">Entrar a mi panel</a></div>`)}`;
const vPatrocinios = (L) => `${cPatrocinios(L, false)}${tarjeta("Anúnciate con la liga", `<div class="lug"><p>Tu marca puede aparecer aquí, a la vista de equipos, jugadores y afición. Pide informes directamente con la liga.</p>${fb(L, "Pedir informes en Facebook")}</div>`)}`;
const vTorneos = (todos) => cTorneos(todos);
const instalar = () => (/iphone|ipad|ipod/i.test(navigator.userAgent) ? "En tu iPhone: toca Compartir y luego «Agregar a inicio»." : "En tu celular: abre el menú del navegador y toca «Instalar app» o «Agregar a pantalla principal».");
const vInfo = (L, app) => `<div class="cols">${tarjeta("La cancha", `<div class="lug"><p class="gr">${esc(L.sede)}</p><p>Tijuana, Baja California</p><a class="btn" href="${esc(L.mapa)}" target="_blank" rel="noopener">Cómo llegar</a></div>`)}
  ${conReg(L) ? tarjeta("Reglamento y documentos", `<div class="lug"><p>Las reglas de la liga y de cada torneo, para consultarlas cuando haga falta.</p><a class="btn" href="#/w/reglamento">Ver reglamento</a></div>`) : ""}
  ${L.calendario ? tarjeta("Fechas que vienen", `<div class="lug">${L.calendario.split(/(?<=\.)\s+/).map((x) => `<p>${esc(x)}</p>`).join("")}</div>`) : ""}
  ${L.pag && L.pag.play ? tarjeta("Días y horas de juego", `<div class="lug">${enRenglones(L.pag.play)}</div>`) : ""}
  ${tel(L) || (L.pag && L.pag.office) ? tarjeta("Habla con la liga", `<div class="lug">${tel(L) ? `<p class="gr">${esc(L.pag.phone)}</p>` : ""}${L.pag.office ? enRenglones(L.pag.office) : ""}${tel(L) ? `<div class="dos-b"><a class="btn" href="${tel(L)}">Llamar</a>${wa(L) ? `<a class="btn" href="${wa(L)}" target="_blank" rel="noopener">WhatsApp</a>` : ""}</div>` : ""}</div>`) : ""}
  ${tarjeta(tel(L) ? "Avisos de la liga" : "Contacto", `<div class="lug"><p>La liga publica avisos, roles de juego y fotos en su página de Facebook.</p><a class="btn" href="${esc(L.facebook)}" target="_blank" rel="noopener">Abrir Facebook</a></div>`)}
  ${cAsistente(L)}
  ${app ? "" : tarjeta("Llévala en tu celular", `<div class="lug"><p>${instalar()}</p><button type="button" class="btn" data-w="compartir">Compartir la página</button></div>`)}</div>${cFotos(L)}`;

// La app abre en lo de hoy: partidos, tabla y goleo del torneo elegido.
function vHoy(L, T) {
  const tb = tabla(T, true);
  return `${cResultados(L, [T])}
    ${tarjeta("Tabla", tb || vacio("Todavía no está cargada la tabla de este torneo."), { der: tb ? mas(ruta(T.id, "liga"), "Completa") : "" })}
    ${tarjeta("Goleadores", goleo(T, 5) || vacio("Todavía no está cargado el goleo de este torneo."), { der: T.goleo.length ? mas(ruta(T.id, "goleo"), "Todos") : "" })}
    ${conReg(L) ? `<a class="fila-l" href="#/w/reglamento">Reglamento y documentos${I.va}</a>` : ""}
    <!-- inscripciones -->
    ${abiertas(L) ? `<a class="fila-l" href="#/w/inscripciones">Inscribe a tu equipo${I.va}</a>` : ""}
    ${cAsistente(L)}
    <a class="fila-l" href="#/w/info">Cancha, fechas y contacto${I.va}</a><a class="fila-l" href="#/w/ayuda">Ayuda: escribe o llama a la liga${I.va}</a>`;
}

function vResumen(T) {
  const tb = tabla(T, true), ll = llaves(T, true), js = [...new Set(T.partidos.map((p) => p.jornada).filter(Boolean))], act = [...js].reverse().find((j) => T.partidos.some((p) => p.jornada === j && (jugado(p) || paso(p)))) || js[0];
  return `<div class="cols">
    ${ll ? tarjeta(T.fase || "Eliminatoria", ll + fuente(T), { der: mas(ruta(T.id, "liga")) }) : ""}
    ${tb || !ll ? tarjeta("Tabla general", (tb || vacio("Todavía no está cargada la tabla de este torneo.")) + (ll ? "" : fuente(T)), { der: tb ? mas(ruta(T.id, "liga")) : "" }) : ""}
    ${tarjeta(act && !/^j?\d/i.test(act) ? act : "Jornada", js.length ? `<div data-jr>${jornada(T, act)}</div>${js.length > 1 ? `<div class="jns" role="group" aria-label="Jornadas">${js.map((j) => `<button type="button" data-jn="${esc(j)}" aria-pressed="${j === act}">${esc(/^j\d+$/i.test(j) ? j.slice(1).padStart(2, "0") : j)}</button>`).join("")}</div>` : ""}` : vacio("Todavía no están cargados los partidos de este torneo."), { der: js.length ? mas(ruta(T.id, "resultados")) : "" })}
    ${tarjeta("Goleadores", goleo(T, 8) || vacio("Todavía no está cargado el goleo de este torneo."), { der: T.goleo.length ? mas(ruta(T.id, "goleo")) : "" })}
    ${tarjeta("Sancionados", sanc(T, 8) || vacio("Todavía no hay sanciones cargadas."), { der: T.sancionados.length ? `<small>${Math.min(8, T.sancionados.length)} de ${T.sancionados.length}</small>` : "" })}</div>`;
}
const jornada = (T, j) => lista(T, T.partidos.filter((p) => p.jornada === j), "Sin partidos en esta jornada.");
function vLiga(T) {
  const ll = llaves(T), tb = tabla(T, false);
  return (ll ? tarjeta(T.fases.length > 1 ? "Liguilla" : T.fase || "Eliminatoria", ll + fuente(T), {}) : "") + (tb || !ll ? tarjeta("Tabla general", (tb || vacio("Todavía no está cargada la tabla de este torneo.")) + fuente(T) + fbk("tabla", tb) + vid(T.id)) : "");
}
const esLiguilla = (p) => p.llave != null || p.ronda != null || p.ko;
function vResultados(T) {
  const js = [...new Set(T.partidos.map((p) => p.jornada).filter(Boolean))], op = (v) => `<option value="${esc(v)}">${esc(v)}</option>`, eq = T.equipos.map((e) => e.nombre).sort((a, b) => a.localeCompare(b, "es"));
  return `<form class="fil" data-fil>${tarjeta("Filtrar partidos", `<div class="fl"><label>Fase<select name="fase"><option value="">Todas</option>${T.partidos.some((p) => !esLiguilla(p)) ? '<option value="r">Fase regular</option>' : ""}${T.partidos.some(esLiguilla) ? '<option value="l">Liguilla</option>' : ""}</select></label><label>Jornada<select name="j"><option value="">Todas</option>${js.map(op).join("")}</select></label></div>`)}
    <details class="tj av"><summary class="tj-h"><h2>Más filtros</h2></summary><div class="fl"><label>Estado<select name="e"><option value="">Cualquiera</option><option value="j">Jugado</option><option value="p">Pendiente</option></select></label><label>Equipo<select name="q"><option value="">Todos</option>${eq.map(op).join("")}</select></label></div></details></form>
    ${tarjeta("Resultados", `<div data-res>${lista(T, T.partidos, "Todavía no están cargados los partidos de este torneo.")}</div>${fuente(T)}${vid(T.id)}`, {})}`;
}
const vEquipos = (T) => `<section class="tj"><header class="tj-h"><h2>${T.equipos.length} equipos</h2>${T.equipos.length ? `<label class="bus"><input type="search" placeholder="Buscar" aria-label="Buscar equipo" data-bus>${I.lupa}</label>` : ""}</header>${T.equipos.length ? "" : vacio("Todavía no están cargados los equipos de este torneo.")}</section>
  <div class="eqs">${T.equipos.map((e) => `<a class="ec" data-n="${esc(norm(e.nombre))}" href="${rutaEq(T.id, e.nombre)}">${escudo(T, e.nombre, "xl")}<b>${esc(e.nombre)}</b><small>Tijuana</small></a>`).join("")}</div>`;

function vEquipo(T, e, sub) {
  const ps = T.partidos.filter((p) => p.local === e.nombre || p.visita === e.nombre), hechos = ps.filter((p) => jugado(p) || paso(p)), u = hechos[hechos.length - 1], prox = ps.filter((p) => !hechos.includes(p));
  const tabs = { resumen: "Resumen", plantilla: "Plantilla", calendario: "Calendario" }, S = tabs[sub] ? sub : "resumen", tf = T.tabla && T.tabla.filas.findIndex((f) => f.equipo === e.nombre), gs = T.goleo.filter((g) => g.equipo === e.nombre), sus = T.sancionados.filter((x) => x.equipo === e.nombre);
  const tabsH = `<nav class="sts" aria-label="Secciones del equipo">${Object.entries(tabs).map(([k, v]) => `<a href="${rutaEq(T.id, e.nombre, k)}"${k === S ? ' aria-current="page"' : ""}>${v}</a>`).join("")}</nav>`, cab = `<div class="por-t ce" style="--l:${Math.max(...e.nombre.split(/\s+/).map((w) => w.length), 6)}">${escudo(T, e.nombre, "xl")}<div><h1>${esc(e.nombre)}</h1><p>${esc(T.nombre)}</p><p>${esc(T.temporada)}</p></div></div>`;
  let c;
  if (S === "calendario") c = tarjeta("Calendario", lista(T, ps, "Todavía no están cargados los partidos de este equipo."));
  else if (S === "plantilla") c = tarjeta("Plantilla", (e.jugadores || []).length ? `<ul class="plt">${e.jugadores.map((j) => `<li><i>${esc(j.numero || "")}</i>${esc(j.nombre)}</li>`).join("")}</ul>` : vacio("El equipo todavía no registra a sus jugadores."));
  else c = `<div class="cols">${tarjeta("Último partido", u ? `<div class="up"><p><span>${esc(u.jornada || T.fase || T.nombre)}</span><b>${esc(u.sede || "")}</b><span>${esc(u.fecha ? largo(u.fecha) : u.cuando || "")}</span></p>${[["local", "gl"], ["visita", "gv"]].map(([k, g]) => `<div>${escudo(T, u[k])}<b>${esc(u[k])}</b>${jugado(u) ? `<strong>${u[g]}</strong>` : ""}</div>`).join("")}${jugado(u) ? "" : `<small>FALTA el marcador: la fecha ya pasó${u.global ? ` · Global de ida ${esc(u.global)}` : ""}</small>`}</div>` : vacio("Todavía no hay partidos jugados."))}
    ${tf >= 0 && T.tabla ? tarjeta("En la tabla", `<div class="lugar"><b>${T.tabla.filas[tf].lugar || tf + 1}º</b><span>lugar con ${T.tabla.filas[tf].pts} puntos</span></div>`, { der: mas(ruta(T.id, "liga"), "Ver tabla") }) : ""}
    ${prox.length ? tarjeta("Próximos partidos", lista(T, prox, "")) : ""}
    ${gs.length ? tarjeta("Goleadores", goleo({ goleo: gs })) : ""}
    ${sus.length ? tarjeta("No pueden jugar", sanc({ ...T, sancionados: sus })) : ""}
    ${hechos.length > 1 ? tarjeta("Últimos resultados", lista(T, hechos.slice().reverse().slice(0, 5), "")) : ""}</div>`;
  return { cab, tabsH, c };
}

function vEntrar() {
  const d = mode === "demo", P = [["liga", "torneos", "Encargado de la liga", "Torneos, calendario, resultados, sanciones, credenciales y finanzas de la liga."], ["admin", "alineacion", "Administrador de equipo", "Arma la formación, lleva el plantel, los partidos y las cuentas de tu equipo."], ["jugador", "plantel", "Jugador", "Mira la formación, tu tarjeta, tus partidos y tu cuenta."]];
  return `${tarjeta("¿Quién eres?", `<div class="prs">${P.map(([k, ic, t, s]) => (d ? `<button type="button" class="pr" data-rol="${k}">` : `<a class="pr" href="#/cuenta">`) + `${icon[ic]}<span><b>${t}</b><small>${s}</small></span>` + (d ? "</button>" : "</a>")).join("")}</div>`, {})}
    ${d ? `<p class="nota">Versión de presentación: se entra con un toque, sin contraseña. Lo que cambies se guarda solo en este aparato.</p>` : ""}`;
}

// ---------- dibujo y eventos ----------
// El nombre de la pestaña dice dónde estás: sirve para el historial, para compartir y para los buscadores.
function tituloDe(L, T, sec, b, c) {
  const e = T && b === "equipo" && T.equipos.find((x) => slug(x.nombre) === decodeURIComponent(c || ""));
  const p = e ? `${e.nombre}, ${T.nombre}` : T ? (SEC[b] && b !== "resumen" ? `${SEC[b]} de ${T.nombre}` : T.nombre) : { torneos: "Torneos", info: "Cancha y contacto", ayuda: "Ayuda", inscripciones: "Inscribe a tu equipo", patrocinios: "Patrocinadores", reglamento: "Reglamento", entrar: "Entrar" }[sec];
  return p ? `${p} | ${L.nombre}` : `${L.nombre} | Tablas, resultados y goleo`;
}
export async function renderSitio(app, partes) {
  const L = { ...(await archivo()), pag: await pagina() }, [, s0, a, b, c, dd] = partes, sec = s0 || "inicio", ap = esApp(), aqui = location.hash; document.body.classList.remove("embed");
  applyTheme({ name: L.nombre, theme: { colors: TEMA, card: "escudo", pattern: "franjas" } }, new URL("../../icons/favicon.png", import.meta.url).href);
  document.body.classList.add("sitio");
  const TS = await torneos(), todos = async () => (await Promise.all(TS.map((t) => torneo(t.id)))).filter(Boolean);
  let html, T = null, clave = sec, chat = null;
  const pon = (cuerpo, w, m) => { html = ap ? marcoApp(L, TS, cuerpo, m) : marco(L, TS, cuerpo, w); };
  if (sec === "t") {
    T = await torneo(decodeURIComponent(a || "")); if (T) store("liga:torneo", T.id);
    const e = T && b === "equipo" && T.equipos.find((x) => slug(x.nombre) === decodeURIComponent(c || ""));
    if (!T || (b === "equipo" && !e)) { clave = "nada"; pon(vacio(T ? "Este equipo no está en el torneo." : "Este torneo no está publicado."), { por: porTitulo("No disponible") }, { titulo: "No disponible", atras: "#/w/inicio" }); }
    else if (e) { const v = vEquipo(T, e, dd); clave = "equipo:" + T.id + e.nombre; pon(v.tabsH + v.c, { sec: "equipos", T, por: v.cab }, { sec: "equipo", T, titulo: e.nombre, sub: T.nombre, atras: ruta(T.id, "equipos") }); }
    else {
      const s = SEC[b] ? b : "resumen";
      const R = s === "reglamento" && (await import("./reglamento.js")), vReg = (t) => R.vTorneo(t, L.pag, !!L.pag.rulebook || (L.pag.docs || []).some((x) => !x.tournament_id));
      // cada pestaña
      const v = { ...(R && { reglamento: vReg }), resumen: vResumen, liga: vLiga, resultados: vResultados, equipos: vEquipos, goleo: (t) => tarjeta("Goleadores", (goleo(t) || vacio("Todavía no está cargado el goleo de este torneo.")) + faltaGoleo(t) + fbk("goleo", t.goleo.length)),
        // sancionados
        sancionados: (t) => tarjeta("Jugadores sancionados", sanc(t) ? `<p class="sub">No pueden jugar. Se descuenta un partido cada vez que su equipo juega.</p>` + sanc(t) : vacio("Todavía no hay sanciones cargadas.")) }[s];
      // tablas de la app
      const seg = ["liga", "goleo", "sancionados", "reglamento"].includes(s) ? `<nav class="sts" aria-label="Tablas">${[["liga", "Tabla"], ["goleo", "Goleo"], ["sancionados", "Sancionados"], ...(T.reglas ? [["reglamento", "Reglas"]] : [])].map(([k, n]) => `<a href="${ruta(T.id, k)}"${k === s ? ' aria-current="page"' : ""}>${n}</a>`).join("")}</nav>` : "";
      clave = "t:" + s; pon((ap ? seg : "") + v(T), { sec: s, T, por: porTorneo(T) }, { sec: s, T, titulo: { resultados: "Partidos", liga: "Tabla", goleo: "Goleo" }[s] || SEC[s], sub: T.raw && T.raw.preview ? "Solo tú lo ves" : T.fase });
    }
  } else if (sec === "entrar") pon(vEntrar(), { sec, por: porTitulo("Entrar", "Cada quien ve lo suyo: la liga, su equipo o su tarjeta.") }, { sec, titulo: "Mi panel", sub: L.nombre });
  else if (sec === "reglamento") pon((await import("./reglamento.js")).vLiga(L.pag, await todos()), { sec, por: porTitulo("Reglamento", L.nombre) }, { sec, titulo: "Reglamento", sub: L.nombre, atras: "#/w/info" });
  else if (sec === "info") pon(vInfo(L, ap), { sec, por: porTitulo("Información", L.lema) }, { sec, titulo: "Información", sub: L.nombre, atras: "#/w/inicio" });
  else if (sec === "inscripciones") { const Ts = await todos(), forma = abiertas(L) ? (await import("./inscribe.js")).forma(L, Ts) : ""; pon(vInscribe(L, Ts, forma), { sec, por: porTitulo("Inscripciones", L.nombre) }, { sec, titulo: "Inscripciones", sub: L.nombre, atras: "#/w/inicio" }); }
  else if (sec === "ayuda") pon(vAyuda(L), { sec, por: porTitulo("Ayuda", "Escribe o llama: te contesta el asistente de la liga") }, { sec: "info", titulo: "Ayuda", sub: L.nombre, atras: "#/w/info" });
  else if (ap) { clave = "inicio"; const t = await torneo(actual(TS)); pon(vHoy(L, t), {}, { sec: "inicio", titulo: "Liga Reforma", sub: [t.temporada, t.fase] }); }
  else {
    const Ts = await todos();
    if (sec === "torneos") pon(vTorneos(Ts), { sec, por: porTitulo("Torneos", L.temporada) });
    else if (sec === "patrocinios") pon(vPatrocinios(L), { sec, por: porTitulo("Patrocinadores", L.nombre) });
    else {
      clave = "inicio"; const ta = Ts.find((t) => t.id === actual(TS)) || Ts[0], g = ta && ta.goleo[0]; // el dato es del torneo que abre esa opción
      pon(vInicio(L, Ts), { sec: "inicio", por: `<h1 class="sr">${esc(L.nombre)}: tablas, resultados y goleo</h1><div class="ban"><a class="ban-e" href="#/w/inicio" aria-hidden="true" tabindex="-1">${esc(NOMBRE(L).a.split(" ")[0])}<br>${esc(NOMBRE(L).a.split(" ")[1] || "")}<small>${esc(NOMBRE(L).r)}</small></a><nav aria-label="Secciones">${opciones(TS, "inicio", { torneos: `${Ts.length} en juego`, resultados: ta && `${ta.nombre} · ${ta.fase}`, equipos: ta && `${ta.nombre} · ${Math.max(ta.total, ta.equipos.length)} equipos`, goleo: g ? `${ta.nombre} · ${g.jugador}, ${g.goles} goles` : "", info: "Cancha, fechas y contacto", entrar: "Liga, equipos y jugadores" })}</nav></div>` });
      chat = Ts.find((t) => t.raw);
    }
  }
  document.body.classList.toggle("con-tm", !ap && !!T && clave !== "nada"); document.body.classList.toggle("en-ini", clave === "inicio");
  const llega = await escena.ir(clave);
  if (location.hash !== aqui) return llega();
  app.innerHTML = html; window.scrollTo(0, 0); llega();
  document.title = tituloDe(L, T, sec, b, c);
  // El asistente por escrito: en la portada (antes iba aquí el chat sencillo de app/chatbot.js) y en la sección de Ayuda.
  const pc = document.getElementById("pub-chat"), pa = document.getElementById("as-ayuda");
  if (pc && chat) import("../asistente/chat.js").then(async (a) => { await (await import("../asistente/flotante.js")).estilo(); a.montarChat(pc, { llamar: llamarAsistente }); });
  if (pa) import("../asistente/chat.js").then(async (a) => { await (await import("../asistente/flotante.js")).estilo(); a.montarChat(pa, { titulo: "Escríbele a la liga", llamar: llamarAsistente }); });
  eventos(app, L, T);
}

function eventos(app, L, T) {
  const W = app.firstElementChild, vl = W.querySelector(".vl"); let abierto = null, boton = null;
  const cerrar = () => { if (!abierto) return; abierto.inert = true; abierto.classList.remove("ab"); vl.hidden = true; boton.setAttribute("aria-expanded", "false"); document.body.classList.remove("fijo"); boton.focus({ preventScroll: true }); abierto = null; };
  const abrir = (k, b) => { abierto = W.querySelector(`[data-cj="${k}"]`); boton = b; abierto.inert = false; abierto.classList.add("ab"); vl.hidden = false; b.setAttribute("aria-expanded", "true"); document.body.classList.add("fijo"); const f = abierto.querySelector("a"); if (f) f.focus({ preventScroll: true }); };
  const tor = W.querySelector(".tor"); if (tor && tor.matches(":hover")) { tor.classList.add("quieto"); tor.onpointerleave = () => tor.classList.remove("quieto"); } // recién elegido un torneo, su lista no se vuelve a abrir sola
  W.onkeydown = (e) => { if (e.key === "Escape") cerrar(); };
  W.onsubmit = async (e) => { const f = e.target.closest("[data-solicita]"); if (f) { e.preventDefault(); (await import("./inscribe.js")).envia(f, L); } };
  W.onclick = async (e) => {
    const ft = e.target.closest("[data-foto]"); if (ft) { const x = L.pag.photos[+ft.dataset.foto]; return (await import("../sheet.js")).open(x.text || "La liga en fotos", L.nombre, `<img class="foto-g" src="${esc(x.url)}" alt="${esc(x.text || "Foto de la liga")}">`); }
    const f = e.target.closest("[data-fbk]"); if (f) return compartirEnFacebook(f.dataset.fbk, T);
    const vd = e.target.closest("[data-video]"); if (vd) return (await import("../video/index.js")).abrir({ alcance: vd.dataset.video });
    const as = e.target.closest("[data-as-op]"); if (as) return as.dataset.asOp === "llamar" ? llamarAsistente() : (await import("../asistente/flotante.js")).escribir();
    const w = e.target.closest("[data-w]"), r = e.target.closest("[data-rol]"), tb = e.target.closest("[data-tb]"), jn = e.target.closest("[data-jn]");
    if (w) { const k = w.dataset.w; if (k === "cerrar") return cerrar(); if (k === "compartir") { try { if (navigator.share) await navigator.share({ title: L.nombre, url: location.href }); else if (sinSenal()) toast("WhatsApp necesita internet.", true); else open("https://wa.me/?text=" + encodeURIComponent(L.nombre + " " + location.href), "_blank", "noopener"); } catch (err) { /* canceló */ } return; } return abrir(k, w); }
    if (r) { r.disabled = true; await entrarComo(r.dataset.rol); return; }
    if (tb) { W.querySelectorAll("[data-tb]").forEach((x) => x.setAttribute("aria-selected", x === tb)); W.querySelectorAll("[data-pn]").forEach((x) => { x.hidden = x.dataset.pn !== tb.dataset.tb; }); }
    if (jn) { W.querySelectorAll("[data-jn]").forEach((x) => x.setAttribute("aria-pressed", x === jn)); W.querySelector("[data-jr]").innerHTML = jornada(T, jn.dataset.jn); }
    if (e.target.closest(".cj a") && abierto) { abierto = null; document.body.classList.remove("fijo"); }
  };
  const bus = W.querySelector("[data-bus]"); if (bus) bus.oninput = () => { const q = norm(bus.value.trim()); W.querySelectorAll(".ec").forEach((x) => { x.hidden = !!q && !x.dataset.n.includes(q); }); };
  const fil = W.querySelector("[data-fil]"); if (fil) fil.onchange = () => { const f = new FormData(fil), j = f.get("j"), es = f.get("e"), q = f.get("q"), fa = f.get("fase"); W.querySelector("[data-res]").innerHTML = lista(T, T.partidos.filter((p) => (!fa || (fa === "l") === !!esLiguilla(p)) && (!j || p.jornada === j) && (!es || (es === "j") === jugado(p)) && (!q || p.local === q || p.visita === q)), "No hay partidos con esos filtros."); };
  const ap = W.querySelector("[data-ap]"); if (ap) ap.onchange = () => { store("liga:torneo", ap.value); if (ap.dataset.ap === "inicio") window.__reload(); else location.hash = ruta(ap.value, ap.dataset.ap); };
}
