// Solo en la versión de presentación (modo demo): deja en este navegador la liga con sus torneos ya cargados
// y tres accesos de prueba, para entrar como encargado de la liga, administrador de equipo o jugador.
import { mode, init } from "../cloud.js";
import { store } from "../util.js";
import { archivo, slug, SEMBRADO } from "./datos.js";
import { LIGA, ZONA, MUESTRA } from "../config.js";
import { sembrarHistorial } from "./semilla-historial.js";
import { semana } from "./jornadas-muestra.js";
// Retratos realistas de jugadores inventados (no son personas reales), a la medida de la pantalla; para imprimir, el mismo nombre con -hd.
export const FOTO = (k) => new URL(`../../data/clubs/muestra/fotos/${{ p1: "andres", p7: "gabo", p11: "luis" }[k] || k}.webp`, import.meta.url).href;

const K = "demo-db", EQ = { club_id: "muestra", team_id: "principal" };
export const ACCESOS = {
  liga: { id: "sr-u-liga", email: "encargado de la liga", ruta: (l) => `#/liga/${l}/inicio` },
  admin: { id: "sr-u-admin", email: "administrador de equipo", ruta: () => "#/muestra/principal/inicio" },
  jugador: { id: "sr-u-jugador", email: "jugador", ruta: () => "#/muestra/principal/inicio" },
};
const leer = () => { try { return JSON.parse(localStorage.getItem(K)) || {}; } catch (e) { return {}; } };
const guardar = (d) => { try { localStorage.setItem(K, JSON.stringify(d)); } catch (e) { /* sin almacenamiento */ } };

let sembrado = false; // ya se revisó en esta visita: no volver a leer toda la base en cada cambio de pantalla (eso trababa el toque)
export async function sembrar() {
  if (mode !== "demo" || !MUESTRA || sembrado) return;
  const L = await archivo(), d = leer();
  const VERSION = L.version + "+foto+historial+oficial+j5+cuenta+plantel+cred18+fotos+ine+goleo+" + semana(); if (d.semilla === VERSION) { sembrado = true; return; } // cada semana se vuelve a sembrar, con las jornadas al día
  const no = (k, f) => { d[k] = (d[k] || []).filter((x) => !f(x)); }, sr = (v) => String(v || "").startsWith(SEMBRADO), ya = new Date().toISOString();
  no("users", (x) => sr(x.id)); no("accounts", (x) => sr(x.user_id)); no("members", (x) => sr(x.user_id)); no("ladmins", (x) => x.league_id === L.id && sr(x.user_id));
  no("subs", (x) => x.subject_id === L.id); no("tourn", (x) => sr(x.id)); no("ttems", (x) => sr(x.tournament_id));
  const viejos = new Set((d.lmatches || []).filter((m) => sr(m.tournament_id)).map((m) => m.id)); no("mevents", (x) => viejos.has(x.match_id)); no("lmatches", (x) => viejos.has(x.id));
  Object.values(ACCESOS).forEach((a) => d.users.push({ id: a.id, email: a.email, pw: null }));
  d.accounts.push({ user_id: ACCESOS.liga.id, roles: ["league"] }, { user_id: ACCESOS.admin.id, roles: ["team"] }, { user_id: ACCESOS.jugador.id, roles: ["team"] });
  d.members.push({ ...EQ, user_id: ACCESOS.admin.id, player_id: "p1", display_name: "Andrés", role: "admin", status: "approved", created_at: ya }, { ...EQ, user_id: ACCESOS.jugador.id, player_id: "p7", display_name: "Gabo", role: "player", status: "approved", created_at: ya });
  d.leagues = (d.leagues || []); let lg = d.leagues.find((x) => x.id === L.id);
  if (!lg) { lg = { id: L.id, owner: ACCESOS.liga.id, created_at: ya, settings: {} }; d.leagues.push(lg); }
  lg.name = L.nombre; lg.settings = { public: { enabled: true, names: "full", details: true, chat: true, chat_daily: 100, tz: ZONA }, brand: { color: L.color, logo: LIGA.carpeta + "img/escudo.png" }, ...lg.settings };
  if (!lg.settings.signup) lg.settings.signup = { muestra: true, open: true, until: null, note: null };   // con aviso de privacidad de muestra (app/funciones/inscripcion.js)
  // Un aviso de privacidad de muestra, para que en la presentación se pueda recorrer el registro de un jugador (con su INE). La liga pone el suyo en Ajustes.
  if (!lg.settings.privacy) lg.settings.privacy = { notice: `Aviso de privacidad de muestra de ${L.nombre}. Es solo para la presentación: la liga pone el suyo en Ajustes, Privacidad.\n\nPedimos nombre, fecha de nacimiento y foto para registrar a cada jugador en su equipo, verificar su identidad en los partidos e imprimir su credencial. El celular puede leer el frente de la INE para llenar el nombre y la fecha; la foto de la INE no se guarda ni se envía, y no guardamos su número, la CURP, la clave de elector ni el domicilio. Solo anotamos que se revisó, cuándo y quién.`, contact: "La liga pone aquí su correo o teléfono", minors: false, version: 1, updated_at: ya, muestra: true };
  d.ladmins.push({ league_id: L.id, user_id: ACCESOS.liga.id, role: "owner", perms: ["*"], status: "active" });
  d.subs.push({ subject_type: "league", subject_id: L.id, plan_id: "league-plus", status: "active", source: "own", ends_at: null });
  // El equipo de muestra, dentro de la liga: un torneo solo para sus equipos (no sale en la página pública) con sus dos accesos ya registrados,
  // para recorrer el camino de la foto: el jugador la sube en su perfil y la liga la ve en su credencial.
  const TM = SEMBRADO + "muestra", pid = (n) => `00000000-0000-4000-8000-00000000000${n}`;
  no("lteams", (x) => sr(x.id)); no("lregs", (x) => sr(x.tournament_id)); no("rlk", (x) => x.club_id === EQ.club_id); no("lplayers", (x) => [pid(1), pid(7)].includes(x.id));
  d.lteams.push({ id: SEMBRADO + "lt", league_id: L.id, ...EQ, team_name: "Atlético Laureles", status: "approved", pro: false, requested_at: ya });
  d.tourn.push({ id: TM, league_id: L.id, status: "published", conf: { private: true, reg_close: new Date(Date.now() + 21 * 864e5).toLocaleDateString("en-CA", { timeZone: ZONA }) },   // fecha límite de credenciales: en 3 semanas, para ver «Juega con INE» en la mesa
     created_at: ya, updated_at: ya, name: "Copa Laureles", season: L.temporada, category: null, modality: 11, day: null, shift: null, fee: null, fee_note: null, rules: null, pts_win: 3, pts_draw: 1, pts_loss: 0, tiebreakers: ["dg", "gf", "h2h", "fairplay"], format: "league", groups: 0, advance: 2 });
  d.ttems.push({ base: null, id: TM + "-eq", tournament_id: TM, league_id: L.id, name: "Atlético Laureles", link_id: SEMBRADO + "lt", contact: null, status: "active", created_at: ya });
  [[1, "p1", "Andrés Salinas", "andres salinas", 1, "1994-04-12"], [7, "p7", "Gabo Duarte", "gabo duarte", 9, "1998-09-03"]].forEach(([n, mp, name, norm, number, birth_date]) => {
    // La foto que cada uno subió en su perfil del equipo (data/clubs/muestra/fotos): la misma sale en su credencial de la liga.
    d.lplayers.push({ id: pid(n), league_id: L.id, name, norm, birth_date, doc_id: null, doc_norm: null, photo_path: `${L.id}/${pid(n)}/muestra.webp#${FOTO(mp)}`, photo_src: "player", photo_new: null, status: "active", created_at: ya, updated_at: ya });
    d.lregs.push({ id: `a${n}000000-0000-4000-8000-00000000000${n}`, league_id: L.id, player_id: pid(n), tournament_id: TM, team_id: TM + "-eq", number, status: "active", via: "office", requested_by: ACCESOS.liga.id, decided_by: ACCESOS.liga.id, decided_at: ya, note: null, consent: null, created_at: ya });
    d.rlk.push({ league_id: L.id, player_id: pid(n), ...EQ, member_player: mp });
  });
  sembrarHistorial(d, { liga: L.id, TM, temporada: L.temporada, encargado: ACCESOS.liga.id });
  // Lo que el equipo de muestra ve de la liga: un suspendido y su cuenta. Todo dice que es de muestra.
  no("sanc", (x) => sr(x.id)); no("chg", (x) => sr(x.id)); no("mov", (x) => sr(x.id)); const deEq = { league_id: L.id, tournament_id: TM, team_id: TM + "-eq", status: "active", created_by: ACCESOS.liga.id, created_at: ya };
  d.sanc.push({ ...deEq, id: SEMBRADO + "sm1", player_id: (d.lplayers.find((x) => x.name === "Iker Ochoa") || {}).id || null, player: "Iker Ochoa", kind: "suspension", reason: "Tarjeta roja directa", evidence: null, matches: 2, points: null, amount: null, starts_on: null, ends_on: null, updated_at: ya });
  // La cuenta con la liga es la misma que el equipo lleva en data/clubs/muestra/teams/principal.json (finance.liga): debe $1,700 (credenciales para sus 18 jugadores).
  [["cm1", "Inscripción", 2500, 2500], ["cm2", "Credenciales", 1800, 600], ["cm3", "Depósito", 500, 0]].forEach(([k, concept, amount, pagado], i) => {
    d.chg.push({ ...deEq, id: SEMBRADO + k, concept, amount, due_on: null, sanction_id: null, void_reason: null });
    if (pagado) d.mov.push({ ...deEq, id: SEMBRADO + "pm" + (i + 1), charge_id: SEMBRADO + k, kind: "payment", concept: "Pago de " + concept.toLowerCase(), amount: pagado, method: "efectivo", paid_on: ya.slice(0, 10), note: null, void_reason: null });
  });
  // Una solicitud de inscripción de muestra.
  no("treq", (x) => sr(x.id)); d.treq.push({ id: SEMBRADO + "sq1", league_id: L.id, team_name: "Real Mirador", wants: L.torneos[0].nombre, contact_name: "Ramón Esparza", phone: "6640000000", note: "Solicitud de muestra.", status: "new", team_id: null, consent: null, decided_by: null, decided_at: null, created_at: ya });
  // En la base el último creado sale primero: se cargan al revés para conservar el orden de la liga.
  L.torneos.slice().reverse().forEach((t) => {
    const tid = SEMBRADO + t.id, eid = (n) => tid + "-" + slug(n), ko = (p) => t.formato === "knockout" || p.ronda != null;
    d.tourn.push({ id: tid, ref: t.id, league_id: L.id, status: "published", created_at: ya, updated_at: ya, name: t.nombre, season: L.temporada, category: null, modality: t.modalidad || 11, day: null, shift: null, fee: null, fee_note: null, rules: null, pts_win: 3, pts_draw: 1, pts_loss: 0, tiebreakers: ["dg", "gf", "h2h", "fairplay"], format: t.formato || "league", groups: 0, advance: 2 });
    (t.equipos || []).forEach((e) => { const n = e.nombre || e, b = ((t.tabla || {}).filas || []).find((f) => f.equipo === n && f.pj != null), gl = (t.goleo || []).filter((g) => g.equipo === n).map((g) => ({ player: g.jugador, goals: g.goles })); d.ttems.push({ base: b || gl.length ? { ...(b ? { pj: b.pj, g: b.g, e: b.e, p: b.p, gf: b.gf, gc: b.gc, pts: b.pts } : {}), ...(gl.length ? { goleo: gl } : {}) } : null, id: eid(n), tournament_id: tid, league_id: L.id, name: n, link_id: null, contact: null, status: "active", created_at: ya }); });
    (t.partidos || []).forEach((p, i) => { if (p.aparte) return; const f = p.gl != null, k = ko(p); d.lmatches.push({ id: tid + "-m" + i, tournament_id: tid, league_id: L.id, round: p.jornada || null, starts_at: p.fecha || null, venue: p.sede || null, home_id: eid(p.local), away_id: eid(p.visita), status: f ? "played" : p.estado || "scheduled", home_goals: f ? p.gl : null, away_goals: f ? p.gv : null, home_pens: p.pl ?? null, away_pens: p.pv ?? null, notes: [p.fecha ? "" : p.cuando, p.global ? "Global de la ida: " + p.global : ""].filter(Boolean).join(" · ") || null, stage: k ? "knockout" : "league", group_label: null, ko_round: k ? p.ronda || 1 : null, ko_slot: k ? p.llave ?? null : null, updated_at: ya }); });
  });
  // Una alineación ya puesta, para que el jugador vea la formación desde la primera vez.
  const KA = "app:muestra/principal:lineup"; try { if (!localStorage.getItem(KA)) localStorage.setItem(KA, JSON.stringify({ form: "4-3-3", slots: ["p7", "p9", "p6", "p5", "p11", "p4", "p3", "p13", "p2", "p10", "p1"] })); } catch (e) { /* sin almacenamiento */ }
  d.semilla = VERSION; guardar(d); sembrado = true;
}

// Entra con un acceso de prueba y va a su pantalla.
export async function entrarComo(rol) {
  const a = ACCESOS[rol]; if (mode !== "demo" || !a) return;
  await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))); // deja pintar el botón antes del trabajo pesado
  await init(); await sembrar(); const d = leer(); d.session = a.id; guardar(d);
  const L = await archivo(), r = a.ruta(L.id);
  if (location.hash === r) return window.__reload(); location.hash = r; window.__limpia && window.__limpia();
}

// Entra sin cambiar de pantalla (la revisión de credenciales).
export async function entrarSinMoverse(rol) { if (mode !== "demo") return; await init(); await sembrar(); const d = leer(); d.session = ACCESOS[rol].id; guardar(d); }

// Si ya entró en este aparato, la ruta de su panel (la app instalada abre directo ahí).
export function miPanel() {
  if (mode !== "demo") return store("mi-panel") || "";
  const d = leer(), a = Object.values(ACCESOS).find((x) => x.id === d.session);
  const l = ((d.leagues || [])[0] || {}).id;
  return !a || (a === ACCESOS.liga && !l) ? "" : a.ruta(l);
}
