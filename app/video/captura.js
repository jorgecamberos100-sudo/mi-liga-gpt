// Captura de las vistas REALES de la página para el video resumen.
// Corrección de George (2026-12-23): nada de escenas dibujadas de nuevo.
// Se clonan las tarjetas que la app ya muestra (.tj, encabezado .cab, pie
// .pie, listas .pts, tablas .tb de app/reforma/sitio.js) con sus estilos
// reales, se pasan a imagen en el navegador y el video hace zoom,
// recorrido y resaltado sobre esa imagen. Si una tarjeta no está en la
// pantalla actual, para tabla/goleo se usa el lienzo que ya arma
// app/compartir.js (pintar) — también es una pieza existente de la app.
// $0, sin librerías: clon DOM + estilos computados + SVG foreignObject.

// --- Cámara (puro, probado en Node) ---------------------------------------
// Rectángulo de dibujo para llenar W×H con una imagen iw×ih haciendo zoom
// suave (1 → zoomMax) hacia el foco (relativo 0..1). t: progreso 0..1.
export const suave = (p) => 1 - Math.pow(1 - Math.min(1, Math.max(0, p)), 3);
export function encuadre(W, H, iw, ih, foco, t, zoomMax = 1.45) {
  const base = Math.max(W / iw, H / ih);
  const k = base * (1 + (zoomMax - 1) * suave(t));
  const w = iw * k, h = ih * k;
  const fx = foco ? foco.x + foco.w / 2 : .5, fy = foco ? foco.y + foco.h / 2 : .5;
  // Al inicio se ve la vista completa centrada; al final el foco queda al centro.
  const cx = W / 2 + (W / 2 - fx * w - W / 2) * suave(t) + (fx * w - w / 2) * 0;
  const xIni = (W - w) / 2, yIni = (H - h) / 2;
  const xFin = Math.min(0, Math.max(W - w, W / 2 - fx * w));
  const yFin = Math.min(0, Math.max(H - h, H / 2 - fy * h));
  void cx;
  return { x: xIni + (xFin - xIni) * suave(t), y: yIni + (yFin - yIni) * suave(t), w, h, k };
}
// Dónde cae el foco (relativo a la imagen) ya con la cámara aplicada.
export function focoEnPantalla(enc, iw, ih, foco) {
  if (!foco) return null;
  return { x: enc.x + foco.x * iw * enc.k, y: enc.y + foco.y * ih * enc.k,
           w: foco.w * iw * enc.k, h: foco.h * ih * enc.k };
}

// --- Clon DOM → imagen -----------------------------------------------------
const PROPS = ["display","position","width","height","margin","padding","background","background-color",
  "background-image","background-size","background-position","color","font","font-family","font-size",
  "font-weight","font-style","letter-spacing","line-height","text-align","text-transform","border",
  "border-top","border-bottom","border-left","border-right","border-radius","box-shadow","opacity",
  "overflow","flex","flex-direction","flex-wrap","align-items","justify-content","gap","grid-template-columns",
  "list-style","vertical-align","object-fit","white-space","text-decoration","transform"];
function estilar(origen, clon) {
  const cs = getComputedStyle(origen), s = [];
  for (const p of PROPS) { const v = cs.getPropertyValue(p); if (v) s.push(`${p}:${v}`); }
  clon.setAttribute("style", s.join(";"));
  const a = origen.children, b = clon.children;
  for (let i = 0; i < a.length && i < b.length; i++) estilar(a[i], b[i]);
}
async function incrustarImagenes(clon) {
  await Promise.all([...clon.querySelectorAll("img")].map(async (img) => {
    try {
      const r = await fetch(img.src); if (!r.ok) throw 0;
      const blob = await r.blob();
      img.src = await new Promise((ok, mal) => { const fr = new FileReader();
        fr.onload = () => ok(fr.result); fr.onerror = mal; fr.readAsDataURL(blob); });
    } catch { img.remove(); } // sin imagen antes que romper la captura
  }));
}
// Devuelve un <canvas> con la tarjeta tal como se ve, o null si el
// navegador no deja (Safari viejo con foreignObject, CORS, etc.).
export async function capturarNodo(nodo, { escala = 2 } = {}) {
  if (!nodo) return null;
  try {
    const r = nodo.getBoundingClientRect();
    if (r.width < 40 || r.height < 40) return null;
    const clon = nodo.cloneNode(true);
    clon.querySelectorAll("script,button,[data-fbk],[data-video],.fbk-b").forEach((e) => e.remove());
    estilar(nodo, clon);
    clon.style.width = r.width + "px"; clon.style.height = r.height + "px";
    clon.style.margin = "0"; clon.style.position = "static";
    await incrustarImagenes(clon);
    const fondo = getComputedStyle(document.body).backgroundColor || "#050506";
    const html = new XMLSerializer().serializeToString(clon);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${r.width}" height="${r.height}">` +
      `<foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml" ` +
      `style="background:${fondo};width:${r.width}px;height:${r.height}px">${html}</div></foreignObject></svg>`;
    const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }));
    try {
      const img = await new Promise((ok, mal) => { const i = new Image();
        i.onload = () => ok(i); i.onerror = mal; i.src = url; });
      const c = document.createElement("canvas");
      c.width = Math.round(r.width * escala); c.height = Math.round(r.height * escala);
      const x = c.getContext("2d"); x.fillStyle = fondo; x.fillRect(0, 0, c.width, c.height);
      x.drawImage(img, 0, 0, c.width, c.height);
      x.getImageData(0, 0, 1, 1); // si el lienzo quedó manchado, truena aquí y se avisa
      return c;
    } finally { URL.revokeObjectURL(url); }
  } catch { return null; }
}

// Foco relativo de un hijo dentro de su tarjeta (para resaltarlo).
function focoDe(tarjeta, hijo) {
  if (!tarjeta || !hijo) return null;
  const a = tarjeta.getBoundingClientRect(), b = hijo.getBoundingClientRect();
  if (!a.width || !a.height) return null;
  return { x: (b.left - a.left) / a.width, y: (b.top - a.top) / a.height,
           w: b.width / a.width, h: b.height / a.height };
}
const tarjetas = () => [...document.querySelectorAll(".tj")];
const tarjetaCon = (re) => tarjetas().find((t) => re.test((t.querySelector(".tj-h") || t).textContent || ""));
const tarjetaConSel = (sel) => tarjetas().find((t) => t.querySelector(sel));

// Captura por escena. Devuelve { escena: {img, foco} } y lista de fallos.
// Privacidad: si el goleador va oculto (menor sin permiso), NO se captura la
// tarjeta de goleo porque trae su nombre; esa escena usa la tabla enfocando
// a su equipo, o la portada si tampoco se puede.
export async function capturarVistas({ resumen, torneo } = {}) {
  const vistas = {}, fallos = [];
  const cab = document.querySelector(".cab") || document.querySelector(".por") || document.querySelector("header");
  const pie = document.querySelector(".pie") || cab;
  const tResultados = tarjetaCon(/resultado|partidos/i) || tarjetaConSel(".pts");
  const tTabla = tarjetaCon(/tabla/i) || tarjetaConSel(".tb");
  const tGoleo = tarjetaCon(/goleo|goleadores/i);
  const filasTabla = tTabla ? [...tTabla.querySelectorAll(".tb tbody tr")] : [];
  const filasGoleo = tGoleo ? [...tGoleo.querySelectorAll(".tb tbody tr")] : [];
  const partidos = tResultados ? [...tResultados.querySelectorAll(".pt")] : [];

  const poner = async (id, nodo, hijo) => {
    const img = await capturarNodo(nodo);
    if (img) vistas[id] = { img, foco: focoDe(nodo, hijo) };
    else fallos.push(id);
  };
  await poner("portada", cab, cab && cab.querySelector("img,.cab-e"));
  await poner("cierre", pie, pie && pie.querySelector("img"));
  if (resumen && resumen.resultados.length) await poner("resultados", tResultados, partidos[0]);
  if (resumen && resumen.proximos.length) await poner("proximos", tResultados, partidos[partidos.length - 1]);
  if (resumen && resumen.lider) await poner("lider", tTabla, filasTabla[0]);
  if (resumen && resumen.ultimo) await poner("ultimo", tTabla, filasTabla[filasTabla.length - 1]);
  if (resumen && resumen.goleador) {
    if (resumen.goleador.oculto) {
      const filaEquipo = filasTabla.find((f) => f.textContent.includes(resumen.goleador.equipo));
      await poner("goleador", tTabla, filaEquipo || filasTabla[0]);
    } else await poner("goleador", tGoleo, filasGoleo[0]);
  }
  // Respaldo con la pieza existente de compartir.js (tabla/goleo en canvas).
  const faltaTabla = ["lider", "ultimo"].some((id) => resumen && resumen[id] && !vistas[id]);
  const faltaGoleo = resumen && resumen.goleador && !resumen.goleador.oculto && !vistas.goleador;
  if ((faltaTabla || faltaGoleo) && torneo) {
    try {
      const { pintar } = await import("../compartir.js");
      if (faltaTabla) {
        const img = await pintar("tabla", torneo);
        const n = Math.max(1, (torneo.tabla && torneo.tabla.filas.length) || 1);
        if (resumen.lider && !vistas.lider) vistas.lider = { img, foco: { x: .04, y: .30, w: .92, h: .55 / n } };
        if (resumen.ultimo && !vistas.ultimo) vistas.ultimo = { img, foco: { x: .04, y: .30 + .55 * (n - 1) / n, w: .92, h: .55 / n } };
      }
      if (faltaGoleo) {
        const img = await pintar("goleo", torneo);
        vistas.goleador = { img, foco: { x: .04, y: .30, w: .92, h: .18 } };
      }
    } catch { /* queda el aviso de fallos */ }
  }
  // Lo que no se pudo capturar usa la portada real (nunca una escena inventada).
  for (const id of ["resultados", "proximos", "lider", "ultimo", "goleador"])
    if (resumen && (resumen[id] || (id === "resultados" && resumen.resultados.length) ||
        (id === "proximos" && resumen.proximos.length)) && !vistas[id] && vistas.portada)
      vistas[id] = vistas.portada;
  return { vistas, fallos: fallos.filter((id) => !vistas[id] || vistas[id] === vistas.portada) };
}
