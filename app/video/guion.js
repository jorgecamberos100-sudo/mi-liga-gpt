// El guion: frases fijas en español de México, varias por escena, llenadas solo con los datos del resumen (datos.js).
// Cada escena dice lo suyo; el encargado puede corregir el texto antes de crear el video.
// Es puro: lo prueba tests/unit/test_video.mjs.
import { ZONA } from "../config.js";

// Elige una versión según la jornada, para que no salga siempre igual; «otra» la cambia.
const semilla = (s) => [...String(s)].reduce((h, c) => (h * 33 + c.charCodeAt(0)) >>> 0, 5381);
const una = (xs, k) => xs[k % xs.length];
const lista = (xs) => (xs.length < 2 ? xs.join("") : xs.slice(0, -1).join(", ") + " y " + xs[xs.length - 1]);
const g = (n) => `${n} gol${n === 1 ? "" : "es"}`;

// Cómo se cuenta un partido.
function partido(p, k) {
  const pen = p.pl != null && p.pv != null;
  if (p.gl === p.gv && !pen) return una([`${p.local} y ${p.visita} empataron a ${p.gl}`, `${p.local} y ${p.visita} se repartieron los puntos, ${p.gl} a ${p.gv}`], k);
  const gana = p.gl > p.gv || (p.gl === p.gv && p.pl > p.pv), G = gana ? p.local : p.visita, P = gana ? p.visita : p.local, a = Math.max(p.gl, p.gv), b = Math.min(p.gl, p.gv);
  if (pen) return `${G} superó a ${P} en penales, después del ${p.gl} a ${p.gv}`;
  if (a - b >= 4) return una([`${G} goleó ${a} a ${b} a ${P}`, `${G} pasó por encima de ${P}: ${a} a ${b}`], k);
  return una([`${G} le ganó ${a} a ${b} a ${P}`, `${G} venció ${a} a ${b} a ${P}`, `${G} se impuso ${a} a ${b} ante ${P}`], k);
}
function resultados(b, k, varios) {
  const ps = b.partidos, de = varios ? `En ${b.T.nombre}, ` : "";
  const fuerte = ps.slice().sort((x, y) => Math.abs(y.gl - y.gv) - Math.abs(x.gl - x.gv))[0];
  // toda la liga: una frase por categoría (los marcadores van en pantalla), para que el video no pase del minuto
  if (varios) return ps.length === 1 ? `${de}${partido(fuerte, k)}.` : `${de}${ps.length} partidos; el más contundente: ${partido(fuerte, k)}.`;
  if (ps.length <= 4) return de + lista(ps.map((p, i) => partido(p, k + i))) + ".";
  return `${de}se jugaron ${ps.length} partidos. El más contundente: ${partido(fuerte, k)}.`;
}

// Devuelve las escenas en orden. Cada una: { id, tipo, texto, datos }.
export function escribir(R, otra = 0) {
  if (!R || !R.hay) return [];
  const k = semilla(R.categoria + R.jornada) + otra, L = R.liga, varios = !R.una && R.bloques.length > 1, E = [];
  const J = /^la jornada$/i.test(R.jornada) ? "esta jornada" : R.jornada;
  E.push({ id: "portada", tipo: "portada", datos: {}, texto: una([
    `Este es el resumen de ${J} en la ${L.nombre}${R.una ? ", " + R.categoria : ""}.`,
    `Llegó el resumen de ${J}${R.una ? " de " + R.categoria : ""}. Arrancamos.`,
    `${L.nombre}${R.una ? ", " + R.categoria : ""}: esto dejó ${J}.`,
  ], k) });
  R.bloques.forEach((b, i) => E.push({ id: "res-" + b.T.id, tipo: "resultados", datos: { bloque: b }, texto: resultados(b, k + i, varios) }));
  if (R.goleo.length) {
    const x = R.goleo[0];
    E.push({ id: "goleo", tipo: "goleo", datos: { goleo: R.goleo }, texto: varios && R.goleo.length > 1
      ? "Líderes de goleo: " + lista(R.goleo.map((y) => `${y.jugador} en ${y.T.nombre}, con ${y.goles}`)) + "."
      : x.empatados > 1 ? `Arriba del goleo hay empate: ${x.jugador}, de ${x.equipo}, comparte la cima con ${g(x.goles)}.`
        : una([`Al frente del goleo va ${x.jugador}, de ${x.equipo}, con ${g(x.goles)}.`, `El líder de goleo es ${x.jugador}: ${g(x.goles)} con ${x.equipo}.`, `${x.jugador}, de ${x.equipo}, manda en el goleo con ${g(x.goles)}.`], k) });
  }
  if (R.lideres.length) {
    const x = R.lideres[0];
    E.push({ id: "lider", tipo: "lider", datos: { lideres: R.lideres }, texto: varios && R.lideres.length > 1
      ? (x.final ? "Primeros de la fase regular: " : "Primeros lugares: ") + lista(R.lideres.map((y) => `${y.equipo} en ${y.T.nombre}`)) + "."
      : x.final ? una([`${x.equipo} terminó la fase regular en primer lugar, con ${x.pts} puntos.`, `El superlíder de la fase regular fue ${x.equipo}: ${x.pts} puntos.`], k)
        : una([`${x.equipo} manda en la tabla con ${x.pts} puntos.`, `En la cima está ${x.equipo}, con ${x.pts} puntos${x.pj != null ? " en " + x.pj + " partidos" : ""}.`], k) });
  }
  if (R.ultimo) {
    const x = R.ultimo;
    E.push({ id: "ultimo", tipo: "ultimo", datos: { ultimo: x }, texto: x.final
      ? una([`${x.equipo} cerró la fase regular en el lugar ${x.lugar}, con ${x.pts} puntos. El próximo torneo es una nueva oportunidad.`, `En el lugar ${x.lugar} terminó ${x.equipo}, con ${x.pts} puntos. A preparar el siguiente torneo.`], k)
      : una([`${x.equipo} está en el lugar ${x.lugar} con ${x.pts} puntos y va por la remontada.`, `Cierra la tabla ${x.equipo}, con ${x.pts} puntos; todavía hay partidos para levantar.`], k) });
  }
  if (R.proximos.length || L.calendario) {
    const fmt = (iso) => new Date(iso).toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long", timeZone: ZONA });
    E.push({ id: "proximos", tipo: "proximos", datos: { proximos: R.proximos, calendario: R.proximos.length ? "" : L.calendario }, texto: R.proximos.length
      ? "Lo que viene: " + lista(R.proximos.slice(0, 3).map((p) => `${p.local} contra ${p.visita}, el ${fmt(p.fecha)}`)) + "."
      : "Lo que viene: " + L.calendario });
  }
  E.push({ id: "cierre", tipo: "cierre", datos: {}, texto: una([
    `Esto fue el resumen de ${J}. Síguenos para no perderte nada de la ${L.nombre}.`,
    `${L.lema ? L.lema + ". " : ""}Nos vemos en la próxima jornada.`,
    `Gracias por ver el resumen. Comparte este video con tu equipo.`,
  ], k + 1) });
  return E;
}

// Para la voz: lo que se lee raro en voz alta.
const LETRA = { A: "a", B: "be", C: "ce", D: "de", E: "e", F: "efe", G: "ge", H: "hache", I: "i", J: "jota", K: "ka", L: "ele", M: "eme", N: "ene", O: "o", P: "pe", Q: "cu", R: "erre", S: "ese", T: "te", U: "u", V: "uve", W: "doble u", X: "equis", Y: "ye", Z: "zeta" };
export const paraVoz = (t) => String(t).replace(/\b(?:[A-Z]\.){2,}/g, (m) => m.replace(/\./g, "").split("").map((c) => LETRA[c] || c).join(" ") + " ").replace(/ +([,.:;])/g, "$1").replace(/ {2,}/g, " ")
  .replace(/\b1ra\b/gi, "Primera").replace(/\b2da\b/gi, "Segunda").replace(/\bvs\.?\b/gi, "contra").replace(/(\d+)\s*-\s*(\d+)/g, "$1 a $2").replace(/\bpts\b/gi, "puntos").replace(/\bJ(\d+)\b/g, "jornada $1").trim();

// El texto para la publicación: lo mismo que dice el video, junto.
export const publicacion = (R, E) => `${E.map((e) => e.texto).join(" ")}${R.liga.nombre ? "\n\n" + R.liga.nombre : ""}`;
