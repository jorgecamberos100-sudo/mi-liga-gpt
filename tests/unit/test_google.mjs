// Lo que leen los buscadores y lo que sale al compartir: al día, con datos de la liga y sin nada privado.
import { execFileSync } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
const R = new URL("../../", import.meta.url), lee = (p) => readFileSync(new URL(p, R), "utf8"); let ok = 0, mal = 0;
const check = (n, c, i = "") => { if (c) ok++; else { mal++; console.log("  FALLA " + n + " -> " + i); } };
const que = existsSync(new URL("herramientas/poner-liga.mjs", R)) ? "poner-liga.mjs" : "google.mjs";
let sale = ""; try { sale = execFileSync(process.execPath, [fileURLToPath(new URL("herramientas/" + que, R)), "--revisar"], { encoding: "utf8" }); check("archivos al día", true); } catch (e) { check("archivos al día", false, String(e.stderr || e)); }
const urls = [...lee("sitemap.xml").matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]), dom = new URL(urls[0]).origin, vistos = new Set();
check("el mapa trae la portada y los torneos", urls.length >= 4, urls.length); check("robots lleva al mapa", lee("robots.txt").includes(`Sitemap: ${dom}/sitemap.xml`));
for (const u of urls) {
  const f = u.slice(dom.length + 1) || "index.html", x = lee(f), v = (re) => (re.exec(x) || [])[1] || "";
  const t = v(/<title>([^<]*)</), d = v(/<meta name="description" content="([^"]*)"/), img = v(/og:image" content="([^"]*)"/);
  check(f + ": título de buen tamaño y sin repetir", t.length > 10 && t.length <= 70 && !vistos.has(t), t); vistos.add(t);
  check(f + ": descripción de buen tamaño", d.length >= 60 && d.length <= 170, d.length + " " + d);
  check(f + ": su propia dirección", v(/rel="canonical" href="([^"]*)"/) === u); check(f + ": la imagen al compartir existe", img.startsWith(dom + "/") && existsSync(new URL(img.slice(dom.length + 1), R)), img);
  check(f + ": sin llaves ni enlaces de acceso", !/_vercel_share|service_role|sb_secret/.test(x)); check(f + ": abre en su lugar", f === "index.html" || /history\.replaceState\(null, "", location\.pathname \+ location\.search \+ "#\/w\//.test(x));
}
const j = JSON.parse((/ld\+json">([\s\S]*?)<\/script>/.exec(lee("index.html")) || [])[1]); check("la ficha de la liga es válida", j["@graph"].some((x) => x["@type"] === "SportsOrganization" && x.name && x.location.name));
console.log(`${ok} pruebas pasaron, ${mal} fallaron`); process.exit(mal ? 1 : 0);
