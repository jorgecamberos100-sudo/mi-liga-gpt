// Deja lista una liga de PRUEBA para la prueba de carga: cuentas inventadas, calendario completo de una temporada y equipos. Nunca la liga real.
import { createClient } from "@supabase/supabase-js"; import { randomBytes } from "node:crypto"; import { readFileSync, writeFileSync } from "node:fs";
const LIGA = process.env.LIGA; if (!/^prueba-nube-\d+$/.test(LIGA || "")) throw new Error("Solo contra una liga de prueba (prueba-nube-N)");
const con = JSON.parse(readFileSync("ligas/liga-reforma-tijuana/liga.json", "utf8")).conexion, RUN = process.env.CORRIDA || String(Date.now()).slice(-7);
const ok = (r) => { if (r.error) throw new Error(r.error.message); return r.data; };
async function cuenta(n) {
  const email = `prueba-carga-${RUN}-${LIGA.slice(12)}-${n}@example.com`, password = randomBytes(12).toString("base64url");
  const r = await fetch(con.url + "/functions/v1/alta", { method: "POST", headers: { "content-type": "application/json", apikey: con.key }, body: JSON.stringify({ email, password }) });
  if (!r.ok) throw new Error("alta " + r.status);
  const s = createClient(con.url, con.key, { auth: { persistSession: false } }), d = ok(await s.auth.signInWithPassword({ email, password }));
  return { s, uid: d.user.id, token: d.session.access_token };
}
const jefe = await cuenta("jefe"), e = ok(await jefe.s.rpc("accept_admin_invite", { p_code: "PRUE-BANU-BE" + LIGA.slice(12) }));
if (!e.ok) throw new Error("código: " + JSON.stringify(e));
const torneos = ok(await jefe.s.from("tournaments").select("id,ref,name").eq("league_id", LIGA)), partidos = [];
for (const t of torneos) {   // todos contra todos: así la página pesa lo que pesaría con la temporada completa
  let q = ok(await jefe.s.from("tournament_teams").select("id").eq("tournament_id", t.id)).map((x) => x.id); if (q.length % 2) q.push(null);
  const ms = []; for (let j = 0; j < q.length - 1; j++) { for (let i = 0; i < q.length / 2; i++) { const h = q[i], a = q[q.length - 1 - i]; if (h && a) ms.push({ home: h, away: a, round: "Prueba " + (j + 1), starts_at: new Date(Date.UTC(2027, 0, 3 + j * 7, 16 + i)).toISOString(), venue: "Campo " + (1 + i % 4) }); } q = [q[0], q[q.length - 1], ...q.slice(1, -1)]; }
  ok(await jefe.s.rpc("league_create_matches", { l: LIGA, tid: t.id, ms }));
  const m = ok(await jefe.s.from("league_matches").select("id,home_id,away_id").eq("tournament_id", t.id).eq("status", "scheduled").like("round", "Prueba %"));
  partidos.push(...m.map((x) => ({ t: t.id, id: x.id, h: x.home_id, a: x.away_id })));
}
// la mitad ya jugados, con goleadores
const marca = (p, i) => { const g = i % 4, v = i % 3; return { l: LIGA, mid: p.id, hg: g, ag: v, events: [...(g ? [{ team: p.h, kind: "goal", player: "Jugador " + (i % 40), n: g }] : []), ...(v ? [{ team: p.a, kind: "goal", player: "Delantero " + (i % 40), n: v }] : [])] }; };
const jugados = partidos.filter((_, i) => i % 2); for (let i = 0; i < jugados.length; i += 6) await Promise.all(jugados.slice(i, i + 6).map(async (p, k) => ok(await jefe.s.rpc("record_result", marca(p, i + k)))));
const equipos = []; for (let i = 0; i < 6; i++) { const c = await cuenta("equipo" + i), r = ok(await c.s.rpc("create_team", { nm: `Carga ${LIGA.slice(12)} ${i}`, fmt: 11 })); for (let j = 0; j < 14; j++) ok(await c.s.rpc("add_player", { c: r.club, t: r.team, nm: "Prueba " + j, num: String(j + 1), pos: "DEF" })); equipos.push({ uid: c.uid, token: c.token, c: r.club, t: r.team }); }
writeFileSync("sesion.json", JSON.stringify({ url: con.url, key: con.key, liga: LIGA, torneos: torneos.map((t) => t.id), libres: partidos.filter((_, i) => i % 2 === 0), jefe: jefe.token, equipos }));
const peso = JSON.stringify(ok(await createClient(con.url, con.key).rpc("public_tournament", { l: LIGA, tid: torneos[0].id }))).length;
console.log(`Lista: ${partidos.length} partidos (${jugados.length} jugados), ${equipos.length} equipos de la app; el torneo pesa ${(peso / 1024).toFixed(0)} KB`);
