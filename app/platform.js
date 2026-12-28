// Experiencias fuera de un equipo:
//   #/cuenta                  -> Mi cuenta: elegir qué organizas (equipo, liga o ambos) y ver tus equipos y ligas
//   #/liga/<liga>/<sección>   -> Panel del organizador de liga
// Los equipos siguen en #/<club>/<equipo>/<vista>; nada de eso cambia.
// inscripciones
import { aviso as avisoSolicitudes } from "./league/solicitudes.js";
// protestas
import { aviso as avisoProtestas } from "./confirma.js";
// lo demás
import { esc, icon, store } from "./util.js";
import { applyTheme } from "./theme.js";
import { on, init, api, friendly, mode } from "./cloud.js";
import { conSecciones } from "./sinsenal.js";
import { openAuth, entrarBtns } from "./cloudui.js";
import * as seguridad from "./seguridad.js";
import { loadClubs } from "./data.js";
import { TEMA } from "./reforma/sitio.js";
import { FUNCIONES, LIGA, CLOUD, MUESTRA } from "./config.js";
import { FEATURES, featOn, can, priceLine, limitsLine } from "./plans.js";
import { card, chip, toast, dshort } from "./ui.js";
import { consentFields, consentFrom } from "./consent.js";
import * as equipos from "./league/equipos.js";
import * as torneos from "./league/torneos.js";
import * as sanciones from "./league/sanciones.js";
import * as finanzas from "./league/finanzas.js";
import * as verificar from "./verificar.js";
import * as ajustes from "./league/ajustes.js";
import * as jugadores from "./league/jugadores.js";
import * as credenciales from "./league/credenciales.js";
import * as delegate from "./league/delegate.js";
import { mio } from "./league/historial.js";

// Cada sección con módulo propio exporta render(ctx), actions y forms. Las demás muestran su descripción.
// Lo que está esperando respuesta de la liga, arriba en su inicio.
const AVISOS = [
  // inscripciones
  avisoSolicitudes,
  // protestas
  avisoProtestas,
];
const MODULES = { equipos, torneos, jugadores, credenciales, sanciones, finanzas, ajustes };

const THEME = {
  name: "Mi cuenta",
  theme: {
    colors: TEMA,
    card: "recta", pattern: "franjas",
  },
};
const ROLES = {
  team: ["Administrador de equipo", FUNCIONES.asistencia ? "Plantel, asistencia, alineación, partidos, calificaciones y finanzas de tu equipo." : "Plantel, alineación, partidos, calificaciones y finanzas de tu equipo."],
  league: ["Organizador de liga", "Torneos, roles, tablas, sanciones, credenciales y la página de tu liga."],
};
const SECTIONS = {
  inicio: { label: "Inicio" },
  torneos: { label: "Torneos", f: ["tournaments", "schedule", "standings"], txt: "Calendario, canchas, resultados, actas por foto, tablas y goleo. De fútbol 5 a fútbol 11." },
  equipos: { label: "Equipos", f: ["registration", "credentials", "team_pro_grant"], txt: "Los equipos de la liga y los códigos para invitarlos." },
  jugadores: { label: "Jugadores", f: ["registration", "credentials"], txt: "La lista de jugadores, su registro y sus credenciales para imprimir." },
  credenciales: { label: "Credenciales", f: ["credentials"], txt: "La de cada jugador y la de cada equipo: míralas en grande por los dos lados, imprímelas y escanéalas en la mesa el día del partido." },
  sanciones: { label: "Sanciones", f: ["sanctions"], txt: "Sanciones, objeciones y protestas: el motivo, las fechas y cómo se resolvieron." },
  finanzas: { label: "Finanzas", f: ["league_finance"], txt: "Lo que cobra la liga, lo que pagó cada equipo y lo que debe. Aquí se anota; la app no cobra." },
  ajustes: { label: "Ajustes", f: ["public_page"], txt: "Teléfono, horarios y fotos de tu página, escudo y colores, aviso de privacidad y administradores con permisos." },
};
const ROLE_NAME = { owner: "Encargado de la liga", admin: "Administrador" };

// En «Mi cuenta» no hay menú: el escudo es el camino de regreso a la página de la liga.
const AL_INICIO = `<span class="top-ac"><a class="top-acc liga" href="#/w/inicio" aria-label="Página de la liga"><img src="${LIGA.carpeta}img/escudo-borde.webp" alt=""></a></span>`;
const shell = (title, sub, body, extra = AL_INICIO) => `<header class="top"><div class="top-t"><h1>${esc(title)}</h1>${sub ? `<p>${esc(sub)}</p>` : ""}</div>${extra}</header><div id="view" class="view">${body}</div>`;

export async function renderPlatform(app, [kind, id, sec, parte]) {
  applyTheme(THEME);
  document.title = kind === "liga" ? "Liga" : kind === "registro" ? "Registro de jugadores" : "Mi cuenta";
  if (!on) {
    app.innerHTML = shell("Mi cuenta", "", card("Cuentas apagadas", `<p>Las cuentas se activan al conectar la base de datos. Para probar ahora, agrega <b>?demo</b> antes del # en el enlace.</p>`));
    return;
  }
  await init();
  if (kind === "registro") { await registro(app, id); wire(app); return; }
  const user = await api.user();
  if (kind === "v") { document.title = "Revisión en la cancha"; app.innerHTML = shell("Revisión en la cancha", "Credencial de la liga", await verificar.render(id, user)); wire(app); return; }
  if (!user) {
    app.innerHTML = shell("Mi cuenta", "", card(QUIEN[id] ? QUIEN[id][0] : "Entra para organizar", `<p>${QUIEN[id] ? QUIEN[id][1] : "Con tu cuenta administras tu equipo o la liga desde un solo lugar."}</p>${entrarBtns()}`));
  } else if (kind === "mi-historial") {
    const m = (await api.misEquipos().catch(() => [])).find((x) => x.club_id === id && x.team_id === sec), f = m && (await api.profiles(id).catch(() => [])).find((x) => x.player_id === m.player_id);
    document.title = "Mi historial"; app.innerHTML = shell("Mi historial", "", await mio(id, sec, f && f.photo_url));
  } else if (kind === "liga") {
    await league(app, user, id, SECTIONS[sec] ? sec : "inicio", parte);
    if (sec === "ajustes" && parte) setTimeout(() => ajustes.irA(parte), 450);
  } else {
    const ya = sec === "ir" ? await suPanel(id).catch(() => "") : ""; if (ya) { location.replace(ya); return; }
    await hub(app, user, id);
  }
  wire(app);
}

// ---------- Mi cuenta ----------
// Desde «Entrar» se llega con quién es: #/cuenta/liga, #/cuenta/equipo o #/cuenta/jugador.
const QUIEN = {
  liga: ["Encargado de la liga", "Entra con tu cuenta y escribe el código que te dieron. Solo se pide la primera vez."],
  equipo: ["Administrador de equipo", "Entra con tu cuenta, crea tu equipo y únelo a la liga con el código que ella te da."],
  jugador: ["Jugador", "Entra con tu cuenta. Tu equipo sale aquí en cuanto abras el enlace que te manda su administrador."],
};
const TUS = { approved: ["ok", "Listo"], pending: ["due", "Esperando aprobación"], rejected: ["na", "No aprobada"] };
async function jugadorCard(mios) {
  const js = mios.filter((m) => m.role !== "admin"), clubs = await loadClubs().catch(() => []), n = await Promise.all(js.map((m) => api.dbClub(m.club_id).then((r) => (r ? r.club.name : "")).catch(() => ""))).then((x) => x.map((t, i) => t || (clubs.find((c) => c.id === js[i].club_id) || {}).name || js[i].club_id));
  return card("Tu equipo", js.length ? js.map((m, i) => `<a class="cl-row" href="#/${esc(m.club_id)}/${esc(m.team_id)}/inicio"><span><b>${esc(n[i])}</b><small>${esc(m.display_name)}</small></span>${chip(TUS[m.status][1], TUS[m.status][0])}</a>`).join("") + (js.some((m) => m.status === "approved") ? `<p class="hint">Ahí están tu tarjeta, tu foto, tus partidos y tu cuenta.</p>` : "")
    : `<p>Abre el enlace que te mandó el administrador de tu equipo y elige tu nombre. Cuando te apruebe, tu equipo sale aquí.</p>`);
}
const codigoCard = () => card(FUNCIONES.planes ? "¿Te invitaron a administrar una liga?" : "¿Te invitaron a administrar la liga?", `<form data-pf="adminjoin" class="fld"><label>Código de administrador<input name="code" placeholder="XXXX-XXXX-XXXX" autocomplete="off" autocapitalize="characters" required></label>
    <button class="btn ghost" type="submit">Entrar a la liga</button><p class="msg" role="alert" hidden></p><p class="hint">La liga te da el código y define qué puedes hacer. Cada código sirve una sola vez.</p></form>`);
// Quien ya tiene su liga o su equipo y vuelve a tocar quién es en «Entrar» (#/cuenta/liga/ir) pasa directo a su panel, sin ver otra vez dónde va el código.
async function suPanel(quien) {
  if (quien === "liga") { const l = await api.myLeagues(); return l.length === 1 ? `#/liga/${l[0].id}/inicio` : ""; }
  const m = (await api.misEquipos()).filter((x) => (quien === "equipo" ? x.role === "admin" : x.role !== "admin") && x.status === "approved"); return m.length === 1 ? `#/${m[0].club_id}/${m[0].team_id}/inicio` : "";
}
async function hub(app, user, quien) {
  const [acc0, mios] = await Promise.all([api.account(), api.misEquipos().catch(() => [])]), acc = acc0 || { roles: [] };
  let roles = acc.roles || [];
  if (quien === "equipo" && !roles.includes("team")) roles = await api.setRoles([...roles, "team"]) || [...roles, "team"];
  const esJugador = quien === "jugador" || mios.some((m) => m.role !== "admin");
  const demoNote = mode === "demo" ? `<p class="hint">Lo que cambies se guarda solo en este navegador.</p>` : "";
  const out = `<div class="row-acts"><button type="button" class="btn ghost" data-cl="out">Salir</button></div>`;
  if ((!roles.length && (esJugador || quien === "liga")) || (esJugador && quien !== "equipo" && quien !== "liga" && !mios.some((m) => m.role === "admin"))) {
    app.innerHTML = shell("Mi cuenta", user.email, (quien === "liga" ? codigoCard() : await jugadorCard(mios)) + demoNote + out);
    return;
  }
  if (!roles.length) {
    app.innerHTML = shell("Mi cuenta", user.email, card("¿Qué vas a organizar?", `${FUNCIONES.planes ? "<p>Puedes elegir los dos. Después puedes cambiarlo.</p>" : ""}
      <form data-pf="roles" class="fld">${roleChoices(roles)}<button class="btn" type="submit">Continuar</button><p class="msg" role="alert" hidden></p></form>${demoNote}`) + out);
    return;
  }
  const parts = [];
  if (esJugador) parts.push(await jugadorCard(mios));
  if (roles.includes("team")) parts.push(await teamsCard());
  if (roles.includes("league")) parts.push(await leaguesCard());
  parts.push(await plansCard());
  parts.push(codigoCard());
  parts.push(await seguridad.tarjeta(api));   // verificación en dos pasos para quien administra
  const missing = Object.keys(ROLES).filter((r) => !roles.includes(r) && (FUNCIONES.planes || r !== "league"));
  parts.push(card("Lo que organizas", `<p>${roles.map((r) => ROLES[r][0]).join(" y ")}.</p>
    ${missing.length ? `<div class="row-acts">${missing.map((r) => `<button type="button" class="btn ghost" data-cl="add-role" data-r="${r}">Agregar: ${esc(ROLES[r][0].toLowerCase())}</button>`).join("")}</div>` : ""}`));
  app.innerHTML = shell("Mi cuenta", user.email, parts.join("") + demoNote + out);
}

function roleChoices(sel) {
  return `<div class="pick">${Object.entries(ROLES).filter(([k]) => FUNCIONES.planes || k !== "league").map(([k, [t, d]]) => `<label class="pick-o"><input type="checkbox" name="role" value="${k}"${sel.includes(k) ? " checked" : ""}><span><b>${esc(t)}</b><small>${esc(d)}</small></span></label>`).join("")}</div>`;
}

async function teamsCard() {
  const [mine, clubs] = await Promise.all([api.myTeams(), loadClubs().catch(() => [])]);
  // Los clubes de archivo salen de clubs.json; los creados en la app, de la base de datos.
  const names = Object.fromEntries(clubs.map((x) => [x.id, x.name]));
  await Promise.all([...new Set(mine.map((m) => m.club_id))].filter((c) => !names[c]).map(async (c) => { const r = await api.dbClub(c).catch(() => null); if (r) names[c] = r.club.name; }));
  const name = (c) => names[c] || c;
  const ents = await Promise.all(mine.map((m) => api.entitlement("team", m.club_id + "/" + m.team_id).catch(() => null)));
  const links = await Promise.all(mine.map((m) => api.teamLinks(m.club_id, m.team_id).catch(() => [])));
  const LST = { pending: ["due", "Esperando a la liga"], approved: ["ok", "Vinculado"] };
  const rows = mine.map((m, i) => {
    const e = ents[i], act = links[i].filter((x) => ["pending", "approved"].includes(x.status));
    const why = FUNCIONES.planes && e && e.source === "league" ? " · Pro de la liga" : "";
    return `<a class="cl-row" href="#/${esc(m.club_id)}/${esc(m.team_id)}/inicio"><span><b>${esc(name(m.club_id))}</b><small>${m.team_id === "principal" ? "Abrir su panel" : esc(m.team_id)}${esc(why)}</small></span>${FUNCIONES.planes ? `<span class="chip ok">${esc(e ? e.name : "")}</span>` : ""}</a>`
      + act.map((x) => `<div class="cl-row static sub"><span><b>${esc(x.league_name || x.league_id)}</b><small>${FUNCIONES.planes && x.status === "approved" && x.pro ? "Pro cubierto por la liga" : ""}</small></span><span class="acts">${chip(LST[x.status][1], LST[x.status][0])}${x.status === "approved" ? `<button type="button" class="btn sm" data-cl="regleague" data-c="${esc(m.club_id)}" data-t="${esc(m.team_id)}">Registrar jugadores</button>` : ""}<button type="button" class="btn sm ghost" data-cl="unlink" data-id="${esc(x.id)}">${x.status === "pending" ? "Cancelar" : "Dejar la liga"}</button></span></div>`).join("");
  }).join("");
  const linkForm = mine.length ? `<form data-pf="link" class="fld"><label>Vincular con la liga<input name="code" placeholder="Código de la liga" autocomplete="off" autocapitalize="characters" required></label>
    ${mine.length > 1 ? `<label>Equipo<select name="team">${mine.map((m) => `<option value="${esc(m.club_id)}/${esc(m.team_id)}">${esc(name(m.club_id))}</option>`).join("")}</select></label>` : `<input type="hidden" name="team" value="${esc(mine[0].club_id)}/${esc(mine[0].team_id)}">`}
    <button class="btn ghost" type="submit">Pedir vinculación</button><p class="msg" role="alert" hidden></p><p class="hint">Tu liga te da el código.${FUNCIONES.planes ? " Al vincularte, la liga puede darte Pro sin costo mientras su contrato siga vigente." : ""}</p></form>` : "";
  const form = `<form data-pf="team" class="fld"><label>${mine.length ? "Crear otro equipo" : "Crea tu equipo"}<input name="nm" placeholder="Nombre del equipo" maxlength="60" required></label>
    <div class="pickgrid fmts">${[5, 6, 7, 8, 9, 11].map((n) => `<label class="opt"><input type="radio" name="fmt" value="${n}"${n === 7 ? " checked" : ""}><span>Fútbol ${n}</span></label>`).join("")}</div>
    <button class="btn" type="submit">Crear equipo</button><p class="msg" role="alert" hidden></p></form>`;
  return card("Mis equipos", `${rows}${rows ? "" : `<p>Todavía no administras ningún equipo. Si ya existe, abre su enlace y entra con esta cuenta. Si la liga te dio un código, crea primero tu equipo y aquí mismo te lo pide.</p>`}${linkForm}${form}`);
}

async function leaguesCard() {
  const mine = await api.myLeagues();
  const rows = mine.map((l) => `<a class="cl-row" href="#/liga/${esc(l.id)}/inicio"><span><b>${esc(l.name)}</b></span><span class="chip ok">${esc(ROLE_NAME[l.role] || l.role)}</span></a>`).join("");
  if (!FUNCIONES.planes) return rows ? card("La liga que administras", rows) : "";
  return card("Mis ligas", `${rows}<form data-pf="league" class="fld"><label>${mine.length ? "Crear otra liga" : "Crea tu liga"}<input name="nm" placeholder="Nombre de la liga" maxlength="80" required></label><button class="btn" type="submit">Crear liga</button><p class="msg" role="alert" hidden></p></form>`);
}

// ---------- Planes y precios ----------
function planRow(p, currentId) {
  const feats = (p.features || []).filter(featOn).map((f) => FEATURES[f] || f).join(" · ");
  const lim = limitsLine(p);
  return `<div class="cl-row static"><span><b>${esc(p.name)}</b><small>${esc(priceLine(p))}</small>${lim ? `<small>${esc(lim)}</small>` : ""}<small>${esc(feats)}</small></span>${currentId === p.id ? `<span class="chip ok">Tu plan</span>` : ""}</div>`;
}

async function plansCard(current = {}) {
  if (!FUNCIONES.planes) return "";
  let plans = [];
  try { plans = await api.plans(); } catch { return ""; }
  if (!Array.isArray(plans) || !plans.length) return "";
  const byAud = (aud, label) => {
    const rows = plans.filter((p) => p.audience === aud).sort((a, b) => (a.tier || 0) - (b.tier || 0)).map((p) => planRow(p, current[aud])).join("");
    return rows ? `<h3>${label}</h3>${rows}` : "";
  };
  return card("Planes y precios", `${byAud("team", "Equipos")}${byAud("league", "Ligas")}<p class="hint">Precios en MXN. Los planes Pro se contratan por anualidad; el pago en línea (Stripe/PayPal) aún no está activo: las suscripciones las crea la plataforma.</p>`);
}

// ---------- Registro por enlace (sin cuenta) ----------
async function registro(app, code) {
  const info = await api.regLinkInfo(code || "").catch(() => ({ error: "invalid" }));
  if (info.error === "rate") { app.innerHTML = shell("Registro de jugadores", "", card("Espera un momento", `<p>Hubo demasiados intentos desde esta conexión. Vuelve a intentarlo en unos minutos.</p>`)); return; }
  if (info.error) { app.innerHTML = shell("Registro de jugadores", "", card("Enlace no válido", `<p>Este enlace no existe, ya venció o ya no admite más registros. Pídele uno nuevo a tu liga.</p>`)); return; }
  const r = info.rules;
  app.innerHTML = shell("Registro de jugadores", info.league, card(info.team, `<p>${esc(info.tournament)}</p>
    <form data-pf="reglink" data-code="${esc(code)}" class="fld"><label>Nombre completo<input name="name" required minlength="2" maxlength="80" autocomplete="name"></label>
    <label>Fecha de nacimiento<input name="birth" type="date" required max="${new Date().toISOString().slice(0, 10)}"></label>
    ${r.doc === "off" ? "" : `<label>Documento de identidad${r.doc === "required" ? " (obligatorio)" : " (opcional)"}<input name="doc" maxlength="30"${r.doc === "required" ? " required" : ""}></label>`}
    <p class="hint">Tu registro queda pendiente hasta que la liga lo apruebe.${r.photo === "off" ? "" : " La foto la toma tu delegado o la liga."} Tus datos solo los ve la administración de la liga.</p>
    ${consentFields(info.privacy, "self")}
    <button class="btn" type="submit"${info.privacy ? "" : " disabled"}>Enviar mi registro</button><p class="msg" role="alert" hidden></p></form>
    <p class="hint">¿Ya te registraste antes? <a href="#/mi-entrenamiento">Arma tu plan de entrenamiento</a> mientras la liga aprueba tu registro.</p>`));
  import("./ine.js").then((m) => m.pon(app.querySelector('form[data-pf="reglink"]'))).catch(() => {});   // leer su INE para llenar nombre y fecha
}

// ---------- Panel de liga ----------
let curLeague = null;
// Los primeros pasos de una liga, con lo que ya está hecho palomeado. Cuando están todos, la tarjeta ya no sale.
async function empezar(ctx) {
  const L = `#/liga/${esc(ctx.id)}/`, si = (p, f, mal) => (ctx.can(p) ? f().catch(() => mal) : Promise.resolve(null));
  const [g, pv, tt, li, reg] = await Promise.all([si("settings", () => api.leaguePage(ctx.id), {}), si("settings", () => api.privacyState(ctx.id), {}), si("tournaments", () => api.tournaments(ctx.id), []), si("teams", () => api.leagueLinks(ctx.id), []), si("registration", () => api.registry(ctx.id), { players: [] })]);
  const P = [
    g && [!!(g.phone || g.play || g.office), "Pon el teléfono y los horarios", "Salen en la página de la liga.", "ajustes/datos"],
    tt && [tt.some((t) => t.status !== "draft"), "Publica un torneo", "Con sus equipos, su tabla y sus partidos.", "torneos"],
    li && [li.some((x) => x.status === "approved"), "Invita a los equipos", "Con un código que mandas por WhatsApp.", "equipos"],
    pv && [!!pv.notice, "Publica el aviso de privacidad", "Se necesita antes de registrar jugadores.", "ajustes/privacidad"],
    reg && [reg.players.length > 0, "Registra a los jugadores", "Tú, su delegado o ellos mismos con un enlace.", "jugadores"],
  ].filter(Boolean), n = P.filter((p) => p[0]).length;
  if (P.length < 2 || n === P.length) return "";
  return card("Para empezar", `<p>Llevas ${n} de ${P.length} pasos.</p><ol class="pasos">${P.map(([ok, t, s, h]) => `<li${ok ? ' class="ok"' : ""}><a href="${L}${h}"><i aria-hidden="true"></i><span><b>${t}${ok ? '<span class="sr"> (hecho)</span>' : ""}</b><small>${s}</small></span></a></li>`).join("")}</ol>`);
}
async function league(app, user, id, sec, parte) {
  const [l, ent] = await Promise.all([api.league(id), api.entitlement("league", id).catch(() => null)]);
  const acc = `<span class="top-ac"><a class="top-acc liga" href="#/w/inicio" aria-label="Página de la liga"><img src="${LIGA.carpeta}img/escudo-borde.webp" alt=""></a><a class="top-acc" href="#/cuenta" aria-label="Mi cuenta">${icon.cuenta}</a></span>`;
  if (app.vigente === false) return;   // ya tocó otra sección: no se le cambia lo que está viendo
  if (!l) {
    app.innerHTML = shell("Liga", "", card("Sin acceso", `<p>Esta liga no existe o tu cuenta no es administradora.</p><div class="row-acts"><a class="btn" href="#/cuenta">Ir a Mi cuenta</a></div>`), acc);
    return;
  }
  document.title = l.name; store("mi-panel", `#/liga/${id}/inicio`);
  const S = SECTIONS[sec];
  const can2 = (perm) => (l.me && l.me.role === "owner") || (l.me && (l.me.perms || []).includes("*")) || (l.me && (l.me.perms || []).includes(perm));
  curLeague = { id, l, ent, user, can: can2, sec, parte, reload: () => window.__reload() };
  torneos.wireSheets(() => curLeague);
  if (mode === "supabase") conSecciones(async (cual, ve) => { const c = curLeague; if (!c || c.id !== cual) return; for (const k of Object.keys(MODULES)) if (k !== "torneos" && k !== curLeague.sec) await ve(() => MODULES[k].render({ ...c, sec: k, parte: null })); });
  let body;
  if (MODULES[sec]) {
    try { body = await MODULES[sec].render(curLeague); } catch (e) { console.error(e); body = card(S.label, `<p class="hint">${esc(friendly(e))}</p>`); }
  } else if (sec === "inicio") {
    body = (await Promise.all(AVISOS.map((f) => f(curLeague)))).join("") + await empezar(curLeague).catch(() => "") + `<div class="tls">${Object.entries(SECTIONS).filter(([k]) => k !== "inicio").map(([k, x]) => `<a class="tl" href="#/liga/${esc(id)}/${k}">${icon[k] || icon.inicio}<b>${esc(x.label)}</b><small>${esc(x.txt)}</small></a>`).join("")}</div>`
      + (FUNCIONES.planes ? card("Tu plan", `<p class="hint">Plan: ${esc(ent ? ent.name : "—")}${ent ? ` · ${esc(priceLine(ent))}` : ""}</p>`) : "") + (await plansCard({ league: ent ? ent.id : null }));
  } else {
    body = card(S.label, `<p>${esc(S.txt)}</p><p class="hint">Esta sección se construye en las siguientes etapas.</p>
      <ul class="feat">${S.f.map((f) => `<li><span>${esc(FEATURES[f])}</span>${FUNCIONES.planes ? `<span class="chip ${can(ent, f) ? "ok" : "due"}">${can(ent, f) ? "En tu plan" : "No incluido"}</span>` : ""}</li>`).join("")}</ul>`);
    if (sec === "ajustes") body += card("Administradores", `<div class="cl-row static"><span><b>${esc(user.email)}</b><small>${esc(ROLE_NAME[l.me?.role] || "")}</small></span></div><p class="hint">Invitar administradores con permisos y revocarlos llega en la siguiente etapa.</p>`);
  }
  const tabs = Object.entries(SECTIONS);
  app.innerHTML = shell(sec === "inicio" ? l.name : S.label, sec === "inicio" ? "Panel de la liga" : l.name, body, acc)
    + `<nav class="tabbar" style="--n:${tabs.length}" aria-label="Secciones">${tabs.map(([k, v]) => `<a href="#/liga/${esc(id)}/${k}"${k === sec ? ' aria-current="page"' : ""}>${icon[k] || icon.inicio}<span>${v.label}</span></a>`).join("")}</nav>`;
}

// ---------- Acciones ----------
function wire(app) {
  const say = (f, t) => { const m = f.querySelector(".msg"); if (m) { m.textContent = t; m.hidden = !t; } };
  app.onclick = async (e) => {
    const la = e.target.closest("[data-la]");
    if (la && curLeague && MODULES[curLeague.sec]) {
      const fn = MODULES[curLeague.sec].actions[la.dataset.la]; la.disabled = true;
      try { if (fn) await fn(curLeague, la); } catch (err) { toast(friendly(err), true); } finally { la.disabled = false; }
      return;
    }
    const t = e.target.closest("[data-cl]"); if (!t) return;
    const a = t.dataset.cl;
    try {
      if (a === "auth-in" || a === "auth-up") return openAuth(a === "auth-up");
      if (a === "google") return await api.signInGoogle();
      if (a === "out") { await api.signOut(); if (MUESTRA) { window.__limpia && window.__limpia(); location.hash = "#/w/entrar"; return; } return window.__reload(); } // en la presentación, al salir se vuelve a «¿Quién eres?»
      if (a === "regleague") return await delegate.open(t.dataset.c, t.dataset.t);
      if (a === "unlink") { if (!confirm("¿Salir de esta liga? Tu equipo conserva todo" + (FUNCIONES.planes ? "; solo pierde el Pro que venía de la liga." : "."))) return; await api.unlinkTeam(t.dataset.id); toast("Saliste de la liga"); return window.__reload(); }
      if (a === "add-role") { const acc = (await api.account()) || { roles: [] }; await api.setRoles([...new Set([...(acc.roles || []), t.dataset.r])]); return window.__reload(); }
    } catch (err) { toast(friendly(err), true); }
  };
  app.onsubmit = async (e) => {
    const lf = e.target.closest("form[data-lf]");
    if (lf && curLeague && MODULES[curLeague.sec]) {
      e.preventDefault(); const b = lf.querySelector("button[type=submit]"); if (b) b.disabled = true;
      try { await MODULES[curLeague.sec].forms[lf.dataset.lf](curLeague, lf, new FormData(lf)); } catch (err) { toast(friendly(err), true); } finally { if (b) b.disabled = false; }
      return;
    }
    const f = e.target.closest("form[data-pf]"); if (!f) return;
    e.preventDefault();
    const btn = f.querySelector("button[type=submit]"); btn.disabled = true;
    try {
      if (f.dataset.pf === "roles") {
        const roles = new FormData(f).getAll("role");
        if (!roles.length) { btn.disabled = false; return say(f, "Elige al menos una opción."); }
        await api.setRoles(roles);
        // Si solo eligió liga y aún no tiene una, la pantalla siguiente le pide crearla.
        return window.__reload();
      }
      if (f.dataset.pf === "link") {
        const fd = new FormData(f), [c, t] = String(fd.get("team")).split("/");
        const r = await api.requestLink(fd.get("code"), c, t);
        const M = { invalid: "Ese código no es válido o ya venció.", duplicate: "Ese equipo ya está vinculado o pendiente con esa liga.", throttled: "Demasiados intentos. Prueba de nuevo en una hora." };
        if (r.error) { btn.disabled = false; return say(f, M[r.error] || "No se pudo vincular."); }
        toast("Solicitud enviada a " + r.league + ". Te avisará cuando la apruebe."); return window.__reload();
      }
      if (f.dataset.pf === "team") {
        const fd = new FormData(f), r = await api.createTeam(fd.get("nm").trim(), +fd.get("fmt"));
        location.hash = `#/${r.club}/${r.team}/plantel`;
        return;
      }
      if (f.dataset.pf === "reglink") {
        const fd = new FormData(f), r = await api.registerByLink(f.dataset.code, { name: fd.get("name").trim(), birth_date: fd.get("birth") || null, doc_id: (fd.get("doc") || "").trim() || null, consent: consentFrom(fd) });
        if (r.error) { btn.disabled = false; return say(f, r.error === "rate" ? "Hubo demasiados intentos. Espera unos minutos y vuelve a intentarlo." : r.error === "data" ? friendly({ message: r.message }) : "Este enlace ya no es válido. Pídele uno nuevo a tu liga."); }
        f.closest(".cl-card").innerHTML = `<h2>¡Listo!</h2><p>Recibimos tus datos para ${esc(r.team)}. La liga los revisará; si todo está en orden, te aprobará.</p>`; return;
      }
      if (f.dataset.pf === "adminjoin") {
        const r = await api.acceptAdminInvite(new FormData(f).get("code"));
        const M = { invalid: "Ese código no es válido, ya se usó o venció.", already: "Ya administras esa liga con esta cuenta.", limit: "Esa liga llegó al máximo de administradores de su plan.", throttled: "Demasiados intentos. Prueba de nuevo en una hora." };
        if (r.error) { btn.disabled = false; return say(f, M[r.error] || "No se pudo entrar."); }
        const acc = (await api.account()) || { roles: [] }; if (!(acc.roles || []).includes("league")) await api.setRoles([...(acc.roles || []), "league"]);
        toast("Ahora administras " + r.league); location.hash = `#/liga/${r.league_id}/inicio`; return;
      }
      if (f.dataset.pf === "league") {
        const lid = await api.createLeague(new FormData(f).get("nm").trim());
        location.hash = `#/liga/${lid}/inicio`;
      }
    } catch (err) { btn.disabled = false; say(f, friendly(err)); }
  };
}
