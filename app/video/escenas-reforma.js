// El video de la jornada con el diseño aprobado el 28-dic (el mismo del ejemplo resumen-1ra-sin-voz-v4):
// la foto aérea nítida de la cancha de fondo, paneles opacos que tapan solo detrás del texto, cada partido entra solo
// y su marcador cuenta, tabla general, líder de goleo con su cifra que sube y cierre que invita a seguir el Facebook.
// Misma forma que escenas.js (preparar → { lienzo, dibujar }), que se queda como estaba por si se quiere volver.
import { escudoDe } from "../reforma/escudos.js";
import { ZONA, LIGA, MARCA } from "../config.js";

const U = (f) => new URL(f, import.meta.url).href;
const imagen = (src) => new Promise((ok) => { if (!src) return ok(null); const i = new Image(); i.crossOrigin = "anonymous"; i.decoding = "async"; i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
const F = (peso, px, it = true, ancho = 100) => `${it ? "italic " : ""}${peso} ${ancho > 100 ? "expanded " : ancho < 100 ? "condensed " : ""}${Math.round(px)}px Archivo, "Arial Black", Arial, sans-serif`;
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const p3 = (t) => 1 - Math.pow(1 - cl(t), 3); // frena al llegar
const p4 = (t) => 1 - Math.pow(1 - cl(t), 4);
const atras = (t, c = 1.7) => { t = cl(t) - 1; return 1 + (c + 1) * t * t * t + c * t * t; }; // se pasa poquito y regresa
const tramo = (lt, desde, dura) => cl((lt - desde) / dura);

export async function preparar(R, E, { ancho = 1080, alto = 1920 } = {}) {
  const css = getComputedStyle(document.documentElement), v = (n, d) => (css.getPropertyValue(n) || d).trim() || d;
  const AZ = v("--azul", MARCA.colores.principal), NAR = v("--naranja", MARCA.colores.acento), NAR2 = "#ffa04d", NEG = "#05081a", PANEL = "rgba(7,10,30,.96)";
  const equipos = new Map();
  const quien = (T, n) => { const k = (T ? T.id : "") + "|" + n; if (!equipos.has(k)) equipos.set(k, { ...escudoDe(T, n), img: null }); return equipos.get(k); };
  const tablaDe = (T) => (T && T.tabla && T.tabla.filas ? T.tabla.filas.slice(0, 5) : []);
  E.forEach((e) => { const d = e.datos; (d.bloque ? d.bloque.partidos : []).forEach((p) => { quien(d.bloque.T, p.local); quien(d.bloque.T, p.visita); }); (d.goleo || []).forEach((g) => quien(g.T, g.equipo)); (d.lideres || []).forEach((l) => { quien(l.T, l.equipo); tablaDe(l.T).forEach((f) => quien(l.T, f.equipo)); }); if (d.ultimo) quien(d.ultimo.T, d.ultimo.equipo); (d.proximos || []).forEach((p) => { quien(p.T, p.local); quien(p.T, p.visita); }); });
  const fotos = new Map(); E.forEach((e) => (e.datos.goleo || []).forEach((g) => g.foto && fotos.set(g.foto, null)));
  const [fondo, escudo] = await Promise.all([imagen(MARCA.recorrido === "propio" ? LIGA.carpeta + "img/dron.webp" : U("../../img/entrada/dron.webp")), imagen(LIGA.carpeta + "img/escudo.png"),
    ...[...equipos.values()].map(async (q) => { q.img = await imagen(q.foto); }), ...[...fotos.keys()].map(async (f) => fotos.set(f, await imagen(f)))]);
  if (document.fonts && document.fonts.load) await Promise.all([F(900, 80), F(800, 40), F(700, 30)].map((f) => document.fonts.load(f, "ÁÑ09ab").catch(() => 0)));

  const c = document.createElement("canvas"); c.width = ancho; c.height = alto;
  const x = c.getContext("2d", { alpha: false }), k = ancho / 1080; x.scale(k, k); x.textBaseline = "middle";
  const W = 1080, H = 1920, PX = 96, PW = W - 2 * PX; // el panel va de 96 a 984
  const total = E.reduce((s, e) => Math.max(s, e.desde + e.dura), 0) || 1;

  // ---------- piezas ----------
  const mide = (t, f) => { x.font = f; return x.measureText(t).width; };
  // Escribe en una o dos líneas sin partir palabras; achica la letra si no cabe. Devuelve cuántas líneas usó.
  function texto(t, cx, cy, maxW, px, peso = 800, al = "center", lineas = 2, it = true) {
    t = String(t || ""); x.textAlign = al; let p = px;
    if (lineas < 2 || !/\s/.test(t)) while (p > px * .72 && mide(t, F(peso, p, it)) > maxW) p -= 1; // en un renglón, primero se achica; en dos, primero se parte
    if (mide(t, F(peso, p, it)) <= maxW || lineas < 2 || !/\s/.test(t)) { while (p > 12 && mide(t, F(peso, p, it)) > maxW) p -= 1; x.font = F(peso, p, it); x.fillText(t, cx, cy); return 1; }
    p = px; const w = t.split(/\s+/); let mejor = 1, dif = 1e9;
    for (let i = 1; i < w.length; i++) { const d = Math.max(mide(w.slice(0, i).join(" "), F(peso, p, it)), mide(w.slice(i).join(" "), F(peso, p, it))); if (d < dif) { dif = d; mejor = i; } }
    const a = w.slice(0, mejor).join(" "), b = w.slice(mejor).join(" ");
    while (p > 12 && Math.max(mide(a, F(peso, p, it)), mide(b, F(peso, p, it))) > maxW) p -= 1;
    x.font = F(peso, p, it); x.fillText(a, cx, cy - p * .55); x.fillText(b, cx, cy + p * .55); return 2;
  }
  const redondo = (x0, y0, w, h, r) => { x.beginPath(); x.roundRect ? x.roundRect(x0, y0, w, h, r) : x.rect(x0, y0, w, h); };
  function panel(y0, h, a = 1, centro = false) {
    // entra subiendo y creciendo un poco, sin transparentarse (que no se vea la cancha a medias detrás)
    const s = .96 + .04 * p3(a), dy = 40 * (1 - p3(a)), cx = W / 2, cy = y0 + h / 2;
    x.save(); x.translate(cx, cy + dy); x.scale(s, s); x.translate(-cx, -cy);
    x.shadowColor = "rgba(0,0,0,.55)"; x.shadowBlur = 90; x.shadowOffsetY = 30; x.fillStyle = PANEL; redondo(PX, y0, PW, h, 36); x.fill(); x.shadowColor = "transparent";
    if (centro) { const g = x.createRadialGradient(cx, y0 + h * .4, 10, cx, y0 + h * .4, PW * .7); g.addColorStop(0, "rgba(20,30,90,.35)"); g.addColorStop(1, "rgba(20,30,90,0)"); x.fillStyle = g; x.fill(); }
    x.strokeStyle = "rgba(255,255,255,.08)"; x.lineWidth = 2; x.stroke();
    return () => x.restore();
  }
  function titulo(t, cy) { // letrero naranja inclinado
    const w = mide(t.toUpperCase(), F(900, 70, true, 118)) + 60, h = 92;
    x.save(); x.translate(W / 2, cy); x.transform(1, 0, -.21, 1, 0, 0); x.fillStyle = NAR; x.fillRect(-w / 2, -h / 2, w, h); x.restore();
    x.fillStyle = "#0a0a0a"; x.textAlign = "center"; x.font = F(900, 70, true, 118); x.fillText(t.toUpperCase(), W / 2, cy + 3);
  }
  function chip(t, cy, px = 44, fondo2 = AZ) {
    x.font = F(800, px); const w = Math.min(PW - 60, mide(t.toUpperCase(), x.font) + 64), h = px + 32;
    x.fillStyle = fondo2; redondo(W / 2 - w / 2, cy - h / 2, w, h, 14); x.fill(); x.fillStyle = "#fff"; texto(t.toUpperCase(), W / 2, cy + 2, w - 50, px, 800, "center", 1);
  }
  function insignia(q, cx, cy, d) { // escudo del equipo o sus iniciales en un círculo
    if (q.img) { const s = Math.min(d / q.img.width, d / q.img.height); x.drawImage(q.img, cx - q.img.width * s / 2, cy - q.img.height * s / 2, q.img.width * s, q.img.height * s); return; }
    x.save(); x.shadowColor = "rgba(0,0,0,.4)"; x.shadowBlur = 18; x.shadowOffsetY = 6; x.fillStyle = q.fondo; x.beginPath(); x.arc(cx, cy, d / 2, 0, 7); x.fill(); x.restore();
    x.strokeStyle = "rgba(255,255,255,.25)"; x.lineWidth = Math.max(3, d * .05); x.beginPath(); x.arc(cx, cy, d / 2 - x.lineWidth / 2, 0, 7); x.stroke();
    x.fillStyle = q.letra; x.textAlign = "center"; x.font = F(900, d * .4, true, 118); x.fillText(q.iniciales, cx, cy + d * .02);
  }
  const cuenta = (n, a) => String(Math.round(n * cl(a)));

  // ---------- fondo y marca ----------
  function fondoDe(t) {
    x.fillStyle = NEG; x.fillRect(0, 0, W, H);
    if (fondo) { const s = Math.max(W / fondo.width, H / fondo.height) * (1.1 - .06 * (t / total)); x.filter = "brightness(.82) contrast(1.06) saturate(1.08)"; x.drawImage(fondo, (W - fondo.width * s) / 2, (H - fondo.height * s) / 2, fondo.width * s, fondo.height * s); x.filter = "none"; }
    const r = x.createRadialGradient(W / 2, H * .45, H * .2, W / 2, H * .45, H * .62); r.addColorStop(0, "rgba(5,8,26,0)"); r.addColorStop(1, "rgba(5,8,26,.7)"); x.fillStyle = r; x.fillRect(0, 0, W, H);
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "rgba(5,8,26,.55)"); g.addColorStop(.18, "rgba(5,8,26,0)"); g.addColorStop(.8, "rgba(5,8,26,0)"); g.addColorStop(1, "rgba(5,8,26,.7)"); x.fillStyle = g; x.fillRect(0, 0, W, H);
  }
  function marca() {
    x.font = F(800, 30); const t = (R.liga.nombre || "").toUpperCase(), esp = 4, w = [...t].reduce((s, ch) => s + mide(ch, x.font) + esp, 0), tot = (escudo ? 72 : 0) + w, x0 = W / 2 - tot / 2;
    x.globalAlpha = .9; if (escudo) { const s = 56 / Math.max(escudo.width, escudo.height); x.drawImage(escudo, x0, 110 - escudo.height * s / 2, escudo.width * s, escudo.height * s); }
    x.fillStyle = "#fff"; x.textAlign = "left"; let cx = x0 + (escudo ? 72 : 0); [...t].forEach((ch) => { x.fillText(ch, cx, 112); cx += mide(ch, x.font) + esp; }); x.globalAlpha = 1;
  }
  // Cambio de escena: tres franjas (azul, naranja, blanca) cruzan la pantalla y tapan el corte.
  function franjas(p) {
    if (p <= 0 || p >= 1) return; const e = p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2, o = (-1.6 + 3.2 * e) * W;
    [AZ, NAR, "#fff"].forEach((col, i) => { x.fillStyle = col; x.fillRect(o + i * W / 3 - 1, 0, W / 3 + 2, H); });
  }

  // ---------- escenas ----------
  const escudoGrande = (cy, d, a) => { if (!escudo) return; const s = d / Math.max(escudo.width, escudo.height) * (.3 + .7 * atras(a, 1.6)); x.save(); x.globalAlpha = cl(a * 3); x.translate(W / 2, cy); x.rotate(-.21 * (1 - p3(a))); x.shadowColor = "rgba(0,0,0,.6)"; x.shadowBlur = 40; x.shadowOffsetY = 16; x.drawImage(escudo, -escudo.width * s / 2, -escudo.height * s / 2, escudo.width * s, escudo.height * s); x.restore(); };
  const sube = (lt, desde, fn) => { const a = p3(tramo(lt, desde, .5)); if (a <= 0) return; x.save(); x.globalAlpha = a; x.translate(0, 50 * (1 - a)); fn(); x.restore(); };

  // Filas dentro del panel (resultados, tabla, goleo de varios torneos, próximos): cada una entra a su tiempo.
  function lista(tit, filas, lt, { alto = 116, sep = 20, desde = .6, paso = .22, lado = false, dibuja }) {
    const n = filas.length, ah = Math.min(alto, (1250 - 140) / Math.max(1, n) - sep), h = 48 + 92 + 34 + n * ah + (n - 1) * sep + 48, y0 = Math.max(200, (H - h) / 2 - 20);
    const fin = panel(y0, h, tramo(lt, .05, .55)); titulo(tit, y0 + 48 + 46);
    filas.forEach((f, j) => {
      const a0 = desde + j * paso, a = p4(tramo(lt, a0, .5)); if (a <= 0) return; const y = y0 + 48 + 92 + 34 + j * (ah + sep);
      x.save(); x.globalAlpha = a; x.translate((lado && j % 2 ? 700 : -700) * (1 - a), 0);
      if (j < n - 1) { x.fillStyle = "rgba(255,255,255,.12)"; x.fillRect(PX + 26, y + ah + sep / 2 - 1, PW - 52, 2); }
      dibuja(f, j, y, ah, lt - a0); x.restore();
    });
    fin();
  }

  const ESC = {
    portada(e, lt) {
      const h = 56 + 380 + 26 + 44 + 26 + 336 + 26 + 76 + 56, y0 = (H - h) / 2 - 20, fin = panel(y0, h, tramo(lt, .05, .55), true);
      escudoGrande(y0 + 56 + 190, 380, tramo(lt, .1, .9));
      const cat = R.una ? R.categoria : (R.liga.temporada || "Toda la liga");
      sube(lt, .5, () => { x.fillStyle = NAR2; texto(String(cat).toUpperCase(), W / 2, y0 + 56 + 380 + 26 + 22, PW - 80, 40, 800, "center", 1); });
      sube(lt, .62, () => { x.fillStyle = "#fff"; x.textAlign = "center"; let p = 118; while (p > 70 && ["RESUMEN", "DE LA", "JORNADA"].some((l) => mide(l, F(900, p, true, 118)) > PW - 60)) p -= 2; x.font = F(900, p, true, 118); const y = y0 + 56 + 380 + 26 + 44 + 26 + 56; ["RESUMEN", "DE LA", "JORNADA"].forEach((l, i) => x.fillText(l, W / 2, y + i * p * .95)); });
      sube(lt, .74, () => chip(String(R.jornada || ""), y0 + h - 56 - 38));
      fin();
    },
    resultados(e, lt) {
      const b = e.datos.bloque, ps = b.partidos, paso = Math.min(1.05, Math.max(.3, (e.dura - 2.2) / Math.max(1, ps.length)));
      lista(R.una ? "Resultados" : b.T.nombre, ps, lt, { alto: 116, sep: 20, desde: .6, paso, lado: true, dibuja(p, j, y, ah, la) {
        const cy = y + ah / 2, d = Math.min(76, ah * .66), L = quien(b.T, p.local), V = quien(b.T, p.visita), mw = 156;
        insignia(L, PX + 26 + d / 2, cy, d); insignia(V, W - PX - 26 - d / 2, cy, d);
        const nw = (PW - 52 - mw - 2 * (d + 12) - 24) / 2; x.fillStyle = "#fff";
        texto(p.local, PX + 26 + d + 12, cy, nw, Math.min(31, ah * .28), 800, "left"); texto(p.visita, W - PX - 26 - d - 12, cy, nw, Math.min(31, ah * .28), 800, "right");
        const s = 1 + .35 * (1 - atras(tramo(la, .8, .35), 2)) * (la >= .8 ? 1 : 0), cnt = p3(tramo(la, .25, .55)), mh = Math.min(82, ah * .72);
        x.save(); x.translate(W / 2, cy); x.scale(s, s); x.fillStyle = AZ; redondo(-mw / 2, -mh / 2, mw, mh, 16); x.fill();
        x.fillStyle = "#fff"; x.textAlign = "center"; x.font = F(900, mh * .7); x.fillText(cuenta(p.gl, cnt), -40, 2); x.fillText(cuenta(p.gv, cnt), 40, 2); x.globalAlpha *= .7; x.font = F(900, mh * .7, false); x.fillText("-", 0, 0); x.restore();
        const nota = p.pl != null ? `${p.pl}-${p.pv} en penales` : ""; if (nota) { x.fillStyle = "rgba(255,255,255,.75)"; x.font = F(700, 20, false); x.textAlign = "center"; x.fillText(nota, W / 2, cy + mh / 2 + 14); }
      } });
    },
    goleo(e, lt) {
      const gs = e.datos.goleo;
      if (gs.length > 1 && !R.una) return lista("Goleo", gs, lt, { alto: 116, desde: .5, paso: .22, dibuja(g, j, y, ah) {
        const cy = y + ah / 2, d = Math.min(76, ah * .66); insignia(quien(g.T, g.equipo), PX + 26 + d / 2, cy, d);
        x.fillStyle = "rgba(255,255,255,.7)"; x.font = F(700, 22, false); x.textAlign = "left"; x.fillText(g.T.nombre.toUpperCase(), PX + 26 + d + 14, cy - 24);
        x.fillStyle = "#fff"; texto(g.jugador, PX + 26 + d + 14, cy + 12, PW - 52 - d - 14 - 150, 34, 800, "left", 1);
        x.fillStyle = NAR; x.font = F(900, 60); x.textAlign = "right"; x.fillText(String(g.goles), W - PX - 30, cy);
      } });
      const g = gs[0], q = quien(g.T, g.equipo), foto = g.foto ? fotos.get(g.foto) : null;
      const h = 56 + 92 + 26 + 300 + 26 + 90 + 26 + 76 + 56, y0 = (H - h) / 2 - 20, fin = panel(y0, h, tramo(lt, .05, .55));
      titulo("Líder de goleo", y0 + 56 + 46);
      const cy = y0 + 56 + 92 + 26 + 150, a = tramo(lt, .3, .7), s = .5 + .5 * atras(a);
      x.save(); x.globalAlpha = cl(a * 2.5); x.translate(W / 2 - 170, cy); x.scale(s, s);
      if (foto) { x.save(); x.beginPath(); x.arc(0, 0, 150, 0, 7); x.clip(); const k2 = Math.max(300 / foto.width, 300 / foto.height); x.drawImage(foto, -foto.width * k2 / 2, -foto.height * k2 / 2, foto.width * k2, foto.height * k2); x.restore(); x.strokeStyle = NAR; x.lineWidth = 8; x.beginPath(); x.arc(0, 0, 154, 0, 7); x.stroke(); }
      else insignia(q, 0, 0, 300);
      x.restore();
      x.fillStyle = NAR; x.textAlign = "center"; x.font = F(900, 250, true, 118); x.fillText(cuenta(g.goles, p3(tramo(lt, .5, 1.3))), W / 2 + 170, cy - 30);
      x.fillStyle = "#fff"; x.font = F(800, 46); const gl = "GOLES"; let gx = W / 2 + 170 - (mide(gl, x.font) + 8 * 4) / 2; x.textAlign = "left"; [...gl].forEach((ch) => { x.fillText(ch, gx, cy + 110); gx += mide(ch, x.font) + 8; });
      sube(lt, 1.2, () => { x.fillStyle = "#fff"; const nom = g.jugador.toUpperCase(); texto(nom, W / 2, y0 + 56 + 92 + 26 + 300 + 26 + 45, PW - 70, 86, 900, "center", mide(nom, F(900, 60)) <= PW - 70 ? 1 : 2); });
      sube(lt, 1.32, () => chip(g.equipo, y0 + h - 56 - 38, 40));
      fin();
    },
    lider(e, lt) {
      const ls = e.datos.lideres;
      const filasT = ls.length === 1 ? tablaDe(ls[0].T) : [];
      if (filasT.length > 1) return lista(ls[0].final ? "Fase regular" : "Tabla general", filasT, lt, { alto: 96, sep: 16, desde: .5, paso: .22, dibuja(f, j, y, ah, la) {
        const cy = y + ah / 2, d = 72;
        if (j === 0) { const brillo = la > 1.3 ? Math.sin(cl((la - 1.3) / .8) * Math.PI) : 0; const g = x.createLinearGradient(PX, 0, W - PX, 0); g.addColorStop(0, "rgba(255,120,0,.32)"); g.addColorStop(1, "rgba(255,120,0,.08)"); x.fillStyle = g; redondo(PX + 14, y - 6, PW - 28, ah + 12, 18); x.fill(); if (brillo > 0) { x.strokeStyle = NAR; x.lineWidth = 6 * brillo; x.stroke(); } }
        x.fillStyle = NAR; x.font = F(900, 58); x.textAlign = "left"; x.fillText(String(f.lugar || j + 1), PX + 30, cy);
        insignia(quien(ls[0].T, f.equipo), PX + 30 + 62 + d / 2, cy, d);
        x.fillStyle = "#fff"; texto(f.equipo, PX + 30 + 62 + d + 14, cy, PW - 60 - 62 - d - 14 - 170, 31, 800, "left");
        const pt = String(f.pts), pn = mide(pt, F(900, 60)), pw = pn + mide("pts", F(800, 24)) + 42; x.fillStyle = AZ; redondo(W - PX - 30 - pw, cy - 38, pw, 76, 14); x.fill();
        x.fillStyle = "#fff"; x.textAlign = "left"; x.font = F(900, 60); x.fillText(pt, W - PX - 30 - pw + 18, cy + 2); x.globalAlpha *= .8; x.font = F(800, 24); x.fillText("pts", W - PX - 30 - pw + 18 + pn + 6, cy + 14);
      } });
      return lista(ls[0].final ? "Primer lugar" : "Líderes", ls, lt, { alto: 116, desde: .5, paso: .22, dibuja(l, j, y, ah) {
        const cy = y + ah / 2, d = Math.min(76, ah * .66); insignia(quien(l.T, l.equipo), PX + 26 + d / 2, cy, d);
        x.fillStyle = "rgba(255,255,255,.7)"; x.font = F(700, 22, false); x.textAlign = "left"; x.fillText(l.T.nombre.toUpperCase(), PX + 26 + d + 14, cy - 24);
        x.fillStyle = "#fff"; texto(l.equipo, PX + 26 + d + 14, cy + 12, PW - 52 - d - 14 - 170, 34, 800, "left", 1);
        x.fillStyle = NAR; x.font = F(900, 60); x.textAlign = "right"; x.fillText(String(l.pts), W - PX - 70, cy); x.fillStyle = "#fff"; x.font = F(800, 24); x.fillText("pts", W - PX - 28, cy + 12);
      } });
    },
    ultimo(e, lt) {
      const u = e.datos.ultimo, q = quien(u.T, u.equipo), h = 56 + 92 + 30 + 240 + 30 + 90 + 20 + 50 + 56, y0 = (H - h) / 2 - 20, fin = panel(y0, h, tramo(lt, .05, .55));
      titulo(u.final ? "Fase regular" : "La parte baja", y0 + 56 + 46);
      const a = tramo(lt, .3, .6); x.save(); x.globalAlpha = cl(a * 2); x.translate(W / 2, y0 + 56 + 92 + 30 + 120); const s = .6 + .4 * atras(a); x.scale(s, s); insignia(q, 0, 0, 240); x.restore();
      sube(lt, .7, () => { x.fillStyle = "#fff"; texto(u.equipo.toUpperCase(), W / 2, y0 + 56 + 92 + 30 + 240 + 30 + 45, PW - 70, 76, 900, "center", 2); x.fillStyle = "rgba(255,255,255,.85)"; x.font = F(700, 40, false); x.textAlign = "center"; x.fillText(`Lugar ${u.lugar} de ${u.total} · ${u.pts} puntos`, W / 2, y0 + h - 56 - 25); });
      fin();
    },
    proximos(e, lt) {
      const ps = e.datos.proximos.slice(0, 5);
      if (!ps.length) {
        // El calendario escrito por la liga, en letra grande (como los renglones de resultados): cada frase en sus renglones, sin partir palabras.
        const PXL = 46, AL = 58, frases = String(e.datos.calendario || "").split(/(?<=\.)\s+/).filter(Boolean).slice(0, 3).map((f) => { const r = []; let l = ""; f.replace(/(\d{1,2}) de (\p{L}+)(?: de (\d{4}))?/gu, (m) => m.replace(/ /g, "\u00a0")).split(/ +/).forEach((w) => { const t2 = (l + " " + w).trim(); if (mide(t2, F(800, PXL)) > PW - 90 && l) { r.push(l); l = w; } else l = t2; }); if (l) r.push(l); return r; });
        const alto2 = frases.reduce((a, r) => a + r.length * AL, 0) + (frases.length - 1) * 34, h = 56 + 92 + 40 + alto2 + 56, y0 = (H - h) / 2 - 20, fin = panel(y0, h, tramo(lt, .05, .55)); titulo("Lo que viene", y0 + 56 + 46);
        let y = y0 + 56 + 92 + 40 + AL / 2;
        frases.forEach((r, i) => { sube(lt, .5 + i * .25, () => { x.fillStyle = i % 2 ? NAR2 : "#fff"; x.textAlign = "center"; x.font = F(800, PXL); r.forEach((l, j) => x.fillText(l, W / 2, y + j * AL)); }); y += r.length * AL + 34; if (i < frases.length - 1) { x.fillStyle = "rgba(255,255,255,.12)"; x.fillRect(PX + 60, y - 34 / 2 - AL / 2 - 1, PW - 120, 2); } });
        return fin();
      }
      lista("Lo que viene", ps, lt, { alto: 132, sep: 18, desde: .5, paso: .22, dibuja(p, j, y, ah) {
        const cy = y + ah / 2 - 14, d = 70, L = quien(p.T, p.local), V = quien(p.T, p.visita); insignia(L, PX + 26 + d / 2, cy, d); insignia(V, W - PX - 26 - d / 2, cy, d);
        const nw = (PW - 52 - 2 * (d + 12) - 80) / 2; x.fillStyle = "#fff"; texto(p.local, PX + 26 + d + 12, cy, nw, 30, 800, "left"); texto(p.visita, W - PX - 26 - d - 12, cy, nw, 30, 800, "right");
        x.fillStyle = "rgba(255,255,255,.7)"; x.font = F(800, 30); x.textAlign = "center"; x.fillText("VS", W / 2, cy);
        const dt = new Date(p.fecha), dia = dt.toLocaleDateString("es-MX", { weekday: "short", day: "numeric", month: "short", timeZone: ZONA }), hr = dt.toLocaleTimeString("es-MX", { hour: "numeric", minute: "2-digit", timeZone: ZONA });
        x.fillStyle = NAR2; x.font = F(800, 24); x.fillText(`${dia} · ${hr}`.toUpperCase(), W / 2, y + ah - 16);
      } });
    },
    cierre(e, lt) {
      const fb = R.liga.facebookNombre || (R.liga.facebook && !/[/.]/.test(R.liga.facebook) ? R.liga.facebook : R.liga.nombre), h = 56 + 300 + 26 + (R.liga.lema ? 100 : 0) + 26 + 150 + 56, y0 = (H - h) / 2 - 20, fin = panel(y0, h, tramo(lt, .05, .55), true);
      escudoGrande(y0 + 56 + 150, 300, tramo(lt, .15, .7));
      if (R.liga.lema) sube(lt, .45, () => { x.fillStyle = NAR2; texto(R.liga.lema.toUpperCase(), W / 2, y0 + 56 + 300 + 26 + 50, PW - 80, 40, 800, "center", 2); });
      const a = p3(tramo(lt, .7, .55)); if (a > 0) {
        const late = lt > 1.5 ? 1 + .06 * Math.sin(cl((lt - 1.5) / 1.8) * Math.PI * 4 - Math.PI / 2) * .5 + .03 : 1, cy = y0 + h - 56 - 75, bw = PW - 80, bh = 150;
        x.save(); x.globalAlpha = a; x.translate(W / 2, cy + 60 * (1 - a)); x.scale(late, late);
        x.shadowColor = "rgba(0,0,0,.5)"; x.shadowBlur = 50; x.shadowOffsetY = 18; x.fillStyle = "#1877f2"; redondo(-bw / 2, -bh / 2, bw, bh, 26); x.fill(); x.shadowColor = "transparent";
        x.fillStyle = "#fff"; x.beginPath(); x.arc(-bw / 2 + 38 + 48, 0, 48, 0, 7); x.fill(); x.fillStyle = "#1877f2"; x.font = F(900, 76, false); x.textAlign = "center"; x.fillText("f", -bw / 2 + 38 + 48, 6);
        x.fillStyle = "#fff"; x.textAlign = "left"; x.globalAlpha = a * .9; x.font = F(700, 34); x.fillText("Síguenos en Facebook", -bw / 2 + 38 + 96 + 26, -30); x.globalAlpha = a;
        const tx = -bw / 2 + 38 + 96 + 26; texto(fb, tx, 26, bw / 2 - tx - 30, 52, 900, "left", 1);
        x.restore();
      }
      fin();
    },
  };

  // Lo que se dice, escrito abajo: solo cuando el video lleva voz (sin voz, los letreros ya lo dicen).
  function subtitulo(e, lt) {
    if (!e.voz || !e.texto) return;
    if (!e.trozosR) { x.font = F(700, 40, false); e.trozosR = []; let r = ""; String(e.texto).split(/\s+/).forEach((w) => { const s = (r + " " + w).trim(); if (mide(s, x.font) > W - 220 && r) { e.trozosR.push(r); r = w; } else r = s; }); if (r) e.trozosR.push(r); e.paresR = []; for (let i = 0; i < e.trozosR.length; i += 2) e.paresR.push(e.trozosR.slice(i, i + 2)); }
    const tt = cl((lt - e.voz.desde) / e.voz.dura, 0, .999), par = e.paresR[Math.floor(tt * e.paresR.length)]; if (!par || lt < e.voz.desde - .1 || lt > e.dura - .15) return;
    const y = H - 190, h = par.length * 52 + 30; x.fillStyle = "rgba(7,10,30,.9)"; redondo(80, y - h / 2, W - 160, h, 20); x.fill();
    x.fillStyle = "#fff"; x.textAlign = "center"; x.font = F(700, 40, false); par.forEach((s, j) => x.fillText(s, W / 2, y - (par.length - 1) * 26 + j * 52));
  }

  return {
    lienzo: c,
    // E trae desde y dura (y voz: {desde, dura} si lleva voz) por escena.
    dibujar(t) {
      x.globalAlpha = 1; x.setTransform(k, 0, 0, k, 0, 0); let i = E.findIndex((e) => t < e.desde + e.dura); if (i < 0) i = E.length - 1; const e = E[i], lt = t - e.desde;
      fondoDe(t); marca();
      x.save(); (ESC[e.tipo] || ESC.cierre)(e, lt); x.restore(); x.globalAlpha = 1;
      subtitulo(e, lt);
      const sig = E[i + 1]; if (sig) franjas((t - (sig.desde - .35)) / .7); if (i > 0 && lt < .36) franjas((t - (e.desde - .35)) / .7);
      if (i === E.length - 1 && lt > e.dura - .6) { x.fillStyle = `rgba(0,0,0,${cl((lt - e.dura + .6) / .6)})`; x.fillRect(0, 0, W, H); }
    },
  };
}
