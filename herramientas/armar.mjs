// Arma la página para publicar en la carpeta publicar/ (la que sirve Vercel; vercel.json la usa con buildCommand).
// Es una copia de todo, con dos cosas distintas que no cambian lo que se ve:
//   1) los módulos de app/ se juntan en pocas piezas comprimidas (esbuild, gratis) en publicar/armado/,
//   2) los estilos van sin espacios.
// Las páginas usan lo armado y sw.js guarda en el celular esas piezas (en lugar de los módulos sueltos) para abrir sin internet.
// Lo de app/ sigue igual en el repositorio: es la versión para leer y editar.
//   node herramientas/armar.mjs           (necesita esbuild: npm i esbuild)
// Las direcciones que cada módulo calcula desde su propio lugar (import.meta.url) se fijan a su lugar original,
// para que fotos y datos se sigan encontrando aunque el código quede en otra carpeta.
import { build, transform } from "esbuild";
import { readFileSync, writeFileSync, readdirSync, rmSync, cpSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import vm from "node:vm";
import path from "node:path";
import { traer } from "./piezas.mjs";
const R = path.resolve(new URL("..", import.meta.url).pathname), P = path.join(R, "publicar"), rel = (f) => path.relative(R, f).split(path.sep).join("/");
const FUERA = new Set([".git", ".github", "node_modules", "publicar", ".vercel"]);
rmSync(P, { recursive: true, force: true });
for (const f of readdirSync(R)) if (!FUERA.has(f)) cpSync(path.join(R, f), path.join(P, f), { recursive: true, filter: (x) => !/^servidor\/comerciales(\/|$)/.test(rel(x)) }); // el taller de los comerciales no se publica: la página usa app/video/estudio

const lugar = {
  name: "lugar-original",
  setup(b) {
    b.onResolve({ filter: /^https?:\/\// }, (a) => ({ path: a.path, external: true }));
    b.onLoad({ filter: /[\\/]app[\\/].*\.js$/ }, (a) => ({ contents: readFileSync(a.path, "utf8").replaceAll("import.meta.url", `new URL(${JSON.stringify(rel(a.path))}, document.baseURI).href`), loader: "js" }));
  },
};
const r = await build({
  absWorkingDir: R, entryPoints: ["app/main.js", "app/reforma/escena.js", "app/reforma/modo.js"], outbase: "app", outdir: path.join(P, "armado"),
  bundle: true, splitting: true, format: "esm", minify: true, target: "es2020", plugins: [lugar], metafile: true, logLevel: "warning", legalComments: "none",
});
const piezas = Object.keys(r.metafile.outputs).map((f) => rel(path.resolve(R, f)).replace(/^publicar\//, "")).sort();
const huella = createHash("sha256"); for (const f of piezas) huella.update(readFileSync(path.join(P, f)));

for (const f of readdirSync(path.join(P, "styles")).filter((x) => x.endsWith(".css"))) { const p = path.join(P, "styles", f); writeFileSync(p, (await transform(readFileSync(p, "utf8"), { loader: "css", minify: true })).code); }

for (const f of readdirSync(P).filter((x) => x.endsWith(".html"))) {
  const p = path.join(P, f); let s = readFileSync(p, "utf8");
  s = s.replace('src="app/main.js"', 'src="armado/main.js"').replace('"./app/reforma/escena.js"', '"./armado/reforma/escena.js"').replace('"./app/reforma/modo.js"', '"./armado/reforma/modo.js"');
  writeFileSync(p, s);
}

// sw.js: la misma lista, con las piezas armadas en lugar de los módulos de app/, y otro nombre de copia para que el celular la renueve
const sw = readFileSync(path.join(P, "sw.js"), "utf8"), self = { registration: { scope: "https://x/" }, addEventListener() {}, skipWaiting() {}, clients: { claim() {} } };
const ctx = vm.createContext({ self, caches: {}, fetch() {}, URL, location: { origin: "https://x" }, setTimeout, Promise, console });
vm.runInContext(sw + "\nself.__base = BASE; self.__cache = CACHE;", ctx);
const base = self.__base.filter((f) => !/^app\/.*\.js$/.test(f)).concat(piezas), bloque = /const BASE = \[[\s\S]*?\];/;
if (!bloque.test(sw)) throw new Error("no encontré la lista BASE en sw.js");
let nuevo = sw.replace(bloque, `const BASE = ${JSON.stringify(base)};`);
nuevo = nuevo.replace(/const CACHE = "([^"]+)"/, (_, c) => `const CACHE = "${c}-a${huella.digest("hex").slice(0, 8)}"`);
// Las herramientas de otros sitios van guardadas aquí mismo (ver piezas.mjs). SIN_PIEZAS=1 arma sin ellas, más rápido: ahí se piden a su sitio original.
if (!process.env.SIN_PIEZAS) { if (!nuevo.includes("const COPIA = {};")) throw new Error("no encontré la lista COPIA en sw.js"); const copia = await traer(P); nuevo = nuevo.replace("const COPIA = {};", () => `const COPIA = ${JSON.stringify(copia)};`); }
writeFileSync(path.join(P, "sw.js"), nuevo);
// version.json: qué cambio es el que está publicado. El Taller lo lee para decir «ya está en la página» solo cuando de verdad está.
let cambio = process.env.WORKERS_CI_COMMIT_SHA || ""; if (!cambio) try { cambio = execFileSync("git", ["rev-parse", "HEAD"], { cwd: R, stdio: ["ignore", "pipe", "ignore"] }).toString().trim(); } catch { /* sin git: se queda vacío */ }
writeFileSync(path.join(P, "version.json"), JSON.stringify({ cambio }));
// Lo que es solo del taller no se publica: guías, pruebas, base de datos, grabación de voces y los módulos sueltos que ya van dentro de armado/.
// (nube.html sí usa módulos sueltos: esos se quedan.) Con CON_PRUEBAS=1 se publica todo, para revisar en una vista previa.
if (!process.env.CON_PRUEBAS) {
  for (const f of readdirSync(P)) if (/^(docs|tests|supabase|servidor|herramientas|dependencias|taller)$|\.md$|^vercel\.json$/.test(f)) rmSync(path.join(P, f), { recursive: true, force: true });
  const n = await build({ absWorkingDir: R, entryPoints: ["app/video/nube-obra.js"], outdir: path.join(P, "no"), write: false, bundle: true, splitting: true, format: "esm", plugins: [lugar], metafile: true, logLevel: "error" });
  const usa = new Set(Object.keys(n.metafile.inputs)); let quita = 0;
  for (const f of Object.keys(r.metafile.inputs)) if (/^app\/.*\.js$/.test(f) && !usa.has(f)) { rmSync(path.join(P, f), { force: true }); quita++; }
  console.log(`no se publican ${quita} módulos sueltos de app/ (ya van en armado/)`);
}
for (const f of base) if (f !== "./" && !existsSync(path.join(P, f))) throw new Error("la copia del celular pide " + f + " y no está en publicar/");
let total = 0; for (const o of Object.values(r.metafile.outputs)) total += o.bytes;
console.log(`publicar/: ${piezas.length} piezas armadas (${Math.round(total / 1024)} KB sin comprimir), estilos sin espacios, sw.js con ${base.length} archivos`);

// arbol.json: la lista de lo armado (nombre, huella como la de git y tamaño), para subirlo a Cloudflare sin preguntarle a la API de GitHub, que limita los pedidos.
const NO = /^(cloudflare\/|node_modules\/|package\.json$|package-lock\.json$|wrangler\.jsonc$|arbol\.json$|_headers$)/, arbol = [];
const anda = (d) => { for (const f of readdirSync(path.join(P, d), { withFileTypes: true })) { const q = d ? d + "/" + f.name : f.name; if (f.isDirectory()) { if (!NO.test(q + "/")) anda(q); } else if (!NO.test(q)) { const b = readFileSync(path.join(P, q)); arbol.push([q, createHash("sha1").update(`blob ${b.length}\0`).update(b).digest("hex").slice(0, 32), b.length]); } } };
anda(""); writeFileSync(path.join(P, "arbol.json"), JSON.stringify(arbol));
