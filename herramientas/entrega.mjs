// Lleva lo armado a la página de la liga. Solo corre dentro de GitHub (.github/workflows/cloudflare.yml): no usa ninguna llave guardada,
// se identifica con la firma que GitHub le da a cada trabajo. Recibe: taller/src/entrega.js.
//   node herramientas/entrega.mjs avisa | entrega | servidor | falla
import { readFileSync } from "node:fs";
const T = process.env.TALLER || "https://taller-liga.ligas-tijuana.workers.dev", que = process.argv[2], { ACTIONS_ID_TOKEN_REQUEST_URL: U, ACTIONS_ID_TOKEN_REQUEST_TOKEN: K } = process.env, P = new URL("../publicar/", import.meta.url);
if (!U || !K) throw new Error("solo corre dentro de GitHub, con permiso id-token");
async function pide(ruta, o) { for (let i = 1; ; i++) { let r; try { r = await fetch(T + "/entrega/" + ruta, { method: "POST", ...o }); } catch (e) { if (i > 3) throw e; } if (r?.ok) return r.json(); if (r && (r.status < 500 || i > 3)) throw new Error(`${ruta.split("/")[0]}: ${r.status} ${(await r.text()).slice(0, 200)}`); await new Promise((s) => setTimeout(s, 2000 * i)); } }
const firma = await (await fetch(`${U}&audience=${encodeURIComponent(T + "/entrega")}`, { headers: { authorization: "Bearer " + K } })).json(), yo = { authorization: "Bearer " + firma.value, "content-type": "application/json" };
if (que === "avisa" || que === "falla") await pide(que, { headers: yo, body: "{}" });
else if (que === "entrega") {
  const arbol = JSON.parse(readFileSync(new URL("arbol.json", P))), e = await pide("empieza", { headers: yo, body: JSON.stringify({ arbol }) }), de = new Map(arbol.map(([f, h]) => [h, f])), cola = [...e.faltan]; console.log(`${e.cambian} archivos distintos a la base, ${cola.length} por subir, ${e.quita} que ya no van`);
  await Promise.all([1, 2, 3, 4].map(async () => { for (let h; (h = cola.pop()); ) await pide("pieza/" + h, { headers: { "x-boleto": e.boleto }, body: readFileSync(new URL(de.get(h).split("/").map(encodeURIComponent).join("/"), P)) }); }));
  if (e.faltan.length) await new Promise((s) => setTimeout(s, 10000)); // que los archivos lleguen a todos lados antes de usarlos
  const r = await pide("termina", { headers: { "x-boleto": e.boleto } }); console.log(r.viejo ? "Ya había salido un cambio más nuevo: este no se publica." : "Entregado. La página lo toma en menos de un minuto.");
} else if (que === "servidor") {
  // Las piezas de servidor ya juntas en un archivo. Solo se dejan guardadas; no cambian nada hasta que alguien las instala en Cloudflare.
  const { build } = await import("esbuild"), R = new URL("..", import.meta.url).pathname;
  for (const [n, f] of [["liga-reforma", "cloudflare/proteger.js"], ["taller-liga", "taller/src/worker.js"]]) { const r = await build({ absWorkingDir: R, entryPoints: [f], bundle: true, write: false, format: "esm", target: "es2022", minify: true, external: ["cloudflare:*"], loader: { ".html": "text" }, legalComments: "none" }); console.log(n, (await pide("servidor/" + n, { headers: yo, body: r.outputFiles[0].text })).huella); }
} else throw new Error("avisa, entrega, servidor o falla");
