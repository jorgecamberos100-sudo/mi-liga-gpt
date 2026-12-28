// Sirve el proyecto como lo sirve Vercel para medir los encargos: comprimido (brotli o gzip), con las cabeceras de vercel.json
// y con "cache-control: public, max-age=0, must-revalidate" (lo que Vercel pone a los archivos sueltos).
// Uso: node tests/encargos/servidor.cjs <carpeta> <puerto>
const http = require("http"), fs = require("fs"), path = require("path"), zlib = require("zlib");
const R = path.resolve(process.argv[2] || "."), P = +process.argv[3] || 8080;
const T = { html: "text/html; charset=utf-8", js: "text/javascript; charset=utf-8", mjs: "text/javascript; charset=utf-8", css: "text/css; charset=utf-8", json: "application/json; charset=utf-8", webmanifest: "application/manifest+json", webp: "image/webp", png: "image/png", jpg: "image/jpeg", svg: "image/svg+xml", mp4: "video/mp4", bin: "application/octet-stream", txt: "text/plain; charset=utf-8", xml: "application/xml", ico: "image/x-icon", woff2: "font/woff2", wasm: "application/wasm" };
const COMPRIME = /^(text\/|application\/(json|manifest|xml|javascript))|svg/;
let extra = {}; try { const v = JSON.parse(fs.readFileSync(path.join(R, "vercel.json"), "utf8")); for (const h of v.headers || []) if (h.source === "/(.*)") for (const x of h.headers) extra[x.key] = x.value; } catch (e) { /* sin vercel.json */ }
delete extra["Strict-Transport-Security"]; // aquí es http
if (extra["Content-Security-Policy"]) extra["Content-Security-Policy"] = extra["Content-Security-Policy"].replace(/;\s*upgrade-insecure-requests/, "");
const portero = process.env.BASE ? import("data:text/javascript;base64," + fs.readFileSync(path.join(__dirname, "../../cloudflare/proteger.js")).toString("base64")) : null;
http.createServer((q, s) => {
  // con BASE puesto, reparte lo público igual que en Cloudflare (cloudflare/proteger.js)
  if (process.env.BASE && q.url.startsWith("/_d?")) return portero.then((m) => m.default.fetch(new Request("http://localhost" + q.url), { BASE: process.env.BASE }, { waitUntil() {} })).then(async (r) => { s.writeHead(r.status, { "content-type": "application/json", "cache-control": "no-store", "x-reparto": r.headers.get("x-reparto"), "x-viejo": r.headers.get("x-viejo") || "" }); s.end(await r.text()); }, () => s.writeHead(500).end());
  let u = decodeURIComponent(q.url.split("?")[0]); if (u.endsWith("/")) u += "index.html";
  const f = path.join(R, path.normalize(u)); if (!f.startsWith(R) || f.includes(path.sep + ".git")) return s.writeHead(403).end();
  fs.stat(f, (e, st) => {
    if (e || !st.isFile()) { s.writeHead(404, { "content-type": "text/plain" }); return s.end("404"); }
    const tipo = T[path.extname(f).slice(1)] || "application/octet-stream", h = { ...extra, "content-type": tipo, "cache-control": "public, max-age=0, must-revalidate", etag: `"${st.size}-${+st.mtime}"` };
    if (q.headers["if-none-match"] === h.etag) { s.writeHead(304, h); return s.end(); }
    const ae = q.headers["accept-encoding"] || "", rango = q.headers.range;
    if (rango && !COMPRIME.test(tipo)) { // los videos se piden por partes
      const m = /bytes=(\d*)-(\d*)/.exec(rango), a = m[1] ? +m[1] : 0, b = m[2] ? +m[2] : st.size - 1;
      s.writeHead(206, { ...h, "accept-ranges": "bytes", "content-range": `bytes ${a}-${b}/${st.size}`, "content-length": b - a + 1 }); return fs.createReadStream(f, { start: a, end: b }).pipe(s);
    }
    if (COMPRIME.test(tipo) && /\bbr\b/.test(ae)) { s.writeHead(200, { ...h, "content-encoding": "br", vary: "accept-encoding" }); return fs.createReadStream(f).pipe(zlib.createBrotliCompress({ params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5 } })).pipe(s); }
    if (COMPRIME.test(tipo) && /\bgzip\b/.test(ae)) { s.writeHead(200, { ...h, "content-encoding": "gzip", vary: "accept-encoding" }); return fs.createReadStream(f).pipe(zlib.createGzip()).pipe(s); }
    s.writeHead(200, { ...h, "accept-ranges": "bytes", "content-length": st.size }); fs.createReadStream(f).pipe(s);
  });
}).listen(P, () => console.log("servidor en " + P));
