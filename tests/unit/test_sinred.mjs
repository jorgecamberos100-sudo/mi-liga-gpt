// La copia para abrir sin internet: que la lista esté completa y que, sin red, conteste con lo guardado.
import fs from "node:fs"; import path from "node:path"; import vm from "node:vm"; import { fileURLToPath } from "node:url";
const R = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../.."), src = fs.readFileSync(R + "/sw.js", "utf8");
let ok = 0, mal = 0; const check = (n, c, i = "") => { c ? ok++ : mal++; if (!c) console.log("  FALLA " + n + " -> " + JSON.stringify(i)); };

// ---- un navegador de mentiras
const B = "https://liga.prueba/"; let nueva = false, red = true, codigo = 200, pedidos = 0;
class Resp { constructor(b, o = {}) { this.b = b; this.status = o.status || 200; this.ok = this.status < 400; this.redirected = false; this.headers = new Headers(); } async blob() { return new Blob([String(this.b)]); } clone() { return new Resp(this.b, { status: this.status }); } async text() { return String(this.b); } }
const almacen = new Map();
const cache = () => { const m = new Map(); return { m, async put(k, r) { m.set(k.url || k, r); }, async match(k) { const r = m.get(k.url || k); return r && r.clone(); }, async keys() { return [...m.keys()]; } }; };
const caches = { async open(n) { if (!almacen.has(n)) almacen.set(n, cache()); return almacen.get(n); }, async keys() { return [...almacen.keys()]; }, async delete(n) { return almacen.delete(n); } };
const fetchM = async (q) => {
  const u = new URL(q.url || q); pedidos++; if (!red) throw new TypeError("Failed to fetch"); if (codigo !== 200) return new Resp("caído", { status: codigo }); if (nueva) return new Resp("versión nueva");
  if (u.origin + "/" !== B) return new Resp("@font-face{src:url(https://fonts.gstatic.com/s/a.woff2);unicode-range: U+0000-00FF}");
  const f = R + "/" + (u.pathname.slice(1) || "index.html"); return fs.existsSync(f) ? new Resp(fs.readFileSync(f)) : new Resp("no", { status: 404 });
};
const oy = {}, self = { registration: { scope: B }, addEventListener: (k, f) => { oy[k] = f; }, skipWaiting() {}, clients: { claim: async () => {} } };
const ctx = vm.createContext({ self, caches, fetch: fetchM, URL, Response: Resp, location: { origin: B.slice(0, -1) }, setTimeout, Promise, Date, console, BASE_: null });
vm.runInContext(src + "\nself.__base = BASE; self.__despues = DESPUES.concat(COMPLETO); self.__cache = CACHE;", ctx);

// ---- la lista
const base = self.__base; base.concat(self.__despues).forEach((f) => check("existe " + f, fs.existsSync(path.join(R, f === "./" ? "index.html" : f)), f));
const DIA = /<html[^>]*data-dia="si"/.test(fs.readFileSync(R + "/index.html", "utf8")); // las tomas de día solo cuentan cuando la versión clara está prendida
const vistos = new Set(), sigue = (f) => { if (vistos.has(f)) return; vistos.add(f); for (const m of fs.readFileSync(path.join(R, f), "utf8").matchAll(/(?:from\s*|import\s*\(?\s*)["'](\.[^"']+)["']/g)) sigue(path.posix.normalize(path.posix.join(path.posix.dirname(f), m[1]))); };
sigue("app/main.js"); [...vistos].forEach((f) => check("la lista trae el módulo " + f, base.includes(f), f));
for (const css of ["styles/app.css", "styles/reforma.css"]) for (const m of fs.readFileSync(path.join(R, css), "utf8").matchAll(/url\(["']?(\.\.\/[^"')]+)/g)) if (DIA || !m[1].includes("/dia/")) check("la lista trae " + m[1], base.concat(self.__despues).includes(m[1].slice(3)), m[1]);

// ---- instalar, cortar la red y volver a abrir
let p; oy.install({ waitUntil: (x) => { p = x; } }); await p; oy.activate({ waitUntil: (x) => { p = x; } }); await p;
const pide = async (u, mode = "cors") => { let r; oy.fetch({ request: { url: new URL(u, B).href, method: "GET", mode }, waitUntil: (x) => { p = x; }, respondWith: (x) => { r = x; } }); return r; };
check("con red contesta la red", (await pide("app/main.js")).ok);
red = false;
{ const r = await pide("1ra-fuerza.html", "navigate").catch(() => null); check("sin red, la página de un torneo abre con la principal", r && /<main id="app"/.test(await r.text())); const q = await pide("tests/vista.html", "navigate").catch(() => null); check("sin red, una página de otra carpeta no recibe la principal", !q || !/<main id="app"/.test(await q.text())); }
for (const u of ["", "?modo=web", "?modo=app", "index.html", "?_vercel_share=x&modo=app"]) { const r = await pide(u, "navigate").catch(() => null); check("sin red abre /" + u, r && /<main id="app"/.test(await r.text()), u); }
for (const u of ["app/main.js", "styles/reforma.css", "data/liga/reforma.json", "data/liga/reforma.json?t=123", "img/entrada/dron.webp", "video/cuadros-a.bin"]) { const r = await pide(u).catch(() => null); check("sin red sale " + u, r && r.ok, u); }
check("sin red sale la letra", (await pide("https://fonts.gstatic.com/s/a.woff2")).ok);
check("lo que nunca se guardó no se disfraza de página", await pide("img/no-existe.webp").then(() => false, () => true));
red = true; await (await pide("?modo=app", "navigate")); almacen.delete(self.__cache); await (await pide("?modo=app", "navigate")); await p; red = false;
check("si el celular borró lo guardado, se vuelve a guardar al abrir", await pide("app/main.js").then((r) => r.ok, () => false));
red = true; codigo = 503; check("si el servidor está caído usa la copia", (await pide("?modo=web", "navigate")).ok);
codigo = 200;
// ---- todo lo que hay en la página queda guardado: videos, fotos grandes y las páginas de cada torneo
{ const todo = new Set(base.concat(self.__despues)), hay = []; const ve = (d) => fs.readdirSync(path.join(R, d), { withFileTypes: true }).forEach((f) => { const q = d ? d + "/" + f.name : f.name; f.isDirectory() ? ve(q) : hay.push(q); });
  ["img", "data", "icons", "video", "styles"].forEach(ve); fs.readdirSync(R).filter((f) => /\.html$/.test(f) && f !== "index.html").forEach((f) => hay.push(f));
  hay.filter((f) => f !== "img/marca/compartir.jpg" /* solo la usan WhatsApp y Facebook */ && f !== "nube.html" /* solo la abre la nube, con internet */ && !/^data\/(voz(-video)?|estudio)\//.test(f) /* las voces grabadas y las piezas de los videos de un clic las guarda su propio módulo (app/asistente/clon.js, app/video/locutores.js, app/video/estudio/director.js) */).forEach((f) => check("queda guardado " + f, todo.has(f), f)); }
{ await (await pide("video/dron-balon-ancho.mp4")); red = false; check("sin red sale el video del recorrido", await pide("video/dron-balon-ancho.mp4").then((r) => r.ok, () => false)); red = true; }
{ let r; oy.fetch({ request: { url: B + "video/dron-balon.mp4", method: "GET", mode: "cors", headers: { has: (h) => h === "range" } }, waitUntil() {}, respondWith: (x) => { r = x; } }); check("un video pedido por partes lo maneja el navegador", r === undefined); }
check("la pregunta de si hay internet no pasa por aquí", (await pide("robots.txt?viva=1")) === undefined);
for (const u of ["https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/worker.min.js", "https://esm.sh/mediabunny@1.66.8", "https://cdnjs.cloudflare.com/ajax/libs/onnxruntime-web/1.18.0/ort-wasm-simd.wasm"]) { red = true; await pide(u); red = false; check("sin red sale la herramienta " + u, await pide(u).then((r) => r.ok, () => false)); red = true; }
{ const habla = (d) => new Promise((ok) => oy.message({ data: d, ports: [{ postMessage: ok }], waitUntil() {} })); const a = await habla({ que: "faltan" }); check("dice qué falta por guardar", Array.isArray(a.faltan) && a.faltan.some((f) => f.endsWith("video/dron-balon.mp4")) && !a.faltan.some((f) => f.endsWith("app/main.js")), a.faltan.length);
  await habla({ que: "corte", si: true }); check("con el corte de prueba contesta lo guardado", await pide("app/main.js").then((r) => r.ok, () => false)); check("con el corte de prueba nada sale a la red", await pide("img/nunca.webp").then(() => false, () => true)); await habla({ que: "corte", si: false }); }
// ---- las herramientas que van junto con la página, en partes
{ const oy2 = {}, partes = { "local/p/x.0": "hola ", "local/p/x.1": "mun", "local/p/x.2": "do" }, U = "https://cdn.jsdelivr.net/npm/pieza@1.0.0/a.wasm", H = "https://huggingface.co/m/resolve/main/m.onnx"; let falta = "", fuera = 0, lleno = false, pedidas = 0; const cs = new Map(), c2 = { m: cs, async put(k, r) { if (lleno) throw new Error("QuotaExceededError"); cs.set(k, [await r.arrayBuffer(), [...r.headers]]); }, async match(k) { return cs.has(k) ? new Response(cs.get(k)[0], { headers: cs.get(k)[1] }) : undefined; }, async keys() { return []; } };
  const ctx2 = vm.createContext({ self: { registration: { scope: B }, addEventListener: (k, f) => { oy2[k] = f; } }, caches: { async open() { return c2; }, async has() { return false; } }, fetch: async (q) => { const u = String(q.url || q); if (!u.startsWith(B)) { fuera++; return new Response("de fuera"); } const k = u.slice(B.length); pedidas++; if (k === falta) return new Response("no", { status: 404 }); return new Response(partes[k]); }, URL, Response, ReadableStream, location: { origin: B.slice(0, -1) }, setTimeout, Promise, Date, console });
  vm.runInContext(src.replace("const COPIA = {};", `const COPIA = ${JSON.stringify({ [U]: ["application/wasm", 10, "local/p/x", 3], [H]: ["application/octet-stream", 10, "local/p/x", 3] })};`), ctx2);
  const pide2 = async (url) => { let r; oy2.fetch({ request: { url, method: "GET", mode: "cors" }, waitUntil() {}, respondWith: (x) => { r = x; } }); return r; };
  const a = await pide2(U); check("junta las partes con su tipo y tamaño", (await a.clone().text()) === "hola mundo" && a.headers.get("content-type") === "application/wasm" && a.headers.get("content-length") === "10" && !fuera); check("la herramienta queda guardada con su dirección de siempre", cs.has(U));
  { const n = pedidas; check("ya guardada, no vuelve a pedir nada", (await (await pide2(U)).text()) === "hola mundo" && pedidas === n); cs.delete(B + "local/p/x.1"); check("si falta una parte, solo pide esa", (await (await pide2(U)).text()) === "hola mundo" && pedidas === n + 1); cs.clear(); lleno = true; check("sin espacio en el aparato, igual se entrega", (await (await pide2(U)).text()) === "hola mundo" && !cs.has(U)); lleno = false; }
  check("la voz y el oído se entregan de aquí, sin guardarlos doble", (await (await pide2(H)).text()) === "hola mundo" && !cs.has(H) && !fuera); falta = "local/p/x.0"; check("si la copia no está, se usa el sitio original", (await (await pide2(H)).text()) === "de fuera" && fuera === 1); }
// ---- aparato sin espacio: con señal, sale lo nuevo aunque no se pueda guardar; y la versión nueva entra de todos modos
{ red = true; codigo = 200; nueva = true; await new Promise((r) => setTimeout(r, 0)); const abre = caches.open, sinLugar = Object.assign(new Error("lleno"), { name: "QuotaExceededError" }); vm.runInContext("sinRed = 0", ctx); caches.open = async (n) => ({ ...(await abre(n)), put: async () => { throw sinLugar; } });
  let r; oy.fetch({ request: { url: B + "styles/app.css", method: "GET", mode: "cors" }, waitUntil() {}, respondWith: (x) => { r = x; } }); check("sin espacio y con señal, entrega lo nuevo", (await (await r).text()) === "versión nueva");
  let q; oy.install({ waitUntil: (x) => { q = x; } }); check("sin espacio, la versión nueva entra", await q.then(() => true, () => false)); caches.open = abre; red = false; oy.install({ waitUntil: (x) => { q = x; } }); check("sin señal a media instalación, se queda la de antes", await q.then(() => false, () => true)); red = true; nueva = false; }
console.log(`${ok} de ${ok + mal} pruebas pasaron`); process.exit(mal ? 1 : 0);
