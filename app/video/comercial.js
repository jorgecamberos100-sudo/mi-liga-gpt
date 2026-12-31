// Los comerciales de la liga para redes (29-dic, Metra): cortos de unos 30 segundos, con energía de comercial deportivo de televisión.
// Voz: siempre Rodrigo, Mauricio o Emiliano (Alex, la voz 15, es solo del asistente). Música: las instrumentales de Metra son para
// los comerciales de partidos que vienen o de eventos de la liga; lo que cuenta resultados lleva la pista del noticiero.
// Son plantillas: cada frase se llena SOLO con lo que la liga tiene publicado. Si falta un dato, esa frase (o esa plantilla) no sale.
// Nunca dice «en vivo», «este domingo» ni un partido que no esté en el calendario con su fecha por venir.
// Es puro (no toca la pantalla): lo prueba tests/unit/test_comercial.mjs.

import { oficiales } from "../reforma/oficiales.js";
const jugado = (p) => p.estado === "played" || (p.gl != null && p.gv != null);
const filas = (T) => (T && T.tabla ? (Array.isArray(T.tabla) ? T.tabla : T.tabla.filas || []) : []);
const goleo = (T) => (T && Array.isArray(T.goleo) ? T.goleo : []);
const nombre = (e) => (typeof e === "string" ? e : (e && e.nombre) || "");
const sinFC = (n) => String(n || "").replace(/\s+F\.?\s?C\.?$/, ""); // en letreros grandes, «Cañoneros» en lugar de «Cañoneros F.C.»
const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
// Fecha y hora en Tijuana (la hora de la liga), sin depender del reloj del aparato.
function enTijuana(f) {
  const d = new Date(f); if (isNaN(d)) return null;
  const p = Object.fromEntries(new Intl.DateTimeFormat("es-MX", { timeZone: "America/Tijuana", weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit", hour12: true }).formatToParts(d).map((x) => [x.type, x.value]));
  const dd = new Date(d.toLocaleString("en-US", { timeZone: "America/Tijuana" }));
  const h = dd.getHours(), m = dd.getMinutes(), hora = `${h % 12 || 12}${m ? ":" + String(m).padStart(2, "0") : ""}`, parte = h < 12 ? "de la mañana" : h < 19 ? "de la tarde" : "de la noche";
  return { dia: DIAS[dd.getDay()], n: dd.getDate(), mes: MESES[dd.getMonth()], hora, parte, p };
}

// Lo que el calendario de la liga dice de lo que viene (texto como lo publica la liga).
function calendario(L) {
  const c = String((L && L.calendario) || ""), out = {};
  const s = /Semifinales?:\s*ida (del \d+ al \d+|el (?:\p{L}+ )?\d+) de (\p{L}+)(?:,\s*vuelta del (\d+) al (\d+)(?: de (\p{L}+))?)?/iu.exec(c);
  if (s) out.semis = { ida: `${s[1]} de ${s[2]}`, vuelta: s[3] ? `del ${s[3]} al ${s[4]} de ${s[5] || s[2]}` : "" };
  const f = /Final:\s*(\w+ \d+ de \w+)(?: de (\d{4}))?/i.exec(c);
  if (f) out.final = f[1];
  return out;
}

// Los partidos que de verdad vienen: con fecha y hora publicadas, en las próximas dos semanas.
export function proximos(Ts, ahora = Date.now()) {
  const out = [];
  Ts.forEach((T) => T.partidos.forEach((p) => { const t = p.fecha ? Date.parse(p.fecha) : NaN; if (!jugado(p) && t > ahora && t < ahora + 14 * 864e5) out.push({ ...p, T, t }); }));
  return out.sort((a, b) => a.t - b.t);
}
// El partido más reciente de cada torneo con marcador, el más contundente de su jornada.
function destacados(Ts) {
  return Ts.map((T) => {
    const js = T.partidos.filter(jugado); if (!js.length) return null;
    const ult = js.map((p) => p.jornada).filter((j) => !/consolaci/i.test(j)).pop() || js[js.length - 1].jornada;
    const ps = js.filter((p) => p.jornada === ult).sort((x, y) => Math.abs(y.gl - y.gv) - Math.abs(x.gl - x.gv));
    return ps.length ? { T, p: ps[0], jornada: ult } : null;
  }).filter(Boolean);
}
function contar(p) {
  if (p.gl === p.gv) return { texto: `${p.local} y ${p.visita} empataron ${p.gl} a ${p.gv}`, G: p.local, P: p.visita, a: p.gl, b: p.gv, empate: true };
  const gana = p.gl > p.gv, G = gana ? p.local : p.visita, P = gana ? p.visita : p.local, a = Math.max(p.gl, p.gv), b = Math.min(p.gl, p.gv);
  return { texto: a - b >= 3 ? `${G} goleó ${a} a ${b} a ${P}` : `${G} le ganó ${a} a ${b} a ${P}`, G, P, a, b };
}

// Corto, para que el comercial quede en unos 30 segundos.
const cierre = (L) => ({ tipo: "cierre", texto: `Síguelo en la página de tu liga. ${L.lema ? L.lema.replace(/\.$/, "") : "Que ruede el balón"}.`, grande: L.nombre, chico: L.lema || "Que ruede el balón" });

// Las plantillas: cada una devuelve sus escenas o null si a la liga le faltan los datos para hacerla.
// Escena: { tipo, texto (lo que dice la voz y la publicación), grande, chico, datos }.
export const PLANTILLAS = [
  {
    id: "temporada", nombre: "La temporada",
    hacer(L, Ts) {
      const eq = Ts.reduce((s, T) => s + (T.equipos || []).length, 0), c = calendario(L); if (!eq || !L.temporada) return null;
      const E = [
        { tipo: "golpe", texto: `La pasión por la ${L.nombre} se vive en cada partido.`, grande: `La pasión por la ${L.nombre}`, chico: "se vive en cada partido" },
        { tipo: "golpe", texto: `El sueño de todos es el ${L.temporada}. Y cada esfuerzo vale la pena.`, grande: `El sueño de todos: ${L.temporada}`, chico: "Cada esfuerzo vale la pena" },
        { tipo: "dato", texto: `${eq} equipos, ${Ts.length === 1 ? "un torneo" : Ts.length + " categorías"} y una sola cima.`, grande: String(eq), chico: `equipos · ${Ts.length === 1 ? "1 torneo" : Ts.length + " categorías"}`, datos: { categorias: Ts.map((T) => T.nombre) } },
      ];
      if (c.semis || c.final) E.push({ tipo: "fecha", texto: [c.semis ? `Las semifinales van ${c.semis.ida}` : "", c.final ? `${c.semis ? ", y" : ""} la gran final es el ${c.final}` : ""].join("") + ".", grande: c.final ? c.final.replace(/^\w+ /, "").toUpperCase() : c.semis.ida.toUpperCase(), chico: c.final ? "La gran final" : "Semifinales" });
      E.push(cierre(L)); return E;
    },
  },
  {
    id: "jornada", nombre: "La liga no para", musica: "noticiero", // son resultados: van con la pista del noticiero, no con las de comerciales
    hacer(L, Ts) {
      const ds = destacados(Ts).slice(0, 2); // dos partidos: con tres pasaba de 40 segundos if (!ds.length) return null;
      const E = [{ tipo: "golpe", texto: `La ${L.nombre} no para.`, grande: `La ${L.nombre} no para`, chico: L.temporada || "" }];
      ds.forEach(({ T, p, jornada }) => { const x = contar(p); E.push({ tipo: "marcador", texto: `En ${T.nombre}, ${jornada.toLowerCase()}: ${x.texto}.`, grande: `${x.a} - ${x.b}`, chico: `${T.nombre} · ${jornada}`, datos: { local: p.local, visita: p.visita, gl: p.gl, gv: p.gv } }); });
      const lider = Ts.map((T) => ({ T, f: filas(T)[0] })).find((x) => x.f && x.f.pts != null);
      if (lider) E.push({ tipo: "dato", texto: `${lider.f.equipo} terminó la fase regular como líder de ${lider.T.nombre}, con ${lider.f.pts} puntos.`, grande: String(lider.f.pts), chico: `puntos · ${sinFC(lider.f.equipo)}`, datos: { equipo: lider.f.equipo } });
      E.push(cierre(L)); return E;
    },
  },
  {
    id: "goleo", nombre: "Esto es la liga",
    hacer(L, Ts) {
      const gs = Ts.map((T) => ({ T, g: goleo(T)[0] })).filter((x) => x.g && x.g.goles).sort((a, b) => b.g.goles - a.g.goles).slice(0, 2); if (!gs.length) return null;
      const c = calendario(L), E = [{ tipo: "golpe", texto: `Esto es ${L.nombre}.`, grande: `Esto es ${L.nombre}`, chico: L.temporada || "" }];
      gs.forEach(({ T, g }) => E.push({ tipo: "goleador", texto: `En ${T.nombre}, ${g.jugador}, de ${g.equipo}, ya suma ${g.goles} goles.`, grande: String(g.goles), chico: `${g.jugador} · ${sinFC(g.equipo)}`, datos: { jugador: g.jugador, equipo: g.equipo, torneo: T.nombre } }));
      if (c.semis) E.push({ tipo: "fecha", texto: `Ahora vienen las semifinales, ${c.semis.ida}.`, grande: "SEMIFINALES", chico: c.semis.ida });
      E.push(cierre(L)); return E;
    },
  },
  {
    id: "previa", nombre: "El partido que viene",
    hacer(L, Ts, ahora) {
      const p = proximos(Ts, ahora)[0]; if (!p) return null; // solo con fecha y hora publicadas, por venir
      const f = enTijuana(p.fecha); if (!f) return null;
      const pronto = p.t - ahora < 6 * 864e5, cuando = pronto ? `este ${f.dia}` : `el ${f.dia} ${f.n} de ${f.mes}`;
      const E = [
        { tipo: "golpe", texto: `${p.T.nombre}, ${p.jornada.toLowerCase()}: todo puede pasar.`, grande: p.jornada.toUpperCase(), chico: `${L.nombre} · ${p.T.nombre}` },
        { tipo: "duelo", texto: `${p.local} recibe a ${p.visita} ${cuando}, a las ${f.hora} ${f.parte}${p.sede ? ", en " + p.sede : ""}.`, grande: "VS", chico: `${f.dia} ${f.n} de ${f.mes} · ${f.hora} ${f.parte}`, datos: { local: p.local, visita: p.visita } },
      ];
      if (p.global && /^\d+\s*-\s*\d+$/.test(p.global)) { const [a, b] = p.global.split("-").map((x) => +x.trim()); if (a !== b) E.push({ tipo: "dato", texto: `${a > b ? p.local : p.visita} llega con ventaja de ${Math.max(a, b)} a ${Math.min(a, b)} en el global.`, grande: `${a} - ${b}`, chico: "Así va el global" }); }
      E.push(cierre(L)); return E;
    },
  },
];

// Las plantillas que esta liga puede hacer hoy, cada una con sus escenas.
export function disponibles(L, Ts, ahora = Date.now()) {
  return PLANTILLAS.map((P) => ({ id: P.id, nombre: P.nombre, musica: P.musica || "comercial", escenas: P.hacer(L, oficiales(Ts), ahora) })).filter((x) => x.escenas && x.escenas.length > 2);
}
