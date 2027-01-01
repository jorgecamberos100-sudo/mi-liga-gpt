// Pinta en un lienzo las plantillas de los comerciales (servidor/comerciales), las mismas que se hacen con capas de página.
// Las plantillas crean «capas» (nodos) y GSAP les mueve los números; aquí se guardan esas capas y se dibujan cuadro por cuadro.
// Así el video se arma dentro del celular, sin servidor y sin costo. Solo se imita lo que las plantillas usan.
import { mapaColor } from "./color.js";

const PI = Math.PI / 180, num = (v) => (typeof v === "number" ? v : parseFloat(v) || 0);
// ---------- estilos ----------
const camel = (s) => s.trim().replace(/^-webkit-/, "webkit-").replace(/-([a-z])/g, (_, c) => c.toUpperCase());
class Estilo { set cssText(t) { t.split(";").forEach((p) => { const i = p.indexOf(":"); if (i > 0) this[camel(p.slice(0, i))] = p.slice(i + 1).trim(); }); } get cssText() { return ""; } }
const deEstilo = (k, d) => ({ get() { const v = this.style[k]; return v == null || v === "" ? d : v; }, set(v) { this.style[k] = v; }, enumerable: true, configurable: true });

export class Nodo {
  constructor(tag) { this.tag = tag; this.hijos = []; this.padre = null; this.style = new Estilo(); this.at = {}; this.dataset = {}; this.x = 0; this.y = 0; this.rotation = 0; this.scaleX = 1; this.scaleY = 1; this.svgOrigin = ""; this._t = ""; if (tag === "canvas") this.lienzo = document.createElement("canvas"); }
  get scale() { return this.scaleX; } set scale(v) { this.scaleX = this.scaleY = +v; }
  get opacity() { const v = this.style.opacity; return v == null || v === "" ? (this.at.opacity == null ? 1 : +this.at.opacity) : +v; } set opacity(v) { this.style.opacity = v; }
  get firstChild() { return this.hijos[0] || (this._t ? this : null); }
  get children() { return this.hijos; } get parentNode() { return this.padre; }
  append(...L) { L.forEach((h) => { if (h.padre) h.padre.hijos.splice(h.padre.hijos.indexOf(h), 1); h.padre = this; this.hijos.push(h); }); }
  appendChild(h) { this.append(h); return h; }
  insertBefore(h, r) { if (h.padre) h.padre.hijos.splice(h.padre.hijos.indexOf(h), 1); h.padre = this; const i = this.hijos.indexOf(r); this.hijos.splice(i < 0 ? this.hijos.length : i, 0, h); return h; }
  remove() { if (this.padre) { this.padre.hijos.splice(this.padre.hijos.indexOf(this), 1); this.padre = null; } }
  querySelector(t) { for (const h of this.hijos) { if (h.tag === t) return h; const q = h.querySelector(t); if (q) return q; } return null; }
  setAttribute(k, v) { this.at[k] = v; if (k === "d") this._p = null; } getAttribute(k) { return this.at[k] == null ? null : this.at[k]; } removeAttribute(k) { delete this.at[k]; }
  get textContent() { return this._t; } set textContent(t) { this._t = String(t); this.hijos.length = 0; }
  // lienzos propios (balón, reflectores, metal)
  get width() { return this.lienzo ? this.lienzo.width : 0; } set width(v) { if (this.lienzo) this.lienzo.width = v; }
  get height() { return this.lienzo ? this.lienzo.height : 0; } set height(v) { if (this.lienzo) this.lienzo.height = v; }
  getContext(...a) { return this.lienzo.getContext(...a); }
}
for (const [k, d] of [["visibility", "visible"], ["display", "block"], ["clipPath", "none"], ["background", ""], ["backgroundColor", ""], ["transformOrigin", ""], ["strokeDashoffset", 0], ["color", ""], ["zIndex", "auto"]]) Object.defineProperty(Nodo.prototype, k, deEstilo(k, d));

// ---------- colores y degradados ----------
const memo = (f) => { const m = new Map(); return (k) => { let v = m.get(k); if (v === undefined) { if (m.size > 6000) m.clear(); m.set(k, (v = f(k))); } return v; }; };
const partes = (s, sep = ",") => { const o = []; let n = 0, a = ""; for (const c of s) { if (c === "(") n++; if (c === ")") n--; if (!n && c === sep) { if (a.trim()) o.push(a.trim()); a = ""; } else a += c; } if (a.trim()) o.push(a.trim()); return o; };

export function crearPintor({ ancho = 1080, alto = 1920, W = 1080, H = 1920, colores, imagenes }) {
  const tono = memo(mapaColor(colores));
  const color = memo((c) => (c === "transparent" || !c ? null : tono(c)));
  const paradas = (L) => { const P = L.map((s) => { const q = partes(s, " "); return [color(q[0]) || "rgba(0,0,0,0)", q[1] == null ? null : parseFloat(q[1]) / 100, q[0]]; }); if (P[0][1] == null) P[0][1] = 0; if (P[P.length - 1][1] == null) P[P.length - 1][1] = 1; for (let i = 1; i < P.length - 1; i++) if (P[i][1] == null) { let j = i; while (P[j][1] == null) j++; for (let k = i; k < j; k++) P[k][1] = P[i - 1][1] + ((P[j][1] - P[i - 1][1]) * (k - i + 1)) / (j - i + 1); }
    // «transparent» toma el color de su vecino para que el borde no salga gris
    P.forEach((p, i) => { if (p[2] === "transparent") { const v = P[i ? i - 1 : 1][0], m = rgba(v); p[0] = `rgba(${m[0]},${m[1]},${m[2]},0)`; } }); return P.map((p) => [Math.min(1, Math.max(0, p[1])), p[0]]); };
  const capas = memo((s) => {
    if (!s || s === "transparent" || s === "none") return [];
    return partes(s).flatMap((c) => partes(c, " ").reduce((o, x) => { o.push(x); return o; }, [])).map((c) => {
      const m = /^(linear|radial)-gradient\((.*)\)$/s.exec(c); if (!m) return { c: color(c) };
      const a = partes(m[2]); let ang = 180, rad = null;
      if (m[1] === "linear") { if (/deg$/.test(a[0])) ang = parseFloat(a.shift()); }
      else { rad = { rx: .7071, ry: .7071, cx: .5, cy: .5 }; const q = /^(?:ellipse|circle)?\s*(?:([\d.]+)%\s+([\d.]+)%)?\s*(?:at\s+([\d.]+)%\s+([\d.]+)%)?$/.exec(a[0]); if (q && q[0]) { a.shift(); if (q[1]) { rad.rx = q[1] / 100; rad.ry = q[2] / 100; } if (q[3]) { rad.cx = q[3] / 100; rad.cy = q[4] / 100; } } }
      return { ang, rad, P: paradas(a) };
    }).reverse(); // la primera capa va encima
  });
  const lineal = (x, g, X, Y, w, h) => { const a = g.ang * PI, s = Math.sin(a), c = -Math.cos(a), l = Math.abs(w * s) + Math.abs(h * c), mx = X + w / 2, my = Y + h / 2, q = x.createLinearGradient(mx - (s * l) / 2, my - (c * l) / 2, mx + (s * l) / 2, my + (c * l) / 2); g.P.forEach(([p, k]) => q.addColorStop(p, k)); return q; };
  const forma = (x, r, w, h) => { x.beginPath(); if (r) x.roundRect(0, 0, w, h, r); else x.rect(0, 0, w, h); };
  function relleno(x, s, w, h, st, r) {
    for (const g of capas(s)) {
      if (g.c !== undefined) { if (g.c) { x.fillStyle = g.c; forma(x, r, w, h); x.fill(); } continue; }
      const ts = st.backgroundSize && partes(String(st.backgroundSize), " ");
      if (ts) { const tw = /%/.test(ts[0]) ? (w * num(ts[0])) / 100 : num(ts[0]), th = !ts[1] || /%/.test(ts[1]) ? (h * num(ts[1] || 100)) / 100 : num(ts[1]); x.save(); forma(x, r, w, h); x.clip(); for (let a = 0; a < w; a += tw) for (let b = 0; b < h; b += th) { x.fillStyle = lineal(x, g, a, b, tw, th); x.fillRect(a, b, tw + .5, th); } x.restore(); continue; }
      if (g.rad) { const { rx, ry, cx, cy } = g.rad; x.save(); forma(x, r, w, h); x.clip(); x.translate(cx * w, cy * h); x.scale(rx * w, ry * h); const q = x.createRadialGradient(0, 0, 0, 0, 0, 1); g.P.forEach(([p, k]) => q.addColorStop(p, k)); x.fillStyle = q; x.fillRect((-cx * w) / (rx * w), (-cy * h) / (ry * h), w / (rx * w), h / (ry * h)); x.restore(); continue; }
      x.fillStyle = lineal(x, g, 0, 0, w, h); forma(x, r, w, h); x.fill();
    }
  }
  // ---------- medidas ----------
  const medida = (v, t) => (typeof v === "number" ? v : /%$/.test(v) ? (parseFloat(v) * t) / 100 : parseFloat(v));
  const hay = (v) => v != null && v !== "" && v !== "auto";
  const lectura = document.createElement("canvas").getContext("2d");
  const fuente = memo((f) => { lectura.font = `100px "${f}"`; const m = lectura.measureText("H"); return { a: m.fontBoundingBoxAscent / 100, d: m.fontBoundingBoxDescent / 100 }; });
  const anchoT = memo((k) => { const [f, t] = k.split("\u0001"); lectura.font = `100px "${f}"`; return lectura.measureText(t).width / 100; });
  const matriz = memo((s) => { const m = new DOMMatrix(); for (const q of s.matchAll(/(\w+)\(([^)]*)\)/g)) { const a = q[2].split(",").map(num); if (q[1] === "skewX") m.multiplySelf(new DOMMatrix([1, 0, Math.tan(a[0] * PI), 1, 0, 0])); else if (q[1] === "rotate") m.rotateSelf(a[0]); else if (q[1] === "scaleY") m.scaleSelf(1, a[0]); else if (q[1] === "scale") m.scaleSelf(a[0], a.length > 1 ? a[1] : a[0]); else if (q[1] === "translate") m.translateSelf(a[0], a[1] || 0); else if (q[1] === "translateX") m.translateSelf(a[0], 0); } return m; });
  const trazo = memo((s) => { // clip-path
    const m = /^(\w+)\((.*)\)$/s.exec(s); if (!m) return null; if (m[1] === "path") return { p: new Path2D(m[2].replace(/^['"]|['"]$/g, "")) };
    if (m[1] === "polygon") return { pts: m[2].split(",").map((q) => q.trim().split(/\s+/)) }; if (m[1] === "inset") { const a = m[2].trim().split(/\s+/); return { ins: [a[0], a[1] || a[0], a[2] || a[0], a[3] || a[1] || a[0]] }; }
    if (m[1] === "circle") { const q = /([\d.-]+)px at ([\d.-]+)px ([\d.-]+)px/.exec(m[2]); return { c: [+q[1], +q[2], +q[3]] }; } return null; });
  function recorta(x, s, w, h) { const t = trazo(s); if (!t) return; if (t.p) return x.clip(t.p); x.beginPath(); if (t.pts) t.pts.forEach(([a, b], i) => x[i ? "lineTo" : "moveTo"](medida(a, w), medida(b, h))); else if (t.ins) { const [a, b, c, d] = t.ins, l = medida(d, w), u = medida(a, h); x.rect(l, u, Math.max(0, w - l - medida(b, w)), Math.max(0, h - u - medida(c, h))); } else x.arc(t.c[1], t.c[2], Math.max(0, t.c[0]), 0, 6.2832); x.clip(); }
  const origen = memo((s) => partes(s, " ").map((v) => (v === "center" ? "50%" : v)));

  // ---------- dibujo ----------
  let ojo = null;
  function caja(n, pw, ph) {
    const s = n.style; let w = hay(s.width) ? medida(s.width, pw) : null, h = hay(s.height) ? medida(s.height, ph) : null, im = null;
    if (n.tag === "img") { im = imagenes[n.src]; if (im) { const iw = im.width, ih = im.height; if (w == null) w = h == null ? iw : (h * iw) / ih; if (h == null) h = (w * ih) / iw; } }
    if (n._t && n.tag === "span") { const f = her(n, "fontFamily"), px = num(her(n, "fontSize")); w = anchoT(f + "\u0001" + n._t) * px + num(s.paddingRight); h = num(her(n, "lineHeight")); }
    if (hay(s.left) && hay(s.right) && w == null) w = pw - medida(s.left, pw) - medida(s.right, pw); if (hay(s.top) && hay(s.bottom) && h == null) h = ph - medida(s.top, ph) - medida(s.bottom, ph);
    if (w == null && n._t) w = anchoT(her(n, "fontFamily") + "\u0001" + n._t) * num(her(n, "fontSize")); if (h == null && n._t) h = num(her(n, "lineHeight")); w = w || 0; h = h || 0;
    const l = hay(s.left) ? medida(s.left, pw) : hay(s.right) ? pw - medida(s.right, pw) - w : 0, t = hay(s.top) ? medida(s.top, ph) : hay(s.bottom) ? ph - medida(s.bottom, ph) - h : 0;
    return { l, t, w, h, im };
  }
  const her = (n, k) => { for (; n; n = n.padre) if (n.style[k]) return n.style[k]; return ""; };
  const contexto = (n) => n.x || n.y || n.rotation || n.scaleX !== 1 || n.scaleY !== 1 || n.style.transform || n.opacity < 1 || n.clipPath !== "none" || n.style.overflow === "hidden" || n.style.mixBlendMode || n.style.scale || n.zIndex !== "auto";
  // Orden de las capas: por z; una capa sin z ni transformación deja que sus hijas se acomoden entre las hermanas de ella (como en una página)
  function junta(n, dx, dy, w, h, vis, L) { n.hijos.forEach((c) => { if (c.style.display === "none") return; const v = c.style.visibility ? c.style.visibility !== "hidden" : vis, b = caja(c, w, h); if (c.tag !== "svg" && c.hijos.length && !contexto(c)) { L.push([0, c, dx, dy, b, v, true]); junta(c, dx + b.l, dy + b.t, b.w, b.h, v, L); } else L.push([+c.zIndex || 0, c, dx, dy, b, v, false]); }); }
  function hijas(x, n, w, h, vis) { const L = []; junta(n, 0, 0, w, h, vis, L); L.map((q, i) => [q, i]).sort((a, b) => a[0][0] - b[0][0] || a[1] - b[1]).forEach(([q]) => pinta(x, q[1], q[2], q[3], q[4], q[5], q[6])); }
  function pinta(x, n, dx, dy, b, vis, sola) {
    const op = n.opacity; if (op <= .002 || (!vis && !n.hijos.length)) return; const s = n.style, { w, h } = b; if (!n.scaleX || !n.scaleY) return;
    x.save(); x.translate(dx + b.l, dy + b.t); const T = s.transform;
    if (n.x || n.y || n.rotation || n.scaleX !== 1 || n.scaleY !== 1 || T || s.scale) {
      const o = origen(s.transformOrigin || "50% 50%"), ox = medida(o[0], w), oy = medida(o[1] == null ? "50%" : o[1], h); x.translate(ox, oy); if (s.scale) { const q = partes(String(s.scale), " ").map(Number); x.scale(q[0], q.length > 1 ? q[1] : q[0]); } if (n.x || n.y) x.translate(n.x, n.y); if (n.rotation) x.rotate(n.rotation * PI); if (T) { const m = matriz(T); x.transform(m.a, m.b, m.c, m.d, m.e, m.f); } x.scale(n.scaleX, n.scaleY); x.translate(-ox, -oy);
    }
    if (op < 1) x.globalAlpha *= op; if (s.mixBlendMode) x.globalCompositeOperation = s.mixBlendMode; if (s.clipPath && s.clipPath !== "none") recorta(x, s.clipPath, w, h);
    if (vis) {
      if (n.tag === "svg") { for (const c of n.hijos) figura(x, c, null); x.restore(); return; }
      const r = s.borderRadius ? String(s.borderRadius).split(/\s+/).map((v) => medida(/%|px/.test(v) ? v : +v, Math.min(w, h))) : 0, tx = n._t && s.webkitBackgroundClip === "text", bg = s.background || s.backgroundImage;
      if (!tx) { if (s.boxShadow) sombra(x, s.boxShadow, r, w, h); if (bg) relleno(x, bg, w, h, s, r); if (s.backgroundColor) { x.fillStyle = color(s.backgroundColor); forma(x, r, w, h); x.fill(); } if (s.border) { const q = partes(s.border, " "), g = num(q[0]); x.lineWidth = g; x.strokeStyle = color(q[2]); x.beginPath(); if (r) x.roundRect(g / 2, g / 2, w - g, h - g, r); else x.rect(g / 2, g / 2, w - g, h - g); x.stroke(); } }
      if (b.im) x.drawImage(b.im, 0, 0, w, h); if (n.lienzo) x.drawImage(n.lienzo, 0, 0, w, h); if (n._t) escribe(x, n, w, h, bg, tx);
    } else if (n.tag === "svg") { x.restore(); return; }
    if (sola) { x.restore(); return; }
    if (n.hijos.length) { if (s.overflow === "hidden") { x.beginPath(); x.rect(0, 0, w, h); x.clip(); } hijas(x, n, w, h, vis); }
    x.restore();
  }
  const sombra = (x, t, r, w, h) => { const q = /^(-?[\d.]+)(?:px)? (-?[\d.]+)(?:px)? ([\d.]+)(?:px)?(?: ([\d.]+)(?:px)?)? (.+)$/.exec(t); if (!q) return; x.save(); x.shadowOffsetX = q[1] * K; x.shadowOffsetY = q[2] * K; x.shadowBlur = q[3] * K; x.shadowColor = color(q[5]); x.fillStyle = "#000"; forma(x, r, w, h); x.fill(); x.restore(); };
  function escribe(x, n, w, h, bg, tx) {
    const s = n.style, f = her(n, "fontFamily"), px = num(her(n, "fontSize")), lh = num(her(n, "lineHeight")) || px * 1.2, m = fuente(f), base = (lh - (m.a + m.d) * px) / 2 + m.a * px, al = her(n, "textAlign"), aw = anchoT(f + "\u0001" + n._t) * px, X = al === "center" ? (w - aw) / 2 : al === "right" ? w - aw : 0;
    // letra a 100 px fijos y escalada: el navegador no redondea tamaños raros
    x.save(); x.translate(X, base); const k = px / 100; x.scale(k, k); x.font = `100px "${f}"`; x.textBaseline = "alphabetic"; x.textAlign = "left"; if (ojo && ojo(n, x, f) === false) { x.restore(); return; }
    let rel = null; if (tx) { const g = capas(bg)[0]; if (g) { const ts = s.backgroundSize && partes(String(s.backgroundSize), " "), tp = s.backgroundPosition && partes(String(s.backgroundPosition), " "), gw = ts ? medida(ts[0], w) : w, gh = ts && ts[1] ? medida(ts[1], h) : h, gx = tp ? num(tp[0]) : 0; rel = g.c !== undefined ? g.c : lineal(x, g, (gx - X) / k, -base / k, gw / k, gh / k); } } else rel = color(her(n, "color") || "#000");
    const tr = s.webkitTextStroke && /^([\d.]+)px (.+)$/.exec(s.webkitTextStroke), raya = () => { x.lineWidth = tr[1] / k; x.lineJoin = "miter"; x.miterLimit = 4; x.strokeStyle = color(tr[2]); x.strokeText(n._t, 0, 0); };
    if (tr && s.paintOrder) raya(); if (rel) { x.fillStyle = rel; x.fillText(n._t, 0, 0); } if (tr && !s.paintOrder) raya(); x.restore();
  }
  // ---------- figuras SVG ----------
  const SVG = "http://www.w3.org/2000/svg", largo = memo((d) => { const e = document.createElementNS(SVG, "path"); e.setAttribute("d", d); try { return e.getTotalLength(); } catch (q) { return 1000; } }), camino = memo((d) => new Path2D(d));
  function figura(x, n, H0) {
    if (n.tag === "clipPath" || n.tag === "defs" || n.style.display === "none" || n.style.visibility === "hidden") return; const A = n.at, op = n.opacity; if (op <= .002) return; const e = { fill: A.fill || (H0 && H0.fill) || "#000", stroke: A.stroke || (H0 && H0.stroke), g: +(A["stroke-width"] || (H0 && H0.g) || 1) };
    x.save(); if (op < 1) x.globalAlpha *= op;
    if (n.x || n.y || n.rotation || n.scaleX !== 1 || n.scaleY !== 1) { const o = n.svgOrigin ? String(n.svgOrigin).split(" ").map(Number) : [0, 0]; x.translate(o[0] + n.x, o[1] + n.y); if (n.rotation) x.rotate(n.rotation * PI); x.scale(n.scaleX || 1e-4, n.scaleY || 1e-4); x.translate(-o[0], -o[1]); }
    if (A.transform) { const q = /rotate\(([-\d.e]+)[ ,]+([-\d.e]+)[ ,]+([-\d.e]+)\)/.exec(A.transform); if (q) { x.translate(+q[2], +q[3]); x.rotate(q[1] * PI); x.translate(-q[2], -q[3]); } }
    if (A["clip-path"]) { const id = /#([^)]+)/.exec(A["clip-path"])[1], cp = n.padre.hijos.find((c) => c.tag === "clipPath" && c.at.id === id), r = cp && cp.hijos[0].at; if (r) { x.beginPath(); x.rect(+r.x, +r.y, Math.max(0, +r.width), +r.height); x.clip(); } }
    if (n.tag === "g") { for (const c of n.hijos) figura(x, c, e); x.restore(); return; }
    let P = null; if (n.tag === "path") P = camino(A.d); else if (n.tag === "circle") { P = new Path2D(); P.arc(+A.cx, +A.cy, Math.max(0, +A.r), 0, 6.28319); } else if (n.tag === "rect") { P = new Path2D(); P.rect(+A.x, +A.y, +A.width, +A.height); } else { x.restore(); return; }
    if (e.fill !== "none") { const c = color(e.fill); if (c) { x.fillStyle = c; x.fill(P); } }
    if (e.stroke && e.stroke !== "none") { x.strokeStyle = color(e.stroke); x.lineWidth = e.g; x.lineCap = A["stroke-linecap"] || "butt"; x.miterLimit = 4; const da = A["stroke-dasharray"]; if (da != null) { const u = A.pathLength ? largo(A.d) / A.pathLength : 1; let q = String(da).split(/[ ,]+/).map((v) => v * u); if (q.length === 1) q = [q[0], q[0]]; x.setLineDash(q); x.lineDashOffset = num(n.style.strokeDashoffset) * u; } if (e.g > 0) x.stroke(P); }
    x.restore();
  }

  // ---------- el cuadro ----------
  const raiz = new Nodo("div"); Object.assign(raiz.style, { left: 0, top: 0, width: W + "px", height: H + "px", overflow: "hidden" }); const K = ancho / W;
  const lienzo = document.createElement("canvas"); lienzo.width = ancho; lienzo.height = alto; const sal = lienzo.getContext("2d", { alpha: false }), sub = document.createElement("canvas"); sub.width = ancho; sub.height = alto; const sx = sub.getContext("2d", { alpha: false });
  let franja = null; // { alto, k (cuánto ha entrado, 0 a 1), pinta(x) }: la franja de resultados. La toma se hace un poco más chica para que nada quede debajo, como en la tele
  const cuadro = (x) => {
    x.setTransform(K, 0, 0, alto / H, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = "source-over"; x.imageSmoothingQuality = "high"; x.fillStyle = "#000"; x.fillRect(0, 0, W, H); const f = franja && franja.k > 0 ? franja : null, hf = f ? f.alto * f.k : 0, e = (H - hf) / H, ex = e + (1 - e) * .55, g = (W - W * ex) / 2;
    x.save(); if (f) { x.translate(g, 0); x.scale(ex, e); } x.beginPath(); x.rect(0, 0, W, H); x.clip(); hijas(x, raiz, W, H, true); x.restore();
    if (f) { // las orillas que deja la toma al encogerse se llenan con el reflejo de su propio borde, mas oscuro: el fondo sigue y no se lee ningún dato repetido
      const q = Math.ceil(g * K) + 1, w = x.canvas.width, h = Math.ceil((H - hf) * (alto / H)); if (q > 1) { x.save(); x.setTransform(1, 0, 0, 1, 0, 0); for (const d of [0, 1]) { x.save(); if (d) { x.translate(w, 0); x.scale(-1, 1); } x.drawImage(x.canvas, d ? w - q * 2 : q, 0, q, h, 0, 0, q, h); x.restore(); x.save(); if (d) { x.translate(w, 0); x.scale(-1, 1); } const o = x.createLinearGradient(0, 0, q, 0); o.addColorStop(0, "rgba(4,6,20,.86)"); o.addColorStop(1, "rgba(4,6,20,.42)"); x.fillStyle = o; x.fillRect(0, 0, q, h); x.restore(); } x.restore(); } x.save(); x.translate(0, H - hf); f.pinta(x); x.restore(); }
  };
  // el cuadro del segundo t: varias tomas muy juntas en el tiempo que se promedian, como el barrido de una cámara de verdad
  function dibujar(ir, t, tomas = 1, abre = .5, fps = 30) { if (tomas < 2) { ir(t); cuadro(sal); return; } for (let j = 0; j < tomas; j++) { ir(t + (j * abre) / (fps * tomas), j); cuadro(j ? sx : sal); if (j) { sal.setTransform(1, 0, 0, 1, 0, 0); sal.globalCompositeOperation = "source-over"; sal.globalAlpha = 1 / (j + 1); sal.drawImage(sub, 0, 0); } } }
  // solo para revisar (tests/revision/encuadre.js): dibuja el cuadro como está y avisa de cada letra, dónde quedó; si f contesta false, esa letra no se pinta
  function mira(f) { ojo = f; try { cuadro(sal); } finally { ojo = null; } }
  // lo que las plantillas creen que es la página
  const doc = { createElement: (t) => new Nodo(t), createElementNS: (_, t) => new Nodo(t), getElementById: (i) => (i === "root" ? raiz : null), fonts: { load: () => Promise.resolve([]) } };
  return { raiz, lienzo, dibujar, mira, doc, tono, set franja(v) { franja = v; }, get franja() { return franja; } };
}
const rgba = (c) => { const m = /^#(..)(..)(..)/.exec(c); return m ? [1, 2, 3].map((i) => parseInt(m[i], 16)) : (c.match(/[\d.]+/g) || [0, 0, 0]).map(Number); };
