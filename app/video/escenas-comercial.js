// Cómo se ve un comercial de la liga (app/video/comercial.js): diseño propio, con la energía de un comercial deportivo de televisión
// y los colores y el escudo de la liga. Nada de marcas, logos, cortinillas ni imágenes de otras televisoras.
// Piezas: letras gigantes que entran barridas, cortes con bloques de color, cifras que cuentan, tarjetas de partido y cierre con el escudo.
// Misma forma que escenas-reforma.js: preparar(L, E, tamaño) → { lienzo, dibujar(t) }.
import { escudoDe } from "../reforma/escudos.js";

const U = (f) => new URL(f, import.meta.url).href;
const imagen = (src) => new Promise((ok) => { if (!src) return ok(null); const i = new Image(); i.crossOrigin = "anonymous"; i.decoding = "async"; i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
const F = (peso, px, it = true, ancho = 100) => `${it ? "italic " : ""}${peso} ${ancho > 100 ? "expanded " : ancho < 100 ? "condensed " : ""}${Math.round(px)}px Archivo, "Arial Black", Arial, sans-serif`;
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const p3 = (t) => 1 - Math.pow(1 - cl(t), 3);
const p5 = (t) => 1 - Math.pow(1 - cl(t), 5);
const tramo = (lt, desde, dura) => cl((lt - desde) / dura);
const ruido = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

export async function preparar(L, Ts, E, { ancho = 1080, alto = 1920 } = {}) {
  const css = getComputedStyle(document.documentElement), v = (n, d) => (css.getPropertyValue(n) || d).trim() || d;
  const AZ = v("--azul", (L && L.color) || "#0018d6"), NAR = v("--naranja", "#ff7800"), ROJO = "#ff3b1f", NEG = "#05081a", BL = "#ffffff";
  const T0 = (n) => Ts.find((T) => (T.equipos || []).some((e) => (e.nombre || e) === n)) || null;
  const equipos = new Map(), quien = (n) => { if (!equipos.has(n)) equipos.set(n, { ...escudoDe(T0(n), n), img: null }); return equipos.get(n); };
  E.forEach((e) => { const d = e.datos || {}; [d.local, d.visita, d.equipo].filter(Boolean).forEach(quien); });
  const [fondo, pasto, escudo] = await Promise.all([imagen(U("../../img/entrada/dron.webp")), imagen(U("../../img/entrada/pasto.webp")), imagen(U("../../img/marca/escudo.png")),
    ...[...equipos.values()].map(async (q) => { q.img = await imagen(q.foto); })]);
  if (document.fonts && document.fonts.load) await Promise.all([F(900, 200, true, 75), F(900, 120, true, 125), F(800, 50), F(700, 36, false)].map((f) => document.fonts.load(f, "ÁÑ09ab").catch(() => 0)));

  const c = document.createElement("canvas"); c.width = ancho; c.height = alto;
  const x = c.getContext("2d", { alpha: false }), k = ancho / 1080; x.scale(k, k); x.textBaseline = "middle";
  const W = 1080, H = 1920;
  const total = E.reduce((s, e) => Math.max(s, e.desde + e.dura), 0) || 1;
  // Cada escena con su color de fondo, para que el corte se sienta.
  const PALETA = [[AZ, NEG], [NAR, ROJO], [NEG, AZ], [ROJO, NAR], [AZ, "#000a6e"]];

  const mide = (t, f) => { x.font = f; return x.measureText(t).width; };
  // Letra que llena el ancho: se achica hasta caber (o se deja salir a propósito si «sale»).
  function gigante(t, cx, cy, maxW, px, ancho = 75, sale = false) {
    let p = px; if (!sale) while (p > 40 && mide(t, F(900, p, true, ancho)) > maxW) p -= 2; x.font = F(900, p, true, ancho); x.textAlign = "center"; x.fillText(t, cx, cy); return p;
  }
  function renglones(t, cx, cy, maxW, px, peso = 800, color = BL, it = true) {
    const ws = String(t).split(/\s+/), ls = []; let l = "";
    x.font = F(peso, px, it); ws.forEach((w) => { const n = l ? l + " " + w : w; if (x.measureText(n).width > maxW && l) { ls.push(l); l = w; } else l = n; }); if (l) ls.push(l);
    x.fillStyle = color; x.textAlign = "center"; ls.forEach((s, i) => x.fillText(s, cx, cy + (i - (ls.length - 1) / 2) * px * 1.18)); return ls.length;
  }
  let detras = "";
  function fondoDe(i, lt, foto = fondo) {
    const [a, b] = PALETA[i % PALETA.length];
    if (foto) { const s = 1.12 + .05 * lt / 4, w = 1080 * s, h = w * foto.height / foto.width; x.drawImage(foto, (W - w) / 2 - lt * 6, (H - Math.max(h, H * s)) / 2, w, Math.max(h, H * s)); }
    else { x.fillStyle = NEG; x.fillRect(0, 0, W, H); }
    const g = x.createLinearGradient(0, 0, W * .4, H); g.addColorStop(0, a); g.addColorStop(1, b); x.globalAlpha = .86; x.fillStyle = g; x.fillRect(0, 0, W, H); x.globalAlpha = 1;
    fantasma(detras, lt);
    // líneas de velocidad
    x.save(); x.globalAlpha = .12; x.fillStyle = BL; for (let n = 0; n < 14; n++) { const y = ruido(n + i * 9) * H, w = 200 + ruido(n * 3 + i) * 700, xx = ((ruido(n * 7) * W + lt * (900 + n * 40)) % (W + w)) - w; x.fillRect(xx, y, w, 3 + ruido(n) * 5); } x.restore();
  }
  // Las tres franjas de la liga, como firma
  function franjas(x0, y0, w, a = 1) { [[NAR, 0], [BL, 1], [AZ, 2]].forEach(([col, n]) => { x.fillStyle = col; x.save(); x.translate(x0 + n * (w * .36), y0); x.transform(1, 0, -.35, 1, 0, 0); x.fillRect(0, 0, w * .3 * p5(a - n * .12), 22); x.restore(); }); }
  // Corte: bloques de color que barren la pantalla (entran y salen en 0.5 s)
  function corte(q) {
    if (q <= 0 || q >= 1) return; const cols = [NAR, BL, AZ, ROJO, NEG, NAR];
    for (let n = 0; n < 6; n++) {
      const y = n * H / 6, d = n * .06, a = cl((q - d) / .5), b = cl((q - d - .32) / .5), x1 = W * p3(a), x0 = W * p3(b);
      x.fillStyle = cols[n]; x.fillRect(x0 - 40, y - 2, Math.max(0, x1 - x0) + 80, H / 6 + 4);
    }
  }
  function insignia(q, cx, cy, r) {
    x.save(); x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fillStyle = q.fondo || AZ; x.fill(); x.lineWidth = 8; x.strokeStyle = BL; x.stroke(); x.clip();
    if (q.img) x.drawImage(q.img, cx - r, cy - r, 2 * r, 2 * r); else { x.fillStyle = q.letra || BL; x.textAlign = "center"; x.font = F(900, r * .75); x.fillText(q.iniciales || "", cx, cy + 4); } x.restore();
  }
  // El letrero de la parte de abajo, como en la tele: la liga y lo que se cuenta
  function cintilla(e, lt) {
    const y = H - 250, a = p5(tramo(lt, .1, .5));
    x.fillStyle = NEG; x.globalAlpha = .9; x.fillRect(0, y, W * a, 120); x.globalAlpha = 1; x.fillStyle = NAR; x.fillRect(0, y, 18, 120);
    if (escudo) x.drawImage(escudo, 40, y + 14, 92, 92);
    x.fillStyle = BL; x.textAlign = "left"; x.font = F(800, 40, false); x.fillText((L.nombre || "").toUpperCase(), 156, y + 44); x.font = F(600, 30, false); x.fillStyle = "rgba(255,255,255,.78)"; x.fillText(e.chico && e.tipo !== "golpe" ? e.chico : L.temporada || "", 156, y + 86);
  }

  // Palabra gigante de fondo, cortada por los bordes y apenas visible, que se desliza: llena la pantalla vertical.
  function fantasma(t, lt) {
    if (!t) return; x.save(); x.globalAlpha = .09; x.fillStyle = BL; x.translate(W / 2 + 120 - lt * 50, H * .8); x.rotate(-.08);
    x.font = F(900, 330, true, 75); x.textAlign = "center"; x.fillText(t, 0, 0); x.fillText(t, 260, 330); x.restore();
  }
  const PIEZA = {
    golpe(e, lt, i) {
      fondoDe(i, lt); const a = tramo(lt, 0, .55), dx = (1 - p5(a)) * W * 1.1;
      x.save(); x.translate(dx, 0); x.fillStyle = "rgba(0,0,0,.25)"; gigante(e.grande, W / 2 + 14, H * .45 + 14, W * .94, 250); x.fillStyle = BL; gigante(e.grande, W / 2, H * .45, W * .94, 250);
      for (let n = 1; n <= 3 && a < 1; n++) { x.globalAlpha = .18 / n; gigante(e.grande, W / 2 + n * 60 * (1 - a), H * .45, W * .94, 250); } x.globalAlpha = 1; x.restore();
      franjas(W / 2 - 230, H * .45 + 170, 300, tramo(lt, .35, .6));
      const b = p5(tramo(lt, .5, .5)); x.globalAlpha = b; renglones(e.chico, W / 2, H * .45 + 290, W * .8, 66, 800, BL); x.globalAlpha = 1;
    },
    dato(e, lt, i) {
      fondoDe(i, lt, pasto); const n = +e.grande, a = p3(tramo(lt, .2, 1.2)), v = isFinite(n) ? Math.round(n * a) : e.grande;
      x.fillStyle = BL; x.save(); x.translate(0, (1 - p5(tramo(lt, 0, .5))) * 300); gigante(String(v), W / 2, H * .45, W * .9, 520, 75); x.restore();
      x.save(); x.translate(W / 2, H * .45 + 300); x.transform(1, 0, -.25, 1, 0, 0); const w = Math.min(W * .9, mide(e.chico.toUpperCase(), F(900, 64, true, 110)) + 80) * p5(tramo(lt, .45, .45));
      x.fillStyle = NAR; x.fillRect(-w / 2, -50, w, 100); x.restore(); if (lt > .7) { x.fillStyle = NEG; x.font = F(900, 64, true, 110); let p = 64; while (p > 30 && mide(e.chico.toUpperCase(), F(900, p, true, 110)) > W * .84) p -= 2; x.font = F(900, p, true, 110); x.textAlign = "center"; x.fillText(e.chico.toUpperCase(), W / 2, H * .45 + 303); }
    },
    goleador(e, lt, i) { PIEZA.dato(e, lt, i); const q = equipos.get(e.datos.equipo); if (q) { const a = p5(tramo(lt, .3, .5)); insignia(q, W / 2, H * .45 - 380 + (1 - a) * -200, 110); } x.globalAlpha = p5(tramo(lt, .8, .4)); renglones("GOLES", W / 2, H * .45 + 420, W * .8, 70, 900, BL); x.globalAlpha = 1; },
    marcador(e, lt, i) {
      fondoDe(i, lt); const d = e.datos, A = quien(d.local), B = quien(d.visita), a = p5(tramo(lt, 0, .5)), b = p5(tramo(lt, .15, .5));
      insignia(A, W * .27 - (1 - a) * 600, H * .36, 140); insignia(B, W * .73 + (1 - b) * 600, H * .36, 140);
      x.fillStyle = BL; renglones(d.local.toUpperCase(), W * .27, H * .36 + 210, 420, 46, 900); renglones(d.visita.toUpperCase(), W * .73, H * .36 + 210, 420, 46, 900);
      const s = p5(tramo(lt, .45, .45)); x.save(); x.translate(W / 2, H * .6); x.scale(.6 + .4 * s, .6 + .4 * s); x.globalAlpha = s;
      x.save(); x.transform(1, 0, -.2, 1, 0, 0); x.fillStyle = NEG; x.fillRect(-380, -170, 760, 340); x.fillStyle = NAR; x.fillRect(-380, 150, 760, 20); x.restore();
      x.fillStyle = BL; gigante(`${d.gl}  -  ${d.gv}`, 0, 0, 700, 260, 100); x.restore(); x.globalAlpha = 1;
    },
    fecha(e, lt, i) {
      fondoDe(i, lt); const a = tramo(lt, 0, .5);
      x.save(); x.translate(0, H * .46); x.rotate(-.06); x.fillStyle = NEG; x.fillRect(-60, -170, (W + 120) * p5(a), 340); x.fillStyle = BL; x.save(); x.beginPath(); x.rect(-60, -170, (W + 120) * p5(a), 340); x.clip(); gigante(e.grande, W / 2, 0, W * .92, 230, 75); x.restore(); x.restore();
      x.globalAlpha = p5(tramo(lt, .4, .5)); x.save(); x.translate(W / 2, H * .46 + 280); x.transform(1, 0, -.25, 1, 0, 0); x.fillStyle = NAR; x.fillRect(-W * .38, -48, W * .76, 96); x.restore();
      x.fillStyle = NEG; x.font = F(900, 56, true, 110); x.textAlign = "center"; x.fillText(e.chico.toUpperCase(), W / 2, H * .46 + 283); x.globalAlpha = 1;
      franjas(W / 2 - 230, H * .46 - 300, 300, tramo(lt, .3, .6));
    },
    duelo(e, lt, i) {
      fondoDe(i, lt); const d = e.datos, A = quien(d.local), B = quien(d.visita), a = p5(tramo(lt, 0, .5));
      x.save(); x.fillStyle = "rgba(0,0,0,.35)"; x.beginPath(); x.moveTo(0, 0); x.lineTo(W * .62, 0); x.lineTo(W * .38, H); x.lineTo(0, H); x.fill(); x.restore();
      insignia(A, W * .3 - (1 - a) * 500, H * .27, 160); insignia(B, W * .7 + (1 - a) * 500, H * .52, 160);
      x.fillStyle = BL; renglones(d.local.toUpperCase(), W * .3, H * .27 + 230, 460, 52, 900); renglones(d.visita.toUpperCase(), W * .7, H * .52 + 230, 460, 52, 900);
      const s = p5(tramo(lt, .35, .4)); x.save(); x.translate(W / 2, H * .46); x.scale(2 - s, 2 - s); x.globalAlpha = s; x.fillStyle = NAR; gigante("VS.", 0, 0, 500, 260, 100); x.restore(); x.globalAlpha = 1;
      x.globalAlpha = p5(tramo(lt, .7, .4)); renglones(e.chico.toUpperCase(), W / 2, H * .7, W * .86, 50, 900, BL); x.globalAlpha = 1;
    },
    cierre(e, lt, i) {
      x.fillStyle = NEG; x.fillRect(0, 0, W, H); const g = x.createRadialGradient(W / 2, H * .38, 20, W / 2, H * .38, W); g.addColorStop(0, "rgba(0,24,214,.65)"); g.addColorStop(1, "rgba(0,24,214,0)"); x.fillStyle = g; x.fillRect(0, 0, W, H);
      const corte2 = e.dura * .52; // primero lo que hay en la página, después el escudo con el lema (como lo va diciendo la voz)
      if (lt < corte2) {
        ["PARTIDOS", "TABLA", "GOLEADORES"].forEach((w, n) => { const a = p5(tramo(lt, .15 + n * .45, .4)); x.save(); x.translate((1 - a) * (n % 2 ? -W : W), 0); x.fillStyle = n === 1 ? NAR : BL; gigante(w, W / 2, H * .3 + n * 230, W * .88, 210, 75); x.restore(); });
        x.globalAlpha = p5(tramo(lt, 1.6, .4)); x.save(); x.translate(W / 2, H * .3 + 720); x.transform(1, 0, -.25, 1, 0, 0); x.fillStyle = AZ; x.fillRect(-W * .42, -50, W * .84, 100); x.restore();
        x.fillStyle = BL; x.font = F(900, 50, true, 110); x.textAlign = "center"; x.fillText("EN LA PÁGINA DE TU LIGA", W / 2, H * .3 + 723); x.globalAlpha = 1;
        return;
      }
      const l2 = lt - corte2, a = p5(tramo(l2, 0, .6)); if (escudo) { const s2 = 560 * (.7 + .3 * a); x.globalAlpha = a; x.drawImage(escudo, W / 2 - s2 / 2, H * .36 - s2 / 2, s2, s2); x.globalAlpha = 1; }
      franjas(W / 2 - 230, H * .36 + 330, 300, tramo(l2, .3, .6));
      x.globalAlpha = p5(tramo(l2, .5, .5)); renglones(e.chico, W / 2, H * .36 + 470, W * .82, 54, 800, BL); x.globalAlpha = 1;
    },
  };

  function dibujar(t) {
    x.fillStyle = NEG; x.fillRect(0, 0, W, H);
    const i = Math.max(0, E.findIndex((e) => t >= e.desde && t < e.desde + e.dura)), e = E[i] || E[E.length - 1], lt = t - e.desde;
    detras = e.tipo !== "cierre" && e.tipo !== "golpe" ? String(e.chico || "").split("·")[0].trim().toUpperCase() : "";
    // cámara que nunca se queda quieta: se acerca poco a poco durante la escena y se mece apenas
    const z = 1 + .07 * cl(lt / e.dura), mx = Math.sin(lt * 1.3 + i) * 8;
    x.save(); x.translate(W / 2 + mx, H * .45); x.scale(z, z); x.translate(-W / 2, -H * .45);
    (PIEZA[e.tipo] || PIEZA.golpe)(e, lt, i);
    x.restore();
    if (e.tipo !== "cierre") cintilla(e, lt);
    // el corte con bloques: termina de tapar justo en el cambio de escena y destapa la siguiente
    const sig = E[i + 1]; if (sig) corte((t - (sig.desde - .38)) / .8); if (i > 0 && lt < .42) corte((lt + .38) / .8);
    // brillo que cruza al entrar cada escena
    // destellos que cruzan cada 2.4 s, para que las escenas largas sigan vivas
    const ciclo = (lt % 2.4) / .6; if (lt > .6 && ciclo < 1) { const gx = -300 + (W + 600) * p3(ciclo), gg = x.createLinearGradient(gx - 140, 0, gx + 140, 0); gg.addColorStop(0, "rgba(255,255,255,0)"); gg.addColorStop(.5, "rgba(255,255,255,.12)"); gg.addColorStop(1, "rgba(255,255,255,0)"); x.save(); x.transform(1, 0, -.3, 1, 0, 0); x.fillStyle = gg; x.fillRect(0, 0, W * 1.6, H); x.restore(); }
    if (lt < .5) { const gx = -400 + (W + 800) * p3(lt / .5), gg = x.createLinearGradient(gx - 200, 0, gx + 200, 0); gg.addColorStop(0, "rgba(255,255,255,0)"); gg.addColorStop(.5, "rgba(255,255,255,.22)"); gg.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = gg; x.fillRect(0, 0, W, H); }
    if (t > total - .6) { x.fillStyle = `rgba(0,0,0,${cl((t - (total - .6)) / .6)})`; x.fillRect(0, 0, W, H); }
  }
  return { lienzo: c, dibujar, total };
}
