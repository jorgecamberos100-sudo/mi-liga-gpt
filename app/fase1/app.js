// Mi Liga — Fase 1 (modo de prueba local).
// Pantallas y navegación nuevas. El motor de categorías vive en app/league/categories.js
// y los datos de ejemplo en app/fase1/data.js. Sin compilación ni frameworks.
// Fase 2 conectará la base de datos real; los permisos se validarán ahí, no solo en pantalla.
import { APP_NAME, APP_TAGLINE, SMS_AUTH_ENABLED } from "../config.js";
import { createDemoState } from "./data.js";
import { computeStandings, computeScorers, roundRobin, validateResult, isCrossCategory } from "../league/categories.js";
import { mountHero3D, unmountHero3D } from "./hero3d.js";

const LS_STATE = "miliga-fase1-estado-v1";
const LS_SESSION = "miliga-fase1-sesion-v1";
const LS_THEME = "miliga-tema";
const $app = document.getElementById("app");

/* ---------- utilidades ---------- */
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const money = (n) => "$" + Number(n || 0).toLocaleString("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " MXN";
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

/* ---------- escudos geométricos sobrios, uno por equipo ---------- */
function shieldSVG(team, cls = "") {
  const c1 = team.color || "#14532d", c2 = team.color2 || "#c9a227";
  const pat = {
    mezquite: `<path d="M20 6v28M12 12l8-4 8 4M12 22l8-4 8 4" stroke="${c2}" stroke-width="2.4" fill="none"/>`,
    faro: `<circle cx="20" cy="15" r="4.5" fill="${c2}"/><path d="M20 19.5V34M13 34h14M14 26h12" stroke="${c2}" stroke-width="2.4"/>`,
    cumbres: `<path d="M8 30L17 14l5 8 3-4 7 12z" fill="${c2}"/>`,
    halcones: `<path d="M9 14c6-4 16-4 22 0-5 1-8 4-11 8-3-4-6-7-11-8z" fill="${c2}"/><path d="M20 24v9" stroke="${c2}" stroke-width="2.4"/>`,
    furia: `<path d="M20 8c4 6 8 9 8 15a8 8 0 1 1-16 0c0-6 4-9 8-15z" fill="${c2}"/>`,
    barrio: `<path d="M11 32V18l6-5v19M23 32V13l7 5v14" fill="none" stroke="${c2}" stroke-width="2.6"/>`,
    leones: `<circle cx="20" cy="20" r="8" fill="none" stroke="${c2}" stroke-width="2.6"/><path d="M20 8v4M20 28v4M8 20h4M28 20h4M11.5 11.5l2.8 2.8M25.7 25.7l2.8 2.8M28.5 11.5l-2.8 2.8M14.3 25.7l-2.8 2.8" stroke="${c2}" stroke-width="2.2"/>`,
    puerto: `<path d="M9 16c4-3 7 3 11 0s7 3 11 0M9 24c4-3 7 3 11 0s7 3 11 0M9 32c4-3 7 3 11 0s7 3 11 0" fill="none" stroke="${c2}" stroke-width="2.4"/>`,
    "shield-diamond": `<path d="M20 9l9 11-9 11L11 20z" fill="none" stroke="${c2}" stroke-width="2.6"/><circle cx="20" cy="20" r="3" fill="${c2}"/>`,
    "shield-circle": `<circle cx="20" cy="20" r="9" fill="none" stroke="${c2}" stroke-width="2.6"/><circle cx="20" cy="20" r="3.2" fill="${c2}"/>`,
    "shield-triangle": `<path d="M20 10l11 20H9z" fill="none" stroke="${c2}" stroke-width="2.6" stroke-linejoin="round"/>`,
    "shield-chevron": `<path d="M10 16l10-7 10 7M10 25l10-7 10 7" fill="none" stroke="${c2}" stroke-width="2.8" stroke-linecap="round"/>`,
    "shield-diagonal": `<path d="M9 31L31 9" stroke="${c2}" stroke-width="5"/><path d="M9 20L20 9M20 31l11-11" stroke="${c2}" stroke-width="2" opacity=".65"/>`,
    "shield-stripes": `<path d="M15 8v28M25 8v28" stroke="${c2}" stroke-width="4.5"/>`,
    "shield-cross": `<path d="M20 9v24M9 20h22" stroke="${c2}" stroke-width="4.5"/>`,
    "shield-wave": `<path d="M9 16c4-3 7 3 11 0s7 3 11 0M9 25c4-3 7 3 11 0s7 3 11 0" fill="none" stroke="${c2}" stroke-width="2.6"/>`,
  }[team.shield] || `<circle cx="20" cy="20" r="7" fill="${c2}"/>`;
  return `<span class="shield ${cls}" role="img" aria-label="Escudo de ${esc(team.name)}"><svg viewBox="0 0 40 44" aria-hidden="true"><path d="M20 2l16 5v14c0 10-7 17-16 21C11 38 4 31 4 21V7z" fill="${c1}" stroke="${c2}" stroke-width="1.6"/>${pat}</svg></span>`;
}
function leagueLogo(cls = "") {
  const L = S.league;
  if (L.logoData) return `<span class="shield ${cls}"><img src="${L.logoData}" alt="Logo de ${esc(L.name)}" style="width:100%;height:100%;object-fit:cover;border-radius:inherit"></span>`;
  return `<span class="shield ${cls}" role="img" aria-label="Logo de ${esc(L.name)}"><svg viewBox="0 0 40 44" aria-hidden="true"><path d="M20 2l16 5v14c0 10-7 17-16 21C11 38 4 31 4 21V7z" fill="${L.colors.primary}" stroke="${L.colors.accent}" stroke-width="1.6"/><circle cx="20" cy="19" r="7.5" fill="none" stroke="#f5f5f0" stroke-width="1.8"/><path d="M20 15.5l3.3 2.4-1.3 3.9h-4l-1.3-3.9z" fill="${L.colors.accent}"/></svg></span>`;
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
function nextMatches(n = 4) {
  const today = new Date().toISOString().slice(0, 10);
  return S.matches.filter((m) => m.status !== "played" && m.dateISO >= today)
    .sort((a, b) => (a.dateISO + a.time).localeCompare(b.dateISO + b.time)).slice(0, n);
}
function lastResults(n = 4) {
  return S.matches.filter((m) => m.status === "played")
    .sort((a, b) => (b.dateISO + b.time).localeCompare(a.dateISO + a.time)).slice(0, n);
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
function shade(hex, f) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || "");
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((x) => Math.max(0, Math.min(255, Math.round(x * f))));
  return "#" + ch.map((x) => x.toString(16).padStart(2, "0")).join("");
}
function applyLeagueColors() {
  const r = document.documentElement.style;
  const light = document.documentElement.dataset.theme === "light";
  r.setProperty("--league", S.league.colors.primary);
  r.setProperty("--league-ink", contrastInk(S.league.colors.primary));
  // En claro el acento se oscurece para que el texto dorado cumpla contraste AA con sol.
  r.setProperty("--gold", light ? shade(S.league.colors.accent, 0.58) : S.league.colors.accent);
  r.setProperty("--accent", S.league.colors.accent);
}
function themePref() { return localStorage.getItem(LS_THEME) || "auto"; }
function applyTheme(pref) {
  localStorage.setItem(LS_THEME, pref);
  const dark = pref === "dark" || (pref === "auto" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document.documentElement.dataset.themePref = pref;
  document.querySelector('meta[name="theme-color"]').content = dark ? "#071a12" : "#f4f1e8";
}
function themeControl() {
  const p = themePref();
  return `<div class="segmented" role="group" aria-label="Tema de la app">
    ${[["auto", "Automático"], ["light", "Claro"], ["dark", "Oscuro"]].map(([v, l]) =>
      `<button class="seg ${p === v ? "active" : ""}" data-action="theme" data-v="${v}">${l}</button>`).join("")}
  </div>`;
}

/* ---------- marco: barra superior, menú lateral (computadora) y barra inferior (celular) ---------- */
function navFor(ctx) {
  if (ctx === "org") return [
    ["/org", "Inicio", "home"], ["/org/partidos", "Partidos", "calendar"], ["/org/equipos", "Equipos", "shield"],
    ["/org/jugadores", "Jugadores", "users"], ["/org/mas", "Más", "more"]];
  if (ctx === "delegado") return [
    ["/delegado", "Mi equipo", "shield"], ["/delegado/asistencia", "Asistencia", "check"],
    ["/delegado/plantel", "Plantel", "users"], ["/delegado/cuentas", "Cuentas", "money"]];
  if (ctx === "jugador") return [
    ["/jugador", "Inicio", "home"], ["/jugador/credencial", "Credencial", "card"], ["/liga", "La liga", "ball"]];
  if (ctx === "public") return [
    ["/liga", "Inicio", "home"], ["/liga/calendario", "Calendario", "calendar"], ["/liga/tabla", "Tabla", "table"],
    ["/liga/goleo", "Goleo", "trophy"], ["/liga/info", "Info", "info"]];
  return [["/", "Inicio", "home"], ["/liga", "Liga de ejemplo", "ball"], ["/entrar", "Entrar", "user"]];
}
function layout(ctx, title, body, opts = {}) {
  const route = currentRoute();
  const nav = navFor(ctx);
  const isActive = (h) => route === h || (h !== "/" && h !== "/liga" && route.startsWith(h + "/")) || (h === "/liga" && route === "/liga");
  const exampleTag = S.example ? `<span class="example-tag">Liga de ejemplo</span>` : "";
  const previewBar = ui.preview ? `<div class="offline-bar">Estás viendo como ${esc(ui.preview)}. <a href="#/org/mas" data-action="exit-preview">Volver al panel</a></div>` : "";
  return `
  <aside class="sidebar">
    <a class="side-brand" href="#/">${leagueLogo("sm")}<span><strong class="display">${esc(APP_NAME)}</strong><small>${esc(S.league.name)}</small></span></a>
    <nav class="side-nav">${nav.map(([h, l, i]) => `<a class="nav-item ${isActive(h) ? "active" : ""}" href="#${h}">${icon(i)}<span>${l}</span></a>`).join("")}</nav>
    <div class="side-foot">${exampleTag}${themeControl()}</div>
  </aside>
  <div class="main">
    <header class="topbar">
      ${opts.back ? `<a class="back-link" href="#${opts.back}" aria-label="Regresar">${icon("back")}</a>` : ""}
      <div class="topbar-title"><h1 class="display">${esc(title)}</h1>${opts.sub ? `<p>${esc(opts.sub)}</p>` : ""}</div>
      ${exampleTag}
    </header>
    ${previewBar}
    <div id="offline-slot">${navigator.onLine ? "" : `<div class="offline-bar">Sin señal. Estás viendo la copia guardada en tu celular.</div>`}</div>
    <main class="content">${body}</main>
    <nav class="bottom-nav">${nav.map(([h, l, i]) => `<a class="nav-item ${isActive(h) ? "active" : ""}" href="#${h}">${icon(i)}<span>${l}</span></a>`).join("")}</nav>
  </div>`;
}
function fixtureCard(m, opts = {}) {
  const h = teamById(m.homeId), a = teamById(m.awayId);
  if (!h || !a) return "";
  const played = m.status === "played";
  const cross = isCrossCategory(m, teamsMap());
  return `<a class="fixture card" href="#/liga/partido/${m.id}">
    <div class="fixture-meta"><span>${esc(m.round)} · ${esc(fmtDateShort(m.dateISO))} · ${esc(m.time)}</span><span>${esc(m.venue)}</span></div>
    <div class="fixture-teams">
      <span class="fixture-team">${shieldSVG(h)}<span>${esc(h.name)}</span></span>
      ${played ? `<span class="score"><span class="score-num">${m.homeGoals}</span><span class="score-sep">–</span><span class="score-num">${m.awayGoals}</span></span>`
               : `<span class="fixture-vs">vs</span>`}
      <span class="fixture-team">${shieldSVG(a)}<span>${esc(a.name)}</span></span>
    </div>
    ${cross ? `<div class="fixture-meta"><span class="badge gold">Partido entre categorías ${esc(h.category)} y ${esc(a.category)}</span>${m.pointsOverride ? `<span class="badge">Puntos repartidos: ${m.pointsOverride.home}–${m.pointsOverride.away}</span>` : ""}</div>` : ""}
    ${opts.note ? `<p class="hint">${esc(opts.note)}</p>` : ""}
  </a>`;
}
function emptyState(title, text, actionHtml = "") {
  return `<div class="empty card"><h2 class="display">${esc(title)}</h2><p class="muted">${esc(text)}</p>${actionHtml}</div>`;
}

/* ---------- entrada del producto + selector de demo (solo antes de entrar) ---------- */
function viewEntrada() {
  const top3 = standings().slice(0, 3);
  const next = nextMatches(2);
  const body = `
  <section class="hero">
    <div class="hero-3d" data-hero-3d role="img" aria-label="Escudo de ${esc(APP_NAME)} en tres dimensiones">
      <div class="hero-3d-fallback">${leagueLogo("lg")}</div>
    </div>
    <h2 class="display hero-title">${esc(APP_NAME)}</h2>
    <p class="hero-tag">${esc(APP_TAGLINE)}</p>
    <div class="hero-actions">
      <a class="btn btn-primary btn-block" href="#/liga">Ver liga de ejemplo</a>
      <a class="btn btn-ghost btn-block" href="#/crear">Crear mi liga</a>
      <p class="hint center">Crear tu liga en esta fase es en modo de prueba: se guarda solo en este celular.</p>
    </div>
  </section>
  <section class="phone-preview" aria-label="Vista real de la app">
    <div class="section-head"><h3 class="section-title display">${esc(S.league.name)}</h3>${S.example ? `<span class="example-tag">Liga de ejemplo</span>` : ""}</div>
    <p class="muted small">Torneo ${esc(S.tournament.name)} · Fútbol ${S.tournament.format} · ${esc(S.league.days)}</p>
    ${next.map((m) => fixtureCard(m)).join("") || emptyState("Sin partidos próximos", "Cuando el organizador genere el calendario, aquí se verá la próxima jornada.")}
    <div class="card card-flat">
      <h4 class="section-title">Primeros lugares</h4>
      ${top3.map((r) => `<div class="list-row"><span class="pos ${r.pos === 1 ? "pos-first" : ""}">${r.pos}</span>${shieldSVG(teamById(r.id), "sm")}<span class="list-main"><span class="list-title">${esc(r.name)}</span></span><strong class="pts">${r.pts} pts</strong></div>`).join("")}
      <a class="btn btn-ghost btn-block" href="#/liga/tabla">Ver tabla completa</a>
    </div>
  </section>
  <section class="card">
    <h3 class="section-title display">Entrar</h3>
    <p class="muted">La página de la liga se ve sin cuenta. Tu cuenta solo hace falta para organizar, ser delegado o confirmar que vas a jugar.</p>
    <a class="btn btn-google btn-block" href="#/entrar">${icon("google", 24)}Continuar con Google</a>
    <a class="btn btn-ghost btn-block" href="#/entrar?via=correo">Entrar con correo</a>
    <p class="hint center">Si te invitaron por enlace, ese enlace ya sabe tu papel: no tienes que elegir nada.</p>
  </section>
  ${S.example ? `<section class="card demo-box">
    <h3 class="section-title display">Ver la liga de ejemplo como…</h3>
    <p class="muted small">Selector de demostración para enseñar la app. En una liga real no existe: cada quien entra a lo suyo.</p>
    <div class="demo-grid">
      <button class="btn btn-ghost" data-action="demo-role" data-role="public">Visitante</button>
      <button class="btn btn-ghost" data-action="demo-role" data-role="org">Organizador</button>
      <button class="btn btn-ghost" data-action="demo-role" data-role="delegado">Delegado</button>
      <button class="btn btn-ghost" data-action="demo-role" data-role="jugador">Jugador</button>
    </div>
    <button class="btn btn-ghost btn-block" data-action="reset-demo">Reiniciar ejemplo</button>
    <div class="mt"><span class="label">Tema</span>${themeControl()}</div>
  </section>` : ""}`;
  return layout("entrada", APP_NAME, body, { sub: APP_TAGLINE });
}

/* ---------- página pública ---------- */
function publicHead(active) {
  const tabs = [["/liga", "Inicio"], ["/liga/calendario", "Calendario"], ["/liga/tabla", "Tabla"], ["/liga/goleo", "Goleo"], ["/liga/info", "Info"]];
  return `<section class="league-head">
    ${leagueLogo("xl")}
    <div><h2 class="display league-name">${esc(S.league.name)}</h2>
    <p class="muted">Torneo ${esc(S.tournament.name)} · Fútbol ${S.tournament.format} · ${esc(S.league.days)} · ${esc(S.league.venue)}</p></div>
  </section>
  <nav class="tabs">${tabs.map(([h, l]) => `<a class="tab ${active === l ? "active" : ""}" href="#${h}">${l}</a>`).join("")}</nav>`;
}
function viewPublicaInicio() {
  const next = nextMatches(4), last = lastResults(4), top3 = standings().slice(0, 3);
  const body = `${publicHead("Inicio")}
  <div class="section-head"><h3 class="section-title display">Próxima jornada</h3>
  ${shareBtn("Compartir", `Próxima jornada de ${S.league.name}`, "/liga", "btn btn-wa btn-sm")}</div>
  ${next.length ? next.map((m) => fixtureCard(m)).join("") : emptyState("Sin partidos próximos", "El organizador todavía no genera la siguiente jornada.")}
  <h3 class="section-title display mt">Últimos resultados</h3>
  ${last.length ? last.map((m) => fixtureCard(m)).join("") : emptyState("Todavía no hay resultados", "Cuando se capture el primer marcador, aparecerá aquí.")}
  <div class="section-head mt"><h3 class="section-title display">Primeros lugares</h3><a href="#/liga/tabla">Tabla completa</a></div>
  <div class="card card-flat">${top3.map((r) => `<div class="list-row"><span class="pos ${r.pos === 1 ? "pos-first" : ""}">${r.pos}</span>${shieldSVG(teamById(r.id), "sm")}<span class="list-main"><span class="list-title">${esc(r.name)}</span><span class="list-sub">Categoría ${esc(r.category || "—")} · ${r.pj} jugados</span></span><strong class="pts">${r.pts} pts</strong></div>`).join("")}</div>`;
  return layout("public", S.league.name, body, { sub: "Página pública · sin cuenta" });
}
function viewCalendario() {
  const rounds = [...new Set(S.matches.map((m) => m.round))];
  let list = S.matches.slice().sort((a, b) => (a.dateISO + a.time).localeCompare(b.dateISO + b.time));
  if (ui.calTeam) list = list.filter((m) => m.homeId === ui.calTeam || m.awayId === ui.calTeam);
  if (ui.calRound) list = list.filter((m) => m.round === ui.calRound);
  const body = `${publicHead("Calendario")}
  <div class="row wrap-gap">
    <label class="field grow"><span class="label">Equipo</span>
      <select class="select" data-change="cal-team"><option value="">Todos los equipos</option>
      ${S.teams.map((t) => `<option value="${t.id}" ${ui.calTeam === t.id ? "selected" : ""}>${esc(t.name)}</option>`).join("")}</select></label>
    <label class="field grow"><span class="label">Jornada</span>
      <select class="select" data-change="cal-round"><option value="">Todas</option>
      ${rounds.map((r) => `<option ${ui.calRound === r ? "selected" : ""}>${r}</option>`).join("")}</select></label>
  </div>
  ${shareBtn("Compartir calendario por WhatsApp", `Calendario de ${S.league.name}`, "/liga/calendario", "btn btn-wa btn-block")}
  <div class="mt">${list.length ? list.map((m) => fixtureCard(m)).join("") : emptyState("Sin partidos con ese filtro", "Prueba con otro equipo u otra jornada.")}</div>`;
  return layout("public", "Calendario", body, { sub: S.league.name });
}
function viewTabla() {
  const cats = S.tournament.categories || [];
  const rows = standings(ui.tablaCat || null);
  const body = `${publicHead("Tabla")}
  <div class="section-head"><h3 class="section-title display">Tabla de posiciones</h3>
  ${shareBtn("Compartir tabla", `Tabla de ${S.league.name}`, "/liga/tabla", "btn btn-wa btn-sm")}</div>
  ${cats.length ? `<div class="segmented" role="group" aria-label="Categoría">
    <button class="seg ${!ui.tablaCat ? "active" : ""}" data-action="tabla-cat" data-v="">General</button>
    ${cats.map((c) => `<button class="seg ${ui.tablaCat === c.id ? "active" : ""}" data-action="tabla-cat" data-v="${c.id}">${esc(c.name)}</button>`).join("")}
  </div>
  <p class="hint">Hay partidos entre categorías: cuentan según lo que configuró el organizador${S.tournament.crossPoints === "manual" ? " (reparto manual de puntos, con motivo)" : ""}.</p>` : ""}
  <div class="table-wrap card card-flat"><table class="table">
    <thead><tr><th>#</th><th class="left">Equipo</th><th>PJ</th><th>DIF</th><th>PTS</th></tr></thead>
    <tbody>${rows.map((r) => `
      <tr class="rowlink" data-action="tabla-row" data-v="${r.id}" tabindex="0" aria-expanded="${ui.expandedRow === r.id}">
        <td><span class="pos ${r.pos === 1 ? "pos-first" : ""}">${r.pos}</span></td>
        <td class="left"><span class="row team-cell">${shieldSVG(teamById(r.id), "sm")}<span>${esc(r.name)}${!ui.tablaCat && r.category ? `<small class="muted"> · ${esc(r.category)}</small>` : ""}</span></span></td>
        <td>${r.pj}</td><td>${r.dg > 0 ? "+" + r.dg : r.dg}</td><td class="pts">${r.pts}</td></tr>
      ${ui.expandedRow === r.id ? `<tr class="row-detail"><td colspan="5">Ganados ${r.g} · Empatados ${r.e} · Perdidos ${r.p} · Goles ${r.gf} a favor, ${r.gc} en contra${r.crossPlayed ? ` · ${r.crossPlayed} partido(s) entre categorías` : ""}</td></tr>` : ""}`).join("")}
    </tbody></table></div>
  <p class="hint">Toca un equipo para ver ganados, empatados, perdidos y goles. En la tabla se ven los nombres de todos; el interior de cada equipo solo lo ve su gente.</p>`;
  return layout("public", "Tabla", body, { sub: S.league.name });
}
function viewGoleo() {
  const list = scorersList();
  const first = list[0], rest = list.slice(1, 10);
  const body = `${publicHead("Goleo")}
  <div class="section-head"><h3 class="section-title display">Goleadores</h3>
  ${shareBtn("Compartir goleo", `Goleo de ${S.league.name}`, "/liga/goleo", "btn btn-wa btn-sm")}</div>
  ${first ? `<section class="scorer-hero card">
      <span class="scorer-rank display">1º</span>
      <span class="avatar lg">${esc(publicName(first.player).split(" ").map((w) => w[0]).slice(0, 2).join(""))}</span>
      <div class="list-main"><h4 class="display scorer-name">${esc(publicName(first.player))}</h4>
      <p class="muted">${shieldSVG(teamById(first.teamId), "sm")} ${esc(first.team)}</p></div>
      <div class="center"><div class="goals-big display">${first.goals}</div><div class="muted small">goles</div></div>
    </section>
    <div class="card card-flat list">${rest.map((s, i) => `
      <div class="list-row"><span class="pos">${i + 2}</span><span class="avatar">${esc(publicName(s.player).split(" ").map((w) => w[0]).slice(0, 2).join(""))}</span>
      <span class="list-main"><span class="list-title">${esc(publicName(s.player))}</span><span class="list-sub">${esc(s.team)}</span></span>
      <strong class="pts">${s.goals}</strong></div>`).join("")}</div>`
    : emptyState("Todavía no hay goles", "Cuando se capturen resultados con goleadores, aquí saldrá la lista.")}
  <p class="hint">${S.league.privacy.minors ? "Esta liga tiene menores: no se publican nombres." : S.league.privacy.scorers === "full" ? "Nombres completos, como lo configuró la liga." : "Nombres protegidos, como lo configuró la liga."}</p>`;
  return layout("public", "Goleo", body, { sub: S.league.name });
}
function viewInfo() {
  const L = S.league;
  const body = `${publicHead("Info")}
  <section class="card"><h3 class="section-title display">Días y sedes</h3>
    <p>${esc(L.days)} · ${esc(L.venue)}</p><p class="muted">${esc(L.info || "")}</p></section>
  <section class="card"><h3 class="section-title display">Cómo inscribirse</h3>
    <p>Habla con el organizador por WhatsApp y te manda el enlace de tu equipo. No necesitas crear cuenta para ver la liga.</p>
    ${L.whatsapp ? `<a class="btn btn-wa btn-block" target="_blank" rel="noopener" href="https://wa.me/${esc(L.whatsapp)}?text=${encodeURIComponent("Hola, quiero inscribir un equipo en " + L.name)}">${icon("whatsapp")}WhatsApp al organizador</a>`
                 : shareBtn("Compartir esta liga por WhatsApp", `Liga ${L.name} en ${APP_NAME}`, "/liga/info", "btn btn-wa btn-block")}</section>
  <section class="card"><h3 class="section-title display">Reglamento</h3><p class="pre">${esc(L.rules || "El organizador todavía no publica el reglamento.")}</p></section>
  <section class="card"><h3 class="section-title display">Tema de la app</h3>${themeControl()}
    <p class="hint">Automático sigue el modo claro u oscuro de tu celular.</p></section>`;
  return layout("public", "Información", body, { sub: S.league.name });
}
function viewPartido(id) {
  const m = matchById(id);
  if (!m) return layout("public", "Partido", emptyState("Ese partido no existe", "Puede que el enlace esté incompleto.", `<a class="btn btn-primary" href="#/liga/calendario">Ver calendario</a>`));
  const h = teamById(m.homeId), a = teamById(m.awayId);
  const goals = (m.events || []).filter((e) => e.kind === "goal").sort((x, y) => (x.minute || 0) - (y.minute || 0));
  const cards = (m.events || []).filter((e) => e.kind !== "goal").sort((x, y) => (x.minute || 0) - (y.minute || 0));
  const evName = (e) => publicName(e.player || (playerById(e.playerId) || {}).name || "Jugador");
  const body = `
  <section class="card match-hero">
    <p class="center muted">${esc(m.round)} · ${esc(fmtDate(m.dateISO))} · ${esc(m.time)} · ${esc(m.venue)}</p>
    <div class="fixture-teams big">
      <span class="fixture-team">${shieldSVG(h, "xl")}<span>${esc(h.name)}</span><small class="muted">Categoría ${esc(h.category || "—")}</small></span>
      ${m.status === "played" ? `<span class="score"><span class="score-num">${m.homeGoals}</span><span class="score-sep">–</span><span class="score-num">${m.awayGoals}</span></span>` : `<span class="fixture-vs display">vs</span>`}
      <span class="fixture-team">${shieldSVG(a, "xl")}<span>${esc(a.name)}</span><small class="muted">Categoría ${esc(a.category || "—")}</small></span>
    </div>
    <p class="center">${m.status === "played" ? `<span class="badge gold">Final</span>` : `<span class="badge">Por jugarse</span>`}
    ${isCrossCategory(m, teamsMap()) ? `<span class="badge">Entre categorías</span>` : ""}</p>
    ${m.pointsOverride ? `<p class="hint center">Puntos repartidos por el organizador: ${esc(h.short)} ${m.pointsOverride.home} · ${esc(a.short)} ${m.pointsOverride.away}. Motivo: ${esc(m.pointsOverride.reason)}</p>` : ""}
  </section>
  ${goals.length ? `<section class="card"><h3 class="section-title display">Goles</h3>
    ${goals.map((e) => `<div class="list-row">${shieldSVG(teamById(e.teamId), "sm")}<span class="list-main"><span class="list-title">${esc(evName(e))}</span><span class="list-sub">${esc(teamById(e.teamId).name)}</span></span><strong>${e.minute ? e.minute + "'" : ""}</strong></div>`).join("")}</section>` : ""}
  ${cards.length ? `<section class="card"><h3 class="section-title display">Tarjetas</h3>
    ${cards.map((e) => `<div class="list-row"><span class="card-chip ${e.kind}"></span><span class="list-main"><span class="list-title">${esc(evName(e))}</span><span class="list-sub">${e.kind === "red" ? "Roja" : "Amarilla"} · ${esc(teamById(e.teamId).name)}</span></span><strong>${e.minute ? e.minute + "'" : ""}</strong></div>`).join("")}</section>` : ""}
  ${m.status === "played"
    ? shareBtn("Compartir resultado", `${h.name} ${m.homeGoals}–${m.awayGoals} ${a.name} · ${S.league.name}`, "/liga/partido/" + m.id, "btn btn-wa btn-block")
    : shareBtn("Compartir partido", `${h.name} vs ${a.name}, ${fmtDateShort(m.dateISO)} ${m.time} en ${m.venue} · ${S.league.name}`, "/liga/partido/" + m.id, "btn btn-wa btn-block")}`;
  return layout("public", "Ficha del partido", body, { sub: S.league.name, back: "/liga/calendario" });
}

/* ---------- entrar / invitaciones ---------- */
function viewEntrar(params) {
  const via = params.get("via");
  const body = `<section class="hero login-hero">
    <div class="hero-badge">${leagueLogo("lg")}</div>
    <h2 class="display hero-title">${esc(APP_NAME)}</h2>
    <p class="hero-tag">${esc(APP_TAGLINE)}</p>
    <div class="pitch-photo" aria-hidden="true"><span class="pitch-photo-line"></span></div>
    ${via === "correo" ? `
    <form data-form="login-email" class="card form-card">
      <label class="field"><span class="label">Correo</span><input class="input" name="email" type="email" required autocomplete="email" placeholder="tu@correo.com"></label>
      <label class="field"><span class="label">Contraseña</span><input class="input" name="password" type="password" required autocomplete="current-password"></label>
      <button class="btn btn-primary btn-block" type="submit">Entrar con correo</button>
      <p class="hint center">Modo de prueba: entra como organizador de la liga de ejemplo.</p>
    </form>` : `
    <button class="btn btn-google btn-block" data-action="login-google">${icon("google", 24)}Continuar con Google</button>
    <p class="hint center">Entra en un toque</p>
    <a class="btn btn-ghost btn-block" href="#/entrar?via=correo">Entrar con correo</a>`}
    ${SMS_AUTH_ENABLED ? "" : `<p class="hint center">Entrar con celular y código por SMS está preparado pero apagado por ahora.</p>`}
    <p class="hint center">En esta fase la entrada es de prueba y se guarda solo en este celular. La cuenta real llega en la siguiente fase.</p>
  </section>`;
  return layout("entrada", "Entrar", body, { back: "/" });
}
function viewInvitacion(role, teamId) {
  const t = teamById(teamId);
  if (!t) return layout("entrada", "Invitación", emptyState("Ese enlace no es válido", "Pide a tu delegado u organizador que te lo mande de nuevo."));
  const body = `<section class="card center-card">
    ${shieldSVG(t, "xl")}
    <h2 class="display">${esc(t.name)}</h2>
    <p class="muted">Te invitaron como <strong>${role === "delegado" ? "delegado" : "jugador"}</strong> en ${esc(S.league.name)}. El enlace ya sabe tu papel.</p>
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
    <p class="muted">Tu solicitud para <strong>${esc(t ? t.name : S.league.name)}</strong> ya llegó. Cuando el organizador la apruebe, entras directo a tu papel.</p>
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
    admins: [{ id: "admin-1", name: "Tú (organizador)", role: "super", perms: ["equipos", "torneos", "calendario", "resultados", "sanciones", "finanzas", "registro", "ajustes"] }],
    audit: [],
  };
  save(); setSession({ role: "org", name: "Organizador" }); wizard = { ...w, step: 4 };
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
    <p class="muted">Panel del organizador · Torneo ${esc(S.tournament.name)}</p></div></section>
  <h3 class="section-title display">Te falta hoy</h3>
  <div class="card card-flat list">
    ${cap.length ? row("/org/partidos", "clipboard", `Capturar ${cap.length} ${cap.length===1?"resultado":"resultados"}`, `${cap[0].round} ya se jugó`, String(cap.length)) : ""}
    ${pendingPlayers.length ? row("/org/jugadores", "users", `Aprobar ${pendingPlayers.length} ${pendingPlayers.length===1?"jugador":"jugadores"}`, "Esperan tu revisión uno por uno", String(pendingPlayers.length)) : ""}
    ${openObj.length ? row("/org/sanciones", "alert", `Resolver ${openObj.length} ${openObj.length===1?"objeción":"objeciones"}`, openObj.map((o) => (teamById(o.teamId) || {}).name).join(", "), String(openObj.length)) : ""}
    ${debt.length ? row("/org/cobros", "money", `${debt.length} ${debt.length===1?"equipo":"equipos"} con saldo`, "Recordatorio listo para WhatsApp", money(debt.reduce((s, t) => s + t.balance, 0))) : ""}
    ${!cap.length && !pendingPlayers.length && !openObj.length && !debt.length ? `<div class="list-row">${icon("check")}<span class="list-main"><span class="list-title">Nada pendiente</span><span class="list-sub">Todo al día. A jugar.</span></span></div>` : ""}
  </div>
  <div class="kpi-grid">
    <a class="kpi card" href="#/org/equipos"><span class="kpi-num display">${S.teams.length}</span><span class="kpi-label">Equipos inscritos</span></a>
    <a class="kpi card" href="#/org/jugadores"><span class="kpi-num display">${S.players.filter((p) => p.status === "approved").length}</span><span class="kpi-label">Jugadores registrados</span></a>
    <a class="kpi card" href="#/org/cobros"><span class="kpi-num display">${debt.length}</span><span class="kpi-label">Pagos pendientes</span></a>
    <a class="kpi card" href="#/org/sanciones"><span class="kpi-num display">${susp.length}</span><span class="kpi-label">Suspensiones vigentes</span></a>
  </div>
  <div class="section-head mt"><h3 class="section-title display">Próxima jornada</h3>
  ${shareBtn("Compartir jornada", `Próxima jornada de ${S.league.name}`, "/liga", "btn btn-wa btn-sm")}</div>
  ${next.length ? next.map((m) => fixtureCard(m)).join("") : emptyState("Sin partidos próximos", "Genera el calendario desde Partidos → Torneo.", `<a class="btn btn-primary" href="#/org/torneo">Ir al torneo</a>`)}`;
  return layout("org", "Panel de la liga", body, { sub: S.league.name });
}
function viewOrgPartidos() {
  const cap = pendingCapture();
  const rounds = [...new Set(S.matches.map((m) => m.round))];
  const body = `
  <div class="row wrap-gap">
    <a class="btn btn-primary grow" href="#/org/torneo">${icon("trophy")}Torneo y calendario</a>
    ${shareBtn("Compartir jornada", `Jornada de ${S.league.name}`, "/liga/calendario", "btn btn-wa grow")}
  </div>
  ${cap.length ? `<h3 class="section-title display mt">Por capturar</h3>
    ${cap.map((m) => `<div class="card"><div class="fixture-meta"><span>${esc(m.round)} · ${esc(fmtDateShort(m.dateISO))} · ${esc(m.time)}</span><span>${esc(m.venue)}</span></div>
      <div class="fixture-teams"><span class="fixture-team">${shieldSVG(teamById(m.homeId))}<span>${esc(teamById(m.homeId).name)}</span></span>
      <span class="fixture-vs">vs</span>
      <span class="fixture-team">${shieldSVG(teamById(m.awayId))}<span>${esc(teamById(m.awayId).name)}</span></span></div>
      <a class="btn btn-primary btn-block" href="#/org/capturar/${m.id}">Capturar resultado</a></div>`).join("")}` : ""}
  ${rounds.map((r) => `<h3 class="section-title display mt">${esc(r)}</h3>
    ${S.matches.filter((m) => m.round === r).map((m) => `
      <div class="card">${fixtureCard(m)}
      <a class="btn ${m.status === "played" ? "btn-ghost" : "btn-primary"} btn-block" href="#/org/capturar/${m.id}">${m.status === "played" ? "Corregir resultado" : "Capturar resultado"}</a></div>`).join("")}`).join("")}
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
      return `<span class="chip ${n ? "active" : ""}">#${p.number} ${esc(p.name.split(" ")[0])}${n ? ` ×${n}` : ""}
        <button class="chip-btn" data-action="draft-goal" data-team="${t.id}" data-player="${p.id}" aria-label="Gol de ${esc(p.name)}">+ Gol</button></span>`;
    }).join("")}</div></div>`;
  const body = `
  <p class="muted center">${esc(m.round)} · ${esc(fmtDate(m.dateISO))} · ${esc(m.time)} · ${esc(m.venue)}${cross ? ` · <span class="badge gold">Entre categorías ${esc(h.category)} y ${esc(a.category)}</span>` : ""}</p>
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
      <input class="input" value="${esc(draft.ovReason)}" data-input="ov-reason" placeholder="Ej. Acuerdo de delegados"></label>` : ""}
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
    <h2 class="display">${esc(h.name)} ${m.homeGoals}–${m.awayGoals} ${esc(a.name)}</h2>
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
      <span class="list-sub">${S.teams.filter((t) => t.category === c.id).length} equipo(s)</span></span></div>`).join("")}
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
    <div class="list-row">${shieldSVG(t)}
      <span class="list-main"><span class="list-title">${esc(t.name)}</span>
      <span class="list-sub">Categoría ${esc(t.category || "—")} · Delegado: ${esc(t.delegate || "—")} · ${S.players.filter((p) => p.teamId === t.id && p.status === "approved").length} jugadores</span></span>
      ${t.balance > 0 ? `<span class="badge warn">Debe ${money(t.balance)}</span>` : `<span class="badge ok">Al corriente</span>`}
      <a class="btn btn-ghost btn-sm" href="#/org/equipo/${t.id}">Abrir</a></div>`).join("")}</div>`
    : emptyState("Todavía no hay equipos", "Agrega el primero y mándale su enlace por WhatsApp.")}
  <section class="card"><h3 class="section-title display">Agregar equipo</h3>
    <form data-form="equipo">
      <label class="field"><span class="label">Nombre</span><input class="input" name="name" required maxlength="40" placeholder="Ej. Deportivo del Barrio"></label>
      <div class="row wrap-gap">
        <label class="field grow"><span class="label">Categoría</span><select class="select" name="category">
          ${(S.tournament.categories || []).map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join("")}</select></label>
        <label class="field grow"><span class="label">Delegado</span><input class="input" name="delegate" placeholder="Nombre"></label>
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
    <p class="muted">Categoría ${esc(t.category || "—")} · Delegado: ${esc(t.delegate || "—")} · Saldo: ${money(t.balance)}</p></div></section>
  <div class="row wrap-gap">
    ${shareBtn("Invitar delegado por WhatsApp", `Hola, eres el delegado de ${t.name} en ${S.league.name}. Entra aquí:`, "/invitacion/delegado/" + t.id, "btn btn-wa grow")}
    ${shareBtn("Enlace de registro de jugadores", `Regístrate en ${t.name} (${S.league.name}):`, "/registro/" + t.id, "btn btn-ghost grow")}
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
      <span class="list-sub">${esc(teamById(p.teamId).name)} · ${st.goals} gol(es)</span></span>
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
      <span class="list-sub">${m ? `${esc(m.round)} · ${esc(teamById(m.homeId).name)} vs ${esc(teamById(m.awayId).name)}` : ""}</span></span>
      <span class="badge ${o.status === "open" ? "warn" : "ok"}">${o.status === "open" ? "Abierta" : "Resuelta"}</span></div>
      <p>${esc(o.reason)}</p>
      ${o.response ? `<p class="muted">Respuesta: ${esc(o.response)}</p>` : ""}
      ${(o.history || []).map((h) => `<p class="hint">${esc(h)}</p>`).join("")}
      ${o.status === "open" ? `<form data-form="objecion-resolver" data-id="${o.id}">
        <label class="field"><span class="label">Resolución (obligatoria)</span>
        <textarea class="textarea" name="response" required placeholder="Qué se decidió y por qué"></textarea></label>
        <button class="btn btn-primary btn-block" type="submit">Resolver objeción</button></form>` : ""}
    </section>`; }).join("") : emptyState("Sin objeciones", "Cuando un delegado presente una, aparecerá aquí.")}
  <h3 class="section-title display mt">Sanciones</h3>
  ${S.sanctions.length ? `<div class="card card-flat list">${S.sanctions.map((s) => { const p = playerById(s.playerId); return `
    <div class="list-row"><span class="card-chip red"></span>
      <span class="list-main"><span class="list-title">${esc(p ? p.name : "")} · ${esc(teamById(s.teamId).name)}</span>
      <span class="list-sub">${esc(s.kind)} · ${esc(s.reason)}${s.until ? " · hasta " + esc(fmtDateShort(s.until)) : ""}</span></span>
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
      <span class="list-sub">Cuota ${money(t.fee || 0)} · Pagado ${money((t.fee || 0) - t.balance)}</span></span>
      ${t.balance > 0 ? `<span class="badge warn">Debe ${money(t.balance)}</span>` : `<span class="badge ok">Al corriente</span>`}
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
      <label class="field"><span class="label">WhatsApp del organizador (con lada, solo dígitos)</span>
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
      Puedes pedir que borren tus datos personales con el organizador.</p></details>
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
    <p class="muted small">Solo tú, como organizador, puedes previsualizar cómo lo ven los demás.</p>
    <div class="demo-grid">
      <button class="btn btn-ghost" data-action="preview" data-v="visitante">Visitante</button>
      <button class="btn btn-ghost" data-action="preview" data-v="delegado">Delegado</button>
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
    .sort((a, b) => (a.dateISO + a.time).localeCompare(b.dateISO + b.time))[0];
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
      <a class="kpi card" href="#/delegado/cuentas"><span class="kpi-num display">${money(t.balance)}</span><span class="kpi-label">Saldo del equipo</span></a>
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
      <span class="list-sub">${esc(p.position)} · ${st.goals} gol(es)</span></span>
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
  <p class="hint">Como delegado puedes marcar por otro jugador.</p>`;
  return layout("delegado", "Asistencia", body, { sub: t.name, back: "/delegado" });
}
function viewDelegadoObjecion() {
  const t = myTeam(); if (!t) return viewEntrar(new URLSearchParams());
  const mine = S.objections.filter((o) => o.teamId === t.id);
  const played = S.matches.filter((m) => m.status === "played" && (m.homeId === t.id || m.awayId === t.id));
  const body = `
  ${mine.map((o) => { const m = matchById(o.matchId); return `<section class="card">
    <div class="list-row"><span class="list-main"><span class="list-title">${m ? `${esc(m.round)} · ${esc(teamById(m.homeId).name)} vs ${esc(teamById(m.awayId).name)}` : "Partido"}</span>
    <span class="list-sub">${esc(o.reason)}</span></span>
    <span class="badge ${o.status === "open" ? "warn" : "ok"}">${o.status === "open" ? "En revisión" : "Resuelta"}</span></div>
    ${o.response ? `<p class="muted">Respuesta de la liga: ${esc(o.response)}</p>` : `<p class="hint">La liga todavía no responde.</p>`}
  </section>`; }).join("")}
  <section class="card"><h3 class="section-title display">Presentar objeción</h3>
    <form data-form="objecion">
      <label class="field"><span class="label">Partido</span><select class="select" name="matchId" required>
        ${played.map((m) => `<option value="${m.id}">${esc(m.round)} · ${esc(teamById(m.homeId).name)} ${m.homeGoals}–${m.awayGoals} ${esc(teamById(m.awayId).name)}</option>`).join("")}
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
    <div class="kpi card"><span class="kpi-num display">${money(t.fee || 0)}</span><span class="kpi-label">Cuota del torneo</span></div>
    <div class="kpi card"><span class="kpi-num display">${money(t.balance)}</span><span class="kpi-label">Saldo por pagar</span></div>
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
  ${susp ? `<div class="offline-bar">Tienes una suspensión vigente${susp.until ? " hasta el " + esc(fmtDate(susp.until)) : ""}. Habla con tu delegado.</div>` : ""}
  ${next ? `<h3 class="section-title display">Tu próximo partido</h3>${fixtureCard(next)}
    <div class="row">
      <button class="btn btn-big grow ${myAtt === "yes" ? "btn-primary" : "btn-ghost"}" data-action="attend" data-player="${p.id}" data-v="yes">${icon("check")}Voy</button>
      <button class="btn btn-big grow ${myAtt === "no" ? "btn-danger" : "btn-ghost"}" data-action="attend" data-player="${p.id}" data-v="no">${icon("x")}No voy</button>
    </div>
    <p class="hint center">${myAtt === "yes" ? "Confirmaste que vas. Nos vemos en la cancha." : myAtt === "no" ? "Marcaste que no vas. Tu delegado ya lo sabe." : "Confirma para que tu delegado arme la alineación."}</p>`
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
  if (!t) return layout("entrada", "Registro", emptyState("Ese enlace no es válido", "Pide a tu delegado el enlace de tu equipo."));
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
        Puedes pedir que borren tus datos personales con el organizador.</p></details>
      <label class="switch-row"><span>Acepto el aviso de privacidad</span><input type="checkbox" name="privacy" required></label>
      <button class="btn btn-primary btn-block" type="submit">Enviar mi registro</button>
    </form></section>`;
  return layout("entrada", "Registro de jugador", body, { back: "/liga" });
}
function viewRegistroListo() {
  return layout("entrada", "Registro enviado", `<section class="card center-card">${icon("check", 40)}
    <h2 class="display">Ya quedó tu registro</h2>
    <p class="muted">La liga lo revisa y tu delegado te avisa. Mientras tanto, mira la página pública sin cuenta.</p>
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
  $app.innerHTML = html;
  document.title = APP_NAME + " · " + S.league.name;
  window.scrollTo(0, 0);
  // Pieza 3D premium solo en la portada; en pantallas de trabajo no va.
  const stage3d = $app.querySelector("[data-hero-3d]");
  if (stage3d) mountHero3D(stage3d, S.league.colors);
  else unmountHero3D();
}
function go(hash) { if (location.hash === "#" + hash) render(); else location.hash = "#" + hash; }

function demoRole(role) {
  ui.preview = "";
  if (role === "public") { setSession(null); go("/liga"); }
  else if (role === "org") { setSession({ role: "org", name: "Organizador" }); go("/org"); }
  else if (role === "delegado") {
    const t = teamById("leones") || S.teams[0];
    setSession({ role: "delegado", teamId: t.id, name: t.delegate || "Delegado" }); go("/delegado");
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
  if (a === "theme") { applyTheme(v); render(); }
  else if (a === "demo-role") demoRole(el.dataset.role);
  else if (a === "reset-demo") confirmSheet("¿Reiniciar el ejemplo?", "Se borran los cambios que hiciste en la liga de ejemplo en este celular.", "Sí, reiniciar", () => { resetDemo(); toast("Ejemplo reiniciado."); go("/"); render(); });
  else if (a === "delete-account") confirmSheet("¿Borrar tu cuenta?", "Se cierra tu sesión y se eliminan los datos guardados en este celular. Esto no se puede deshacer.", "Sí, borrar mi cuenta", () => {
    try { localStorage.removeItem(LS_STATE); localStorage.removeItem(LS_SESSION); } catch (err) {}
    S = createDemoState(new Date()); save(); setSession(null); ui.preview = "";
    toast("Cuenta borrada de este celular."); go("/");
  });
  else if (a === "undo-reject") { if (lastRejected) { S.players.push(lastRejected); lastRejected = null; save(); toast("Registro recuperado."); render(); } }
  else if (a === "logout") { setSession(null); ui.preview = ""; go("/"); }
  else if (a === "login-google") { setSession({ role: "org", name: "Organizador" }); toast("Entrada de prueba como organizador."); go("/org"); }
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
  else if (a === "exit-preview") { e.preventDefault(); ui.preview = ""; setSession({ role: "org", name: "Organizador" }); go("/org/mas"); }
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
  if (kind === "login-email") { setSession({ role: "org", name: "Organizador" }); toast("Entrada de prueba como organizador."); go("/org"); }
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
  if (e.key === "Escape") document.getElementById("sheet-root").innerHTML = "";
});
/* ---------- arranque ---------- */
window.addEventListener("hashchange", render);
window.addEventListener("online", render);
window.addEventListener("offline", render);
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { if (themePref() === "auto") { applyTheme("auto"); render(); } });
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  navigator.serviceWorker.register("sw.js").catch(() => { /* sin service worker la app igual abre */ });
}
applyTheme(themePref());
render();
