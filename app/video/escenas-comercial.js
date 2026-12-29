// Cómo se ve un comercial de la liga (app/video/comercial.js): diseño propio, con la energía de un comercial deportivo de televisión
// y los colores y el escudo de la liga. Nada de marcas, logos, cortinillas ni imágenes de otras televisoras.
// Fondos de verdad en movimiento: el recorrido de cámara de la página (del dron al balón, sus 33 cuadros) y las fotos de la cancha,
// en capas que se mueven a distinta velocidad. Encima: letras con volumen que entran golpeando, cortes rápidos con bloques,
// cifras que cuentan, tarjetas de partido con insignias con relieve y cierre con el escudo que gira.
// Misma forma que escenas-reforma.js: preparar(L, Ts, E, tamaño) → { lienzo, dibujar(t) }.
import { escudoDe } from "../reforma/escudos.js";

const U = (f) => new URL(f, import.meta.url).href;
const imagen = (src) => new Promise((ok) => { if (!src) return ok(null); const i = new Image(); i.crossOrigin = "anonymous"; i.decoding = "async"; i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
const F = (peso, px, it = true, ancho = 100) => `${it ? "italic " : ""}${peso} ${ancho > 100 ? "expanded " : ancho < 100 ? "condensed " : ""}${Math.round(px)}px Archivo, "Arial Black", Arial, sans-serif`;
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const p3 = (t) => 1 - Math.pow(1 - cl(t), 3);
const p5 = (t) => 1 - Math.pow(1 - cl(t), 5);
const rebote = (t) => { t = cl(t); const c = 2.2; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }; // se pasa y regresa
const tramo = (lt, desde, dura) => cl((lt - desde) / dura);
const ruido = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

// Los 33 cuadros del recorrido de cámara de la portada (video/cuadros-a.bin y -b.bin, el mismo formato que lee app/reforma/escena.js).
async function recorrido() {
  const F = [];
  await Promise.all(["cuadros-a.bin", "cuadros-b.bin"].map(async (n) => {
    try {
      const b = await (await fetch(U("../../video/" + n))).arrayBuffer(), d = new DataView(b), k = d.getUint8(0); let o = 1 + k * 5;
      await Promise.all(Array.from({ length: k }, (x, i) => { const q = d.getUint8(1 + i * 5), l = d.getUint32(2 + i * 5, true), t = new Blob([new Uint8Array(b, o, l)], { type: "image/webp" }); o += l; return createImageBitmap(t).then((im) => { F[q] = im; }).catch(() => 0); }));
    } catch (e) { /* sin cuadros: se usan las fotos */ }
  }));
  return F;
}

export async function preparar(L, Ts, E, { ancho = 1080, alto = 1920 } = {}) {
  const css = getComputedStyle(document.documentElement), v = (n, d) => (css.getPropertyValue(n) || d).trim() || d;
  const AZ = v("--azul", (L && L.color) || "#0018d6"), NAR = v("--naranja", "#ff7800"), ROJO = "#ff3b1f", NEG = "#05081a", BL = "#ffffff";
  const T0 = (n) => Ts.find((T) => (T.equipos || []).some((e) => (e.nombre || e) === n)) || null;
  const equipos = new Map(), quien = (n) => { if (!equipos.has(n)) equipos.set(n, { ...escudoDe(T0(n), n), img: null }); return equipos.get(n); };
  E.forEach((e) => { const d = e.datos || {}; [d.local, d.visita, d.equipo].filter(Boolean).forEach(quien); });
  const [CU, aerea, pasto, luces, centro, escudo] = await Promise.all([recorrido(), imagen(U("../../img/entrada/aerea.webp")), imagen(U("../../img/entrada/pasto.webp")), imagen(U("../../img/entrada/luces.webp")), imagen(U("../../img/entrada/centro.webp")), imagen(U("../../img/marca/escudo.png")),
    ...[...equipos.values()].map(async (q) => { q.img = await imagen(q.foto); })]);
  if (document.fonts && document.fonts.load) await Promise.all([F(900, 200, true, 75), F(900, 120, true, 125), F(800, 50), F(700, 36, false)].map((f) => document.fonts.load(f, "ÁÑ09ab").catch(() => 0)));
  const N = CU.length - 1, cuadro = (p) => { if (N < 1) return null; let q = Math.round(cl(p) * N); while (q > 0 && !CU[q]) q--; return CU[q] || null; };

  const c = document.createElement("canvas"); c.width = ancho; c.height = alto;
  const x = c.getContext("2d", { alpha: false }), k = ancho / 1080; x.scale(k, k); x.textBaseline = "middle";
  const W = 1080, H = 1920;
  const total = E.reduce((s, e) => Math.max(s, e.desde + e.dura), 0) || 1;
  const PALETA = [[AZ, NEG], [NAR, ROJO], [NEG, AZ], [ROJO, NAR], [AZ, "#000a6e"]];
  const mide = (t, f) => { x.font = f; return x.measureText(t).width; };

  // ---------- fondos con movimiento ----------
  const cubre = (im, s = 1, dx = 0, dy = 0, a = 1) => { if (!im) return; const r = Math.max(W / im.width, H / im.height) * s, w = im.width * r, h = im.height * r; x.globalAlpha = a; x.drawImage(im, (W - w) / 2 + dx, (H - h) / 2 + dy, w, h); x.globalAlpha = 1; };
  // Cada escena con su fondo: el recorrido de cámara (bajando del dron al balón o subiendo), o una foto de la cancha que se acerca,
  // con una segunda capa más cerca que se mueve más rápido (profundidad).
  let detras = "";
  function fondo(i, e, lt) {
    const q = tramo(lt, 0, e.dura), modo = e.tipo === "golpe" ? (i === 0 ? "baja" : "foto") : e.tipo === "cierre" ? "sube" : ["foto", "baja", "foto", "sube"][i % 4];
    const im = modo === "baja" ? cuadro(.15 + .85 * p3(q)) : modo === "sube" ? cuadro(1 - p3(q)) : null;
    if (im) cubre(im, 1.08 + .05 * q, Math.sin(lt * .7) * 10, 0);
    else { const f = [aerea, centro, pasto][i % 3] || aerea; cubre(f, 1.15 + .12 * q, -60 * q + 30, 20 * Math.sin(lt * .5)); }
    // capa cercana: el pasto, borroso y más rápido, que pasa por abajo
    if (pasto) { x.save(); x.filter = "blur(10px)"; cubre(pasto, 1.5, (lt * 120) % 200 - 100, H * .42, .35); x.restore(); }
    const [a, b] = PALETA[i % PALETA.length], g = x.createLinearGradient(0, 0, W * .5, H); g.addColorStop(0, a); g.addColorStop(1, b);
    x.globalAlpha = .42; x.fillStyle = g; x.fillRect(0, 0, W, H); x.globalAlpha = 1;
    if (luces) { x.save(); x.globalCompositeOperation = "screen"; cubre(luces, 1.2, -40 * q, 0, .35); x.restore(); }
    const vg = x.createRadialGradient(W / 2, H * .45, H * .25, W / 2, H * .45, H * .8); vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,.55)"); x.fillStyle = vg; x.fillRect(0, 0, W, H);
    fantasma(detras, lt);
    // polvo de luz que flota
    x.save(); x.globalCompositeOperation = "screen"; for (let n = 0; n < 40; n++) { const px = (ruido(n + i * 3) * W + lt * (20 + ruido(n) * 60)) % W, py = (ruido(n * 5 + 1) * H - lt * (30 + ruido(n * 2) * 50) + H * 4) % H, r = 1.5 + ruido(n * 9) * 4; x.globalAlpha = .25 + .4 * ruido(n * 4); x.fillStyle = n % 3 ? BL : NAR; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill(); } x.restore(); x.globalAlpha = 1;
    // líneas de velocidad
    x.save(); x.globalAlpha = .1; x.fillStyle = BL; for (let n = 0; n < 12; n++) { const y = ruido(n + i * 9) * H, w = 200 + ruido(n * 3 + i) * 700, xx = ((ruido(n * 7) * W + lt * (900 + n * 40)) % (W + w)) - w; x.fillRect(xx, y, w, 3 + ruido(n) * 5); } x.restore();
  }
  function fantasma(t, lt) {
    if (!t) return; x.save(); x.globalAlpha = .08; x.fillStyle = BL; x.translate(W / 2 + 120 - lt * 50, H * .8); x.rotate(-.08);
    x.font = F(900, 330, true, 75); x.textAlign = "center"; x.fillText(t, 0, 0); x.fillText(t, 260, 330); x.restore();
  }

  // ---------- letras con volumen ----------
  // Texto extruido: capas oscuras hacia abajo a la derecha y la cara con degradado.
  function tres(t, cx, cy, px, ancho = 75, cara = BL, prof = 14) {
    x.font = F(900, px, true, ancho); x.textAlign = "center";
    for (let n = prof; n > 0; n--) { x.fillStyle = n === prof ? "rgba(0,0,0,.45)" : `rgb(${10 + n * 2},${14 + n * 2},${50 + n * 4})`; x.fillText(t, cx + n * 1.4, cy + n * 1.6); }
    const g = x.createLinearGradient(0, cy - px / 2, 0, cy + px / 2); g.addColorStop(0, cara); g.addColorStop(.55, cara); g.addColorStop(1, cara === BL ? "#c9d2ff" : "#ffb070");
    x.fillStyle = g; x.fillText(t, cx, cy); x.lineWidth = 2; x.strokeStyle = "rgba(255,255,255,.35)"; x.strokeText(t, cx, cy);
  }
  const cabe = (t, maxW, px, ancho = 75) => { let p = px; while (p > 40 && mide(t, F(900, p, true, ancho)) > maxW) p -= 2; return p; };
  // Una frase en renglones que caben; cada renglón entra golpeando a su tiempo (se lee completa).
  function golpes(frase, cy, lt, maxW = W * .9, px = 190) {
    const ws = String(frase).toUpperCase().split(/\s+/), ls = []; let l = "";
    ws.forEach((w) => { const n = l ? l + " " + w : w; if (mide(n, F(900, px, true, 75)) > maxW && l) { ls.push(l); l = w; } else l = n; }); if (l) ls.push(l);
    const tam = Math.min(...ls.map((s) => cabe(s, maxW, px))), alto = tam * 1.02, y0 = cy - (ls.length - 1) * alto / 2;
    ls.forEach((s, n) => {
      const a = tramo(lt, n * .22, .32); if (a <= 0) return; const r = rebote(a), sx = 1.6 - .6 * r;
      x.save(); x.translate(W / 2 + (n % 2 ? -1 : 1) * (1 - p5(a)) * 140, y0 + n * alto); x.scale(sx, sx); x.globalAlpha = cl(a * 3);
      tres(s, 0, 0, tam, 75, n === ls.length - 1 ? NAR : BL); x.restore();
    });
    x.globalAlpha = 1; return y0 + ls.length * alto;
  }
  function renglones(t, cx, cy, maxW, px, peso = 800, color = BL, it = true) {
    const ws = String(t).split(/\s+/), ls = []; let l = "";
    x.font = F(peso, px, it); ws.forEach((w) => { const n = l ? l + " " + w : w; if (x.measureText(n).width > maxW && l) { ls.push(l); l = w; } else l = n; }); if (l) ls.push(l);
    x.fillStyle = color; x.textAlign = "center"; ls.forEach((s, i) => x.fillText(s, cx, cy + (i - (ls.length - 1) / 2) * px * 1.18)); return ls.length;
  }
  function etiqueta(t, cx, cy, a, fondoC = NAR, letra = NEG, px = 60) {
    if (a <= 0) return; t = String(t).toUpperCase(); let p = px; while (p > 28 && mide(t, F(900, p, true, 110)) > W * .82) p -= 2;
    const w = (mide(t, F(900, p, true, 110)) + 80) * p5(a); x.save(); x.translate(cx, cy); x.transform(1, 0, -.25, 1, 0, 0); x.fillStyle = "rgba(0,0,0,.35)"; x.fillRect(-w / 2 + 12, -p * .8 + 12, w, p * 1.6); x.fillStyle = fondoC; x.fillRect(-w / 2, -p * .8, w, p * 1.6); x.restore();
    if (a > .6) { x.save(); x.beginPath(); x.rect(cx - w / 2 - 40, cy - p, w + 80, p * 2); x.clip(); x.fillStyle = letra; x.font = F(900, p, true, 110); x.textAlign = "center"; x.fillText(t, cx, cy + 3); x.restore(); }
  }
  function franjas(x0, y0, w, a = 1) { [[NAR, 0], [BL, 1], [AZ, 2]].forEach(([col, n]) => { x.fillStyle = col; x.save(); x.translate(x0 + n * (w * .36), y0); x.transform(1, 0, -.35, 1, 0, 0); x.fillRect(0, 0, w * .3 * p5(a - n * .12), 22); x.restore(); }); }

  // Insignia con relieve: el escudo del equipo si la liga lo tiene; si no, sus iniciales en un escudo con brillo.
  function insignia(q, cx, cy, r, giro = 1) {
    x.save(); x.translate(cx, cy); x.scale(Math.max(.05, Math.abs(giro)), 1);
    const forma = () => { x.beginPath(); x.moveTo(-r, -r * .95); x.lineTo(r, -r * .95); x.lineTo(r, r * .2); x.quadraticCurveTo(r * .9, r * .85, 0, r * 1.15); x.quadraticCurveTo(-r * .9, r * .85, -r, r * .2); x.closePath(); };
    x.save(); x.translate(10, 14); forma(); x.fillStyle = "rgba(0,0,0,.45)"; x.fill(); x.restore();
    forma(); const g = x.createLinearGradient(0, -r, 0, r); g.addColorStop(0, q.fondo || AZ); g.addColorStop(1, "#000"); x.fillStyle = g; x.fill();
    x.lineWidth = 10; x.strokeStyle = BL; x.stroke(); x.save(); forma(); x.clip();
    if (q.img) x.drawImage(q.img, -r, -r, 2 * r, 2 * r); else { x.fillStyle = q.letra || BL; x.textAlign = "center"; x.font = F(900, r * .8); x.fillText(q.iniciales || "", 0, r * .05); }
    const b = x.createLinearGradient(-r, -r, r, r); b.addColorStop(0, "rgba(255,255,255,.35)"); b.addColorStop(.45, "rgba(255,255,255,0)"); x.fillStyle = b; x.fillRect(-r, -r, 2 * r, 2.2 * r); x.restore();
    x.restore();
  }
  // El letrero de abajo, como en la tele
  function cintilla(e, lt) {
    const y = H - 250, a = p5(tramo(lt, .1, .4));
    x.fillStyle = NEG; x.globalAlpha = .9; x.fillRect(0, y, W * a, 120); x.globalAlpha = 1; x.fillStyle = NAR; x.fillRect(0, y, 18, 120);
    if (escudo) x.drawImage(escudo, 40, y + 14, 92, 92);
    x.fillStyle = BL; x.textAlign = "left"; x.font = F(800, 40, false); x.fillText((L.nombre || "").toUpperCase(), 156, y + 44); x.font = F(600, 30, false); x.fillStyle = "rgba(255,255,255,.78)"; x.fillText(e.chico && e.tipo !== "golpe" ? e.chico : L.temporada || "", 156, y + 86);
  }
  // Corte: bloques de color que barren la pantalla
  function corte(q) {
    if (q <= 0 || q >= 1) return; const cols = [NAR, BL, AZ, ROJO, NEG, NAR];
    for (let n = 0; n < 6; n++) { const y = n * H / 6, d = n * .05, a = cl((q - d) / .45), b = cl((q - d - .3) / .45), x1 = W * p3(a), x0 = W * p3(b); x.fillStyle = cols[n]; x.fillRect(x0 - 40, y - 2, Math.max(0, x1 - x0) + 80, H / 6 + 4); }
  }

  const PIEZA = {
    golpe(e, lt, i) {
      fondo(i, e, lt);
      // la frase se sigue acercando sola y a los 2.4 s da un segundo golpe, para que el cuadro nunca se quede quieto
      const g2 = tramo(lt, 2.4, .3), z = 1 + .012 * lt + .04 * Math.sin(Math.PI * g2); x.save(); x.translate(W / 2, H * .4); x.scale(z, z); x.translate(-W / 2, -H * .4);
      const fin = golpes(e.grande, H * .4, lt, W * .8); x.restore();
      franjas(W / 2 - 230, fin + 40, 300, tramo(lt, .7, .5));
      if (e.chico) etiqueta(e.chico, W / 2 + (1 - p5(tramo(lt, .9, .4))) * 300, fin + 140, tramo(lt, .9, .4), lt > 2.4 ? NAR : BL, NEG, 46);
    },
    dato(e, lt, i) {
      fondo(i, e, lt); const n = +e.grande, a = p3(tramo(lt, .15, 1)), v = isFinite(n) ? Math.round(n * a) : e.grande, s = rebote(tramo(lt, 0, .45));
      x.save(); x.translate(W / 2, H * .42); x.scale(.4 + .6 * s, .4 + .6 * s); tres(String(v), 0, 0, cabe(String(v), W * .9, 520, 75), 75, BL, 22); x.restore();
      etiqueta(e.chico, W / 2, H * .42 + 310, tramo(lt, .4, .4));
    },
    goleador(e, lt, i) {
      fondo(i, e, lt); const q = equipos.get(e.datos.equipo), n = +e.grande, a = p3(tramo(lt, .3, 1.1));
      if (q) insignia(q, W / 2, H * .2, 120, Math.cos((1 - p5(tramo(lt, 0, .6))) * Math.PI * 1.5));
      const s = rebote(tramo(lt, .15, .45)); x.save(); x.translate(W / 2, H * .46); x.scale((.4 + .6 * s) * (1 + .03 * Math.sin(lt * 4)), (.4 + .6 * s) * (1 + .03 * Math.sin(lt * 4))); tres(String(Math.round(n * a)), 0, 0, 480, 75, BL, 22); x.restore();
      etiqueta("Goles", W / 2, H * .46 + 280, tramo(lt, .5, .35), BL, NEG, 70);
      // el nombre del jugador entra barrido, grande
      const b = p5(tramo(lt, .9, .5)), nom = e.datos.jugador.toUpperCase(); x.save(); x.translate((1 - b) * W, 0); x.globalAlpha = b; tres(nom, W / 2, H * .46 + 450, cabe(nom, W * .92, 110), 75, NAR, 8); x.restore(); x.globalAlpha = 1;
      // segundo golpe a media escena: la categoría entra desde arriba, para que el cuadro no se quede quieto
      if (e.datos.torneo) etiqueta(e.datos.torneo, W / 2, H * .2 + 190 - 60 * (1 - p5(tramo(lt, 1.6, .4))), tramo(lt, 1.6, .4), AZ, BL, 46);
    },
    marcador(e, lt, i) {
      fondo(i, e, lt); const d0 = e.datos, d = d0.gv > d0.gl ? { ...d0, local: d0.visita, visita: d0.local, gl: d0.gv, gv: d0.gl } : d0, A = quien(d.local), B = quien(d.visita), a = p5(tramo(lt, 0, .45)), b = p5(tramo(lt, .12, .45)); // el que ganó a la izquierda, como lo dice la voz
      insignia(A, W * .27 - (1 - a) * 600, H * .3, 135); insignia(B, W * .73 + (1 - b) * 600, H * .3, 135);
      x.globalAlpha = p5(tramo(lt, .3, .3)); renglones(d.local.toUpperCase(), W * .27, H * .3 + 230, 420, 46, 900); renglones(d.visita.toUpperCase(), W * .73, H * .3 + 230, 420, 46, 900); x.globalAlpha = 1;
      const s = rebote(tramo(lt, .45, .45)); x.save(); x.translate(W / 2, H * .55); x.scale(.4 + .6 * s, .4 + .6 * s); x.globalAlpha = cl(s * 2);
      x.save(); x.transform(1, 0, -.2, 1, 0, 0); x.fillStyle = "rgba(0,0,0,.4)"; x.fillRect(-370, -150, 760, 330); x.fillStyle = NEG; x.fillRect(-380, -170, 760, 330); x.fillStyle = NAR; x.fillRect(-380, 140, 760, 20); x.restore();
      const kk = tramo(lt, .6, .7); tres(`${Math.round(d.gl * p3(kk))}  -  ${Math.round(d.gv * p3(kk))}`, 0, -10, 250, 100, BL, 14); x.restore(); x.globalAlpha = 1; // cada número cuenta desde cero
      etiqueta(e.chico, W / 2, H * .55 + 260, tramo(lt, .9, .4), AZ, BL, 44);
    },
    fecha(e, lt, i) {
      fondo(i, e, lt); const a = tramo(lt, 0, .45), t = e.grande.toUpperCase();
      x.save(); x.translate(0, H * .44); x.rotate(-.06); x.fillStyle = "rgba(0,0,0,.35)"; x.fillRect(-40, -150, (W + 120) * p5(a), 340); x.fillStyle = NEG; x.fillRect(-60, -170, (W + 120) * p5(a), 340);
      x.save(); x.beginPath(); x.rect(-60, -170, (W + 120) * p5(a), 340); x.clip(); tres(t, W / 2 + (1 - p5(a)) * 200, 0, cabe(t, W * .9, 220), 75, BL, 12); x.restore(); x.restore();
      etiqueta(e.chico, W / 2, H * .44 + 280, tramo(lt, .4, .4));
      franjas(W / 2 - 230, H * .44 - 290, 300, tramo(lt, .3, .5));
    },
    duelo(e, lt, i) {
      fondo(i, e, lt); const d = e.datos, A = quien(d.local), B = quien(d.visita), a = p5(tramo(lt, 0, .45));
      insignia(A, W * .3 - (1 - a) * 500, H * .26, 150); insignia(B, W * .7 + (1 - a) * 500, H * .5, 150);
      x.globalAlpha = p5(tramo(lt, .25, .3)); renglones(d.local.toUpperCase(), W * .3, H * .26 + 230, 460, 52, 900); renglones(d.visita.toUpperCase(), W * .7, H * .5 + 230, 460, 52, 900); x.globalAlpha = 1;
      const s = rebote(tramo(lt, .35, .4)); x.save(); x.translate(W / 2, H * .38); x.scale(2.2 - 1.2 * s, 2.2 - 1.2 * s); x.globalAlpha = cl(s * 2); tres("VS.", 0, 0, 260, 100, NAR, 14); x.restore(); x.globalAlpha = 1;
      etiqueta(e.chico, W / 2, H * .7, tramo(lt, .7, .4), BL, NEG, 46);
    },
    cierre(e, lt, i) {
      fondo(i, e, lt); x.fillStyle = "rgba(5,8,26,.45)"; x.fillRect(0, 0, W, H);
      // el escudo llega girando, con un destello detrás
      const a = tramo(lt, .05, .7), gir = Math.cos((1 - p5(a)) * Math.PI * 2);
      const rg = x.createRadialGradient(W / 2, H * .36, 10, W / 2, H * .36, 600); rg.addColorStop(0, `rgba(255,140,40,${.55 * p5(a)})`); rg.addColorStop(1, "rgba(255,140,40,0)"); x.fillStyle = rg; x.fillRect(0, 0, W, H);
      if (escudo) { const s = 600 * (.6 + .4 * rebote(a)); x.save(); x.translate(W / 2, H * .36); x.scale(Math.max(.04, Math.abs(gir)), 1); x.globalAlpha = cl(a * 3); x.drawImage(escudo, -s / 2, -s / 2, s, s); x.restore(); x.globalAlpha = 1; }
      franjas(W / 2 - 230, H * .36 + 345, 300, tramo(lt, .5, .5));
      etiqueta("En la página de tu liga", W / 2, H * .36 + 470, tramo(lt, .6, .4), NAR, NEG, 50);
      x.globalAlpha = p5(tramo(lt, 1.1, .5)); renglones(e.chico, W / 2, H * .36 + 610, W * .82, 50, 800, BL); x.globalAlpha = 1;
    },
  };

  function dibujar(t) {
    x.fillStyle = NEG; x.fillRect(0, 0, W, H);
    const i = Math.max(0, E.findIndex((e) => t >= e.desde && t < e.desde + e.dura)), e = E[i] || E[E.length - 1], lt = t - e.desde;
    detras = e.tipo === "cierre" ? "" : e.tipo === "golpe" ? String(e.grande || "").split(/\s+/).pop().toUpperCase() : String(e.chico || "").split("·")[0].trim().toUpperCase();
    // cámara viva: golpe de zoom al entrar, temblor corto, se acerca poco a poco y se mece
    const punch = 1 + .14 * (1 - p5(tramo(lt, 0, .35))), z = punch * (1 + .06 * cl(lt / e.dura)), mx = Math.sin(lt * 1.3 + i) * 8, sac = lt < .18 ? (ruido(Math.floor(t * 60)) - .5) * 18 : 0;
    x.save(); x.translate(W / 2 + mx + sac, H * .45 + sac * .6); x.scale(z, z); x.translate(-W / 2, -H * .45);
    (PIEZA[e.tipo] || PIEZA.golpe)(e, lt, i);
    x.restore();
    if (e.tipo !== "cierre") cintilla(e, lt);
    if (i > 0 && lt < .07) { x.fillStyle = "rgba(255,255,255,.35)"; x.fillRect(0, 0, W, H); } // golpe de luz al cortar
    const ciclo = (lt % 2.4) / .6; if (lt > .6 && ciclo < 1) { const gx = -300 + (W + 600) * p3(ciclo), gg = x.createLinearGradient(gx - 140, 0, gx + 140, 0); gg.addColorStop(0, "rgba(255,255,255,0)"); gg.addColorStop(.5, "rgba(255,255,255,.12)"); gg.addColorStop(1, "rgba(255,255,255,0)"); x.save(); x.transform(1, 0, -.3, 1, 0, 0); x.fillStyle = gg; x.fillRect(0, 0, W * 1.6, H); x.restore(); }
    const sig = E[i + 1]; if (sig) corte((t - (sig.desde - .3)) / .62); if (i > 0 && lt < .32) corte((lt + .3) / .62);
    if (t > total - .5) { x.fillStyle = `rgba(0,0,0,${cl((t - (total - .5)) / .5)})`; x.fillRect(0, 0, W, H); }
  }
  return { lienzo: c, dibujar, total };
}
