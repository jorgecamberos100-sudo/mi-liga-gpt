// Lo que dice la voz en cada plantilla, con los datos de hoy. Cada renglón trae tres formas:
//   ent: la frase entera (se graba de antemano)   med: una más corta, con menos datos   sin: una frase fija, sin datos   pz: la entera en pedazos; suena cortada, así que es lo último que se usa.
// La plataforma usa la primera que esté grabada. Lo que no se dice, se ve escrito. Nunca se dice algo distinto a lo publicado.
import { letra, dicho, may, junta, fechasVoz, suave } from "./momento.js";
const fijo = (ent) => ({ ent });

// momento: 'partidos' (ya hay partidos con fecha) o 'fase' (solo se sabe la fecha de la ronda)
// «Este domingo» solo si de verdad es el que viene; si falta más de una semana se dice la fecha completa
const unDia = (m) => (m.faltan <= 6 ? `Este ${m.da.toLowerCase()}` : `El ${m.da.toLowerCase()} ${letra(m.a)} de ${m.mes.toLowerCase()}`);
export const PLANTILLAS = {
  c1: { nombre: "Esto es la liga", voz: "cabina", tempo: 1.13, cola: 1.7, pausa: [.16, .12, .1, .12, .14, .12], pista: 4,
    T: { a: [0, -9], b: [1, -.03], b2: [1, .56], c: [2, -.01], cb: [2, .27], c2: [2, .54], d: [3, -.01], d2: [3, .56], e: [4, -.04], e2: [4, .33], e3: [4, .68], f: [5, -.05], f1: [5, .36], f2: [5, .52], f3: [5, .74] },
    lineas: (D, m) => [fijo(D.division ? `Esto es ${D.ligaL}.` : `Esto es ${D.liga}.`),
      D.quedan ? { ent: `Empezaron ${letra(D.equipos, true)} equipos. Quedan ${letra(D.quedan)}.`, sin: "Empezaron muchos. Quedan los mejores." } : { ent: `${may(letra(D.equipos, true))} equipos. ${may(letra(m.n, true))} partido${m.n === 1 ? "" : "s"}.`, sin: "Todos los equipos. Una sola cancha." },
      m.modo === "fase" && m.corto === "SEMIS" && !m.vuelta.startsWith("V") ? { ent: `Las semifinales del ${D.temporadaVoz}${m.dias === 1 ? " son" : ":"} ${fechasVoz(m)}.`, sin: "Se vienen las semifinales: marca bien la fecha." } : { ent: `Se viene ${m.titv}: ${fechasVoz(m)}.`.replace("Se viene las", "Se vienen las").replace("Se viene los", "Se vienen los"), pz: ["Se viene lo bueno:", m.titv], sin: "Se viene lo bueno: otra jornada de puro futbol." },
      D.final ? { ent: `Y todo es por la gran final, el ${letra(D.final.n)} de ${D.final.mes.toLowerCase()}.`, sin: "Y todo es por llegar a la gran final." } : fijo("Y todo es por llegar a la gran final."),
      fijo("Síguelo todo en la página de tu liga."), fijo(`${D.liga}. ${D.lemaVoz}.`)] },
  c2: { nombre: "Todo puede pasar", voz: "estadio", tempo: 1.1, cola: 1.6, pausa: [.22, .14, .14, .14, .14], pista: 2,
    T: { a: [0, -9], a2: [0, .6], b: [1, -.02], b2: [1, .4], b3: [1, .6], c: [2, -.05], c2: [2, .54], d: [3, -.05], d2: [3, .36], e: [4, -.05], e2: [4, .42] },
    lineas: (D, m) => { const semi = m.modo === "fase" && D.ida; return [
      semi ? fijo(`En las semis de ${D.ligaL}, todo puede pasar.`) : fijo(`En ${D.ligaL}, todo puede pasar.`),
      semi ? { ent: `${may(letra(D.semis))} equipos${D.categorias.length > 1 ? " por categoría" : ""}. Dos partidos. Un solo boleto a la gran final.` } : fijo("Dos equipos en la cancha. Un balón. Y una sola idea: ganar."),
      semi ? { ent: `La ida, ${D.ida.b ? `del ${letra(D.ida.a)} al ${letra(D.ida.b)}` : `el ${D.ida.da.toLowerCase()} ${letra(D.ida.a)}`} de ${D.ida.mes.toLowerCase()}. La vuelta, ${D.vta.b ? `del ${letra(D.vta.a)} al ${letra(D.vta.b)}` : `el ${D.vta.da.toLowerCase()} ${letra(D.vta.a)}`}.`, sin: "Primero la ida. Luego la vuelta. Marca las fechas." } : { ent: `Se juega ${m.titv}: ${fechasVoz(m)}.`.replace(/Se juega (las|los)/, "Se juegan $1"), pz: ["Se juega todo en", m.titv], sin: "La fecha ya está puesta. Tú nomás llega." },
      fijo("Vive el partido, y sigue el marcador en la página de tu liga."), fijo(`${D.liga}. ¡Que ruede el balón!`)]; } },
  c3: { nombre: "El sueño de todos", voz: "cancha", tempo: 1.18, cola: 1.6, pausa: [.18, .12, .12, .12, .14, .12], pista: 6, pide: (D) => !!D.final,
    T: { a: [0, -9], a2: [0, .5], b: [1, -.03], b2: [1, .46], c: [2, -.03], c2: [2, .34], c3: [2, .66], d: [3, -.04], d2: [3, .58], e: [4, -.04], f: [5, -.05], f2: [5, .42] },
    lineas: (D) => [fijo(`La pasión por la ${D.liga} conquista cada rincón de ${D.ciudadVoz}.`), { ent: `El sueño de levantar el trofeo del ${D.temporadaVoz} es el de todos.`, sin: "El sueño de levantar el trofeo es el de todos." },
      { ent: `${may(letra(D.equipos, true))} equipos, ${D.categorias.length > 1 ? letra(D.categorias.length) + " categorías, " : ""}una sola cima.`, sin: "Muchos equipos, varias categorías, una sola cima." }, { ent: `${may(D.final.dia.toLowerCase())} ${letra(D.final.n)} de ${D.final.mes.toLowerCase()}: la gran final.`, sin: "Y el día más esperado: la gran final." },
      fijo("Partidos, tabla y goleadores, en la página de tu liga."), fijo(`${D.liga}. ¡Que ruede el balón!`)] },
  c4: { nombre: "Vuelve la liga", voz: "estadio", tempo: 1.12, cola: 1.5, pausa: [.2, .16, .14, .14, .2], pista: 1,
    T: { a: [0, -9], a2: [0, .42], b: [1, -.05], b2: [1, .34], b3: [1, .72], c: [2, -.06], d: [3, -.06], d2: [3, .44], e: [4, -.1], e2: [4, .5] },
    lineas: (D, m) => [fijo(m.modo === "fase" ? `¡Vuelve ${D.ligaL}!` : `¡No para ${D.ligaL}!`),
      { ent: `Agárrate, porque ${fechasVoz(m)} se juega${/^l[ao]s/.test(m.titv) ? "n" : ""} ${m.titv}.`, pz: ["Agárrate, porque se viene", m.titv], sin: "Agárrate, porque se viene otra jornada de puro futbol." },
      { ent: m.dias === 1 ? `Un solo día, en ${D.sedeVoz}.` : `${may(letra(m.dias, true))} días de futbol en ${D.sedeVoz}.`, sin: `Puro futbol en ${D.sedeVoz}.` },
      { ent: m.modo === "fase" ? `${may(letra(m.vivos, true))} equipos, ${letra(m.n, true)} partido${m.n === 1 ? "" : "s"} y un solo sueño.` : `${may(letra(m.n, true))} partido${m.n === 1 ? "" : "s"} y ni un minuto de descanso.`, sin: "Todos los partidos y ni un minuto de descanso." }, fijo("Búscalos todos en la página de tu liga.")] },
  c5: { nombre: "Los líderes", voz: "cabina", tempo: 1.12, cola: 1.6, pausa: [.25, .14, .12, .16, .14, .14], pista: 3, pide: (D) => D.M.lideres.length === 3,
    T: { a: [0, -9], a2: [0, .62], b: [1, .1], c1: [2, -.08], c2: [2, .31], c3: [2, .62], d: [3, -.05], d2: [3, .5], e: [4, -.06], f: [5, -.08], f2: [5, .4] },
    lineas: (D, m) => [{ ent: `Esto es el ${D.temporadaVoz}.`, sin: "Esto es la liga." }, fijo(D.liguilla ? "Ellos mandaron en la temporada regular." : "Ellos mandan en la tabla."),
      { ent: m.lideres.map((x) => `En ${x.catv}, ${x.voz}`).join(". ") + ".", pz: m.lideres.flatMap((x) => [`En ${x.catv}`, x.voz]), sin: "Los tres primeros lugares de la liga." },
      { ent: D.liguilla ? `Pero en ${m.titv}, la tabla ya no cuenta.` : `Pero en ${m.titv}, nadie tiene nada seguro.`, sin: D.liguilla ? "Pero en la liguilla, la tabla ya no cuenta." : "Pero en la cancha, nadie tiene nada seguro." },
      { ent: `Vívelo ${fechasVoz(m)}, en ${D.sedeVoz}.`, sin: `Vívelo en ${D.sedeVoz}.` }, fijo(`${D.liga}. ${D.lemaVoz}.`)] },
  c6: { nombre: "Duelo", voz: "cancha", tempo: 1.12, cola: 1.1, pausa: [.3, .2, .2, .2, .16], pista: 5, pide: (D) => !!D.M.estelar,
    T: { a: [0, -9], a2: [0, .5], b: [1, -.05], c: [2, -.05], d: [3, -.05], d2: [3, .5], e: [4, -.06], e2: [4, .5] },
    lineas: (D, m) => { const e = m.estelar; return e.tipo === "partido" ? [fijo(`¡Hay duelo en ${D.ligaL}!`), { ent: `De un lado, ${e.a.voz}.`, pz: ["De un lado,", e.a.voz], sin: "De un lado, los que quieren todo." }, { ent: `Del otro, ${e.b.voz}.`, pz: ["Del otro,", e.b.voz], sin: "Del otro, los que no se rinden." }, fijo("Se ven las caras en la cancha. ¿Tú a quién le vas?"), fijo("Vívelo, y sigue el marcador en la página de tu liga.")]
      : [fijo(`¡Hay duelo de goleadores en ${D.ligaL}!`), { ent: `${e.a.voz}, con ${letra(e.a.num, true)} goles.`, pz: [e.a.voz, `con ${letra(e.a.num, true)} goles`], sin: "De un lado, puro gol." }, { ent: `${e.b.voz}, con ${letra(e.b.num, true)} goles.`, pz: [e.b.voz, `con ${letra(e.b.num, true)} goles`], sin: "Del otro, también." }, fijo("Los dos mandan en el área. ¿Tú a quién le vas?"), fijo("Sigue a los goleadores en la página de tu liga.")]; } },
  c7: { nombre: "Metal y fuego", tresD: true, voz: "cabina", tempo: 1.12, cola: 1.1, pausa: [.3, .16, .16, .16, .2], pista: 2,
    T: { a: [0, -9], b: [1, -.06], b2: [1, .5], c: [2, -.06], c2: [2, .55], d: [3, -.05], d2: [3, .5], e: [4, -.06], e2: [4, .45] },
    lineas: (D, m) => [fijo("Esto se va a poner bueno."), { ent: `Se acerca${/^l[ao]s/.test(m.titv) ? "n" : ""} ${m.titv} de ${D.ligaL}.`, pz: ["Ya se acerca lo bueno:", m.titv], sin: "Ya se acerca lo bueno." },
      { ent: m.dias === 1 ? `${unDia(m)}, la cancha va a arder.` : `De ${m.da.toLowerCase()} a ${m.db.toLowerCase()}, la cancha va a arder.`, sin: "La cancha va a arder." },
      m.goleo.length >= 3 ? { ent: `Los goleadores traen el pie caliente: ${junta(m.goleo.slice(0, 3).map((g) => g.voz))}.`, pz: ["Los goleadores traen el pie caliente:", ...m.goleo.slice(0, 3).map((g) => g.voz)], sin: "Los goleadores traen el pie caliente." } : fijo("Los goleadores traen el pie caliente."), fijo(`${D.liga}. Puro futbol, puro fuego.`)] },
  c8: { nombre: "Cartel", voz: "cancha", tempo: 1.14, cola: 1.1, pausa: [.25, .16, .16, .16, .16], pista: 6,
    T: { a: [0, -9], a2: [0, .5], b: [1, -.06], b2: [1, .5], c: [2, -.06], c2: [2, .5], d: [3, -.06], d2: [3, .33], d3: [3, .64], e: [4, -.06], e2: [4, .5] },
    lineas: (D, m) => [fijo("Este es el cartel que estabas esperando."), { ent: `${may(m.titv)} de ${D.ligaL}.`, pz: ["Se juega", m.titv], sin: `La ${D.liga}, otra vez en la cancha.` }, { ent: `${may(fechasVoz(m))}.`, sin: "Checa bien las fechas." }, fijo("Trae a tu familia, ponte la camiseta y apoya a tu equipo."), fijo("Todos los horarios, en la página de tu liga.")] },
  // ---------- los que salen de volver a ver el video de ejemplo: golf, NFL, boxeo, cartel de dos rivales y día gigante. Estos se acomodan solos en vertical y en horizontal ----------
  c9: { nombre: "En la mira", ancho: true, voz: "estadio", tempo: 1.12, cola: 1.9, pausa: [.5, .75, .3, .35, .5], pista: 1,
    T: { a: [0, -9], b: [1, -.55], b2: [1, .35], c: [2, -.2], c2: [2, .5], d: [3, -.2], e: [4, -.35] },
    lineas: (D, m) => [fijo("Un toque. Un pase. Un gol."), fijo(`Así se vive el futbol en ${D.ligaL}.`), { ent: `Apúntalo: ${m.titv}, ${fechasVoz(m)}.`, pz: ["Apúntalo:", m.titv], sin: "Apúntalo bien, porque ya viene lo bueno." }, fijo(`En ${D.sedeVoz}, donde nacen las historias.`), fijo("Todo lo tienes en la página de tu liga.")] },
  c10: { nombre: "Esto es futbol", ancho: true, duelo: true, voz: "cabina", tempo: 1.13, cola: 2, pausa: [.55, .7, .3, .4, .35], pista: 4, pide: (D) => !!D.M.estelar,
    T: { a: [0, -9], b: [1, -.6], b2: [1, .45], c: [2, -.2], d: [3, -.25], e: [4, -.3] },
    lineas: (D, m) => { const e = m.estelar, P = e.tipo === "partido"; return [fijo(D.division ? `Esto es ${D.ligaL}.` : `Esto es ${D.liga}.`), P ? { ent: `${e.a.voz} contra ${e.b.voz}.`, pz: [e.a.voz, "contra", e.b.voz], sin: "Dos equipos, y un solo balón." } : { ent: `${e.a.voz}, de ${e.a.dev}, contra ${e.b.voz}, de ${e.b.dev}.`, pz: [e.a.voz, "contra", e.b.voz], sin: "Dos goleadores, y un solo trono." }, P ? { ent: `${may(e.cuando)}.`, sin: "La cita ya está puesta." } : { ent: `${may(letra(e.a.num, true))} goles contra ${letra(e.b.num)}.`, sin: "Los dos traen el gol en la sangre." }, fijo("¿Tú de qué lado estás?"), fijo(P ? "Sigue el marcador en la página de tu liga." : "Sigue a los goleadores en la página de tu liga.")]; } },
  c11: { nombre: "Noche de pelea", ancho: true, duelo: true, voz: "cancha", tempo: 1.12, cola: 1.9, pausa: [.6, .7, .4, .45, .45], pista: 5, pide: (D) => !!D.M.estelar,
    T: { a: [0, -9], b: [1, -.3], c: [2, -.3], d: [3, -.45], e: [4, -.3] },
    lineas: (D, m) => { const e = m.estelar; return [fijo("Que se prendan las luces."), { ent: `En una esquina, ${e.a.voz}.`, pz: ["En una esquina,", e.a.voz], sin: "En una esquina, los que quieren todo." }, { ent: `En la otra, ${e.b.voz}.`, pz: ["En la otra,", e.b.voz], sin: "En la otra, los que no se rinden." }, fijo("Solo uno se va a llevar los aplausos."), fijo(`${D.liga}. Que gane el mejor.`)]; } },
  c12: { nombre: "Cara a cara", ancho: true, duelo: true, voz: "estadio", tempo: 1.13, cola: 2.1, pausa: [.5, .65, .3, .5], pista: 2, pide: (D) => !!D.M.estelar,
    T: { a: [0, -9], b: [1, -.5], c: [2, -.25], d: [3, -.35] },
    lineas: (D, m) => { const e = m.estelar; return [fijo("Este duelo no te lo puedes perder."), { ent: suave(`${e.a.voz} y ${e.b.voz}, frente a frente.`), pz: [e.a.voz, "contra", e.b.voz], sin: "Los dos, frente a frente." }, e.tipo === "partido" ? { ent: `Es el ${e.cuando}.`, sin: "La fecha ya está puesta." } : { ent: `${may(letra(e.a.num, true))} goles uno, ${letra(e.b.num)} el otro.`, sin: "Y ninguno quiere quedarse atrás." }, fijo(`${D.liga}. ${D.lemaVoz}.`)]; } },
  c13: { nombre: "Día grande", ancho: true, voz: "cabina", tempo: 1.13, cola: 2, pausa: [.5, .5, .4, .4, .5], pista: 3,
    T: { a: [0, -9], b: [1, -.3], c: [2, -.3], c2: [2, .5], d: [3, -.3], e: [4, -.35] },
    lineas: (D, m) => [{ ent: m.dias === 1 ? `${unDia(m)} no hagas planes.` : `De ${m.da.toLowerCase()} a ${m.db.toLowerCase()}, no hagas planes.`, sin: "Ya hay fecha, y es de las buenas." }, { ent: `Se juega${/^l[ao]s/.test(m.titv) ? "n" : ""} ${m.titv} de ${D.ligaL}.`, sin: `Se juega ${D.ligaL}.` }, m.estelar && m.estelar.tipo === "partido" ? { ent: `El plato fuerte: ${m.estelar.a.voz} contra ${m.estelar.b.voz}.`, pz: ["El plato fuerte:", m.estelar.a.voz, "contra", m.estelar.b.voz], sin: "Y todos los partidos valen oro." } : { ent: `${may(letra(m.vivos, true))} equipos, y todos quieren lo mismo.`, sin: "Todos quieren lo mismo: ganar." }, fijo("Llega temprano, trae a los tuyos y disfruta."), fijo(`${D.liga}. ¡Que ruede el balón!`)] },
  c14: { nombre: "Cartelera", ancho: true, duelo: true, voz: "cancha", tempo: 1.15, cola: 1.9, pausa: [.5, .5, .55, .55, .5, .45], pista: 6, pide: (D) => D.M.lista.length >= 3,
    T: { a: [0, -9], p0: [1, -.35], p1: [2, -.35], p2: [3, -.35], d: [4, -.3], e: [5, -.35] },
    lineas: (D, m) => { const L = m.lista.slice(0, 3), n = m.lista.length - 3; return [fijo("Agárrate, que esta es la cartelera."), ...L.map((x, i) => ({ ent: `${dicho(x.an)} contra ${dicho(x.bn)}.`, pz: [dicho(x.an), "contra", dicho(x.bn)], sin: ["Aquí nadie viene a pasear.", "Este también promete.", "Y este va a sacar chispas."][i] })), n > 0 ? { ent: n === 1 ? "Y un partido más." : `Y ${letra(n, true)} partidos más.`, sin: "Y todavía hay más." } : fijo("Escoge el tuyo y no faltes."), fijo("Los horarios, en la página de tu liga.")]; } },
};
// Todas las piezas de esta frase (para grabarlas)
export const textosDe = (l) => [l.ent, l.med, l.sin, ...(l.pz || [])].filter(Boolean);

// ---------- el noticiero ----------
export const AMIGOS = ["estadio", "cabina", "cancha"], LOCUTOR = "jorge";
// Cómo se reparten las voces. c: una sola voz de principio a fin.  b: esa voz abre y cierra, y dos de las otras cuentan las noticias.  a: solo las tres de los comerciales, dos por noticiero.
export const MODOS_VOZ = { c: "Una sola voz", b: "Voz oficial en la entrada y la despedida", a: "Dos de las tres voces de siempre" };
const PARES = [[0, 1], [1, 2], [2, 0], [1, 0], [2, 1], [0, 2]];
// n: cuántos noticieros lleva la liga; cada uno estrena pareja
export const parDe = (n = 0) => PARES[((n % 6) + 6) % 6].map((i) => AMIGOS[i]);
export const entrada = (N, D) => { const cola = `en ${D.liga.startsWith("Liga") ? "la " : ""}${D.liga}.`, del = (v) => v.replace(/^el /, "del "); return N.dia ? { ent: `Esto es lo mejor ${del(N.dia.voz)}${N.division ? `, en ${N.division.voz}, de la ${D.liga}.` : `, ${cola}`}`, sin: `Esto es lo mejor de la ${D.liga}.` } : { ent: N.division ? `Esto es el top ten de ${N.division.voz}, ${cola}` : `Esto es el top ten de ${N.jornada.voz} de la ${D.liga}.`, sin: `Esto es el top ten de la ${D.liga}.` }; };
export const salida = (N, D) => ({ ent: N.lista.length >= 10 ? `Esto fue el top ten de la ${D.liga}.` : `Esto fue lo mejor de la ${D.liga}.` });
export const numero = (n) => ({ ent: `¡Número ${letra(n)}!` });
// Renglones: entrada, enfoque, y por cada noticia su número, el hecho y el remate; al final, lo que viene y la despedida
export const NOTICIERO = { nombre: "Top 10 de la jornada", plantilla: "n2", ancho: true, tempo: 1.12,
  lineas: (D) => [entrada(D.N, D), D.N.apertura, ...D.N.lista.flatMap((n) => [numero(n.num), ...n.v]), D.N.viene, salida(D.N, D)],
  voces: (N, modo = "c", par = parDe(0)) => { const k = N.lista.length, de = (i) => (modo === "c" ? LOCUTOR : par[i % 2]); return [modo === "a" ? par[0] : LOCUTOR, de(1), ...[...Array(k)].flatMap((_, i) => [de(i), de(i), de(i)]), de(k), modo === "a" ? par[1] : LOCUTOR]; } };
// Los tiempos del noticiero. dur: lo que dura cada renglón; eco: en qué segundo de su frase se dice el nombre de la liga (la firma); en, fuera: los clips de entrada y de salida { toca: cuándo aparece el escudo completo, dura }
// La palabra de la firma cae justo cuando el escudo queda completo, al entrar y al salir. Entre noticia y noticia hay música sola.
export function tiemposNoticiero(D, lineas, dur, eco, en, fuera) {
  const k = D.N.lista.length, d = lineas.map((l, i) => dur[i] || Math.max(i > 1 && i < 2 + k * 3 && (i - 2) % 3 === 0 ? .7 : 1.5, l.ent.length / 17)), ini = [], T = { a: 0 }, g = (i) => (eco[i] == null ? d[i] - .75 : eco[i]); ini[0] = Math.max(.6, en.toca - g(0)); let t = Math.max(en.dura, ini[0] + d[0] + .9); T.b = t; ini[1] = t + .45; t = ini[1] + d[1] + .55;
  for (let i = 0; i < k; i++) { const q = 2 + i * 3; T["n" + i] = t; const grande = i === k - 1; ini[q] = t + (grande ? .95 : .55); const c = Math.max(t + (grande ? 2.1 : 1.45), ini[q] + d[q] + .15); T["c" + i] = c; ini[q + 1] = c + .3; ini[q + 2] = ini[q + 1] + d[q + 1] + .3; T["r" + i] = ini[q + 2]; t = ini[q + 2] + d[q + 2] + .75; }
  const v = 2 + k * 3; T.v = t; ini[v] = t + .5; t = ini[v] + d[v] + .6; T.z = t; ini[v + 1] = Math.max(t + .25, t + fuera.toca - g(v + 1)); T.zt = ini[v + 1] + g(v + 1); T.zc = T.zt - fuera.toca; T.fin = +(Math.max(T.zc + fuera.dura, ini[v + 1] + d[v + 1] + 1.6)).toFixed(2); for (const q in T) T[q] = +(+T[q]).toFixed(3); return { T, ini, dur: d, cinta: [T.b + .5, T.z] };
}

// ---------- los datos que ven las escenas ----------
import { rondas, corto, momento, ultima, MES } from "./momento.js";
import { escudoDe } from "../../reforma/escudos.js";
import { oficiales } from "../../reforma/oficiales.js";
export function datos(L, Ts, ahora = Date.now(), marca = {}, division = null) {
  Ts = oficiales(Ts); const M = momento(L, Ts, ahora); if (!M) return null; const nombre = marca.liga || L.nombre || "Liga", pal = nombre.split(/\s+/), K = Ts.length;
  const mar = [], tab = [], gol = []; Ts.forEach((t) => { const u = ultima(t), f = ((t.tabla || {}).filas || [])[0], g = (t.goleo || [])[0]; if (u) u.L.forEach((p) => { const [a, x, y, b] = p.gl >= p.gv ? [p.local, p.gl, p.gv, p.visita] : [p.visita, p.gv, p.gl, p.local]; mar.push([corto(a), String(x), String(y), corto(b), x - y, x]); }); if (f && K > 1) tab.push([corto(f.equipo), String(f.pts), t.nombre.toUpperCase()]); if (g && g.jugador && K > 1) gol.push([g.jugador.toUpperCase(), String(g.goles), t.nombre.toUpperCase()]); if (K === 1) { ((t.tabla || {}).filas || []).slice(0, 3).forEach((q, i) => tab.push([corto(q.equipo), String(q.pts), ["PRIMERO", "SEGUNDO", "TERCERO"][i]])); (t.goleo || []).filter((q) => q.jugador).slice(0, 3).forEach((q) => gol.push([q.jugador.toUpperCase(), String(q.goles), corto(q.equipo)])); } });
  mar.sort((a, b) => b[4] - a[4] || b[5] - a[5]); tab.sort((a, b) => b[1] - a[1]); gol.sort((a, b) => b[1] - a[1]);
  const R = rondas(L, K), hoy = Math.floor(ahora / 864e5) - 1, i = R.find((r) => r.v === "IDA" && r.a.d >= hoy), v = R.find((r) => r.v === "VUELTA"), liguilla = Ts.some((t) => (t.partidos || []).some((p) => /cuartos|octavos|semi/i.test(p.jornada || ""))), lema = marca.lema || ["VIVE", "TU LIGA"];
  const par = M.num ? [M.corto, letra(M.num).toUpperCase()] : M.corto === "SEMIS" ? ["SEMI", "FINALES"] : M.corto === "FINAL" ? ["GRAN", "FINAL"] : /CUARTOS|OCTAVOS/.test(M.corto) ? [M.corto, "DE FINAL"] : ["SE JUEGA", M.corto];
  return { giro: 0, par, liga: nombre, division: division ? { nombre: division.nombre.toUpperCase(), voz: dicho(division.nombre) } : null, ligaL: (division ? `la ${dicho(division.nombre)} de ` : "") + `la ${nombre}`, franja: franja(Ts), escudos: escudos(Ts), uno: (marca.uno || pal[0]).toUpperCase(), dos: (marca.dos || pal.slice(1).join(" ") || "LIGA").toUpperCase(), ciudad: (marca.ciudad || "").toUpperCase(), ciudadVoz: marca.ciudad || "la ciudad", temporada: (L.temporada || "").toUpperCase(), temporadaVoz: (L.temporada || "torneo").replace(/\d{4}/, (x) => letra(x)),
    equipos: Ts.reduce((s, t) => s + t.equipos.length, 0), quedan: liguilla && M.modo === "fase" ? M.vivos : 0, semis: 4, liguilla, categorias: Ts.map((t) => t.nombre.toUpperCase()), ida: i ? { a: String(i.a.n), b: i.a.n === i.b.n ? "" : String(i.b.n), da: DIA(i.a), db: DIA(i.b), mes: MES[i.b.m] } : null, vta: v ? { a: String(v.a.n), b: v.a.n === v.b.n ? "" : String(v.b.n), da: DIA(v.a) } : null, vuelta: v ? `VUELTA: ${v.a.n === v.b.n ? "" : v.a.n + " AL "}${v.b.n} DE ${MES[v.b.m]}` : "",
    final: M.final, sede: (L.sede || "TU CANCHA").toUpperCase(), sedeVoz: L.sede || "tu cancha", lema: lema.map((x) => x.toUpperCase()), lemaVoz: marca.lemaVoz || may(lema.join(" ").toLowerCase()), M, marcador: mar.slice(0, 3).map((x) => x.slice(0, 4)), tabla: tab.slice(0, 3), goleo: gol.slice(0, 3), C: marca.colores || null };
}
const DIA = (f) => "DOMINGO LUNES MARTES MIÉRCOLES JUEVES VIERNES SÁBADO".split(" ")[f.w];
// La franja de abajo: los resultados de la última jornada registrada, por división
export const franja = (Ts) => Ts.map((t) => { const u = ultima(t); return u && { cat: t.nombre.toUpperCase(), j: u.j.toUpperCase(), L: u.L.map((p) => ({ a: corto(p.local), b: corto(p.visita), x: p.gl, y: p.gv })) }; }).filter(Boolean);
// El escudo de cada equipo, por su nombre corto; el que no ha subido el suyo lleva el de siempre de la plataforma (parche con sus iniciales)
export const escudos = (Ts) => Object.fromEntries(Ts.flatMap((t) => t.equipos.map((e) => { const n = typeof e === "string" ? e : e.nombre; return [corto(n), escudoDe({ equipos: t.equipos.map((q) => (typeof q === "string" ? { nombre: q } : q)) }, n)]; })));
// Los tiempos de cada escena salen de lo que dura cada frase. dur: segundos de cada renglón (null = sin voz: lo que tarda en leerse)
// cierre: lo que dura el clip del escudo al final; el video espera a que termine y a que se lea lo que sale después. Entre frase y frase hay un respiro para que se oiga la música.
export function tiempos(P, lineas, dur = [], cierre = 0) {
  const n = lineas.length - 1, aire = P.ancho ? 0 : .24; let t = 0; const ini = [], d = lineas.map((l, i) => dur[i] || Math.max(1.5, l.ent.length / 17)); d.forEach((x, i) => { t += (P.pausa[i] ?? P.resp ?? .14) + (i ? aire : .1); ini.push(t); t += x; }); const T = {}; let z = 1e9; for (const [k, [i, x]] of Object.entries(typeof P.T === "function" ? P.T(lineas.length) : P.T)) { T[k] = +Math.max(0, x < -5 ? 0 : ini[i] + (x > 0 ? x * d[i] : x)).toFixed(3); if (i === n) z = Math.min(z, T[k]); }
  T.fin = +Math.max(t + P.cola, z + (cierre ? cierre + 2.7 : 0)).toFixed(2); return { T, ini, dur: d, cinta: [.35, z - .05] };
}
