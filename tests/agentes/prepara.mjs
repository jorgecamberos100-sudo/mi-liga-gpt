// Deja lista la liga de PRUEBA de cada agente y le escribe sus datos inventados. Nunca la liga real.
import { createClient } from "@supabase/supabase-js"; import { randomBytes } from "node:crypto"; import { readFileSync, writeFileSync } from "node:fs";
const LIGA = process.env.LIGA, QUIEN = process.env.PERSONA, RUN = process.env.CORRIDA; if (!/^prueba-nube-\d+$/.test(LIGA || "")) throw new Error("Solo contra una liga de prueba");
const con = JSON.parse(readFileSync(`ligas/${LIGA}/liga.json`, "utf8")).conexion, CODIGO = "PRUE-BANU-BE" + LIGA.slice(12), W = "http://localhost:8080/";
const ok = (r) => { if (r.error) throw new Error(r.error.message); return r.data; };
const datos = (n) => ({ email: `prueba-agente-${RUN}-${n}@example.com`, password: "Prueba" + randomBytes(4).toString("hex") });
async function cuenta(n) {
  const { email, password } = datos(n), r = await fetch(con.url + "/functions/v1/alta", { method: "POST", headers: { "content-type": "application/json", apikey: con.key }, body: JSON.stringify({ email, password }) }); if (!r.ok) throw new Error("alta " + r.status);
  const s = createClient(con.url, con.key, { auth: { persistSession: false } }); ok(await s.auth.signInWithPassword({ email, password })); return s;
}
const yo = datos(QUIEN); let url = W, extra = `Your organizer code (código de encargado): ${CODIGO}\nContact e-mail for the privacy notice: liga@example.com`;
if (QUIEN !== "encargado") {
  const j = await cuenta("jefe-" + QUIEN); if (!ok(await j.rpc("accept_admin_invite", { p_code: CODIGO })).ok) throw new Error("código");
  ok(await j.rpc("set_privacy", { l: LIGA, p: { notice: "Aviso de privacidad de prueba. La liga de prueba usa tu nombre y tu fecha de nacimiento solo para el registro del torneo de prueba.", contact: "liga@example.com" } }));
  const inv = ok(await j.rpc("create_invite", { l: LIGA, lbl: "Prueba", max_uses: null, days: null })), cod = typeof inv === "string" ? inv : inv.code;
  extra = `Name of your team: Halcones de Prueba\nCode of the league to join (código de la liga): ${cod}`;
  if (QUIEN === "jugador") {
    const a = await cuenta("admin"), q = ok(await a.rpc("create_team", { nm: "Halcones de Prueba", fmt: 11 }));
    for (const [n, d, p] of [["Kevin Prueba", "9", "DC"], ["Memo Prueba", "1", "POR"], ["Beto Prueba", "4", "EXT"]]) ok(await a.rpc("add_player", { c: q.club, t: q.team, nm: n, num: d, pos: p }));
    ok(await a.rpc("request_link", { p_code: cod, c: q.club, t: q.team, nm: "Halcones de Prueba" })); const [v] = ok(await j.from("league_teams").select("id").eq("league_id", LIGA)); ok(await j.rpc("decide_link", { l: LIGA, lt: v.id, approve: true }));
    url = `${W}#/${q.club}/${q.team}/inicio`; extra = "Your name in the team's list: Kevin Prueba\nYour team: Halcones de Prueba. The page already open is the link your team sent you.";
  }
}
writeFileSync("cuenta-agente.txt", `Test data, invented:\nE-mail: ${yo.email}\nPassword (at least 8 characters): ${yo.password}\n${extra}\n`); writeFileSync("url-agente.txt", url); console.log("Listo:", QUIEN, LIGA);
