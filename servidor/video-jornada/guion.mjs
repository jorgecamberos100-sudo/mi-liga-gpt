// Guion del video de la jornada, sacado solo de lo que la liga publica (liga.json). Nada se inventa:
// una escena sin datos se salta. Uso: node guion.mjs <liga.json> <torneo> [jornada] > guion.json
import { readFileSync } from "node:fs";
import { paraVoz } from "../whatsapp/lib/guion.js";

const [, , archivo, torneoId, jornadaPedida] = process.argv;
const L = JSON.parse(readFileSync(archivo, "utf8"));
const T = L.torneos.find((t) => t.id === torneoId) || L.torneos[0];
const jugados = (T.partidos || []).filter((p) => p.gl != null && p.gv != null);
const jornada = jornadaPedida || (jugados[jugados.length - 1] || {}).jornada;
const partidos = jugados.filter((p) => p.jornada === jornada).slice(0, 6);
const frase = (p) => {
  if (p.gl === p.gv) return `${p.local} y ${p.visita} empataron a ${p.gl}`;
  const [g, pe, a, b] = p.gl > p.gv ? [p.local, p.visita, p.gl, p.gv] : [p.visita, p.local, p.gv, p.gl];
  return `${g} ${a - b >= 3 ? "goleó" : "le ganó"} ${a} a ${b} a ${pe}`;
};
const lista = (xs) => (xs.length < 2 ? xs.join("") : xs.slice(0, -1).join(". ") + ". Y " + xs[xs.length - 1]);
const filas = ((T.tabla || {}).filas || []).slice(0, 5), gol = (T.goleo || [])[0];
const escenas = [
  { id: "portada", titulo: `Resumen de la jornada`, sub: `${T.nombre} · ${jornada || ""}`, voz: `¡Bienvenidos al resumen de la jornada de la ${L.nombre}! ${T.nombre}, ${String(jornada || "").replace(/^Cuartos/i, "cuartos de final").replace(/^Semis?/i, "semifinal")}.` },
  partidos.length && { id: "resultados", titulo: "Resultados", partidos: partidos.map((p) => ({ local: p.local, visita: p.visita, gl: p.gl, gv: p.gv })), voz: lista(partidos.map(frase)) + "." },
  filas.length > 1 && { id: "tabla", titulo: "Tabla general", filas: filas.map((f, i) => ({ lugar: i + 1, equipo: f.equipo, pts: f.pts })), voz: `En la tabla general manda ${filas[0].equipo} con ${filas[0].pts} puntos, seguido de ${filas[1].equipo} con ${filas[1].pts}.` },
  gol && { id: "goleo", titulo: "Líder de goleo", jugador: gol.jugador, equipo: gol.equipo, goles: gol.goles, foto: gol.foto || "", voz: `Y el líder de goleo es ${gol.jugador}, de ${gol.equipo}, con ${gol.goles} goles.` },
  { id: "cierre", titulo: L.nombre, sub: L.lema || "", facebook: L.facebook ? (L.facebookNombre || L.nombre) : "", voz: `Esto fue el resumen de la jornada. Síguenos en Facebook. ${L.lema ? "¡" + L.lema + "!" : ""}` },
].filter(Boolean).map((e) => ({ ...e, voz: paraVoz(e.voz.replace(/D\.L\.A\./g, "de ele a")) }));
const escudos = Object.fromEntries((T.equipos || []).filter((e) => typeof e === "object" && e.escudo).map((e) => [e.nombre, e.escudo]));
const fb = L.facebook ? (L.facebookNombre || L.nombre) : "";
process.stdout.write(JSON.stringify({ liga: { nombre: L.nombre, corto: L.corto, colores: L.colores, lema: L.lema || "", facebook: fb }, escudos, torneo: T.nombre, jornada, escenas }, null, 1));
