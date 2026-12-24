// Escenas del video: una función por escena, lienzo vertical sencillo.
// Colores de la liga vía variables CSS existentes (--azul/--naranja) con respaldo.
// ctx: {W,H,liga,resumen,guion,imagenes:Map(nombreEquipo->img),escudoLiga,fotoGoleador}
import { escudoDe } from "../reforma/escudos.js";
import { cuandoTexto } from "./guion.js";

export function tema(liga) {
  let azul = (liga && liga.color) || "#0018d6", nar = "#ff7800";
  try { const css = getComputedStyle(document.documentElement);
    azul = css.getPropertyValue("--azul").trim() || azul;
    nar = css.getPropertyValue("--naranja").trim() || nar; } catch { /* Node/tests */ }
  return { azul, nar, fondo: "#050506", texto: "#ffffff", suave: "rgba(255,255,255,.82)" };
}
const LETRA = (kg, px, it = "") => `${it} ${kg} ${px}px Archivo, Arial, sans-serif`.trim();
const suave = (p) => 1 - Math.pow(1 - Math.min(1, Math.max(0, p)), 3); // easeOutCubic

function fondo(x, c, t) {
  const { W, H, tema: T } = c, g = x.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#0a1030"); g.addColorStop(.45, T.fondo); g.addColorStop(1, T.fondo);
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  // círculo de cancha, muy tenue, sube despacio
  x.strokeStyle = "rgba(255,255,255,.14)"; x.lineWidth = W * .006;
  x.beginPath(); x.arc(W / 2, H * (.78 - .03 * suave(t)), W * .42, 0, 7); x.stroke();
  x.beginPath(); x.moveTo(0, H * (.78 - .03 * suave(t))); x.lineTo(W, H * (.78 - .03 * suave(t))); x.stroke();
  // franjas del escudo arriba a la derecha + barra inferior
  const fr = (x0, w, col) => { x.fillStyle = col; x.beginPath();
    x.moveTo(x0 + H * .06, 0); x.lineTo(x0 + H * .06 + w, 0); x.lineTo(x0 + w, H * .16); x.lineTo(x0, H * .16); x.fill(); };
  fr(W * .80, W * .055, T.nar); fr(W * .875, W * .038, "#fff"); fr(W * .925, W * .16, T.azul);
  x.fillStyle = T.nar; x.fillRect(0, H - H * .012, W * .4, H * .012);
  x.fillStyle = "#fff"; x.fillRect(W * .4, H - H * .012, W * .08, H * .012);
  x.fillStyle = T.azul; x.fillRect(W * .48, H - H * .012, W * .52, H * .012);
}
function cabe(x, texto, cx, y, ancho, px, fuente, al = "center") {
  texto = String(texto ?? ""); x.textAlign = al; let p = px;
  const mide = (s, q) => { x.font = fuente(q); return x.measureText(s).width; };
  while (p > 10 && mide(texto, p) > ancho) p -= 2;
  x.font = fuente(p); x.fillText(texto, cx, y); return p;
}
function parrafo(x, texto, cx, y, ancho, px, fuente, maxLineas = 4) {
  x.font = fuente(px); const palabras = String(texto || "").split(/\s+/).filter(Boolean), lineas = [""];
  for (const w of palabras) { const s = (lineas[lineas.length - 1] + " " + w).trim();
    if (x.measureText(s).width > ancho && lineas[lineas.length - 1]) lineas.push(w); else lineas[lineas.length - 1] = s; }
  lineas.slice(0, maxLineas).forEach((l, i) => { x.textAlign = "center"; x.fillText(l, cx, y + i * px * 1.25); });
  return Math.min(lineas.length, maxLineas) * px * 1.25;
}
function parche(x, c, nombre, cx, cy, h) {
  const img = c.imagenes && c.imagenes.get(nombre);
  if (img) { const k = Math.min(h * .9 / img.width, h / img.height);
    return x.drawImage(img, cx - img.width * k / 2, cy - img.height * k / 2, img.width * k, img.height * k); }
  const e = escudoDe(c.resumen.principal ? c.resumen.principal.torneo : null, nombre), w = h * .86, l = cx - w / 2, t = cy - h / 2;
  x.fillStyle = e.fondo; x.beginPath(); x.moveTo(l, t + h * .12); x.lineTo(cx, t); x.lineTo(l + w, t + h * .12);
  x.lineTo(l + w, t + h * .62); x.quadraticCurveTo(l + w * .92, t + h * .84, cx, t + h);
  x.quadraticCurveTo(l + w * .08, t + h * .84, l, t + h * .62); x.closePath(); x.fill();
  x.fillStyle = e.letra; x.textAlign = "center"; x.font = LETRA(900, h * .34, "italic");
  x.fillText(e.iniciales, cx, cy + h * .12);
}
const entra = (x, c, t, fn) => { const p = suave(Math.min(1, t * 3));
  x.save(); x.globalAlpha = p; x.translate(0, (1 - p) * c.H * .03); fn(); x.restore(); };
function encabezado(x, c, etiqueta) {
  const { W, H, tema: T } = c;
  x.fillStyle = T.nar; x.font = LETRA(900, W * .034, "italic"); x.textAlign = "center";
  x.fillText(etiqueta.toUpperCase(), W / 2, H * .085);
  x.fillStyle = T.suave; cabe(x, [c.resumen.titulo, c.resumen.subtitulo].filter(Boolean).join(" · "),
    W / 2, H * .12, W * .84, W * .03, (p) => LETRA(700, p));
}
function subtitulo(x, c, id) { // la línea del guion, siempre visible (con o sin voz)
  const txt = c.guion && c.guion[id]; if (!txt) return;
  const { W, H } = c; x.fillStyle = "rgba(0,0,0,.55)";
  const alto = H * .13; x.fillRect(W * .05, H - alto - H * .035, W * .9, alto);
  x.fillStyle = "#fff"; parrafo(x, txt, W / 2, H - alto + H * .012, W * .84, W * .032, (p) => LETRA(600, p), 3);
}
const fila = (x, c, y, alto, i, pintar) => {
  x.fillStyle = i % 2 ? "rgba(255,255,255,.07)" : "rgba(255,255,255,.13)";
  x.fillRect(c.W * .06, y, c.W * .88, alto); pintar(y + alto / 2);
};

export function escenaPortada(x, c, t) {
  fondo(x, c, t); const { W, H, tema: T } = c;
  entra(x, c, t, () => {
    if (c.escudoLiga) { const h = H * .24, w = h * c.escudoLiga.width / c.escudoLiga.height;
      x.drawImage(c.escudoLiga, (W - w) / 2, H * .16, w, h); }
    x.fillStyle = "#fff"; parrafo(x, (c.liga.nombre || "Liga").toUpperCase(), W / 2, H * (c.escudoLiga ? .46 : .34),
      W * .88, W * .085, (p) => LETRA(900, p, "italic"), 2);
    x.fillStyle = T.nar; cabe(x, "RESUMEN DE LA JORNADA", W / 2, H * .60, W * .88, W * .045, (p) => LETRA(900, p, "italic"));
    x.fillStyle = T.suave; cabe(x, [c.resumen.titulo !== c.liga.nombre ? c.resumen.titulo : "", c.resumen.subtitulo].filter(Boolean).join(" · "),
      W / 2, H * .655, W * .88, W * .036, (p) => LETRA(700, p));
  });
  subtitulo(x, c, "portada");
}
export function escenaResultados(x, c, t) {
  fondo(x, c, t); encabezado(x, c, "Resultados"); const { W, H } = c, ps = c.resumen.resultados;
  const alto = Math.min(H * .105, H * .62 / Math.max(1, ps.length));
  ps.forEach((p, i) => entra(x, c, Math.max(0, t * 2 - i * .12), () =>
    fila(x, c, H * .17 + i * (alto + H * .012), alto, i, (m) => {
      parche(x, c, p.local, W * .15, m, alto * .72); parche(x, c, p.visita, W * .85, m, alto * .72);
      x.fillStyle = "#fff"; cabe(x, p.local, W * .36, m - alto * .16, W * .34, W * .032, (q) => LETRA(700, q));
      cabe(x, p.visita, W * .64, m - alto * .16, W * .34, W * .032, (q) => LETRA(700, q));
      x.fillStyle = c.tema.nar; x.font = LETRA(900, alto * .42, "italic"); x.textAlign = "center";
      x.fillText(`${p.gl} – ${p.gv}`, W / 2, m + alto * .30);
    })));
  subtitulo(x, c, "resultados");
}
export function escenaGoleador(x, c, t) { // carta del goleador: foto solo si hay permiso (datos.js)
  fondo(x, c, t); encabezado(x, c, "Goleador"); const { W, H, tema: T } = c, g = c.resumen.goleador;
  entra(x, c, t, () => {
    const cw = W * .72, ch = H * .52, cx = (W - cw) / 2, cy = H * .17;
    x.fillStyle = "rgba(255,255,255,.10)"; x.fillRect(cx, cy, cw, ch);
    x.fillStyle = T.nar; x.fillRect(cx, cy, cw, H * .008);
    if (c.fotoGoleador) { const k = Math.max(cw / c.fotoGoleador.width, ch * .52 / c.fotoGoleador.height);
      x.save(); x.beginPath(); x.rect(cx, cy, cw, ch * .52); x.clip();
      x.drawImage(c.fotoGoleador, cx + (cw - c.fotoGoleador.width * k) / 2, cy, c.fotoGoleador.width * k, c.fotoGoleador.height * k); x.restore(); }
    else parche(x, c, g.equipo, W / 2, cy + ch * .26, ch * .40);
    x.fillStyle = "#fff"; parrafo(x, g.jugador || "Goleador", W / 2, cy + ch * .60, cw * .92, W * .055, (p) => LETRA(900, p, "italic"), 2);
    x.fillStyle = T.suave; cabe(x, g.equipo, W / 2, cy + ch * .76, cw * .92, W * .038, (p) => LETRA(700, p));
    x.fillStyle = T.nar; x.font = LETRA(900, W * .11, "italic"); x.textAlign = "center";
    x.fillText(String(g.goles), W / 2, cy + ch * .95);
    x.fillStyle = T.suave; x.font = LETRA(700, W * .028); x.fillText(g.goles === 1 ? "GOL" : "GOLES", W / 2, cy + ch * .995);
  });
  subtitulo(x, c, "goleador");
}
function escenaTabla(x, c, t, id, etiqueta, filas, nota) {
  fondo(x, c, t); encabezado(x, c, etiqueta); const { W, H } = c;
  filas.forEach((f, i) => entra(x, c, Math.max(0, t * 2 - i * .12), () =>
    fila(x, c, H * .20 + i * H * .125, H * .11, i, (m) => {
      parche(x, c, f.equipo, W * .17, m, H * .085);
      x.fillStyle = "#fff"; cabe(x, f.equipo, W * .30, m - H * .008, W * .44, W * .042, (q) => LETRA(800, q), "left");
      if (f.detalle) { x.fillStyle = c.tema.suave; cabe(x, f.detalle, W * .30, m + H * .032, W * .44, W * .028, (q) => LETRA(600, q), "left"); }
      x.fillStyle = c.tema.nar; x.font = LETRA(900, W * .075, "italic"); x.textAlign = "center";
      x.fillText(String(f.pts), W * .845, m + H * .012);
      x.fillStyle = c.tema.suave; x.font = LETRA(700, W * .024); x.fillText("PTS", W * .845, m + H * .045);
    })));
  if (nota) { x.fillStyle = c.tema.suave; cabe(x, nota, W / 2, H * .20 + filas.length * H * .125 + H * .03, W * .88, W * .032, (p) => LETRA(600, p)); }
  subtitulo(x, c, id);
}
export function escenaLider(x, c, t) {
  if (c.resumen.alcance === "liga") {
    const filas = c.resumen.porTorneo.filter((r) => r.lider)
      .map((r) => ({ equipo: r.lider.equipo, pts: r.lider.pts, detalle: r.torneo.nombre }));
    return escenaTabla(x, c, t, "lider", "Líderes", filas.slice(0, 4), "");
  }
  const l = c.resumen.lider;
  escenaTabla(x, c, t, "lider", "Líder de la tabla",
    [{ equipo: l.equipo, pts: l.pts, detalle: l.pj != null ? `${l.pj} partidos · ${l.g ?? "–"}G ${l.e ?? "–"}E ${l.p ?? "–"}P` : "" }], "");
}
export function escenaUltimo(x, c, t) {
  const u = c.resumen.ultimo;
  escenaTabla(x, c, t, "ultimo", "Con respeto",
    [{ equipo: u.equipo, pts: u.pts, detalle: u.pj != null ? `${u.pj} partidos jugados` : "" }],
    "Cierra la tabla. A seguir trabajando.");
}
export function escenaProximos(x, c, t) {
  fondo(x, c, t); encabezado(x, c, "Lo que viene"); const { W, H } = c, ps = c.resumen.proximos;
  ps.forEach((p, i) => entra(x, c, Math.max(0, t * 2 - i * .12), () =>
    fila(x, c, H * .17 + i * H * .145, H * .13, i, (m) => {
      parche(x, c, p.local, W * .15, m - H * .012, H * .07); parche(x, c, p.visita, W * .85, m - H * .012, H * .07);
      x.fillStyle = "#fff"; cabe(x, p.local, W * .36, m - H * .028, W * .34, W * .031, (q) => LETRA(700, q));
      cabe(x, p.visita, W * .64, m - H * .028, W * .34, W * .031, (q) => LETRA(700, q));
      x.fillStyle = c.tema.nar; x.font = LETRA(900, W * .03, "italic"); x.textAlign = "center"; x.fillText("VS", W / 2, m - H * .018);
      x.fillStyle = c.tema.suave;
      cabe(x, [cuandoTexto(p), p.sede].filter(Boolean).join(" · "), W / 2, m + H * .038, W * .8, W * .027, (q) => LETRA(600, q));
    })));
  subtitulo(x, c, "proximos");
}
export function escenaCierre(x, c, t) {
  fondo(x, c, t); const { W, H, tema: T } = c;
  entra(x, c, t, () => {
    if (c.escudoLiga) { const h = H * .20, w = h * c.escudoLiga.width / c.escudoLiga.height;
      x.drawImage(c.escudoLiga, (W - w) / 2, H * .18, w, h); }
    x.fillStyle = "#fff"; parrafo(x, (c.liga.nombre || "Liga").toUpperCase(), W / 2, H * .46, W * .88, W * .07, (p) => LETRA(900, p, "italic"), 2);
    if (c.liga.lema) { x.fillStyle = T.suave; parrafo(x, c.liga.lema, W / 2, H * .58, W * .84, W * .036, (p) => LETRA(600, p), 2); }
    const contacto = c.liga.whatsapp || c.liga.telefono;
    if (contacto) { x.fillStyle = T.nar; cabe(x, "Informes: " + contacto, W / 2, H * .68, W * .88, W * .04, (p) => LETRA(800, p)); }
    if (c.liga.sede) { x.fillStyle = T.suave; cabe(x, c.liga.sede, W / 2, H * .725, W * .88, W * .032, (p) => LETRA(600, p)); }
  });
  subtitulo(x, c, "cierre");
}
export const ESCENAS = { portada: escenaPortada, resultados: escenaResultados, goleador: escenaGoleador,
  lider: escenaLider, ultimo: escenaUltimo, proximos: escenaProximos, cierre: escenaCierre };
export function pintarEscena(x, c, id, progreso) { (ESCENAS[id] || escenaPortada)(x, c, progreso); }
