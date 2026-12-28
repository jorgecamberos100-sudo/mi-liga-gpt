// La app conectada a una base de verdad (PostgreSQL temporal): el mismo código que corre en el celular, de principio a fin.
import { register } from "node:module"; import { readFileSync } from "node:fs";
register("./ganchos.mjs", import.meta.url);
const ls = new Map(); globalThis.localStorage = { getItem: (k) => ls.get(k) ?? null, setItem: (k, v) => ls.set(k, String(v)), removeItem: (k) => ls.delete(k) }; globalThis.sessionStorage = globalThis.localStorage;
globalThis.location = { search: "", hash: "", pathname: "/", origin: "https://prueba", href: "https://prueba/" };
const { sesion, psql } = await import("./supabase_falso.mjs");
let base = true; // con false, la base "no contesta"
globalThis.fetch = async (u, o) => {
  u = String(u); if (u.startsWith("file:")) { try { const t = readFileSync(new URL(u.split("?")[0]), "utf8"); return { ok: true, json: async () => JSON.parse(t) }; } catch (e) { return { ok: false }; } }
  if (u === "https://x.supabase.co/functions/v1/alta") { const { email } = JSON.parse(o.body); if ([...sesion.emails.values()].includes(email)) return { ok: false, json: async () => ({ error: "User already registered" }) };
    const id = psql(`insert into auth.users values (gen_random_uuid(), '${email}') returning id`, true).out; sesion.emails.set(id, email); return { ok: true, json: async () => ({ ok: true }) }; }
  throw new Error("red: " + u);
};
let bien = 0, mal = 0; const check = (n, c, i) => { if (c) { bien++; console.log("  ok  ", n); } else { mal++; console.log("  FALLA", n, "->", i === undefined ? "" : JSON.stringify(i)); } };
const falla = async (p, re) => { try { await p; return false; } catch (e) { return re ? re.test(friendly(e)) || friendly(e) : true; } };
const { api, init, friendly, mode } = await import("../../app/cloud.js"); const D = await import("../../app/reforma/datos.js"), { loadClub, loadTeam } = await import("../../app/data.js"), { enrich } = await import("../../app/live.js");
await init(); check("la app está en modo real", mode === "supabase", mode);
const L = await D.archivo(), codigo = process.env.CODIGO, entrar = async (e) => { await api.signOut(); await api.signIn(e, "secreta1"); }, alta = async (e) => { await api.signOut(); await api.signUp(e, "secreta1"); };

console.log("La página pública");
const TS = await D.torneos(); check("los torneos salen una sola vez y en orden", TS.map((t) => t.id).join() === L.torneos.map((t) => t.id).join(), TS);
const f0 = L.torneos[0], t0 = await D.torneo(f0.id); check("con equipos, partidos y goleo", t0.equipos.length === f0.equipos.length && t0.partidos.length === f0.partidos.length && t0.goleo.length === f0.goleo.length && !!t0.raw, [t0.equipos.length, t0.partidos.length]);
check("la tabla es la que publicó la liga", JSON.stringify(t0.tabla.filas.map((x) => [x.equipo, x.pts])) === JSON.stringify(f0.tabla.filas.map((x) => [x.equipo, x.pts])));

console.log("Encargado de la liga");
check("contraseña corta: aviso claro", (await falla(api.signUp("jefe@x.com", "123"), /8 caracteres/)) === true);
await alta("jefe@x.com"); check("crea su cuenta y queda dentro", (await api.user()).email === "jefe@x.com");
await api.signOut(); check("un correo repetido no crea otra cuenta", (await falla(api.signUp("jefe@x.com", "secreta1"), /ya tiene cuenta/)) === true); await entrar("jefe@x.com");
check("código equivocado", (await api.acceptAdminInvite("0000-0000-0000")).error === "invalid");
const r = await api.acceptAdminInvite(codigo); check("toma su liga con el código", r.ok && r.league_id === L.id, r);
check("ve su panel", (await api.league(L.id)).me.role === "owner" && (await api.tournaments(L.id)).length === L.torneos.length);
const tor = (await api.tournaments(L.id)).find((t) => t.ref === f0.id), td = await api.tournamentData(L.id, tor.id), prox = td.matches.find((m) => m.status === "scheduled"), casa = td.teams.find((x) => x.id === prox.home_id);
await api.recordResult(L.id, prox.id, 3, 1, [{ team: casa.id, player: "Goleador Prueba", kind: "goal", n: 3 }], null, null, null);
const t1 = await D.torneo(f0.id), pj = t1.partidos.find((p) => p.id === prox.id); check("el resultado que captura sale en la página", pj && pj.gl === 3 && pj.gv === 1, pj);
check("el goleo publicado se conserva y lo nuevo se suma", f0.goleo.every((g) => t1.goleo.some((x) => x.jugador === g.jugador && x.goles === g.goles)) && t1.goleo.some((x) => x.jugador === "Goleador Prueba" && x.goles === 3), t1.goleo);
const cInv = await api.createInvite(L.id, { label: "Equipos" }); await api.setPrivacy(L.id, { notice: "x".repeat(100), contact: "liga@x.com", minors: false });

console.log("Administrador de equipo");
await alta("admin@x.com"); await api.setRoles(["team"]); const E = await api.createTeam("Deportivo Prueba", 11), A = [E.club, E.team];
check("su equipo nace con la estética de la liga", (await loadClub(E.club)).club.theme.colors.primary === "#ff7800");
const p1 = await api.addPlayer(...A, { name: "Juan Pérez", number: "10", pos: "DC" }), p2 = await api.addPlayer(...A, { name: "Pepe Ruiz", number: "7", pos: "EXT" });
check("pide unirse a la liga", (await api.requestLink(cInv, ...A)).ok); await entrar("jefe@x.com"); const lk = (await api.leagueLinks(L.id)).find((x) => x.status === "pending"); check("la liga lo aprueba", (await api.decideLink(L.id, lk.id, true)).pro === true);
await entrar("admin@x.com"); const LU = { form: "4-3-3", slots: [p1, p2, null], pos: [null, { x: 30.5, y: 40 }, null] }; await api.setLineup(...A, LU); await api.saveMatch(...A, { rival: "Rival FC", date: "2027-01-10T18:00:00-08:00", home: true }); await api.saveFinance(...A, { cuota: 500, liga: [], gastos: [] });
await api.setCrest(E.club, new Blob(["x"], { type: "image/png" })); check("sube su escudo", /photos\/.*crest-deportivo-prueba/.test((await loadClub(E.club)).club.crest));

console.log("Jugador");
await alta("juan@x.com"); check("espera a que lo aprueben", (await api.join(...A, p1, "Juan")) === "pending" && (await api.misEquipos())[0].status === "pending");
let T = await loadTeam(...A); check("mientras, no ve alineación ni cuentas", !T.lineup && !T.finance);
await entrar("admin@x.com"); const pen = await api.pending(...A); check("el administrador ve la solicitud", pen.length === 1); await api.decide(...A, pen[0].user_id, "approved");
await entrar("juan@x.com"); T = await loadTeam(...A); check("aprobado: ve la alineación que armó su administrador", JSON.stringify([T.lineup.slots, T.lineup.pos]) === JSON.stringify([LU.slots, LU.pos]), T.lineup); check("y las cuentas de su equipo", T.finance && T.finance.cuota === 500);
const en = await enrich(E.club, T, (await loadClub(E.club)).players); check("su pantalla se arma completa y como jugador", en.live.approved && !en.live.admin && !en.live.error, en.live.error && en.live.error.message);
await api.reportPayment(...A, { kind: "cuota", amount: 250, detail: "", file: new Blob(["x"], { type: "image/jpeg" }) }); check("reporta su pago", (await api.myPayments(...A))[0].status === "pending");
check("no puede mover la alineación", (await falla(api.setLineup(...A, LU), /No tienes permiso/)) === true); check("ni agregar jugadores", (await falla(api.addPlayer(...A, { name: "X Y" }), /No tienes permiso/)) === true); check("ni entrar al panel de la liga", (await api.league(L.id)) === null);
await entrar("admin@x.com"); const pp = await api.pendingPayments(...A).catch((e) => e); check("el administrador ve el pago por revisar", Array.isArray(pp) ? pp.length === 1 : /createSignedUrl/.test(String(pp)), String(pp));
await api.decidePayment(...A, psql("select id from payments", true).out, "approved"); check("lo aprueba y cuenta", (await api.paid(...A)).length === 1);

console.log("De fuera");
await api.signOut(); T = await loadTeam(...A); check("sin cuenta no se ven alineación ni cuentas", !T.lineup && !T.finance); check("sin cuenta no hay panel de liga", (await api.league(L.id)) === null);
check("un enlace de equipo que no existe avisa claro", (await (async () => { await alta("perdido@x.com"); return falla(api.join("no-existe", "principal", "", "Perdido"), /No se encontró ese equipo/); })()) === true);
psql(`alter function public.public_league(text) rename to apagada`, true); await new Promise((k) => setTimeout(k, 4100)); const sin = await D.torneos(), ts = await D.torneo(f0.id); check("si la base no contesta, la página sigue con lo publicado", sin.length === L.torneos.length && ts.equipos.length === f0.equipos.length); psql(`alter function public.apagada(text) rename to public_league`, true);
console.log(`\n${bien} pruebas pasaron, ${mal} fallaron`); process.exit(mal ? 1 : 0);
