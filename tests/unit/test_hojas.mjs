// Cada hoja que se abre de abajo usa su propia letra para los botones: si dos usan la misma, la segunda deja de contestar (pasó con el video y la liguilla).
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const R = path.join(path.dirname(fileURLToPath(import.meta.url)), "../../app"), de = {}; let mal = 0;
const ve = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((f) => { const p = path.join(d, f.name); if (f.isDirectory()) return ve(p); if (/\.js$/.test(p)) for (const m of fs.readFileSync(p, "utf8").matchAll(/wireNs\("(\w+)"/g)) (de[m[1]] ||= []).push(path.relative(R, p)); });
ve(R); for (const [k, fs2] of Object.entries(de)) if (fs2.length > 1) { mal++; console.log(`  FALLA la letra «${k}» la usan ${fs2.join(" y ")}`); }
console.log(`${Object.keys(de).length - mal} de ${Object.keys(de).length} pruebas pasaron`); process.exit(mal ? 1 : 0);
