// Prueba de carga (Grafana k6) contra una liga de prueba. Cada máquina hace su parte; juntas, la carga completa. Ver tests/carga/LEEME.md.
import http from "k6/http"; import { sleep, check } from "k6"; import { Trend, Counter } from "k6/metrics"; import exec from "k6/execution";
const S = JSON.parse(open("./sesion.json")), ETAPAS = (__ENV.ETAPAS || "25,50,100,150").split(",").map(Number), SEG = Number(__ENV.SEG || 45), PAUSA = Number(__ENV.PAUSA || 10);
if (!/^prueba-nube-\d+$/.test(S.liga)) throw new Error("Solo contra una liga de prueba");
const N = ETAPAS.length, tot = N * SEG;
const T = {}; for (const k of ["visita", "equipo", "captura"]) for (let i = 0; i < N; i++) { T[k + i] = new Trend(`${k}_${i}`, true); }
const F = {}, Q = {}; for (let i = 0; i < N; i++) { F[i] = new Counter("fallas_" + i); Q[i] = new Counter("pedidos_" + i); }
const topes = new Counter("topes"), fallas = new Counter("fallas_total");
const rampa = (f) => ETAPAS.flatMap((v) => [{ target: Math.max(1, Math.round(v * f)), duration: "8s" }, { target: Math.max(1, Math.round(v * f)), duration: SEG - 8 + "s" }]);
export const options = {
  scenarios: {
    visitantes: { executor: "ramping-vus", exec: "visita", startVUs: 0, stages: rampa(1), gracefulRampDown: "5s", gracefulStop: "10s" },
    equipos: { executor: "ramping-vus", exec: "equipo", startVUs: 0, stages: rampa(Number(__ENV.EQUIPOS || 0.15)), gracefulRampDown: "5s", gracefulStop: "10s" },
    encargado: { executor: "constant-vus", exec: "captura", vus: 2, duration: tot + "s", gracefulStop: "10s" },
  },
  // Freno: si se atora, se para sola para no castigar a la base.
  thresholds: { http_req_failed: [{ threshold: "rate<0.25", abortOnFail: true, delayAbortEval: __ENV.FRENO || "20s" }], http_req_duration: [{ threshold: "p(95)<8000", abortOnFail: true, delayAbortEval: __ENV.FRENO || "20s" }] },
  summaryTrendStats: ["med", "p(95)", "max", "count"], discardResponseBodies: false, noVUConnectionReuse: false,
};
const etapa = () => Math.min(N - 1, Math.floor(exec.instance.currentTestRunDuration / 1000 / SEG));
const cab = (tk) => ({ headers: { apikey: S.key, "content-type": "application/json", "accept-encoding": "gzip", ...(tk ? { authorization: "Bearer " + tk } : {}) }, timeout: "20s" });
const mide = (k, rs) => { const e = etapa(); let peor = 0; for (const r of rs) { Q[e].add(1); const tope = r.status === 200 && r.body && r.body.length < 60 && r.body.includes('"rate"'); if (tope) topes.add(1); if (!check(r, { "contesta bien": (x) => x.status >= 200 && x.status < 300 }) && !tope) { F[e].add(1); fallas.add(1); } peor = Math.max(peor, r.timings.duration); } T[k + e].add(peor); };
const rpc = (n, b, tk) => ["POST", `${S.url}/rest/v1/rpc/${n}`, JSON.stringify(b), cab(tk)], lee = (q, tk) => ["GET", `${S.url}/rest/v1/${q}`, null, cab(tk)];
// PAGINA: los visitantes lo piden a la página, que lo reparte (cloudflare/proteger.js), igual que app/reparto.js
const pub = (n, b) => (__ENV.PAGINA ? ["GET", `${__ENV.PAGINA}/_d?viva=1&f=${n}&l=${b.l}` + (b.tid ? `&tid=${b.tid}` : ""), null, { timeout: "20s" }] : rpc(n, b));
const piensa = () => sleep(PAUSA * (0.6 + Math.random() * 0.8));
const uno = (l) => l[Math.floor(Math.random() * l.length)];
// Alguien abre la página, mira un torneo (tabla, resultados y goleo salen de ahí mismo) y luego otro.
export function visita() {
  const r1 = http.batch([pub("public_league", { l: S.liga })]), t = uno(S.torneos), r2 = http.batch([pub("public_tournament", { l: S.liga, tid: t })]); mide("visita", [...r1, ...r2]); piensa();
  mide("visita", http.batch([pub("public_tournament", { l: S.liga, tid: uno(S.torneos) })])); piensa();
}
// Un equipo o jugador con su cuenta abre la app: su equipo, su plantel, disponibilidad, resultados y pagos.
export function equipo() {
  const q = S.equipos[exec.vu.idInTest % S.equipos.length], k = q.token, f = `club_id=eq.${q.c}&team_id=eq.${q.t}`;
  mide("equipo", http.batch([lee(`members?select=*&${f}&user_id=eq.${q.uid}`, k), rpc("my_teams", {}, k), rpc("team_doc", { c: q.c, t: q.t }, k), rpc("team_availability", { c: q.c, t: q.t }, k), lee(`results?select=*&${f}`, k), rpc("team_links", { c: q.c, t: q.t }, k)])); piensa();
}
// El encargado captura un resultado con goleadores, uno tras otro, como en domingo.
export function captura() {
  const i = exec.scenario.iterationInTest, p = S.libres[i % S.libres.length], g = 1 + i % 4;
  mide("captura", http.batch([rpc("record_result", { l: S.liga, mid: p.id, hg: g, ag: 0, events: [{ team: p.h, kind: "goal", player: "Jugador " + (i % 40), n: g }] }, S.jefe)])); sleep(6);
}
export function handleSummary(d) {
  const m = d.metrics, v = (n, k) => (m[n] ? Math.round(m[n].values[k]) : null), out = { liga: S.liga, etapas: ETAPAS.map((x, i) => ({ visitantes: x, equipos: Math.max(1, Math.round(x * 0.15)), encargados: 2, pedidos: v("pedidos_" + i, "count"), fallas: v("fallas_" + i, "count") || 0, ...Object.fromEntries(["visita", "equipo", "captura"].map((k) => [k, { med: v(`${k}_${i}`, "med"), p95: v(`${k}_${i}`, "p(95)"), max: v(`${k}_${i}`, "max"), n: v(`${k}_${i}`, "count") }])) })), topes: v("topes", "count") || 0, bajadosMB: m.data_received ? +(m.data_received.values.count / 1048576).toFixed(1) : 0, duro: Math.round(d.state.testRunDurationMs / 1000) };
  return { stdout: "\nRESULTADO " + JSON.stringify(out) + "\n", "resultado.json": JSON.stringify(out) };
}
