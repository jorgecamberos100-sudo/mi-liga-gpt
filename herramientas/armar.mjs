// Arma el código para publicar: junta los módulos de app/ en pocas piezas comprimidas (esbuild) y comprime los estilos.
// No cambia lo que se ve: el mismo código, en menos archivos y sin espacios. Lo de app/ sigue igual (la versión para leer y editar).
//   node herramientas/armar.mjs      escribe armado/ y cambia las páginas para que lo usen
// Necesita esbuild (gratis): npm i esbuild. Las direcciones de fotos y datos que cada módulo calcula desde su propio lugar
// (import.meta.url) se fijan a su lugar original, para que sigan apuntando a lo mismo aunque el código quede en otra carpeta.
import { build, transform } from "esbuild";
import { readFileSync, writeFileSync, readdirSync, rmSync } from "node:fs";
import path from "node:path";
const R = path.resolve(new URL("..", import.meta.url).pathname), rel = (f) => path.relative(R, f).split(path.sep).join("/");
rmSync(path.join(R, "armado"), { recursive: true, force: true });
const lugar = {
  name: "lugar-original",
  setup(b) {
    b.onResolve({ filter: /^https?:\/\// }, (a) => ({ path: a.path, external: true }));
    b.onLoad({ filter: /[\\/]app[\\/].*\.js$/ }, (a) => ({ contents: readFileSync(a.path, "utf8").replaceAll("import.meta.url", `new URL(${JSON.stringify(rel(a.path))}, document.baseURI).href`), loader: "js" }));
  },
};
const r = await build({
  absWorkingDir: R, entryPoints: ["app/main.js", "app/reforma/escena.js", "app/reforma/modo.js"], outbase: "app", outdir: "armado",
  bundle: true, splitting: true, format: "esm", minify: true, target: "es2020", plugins: [lugar], metafile: true, logLevel: "warning", legalComments: "none",
});
let total = 0; for (const [f, o] of Object.entries(r.metafile.outputs)) total += o.bytes;
// Estilos: los mismos archivos, sin espacios (las direcciones url() no cambian porque se quedan en su lugar)
for (const f of readdirSync(path.join(R, "styles")).filter((x) => x.endsWith(".css"))) { const p = path.join(R, "styles", f); writeFileSync(p, (await transform(readFileSync(p, "utf8"), { loader: "css", minify: true })).code); }
// Páginas: usan lo armado
for (const f of readdirSync(R).filter((x) => x.endsWith(".html"))) {
  const p = path.join(R, f); let s = readFileSync(p, "utf8");
  s = s.replace('src="app/main.js"', 'src="armado/main.js"').replace('"./app/reforma/escena.js"', '"./armado/reforma/escena.js"').replace('"./app/reforma/modo.js"', '"./armado/reforma/modo.js"');
  writeFileSync(p, s);
}
console.log(`armado: ${Object.keys(r.metafile.outputs).length} piezas, ${Math.round(total / 1024)} KB sin comprimir`);
