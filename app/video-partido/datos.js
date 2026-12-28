// De quién es el servicio de video, qué partidos hay y quién puede ver qué. Dos motores con la misma interfaz, como app/cloud.js:
//   base real -> funciones de supabase/video.sql (la base decide los permisos; aquí solo se enseñan)
//   muestra   -> todo en este navegador, compartido entre sus ventanas
import { api, mode, init } from "../cloud.js";
import { LIGA } from "../config.js";
import { esc } from "../util.js";
import { escudoDe } from "../reforma/escudos.js";
import { archivo } from "../reforma/datos.js";

// Lo que puede llevar un paquete. La transmisión en vivo es lo principal; lo demás son extras.
export const INCLUYE = {
  vivo: ["Partido en vivo", "Ver el partido en vivo desde el celular, con el marcador en pantalla."],
  clips: ["Goles y jugadas", "Cada gol, atajada y tarjeta en su propio video, listo para compartir."],
  partido: ["Partido completo", "La grabación completa, para volver a verla o bajarla."],
  analisis: ["Estadísticas", "Tiros, posesión, puntería y el mapa de dónde fue cada jugada."],
  jugador: ["Jugadas de cada jugador", "Cada jugador tiene sus jugadas juntas y un video con las mejores."],
};
export const POR = { partido: "por partido", mes: "al mes", torneo: "por torneo" };
// Los paquetes con los que empieza la liga. Sin precio: ese lo pone cada liga.
export const PAQUETES = [
  { id: "vivo", nombre: "En vivo", por: "partido", precio: null, incluye: ["vivo"] },
  { id: "jugadas", nombre: "En vivo y jugadas", por: "mes", precio: null, incluye: ["vivo", "clips"] },
  { id: "completo", nombre: "Todo el video", por: "torneo", precio: null, incluye: ["vivo", "clips", "partido", "analisis", "jugador"] },
];
export const TOPE_GB = 1000;   // lo gratis al mes en Cloudflare Realtime

const K = "video-partido-v1", vacio = () => ({ servicio: { paquetes: PAQUETES, nota: "" }, pases: [], vivos: {}, marcas: [], clips: [], enlaces: {}, uso: {} });
const leer = () => { try { return { ...vacio(), ...(JSON.parse(localStorage.getItem(K)) || {}) }; } catch (e) { return vacio(); } };
const guardar = (d) => { try { localStorage.setItem(K, JSON.stringify(d)); } catch (e) { throw new Error("Ya no cabe más en este aparato."); } };
const cambia = (f) => { const d = leer(), r = f(d); guardar(d); return r; };
const hoy = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Tijuana" }), nuevo = () => crypto.randomUUID();
export const vigente = (p, dia = hoy()) => (!p.desde || p.desde <= dia) && (!p.hasta || p.hasta >= dia);
// Qué incluye lo que tienen estos equipos en este partido. Pura cuenta: la usan la muestra y las pruebas.
export const loQueTiene = (pases, equipos, partido, dia = hoy()) => [...new Set(pases.filter((p) => equipos.includes(p.equipo) && (!p.partido || p.partido === partido) && vigente(p, dia)).flatMap((p) => p.incluye))];

// ---------- quién soy ----------
let yo = null;
export async function quien(fresco = false) {
  if (yo && !fresco) return yo; await init(); const u = await api.user().catch(() => null); if (!u) return (yo = { liga: null, equipos: [] });
  const [L, E] = await Promise.all([api.myLeagues().catch(() => []), api.misEquipos().catch(() => [])]), l = (L || []).find((x) => x.id === LIGA.id) || (L || [])[0], ok = E.filter((x) => x.status === "approved");
  let perms = l && l.role === "owner" ? ["*"] : []; if (l && l.role !== "owner") { const x = await api.league(l.id).catch(() => null); perms = (x && x.me && x.me.perms) || []; }
  const of = (await Promise.all(ok.map((x) => api.teamOfficial(x.club_id, x.team_id).then((r) => r.map((o) => ({ ...o, club: x.club_id, equipo: x.team_id, rol: x.role }))).catch(() => [])))).flat();
  return (yo = { id: u.id, liga: l ? l.id : null, permisos: perms, dueno: perms.includes("*"), equipos: of });
}
export const olvida = () => { yo = null; };
export const puede = (y, p) => !!y.liga && (y.dueno || (y.permisos || []).includes(p));

// ---------- partidos ----------
const VIVO_ANTES = 3 * 36e5;
const arma = (T, m, nom) => ({ id: m.id, torneo: T.name, tid: T.id, local: nom(m.home_id), visita: nom(m.away_id), lid: m.home_id, vid: m.away_id, fecha: m.starts_at, sede: m.venue, jornada: m.round, estado: m.status, gl: m.home_goals, gv: m.away_goals });
export async function partidos(y) {
  if (y.liga) { const T = (await api.tournaments(y.liga)).filter((t) => t.status !== "draft"), D = await Promise.all(T.map((t) => api.tournamentData(y.liga, t.id).catch(() => null))); return T.flatMap((t, i) => (D[i] ? D[i].matches.map((m) => arma(t, m, (id) => (D[i].teams.find((x) => x.id === id) || {}).name || "")) : [])); }
  const v = new Map(); y.equipos.forEach((o) => o.matches.forEach((m) => { const yoL = m.home, p = { id: m.id, torneo: o.tournament.name, tid: o.tournament.id, local: yoL ? o.team.name : m.rival, visita: yoL ? m.rival : o.team.name, lid: yoL ? o.team.id : null, vid: yoL ? null : o.team.id, fecha: m.starts_at, sede: m.venue, jornada: m.round, estado: m.status, gl: yoL ? m.gf : m.gc, gv: yoL ? m.gc : m.gf }, x = v.get(m.id); v.set(m.id, x ? { ...x, lid: x.lid || p.lid, vid: x.vid || p.vid } : p); }));
  return [...v.values()];
}
export const partido = async (y, id) => (await partidos(y)).find((p) => p.id === id) || null;
export const porJugar = (ps) => ps.filter((p) => p.estado === "scheduled" && (!p.fecha || new Date(p.fecha).getTime() > Date.now() - VIVO_ANTES)).sort((a, b) => String(a.fecha || "9999").localeCompare(String(b.fecha || "9999")));
export async function equipos(y) { const T = (await api.tournaments(y.liga)).filter((t) => t.status !== "draft"), L = await api.leagueTeams(y.liga); return T.flatMap((t) => L.filter((e) => e.tournament_id === t.id).map((e) => ({ id: e.id, nombre: e.name, torneo: t.name, tid: t.id, cuenta: !!e.link_id }))); }
export const jugadores = async (y, id) => (y.liga ? api.matchRoster(y.liga, id).catch(() => []) : []);

const L0 = archivo().catch(() => null);
export async function escudo(nombre) { const L = await L0; for (const t of (L && L.torneos) || []) { const e = (t.equipos || []).find((x) => x.nombre === nombre && x.escudo); if (e) return { ...escudoDe({ equipos: [e] }, nombre) }; } return escudoDe(null, nombre); }
export const conEscudos = async (ps) => { const n = new Map(); await Promise.all([...new Set(ps.flatMap((p) => [p.local, p.visita]))].map(async (x) => n.set(x, await escudo(x)))); return (x) => { const e = n.get(x) || escudoDe(null, x); return e.foto ? `<span class="vp-es"><img src="${esc(e.foto)}" alt="" loading="lazy"></span>` : `<span class="vp-es ini" style="--e:${e.fondo};--el:${e.letra}" aria-hidden="true">${esc(e.iniciales)}</span>`; }; };

// ---------- el servicio ----------
const muestra = {
  async servicio() { return leer().servicio; },
  async guardaServicio(l, s) { cambia((d) => { d.servicio = { ...d.servicio, ...s }; }); },
  async pases() { return leer().pases; },
  async ponPase(l, p) { return cambia((d) => { const x = { ...p, id: p.id || nuevo(), creado: p.creado || new Date().toISOString() }; d.pases = d.pases.filter((y) => y.id !== x.id).concat(x); return x; }); },
  async quitaPase(l, id) { cambia((d) => { d.pases = d.pases.filter((x) => x.id !== id); }); },
  async uso() { const d = leer(); return { gb: d.uso[hoy().slice(0, 7)] || 0, tope: TOPE_GB, clips: d.clips.reduce((s, c) => s + (c.peso || 0), 0) }; },
  // Lo de un partido, según quién pregunta: { vivo, marcas, clips, incluye, emite, enlace }
  async deUno(y, p) { const d = leer(), mios = y.equipos.map((o) => o.team.id).filter((x) => [p.lid, p.vid].includes(x)), emite = !!y.liga, inc = emite ? Object.keys(INCLUYE) : loQueTiene(d.pases, mios, p.id), ms = d.marcas.filter((m) => m.partido === p.id), v = d.vivos[p.id] || null, tiene = (k) => inc.includes(k);
    return { vivo: v, emite, incluye: inc, marcas: tiene("analisis") || tiene("clips") || tiene("vivo") ? ms : [], clips: tiene("clips") || tiene("jugador") ? d.clips.filter((c) => c.partido === p.id) : [], enlace: tiene("partido") ? d.enlaces[p.id] || null : null, hay: { marcas: ms.length, clips: d.clips.filter((c) => c.partido === p.id).length } }; },
  async abre(p, x = {}) { cambia((d) => { d.vivos[p.id] = { ...(d.vivos[p.id] || {}), desde: Date.now(), hasta: null, ...x }; }); },
  async cierra(p) { cambia((d) => { if (d.vivos[p.id]) d.vivos[p.id].hasta = Date.now(); }); },
  async enVivo() { const d = leer(); return Object.entries(d.vivos).filter(([, v]) => v.desde && !v.hasta && Date.now() - v.desde < 5 * 36e5).map(([id]) => id); },
  async conVideo() { const d = leer(); return [...new Set([...Object.keys(d.vivos), ...d.clips.map((c) => c.partido), ...Object.keys(d.enlaces)])]; },
  async marca(p, m) { cambia((d) => { d.marcas = d.marcas.filter((x) => x.id !== m.id).concat({ ...m, partido: p.id }); }); },
  async desmarca(p, id) { cambia((d) => { d.marcas = d.marcas.filter((x) => x.id !== id); d.clips = d.clips.filter((x) => x.id !== id); }); },
  async clip(p, c) { cambia((d) => { const { blob, ...x } = c; d.clips = d.clips.filter((y) => y.id !== c.id).concat({ ...x, partido: p.id }); }); },
  async video() { return null; },   // en la muestra el video está en este mismo aparato
  async enlace(p, u) { cambia((d) => { if (u) d.enlaces[p.id] = u; else delete d.enlaces[p.id]; }); },
  async latido() { return null; }, async token() { return ""; },
  oye(f) { const g = (e) => { if (e.key === K) f(); }; addEventListener("storage", g); return () => removeEventListener("storage", g); },
};

// ---------- la base real (supabase/video.sql) ----------
let sb = null; const cliente = async () => sb || (await init(), (sb = await api.clienteBase()));
const rpc = async (f, a = {}) => { const { data, error } = await (await cliente()).rpc(f, a); if (error) throw error; return data; };
// Sin señal en la cancha, lo marcado espera aquí y se manda solo al volver.
const COLA = "video-partido-cola"; const cola = (f) => { let q = []; try { q = JSON.parse(localStorage.getItem(COLA)) || []; } catch (e) { /* vacía */ } if (f) { q = f(q); localStorage.setItem(COLA, JSON.stringify(q)); } return q; };
let mandando = false; async function manda() { if (mandando) return; mandando = true; try { for (let q = cola(); q.length; q = cola()) { const [f, a] = q[0]; try { await rpc(f, a); } catch (e) { if (!e.code && !/permiso|válid/i.test(e.message || "")) break; console.warn("video:", f, e); } cola((x) => x.slice(1)); } } finally { mandando = false; } }
const luego = (f, a) => { cola((q) => q.concat([[f, a]])); return manda(); };
if (mode === "supabase" && typeof addEventListener === "function") { addEventListener("online", manda); setTimeout(manda, 5000); }
const real = {
  servicio: async (l) => ({ paquetes: PAQUETES, nota: "", ...((await rpc("video_servicio_de", { l })) || {}) }), guardaServicio: (l, s) => rpc("video_guarda_servicio", { l, s }),
  pases: async (l) => (await rpc("video_pases_de", { l })) || [], ponPase: (l, p) => rpc("video_pon_pase", { l, p }), quitaPase: (l, id) => rpc("video_quita_pase", { l, pid: id }), uso: (l) => rpc("video_uso_de", { l }),
  deUno: async (y, p) => { const d = await rpc("video_partido", { m: p.id }), q = cola().filter(([f, a]) => f === "video_marca" && a.m === p.id).map(([, a]) => a.x); return { ...d, marcas: d.marcas.filter((x) => !q.some((z) => z.id === x.id)).concat(d.emite ? q : []) }; },
  abre: (p, x = {}) => (x.solo ? rpc("video_abrir", { m: p.id, ses: null, pistas: [], kb: x.kbps || 0 }) : rpc("video_kbps", { m: p.id, kb: x.kbps || 0 })), cierra: (p) => luego("video_cerrar", { m: p.id }), enVivo: async () => (await rpc("video_en_vivo")) || [], conVideo: async () => (await rpc("video_con_video")) || [],
  marca: (p, m) => luego("video_marca", { m: p.id, x: m }), desmarca: (p, id) => luego("video_desmarca", { m: p.id, mid: id }),
  // El clip sube al espacio privado de la liga; solo lo abre quien tiene el servicio.
  async clip(p, c, l) { const s = await cliente(), ruta = `${l}/${p.id}/${c.id}.mp4`, { error } = await s.storage.from("partidos").upload(ruta, c.blob, { contentType: "video/mp4", upsert: true }); if (error) throw error; const { blob, ...x } = c; await rpc("video_clip", { m: p.id, c: { ...x, ruta } }); },
  async video(c) { if (!c.ruta) return null; const { data, error } = await (await cliente()).storage.from("partidos").createSignedUrl(c.ruta, 3600); if (error) throw error; return data.signedUrl; },
  enlace: (p, u) => rpc("video_enlace", { m: p.id, u: u || null }), latido: (id, que) => rpc("video_latido", { m: id, que }), async token() { const { data } = await (await cliente()).auth.getSession(); return data.session ? data.session.access_token : ""; },
  oye(f) { const t = setInterval(() => { if (!document.hidden) f(); }, 10000); return () => clearInterval(t); },
};
export const base = mode === "supabase" ? real : muestra;
