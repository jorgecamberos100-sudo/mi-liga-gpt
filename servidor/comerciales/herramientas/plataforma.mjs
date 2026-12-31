// Pasa las plantillas a la plataforma: app/video/estudio/plantillas/*.js (las mismas escenas, envueltas para que el celular las pinte en un lienzo).
// cNh es la misma plantilla cN con su acomodo propio para el formato horizontal.
// uso: node herramientas/plataforma.mjs      Después de cambiar cualquier escena hay que volver a correrlo.
import fs from "fs"; import path from "path";
const B = path.join(import.meta.dirname, ".."), S = path.join(B, "../../app/video/estudio/plantillas"); fs.mkdirSync(S, { recursive: true }); const lee = (f) => fs.readFileSync(path.join(B, f), "utf8");
const nota = "// Hecho con servidor/comerciales/herramientas/plataforma.mjs a partir de servidor/comerciales. No editar aquí.\n";
fs.writeFileSync(S + "/motor.js", `${nota}export default function (window, document, gsap) {\n${lee("comun/balon.js")}\n${lee("comun/motor.js")}\nconst M = window.M;\n${lee("comun/motor2.js")}\n${lee("comun/motor3.js")}\n${lee("comun/motor4.js")}\nreturn M;\n}\n`);
fs.writeFileSync(S + "/gsap.js", `${nota}const module = { exports: {} }, exports = module.exports;\n(function (exports, module) {\n${lee("comun/gsap.min.js")}\n})(exports, module);\nexport default exports.gsap || exports.default;\n`);
fs.writeFileSync(S + "/metal.js", `${nota}${lee("comun/metal.js")}\nexport default window.Metal;\n`);
const L = fs.readdirSync(B).filter((d) => /^(c\d+h?|n\d+)$/.test(d) && fs.existsSync(path.join(B, d, "escenas.js"))).sort(); for (const d of L) { const t = lee(d + "/escenas.js"), usa = [...new Set([...t.matchAll(/jugador\([^,]+, ?"(\w+)"/g)].map((m) => m[1]).concat([...t.matchAll(/papeles: ?([\w ]+)/g)].flatMap((m) => m[1].trim().split(" "))))]; fs.writeFileSync(`${S}/${d}.js`, `${nota}export const usa = ${JSON.stringify(usa)}, trofeo = ${/trofeo\.png/.test(t)}, metal = ${/Metal\./.test(t)}, abre = ${!/sin-apertura/.test(t)}, fotos = ${JSON.stringify([...new Set([...t.matchAll(/fotos: ?([\w ]+)/g)].flatMap((m) => m[1].trim().split(" ")))])};\nexport default function (window, document, gsap, M, Metal, console) {\n${t}\n}\n`); }
fs.writeFileSync(S + "/index.js", `${nota}export default { ${L.map((d) => `${d}: () => import("./${d}.js")`).join(", ")} };\n`);
console.log(L.join(" "));
