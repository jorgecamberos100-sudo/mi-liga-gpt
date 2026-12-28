// Las pantallas del video de los partidos:
//   #/video/liga/<partidos|equipos|paquetes|uso>  el encargado: qué se transmite, quién lo tiene, a cuánto lo vende y cuánto se ha usado
//   #/video/partido/<id>                          un partido: en vivo, jugadas, estadísticas y jugadores
//   #/video/equipo                                lo de mi equipo, para su administrador y sus jugadores
//   #/video/camara/<id>                           la cámara (cancha.js)
import { esc, icon } from "../util.js";
import { applyTheme } from "../theme.js";
import { api, friendly, mode } from "../cloud.js";
import { TEMA } from "../reforma/sitio.js";
import { card, toast, dshort, dtime, waLink, appURL } from "../ui.js";
import * as sheet from "../sheet.js";
import { base, quien, olvida, puede, partidos, partido as unPartido, porJugar, equipos, conEscudos, INCLUYE, POR, vigente, PAQUETES } from "./datos.js";
import { TIPOS, esJugada, marcador, deJugador, mejores, mmss, reloj } from "./marcas.js";
import { tablaHTML, empujeHTML, mapaHTML, nombres } from "./analisis.js";
import { gigas, CALIDAD } from "./camara.js";

export const IC = {
  vivo: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="2.6"/><path d="M7.200 7.200a6.800 6.800 0 0 0 0 9.600M16.800 7.200a6.800 6.800 0 0 1 0 9.600M4.300 4.300a10.900 10.900 0 0 0 0 15.400M19.700 4.300a10.900 10.900 0 0 1 0 15.400"/></svg>',
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.500v13l10.500-6.500z"/></svg>', camara: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6.500" width="12.500" height="11" rx="2"/><path d="M15.500 10.500L21 7.500v9l-5.500-3"/></svg>',
  baja: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7.500 10.500L12 15l4.500-4.500M5 19.500h14"/></svg>', comp: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V4M8 7.500L12 3.500l4 4M6 11.500v8h12v-8"/></svg>',
  candado: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.500" width="14" height="9.500" rx="2"/><path d="M8.500 10.500V8a3.500 3.500 0 0 1 7 0v2.500"/></svg>', precio: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11.500V4h7.500L20.500 13 13 20.500z"/><circle cx="8" cy="8" r="1.300"/></svg>', uso: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 18a8.500 8.500 0 1 1 16 0M12 15l4-5"/></svg>',
  otra: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16v12H4zM9 4h6M12 10v6M9.500 13.500L12 16l2.500-2.500"/></svg>',
};
const dinero = (n) => (n == null || n === "" ? "Sin precio" : "$" + Number(n).toLocaleString("es-MX", { maximumFractionDigits: 2 })), pesa = (b) => (b > 1e9 ? (b / 1e9).toFixed(1) + " GB" : Math.max(1, Math.round(b / 1e6)) + " MB");
const cab = (t, sub, atras) => `<header class="top"><div class="top-t"><h1>${esc(t)}</h1>${sub ? `<p>${esc(sub)}</p>` : ""}</div><span class="top-ac"><a class="top-acc liga" href="${atras || "#/w/inicio"}" aria-label="Regresar">${'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.500 5.500L8 12l6.500 6.500"/></svg>'}</a></span></header>`;
const barra = (its, on) => `<nav class="tabbar" style="--n:${its.length}" aria-label="Secciones">${its.map(([k, h, n, ic]) => `<a href="${h}"${k === on ? ' aria-current="page"' : ""}>${ic}<span>${n}</span></a>`).join("")}</nav>`;
const cuando = (p) => (p.fecha ? dtime(p.fecha) : "Fecha por confirmar"), enVivo = '<span class="vp-live">En vivo</span>';
const duelo = (p, E, centro) => `<div class="vp-duelo"><span>${E(p.local)}<b>${esc(p.local)}</b></span><i>${centro}</i><span>${E(p.visita)}<b>${esc(p.visita)}</b></span></div>`;

let estado = {}, suelta = [];   // lo de la pantalla abierta; suelta: qué apagar al salir de ella
export function salir() { suelta.splice(0).forEach((f) => { try { f(); } catch (e) { /* ya estaba */ } }); }

export async function render(app, [, que, id]) {
  salir(); applyTheme({ name: "Video", theme: { colors: TEMA, card: "recta", pattern: "franjas" } }); olvida(); document.title = "Video de los partidos";
  const y = await quien(); estado = { y, app };
  if (!y.id) { app.innerHTML = cab("Video", "") + `<div id="view" class="view">${card("Entra para ver tus partidos", `<p>El video de los partidos lo ven los equipos que lo tienen con la liga.</p><div class="row-acts"><a class="btn" href="#/w/entrar">Entrar</a></div>`)}</div>`; return; }
  if (que === "camara") return (await import("./cancha.js")).camara(app, y, id);
  if (que === "partido") return pantallaPartido(app, y, id);
  if (que === "liga" && y.liga) return liga(app, y, ["partidos", "equipos", "paquetes", "uso"].includes(id) ? id : "partidos");
  return equipo(app, y);
}

// ---------- el encargado de la liga ----------
async function liga(app, y, tab) {
  const T = [["partidos", "#/video/liga/partidos", "Partidos", IC.vivo], ["equipos", "#/video/liga/equipos", "Equipos", icon.equipos], ["paquetes", "#/video/liga/paquetes", "Precios", IC.precio], ["uso", "#/video/liga/uso", "Uso", IC.uso], ["panel", `#/liga/${esc(y.liga)}/inicio`, "Panel", icon.inicio]];
  const cuerpo = await { partidos: lPartidos, equipos: lEquipos, paquetes: lPaquetes, uso: lUso }[tab](y).catch((e) => { console.error(e); return card("Video", `<p class="hint">${esc(friendly(e))}</p>`); });
  app.innerHTML = cab({ partidos: "Video en vivo", equipos: "Quién lo tiene", paquetes: "Paquetes y precios", uso: "Uso del mes" }[tab], "Transmite los partidos y véndelo a tus equipos", `#/liga/${esc(y.liga)}/inicio`) + `<div id="view" class="view vp">${cuerpo}</div>` + barra(T, tab);
  escucha(app); if (tab === "partidos") suelta.push(base.oye(() => { if (document.getElementById("sheet").hidden) refresca(); }));
}
const refresca = () => window.__reload && window.__reload();
const quienVe = (p, pases, eq) => [[p.lid, p.local], [p.vid, p.visita]].filter(([i]) => pases.some((x) => x.equipo === i && vigente(x) && x.incluye.includes("vivo") && (!x.partido || x.partido === p.id))).map(([, n]) => n);
async function lPartidos(y) {
  const [ps, pases, vivos, con] = await Promise.all([partidos(y), puede(y, "finance") ? base.pases(y.liga) : [], base.enVivo(), base.conVideo()]), hoy = porJugar(ps).filter((p) => !vivos.includes(p.id)), va = ps.filter((p) => vivos.includes(p.id)), ya = ps.filter((p) => con.includes(p.id) && !vivos.includes(p.id)).reverse(), E = await conEscudos([...va, ...hoy.slice(0, 30), ...ya]);
  Object.assign(estado, { ps, pases }); const ve = (p) => { const q = quienVe(p, pases); return q.length ? `Lo ve ${q.map(esc).join(" y ")}` : "Ninguno de los dos lo tiene todavía"; };
  const fila = (p, der) => `<li class="vp-pt">${duelo(p, E, p.gl != null ? `${p.gl} - ${p.gv}` : "vs")}<small>${esc([p.torneo, p.jornada, cuando(p)].filter(Boolean).join(" · "))}</small><small class="vp-q">${ve(p)}</small>${der}</li>`, prox = hoy[0];
  return (va.length ? va.map((p) => `<section class="vp-hero va">${enVivo}${duelo(p, E, "vs")}<p>${ve(p)}</p><div class="row-acts"><a class="btn" href="#/video/partido/${esc(p.id)}">Ver la transmisión</a><a class="btn ghost" href="#/video/camara/${esc(p.id)}">Abrir la cámara</a></div></section>`).join("") : "")
    + (prox ? `<section class="vp-hero"><span class="vp-eti">Siguiente partido</span>${duelo(prox, E, "vs")}<p>${esc([cuando(prox), prox.sede].filter(Boolean).join(" · "))}</p><p class="vp-q">${ve(prox)}</p><div class="row-acts"><a class="btn vp-g" href="#/video/camara/${esc(prox.id)}">${IC.camara}Abrir la cámara</a></div></section>` : va.length ? "" : card("Sin partidos por jugar", `<p>Cuando el calendario tenga partidos, aquí se transmiten.</p>`))
    + (hoy.length > 1 ? `<section class="s cl-card"><h2>Los que siguen</h2><ul class="vp-l">${hoy.slice(1, 13).map((p) => fila(p, `<a class="btn sm" href="#/video/camara/${esc(p.id)}">Cámara</a>`)).join("")}</ul>${hoy.length > 13 ? `<p class="hint">Hay ${hoy.length - 13} partidos más adelante en el calendario.</p>` : ""}</section>` : "")
    + (ya.length ? `<section class="s cl-card"><h2>Ya grabados</h2><ul class="vp-l">${ya.map((p) => fila(p, `<a class="btn sm ghost" href="#/video/partido/${esc(p.id)}">Ver</a>`)).join("")}</ul></section>` : "");
}
async function lEquipos(y) {
  const [es, pases, S] = await Promise.all([equipos(y), base.pases(y.liga), base.servicio(y.liga)]), tid = estado.tid || (es[0] || {}).tid, ts = [...new Map(es.map((e) => [e.tid, e.torneo]))], va = pases.filter((p) => vigente(p)), E = await conEscudos(es.map((e) => ({ local: e.nombre, visita: e.nombre })));
  Object.assign(estado, { es, pases, S }); const cob = va.filter((p) => p.pagado).reduce((s, p) => s + (+p.precio || 0), 0), falta = va.filter((p) => !p.pagado).reduce((s, p) => s + (+p.precio || 0), 0), de = (e) => va.filter((p) => p.equipo === e.id);
  return `<dl class="vp-num"><div><dt>Equipos con video</dt><dd>${new Set(va.map((p) => p.equipo)).size}</dd></div><div><dt>Ya te pagaron</dt><dd>${dinero(cob)}</dd></div><div><dt>Por cobrar</dt><dd>${dinero(falta)}</dd></div></dl>
    <section class="s cl-card"><h2>Tus equipos</h2><p class="hint">Aquí prendes el video de cada equipo. El cobro lo haces tú como siempre; aquí solo queda anotado.</p>
    ${ts.length > 1 ? `<div class="seg-tabs" role="tablist">${ts.map(([k, n]) => `<button type="button" role="tab" data-vp="torneo" data-id="${esc(k)}" aria-selected="${k === tid}">${esc(n)}</button>`).join("")}</div>` : ""}
    <ul class="vp-l vp-eqs">${es.filter((e) => e.tid === tid).map((e) => { const q = de(e); return `<li>${E(e.nombre)}<span><b>${esc(e.nombre)}</b>${q.length ? q.map((p) => `<small class="si">${esc(p.paquete)}${p.partido ? ", un partido" : p.hasta ? ", hasta el " + esc(dshort(p.hasta)) : ""}${p.pagado ? "" : `<em>Falta que pague</em>`}</small>`).join("") : `<small>Sin video</small>`}${e.cuenta ? "" : `<small class="av">Todavía no entra a la app: invítalo desde Equipos</small>`}</span><button type="button" class="btn sm${q.length ? " ghost" : ""}" data-vp="pase" data-id="${esc(e.id)}">${q.length ? "Cambiar" : "Activar"}</button></li>`; }).join("")}</ul></section>`;
}
async function lPaquetes(y) {
  const S = await base.servicio(y.liga); estado.S = S; const falta = S.paquetes.some((p) => p.precio == null);
  return `<form class="vp-paqs" data-vpf="paquetes">${S.paquetes.map((p, i) => `<fieldset class="s cl-card vp-paq"><legend class="sr">Paquete ${i + 1}</legend><label class="vp-nom">Nombre<input name="nombre${i}" value="${esc(p.nombre)}" maxlength="60" required></label>
      <div class="vp-pre"><label>Tu precio en pesos<input name="precio${i}" type="number" inputmode="decimal" min="0" max="1000000" step="1" value="${p.precio ?? ""}" placeholder="Ponle precio"></label><label>Se cobra<select name="por${i}">${Object.entries(POR).map(([k, v]) => `<option value="${k}"${p.por === k ? " selected" : ""}>${v}</option>`).join("")}</select></label></div>
      <div class="vp-inc">${Object.entries(INCLUYE).map(([k, [n, d]]) => `<label class="opt iz"><input type="checkbox" name="inc${i}" value="${k}"${p.incluye.includes(k) ? " checked" : ""}><span><b>${n}</b><small>${d}</small></span></label>`).join("")}</div></fieldset>`).join("")}
      <section class="s cl-card vp-todo"><h2>Cómo te pagan</h2><label class="vp-nom">Lo que leen tus equipos al pedirlo<textarea name="nota" rows="3" maxlength="400" placeholder="Ejemplo: págalo en la mesa el día del partido o por transferencia.">${esc(S.nota || "")}</textarea></label>${falta ? `<p class="hint">Un paquete sin precio se enseña como «Pregunta el precio».</p>` : ""}<div class="row-acts"><button class="btn" type="submit">Guardar</button></div></section></form>`;
}
async function lUso(y) {
  const u = await base.uso(y.liga), x = Math.min(100, u.gb / u.tope * 100), cada = gigas(CALIDAD.normal.kbps, 95), n = Math.max(0, Math.floor((950 - u.gb) / cada));
  return `<section class="s cl-card vp-todo"><h2>Transmisión de este mes</h2><p class="vp-gb"><b>${u.gb < 10 ? u.gb.toFixed(1) : Math.round(u.gb)}</b> de ${u.tope.toLocaleString("es-MX")} GB gratis</p><div class="vp-bar" role="meter" aria-valuemin="0" aria-valuemax="${u.tope}" aria-valuenow="${Math.round(u.gb)}" aria-label="Uso del mes"><i style="width:${x}%"></i></div><p>Te alcanza para que unas ${n.toLocaleString("es-MX")} personas vean un partido completo antes de fin de mes. Al llegar a 950 GB ya no entra gente nueva a ver, para que nunca te cobren.</p></section>
    ${card("Lo que gasta un partido", `<ul class="vp-gas">${Object.values(CALIDAD).map((c) => `<li><b>${c.n}</b><span>${gigas(c.kbps, 95).toFixed(1)} GB</span></li>`).join("")}</ul><p class="hint">Es lo que gasta en 95 minutos el celular que transmite, y lo mismo cada persona que lo ve completo.</p>`)}
    ${card("Jugadas guardadas", `<p class="vp-gb"><b>${esc(pesa(u.clips))}</b></p><p>${mode === "supabase" ? "El espacio gratis es de 1 GB: caben unas 150 jugadas. Baja las que quieras conservar y borra las de partidos viejos." : "Están guardadas en este aparato."} El partido completo se queda en el celular que grabó, hasta que tú lo borres.</p>`)}`;
}

// ---------- mi equipo ----------
async function equipo(app, y) {
  const mio = y.equipos[0]; if (!mio) { app.innerHTML = cab("Video", "") + `<div id="view" class="view">${card("Todavía no hay video para ti", `<p>El video es para los equipos de la liga. Cuando tu equipo esté dado de alta, aquí salen sus partidos.</p>`)}</div>`; return; }
  const [ps, vivos, con, S, wa] = await Promise.all([partidos(y), base.enVivo(), base.conVideo(), base.servicio(mio.league.id).catch(() => ({ paquetes: PAQUETES, nota: "" })), telefono()]), E = await conEscudos(ps), va = ps.filter((p) => vivos.includes(p.id)), sig = porJugar(ps).filter((p) => !vivos.includes(p.id)), ya = ps.filter((p) => con.includes(p.id) && !vivos.includes(p.id)).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
  const D = new Map(await Promise.all([...va, ...sig.slice(0, 1), ...ya].map(async (p) => [p.id, await base.deUno(y, p).catch(() => null)]))), tiene = (p, k) => ((D.get(p.id) || {}).incluye || []).includes(k), algo = [...D.values()].some((d) => d && d.incluye.length), Pn = va[0] || sig[0];
  const yo = await mias(y, ya, D), atras = `#/${esc(mio.club)}/${esc(mio.equipo)}/inicio`;
  app.innerHTML = cab("Video de tus partidos", mio.team.name, atras) + `<div id="view" class="view vp">
    ${Pn ? `<section class="vp-hero${va.length ? " va" : ""}">${va.length ? enVivo : `<span class="vp-eti">Tu siguiente partido</span>`}${duelo(Pn, E, "vs")}<p>${va.length ? "Se está jugando ahora." : esc([cuando(Pn), Pn.sede].filter(Boolean).join(" · "))}</p>${tiene(Pn, "vivo") ? `<div class="row-acts">${va.length ? `<a class="btn vp-g" href="#/video/partido/${esc(Pn.id)}">${IC.play}Ver el partido</a>` : ""}</div>${va.length ? "" : `<p class="vp-q">Ya lo tienes. Ese día se ve aquí mismo.</p>`}` : `<p class="vp-q">${IC.candado}Tu equipo todavía no tiene el partido en vivo.</p>`}</section>` : ""}
    ${algo && Pn && tiene(Pn, "vivo") ? "" : ofertaHTML(S, wa, mio.team.name, Pn)}
    ${yo}
    ${ya.length ? `<section class="s cl-card"><h2>Ya jugados</h2><ul class="vp-l">${ya.map((p) => { const d = D.get(p.id), h = d ? d.hay : {}; return `<li class="vp-pt">${duelo(p, E, p.gl != null ? `${p.gl} - ${p.gv}` : "vs")}<small>${esc([p.jornada, cuando(p)].filter(Boolean).join(" · "))}</small><small class="vp-q">${h.clips ? `${h.clips} ${h.clips === 1 ? "jugada" : "jugadas"} en video` : "Con video"}</small><a class="btn sm${d && d.incluye.length ? "" : " ghost"}" href="#/video/partido/${esc(p.id)}">${d && d.incluye.length ? "Ver" : "Qué trae"}</a></li>`; }).join("")}</ul></section>` : ""}</div>`;
  escucha(app); let huella = JSON.stringify(vivos); suelta.push(base.oye(async () => { const n = JSON.stringify(await base.enVivo().catch(() => vivos)); if (n !== huella) { huella = n; refresca(); } }));
}
const telefono = async () => { try { const p = await api.publicLeague((await import("../config.js")).LIGA.id); return p && p.page && p.page.phone ? String(p.page.phone).replace(/\D/g, "") : ""; } catch (e) { return ""; } };
// La oferta que ve un equipo sin el servicio: los paquetes de su liga, con el precio que ella puso.
function ofertaHTML(S, tel, eq, p) {
  const n = tel.length === 10 ? "52" + tel : tel;
  return `<section class="vp-of"><header><h2>Tus partidos, en vivo</h2><p>El que no pudo ir lo ve desde donde esté, y los goles quedan en video para compartir.</p></header><div>${S.paquetes.map((x) => { const tx = `Hola, soy de ${eq}. Quiero el paquete de video «${x.nombre}»${p ? ` para el partido contra ${p.local === eq ? p.visita : p.local}` : ""}.`; return `<article${x.incluye.length > 3 ? ' class="todo"' : ""}><h3>${esc(x.nombre)}</h3><p class="vp-p">${x.precio == null ? "Pregunta el precio" : `<b>${dinero(x.precio)}</b> ${POR[x.por]}`}</p><ul>${x.incluye.map((k) => `<li>${INCLUYE[k][0]}</li>`).join("")}</ul><a class="btn${x.incluye.length > 3 ? "" : " ghost"}" target="_blank" rel="noopener" href="${esc(n ? `https://wa.me/${n}?text=${encodeURIComponent(tx)}` : waLink(tx))}">Pedirlo a la liga</a></article>`; }).join("")}</div>${S.nota ? `<p class="vp-nota">${esc(S.nota)}</p>` : ""}</section>`;
}
// Lo del jugador que entró: sus jugadas de todos los partidos y un video con las mejores.
async function mias(y, ya, D) {
  const o = y.equipos[0], h = await api.myHistory(o.club, o.equipo).catch(() => []), ids = (h || []).flatMap((x) => [x.player_id, (x.history || {}).id, ((x.history || {}).player || {}).id]).filter(Boolean), nom = ((h[0] || {}).history || {}).name || (((h[0] || {}).history || {}).player || {}).name;
  const M = ya.flatMap((p) => { const d = D.get(p.id); return d && d.incluye.includes("jugador") ? d.marcas.filter((m) => m.jid && ids.includes(m.jid) || (nom && m.jugador === nom)).map((m) => ({ ...m, clip: d.clips.find((c) => c.id === m.id), p })) : []; }); if (!M.length) return "";
  const s = deJugador(M), cl = M.filter((m) => m.clip); estado.mias = { nom, cl };
  return `<section class="s cl-card vp-mias"><h2>Tus jugadas</h2><dl class="vp-num">${[["Goles", s.goles], ["Tiros a gol", s.puerta], ["Jugadones", s.jugadas]].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join("")}</dl>${cl.length ? `<ul class="vp-cl">${cl.map((m) => clipHTML(m.clip, m, m.p)).join("")}</ul><div class="row-acts"><button type="button" class="btn" data-vp="mio">${IC.play}Armar mi video</button></div>` : ""}</section>`;
}

// ---------- un partido ----------
const clipHTML = (c, m, p) => `<li><button type="button" data-vp="clip" data-id="${esc(c.id)}" data-p="${esc(p.id)}"><span class="vp-fo">${c.poster ? `<img src="${esc(c.poster)}" alt="" loading="lazy">` : ""}<i>${IC.play}</i><em>${mmss(Math.round(c.dura || 0))}</em></span><b>${esc(TIPOS[c.tipo || m.tipo].n)}</b><small>${esc([m.min ? `Minuto ${m.min}` : "", m.jugador || (m.equipo ? (m.equipo === "l" ? p.local : p.visita) : "")].filter(Boolean).join(" · "))}</small></button></li>`;
async function pantallaPartido(app, y, id) {
  const p = await unPartido(y, id); if (!p) { app.innerHTML = cab("Video", "", "#/video/equipo") + `<div id="view" class="view">${card("Ese partido no es de tu equipo", `<p>Aquí solo salen los partidos de tu equipo.</p><div class="row-acts"><a class="btn" href="#/video/equipo">Ver los míos</a></div>`)}</div>`; return; }
  const [d, E, S, wa] = await Promise.all([base.deUno(y, p), conEscudos([p]), y.equipos[0] ? base.servicio(y.equipos[0].league.id).catch(() => null) : null, telefono()]), ti = (k) => d.incluye.includes(k), va = !!d.vivo && !d.vivo.hasta, m = marcador(d.marcas), tieneMarcas = d.marcas.some(esJugada), g = p.gl != null ? [p.gl, p.gv] : tieneMarcas || va ? [m.l, m.v] : null;
  Object.assign(estado, { p, d, y }); document.title = `${p.local} contra ${p.visita}`;
  const J = d.marcas.filter(esJugada).sort((a, b) => a.en - b.en), cl = new Map(d.clips.map((c) => [c.id, c])), por = new Map(); if (ti("jugador")) J.filter((x) => x.jugador).forEach((x) => por.set(x.jugador, (por.get(x.jugador) || []).concat(x)));
  const est = ti("analisis") && J.length ? nombres(p) + tablaHTML(d.marcas, p, d.vivo && d.vivo.hasta) + empujeHTML(d.marcas, p) + mapaHTML(d.marcas, p) : "", secs = [["jugadas", "Jugadas", ti("clips") && J.length], ["estadisticas", "Estadísticas", est], ["jugadores", "Jugadores", por.size]].filter((x) => x[2]);
  app.innerHTML = cab("Video del partido", [p.torneo, p.jornada].filter(Boolean).join(" · "), y.liga ? "#/video/liga/partidos" : "#/video/equipo") + `<div id="view" class="view vp vp-uno">
    <section class="vp-esc" id="vp-esc">${escenario(p, d, va, ti)}</section>
    <section class="vp-mar">${va ? enVivo : ""}${duelo(p, E, g ? `${g[0]} - ${g[1]}` : "vs")}<small>${esc([cuando(p), p.sede].filter(Boolean).join(" · "))}</small></section>
    ${d.emite ? `<section class="s cl-card vp-acc"><h2>Tu video</h2><div class="row-acts"><a class="btn" href="#/video/camara/${esc(p.id)}">${IC.camara}Abrir la cámara</a>${J.length ? `<button type="button" class="btn ghost" data-vp="cortar">${IC.play}Sacar las jugadas</button><button type="button" class="btn ghost" data-vp="resumen">Armar el resumen</button>` : ""}<button type="button" class="btn ghost" data-vp="otra">${IC.otra}Traer video de otra cámara</button><button type="button" class="btn ghost" data-vp="todo">${IC.baja}Bajar el partido completo</button><button type="button" class="btn ghost" data-vp="enlace">Dónde quedó la grabación</button></div><p class="vp-av" id="vp-av" role="status" hidden></p></section>` : ""}
    ${!d.incluye.length && S ? ofertaHTML(S, wa, (y.equipos[0] || { team: {} }).team.name || "", p) : ""}
    ${secs.length ? `<div class="vp-secs"><div class="seg-tabs" role="tablist">${secs.map(([k, n], i) => `<button type="button" role="tab" data-vp="sec" data-id="${k}" aria-selected="${!i}">${n}</button>`).join("")}</div>${secs.map(([k], i) => `<div class="vp-sec" data-sec="${k}"${i ? " hidden" : ""}>${k === "jugadas" ? jugadasHTML(J, cl, p) : k === "estadisticas" ? est : jugadoresHTML(por, cl, p)}</div>`).join("")}</div>` : ""}</div>`;
  escucha(app); if (va && ti("vivo") && !d.vivo.solo) ponVivo(p); const huella = (x) => JSON.stringify([x.marcas.length, x.clips.length, x.vivo && x.vivo.hasta, x.enlace, x.incluye]); let h = huella(d);
  suelta.push(base.oye(async () => { const n = await base.deUno(y, p).catch(() => null); if (!n || huella(n) === h) return; const cambio = !!(n.vivo && !n.vivo.hasta) !== va; h = huella(n); if (cambio || !va) return refresca(); estado.d = n; pocoAPoco(n, p); }));
}
// Mientras se ve en vivo, el marcador y las jugadas se ponen al día sin cortar el video.
function pocoAPoco(d, p) { const m = marcador(d.marcas), i = document.querySelector(".vp-mar .vp-duelo > i"); if (i && p.gl == null) i.textContent = `${m.l} - ${m.v}`; const cl = new Map(d.clips.map((c) => [c.id, c])), J = d.marcas.filter(esJugada).sort((a, b) => a.en - b.en), s = document.querySelector('[data-sec="jugadas"]'), e = document.querySelector('[data-sec="estadisticas"]'); if (s) s.innerHTML = jugadasHTML(J, cl, p); if (e) e.innerHTML = nombres(p) + tablaHTML(d.marcas, p) + empujeHTML(d.marcas, p) + mapaHTML(d.marcas, p); if ((!s && d.incluye.includes("clips")) || (!e && d.incluye.includes("analisis"))) refresca(); }
const jugadasHTML = (J, cl, p) => { const con = J.filter((m) => cl.has(m.id)), sin = J.filter((m) => !cl.has(m.id)); return (con.length ? `<ul class="vp-cl">${con.map((m) => clipHTML(cl.get(m.id), m, p)).join("")}</ul>` : "") + (sin.length ? `<section class="vp-s"><h3>${con.length ? "También pasó" : "Lo que pasó"}</h3><ol class="vp-lin">${sin.map((m) => `<li class="${m.equipo || ""}"><i>${m.min || ""}'</i><b>${TIPOS[m.tipo].n}</b><span>${esc([m.jugador, m.equipo ? (m.equipo === "l" ? p.local : p.visita) : ""].filter(Boolean).join(", "))}</span></li>`).join("")}</ol></section>` : ""); };
const jugadoresHTML = (por, cl, p) => `<ul class="vp-ju">${[...por].sort((a, b) => deJugador(b[1]).goles - deJugador(a[1]).goles || b[1].length - a[1].length).map(([n, ms]) => { const s = deJugador(ms), c = ms.filter((m) => cl.has(m.id)); return `<li><span><b>${esc(n)}</b><small>${esc(ms[0].equipo === "l" ? p.local : p.visita)}</small></span><span class="vp-d">${[["gol", "goles", s.goles], ["tiro a gol", "tiros a gol", s.puerta], ["atajada", "atajadas", s.atajadas], ["jugadón", "jugadones", s.jugadas]].filter((x) => x[2]).map(([a, b, v]) => `<em><b>${v}</b> ${v === 1 ? a : b}</em>`).join("")}</span>${c.length ? `<button type="button" class="btn sm ghost" data-vp="dejug" data-id="${esc(n)}">${IC.play}Su video</button>` : ""}</li>`; }).join("")}</ul>`;
function escenario(p, d, va, ti) {
  if (va && d.vivo.solo) return `<div class="vp-lona"><b>Se está grabando</b><p>Este partido no se transmite en vivo. Las jugadas salen al terminar.</p></div>`;
  if (va && ti("vivo")) return `<video id="vp-v" playsinline muted autoplay></video><div class="vp-enc"><p class="vp-est-v" id="vp-ev" role="status">Conectando</p><button type="button" data-vp="sonido">Activar el sonido</button><button type="button" data-vp="grande" aria-label="Pantalla completa">${'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>'}</button></div>`;
  if (va) return `<div class="vp-lona">${IC.candado}<b>Se está jugando ahora</b><p>Tu equipo todavía no tiene el partido en vivo.</p></div>`;
  const c = d.clips.length ? mejores(d.marcas.filter((m) => d.clips.some((x) => x.id === m.id)), 1)[0] : null, k = c && d.clips.find((x) => x.id === c.id);
  if (d.enlace) return `<div class="vp-lona"${k && k.poster ? ` style="--f:url('${k.poster}')"` : ""}><b>El partido completo está listo</b><p><a class="btn" target="_blank" rel="noopener" href="${esc(d.enlace)}">${IC.play}Ver el partido</a></p></div>`;
  if (k) return `<button type="button" class="vp-lona" data-vp="clip" data-id="${esc(k.id)}" data-p="${esc(p.id)}" style="--f:url('${k.poster || ""}')" aria-label="Ver ${esc(TIPOS[c.tipo].n)}"><i>${IC.play}</i></button>`;
  return `<div class="vp-lona"><b>${p.gl != null || (d.vivo && d.vivo.hasta) ? "Este partido ya terminó" : "Todavía no empieza"}</b><p>${p.gl != null || (d.vivo && d.vivo.hasta) ? (d.hay.marcas && !d.incluye.length ? "Hay jugadas en video de este partido." : "No hay video guardado.") : `${esc(cuando(p))}<br>Cuando empiece, se ve aquí.`}</p></div>`;
}
const DICE = { abriendo: "Conectando", vivo: "", debil: "Señal débil", reconecta: "Se fue la señal, volviendo a conectar", fuera: "La transmisión terminó", sin_servicio: "Tu equipo no tiene este partido", lleno: "Ya no cabe más gente este mes. Avísale a la liga", no_hay: "Esperando la señal de la cancha", apagado: "La transmisión todavía no está activada" };
async function ponVivo(p) {
  const v = document.getElementById("vp-v"), { Vista } = await import("./vivo.js"), x = new Vista({ partido: p.id, video: v, estado: (e) => { const t = document.getElementById("vp-ev"); if (t) { t.textContent = DICE[e] ?? ""; t.hidden = !DICE[e]; } if (e === "fuera") setTimeout(refresca, 1500); if (e === "no_hay") setTimeout(() => x.viva && x.nube().catch(() => {}), 8000); } });
  suelta.push(() => x.salir()); await x.abrir().catch((e) => { console.warn(e); x.otraVez(); });
}

// ---------- lo que se toca ----------
const av = (t) => { const a = document.getElementById("vp-av"); if (a) { a.textContent = t || ""; a.hidden = !t; } };
function escucha(app) {
  app.onsubmit = async (e) => { const f = e.target.closest("form[data-vpf]"); if (!f) return; e.preventDefault(); const F = new FormData(f), S = estado.S;
    const paquetes = S.paquetes.map((p, i) => ({ ...p, nombre: String(F.get("nombre" + i)).trim(), precio: F.get("precio" + i) === "" ? null : +F.get("precio" + i), por: F.get("por" + i), incluye: F.getAll("inc" + i) })), malo = paquetes.find((p) => !p.incluye.length); if (malo) return toast(`Elige qué lleva «${malo.nombre}».`, true);
    try { await base.guardaServicio(estado.y.liga, { paquetes, nota: String(F.get("nota") || "").trim() }); toast("Guardado. Así lo ven tus equipos."); } catch (x) { toast(friendly(x), true); } };
  app.onclick = (e) => { const t = e.target.closest("[data-vp]"); if (t) hace(t.dataset.vp, t).catch((x) => { console.error(x); av(""); toast(friendly(x), true); t.disabled = false; }); };
  app.onkeydown = (e) => { const t = e.target.closest && e.target.closest("g[data-vp]"); if (t && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); hace(t.dataset.vp, t); } };
  app.querySelectorAll(".vp-emp").forEach((d) => { const tip = d.querySelector(".vp-tip"), t0 = tip.textContent; const f = (e) => { const g = e.target.closest("[data-t]"); tip.textContent = g ? g.dataset.t : t0; }; d.addEventListener("pointermove", f); d.addEventListener("pointerdown", f); d.addEventListener("pointerleave", () => { tip.textContent = t0; }); });
}
const libro = async (id) => { const { clip } = await import("./cortar.js"); return clip(id); };
async function hace(k, t) {
  const { y, p, d } = estado, id = t.dataset.id;
  if (k === "torneo") { estado.tid = id; const q = await lEquipos(y); document.getElementById("view").innerHTML = q; return; }
  if (k === "pase") return hojaPase(id);
  if (k === "sec") { document.querySelectorAll("[data-vp=sec]").forEach((b) => b.setAttribute("aria-selected", b === t)); document.querySelectorAll("[data-sec]").forEach((s) => { s.hidden = s.dataset.sec !== id; }); return; }
  if (k === "salta") { const c = d.clips.find((x) => x.id === id); if (c) return verClip(id); const m = d.marcas.find((x) => x.id === id); return toast(`${TIPOS[m.tipo].n}, minuto ${m.min}${m.jugador ? ", " + m.jugador : ""}`); }
  if (k === "clip") return verClip(id, t.dataset.p);
  if (k === "sonido") { const v = document.getElementById("vp-v"); v.muted = !v.muted; t.textContent = v.muted ? "Activar el sonido" : "Quitar el sonido"; return; }
  if (k === "grande") { const v = document.getElementById("vp-v"), s = document.getElementById("vp-esc"); if (s.requestFullscreen) return document.fullscreenElement ? document.exitFullscreen() : s.requestFullscreen(); if (v.webkitEnterFullscreen) v.webkitEnterFullscreen(); return; }
  if (k === "cortar") { t.disabled = true; const r = await sacaTodas(p, d.marcas, av); av(""); toast(r.n ? `${r.n} ${r.n === 1 ? "jugada lista" : "jugadas listas"}` : r.sin ? "El video de este partido no está en este aparato. Ábrelo en el celular que grabó, o trae el video de otra cámara." : "Ya estaban todas."); t.disabled = false; if (r.n) refresca(); return; }
  if (k === "resumen") return armaResumen(mejores(d.marcas.filter((m) => d.clips.some((c) => c.id === m.id))), `${p.local} ${marcador(d.marcas).l} - ${marcador(d.marcas).v} ${p.visita}`, [p.torneo, p.jornada].filter(Boolean).join(" · "), t);
  if (k === "dejug") return armaResumen(d.marcas.filter((m) => m.jugador === id && d.clips.some((c) => c.id === m.id)).sort((a, b) => a.en - b.en), id, `${p.local} contra ${p.visita}`, t);
  if (k === "mio") { const M = estado.mias; return armaResumen(M.cl.sort((a, b) => TIPOS[b.tipo].peso - TIPOS[a.tipo].peso).slice(0, 10), M.nom || "Mis jugadas", y.equipos[0].team.name, t); }
  if (k === "otra") return (await import("./cancha.js")).hojaOtra(p, d, () => refresca());
  if (k === "todo") return bajaTodo(p, t);
  if (k === "enlace") { sheet.open("La grabación", `${p.local} contra ${p.visita}`, `<form data-vpform="enlace" class="fld"><p>Baja el partido completo, súbelo a donde guardas tus videos y pega aquí el enlace. Solo lo ven los equipos que tienen la grabación.</p><label>Enlace<input name="u" type="url" placeholder="https://" value="${esc(d.enlace || "")}" maxlength="500"></label><p class="hint">Google Drive sirve bien: compártelo solo con el correo de cada equipo. No uses YouTube para lo que vendes: sus reglas no dejan cobrar por ver un video ahí.</p><button class="btn" type="submit">Guardar</button></form>`); return; }
}
async function deDonde(c, marca) { const l = await libro(c.id).catch(() => null); if (l && l.blob) return l.blob; const u = await base.video(c).catch(() => null); return u ? (await fetch(u)).blob() : null; }
async function verClip(id) {
  const todas = estado.mias ? estado.mias.cl : [], d = estado.d || { clips: [], marcas: [] }, c = d.clips.find((x) => x.id === id) || (todas.find((x) => x.id === id) || {}).clip, m = d.marcas.find((x) => x.id === id) || todas.find((x) => x.id === id), p = estado.p || (m && m.p), b = await deDonde(c); if (!b) return toast("Esta jugada está en el celular que grabó el partido.", true);
  mostrar(b, TIPOS[m.tipo].n, [m.min ? `Minuto ${m.min}` : "", m.jugador, `${p.local} contra ${p.visita}`].filter(Boolean).join(" · "), `${TIPOS[m.tipo].n}${m.jugador ? " de " + m.jugador : ""}. ${p.local} contra ${p.visita}, ${p.torneo}.`);
}
const limpio = (t) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
export function mostrar(blob, titulo, sub, texto) {
  const u = URL.createObjectURL(blob), f = new File([blob], limpio(texto) + ".mp4", { type: "video/mp4" }); estado.archivo = { f, texto };
  sheet.open(titulo, sub, `<div class="vp-ver"><video src="${u}" controls autoplay playsinline loop></video><div class="row-acts"><button type="button" class="btn" data-vpj="comparte">${IC.comp}Compartir</button><button type="button" class="btn ghost" data-vpj="baja">${IC.baja}Guardar</button></div></div>`);
}
export const baja = (f) => { const u = URL.createObjectURL(f), a = document.createElement("a"); a.href = u; a.download = f.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); };
// Saca los clips que faltan, uno por uno, y los guarda. Se usa al terminar el partido y con el botón.
export async function sacaTodas(p, marcas, dice = () => {}, extra = {}) {
  const { clipDe } = await import("./cortar.js"), d = await base.deUno(estado.y || (await quien()), p), ya = new Set(d.clips.map((c) => c.id)), J = marcas.filter((m) => esJugada(m) && !ya.has(m.id) && (TIPOS[m.tipo].clip || extra.todas)); let n = 0, sin = 0;
  for (const [i, m] of J.entries()) { dice(`Sacando jugada ${i + 1} de ${J.length}`); try { const c = await clipDe(m, { partido: p.id, ...extra }); if (!c) { sin++; continue; } await base.clip(p, c, (estado.y || (await quien())).liga); n++; } catch (e) { console.warn("clip:", e); sin++; } }
  return { n, sin };
}
async function armaResumen(ms, titulo, sub, t) {
  if (!ms.length) return toast("Primero saca las jugadas.", true); t.disabled = true; const tx = t.innerHTML, bs = []; for (const m of ms) { const c = ((estado.d || {}).clips || []).find((x) => x.id === m.id) || m.clip, b = c && (await deDonde(c)); if (b) bs.push({ ...c, blob: b, m }); }
  try { if (!bs.length) return toast("Las jugadas están en el celular que grabó el partido.", true); const { resumen } = await import("./cortar.js"); if (document.fonts) await document.fonts.load('italic 900 60px Archivo').catch(() => {});
    const r = await resumen(bs, { titulo, sub, letrero: (c) => [TIPOS[c.m.tipo].n, c.m.min ? c.m.min + "'" : "", c.m.jugador].filter(Boolean).join(" · "), avance: (a) => { t.textContent = `Armando el video, ${Math.round(a * 100)}%`; } }); mostrar(r.blob, titulo, `${mmss(Math.round(r.dura))} · ${pesa(r.blob.size)}`, `${titulo}. ${sub}`); } finally { t.disabled = false; t.innerHTML = tx; }
}
async function bajaTodo(p, t) {
  const { completo } = await import("./cortar.js"), tx = t.innerHTML, nombre = limpio(`${p.local} ${p.visita} ${p.jornada || ""}`) + ".mp4"; t.disabled = true; const avance = (a) => { t.textContent = `Juntando el partido, ${Math.round(a * 100)}%`; };
  try { // con espacio en el celular se arma en un archivo aparte (OPFS), para no llenar la memoria con un partido completo
    let r = null; try { const dir = await navigator.storage.getDirectory(), h = await dir.getFileHandle("partido.mp4", { create: true }); if (h.createWritable) { const w = await h.createWritable(); r = await completo(p.id, { escribe: w, avance }); if (r) baja(new File([await h.getFile()], nombre, { type: "video/mp4" })); else await w.abort().catch(() => {}); } } catch (e) { console.warn("por archivo:", e); r = null; }
    if (!r) { r = await completo(p.id, { avance }); if (r) baja(new File([r.blob], nombre, { type: "video/mp4" })); } toast(r ? `Listo: ${mmss(Math.round(r.dura))} de video.` : "El partido completo no está en este aparato. Ábrelo en el celular que grabó.", !r); } finally { t.disabled = false; t.innerHTML = tx; }
}

// ---------- la hoja para prender el video de un equipo ----------
function hojaPase(eq) {
  const e = estado.es.find((x) => x.id === eq), q = estado.pases.filter((p) => p.equipo === eq && vigente(p)), v = q[0] || {}, S = estado.S, hoy = new Date().toLocaleDateString("en-CA", { timeZone: "America/Tijuana" }), i0 = Math.max(0, S.paquetes.findIndex((p) => p.nombre === v.paquete));
  sheet.open(v.id ? "Cambiar el video" : "Activar el video", e.nombre, `<form data-vpform="pase" class="fld"><input type="hidden" name="equipo" value="${esc(eq)}"><input type="hidden" name="id" value="${esc(v.id || "")}">
    <div class="pick">${S.paquetes.map((p, i) => `<label class="pick-o"><input type="radio" name="paq" value="${i}"${i === i0 ? " checked" : ""}><span><b>${esc(p.nombre)}</b><small>${p.precio == null ? "Sin precio" : dinero(p.precio) + " " + POR[p.por]} · ${p.incluye.map((k) => INCLUYE[k][0].toLowerCase()).join(", ")}</small></span></label>`).join("")}</div>
    <label data-solo>Para qué partido<select name="partido"><option value="">Todos sus partidos</option></select></label>
    <div class="two"><label>Desde<input type="date" name="desde" value="${esc(v.desde || hoy)}" required></label><label>Hasta<input type="date" name="hasta" value="${esc(v.hasta || "")}"></label></div>
    <label>Lo que le cobras<input type="number" name="precio" min="0" max="1000000" inputmode="decimal" value="${esc(v.precio ?? S.paquetes[i0].precio ?? "")}" placeholder="En pesos"></label>
    <label class="opt iz"><input type="checkbox" name="pagado"${v.pagado ? " checked" : ""}><span>Ya me pagó</span></label><button class="btn" type="submit">${v.id ? "Guardar" : "Activar"}</button>${v.id ? `<button type="button" class="btn ghost" data-vpj="quita" data-id="${esc(v.id)}">Quitarle el video</button>` : ""}</form>`);
  const f = document.querySelector("#sheet form[data-vpform=pase]"), fin = (por) => { const d = new Date(hoy + "T12:00:00"); if (por === "mes") d.setMonth(d.getMonth() + 1); return por === "mes" ? d.toLocaleDateString("en-CA") : ""; }, pon = (toca) => { const p = S.paquetes[+f.paq.value]; if (toca) { f.precio.value = p.precio ?? ""; f.hasta.value = fin(p.por); } };
  if (!v.id) pon(true); f.addEventListener("change", (x) => { if (x.target.name === "paq") pon(true); });
  partidos(estado.y).then((ps) => { const s = f.partido; if (!s) return; porJugar(ps).filter((p) => [p.lid, p.vid].includes(eq)).slice(0, 20).forEach((p) => s.append(new Option(`${p.local} contra ${p.visita}, ${cuando(p)}`, p.id, false, p.id === v.partido))); if (!v.id && S.paquetes[+f.paq.value].por === "partido" && s.options[1]) s.selectedIndex = 1; });
}
sheet.wireNs("vp", async (k, t) => {
  if (k === "comparte") { const { f, texto } = estado.archivo; let si = false; try { si = navigator.canShare && navigator.canShare({ files: [f] }); } catch (e) { /* sin menú */ } if (!si) { baja(f); return toast("Lo guardé en tu celular para que lo compartas."); } try { await navigator.share({ files: [f], text: texto }); } catch (e) { if (e && e.name !== "AbortError") baja(f); } return; }
  if (k === "baja") return baja(estado.archivo.f);
  if (k === "quita") { if (!confirm("¿Quitarle el video a este equipo? Deja de verlo ahora mismo.")) return; return sheet.guard(async () => { await base.quitaPase(estado.y.liga, t.dataset.id); sheet.close(); toast("Listo"); refresca(); }); }
  const o = await import("./cancha.js"); if (o.hoja) o.hoja(k, t);
}, (k, f, F) => sheet.guard(async () => {
  if (k === "pase") { const p = estado.S.paquetes[+F.get("paq")]; if (F.get("hasta") && F.get("hasta") < F.get("desde")) return sheet.say("La fecha final va después de la inicial."); await base.ponPase(estado.y.liga, { id: F.get("id") || undefined, equipo: F.get("equipo"), partido: F.get("partido") || null, paquete: p.nombre, incluye: p.incluye, precio: F.get("precio") === "" ? null : +F.get("precio"), pagado: !!F.get("pagado"), desde: F.get("desde"), hasta: F.get("hasta") || null }); sheet.close(); toast((estado.es.find((x) => x.id === F.get("equipo")) || {}).cuenta === false ? "Listo. Lo verá en cuanto entre a la app." : "Listo. Ya lo puede ver."); return refresca(); }
  if (k === "enlace") { const u = String(F.get("u") || "").trim(); if (u && !/^https:\/\//i.test(u)) return sheet.say("El enlace empieza con https://"); await base.enlace(estado.p, u); sheet.close(); toast("Guardado"); return refresca(); }
  const o = await import("./cancha.js"); if (o.forma) return o.forma(k, f, F);
}));
export { appURL };
