// Arma el video de la jornada como proyecto de HyperFrames (Apache-2.0): HTML que el programa graba a MP4.
// Toma guion.json, las voces (voz.py) y los sonidos de earshot (MIT, sin derechos de nadie). Uso:
//   node componer.mjs guion.json carpeta_voces carpeta_proyecto ruta_escudo ruta_fondo
import { readFileSync, writeFileSync, mkdirSync, cpSync, copyFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const AQUI = dirname(fileURLToPath(import.meta.url));
const [, , guionF, vocesD, proy, escudo, fondo] = process.argv;
const G = JSON.parse(readFileSync(guionF, "utf8")), C = G.liga.colores || {};
mkdirSync(join(proy, "assets"), { recursive: true });
cpSync(join(AQUI, "plantilla", "assets"), join(proy, "assets"), { recursive: true });
copyFileSync(escudo, join(proy, "assets", "escudo.png")); copyFileSync(fondo, join(proy, "assets", "fondo" + fondo.slice(fondo.lastIndexOf("."))));
const fondoN = "fondo" + fondo.slice(fondo.lastIndexOf("."));
const dura = (f) => +execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]).toString().trim();
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

let t = 0; const partes = [], audios = [], anim = [];
G.escenas.forEach((e, i) => {
  // Con voz, cada escena dura lo que dura su voz. Sin voz (carpeta "-" o sin archivo), dura lo que tarda en leerse.
  const voz = vocesD && vocesD !== "-" ? join(vocesD, e.id + ".wav") : "", conVoz = voz && existsSync(voz);
  const leer = { portada: 4, resultados: 2.5 + 1.5 * (e.partidos || []).length, tabla: 6.5, goleo: 5, cierre: 4 }[e.id] || 4;
  const d = +((conVoz ? dura(voz) + 1.1 : leer)).toFixed(2), s = +t.toFixed(2), id = "e" + i;
  if (conVoz) { copyFileSync(voz, join(proy, "assets", "voz-" + e.id + ".wav")); audios.push(`<audio id="a-${id}" src="assets/voz-${e.id}.wav" data-start="${s + 0.35}" data-duration="${(d - 0.35).toFixed(2)}" data-volume="1"></audio>`); }
  if (i > 0) audios.push(`<audio id="w-${id}" src="assets/whoosh.wav" data-start="${Math.max(0, s - 0.15)}" data-duration="0.9" data-volume="0.5"></audio>`);
  let cuerpo = "";
  if (e.id === "portada" || e.id === "cierre") cuerpo = `<img class="escudo" src="assets/escudo.png" alt=""><h1>${esc(e.titulo)}</h1><p class="sub">${esc(e.sub)}</p>`;
  if (e.id === "resultados") cuerpo = `<h2>${esc(e.titulo)}</h2>` + e.partidos.map((p) => `<div class="fila"><span class="eq">${esc(p.local)}</span><span class="marc">${p.gl} - ${p.gv}</span><span class="eq der">${esc(p.visita)}</span></div>`).join("");
  if (e.id === "tabla") cuerpo = `<h2>${esc(e.titulo)}</h2>` + e.filas.map((f) => `<div class="fila"><span class="lugar">${f.lugar}</span><span class="eq">${esc(f.equipo)}</span><span class="marc">${f.pts}</span></div>`).join("");
  if (e.id === "goleo") cuerpo = `<h2>${esc(e.titulo)}</h2><div class="goles">${e.goles}</div><div class="golt">goles</div><h1>${esc(e.jugador)}</h1><p class="sub">${esc(e.equipo)}</p>`;
  partes.push(`<section id="${id}" class="clip escena" data-start="${s}" data-duration="${d}">${cuerpo}</section>`);
  anim.push(`tl.from("#${id} > *", { y: 80, opacity: 0, duration: 0.6, stagger: 0.12, ease: "power3.out" }, ${s + 0.1});`);
  anim.push(`tl.to("#${id}", { opacity: 0, duration: 0.3 }, ${(s + d - 0.3).toFixed(2)});`);
  if (e.id === "portada") { audios.push(`<audio id="silbato" src="assets/silbato.wav" data-start="0" data-duration="1.5" data-volume="0.6"></audio>`); anim.push(`tl.from("#${id} .escudo", { scale: 0.4, duration: 0.9, ease: "back.out(1.7)" }, 0);`); }
  if (e.id === "goleo") { audios.push(`<audio id="golpe" src="assets/golpe.wav" data-start="${s + 0.5}" data-duration="1.5" data-volume="0.7"></audio>`); anim.push(`tl.from("#${id} .goles", { textContent: 0, duration: 1.4, snap: { textContent: 1 }, ease: "power2.out" }, ${s + 0.4});`); }
  if (e.id === "cierre") audios.push(`<audio id="estadio" src="assets/estadio.wav" data-start="${s}" data-duration="${Math.min(d, 2.8)}" data-volume="0.35" data-fade-out="0.8"></audio>`);
  t += d;
});
const total = +t.toFixed(2);
const html = `<!doctype html><html lang="es"><head><meta charset="UTF-8"><meta name="viewport" content="width=1080, height=1920">
<script src="assets/gsap.min.js"></script><style>
:root{--azul:${C.principal || "#0018d6"};--naranja:${C.acento || "#ff7800"};--blanco:#fff}
*{margin:0;padding:0;box-sizing:border-box}html,body{width:1080px;height:1920px;overflow:hidden;background:#05081a}
#root{position:relative;width:1080px;height:1920px;font-family:"DejaVu Sans",Arial,sans-serif;color:var(--blanco)}
.fondo{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:brightness(.42) saturate(1.1)}
.velo{position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,24,214,.55),rgba(5,8,26,.25) 40%,rgba(5,8,26,.85))}
.escena{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:120px 70px;gap:28px;text-align:center;background:radial-gradient(ellipse 75% 45% at 50% 50%,rgba(5,8,26,.82),rgba(5,8,26,0) 75%)}
.escudo{width:360px;height:360px;object-fit:contain;filter:drop-shadow(0 10px 40px rgba(0,0,0,.6))}
h1{font-size:92px;font-weight:800;line-height:1.05;text-transform:uppercase;letter-spacing:-1px;text-shadow:0 6px 30px rgba(0,0,0,.6)}
h2{font-size:78px;font-weight:800;text-transform:uppercase;color:var(--naranja);margin-bottom:30px;letter-spacing:2px}
.sub{font-size:44px;font-weight:600;opacity:.92}
.fila{width:100%;display:flex;align-items:center;gap:22px;background:rgba(255,255,255,.1);border-left:10px solid var(--naranja);border-radius:18px;padding:30px 34px;font-size:44px;font-weight:700}
.eq{flex:1;text-align:left}.der{text-align:right}.lugar{width:70px;color:var(--naranja);font-size:52px}
.marc{min-width:170px;text-align:center;background:var(--azul);border-radius:12px;padding:10px 18px;font-size:52px;font-weight:800}
.goles{font-size:260px;font-weight:900;color:var(--naranja);line-height:1}.golt{font-size:48px;text-transform:uppercase;letter-spacing:6px;margin-top:-20px}
.marca{position:absolute;left:0;right:0;bottom:70px;text-align:center;font-size:30px;letter-spacing:4px;opacity:.75;text-transform:uppercase}
</style></head><body>
<div id="root" data-composition-id="main" data-start="0" data-duration="${total}" data-width="1080" data-height="1920">
<img class="clip fondo" id="fondo" src="assets/${fondoN}" alt="" data-start="0" data-duration="${total}">
<div class="clip velo" id="velo" data-start="0" data-duration="${total}"></div>
${partes.join("\n")}
<div class="clip marca" id="marca" data-start="0" data-duration="${total}">${esc(G.liga.nombre)}</div>
${audios.join("\n")}
</div>
<script>window.__timelines = window.__timelines || {};const tl = gsap.timeline({ paused: true });
tl.fromTo("#fondo", { scale: 1.12 }, { scale: 1, duration: ${total}, ease: "none" }, 0);
${anim.join("\n")}
window.__timelines["main"] = tl; tl.seek(0);</script></body></html>`;
writeFileSync(join(proy, "index.html"), html);
writeFileSync(join(proy, "meta.json"), JSON.stringify({ id: "jornada", name: "Resumen de la jornada" }));
writeFileSync(join(proy, "package.json"), JSON.stringify({ name: "jornada", private: true, type: "module" }));
writeFileSync(join(proy, "hyperframes.json"), JSON.stringify({ paths: { assets: "assets" } }));
console.log("duración", total, "s,", G.escenas.length, "escenas");
