// Mide los encargos 2, 3, 4, 6 (y parte del 5 y el 7) en un Chromium real, igual que los ve la gente.
// Uso: node tests/encargos/medir.mjs http://localhost:8080/ salida/   (QUE=errores,clics,roles,datos para elegir)
// Cada encargo escribe salida/<encargo>.json y una línea de resumen en la consola.
import { chromium } from "playwright";
import fs from "fs";
const BASE = process.argv[2] || "http://localhost:8080/", OUT = process.argv[3] || "salida", QUE = (process.env.QUE || "errores,roles,clics,datos,captura").split(",");
fs.mkdirSync(OUT, { recursive: true });
const esp = (ms) => new Promise((r) => setTimeout(r, ms)), med = (a) => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[(s.length - 1) >> 1] + (s.length % 2 ? 0 : (s[s.length >> 1] - s[(s.length - 1) >> 1]) / 2) : null; };
// Espera a que la página cumpla algo. No usa waitForFunction de Playwright, que evalúa texto y la regla de seguridad
// de la página (sin 'unsafe-eval') lo bloquea: así se mide con las mismas reglas que tendrá la gente.
async function esperaQue(pg, fn, arg = null, { timeout = 30000 } = {}) {
  const t0 = Date.now();
  for (;;) { const v = await pg.evaluate(fn, arg).catch(() => false); if (v) return v; if (Date.now() - t0 > timeout) throw new Error("tiempo agotado esperando: " + String(fn).slice(0, 90)); await esp(60); }
}
const L = "liga/liga-reforma-tijuana/";
const br = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
const guarda = (n, d) => fs.writeFileSync(`${OUT}/${n}.json`, JSON.stringify(d, null, 1));

async function abrir({ w = 360, h = 800, tema = "oscura", modo = "web", cpu = 1, ruta = "#/w/inicio" } = {}) {
  const ctx = await br.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: w < 700 ? 2 : 1, isMobile: w < 700, hasTouch: w < 700, colorScheme: tema === "clara" ? "light" : "dark", locale: "es-MX", timezoneId: "America/Tijuana" });
  const pg = await ctx.newPage(); pg.errores = [];
  pg.on("pageerror", (e) => pg.errores.push("pageerror: " + String(e.message || e).slice(0, 300)));
  pg.on("console", (m) => { if (m.type() === "error") pg.errores.push("console: " + m.text().slice(0, 300) + (m.location().url ? " @" + m.location().url.replace(BASE, "") : "")); });
  pg.on("dialog", (d) => d.accept());
  if (cpu > 1) { const c = await ctx.newCDPSession(pg); await c.send("Emulation.setCPUThrottlingRate", { rate: cpu }); }
  await pg.goto(`${BASE}?modo=${modo}&tema=${tema}${ruta}`, { waitUntil: "load" });
  await pg.waitForSelector("#app .web, #app .ap, #app .top", { timeout: 30000 }); await esp(1500);
  return { ctx, pg };
}
const quieto = (pg) => esperaQue(pg, () => !document.getElementById("paso") && !document.body.classList.contains("viajando") && !document.body.classList.contains("llegando") && !(document.getElementById("escena") || { classList: { contains: () => 0 } }).classList.contains("rueda"), null, { timeout: 15000 }).catch(() => {});
async function irA(pg, r) { await pg.evaluate((r) => { location.hash = "#/" + r; }, r); await esp(300); await quieto(pg); await esp(400); }
async function comoRol(pg, rol) {
  await irA(pg, "w/entrar"); const b = await pg.waitForSelector(`[data-rol=${rol}]`); await esp(800); await b.click();
  await esperaQue(pg, () => /^#\/(liga|muestra)\//.test(location.hash), null, { timeout: 20000 }); await quieto(pg); await esp(800);
}
async function salir(pg) {
  await irA(pg, "cuenta"); const b = await pg.$("button:text-is('Salir'), [data-cl=out]"); if (!b) return false; await b.click(); await esp(1200); await quieto(pg); return true;
}
// Cuánto sobra de lado: «mueve» es lo que de verdad se puede desplazar (lo que siente la gente); «sobra» lo que mide la página.
const anchoDe = (pg) => pg.evaluate(() => { const d = document.documentElement, W = d.clientWidth, x0 = scrollX; scrollTo(99999, scrollY); const mueve = scrollX; scrollTo(x0, scrollY);
  const sobra = Math.max(d.scrollWidth, document.body.scrollWidth) - W; let quien = "", mas = 0;
  if (sobra > 1 || mueve > 0) for (const e of document.querySelectorAll("body *")) { const r = e.getBoundingClientRect(); if (r.right - W <= mas || !r.width) continue;
    let a = e, fijo = false; while (a && a !== document.body) { const c = getComputedStyle(a); if (c.position === "fixed" || /auto|scroll|hidden|clip/.test(c.overflowX) && a !== e) { fijo = true; break; } a = a.parentElement; }
    if (!fijo) { mas = r.right - W; quien = `${e.tagName.toLowerCase()}${e.id ? "#" + e.id : ""}.${String(e.className || "").split(" ").slice(0, 2).join(".")} (${Math.round(r.width)}px)`; } }
  return { sobra, mueve, quien }; });
const PUBLICAS = ["w/inicio", "w/torneos", "w/info", "w/entrar", "w/inscripciones", "w/patrocinios", ...["resumen", "liga", "resultados", "goleo", "equipos", "sancionados", "equipo/sinpot/resumen", "equipo/sinpot/plantilla", "equipo/sinpot/calendario"].map((s) => "w/t/primera/" + s), "w/t/intermedia/liga", "w/t/segunda/liga", "w/t/intermedia/goleo", "w/t/segunda/goleo"];
const PANELES = { admin: ["muestra/principal/inicio", "muestra/principal/partidos", "muestra/principal/plantel", "muestra/principal/alineacion", "muestra/principal/finanzas", "cuenta"],
  jugador: ["muestra/principal/inicio", "muestra/principal/partidos", "muestra/principal/plantel", "muestra/principal/alineacion", "mi-historial/muestra/principal", "cuenta"],
  liga: ["inicio", "torneos", "equipos", "jugadores", "credenciales", "sanciones", "finanzas", "ajustes"].map((s) => L + s).concat(["cuenta"]) };

// ---------- Encargo 6: errores y desplazamiento de lado ----------
async function errores() {
  const R = { combos: [], total_errores: 0, total_sobra: 0 };
  for (const [w, h] of [[360, 800], [1280, 800]]) for (const tema of ["clara", "oscura"]) for (const modo of ["web", "app"]) {
    const { ctx, pg } = await abrir({ w, h, tema, modo }); const c = { w, tema, modo, pantallas: 0, errores: [], sobra: [] };
    const ver = async (r, rol) => { await irA(pg, r); c.pantallas++; const a = await anchoDe(pg); if (a.sobra > 1 || a.mueve > 0) c.sobra.push(`${rol} ${r}: se mueve ${a.mueve}px, mide ${a.sobra}px de más (${a.quien})`); for (const e of pg.errores.splice(0)) c.errores.push(`${rol} ${r}: ${e}`); };
    for (const r of PUBLICAS) await ver(r, "visitante");
    for (const [rol, rs] of Object.entries(PANELES)) { await comoRol(pg, rol); for (const e of pg.errores.splice(0)) c.errores.push(`${rol} entrar: ${e}`); for (const r of rs) await ver(r, rol); await salir(pg); }
    R.combos.push(c); R.total_errores += c.errores.length; R.total_sobra += c.sobra.length; await ctx.close();
    console.log(`errores ${w} ${tema} ${modo}: ${c.pantallas} pantallas, ${c.errores.length} errores, ${c.sobra.length} con desplazamiento de lado`);
  }
  guarda("errores", R); return R;
}

// ---------- Encargo 3: cada rol ve solo lo suyo ----------
async function roles() {
  const { ctx, pg } = await abrir({ w: 360, h: 800 }), R = [];
  const mira = async (r) => { await irA(pg, r); return pg.evaluate(() => ({ hash: location.hash, h1: (document.querySelector(".top h1, h1:not(.sr), h2") || {}).textContent || "", texto: document.getElementById("app").innerText.slice(0, 400).replace(/\s+/g, " "),
    panelLiga: !!document.querySelector("[data-la], [data-lnav], .lg-nav") && /liga\//.test(location.hash), finanzasLiga: /Finanzas|Cargos|Movimientos/.test(document.getElementById("app").innerText), adminEquipo: !!document.querySelector("[data-cl=admin]") })); };
  const PRUEBA = ["w/inicio", L + "inicio", L + "finanzas", L + "jugadores", "muestra/principal/inicio", "muestra/principal/finanzas", "muestra/rival/inicio", "ejemplo/principal/inicio", "mi-historial/muestra/principal", "cuenta"];
  const fila = async (rol) => { const o = { rol, vistas: {} }; for (const r of PRUEBA) o.vistas[r] = await mira(r); return o; };
  R.push(await fila("visitante"));
  for (const rol of ["liga", "admin", "jugador"]) { await comoRol(pg, rol); const o = await fila(rol); o.llega = await pg.evaluate(() => location.hash); o.salio = await salir(pg); o.despues = {}; for (const r of [L + "inicio", "muestra/principal/finanzas", "cuenta"]) o.despues[r] = await mira(r); R.push(o); }
  guarda("roles", R); await ctx.close(); console.log("roles: listo (ver roles.json)"); return R;
}

// ---------- Encargo 2: lo que tarda la pantalla en responder a un toque ----------
// "responde": el primer cuadro en que la pantalla cambia (empieza la bandera o la cámara, o se pinta lo nuevo). "lista": la sección nueva quieta.
const SONDA = () => { window.__toque = (sel) => new Promise((ok) => {
  const el = document.querySelector(sel); if (!el) return ok({ error: "no está " + sel });
  const antes = document.getElementById("app").innerHTML, txt0 = document.getElementById("app").innerText, h0 = location.hash; let t0 = 0, resp = 0, estable = 0;
  const cambio = () => { const p = document.getElementById("paso"); if (p) { const b = p.querySelector(".ps-bandera"); return b && b.getAnimations().some((a) => a.playState === "running" && a.currentTime > 0); }
    const e = document.getElementById("escena"); if (e && e.classList.contains("rueda")) return [...e.querySelectorAll(".esc-toma")].some((t) => t.getAnimations().some((a) => a.playState === "running" && a.currentTime > 0));
    return document.getElementById("app").innerText !== txt0; };
  const quieta = () => !document.getElementById("paso") && !document.body.classList.contains("viajando") && !document.body.classList.contains("llegando") && !(document.getElementById("escena") && document.getElementById("escena").classList.contains("rueda")) && location.hash !== h0 && !document.querySelector("#app [data-rol], #app .hint:only-child") && document.getElementById("app").innerHTML !== antes && (estable = estable + 1) > 2;
  const cuadro = () => { const t = performance.now(); if (!resp && cambio()) resp = t - t0; if (resp && quieta()) return ok({ responde: Math.round(resp), lista: Math.round(t - t0) }); if (t - t0 > 15000) return ok({ responde: Math.round(resp) || null, lista: null }); requestAnimationFrame(cuadro); };
  addEventListener("click", (e) => { t0 = e.timeStamp; requestAnimationFrame(cuadro); }, { once: true, capture: true }); el.click(); }); };
async function clics() {
  const R = {};
  for (const modo of ["web", "app"]) for (const cpu of [1, 4]) {
    const k = `${modo} cpu${cpu}x`; R[k] = {};
    const { ctx, pg } = await abrir({ w: 360, h: 800, modo, cpu }); await pg.evaluate(SONDA);
    const toca = async (nombre, prepara, sel) => { const v = []; for (let i = 0; i < 5; i++) { await prepara(); await pg.evaluate(SONDA); const r = await pg.evaluate((s) => window.__toque(s), sel); v.push(r); await quieto(pg); await esp(500); }
      R[k][nombre] = { veces: v, responde: med(v.map((x) => x.responde).filter((x) => x != null)), lista: med(v.map((x) => x.lista).filter((x) => x != null)) }; console.log(`clics ${k} ${nombre}: responde ${R[k][nombre].responde} ms, lista ${R[k][nombre].lista} ms`); };
    const vis = (rx) => `a[href$="${rx}"]:not([hidden])`;
    // Tabla, Partidos y Goleo desde una sección del torneo (como se usa) y desde el inicio
    await toca("Tabla", () => irA(pg, "w/t/primera/resultados"), `${vis("/primera/liga")}`);
    await toca("Partidos", () => irA(pg, "w/t/primera/liga"), `${vis("/primera/resultados")}`);
    await toca("Goleo", () => irA(pg, "w/t/primera/liga"), `${vis("/primera/goleo")}`);
    await toca("Tabla desde el inicio", () => irA(pg, "w/inicio"), `${vis("/liga")}`);
    for (const [rol, n] of [["liga", "Entrar como encargado"], ["admin", "Entrar como administrador"], ["jugador", "Entrar como jugador"]]) await toca(n, async () => { await salir(pg); await irA(pg, "w/entrar"); await esp(800); }, `[data-rol=${rol}]`);
    await ctx.close();
  }
  guarda("clics", R); return R;
}

// ---------- Encargo 4: lo que se ve contra lo que está cargado ----------
async function datos() {
  const J = JSON.parse(fs.readFileSync(fs.existsSync("data/liga/reforma.json") ? "data/liga/reforma.json" : "ligas/liga-reforma-tijuana/liga.json", "utf8")), { ctx, pg } = await abrir({ w: 1280, h: 800 }), R = { torneos: [] };
  for (const t of J.torneos) {
    const o = { id: t.id, nombre: t.nombre, equipos: (t.equipos || []).length };
    await irA(pg, `w/t/${t.id}/liga`); o.tabla = await pg.$$eval("#app table tbody tr", (rs) => rs.map((r) => [...r.cells].map((c) => c.innerText.trim())));
    await irA(pg, `w/t/${t.id}/goleo`); o.goleo = await pg.$$eval("#app table tbody tr, #app .gol li, #app ol li", (rs) => rs.map((r) => r.innerText.replace(/\s+/g, " ").trim())); o.goleoTexto = await pg.evaluate(() => document.getElementById("app").innerText.slice(0, 1500));
    await irA(pg, `w/t/${t.id}/resultados`); o.partidosTexto = await pg.evaluate(() => document.getElementById("app").innerText);
    await irA(pg, `w/t/${t.id}/equipos`); o.equiposVistos = await pg.evaluate(() => document.querySelectorAll("#app .ec").length);
    R.torneos.push(o);
  }
  await irA(pg, "w/inicio"); R.inicio = await pg.evaluate(() => document.getElementById("app").innerText);
  guarda("datos", R); await ctx.close(); console.log("datos: listo (ver datos.json)"); return R;
}

// ---------- Encargos 5 y 7: el encargado captura resultados en su celular ----------
// Cuenta lo que haría una persona: toques, opciones elegidas en listas y letras escritas, y cuánto tarda la página en responder.
// Tiempo de una persona (estimado, a propósito sin prisa): 1 s por toque, 2 s por lista (abrir y elegir), 0.35 s por letra; más lo que tarda la página.
const HUMANO = { toque: 1, lista: 2, letra: 0.35 };
async function panelTorneo(pg, id) {
  await irA(pg, L + "torneos"); await pg.waitForSelector(`[data-la=open][data-id="${id}"], [role=tab][data-v=calendario]`); // si ya estaba abierto, se queda abierto
  if (await pg.$(`[data-la=open][data-id="${id}"]`)) await pg.click(`[data-la=open][data-id="${id}"]`); await pg.waitForSelector("[role=tab][data-v=calendario]"); await esp(300);
}
const tab = async (pg, v) => { await pg.click(`[role=tab][data-v=${v}]`); await pg.waitForSelector(`[role=tab][data-v=${v}][aria-selected=true]`); await esp(250); };
const leeTabla = (pg) => pg.$$eval(".tbl tbody tr", (rs) => Object.fromEntries(rs.map((r) => { const c = [...r.cells].map((x) => x.innerText.trim()); return [c[1].replace(/\s*\(retirado\)$/, ""), { pj: +c[2], g: +c[3], e: +c[4], p: +c[5], gf: +c[6], gc: +c[7], pts: parseInt(c[9]) }]; })));
const leeGoleo = (pg) => pg.$$eval(".tbl tbody tr", (rs) => Object.fromEntries(rs.map((r) => { const c = [...r.cells].map((x) => x.innerText.trim()); return [c[1] + "|" + c[2], +c[3]]; })));
// Un partido: marcador y renglones de gol o tarjeta. plan: { hg, ag, ev: [[lado, tipo]] }. Devuelve lo que costó.
async function capturaManual(pg, boton, plan, nombre) {
  const c = { toques: 0, listas: 0, letras: 0, ms: 0 }, t0 = Date.now(), cuenta = async (f) => { const a = Date.now(); await f(); c.ms += Date.now() - a; };
  await cuenta(async () => { await boton.click(); await pg.waitForSelector("#sheet form[data-tform=result] input[name=hg]"); }); c.toques++;
  await pg.fill("#sheet input[name=hg]", String(plan.hg)); c.toques++; c.letras += String(plan.hg).length;
  await pg.fill("#sheet input[name=ag]", String(plan.ag)); c.toques++; c.letras += String(plan.ag).length;
  const nombres = [];
  for (const [lado, tipo] of plan.ev) {
    await pg.click("#sheet [data-tj=evadd]"); c.toques++; const ev = (await pg.$$("#sheet .ev")).at(-1);
    const eq = await ev.$("[name=ev_team]"), ops = await eq.$$eval("option", (o) => o.map((x) => x.value)); if (lado === "v") { await eq.selectOption(ops[1]); c.listas++; }
    const pid = await ev.$("[name=ev_pid]");
    if (pid && (await pid.isVisible())) { const vs = (await pid.$$eval("option", (o) => o.map((x) => [x.value, x.textContent]))).filter((x) => x[0] && x[0] !== "otro"); const k = vs[(nombres.length * 3 + (lado === "v" ? 1 : 0)) % vs.length]; await pid.selectOption(k[0]); c.listas++; nombres.push(k[1].replace(/^#\d+\s*/, "")); }
    else { const n = `${nombre} ${lado}${nombres.length + 1}`; await (await ev.$("[name=ev_player]")).fill(n); c.toques++; c.letras += n.length; nombres.push(n); }
    if (tipo !== "goal") { await (await ev.$("[name=ev_kind]")).selectOption(tipo); c.listas++; }
  }
  await cuenta(async () => { await pg.click("#sheet form[data-tform=result] button[type=submit]"); await esperaQue(pg, () => document.getElementById("sheet").hidden, null, { timeout: 15000 }); await quieto(pg); await esp(200); }); c.toques++;
  c.persona_s = +(c.toques * HUMANO.toque + c.listas * HUMANO.lista + c.letras * HUMANO.letra + c.ms / 1000).toFixed(1); c.total_ms = Date.now() - t0; c.nombres = nombres; return c;
}
// La misma captura con «Captura rápida»: un toque por gol, dos por tarjeta; el marcador se suma solo.
async function capturaRapida(pg, boton, plan, nombre) {
  const c = { toques: 0, listas: 0, letras: 0, ms: 0, rapida: true }, t0 = Date.now(), cuenta = async (f) => { const a = Date.now(); await f(); c.ms += Date.now() - a; };
  await cuenta(async () => { await boton.click(); await pg.waitForSelector("#sheet form[data-tform=result] [data-rap]"); }); c.toques++;
  const nombres = [], vistos = { l: 0, v: 0 };
  for (const [lado, tipo] of plan.ev) {
    if (tipo !== "goal") { await pg.click(`#sheet [data-rk=${tipo}]`); c.toques++; }
    const eq = (await pg.$$("#sheet .rap-t"))[lado === "l" ? 0 : 1], js = await eq.$$(".rap-j:not(.otro)");
    if (js.length) { const b = js[(vistos[lado]++ * 3) % js.length]; await b.click(); c.toques++; nombres.push(await b.getAttribute("data-n")); }
    else { await (await eq.$(".rap-j.otro")).click(); c.toques++; const n = `${nombre} ${lado}${nombres.length + 1}`; const i = (await pg.$$("#sheet .ev [name=ev_player]")).at(-1); await i.fill(n); c.letras += n.length; nombres.push(n); }
  }
  const hg = await pg.inputValue("#sheet input[name=hg]"), ag = await pg.inputValue("#sheet input[name=ag]");
  c.marcador_solo = hg === String(plan.hg) && ag === String(plan.ag);
  if (hg !== String(plan.hg)) { await pg.fill("#sheet input[name=hg]", String(plan.hg)); c.toques++; c.letras++; }
  if (ag !== String(plan.ag)) { await pg.fill("#sheet input[name=ag]", String(plan.ag)); c.toques++; c.letras++; }
  await cuenta(async () => { await pg.click("#sheet form[data-tform=result] button[type=submit]"); await esperaQue(pg, () => document.getElementById("sheet").hidden, null, { timeout: 15000 }); await quieto(pg); await esp(200); }); c.toques++;
  c.persona_s = +(c.toques * HUMANO.toque + c.listas * HUMANO.lista + c.letras * HUMANO.letra + c.ms / 1000).toFixed(1); c.total_ms = Date.now() - t0; c.nombres = nombres; return c;
}
const PLANES = [[2, 1, [["l", "goal"], ["l", "goal"], ["v", "goal"], ["v", "yellow"]]], [0, 0, [["l", "yellow"]]], [3, 2, [["l", "goal"], ["l", "goal"], ["l", "goal"], ["v", "goal"], ["v", "goal"], ["l", "yellow"], ["v", "red"]]], [1, 1, [["l", "goal"], ["v", "goal"]]], [4, 0, [["l", "goal"], ["l", "goal"], ["l", "goal"], ["l", "goal"]]],
  [1, 2, [["l", "goal"], ["v", "goal"], ["v", "goal"], ["v", "yellow"], ["l", "yellow"]]], [2, 2, [["l", "goal"], ["l", "goal"], ["v", "goal"], ["v", "goal"]]], [0, 1, [["v", "goal"]]], [3, 1, [["l", "goal"], ["l", "goal"], ["l", "goal"], ["v", "goal"], ["l", "yellow"]]], [2, 0, [["l", "goal"], ["l", "goal"], ["v", "yellow"]]]].map(([hg, ag, ev]) => ({ hg, ag, ev }));
async function captura() {
  const R = { torneo: process.env.TORNEO || "sr-muestra", partidos: [], fallas: [] }, { ctx, pg } = await abrir({ w: 360, h: 800, cpu: 4 });
  const pide = (pg2) => pg2.evaluate(() => { const d = JSON.parse(localStorage.getItem("demo-db")); return d; });
  await comoRol(pg, "liga"); await panelTorneo(pg, R.torneo); await tab(pg, "calendario");
  // Que haya 10 partidos de liga por capturar: si faltan, se agregan (como lo haría el encargado)
  const pendientes = async () => { const bs = []; for (const b of await pg.$$("[data-la=result]")) if ((await b.innerText()).trim() === "Resultado") bs.push(b); return bs; };
  const ligaPend = async () => (await pg.evaluate((t) => { const d = JSON.parse(localStorage.getItem("demo-db")); return d.lmatches.filter((m) => m.tournament_id === t && m.status !== "played" && m.status !== "canceled" && (m.stage || "league") === "league").length; }, R.torneo));
  R.pendientes_al_inicio = await ligaPend(); let agregados = 0;
  R.base = await pg.evaluate((t) => { const d = JSON.parse(localStorage.getItem("demo-db") || "{}"); return { llaves: Object.keys(d), partidos: (d.lmatches || []).filter((m) => m.tournament_id === t).map((m) => `${m.round}|${m.stage}|${m.status}`) }; }, R.torneo);
  console.log("captura: base " + JSON.stringify(R.base).slice(0, 1500));
  // Datos de prueba: si faltan partidos de liga por capturar, se dejan programados los que hagan falta (J7 en adelante) entre los equipos del torneo.
  const falta = 10 - (await ligaPend());
  if (falta > 0) {
    agregados = await pg.evaluate(([t, n]) => { const d = JSON.parse(localStorage.getItem("demo-db")), ms = d.lmatches.filter((m) => m.tournament_id === t), base = ms.find((m) => m.status === "scheduled") || ms[0];
      const eq = [...new Set(ms.flatMap((m) => [m.home_id, m.away_id]))];
      for (let k = 0; k < n; k++) { const a = eq[k % eq.length], b = eq[(k + 1 + Math.floor(k / eq.length)) % eq.length]; d.lmatches.push({ ...base, id: base.id + "-prueba-" + k, home_id: a, away_id: b === a ? eq[(k + 2) % eq.length] : b, round: "J" + (7 + Math.floor(k / 2)), status: "scheduled", home_goals: null, away_goals: null, home_pens: null, away_pens: null, notes: "" }); }
      localStorage.setItem("demo-db", JSON.stringify(d)); return n; }, [R.torneo, falta]);
    await pg.evaluate(() => window.__reload && window.__reload()); await esp(800); await panelTorneo(pg, R.torneo); await tab(pg, "calendario");
  }
  R.agregados = agregados;
  await tab(pg, "tabla"); let antes = await leeTabla(pg); await tab(pg, "goleo"); let golAntes = await leeGoleo(pg); await tab(pg, "calendario");
  for (let i = 0; i < 10; i++) {
    const ids = await pg.evaluate((t) => { const d = JSON.parse(localStorage.getItem("demo-db")); const n = new Map(d.tteams ? [] : []); return d.lmatches.filter((m) => m.tournament_id === t && m.status !== "played" && m.status !== "canceled" && (m.stage || "league") === "league").map((m) => m.id); }, R.torneo);
    if (!ids.length) { R.fallas.push("no quedan partidos por capturar"); break; }
    const b = await pg.$(`[data-la=result][data-id="${ids[0]}"]`); if (!b) { R.fallas.push("no está el botón del partido " + ids[0]); break; }
    await b.scrollIntoViewIfNeeded(); const plan = PLANES[i], c = await (i >= 5 ? capturaRapida : capturaManual)(pg, b, plan, "Prueba" + (i + 1));
    const m = await pg.evaluate(([t, id]) => { const d = JSON.parse(localStorage.getItem("demo-db")), m = d.lmatches.find((x) => x.id === id), nm = (tid) => ((d.lteams || []).find((x) => x.id === tid) || {}).name; return { status: m.status, hg: m.home_goals, ag: m.away_goals, home: m.home_id, away: m.away_id, eventos: (d.mevents || []).filter((e) => e.match_id === id).length }; }, [R.torneo, ids[0]]);
    await tab(pg, "tabla"); const desp = await leeTabla(pg); await tab(pg, "goleo"); const golDesp = await leeGoleo(pg); await tab(pg, "calendario");
    // lo que se esperaba: los dos equipos con un partido más, sus goles y sus puntos; los demás igual; el goleo con los goles de cada quien
    const cambia = Object.keys(desp).filter((k) => JSON.stringify(desp[k]) !== JSON.stringify(antes[k]));
    const g = (a, b) => (a > b ? 3 : a === b ? 1 : 0), ok = [];
    const [lo, vi] = cambia.length === 2 ? cambia.sort((x, y) => (desp[x].gf - antes[x].gf === plan.hg && desp[y].gf - antes[y].gf === plan.ag ? -1 : 1)) : [null, null];
    ok.push(m.status === "played" && m.hg === plan.hg && m.ag === plan.ag && m.eventos === plan.ev.length);
    ok.push(cambia.length === 2 && lo && desp[lo].pj - antes[lo].pj === 1 && desp[vi].pj - antes[vi].pj === 1 && desp[lo].gf - antes[lo].gf === plan.hg && desp[lo].gc - antes[lo].gc === plan.ag && desp[vi].gf - antes[vi].gf === plan.ag && desp[lo].pts - antes[lo].pts === g(plan.hg, plan.ag) && desp[vi].pts - antes[vi].pts === g(plan.ag, plan.hg));
    const goles = plan.ev.filter((e) => e[1] === "goal").length, sube = Object.keys(golDesp).reduce((n, k) => n + golDesp[k] - (golAntes[k] || 0), 0); ok.push(sube === goles);
    R.partidos.push({ i: i + 1, plan: `${plan.hg}-${plan.ag} con ${plan.ev.length} goles o tarjetas`, bien: ok.every(Boolean), detalle: ok, ...c });
    console.log(`captura ${i + 1}${c.rapida ? " (rápida)" : ""}: ${ok.every(Boolean) ? "bien" : "MAL " + ok}, ${c.toques} toques, ${c.listas} listas, ${c.letras} letras, página ${c.ms} ms, persona ~${c.persona_s} s`);
    antes = desp; golAntes = golDesp;
  }
  // Corregir un resultado: queda en la bitácora con lo que había antes y el partido no se borra
  const p0 = await pg.evaluate((t) => { const d = JSON.parse(localStorage.getItem("demo-db")); const ms = d.lmatches.filter((m) => m.tournament_id === t); const m = ms.filter((x) => x.status === "played").at(-1); return { id: m.id, total: ms.length, hg: m.home_goals, ag: m.away_goals, audit: d.audit.length }; }, R.torneo);
  const bc = await pg.$(`[data-la=result][data-id="${p0.id}"]`); await bc.scrollIntoViewIfNeeded(); await bc.click(); await pg.waitForSelector("#sheet input[name=hg]");
  await pg.fill("#sheet input[name=hg]", String(p0.hg + 1)); await pg.click("#sheet form[data-tform=result] button[type=submit]"); await esperaQue(pg, () => document.getElementById("sheet").hidden); await esp(400);
  R.correccion = await pg.evaluate(([t, p]) => { const d = JSON.parse(localStorage.getItem("demo-db")), ms = d.lmatches.filter((m) => m.tournament_id === t), m = ms.find((x) => x.id === p.id), a = d.audit.slice(p.audit).find((x) => x.action === "result.correct" && x.detail && x.detail.match === p.id);
    return { sigue_el_partido: !!m && ms.length === p.total, marcador_nuevo: m && m.home_goals === p.hg + 1, en_bitacora: !!a, antes: a && a.detail.before, despues: a && a.detail.after }; }, [R.torneo, p0]);
  await irA(pg, L + "ajustes"); R.bitacora_visible = await pg.evaluate(() => /Corrigió un resultado/.test(document.getElementById("app").innerText));
  R.bien = R.partidos.filter((x) => x.bien).length; const de = (r) => R.partidos.filter((x) => !!x.rapida === r);
  R.manual = { persona_s: med(de(false).map((x) => x.persona_s)), toques: med(de(false).map((x) => x.toques + x.listas * 2)) };
  R.rapida = { persona_s: med(de(true).map((x) => x.persona_s)), toques: med(de(true).map((x) => x.toques + x.listas * 2)), marcador_solo: de(true).filter((x) => x.marcador_solo).length };
  console.log(`captura: ${R.bien} de ${R.partidos.length} bien; corrección ${JSON.stringify(R.correccion)}; bitácora visible ${R.bitacora_visible}; a mano ${JSON.stringify(R.manual)}, rápida ${JSON.stringify(R.rapida)}`);
  guarda("captura", R); await ctx.close(); return R;
}

// ---------- Encargo 7 con la hoja del árbitro: foto del acta, lectura en el celular (Tesseract) o captura mirando la foto ----------
// La hoja de prueba es impresa (la letra a mano no se pudo probar aquí: hace falta la foto de una hoja de verdad).
async function hoja(br2, txt) {
  const p = await br2.newPage({ viewport: { width: 900, height: 1200 } });
  await p.setContent(`<body style="margin:0;background:#f4f1ea;font:34px/1.5 Arial;padding:60px"><h1 style="font-size:44px">CÉDULA ARBITRAL</h1><pre style="font:34px/1.6 Arial;white-space:pre-wrap">${txt.replace(/</g, "&lt;")}</pre></body>`);
  const b = await p.screenshot({ type: "png" }); await p.close(); return b;
}
async function acta() {
  const R = { torneo: "sr-muestra", partidos: [], fallas: [] }, { ctx, pg } = await abrir({ w: 360, h: 800, cpu: 4 });
  await comoRol(pg, "liga"); await panelTorneo(pg, R.torneo); await tab(pg, "calendario");
  const pend = () => pg.evaluate((t) => { const d = JSON.parse(localStorage.getItem("demo-db")); return d.lmatches.filter((m) => m.tournament_id === t && m.status !== "played" && m.status !== "canceled" && (m.stage || "league") === "league").map((m) => m.id); }, R.torneo);
  if ((await pend()).length < 4) { await pg.evaluate(([t, n]) => { const d = JSON.parse(localStorage.getItem("demo-db")), ms = d.lmatches.filter((m) => m.tournament_id === t), base = ms.find((m) => m.status === "scheduled") || ms[0], eq = [...new Set(ms.flatMap((m) => [m.home_id, m.away_id]))];
    for (let k = 0; k < n; k++) d.lmatches.push({ ...base, id: base.id + "-acta-" + k, home_id: eq[k % eq.length], away_id: eq[(k + 1) % eq.length], round: "J" + (7 + k), status: "scheduled", home_goals: null, away_goals: null, notes: "" }); localStorage.setItem("demo-db", JSON.stringify(d)); }, [R.torneo, 4]);
    await pg.evaluate(() => window.__reload && window.__reload()); await esp(800); await panelTorneo(pg, R.torneo); await tab(pg, "calendario"); }
  for (let i = 0; i < 4; i++) {
    const id = (await pend())[0]; if (!id) break; const b = await pg.$(`[data-la=acta][data-id="${id}"]`); if (!b) { R.fallas.push("no hay botón Acta (¿el plan de la liga no trae actas?)"); break; }
    const ocr = i < 2, c = { ocr, toques: 0, letras: 0, ms: 0, lectura_ms: null }, cuenta = async (f) => { const a = Date.now(); await f(); c.ms += Date.now() - a; };
    const info = await pg.evaluate((id) => { const d = JSON.parse(localStorage.getItem("demo-db")), m = d.lmatches.find((x) => x.id === id), n = (t) => ((d.lteams || []).find((x) => x.id === t) || {}).name || "";
      const del = (t) => (d.lplayers || []).filter((p) => p.team_id === t || (d.lregs || []).some((r) => r.team_id === t && r.player_id === p.id)).map((p) => p.name || p.full_name).filter(Boolean); return { home: n(m.home_id), away: n(m.away_id), jh: del(m.home_id), ja: del(m.away_id) }; }, id);
    const gh = info.jh[0] || "Pepe Pérez", ga = info.ja[0] || "Tito López";
    await cuenta(async () => { await b.scrollIntoViewIfNeeded(); await b.click(); await pg.waitForSelector("#sheet input[name=photo]"); }); c.toques++;
    if (!info.home || !info.away) { const vs = await pg.evaluate(() => (document.getElementById("sheet").innerText.match(/^(.+?) vs (.+?)$/m) || []).slice(1)); if (vs.length) [info.home, info.away] = vs; } // los nombres como los dice la hoja
    const txt = `Local: ${info.home}\nVisitante: ${info.away}\nMarcador: 2 - 1\nGol: ${gh} (${info.home})\nGol: ${gh} (${info.home})\nGol: ${ga} (${info.away})\nAmarilla: ${ga} (${info.away})`;
    await pg.setInputFiles("#sheet input[name=photo]", { name: "acta.png", mimeType: "image/png", buffer: await hoja(br, txt) }); c.toques += 2; // tomar la foto y aceptarla
    await cuenta(async () => { await pg.click("#sheet button:text-is('Subir foto')"); await pg.waitForSelector("#sheet img.acta-img", { timeout: 20000 }); }); c.toques++;
    if (ocr) {
      const lee = await pg.$("#sheet [data-kj=read][data-v=browser]"); if (!lee) { R.fallas.push("no aparece «Leer con el celular»"); break; }
      const t0 = Date.now(); await lee.click(); c.toques++;
      const ok = await esperaQue(pg, () => /Listo|No se encontró/.test(document.querySelector(".toast.show")?.textContent || "") || document.querySelectorAll("#sheet #evs .ev").length > 0 || !/Leyendo/.test((document.getElementById("eng-note") || {}).textContent || ""), null, { timeout: 120000 }).then(() => true, () => false);
      c.lectura_ms = Date.now() - t0; c.ms += c.lectura_ms; c.nota = await pg.evaluate(() => (document.getElementById("eng-note") || {}).textContent || ""); c.errores = pg.errores.splice(0).slice(0, 5); c.leyo = ok ? await pg.evaluate(() => ({ hg: document.querySelector("#sheet [name=hg]").value, ag: document.querySelector("#sheet [name=ag]").value, eventos: document.querySelectorAll("#sheet #evs .ev").length, texto: (document.querySelector("#sheet [name=text]") || {}).value?.slice(0, 300) })) : null;
      for (const v of await pg.$$("#sheet [name=visto]")) { await v.check(); c.toques++; }
      const hg = await pg.inputValue("#sheet [name=hg]"), ag = await pg.inputValue("#sheet [name=ag]"); if (hg !== "2") { await pg.fill("#sheet [name=hg]", "2"); c.toques++; c.letras++; } if (ag !== "1") { await pg.fill("#sheet [name=ag]", "1"); c.toques++; c.letras++; }
    } else {
      const toca = async (lado, k) => { if (k) { await pg.click(`#sheet [data-rk=${k}]`); c.toques++; } const eq = (await pg.$$("#sheet .rap-t"))[lado], js = await eq.$$(".rap-j:not(.otro)"); if (js.length) { await js[0].click(); c.toques++; } else { await (await eq.$(".rap-j.otro")).click(); c.toques++; const n = lado ? ga : gh; await (await pg.$$("#sheet .ev [name=ev_player]")).at(-1).fill(n); c.letras += n.length; } };
      await toca(0); await toca(0); await toca(1); await toca(1, "yellow");
    }
    await cuenta(async () => { await pg.click("#sheet [data-kj=confirm]"); const cerro = await esperaQue(pg, () => document.getElementById("sheet").hidden, null, { timeout: 15000 }).then(() => true, () => false);
      if (!cerro) { c.atorado = await pg.evaluate(() => ({ aviso: document.querySelector(".toast.show")?.textContent || "", invalidos: [...document.querySelectorAll("#sheet :invalid")].map((e) => e.name + "=" + e.value).slice(0, 8), hoja: document.getElementById("sheet").innerText.slice(0, 900) }));
        c.errores = (c.errores || []).concat(pg.errores.splice(0).slice(0, 5)); await pg.keyboard.press("Escape"); await esp(500); await pg.evaluate(() => { const s = document.getElementById("sheet"); if (!s.hidden) s.querySelector("[data-close], .x, button[aria-label=Cerrar]")?.click(); }); await esp(500); }
      await quieto(pg); }); c.toques += 2; // confirmar y aceptar el aviso
    const m = await pg.evaluate((id) => { const d = JSON.parse(localStorage.getItem("demo-db")), m = d.lmatches.find((x) => x.id === id); return { status: m.status, hg: m.home_goals, ag: m.away_goals, eventos: (d.mevents || []).filter((e) => e.match_id === id).length }; }, id);
    c.bien = m.status === "played" && m.hg === 2 && m.ag === 1 && m.eventos === 4; c.resultado = m;
    c.persona_s = +(c.toques * HUMANO.toque + c.letras * HUMANO.letra + c.ms / 1000).toFixed(1); R.partidos.push(c);
    console.log(`acta ${i + 1} (${ocr ? "lectura en el celular" : "mirando la foto"}): ${c.bien ? "bien" : "MAL " + JSON.stringify(m)}, ${c.toques} toques, ${c.letras} letras, lectura ${c.lectura_ms} ms, persona ~${c.persona_s} s ${c.leyo ? JSON.stringify(c.leyo).slice(0, 200) : ""} ${c.nota || ""} ${c.atorado ? "ATORADO " + JSON.stringify(c.atorado).slice(0, 700) : ""} ${(c.errores || []).join(" / ").slice(0, 400)}`);
  }
  guarda("acta", R); await ctx.close(); return R;
}


// ---------- Encargo 1, de cerca: qué ocupa el arranque del celular (perfil del procesador y cuándo sale la foto) ----------
async function perfil() {
  const R = [];
  for (const modo of ["web", "app"]) for (let v = 0; v < 2; v++) {
    const ctx = await br.newContext({ viewport: { width: 360, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: "light", locale: "es-MX" });
    const pg = await ctx.newPage(), c = await ctx.newCDPSession(pg);
    await c.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await c.send("Network.enable"); await c.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: 1638400 / 8 * 0.9, uploadThroughput: 750000 / 8 });
    await pg.addInitScript(() => {
      const T = (window.__t = []), t = (k) => T.push([k, Math.round(performance.now())]);
      new PerformanceObserver((l) => { for (const e of l.getEntries()) T.push(["lcp " + (e.element ? (e.element.className || e.element.tagName) + " " + (e.url || "").split("/").pop() : e.url), Math.round(e.startTime)]); }).observe({ type: "largest-contentful-paint", buffered: true });
      new PerformanceObserver((l) => { for (const e of l.getEntries()) T.push(["larga " + Math.round(e.duration) + " ms", Math.round(e.startTime)]); }).observe({ type: "longtask", buffered: true });
      new PerformanceObserver((l) => { for (const e of l.getEntries()) T.push([e.name, Math.round(e.startTime)]); }).observe({ type: "paint", buffered: true });
      new MutationObserver((ms) => { for (const m of ms) if (m.target.classList && m.target.classList.contains("esc-dron") && m.attributeName === "src") { t("dron src " + m.target.getAttribute("src").split("/").pop()); m.target.addEventListener("load", () => t("dron cargó"), { once: true }); } })
        .observe(document, { subtree: true, attributes: true, attributeFilter: ["src"] });
      addEventListener("DOMContentLoaded", () => t("DOMContentLoaded")); addEventListener("load", () => t("load"));
    });
    await c.send("Profiler.enable"); await c.send("Profiler.setSamplingInterval", { interval: 200 }); await c.send("Profiler.start");
    await pg.goto(`${BASE}?modo=${modo}`, { waitUntil: "load", timeout: 60000 }); await esp(4000);
    const { profile } = await c.send("Profiler.stop");
    const dt = {}; profile.timeDeltas.forEach((d, i) => { const id = profile.samples[i]; dt[id] = (dt[id] || 0) + d; });
    const self = {}; for (const n of profile.nodes) { const f = n.callFrame; if (!dt[n.id]) continue; const k = `${f.functionName || "(anónima)"} ${f.url.replace(BASE, "").split("?")[0]}:${f.lineNumber + 1}`; self[k] = (self[k] || 0) + dt[n.id] / 1000; }
    const top = Object.entries(self).filter(([k]) => !/^\((idle|program|garbage collector)\)/.test(k)).sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, ms]) => `${Math.round(ms)} ms ${k}`);
    const linea = (await pg.evaluate(() => window.__t)).sort((a, b) => a[1] - b[1]).map(([k, ms]) => `${ms} ${k}`);
    const r = { modo, vuelta: v + 1, linea, top }; R.push(r); await ctx.close();
    console.log(`perfil ${modo} ${v + 1}: ` + linea.filter((l) => /lcp|dron|first-contentful|load/.test(l)).join(" | "));
  }
  guarda("perfil", R); return R;
}

// ---------- Recorrido para verlo: capturas de la portada, una tabla, Entrar y la alineación (celular y computadora, clara y oscura, web y app) ----------
// Cada captura sale en el registro como «CAPTURA <nombre> <jpeg en base64>», para poder verla sin descargar nada.
async function recorrido() {
  const tomas = [], foto = async (pg, n) => { const b = await pg.screenshot({ type: "jpeg", quality: 55, scale: "css" }); tomas.push(n); console.log(`CAPTURA ${n} ${b.toString("base64")}`); };
  const combos = [[360, 800, "clara", "web"], [360, 800, "oscura", "web"], [360, 800, "clara", "app"], [360, 800, "oscura", "app"], [1280, 800, "clara", "web"], [1280, 800, "oscura", "web"], [1280, 800, "oscura", "app"]];
  for (const [w, h, tema, modo] of combos) {
    const { ctx, pg } = await abrir({ w, h, tema, modo }); const k = `${w}-${tema}-${modo}`;
    await quieto(pg); await esp(2500); await foto(pg, `${k}-inicio`);
    if (w < 700 && tema === "oscura" && modo === "web") { await pg.evaluate(() => { location.hash = "#/w/t/primera/liga"; }); await esp(350); await foto(pg, `${k}-en-camino`); await quieto(pg); await esp(800); }
    else await irA(pg, "w/t/primera/liga");
    await foto(pg, `${k}-tabla`);
    if (modo === "web" || w < 700) { await irA(pg, "w/entrar"); await esp(600); await foto(pg, `${k}-entrar`); }
    if (tema === "oscura") { await comoRol(pg, "admin"); await irA(pg, "muestra/principal/alineacion"); await esp(1500); await foto(pg, `${k}-alineacion`); }
    for (const e of pg.errores.splice(0)) console.log("recorrido error: " + e);
    await ctx.close();
  }
  guarda("recorrido", { tomas }); return tomas;
}

// ---------- Sin internet: lo que guardó la copia del celular abre la portada y una tabla ----------
async function sinred() {
  const R = [];
  for (const modo of ["web", "app"]) {
    const { ctx, pg } = await abrir({ modo });
    await pg.evaluate(() => navigator.serviceWorker && navigator.serviceWorker.ready); await esp(20000); // que termine de guardar
    const guardados = await pg.evaluate(async () => { let n = 0; for (const k of await caches.keys()) n += (await (await caches.open(k)).keys()).length; return n; });
    await ctx.setOffline(true); await pg.reload({ waitUntil: "load" }).catch(() => {});
    const portada = await esperaQue(pg, () => !!document.querySelector("#app .web, #app .ap, #app .top"), null, { timeout: 20000 }).then(() => true, () => false);
    await irA(pg, "w/t/primera/liga"); const tabla = await pg.evaluate(() => document.querySelectorAll("table tr, .tabla tr, [class*=tab] tr").length);
    const r = { modo, guardados, portada, filas_tabla: tabla, errores: pg.errores.splice(0).slice(0, 5) }; R.push(r); await ctx.close();
    console.log(`sinred ${modo}: ${guardados} archivos guardados; sin internet abre la portada ${portada ? "sí" : "NO"}, tabla con ${tabla} filas ${r.errores.join(" / ").slice(0, 300)}`);
  }
  guarda("sinred", R); return R;
}

const F = { errores, roles, clics, datos, captura, acta, perfil, recorrido, sinred };
for (const q of QUE) { if (!F[q]) continue; try { await F[q](); } catch (e) { console.log(`${q}: FALLÓ ${e.message}`); guarda(q + "-fallo", { error: String(e.stack || e) }); } }
await br.close();
