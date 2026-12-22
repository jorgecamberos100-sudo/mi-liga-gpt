// Mi Liga — escudo con relieve: metal, esmalte y balón con luz y sombras calculadas.
// Sirve para el escudo que arma la app y para el logo que suba cada liga.
const lim = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), suave = (a, b, x) => { const t = lim((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const rgb = (h) => { const n = parseInt(String(h).replace("#", ""), 16) || 0; return [n >> 16 & 255, n >> 8 & 255, n & 255].map((v) => Math.pow(v / 255, 2.2)); };
const mezcla = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/* Distancia al borde hacia dentro de cada figura (en puntos). */
function distancia(m, W, H, tope) {
  const d = new Float32Array(W * H), D = 1.4142;
  for (let i = 0; i < d.length; i++) d[i] = m[i] >= 0.98 ? 1e6 : m[i];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (d[i] < 1) continue; if (!x || !y || x === W - 1 || y === H - 1) { d[i] = 1; continue; } d[i] = Math.min(d[i], d[i - 1] + 1, d[i - W] + 1, d[i - W - 1] + D, d[i - W + 1] + D); }
  for (let y = H - 2; y > 0; y--) for (let x = W - 2; x > 0; x--) { const i = y * W + x; if (d[i] < 1) continue; d[i] = Math.min(d[i], d[i + 1] + 1, d[i + W] + 1, d[i + W + 1] + D, d[i + W - 1] + D, tope + 2); }
  return d;
}
function difuminar(a, W, H, r, veces = 2) {
  let s = a; const n = 2 * r + 1;
  for (let v = 0; v < veces; v++) {
    const t = new Float32Array(W * H), u = new Float32Array(W * H);
    for (let y = 0; y < H; y++) { let c = 0; const f = y * W; for (let x = -r; x <= r; x++) c += s[f + lim(x, 0, W - 1)]; for (let x = 0; x < W; x++) { t[f + x] = c / n; c += s[f + Math.min(W - 1, x + r + 1)] - s[f + Math.max(0, x - r)]; } }
    for (let x = 0; x < W; x++) { let c = 0; for (let y = -r; y <= r; y++) c += t[lim(y, 0, H - 1) * W + x]; for (let y = 0; y < H; y++) { u[y * W + x] = c / n; c += t[Math.min(H - 1, y + r + 1) * W + x] - t[Math.max(0, y - r) * W + x]; } }
    s = u;
  }
  return s;
}
/* Lo que refleja el metal: cielo claro, franja de árboles y pasto, más el sol. */
function reflejo(x, y, z) {
  const e = y, a = suave(-.05, .16, e), b = suave(.25, .95, e);
  let c = mezcla([.10, .085, .05], [.66, .74, .84], a); c = mezcla(c, [1.15, 1.2, 1.28], b * .75);
  const osc = Math.exp(-(e + .02) * (e + .02) / .012) * .72; c = [c[0] * (1 - osc), c[1] * (1 - osc), c[2] * (1 - osc)];
  const s = Math.max(0, x * .56 + y * .62 + z * .55), l = Math.pow(s, 26) * 3.4 + Math.pow(s, 5) * .35;
  return [c[0] + l, c[1] + l * .94, c[2] + l * .82];
}
let caras = null;
function pentagono(x, y, z) { // balón clásico de 32 gajos
  if (!caras) { const g = (1 + Math.sqrt(5)) / 2, v = []; const n = (a) => { const l = Math.hypot(...a); return a.map((k) => k / l); };
    for (const a of [-1, 1]) for (const b of [-1, 1]) v.push(n([0, a, b * g]), n([a, b * g, 0]), n([b * g, 0, a]));
    for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1]) v.push(n([a, b, c]));
    for (const a of [-1, 1]) for (const b of [-1, 1]) v.push(n([0, a * g, b / g]), n([a / g, 0, b * g]), n([a * g, b / g, 0]));
    const zc = v[0], xc = n([zc[1], -zc[0], 0.001]), yc = [zc[1] * xc[2] - zc[2] * xc[1], zc[2] * xc[0] - zc[0] * xc[2], zc[0] * xc[1] - zc[1] * xc[0]];
    const punto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    // un pentágono al frente con una punta hacia arriba
    const giro = Math.PI / 2, cs = Math.cos(giro), sn = Math.sin(giro);
    caras = v.map((f, i) => { const px = punto(f, xc), py = punto(f, yc), pz = punto(f, zc); return [px * cs - py * sn, px * sn + py * cs, pz, i < 12 ? .9392 : .9149]; }); }
  let a = -1, b = -1, k = 0; for (let i = 0; i < 32; i++) { const f = caras[i], s = (x * f[0] + y * f[1] + z * f[2]) / f[3]; if (s > a) { b = a; a = s; k = i; } else if (s > b) b = s; }
  return [k < 12, a - b];
}
/* El mismo balón, plano, para el escudo pintado. Radio r centrado en x, y. */
export function balonPlano(X, Y, r) {
  pentagono(0, 0, 1); const P = caras.slice(0, 12).map((c) => c.slice(0, 3)), pt = (a) => `${(X + a[0] * r).toFixed(2)} ${(Y - a[1] * r).toFixed(2)}`; let gajos = "", costuras = "";
  P.forEach((c, i) => {
    const v = P.map((n, j) => [j, n, c[0] * n[0] + c[1] * n[1] + c[2] * n[2]]).filter((q) => q[2] > .3 && q[2] < .6).map(([j, n]) => { const a = c.map((k, q) => k * 2 / 3 + n[q] / 3), l = Math.hypot(...a), b = n.map((k, q) => k * 2 / 3 + c[q] / 3), m = Math.hypot(...b); return { j, a: a.map((k) => k / l), b: b.map((k) => k / m) }; });
    v.forEach((q) => { if (q.j > i && q.a[2] > -.05 && q.b[2] > -.05) costuras += `M${pt(q.a)}L${pt(q.b)}`; });
    if (c[2] < -.25) return; const t = v[0].a.map((k, q) => k - c[q]), u = [c[1] * t[2] - c[2] * t[1], c[2] * t[0] - c[0] * t[2], c[0] * t[1] - c[1] * t[0]];
    const orden = v.map((q) => { const d = q.a.map((k, w) => k - c[w]); return [Math.atan2(d[0] * u[0] + d[1] * u[1] + d[2] * u[2], d[0] * t[0] + d[1] * t[1] + d[2] * t[2]), q.a]; }).sort((x, y) => x[0] - y[0]);
    if (orden.every((q) => q[1][2] < 0)) return; gajos += `M${orden.map((q) => { const l = Math.hypot(q[1][0], q[1][1]); return pt(q[1][2] < 0 ? q[1].map((k) => k / l) : q[1]); }).join("L")}z`;
  });
  return { gajos, costuras };
}
const altBalon = (x, y, z) => { const [n, e] = pentagono(x, y, z); return [-.030 * Math.exp(-e * e / .00022) + .016 * (1 - Math.exp(-e * 14)), n, e]; };

/* capas: [{ m: máscara 0..1, h: altura base, alto, bisel, tipo: "metal"|"esmalte"|"tinta", c: color o arreglo RGB por punto }]
   balon: { x, y, r } opcional. Devuelve RGBA. */
export function sombrear({ W, H, capas, balon, silueta }) {
  const N = W * H, alt = new Float32Array(N), tipo = new Uint8Array(N), col = new Float32Array(N * 3);
  capas.forEach((k) => {
    const d = distancia(k.m, W, H, k.bisel), c = k.c.length === 3 ? k.c : null;
    for (let i = 0; i < N; i++) { const a = k.m[i]; if (a <= .004) continue; const t = lim(d[i] / k.bisel), p = k.redondo ? Math.sqrt(1 - (1 - t) * (1 - t)) : t; const h = k.h + k.alto * p; alt[i] = alt[i] * (1 - a) + h * a; if (a > .5) tipo[i] = k.tipo === "metal" ? 1 : 2; for (let q = 0; q < 3; q++) col[i * 3 + q] = col[i * 3 + q] * (1 - a) + (c ? c[q] : k.c[i * 3 + q]) * a; }
  });
  if (k9(balon)) { const { x: bx, y: by, r } = balon; for (let y = Math.max(0, by - r | 0); y < Math.min(H, by + r + 1); y++) for (let x = Math.max(0, bx - r | 0); x < Math.min(W, bx + r + 1); x++) { const u = (x + .5 - bx) / r, v = (y + .5 - by) / r, q = u * u + v * v; if (q < 1) { alt[y * W + x] = 14 + Math.sqrt(1 - q) * r * .55; tipo[y * W + x] = 3; } } }
  const S = W / 800, fino = difuminar(alt, W, H, Math.max(1, Math.round(1.6 * S)), 2), hondo = difuminar(alt, W, H, Math.round(9 * S), 2), out = new Uint8ClampedArray(N * 4);
  const L = [.52, .60, .61];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, a = silueta[i]; if (a <= .003) continue;
    const xm = Math.max(0, x - 1), xM = Math.min(W - 1, x + 1), ym = Math.max(0, y - 1) * W, yM = Math.min(H - 1, y + 1) * W;
    let gx = (fino[y * W + xM] - fino[y * W + xm]) * .5, gy = (fino[yM + x] - fino[ym + x]) * .5;
    // abombado suave de toda la pieza
    const ux = x / W * 2 - 1, uy = y / H * 2 - 1; let nx = -gx + ux * .20, ny = gy - uy * .22, nz = 1;
    let c = [col[i * 3], col[i * 3 + 1], col[i * 3 + 2]], t = tipo[i], brillo = 1, seam = 1;
    if (t === 3) { const u = (x + .5 - balon.x) / balon.r, v = -(y + .5 - balon.y) / balon.r, w = Math.sqrt(Math.max(0, 1 - u * u - v * v)), e = .006; const [h0, negro] = altBalon(u, v, w); const g = [altBalon(u + e, v, w)[0] - h0, altBalon(u, v + e, w)[0] - h0, altBalon(u, v, w + e)[0] - h0].map((q) => q / e * .32); const pr = g[0] * u + g[1] * v + g[2] * w; nx = u - (g[0] - pr * u); ny = v - (g[1] - pr * v); nz = w - (g[2] - pr * w); c = negro ? [.012, .013, .016] : [.80, .79, .76]; seam = .30 + .70 * suave(-.020, -.002, h0); }
    let l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    // sombra que echan las piezas altas y oscuridad de los rincones
    let som = 0; for (let s = 1; s <= 9; s++) { const q = s * 2.6 * S, sx = Math.round(x + L[0] * q * 1.15), sy = Math.round(y - L[1] * q * 1.15); if (sx < 0 || sy < 0 || sx >= W || sy >= H) break; const dif = alt[sy * W + sx] - alt[i] - q * 1.02; if (dif > 0) som = Math.max(som, lim(dif / (5 * S))); }
    const ao = lim(1 - Math.max(0, hondo[i] - alt[i]) / (26 * S), .42), luz = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]) * (1 - som * .78);
    const rx = 2 * nz * nx, ry = 2 * nz * ny, rz = 2 * nz * nz - 1;
    let r, g, b;
    if (t === 1) { const gr = (Math.sin(x * 12.9898 + y * 78.233) * 43758.5453 % 1) * .014, e = reflejo(rx + gr, ry + .10 + gr, rz); const k = (1 - som * .5) * ao; r = c[0] * (e[0] * .92 + luz * .30) * k; g = c[1] * (e[1] * .92 + luz * .30) * k; b = c[2] * (e[2] * .92 + luz * .30) * k; }
    else { const e = reflejo(rx, ry + .02, rz), F = (t === 3 ? .035 : .016) + .5 * Math.pow(1 - nz, 5), dif = (luz * 1.05 + (.34 + .20 * ny)) * ao * seam, gl = t === 3 ? .8 : 1; r = c[0] * dif + e[0] * F * gl; g = c[1] * dif + e[1] * F * gl; b = c[2] * dif + e[2] * F * gl; }
    const j = i * 4, tm = (v) => Math.pow(lim(v * (1 + v / 7) / (1 + v * .42)), 1 / 2.2) * 255; out[j] = tm(r); out[j + 1] = tm(g); out[j + 2] = tm(b); out[j + 3] = a * 255;
  }
  return out;
}
const k9 = (b) => !!b;

/* ---------- escudo que arma la app cuando la liga no tiene logo ---------- */
export const FORMA = "M50 3C62 10.500 77 14 94 14v45c0 30-20 47-44 58C26 106 6 89 6 59V14c17 0 32-3.500 44-11z";
const svg = (d) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 120" width="800" height="960">${d}</svg>`;
const esc = (k) => `translate(50 60) scale(${k}) translate(-50 -60)`;
export function hojas() { // laurel: un tallo por lado y hojas pareadas que suben
  const R = 29.5, cx = 50, cy = 64, g = 180 / Math.PI; let s = "";
  for (const m of [-1, 1]) {
    const p = []; for (let k = 0; k <= 20; k++) { const a = (84 - k * 6.6) / g; p.push([cx + m * Math.cos(a) * (R + .45), cy + Math.sin(a) * (R + .45)]); } for (let k = 20; k >= 0; k--) { const a = (84 - k * 6.6) / g; p.push([cx + m * Math.cos(a) * (R - .45), cy + Math.sin(a) * (R - .45)]); }
    s += `<path d="M${p.map((q) => q[0].toFixed(2) + " " + q[1].toFixed(2)).join("L")}" fill="#fff"/>`;
    for (let i = 0; i < 8; i++) { const a = 74 - i * 16.5, f = 1.02 - i * .05; for (const l of i === 7 ? [0] : [-34, 30]) { const x = cx + m * Math.cos(a / g) * R, y = cy + Math.sin(a / g) * R; s += `<path transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${(m * (a + l)).toFixed(1)}) scale(${f.toFixed(2)})" d="M0 0C-2.600-2-2.700-6.200 0-9.800 2.700-6.200 2.600-2 0 0z" fill="#fff"/>`; } }
  }
  return s;
}
export function piezas() { // figuras en blanco: cada una se vuelve una pieza con volumen
  return {
    silueta: svg(`<path d="${FORMA}" fill="#fff"/>`),
    interior: svg(`<path d="${FORMA}" fill="#fff" transform="${esc(".895 .9")}"/>`),
    filete: svg(`<path d="${FORMA}" fill="#fff" transform="${esc(".855 .863")}"/>`),
    campo: svg(`<path d="${FORMA}" fill="#fff" transform="${esc(".828 .838")}"/>`),
    hojas: svg(hojas()),
  };
}
/* mapas: máscaras ya dibujadas (Float32Array). letras: máscara de las iniciales. */
export function escudoEnRelieve(mapas, letras, colores, W, H) {
  const c1 = rgb(colores.primary), c2 = rgb(colores.accent), S = W / 800, N = W * H; const oro = mezcla(c2, [1, .70, .27], .55).map((v) => Math.min(1, v * 1.12 + .015));
  const campo = new Float32Array(N * 3), banda = new Float32Array(N), linea = new Float32Array(N), bx = .5 * W, by = .535 * H, osc = c1.map((v) => v * .30), cla = c1.map((v) => Math.min(1, v * 1.75 + .006));
  const y1 = .262 * H, y2 = .276 * H;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, dx = x - bx, dy = y - by, r = Math.hypot(dx, dy) / (W * .5), an = Math.atan2(dy, dx); const rayo = suave(-.25, .25, Math.sin(an * 24)); const k = lim(1 - r * .78) * (.72 + .28 * rayo); const c = mezcla(osc, cla, k); campo.set(c, i * 3); const m = mapas.campo[i]; const s = y < y1 ? m : 0; banda[i] = s; linea[i] = m * suave(y1 - 1, y1 + 1, y) * (1 - suave(y2 - 1, y2 + 1, y)); }
  const resta = (a, b) => { const r = new Float32Array(N); for (let i = 0; i < N; i++) r[i] = Math.max(0, a[i] - b[i]); return r; };
  const dentro = (a) => { const r = new Float32Array(N); for (let i = 0; i < N; i++) r[i] = a[i] * mapas.campo[i]; return r; };
  return sombrear({ W, H, silueta: mapas.silueta, balon: { x: bx, y: by, r: .170 * W }, capas: [
    { m: mapas.silueta, h: 0, alto: 6 * S, bisel: 6 * S, tipo: "metal", c: oro },
    { m: resta(mapas.silueta, mapas.interior), h: 0, alto: 15 * S, bisel: 20 * S, redondo: true, tipo: "metal", c: oro },
    { m: mapas.interior, h: 5 * S, alto: 1, bisel: 3 * S, tipo: "esmalte", c: osc },
    { m: resta(mapas.filete, mapas.campo), h: 5 * S, alto: 7 * S, bisel: 6 * S, redondo: true, tipo: "metal", c: oro },
    { m: mapas.campo, h: 4 * S, alto: 2 * S, bisel: 4 * S, tipo: "esmalte", c: campo },
    { m: banda, h: 5 * S, alto: 1 * S, bisel: 3 * S, tipo: "esmalte", c: osc.map((v) => v * .75) },
    { m: linea, h: 5 * S, alto: 7 * S, bisel: 6 * S, redondo: true, tipo: "metal", c: oro },
    { m: dentro(mapas.hojas), h: 5 * S, alto: 10 * S, bisel: 11 * S, tipo: "metal", c: oro },
    { m: letras, h: 6 * S, alto: 12 * S, bisel: 11 * S, tipo: "metal", c: oro },
  ] });
}
/* Escudo de equipo: canto y emblema de metal sobre esmalte. campo: color por punto. */
export function equipoEnRelieve({ silueta, interior, emblema, campo, metal }, W, H) {
  const S = W / 800, N = W * H, aro = new Float32Array(N), em = new Float32Array(N); for (let i = 0; i < N; i++) { aro[i] = Math.max(0, silueta[i] - interior[i]); em[i] = emblema[i] * interior[i]; }
  const c = rgb(metal).map((v) => Math.min(1, v * 1.05 + .012));
  return sombrear({ W, H, silueta, capas: [
    { m: silueta, h: 0, alto: 6 * S, bisel: 6 * S, tipo: "metal", c }, { m: aro, h: 0, alto: 17 * S, bisel: 22 * S, redondo: true, tipo: "metal", c },
    { m: interior, h: 3 * S, alto: 2 * S, bisel: 5 * S, tipo: "esmalte", c: campo }, { m: em, h: 5 * S, alto: 13 * S, bisel: 15 * S, redondo: true, tipo: "metal", c },
  ] });
}
/* Logo subido por la liga: se respeta su dibujo y solo gana canto, brillo y sombra. */
export function logoEnRelieve(rgba, W, H) {
  const N = W * H, a = new Float32Array(N), c = new Float32Array(N * 3); for (let i = 0; i < N; i++) { a[i] = rgba[i * 4 + 3] / 255; for (let q = 0; q < 3; q++) c[i * 3 + q] = Math.pow(rgba[i * 4 + q] / 255, 2.2) * .92; }
  return sombrear({ W, H, silueta: a, capas: [{ m: a, h: 0, alto: 9 * W / 800, bisel: 12 * W / 800, redondo: true, tipo: "esmalte", c }] });
}
/* Nombre de la liga en letras blancas con canto. */
export function letrasEnRelieve(m, W, H) {
  const S = W / 1000; return sombrear({ W, H, silueta: m, capas: [{ m, h: 0, alto: 7 * S, bisel: 9 * S, redondo: true, tipo: "tinta", c: [1.15, 1.15, 1.13] }] });
}
/* En un hilo aparte, para que la página no se trabe mientras se calcula. */
if (typeof WorkerGlobalScope !== "undefined" && self instanceof WorkerGlobalScope) self.onmessage = ({ data: d }) => {
  const o = d.que === "equipo" ? equipoEnRelieve(d, d.W, d.H) : d.que === "escudo" ? escudoEnRelieve(d.mapas, d.letras, d.colores, d.W, d.H) : d.que === "logo" ? logoEnRelieve(d.rgba, d.W, d.H) : letrasEnRelieve(d.m, d.W, d.H);
  self.postMessage({ id: d.id, o }, [o.buffer]);
};
