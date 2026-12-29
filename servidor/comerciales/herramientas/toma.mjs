// Hoja de cuadros de una composicion. uso: toma.mjs carpeta salida.jpg t0 t1 n [columnas] [escala]
import { createRequire } from "module"; const pp = (await import(createRequire((process.env.COM_NODE || import.meta.dirname) + "/x.js").resolve("puppeteer-core"))).default; import fs from "fs"; import { execSync } from "child_process"; import http from "http"; import path from "path";
const [dir, out, t0, t1, n, cols = 6, esc = .3] = process.argv.slice(2); const base = (process.env.HOME || "/root") + "/.cache/hyperframes/chrome/chrome-headless-shell/"; const exe = execSync(`ls -d ${base}*/*/chrome-headless-shell`).toString().trim().split("\n")[0];
const mt = { html: "text/html", js: "text/javascript", png: "image/png", ttf: "font/ttf" }; const sv = http.createServer((q, r) => { const f = path.join(dir, decodeURIComponent(q.url.split("?")[0]).replace(/\/$/, "/index.html")); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { "content-type": mt[f.split(".").pop()] || "x/x" }); r.end(b); }); }).listen(0);
const b = await pp.launch({ executablePath: exe, args: ["--no-sandbox", "--enable-unsafe-swiftshader", "--no-proxy-server"] }), p = await b.newPage(); await p.setViewport({ width: 1080, height: 1920, deviceScaleFactor: +esc }); p.on("console", (m) => /GL Driver/.test(m.text()) || console.log("consola", m.text())); p.on("pageerror", (e) => console.log("ERROR", e.message));
p.on("requestfailed", (r) => console.log("no cargo", r.url())); await p.goto(`http://127.0.0.1:${sv.address().port}/`, { waitUntil: "networkidle0" }); for (let i = 0; i < 100; i++) { const x = await p.evaluate(() => [!!(window.__timelines && window.__timelines.root), document.fonts.status, typeof M, typeof gsap]); if (x[0]) break; if (i === 40) console.log("espera", x); await new Promise((r) => setTimeout(r, 100)); }
const ts = [...Array(+n)].map((_, i) => +t0 + (+t1 - +t0) * i / Math.max(1, n - 1)); const td = fs.mkdtempSync("/tmp/toma-"); let k = 0; for (const t of ts) { await p.evaluate((t) => { window.__timelines.root.time(t); return document.fonts.ready.then(() => 1); }, t); await p.screenshot({ path: `${td}/${String(k++).padStart(3, "0")}.png` }); }
await b.close(); sv.close(); execSync(`python3 - <<'P'
from PIL import Image,ImageDraw
import glob
fs=sorted(glob.glob('${td}/*.png')); ts=${JSON.stringify(ts.map((x) => +x.toFixed(2)))}; ims=[Image.open(f).convert('RGB') for f in fs]; w,h=ims[0].size; c=min(${cols},len(ims)); r=-(-len(ims)//c); o=Image.new('RGB',(c*(w+6),r*(h+6)),(128,128,128))
for i,m in enumerate(ims): d=ImageDraw.Draw(m); d.rectangle((0,0,44,13),fill=(0,0,0)); d.text((3,1),str(ts[i]),fill=(255,255,0)); o.paste(m,((i%c)*(w+6),(i//c)*(h+6)))
o.save('${out}',quality=88)
P`); console.log("listo", out);
