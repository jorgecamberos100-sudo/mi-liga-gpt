// Mide los encargos 2, 3, 4, 6 (y parte del 5 y el 7) en un Chromium real, igual que los ve la gente.
// Uso: node tests/encargos/medir.mjs http://localhost:8080/ salida/   (QUE=errores,clics,roles,datos para elegir)
// Cada encargo escribe salida/<encargo>.json y una línea de resumen en la consola.
import { chromium } from "playwright";
import fs from "fs";
const BASE = process.argv[2] || "http://localhost:8080/", OUT = process.argv[3] || "salida", QUE = (process.env.QUE || "errores,roles,clics,datos,captura").split(",");
fs.mkdirSync(OUT, { recursive: true });
const esp = (ms) => new Promise((r) => setTimeout(r, ms)), med = (a) => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[(s.length - 1) >> 1] + (s.length % 2 ? 0 : (s[s.length >> 1] - s[(s.length - 1) >> 1]) / 2) : null; };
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
const quieto = (pg) => pg.waitForFunction(() => !document.getElementById("paso") && !document.body.classList.contains("viajando") && !document.body.classList.contains("llegando") && !(document.getElementById("escena") || { classList: { contains: () => 0 } }).classList.contains("rueda"), null, { timeout: 15000 }).catch(() => {});
async function irA(pg, r) { await pg.evaluate((r) => { location.hash = "#/" + r; }, r); await esp(300); await quieto(pg); await esp(400); }
async function comoRol(pg, rol) {
  await irA(pg, "w/entrar"); const b = await pg.waitForSelector(`[data-rol=${rol}]`); await esp(800); await b.click();
  await pg.waitForFunction(() => /^#\/(liga|muestra)\//.test(location.hash), null, { timeout: 20000 }); await quieto(pg); await esp(800);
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
  const J = JSON.parse(fs.readFileSync("data/liga/reforma.json", "utf8")), { ctx, pg } = await abrir({ w: 1280, h: 800 }), R = { torneos: [] };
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

// ---------- Pantalla del encargado: para conocer la captura (encargos 5 y 7) ----------
async function captura() {
  const { ctx, pg } = await abrir({ w: 360, h: 800 }); await comoRol(pg, "liga"); await irA(pg, L + "torneos");
  const R = { torneos: await pg.evaluate(() => document.getElementById("app").innerHTML.slice(0, 20000)) };
  await pg.screenshot({ path: `${OUT}/encargado-torneos.png`, fullPage: true });
  guarda("captura", R); await ctx.close(); console.log("captura: listo"); return R;
}

const F = { errores, roles, clics, datos, captura };
for (const q of QUE) { try { await F[q](); } catch (e) { console.log(`${q}: FALLÓ ${e.message}`); guarda(q + "-fallo", { error: String(e.stack || e) }); } }
await br.close();
