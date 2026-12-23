// Puente entre las pruebas (Python) y un navegador abierto en /puente. Ver LEEME.md.
const http = require("http"), fs = require("fs"), path = require("path");
const R = path.resolve(process.argv[2] || "."), P = +process.argv[3] || 8765;
const T = { html: "text/html; charset=utf-8", js: "text/javascript", css: "text/css", json: "application/json", webmanifest: "application/manifest+json", webp: "image/webp", png: "image/png", svg: "image/svg+xml", mp4: "video/mp4" };
// Lo que se cuela en la página antes de que arranque: errores, avisos y descargas van al puente; sin copia guardada entre pruebas.
const ANTES = `<script>(()=>{const p=parent;if(p===window||!p.__puente)return;const E=(t)=>p.__puente.errores.push(String(t));
addEventListener("error",(e)=>e.message&&E(e.message));addEventListener("unhandledrejection",(e)=>E((e.reason&&e.reason.message)||e.reason));
const ce=console.error;console.error=(...a)=>{E(a.map(String).join(" "));ce(...a)};
window.alert=()=>{};window.confirm=()=>true;window.prompt=()=>p.__puente.dialogo||"";
navigator.serviceWorker&&(navigator.serviceWorker.register=()=>Promise.resolve({}));
const cl=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){if(this.download){const n=this.download;p.__puente.bajadas.push(fetch(this.href).then((r)=>r.arrayBuffer()).then((b)=>({n,b:btoa(String.fromCharCode(...new Uint8Array(b)))})));return}return cl.call(this)};})()</script>`;
const cola = []; let espera = null; const res = new Map(); let id = 0;
const cuerpo = (q) => new Promise((ok) => { const a = []; q.on("data", (d) => a.push(d)); q.on("end", () => ok(Buffer.concat(a).toString())); });
const da = () => { if (espera && cola.length) { const s = espera; espera = null; s.end(cola.shift()); } };
http.createServer(async (q, s) => {
  let u = decodeURIComponent(q.url.split("?")[0]);
  if (u === "/puente") { s.writeHead(200, { "content-type": T.html, "cache-control": "no-store" }); return s.end(fs.readFileSync(path.join(__dirname, "puente.html"))); }
  if (u === "/pb/sigue") { espera && espera.end(""); espera = s; setTimeout(() => { if (espera === s) { espera = null; s.end(""); } }, 20000); return da(); }
  if (u === "/pb/listo") { const d = JSON.parse(await cuerpo(q)), r = res.get(d.id); if (r) { res.delete(d.id); r.end(JSON.stringify(d)); } return s.end("ok"); }
  if (u === "/pb/paso") { const d = JSON.parse(await cuerpo(q)); d.id = ++id; res.set(d.id, s); cola.push(JSON.stringify(d)); return da(); }
  // Otras maneras de abrir el mismo proyecto, solo aquí: con planes y sin la liga cargada, o sin cuentas.
  const modo = (/^\/(con-planes|sin-cuentas)(?=\/)/.exec(u) || [])[1]; if (modo) u = u.slice(modo.length + 1);
  if (u.endsWith("/")) u += "index.html";
  const f = path.join(R, path.normalize(u)); if (!f.startsWith(R) || f.includes("/.git")) return s.writeHead(403).end();
  fs.readFile(f, (e, b) => {
    if (e) return s.writeHead(404).end("no");
    if (u === "/index.html") b = String(b).replace("<head>", "<head>" + ANTES);
    if (modo && u === "/app/config.js") b = modo === "con-planes" ? String(b).replace("...MARCA.funciones", "...MARCA.funciones, planes: true").replace("MUESTRA = true", "MUESTRA = false") : String(b).replace("...MARCA.conexion", '...MARCA.conexion, url: ""');
    s.writeHead(200, { "content-type": T[path.extname(f).slice(1)] || "application/octet-stream", "cache-control": "no-store" }); s.end(b);
  });
}).listen(P, () => console.log("puente en " + P));
