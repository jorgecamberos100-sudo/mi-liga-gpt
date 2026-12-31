// Lista todo lo que las voces tienen que grabar para los comerciales y el noticiero de un clic (app/video/estudio), con los datos de hoy.
// uso: node estudio.mjs salida.json [data/estudio/voces/indice.json] (con el segundo dato deja fuera lo que ya está grabado)     salida: [{ voz, t, clase: 'linea', k: clave }], primero lo más urgente
//   Siempre frases enteras: armadas con pedazos suenan cortadas.   VOZ=c|b|a: qué reparto de voces del noticiero se graba completo (ver MODOS_VOZ en guion.js)
import fs from "fs"; import path from "path";
const R = path.join(import.meta.dirname, "../.."), M = await import(path.join(R, "app/video/estudio/momento.js")), G = await import(path.join(R, "app/video/estudio/guion.js")), Q = await import(path.join(R, "app/video/estudio/redaccion.js")), { MARCAS } = await import(path.join(R, "app/video/estudio/marca.js"));
const { clave } = await import(path.join(R, "app/asistente/clon.js"));
const L = JSON.parse(fs.readFileSync(path.join(R, "data/liga/reforma.json"))), TS = L.torneos, Ts = TS.filter((t) => !/amistos/i.test(t.nombre)), marca = MARCAS[L.id] || {}, ahora = process.env.HOY ? +new Date(process.env.HOY + "T12:00:00-08:00") : Date.now(), out = [], ya = new Set(), MODO = process.env.VOZ || "c";
const pon = (voz, t) => { if (!t) return; const k = voz + "|" + t; if (!ya.has(k)) { ya.add(k); out.push({ voz, t, clase: "linea", k: clave(t) }); } };
const fechas = [ahora, ...M.rondas(L, Ts.length).map((r) => r.a.d * 864e5 - 2 * 864e5 + 72e6).filter((x) => x > ahora)], casos = [{}, ...Ts.map((t) => ({ torneo: t.id })), ...Q.dias(L, Ts).map((d) => ({ dia: d.clave }))];
const datosDe = (o, h = ahora) => { const t = o.torneo && Ts.find((x) => x.id === o.torneo); return G.datos(L, t ? [t] : Ts, h, marca, t || null) || (h === ahora ? G.datos({ ...L, calendario: "Final: 1 de enero de 2099" }, t ? [t] : Ts, h, marca, t || null) : null); };
const noti = (o, modo, par) => { const N = Q.noticiero(L, Ts, ahora, o), D = datosDe(o); if (!N || !D) return; D.N = N; const V = G.NOTICIERO.voces(N, modo, par); G.NOTICIERO.lineas(D).forEach((l, i) => pon(V[i], l.ent)); };
// 1. el noticiero de la liga, los de cada división y los de cada día, con el reparto elegido; y una muestra de los otros repartos
casos.forEach((o) => (MODO === "c" ? noti(o, "c") : [0, 1, 2].forEach((n) => noti(o, MODO, G.parDe(n)))));
["c", "b", "a"].filter((m) => m !== MODO).forEach((m) => noti({}, m, G.parDe(0)));
// 2. los comerciales de toda la liga con las fechas de hoy; después las frases que sirven siempre, y al final las divisiones y las fechas de más adelante
const promos = (h, C) => { for (const o of C) { const D = datosDe(o, h); if (!D) continue; for (const P of Object.values(G.PLANTILLAS)) if (!P.pide || P.pide(D)) P.lineas(D, D.M).forEach((l) => pon(P.voz, l.ent)); } }, liga = [{}], divs = casos.filter((c) => c.torneo);
promos(ahora, liga);
// 3. las frases fijas y las de repuesto (también las del otro modo: con partidos ya programados)
const falso = JSON.parse(JSON.stringify(Ts)); falso.forEach((t) => [0, 2].forEach((i) => t.partidos.push({ local: t.equipos[i].nombre || t.equipos[i], visita: t.equipos[i + 1].nombre || t.equipos[i + 1], jornada: "Jornada 5", fecha: new Date(ahora + 2 * 864e5).toISOString() })));
for (const [T, m] of [[Ts, L], [falso, { ...L, calendario: "" }], [falso, L]]) for (const t of [null, ...T]) { const D = G.datos(m, t ? [t] : T, ahora, marca, t); if (!D) continue; for (const P of Object.values(G.PLANTILLAS)) if (!P.pide || P.pide(D)) P.lineas(D, D.M).forEach((l) => { pon(P.voz, l.sin); if (!l.sin && !l.pz) pon(P.voz, l.ent); }); }
const LOC = MODO === "a" ? G.AMIGOS : [G.LOCUTOR], D0 = datosDe({}); for (const v of LOC) { for (let j = 1; j <= 26; j++) if (v === G.LOCUTOR) pon(v, G.entrada({ jornada: { voz: "la jornada " + M.letra(j) } }, D0).ent); ["los octavos de final", "los cuartos de final", "las semifinales", "la gran final"].forEach((x) => pon(v, G.entrada({ jornada: { voz: x } }, D0).ent)); pon(v, G.entrada({ jornada: { voz: "" } }, D0).sin); pon(v, G.entrada({ dia: { voz: "" } }, D0).sin); pon(v, G.salida({ lista: { length: 10 } }, D0).ent); pon(v, G.salida({ lista: [] }, D0).ent); }
for (const v of MODO === "c" ? [G.LOCUTOR] : G.AMIGOS) { for (let i = 1; i <= 10; i++) pon(v, G.numero(i).ent); [...Q.APERTURAS, ...Q.FIJAS, "Y prepárate, porque ya viene la siguiente."].forEach((t) => pon(v, t)); }
// 4. lo que falta: cada división y las fechas que siguen
fechas.slice(1).forEach((h) => promos(h, liga)); fechas.forEach((h) => promos(h, divs));
if (process.argv[3] && fs.existsSync(process.argv[3])) { const ix = JSON.parse(fs.readFileSync(process.argv[3])); out.splice(0, out.length, ...out.filter((x) => !(ix[x.voz] || {})[x.k])); }
fs.writeFileSync(process.argv[2] || "estudio.json", JSON.stringify(out, null, 1)); const c = {}; out.forEach((x) => (c[x.voz] = (c[x.voz] || 0) + 1)); console.log(out.length, JSON.stringify(c), Math.round(out.reduce((s, x) => s + x.t.length, 0) / 15), "s aprox");
