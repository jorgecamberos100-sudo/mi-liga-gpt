// Mi Liga — escudos dibujados con código. Cada equipo sale distinto por forma,
// partición y emblema, con filo doble y un brillo suave de esmalte.
let seq = 0;
const FORMAS = {
  clasico: "M50 4C63 11 78 14 93 14v44c0 30-20 47-43 58C27 105 7 88 7 58V14c15 0 30-3 43-10z",
  recto: "M8 8h84v54c0 27-18 43-42 54C26 105 8 89 8 62z",
  corte: "M20 6h60l13 16v40c0 26-19 43-43 54C26 105 7 88 7 62V22z",
  redondo: "M50 9a50 50 0 1 1 0 100 50 50 0 0 1 0-100z",
  punta: "M50 3l18 9 24-2v50c0 28-19 45-42 56C27 105 8 88 8 60V10l24 2z",
  rombo: "M50 3l40 24v46L50 117 10 73V27z",
};
const EMBLEMAS = {
  mezquite: '<path d="M50 92V58M50 74L34 60M50 68l17-14M50 62L40 48M50 60l9-14" stroke="C" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M26 56c-6-9 0-18 9-18 1-10 14-14 20-7 9-5 20 2 18 12 8 3 8 14-1 16-5 4-11 3-14 0-6 5-14 4-17-1-5 3-11 2-15-2z" fill="C"/>',
  faro: '<path d="M42 92l4-44h8l4 44zM43 38h14v8H43zM50 26l9 10H41z" fill="C"/><path d="M61 40l24-9v18zM39 40l-24-9v18z" fill="C" opacity=".55"/>',
  cumbres: '<path d="M14 80l22-38 12 18 8-12 30 32z" fill="C"/><path d="M36 42l-8 14 6-3 5 5 4-6z" fill="K" opacity=".35"/><path d="M50 24l2.6 5.6 6 .7-4.5 4 1.300 6-5.400-3-5.400 3 1.300-6-4.500-4 6-.7z" fill="C"/>',
  halcones: '<path d="M50 84C44 68 30 58 12 54c10-3 19-2 26 1-8-8-18-13-28-15 18-3 32 3 40 15 8-12 22-18 40-15-10 2-20 7-28 15 7-3 16-4 26-1-18 4-32 14-38 30z" fill="C"/><circle cx="50" cy="44" r="6" fill="C"/>',
  furia: '<path d="M52 24c4 14 22 22 22 42 0 15-11 26-24 26S26 81 26 67c0-10 6-17 11-22 0 7 3 11 7 12-2-12 1-24 8-33z" fill="C"/><path d="M50 60c2 7 10 10 10 18 0 6-4 10-10 10s-10-4-10-10c0-5 3-8 5-10 1 3 2 4 4 4-1-4-1-8 1-12z" fill="K" opacity=".55"/>',
  barrio: '<path d="M22 86V52l12-9v43zM38 86V34h13v52zM55 86V46h10v40zM69 86V56l9-7v37z" fill="C"/><path d="M42 42h5v5h-5zM42 53h5v5h-5zM42 64h5v5h-5zM58 53h4v5h-4zM26 58h4v5h-4z" fill="K" opacity=".6"/>',
  leones: '<path d="M50 26l9 6 11-1 1 11 8 8-6 9 2 11-11 3-6 9-8-4-8 4-6-9-11-3 2-11-6-9 8-8 1-11 11 1z" fill="C"/><path d="M38 46l8 4-3 4zM62 46l-8 4 3 4zM50 54l5 10-5 5-5-5zM42 72h16l-8 6z" fill="K"/>',
  puerto: '<path d="M50 34a6 6 0 1 0-.1-12.100A6 6 0 0 0 50 34zm-3 1h6v9h12v6H53v34c10-2 17-9 18-18l-6 3 9-14 7 15-5-2c-2 15-13 25-26 25S26 83 24 68l-5 2 7-15 9 14-6-3c1 9 8 16 18 18V50H35v-6h12z" fill="C"/>',
  balon: '<circle cx="50" cy="58" r="25" fill="none" stroke="C" stroke-width="5"/><path d="M50 46l11 8-4 13H43l-4-13zM50 33v13M74 50l-13 4M65 78l-8-11M35 78l8-11M26 50l13 4" fill="C" stroke="C" stroke-width="4" stroke-linejoin="round"/>',
};
const FICHA = {
  mezquite: ["clasico", "liso"], faro: ["punta", "mitad"], cumbres: ["corte", "liso"], halcones: ["recto", "pico"],
  furia: ["clasico", "banda"], barrio: ["recto", "liso"], leones: ["redondo", "liso"], puerto: ["rombo", "liso"],
};
const lum = (h) => { const n = parseInt(String(h).replace("#", ""), 16) || 0; return (0.2126 * (n >> 16 & 255) + 0.7152 * (n >> 8 & 255) + 0.0722 * (n & 255)) / 255; };
export const tono = (hex, f) => { // f<0 oscurece, f>0 aclara
  const n = parseInt(String(hex).replace("#", ""), 16) || 0, c = [n >> 16 & 255, n >> 8 & 255, n & 255].map((v) => Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f));
  return "#" + c.map((v) => v.toString(16).padStart(2, "0")).join("");
};
const FONDO = {
  liso: () => "",
  mitad: (c) => `<path d="M50 0h60v130H50z" fill="${c}"/>`,
  pico: (c) => `<path d="M0 0h100v24L50 52 0 24z" fill="${c}"/>`,
  banda: (c) => `<path d="M-6 96L82-8h26L6 120z" fill="${c}"/>`,
  palos: (c) => `<path d="M22 0h14v130H22zM64 0h14v130H64z" fill="${c}"/>`,
};
function base(forma, c1, c2, fondo, dentro) {
  const id = "e" + (seq++).toString(36), d = FORMAS[forma];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 120" width="100" height="120" aria-hidden="true"><defs><clipPath id="${id}c"><path d="${d}"/></clipPath><linearGradient id="${id}g" x1="0" y1="0" x2=".9" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".34"/><stop offset=".42" stop-color="#fff" stop-opacity=".04"/><stop offset="1" stop-color="#000" stop-opacity=".30"/></linearGradient></defs><path d="${d}" fill="${c2}"/><g clip-path="url(#${id}c)"><g transform="translate(50 60) scale(.885 .895) translate(-50 -60)"><path d="${d}" fill="${c1}"/><g clip-path="url(#${id}c)">${fondo}</g>${dentro}</g></g><path d="${d}" fill="url(#${id}g)"/></svg>`;
}
export function escudoEquipo(t) {
  let h = 0; for (const ch of String(t.id || t.name)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const c1 = t.color || "#14532d"; let c2 = t.color2 || "#e8e4d8"; if (Math.abs(lum(c1) - lum(c2)) < 0.22) c2 = lum(c1) > 0.42 ? "#17191a" : "#f1ede2";
  const f = FICHA[t.id] || [Object.keys(FORMAS)[h % 6], ["liso", "pico", "palos", "banda"][(h >> 4) % 4]];
  const sub = tono(c1, lum(c1) > 0.3 ? -0.22 : 0.16);
  let d = EMBLEMAS[t.id];
  if (!d) { const s = String(t.short || t.name || "?").slice(0, 3).toUpperCase(); d = `<text x="50" y="${s.length > 2 ? 70 : 74}" text-anchor="middle" font-family="Archivo,Arial,sans-serif" font-weight="900" font-size="${s.length > 2 ? 32 : 42}" fill="C">${s.replace(/[<&>]/g, "")}</text>`; }
  return base(f[0], c1, c2, FONDO[f[1]](sub), d.replaceAll('"C"', `"${c2}"`).replaceAll('"K"', `"${tono(c1, -0.35)}"`));
}
/* Escudo de liga sin logo propio: cancha vista desde arriba, balón e iniciales. */
export function escudoLiga(L) {
  const c1 = L.colors.primary, c2 = L.colors.accent, w = "#f6f4ec", s = String(L.logoText || L.name || "ML").slice(0, 3).toUpperCase().replace(/[<&>]/g, "");
  const dentro = `<g stroke="${w}" stroke-width="1.6" fill="none" opacity=".30"><path d="M0 58h100"/><circle cx="50" cy="58" r="30"/></g>
  <path d="M0 0h100v31H0z" fill="${tono(c1, -0.42)}"/><path d="M0 31h100" stroke="${c2}" stroke-width="2.400"/>
  <text x="50" y="26" text-anchor="middle" font-family="Archivo,Arial,sans-serif" font-weight="900" font-size="19" letter-spacing="3" fill="${w}">${s}</text>
  <circle cx="50" cy="66" r="23" fill="${w}"/><g fill="${tono(c1, -0.5)}"><path d="M50 55.500l10 7.200-3.800 11.700H43.800L40 62.700z"/><path d="M43.500 44l6.500 4.600 6.500-4.600A23 23 0 0 0 43.500 44zM71.900 59l-6.200 4.700 2.400 7.600h4.200A23 23 0 0 0 71.900 59zM28.100 59l6.200 4.700-2.400 7.600h-4.200A23 23 0 0 1 28.100 59zM63.500 84.700l-2.400-7.400h-0.500l-4.700 7.900.7 2.900a23 23 0 0 0 6.900-3.400zM36.500 84.700l2.400-7.400h.5l4.700 7.900-.7 2.900a23 23 0 0 1-6.900-3.400z"/></g>
  <g stroke="${tono(c1, -0.5)}" stroke-width="1.500"><path d="M50 48.600v7M65.700 63.700l-5.700-1M34.300 63.700l5.700-1M61 77.300l-4.800-3M39 77.300l4.800-3"/></g>`;
  return base("clasico", c1, c2, "", dentro);
}

/* ---------- lienzos para la escena 3D ---------- */
function cargar(src) { return new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; }); }
export async function lienzosDeLiga(L) {
  let img;
  if (L.logoData) img = await cargar(L.logoData);
  else img = await cargar("data:image/svg+xml;charset=utf-8," + encodeURIComponent(escudoLiga(L).replace('width="100" height="120"', 'width="850" height="1020"')));
  try { await Promise.race([document.fonts.load('900 90px "Archivo"', L.name), new Promise((r) => setTimeout(r, 900))]); } catch (e) { /* usa la letra del sistema */ }
  const pon = (x, cx, cy, mw, mh) => { const k = Math.min(mw / img.width, mh / img.height), w = img.width * k, h = img.height * k; x.drawImage(img, cx - w / 2, cy - h / 2, w, h); };
  const crest = document.createElement("canvas"); crest.width = crest.height = 1024; pon(crest.getContext("2d"), 512, 512, 960, 960);
  const lock = document.createElement("canvas"); lock.width = lock.height = 1024; {
    const x = lock.getContext("2d"); x.shadowColor = "rgba(8,28,60,.38)"; x.shadowBlur = 34; x.shadowOffsetY = 8; pon(x, 512, 345, 600, 600);
    x.textAlign = "center"; x.textBaseline = "alphabetic"; x.fillStyle = "#fff"; x.shadowBlur = 26; x.shadowOffsetY = 5;
    const palabras = L.name.split(" "); const fuente = (s) => { x.font = `900 ${s}px "Archivo", Arial, sans-serif`; };
    let lineas = [L.name], s = 132; fuente(s);
    if (x.measureText(L.name).width > 940) { const corte = (n) => [palabras.slice(0, n).join(" "), palabras.slice(n).join(" ")]; let mejor = 1, dif = 1e9; for (let n = 1; n < palabras.length; n++) { const [a, b] = corte(n), d = Math.abs(x.measureText(a).width - x.measureText(b).width); if (d < dif) { dif = d; mejor = n; } } if (palabras.length > 1) lineas = corte(mejor); }
    while (s > 40 && Math.max(...lineas.map((l) => x.measureText(l).width)) > 960) { s -= 4; fuente(s); }
    lineas.forEach((l, i) => x.fillText(l, 512, 800 + i * s * 0.98));
  }
  const board = document.createElement("canvas"); board.width = 1024; board.height = 150; {
    const x = board.getContext("2d"); x.fillStyle = "#fff"; x.textBaseline = "middle"; let s = 84; const f = () => { x.font = `900 ${s}px "Archivo", Arial, sans-serif`; }; f();
    while (s > 30 && x.measureText(L.name).width > 800) { s -= 4; f(); } const tw = x.measureText(L.name).width, x0 = (1024 - tw - 130) / 2; pon(x, x0 + 48, 75, 110, 116); x.fillText(L.name, x0 + 130, 80);
  }
  return { crest, lockup: lock, board };
}
