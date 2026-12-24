// Datos de muestra para el registro único y el historial: tres temporadas con nombres, fechas y caras inventadas (solo Gabo, Andrés y Luis traen foto: retratos realistas de gente inventada; los demás salen sin foto, con la silueta, como un jugador al que le falta tomársela. Los dibujos de img/muestra ya no se usan).
// Los torneos quedan en borrador: no salen en la página pública. Casos que trae: dos que se llaman igual, uno que se fue y regresó,
// un cambio de equipo a media temporada, un suspendido, actas viejas que solo traen el nombre y uno que vuelve por un enlace y parece repetido.
const uid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`, rid = (n) => `c${String(n).padStart(3, "0")}0000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const norm = (x) => x.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""), cod = (n) => ("muestra" + String(n).padStart(13, "0")), D = 864e5;
import { jornada } from "./jornadas-muestra.js";
const CARA = (n) => (typeof n === "string" ? new URL(`../../data/clubs/muestra/fotos/${n}.webp`, import.meta.url).href : new URL(`../../img/muestra/${n}.webp`, import.meta.url).href); // un nombre: retrato realista de data/clubs/muestra/fotos
//     clave   nombre             nació         cara  identificación revisada con
const GENTE = {
  luis: ["Luis Muestra", "1992-02-18", "luis", "ine"], luis2: ["Luis Muestra", "2001-11-05", null, "ine"], beto: ["Beto Muestra", "1996-07-30", null], memo: ["Memo Muestra", "1989-05-21", null, "licencia"], kike: ["Kike Muestra", "1997-01-14", null, "ine"],
  nico: ["Nico Muestra", "1995-10-09", null, "pasaporte"], iker: ["Iker Muestra", "2000-03-03", null], chava: ["Chava Muestra", "1993-12-12", null], dani: ["Dani Muestra", "1999-06-25"], edgar: ["Edgar Muestra", "1991-08-08"], fer: ["Fer Muestra", "1998-04-19"], hector: ["Héctor Muestra", "1990-09-27"],
  omar: ["Omar Muestra", "1994-01-31"], paco: ["Paco Muestra", "1992-11-11"], quique: ["Quique Muestra", "1997-07-07"], raul: ["Raúl Muestra", "1988-02-02"], saul: ["Saúl Muestra", "2002-05-16"], tono: ["Toño Muestra", "1996-03-29"],
  javi: ["Javi Muestra", "1995-05-05"], leo: ["Leo Muestra", "1999-10-20"], marco: ["Marco Muestra", "1993-06-01"], pepe: ["Pepe Muestra", "2000-12-24"], tito: ["Tito Muestra", "1987-04-03", null, "ine"],
  // Los que entraron este torneo al equipo de muestra: con ellos, el plantel del equipo (data/clubs/muestra/players.json) y los inscritos en la liga son los mismos 18.
  ivan: ["Iván Muestra", "1997-08-15"], emilio: ["Emilio Muestra", "2001-02-27"], hugo: ["Hugo Muestra", "1994-09-09"], oscar: ["Óscar Muestra", "1996-12-03"], diego: ["Diego Muestra", "1999-03-18"], rafa: ["Rafa Muestra", "2002-07-22"], santi: ["Santi Muestra", "2003-01-08"],
};
// Los dos accesos del equipo de muestra: ya existen (semilla.js), aquí se les pone su pasado.
const PROPIOS = { andres: [1, "Andrés Muestra"], gabo: [7, "Gabo Muestra"] };
const EQ = { eq: "Equipo de muestra", riv: "Rival de muestra", vis: "Club Centro" }; // el rival del J5 es el mismo que trae el calendario del equipo (data/clubs/muestra/teams/principal.json)
const LISTA = {
  2024: { eq: "memo 2, luis 10, beto 5, edgar 3, hector 11, andres 1", riv: "omar 1, paco 4, raul 6, nico 9, tito 8", vis: "javi 1, leo 8, kike 7" },
  2025: { eq: "luis 10, beto 5, edgar 3, hector 11, iker 4, dani 7, andres 1, gabo 9", riv: "luis2 14, omar 1, paco 4, raul 6, nico 9, quique 5, tito 8", vis: "javi 1, leo 8, kike 7, marco 6" },
  // Hoy, el equipo con los mismos dorsales que su plantel (Andrés 1 y Gabo 9 se inscriben en semilla.js).
  hoy: { eq: "luis 10, dani 2, edgar 3, hector 4, iker 5, emilio 6, beto 7, memo 8, ivan 11, fer 12, oscar 13, chava 14, hugo 15, diego 16, rafa 18, santi 20", riv: "luis2 10, nico 9, omar 1, paco 4, quique 5, raul 6, saul 7, tono 8", vis: "javi 1, leo 8, marco 6, pepe 5, kike 7" },
};
const pares = (t) => t.split(", ").map((x) => x.split(" "));

export function sembrarHistorial(d, { liga, TM, temporada, encargado }) {
  const no = (k, f) => { d[k] = (d[k] || []).filter((x) => !f(x)); }, mio = new Set([...Object.keys(GENTE).map((_, i) => uid(101 + i)), uid(199)]), P = Object.fromEntries([...Object.keys(GENTE).map((k, i) => [k, uid(101 + i)]), ...Object.entries(PROPIOS).map(([k, [n]]) => [k, uid(n)])]), NOM = (k) => (GENTE[k] || PROPIOS[k].slice(1))[0];
  no("lplayers", (x) => mio.has(x.id)); no("lregs", (x) => mio.has(x.player_id)); no("sanc", (x) => mio.has(x.player_id)); no("mplay", (x) => String(x.match_id).startsWith(TM)); no("pdis", (x) => x.split("|").some((y) => mio.has(y))); no("pmer", (m) => mio.has(m.keep_id));
  const hoy = Date.now(), iso = (t) => new Date(t).toISOString(), hace = (n) => iso(hoy - n * D), base = { league_id: liga, schedule: null };
  const T = { 2024: [TM + "-24", "Torneo de muestra 2024", "2024", "2024-01-10T18:00:00.000Z"], 2025: [TM + "-25", "Torneo de muestra 2025", "2025", "2025-01-12T18:00:00.000Z"], hoy: [TM, null, temporada, iso(new Date(jornada(1)).getTime() - 12 * D)] }; // las jornadas de hoy: jornadas-muestra.js
  Object.values(T).reverse().forEach(([id, name, season, at]) => name && d.tourn.unshift({ id, league_id: liga, status: "draft", created_at: at, updated_at: at, name, season, category: null, modality: 11, day: null, shift: null, fee: null, fee_note: null, rules: null, pts_win: 3, pts_draw: 1, pts_loss: 0, tiebreakers: ["dg", "gf", "h2h", "fairplay"], format: "league", groups: 0, advance: 2 }));   // los pasados van antes, para que las listas abran en el de hoy
  d.tourn.find((x) => x.id === TM).created_at = T.hoy[3];
  const eid = (t, e) => T[t][0] + "-" + e;
  Object.keys(T).forEach((t) => Object.keys(EQ).forEach((e) => { if (!d.ttems.some((x) => x.id === eid(t, e))) d.ttems.push({ base: null, id: eid(t, e), tournament_id: T[t][0], league_id: liga, name: EQ[e], link_id: null, contact: null, status: "active", created_at: T[t][3] }); }));
  Object.entries(GENTE).forEach(([k, [name, birth_date, cara, id_kind]]) => { const pri = ["2024", "2025", "hoy"].find((t) => Object.values(LISTA[t]).some((l) => pares(l).some(([x]) => x === k)));
    d.lplayers.push({ id: P[k], league_id: liga, name, norm: norm(name), birth_date, doc_id: null, doc_norm: null, photo_path: cara ? `${liga}/${P[k]}/muestra.webp#${CARA(cara)}` : null, photo_src: "league", photo_new: null, status: "active", created_at: T[pri][3], updated_at: T[pri][3], id_kind: id_kind || null, id_checked_at: id_kind ? hace(35) : null, id_checked_by: id_kind ? encargado : null }); });
  let n = 0; const alta = (t, e, k, number, status = "active", x = {}) => d.lregs.push({ id: rid(++n), league_id: liga, player_id: P[k] || k, tournament_id: T[t][0], team_id: eid(t, e), number: +number, status, via: "office", requested_by: encargado, decided_by: encargado, decided_at: T[t][3], note: null, consent: null, token: cod(t === "hoy" && status === "active" ? 101 + Object.keys(GENTE).indexOf(k) : 1000 + n), created_at: T[t][3], ...x });
  Object.entries(LISTA).forEach(([t, l]) => Object.entries(l).forEach(([e, g]) => pares(g).forEach(([k, num]) => (t === "hoy" && k === "kike" ? 0 : alta(t, e, k, num)))));
  const J3 = new Date(jornada(3)).getTime(); // se cambia de equipo entre la jornada 3 y la 4
  { const c = d.lregs.find((r) => r.player_id === P.luis && r.tournament_id === TM && r.status === "active"); if (c) c.role = "captain"; }   // el capitán del equipo de muestra: así dice su credencial
  alta("hoy", "vis", "kike", 7, "removed", { note: "Cambio de equipo", decided_at: iso(J3 + 2 * D) }); alta("hoy", "riv", "kike", 17, "active", { created_at: iso(J3 + 3 * D), decided_at: iso(J3 + 3 * D) });
  Object.values(PROPIOS).forEach(([k]) => { d.lregs.filter((r) => r.player_id === uid(k) && r.tournament_id === TM).forEach((r) => Object.assign(r, { created_at: T.hoy[3], decided_at: T.hoy[3], token: cod(900 + k) })); d.lplayers.find((x) => x.id === uid(k)).created_at = T[k === 1 ? 2024 : 2025][3]; });
  // Los dos que se llaman igual: la liga ya dijo que son personas distintas. Tito, que jugó dos temporadas, vuelve por un enlace con su mismo nombre y fecha: falta decidir.
  (d.pdis = d.pdis || []).push([P.luis, P.luis2].sort().join("|"));
  d.lplayers.push({ id: uid(199), league_id: liga, name: "Tito Muestra", norm: "tito muestra", birth_date: GENTE.tito[1], doc_id: null, doc_norm: null, photo_path: null, photo_src: "league", photo_new: null, status: "pending", created_at: hace(1), updated_at: hace(1) });
  alta("hoy", "vis", uid(199), 12, "pending", { via: "link", requested_by: null, decided_by: null, decided_at: null, created_at: hace(1), consent: { version: 1, by: "self", guardian_name: null, minor: false, via: "link", at: hace(1), attested_by: null } });

  let m = 0, ev = Math.max(0, ...(d.mevents || []).map((x) => +x.id || 0)); d.mplay = d.mplay || []; d.mevents = d.mevents || [];
  // juego(torneo, jornada, fecha, casa, visita, "goles", "quién hizo qué", con lista o sin lista). «nombre=» es un acta vieja que solo trae el nombre.
  const juego = (t, round, at, h, a, res, hechos, lista = true) => {
    const id = T[t][0] + "-h" + ++m, [hg, ag] = res ? res.split("-").map(Number) : [null, null], fuera = new Set(), de = {};
    d.lmatches.push({ id, tournament_id: T[t][0], league_id: liga, round, starts_at: at, venue: "Campo Reforma", home_id: eid(t, h), away_id: eid(t, a), status: res ? "played" : "scheduled", home_goals: hg, away_goals: ag, home_pens: null, away_pens: null, notes: null, stage: "league", group_label: null, ko_round: null, ko_slot: null, updated_at: at });
    (hechos ? hechos.split(", ") : []).forEach((x) => { const [e, q, k, c] = x.split(" "), solo = q.endsWith("="), kind = { g: "goal", a: "yellow", r: "red" }[k]; if (k === "x") return fuera.add(e + q);
      d.mevents.push({ id: ++ev, match_id: id, league_id: liga, team_id: eid(t, e), player: solo ? q.slice(0, -1).replace(/_/g, " ") : NOM(q), player_id: solo ? null : P[q], kind, n: +c || 1 }); if (!solo) de[P[q]] = 1; });
    if (res && lista) [h, a].forEach((e) => d.lregs.filter((r) => r.team_id === eid(t, e) && r.status !== "pending" && r.created_at <= at && (r.status === "active" || r.decided_at >= at)).forEach((r) => { const k = Object.keys(P).find((z) => P[z] === r.player_id); if (!fuera.has(e + k)) d.mplay.push({ match_id: id, player_id: r.player_id, team_id: r.team_id, league_id: liga }); }));
    return id;
  };
  juego("2024", "J1", "2024-02-04T18:00:00.000Z", "eq", "riv", "2-1", "eq L._Muestra= g, eq memo g, riv tito g", false); juego("2024", "J2", "2024-02-11T18:00:00.000Z", "vis", "eq", "1-3", "vis Kike_M.= g, eq luis g 2, eq memo a, eq hector g", false); juego("2024", "J3", "2024-02-18T18:00:00.000Z", "riv", "vis", "0-2", "vis Kike_M.= g, vis leo g, riv raul a", false);
  juego("2025", "J1", "2025-02-09T18:00:00.000Z", "eq", "riv", "2-2", "eq luis g, eq gabo g, riv luis2 g, riv nico g, riv raul a"); juego("2025", "J2", "2025-02-16T18:00:00.000Z", "vis", "eq", "0-1", "eq gabo g, vis kike a, eq dani x"); juego("2025", "J3", "2025-02-23T18:00:00.000Z", "riv", "vis", "3-1", "riv luis2 g, riv tito g, riv nico g, vis kike g, vis leo a, riv quique x"); juego("2025", "J4", "2025-03-02T18:00:00.000Z", "riv", "eq", "1-2", "riv nico g, eq luis g, eq beto g, eq luis a, riv luis2 r");
  juego("hoy", "J1", jornada(1), "eq", "vis", "3-1", "eq luis g, eq gabo g, eq memo g, vis kike g, eq edgar a, eq hector x, eq fer x, eq rafa x, eq santi x"); juego("hoy", "J2", jornada(2), "riv", "eq", "2-2", "riv luis2 g, riv nico g, eq luis g, eq gabo g, riv nico a, eq gabo a, eq chava x, eq beto x, eq rafa x, eq santi x"); juego("hoy", "J3", jornada(3), "vis", "eq", "2-1", "vis kike g, vis leo g, eq luis g, vis leo a, eq hector x, eq memo x, eq rafa x, eq santi x"); const u = juego("hoy", "J4", jornada(4), "riv", "eq", "0-4", "eq luis g, eq iker g, eq memo g, eq edgar g, riv nico r, riv kike a, eq beto x, eq dani x, eq rafa x, eq santi x");
  // Del J1 al J5, los mismos rivales, marcadores, goleadores y quién no jugó que el calendario del equipo (data/clubs/muestra/teams/principal.json).
  // El J5 es el mismo partido que el equipo tiene en su calendario: en casa contra Club Centro, el domingo que viene a las 6 p.m.
  juego("hoy", "J5", jornada(5), "eq", "vis"); juego("hoy", "J6", jornada(6), "riv", "eq");
  d.sanc = d.sanc || []; const sanc = (id, k, e, o) => d.sanc.push({ id: uid(id), league_id: liga, team_id: eid("hoy", e), player_id: P[k], player: GENTE[k][0], kind: "suspension", reason: "", evidence: null, matches: null, points: null, amount: null, starts_on: null, ends_on: null, match_id: null, charge_id: null, status: "active", created_by: encargado, created_at: hace(6), updated_at: hace(6), ...o });
  sanc(301, "nico", "riv", { reason: "Roja directa en la jornada 4", matches: 2, match_id: u }); sanc(302, "luis2", "riv", { reason: "Roja en la temporada anterior", matches: 1, status: "served", created_at: "2025-03-03T18:00:00.000Z", team_id: eid("2025", "riv") });
}
