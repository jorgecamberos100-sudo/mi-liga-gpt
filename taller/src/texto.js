// Lo que se le copia a una IA que no se conecta, y cómo se lee lo que contesta. Puro: se prueba sin servidor.
import { puedeCambiar, puedeLeer } from "./app.js";
export class Aviso extends Error {}
export const llano = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const VACIAS = new Set("para como pero este esta estos estas ese esa esos esas que con los las del una uno unos unas por sin mas muy donde cuando quiero cambia cambiar cambie pon poner ponga haz hacer hagas sale salga dice diga tiene tenga sea ser pagina app liga todo toda todos todas solo tambien desde hasta entre sobre".split(" "));
export const palabras = (s) => [...new Set(llano(s).match(/[a-z0-9]{3,}/g) || [])].filter((w) => !VACIAS.has(w)).map((w) => (w.length > 5 ? w.replace(/(es|s)$/, "") : w));
// pares de palabras seguidas («ver tabla»): lo que más ubica un botón o un letrero
const pares = (s) => { const l = llano(s).match(/[a-z0-9]+/g) || [], r = []; for (let i = 0; i < l.length - 1; i++) if (!VACIAS.has(l[i]) && !VACIAS.has(l[i + 1]) && (l[i] + l[i + 1]).length > 6) r.push(l[i] + " " + l[i + 1]); return [...new Set(r)]; };
const veces = (t, w) => { let n = 0, i = -1; while ((i = t.indexOf(w, i + 1)) >= 0 && n < 60) n++; return n; };
export const pista = (t) => (t.match(/^\s*(?:\/\/|\/\*|<!--)\s*(.{0,220})/m) || [, ""])[1].split(/\n/)[0].trim().slice(0, 170);

// Los archivos que más tienen que ver con lo que se pide. archivos: Map ruta -> texto
export function elige(pedido, archivos, cuantos = 6) {
  const w = palabras(pedido), par = pares(pedido), T = [...archivos].map(([r, t]) => [r, llano(t), llano(r + " " + pista(t))]), N = T.length || 1;
  const peso = Object.fromEntries(w.map((x) => [x, Math.log(1 + N / (1 + T.filter((y) => y[1].includes(x)).length))]));
  return T.map(([r, t, p]) => [r, w.reduce((s, x) => s + peso[x] * (Math.log1p(veces(t, x)) + (p.includes(x) ? 2.5 : 0)), par.reduce((s, x) => s + (t.includes(x) ? 9 : 0), 0)) * (/^docs\//.test(r) ? 0.2 : /^app\/video\//.test(r) ? 0.6 : 1)]).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, cuantos).map((x) => x[0]);
}
// Un archivo entero si es corto; si no, los pedazos donde aparecen las palabras.
export function pedazos(texto, w, tope = 9000) {
  if (texto.length <= tope) return [[0, texto]];
  const t = llano(texto), larga = t.length === texto.length, hay = []; if (larga) for (const x of w) { let i = -1, n = 0; while ((i = t.indexOf(x, i + 1)) >= 0 && n++ < 6) hay.push(i); }
  if (!hay.length) return [[0, texto.slice(0, tope)]];
  const V = 1100, l = []; for (const i of hay.sort((a, b) => a - b)) { const a = Math.max(0, i - V), b = Math.min(texto.length, i + V), u = l[l.length - 1]; if (u && a <= u[1]) u[1] = Math.max(u[1], b); else l.push([a, b]); }
  const r = [[0, texto.slice(0, 500)]]; let n = 500; for (const [a, b] of l.sort((x, y) => (y[1] - y[0]) - (x[1] - x[0]))) { if (n + b - a > tope) continue; r.push([a, texto.slice(a, b)]); n += b - a; }
  return r.sort((a, b) => a[0] - b[0]);
}
const FORMA = `CÓMO CONTESTAR
Contesta con un solo bloque de código, tal cual, con estas marcas. Nada se aplica si no viene así.

@@RESUMEN Qué cambiaste, en una frase sencilla
@@ARCHIVO ruta/del/archivo.js
@@BUSCAR
el pedazo exacto que hay hoy, copiado letra por letra, lo bastante largo para que salga una sola vez en el archivo
@@PONER
ese mismo pedazo ya cambiado
@@FIN

- Un @@ARCHIVO por cada pedazo que cambies. Cambia lo mínimo: nada de reescribir archivos enteros.
- Para un archivo nuevo usa @@CONTENIDO en lugar de @@BUSCAR y @@PONER.
- Para quitar un pedazo, deja vacío lo de @@PONER.
- Si te falta ver algo antes de cambiarlo, no adivines: contesta solo con renglones como
@@PIDO app/ui.js
@@PIDO-BUSCAR palabra o texto que buscas
  y te mando eso.`;
const REGLAS = `REGLAS
- Lo que pide el dueño se agrega. No quites ni cambies lo que ya existe, salvo que lo pida.
- El diseño ya está aprobado: usa los colores, letras y piezas que ya hay. Nada de textos inventados ni datos de ejemplo.
- Es JavaScript sin librerías. Lo que se ve va en español de México. Debe verse bien en celular y en computadora, en claro y en oscuro.
- Nunca pongas claves, correos ni teléfonos en el código.`;
const caja = (r, l, total) => l.map(([de, t]) => `=== ${r} (${l.length === 1 && t.length === total ? "completo" : `pedazo desde la letra ${de} de ${total}`})\n${t}`).join("\n");
export function armaPedido({ app, pedido, archivos, rutas }) {
  const w = [...pares(pedido), ...palabras(pedido)], mapa = [...archivos].filter(([r]) => puedeCambiar(r) && !/^(docs|app\/video\/estudio\/plantillas)\//.test(r)).map(([r, t]) => `${r}: ${pista(t).slice(0, 90)}`).join("\n");
  return `Ayúdame a cambiar el código de ${app.nombre}, una página y app de una liga de futbol.\n\nLO QUE QUIERO\n${pedido.trim()}\n\n${REGLAS}\n\n${FORMA}\n\nARCHIVOS QUE TIENEN QUE VER\n${rutas.map((r) => caja(r, pedazos(archivos.get(r), w), archivos.get(r).length)).join("\n\n")}\n\nTODOS LOS ARCHIVOS (por si necesitas pedir otro)\n${mapa}\n\nRecuerda: contesta solo con el bloque de marcas @@.`;
}
export function armaMas({ pide, archivos }) {
  const sale = pide.slice(0, 6).map((p) => {
    if (p.buscar) { const h = busca(archivos, p.buscar, 8); return `=== Búsqueda de «${p.buscar}»\n${h.length ? h.map((x) => `${x.ruta} (letra ${x.en}): …${x.trozo}…`).join("\n") : "No aparece."}`; }
    const t = puedeLeer(p.ruta) && archivos.get(p.ruta); if (t == null || t === false) return `=== ${p.ruta}\nEse archivo no se puede ver desde aquí.`;
    const de = Math.max(0, Math.min(p.desde || 0, t.length)), q = t.slice(de, de + 30000); return caja(p.ruta, [[de, q]], t.length) + (de + 30000 < t.length ? `\n(sigue: @@PIDO ${p.ruta} ${de + 30000})` : "");
  });
  return `Aquí está lo que pediste. Sigue con el mismo cambio y contesta con el bloque de marcas @@.\n\n${sale.join("\n\n")}`;
}
export function busca(archivos, que, tope = 20) {
  const q = llano(que).trim(), l = []; if (q.length < 2) return l;
  for (const [ruta, t] of archivos) { const x = llano(t); let i = -1, n = 0; while ((i = x.indexOf(q, i + 1)) >= 0 && n++ < 4) { l.push({ ruta, en: i, trozo: t.slice(Math.max(0, i - 90), i + q.length + 130).replace(/\s*\n\s*/g, " ⏎ ") }); if (l.length >= tope) return l; } }
  return l;
}
// La respuesta de la IA, aunque venga con cercas de código, comillas raras o texto alrededor.
export function lee(t) {
  const L = String(t || "").replace(/\r/g, "").split("\n"), r = { resumen: "", cambios: [], pide: [], mal: [] }; let c = null, donde = null;
  const cierra = () => { if (!c) return; for (const k of ["buscar", "poner", "contenido"]) if (c[k] != null) c[k] = c[k].join("\n"); if (c.contenido != null) r.cambios.push({ archivo: c.archivo, contenido: c.contenido + "\n" }); else if (c.buscar && c.poner != null) r.cambios.push({ archivo: c.archivo, buscar: c.buscar, poner: c.poner }); else if (c.archivo) r.mal.push(`El cambio de ${c.archivo} llegó incompleto.`); c = donde = null; };
  for (const x of L) {
    const m = x.match(/^\s*(?:>\s*)?@@\s*(RESUMEN|ARCHIVO|BUSCAR|PONER|CONTENIDO|FIN|PIDO-BUSCAR|PIDO)\b:?\s*(.*?)\s*$/); if (!m) { if (donde && c) c[donde].push(x); continue; }
    const [, q, d] = m, limpio = d.replace(/^[`"'«]+|[`"'»]+$/g, "");
    if (q === "RESUMEN") r.resumen = limpio.slice(0, 200); else if (q === "ARCHIVO") { cierra(); c = { archivo: limpio.replace(/^\.?\//, "") }; }
    else if (q === "FIN") cierra(); else if (q === "PIDO-BUSCAR") limpio && r.pide.push({ buscar: limpio.slice(0, 120) }); else if (q === "PIDO") { const y = limpio.match(/^(\S+?)(?:\s+(\d+))?$/); if (y) r.pide.push({ ruta: y[1].replace(/^\.?\//, ""), desde: +y[2] || 0 }); }
    else if (c) { if (q === "BUSCAR" && c.buscar) { const a = c.archivo; cierra(); c = { archivo: a }; } donde = q.toLowerCase(); c[donde] = []; }
  }
  cierra(); return r;
}
const sinCerca = (s) => s.replace(/^\s*```[\w-]*\n/, "").replace(/\n```\s*$/, "");
// Cambia un pedazo que debe salir una sola vez. Si no está igual, lo intenta sin fijarse en espacios ni comillas inclinadas.
export function pon(texto, buscar, poner, ruta = "el archivo") {
  for (const [b, p] of [[buscar, poner], [sinCerca(buscar), sinCerca(poner)], [sinCerca(buscar).trim(), sinCerca(poner).trim()]]) { if (!b) continue; const i = texto.indexOf(b); if (i < 0) continue; if (texto.indexOf(b, i + 1) >= 0) throw new Aviso(`En ${ruta} ese pedazo sale más de una vez. Hace falta uno más largo.`); return texto.slice(0, i) + p + texto.slice(i + b.length); }
  const b = sinCerca(buscar).trim(); if (b.length > 12) { const e = b.split(/\s+/).map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/["“”]/g, '["“”]').replace(/['‘’]/g, "['‘’]")).join("\\s+"), h = [...texto.matchAll(new RegExp(e, "g"))]; if (h.length === 1) return texto.slice(0, h[0].index) + sinCerca(poner).trim() + texto.slice(h[0].index + h[0][0].length); }
  throw new Aviso(`En ${ruta} no encontré el pedazo que hay que cambiar.`);
}
