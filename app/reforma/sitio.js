// Página de la liga. Acomodo: franja con tres botones redondos, barra con menú, escudo y cuenta,
// barra del torneo con su propio menú, y tarjetas con franja de color. Rutas:
//   #/                                  entrada (la cámara que avanza) y de ahí a la página
//   #/w/inicio  #/w/torneos  #/w/entrar
//   #/w/t/<torneo>/<resumen|liga|resultados|goleo|equipos|sancionados>
//   #/w/t/<torneo>/equipo/<equipo>/<resumen|plantilla|calendario>
import { esc, icon, norm } from "../util.js";
import { applyTheme } from "../theme.js";
import { mode } from "../cloud.js";
import { mountChat } from "../chatbot.js";
import { archivo, torneos, torneo, jugado, paso, slug, cuando } from "./datos.js";
import { entrarComo } from "./semilla.js";
import * as entrada from "./entrada.js";

export const TEMA = { bg: "#05070f", panel: "#0c1122", raise: "#141b36", line: "#26315a", text: "#ffffff", muted: "#a9b4d6", primary: "#ff7800", primarySoft: "#ff9a45", onPrimary: "#0a0a0a" };
const SEC = { resumen: "Resumen", liga: "Liga", resultados: "Resultados", goleo: "Goleo", equipos: "Equipos", sancionados: "Jugadores sancionados" };
const MARCA = (f) => new URL("../../img/marca/" + f, import.meta.url).href;
const I = {
  menu: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M3 12h18M3 18h18"/></svg>',
  fb: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 8.5h2.6V5H14c-2.5 0-4 1.6-4 4v2H7.6v3.5H10V21h3.6v-6.5h2.6l.6-3.5h-3.2V9.300c0-.5.2-.8.4-.8z" fill="currentColor" stroke="none"/></svg>',
  pin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s6.500-6 6.500-11a6.500 6.500 0 1 0-13 0c0 5 6.500 11 6.500 11z"/><circle cx="12" cy="10" r="2.300"/></svg>',
  comp: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V4M8 7.500L12 4l4 3.500M6 12v7.500h12V12"/></svg>',
  lupa: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.500" cy="10.500" r="6"/><path d="M15 15l5.500 5.500"/></svg>',
};
const ruta = (t, s = "resumen") => `#/w/t/${encodeURIComponent(t)}/${s}`;
const rutaEq = (t, e, s = "resumen") => `#/w/t/${encodeURIComponent(t)}/equipo/${encodeURIComponent(slug(e))}/${s}`;

// ---------- piezas ----------
const dia = (iso) => (iso ? new Date(iso).toLocaleDateString("es-MX", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/Tijuana" }).replace(/\//g, ".") : "");
const hora = (iso) => (/T/.test(iso || "") ? new Date(iso).toLocaleTimeString("es-MX", { hour: "numeric", minute: "2-digit", timeZone: "America/Tijuana" }) : "");
const largo = (iso) => (iso ? new Date(iso).toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "America/Tijuana" }) : "");
const iniciales = (n) => { const w = String(n).replace(/\b(f\.?c\.?|dep\.?|deportivo|club)\b\.?/gi, " ").replace(/[^\p{L}\p{N}. ]/gu, "").trim().split(/\s+/).filter(Boolean); return ((w.length > 1 ? w[0][0] + w[1][0] : (w[0] || n).replace(/\./g, "").slice(0, 2)) || "").toUpperCase(); };
const PAL = [["#0018d6", "#fff"], ["#ff7800", "#0a0a0a"], ["#f3f5fb", "#0018d6"], ["#2c3a72", "#fff"]];
// Escudo del equipo; si la liga aún no lo sube, un parche con sus iniciales.
function escudo(T, nombre, cls = "") {
  const e = T && T.equipos.find((x) => x.nombre === nombre); if (e && e.escudo) return `<img class="es ${cls}" src="${esc(e.escudo)}" alt="" loading="lazy">`;
  const k = [...String(nombre)].reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 7) % PAL.length;
  return `<span class="es ini ${cls}" style="--e:${PAL[k][0]};--t:${PAL[k][1]}" aria-hidden="true"><i>${esc(iniciales(nombre))}</i></span>`;
}
const tarjeta = (t, cuerpo, { der = "", cls = "", h = "h2" } = {}) => `<section class="tj ${cls}"><header class="tj-h"><${h}>${esc(t)}</${h}>${der}</header>${cuerpo}</section>`;
const mas = (href, txt = "Más info") => `<a class="mas" href="${href}">${txt}</a>`;
const vacio = (t) => `<p class="vacio">${esc(t)}</p>`;
const fuente = (T) => (T.fuente ? `<p class="fte">${esc(T.fuente)}</p>` : "");

const liga = (T, n, cls, dentro) => (T.equipos.some((x) => x.nombre === n) ? `<a class="${cls}" href="${rutaEq(T.id, n)}">${dentro}</a>` : `<span class="${cls}">${dentro}</span>`);
function fila(T, p, cat) {
  const g = jugado(p) ? (p.gl > p.gv || (p.gl === p.gv && p.pl > p.pv) ? 1 : p.gl < p.gv || (p.gl === p.gv && p.pv > p.pl) ? 2 : 0) : 0, est = { postponed: "Pospuesto", canceled: "Cancelado" }[p.estado];
  const centro = jugado(p) ? `<b class="mc">${p.gl}-${p.gv}</b>${p.pl != null ? `<small>(${p.pl}-${p.pv} pen.)</small>` : ""}` : paso(p) ? `<b class="mc pd">Por confirmar</b>` : `<b class="mc">${esc(est || hora(p.fecha) || "vs")}</b>`;
  return `<li class="pt">${liga(T, p.local, "eq l" + (g === 1 ? " g" : ""), `${escudo(T, p.local)}<span>${esc(p.local)}</span>`)}
    <span class="ct">${cat ? `<small class="cat">${esc(T.nombre)}</small>` : ""}${centro}${p.fecha || p.cuando ? `<small>${esc(p.fecha ? dia(p.fecha) : p.cuando)}</small>` : ""}${p.sede ? `<small>${esc(p.sede)}</small>` : ""}${p.global && !jugado(p) ? `<small class="gb">Global de ida ${esc(p.global)}</small>` : ""}</span>
    ${liga(T, p.visita, "eq v" + (g === 2 ? " g" : ""), `<span>${esc(p.visita)}</span>${escudo(T, p.visita)}`)}</li>`;
}
const lista = (T, ps, nada) => (ps.length ? `<ul class="pts">${ps.map((p) => fila(p.T || T, p, !!p.T)).join("")}</ul>` : vacio(nada));

function tabla(T, corta) {
  const t = T.tabla; if (!t || !t.filas.length) return "";
  const todo = !corta && t.filas.some((f) => f.pj != null), n = (v) => (v == null ? "" : v), dg = (v) => (v == null ? "" : (v > 0 ? "+" : "") + v), conDG = t.filas.some((f) => f.dg != null), cruces = T.partidos.filter((p) => p.llave != null), pasa = (n, i) => (cruces.length ? cruces.some((p) => p.local === n || p.visita === n) : i < 8);
  const cab = todo ? ["PJ", "G", "E", "P", "GF", "GC", "DG", "PTS"] : conDG ? ["PTS", "DG"] : ["PTS"];
  const val = (f) => (todo ? [f.pj, f.g, f.e, f.p, f.gf, f.gc, dg(f.dg), f.pts] : conDG ? [f.pts, dg(f.dg)] : [f.pts]);
  return `${t.titulo ? `<p class="sub">${esc(t.titulo)}</p>` : ""}<div class="tb-w"><table class="tb"><thead><tr><th class="n">Equipos</th>${cab.map((c) => `<th>${c}</th>`).join("")}</tr></thead><tbody>${(corta ? t.filas.slice(0, 8) : t.filas).map((f, i) => `<tr class="${pasa(f.equipo, i) ? "z1" : "z2"}"><td class="n"><a href="${rutaEq(T.id, f.equipo)}"><i>${String(f.lugar || i + 1).padStart(2, "0")}</i>${escudo(T, f.equipo)}<span>${esc(f.equipo)}</span></a></td>${val(f).map((v, k) => `<td${cab[k] === "PTS" ? ' class="p"' : ""}>${esc(n(v))}</td>`).join("")}</tr>`).join("")}</tbody></table></div>${t.nota && !corta ? `<p class="sub">${esc(t.nota)}</p>` : ""}`;
}
function goleo(T, max) {
  const g = max ? T.goleo.slice(0, max) : T.goleo; if (!g.length) return "";
  return `<div class="tb-w"><table class="tb"><thead><tr><th class="n">Jugador</th><th class="n">Equipo</th><th>Goles</th></tr></thead><tbody>${g.map((x, i) => `<tr><td class="n"><i>${i + 1}</i><span>${esc(x.jugador)}</span></td><td class="n eqc">${esc(x.equipo)}</td><td class="p">${esc(x.goles)}</td></tr>`).join("")}</tbody></table></div>`;
}
const sanc = (T, max) => { const s = max ? T.sancionados.slice(0, max) : T.sancionados; return s.length ? `<div class="tb-w"><table class="tb"><thead><tr><th class="n">Jugador</th><th class="n">Equipo</th><th>Partidos</th></tr></thead><tbody>${s.map((x) => `<tr><td class="n"><span>${esc(x.jugador)}</span></td><td class="n eqc">${esc(x.equipo)}</td><td class="p">${esc(x.partidos ?? "")}</td></tr>`).join("")}</tbody></table></div>` : ""; };
// Con la vuelta jugada: la suma de los dos partidos, y abajo cómo quedó la vuelta.
function marcadorGlobal(p) {
  const g = /^(\d+)\s*-\s*(\d+)$/.exec(p.global || ""), pen = p.pl != null ? `, ${p.pl}-${p.pv} pen.` : "";
  return g ? `<b>${+g[1] + p.gl} - ${+g[2] + p.gv}</b><small>Global (vuelta ${p.gl}-${p.gv}${pen})</small>` : `<b>${p.gl} - ${p.gv}</b><small>Final${pen}</small>`;
}
// Llaves de la eliminatoria: cada cruce con su global.
function llaves(T) {
  const ps = T.partidos.filter((p) => p.llave != null).sort((a, b) => a.llave - b.llave); if (!ps.length) return "";
  return `<ul class="lls">${ps.map((p) => `<li class="ll"><span class="ll-e">${escudo(T, p.local)}<b>${esc(p.local)}</b></span><span class="ll-c">${jugado(p) ? marcadorGlobal(p) : p.global ? `<b>${esc(p.global)}</b><small>Global de ida</small>` : "<b>vs</b>"}</span><span class="ll-e v"><b>${esc(p.visita)}</b>${escudo(T, p.visita)}</span></li>`).join("")}</ul>`;
}

// ---------- marco: franja, barra, menús, pie ----------
function marco(L, TS, cuerpo, { T = null, sec = "", titulo = "" } = {}) {
  const li = (h, t, on, sub) => `<li><a href="${h}"${on ? ' aria-current="page"' : ""}>${esc(t)}${sub ? `<small>${esc(sub)}</small>` : ""}</a></li>`;
  return `<div class="web"><div class="fr"><a href="${esc(L.facebook)}" target="_blank" rel="noopener" aria-label="Facebook de la liga">${I.fb}</a><button type="button" data-w="compartir" aria-label="Compartir esta página">${I.comp}</button><a href="${esc(L.mapa)}" target="_blank" rel="noopener" aria-label="Cómo llegar a la cancha">${I.pin}</a></div>
    <div class="br"><header class="br-a"><button type="button" data-w="menu" aria-label="Abrir menú" aria-expanded="false">${I.menu}</button><a class="br-e" href="#/w/inicio" aria-label="${esc(L.nombre)}, inicio"><img src="${MARCA("escudo-borde.png")}" alt=""></a><a class="br-c" href="#/w/entrar" aria-label="Entrar a mi panel">${icon.cuenta}</a></header>
    ${T ? `<div class="br-t"><h2>${esc(T.nombre)}${T.temporada ? ` · ${esc(T.temporada)}` : ""}</h2><button type="button" data-w="menut" aria-label="Menú del torneo" aria-expanded="false">${I.menu}</button></div>` : ""}</div>
    <main class="cu"${titulo ? ` aria-label="${esc(titulo)}"` : ""}>${cuerpo}</main>
    <footer class="pie"><img src="${MARCA("escudo-borde.png")}" alt="" loading="lazy"><p>${esc(L.nombre)}</p><p>2026 · Hecho con Mi Liga</p><ul><li><a href="#/w/torneos">Torneos</a></li><li><a href="#/w/entrar">Entrar</a></li><li><a href="#/">Ver la entrada</a></li></ul></footer>
    <div class="vl" data-w="cerrar" hidden></div>
    <nav class="cj" data-cj="menu" aria-label="Menú principal" inert><img src="${MARCA("escudo-borde.png")}" alt=""><h3>${esc(L.nombre)}</h3><ul>${li("#/w/inicio", "Inicio", sec === "inicio")}${TS.map((t) => li(ruta(t.id), t.nombre, T && T.id === t.id, t.fase)).join("")}${li("#/w/entrar", "Entrar a mi panel", sec === "entrar")}</ul></nav>
    ${T ? `<nav class="cj" data-cj="menut" aria-label="Menú del torneo" inert><img src="${MARCA("escudo-borde.png")}" alt=""><h3>${esc(T.nombre)}<br>${esc(T.temporada)}</h3><ul>${Object.entries(SEC).map(([k, v]) => li(ruta(T.id, k), v, k === sec)).join("")}</ul></nav>` : ""}</div>`;
}

// ---------- pantallas ----------
function vInicio(L, TS, todos) {
  const ps = todos.flatMap((T) => T.partidos.map((p) => ({ ...p, T }))), ult = todos.flatMap((T) => T.partidos.filter((p) => jugado(p) && !/consolaci/i.test(p.jornada || "")).sort((a, b) => cuando(b).localeCompare(cuando(a))).slice(0, 4).map((p) => ({ ...p, T }))), prox = ps.filter((p) => !jugado(p) && !paso(p) && p.estado !== "canceled").sort((a, b) => cuando(a).localeCompare(cuando(b))).slice(0, 8);
  return `<div class="car" tabindex="0" aria-label="Torneos en juego">${todos.map((T, i) => `<a class="sl s${i % 3}" href="${ruta(T.id)}"><small>${esc(T.temporada || L.temporada)}</small><b>${esc(T.nombre)}</b><span>${esc(T.fase || "Ver torneo")}</span></a>`).join("")}</div><div class="car-p" aria-hidden="true">${todos.map((_, i) => `<i${i ? "" : ' class="on"'}></i>`).join("")}</div>
    <div class="cols">${tarjeta("Resultados", `<div class="tabs" role="tablist"><button type="button" role="tab" aria-selected="true" data-tb="u">Últimos</button><button type="button" role="tab" aria-selected="false" data-tb="p">Próximos</button></div><div data-pn="u">${lista(null, ult, "Todavía no hay partidos jugados.")}</div><div data-pn="p" hidden>${lista(null, prox, L.calendario || "Todavía no están cargados los próximos partidos.")}</div>`)}
    ${tarjeta("Torneos", `<div class="bns">${todos.map((T) => `<a class="bn" href="${ruta(T.id)}"><b>${esc(T.nombre)}</b><span>${esc([Math.max(T.total, T.equipos.length) ? Math.max(T.total, T.equipos.length) + " equipos" : "", T.fase].filter(Boolean).join(" · "))}</span></a>`).join("")}</div>`)}
    ${tarjeta("Tu lugar en la liga", `<div class="lug"><p>Encargados, administradores de equipo y jugadores entran desde aquí a su panel.</p><a class="btn" href="#/w/entrar">Entrar a mi panel</a></div>`)}</div><div id="pub-chat"></div>`;
}
const vTorneos = (L, todos) => tarjeta("Torneos", `<div class="bns">${todos.map((T) => `<a class="bn" href="${ruta(T.id)}"><b>${esc(T.nombre)}</b><span>${esc([T.temporada, T.fase].filter(Boolean).join(" · "))}</span></a>`).join("")}</div>`, { h: "h1" });

function vResumen(T) {
  const tb = tabla(T, true), ll = llaves(T), js = [...new Set(T.partidos.map((p) => p.jornada).filter(Boolean))], act = [...js].reverse().find((j) => T.partidos.some((p) => p.jornada === j && (jugado(p) || paso(p)))) || js[0];
  return `<h1 class="tt">Resumen de la competición</h1><div class="cols">
    ${ll ? tarjeta(T.fase || "Eliminatoria", ll + fuente(T), { der: mas(ruta(T.id, "liga")) }) : ""}
    ${tb || !ll ? tarjeta("Tabla general", (tb || vacio("Todavía no está cargada la tabla de este torneo.")) + (ll ? "" : fuente(T)), { der: tb ? mas(ruta(T.id, "liga")) : "" }) : ""}
    ${tarjeta(act && !/^j?\d/i.test(act) ? act : "Jornada", js.length ? `<div data-jr>${jornada(T, act)}</div>${js.length > 1 ? `<div class="jns" role="group" aria-label="Jornadas">${js.map((j) => `<button type="button" data-jn="${esc(j)}" aria-pressed="${j === act}">${esc(/^j\d+$/i.test(j) ? j.slice(1).padStart(2, "0") : j)}</button>`).join("")}</div>` : ""}` : vacio("Todavía no están cargados los partidos de este torneo."), { der: js.length ? mas(ruta(T.id, "resultados")) : "" })}
    ${tarjeta("Goleadores", goleo(T, 8) || vacio("Todavía no está cargado el goleo de este torneo."), { der: T.goleo.length ? mas(ruta(T.id, "goleo")) : "" })}
    ${tarjeta("Sancionados", sanc(T, 8) || vacio("Todavía no hay sanciones cargadas."), { der: T.sancionados.length ? `<small>${Math.min(8, T.sancionados.length)} de ${T.sancionados.length}</small>` : "" })}</div>`;
}
const jornada = (T, j) => lista(T, T.partidos.filter((p) => p.jornada === j), "Sin partidos en esta jornada.");
function vLiga(T) {
  const ll = llaves(T), tb = tabla(T, false);
  return (ll ? tarjeta(T.fase || "Eliminatoria", ll + fuente(T), { h: "h1" }) : "") + (tb || !ll ? tarjeta("Tabla general", (tb || vacio("Todavía no está cargada la tabla de este torneo.")) + fuente(T), { h: ll ? "h2" : "h1" }) : "");
}
const esLiguilla = (p) => p.llave != null || p.ronda != null || p.ko;
function vResultados(T) {
  const js = [...new Set(T.partidos.map((p) => p.jornada).filter(Boolean))], op = (v) => `<option value="${esc(v)}">${esc(v)}</option>`, eq = T.equipos.map((e) => e.nombre).sort((a, b) => a.localeCompare(b, "es"));
  return `<form class="fil" data-fil>${tarjeta("Grupos", `<div class="fl"><label>Fase<select name="fase"><option value="">Todas</option>${T.partidos.some((p) => !esLiguilla(p)) ? '<option value="r">Fase regular</option>' : ""}${T.partidos.some(esLiguilla) ? '<option value="l">Liguilla</option>' : ""}</select></label><label>Jornada<select name="j"><option value="">Todas</option>${js.map(op).join("")}</select></label></div>`)}
    <details class="tj av"><summary class="tj-h"><h2>Avanzado</h2></summary><div class="fl"><label>Estado<select name="e"><option value="">Cualquiera</option><option value="j">Jugado</option><option value="p">Pendiente</option></select></label><label>Equipo<select name="q"><option value="">Todos</option>${eq.map(op).join("")}</select></label></div></details></form>
    ${tarjeta("Resultados", `<div data-res>${lista(T, T.partidos, "Todavía no están cargados los partidos de este torneo.")}</div>${fuente(T)}`, { h: "h1" })}`;
}
const vEquipos = (T) => `<section class="tj"><header class="tj-h"><h1>Equipos</h1>${T.equipos.length ? `<label class="bus"><input type="search" placeholder="Buscar" aria-label="Buscar equipo" data-bus>${I.lupa}</label>` : ""}</header>${T.equipos.length ? "" : vacio("Todavía no están cargados los equipos de este torneo.")}</section>
  <div class="eqs">${T.equipos.map((e) => `<a class="ec" data-n="${esc(norm(e.nombre))}" href="${rutaEq(T.id, e.nombre)}">${escudo(T, e.nombre, "xl")}<b>${esc(e.nombre)}</b><small>Tijuana</small></a>`).join("")}</div>`;

function vEquipo(T, e, sub) {
  const ps = T.partidos.filter((p) => p.local === e.nombre || p.visita === e.nombre), hechos = ps.filter((p) => jugado(p) || paso(p)), u = hechos[hechos.length - 1], prox = ps.filter((p) => !hechos.includes(p));
  const tabs = { resumen: "Resumen", plantilla: "Plantilla", calendario: "Calendario" }, S = tabs[sub] ? sub : "resumen", tf = T.tabla && T.tabla.filas.findIndex((f) => f.equipo === e.nombre), gs = T.goleo.filter((g) => g.equipo === e.nombre);
  const cab = `<div class="ce">${escudo(T, e.nombre, "xl")}<h1>${esc(e.nombre)}</h1><p>${esc(T.nombre)} · ${esc(T.temporada)}</p></div><nav class="ctabs" aria-label="Secciones del equipo">${Object.entries(tabs).map(([k, v]) => `<a href="${rutaEq(T.id, e.nombre, k)}"${k === S ? ' aria-current="page"' : ""}>${v}</a>`).join("")}</nav>`;
  let c;
  if (S === "calendario") c = tarjeta("Calendario", lista(T, ps, "Todavía no están cargados los partidos de este equipo."));
  else if (S === "plantilla") c = tarjeta("Plantilla", (e.jugadores || []).length ? `<ul class="plt">${e.jugadores.map((j) => `<li><i>${esc(j.numero || "")}</i>${esc(j.nombre)}</li>`).join("")}</ul>` : vacio("El equipo todavía no registra a sus jugadores."));
  else c = `<div class="cols">${tarjeta("Último partido", u ? `<div class="up"><p><span>${esc(u.jornada || T.fase || T.nombre)}</span><b>${esc(u.sede || "")}</b><span>${esc(u.fecha ? largo(u.fecha) : u.cuando || "")}</span></p>${[["local", "gl"], ["visita", "gv"]].map(([k, g]) => `<div>${escudo(T, u[k])}<b>${esc(u[k])}</b>${jugado(u) ? `<strong>${u[g]}</strong>` : ""}</div>`).join("")}${jugado(u) ? "" : `<small>Resultado por confirmar${u.global ? ` · Global de ida ${esc(u.global)}` : ""}</small>`}</div>` : vacio("Todavía no hay partidos jugados."))}
    ${tf >= 0 && T.tabla ? tarjeta("En la tabla", `<div class="lugar"><b>${T.tabla.filas[tf].lugar || tf + 1}º</b><span>lugar con ${T.tabla.filas[tf].pts} puntos</span></div>`, { der: mas(ruta(T.id, "liga"), "Ver tabla") }) : ""}
    ${prox.length ? tarjeta("Próximos partidos", lista(T, prox, "")) : ""}
    ${gs.length ? tarjeta("Goleadores", goleo({ goleo: gs })) : ""}
    ${hechos.length > 1 ? tarjeta("Últimos resultados", lista(T, hechos.slice().reverse().slice(0, 5), "")) : ""}</div>`;
  return { cab, c };
}

function vEntrar() {
  const d = mode === "demo", P = [["liga", "torneos", "Encargado de la liga", "Torneos, calendario, resultados, sanciones, credenciales y finanzas de la liga."], ["admin", "alineacion", "Administrador de equipo", "Arma la formación, lleva el plantel, los partidos y las cuentas de tu equipo."], ["jugador", "plantel", "Jugador", "Mira la formación, tu tarjeta, tus partidos y tu cuenta."]];
  return `${tarjeta("Entrar", `<div class="prs">${P.map(([k, ic, t, s]) => (d ? `<button type="button" class="pr" data-rol="${k}">` : `<a class="pr" href="#/cuenta">`) + `${icon[ic]}<span><b>${t}</b><small>${s}</small></span>` + (d ? "</button>" : "</a>")).join("")}</div>`, { h: "h1" })}
    ${d ? `<p class="nota">Versión de presentación: se entra con un toque, sin contraseña. Lo que cambies se guarda solo en este celular. El equipo y sus jugadores son de muestra.</p>` : ""}`;
}

// ---------- dibujo y eventos ----------
export async function renderSitio(app, partes) {
  const L = await archivo(), [, sec, a, b, c, dd] = partes; document.body.classList.remove("embed");
  applyTheme({ name: L.nombre, theme: { colors: TEMA, card: "escudo", pattern: "franjas" } }, new URL("../../icons/favicon.png", import.meta.url).href);
  document.body.classList.add("sitio");
  const TS = await torneos();
  if (!sec) {
    document.body.classList.add("con-entrada"); const Ts = await Promise.all(TS.map((t) => torneo(t.id))), T = Ts.find((x) => x && x.partidos.length) || Ts[0];
    app.innerHTML = entrada.render(L, { titulo: T ? T.fase || T.nombre : L.nombre, sub: T ? [T.nombre, T.partidos.some((p) => p.global && !jugado(p)) ? "Marcador global de la ida" : T.temporada].filter(Boolean).join(" · ") : "", partidos: T ? (T.partidos.some((p) => p.llave != null) ? T.partidos.filter((p) => p.llave != null) : T.partidos).map((p) => ({ ...p, marcador: jugado(p) ? `${p.gl} - ${p.gv}` : p.global || "vs" })) : [] });
    entrada.bind(app); return;
  }
  let html, T = null;
  if (sec === "t") {
    T = await torneo(decodeURIComponent(a || ""));
    if (!T) html = marco(L, TS, tarjeta("Torneo no disponible", vacio("Este torneo no está publicado."), { h: "h1" }));
    else if (b === "equipo") { const e = T.equipos.find((x) => slug(x.nombre) === decodeURIComponent(c || "")); if (e) { const v = vEquipo(T, e, dd); html = marco(L, TS, v.cab + `<div class="in">${v.c}</div>`, { T, sec: "equipos", titulo: e.nombre }); } else html = marco(L, TS, tarjeta("Equipo no disponible", vacio("Este equipo no está en el torneo."), { h: "h1" }), { T }); }
    else { const s = SEC[b] ? b : "resumen", v = { resumen: vResumen, liga: vLiga, resultados: vResultados, equipos: vEquipos, goleo: (t) => tarjeta("Goleadores", goleo(t) || vacio("Todavía no está cargado el goleo de este torneo."), { h: "h1" }), sancionados: (t) => tarjeta("Jugadores sancionados", sanc(t) || vacio("Todavía no hay sanciones cargadas."), { h: "h1" }) }[s]; html = marco(L, TS, v(T), { T, sec: s, titulo: SEC[s] }); }
  } else if (sec === "entrar") html = marco(L, TS, vEntrar(), { sec });
  else { const Ts = (await Promise.all(TS.map((t) => torneo(t.id)))).filter(Boolean); html = marco(L, TS, sec === "torneos" ? vTorneos(L, Ts) : vInicio(L, TS, Ts), { sec: sec === "torneos" ? sec : "inicio" }); T = null;
    app.innerHTML = html; const pc = document.getElementById("pub-chat"), x = Ts.find((t) => t.raw); if (pc && x) mountChat(pc, L.id, { ...x.raw, goleo: x.goleo }); }
  if (!app.querySelector(".web") || sec === "t" || sec === "entrar") app.innerHTML = html;
  eventos(app, L, T);
}

function eventos(app, L, T) {
  const W = app.querySelector(".web"), vl = W.querySelector(".vl"); let abierto = null, boton = null;
  const cerrar = () => { if (!abierto) return; abierto.inert = true; abierto.classList.remove("ab"); vl.hidden = true; boton.setAttribute("aria-expanded", "false"); document.body.classList.remove("fijo"); boton.focus({ preventScroll: true }); abierto = null; };
  const abrir = (k, b) => { abierto = W.querySelector(`[data-cj="${k}"]`); boton = b; abierto.inert = false; abierto.classList.add("ab"); vl.hidden = false; b.setAttribute("aria-expanded", "true"); document.body.classList.add("fijo"); const f = abierto.querySelector("a"); if (f) f.focus({ preventScroll: true }); };
  W.onkeydown = (e) => { if (e.key === "Escape") cerrar(); };
  W.onclick = async (e) => {
    const w = e.target.closest("[data-w]"), r = e.target.closest("[data-rol]"), tb = e.target.closest("[data-tb]"), jn = e.target.closest("[data-jn]");
    if (w) { const k = w.dataset.w; if (k === "cerrar") return cerrar(); if (k === "compartir") { try { if (navigator.share) await navigator.share({ title: L.nombre, url: location.href }); else open("https://wa.me/?text=" + encodeURIComponent(L.nombre + " " + location.href), "_blank", "noopener"); } catch (err) { /* canceló */ } return; } return abrir(k, w); }
    if (r) { r.disabled = true; await entrarComo(r.dataset.rol); return; }
    if (tb) { W.querySelectorAll("[data-tb]").forEach((x) => x.setAttribute("aria-selected", x === tb)); W.querySelectorAll("[data-pn]").forEach((x) => { x.hidden = x.dataset.pn !== tb.dataset.tb; }); }
    if (jn) { W.querySelectorAll("[data-jn]").forEach((x) => x.setAttribute("aria-pressed", x === jn)); W.querySelector("[data-jr]").innerHTML = jornada(T, jn.dataset.jn); }
    if (e.target.closest(".cj a") && abierto) { abierto = null; document.body.classList.remove("fijo"); }
  };
  const bus = W.querySelector("[data-bus]"); if (bus) bus.oninput = () => { const q = norm(bus.value.trim()); W.querySelectorAll(".ec").forEach((x) => { x.hidden = !!q && !x.dataset.n.includes(q); }); };
  const fil = W.querySelector("[data-fil]"); if (fil) fil.onchange = () => { const f = new FormData(fil), j = f.get("j"), es = f.get("e"), q = f.get("q"), fa = f.get("fase"); W.querySelector("[data-res]").innerHTML = lista(T, T.partidos.filter((p) => (!fa || (fa === "l") === !!esLiguilla(p)) && (!j || p.jornada === j) && (!es || (es === "j") === jugado(p)) && (!q || p.local === q || p.visita === q)), "No hay partidos con esos filtros."); };
  const car = W.querySelector(".car"); if (car) car.onscroll = () => { const n = Math.round(car.scrollLeft / (car.scrollWidth / car.children.length)); W.querySelectorAll(".car-p i").forEach((x, i) => x.classList.toggle("on", i === n)); };
}
