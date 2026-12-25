// Pone una liga en la página. Todo sale de ligas/<liga>/liga.json y su carpeta; no hay que tocar nada más.
//   node herramientas/poner-liga.mjs <liga>      deja esa liga puesta (escribe app/liga.js, index.html, las páginas para Google, manifest.webmanifest y sw.js)
//   node herramientas/poner-liga.mjs             vuelve a escribirlos para la liga que ya está puesta
//   node herramientas/poner-liga.mjs --revisar   solo comprueba que estén al día (lo usan las pruebas)
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { armar, sobras, quitar } from "./google.mjs";
const R = new URL("../", import.meta.url), lee = (p) => readFileSync(new URL(p, R), "utf8"), arg = process.argv[2] || "", revisar = arg === "--revisar";
const id = arg && !revisar ? arg : (/"id": "([^"]+)"/.exec(lee("app/liga.js")) || [])[1];
const falla = (t) => { console.error("FALTA: " + t); process.exit(1); };
if (!/^[a-z0-9][a-z0-9-]{1,59}$/.test(id || "")) falla("el nombre de la carpeta de la liga (minúsculas, números y guiones)");
const C = "ligas/" + id + "/"; if (!existsSync(new URL(C + "liga.json", R))) falla(C + "liga.json");
const L = JSON.parse(lee(C + "liga.json")), hex = /^#[0-9a-f]{6}$/i;
if (L.id !== id) falla(`que "id" sea igual al nombre de la carpeta (${id})`);
for (const k of ["nombre", "corto", "lugar", "zona", "temporada"]) if (!L[k]) falla(`"${k}" en liga.json`);
for (const k of ["principal", "principalClaro", "acento", "acentoClaro", "sobreAcento", "sobrePrincipal"]) if (!hex.test((L.colores || {})[k] || "")) falla(`el color "${k}" (así: #0018d6)`);
for (const f of ["img/escudo.png", "img/escudo.webp", "img/escudo-borde.webp", "icons/favicon.png", "icons/apple-touch-icon.png", "icons/icon-192.png", "icons/icon-512.png"].concat(L.recorrido === "propio" ? ["img/dron.webp", "video/dron-balon.mp4", "video/balon-dron.mp4", "video/cuadros-a.bin", "video/cuadros-b.bin"] : [])) if (!existsSync(new URL(C + f, R))) falla(C + f);
if (/service_role|sb_secret_/.test(JSON.stringify(L.conexion || {}))) falla("la clave PÚBLICA en conexion.key (esa es la secreta y no puede ir aquí)");
for (const t of L.torneos || []) { const E = new Set((t.equipos || []).map((e) => e.nombre || e)); for (const p of t.partidos || []) if (!p.aparte) for (const n of [p.local, p.visita]) if (!E.has(n)) falla(`el equipo "${n}" en la lista de equipos de "${t.nombre}"`); }

const { torneos, version, calendario, ...marca } = L, h = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
const sale = {};
sale["app/liga.js"] = `// Lo escribe herramientas/poner-liga.mjs a partir de ${C}liga.json. No se edita a mano.\nexport const MARCA = ${JSON.stringify(marca, null, 1)};\n`;
let x = lee("index.html");
const pon = (re, v) => { if (!re.test(x)) falla("en index.html: " + re); x = x.replace(re, (_, a, b) => a + v + b); };
pon(/(<meta name="apple-mobile-web-app-title" content=")[^"]*(">)/, h(L.corto)); pon(/(<title>)[^<]*(<\/title>)/, h(L.nombre));
pon(/(<link rel="icon" href=")[^"]*(">)/, C + "icons/favicon.png"); pon(/(var C = ")[^"]*(", h = location\.hash)/, L.recorrido === "propio" ? C + "img/" : "img/entrada/"); /* la foto que se pide antes que el código */ pon(/(<link rel="apple-touch-icon" href=")[^"]*(">)/, C + "icons/apple-touch-icon.png");
if (!/^https:\/\/[a-z0-9.-]+\/?$/i.test(L.dominio || "")) falla('"dominio" en liga.json: la dirección pública de la página (https://…)');
const imagen = existsSync(new URL(C + "img/compartir.jpg", R)) ? C + "img/compartir.jpg" : C + "icons/icon-512.png"; // sin imagen propia se comparte el icono
Object.assign(sale, armar(x, L, { escudo: C + "img/escudo.png", imagen }));
const m = JSON.parse(lee("manifest.webmanifest")); Object.assign(m, { name: L.nombre, short_name: L.corto, description: `Torneos, resultados, tablas y equipos de la ${L.nombre}.` });
m.icons = [192, 512].map((n) => ({ src: `${C}icons/icon-${n}.png`, sizes: `${n}x${n}`, type: "image/png", purpose: "any maskable" }));
sale["manifest.webmanifest"] = JSON.stringify(m, null, 2) + "\n"; sale["manifest-dia.webmanifest"] = JSON.stringify({ ...m, background_color: "#ffffff", theme_color: "#ffffff" }, null, 2) + "\n";
const w = lee("sw.js"), linea = /^const LIGA = .*;$/m; if (!linea.test(w)) falla("la línea de la liga en sw.js");
sale["sw.js"] = w.replace(linea, `const LIGA = "${C}", PROPIO = ${L.recorrido === "propio"}, COMUN = PROPIO ? LIGA : "";`);
if (revisar) { const mal = Object.keys(sale).filter((f) => !existsSync(new URL(f, R)) || lee(f) !== sale[f]).concat(sobras(sale)); if (mal.length) falla(`volver a correr poner-liga.mjs: ${mal.join(", ")} no está al día`); console.log("Liga al día: " + L.nombre); }
else { quitar(sobras(sale)); for (const f in sale) writeFileSync(new URL(f, R), sale[f]); const D = await import("./dia.mjs"), con = !D.revisar().length; D.poner(con); // la versión clara solo se prende si esta liga tiene sus tomas de día
  const y = armar(lee("index.html"), L, { escudo: C + "img/escudo.png", imagen }); for (const f in y) writeFileSync(new URL(f, R), y[f]);
  console.log("Lista: " + L.nombre + (con ? " (clara y oscura)" : " (oscura; faltan sus tomas de día)")); }
