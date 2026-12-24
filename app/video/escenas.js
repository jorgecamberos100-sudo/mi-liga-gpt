// Escenas del video: recorrido con cámara sobre las vistas REALES de la app.
// Corrección de George (2026-12-23): no se dibuja ninguna escena nueva.
// Cada escena es la captura de una tarjeta/pantalla que la página ya tiene
// (ver captura.js) y aquí solo se hace zoom, acercamiento al foco y un
// resaltado sobre la fila que importa, más el subtítulo del guion.
// ctx: {W,H,liga,resumen,guion,vistas:{id:{img,foco}}}
import { encuadre, focoEnPantalla, suave } from "./captura.js";

export function tema(liga) {
  let azul = (liga && liga.color) || "#0018d6", nar = "#ff7800";
  try { const css = getComputedStyle(document.documentElement);
    azul = css.getPropertyValue("--azul").trim() || azul;
    nar = css.getPropertyValue("--naranja").trim() || nar; } catch { /* Node/tests */ }
  return { azul, nar, fondo: "#050506", texto: "#ffffff", suave: "rgba(255,255,255,.82)" };
}
const LETRA = (kg, px, it = "") => `${it} ${kg} ${px}px Archivo, Arial, sans-serif`.trim();
const ETIQUETA = { portada: "Resumen de la jornada", resultados: "Resultados", goleador: "Goleador",
  lider: "Líder de la tabla", ultimo: "Con respeto", proximos: "Lo que viene", cierre: "Nos vemos en la cancha" };

function parrafo(x, texto, cx, y, ancho, px, fuente, maxLineas = 3) {
  x.font = fuente(px); const palabras = String(texto || "").split(/\s+/).filter(Boolean), lineas = [""];
  for (const w of palabras) { const s = (lineas[lineas.length - 1] + " " + w).trim();
    if (x.measureText(s).width > ancho && lineas[lineas.length - 1]) lineas.push(w); else lineas[lineas.length - 1] = s; }
  lineas.slice(0, maxLineas).forEach((l, i) => { x.textAlign = "center"; x.fillText(l, cx, y + i * px * 1.25); });
}

export function pintarEscena(x, c, id, t) {
  const { W, H, tema: T } = c;
  x.fillStyle = T.fondo; x.fillRect(0, 0, W, H);
  const v = (c.vistas && (c.vistas[id] || c.vistas.portada)) || null;
  if (v && v.img) {
    const iw = v.img.width, ih = v.img.height;
    const zoom = id === "portada" || id === "cierre" ? 1.25 : 1.6;
    const enc = encuadre(W, H, iw, ih, v.foco, Math.min(1, t * 1.15), zoom);
    x.drawImage(v.img, enc.x, enc.y, enc.w, enc.h);
    const f = focoEnPantalla(enc, iw, ih, v.foco);
    if (f && t > .18) {
      const p = suave(Math.min(1, (t - .18) * 4)), pulso = 1 + .012 * Math.sin(t * 22);
      const cx = W / 2, cy = f.y + f.h / 2, w = Math.min(f.w, W * .92) * pulso, h = Math.max(f.h, H * .045) * pulso;
      x.save(); x.globalAlpha = p;
      x.strokeStyle = T.nar; x.lineWidth = Math.max(4, W * .008);
      x.beginPath(); x.roundRect(cx - w / 2 - W * .012, cy - h / 2 - H * .006, w + W * .024, h + H * .012, W * .02); x.stroke();
      x.fillStyle = "rgba(255,120,0,.14)";
      x.beginPath(); x.roundRect(cx - w / 2 - W * .012, cy - h / 2 - H * .006, w + W * .024, h + H * .012, W * .02); x.fill();
      x.restore();
    }
  }
  const et = ETIQUETA[id] || "";
  x.fillStyle = T.nar; x.font = LETRA(900, W * .036, "italic"); x.textAlign = "center";
  const tw = x.measureText(et.toUpperCase()).width + W * .07;
  x.beginPath(); x.roundRect((W - tw) / 2, H * .045, tw, H * .042, H * .021); x.fill();
  x.fillStyle = "#0a0a0a"; x.fillText(et.toUpperCase(), W / 2, H * .045 + H * .030);
  const txt = c.guion && c.guion[id];
  if (txt) {
    const alto = H * .125;
    x.fillStyle = "rgba(0,0,0,.62)"; x.fillRect(W * .05, H - alto - H * .03, W * .9, alto);
    x.fillStyle = "#fff"; parrafo(x, txt, W / 2, H - alto + H * .008, W * .84, W * .032, (p) => LETRA(600, p));
  }
}
export const ESCENAS = Object.fromEntries(Object.keys(ETIQUETA).map((id) => [id, (x, c, t) => pintarEscena(x, c, id, t)]));
