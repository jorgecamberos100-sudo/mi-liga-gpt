// Montar otra liga: se copia su carpeta, se corre un guion y la página queda con lo suyo, sin rastro de la anterior.
import { execFileSync, spawnSync } from "node:child_process"; import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs"; import { tmpdir } from "node:os"; import { join } from "node:path"; import { fileURLToPath } from "node:url";
const R = fileURLToPath(new URL("../../", import.meta.url)), T = mkdtempSync(join(tmpdir(), "liga-")); let mal = 0; const check = (n, c, i = "") => { console.log(c ? "  ok  " : "  FALLA", n, c ? "" : i); if (!c) mal++; };
const corre = (d, ...a) => spawnSync("node", ["herramientas/poner-liga.mjs", ...a], { cwd: d, encoding: "utf8" });
check("la liga puesta está al día con su archivo", corre(R, "--revisar").status === 0, corre(R, "--revisar").stderr);
for (const f of ["app", "herramientas", "ligas", "index.html", "manifest.webmanifest", "styles", "sw.js"]) cpSync(join(R, f), join(T, f), { recursive: true });
cpSync(join(R, "tests/liga-inventada"), join(T, "ligas/liga-del-valle"), { recursive: true });
const antes = JSON.stringify(readdirSync(join(T, "app"), { recursive: true }).filter((f) => f.endsWith(".js") && f !== "liga.js").map((f) => readFileSync(join(T, "app", f), "utf8")));
check("se pone con un solo paso", corre(T, "liga-del-valle").status === 0, corre(T, "liga-del-valle").stderr);
const lee = (f) => readFileSync(join(T, f), "utf8");
check("nombre, icono y descripción son los suyos", /<title>Liga del Valle<\/title>/.test(lee("index.html")) && JSON.parse(lee("manifest.webmanifest")).short_name === "Liga del Valle" && lee("manifest.webmanifest").includes("ligas/liga-del-valle/icons/icon-512.png"));
const resto = ["index.html", "manifest.webmanifest", ...readdirSync(join(T, "app"), { recursive: true }).filter((f) => f.endsWith(".js")).map((f) => "app/" + f)].filter((f) => /Liga Reforma|liga-reforma|#ff7800|#0018d6/i.test(lee(f).replace(/\/\/.*$/gm, "")));
check("no queda nada de la liga anterior", resto.length === 0, resto.join(", "));
check("el código de la app no cambió", antes === JSON.stringify(readdirSync(join(T, "app"), { recursive: true }).filter((f) => f.endsWith(".js") && f !== "liga.js").map((f) => readFileSync(join(T, "app", f), "utf8"))));
const p = join(T, "ligas/liga-del-valle/liga.json"), L = JSON.parse(readFileSync(p, "utf8")), con = (x) => { writeFileSync(p, JSON.stringify({ ...L, ...x })); const r = corre(T, "liga-del-valle"); return r.status !== 0 && r.stderr; };
check("avisa si falta un color", /color "acento"/.test(con({ colores: { ...L.colores, acento: "amarillo" } })));
check("avisa si un equipo está mal escrito", /"Nadie"/.test(con({ torneos: [{ ...L.torneos[0], partidos: [{ local: "Nadie", visita: "Bravos" }] }] })));
check("no acepta la clave secreta", /PÚBLICA/.test(con({ conexion: { url: "https://x.supabase.co", key: "sb_" + "secret_x" } })));
rmSync(T, { recursive: true }); console.log(mal ? mal + " fallaron" : "Todo bien"); process.exit(mal ? 1 : 0);
