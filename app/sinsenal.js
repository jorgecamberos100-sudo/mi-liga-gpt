// Cuentas reales sin señal. En la cancha se va el internet: con esto se sigue viendo lo último que este aparato abrió y se puede capturar.
//   · Lo que se lee de la base queda guardado en el aparato, separado por cuenta; sin señal se contesta con eso y se dice de qué hora es.
//   · Lo que se captura en la cancha (resultado, quién jugó, quién llegó con INE, la foto de la hoja, la alineación) queda en una lista «por subir»
//     y se sube solo al volver la señal. Si otra persona ya capturó ese partido, no se encima: se pregunta cuál se queda.
//   · Al cerrar la sesión se borra lo guardado. Lo que falte por subir se conserva hasta que esa misma cuenta vuelva a entrar.
// Lo que toca dinero, permisos o registros necesita señal: ahí la base decide en el momento.
// Solo trabaja con la base real; la versión de presentación ya vive completa en el aparato.
import { esc } from "./util.js";

// Lo que solo lee (tests/unit/test_sinsenal.mjs comprueba contra supabase/schema.sql que ninguna escriba datos de la liga).
export const LEE = new Set(("audit_view card_prefix chat_usage_today claimed delegate_registrations delegate_targets entitlement gate_matches gate_roster league_admins_list league_brand league_contract league_page league_rulebook " +
  "match_checkins_list match_ready match_roster my_history my_leagues my_teams photo_rosters player_doubts player_history privacy_state public_league public_page_state public_tournament recent_merges registration_rules " +
  "result_checks_of sanctions_served standings_adjustments team_absent team_availability team_checks team_credentials team_doc team_links team_official team_paid team_players team_ready team_requests_list team_votes tournament_games unlinked_records").split(" "));
const CORTA = 5000, LARGA = 12000, DESCANSO = 12000;   // cuánto se espera a la red antes de usar lo guardado, al capturar, y antes de volver a intentar

// ---------- el almacén del aparato ----------
let _db = null;
const abre = () => _db || (_db = new Promise((ok, no) => { const r = indexedDB.open("mi-liga-sin-senal", 1); r.onupgradeneeded = () => { const d = r.result; d.createObjectStore("lee"); d.createObjectStore("cola"); d.createObjectStore("fotos"); }; r.onsuccess = () => ok(r.result); r.onerror = () => { _db = null; no(r.error); }; }));
const caja = async (s, modo, f) => { const d = await abre(); return new Promise((ok, no) => { const t = d.transaction(s, modo), r = f(t.objectStore(s)); t.oncomplete = () => ok(r && r.result); t.onerror = t.onabort = () => no(t.error); }); };
const lee = (s, k) => caja(s, "readonly", (o) => o.get(k)).catch(() => undefined);
const pon = (s, k, v) => caja(s, "readwrite", (o) => o.put(v, k));
const quita = (s, k) => caja(s, "readwrite", (o) => o.delete(k)).catch(() => 0);
const todo = (s) => caja(s, "readonly", (o) => o.getAll()).then((x) => x || [], () => []);
const borraDe = (s, u) => caja(s, "readwrite", (o) => { const c = o.openCursor(); c.onsuccess = () => { const x = c.result; if (!x) return; if (String(x.key).startsWith(u + " ")) x.delete(); x.continue(); }; }).catch(() => 0);

// ---------- ¿hay señal? ----------
let CFG = null, caida = false, desde = 0, visto = 0;   // visto: la hora de lo guardado que se está enseñando
const fuera = () => typeof navigator !== "undefined" && navigator.onLine === false;
export const sinRed = () => caida || fuera();
function marca(bien) { if (bien) { const v = caida; caida = false; visto = 0; if (v) volvio(); } else { caida = true; desde = Date.now(); } pinta(); }
const deRed = (e) => fuera() || /failed to fetch|networkerror|load failed|network request failed|sin-senal|fetch failed/i.test(String((e && (e.message || e.details)) || e));
const tope = (p, ms) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(new TypeError("sin-senal")), ms); })]).finally(() => clearTimeout(t)); };
async function hay() { try { await tope(CFG.pide(CFG.url + "/auth/v1/health", { headers: { apikey: CFG.key }, cache: "no-store" }), 3500); marca(true); return true; } catch (e) { marca(false); return false; } }

// ---------- la sesión ----------
// Sin señal no se puede renovar: se conserva como está para no sacar a nadie. La base la vuelve a revisar en cuanto hay señal; aquí no abre nada nuevo.
const llave = () => "sb-" + new URL(CFG.url).hostname.split(".")[0] + "-auth-token";
const sesion = () => { try { return JSON.parse(localStorage.getItem(llave()) || "null"); } catch (e) { return null; } };
const vencida = (s) => !!(s && s.expires_at && s.expires_at * 1000 < Date.now() + 95e3);
export const quien = () => { const s = sesion(); return (s && s.user && s.user.id) || ""; };
export const bodega = {
  getItem(k) { const t = localStorage.getItem(k); if (!t || !CFG || k !== llave() || !sinRed()) return t; const s = sesion(); return vencida(s) ? JSON.stringify({ ...s, expires_at: Math.round(Date.now() / 1000) + 3600 }) : t; },
  setItem(k, v) { localStorage.setItem(k, v); }, removeItem(k) { localStorage.removeItem(k); },
};
export async function prepara0(cfg) { CFG = { pide: (...a) => fetch(...a), ...cfg }; if (fuera()) { caida = true; desde = Date.now(); } else if (vencida(sesion())) await hay(); }

// ---------- lo que se lee ----------
const resp = (x) => new Response(x.t, { status: 200, headers: x.h });
const GUARDA = ["content-type", "content-range"];
export async function red(entrada, init = {}) {
  const u = new URL(String((entrada && entrada.url) || entrada)), met = (init.method || "GET").toUpperCase(), rpc = /\/rest\/v1\/rpc\/(\w+)$/.exec(u.pathname);
  const h = new Headers(init.headers || {}), s = sesion(), anon = h.get("authorization") === "Bearer " + CFG.key;
  const lectura = rpc ? LEE.has(rpc[1]) : met === "GET" && u.pathname.startsWith("/rest/v1/");
  const va = async () => {
    if (fuera()) throw new TypeError("sin-senal");
    if (s && anon && u.pathname.startsWith("/rest/")) throw new TypeError("sin-senal");   // hay cuenta pero no se pudo renovar: preguntar como visitante guardaría una respuesta vacía
    const r = await CFG.pide(entrada, init); marca(true);
    if (r.status === 401 && vencida(s) && u.pathname.startsWith("/rest/")) throw new TypeError("sin-senal");   // ya volvió la señal: la siguiente vez renueva
    return r;
  };
  const anota = (e) => { if (deRed(e)) { if (caida && !fuera()) desde = Date.now(); else marca(false); } };
  if (!lectura) return va().catch((e) => { anota(e); throw e; });
  const k = `${quien()} ${met} ${u.pathname}${u.search} ${h.get("accept") || ""} ${typeof init.body === "string" ? init.body : ""}`;
  const pedido = va().then(async (r) => { if (r.ok) { const t = await r.clone().text(), cab = {}; GUARDA.forEach((x) => { const v = r.headers.get(x); if (v) cab[x] = v; }); pon("lee", k, { t, h: cab, at: Date.now() }).catch(() => {}); } return r; });
  pedido.catch(anota);
  const x = await lee("lee", k), usa = () => { visto = visto ? Math.min(visto, x.at) : x.at; pinta(); return resp(x); };
  if (!x) return pedido.catch((e) => { throw deRed(e) ? new TypeError("Failed to fetch") : e; });
  if (caida && Date.now() - desde < DESCANSO) return usa();
  try { return await tope(pedido, CORTA); }
  catch (e) { if (!deRed(e)) throw e; if (!caida) await hay(); return usa(); }   // lenta pero viva: se enseña lo guardado sin decir que no hay señal
}

// ---------- lo que falta por subir ----------
// op: { id, u, tipo, ... , at, error?, choque? }. Una sola por partido, equipo o jugador: la última es la que vale.
let COLA = [], O = null, subiendo = null;
const NOMBRE = { resultado: "Resultado", jugaron: "Quién jugó", ine: "Llegó con INE", invitado: "Jugador nuevo con INE", alineacion: "Alineación", acta: "Foto de la hoja" };
const mias = () => COLA.filter((x) => x.u === quien());
export const pendientes = () => mias().slice();
const guardaOp = async (op) => { const i = COLA.findIndex((x) => x.id === op.id); if (i < 0) COLA.push(op); else COLA[i] = op; await pon("cola", op.id, op); pinta(); };
const quitaOp = async (id) => { COLA = COLA.filter((x) => x.id !== id); await quita("cola", id); pinta(); };
async function encola(tipo, clave, datos) {
  const u = quien(); if (!u) throw new TypeError("Failed to fetch");
  const op = { ...datos, id: `${u} ${tipo} ${clave}`, u, tipo, at: Date.now() };
  try { await guardaOp(op); } catch (e) { COLA = COLA.filter((x) => x.id !== op.id); throw new Error("Este aparato no tiene espacio para guardarlo. Anótalo en papel y captúralo cuando haya señal."); }
  return op;
}
const PART = new Map();   // cómo estaba cada partido la última vez que se vio, para saber si alguien más lo cambió
const huella = (m) => (m ? { status: m.status, hg: m.home_goals ?? null, ag: m.away_goals ?? null, up: m.updated_at || null } : null);
const nombres = (mid) => (PART.get(mid) || {}).nombre || "";
const equipos = new Map(), SUBIDA = new Map();   // SUBIDA: la foto que se tomó sin señal y ya tiene su número en la base

// Primero la red; si no contesta, a la lista. `sirve`: qué contestar mientras tanto.
async function captura(directo, cola) {
  if (!fuera()) { try { return await tope(directo(), caida ? CORTA : LARGA); } catch (e) { if (!deRed(e)) throw e; } }
  marca(false); return cola();
}

const marcador = (op, m) => (op.tipo === "acta" ? op.draft || {} : op);
// Encima de lo guardado se pone lo que esta persona capturó y todavía no sube.
function conResultados(d) {
  for (const op of mias()) {
    if (!(op.tipo === "resultado" || (op.tipo === "acta" && op.confirmada)) || op.choque) continue; const m = d.matches.find((x) => x.id === op.mid); if (!m) continue; const r = marcador(op);
    Object.assign(m, { status: "played", home_goals: r.hg, away_goals: r.ag, home_pens: r.hp ?? null, away_pens: r.ap ?? null, notes: r.note || null, por_subir: true, ...(op.ausente ? { absent_id: op.ausente } : {}) });
    d.events = d.events.filter((e) => e.match_id !== op.mid).concat((r.events || []).map((e, i) => ({ id: `local-${op.mid}-${i}`, match_id: op.mid, team_id: e.team, player: e.player, player_id: e.player_id || null, kind: e.kind, n: e.n || 1 })));
  }
  return d;
}

export function envuelve(B, sb) {
  O = { ...B }; const ok = ({ data, error }) => { if (error) throw error; return data; };
  O.partido = async (mid) => ok(await sb.from("league_matches").select("status, home_goals, away_goals, updated_at, updated_by").eq("id", mid).maybeSingle());
  const W = {
    async league(id) { const l = await O.league(id); if (l && l.me) alista(id); return l; },
    async tournamentData(l, tid) {
      const d = await O.tournamentData(l, tid); d.teams.forEach((t) => equipos.set(t.id, t.name));
      d.matches.forEach((m) => PART.set(m.id, { ...huella(m), nombre: `${equipos.get(m.home_id) || ""} vs ${equipos.get(m.away_id) || ""}` }));
      return conResultados({ ...d, matches: d.matches.map((m) => ({ ...m })), events: d.events.slice() });
    },
    async recordResult(l, mid, hg, ag, events, note, hp, ap) {
      const a = { l, mid, hg, ag, events: events || [], note: note || null, hp: hp ?? null, ap: ap ?? null, base: huellaDe(mid), nombre: nombres(mid) };
      return captura(async () => { await O.recordResult(l, mid, hg, ag, events, note, hp, ap); await quitaOp(`${quien()} resultado ${mid}`); }, () => encola("resultado", mid, a).then(avisa));
    },
    async recordNoShow(l, mid, team, hg, ag, note, hp, ap) {
      const a = { l, mid, ausente: team, hg, ag, events: [], note: note || null, hp: hp ?? null, ap: ap ?? null, base: huellaDe(mid), nombre: nombres(mid) };
      return captura(async () => { await O.recordNoShow(l, mid, team, hg, ag, note, hp, ap); await quitaOp(`${quien()} resultado ${mid}`); }, () => encola("resultado", mid, a).then(avisa));
    },
    async setMatchPlayers(l, mid, team, ids) {
      if (mias().some((x) => x.tipo === "resultado" && x.mid === mid)) { await encola("jugaron", mid + " " + team, { l, mid, team, ids, nombre: nombres(mid) }); return; }   // van después del resultado
      return captura(() => O.setMatchPlayers(l, mid, team, ids), () => encola("jugaron", mid + " " + team, { l, mid, team, ids, nombre: nombres(mid) }).then(() => null));
    },
    async matchRoster(l, mid) {
      const r = await O.matchRoster(l, mid); for (const op of mias()) if (op.tipo === "jugaron" && op.mid === mid) r.forEach((x) => { if (x.team_id === op.team) x.played = op.ids.includes(x.player_id); });
      return r;
    },
    // ----- la mesa -----
    async gateRoster(l, mid) {
      const r = await O.gateRoster(l, mid);
      for (const op of mias()) { if (op.mid !== mid) continue; if (op.tipo === "ine") r.teams.forEach((t) => t.players.forEach((p) => { if (p.id === op.rid) p.present = true; })); if (op.tipo === "invitado") r.guests = r.guests.concat({ id: op.id, team_id: op.tid, name: op.name, at: new Date(op.at).toISOString() }); }
      return r;
    },
    async matchCheckins(l, mid) {
      const r = await O.matchCheckins(l, mid), ya = new Set(r.map((x) => x.player_id));
      return r.concat(mias().filter((x) => x.tipo === "ine" && x.mid === mid && !ya.has(x.pid)).map((x) => ({ player_id: x.pid, team_id: x.team, name: x.name, can: "ine", at: new Date(x.at).toISOString() })));
    },
    async gateIne(l, mid, rid, confirma) {
      return captura(() => O.gateIne(l, mid, rid, confirma), async () => {
        const ro = await W.gateRoster(l, mid), t = ro.teams.find((x) => x.players.some((p) => p.id === rid)), p = t && t.players.find((x) => x.id === rid); if (!p) throw new TypeError("Failed to fetch");
        const v = { name: p.name, photo_path: ((await O.registry(l).catch(() => ({ players: [] }))).players.find((x) => x.id === p.player_id) || {}).photo_path || null, number: p.number ?? null, role: p.role, team: t.team, team_id: t.team_id, player_id: p.player_id, deadline: ro.deadline, sin_credencial: true, sin_senal: true };
        if (!ro.ine) return { ...v, can: "no", why: ["sin_credencial"], present: false };
        if (!confirma) return { ...v, can: "ine", why: ["ine"], present: false };
        await encola("ine", mid + " " + rid, { l, mid, rid, pid: p.player_id, team: t.team_id, name: p.name, nombre: nombres(mid) }); return { ...v, can: "ine", why: ["ine"], present: true, again: !!p.present };
      });
    },
    // Sin señal no se puede confirmar si puede jugar, pero sí decir de quién es esa credencial y enseñar su foto para compararla.
    async deQuien(l, m, token) {
      const { players, regs } = await O.registry(l), r = regs.find((x) => String(x.token || "").toLowerCase() === token), p = r && players.find((x) => x.id === r.player_id); if (!p) return null;
      const s = regs.find((x) => x.player_id === p.id && ["active", "pending"].includes(x.status) && [m.home_id, m.away_id].includes(x.team_id)); return { name: p.name, number: (s || r).number ?? null, team: s ? (s.team_id === m.home_id ? m.home : m.away) : "", deaqui: !!s, activo: !!s && s.status === "active", photo: await W.playerPhotoUrl(p.photo_path) };
    },
    async gateGuest(l, mid, tid, name) {
      return captura(() => O.gateGuest(l, mid, tid, name), async () => { const ro = await O.gateRoster(l, mid); if (!ro.ine) return { can: "no", deadline: ro.deadline }; await encola("invitado", mid + " " + tid + " " + name.trim().toLowerCase(), { l, mid, tid, name: name.trim(), nombre: nombres(mid) }); return { can: "ine", name: name.trim() }; });
    },
    async gateGuestUndo(l, gid) { if (COLA.some((x) => x.id === gid)) return quitaOp(gid); return O.gateGuestUndo(l, gid); },
    async gateUndo(l, mid, pid) { const op = mias().find((x) => x.tipo === "ine" && x.mid === mid && x.pid === pid); if (op) return quitaOp(op.id); return O.gateUndo(l, mid, pid); },
    // ----- la hoja con foto -----
    async uploadActa(l, mid, blob) {
      return captura(() => O.uploadActa(l, mid, blob), async () => { const x = "local-" + crypto.randomUUID(); await encola("acta", x, { l, mid, local: x, foto: blob, base: huellaDe(mid), nombre: nombres(mid) }); return x; });
    },
    async actaList(l, mid) {
      const L = await O.actaList(l, mid).catch((e) => { if (!deRed(e)) throw e; return []; });
      return mias().filter((x) => x.tipo === "acta" && x.mid === mid).map((x) => ({ id: x.local, league_id: l, match_id: mid, path: x.local, status: x.confirmada ? "confirmed" : "pending", engine: x.engine || null, draft: x.draft || null, ocr_text: x.text || null, created_at: new Date(x.at).toISOString() })).concat(L);
    },
    async actaUrl(path) { const op = COLA.find((x) => x.local === path); return op && op.foto ? URL.createObjectURL(op.foto) : O.actaUrl(path).catch(() => null); },
    async saveActaDraft(l, id, draft, engine, text) { const op = COLA.find((x) => x.local === id); return op ? guardaOp({ ...op, draft, engine, text: text || null }) : O.saveActaDraft(l, SUBIDA.get(id) || id, draft, engine, text); },
    async confirmActa(l, id) {
      const op = COLA.find((x) => x.local === id); if (!op) return O.confirmActa(l, SUBIDA.get(id) || id); if (!op.draft || op.draft.hg == null) throw new Error("Falta el marcador en el borrador");
      const m = huellaDe(op.mid); if (m && m.status === "played") throw new Error("Ese partido ya tiene resultado"); await guardaOp({ ...op, confirmada: true }); if (!sinRed()) sube(); else avisa();
    },
    async discardActa(l, id, why) { const op = COLA.find((x) => x.local === id); return op ? quitaOp(op.id) : O.discardActa(l, SUBIDA.get(id) || id, why); },
    // ----- la alineación -----
    async setLineup(c, t, lu) { return captura(async () => { await O.setLineup(c, t, lu); await quitaOp(`${quien()} alineacion ${c} ${t}`); }, () => encola("alineacion", c + " " + t, { c, t, lu, nombre: "" }).then(() => null)); },
    async dbTeam(c, t) { const d = await O.dbTeam(c, t), op = mias().find((x) => x.tipo === "alineacion" && x.c === c && x.t === t); return op && d ? { ...d, lineup: op.lu } : d; },
    // ----- las fotos de los jugadores: se guardan en el aparato la primera vez que se ven -----
    async playerPhotoUrl(path) {
      if (!path) return null; const k = quien() + " " + path, b = await lee("fotos", k); if (b) return URL.createObjectURL(b);
      if (sinRed()) return null; const r = await tope(sb.storage.from("player-photos").download(path), LARGA).catch(() => null);
      if (!r || r.error || !r.data) return O.playerPhotoUrl(path).catch(() => null); pon("fotos", k, r.data).catch(() => {}); return URL.createObjectURL(r.data);
    },
    async signOut() { const u = quien(), n = mias().length; await O.signOut(); try { if (quien() === u) localStorage.removeItem(llave()); } catch (e) { /* sin almacenamiento */ } await olvida(u); if (n) dice(`${n === 1 ? "Queda 1 captura" : `Quedan ${n} capturas`} por subir en este aparato. Se ${n === 1 ? "sube" : "suben"} cuando vuelvas a entrar con esta cuenta.`, true); },
    async signIn(e, p) { await O.signIn(e, p); setTimeout(() => sube(), 1500); },
  };
  const V = { ...B, ...Object.fromEntries(Object.entries(W).filter(([k]) => k === "deQuien" || typeof B[k] === "function")) };
  FOTO = W.playerPhotoUrl;
  todo("cola").then((x) => { COLA = x.filter((y) => !COLA.some((z) => z.id === y.id)).concat(COLA).sort((a, b) => a.at - b.at); pinta(); if (COLA.length) sube(); });
  if (typeof window !== "undefined") {
    window.addEventListener("offline", () => marca(false)); window.addEventListener("online", () => hay());
    document.addEventListener("visibilitychange", () => { if (!document.hidden && (caida || COLA.length)) hay().then((s) => s && sube()); });
    setInterval(() => { if (!document.hidden && !fuera() && (caida || mias().some((x) => !x.error && !x.choque))) hay().then((s) => s && sube()); }, 20000);
  }
  return V;
}
const huellaDe = (mid) => { const p = PART.get(mid); if (!p) return null; const { nombre, ...h } = p; return h; };
export const salio = () => Promise.all(["lee", "fotos"].map((t) => caja(t, "readwrite", (o) => o.clear()).catch(() => 0)));   // la sesión se cerró desde otro lado
export async function olvida(u) { if (!u) return; await borraDe("lee", u); await borraDe("fotos", u); }

// ---------- subir ----------
const igual = (a, b) => !!a && !!b && a.hg === b.hg && a.ag === b.ag;
async function choca(op) {
  if (op.forzar) return false; const m = await O.partido(op.mid); if (!m) throw new Error("Partido no encontrado"); const h = huella(m), r = marcador(op);
  if (h.status !== "played" || (op.base && op.base.up === h.up)) return false;   // nadie lo ha tocado
  if (m.updated_by === op.u) return false;                                          // lo cambió esta misma persona: vale lo último
  if (igual(h, r)) return "igual"; return { hg: h.hg, ag: h.ag };
}
const PASO = {
  async resultado(op) { const c = await choca(op); if (c === "igual") return; if (c) return { choque: c }; if (op.ausente) await O.recordNoShow(op.l, op.mid, op.ausente, op.hg, op.ag, op.note, op.hp, op.ap); else await O.recordResult(op.l, op.mid, op.hg, op.ag, op.events, op.note, op.hp, op.ap); },
  async jugaron(op) { if (mias().some((x) => x.mid === op.mid && x.tipo === "resultado")) return { espera: true }; await O.setMatchPlayers(op.l, op.mid, op.team, op.ids); },
  async ine(op) { const x = await O.gateIne(op.l, op.mid, op.rid, true); if (x && x.error) throw new TypeError("sin-senal"); if (x && !x.present) throw new Error(`${op.name} no puede jugar ese partido según la liga. No quedó presente.`); },
  async invitado(op) { const ro = await O.gateRoster(op.l, op.mid); if ((ro.guests || []).some((g) => g.team_id === op.tid && g.name.toLowerCase() === op.name.toLowerCase())) return; const x = await O.gateGuest(op.l, op.mid, op.tid, op.name); if (x && x.can !== "ine") throw new Error(`${op.name} llegó después de la fecha límite. No quedó anotado.`); },
  async alineacion(op) { await O.setLineup(op.c, op.t, op.lu); },
  async acta(op) {
    if (!op.aid) { const aid = await O.uploadActa(op.l, op.mid, op.foto); SUBIDA.set(op.local, aid); op = { ...(COLA.find((x) => x.id === op.id) || op), aid }; await guardaOp(op); }
    if (op.draft) await O.saveActaDraft(op.l, op.aid, op.draft, op.engine || "manual", op.text);
    if (!op.confirmada) return; const c = await choca(op), d = op.draft; if (c === "igual") return; if (c) return { choque: c };
    if (op.forzar) { await O.recordResult(op.l, op.mid, d.hg, d.ag, d.events, d.note, d.hp, d.ap); for (const [t, ids] of Object.entries(d.played || {})) await O.setMatchPlayers(op.l, op.mid, t, ids); } else await O.confirmActa(op.l, op.aid);
  },
};
const ORDEN = ["resultado", "acta", "jugaron", "ine", "invitado", "alineacion"];
export function sube() {
  if (subiendo) return subiendo;
  subiendo = (async () => {
    let n = 0, mal = 0; if (!mias().length || fuera()) return 0;
    for (const t of ORDEN) for (const op of mias().filter((x) => x.tipo === t && !x.error && !x.choque)) {
      try { const r = await tope(PASO[t](op), 60000); if (r && r.espera) continue; if (r && r.choque) { const x = COLA.find((y) => y.id === op.id) || op; await guardaOp({ ...x, choque: r.choque }); mal++; continue; } await quitaOp(op.id); n++; }
      catch (e) { if (deRed(e)) { marca(false); break; } const x = COLA.find((y) => y.id === op.id) || op; await guardaOp({ ...x, error: CFG.dice ? CFG.dice(e) : String(e.message || e) }); mal++; }
    }
    if (n) dice(n === 1 ? "Se subió lo que capturaste sin señal" : `Se subieron ${n} capturas que hiciste sin señal`);
    if (mal) dice("Una captura necesita que la revises. Toca el aviso de abajo.", true);
    if (n || mal) recarga(); return n;
  })().catch(() => 0).finally(() => { subiendo = null; pinta(); });
  return subiendo;
}
function volvio() { setTimeout(() => sube().then((n) => { if (!n) recarga(); }), 50); }
export function recarga() { if (typeof document === "undefined") return; const h = document.getElementById("sheet"), a = document.activeElement; if ((h && !h.hidden) || document.querySelector(".ms") || (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) return; if (window.__reload) window.__reload(); }

// ---------- dejar listo lo de la cancha ----------
// Cuando el encargado abre su panel con señal, se guarda lo que hará falta en la cancha aunque no lo haya abierto: torneos, partidos cercanos, planteles y la mesa.
const HECHO = new Map(); let tanda = null, SECCIONES = null, FOTO = async () => null;
export const conSecciones = (f) => { SECCIONES = f; };   // app/platform.js: cómo se arma cada sección del panel, para que también abra sin señal
function alista(l) { if (sinRed() || Date.now() - (HECHO.get(l) || 0) < 10 * 60e3 || tanda) return; tanda = setTimeout(() => prepara(l).catch(() => {}).finally(() => { tanda = null; }), 4000); }
export async function prepara(l) {
  const cerca = (m) => m.status === "scheduled" && (!m.starts_at || Math.abs(new Date(m.starts_at) - Date.now()) < 9 * 864e5), ve = async (f) => { if (sinRed()) throw new Error("sin señal"); try { return await f(); } catch (e) { if (deRed(e)) throw e; return null; } };
  const ts = ((await ve(() => O.tournaments(l))) || []).filter((t) => t.status !== "finished"); await ve(() => O.myLeagues()); await ve(() => O.leagueLinks(l)); await ve(() => O.privacyState(l)); let n = 0;
  for (const t of ts) {
    const d = await ve(() => W0.tournamentData(l, t.id)); await ve(() => O.adjustments(l, t.id)); await ve(() => O.resultChecks(l, t.id)); if (!d) continue;
    for (const m of d.matches.filter(cerca)) { if (n++ >= 60) break; await ve(() => O.matchRoster(l, m.id)); await ve(() => O.matchCheckins(l, m.id)); await ve(() => O.actaList(l, m.id)); }
  }
  const g = (await ve(() => O.gateMatches(l))) || []; for (const m of g) { await ve(() => O.gateRoster(l, m.id)); await ve(() => O.matchCheckins(l, m.id)); }
  if (SECCIONES) await SECCIONES(l, ve);
  // Las fotos de quienes juegan los partidos de la mesa, para compararlas en la cancha. Con ahorro de datos no.
  if (g.length && !(navigator.connection && navigator.connection.saveData)) { const de = new Set(g.flatMap((m) => [m.home_id, m.away_id])), { players, regs } = (await ve(() => O.registry(l))) || { players: [], regs: [] };
    const ids = new Set(regs.filter((r) => r.status === "active" && de.has(r.team_id)).map((r) => r.player_id)); for (const p of players.filter((x) => ids.has(x.id) && x.photo_path).slice(0, 150)) await ve(() => FOTO(p.photo_path)); }
  HECHO.set(l, Date.now()); try { localStorage.setItem("sin-senal:" + l, String(Date.now())); } catch (e) { /* sin almacenamiento */ }
}
const W0 = { async tournamentData(l, t) { const d = await O.tournamentData(l, t); d.teams.forEach((x) => equipos.set(x.id, x.name)); d.matches.forEach((m) => PART.set(m.id, { ...huella(m), nombre: `${equipos.get(m.home_id) || ""} vs ${equipos.get(m.away_id) || ""}` })); return d; } };

// ---------- lo que se ve ----------
const dice = (t, mal) => import("./ui.js").then((u) => u.toast(t, mal)).catch(() => {});
const avisa = () => { dice("Sin señal: quedó guardado en este aparato. Se sube solo en cuanto vuelva."); };
let caj = null, pt = 0;
const hora = (n) => new Date(n).toLocaleString("es-MX", { ...(Date.now() - n > 20 * 3600e3 ? { weekday: "short", day: "numeric", month: "short" } : {}), hour: "numeric", minute: "2-digit" });
function pinta() { if (typeof document === "undefined" || pt) return; pt = setTimeout(() => { pt = 0; pinta1(); }, 150); }
function pinta1() {
  const L = mias(), rev = L.filter((x) => x.error || x.choque).length, n = L.length, sin = sinRed(); if (!sin && !n) { if (caj) caj.remove(); caj = null; return; }
  if (!caj) { caj = document.createElement("button"); caj.type = "button"; caj.id = "ss-b"; caj.onclick = lista; document.body.append(caj); }
  const a = rev ? (rev === 1 ? "1 captura por revisar" : `${rev} capturas por revisar`) : sin ? "Sin señal" : "Subiendo lo capturado", b = [sin && visto ? `Lo que ves es de las ${hora(visto)}` : "", n && !rev ? (n === 1 ? "1 captura por subir" : `${n} capturas por subir`) : "", sin && !visto && !n ? "Lo que captures se sube solo al volver" : ""].filter(Boolean).join(" · ");
  const t = `<i aria-hidden="true"></i><span><b>${esc(a)}</b>${b ? `<small>${esc(b)}</small>` : ""}</span>`; if (caj.dataset.t !== t) { caj.dataset.t = t; caj.dataset.e = rev ? "rev" : sin ? "sin" : "sube"; caj.innerHTML = t; }
}
const deQue = (op) => { const r = op.tipo === "resultado" || (op.tipo === "acta" && op.draft) ? marcador(op) : null; return [op.nombre, r && r.hg != null ? `${r.hg} a ${r.ag}` : "", op.name || ""].filter(Boolean).join(" · "); };
async function lista() {
  const sheet = await import("./sheet.js"), L = mias();
  sheet.open(sinRed() ? "Sin señal" : "Por subir", "En este aparato", `<p>${sinRed() ? "Puedes seguir viendo lo último que se abrió con señal y capturar resultados, la hoja con foto, quién jugó y la mesa. Se sube solo en cuanto vuelva. Pagos, permisos y registros nuevos necesitan señal." : "Esto se capturó sin señal en este aparato."}</p>
    ${L.map((op) => `<div class="cl-row static ss-r"><span><b>${esc(NOMBRE[op.tipo])}</b><small>${esc(deQue(op))}</small>${op.choque ? `<small class="ss-x">Otra persona ya capturó este partido: ${esc(op.choque.hg)} a ${esc(op.choque.ag)}. ¿Cuál se queda?</small>` : op.error ? `<small class="ss-x">${esc(op.error)}</small>` : `<small>${esc("Capturado: " + hora(op.at))}</small>`}</span>
      ${op.choque ? `<span class="acts"><button type="button" class="btn sm" data-ssj="ajeno" data-id="${esc(op.id)}">Dejar el que está</button><button type="button" class="btn sm ghost" data-ssj="mio" data-id="${esc(op.id)}">Poner el mío</button></span>` : op.error ? `<span class="acts"><button type="button" class="btn sm" data-ssj="otra" data-id="${esc(op.id)}">Intentar otra vez</button><button type="button" class="btn sm ghost" data-ssj="fuera" data-id="${esc(op.id)}">Quitar</button></span>` : ""}</div>`).join("") || (sinRed() ? "" : "<p>Ya no falta nada por subir.</p>")}`);
  if (!lista.puesta) { lista.puesta = true; document.getElementById("sheet").addEventListener("click", async (e) => {
    const b = e.target.closest("[data-ssj]"); if (!b) return; const op = COLA.find((x) => x.id === b.dataset.id); if (!op) return sheet.close(); const k = b.dataset.ssj;
    if (k === "fuera" && !confirm("¿Quitar esta captura? No se va a subir.")) return;
    if (k === "ajeno" || k === "fuera") { await quitaOp(op.id); for (const x of mias().filter((y) => y.tipo === "jugaron" && y.mid === op.mid && op.tipo === "resultado")) await quitaOp(x.id); }
    else { const { choque, error, ...r } = op; await guardaOp({ ...r, ...(k === "mio" ? { forzar: true } : {}) }); }
    sheet.close(); await sube(); recarga();
  }); }
}
