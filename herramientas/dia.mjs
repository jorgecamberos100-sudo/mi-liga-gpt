// Prende la versión clara cuando ya están las tomas de la cancha con luz de sol.
//   node herramientas/dia.mjs           revisa que estén todas y con las medidas de las de noche; si todo cuadra, la prende
//   node herramientas/dia.mjs --revisar solo revisa
//   node herramientas/dia.mjs --apagar  todos vuelven a ver la oscura
import { readFileSync, writeFileSync, existsSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const R = join(dirname(fileURLToPath(import.meta.url)), ".."), lee = (f) => readFileSync(join(R, f));
// Con recorrido propio, la aérea con el escudo y el video viven en la carpeta de la liga (img/dia y video/dia).
const lg = lee("app/liga.js").toString(), PROPIO = /"recorrido": "propio"/.test(lg), CARPETA = PROPIO ? "ligas/" + /"id": "([^"]+)"/.exec(lg)[1] + "/" : "";
const FOTOS = ["dron.webp", "aerea.webp", "pasto.webp", "circulo.webp"].map((f) => { const c = f === "dron.webp" && PROPIO ? CARPETA + "img/" : "img/entrada/"; return [c + f, c + "dia/" + f]; });
const VIDEO = ["dron-balon.mp4", "balon-dron.mp4", "cuadros-a.bin", "cuadros-b.bin"].map((f) => [CARPETA + "video/" + f, CARPETA + "video/dia/" + f]);
export function medida(b) { // ancho y alto de un webp
  const t = b.toString("latin1", 12, 16);
  if (t === "VP8X") return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
  if (t === "VP8L") { const n = b.readUInt32LE(21); return [(n & 0x3fff) + 1, ((n >> 14) & 0x3fff) + 1]; }
  return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
}
const pantalla = (b) => { const i = b.indexOf("tkhd", 0, "latin1"); return i < 0 ? null : [b.readUInt16BE(i + 80), b.readUInt16BE(i + 84)]; }; // ancho y alto de un mp4
export function revisar() {
  const mal = [];
  for (const [n, d] of [...FOTOS, ...VIDEO]) {
    if (!existsSync(join(R, d))) { mal.push("falta " + d); continue; }
    if (statSync(join(R, d)).size > 900000) mal.push(d + " pesa mucho: " + Math.round(statSync(join(R, d)).size / 1024) + " KB");
    const a = lee(n), b = lee(d), m = n.endsWith("webp") ? medida : n.endsWith("mp4") ? pantalla : (x) => [x.readUInt8(0), 0], x = m(a), y = m(b);
    if (String(x) !== String(y)) mal.push(`${d} mide ${y} y la de noche mide ${x}`);
  }
  return mal;
}
export function poner(si) {
  const i = join(R, "index.html"), s = join(R, "sw.js"), lista = [...FOTOS.map((x) => x[1]), "img/entrada/dia/arboles.webp", VIDEO[2][1], VIDEO[3][1]].map((x) => `"${x}"`).join(", ");
  writeFileSync(i, readFileSync(i, "utf8").replace(/data-dia="\w+"/, `data-dia="${si ? "si" : "no"}"`));
  let t = readFileSync(s, "utf8").replace(/ \/\* de día \*\/[^\]]*/, ""); if (si) t = t.replace(/(const DESPUES = \[[^\]]*)\]/, `$1 /* de día */, ${lista}]`); writeFileSync(s, t);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes("--apagar")) { poner(false); console.log("Versión clara apagada: todos ven la oscura."); process.exit(0); }
  const mal = revisar(); if (mal.length) { console.log("Todavía no se puede prender:\n- " + mal.join("\n- ")); process.exit(1); }
  if (process.argv.includes("--revisar")) console.log("Las tomas de día están completas y miden lo mismo que las de noche.");
  else { poner(true); console.log("Versión clara prendida. Falta subir el número de CACHE en sw.js."); }
}
