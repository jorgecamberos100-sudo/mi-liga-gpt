// El dibujo del video, cuadro por cuadro, en un lienzo vertical. Estilo de resumen de televisión con los colores del escudo de la liga.
// Todo se dibuja con los datos del resumen (datos.js) y las frases del guion (guion.js). Medidas pensadas en 1080 x 1920; se escala solo.
import { escudoDe } from "../reforma/escudos.js";
import { ZONA, MARCA, LIGA } from "../config.js";

const U = (f) => new URL(f, import.meta.url).href;
const imagen = (src) => new Promise((ok) => { if (!src) return ok(null); const i = new Image(); i.crossOrigin = "anonymous"; i.decoding = "async"; i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
const F = (peso, px, ancho = 100, it = false) => `${it ? "italic " : ""}${peso} ${ancho !== 100 ? (ancho > 100 ? "expanded " : "condensed ") : ""}${px}px Archivo, "Arial Black", Arial, sans-serif`;
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const sale = (t) => 1 - Math.pow(1 - cl(t), 3); // frena al llegar
const rebota = (t) => { t = cl(t); const c = 1.5; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
const entra = (lt, desde, dura = .5) => cl((lt - desde) / dura);

export async function preparar(R, E, { ancho = 1080, alto = 1920 } = {}) {
  const css = getComputedStyle(document.documentElement), AZ = (css.getPropertyValue("--azul") || MARCA.colores.principal).trim() || MARCA.colores.principal, AZ3 = (css.getPropertyValue("--azul-3") || "#2038ff").trim() || "#2038ff", NAR = (css.getPropertyValue("--naranja") || MARCA.colores.acento).trim() || MARCA.colores.acento, OSC = "#04061a";
  const equipos = new Map();
  const quien = (T, n) => { const k = T.id + "|" + n; if (!equipos.has(k)) equipos.set(k, { ...escudoDe(T, n), img: null }); return equipos.get(k); };
  E.forEach((e) => { const d = e.datos; (d.bloque ? d.bloque.partidos : []).forEach((p) => { quien(d.bloque.T, p.local); quien(d.bloque.T, p.visita); }); (d.goleo || []).forEach((x) => quien(x.T, x.equipo)); (d.lideres || []).forEach((x) => quien(x.T, x.equipo)); if (d.ultimo) quien(d.ultimo.T, d.ultimo.equipo); (d.proximos || []).forEach((p) => { quien(p.T, p.local); quien(p.T, p.visita); }); });
  const [fondo, escudo] = await Promise.all([imagen(U("../../img/entrada/aerea.webp")), imagen(LIGA.carpeta + "img/escudo.png"), ...[...equipos.values()].map(async (q) => { q.img = await imagen(q.foto); })]);
  if (document.fonts && document.fonts.load) await Promise.all([F(900, 80, 125, true), F(800, 40), F(700, 40), F(600, 30)].map((f) => document.fonts.load(f, "ÁÑ09ab").catch(() => 0)));

  const c = document.createElement("canvas"); c.width = ancho; c.height = alto;
  const x = c.getContext("2d", { alpha: false }), k = ancho / 1080; x.scale(k, k); x.textBaseline = "middle";
  const W = 1080, H = 1920 * (alto / ancho) / (1920 / 1080);

  // ---------- piezas ----------
  function cabe(t, cx, cy, maxW, px, peso = 900, ancho2 = 100, it = true, al = "center", renglones = 2) {
    t = String(t || ""); x.textAlign = al; let p = px; const mide = (s, q) => { x.font = F(peso, q, ancho2, it); return x.measureText(s).width; };
    while (p > px * .7 && mide(t, p) > maxW) p -= 2;
    if (mide(t, p) <= maxW || renglones < 2 || !/\s/.test(t)) { while (p > 12 && mide(t, p) > maxW) p -= 2; x.fillText(t, cx, cy); return p; }
    const w = t.split(/\s+/); let mejor = 1, dif = 1e9; for (let i = 1; i < w.length; i++) { const d = Math.max(mide(w.slice(0, i).join(" "), p), mide(w.slice(i).join(" "), p)); if (d < dif) { dif = d; mejor = i; } }
    const a = w.slice(0, mejor).join(" "), b = w.slice(mejor).join(" "); while (p > 12 && Math.max(mide(a, p), mide(b, p)) > maxW) p -= 2;
    x.font = F(peso, p, ancho2, it); x.fillText(a, cx, cy - p * .55); x.fillText(b, cx, cy + p * .58); return p;
  }
  const corte = (x0, y0, w, h, e = 26) => { x.beginPath(); x.moveTo(x0, y0); x.lineTo(x0 + w - e, y0); x.lineTo(x0 + w, y0 + e); x.lineTo(x0 + w, y0 + h); x.lineTo(x0, y0 + h); x.closePath(); };
  const sesgo = (x0, y0, w, h, s = 16) => { x.beginPath(); x.moveTo(x0 + s, y0); x.lineTo(x0 + w, y0); x.lineTo(x0 + w - s, y0 + h); x.lineTo(x0, y0 + h); x.closePath(); };
  function etiqueta(t, cx, cy, px = 38, fondo2 = NAR, color = "#0a0a0a") {
    x.font = F(900, px, 118, true); const w = Math.min(W - 120, x.measureText(t).width + px * 1.4), h = px * 1.6;
    x.fillStyle = fondo2; sesgo(cx - w / 2, cy - h / 2, w, h, px * .42); x.fill(); x.fillStyle = color; cabe(t, cx, cy + 2, w - px, px, 900, 118, true);
  }
  function parche(q, cx, cy, h) {
    if (q.img) { const kk = Math.min(h * .92 / q.img.width, h / q.img.height); return x.drawImage(q.img, cx - q.img.width * kk / 2, cy - q.img.height * kk / 2, q.img.width * kk, q.img.height * kk); }
    const w = h * .84, l = cx - w / 2, t = cy - h / 2; x.save(); x.shadowColor = "rgba(0,0,0,.45)"; x.shadowBlur = h * .12; x.shadowOffsetY = h * .04;
    x.fillStyle = q.fondo; x.beginPath(); x.moveTo(l, t + h * .12); x.lineTo(cx, t); x.lineTo(l + w, t + h * .12); x.lineTo(l + w, t + h * .62); x.quadraticCurveTo(l + w * .92, t + h * .84, cx, t + h); x.quadraticCurveTo(l + w * .08, t + h * .84, l, t + h * .62); x.closePath(); x.fill(); x.restore();
    x.strokeStyle = "rgba(255,255,255,.35)"; x.lineWidth = Math.max(2, h * .025); x.stroke(); x.fillStyle = q.letra; x.textAlign = "center"; x.font = F(900, h * .36, 100, true); x.fillText(q.iniciales, cx, cy - h * .03);
  }
  function franjas(x0, y0, h, ancho3 = 1, alfa = 1) { // las tres franjas del escudo, en diagonal
    x.save(); x.globalAlpha = alfa; const d = h * .34; [[NAR, 0, 62], ["#fff", 76, 40], [AZ3, 130, 160]].forEach(([col, o, w]) => { x.fillStyle = col; x.beginPath(); x.moveTo(x0 + o * ancho3 + d, y0); x.lineTo(x0 + (o + w) * ancho3 + d, y0); x.lineTo(x0 + (o + w) * ancho3, y0 + h); x.lineTo(x0 + o * ancho3, y0 + h); x.fill(); }); x.restore();
  }
  function fondoDe(t) {
    x.fillStyle = OSC; x.fillRect(0, 0, W, H);
    if (fondo) { const s = Math.max(W / fondo.width, H / fondo.height) * (1.22 + .05 * Math.sin(t * .11)), dx = Math.sin(t * .07) * 40, dy = Math.cos(t * .05) * 60; x.globalAlpha = .55; x.drawImage(fondo, (W - fondo.width * s) / 2 + dx, (H - fondo.height * s) / 2 + dy, fondo.width * s, fondo.height * s); x.globalAlpha = 1; }
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "rgba(0,24,214,.86)"); g.addColorStop(.38, "rgba(4,6,26,.72)"); g.addColorStop(1, "rgba(4,6,26,.96)"); x.fillStyle = g; x.fillRect(0, 0, W, H);
    // un brillo que cruza despacio
    const b = ((t * .09) % 1.6) - .3, gb = x.createLinearGradient(W * b - 300, 0, W * b + 300, H * .4); gb.addColorStop(0, "rgba(255,255,255,0)"); gb.addColorStop(.5, "rgba(255,255,255,.07)"); gb.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = gb; x.fillRect(0, 0, W, H);
    franjas(W - 150, 0, 230, .8, .95);
  }
  function encabezado(e) {
    if (escudo) { const h = 110, w = h * escudo.width / escudo.height; x.drawImage(escudo, 58, 64, w, h); }
    x.fillStyle = "#fff"; x.textAlign = "left"; x.font = F(900, 34, 120, true); x.fillText(R.liga.nombre.toUpperCase(), 196, 100);
    x.fillStyle = "rgba(255,255,255,.8)"; x.font = F(700, 28); x.fillText([R.una ? R.categoria : "", R.jornada].filter(Boolean).join(" · "), 196, 142);
  }
  // Lo que se dice, escrito abajo: ayuda a quien ve el video sin sonido.
  function subtitulo(e, lt) {
    if (!e.trozos) { x.font = F(700, 40); e.trozos = []; let r = ""; String(e.texto).split(/\s+/).forEach((w) => { const s = (r + " " + w).trim(); if (x.measureText(s).width > W - 200 && r) { e.trozos.push(r); r = w; } else r = s; }); if (r) e.trozos.push(r); const ps = []; for (let i = 0; i < e.trozos.length; i += 2) ps.push(e.trozos.slice(i, i + 2)); e.pares = ps; e.pesos = ps.map((p) => p.join(" ").length); }
    const v0 = e.voz ? e.voz.desde : .15, vd = e.voz ? e.voz.dura : e.dura - .3, tt = cl((lt - v0) / vd, 0, .999), total = e.pesos.reduce((a, b) => a + b, 0); let acc = 0, i = 0;
    for (; i < e.pares.length; i++) { acc += e.pesos[i] / total; if (tt < acc) break; }
    const par = e.pares[Math.min(i, e.pares.length - 1)]; if (!par || lt < v0 - .1 || lt > e.dura - .15) return;
    const y = H - 250, h = par.length * 54 + 34; x.fillStyle = "rgba(4,6,26,.78)"; corte(70, y - h / 2, W - 140, h, 20); x.fill(); x.fillStyle = NAR; x.fillRect(70, y - h / 2, 8, h);
    x.fillStyle = "#fff"; x.textAlign = "center"; x.font = F(700, 40); par.forEach((s, j) => x.fillText(s, W / 2, y - (par.length - 1) * 27 + j * 54));
  }
  function titulo(t, sub, lt) {
    const a = sale(entra(lt, 0, .45)); x.save(); x.globalAlpha = a; x.translate((1 - a) * -80, 0);
    x.fillStyle = "#fff"; x.textAlign = "left"; cabe(t, 64, 310, W - 160, 112, 900, 122, true, "left", 1); x.restore();
    if (sub) { const b = sale(entra(lt, .15, .4)); x.save(); x.globalAlpha = b; x.font = F(900, 34, 118, true); const w = Math.min(W - 128, x.measureText(sub.toUpperCase()).width + 52); x.fillStyle = NAR; sesgo(64, 386, w, 58, 22); x.fill(); x.fillStyle = "#0a0a0a"; x.textAlign = "left"; cabe(sub.toUpperCase(), 64 + 30, 417, w - 52, 34, 900, 118, true, "left", 1); x.restore(); }
  }

  // ---------- escenas ----------
  const ESC = {
    portada(e, lt) {
      const a = rebota(entra(lt, .1, .8)), h = 560 * (.55 + .45 * a);
      x.save(); x.globalAlpha = cl(lt / .3); const g = x.createRadialGradient(W / 2, 780, 40, W / 2, 780, 520); g.addColorStop(0, "rgba(32,56,255,.55)"); g.addColorStop(1, "rgba(32,56,255,0)"); x.fillStyle = g; x.fillRect(0, 200, W, 1200);
      x.strokeStyle = "rgba(255,255,255,.18)"; x.lineWidth = 3; for (let i = 0; i < 3; i++) { const r = 300 + i * 70 + (lt * 40 % 70); x.globalAlpha = .35 * (1 - i / 3); x.beginPath(); x.arc(W / 2, 780, r, 0, 7); x.stroke(); } x.restore();
      if (escudo) { const w = h * escudo.width / escudo.height; x.save(); x.shadowColor = "rgba(0,0,0,.6)"; x.shadowBlur = 50; x.drawImage(escudo, W / 2 - w / 2, 780 - h / 2, w, h); x.restore(); }
      const b = sale(entra(lt, .55, .5)); x.save(); x.globalAlpha = b; x.translate((1 - b) * -120, 0); x.fillStyle = "#fff"; cabe("RESUMEN", W / 2, 1190, W - 120, 168, 900, 125, true, "center", 1); x.fillStyle = NAR; cabe("DE LA JORNADA", W / 2, 1318, W - 160, 70, 900, 122, true, "center", 1); x.restore();
      const d = sale(entra(lt, .9, .45)); x.save(); x.globalAlpha = d; etiqueta(String(R.jornada).toUpperCase(), W / 2, 1440, 40, "#fff", AZ); x.fillStyle = "rgba(255,255,255,.86)"; x.font = F(700, 36); x.textAlign = "center"; x.fillText([R.categoria, R.liga.temporada].filter(Boolean).join(" · "), W / 2, 1530); x.restore();
    },
    resultados(e, lt) {
      const b = e.datos.bloque, ps = b.partidos, n = ps.length; titulo("RESULTADOS", b.T.nombre + (R.una ? "" : " · " + b.jornada), lt);
      const top = 500, bot = H - 360, rh = Math.min(196, (bot - top) / n), gap = Math.min(18, rh * .1), h = rh - gap;
      ps.forEach((p, i) => {
        const a = sale(entra(lt, .35 + i * .16, .5)), y = top + i * rh, L = quien(b.T, p.local), V = quien(b.T, p.visita), gL = p.gl > p.gv || (p.gl === p.gv && p.pl > p.pv), gV = p.gv > p.gl || (p.gl === p.gv && p.pv > p.pl);
        x.save(); x.globalAlpha = a; x.translate((1 - a) * 260, 0);
        x.fillStyle = "rgba(4,6,26,.74)"; corte(40, y, W - 80, h, 22); x.fill(); x.fillStyle = gL || gV ? NAR : "rgba(255,255,255,.3)"; x.fillRect(40, y, 8, h);
        const cy = y + h / 2, eh = Math.min(h * .72, 116); parche(L, 112, cy, eh); parche(V, W - 112, cy, eh);
        const np = Math.min(40, h * .3); x.fillStyle = gL || (!gL && !gV) ? "#fff" : "rgba(255,255,255,.66)"; cabe(p.local, 180, cy, 270, np, 800, 100, false, "left");
        x.fillStyle = gV || (!gL && !gV) ? "#fff" : "rgba(255,255,255,.66)"; cabe(p.visita, W - 180, cy, 270, np, 800, 100, false, "right");
        const sw = 196, sh = Math.min(h - 18, 108); x.fillStyle = AZ; sesgo(W / 2 - sw / 2, cy - sh / 2, sw, sh, 18); x.fill();
        const fz = Math.min(76, sh * .72); x.font = F(900, fz, 100, true); x.textAlign = "center"; x.fillStyle = gL ? NAR : "#fff"; x.fillText(String(p.gl), W / 2 - 46, cy + 2); x.fillStyle = "rgba(255,255,255,.8)"; x.fillText("-", W / 2, cy); x.fillStyle = gV ? NAR : "#fff"; x.fillText(String(p.gv), W / 2 + 46, cy + 2);
        const nota = p.pl != null ? `${p.pl}-${p.pv} penales` : p.global ? `Global de ida ${p.global}` : ""; if (nota && h > 120) { x.font = F(700, 22); x.fillStyle = "rgba(255,255,255,.78)"; x.fillText(nota, W / 2, cy + sh / 2 + 18); }
        x.restore();
      });
    },
    goleo(e, lt) {
      const gs = e.datos.goleo;
      if (gs.length > 1 && !R.una) { titulo("GOLEO", "Líderes de cada torneo", lt); return filas(gs.map((g) => ({ q: quien(g.T, g.equipo), t1: g.jugador, t2: g.equipo, tag: g.T.nombre, num: g.goles, uni: "GOLES" })), lt); }
      const g = gs[0], q = quien(g.T, g.equipo); titulo("LÍDER DE GOLEO", g.T.nombre, lt);
      const a = rebota(entra(lt, .35, .7)), cx = W / 2, cy = 1030, cw = 660, ch = 900;
      x.save(); x.globalAlpha = cl(lt / .4) * .5; x.translate(cx, cy); x.rotate(lt * .12); for (let i = 0; i < 12; i++) { x.rotate(Math.PI / 6); x.fillStyle = i % 2 ? "rgba(255,120,0,.16)" : "rgba(32,56,255,.2)"; x.beginPath(); x.moveTo(0, 0); x.lineTo(-90, -1100); x.lineTo(90, -1100); x.fill(); } x.restore();
      x.save(); x.translate(cx, cy); x.scale(Math.max(.02, a), 1); x.translate(-cx, -cy);
      x.shadowColor = "rgba(0,0,0,.6)"; x.shadowBlur = 60; x.shadowOffsetY = 20; const gg = x.createLinearGradient(0, cy - ch / 2, 0, cy + ch / 2); gg.addColorStop(0, AZ3); gg.addColorStop(.55, AZ); gg.addColorStop(1, OSC); x.fillStyle = gg; corte(cx - cw / 2, cy - ch / 2, cw, ch, 70); x.fill(); x.shadowColor = "transparent";
      x.strokeStyle = NAR; x.lineWidth = 8; x.stroke(); x.save(); corte(cx - cw / 2, cy - ch / 2, cw, ch, 70); x.clip(); franjas(cx + cw / 2 - 210, cy - ch / 2, 300, .75, .9); x.restore();
      x.fillStyle = NAR; x.textAlign = "center"; x.font = F(900, 300, 100, true); x.fillText(String(g.goles), cx - 20, cy - 200);
      x.fillStyle = "#fff"; x.font = F(900, 52, 122, true); x.fillText("GOLES", cx, cy - 30);
      x.fillStyle = "rgba(255,255,255,.35)"; x.fillRect(cx - 220, cy + 30, 440, 3);
      x.fillStyle = "#fff"; cabe(g.jugador.toUpperCase(), cx, cy + 130, cw - 90, 66, 900, 112, true);
      parche(q, cx - 170, cy + 300, 130); x.fillStyle = "rgba(255,255,255,.9)"; cabe(g.equipo, cx + 40, cy + 300, 340, 40, 800, 100, false, "center");
      x.restore();
    },
    lider(e, lt) {
      const ls = e.datos.lideres, f = ls[0].final;
      if (ls.length > 1 && !R.una) { titulo(f ? "PRIMER LUGAR" : "LÍDERES", f ? "Fase regular" : "Arriba de la tabla", lt); return filas(ls.map((l) => ({ q: quien(l.T, l.equipo), t1: l.equipo, t2: l.pj != null ? `${l.pj} PJ · ${l.g} G · ${l.e} E · ${l.p} P` : "", tag: l.T.nombre, num: l.pts, uni: "PTS" })), lt); }
      const l = ls[0], q = quien(l.T, l.equipo); titulo(f ? "SUPERLÍDER" : "LÍDER", f ? l.T.nombre + " · fase regular" : l.T.nombre, lt);
      const a = rebota(entra(lt, .3, .8)), cy = 880;
      x.save(); x.strokeStyle = NAR; x.lineWidth = 10; x.globalAlpha = .9; x.beginPath(); x.arc(W / 2, cy, 280, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * sale(entra(lt, .2, 1.2))); x.stroke(); x.globalAlpha = .25; x.strokeStyle = "#fff"; x.lineWidth = 2; x.beginPath(); x.arc(W / 2, cy, 320, 0, 7); x.stroke(); x.restore();
      x.save(); x.translate(W / 2, cy); x.scale(a, a); parche(q, 0, 0, 380); x.restore();
      const b = sale(entra(lt, .7, .5)); x.save(); x.globalAlpha = b; x.fillStyle = "#fff"; cabe(l.equipo.toUpperCase(), W / 2, 1270, W - 140, 88, 900, 115, true);
      x.fillStyle = NAR; x.font = F(900, 150, 100, true); x.textAlign = "center"; x.fillText(String(l.pts), W / 2 - 70, 1440); x.fillStyle = "#fff"; x.font = F(900, 56, 122, true); x.textAlign = "left"; x.fillText("PTS", W / 2 + 40, 1460);
      if (l.pj != null) { const st = [["PJ", l.pj], ["G", l.g], ["E", l.e], ["P", l.p], ["DG", (l.dg > 0 ? "+" : "") + l.dg]], w = 150; st.forEach(([k2, v], i) => { const cx = W / 2 + (i - 2) * (w + 14); x.fillStyle = "rgba(255,255,255,.1)"; sesgo(cx - w / 2, 1560, w, 96, 14); x.fill(); x.textAlign = "center"; x.fillStyle = "rgba(255,255,255,.7)"; x.font = F(700, 24); x.fillText(k2, cx, 1588); x.fillStyle = "#fff"; x.font = F(900, 40, 100, true); x.fillText(String(v), cx, 1628); }); }
      x.restore();
    },
    ultimo(e, lt) {
      const u = e.datos.ultimo, q = quien(u.T, u.equipo); titulo(u.final ? "FASE REGULAR" : "LA PARTE BAJA", "Cierra la tabla", lt);
      const a = sale(entra(lt, .3, .6)); x.save(); x.globalAlpha = a; parche(q, W / 2, 860, 300 * (.8 + .2 * a));
      x.fillStyle = "#fff"; cabe(u.equipo.toUpperCase(), W / 2, 1120, W - 160, 76, 900, 115, true);
      x.fillStyle = "rgba(255,255,255,.86)"; x.font = F(700, 44); x.textAlign = "center"; x.fillText(`Lugar ${u.lugar} de ${u.total} · ${u.pts} puntos`, W / 2, 1230); x.restore();
    },
    proximos(e, lt) {
      titulo("LO QUE VIENE", R.una ? R.categoria : "Toda la liga", lt);
      const ps = e.datos.proximos;
      if (!ps.length) { const ls = String(e.datos.calendario).split(/(?<=\.)\s+/).filter(Boolean); ls.forEach((s, i) => { const a = sale(entra(lt, .4 + i * .25, .5)), y = 620 + i * 230; x.save(); x.globalAlpha = a; x.translate((1 - a) * 200, 0); x.fillStyle = "rgba(4,6,26,.74)"; corte(60, y, W - 120, 190, 22); x.fill(); x.fillStyle = i % 2 ? AZ3 : NAR; x.fillRect(60, y, 10, 190); x.fillStyle = "#fff"; cabe(s, W / 2 + 6, y + 95, W - 220, 52, 800, 100, false, "center"); x.restore(); }); return; }
      ps.slice(0, 5).forEach((p, i) => {
        const a = sale(entra(lt, .35 + i * .16, .5)), y = 540 + i * 200, L = quien(p.T, p.local), V = quien(p.T, p.visita);
        x.save(); x.globalAlpha = a; x.translate((1 - a) * 240, 0); x.fillStyle = "rgba(4,6,26,.74)"; corte(40, y, W - 80, 176, 22); x.fill(); x.fillStyle = AZ3; x.fillRect(40, y, 8, 176);
        parche(L, 110, y + 88, 100); parche(V, W - 110, y + 88, 100); x.fillStyle = "#fff"; cabe(p.local, 175, y + 64, 300, 36, 800, 100, false, "left"); cabe(p.visita, W - 175, y + 64, 300, 36, 800, 100, false, "right");
        const d = new Date(p.fecha), dia = d.toLocaleDateString("es-MX", { weekday: "short", day: "numeric", month: "short", timeZone: ZONA }), hr = d.toLocaleTimeString("es-MX", { hour: "numeric", minute: "2-digit", timeZone: ZONA });
        x.fillStyle = NAR; sesgo(W / 2 - 120, y + 104, 240, 50, 14); x.fill(); x.fillStyle = "#0a0a0a"; x.font = F(800, 26); x.textAlign = "center"; x.fillText(`${dia} · ${hr}`.toUpperCase(), W / 2, y + 130);
        x.fillStyle = "rgba(255,255,255,.7)"; x.font = F(700, 24); x.fillText(p.T.nombre, W / 2, y + 48); x.restore();
      });
    },
    cierre(e, lt) {
      const a = rebota(entra(lt, .1, .8));
      if (escudo) { const h = 470 * (.7 + .3 * a) * (1 + .015 * Math.sin(lt * 3)), w = h * escudo.width / escudo.height; x.save(); x.shadowColor = "rgba(0,0,0,.6)"; x.shadowBlur = 50; x.drawImage(escudo, W / 2 - w / 2, 720 - h / 2, w, h); x.restore(); }
      const b = sale(entra(lt, .45, .5)); x.save(); x.globalAlpha = b; x.fillStyle = "#fff"; cabe(R.liga.nombre.toUpperCase(), W / 2, 1100, W - 140, 84, 900, 122, true);
      if (R.liga.lema) { x.fillStyle = NAR; cabe(R.liga.lema, W / 2, 1230, W - 180, 44, 800, 100, true); }
      if (R.liga.facebook) { etiqueta("SÍGUENOS EN FACEBOOK", W / 2, 1380, 36, "#fff", AZ); } x.restore();
      franjas(-60, H - 420, 420, 1.4, sale(entra(lt, .2, .8)) * .9);
    },
  };
  // Varias filas de una misma clase (goleo o líderes de cada torneo).
  function filas(xs, lt) {
    const top = 540, rh = Math.min(300, (H - 380 - top) / xs.length);
    xs.forEach((r, i) => {
      const a = sale(entra(lt, .35 + i * .2, .55)), y = top + i * rh, h = rh - 22;
      x.save(); x.globalAlpha = a; x.translate((1 - a) * 260, 0); x.fillStyle = "rgba(4,6,26,.76)"; corte(40, y, W - 80, h, 24); x.fill(); x.fillStyle = NAR; x.fillRect(40, y, 10, h);
      parche(r.q, 140, y + h / 2, Math.min(150, h * .66)); x.fillStyle = "rgba(255,255,255,.72)"; x.font = F(800, 26); x.textAlign = "left"; x.fillText(r.tag.toUpperCase(), 240, y + h * .24);
      x.fillStyle = "#fff"; cabe(r.t1, 240, y + h * .5, 560, 46, 900, 108, true, "left", 1); x.fillStyle = "rgba(255,255,255,.8)"; cabe(r.t2, 240, y + h * .76, 560, 30, 600, 100, false, "left", 1);
      x.fillStyle = NAR; x.font = F(900, Math.min(120, h * .5), 100, true); x.textAlign = "right"; x.fillText(String(r.num), W - 80, y + h * .46); x.fillStyle = "#fff"; x.font = F(900, 26, 118, true); x.fillText(r.uni, W - 84, y + h * .8); x.restore();
    });
  }
  // La cortinilla entre escenas: las tres franjas cruzan la pantalla.
  function cortinilla(p) {
    if (p <= 0 || p >= 1) return; const o = -1400 + p * 3200; x.save(); x.translate(o, 0); [[NAR, 0, 380], ["#fff", 440, 180], [AZ3, 680, 900]].forEach(([col, a, w]) => { x.fillStyle = col; x.beginPath(); x.moveTo(a + 700, 0); x.lineTo(a + w + 700, 0); x.lineTo(a + w, H); x.lineTo(a, H); x.fill(); }); x.restore();
  }

  return {
    lienzo: c,
    // E debe traer desde y dura (y voz: {desde, dura}) por escena.
    dibujar(t) {
      x.globalAlpha = 1; let i = E.findIndex((e) => t < e.desde + e.dura); if (i < 0) i = E.length - 1; const e = E[i], lt = t - e.desde;
      fondoDe(t); if (e.tipo !== "portada" && e.tipo !== "cierre") encabezado(e);
      x.save(); ESC[e.tipo](e, lt); x.restore(); x.globalAlpha = 1;
      subtitulo(e, lt);
      x.fillStyle = NAR; x.fillRect(0, H - 16, W * .4, 16); x.fillStyle = "#fff"; x.fillRect(W * .4, H - 16, W * .08, 16); x.fillStyle = AZ3; x.fillRect(W * .48, H - 16, W, 16);
      const sig = E[i + 1]; if (sig) cortinilla((t - (sig.desde - .32)) / .62); if (i > 0 && lt < .3) cortinilla((t - (e.desde - .32)) / .62);
      if (i === E.length - 1 && lt > e.dura - .6) { x.fillStyle = `rgba(0,0,0,${cl((lt - e.dura + .6) / .6)})`; x.fillRect(0, 0, W, H); }
    },
  };
}
