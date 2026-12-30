// Lo que dice la voz en cada plantilla, con los datos de hoy. Cada renglón trae tres formas:
//   ent: la frase entera (se graba de antemano)   med: una más corta, con menos datos   sin: una frase fija, sin datos   pz: la entera en pedazos; suena cortada, así que es lo último que se usa.
// La plataforma usa la primera que esté grabada. Lo que no se dice, se ve escrito. Nunca se dice algo distinto a lo publicado.
import { letra, dicho, may, junta, fechasVoz } from "./momento.js";
const fijo = (ent) => ({ ent });

// momento: 'partidos' (ya hay partidos con fecha) o 'fase' (solo se sabe la fecha de la ronda)
export const PLANTILLAS = {
  c1: { nombre: "Esto es la liga", voz: "cabina", tempo: 1.13, cola: 1.7, pausa: [.16, .12, .1, .12, .14, .12], pista: 4,
    T: { a: [0, -9], b: [1, -.03], b2: [1, .56], c: [2, -.01], cb: [2, .27], c2: [2, .54], d: [3, -.01], d2: [3, .56], e: [4, -.04], e2: [4, .33], e3: [4, .68], f: [5, -.05], f1: [5, .36], f2: [5, .52], f3: [5, .74] },
    lineas: (D, m) => [fijo(`Esto es ${D.liga}.`),
      D.quedan ? { ent: `Empezaron ${letra(D.equipos, true)} equipos. Quedan ${letra(D.quedan)}.`, sin: "Empezaron muchos. Quedan los mejores." } : { ent: `${may(letra(D.equipos, true))} equipos. ${may(letra(m.n, true))} partidos.`, sin: "Todos los equipos. Una sola cancha." },
      m.modo === "fase" && m.corto === "SEMIS" && !m.vuelta.startsWith("V") ? { ent: `Las semifinales del ${D.temporadaVoz}: ${fechasVoz(m)}.`, sin: "Se vienen las semifinales: marca bien la fecha." } : { ent: `Se viene ${m.titv}: ${fechasVoz(m)}.`.replace("Se viene las", "Se vienen las").replace("Se viene los", "Se vienen los"), pz: ["Se viene lo bueno:", m.titv], sin: "Se viene lo bueno: otra jornada de puro futbol." },
      D.final ? { ent: `Y todo es por la gran final, el ${letra(D.final.n)} de ${D.final.mes.toLowerCase()}.`, sin: "Y todo es por llegar a la gran final." } : fijo("Y todo es por llegar a la gran final."),
      fijo("Síguelo todo en la página de tu liga."), fijo(`${D.liga}. ${D.lemaVoz}.`)] },
  c2: { nombre: "Todo puede pasar", voz: "estadio", tempo: 1.1, cola: 1.6, pausa: [.22, .14, .14, .14, .14], pista: 2,
    T: { a: [0, -9], a2: [0, .6], b: [1, -.02], b2: [1, .4], b3: [1, .6], c: [2, -.05], c2: [2, .54], d: [3, -.05], d2: [3, .36], e: [4, -.05], e2: [4, .42] },
    lineas: (D, m) => { const semi = m.modo === "fase" && D.ida; return [
      semi ? fijo(`En las semis de la ${D.liga}, todo puede pasar.`) : fijo(`En la ${D.liga}, todo puede pasar.`),
      semi ? { ent: `${may(letra(D.semis))} equipos por categoría. Dos partidos. Un solo boleto a la gran final.` } : fijo("Dos equipos en la cancha. Un balón. Y una sola idea: ganar."),
      semi ? { ent: `La ida, del ${letra(D.ida.a)} al ${letra(D.ida.b)} de ${D.ida.mes.toLowerCase()}. La vuelta, del ${letra(D.vta.a)} al ${letra(D.vta.b)}.`, sin: "Primero la ida. Luego la vuelta. Marca las fechas." } : { ent: `Se juega ${m.titv}: ${fechasVoz(m)}.`.replace(/Se juega (las|los)/, "Se juegan $1"), pz: ["Se juega todo en", m.titv], sin: "La fecha ya está puesta. Tú nomás llega." },
      fijo("Vive el partido, y sigue el marcador en la página de tu liga."), fijo(`${D.liga}. ¡Que ruede el balón!`)]; } },
  c3: { nombre: "El sueño de todos", voz: "cancha", tempo: 1.18, cola: 1.6, pausa: [.18, .12, .12, .12, .14, .12], pista: 6, pide: (D) => !!D.final,
    T: { a: [0, -9], a2: [0, .5], b: [1, -.03], b2: [1, .46], c: [2, -.03], c2: [2, .34], c3: [2, .66], d: [3, -.04], d2: [3, .58], e: [4, -.04], f: [5, -.05], f2: [5, .42] },
    lineas: (D) => [fijo(`La pasión por la ${D.liga} conquista cada rincón de ${D.ciudadVoz}.`), { ent: `El sueño de levantar el trofeo del ${D.temporadaVoz} es el de todos.`, sin: "El sueño de levantar el trofeo es el de todos." },
      { ent: `${may(letra(D.equipos, true))} equipos, ${letra(D.categorias.length)} categorías, una sola cima.`, sin: "Muchos equipos, varias categorías, una sola cima." }, { ent: `${may(D.final.dia.toLowerCase())} ${letra(D.final.n)} de ${D.final.mes.toLowerCase()}: la gran final.`, sin: "Y el día más esperado: la gran final." },
      fijo("Partidos, tabla y goleadores, en la página de tu liga."), fijo(`${D.liga}. ¡Que ruede el balón!`)] },
  c4: { nombre: "Vuelve la liga", voz: "estadio", tempo: 1.12, cola: 1.5, pausa: [.2, .16, .14, .14, .2], pista: 1,
    T: { a: [0, -9], a2: [0, .42], b: [1, -.05], b2: [1, .34], b3: [1, .72], c: [2, -.06], d: [3, -.06], d2: [3, .44], e: [4, -.1], e2: [4, .5] },
    lineas: (D, m) => [fijo(m.modo === "fase" ? `¡Vuelve la ${D.liga}!` : `¡No para la ${D.liga}!`),
      { ent: `Agárrate, porque ${fechasVoz(m)} se juega${/^l[ao]s/.test(m.titv) ? "n" : ""} ${m.titv}.`, pz: ["Agárrate, porque se viene", m.titv], sin: "Agárrate, porque se viene otra jornada de puro futbol." },
      { ent: m.dias === 1 ? `Un solo día, en ${D.sedeVoz}.` : `${may(letra(m.dias, true))} días de futbol en ${D.sedeVoz}.`, sin: `Puro futbol en ${D.sedeVoz}.` },
      { ent: m.modo === "fase" ? `${may(letra(m.vivos, true))} equipos, ${letra(m.n, true)} partidos y un solo sueño.` : `${may(letra(m.n, true))} partidos y ni un minuto de descanso.`, sin: "Todos los partidos y ni un minuto de descanso." }, fijo("Búscalos todos en la página de tu liga.")] },
  c5: { nombre: "Los líderes", voz: "cabina", tempo: 1.12, cola: 1.6, pausa: [.25, .14, .12, .16, .14, .14], pista: 3, pide: (D) => D.M.lideres.length === 3,
    T: { a: [0, -9], a2: [0, .62], b: [1, .1], c1: [2, -.08], c2: [2, .31], c3: [2, .62], d: [3, -.05], d2: [3, .5], e: [4, -.06], f: [5, -.08], f2: [5, .4] },
    lineas: (D, m) => [{ ent: `Esto es el ${D.temporadaVoz}.`, sin: "Esto es la liga." }, fijo(D.liguilla ? "Ellos mandaron en la temporada regular." : "Ellos mandan en la tabla."),
      { ent: m.lideres.map((x) => `En ${x.catv}, ${x.voz}`).join(". ") + ".", pz: m.lideres.flatMap((x) => [`En ${x.catv}`, x.voz]), sin: "Los tres primeros lugares de la liga." },
      { ent: D.liguilla ? `Pero en ${m.titv}, la tabla ya no cuenta.` : `Pero en ${m.titv}, nadie tiene nada seguro.`, sin: D.liguilla ? "Pero en la liguilla, la tabla ya no cuenta." : "Pero en la cancha, nadie tiene nada seguro." },
      { ent: `Vívelo ${fechasVoz(m)}, en ${D.sedeVoz}.`, sin: `Vívelo en ${D.sedeVoz}.` }, fijo(`${D.liga}. ${D.lemaVoz}.`)] },
  c6: { nombre: "Duelo", voz: "cancha", tempo: 1.12, cola: 1.1, pausa: [.3, .2, .2, .2, .16], pista: 5, pide: (D) => !!D.M.estelar,
    T: { a: [0, -9], a2: [0, .5], b: [1, -.05], c: [2, -.05], d: [3, -.05], d2: [3, .5], e: [4, -.06], e2: [4, .5] },
    lineas: (D, m) => { const e = m.estelar; return e.tipo === "partido" ? [fijo(`¡Hay duelo en la ${D.liga}!`), { ent: `De un lado, ${e.a.voz}.`, pz: ["De un lado,", e.a.voz], sin: "De un lado, los que quieren todo." }, { ent: `Del otro, ${e.b.voz}.`, pz: ["Del otro,", e.b.voz], sin: "Del otro, los que no se rinden." }, fijo("Se ven las caras en la cancha. ¿Tú a quién le vas?"), fijo("Vívelo, y sigue el marcador en la página de tu liga.")]
      : [fijo(`¡Hay duelo de goleadores en la ${D.liga}!`), { ent: `${e.a.voz}, con ${letra(e.a.num, true)} goles.`, pz: [e.a.voz, `con ${letra(e.a.num, true)} goles`], sin: "De un lado, puro gol." }, { ent: `${e.b.voz}, con ${letra(e.b.num, true)} goles.`, pz: [e.b.voz, `con ${letra(e.b.num, true)} goles`], sin: "Del otro, también." }, fijo("Los dos mandan en el área. ¿Tú a quién le vas?"), fijo("Sigue a los goleadores en la página de tu liga.")]; } },
  c7: { nombre: "Metal y fuego", tresD: true, voz: "cabina", tempo: 1.12, cola: 1.1, pausa: [.3, .16, .16, .16, .2], pista: 2,
    T: { a: [0, -9], b: [1, -.06], b2: [1, .5], c: [2, -.06], c2: [2, .55], d: [3, -.05], d2: [3, .5], e: [4, -.06], e2: [4, .45] },
    lineas: (D, m) => [fijo("Esto se va a poner bueno."), { ent: `Se acerca${/^l[ao]s/.test(m.titv) ? "n" : ""} ${m.titv} de la ${D.liga}.`, pz: ["Ya se acerca lo bueno:", m.titv], sin: "Ya se acerca lo bueno." },
      { ent: m.dias === 1 ? `Este ${m.da.toLowerCase()}, la cancha va a arder.` : `De ${m.da.toLowerCase()} a ${m.db.toLowerCase()}, la cancha va a arder.`, sin: "La cancha va a arder." },
      m.goleo.length >= 3 ? { ent: `Los goleadores traen el pie caliente: ${junta(m.goleo.slice(0, 3).map((g) => g.voz))}.`, pz: ["Los goleadores traen el pie caliente:", ...m.goleo.slice(0, 3).map((g) => g.voz)], sin: "Los goleadores traen el pie caliente." } : fijo("Los goleadores traen el pie caliente."), fijo(`${D.liga}. Puro futbol, puro fuego.`)] },
  c8: { nombre: "Cartel", voz: "cancha", tempo: 1.14, cola: 1.1, pausa: [.25, .16, .16, .16, .16], pista: 6,
    T: { a: [0, -9], a2: [0, .5], b: [1, -.06], b2: [1, .5], c: [2, -.06], c2: [2, .5], d: [3, -.06], d2: [3, .33], d3: [3, .64], e: [4, -.06], e2: [4, .5] },
    lineas: (D, m) => [fijo("Este es el cartel que estabas esperando."), { ent: `${may(m.titv)} de la ${D.liga}.`, pz: ["Se juega", m.titv], sin: `La ${D.liga}, otra vez en la cancha.` }, { ent: `${may(fechasVoz(m))}.`, sin: "Checa bien las fechas." }, fijo("Trae a tu familia, ponte la camiseta y apoya a tu equipo."), fijo("Todos los horarios, en la página de tu liga.")] },
};
// Todas las piezas de esta frase (para grabarlas)
export const textosDe = (l) => [l.ent, l.med, l.sin, ...(l.pz || [])].filter(Boolean);

// ---------- el noticiero ----------
export const AMIGOS = ["estadio", "cabina", "cancha"];
export const entrada = (J, D) => ({ ent: `Esto es el top ten de ${J.voz} de la ${D.liga}.`, sin: `Esto es el top ten de la ${D.liga}.` });
export const salida = (D) => ({ ent: `Esto fue el top ten de la ${D.liga}.` });

// Abre y cierra la voz de la liga; las noticias brincan entre las otras tres. La plantilla es una; lo que cambia son las noticias, su acomodo, los jugadores y los escudos.
export const NOTICIERO = { nombre: "Top 10 de la jornada", plantilla: "n1", tempo: 1.15, cola: 2.1, pausa: [.5, .55], resp: .32,
  T: (n) => ({ a: [0, -9], ...Object.fromEntries([...Array(n - 2)].map((_, i) => ["n" + i, [i + 1, -.24]])), z: [n - 1, -.3] }),
  lineas: (D) => [entrada(D.N.jornada, D), ...D.N.lista.map((n) => n.v), salida(D)], voces: (N) => ["metra", ...N.lista.map((_, i) => vozNoticia(N, i)), "metra"] };

// ---------- los datos que ven las escenas ----------
import { rondas, corto, momento, ultima, MES } from "./momento.js";
export function datos(L, Ts, ahora = Date.now(), marca = {}) {
  const M = momento(L, Ts, ahora); if (!M) return null; const nombre = marca.liga || L.nombre || "Liga", pal = nombre.split(/\s+/), K = Ts.length;
  const mar = [], tab = [], gol = []; Ts.forEach((t) => { const u = ultima(t), f = ((t.tabla || {}).filas || [])[0], g = (t.goleo || [])[0]; if (u) u.L.forEach((p) => { const [a, x, y, b] = p.gl >= p.gv ? [p.local, p.gl, p.gv, p.visita] : [p.visita, p.gv, p.gl, p.local]; mar.push([corto(a), String(x), String(y), corto(b), x - y, x]); }); if (f) tab.push([corto(f.equipo), String(f.pts), t.nombre.toUpperCase()]); if (g && g.jugador) gol.push([g.jugador.toUpperCase(), String(g.goles), t.nombre.toUpperCase()]); });
  mar.sort((a, b) => b[4] - a[4] || b[5] - a[5]); tab.sort((a, b) => b[1] - a[1]); gol.sort((a, b) => b[1] - a[1]);
  const R = rondas(L, K), hoy = Math.floor(ahora / 864e5) - 1, i = R.find((r) => r.v === "IDA" && r.a.d >= hoy), v = R.find((r) => r.v === "VUELTA"), liguilla = Ts.some((t) => (t.partidos || []).some((p) => /cuartos|octavos|semi/i.test(p.jornada || ""))), lema = marca.lema || ["VIVE", "TU LIGA"];
  const par = M.num ? [M.corto, letra(M.num).toUpperCase()] : M.corto === "SEMIS" ? ["SEMI", "FINALES"] : M.corto === "FINAL" ? ["GRAN", "FINAL"] : /CUARTOS|OCTAVOS/.test(M.corto) ? [M.corto, "DE FINAL"] : ["SE JUEGA", M.corto];
  return { giro: 0, par, liga: nombre, uno: (marca.uno || pal[0]).toUpperCase(), dos: (marca.dos || pal.slice(1).join(" ") || "LIGA").toUpperCase(), ciudad: (marca.ciudad || "").toUpperCase(), ciudadVoz: marca.ciudad || "la ciudad", temporada: (L.temporada || "").toUpperCase(), temporadaVoz: (L.temporada || "torneo").replace(/\d{4}/, (x) => letra(x)),
    equipos: Ts.reduce((s, t) => s + t.equipos.length, 0), quedan: liguilla && M.modo === "fase" ? M.vivos : 0, semis: 4, liguilla, categorias: Ts.map((t) => t.nombre.toUpperCase()), ida: i ? { a: String(i.a.n), b: String(i.b.n), da: DIA(i.a), db: DIA(i.b), mes: MES[i.b.m] } : null, vta: v ? { a: String(v.a.n), b: String(v.b.n) } : null, vuelta: v ? `VUELTA: ${v.a.n} AL ${v.b.n} DE ${MES[v.b.m]}` : "",
    final: M.final, sede: (L.sede || "TU CANCHA").toUpperCase(), sedeVoz: L.sede || "tu cancha", lema: lema.map((x) => x.toUpperCase()), lemaVoz: marca.lemaVoz || may(lema.join(" ").toLowerCase()), M, marcador: mar.slice(0, 3).map((x) => x.slice(0, 4)), tabla: tab.slice(0, 3), goleo: gol.slice(0, 3), C: marca.colores || null };
}
const DIA = (f) => "DOMINGO LUNES MARTES MIÉRCOLES JUEVES VIERNES SÁBADO".split(" ")[f.w];
// Las noticias brincan de voz en voz; cada jornada empieza otra
export const vozNoticia = (N, i) => AMIGOS[([...N.clave].reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 7) + i) % 3];
// Los tiempos de cada escena salen de lo que dura cada frase. dur: segundos de cada renglón (null = sin voz: lo que tarda en leerse)
export function tiempos(P, lineas, dur = []) {
  let t = 0; const ini = [], d = lineas.map((l, i) => dur[i] || Math.max(1.5, l.ent.length / 17)); d.forEach((x, i) => { t += P.pausa[i] ?? P.resp ?? .14; ini.push(t); t += x; }); const T = {}; for (const [k, [i, x]] of Object.entries(typeof P.T === "function" ? P.T(lineas.length) : P.T)) T[k] = +Math.max(0, x < -5 ? 0 : ini[i] + (x > 0 ? x * d[i] : x)).toFixed(3); T.fin = +(t + P.cola).toFixed(2); return { T, ini, dur: d };
}
