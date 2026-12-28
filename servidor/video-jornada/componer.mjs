// Arma el video de la jornada como proyecto de HyperFrames (Apache-2.0): HTML que el programa graba a MP4 vertical 1080×1920.
// Toma guion.json, las voces opcionales (voz.py) y los sonidos de earshot (MIT). Uso:
//   node componer.mjs guion.json carpeta_voces|- carpeta_proyecto ruta_escudo ruta_fondo [carpeta_de_la_liga]
import { readFileSync, writeFileSync, mkdirSync, cpSync, copyFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join, dirname, extname } from "node:path";
import { fileURLToPath } from "node:url";
const AQUI = dirname(fileURLToPath(import.meta.url));
const [, , guionF, vocesD, proy, escudo, fondo, ligaD] = process.argv;
const G = JSON.parse(readFileSync(guionF, "utf8")), C = G.liga.colores || {};
const AZUL = C.principal || "#0018d6", NAR = C.acento || "#ff7800", NAR2 = C.acentoClaro || "#ff9a45", SOBRE_AC = C.sobreAcento || "#0a0a0a";
mkdirSync(join(proy, "assets"), { recursive: true });
cpSync(join(AQUI, "plantilla", "assets"), join(proy, "assets"), { recursive: true });
copyFileSync(escudo, join(proy, "assets", "escudo" + extname(escudo))); copyFileSync(fondo, join(proy, "assets", "fondo" + extname(fondo)));
const ESC = "assets/escudo" + extname(escudo), FON = "assets/fondo" + extname(fondo);
const dura = (f) => +execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]).toString().trim();
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

// Escudo de cada equipo: su imagen si la liga la subió; si no, el mismo parche de iniciales y colores que usa la página (app/reforma/escudos.js).
const PAL = [[AZUL, C.sobrePrincipal || "#fff"], [NAR, SOBRE_AC], ["#f3f5fb", AZUL], ["#33333f", NAR2]];
const iniciales = (n) => { const w = String(n).replace(/\b(f\.?c\.?|dep\.?|deportivo|club)\b\.?/gi, " ").replace(/[^\p{L}\p{N}. ]/gu, "").trim().split(/\s+/).filter(Boolean); return ((w.length > 1 ? w[0][0] + w[1][0] : (w[0] || n).replace(/\./g, "").slice(0, 2)) || "").toUpperCase(); };
let nImg = 0;
function escudoDe(nombre, clase = "") {
  const foto = (G.escudos || {})[nombre];
  if (foto && ligaD) { const src = join(ligaD, foto.replace(/^\.?\//, "")); if (existsSync(src)) { const n = "assets/eq" + nImg++ + extname(src); copyFileSync(src, join(proy, n)); return `<img class="es ${clase}" src="${n}" alt="">`; } }
  const k = [...String(nombre)].reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 7) % PAL.length;
  return `<span class="es ini ${clase}" style="--e:${PAL[k][0]};--t:${PAL[k][1]}"><i>${esc(iniciales(nombre))}</i></span>`;
}

// Cuánto dura cada escena: lo que dura su voz o, sin voz, lo que tarda en verse con calma.
const leer = (e) => ({ portada: 3.6, resultados: 1.6 + 1.05 * (e.partidos || []).length + 1.4, tabla: 4.8, goleo: 4.6, cierre: 4.2 }[e.id] || 4);
let t = 0; const partes = [], audios = [], anim = [], cortes = [];
G.escenas.forEach((e, i) => {
  const voz = vocesD && vocesD !== "-" ? join(vocesD, e.id + ".wav") : "", conVoz = voz && existsSync(voz);
  const d = +((conVoz ? Math.max(dura(voz) + 0.9, leer(e)) : leer(e))).toFixed(2), s = +t.toFixed(2), id = "e" + i;
  if (conVoz) { copyFileSync(voz, join(proy, "assets", "voz-" + e.id + ".wav")); audios.push(`<audio id="a-${id}" src="assets/voz-${e.id}.wav" data-start="${(s + 0.35).toFixed(2)}" data-duration="${(d - 0.35).toFixed(2)}" data-volume="1"></audio>`); }
  if (i > 0) cortes.push(s);
  let cuerpo = "";
  if (e.id === "portada") cuerpo = `<img class="escudo grande" src="${ESC}" alt=""><div class="kick">${esc(G.torneo)}</div><h1>Resumen<br>de la jornada</h1><div class="chip">${esc(G.jornada || "")}</div>`;
  if (e.id === "resultados") cuerpo = `<h2><span>Resultados</span></h2><div class="lista">` + e.partidos.map((p, j) => `<div class="fila p${j}"><div class="lado">${escudoDe(p.local)}<b>${esc(p.local)}</b></div><div class="marc"><i class="n" data-v="${p.gl}">${p.gl}</i><em>-</em><i class="n" data-v="${p.gv}">${p.gv}</i></div><div class="lado der"><b>${esc(p.visita)}</b>${escudoDe(p.visita)}</div></div>`).join("") + `</div>`;
  if (e.id === "tabla") cuerpo = `<h2><span>Tabla general</span></h2><div class="lista">` + e.filas.map((f, j) => `<div class="fila t${j}${j === 0 ? " lider" : ""}"><span class="lugar">${f.lugar}</span>${escudoDe(f.equipo, "chico")}<b>${esc(f.equipo)}</b><span class="pts">${f.pts}<small>pts</small></span></div>`).join("") + `</div>`;
  if (e.id === "goleo") cuerpo = `<h2><span>Líder de goleo</span></h2><div class="gol">${e.foto ? `<img class="foto" src="${esc(e.foto)}" alt="">` : escudoDe(e.equipo, "enorme")}<div class="cifra"><i class="n" data-v="${e.goles}">${e.goles}</i><small>goles</small></div></div><div class="nombre">${esc(e.jugador)}</div><div class="chip">${esc(e.equipo)}</div>`;
  if (e.id === "cierre") cuerpo = `<img class="escudo" src="${ESC}" alt=""><div class="kick">${esc(G.liga.lema)}</div>${G.liga.facebook ? `<div class="fb"><span class="f">f</span><div><small>Síguenos en Facebook</small><b>${esc(G.liga.facebook)}</b></div></div>` : `<h1>${esc(G.liga.nombre)}</h1>`}`;
  partes.push(`<section id="${id}" class="clip escena ${e.id}" data-start="${s}" data-duration="${d}"><div class="panel">${cuerpo}</div></section>`);

  // movimiento de cada escena
  anim.push(`tl.fromTo("#${id} .panel", { opacity: 0, y: 60 }, { opacity: 1, y: 0, duration: .55, ease: "power3.out", immediateRender: false }, ${s + .05});`);
  anim.push(`tl.to("#${id} .panel", { opacity: 0, y: -40, duration: .3, ease: "power2.in" }, ${(s + d - .32).toFixed(2)});`);
  if (e.id === "portada") {
    anim.push(`tl.fromTo("#${id} .escudo", { scale: .3, rotate: -12, opacity: 0 }, { scale: 1, rotate: 0, opacity: 1, duration: .9, ease: "back.out(1.6)", immediateRender: false }, ${s + .1});`);
    anim.push(`tl.fromTo("#${id} h1, #${id} .kick, #${id} .chip", { y: 50, opacity: 0 }, { y: 0, opacity: 1, duration: .5, stagger: .12, ease: "power3.out", immediateRender: false }, ${s + .5});`);
    audios.push(`<audio id="silbato" src="assets/silbato.wav" data-start="0.1" data-duration="1.4" data-volume="0.55"></audio>`);
  }
  if (e.id === "resultados") e.partidos.forEach((p, j) => {
    const a = s + .6 + j * 1.05;
    anim.push(`tl.fromTo("#${id} .p${j}", { x: ${j % 2 ? 700 : -700}, opacity: 0 }, { x: 0, opacity: 1, duration: .5, ease: "power4.out", immediateRender: false }, ${a.toFixed(2)});`);
    anim.push(`tl.fromTo("#${id} .p${j} .n", { textContent: 0 }, { textContent: (k, el) => +el.dataset.v, duration: .55, snap: { textContent: 1 }, ease: "power1.out", immediateRender: false }, ${(a + .25).toFixed(2)});`);
    anim.push(`tl.fromTo("#${id} .p${j} .marc", { scale: 1.35 }, { scale: 1, duration: .35, ease: "back.out(2)", immediateRender: false }, ${(a + .8).toFixed(2)});`);
    audios.push(`<audio id="g-${id}-${j}" src="assets/golpe.wav" data-start="${(a + .8).toFixed(2)}" data-duration="1" data-volume="0.35"></audio>`);
  });
  if (e.id === "tabla") e.filas.forEach((f, j) => anim.push(`tl.fromTo("#${id} .t${j}", { x: -500, opacity: 0 }, { x: 0, opacity: 1, duration: .45, ease: "power3.out", immediateRender: false }, ${(s + .5 + j * .22).toFixed(2)});`));
  if (e.id === "tabla") anim.push(`tl.fromTo("#${id} .lider", { boxShadow: "0 0 0 0 rgba(255,120,0,0)" }, { boxShadow: "0 0 0 6px ${NAR}", duration: .4, yoyo: true, repeat: 1, immediateRender: false }, ${(s + 2).toFixed(2)});`);
  if (e.id === "goleo") {
    anim.push(`tl.fromTo("#${id} .gol .es, #${id} .gol .foto", { scale: .5, opacity: 0 }, { scale: 1, opacity: 1, duration: .7, ease: "back.out(1.7)", immediateRender: false }, ${s + .3});`);
    anim.push(`tl.fromTo("#${id} .cifra .n", { textContent: 0 }, { textContent: ${e.goles}, duration: 1.3, snap: { textContent: 1 }, ease: "power2.out", immediateRender: false }, ${s + .5});`);
    anim.push(`tl.fromTo("#${id} .nombre, #${id} .chip", { y: 40, opacity: 0 }, { y: 0, opacity: 1, duration: .5, stagger: .12, ease: "power3.out", immediateRender: false }, ${s + 1.2});`);
    audios.push(`<audio id="exito" src="assets/exito.wav" data-start="${(s + 1.8).toFixed(2)}" data-duration="1.5" data-volume="0.45"></audio>`);
  }
  if (e.id === "cierre") {
    anim.push(`tl.fromTo("#${id} .escudo", { scale: .6, opacity: 0 }, { scale: 1, opacity: 1, duration: .7, ease: "back.out(1.6)", immediateRender: false }, ${s + .15});`);
    anim.push(`tl.fromTo("#${id} .fb", { y: 60, opacity: 0 }, { y: 0, opacity: 1, duration: .55, ease: "power3.out", immediateRender: false }, ${s + .7});`);
    anim.push(`tl.fromTo("#${id} .fb", { scale: 1 }, { scale: 1.06, duration: .45, yoyo: true, repeat: 3, ease: "sine.inOut", immediateRender: false }, ${s + 1.5});`);
    audios.push(`<audio id="estadio" src="assets/estadio.wav" data-start="${s}" data-duration="${Math.min(d, 2.8)}" data-volume="0.3" data-fade-out="0.8"></audio>`);
  }
  t += d;
});
const total = +t.toFixed(2);
// Cambio de escena: las tres franjas en diagonal del escudo cruzan la pantalla (azul, naranja, blanca), con un whoosh.
cortes.forEach((c, k) => {
  anim.push(`tl.set("#franjas", { opacity: 1, xPercent: -160 }, ${(c - .36).toFixed(2)});`);
  anim.push(`tl.fromTo("#franjas", { xPercent: -160 }, { xPercent: 160, duration: .7, ease: "power2.inOut", immediateRender: false }, ${(c - .35).toFixed(2)});`);
  anim.push(`tl.set("#franjas", { opacity: 0 }, ${(c + .36).toFixed(2)});`);
  audios.push(`<audio id="w${k}" src="assets/whoosh.wav" data-start="${(c - .35).toFixed(2)}" data-duration="0.9" data-volume="0.45"></audio>`);
});
const html = `<!doctype html><html lang="es"><head><meta charset="UTF-8"><meta name="viewport" content="width=1080, height=1920">
<script src="assets/gsap.min.js"></script><style>
@font-face{font-family:"Archivo";src:url(assets/archivo-italica.woff2) format("woff2");font-style:italic;font-weight:100 900;font-stretch:62% 125%}
@font-face{font-family:"Archivo";src:url(assets/archivo.woff2) format("woff2");font-style:normal;font-weight:100 900;font-stretch:62% 125%}
:root{--azul:${AZUL};--nar:${NAR};--nar2:${NAR2};--negro:#05081a}
*{margin:0;padding:0;box-sizing:border-box}html,body{width:1080px;height:1920px;overflow:hidden;background:var(--negro)}
#root{position:relative;width:1080px;height:1920px;font-family:"Archivo",sans-serif;color:#fff;overflow:hidden}
.fondo{position:absolute;inset:-4%;width:108%;height:108%;object-fit:cover;filter:brightness(.82) contrast(1.06) saturate(1.08)}
.vin{position:absolute;inset:0;background:radial-gradient(ellipse 90% 70% at 50% 45%,rgba(5,8,26,0) 40%,rgba(5,8,26,.7) 100%),linear-gradient(180deg,rgba(5,8,26,.55),rgba(5,8,26,0) 18%,rgba(5,8,26,0) 80%,rgba(5,8,26,.7))}
.escena{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:220px 96px 300px}
.panel{width:100%;display:flex;flex-direction:column;align-items:center;gap:26px;text-align:center;padding:56px 44px;border-radius:36px;background:rgba(5,8,26,.9);backdrop-filter:blur(14px);box-shadow:0 30px 90px rgba(0,0,0,.55),inset 0 0 0 2px rgba(255,255,255,.08)}
.portada .panel,.cierre .panel{background:radial-gradient(ellipse at 50% 40%,rgba(5,8,26,.8),rgba(5,8,26,.93))}
.resultados .panel,.tabla .panel{padding:48px 26px}
.escudo{width:300px;height:300px;object-fit:contain;filter:drop-shadow(0 16px 40px rgba(0,0,0,.6))}.escudo.grande{width:380px;height:380px}
h1{font:italic 900 118px/.95 "Archivo";font-stretch:118%;text-transform:uppercase;letter-spacing:-1px}
h2{font:italic 900 70px/1 "Archivo";font-stretch:118%;text-transform:uppercase;margin-bottom:8px}
h2 span{display:inline-block;background:var(--nar);color:${SOBRE_AC};padding:10px 30px 12px;transform:skewX(-12deg)}
.kick{font:italic 800 40px/1.1 "Archivo";font-stretch:110%;color:var(--nar2);text-transform:uppercase;letter-spacing:2px}
.chip{font:italic 800 44px/1 "Archivo";background:var(--azul);padding:16px 32px;border-radius:14px;text-transform:uppercase}
.lista{width:100%;display:flex;flex-direction:column;gap:20px}
.fila{display:flex;align-items:center;gap:12px;width:100%;background:linear-gradient(90deg,rgba(255,255,255,.1),rgba(255,255,255,.04));border-radius:22px;padding:20px 18px;border-left:10px solid var(--nar)}
.lado{flex:1;display:flex;align-items:center;gap:12px;min-width:0;text-align:left}.lado.der{justify-content:flex-end;text-align:right}
.lado b,.fila>b{font:italic 800 31px/1.1 "Archivo";font-stretch:96%;overflow-wrap:normal;word-break:normal;hyphens:none}
.marc{display:flex;align-items:center;gap:10px;background:var(--azul);border-radius:16px;padding:12px 20px;font:italic 900 58px/1 "Archivo";min-width:156px;flex:none;justify-content:center}
.marc em{font-style:normal;opacity:.7}.n{font-style:italic}
.es{flex:none;width:76px;height:76px;border-radius:50%;object-fit:contain}
.es.ini{display:grid;place-items:center;background:var(--e);color:var(--t);box-shadow:inset 0 0 0 4px rgba(255,255,255,.25),0 6px 18px rgba(0,0,0,.4)}
.es.ini i{font:italic 900 30px/1 "Archivo";font-stretch:118%}.es.chico{width:72px;height:72px}.es.chico i{font-size:28px}
.es.enorme{width:300px;height:300px}.es.enorme i{font-size:120px}
.fila>b{flex:1;text-align:left}.lugar{font:italic 900 58px/1 "Archivo";color:var(--nar);width:62px}
.pts{font:italic 900 60px/1 "Archivo";background:var(--azul);border-radius:14px;padding:10px 18px;display:flex;align-items:baseline;gap:6px}.pts small{font-size:24px;opacity:.8}
.lider{background:linear-gradient(90deg,rgba(255,120,0,.32),rgba(255,120,0,.08))}
.gol{display:flex;align-items:center;justify-content:center;gap:34px}.foto{width:300px;height:300px;border-radius:50%;object-fit:cover;box-shadow:0 0 0 8px var(--nar)}
.cifra{display:flex;flex-direction:column;align-items:center}.cifra .n{font:italic 900 250px/.9 "Archivo";font-stretch:118%;color:var(--nar)}.cifra small{font:italic 800 46px/1 "Archivo";text-transform:uppercase;letter-spacing:8px}
.nombre{font:italic 900 86px/1 "Archivo";font-stretch:115%;text-transform:uppercase}
.fb{display:flex;align-items:center;gap:26px;background:#1877f2;border-radius:26px;padding:26px 38px;text-align:left;box-shadow:0 18px 50px rgba(24,119,242,.45)}
.fb .f{display:grid;place-items:center;width:96px;height:96px;border-radius:50%;background:#fff;color:#1877f2;font:900 76px/1 "Archivo";font-style:normal}
.fb small{display:block;font:italic 700 34px/1.1 "Archivo";opacity:.9}.fb b{display:block;font:italic 900 52px/1.05 "Archivo";font-stretch:110%}
#franjas{position:absolute;top:-20%;left:0;width:100%;height:140%;display:flex;gap:0;z-index:50;pointer-events:none;opacity:0}
#franjas i{flex:1}#franjas i:nth-child(1){background:var(--azul)}#franjas i:nth-child(2){background:var(--nar)}#franjas i:nth-child(3){background:#fff}
.marca{position:absolute;left:0;right:0;top:110px;display:flex;align-items:center;justify-content:center;gap:16px;font:italic 800 30px/1 "Archivo";letter-spacing:4px;text-transform:uppercase;opacity:.9}
.marca img{width:56px;height:56px;object-fit:contain}
</style></head><body>
<div id="root" data-composition-id="main" data-start="0" data-duration="${total}" data-width="1080" data-height="1920">
<img class="clip fondo" id="fondo" src="${FON}" alt="" data-start="0" data-duration="${total}">
<div class="clip vin" id="vin" data-start="0" data-duration="${total}"></div>
${partes.join("\n")}
<div class="clip marca" id="marca" data-start="0" data-duration="${total}"><img src="${ESC}" alt="">${esc(G.liga.nombre)}</div>
<div class="clip" id="franjas" data-start="0" data-duration="${total}"><i></i><i></i><i></i></div>
${audios.join("\n")}
</div>
<script>window.__timelines = window.__timelines || {};const tl = gsap.timeline({ paused: true });
gsap.set("#franjas", { xPercent: -160, skewX: -20, opacity: 0 });
tl.fromTo("#fondo", { scale: 1.1, yPercent: -2 }, { scale: 1, yPercent: 2, duration: ${total}, ease: "none" }, 0);
${anim.join("\n")}
window.__timelines["main"] = tl; tl.seek(0);</script></body></html>`;
writeFileSync(join(proy, "index.html"), html);
writeFileSync(join(proy, "meta.json"), JSON.stringify({ id: "jornada", name: "Resumen de la jornada" }));
writeFileSync(join(proy, "package.json"), JSON.stringify({ name: "jornada", private: true, type: "module" }));
writeFileSync(join(proy, "hyperframes.json"), JSON.stringify({ paths: { assets: "assets" } }));
console.log("duración", total, "s,", G.escenas.length, "escenas");
