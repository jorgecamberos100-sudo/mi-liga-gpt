// Mi Liga — Fase 1 (modo de prueba local).
// Pantallas y navegación nuevas. El motor de categorías vive en app/league/categories.js
// y los datos de ejemplo en app/fase1/data.js. Sin compilación ni frameworks.
// Fase 2 conectará la base de datos real; los permisos se validarán ahí, no solo en pantalla.
import { APP_NAME, APP_TAGLINE, SMS_AUTH_ENABLED } from "../config.js";
import { createDemoState } from "./data.js";
import { computeStandings, computeScorers, roundRobin, validateResult, isCrossCategory } from "../league/categories.js";
import { escudoEquipo, escudoLiga, relieveDeLiga, relieveListo, relieveDeEquipo, equipoListo, tono } from "./escudos.js";
import { ponerToma, otraFoto } from "./entrada.js";
import { guardarFoto } from "./tomas.js";

const LS_STATE = "miliga-fase1-estado-v1";
const LS_SESSION = "miliga-fase1-sesion-v1";
const LS_THEME = "miliga-tema";
const $app = document.getElementById("app");

/* ---------- utilidades ---------- */
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const money = (n) => "$" + Number(n || 0).toLocaleString("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " MXN";
const pesos = (n) => "$" + Number(n || 0).toLocaleString("es-MX", { maximumFractionDigits: 2 }); // corto, para etiquetas
const uid = (p) => p + "-" + Math.random().toString(36).slice(2, 9);
function fmtDate(iso) {
  if (!iso) return "";
  const d = new Date(iso + "T12:00:00");
  return d.toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long" });
}
function fmtDateShort(iso) {
  if (!iso) return "";
  const d = new Date(iso + "T12:00:00");
  return d.toLocaleDateString("es-MX", { weekday: "short", day: "numeric", month: "short" });
}
function contrastInk(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || "");
  if (!m) return "#ffffff";
  const n = parseInt(m[1], 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  return lum > 0.62 ? "#101410" : "#ffffff";
}
function toast(msg) {
  const root = document.getElementById("toast-root");
  root.innerHTML = `<div class="toast" role="status">${esc(msg)}</div>`;
  setTimeout(() => { root.innerHTML = ""; }, 3400);
}
function waLink(text) { return "https://wa.me/?text=" + encodeURIComponent(text); }
function screenUrl(hash) { return location.origin + location.pathname + "#" + hash; }
function shareBtn(label, text, hash, cls = "btn btn-wa") {
  return `<a class="${cls}" target="_blank" rel="noopener" href="${waLink(text + "\n" + screenUrl(hash))}">${icon("whatsapp")}${esc(label)}</a>`;
}

/* ---------- iconos de línea fina (SVG propio, sin emojis) ---------- */
const ICONS = {
  home: '<path d="M4 11l8-7 8 7v9a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1z"/>',
  calendar: '<rect x="4" y="6" width="16" height="14" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>',
  table: '<path d="M5 20V10M12 20V4M19 20v-7"/>',
  ball: '<circle cx="12" cy="12" r="9"/><path d="M12 8l3 2.2-1.1 3.5H10.1L9 10.2zM12 3v5M20.5 9.5L15 10.2M17 19l-3.1-3.3M7 19l3.1-3.3M3.5 9.5L9 10.2"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M3 20c0-3.3 2.7-5 6-5s6 1.7 6 5M16 5a3.5 3.5 0 0 1 0 6.6M21 20c0-2.6-1.6-4.2-4-4.8"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M5 21c0-3.9 3.1-6 7-6s7 2.1 7 6"/>',
  clipboard: '<rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 4a3 3 0 0 1 6 0M9 11h6M9 15h4"/>',
  money: '<rect x="3" y="7" width="18" height="11" rx="2"/><circle cx="12" cy="12.5" r="2.6"/><path d="M6.5 10h.01M17.5 15h.01"/>',
  shield: '<path d="M12 3l7 2.5V11c0 4.6-3 8-7 10-4-2-7-5.4-7-10V5.5z"/>',
  more: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
  share: '<path d="M12 3v12M7.5 7.5L12 3l4.5 4.5M5 13v7h14v-7"/>',
  check: '<path d="M4.5 12.5l5 5L19.5 6.5"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  chev: '<path d="M9 5l7 7-7 7"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  alert: '<path d="M12 4L2.8 20h18.4zM12 10v4.5M12 17.4h.01"/>',
  card: '<rect x="7" y="4" width="10" height="16" rx="1.5"/>',
  trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 5H5a3 3 0 0 0 3.4 3M16 5h3a3 3 0 0 1-3.4 3M12 13v3M8.5 20h7M12 16l-1.8 4h3.6z"/>',
  settings: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1"/>',
  whatsapp: '<path d="M12 3.5a8.5 8.5 0 0 0-7.3 12.8L3.5 20.5l4.3-1.1A8.5 8.5 0 1 0 12 3.5z"/><path d="M9 8.8c.3 2.8 3.4 5.9 6.2 6.2l1-1.6-2.4-1-1 .8a6.4 6.4 0 0 1-2-2l.8-1-1-2.4z"/>',
  google: '<path d="M20.5 12.2c0-.8-.1-1.5-.2-2.2H12v4h4.8a4.1 4.1 0 0 1-1.8 2.7v2.8h2.9c1.7-1.6 2.6-3.9 2.6-7.3z" fill="#4285F4" stroke="none"/><path d="M12 21.5c2.4 0 4.5-.8 6-2.2l-2.9-2.8a5.4 5.4 0 0 1-8.6-2.9H3.5v2.9A9.5 9.5 0 0 0 12 21.5z" fill="#34A853" stroke="none"/><path d="M6.5 13.6a5.7 5.7 0 0 1 0-3.6V7.1H3.5a9.5 9.5 0 0 0 0 9.4z" fill="#FBBC05" stroke="none"/><path d="M12 6.9c1.4 0 2.6.5 3.6 1.4l2.6-2.6A9.5 9.5 0 0 0 3.5 7.1l3 2.9A5.4 5.4 0 0 1 12 6.9z" fill="#EA4335" stroke="none"/>',
};
function icon(name, size = 22) {
  return `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ""}</svg>`;
}

/* ---------- escudos: dibujados en escudos.js ---------- */
function shieldSVG(team, cls = "") {
  const r = equipoListo(team); return `<span class="shield ${cls}" role="img" aria-label="Escudo de ${esc(team.name)}"${r ? "" : ` data-eq="${esc(team.id)}"`}>${r ? `<img src="${r}" alt="">` : escudoEquipo(team)}</span>`;
}
const logoAdentro = (L) => { const r = relieveListo(L); return r ? `<img src="${r.escudo}" alt="">` : L.logoData ? `<img src="${L.logoData}" alt="">` : escudoLiga(L); };
/* La pieza con relieve llega un momento después y toma el lugar del escudo plano. */
let vistiendo = null;
function vestirEscudo() { const L = S.league; if (relieveListo(L) || vistiendo === L) return; vistiendo = L; relieveDeLiga(L).then(() => { document.querySelectorAll(".logo-liga").forEach((e) => { e.innerHTML = logoAdentro(S.league); }); }).catch(() => {}).finally(() => { vistiendo = null; }); }
let turnoEq = null;
async function vestirEquipos() { // cambia los escudos planos por los de relieve conforme salen
  if (turnoEq) return; turnoEq = true;
  try { for (const id of new Set([...document.querySelectorAll("[data-eq]")].map((e) => e.dataset.eq))) { const t = S.teams.find((q) => q.id === id); if (!t) continue; const u = await relieveDeEquipo(t); document.querySelectorAll(`[data-eq="${CSS.escape(id)}"]`).forEach((e) => { e.innerHTML = `<img src="${u}" alt="">`; e.removeAttribute("data-eq"); }); } } catch (e) { /* se quedan los planos */ }
  turnoEq = null;
}
function leagueLogo(cls = "") {
  const L = S.league;
  return `<span class="shield logo-liga ${cls}" role="img" aria-label="Escudo de ${esc(L.name)}">${logoAdentro(L)}</span>`;
}
/* Marca del producto: una cancha con forma de escudo. */
function marcaMiLiga(size = 28) {
  return `<svg class="marca" width="${size}" height="${size}" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="5" stroke-linejoin="round" aria-hidden="true"><path d="M32 6c7 4 15 6 23 6v20c0 14-9 22-23 27C18 54 9 46 9 32V12c8 0 16-2 23-6z"/><path d="M9 31h46"/><circle cx="32" cy="31" r="9" fill="var(--marca-fondo, transparent)"/></svg>`;
}

/* ---------- estado y sesión ---------- */
let S = loadState();
let session = loadSession();
let draft = null;          // captura de resultado en curso
let wizard = null;         // alta de liga en curso
let ui = { tablaCat: "", calTeam: "", calRound: "", jugadorQ: "", expandedRow: "", preview: "", jugadorLimit: 30 };

function loadState() {
  try {
    const raw = localStorage.getItem(LS_STATE);
    if (raw) { const s = JSON.parse(raw); if (s && s.league && s.teams) return s; }
  } catch (e) { /* estado dañado: se regenera el ejemplo */ }
  const s = createDemoState(new Date());
  try { localStorage.setItem(LS_STATE, JSON.stringify(s)); } catch (e) {}
  return s;
}
function save() { try { localStorage.setItem(LS_STATE, JSON.stringify(S)); } catch (e) { toast("No se pudo guardar en este navegador."); } }
function loadSession() { try { return JSON.parse(localStorage.getItem(LS_SESSION) || "null"); } catch (e) { return null; } }
function setSession(s) { session = s; try { s ? localStorage.setItem(LS_SESSION, JSON.stringify(s)) : localStorage.removeItem(LS_SESSION); } catch (e) {} }
function resetDemo() { S = createDemoState(new Date()); save(); setSession(null); ui = { tablaCat: "", calTeam: "", calRound: "", jugadorQ: "", expandedRow: "", preview: "", jugadorLimit: 30 }; }

const teamById = (id) => S.teams.find((t) => t.id === id);
const playerById = (id) => S.players.find((p) => p.id === id);
const matchById = (id) => S.matches.find((m) => m.id === id);
const teamsMap = () => Object.fromEntries(S.teams.map((t) => [t.id, t]));
const standings = (cat = null) => computeStandings({ teams: S.teams, matches: S.matches, tournament: S.tournament, categoryId: cat || null });
const scorersList = () => computeScorers({ teams: S.teams, players: S.players, matches: S.matches });
const cuando = (m) => m.dateISO + String(m.time).padStart(5, "0"); // 9:00 va antes que 10:30
function nextMatches(n = 4) {
  const today = new Date().toISOString().slice(0, 10);
  return S.matches.filter((m) => m.status !== "played" && m.dateISO >= today)
    .sort((a, b) => cuando(a).localeCompare(cuando(b))).slice(0, n);
}
function lastResults(n = 4) {
  return S.matches.filter((m) => m.status === "played")
    .sort((a, b) => cuando(b).localeCompare(cuando(a))).slice(0, n);
}
function pendingCapture() { return S.matches.filter((m) => m.status !== "played" && m.dateISO < new Date().toISOString().slice(0, 10)); }
function playerStats(pid) {
  let goals = 0, yellow = 0, red = 0;
  for (const m of S.matches) if (m.status === "played") for (const e of m.events || []) {
    if (e.playerId !== pid) continue;
    if (e.kind === "goal") goals++; if (e.kind === "yellow") yellow++; if (e.kind === "red") red++;
  }
  return { goals, yellow, red };
}
function publicName(name) {
  const mode = S.league.privacy.minors ? "none" : S.league.privacy.scorers;
  if (mode === "none") return "Jugador";
  if (mode === "initials") return name.split(" ").map((w) => w[0] + ".").join(" ");
  return name;
}
const luz = (hex) => { const n = parseInt(String(hex).slice(1), 16) || 0; return (0.2126 * (n >> 16 & 255) + 0.7152 * (n >> 8 & 255) + 0.0722 * (n & 255)) / 255; };
function applyLeagueColors() {
  const r = document.documentElement.style, light = document.documentElement.dataset.theme === "light";
  const c = S.league.colors.primary, a = S.league.colors.accent;
  let boton = c, texto = c, oro = a;
  if (light) { while (luz(texto) > 0.36) texto = tono(texto, -0.12); while (luz(oro) > 0.40) oro = tono(oro, -0.12); if (luz(boton) > 0.9) boton = tono(boton, -0.12); }
  else { while (luz(boton) < 0.24) boton = tono(boton, 0.07); while (luz(texto) < 0.62) texto = tono(texto, 0.09); while (luz(oro) < 0.56) oro = tono(oro, 0.08); }
  r.setProperty("--league", boton); r.setProperty("--league-ink", contrastInk(boton)); r.setProperty("--league-text", texto);
  r.setProperty("--league-deep", tono(c, luz(c) > 0.3 ? -0.72 : -0.52)); r.setProperty("--gold", oro); r.setProperty("--accent", a);
}
function themePref() { return localStorage.getItem(LS_THEME) || "auto"; }
function applyTheme(pref) {
  localStorage.setItem(LS_THEME, pref);
  const dark = pref === "dark" || (pref === "auto" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document.documentElement.dataset.themePref = pref;
  document.querySelector('meta[name="theme-color"]').content = dark ? "#0b110d" : "#f3f5f2";
}
function themeControl() {
  const p = themePref();
  return `<div class="segmented" role="group" aria-label="Tema de la app">
    ${[["auto", "Automático"], ["light", "Claro"], ["dark", "Oscuro"]].map(([v, l]) =>
      `<button class="seg ${p === v ? "active" : ""}" data-action="theme" data-v="${v}">${l}</button>`).join("")}
  </div>`;
}

/* ---------- marco ----------
   Dos mundos: el sitio web de la liga (público) y la plataforma (encargados y jugadores). */
// Orden de un sistema de torneos: el torneo con su submenú fijo y, aparte, lo de la liga.
const TORNEO = [["/liga", "Resumen"], ["/liga/tabla", "Tabla"], ["/liga/calendario", "Resultados"], ["/liga/goleo", "Goleadores"], ["/liga/equipos", "Equipos"]];
const SITIO = [...TORNEO, ["/liga/info", "Reglamento y contacto"]];
const submenu = (route) => `<nav class="tabs" aria-label="Secciones del torneo">${TORNEO.map(([h, l]) => `<a class="tab ${route === h ? "active" : ""}" href="#${h}">${l}</a>`).join("")}</nav>`;
const PANEL = { org: "/org", delegado: "/delegado", jugador: "/jugador" };
function navFor(ctx) {
  if (ctx === "org") return [
    ["/org", "Inicio", "home"], ["/org/partidos", "Partidos", "calendar"], ["/org/equipos", "Equipos", "shield"],
    ["/org/jugadores", "Jugadores", "users"], ["/org/mas", "Más", "more"]];
  if (ctx === "delegado") return [
    ["/delegado", "Mi equipo", "shield"], ["/delegado/asistencia", "Asistencia", "check"],
    ["/delegado/plantel", "Plantel", "users"], ["/delegado/cuentas", "Cuentas", "money"]];
  return [["/jugador", "Inicio", "home"], ["/jugador/credencial", "Credencial", "card"], ["/liga", "La liga", "ball"]];
}
const offlineSlot = () => `<div id="offline-slot">${navigator.onLine ? "" : `<div class="offline-bar">Sin señal. Estás viendo la copia guardada en tu celular.</div>`}</div>`;
const previewBar = () => (ui.preview ? `<div class="offline-bar">Estás viendo como ${esc(ui.preview)}. <a href="#/org/mas" data-action="exit-preview">Volver al panel</a></div>` : "");
const exampleTag = () => (S.example ? `<span class="example-tag">Ejemplo</span>` : "");
function accesoBtn(cls) {
  return session && PANEL[session.role] && !session.pending ? `<a class="${cls}" href="#${PANEL[session.role]}">Mi panel</a>` : `<a class="${cls}" href="#/entrar">Entrar</a>`;
}
function siteHead(over) {
  const route = currentRoute();
  return `<header class="site-head ${over ? "over" : ""}" style="--acento:${esc(S.league.colors.accent)}">
    <a class="site-brand" href="#/" aria-label="${esc(S.league.name)}, portada">${leagueLogo("sm")}<strong>${esc(S.league.name)}</strong></a>
    <nav class="site-nav" aria-label="Secciones">${SITIO.map(([h, l]) => `<a class="${route === h ? "active" : ""}" href="#${h}">${l}</a>`).join("")}</nav>
    ${accesoBtn("site-enter")}
    <button class="menu-btn" data-action="menu" aria-label="Abrir menú"><i></i><i></i></button>
  </header>`;
}
function siteFoot() {
  const L = S.league;
  return `<footer class="site-foot">
    <div class="foot-top">${leagueLogo("lg")}<div><strong class="display">${esc(L.name)}</strong><p>${esc(L.days)} · ${esc(L.venue)}</p></div></div>
    <nav>${SITIO.map(([h, l]) => `<a href="#${h}">${l}</a>`).join("")}<a href="#/entrar">Entrar</a></nav>
    <div class="foot-brand"><span>${marcaMiLiga(30)}<span>Página y plataforma hechas con <strong>${esc(APP_NAME)}</strong></span></span><a href="#/crear">Crear la de mi liga</a></div>
    ${S.example ? `<p class="foot-note">Liga de ejemplo: equipos, nombres y resultados inventados. <button data-action="reset-demo">Reiniciar ejemplo</button></p>` : ""}
  </footer>`;
}
function layout(ctx, title, body, opts = {}) {
  const route = currentRoute();
  if (ctx === "public" || ctx === "entrada") {
    if (opts.portada) return `${siteHead(true)}${offlineSlot()}<main class="portada">${body}</main>`;
    if (opts.cancha) return `${siteHead(true)}${previewBar()}${offlineSlot()}<main>${body}</main>${siteFoot()}`;
    return `<div class="banda">${siteHead(true)}<div class="banda-txt">
        ${opts.back ? `<a class="back-link" href="#${opts.back}">${icon("back", 20)}Regresar</a>` : ""}
        <h1 class="display">${esc(title)}</h1>${opts.sub ? `<p>${esc(opts.sub)}</p>` : ""}</div></div>
      ${ctx === "public" && !opts.back && TORNEO.some(([h]) => h === route) ? submenu(route) : ""}
      ${previewBar()}${offlineSlot()}<main class="content ${ctx === "entrada" ? "angosto" : ""}">${body}</main>${siteFoot()}`;
  }
  const nav = navFor(ctx);
  const isActive = (h) => route === h || (h !== "/liga" && !["/org", "/delegado", "/jugador"].includes(h) && route.startsWith(h + "/"))
    || (h === "/org/partidos" && /^\/org\/(capturar|guardado|torneo)/.test(route)) || (h === "/org/equipos" && route.startsWith("/org/equipo/")) || (h === "/org/jugadores" && route.startsWith("/org/credencial")) || (h === "/org/mas" && /^\/org\/(sanciones|cobros|ajustes)/.test(route)) || (h === "/delegado" && route === "/delegado/objecion");
  const papel = { org: "Encargado de la liga", delegado: "Encargado de equipo", jugador: "Jugador" }[ctx];
  const links = nav.map(([h, l, i]) => `<a class="nav-item ${isActive(h) ? "active" : ""}" href="#${h}" ${isActive(h) ? 'aria-current="page"' : ""}>${icon(i)}<span>${l}</span></a>`).join("");
  return `<div class="panel">
  <aside class="sidebar"><a class="side-brand" href="#/liga">${leagueLogo("sm")}<span><strong>${esc(S.league.name)}</strong><small>${papel}</small></span></a>
    <nav class="side-nav">${links}</nav><div class="side-foot">${themeControl()}<a class="side-out" href="#/liga">Ver la página de la liga</a></div></aside>
  <div class="main">
    <header class="topbar">
      ${opts.back ? `<a class="back-link" href="#${opts.back}" aria-label="Regresar">${icon("back")}</a>` : `<a class="top-logo" href="#/liga" aria-label="Página de la liga">${ctx === "delegado" && myTeam() ? shieldSVG(myTeam(), "sm") : leagueLogo("sm")}</a>`}
      <div class="topbar-title"><h1 class="display">${esc(title)}</h1><p>${esc(opts.sub || papel)}</p></div>${exampleTag()}
    </header>
    ${previewBar()}${offlineSlot()}
    <main class="content">${body}</main>
    <nav class="bottom-nav" aria-label="Menú">${links}</nav>
  </div></div>`;
}
const hora12 = (t) => { const [h, m] = String(t || "").split(":"); if (!m) return esc(t || "Por definir"); const n = +h; return `${n % 12 || 12}:${m}<small>${n < 12 ? "a. m." : "p. m."}</small>`; };
const jornada = (r) => (/^J\d+$/.test(r) ? "Jornada " + r.slice(1) : r);
function fixtureCard(m, opts = {}) {
  const h = teamById(m.homeId), a = teamById(m.awayId);
  if (!h || !a) return "";
  const played = m.status === "played", cross = isCrossCategory(m, teamsMap());
  const w = !played ? "" : m.homeGoals > m.awayGoals ? "gana-l" : m.homeGoals < m.awayGoals ? "gana-v" : "";
  return `<a class="fixture ${w}" href="#/liga/partido/${m.id}">
    <span class="fixture-team">${shieldSVG(h)}<span>${esc(h.name)}</span></span>
    <span class="fx-mid">${played ? `<span class="score"><b>${m.homeGoals}</b><i></i><b>${m.awayGoals}</b></span><small>Final</small>` : `<span class="fx-hora">${hora12(m.time)}</span><small>${esc(fmtDateShort(m.dateISO))}</small>`}</span>
    <span class="fixture-team">${shieldSVG(a)}<span>${esc(a.name)}</span></span>
    <span class="fixture-meta">${opts.corto ? "" : `${esc(jornada(m.round))} · `}${esc(m.venue)}${played && !opts.corto ? ` · ${esc(fmtDateShort(m.dateISO))}` : ""}${cross ? ` · <em>Categoría ${esc(h.category)} contra ${esc(a.category)}${m.pointsOverride ? `, puntos ${m.pointsOverride.home}–${m.pointsOverride.away}` : ""}</em>` : ""}</span>
    ${opts.note ? `<span class="hint">${esc(opts.note)}</span>` : ""}
  </a>`;
}
const fixtureList = (arr, corto = false) => `<div class="fixtures">${arr.map((m) => fixtureCard(m, { corto })).join("")}</div>`;
/* Primero lo que viene, luego lo que falta capturar y al final lo jugado, de lo más nuevo a lo más viejo. */
function rondasEnOrden(list) {
  const g = [...new Set(list.map((m) => m.round))].map((r) => { const ms = list.filter((m) => m.round === r); return { r, ms, jugada: ms.every((m) => m.status === "played" || m.dateISO < new Date().toISOString().slice(0, 10)), k: cuando(ms[0]) }; });
  return [...g.filter((x) => !x.jugada).sort((a, b) => a.k.localeCompare(b.k)), ...g.filter((x) => x.jugada).sort((a, b) => b.k.localeCompare(a.k))];
}
function emptyState(title, text, actionHtml = "") {
  return `<div class="empty">${marcaMiLiga(44)}<h2 class="display">${esc(title)}</h2><p>${esc(text)}</p>${actionHtml}</div>`;
}
const iniciales = (n) => esc(String(n).split(" ").map((w) => w[0]).slice(0, 2).join(""));

/* ---------- portada: la cancha desde arriba ---------- */
function viewEntrada() {
  const L = S.league;
  const body = `<div class="portada-txt" style="--acento:${esc(L.colors.accent)}">
    <h1>${esc(L.name)}</h1>
    <div class="kick">Torneo ${esc(S.tournament.name)}</div>
    <p>Fútbol ${S.tournament.format}. ${esc(L.days)} en ${esc(L.venue)}.</p>
    <a class="btn btn-luz btn-block" href="#/liga">Entrar a la liga</a>
    <a class="portada-link" href="#/entrar">Soy encargado o jugador</a>
  </div>`;
  return layout("entrada", L.name, body, { portada: true });
}

/* ---------- sitio público ---------- */
function publicHead() { return ""; }
function partidoEstelar(m) {
  const h = teamById(m.homeId), a = teamById(m.awayId);
  const dias = Math.round((new Date(m.dateISO + "T12:00:00") - new Date(new Date().toDateString() + " 12:00")) / 864e5);
  const falta = dias <= 0 ? "Hoy" : dias === 1 ? "Mañana" : `Faltan ${dias} días`;
  return `<a class="estelar" href="#/liga/partido/${m.id}">
    <span class="estelar-top"><span>${esc(jornada(m.round))}</span><span>${falta}</span></span>
    <span class="estelar-vs"><span class="fixture-team">${shieldSVG(h, "xl")}<span>${esc(h.name)}</span></span>
      <span class="fx-mid"><span class="fx-hora">${hora12(m.time)}</span></span>
      <span class="fixture-team">${shieldSVG(a, "xl")}<span>${esc(a.name)}</span></span></span>
    <span class="estelar-pie">${esc(fmtDate(m.dateISO))}<br>${esc(m.venue)}</span></a>`;
}
function filasTabla(rows, cat) {
  return `<div class="table-wrap"><table class="table">
    <thead><tr><th>#</th><th class="left">Equipo</th><th title="Partidos jugados">PJ</th><th title="Diferencia de goles">DIF</th><th title="Puntos">PTS</th></tr></thead>
    <tbody>${rows.map((r) => `
      <tr class="rowlink ${r.pos === 1 ? "lider" : ""}" data-action="tabla-row" data-v="${r.id}" tabindex="0" aria-expanded="${ui.expandedRow === r.id}">
        <td><span class="pos">${r.pos}</span></td>
        <td class="left"><span class="team-cell">${shieldSVG(teamById(r.id), "sm")}<span>${esc(r.name)}${!cat && r.category ? `<small>Categoría ${esc(r.category)}</small>` : ""}</span></span></td>
        <td>${r.pj}</td><td>${r.dg > 0 ? "+" + r.dg : r.dg}</td><td class="pts">${r.pts}</td></tr>
      ${ui.expandedRow === r.id ? `<tr class="row-detail"><td colspan="5"><dl><div><dt>Ganados</dt><dd>${r.g}</dd></div><div><dt>Empatados</dt><dd>${r.e}</dd></div><div><dt>Perdidos</dt><dd>${r.p}</dd></div><div><dt>A favor</dt><dd>${r.gf}</dd></div><div><dt>En contra</dt><dd>${r.gc}</dd></div></dl>${r.crossPlayed ? `<p>${r.crossPlayed === 1 ? "1 partido" : r.crossPlayed + " partidos"} contra la otra categoría.</p>` : ""}</td></tr>` : ""}`).join("")}
    </tbody></table></div>`;
}
function goleador(first) {
  return `<section class="scorer-hero"><div class="scorer-txt"><p>Goleador del torneo</p><h3 class="display">${esc(publicName(first.player))}</h3>
      <span class="scorer-team">${shieldSVG(teamById(first.teamId), "sm")}${esc(first.team)}</span></div>
      <div class="goals-big">${first.goals}<small>goles</small></div></section>`;
}
const filaGol = (s, i) => `<div class="list-row"><span class="pos">${i}</span>${shieldSVG(teamById(s.teamId), "sm")}
  <span class="list-main"><span class="list-title">${esc(publicName(s.player))}</span><span class="list-sub">${esc(s.team)}</span></span><strong class="pts">${s.goals}</strong></div>`;
function puertas() {
  const p = (role, ic, t, d) => `<${S.example ? `button data-action="demo-role" data-role="${role}"` : `a href="#/entrar"`} class="puerta">${icon(ic, 28)}<span><strong>${t}</strong><small>${d}</small></span>${icon("chev", 20)}</${S.example ? "button" : "a"}>`;
  return `<div class="puertas">
    ${p("org", "trophy", "Encargado de la liga", "Resultados, calendario, equipos y cobros")}
    ${p("delegado", "shield", "Encargado de equipo", "Tu plantel, quién va a jugar y tu cuenta")}
    ${p("jugador", "user", "Jugador", "Confirma si vas y enseña tu credencial")}</div>`;
}
/* Resumen del torneo: última y próxima jornada, tabla corta, goleadores y sancionados. */
function filaPartido(m) {
  const h = teamById(m.homeId), a = teamById(m.awayId); if (!h || !a) return "";
  const jugado = m.status === "played", lado = (t, g, otro) => `<span class="pt-eq ${jugado && g < otro ? "pierde" : ""}">${shieldSVG(t, "sm")}<span>${esc(t.name)}</span>${jugado ? `<b>${g}</b>` : ""}</span>`;
  return `<a class="pt" href="#/liga/partido/${m.id}"><span class="pt-lados">${lado(h, m.homeGoals, m.awayGoals)}${lado(a, m.awayGoals, m.homeGoals)}</span>
    <span class="pt-dato">${jugado ? "<strong>Final</strong>" : `<strong>${hora12(m.time)}</strong>`}<small>${esc(fmtDateShort(m.dateISO))}</small><small>${esc(m.venue)}</small></span></a>`;
}
function viewPublicaInicio() {
  const rows = standings(), gol = scorersList(), L = S.league, T = S.tournament;
  const jugadas = lastResults(1), vienen = nextMatches(1), rondas = [...new Set(S.matches.map((m) => m.round))];
  const cual = ui.resumen === "proximos" && vienen.length || !jugadas.length ? "proximos" : "ultimos";
  const ref = (cual === "ultimos" ? jugadas : vienen)[0], juegos = ref ? S.matches.filter((m) => m.round === ref.round && (cual === "ultimos") === (m.status === "played")).sort((x, y) => cuando(x).localeCompare(cuando(y))) : [];
  const castigos = S.sanctions.filter((s) => s.kind === "suspension" && s.status === "active" && playerById(s.playerId));
  const sec = (t, link, txt, inner, cls = "") => `<section class="bloque ${cls}"><div class="bloque-top"><h3>${t}</h3>${link ? `<a href="#${link}">${txt}</a>` : ""}</div>${inner}</section>`;
  const pest = (v, t, hay) => `<button class="${cual === v ? "active" : ""}" data-action="resumen" data-v="${v}" aria-pressed="${cual === v}" ${hay ? "" : "disabled"}>${t}</button>`;
  const body = `<section class="cancha"><h1 class="sr-only">${esc(L.name)}</h1></section>
  <div class="hoja noche" style="--acento:${esc(L.colors.accent)}">
  ${submenu("/liga")}
  <header class="torneo-top"><p>Torneo</p><h2>${esc(T.name)}</h2><span>Fútbol ${T.format}<i></i>${S.teams.length} equipos<i></i>${ref ? `${esc(jornada(ref.round))} de ${rondas.length}` : esc(L.days)}</span></header>
  <div class="resumen">
    ${juegos.length ? sec(esc(jornada(ref.round)), "/liga/calendario", "Todos los resultados", `<div class="pestanas" role="group" aria-label="Partidos">${pest("ultimos", "Últimos", jugadas.length)}${pest("proximos", "Próximos", vienen.length)}</div><div class="caja">${juegos.map(filaPartido).join("")}</div>`, "b-jornada")
      : sec("Partidos", "", "", emptyState("Sin partidos todavía", "Cuando la liga publique la primera jornada, aparece aquí."), "b-jornada")}
    ${rows.length ? sec("Tabla", "/liga/tabla", "Tabla completa", `<div class="caja tb"><div class="tb-f tb-h"><span></span><span>Equipo</span><span>PJ</span><span>DG</span><span>PTS</span></div>${rows.slice(0, 5).map((r) => `<a class="tb-f ${r.pos === 1 ? "primero" : ""}" href="#/liga/tabla"><b>${r.pos}</b><span class="tb-eq">${shieldSVG(teamById(r.id), "sm")}<span>${esc(r.name)}</span></span><span>${r.pj}</span><span>${r.dg > 0 ? "+" + r.dg : r.dg}</span><strong>${r.pts}</strong></a>`).join("")}</div>`, "b-tabla") : ""}
    ${gol.length ? sec("Goleadores", "/liga/goleo", "Lista completa", `<div class="caja">${gol.slice(0, 5).map((g, i) => `<div class="gl ${i ? "" : "primero"}">${shieldSVG(teamById(g.teamId), i ? "sm" : "lg")}<span class="gl-n"><strong>${esc(publicName(g.player))}</strong><small>${esc(g.team)}</small></span><b>${g.goals}</b></div>`).join("")}</div>`, "b-goleo") : ""}
    ${sec("Sancionados", "", "", `<div class="caja">${castigos.length ? castigos.map((s) => `<div class="gl"><i class="roja"></i><span class="gl-n"><strong>${esc(publicName(playerById(s.playerId).name))}</strong><small>${esc(teamById(s.teamId).name)}</small></span><em>Suspendido</em></div>`).join("") : `<p class="vacio">Nadie está suspendido en esta jornada.</p>`}</div>`, "b-sancion")}
  </div>
  <section class="acceso"><div class="hoja-in"><h2>Entra a lo tuyo</h2><p>La página la ve cualquiera sin cuenta. Los encargados y jugadores entran a su propio panel.</p>${puertas()}</div></section>
  <section class="resumen inscribe"><div class="bloque"><div class="bloque-top"><h3>Inscribe a tu equipo</h3></div><p>${esc(L.days)} en ${esc(L.venue)}. Escríbele a la liga y te mandan el enlace para registrar a tus jugadores.</p>${botonInscripcion()}</div></section></div>`;
  return layout("public", L.name, body, { cancha: true });
}
function botonInscripcion() {
  const L = S.league;
  return L.whatsapp ? `<a class="btn btn-wa btn-block" target="_blank" rel="noopener" href="https://wa.me/${esc(L.whatsapp)}?text=${encodeURIComponent("Hola, quiero inscribir un equipo en " + L.name)}">${icon("whatsapp")}Escribir a la liga</a>`
    : shareBtn("Compartir la liga por WhatsApp", `${L.name}: calendario, tabla y goleo`, "/liga", "btn btn-wa btn-block");
}
function muroEquipos() {
  return `<div class="muro">${S.teams.map((t) => `<button data-action="ver-equipo" data-v="${t.id}">${shieldSVG(t, "lg")}<span>${esc(t.name)}</span></button>`).join("")}</div>`;
}
function viewEquipos() {
  const pos = Object.fromEntries(standings().map((r) => [r.id, r]));
  const cats = (S.tournament.categories || []).filter((c) => S.teams.some((t) => t.category === c.id));
  const grupo = (list) => `<div class="equipos">${list.map((t) => { const r = pos[t.id] || {}; return `<button class="equipo" data-action="ver-equipo" data-v="${t.id}">${shieldSVG(t, "xl")}<strong>${esc(t.name)}</strong><small>${r.pj ? `Lugar ${r.pos}, ${r.pts} puntos` : "Sin partidos todavía"}</small></button>`; }).join("")}</div>`;
  const body = !S.teams.length ? emptyState("Todavía no hay equipos", "Cuando la liga registre equipos, aquí se ven sus escudos.")
    : cats.length ? cats.map((c) => `<section class="sec"><div class="section-head"><h2 class="display">${esc(c.name)}</h2></div>${grupo(S.teams.filter((t) => t.category === c.id))}</section>`).join("") : grupo(S.teams);
  return layout("public", "Equipos", body, { sub: `${S.teams.length} equipos en el torneo ${S.tournament.name}` });
}
function viewCalendario() {
  const rounds = [...new Set(S.matches.map((m) => m.round))];
  let list = S.matches.slice().sort((a, b) => cuando(a).localeCompare(cuando(b)));
  if (ui.calTeam) list = list.filter((m) => m.homeId === ui.calTeam || m.awayId === ui.calTeam);
  if (ui.calRound) list = list.filter((m) => m.round === ui.calRound);
  const body = `<div class="filtros">
    <label class="field"><span class="label">Equipo</span>
      <select class="select" data-change="cal-team"><option value="">Todos</option>
      ${S.teams.map((t) => `<option value="${t.id}" ${ui.calTeam === t.id ? "selected" : ""}>${esc(t.name)}</option>`).join("")}</select></label>
    <label class="field"><span class="label">Jornada</span>
      <select class="select" data-change="cal-round"><option value="">Todas</option>
      ${rounds.map((r) => `<option value="${esc(r)}" ${ui.calRound === r ? "selected" : ""}>${esc(jornada(r))}</option>`).join("")}</select></label>
  </div>
  ${list.length ? rondasEnOrden(list).map((g) => `<section class="sec"><div class="section-head"><h2 class="display">${esc(jornada(g.r))}</h2><span>${esc(fmtDateShort(g.ms[0].dateISO))}</span></div>${fixtureList(g.ms, true)}</section>`).join("") : emptyState("Sin partidos con ese filtro", "Prueba con otro equipo u otra jornada.")}
  ${shareBtn("Compartir calendario", `Calendario de ${S.league.name}`, "/liga/calendario", "btn btn-wa btn-block")}`;
  return layout("public", "Resultados", body, { sub: `Torneo ${S.tournament.name}` });
}
function viewTabla() {
  const cats = S.tournament.categories || [];
  const rows = standings(ui.tablaCat || null);
  const body = `${cats.length ? `<div class="segmented" role="group" aria-label="Categoría">
    <button class="seg ${!ui.tablaCat ? "active" : ""}" data-action="tabla-cat" data-v="">General</button>
    ${cats.map((c) => `<button class="seg ${ui.tablaCat === c.id ? "active" : ""}" data-action="tabla-cat" data-v="${c.id}">${esc(c.name)}</button>`).join("")}
  </div>` : ""}
  ${rows.length ? filasTabla(rows, ui.tablaCat) : emptyState("Todavía no hay tabla", "Se arma sola con el primer resultado.")}
  <p class="hint">Toca un equipo para ver sus ganados, empatados, perdidos y goles.${cats.length && S.tournament.crossPoints === "manual" ? " En los partidos entre categorías la liga reparte los puntos." : ""}</p>
  ${shareBtn("Compartir tabla", `Tabla de ${S.league.name}`, "/liga/tabla", "btn btn-wa btn-block")}`;
  return layout("public", "Tabla de posiciones", body, { sub: `Torneo ${S.tournament.name}` });
}
function viewGoleo() {
  const list = scorersList();
  const first = list[0], rest = list.slice(1, 12);
  const body = `${first ? `${goleador(first)}<div class="list">${rest.map((x, i) => filaGol(x, i + 2)).join("")}</div>
    ${shareBtn("Compartir goleo", `Goleo de ${S.league.name}`, "/liga/goleo", "btn btn-wa btn-block")}`
    : emptyState("Todavía no hay goles", "Con el primer resultado sale la lista de goleadores.")}
  ${S.league.privacy.minors ? `<p class="hint">En esta liga juegan menores, por eso no se publican nombres.</p>` : ""}`;
  return layout("public", "Goleadores", body, { sub: `Torneo ${S.tournament.name}` });
}
function viewInfo() {
  const L = S.league;
  const body = `<dl class="ficha"><div><dt>Días</dt><dd>${esc(L.days)}</dd></div><div><dt>Sede</dt><dd>${esc(L.venue)}</dd></div>
    <div><dt>Fútbol</dt><dd>${S.tournament.format} contra ${S.tournament.format}</dd></div><div><dt>Torneo</dt><dd>${esc(S.tournament.name)}</dd></div></dl>
  ${L.info ? `<p class="lead">${esc(L.info)}</p>` : ""}
  <section class="sec"><div class="section-head"><h2 class="display">Inscribe a tu equipo</h2></div>
    <p class="lead">Escríbele a la liga y te mandan el enlace de tu equipo. Para ver resultados no necesitas cuenta.</p>${botonInscripcion()}</section>
  <section class="sec"><div class="section-head"><h2 class="display">Reglamento</h2></div><p class="pre">${esc(L.rules || "La liga todavía no publica su reglamento.")}</p></section>
  <section class="sec"><div class="section-head"><h2 class="display">Cómo se ve la página</h2></div>${themeControl()}</section>`;
  return layout("public", "Reglamento y contacto", body, { sub: L.name });
}
function viewPartido(id) {
  const m = matchById(id);
  if (!m) return layout("public", "Partido", emptyState("Ese partido no existe", "Puede que el enlace esté incompleto.", `<a class="btn btn-primary" href="#/liga/calendario">Ver calendario</a>`));
  const h = teamById(m.homeId), a = teamById(m.awayId);
  const goals = (m.events || []).filter((e) => e.kind === "goal").sort((x, y) => (x.minute || 0) - (y.minute || 0));
  const cards = (m.events || []).filter((e) => e.kind !== "goal").sort((x, y) => (x.minute || 0) - (y.minute || 0));
  const evName = (e) => publicName(e.player || (playerById(e.playerId) || {}).name || "Jugador");
  const body = `
  <section class="match-hero">
    <p class="match-fecha">${esc(jornada(m.round))} · ${esc(fmtDate(m.dateISO))}<br>${esc(m.venue)}</p>
    <div class="fixture-teams big">
      <span class="fixture-team">${shieldSVG(h, "xl")}<span>${esc(h.name)}</span><small class="muted">Categoría ${esc(h.category || "—")}</small></span>
      ${m.status === "played" ? `<span class="fx-mid"><span class="score"><b>${m.homeGoals}</b><i></i><b>${m.awayGoals}</b></span></span>` : `<span class="fx-mid"><span class="fx-hora">${hora12(m.time)}</span></span>`}
      <span class="fixture-team">${shieldSVG(a, "xl")}<span>${esc(a.name)}</span><small class="muted">Categoría ${esc(a.category || "—")}</small></span>
    </div>
    <p class="center">${m.status === "played" ? `<span class="badge gold">Final</span>` : `<span class="badge">Por jugarse</span>`}
    ${isCrossCategory(m, teamsMap()) ? `<span class="badge">Entre categorías</span>` : ""}</p>
    ${m.pointsOverride ? `<p class="hint center">Puntos repartidos por la liga: ${esc(h.short)} ${m.pointsOverride.home} · ${esc(a.short)} ${m.pointsOverride.away}. Motivo: ${esc(m.pointsOverride.reason)}</p>` : ""}
  </section>
  ${goals.length ? `<section class="card"><h3 class="section-title display">Goles</h3>
    ${goals.map((e) => `<div class="list-row">${shieldSVG(teamById(e.teamId), "sm")}<span class="list-main"><span class="list-title">${esc(evName(e))}</span><span class="list-sub">${esc(teamById(e.teamId).name)}</span></span><strong>${e.minute ? e.minute + "'" : ""}</strong></div>`).join("")}</section>` : ""}
  ${cards.length ? `<section class="card"><h3 class="section-title display">Tarjetas</h3>
    ${cards.map((e) => `<div class="list-row"><span class="card-chip ${e.kind}"></span><span class="list-main"><span class="list-title">${esc(evName(e))}</span><span class="list-sub">${e.kind === "red" ? "Roja" : "Amarilla"} · ${esc(teamById(e.teamId).name)}</span></span><strong>${e.minute ? e.minute + "'" : ""}</strong></div>`).join("")}</section>` : ""}
  ${m.status === "played"
    ? shareBtn("Compartir resultado", `${h.name} ${m.homeGoals}–${m.awayGoals} ${a.name} · ${S.league.name}`, "/liga/partido/" + m.id, "btn btn-wa btn-block")
    : shareBtn("Compartir partido", `${h.name} vs ${a.name}, ${fmtDateShort(m.dateISO)} ${m.time} en ${m.venue} · ${S.league.name}`, "/liga/partido/" + m.id, "btn btn-wa btn-block")}`;
  return layout("public", m.status === "played" ? "Resultado" : "Próximo partido", body, { sub: S.league.name, back: "/liga/calendario" });
}

/* ---------- entrar / invitaciones ---------- */
function viewEntrar(params) {
  const via = params.get("via");
  const body = via === "correo" ? `
    <form data-form="login-email" class="card form-card">
      <label class="field"><span class="label">Correo</span><input class="input" name="email" type="email" required autocomplete="email" placeholder="tu@correo.com"></label>
      <label class="field"><span class="label">Contraseña</span><input class="input" name="password" type="password" required autocomplete="current-password"></label>
      <button class="btn btn-primary btn-block" type="submit">Entrar</button>
      <p class="hint">Por ahora es de prueba: cualquier correo entra como encargado de la liga. No escribas una contraseña real.</p>
    </form>` : `${S.example ? `<p class="lead">En la liga de ejemplo entras directo, sin contraseña. Elige cómo la quieres ver.</p>${puertas()}` : ""}
    <div class="login-real">${S.example ? `<p class="separa"><span>Así se entra en una liga real</span></p>` : ""}
    <button class="btn btn-google btn-block" data-action="login-google">${icon("google", 24)}Continuar con Google</button>
    <a class="btn btn-ghost btn-block" href="#/entrar?via=correo">Entrar con correo</a>
    <p class="hint center">Todavía es de prueba y se guarda solo en este celular.</p></div>`;
  return layout("entrada", via === "correo" ? "Entrar con correo" : "Entra a lo tuyo", body, { sub: S.league.name, back: via === "correo" ? "/entrar" : "/liga" });
}
function viewInvitacion(role, teamId) {
  const t = teamById(teamId);
  if (!t) return layout("entrada", "Invitación", emptyState("Ese enlace no es válido", "Pide al encargado de tu equipo que te lo mande de nuevo."));
  const body = `<section class="card center-card">
    ${shieldSVG(t, "xl")}
    <h2 class="display">${esc(t.name)}</h2>
    <p class="muted">Te invitaron como <strong>${role === "delegado" ? "encargado de equipo" : "jugador"}</strong> en ${esc(S.league.name)}. El enlace ya sabe tu papel.</p>
    <button class="btn btn-google btn-block" data-action="invite-google" data-role="${role}" data-team="${t.id}">${icon("google", 24)}Continuar con Google</button>
    <a class="btn btn-ghost btn-block" href="#/entrar?via=correo">Entrar con correo</a>
  </section>`;
  return layout("entrada", "Invitación", body, { back: "/" });
}
function viewEspera() {
  const t = session && teamById(session.teamId);
  const body = `<section class="card center-card">
    ${t ? shieldSVG(t, "xl") : leagueLogo("xl")}
    <h2 class="display">Esperando aprobación</h2>
    <p class="muted">Tu solicitud para <strong>${esc(t ? t.name : S.league.name)}</strong> ya llegó. Cuando la liga la apruebe, entras directo a tu papel.</p>
    <p><span class="badge warn">Estado: en revisión</span></p>
    ${S.example ? `<button class="btn btn-primary btn-block" data-action="demo-role" data-role="${session && session.role === "delegado" ? "delegado" : "jugador"}">En el ejemplo: entrar ya aprobado</button>` : ""}
    <a class="btn btn-ghost btn-block" href="#/liga">Ver la página pública mientras tanto</a>
  </section>`;
  return layout("entrada", "Tu solicitud", body, { back: "/" });
}

/* ---------- crear liga en 4 pasos ---------- */
function viewCrear() {
  if (!wizard) wizard = { step: 1, name: "", primary: "#14532d", accent: "#c9a227", logoData: "", days: "Domingos", format: 7 };
  const w = wizard;
  const steps = ["Nombre", "Logo y colores", "Días y fútbol", "Listo"];
  let inner = "";
  if (w.step === 1) inner = `<form data-form="wizard-1">
    <label class="field"><span class="label">Nombre de tu liga</span>
    <input class="input" name="name" required maxlength="48" value="${esc(w.name)}" placeholder="Ej. Liga del Barrio"></label>
    <button class="btn btn-primary btn-block" type="submit">Seguir</button></form>`;
  if (w.step === 2) inner = `<form data-form="wizard-2">
    <label class="field"><span class="label">Logo (opcional)</span>
    <input class="input" name="logo" type="file" accept="image/*" data-change="logo-file"></label>
    <p class="hint">Del logo salen los colores de toda tu liga. También puedes elegirlos a mano:</p>
    <div class="row">
      <label class="field grow"><span class="label">Color principal</span><input class="input color-input" name="primary" type="color" value="${esc(w.primary)}"></label>
      <label class="field grow"><span class="label">Color de acento</span><input class="input color-input" name="accent" type="color" value="${esc(w.accent)}"></label>
    </div>
    <div class="wizard-preview" style="--league:${esc(w.primary)};--league-ink:${contrastInk(w.primary)};--gold:${esc(w.accent)}">
      <strong class="display">${esc(w.name || "Tu liga")}</strong>
      <span class="btn btn-primary btn-sm">Botón principal</span><span class="badge gold">Acento</span>
    </div>
    <button class="btn btn-primary btn-block" type="submit">Seguir</button></form>`;
  if (w.step === 3) inner = `<form data-form="wizard-3">
    <label class="field"><span class="label">Días de juego</span>
      <select class="select" name="days">${["Domingos", "Sábados", "Sábados y domingos", "Entre semana"].map((d) => `<option ${w.days === d ? "selected" : ""}>${d}</option>`).join("")}</select></label>
    <span class="label">Tipo de fútbol</span>
    <div class="segmented wrap-seg">${[5, 6, 7, 8, 9, 11].map((f) => `<button type="button" class="seg ${w.format === f ? "active" : ""}" data-action="wizard-format" data-v="${f}">Fútbol ${f}</button>`).join("")}</div>
    <button class="btn btn-primary btn-block mt" type="submit">Crear mi liga</button>
    <p class="hint center">Modo de prueba: se guarda solo en este celular.</p></form>`;
  if (w.step === 4) inner = `<div class="center-card">
    ${leagueLogo("xl")}<h3 class="display">${esc(S.league.name)} está lista</h3>
    <p class="muted">Este es el enlace de su página pública. Compártelo por WhatsApp y tus equipos ven tabla, calendario y goleo sin crear cuenta.</p>
    <p class="link-box">${esc(screenUrl("/liga"))}</p>
    ${shareBtn("Compartir enlace por WhatsApp", `Página de ${S.league.name} en ${APP_NAME}`, "/liga", "btn btn-wa btn-block")}
    <a class="btn btn-primary btn-block" href="#/org">Ir a mi panel</a></div>`;
  const body = `<section class="card">
    <div class="stepper">${steps.map((s, i) => `<span class="step-dot ${w.step === i + 1 ? "active" : w.step > i + 1 ? "done" : ""}">${i + 1}<small>${s}</small></span>`).join("")}</div>
    <h2 class="display section-title">${steps[w.step - 1]}</h2>${inner}
    ${w.step > 1 && w.step < 4 ? `<button class="btn btn-ghost btn-block" data-action="wizard-back">Atrás</button>` : ""}
  </section>`;
  return layout("entrada", "Crear mi liga", body, { back: "/" });
}
function finishWizard() {
  const w = wizard;
  S = {
    version: 1, example: false,
    league: { name: w.name, slug: w.name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "mi-liga",
      logoText: w.name.split(" ").map((x) => x[0]).slice(0, 2).join("").toUpperCase(),
      logoData: w.logoData || "", colors: { primary: w.primary, accent: w.accent },
      days: w.days, venue: "Por definir", whatsapp: "", rules: "", info: "",
      privacy: { scorers: "initials", minors: false, showVenue: true } },
    tournament: { name: "Apertura", format: w.format, ptsWin: 3, ptsDraw: 1, ptsLoss: 0,
      tiebreakers: ["dg", "gf", "wins", "gc_low", "fairplay", "alpha"], crossPoints: "manual",
      categories: [{ id: "A", name: "Categoría A" }] },
    teams: [], players: [], matches: [], sanctions: [], objections: [], payments: [],
    admins: [{ id: "admin-1", name: "Tú (encargado de la liga)", role: "super", perms: ["equipos", "torneos", "calendario", "resultados", "sanciones", "finanzas", "registro", "ajustes"] }],
    audit: [],
  };
  save(); setSession({ role: "org", name: "Encargado de la liga" }); wizard = { ...w, step: 4 };
}

/* ---------- organizador ---------- */
function orgGuard() { return session && session.role === "org"; }
function viewOrgInicio() {
  const cap = pendingCapture();
  const pendingPlayers = S.players.filter((p) => p.status === "pending");
  const openObj = S.objections.filter((o) => o.status === "open");
  const debt = S.teams.filter((t) => t.balance > 0);
  const susp = S.sanctions.filter((s) => s.status === "active");
  const next = nextMatches(4);
  const row = (href, ic, title, sub, badge) => `<a class="list-row pending-row" href="#${href}"><span class="pending-ic">${icon(ic)}</span>
    <span class="list-main"><span class="list-title">${esc(title)}</span><span class="list-sub">${esc(sub)}</span></span>
    ${badge ? `<span class="badge gold">${esc(badge)}</span>` : ""}${icon("chev", 18)}</a>`;
  const body = `
  <section class="league-head">${leagueLogo("lg")}<div>
    <h2 class="display league-name">${esc(S.league.name)}</h2>
    <p class="muted">Torneo ${esc(S.tournament.name)}</p></div></section>
  <h3 class="section-title display">Te falta hoy</h3>
  <div class="card card-flat list">
    ${cap.length ? row("/org/partidos", "clipboard", `Capturar ${cap.length} ${cap.length===1?"resultado":"resultados"}`, `La ${jornada(cap[0].round).toLowerCase()} ya se jugó`, String(cap.length)) : ""}
    ${pendingPlayers.length ? row("/org/jugadores", "users", `Aprobar ${pendingPlayers.length} ${pendingPlayers.length===1?"jugador":"jugadores"}`, "Esperan tu revisión", String(pendingPlayers.length)) : ""}
    ${openObj.length ? row("/org/sanciones", "alert", `Resolver ${openObj.length} ${openObj.length===1?"objeción":"objeciones"}`, openObj.map((o) => (teamById(o.teamId) || {}).name).join(", "), String(openObj.length)) : ""}
    ${debt.length ? row("/org/cobros", "money", `${debt.length} ${debt.length===1?"equipo":"equipos"} con saldo`, "Mándales recordatorio", pesos(debt.reduce((s, t) => s + t.balance, 0))) : ""}
    ${!cap.length && !pendingPlayers.length && !openObj.length && !debt.length ? `<div class="list-row">${icon("check")}<span class="list-main"><span class="list-title">Nada pendiente</span><span class="list-sub">Todo al día. A jugar.</span></span></div>` : ""}
  </div>
  <div class="kpi-grid">
    <a class="kpi card" href="#/org/equipos"><span class="kpi-num display">${S.teams.length}</span><span class="kpi-label">Equipos inscritos</span></a>
    <a class="kpi card" href="#/org/jugadores"><span class="kpi-num display">${S.players.filter((p) => p.status === "approved").length}</span><span class="kpi-label">Jugadores registrados</span></a>
    <a class="kpi card" href="#/org/cobros"><span class="kpi-num display">${debt.length}</span><span class="kpi-label">Pagos pendientes</span></a>
    <a class="kpi card" href="#/org/sanciones"><span class="kpi-num display">${susp.length}</span><span class="kpi-label">Suspensiones vigentes</span></a>
  </div>
  <div class="section-head mt"><h3 class="section-title display">Próxima jornada</h3>
  ${shareBtn("Compartir", `Próxima jornada de ${S.league.name}`, "/liga", "btn btn-wa btn-sm")}</div>
  ${next.length ? next.map((m) => fixtureCard(m)).join("") : emptyState("Sin partidos próximos", "Genera el calendario desde Partidos → Torneo.", `<a class="btn btn-primary" href="#/org/torneo">Ir al torneo</a>`)}`;
  return layout("org", "Panel de la liga", body, { sub: S.league.name });
}
function viewOrgPartidos() {
  const cap = pendingCapture();
  const body = `
  <div class="dos-botones">
    <a class="btn btn-primary grow" href="#/org/torneo">${icon("trophy")}Torneo</a>
    ${shareBtn("Compartir", `Jornada de ${S.league.name}`, "/liga/calendario", "btn btn-wa grow")}
  </div>
  ${cap.length ? `<h3 class="section-title display mt">Por capturar</h3>
    ${cap.map((m) => `<div class="card con-accion">${fixtureCard(m)}
      <a class="btn btn-primary btn-block" href="#/org/capturar/${m.id}">Capturar resultado</a></div>`).join("")}` : ""}
  ${rondasEnOrden(S.matches).map((g) => ({ ...g, ms: g.ms.filter((m) => !cap.includes(m)) })).filter((g) => g.ms.length).map((g) => `<div class="section-head mt"><h3 class="section-title display">${esc(jornada(g.r))}</h3><span>${esc(fmtDateShort(g.ms[0].dateISO))}</span></div>
    ${g.ms.map((m) => `<div class="card con-accion">${fixtureCard(m, { corto: true })}
      <a class="btn btn-ghost btn-block btn-sm" href="#/org/capturar/${m.id}">${m.status === "played" ? "Corregir resultado" : "Capturar resultado"}</a></div>`).join("")}`).join("")}
  ${!S.matches.length ? emptyState("Todavía no hay calendario", "Agrega equipos y genera el calendario en Torneo.", `<a class="btn btn-primary" href="#/org/torneo">Ir al torneo</a>`) : ""}`;
  return layout("org", "Partidos", body, { sub: S.league.name });
}
function startDraft(m) {
  draft = { matchId: m.id, home: m.homeGoals || 0, away: m.awayGoals || 0,
    events: JSON.parse(JSON.stringify(m.events || [])),
    overrideOn: !!m.pointsOverride, ovHome: m.pointsOverride ? m.pointsOverride.home : 0,
    ovAway: m.pointsOverride ? m.pointsOverride.away : 0, ovReason: m.pointsOverride ? m.pointsOverride.reason : "",
    correctionReason: "" };
}
function viewCapturar(id) {
  const m = matchById(id);
  if (!m) return layout("org", "Capturar", emptyState("Ese partido no existe", "Regresa a Partidos y elige uno."), { back: "/org/partidos" });
  if (!draft || draft.matchId !== id) startDraft(m);
  const h = teamById(m.homeId), a = teamById(m.awayId);
  const cross = isCrossCategory(m, teamsMap());
  const goalsOf = (tid) => draft.events.filter((e) => e.kind === "goal" && e.teamId === tid).length;
  const squad = (t) => S.players.filter((p) => p.teamId === t.id && p.status === "approved");
  const scorerRow = (t) => `<div class="card card-flat"><h4 class="section-title">${esc(t.name)} · goleadores</h4>
    <p class="hint">Toca + Gol en quien anotó. Van ${goalsOf(t.id)} de ${t.id === h.id ? draft.home : draft.away}.</p>
    <div class="chip-grid">${squad(t).map((p) => {
      const n = draft.events.filter((e) => e.kind === "goal" && e.playerId === p.id).length;
      return `<span class="chip gol ${n ? "active" : ""}"><b>${p.number}</b><span>${esc(p.name)}</span>${n ? `<em>${n}</em>` : ""}
        <button class="chip-btn" data-action="draft-goal" data-team="${t.id}" data-player="${p.id}" aria-label="Gol de ${esc(p.name)}">+ Gol</button></span>`;
    }).join("")}</div></div>`;
  const body = `
  <p class="muted center">${esc(jornada(m.round))} · ${esc(fmtDate(m.dateISO))}<br>${esc(m.venue)}${cross ? ` · Categoría ${esc(h.category)} contra ${esc(a.category)}` : ""}</p>
  <section class="card capture-card">
    ${[["home", h], ["away", a]].map(([side, t]) => `
    <div class="capture-team">${shieldSVG(t, "lg")}
      <div class="list-main"><strong>${esc(t.name)}</strong><span class="list-sub">Categoría ${esc(t.category || "—")}</span></div>
      <div class="qty"><button class="qty-btn" data-action="draft-score" data-side="${side}" data-d="-1" aria-label="Quitar gol a ${esc(t.name)}">${icon("minus")}</button>
      <span class="score-num display">${draft[side]}</span>
      <button class="qty-btn" data-action="draft-score" data-side="${side}" data-d="1" aria-label="Gol de ${esc(t.name)}">${icon("plus")}</button></div>
    </div>`).join("")}
  </section>
  ${scorerRow(h)}${scorerRow(a)}
  <section class="card"><h4 class="section-title">Tarjetas</h4>
    <form data-form="draft-card" class="row wrap-gap">
      <label class="field grow"><span class="label">Jugador</span><select class="select" name="playerId">
        ${[h, a].map((t) => `<optgroup label="${esc(t.name)}">${squad(t).map((p) => `<option value="${p.id}">#${p.number} ${esc(p.name)}</option>`).join("")}</optgroup>`).join("")}
      </select></label>
      <label class="field"><span class="label">Tarjeta</span><select class="select" name="kind">
        <option value="yellow">Amarilla</option><option value="red">Roja</option></select></label>
      <label class="field"><span class="label">Minuto</span><input class="input" name="minute" type="number" min="1" max="120" value="30"></label>
      <button class="btn btn-ghost" type="submit">Agregar tarjeta</button>
    </form>
    ${draft.events.filter((e) => e.kind !== "goal").map((e, i) => `<div class="list-row"><span class="card-chip ${e.kind}"></span>
      <span class="list-main"><span class="list-title">${esc((playerById(e.playerId) || {}).name || e.player || "")}</span>
      <span class="list-sub">${e.kind === "red" ? "Roja" : "Amarilla"} · ${e.minute || ""}'</span></span>
      <button class="btn btn-ghost btn-sm" data-action="draft-remove-event" data-i="${draft.events.indexOf(e)}">Quitar</button></div>`).join("")}
    ${draft.events.some((e) => e.kind === "goal") ? `<button class="btn btn-ghost btn-block" data-action="draft-undo-goal">Deshacer último gol</button>` : ""}
  </section>
  ${cross ? `<section class="card"><label class="switch-row"><span><strong>Repartir los puntos a mano</strong>
      <small class="muted">Partido entre categorías: tú decides cuántos puntos se lleva cada equipo.</small></span>
      <input type="checkbox" data-change="draft-override" ${draft.overrideOn ? "checked" : ""}></label>
    ${draft.overrideOn ? `<div class="row">
      <label class="field grow"><span class="label">Puntos ${esc(h.short)}</span><input class="input" type="number" min="0" max="99" value="${draft.ovHome}" data-input="ov-home"></label>
      <label class="field grow"><span class="label">Puntos ${esc(a.short)}</span><input class="input" type="number" min="0" max="99" value="${draft.ovAway}" data-input="ov-away"></label></div>
      <label class="field"><span class="label">Motivo del reparto (obligatorio)</span>
      <input class="input" value="${esc(draft.ovReason)}" data-input="ov-reason" placeholder="Ej. Acuerdo entre equipos"></label>` : ""}
  </section>` : ""}
  ${m.status === "played" ? `<section class="card"><p class="hint">Este partido ya se jugó: no se borra, se corrige y queda registrado el cambio.</p>
    <label class="field"><span class="label">Motivo de la corrección (obligatorio)</span>
    <input class="input" value="${esc(draft.correctionReason)}" data-input="correction-reason" placeholder="Ej. El acta decía 2–1"></label></section>` : ""}
  <p class="error-text" id="draft-error"></p>
  <button class="btn btn-primary btn-block btn-big" data-action="draft-save">Guardar resultado</button>`;
  return layout("org", "Capturar resultado", body, { sub: S.league.name, back: "/org/partidos" });
}
function viewGuardado(id) {
  const m = matchById(id), h = teamById(m.homeId), a = teamById(m.awayId);
  const rows = standings();
  const body = `<section class="card center-card">${icon("check", 40)}
    <h2 class="display">${esc(h.name)} <span class="nb">${m.homeGoals}–${m.awayGoals}</span> ${esc(a.name)}</h2>
    <p class="muted">Resultado guardado. Así quedó la tabla general:</p></section>
    <div class="card card-flat list">${rows.map((r) => `<div class="list-row"><span class="pos ${r.pos === 1 ? "pos-first" : ""}">${r.pos}</span>
      ${shieldSVG(teamById(r.id), "sm")}<span class="list-main"><span class="list-title">${esc(r.name)}</span></span><strong class="pts">${r.pts} pts</strong></div>`).join("")}</div>
    ${shareBtn("Compartir por WhatsApp", `${h.name} ${m.homeGoals}–${m.awayGoals} ${a.name} · ${S.league.name}`, "/liga/partido/" + m.id, "btn btn-wa btn-block")}
    <a class="btn btn-ghost btn-block" href="#/org/partidos">Seguir capturando</a>`;
  return layout("org", "Resultado guardado", body, { sub: S.league.name, back: "/org/partidos" });
}
function viewTorneo() {
  const T = S.tournament;
  const body = `
  <form data-form="torneo" class="card">
    <h3 class="section-title display">Torneo ${esc(T.name)}</h3>
    <div class="row wrap-gap">
      <label class="field grow"><span class="label">Nombre</span><input class="input" name="name" value="${esc(T.name)}"></label>
      <label class="field grow"><span class="label">Fútbol</span><select class="select" name="format">
        ${[5, 6, 7, 8, 9, 11].map((f) => `<option ${T.format === f ? "selected" : ""}>${f}</option>`).join("")}</select></label>
    </div>
    <div class="row wrap-gap">
      <label class="field grow"><span class="label">Puntos por ganar</span><input class="input" name="ptsWin" type="number" min="0" max="99" value="${T.ptsWin}"></label>
      <label class="field grow"><span class="label">Por empatar</span><input class="input" name="ptsDraw" type="number" min="0" max="99" value="${T.ptsDraw}"></label>
      <label class="field grow"><span class="label">Por perder</span><input class="input" name="ptsLoss" type="number" min="0" max="99" value="${T.ptsLoss}"></label>
    </div>
    <p class="hint">Desempates en este orden: diferencia de goles, goles a favor, ganados, menos goles en contra, juego limpio, alfabético.</p>
    <span class="label">Partidos entre categorías</span>
    <div class="segmented">${[["both", "Cuentan normal"], ["none", "No dan puntos"], ["manual", "Reparto manual"]].map(([v, l]) =>
      `<button type="button" class="seg ${T.crossPoints === v ? "active" : ""}" data-action="cross-points" data-v="${v}">${l}</button>`).join("")}</div>
    <p class="hint">Puedes mezclar categorías (A con B y C) y revolver partidos: la tabla sale por categoría y general.</p>
    <button class="btn btn-primary btn-block" type="submit">Guardar torneo</button>
  </form>
  <section class="card"><h3 class="section-title display">Categorías</h3>
    ${(T.categories || []).map((c) => `<div class="list-row"><span class="badge gold">${esc(c.id)}</span>
      <span class="list-main"><span class="list-title">${esc(c.name)}</span>
      <span class="list-sub">${S.teams.filter((t) => t.category === c.id).length} equipos</span></span></div>`).join("")}
    <form data-form="categoria" class="row"><label class="field grow"><span class="label">Nueva categoría</span>
      <input class="input" name="name" required placeholder="Ej. Categoría C"></label>
      <button class="btn btn-ghost" type="submit">Agregar</button></form>
  </section>
  <section class="card"><h3 class="section-title display">Calendario</h3>
    <p class="muted">Todos contra todos con los equipos inscritos (${S.teams.length}). Generar de nuevo reemplaza solo los partidos no jugados.</p>
    <button class="btn btn-primary btn-block" data-action="gen-calendar">Generar calendario</button>
    <form data-form="jornada-hora" class="mt">
      <div class="row wrap-gap">
        <label class="field grow"><span class="label">Jornada</span><select class="select" name="round">
          ${[...new Set(S.matches.map((m) => m.round))].map((r) => `<option>${r}</option>`).join("") || "<option>—</option>"}</select></label>
        <label class="field grow"><span class="label">Fecha</span><input class="input" name="dateISO" type="date" required></label>
        <label class="field grow"><span class="label">Hora para todos</span><input class="input" name="time" type="time" value="09:00"></label>
        <label class="field grow"><span class="label">Cancha para todos</span><input class="input" name="venue" value="${esc(S.league.venue)}"></label>
      </div>
      <button class="btn btn-ghost btn-block" type="submit">Poner hora y cancha a toda la jornada</button>
    </form>
  </section>`;
  return layout("org", "Torneo", body, { sub: S.league.name, back: "/org/partidos" });
}
function viewOrgEquipos() {
  const body = `
  ${S.teams.length ? `<div class="card card-flat list">${S.teams.map((t) => `
    <a class="list-row pending-row" href="#/org/equipo/${t.id}">${shieldSVG(t)}
      <span class="list-main"><span class="list-title">${esc(t.name)}</span>
      <span class="list-sub">${esc(t.delegate || "Sin encargado")}<br>${S.players.filter((p) => p.teamId === t.id && p.status === "approved").length} jugadores · Cat. ${esc(t.category || "—")}</span></span>
      ${t.balance > 0 ? `<span class="badge warn">Debe ${pesos(t.balance)}</span>` : `<span class="badge ok">Pagado</span>`}${icon("chev", 18)}</a>`).join("")}</div>`
    : emptyState("Todavía no hay equipos", "Agrega el primero y mándale su enlace por WhatsApp.")}
  <section class="card"><h3 class="section-title display">Agregar equipo</h3>
    <form data-form="equipo">
      <label class="field"><span class="label">Nombre</span><input class="input" name="name" required maxlength="40" placeholder="Ej. Deportivo del Barrio"></label>
      <div class="row wrap-gap">
        <label class="field grow"><span class="label">Categoría</span><select class="select" name="category">
          ${(S.tournament.categories || []).map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join("")}</select></label>
        <label class="field grow"><span class="label">Encargado</span><input class="input" name="delegate" placeholder="Nombre"></label>
        <label class="field grow"><span class="label">Color</span><input class="input color-input" name="color" type="color" value="#14532d"></label>
      </div>
      <button class="btn btn-primary btn-block" type="submit">Agregar equipo</button>
    </form></section>`;
  return layout("org", "Equipos", body, { sub: S.league.name });
}
function viewOrgEquipo(id) {
  const t = teamById(id);
  if (!t) return layout("org", "Equipo", emptyState("Ese equipo no existe", "Regresa a Equipos."), { back: "/org/equipos" });
  const players = S.players.filter((p) => p.teamId === id);
  const body = `<section class="league-head">${shieldSVG(t, "xl")}<div>
    <h2 class="display league-name">${esc(t.name)}</h2>
    <p class="muted">Categoría ${esc(t.category || "—")} · Encargado: ${esc(t.delegate || "sin asignar")}<br>${t.balance > 0 ? "Debe " + pesos(t.balance) : "Sin adeudo"}</p></div></section>
  <div class="row wrap-gap">
    ${shareBtn("Invitar al encargado", `Hola, eres el encargado de ${t.name} en ${S.league.name}. Entra aquí:`, "/invitacion/delegado/" + t.id, "btn btn-wa grow")}
    ${shareBtn("Registrar jugadores", `Regístrate en ${t.name} (${S.league.name}):`, "/registro/" + t.id, "btn btn-ghost grow")}
  </div>
  <h3 class="section-title display mt">Jugadores</h3>
  <div class="card card-flat list">${players.length ? players.map((p) => `
    <div class="list-row"><span class="avatar">${p.number}</span>
      <span class="list-main"><span class="list-title">${esc(p.name)}</span><span class="list-sub">${esc(p.position)}</span></span>
      ${p.status === "pending" ? `<span class="badge warn">Por aprobar</span>` : `<span class="badge ok">Aprobado</span>`}</div>`).join("")
    : `<p class="muted">Sin jugadores todavía. Manda el enlace de registro.</p>`}</div>`;
  return layout("org", t.name, body, { sub: S.league.name, back: "/org/equipos" });
}
function viewOrgJugadores() {
  const pending = S.players.filter((p) => p.status === "pending");
  const q = ui.jugadorQ.toLowerCase();
  const list = S.players.filter((p) => p.status === "approved" && (!q || p.name.toLowerCase().includes(q) || (teamById(p.teamId) || {}).name.toLowerCase().includes(q)));
  const body = `
  ${pending.length ? `<h3 class="section-title display">Por aprobar (${pending.length})</h3>
    ${pending.map((p) => `<div class="card"><div class="list-row">${shieldSVG(teamById(p.teamId), "sm")}
      <span class="list-main"><span class="list-title">${esc(p.name)}</span>
      <span class="list-sub">${esc(teamById(p.teamId).name)} · ${esc(p.position)} · #${p.number}</span></span></div>
      <div class="row"><button class="btn btn-primary grow" data-action="player-approve" data-v="${p.id}">Aprobar</button>
      <button class="btn btn-ghost grow" data-action="player-reject" data-v="${p.id}">Rechazar</button></div></div>`).join("")}` : ""}
  <label class="field"><span class="label">Buscar jugador o equipo</span>
    <input class="input" type="search" value="${esc(ui.jugadorQ)}" data-input="jugador-q" placeholder="Escribe un nombre"></label>
  <div class="card card-flat list">${list.slice(0, ui.jugadorLimit).map((p) => { const st = playerStats(p.id); return `
    <div class="list-row"><span class="avatar">${p.number}</span>
      <span class="list-main"><span class="list-title">${esc(p.name)}</span>
      <span class="list-sub">${esc(teamById(p.teamId).name)} · ${st.goals === 1 ? "1 gol" : st.goals + " goles"}</span></span>
      <a class="btn btn-ghost btn-sm" href="#/org/credencial/${p.id}">Credencial</a></div>`; }).join("") || `<p class="muted">Nadie con ese nombre.</p>`}</div>
  ${list.length > ui.jugadorLimit ? `<button class="btn btn-ghost btn-block" data-action="jugadores-mas">Ver más jugadores (${list.length - ui.jugadorLimit} restantes)</button>` : ""}`;
  return layout("org", "Jugadores", body, { sub: S.league.name });
}
function credencialHtml(p) {
  const t = teamById(p.teamId);
  return `<section class="credencial card print-area">
    <div class="cred-head">${leagueLogo("sm")}<div><strong class="display">${esc(S.league.name)}</strong>
    <small>${S.example ? "Liga de ejemplo · " : ""}Torneo ${esc(S.tournament.name)}</small></div>${shieldSVG(t, "sm")}</div>
    <div class="cred-body"><span class="avatar lg">${esc(p.name.split(" ").map((w) => w[0]).slice(0, 2).join(""))}</span>
      <div><h3 class="display">${esc(p.name)}</h3><p>${esc(t.name)} · #${p.number} · ${esc(p.position)}</p>
      <p class="muted small">Vigencia: torneo ${esc(S.tournament.name)}</p></div></div>
  </section>`;
}
function viewOrgCredencial(id) {
  const p = playerById(id);
  if (!p) return layout("org", "Credencial", emptyState("Ese jugador no existe", "Regresa a Jugadores."), { back: "/org/jugadores" });
  return layout("org", "Credencial", `${credencialHtml(p)}
    <button class="btn btn-primary btn-block" data-action="print">Imprimir credencial</button>`,
    { sub: S.league.name, back: "/org/jugadores" });
}
function viewSanciones() {
  const body = `
  <h3 class="section-title display">Objeciones</h3>
  ${S.objections.length ? S.objections.map((o) => { const m = matchById(o.matchId); return `
    <section class="card"><div class="list-row">${shieldSVG(teamById(o.teamId), "sm")}
      <span class="list-main"><span class="list-title">${esc(teamById(o.teamId).name)}</span>
      <span class="list-sub">${m ? `${esc(jornada(m.round))} · ${esc(teamById(m.homeId).name)} vs ${esc(teamById(m.awayId).name)}` : ""}</span></span>
      <span class="badge ${o.status === "open" ? "warn" : "ok"}">${o.status === "open" ? "Abierta" : "Resuelta"}</span></div>
      <p>${esc(o.reason)}</p>
      ${o.response ? `<p class="muted">Respuesta: ${esc(o.response)}</p>` : ""}
      ${(o.history || []).map((h) => `<p class="hint">${esc(h)}</p>`).join("")}
      ${o.status === "open" ? `<form data-form="objecion-resolver" data-id="${o.id}">
        <label class="field"><span class="label">Resolución (obligatoria)</span>
        <textarea class="textarea" name="response" required placeholder="Qué se decidió y por qué"></textarea></label>
        <button class="btn btn-primary btn-block" type="submit">Resolver objeción</button></form>` : ""}
    </section>`; }).join("") : emptyState("Sin objeciones", "Cuando un equipo presente una, aparecerá aquí.")}
  <h3 class="section-title display mt">Sanciones</h3>
  ${S.sanctions.length ? `<div class="card card-flat list">${S.sanctions.map((s) => { const p = playerById(s.playerId); return `
    <div class="list-row"><span class="card-chip red"></span>
      <span class="list-main"><span class="list-title">${esc(p ? p.name : "")} · ${esc(teamById(s.teamId).name)}</span>
      <span class="list-sub">${s.kind === "suspension" ? "" : "Amonestación. "}${esc(s.reason)}${s.until ? "<br>Hasta el " + esc(fmtDateShort(s.until)) : ""}</span></span>
      <span class="badge ${s.status === "active" ? "danger" : "ok"}">${s.status === "active" ? "Vigente" : "Cumplida"}</span>
      ${s.status === "active" ? `<button class="btn btn-ghost btn-sm" data-action="sancion-cumplida" data-v="${s.id}">Marcar cumplida</button>` : ""}</div>`; }).join("")}</div>`
    : emptyState("Sin sanciones", "Registra la primera abajo si hace falta.")}
  <section class="card"><h3 class="section-title display">Registrar sanción</h3>
    <form data-form="sancion">
      <label class="field"><span class="label">Jugador</span><select class="select" name="playerId">
        ${S.teams.map((t) => `<optgroup label="${esc(t.name)}">${S.players.filter((p) => p.teamId === t.id && p.status === "approved").map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join("")}</optgroup>`).join("")}
      </select></label>
      <div class="row wrap-gap">
        <label class="field grow"><span class="label">Tipo</span><select class="select" name="kind">
          <option value="suspension">Suspensión</option><option value="amonestacion">Amonestación</option>
          <option value="multa">Multa</option><option value="descuento">Descuento de puntos</option></select></label>
        <label class="field grow"><span class="label">Hasta</span><input class="input" name="until" type="date"></label>
      </div>
      <label class="field"><span class="label">Motivo (obligatorio, nunca público)</span>
      <textarea class="textarea" name="reason" required></textarea></label>
      <button class="btn btn-primary btn-block" type="submit">Registrar sanción</button>
    </form></section>
  <p class="hint">Los motivos de sanción nunca se publican en la página de la liga.</p>`;
  return layout("org", "Sanciones y objeciones", body, { sub: S.league.name, back: "/org/mas" });
}
function viewCobros() {
  const body = `
  <p class="muted">La app lleva el registro de cobros; no cobra por ti.</p>
  <div class="card card-flat list">${S.teams.map((t) => `
    <div class="list-row">${shieldSVG(t, "sm")}
      <span class="list-main"><span class="list-title">${esc(t.name)}</span>
      <span class="list-sub">${pesos((t.fee || 0) - t.balance)} de ${pesos(t.fee || 0)}</span></span>
      ${t.balance > 0 ? `<span class="badge warn">Debe ${pesos(t.balance)}</span>` : `<span class="badge ok">Al corriente</span>`}
    </div>
    ${t.balance > 0 ? `<div class="row pad-row">
      ${shareBtn("Recordatorio por WhatsApp", `Hola ${t.delegate || ""}, ${t.name} tiene un saldo de ${money(t.balance)} en ${S.league.name}.`, "/liga/info", "btn btn-wa btn-sm grow")}
    </div>` : ""}`).join("")}</div>
  <section class="card"><h3 class="section-title display">Registrar pago</h3>
    <form data-form="pago">
      <label class="field"><span class="label">Equipo</span><select class="select" name="teamId">
        ${S.teams.map((t) => `<option value="${t.id}">${esc(t.name)} (debe ${money(t.balance)})</option>`).join("")}</select></label>
      <div class="row wrap-gap">
        <label class="field grow"><span class="label">Cantidad</span><input class="input" name="amount" type="number" min="1" required></label>
        <label class="field grow"><span class="label">Concepto</span><input class="input" name="concept" value="Cuota del torneo"></label>
      </div>
      <button class="btn btn-primary btn-block" type="submit">Registrar pago</button>
    </form></section>
  <h3 class="section-title display mt">Pagos recientes</h3>
  <div class="card card-flat list">${S.payments.slice(-8).reverse().map((p) => `
    <div class="list-row"><span class="list-main"><span class="list-title">${esc(teamById(p.teamId).name)} · ${money(p.amount)}</span>
    <span class="list-sub">${esc(p.concept || "")} · ${esc(fmtDateShort(p.dateISO))}</span></span></div>`).join("") || `<p class="muted">Sin pagos registrados.</p>`}</div>`;
  return layout("org", "Cobros", body, { sub: S.league.name, back: "/org/mas" });
}
function viewAjustes() {
  const L = S.league;
  const body = `
  <section class="card"><h3 class="section-title display">Marca de la liga</h3>
    <form data-form="marca">
      <label class="field"><span class="label">Nombre</span><input class="input" name="name" value="${esc(L.name)}" required></label>
      <label class="field"><span class="label">Logo (del logo salen los colores)</span>
      <input class="input" type="file" accept="image/*" data-change="logo-file-ajustes"></label>
      <label class="field"><span class="label">Foto de la cancha (fondo de la página)</span>
      <input class="input" type="file" accept="image/*" data-change="foto-pasto"></label>
      <div class="row wrap-gap">
        <label class="field grow"><span class="label">Color principal</span><input class="input color-input" name="primary" type="color" value="${esc(L.colors.primary)}"></label>
        <label class="field grow"><span class="label">Color de acento</span><input class="input color-input" name="accent" type="color" value="${esc(L.colors.accent)}"></label>
      </div>
      <button class="btn btn-primary btn-block" type="submit">Guardar marca</button>
      <p class="hint">Al guardar, toda la app se recolorea al instante.</p>
    </form></section>
  <section class="card"><h3 class="section-title display">Página pública y privacidad</h3>
    <form data-form="privacidad">
      <label class="field"><span class="label">Nombres en el goleo</span><select class="select" name="scorers">
        <option value="full" ${L.privacy.scorers === "full" ? "selected" : ""}>Nombre completo</option>
        <option value="initials" ${L.privacy.scorers === "initials" ? "selected" : ""}>Solo iniciales</option>
        <option value="none" ${L.privacy.scorers === "none" ? "selected" : ""}>Sin nombres</option></select></label>
      <label class="switch-row"><span><strong>Hay menores en la liga</strong>
        <small class="muted">Si está activo, nunca se publican nombres.</small></span>
        <input type="checkbox" name="minors" ${L.privacy.minors ? "checked" : ""}></label>
      <label class="field"><span class="label">WhatsApp de la liga (con lada)</span>
      <input class="input" name="whatsapp" value="${esc(L.whatsapp || "")}" inputmode="tel" placeholder="52664..."></label>
      <label class="field"><span class="label">Días y sede</span>
      <input class="input" name="days" value="${esc(L.days)}"></label>
      <label class="field"><span class="label">Sede principal</span>
      <input class="input" name="venue" value="${esc(L.venue)}"></label>
      <label class="field"><span class="label">Reglamento</span>
      <textarea class="textarea" name="rules" rows="5">${esc(L.rules || "")}</textarea></label>
      <button class="btn btn-primary btn-block" type="submit">Guardar ajustes</button>
    </form>
    <p class="hint">Fotos, documentos, fechas de nacimiento, teléfonos, cobros y motivos de sanción nunca son públicos.</p></section>
  <section class="card"><h3 class="section-title display">Administradores</h3>
    <div class="list">${S.admins.map((a) => `<div class="list-row"><span class="avatar">${esc(a.name[0] || "A")}</span>
      <span class="list-main"><span class="list-title">${esc(a.name)}</span>
      <span class="list-sub">${a.role === "super" ? "Superadministrador" : "Permisos: " + esc((a.perms || []).join(", "))}</span></span></div>`).join("")}</div>
    <form data-form="admin">
      <label class="field"><span class="label">Nombre del administrador</span><input class="input" name="name" required></label>
      <span class="label">Permisos</span>
      <div class="chip-grid">${["equipos", "torneos", "calendario", "resultados", "sanciones", "finanzas", "registro", "ajustes"].map((p) =>
        `<label class="chip"><input type="checkbox" name="perm" value="${p}"> ${p}</label>`).join("")}</div>
      <button class="btn btn-ghost btn-block mt" type="submit">Agregar administrador</button>
      <p class="hint">Los permisos se validarán en la base de datos en la siguiente fase, no solo escondiendo botones.</p>
    </form></section>
  <section class="card"><h3 class="section-title display">Tema</h3>${themeControl()}
    <p class="hint">Automático sigue el modo claro u oscuro de tu celular.</p></section>
  <section class="card"><h3 class="section-title display">Tu cuenta</h3>
    <p class="muted small">Tu sesión se queda abierta en este celular. Cierra sesión solo si prestas el teléfono.</p>
    <button class="btn btn-ghost btn-block" data-action="logout">Cerrar sesión</button>
    <button class="btn btn-danger btn-block" data-action="delete-account">Borrar mi cuenta</button>
    <p class="hint">En esta fase borrar tu cuenta elimina los datos guardados en este celular. La cuenta en la nube llega en la siguiente fase.</p>
    <details class="privacy-box"><summary>Aviso de privacidad</summary>
      <p class="small muted">Tus datos se usan solo para organizar la liga. Fotos, documentos, fechas de nacimiento,
      teléfonos, cobros y motivos de sanción nunca se publican. Si la liga tiene menores, no se publican nombres.
      Puedes pedir que borren tus datos personales con la liga.</p></details>
  </section>`;
  return layout("org", "Ajustes", body, { sub: S.league.name, back: "/org/mas" });
}
function viewOrgMas() {
  const item = (href, ic, t, s) => `<a class="list-row pending-row" href="#${href}"><span class="pending-ic">${icon(ic)}</span>
    <span class="list-main"><span class="list-title">${t}</span><span class="list-sub">${s}</span></span>${icon("chev", 18)}</a>`;
  const body = `<div class="card card-flat list">
    ${item("/org/torneo", "trophy", "Torneo y categorías", "Formato, puntos, partidos entre categorías")}
    ${item("/org/sanciones", "alert", "Sanciones y objeciones", "Registrar y resolver con historial")}
    ${item("/org/cobros", "money", "Cobros", "Saldos por equipo y recordatorios")}
    ${item("/org/ajustes", "settings", "Ajustes", "Marca, privacidad, reglamento, administradores")}
    ${item("/liga", "ball", "Página pública", "Así la ve cualquiera, sin cuenta")}
  </div>
  <section class="card"><h3 class="section-title display">Ver como…</h3>
    <p class="muted small">Mira la app como la ven los demás.</p>
    <div class="demo-grid">
      <button class="btn btn-ghost" data-action="preview" data-v="visitante">Visitante</button>
      <button class="btn btn-ghost" data-action="preview" data-v="delegado">Encargado de equipo</button>
      <button class="btn btn-ghost" data-action="preview" data-v="jugador">Jugador</button>
    </div></section>
  <section class="card"><h3 class="section-title display">Tema</h3>${themeControl()}
    <button class="btn btn-ghost btn-block mt" data-action="logout">Salir</button>
    ${S.example ? `<button class="btn btn-ghost btn-block" data-action="reset-demo">Reiniciar ejemplo</button>` : ""}</section>`;
  return layout("org", "Más", body, { sub: S.league.name });
}

/* ---------- delegado (solo su equipo) ---------- */
function myTeam() { return session && teamById(session.teamId); }
function teamNextMatch(teamId) {
  const today = new Date().toISOString().slice(0, 10);
  return S.matches.filter((m) => m.status !== "played" && m.dateISO >= today && (m.homeId === teamId || m.awayId === teamId))
    .sort((a, b) => cuando(a).localeCompare(cuando(b)))[0];
}
function attendanceOf(match, teamId) {
  const players = S.players.filter((p) => p.teamId === teamId && p.status === "approved");
  const yes = players.filter((p) => (p.attendance || {})[match.id] === "yes");
  const no = players.filter((p) => (p.attendance || {})[match.id] === "no");
  const pending = players.filter((p) => !(p.attendance || {})[match.id]);
  return { players, yes, no, pending };
}
function viewDelegado() {
  const t = myTeam(); if (!t) return viewEntrar(new URLSearchParams());
  const next = teamNextMatch(t.id);
  const att = next ? attendanceOf(next, t.id) : null;
  const susp = S.sanctions.filter((s) => s.teamId === t.id && s.status === "active");
  const body = `<section class="league-head">${shieldSVG(t, "xl")}<div>
    <h2 class="display league-name">${esc(t.name)}</h2>
    <p class="muted">Tu equipo en ${esc(S.league.name)} · Categoría ${esc(t.category || "—")}</p></div></section>
  ${next ? `<h3 class="section-title display">Próximo partido</h3>${fixtureCard(next)}
    <div class="kpi-grid">
      <a class="kpi card" href="#/delegado/asistencia"><span class="kpi-num display">${att.yes.length} de ${att.players.length}</span><span class="kpi-label">Confirmados que van</span></a>
      <a class="kpi card" href="#/delegado/cuentas"><span class="kpi-num display dinero">${pesos(t.balance)}</span><span class="kpi-label">Saldo del equipo</span></a>
    </div>
    ${shareBtn("Avisar por WhatsApp", `${t.name}: próximo partido ${fmtDateShort(next.dateISO)} ${next.time} en ${next.venue}. Confirmen si van.`, "/delegado/asistencia", "btn btn-wa btn-block")}`
    : emptyState("Sin próximo partido", "Cuando haya calendario, aquí verás tu siguiente juego.")}
  ${susp.length ? `<section class="card"><h3 class="section-title display">Suspendidos</h3>
    ${susp.map((s) => `<div class="list-row"><span class="card-chip red"></span><span class="list-main">
      <span class="list-title">${esc((playerById(s.playerId) || {}).name || "")}</span>
      <span class="list-sub">Suspensión vigente${s.until ? " hasta " + esc(fmtDateShort(s.until)) : ""}</span></span></div>`).join("")}</section>` : ""}
  <div class="card card-flat list">
    <a class="list-row pending-row" href="#/delegado/plantel"><span class="pending-ic">${icon("users")}</span>
      <span class="list-main"><span class="list-title">Plantel</span><span class="list-sub">Dorsales, estados y enlace de registro</span></span>${icon("chev", 18)}</a>
    <a class="list-row pending-row" href="#/delegado/objecion"><span class="pending-ic">${icon("alert")}</span>
      <span class="list-main"><span class="list-title">Objeciones</span><span class="list-sub">Presentar una y ver la respuesta</span></span>${icon("chev", 18)}</a>
  </div>`;
  return layout("delegado", "Mi equipo", body, { sub: S.league.name });
}
function viewDelegadoPlantel() {
  const t = myTeam(); if (!t) return viewEntrar(new URLSearchParams());
  const players = S.players.filter((p) => p.teamId === t.id).sort((a, b) => a.number - b.number);
  const body = `<section class="card"><h3 class="section-title display">Enlace para que cada jugador se registre solo</h3>
    <p class="link-box">${esc(screenUrl("/registro/" + t.id))}</p>
    ${shareBtn("Mandar enlace por WhatsApp", `Regístrate en ${t.name} (${S.league.name}):`, "/registro/" + t.id, "btn btn-wa btn-block")}
    <p class="hint">Todo registro llega como pendiente y lo aprueba la liga.</p></section>
  <div class="card card-flat list">${players.map((p) => { const st = playerStats(p.id); return `
    <div class="list-row"><span class="avatar">${p.number}</span>
      <span class="list-main"><span class="list-title">${esc(p.name)}</span>
      <span class="list-sub">${esc(p.position)} · ${st.goals === 1 ? "1 gol" : st.goals + " goles"}</span></span>
      ${p.status === "pending" ? `<span class="badge warn">Por aprobar</span>` : `<span class="badge ok">Activo</span>`}</div>`; }).join("")}</div>`;
  return layout("delegado", "Plantel", body, { sub: t.name, back: "/delegado" });
}
function pitchHtml(t, match) {
  const att = attendanceOf(match, t.id);
  const pool = [...att.yes, ...att.pending, ...att.no];
  const byPos = (pos) => pool.filter((p) => p.position === pos);
  const pick = (arr, n, used) => { const out = []; for (const p of arr) { if (out.length >= n) break; if (!used.has(p.id)) { out.push(p); used.add(p.id); } } return out; };
  const used = new Set();
  const gk = pick(byPos("Portero"), 1, used);
  const def = pick(byPos("Defensa"), 2, used);
  const mid = pick(byPos("Medio"), 3, used);
  const fwd = pick(byPos("Delantero"), 1, used);
  const rest = pick(pool, 7 - used.size, used);
  const rows = [fwd, mid, def, gk];
  const flat = [...fwd, ...mid, ...def, ...gk, ...rest];
  const dot = (p) => `<span class="player-dot"><span class="player-photo">${esc(p.name.split(" ").map((w) => w[0]).slice(0, 2).join(""))}</span>
    <span class="player-name">${esc(p.name.split(" ")[0])}</span><span class="player-num">#${p.number}</span></span>`;
  return `<section class="pitch" aria-label="Alineación ${S.tournament.format === 7 ? "2-3-1" : ""} de ${esc(t.name)}">
    <div class="pitch-line"></div>
    ${S.tournament.format === 7
      ? rows.map((r) => `<div class="pitch-row">${r.map(dot).join("")}</div>`).join("")
      : `<div class="pitch-row wrap-row">${flat.slice(0, S.tournament.format).map(dot).join("")}</div>`}
  </section>
  <p class="hint center">Alineación ${S.tournament.format === 7 ? "2-3-1 con portero" : "de fútbol " + S.tournament.format} según confirmaciones.</p>`;
}
function viewDelegadoAsistencia() {
  const t = myTeam(); if (!t) return viewEntrar(new URLSearchParams());
  const next = teamNextMatch(t.id);
  if (!next) return layout("delegado", "Asistencia", emptyState("Sin próximo partido", "La asistencia se abre cuando hay partido en puerta."), { sub: t.name, back: "/delegado" });
  const att = attendanceOf(next, t.id);
  const col = (title, arr, cls) => `<div class="attend-col card card-flat"><h4 class="section-title">${title} (${arr.length})</h4>
    ${arr.map((p) => `<div class="list-row"><span class="avatar">${p.number}</span>
      <span class="list-main"><span class="list-title">${esc(p.name)}</span><span class="list-sub">${esc(p.position)}</span></span>
      <span class="row">
        <button class="btn btn-sm ${cls === "yes" ? "btn-primary" : "btn-ghost"}" data-action="attend" data-player="${p.id}" data-v="yes">Voy</button>
        <button class="btn btn-sm ${cls === "no" ? "btn-danger" : "btn-ghost"}" data-action="attend" data-player="${p.id}" data-v="no">No voy</button>
      </span></div>`).join("") || `<p class="muted small">Nadie aquí.</p>`}</div>`;
  const body = `${fixtureCard(next)}
  <p class="strong center">Asistencia: ${att.yes.length} de ${att.players.length} confirmados</p>
  ${pitchHtml(t, next)}
  ${shareBtn("Avisar por WhatsApp", `${t.name}: confirmen asistencia para el ${fmtDateShort(next.dateISO)}.`, "/delegado/asistencia", "btn btn-wa btn-block")}
  <div class="attend-grid mt">
    ${col("Voy", att.yes, "yes")}${col("No voy", att.no, "no")}${col("Sin contestar", att.pending, "")}
  </div>
  <p class="hint">Como encargado puedes marcar por otro jugador.</p>`;
  return layout("delegado", "Asistencia", body, { sub: t.name, back: "/delegado" });
}
function viewDelegadoObjecion() {
  const t = myTeam(); if (!t) return viewEntrar(new URLSearchParams());
  const mine = S.objections.filter((o) => o.teamId === t.id);
  const played = S.matches.filter((m) => m.status === "played" && (m.homeId === t.id || m.awayId === t.id));
  const body = `
  ${mine.map((o) => { const m = matchById(o.matchId); return `<section class="card">
    <div class="list-row"><span class="list-main"><span class="list-title">${m ? `${esc(jornada(m.round))} · ${esc(teamById(m.homeId).name)} vs ${esc(teamById(m.awayId).name)}` : "Partido"}</span>
    <span class="list-sub">${esc(o.reason)}</span></span>
    <span class="badge ${o.status === "open" ? "warn" : "ok"}">${o.status === "open" ? "En revisión" : "Resuelta"}</span></div>
    ${o.response ? `<p class="muted">Respuesta de la liga: ${esc(o.response)}</p>` : `<p class="hint">La liga todavía no responde.</p>`}
  </section>`; }).join("")}
  <section class="card"><h3 class="section-title display">Presentar objeción</h3>
    <form data-form="objecion">
      <label class="field"><span class="label">Partido</span><select class="select" name="matchId" required>
        ${played.map((m) => `<option value="${m.id}">${esc(jornada(m.round))} · ${esc(teamById(m.homeId).name)} ${m.homeGoals}–${m.awayGoals} ${esc(teamById(m.awayId).name)}</option>`).join("")}
      </select></label>
      <label class="field"><span class="label">Motivo</span>
      <textarea class="textarea" name="reason" required placeholder="Qué pasó, con calma y datos"></textarea></label>
      <button class="btn btn-primary btn-block" type="submit">Enviar objeción</button>
      <p class="hint">En esta fase funciona en la liga de ejemplo; en la siguiente se guarda en la base de datos.</p>
    </form></section>`;
  return layout("delegado", "Objeciones", body, { sub: t.name, back: "/delegado" });
}
function viewDelegadoCuentas() {
  const t = myTeam(); if (!t) return viewEntrar(new URLSearchParams());
  const pays = S.payments.filter((p) => p.teamId === t.id);
  const body = `<div class="kpi-grid">
    <div class="kpi card"><span class="kpi-num display dinero">${pesos(t.fee || 0)}</span><span class="kpi-label">Cuota del torneo</span></div>
    <div class="kpi card"><span class="kpi-num display dinero">${pesos(t.balance)}</span><span class="kpi-label">Saldo por pagar</span></div>
  </div>
  <div class="card card-flat list">${pays.length ? pays.map((p) => `
    <div class="list-row"><span class="list-main"><span class="list-title">${money(p.amount)}</span>
    <span class="list-sub">${esc(p.concept || "Pago")} · ${esc(fmtDateShort(p.dateISO))}</span></span>
    <span class="badge ok">Registrado</span></div>`).join("") : `<p class="muted">Sin pagos registrados todavía.</p>`}</div>
  <p class="hint">Solo tu equipo y la liga ven estas cuentas. Nunca salen en la página pública.</p>`;
  return layout("delegado", "Cuentas del equipo", body, { sub: t.name, back: "/delegado" });
}

/* ---------- jugador (solo lo suyo) ---------- */
function myPlayer() { return session && playerById(session.playerId); }
function viewJugador() {
  const p = myPlayer(); if (!p) return viewEntrar(new URLSearchParams());
  const t = teamById(p.teamId);
  const next = teamNextMatch(t.id);
  const st = playerStats(p.id);
  const susp = S.sanctions.find((s) => s.playerId === p.id && s.status === "active");
  const myAtt = next ? (p.attendance || {})[next.id] : "";
  const body = `<section class="league-head">${shieldSVG(t, "lg")}<div>
    <h2 class="display league-name">${esc(p.name)}</h2>
    <p class="muted">${esc(t.name)} · #${p.number} · ${esc(p.position)}</p></div></section>
  ${susp ? `<div class="offline-bar">Tienes una suspensión vigente${susp.until ? " hasta el " + esc(fmtDate(susp.until)) : ""}. Habla con el encargado de tu equipo.</div>` : ""}
  ${next ? `<h3 class="section-title display">Tu próximo partido</h3>${fixtureCard(next)}
    <div class="row">
      <button class="btn btn-big grow ${myAtt === "yes" ? "btn-primary" : "btn-ghost"}" data-action="attend" data-player="${p.id}" data-v="yes">${icon("check")}Voy</button>
      <button class="btn btn-big grow ${myAtt === "no" ? "btn-danger" : "btn-ghost"}" data-action="attend" data-player="${p.id}" data-v="no">${icon("x")}No voy</button>
    </div>
    <p class="hint center">${myAtt === "yes" ? "Confirmaste que vas. Nos vemos en la cancha." : myAtt === "no" ? "Marcaste que no vas. El encargado de tu equipo ya lo sabe." : "Confirma para que armen la alineación."}</p>`
    : emptyState("Sin próximo partido", "Cuando haya calendario, aquí confirmarás tu asistencia.")}
  <div class="kpi-grid">
    <div class="kpi card"><span class="kpi-num display">${st.goals}</span><span class="kpi-label">Tus goles</span></div>
    <div class="kpi card"><span class="kpi-num display">${st.yellow + st.red}</span><span class="kpi-label">Tus tarjetas</span></div>
  </div>
  <a class="btn btn-primary btn-block" href="#/jugador/credencial">Ver mi credencial</a>
  <a class="btn btn-ghost btn-block" href="#/liga/tabla">Ver tabla de la liga</a>
  <button class="btn btn-ghost btn-block" data-action="logout">Cerrar sesión</button>`;
  return layout("jugador", "Hola, " + p.name.split(" ")[0], body, { sub: t.name });
}
function viewJugadorCredencial() {
  const p = myPlayer(); if (!p) return viewEntrar(new URLSearchParams());
  return layout("jugador", "Mi credencial", `${credencialHtml(p)}
    <p class="hint center">Enséñala en la cancha. No lleva documento ni fecha de nacimiento.</p>
    <button class="btn btn-ghost btn-block" data-action="print">Imprimir</button>`,
    { sub: teamById(p.teamId).name, back: "/jugador" });
}
function viewRegistro(teamId) {
  const t = teamById(teamId);
  if (!t) return layout("entrada", "Registro", emptyState("Ese enlace no es válido", "Pide al encargado el enlace de tu equipo."));
  const body = `<section class="card">
    <div class="center-card">${shieldSVG(t, "xl")}<h2 class="display">Regístrate en ${esc(t.name)}</h2>
    <p class="muted">${esc(S.league.name)} · Sin crear cuenta. Tu registro lo aprueba la liga.</p></div>
    <form data-form="registro" data-team="${t.id}">
      <label class="field"><span class="label">Nombre completo</span><input class="input" name="name" required maxlength="60"></label>
      <div class="row wrap-gap">
        <label class="field grow"><span class="label">Fecha de nacimiento</span><input class="input" name="birth" type="date" required data-change="birth"></label>
        <label class="field grow"><span class="label">Posición</span><select class="select" name="position">
          <option>Portero</option><option>Defensa</option><option selected>Medio</option><option>Delantero</option></select></label>
        <label class="field grow"><span class="label">Número que quieres</span><input class="input" name="number" type="number" min="1" max="99" value="10"></label>
      </div>
      <div id="tutor-box" hidden>
        <p class="hint">Eres menor de edad: necesitamos el permiso de tu madre, padre o tutor.</p>
        <label class="field"><span class="label">Nombre de tu tutor</span><input class="input" name="tutor"></label>
        <label class="switch-row"><span>Mi tutor autoriza mi registro</span><input type="checkbox" name="tutorOk"></label>
      </div>
      <details class="privacy-box"><summary>Aviso de privacidad</summary>
        <p class="small muted">Tus datos se usan solo para organizar la liga: plantel, partidos y credencial.
        Tu foto, documento, fecha de nacimiento y teléfono nunca se publican. Si la liga tiene menores, no se publican nombres.
        Puedes pedir que borren tus datos personales con la liga.</p></details>
      <label class="switch-row"><span>Acepto el aviso de privacidad</span><input type="checkbox" name="privacy" required></label>
      <button class="btn btn-primary btn-block" type="submit">Enviar mi registro</button>
    </form></section>`;
  return layout("entrada", "Registro de jugador", body, { back: "/liga" });
}
function viewRegistroListo() {
  return layout("entrada", "Registro enviado", `<section class="card center-card">${icon("check", 40)}
    <h2 class="display">Ya quedó tu registro</h2>
    <p class="muted">La liga lo revisa y el encargado de tu equipo te avisa. Mientras tanto, mira la página pública sin cuenta.</p>
    <a class="btn btn-primary btn-block" href="#/liga">Ver la liga</a></section>`, { back: "/liga" });
}

/* ---------- rutas ---------- */
function currentRoute() {
  const h = location.hash.replace(/^#/, "") || "/";
  return h.split("?")[0];
}
function render() {
  applyLeagueColors();
  const raw = location.hash.replace(/^#/, "") || "/";
  const [path, qs] = raw.split("?");
  const params = new URLSearchParams(qs || "");
  const seg = path.split("/").filter(Boolean);
  let html;
  if (path === "/" || path === "") html = viewEntrada();
  else if (path === "/liga") html = viewPublicaInicio();
  else if (path === "/liga/calendario") html = viewCalendario();
  else if (path === "/liga/tabla") html = viewTabla();
  else if (path === "/liga/goleo") html = viewGoleo();
  else if (path === "/liga/info") html = viewInfo();
  else if (path === "/liga/equipos") html = viewEquipos();
  else if (seg[0] === "liga" && seg[1] === "partido") html = viewPartido(seg[2]);
  else if (path === "/entrar") html = viewEntrar(params);
  else if (path === "/crear") html = viewCrear();
  else if (seg[0] === "invitacion") html = viewInvitacion(seg[1], seg[2]);
  else if (path === "/espera") html = viewEspera();
  else if (seg[0] === "registro" && seg[1] === "listo") html = viewRegistroListo();
  else if (seg[0] === "registro") html = viewRegistro(seg[1]);
  else if (seg[0] === "org") {
    if (!orgGuard()) { location.hash = "#/entrar"; return; }
    if (path === "/org") html = viewOrgInicio();
    else if (path === "/org/partidos") html = viewOrgPartidos();
    else if (seg[1] === "capturar") html = viewCapturar(seg[2]);
    else if (seg[1] === "guardado") html = viewGuardado(seg[2]);
    else if (path === "/org/torneo") html = viewTorneo();
    else if (path === "/org/equipos") html = viewOrgEquipos();
    else if (seg[1] === "equipo") html = viewOrgEquipo(seg[2]);
    else if (path === "/org/jugadores") html = viewOrgJugadores();
    else if (seg[1] === "credencial") html = viewOrgCredencial(seg[2]);
    else if (path === "/org/sanciones") html = viewSanciones();
    else if (path === "/org/cobros") html = viewCobros();
    else if (path === "/org/ajustes") html = viewAjustes();
    else if (path === "/org/mas") html = viewOrgMas();
    else html = viewOrgInicio();
  }
  else if (seg[0] === "delegado") {
    if (!session || session.role !== "delegado") { location.hash = "#/entrar"; return; }
    if (path === "/delegado") html = viewDelegado();
    else if (path === "/delegado/plantel") html = viewDelegadoPlantel();
    else if (path === "/delegado/asistencia") html = viewDelegadoAsistencia();
    else if (path === "/delegado/objecion") html = viewDelegadoObjecion();
    else if (path === "/delegado/cuentas") html = viewDelegadoCuentas();
    else html = viewDelegado();
  }
  else if (seg[0] === "jugador") {
    if (!session || session.role !== "jugador") { location.hash = "#/entrar"; return; }
    html = path === "/jugador/credencial" ? viewJugadorCredencial() : viewJugador();
  }
  else html = layout("entrada", "No encontrado", emptyState("Esa pantalla no existe", "Revisa el enlace o regresa al inicio.", `<a class="btn btn-primary" href="#/">Ir al inicio</a>`));
  // Al tocar algo dentro de la misma pantalla, la página no brinca hasta arriba.
  const misma = raw === ultimaRuta, y = scrollY; ultimaRuta = raw;
  const toma = path === "/" || path === "" ? 0 : path === "/liga" ? 1 : null;
  vestirEscudo(); setTimeout(vestirEquipos, 60);
  const viaje = ponerToma(toma, S.league);
  $app.className = "ruta-" + (seg[0] || "portada");
  $app.innerHTML = html;
  document.documentElement.classList.toggle("sin-scroll", toma === 0);
  $app.classList.toggle("llegando", viaje && toma === 1);
  document.title = S.league.name + (path === "/" ? "" : " · " + APP_NAME);
  window.scrollTo(0, misma ? y : 0);
  cabeza();
  const tab = $app.querySelector(".tab.active"); if (tab) tab.parentElement.scrollLeft = tab.offsetLeft - 40;
}
let ultimaRuta = null;
function cabeza() { const h = $app.querySelector(".site-head"); if (h) h.classList.toggle("solida", scrollY > (h.closest(".banda") ? 70 : innerHeight * 0.55)); }
addEventListener("scroll", cabeza, { passive: true });
function abrirMenu() {
  const root = document.getElementById("sheet-root"), route = currentRoute();
  root.innerHTML = `<div class="menu" role="dialog" aria-modal="true" aria-label="Menú">
    <div class="menu-top"><span class="site-brand">${leagueLogo("sm")}<strong>${esc(S.league.name)}</strong></span><button class="menu-btn abierto" data-action="menu-cerrar" aria-label="Cerrar menú"><i></i><i></i></button></div>
    <nav>${SITIO.map(([h, l], i) => `<a class="${route === h ? "active" : ""}" style="--i:${i}" href="#${h}">${l}</a>`).join("")}</nav>
    <div class="menu-pie">${accesoBtn("btn btn-primary btn-block")}${themeControl()}</div></div>`;
  document.documentElement.classList.add("con-menu"); root.querySelector("button").focus();
}
function cerrarMenu() { document.getElementById("sheet-root").innerHTML = ""; document.documentElement.classList.remove("con-menu"); }
function go(hash) { if (location.hash === "#" + hash) render(); else location.hash = "#" + hash; }

function demoRole(role) {
  ui.preview = "";
  if (role === "public") { setSession(null); go("/liga"); }
  else if (role === "org") { setSession({ role: "org", name: "Encargado de la liga" }); go("/org"); }
  else if (role === "delegado") {
    const t = teamById("leones") || S.teams[0];
    setSession({ role: "delegado", teamId: t.id, name: t.delegate || "Encargado de equipo" }); go("/delegado");
  } else if (role === "jugador") {
    const t = teamById("leones") || S.teams[0];
    const p = S.players.find((x) => x.teamId === t.id && x.status === "approved" && x.position === "Delantero")
      || S.players.find((x) => x.teamId === t.id && x.status === "approved");
    setSession({ role: "jugador", teamId: t.id, playerId: p.id, name: p.name }); go("/jugador");
  }
}

/* ---------- acciones ---------- */
let lastRejected = null;
function confirmSheet(title, text, actionLabel, onOk) {
  const rootEl = document.getElementById("sheet-root");
  rootEl.innerHTML = `<div class="sheet-backdrop"><div class="sheet" role="alertdialog" aria-modal="true" aria-label="${esc(title)}">
    <h3 class="display">${esc(title)}</h3><p class="muted">${esc(text)}</p>
    <button class="btn btn-danger btn-block" id="confirm-ok">${esc(actionLabel)}</button>
    <button class="btn btn-ghost btn-block" id="confirm-cancel">Cancelar</button></div></div>`;
  document.getElementById("confirm-cancel").onclick = () => { rootEl.innerHTML = ""; };
  document.getElementById("confirm-ok").onclick = () => { rootEl.innerHTML = ""; onOk(); };
}
document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-action]");
  if (!el) return;
  if (navigator.vibrate) navigator.vibrate(8);
  const a = el.dataset.action, v = el.dataset.v;
  if (a === "theme") { applyTheme(v); render(); if (document.querySelector(".menu")) abrirMenu(); }
  else if (a === "menu") abrirMenu();
  else if (a === "menu-cerrar") cerrarMenu();
  else if (a === "resumen") { ui.resumen = v; render(); }
  else if (a === "ver-equipo") { ui.calTeam = v; ui.calRound = ""; go("/liga/calendario"); }
  else if (a === "demo-role") demoRole(el.dataset.role);
  else if (a === "reset-demo") confirmSheet("¿Reiniciar el ejemplo?", "Se borran los cambios que hiciste en la liga de ejemplo en este celular.", "Sí, reiniciar", () => { resetDemo(); toast("Ejemplo reiniciado."); go("/"); render(); });
  else if (a === "delete-account") confirmSheet("¿Borrar tu cuenta?", "Se cierra tu sesión y se eliminan los datos guardados en este celular. Esto no se puede deshacer.", "Sí, borrar mi cuenta", () => {
    try { localStorage.removeItem(LS_STATE); localStorage.removeItem(LS_SESSION); } catch (err) {}
    S = createDemoState(new Date()); save(); setSession(null); ui.preview = "";
    toast("Cuenta borrada de este celular."); go("/");
  });
  else if (a === "undo-reject") { if (lastRejected) { S.players.push(lastRejected); lastRejected = null; save(); toast("Registro recuperado."); render(); } }
  else if (a === "logout") { setSession(null); ui.preview = ""; go("/"); }
  else if (a === "login-google") { setSession({ role: "org", name: "Encargado de la liga" }); toast("Entraste de prueba como encargado de la liga."); go("/org"); }
  else if (a === "invite-google") {
    setSession({ role: el.dataset.role, teamId: el.dataset.team, pending: true });
    go("/espera");
  }
  else if (a === "preview") {
    const keep = session;
    ui.preview = v;
    if (v === "visitante") { go("/liga"); }
    else if (v === "delegado") { const t = teamById("leones") || S.teams[0]; setSession({ role: "delegado", teamId: t.id, previewFrom: keep }); go("/delegado"); }
    else if (v === "jugador") { const t = teamById("leones") || S.teams[0]; const p = S.players.find((x) => x.teamId === t.id && x.status === "approved"); setSession({ role: "jugador", teamId: t.id, playerId: p.id, previewFrom: keep }); go("/jugador"); }
  }
  else if (a === "exit-preview") { e.preventDefault(); ui.preview = ""; setSession({ role: "org", name: "Encargado de la liga" }); go("/org/mas"); }
  else if (a === "tabla-cat") { ui.tablaCat = v; render(); }
  else if (a === "tabla-row") { ui.expandedRow = ui.expandedRow === v ? "" : v; render(); }
  else if (a === "wizard-format") { wizard.format = +v; render(); }
  else if (a === "wizard-back") { wizard.step--; render(); }
  else if (a === "cross-points") { S.tournament.crossPoints = v; save(); render(); toast("Guardado: partidos entre categorías."); }
  else if (a === "gen-calendar") {
    if (S.teams.length < 2) { toast("Agrega al menos 2 equipos primero."); return; }
    const played = S.matches.filter((m) => m.status === "played");
    const base = new Date(); base.setDate(base.getDate() + ((7 - base.getDay()) % 7 || 7));
    const fixtures = roundRobin(S.teams.map((t) => t.id), 1);
    const fresh = fixtures.map((f, i) => {
      const roundNum = +f.round.slice(1);
      const d = new Date(base); d.setDate(d.getDate() + (roundNum - 1) * 7);
      return { id: uid("m"), round: f.round, dateISO: d.toISOString().slice(0, 10),
        time: ["09:00", "10:30", "12:00", "13:30"][i % 4], venue: S.league.venue,
        homeId: f.homeId, awayId: f.awayId, status: "scheduled", homeGoals: 0, awayGoals: 0,
        events: [], pointsOverride: null, history: [] };
    });
    S.matches = [...played, ...fresh.filter((f) => !played.some((p) => p.round === f.round && p.homeId === f.homeId && p.awayId === f.awayId))];
    save(); toast("Calendario generado: " + fresh.length + " partidos."); render();
  }
  else if (a === "draft-score") {
    const side = el.dataset.side;
    draft[side] = Math.max(0, Math.min(99, draft[side] + +el.dataset.d));
    render();
  }
  else if (a === "draft-goal") {
    const p = playerById(el.dataset.player);
    const minute = Math.min(70, 5 + draft.events.filter((x) => x.kind === "goal").length * 9);
    draft.events.push({ id: uid("e"), kind: "goal", teamId: el.dataset.team, playerId: p.id, player: p.name, minute });
    const side = teamById(el.dataset.team).id === matchById(draft.matchId).homeId ? "home" : "away";
    const n = draft.events.filter((x) => x.kind === "goal" && x.teamId === el.dataset.team).length;
    if (n > draft[side]) draft[side] = n;
    render();
  }
  else if (a === "draft-undo-goal") {
    const i = draft.events.map((x) => x.kind).lastIndexOf("goal");
    if (i >= 0) draft.events.splice(i, 1);
    render();
  }
  else if (a === "draft-remove-event") { draft.events.splice(+el.dataset.i, 1); render(); }
  else if (a === "draft-save") {
    const m = matchById(draft.matchId);
    const err = (msg) => { const s = document.getElementById("draft-error"); if (s) s.textContent = msg; toast(msg); };
    if (m.status === "played" && !draft.correctionReason.trim()) return err("Escribe el motivo de la corrección.");
    const candidate = { ...m, status: "played", homeGoals: draft.home, awayGoals: draft.away,
      events: draft.events,
      pointsOverride: draft.overrideOn ? { home: +draft.ovHome, away: +draft.ovAway, reason: draft.ovReason.trim() } : null };
    const val = validateResult(candidate);
    if (!val.ok) return err(val.errors[0] || "Revisa el resultado.");
    if (m.status === "played") {
      m.history = [...(m.history || []), `Corrección: antes ${m.homeGoals}–${m.awayGoals}, ahora ${draft.home}–${draft.away}. Motivo: ${draft.correctionReason.trim()}`];
    }
    Object.assign(m, candidate);
    S.audit = [...(S.audit || []), { at: new Date().toISOString(), what: `Resultado ${teamById(m.homeId).name} ${m.homeGoals}–${m.awayGoals} ${teamById(m.awayId).name}` }];
    save(); const id = m.id; draft = null;
    toast("Resultado guardado."); go("/org/guardado/" + id);
  }
  else if (a === "player-approve") { const p = playerById(v); p.status = "approved"; save(); toast(p.name + " aprobado."); render(); }
  else if (a === "player-reject") confirmSheet("¿Rechazar este registro?", "El jugador no entrará al plantel. Podrás deshacerlo enseguida.", "Sí, rechazar", () => {
    lastRejected = playerById(v);
    S.players = S.players.filter((p) => p.id !== v); save(); render();
    const rootEl = document.getElementById("toast-root");
    rootEl.innerHTML = `<div class="toast" role="status">Registro rechazado. <button class="toast-undo" data-action="undo-reject">Deshacer</button></div>`;
    setTimeout(() => { rootEl.innerHTML = ""; }, 6000);
  });
  else if (a === "sancion-cumplida") { const s = S.sanctions.find((x) => x.id === v); s.status = "done"; save(); render(); }
  else if (a === "attend") {
    const t = teamById(playerById(el.dataset.player).teamId);
    const next = teamNextMatch(t.id);
    const p = playerById(el.dataset.player);
    p.attendance = { ...(p.attendance || {}), [next.id]: v };
    save(); toast(v === "yes" ? p.name.split(" ")[0] + " va." : p.name.split(" ")[0] + " no va."); render();
  }
  else if (a === "jugadores-mas") { ui.jugadorLimit += 30; render(); }
  else if (a === "print") window.print();
});
document.addEventListener("change", (e) => {
  const el = e.target.closest("[data-change]");
  if (!el) return;
  const c = el.dataset.change;
  if (c === "cal-team") { ui.calTeam = el.value; render(); }
  else if (c === "cal-round") { ui.calRound = el.value; render(); }
  else if (c === "draft-override") { draft.overrideOn = el.checked; render(); }
  else if (c === "birth") {
    const age = (Date.now() - new Date(el.value).getTime()) / (365.25 * 24 * 3600 * 1000);
    document.getElementById("tutor-box").hidden = !(age < 18);
  }
  else if (c === "foto-pasto") {
    const file = el.files && el.files[0];
    if (file) guardarFoto(file).then(() => { otraFoto(); toast("Foto guardada: ya es el fondo de tu página."); }).catch(() => toast("No se pudo guardar la foto. Prueba con otra."));
  }
  else if (c === "logo-file" || c === "logo-file-ajustes") {
    const file = el.files && el.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const colors = dominantColors(img);
        if (c === "logo-file" && wizard) { wizard.logoData = reader.result; wizard.primary = colors.primary; wizard.accent = colors.accent; render(); }
        else { S.league.logoData = reader.result; S.league.colors = colors; save(); applyLeagueColors(); render(); toast("Logo guardado: la liga se recoloreó."); }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }
});
document.addEventListener("input", (e) => {
  const el = e.target.closest("[data-input]");
  if (!el) return;
  const c = el.dataset.input;
  if (c === "jugador-q") { ui.jugadorQ = el.value; const pos = el.selectionStart; render();
    const n = document.querySelector('[data-input="jugador-q"]'); n.focus(); n.setSelectionRange(pos, pos); }
  else if (draft && c === "ov-home") draft.ovHome = el.value;
  else if (draft && c === "ov-away") draft.ovAway = el.value;
  else if (draft && c === "ov-reason") draft.ovReason = el.value;
  else if (draft && c === "correction-reason") draft.correctionReason = el.value;
});
function dominantColors(img) {
  try {
    const cv = document.createElement("canvas"); cv.width = cv.height = 48;
    const cx = cv.getContext("2d"); cx.drawImage(img, 0, 0, 48, 48);
    const data = cx.getImageData(0, 0, 48, 48).data;
    const buckets = new Map();
    for (let i = 0; i < data.length; i += 16) {
      const r = data[i], g = data[i + 1], b = data[i + 2], al = data[i + 3];
      if (al < 200) continue;
      const max = Math.max(r, g, b), min = Math.min(r, g, b);
      if (max - min < 28 || max > 245 || max < 18) continue;
      const key = [r, g, b].map((x) => Math.round(x / 32) * 32).join(",");
      buckets.set(key, (buckets.get(key) || 0) + 1);
    }
    const sorted = [...buckets.entries()].sort((a, b) => b[1] - a[1])
      .map(([k]) => "#" + k.split(",").map((x) => (+x).toString(16).padStart(2, "0")).join(""));
    return { primary: sorted[0] || "#14532d", accent: sorted[1] || "#c9a227" };
  } catch (e) { return { primary: "#14532d", accent: "#c9a227" }; }
}

/* ---------- formularios ---------- */
document.addEventListener("submit", (e) => {
  const form = e.target.closest("[data-form]");
  if (!form) return;
  e.preventDefault();
  const fd = new FormData(form);
  const kind = form.dataset.form;
  if (kind === "login-email") { setSession({ role: "org", name: "Encargado de la liga" }); toast("Entraste de prueba como encargado de la liga."); go("/org"); }
  else if (kind === "wizard-1") { wizard.name = String(fd.get("name")).trim(); wizard.step = 2; render(); }
  else if (kind === "wizard-2") { wizard.primary = fd.get("primary"); wizard.accent = fd.get("accent"); wizard.step = 3; render(); }
  else if (kind === "wizard-3") { wizard.days = fd.get("days"); finishWizard(); render(); }
  else if (kind === "torneo") {
    Object.assign(S.tournament, { name: String(fd.get("name")).trim() || S.tournament.name,
      format: +fd.get("format"), ptsWin: +fd.get("ptsWin"), ptsDraw: +fd.get("ptsDraw"), ptsLoss: +fd.get("ptsLoss") });
    save(); toast("Torneo guardado."); render();
  }
  else if (kind === "categoria") {
    const name = String(fd.get("name")).trim();
    const id = name.replace(/categor[ií]a\s*/i, "").trim().toUpperCase().slice(0, 2) || uid("C").slice(0, 2).toUpperCase();
    if (!S.tournament.categories.some((c) => c.id === id)) S.tournament.categories.push({ id, name });
    save(); toast("Categoría agregada."); render();
  }
  else if (kind === "jornada-hora") {
    const round = fd.get("round");
    S.matches.filter((m) => m.round === round && m.status !== "played").forEach((m) => {
      m.dateISO = fd.get("dateISO"); m.time = fd.get("time"); m.venue = String(fd.get("venue")).trim() || m.venue;
    });
    save(); toast("Jornada actualizada."); render();
  }
  else if (kind === "equipo") {
    const name = String(fd.get("name")).trim();
    const id = name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || uid("equipo");
    S.teams.push({ id: S.teams.some((t) => t.id === id) ? uid(id) : id, name,
      short: name.split(" ").map((w) => w[0]).slice(0, 3).join("").toUpperCase(),
      category: fd.get("category"), color: fd.get("color"), color2: "#c9a227", shield: "generico",
      delegate: String(fd.get("delegate") || "").trim(), status: "approved", fee: 1200, balance: 1200 });
    save(); toast(name + " agregado. Mándale su enlace por WhatsApp."); render();
  }
  else if (kind === "draft-card") {
    const p = playerById(fd.get("playerId"));
    draft.events.push({ id: uid("e"), kind: fd.get("kind"), teamId: p.teamId, playerId: p.id, player: p.name, minute: +fd.get("minute") || 30 });
    render();
  }
  else if (kind === "objecion-resolver") {
    const o = S.objections.find((x) => x.id === form.dataset.id);
    o.status = "resolved"; o.response = String(fd.get("response")).trim();
    o.history = [...(o.history || []), "Resuelta: " + o.response];
    save(); toast("Objeción resuelta."); render();
  }
  else if (kind === "sancion") {
    const p = playerById(fd.get("playerId"));
    S.sanctions.push({ id: uid("s"), playerId: p.id, teamId: p.teamId, kind: fd.get("kind"),
      reason: String(fd.get("reason")).trim(), status: "active", until: fd.get("until") || "" });
    save(); toast("Sanción registrada."); render();
  }
  else if (kind === "pago") {
    const t = teamById(fd.get("teamId"));
    const amount = Math.min(+fd.get("amount") || 0, t.balance || +fd.get("amount") || 0);
    t.balance = Math.max(0, t.balance - amount);
    S.payments.push({ id: uid("pay"), teamId: t.id, amount, concept: String(fd.get("concept") || "Pago"),
      dateISO: new Date().toISOString().slice(0, 10) });
    save(); toast("Pago registrado: " + money(amount) + " de " + t.name + "."); render();
  }
  else if (kind === "marca") {
    S.league.name = String(fd.get("name")).trim() || S.league.name;
    S.league.colors = { primary: fd.get("primary"), accent: fd.get("accent") };
    save(); applyLeagueColors(); toast("Marca guardada: toda la app se recoloreó."); render();
  }
  else if (kind === "privacidad") {
    S.league.privacy = { scorers: fd.get("scorers"), minors: !!fd.get("minors"), showVenue: true };
    S.league.whatsapp = String(fd.get("whatsapp") || "").replace(/\D/g, "");
    S.league.days = String(fd.get("days") || S.league.days);
    S.league.venue = String(fd.get("venue") || S.league.venue);
    S.league.rules = String(fd.get("rules") || "");
    save(); toast("Ajustes guardados."); render();
  }
  else if (kind === "admin") {
    S.admins.push({ id: uid("admin"), name: String(fd.get("name")).trim(), role: "admin", perms: fd.getAll("perm") });
    save(); toast("Administrador agregado."); render();
  }
  else if (kind === "objecion") {
    S.objections.push({ id: uid("obj"), teamId: session.teamId, matchId: fd.get("matchId"),
      reason: String(fd.get("reason")).trim(), status: "open", response: "", history: [] });
    save(); toast("Objeción enviada a la liga."); render();
  }
  else if (kind === "registro") {
    const birth = fd.get("birth");
    const age = (Date.now() - new Date(birth).getTime()) / (365.25 * 24 * 3600 * 1000);
    if (age < 18 && (!String(fd.get("tutor") || "").trim() || !fd.get("tutorOk"))) {
      toast("Si eres menor, tu tutor debe autorizar el registro."); return;
    }
    S.players.push({ id: uid("jug"), teamId: form.dataset.team, name: String(fd.get("name")).trim(),
      number: +fd.get("number") || 10, position: fd.get("position"), status: "pending", attendance: {} });
    save(); go("/registro/listo");
  }
});

document.addEventListener("keydown", (e) => {
  const row = e.target.closest && e.target.closest('[data-action="tabla-row"]');
  if (row && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); row.click(); }
  if (e.key === "Escape") cerrarMenu();
});
/* ---------- arranque ---------- */
window.addEventListener("hashchange", () => { cerrarMenu(); render(); });
window.addEventListener("online", render);
window.addEventListener("offline", render);
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { if (themePref() === "auto") { applyTheme("auto"); render(); } });
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  navigator.serviceWorker.register("sw.js").catch(() => { /* sin service worker la app igual abre */ });
}
applyTheme(themePref());
render();
