// Cuentas reales sin señal (app/sinsenal.js): qué se guarda, qué se contesta, qué queda por subir y que nadie encime lo de otro.
import { readFileSync } from "node:fs";
let ok = 0, mal = 0; const check = (n, c, i = "") => { c ? ok++ : mal++; if (!c) console.log("  FALLA " + n + " -> " + JSON.stringify(i)); };
// ---- un almacén de mentiras con lo que se usa de IndexedDB
const S = {}; const req = (r) => { const q = { result: r }; queueMicrotask(() => q.onsuccess && q.onsuccess({ target: q })); return q; };
const tienda = (m) => ({ get: (k) => req(m.get(k)), put: (v, k) => { m.set(k, structuredClone(v)); return req(k); }, delete: (k) => { m.delete(k); return req(); }, getAll: () => req([...m.values()]), clear: () => { m.clear(); return req(); }, openCursor: () => { const ks = [...m.keys()]; let i = 0; const q = {}; const da = () => queueMicrotask(() => { q.result = i < ks.length ? { key: ks[i], delete: () => m.delete(ks[i]), continue: () => { i++; da(); } } : null; q.onsuccess && q.onsuccess(); }); da(); return q; } });
globalThis.indexedDB = { open() { const q = {}; queueMicrotask(() => { q.result = { createObjectStore: (n) => { S[n] = S[n] || new Map(); }, transaction: (n) => { const t = { objectStore: () => tienda(S[n]) }; setTimeout(() => t.oncomplete && t.oncomplete(), 1); return t; } }; q.onupgradeneeded(); q.onsuccess(); }); return q; } };
const ls = new Map(); globalThis.localStorage = { getItem: (k) => ls.get(k) ?? null, setItem: (k, v) => ls.set(k, String(v)), removeItem: (k) => ls.delete(k) };
const M = await import("../../app/sinsenal.js");

// ---- lo que se guarda para leer no puede ser algo que escriba
const sql = readFileSync(new URL("../../supabase/schema.sql", import.meta.url), "utf8"), F = {};
for (const t of sql.split(/create or replace function public\./i).slice(1)) { const n = /^\w+/.exec(t)[0], c = (/\$\$([\s\S]*?)\$\$/.exec(t) || [])[1] || ""; F[n] = t.slice(0, t.indexOf("$$")) + "$$" + c; }
for (const f of M.LEE) check("existe en la base " + f, !!F[f], f);
// team_requests_list solo tira solicitudes rechazadas de hace más de 90 días
for (const f of M.LEE) if (f !== "team_requests_list") check("no escribe datos de la liga " + f, F[f] && (/\bstable\b/i.test(F[f].split("$$")[0]) || !/\b(insert into|delete from)\s+(public\.)?(?!rate_)\w+|\bupdate\s+(public\.)?(?!rate_)\w+\s+set\b/i.test(F[f].split("$$").slice(1).join())), f);

// ---- la red
const U = "https://abc.supabase.co", K = "sb-abc-auth-token", yo = "u1"; let red = true, idas = 0, valor = 1;
ls.set(K, JSON.stringify({ user: { id: yo }, access_token: "t", expires_at: Date.now() / 1000 + 3600 }));
await M.prepara0({ url: U, key: "pk", dice: (e) => e.message, pide: async (u) => { idas++; if (!red) throw new TypeError("Failed to fetch"); return new Response(JSON.stringify({ v: valor }), { status: 200, headers: { "content-type": "application/json" } }); } });
const h = { authorization: "Bearer t", apikey: "pk" }, lee = (p, o = {}) => M.red(U + p, { headers: h, ...o }).then((r) => r.json());
check("con señal contesta la base", (await lee("/rest/v1/tournaments?select=*")).v === 1); await new Promise((k) => setTimeout(k, 20));
red = false; check("sin señal contesta lo guardado", (await lee("/rest/v1/tournaments?select=*")).v === 1); check("y se sabe que no hay señal", M.sinRed());
check("lo que nunca se vio avisa", await lee("/rest/v1/otra").then(() => false, (e) => /Failed to fetch/.test(e.message)));
check("lo que escribe no se contesta con lo guardado", await lee("/rest/v1/rpc/create_charges", { method: "POST", body: "{}" }).then(() => false, () => true));
{ const s = JSON.parse(ls.get(K)); ls.set(K, JSON.stringify({ ...s, user: { id: "u2" } })); check("otra cuenta no ve lo guardado de la primera", await lee("/rest/v1/tournaments?select=*").then(() => false, () => true)); ls.set(K, JSON.stringify(s)); }
{ const s = JSON.parse(ls.get(K)); ls.set(K, JSON.stringify({ ...s, expires_at: 1 })); check("sin señal, la sesión vencida se conserva", JSON.parse(M.bodega.getItem(K)).expires_at > Date.now() / 1000); red = true; await lee("/rest/v1/tournaments?select=*").catch(() => 0); await new Promise((k) => setTimeout(k, 20)); check("con señal se entrega tal cual, para renovarse", JSON.parse(M.bodega.getItem(K)).expires_at === 1); ls.set(K, JSON.stringify(s)); }
{ valor = 2; const v = await M.red(U + "/rest/v1/tournaments?select=*", { headers: { authorization: "Bearer pk" } }).then((r) => r.json()); check("si la sesión no se pudo renovar no se pregunta como visitante", v.v === 1, v); }

// ---- la lista por subir
const P = { m1: { id: "m1", home_id: "a", away_id: "b", status: "scheduled", home_goals: null, away_goals: null, updated_at: "1" }, m2: { id: "m2", home_id: "a", away_id: "b", status: "scheduled", home_goals: null, away_goals: null, updated_at: "1" }, m3: { id: "m3", home_id: "a", away_id: "b", status: "scheduled", home_goals: null, away_goals: null, updated_at: "1" } };
let hay = true; const hechas = [], cae = () => { if (!hay) throw new TypeError("Failed to fetch"); };
const vista = structuredClone(P);   // lo que la pantalla alcanzó a ver
const B = { async tournamentData() { return { teams: [{ id: "a", name: "A" }, { id: "b", name: "B" }], matches: Object.values(structuredClone(vista)), events: [] }; },
  async recordResult(l, mid, hg, ag) { cae(); hechas.push(["resultado", mid, hg, ag]); Object.assign(P[mid], { status: "played", home_goals: hg, away_goals: ag, updated_at: "9", updated_by: yo }); },
  async recordNoShow(l, mid) { cae(); hechas.push(["ausente", mid]); }, async setMatchPlayers(l, mid, t, ids) { cae(); hechas.push(["jugaron", mid, ids.length]); }, async matchRoster() { return [{ team_id: "a", player_id: "p1", played: false }]; },
  async gateRoster() { return { ine: true, deadline: null, guests: [], teams: [{ team_id: "a", team: "A", players: [{ id: "r1", player_id: "p1", name: "Uno", present: false }] }] }; }, async matchCheckins() { return []; },
  async gateIne(l, mid, rid, c) { cae(); hechas.push(["ine", rid]); return { present: true, can: "ine" }; }, async gateGuest(l, mid, t, n) { cae(); hechas.push(["invitado", n]); return { can: "ine", name: n }; }, async gateGuestUndo() {}, async gateUndo() {}, async registry() { return { players: [{ id: "p1", name: "Uno", photo_path: null }], regs: [{ token: "AbC123", player_id: "p1", team_id: "a", status: "active", number: 9 }] }; },
  async uploadActa(l, mid, b) { cae(); hechas.push(["foto", b.size]); return "acta-1"; }, async actaList() { cae(); return []; }, async actaUrl() { return null; }, async saveActaDraft(l, id, d) { cae(); hechas.push(["borrador", id, d.hg]); }, async confirmActa(l, id) { cae(); hechas.push(["confirma", id]); }, async discardActa() {},
  async setLineup(c, t, lu) { cae(); hechas.push(["alineacion", lu.form]); }, async dbTeam() { return { lineup: null }; }, async league() { return null; }, async signOut() { ls.delete(K); }, async signIn() {}, async playerPhotoUrl() { return null; } };
const sb = { from: () => ({ select: () => ({ eq: (_, id) => ({ maybeSingle: async () => { cae(); return { data: P[id] }; } }) }) }), storage: { from: () => ({ download: async () => ({ data: null }) }) } };
globalThis.CustomEvent = globalThis.CustomEvent || class {}; const A = M.envuelve(B, sb); red = true;
await A.tournamentData("l", "t"); hay = false; red = false;
await A.recordResult("l", "m1", 2, 1, [{ team: "a", player: "Uno", kind: "goal" }], null, null, null); await A.setMatchPlayers("l", "m1", "a", ["p1"]);
let d = await A.tournamentData("l", "t"), m1 = d.matches.find((x) => x.id === "m1"); check("sin señal el resultado queda y se ve", m1.status === "played" && m1.home_goals === 2 && m1.por_subir === true && d.events.length === 1, m1);
check("quién jugó también", (await A.matchRoster("l", "m1"))[0].played === true);
await A.recordResult("l", "m1", 3, 1, [], null, null, null); check("corregirlo sin señal no lo duplica", M.pendientes().filter((x) => x.tipo === "resultado").length === 1 && M.pendientes().find((x) => x.tipo === "resultado").hg === 3);
{ const x = await A.gateIne("l", "m1", "r1", false); check("la mesa pregunta por la INE", x.can === "ine" && !x.present, x); await A.gateIne("l", "m1", "r1", true); check("y lo deja presente", (await A.gateRoster("l", "m1")).teams[0].players[0].present && (await A.matchCheckins("l", "m1")).length === 1); await A.gateGuest("l", "m1", "a", "Nuevo Uno"); check("anota al nuevo", (await A.gateRoster("l", "m1")).guests.length === 1); }
{ const id = await A.uploadActa("l", "m2", new Blob(["foto"])); check("la foto queda en el aparato", /^local-/.test(id) && (await A.actaList("l", "m2")).length === 1); check("sin marcador no se confirma", await A.confirmActa("l", id).then(() => false, () => true)); await A.saveActaDraft("l", id, { hg: 0, ag: 4, events: [] }, "manual", ""); await A.confirmActa("l", id); d = await A.tournamentData("l", "t"); check("la hoja confirmada sale como resultado", d.matches.find((x) => x.id === "m2").away_goals === 4); }
{ const x = await A.deQuien("l", { home_id: "a", home: "A", away_id: "b", away: "B" }, "abc123"); check("dice de quién es la credencial escaneada", x && x.name === "Uno" && x.activo && x.team === "A", x); }
await A.recordResult("l", "m3", 1, 0, [], null, null, null); await A.setLineup("c", "t", { form: "4-4-2" }); check("la alineación sin subir se ve", (await A.dbTeam("c", "t")).lineup.form === "4-4-2");
Object.assign(P.m3, { status: "played", home_goals: 3, away_goals: 3, updated_at: "5", updated_by: "otra" }); check("nada salió todavía", hechas.length === 0, hechas);
hay = true; red = true; await M.sube(); await M.sube(); const que = hechas.map((x) => x.join());
check("al volver sube todo", ["resultado,m1,3,1", "jugaron,m1,1", "ine,r1", "invitado,Nuevo Uno", "foto,4", "borrador,acta-1,0", "confirma,acta-1", "alineacion,4-4-2"].every((x) => que.includes(x)), que);
check("primero el resultado y luego quién jugó", que.indexOf("resultado,m1,3,1") < que.indexOf("jugaron,m1,1")); check("nada se sube dos veces", new Set(que).size === que.length, que);
check("lo que otra persona capturó distinto no se encima", !que.some((x) => x.startsWith("resultado,m3")) && P.m3.home_goals === 3); const q = M.pendientes(); check("y queda para que él decida", q.length === 1 && q[0].choque && q[0].choque.hg === 3, q);
await A.signOut(); check("al salir se borra lo leído", ![...S.lee.keys()].some((k) => k.startsWith(yo + " "))); check("lo que falta por subir se conserva", S.cola.size === 1); check("y otra cuenta no lo ve", M.pendientes().length === 0);
console.log(`${ok} de ${ok + mal} pruebas pasaron`); process.exit(mal ? 1 : 0);
