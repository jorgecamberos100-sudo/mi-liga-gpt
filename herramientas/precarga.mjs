// Escribe en las páginas de entrada la lista de módulos que necesita la app para arrancar (<link rel="modulepreload">).
// Sin ella el navegador los descubre uno tras otro (main.js pide cloud.js, que pide…); con ella los pide todos juntos desde el principio.
//   node herramientas/precarga.mjs            escribe la lista en index.html y en las páginas que cargan app/main.js
//   node herramientas/precarga.mjs --revisar  solo comprueba que esté al día (lo usan las pruebas)
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
const R = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), ini = "<!-- precarga: lo escribe herramientas/precarga.mjs -->", fin = "<!-- /precarga -->";
export function modulos(entrada = "app/main.js") {
  const vistos = new Set(), orden = [];
  const anda = (f) => { if (vistos.has(f)) return; vistos.add(f); const s = readFileSync(path.join(R, f), "utf8");
    // solo los import estáticos: los import() se piden cuando hacen falta
    const re = /(?:^|[;\n}])\s*(?:import|export)\s+(?:[^'"();]*?\sfrom\s+)?["']([^"']+)["']/g; let m;
    while ((m = re.exec(s))) { if (/^https?:/.test(m[1])) continue; anda(path.relative(R, path.resolve(path.dirname(path.join(R, f)), m[1]))); }
    orden.push(f); };
  anda(entrada); return orden.filter((f) => f !== entrada);
}
const bloque = () => `${ini}\n${modulos().map((f) => `<link rel="modulepreload" href="${f}">`).join("\n")}\n${fin}`;
const paginas = readdirSync(R).filter((f) => f.endsWith(".html") && readFileSync(path.join(R, f), "utf8").includes('src="app/main.js"'));
let mal = 0;
for (const p of paginas) {
  const s = readFileSync(path.join(R, p), "utf8"), b = bloque(), i = s.indexOf(ini), j = s.indexOf(fin);
  const nuevo = i >= 0 ? s.slice(0, i) + b + s.slice(j + fin.length) : s.replace(/(<script type="module" src="app\/main\.js")/, b + "\n$1");
  if (nuevo !== s) { mal++; if (!process.argv.includes("--revisar")) writeFileSync(path.join(R, p), nuevo); }
}
if (process.argv.includes("--revisar")) { console.log(mal ? `FALLA: la lista de módulos no está al día en ${mal} página(s); corre node herramientas/precarga.mjs` : `ok: lista de módulos al día en ${paginas.length} páginas`); process.exit(mal ? 1 : 0); }
console.log(`lista de ${modulos().length} módulos escrita en ${paginas.length} páginas`);
