// Lista todo lo que las voces tienen que grabar para los comerciales y el noticiero de un clic (app/video/estudio), con los datos de hoy.
// uso: node estudio.mjs salida.json [data/estudio/voces/indice.json] (con el segundo dato deja fuera lo que ya está grabado)     salida: [{ voz, t, clase: 'linea', k: clave }], primero lo más urgente
//   Siempre frases enteras: armadas con pedazos suenan cortadas.
import fs from "fs"; import path from "path";
const R = path.join(import.meta.dirname, "../.."), M = await import(path.join(R, "app/video/estudio/momento.js")), G = await import(path.join(R, "app/video/estudio/guion.js")), Q = await import(path.join(R, "app/video/estudio/redaccion.js")), { MARCAS } = await import(path.join(R, "app/video/estudio/marca.js"));
const { clave } = await import(path.join(R, "app/asistente/clon.js"));
const L = JSON.parse(fs.readFileSync(path.join(R, "data/liga/reforma.json"))), TS = L.torneos, Ts = TS.filter((t) => !/amistos/i.test(t.nombre)), marca = MARCAS[L.id] || {}, ahora = process.env.HOY ? +new Date(process.env.HOY + "T12:00:00-08:00") : Date.now(), out = [], ya = new Set();
const pon = (voz, t) => { if (!t) return; const k = voz + "|" + t; if (!ya.has(k)) { ya.add(k); out.push({ voz, t, clase: "linea", k: clave(t) }); } };
const fechas = [ahora, ...M.rondas(L, Ts.length).map((r) => r.a.d * 864e5 - 2 * 864e5 + 72e6).filter((x) => x > ahora)], casos = [{}, ...Ts.map((t) => ({ torneo: t.id })), ...Q.dias(L, Ts).map((d) => ({ dia: d.clave }))];
const datosDe = (o, h = ahora) => { const t = o.torneo && TS.find((x) => x.id === o.torneo); return G.datos(L, t ? [t] : Ts, h, marca, t || null) || (h === ahora ? G.datos({ ...L, calendario: "Final: 1 de enero de 2099" }, t ? [t] : Ts, h, marca, t || null) : null); };
const noti = (o, h = ahora) => { const N = Q.noticiero(L, Ts, h, o), D = datosDe(o, h); if (!N || !D) return; D.N = N; const R = G.NOTICIERO.lineas(D); for (const par of G.PAREJAS) { const V = G.NOTICIERO.voces(N, par); R.forEach((l, i) => pon(V[i], l.ent)); } }, LOC = G.LOCUTOR;
// 1. el noticiero de toda la liga y los comerciales con las fechas de hoy
noti({}); const promos = (h, C, V = null) => { for (const o of C) { const D = datosDe(o, h); if (D) for (const k of G.enTurno(D)) { const P = G.armar(k, D); (V || [P.voz]).forEach((v) => P.renglones.forEach((l) => pon(v, l.ent))); } } }, liga = [{}], divs = casos.filter((c) => c.torneo);
promos(ahora, liga);
// 2. los noticieros de cada división y de cada día
casos.slice(1).forEach((o) => noti(o));
// 3. los comerciales de cada división con las fechas de hoy
promos(ahora, divs); const am = TS.filter((t) => !Ts.includes(t)).map((t) => ({ torneo: t.id })); promos(ahora, am); // y el de los amistosos
// 3b. los mismos comerciales con la voz oficial, y luego con todas: así cualquiera puede salir con cualquier voz
for (const V of [[LOC], G.VOCES]) for (const C of [liga, divs, am]) promos(ahora, C, V);
// 4. las frases fijas y las de repuesto (también las del otro modo: con partidos ya programados)
const falso = JSON.parse(JSON.stringify(Ts)); falso.forEach((t) => [0, 2].forEach((i) => t.partidos.push({ local: t.equipos[i].nombre || t.equipos[i], visita: t.equipos[i + 1].nombre || t.equipos[i + 1], jornada: "Jornada 5", fecha: new Date(ahora + 2 * 864e5).toISOString() })));
for (const [T, m] of [[Ts, L], [falso, { ...L, calendario: "" }], [falso, L]]) for (const t of [null, ...T]) { const D = G.datos(m, t ? [t] : T, ahora, marca, t); if (!D) continue; for (const k of G.enTurno(D)) { const P = G.armar(k, D); P.renglones.forEach((l) => { pon(P.voz, l.sin); if (!l.sin && !l.pz) pon(P.voz, l.ent); }); } }
const D0 = datosDe({}); for (const v of G.VOCES) [G.entrada({ jornada: { voz: "la jornada" } }, D0).sin, G.salida({}, D0).ent, ...Q.APERTURAS, ...Q.FIJAS, "Y lo que sigue ya está a la vuelta."].forEach((t) => pon(v, t));
// 5. lo que falta: las fechas que siguen
// con todas las voces: así el rol sigue parejo cuando cambie la fecha
for (const V of [[LOC], G.VOCES]) for (const C of [liga, divs]) fechas.slice(1).forEach((h) => promos(h, C, V)); Ts.forEach((t) => Q.dias(L, [t]).forEach((d) => noti({ torneo: t.id, dia: d.clave }))); // y el noticiero de un día de una sola división
fechas.slice(1).forEach((h) => casos.forEach((o) => noti(o, h))); // el cierre del noticiero anuncia lo que sigue en cada fecha
["los octavos de final", "los cuartos de final", "las semifinales", "la gran final"].forEach((x) => G.VOCES.forEach((v) => pon(v, G.entrada({ jornada: { voz: x } }, D0).ent))); for (let j = 1; j <= 26; j++) G.VOCES.forEach((v) => pon(v, G.entrada({ jornada: { voz: "la jornada " + M.letra(j) } }, D0).ent));
if (process.argv[3] && fs.existsSync(process.argv[3])) { const ix = JSON.parse(fs.readFileSync(process.argv[3])); out.splice(0, out.length, ...out.filter((x) => !(ix[x.voz] || {})[x.k])); }
fs.writeFileSync(process.argv[2] || "estudio.json", JSON.stringify(out, null, 1)); const c = {}; out.forEach((x) => (c[x.voz] = (c[x.voz] || 0) + 1)); console.log(out.length, JSON.stringify(c), Math.round(out.reduce((s, x) => s + x.t.length, 0) / 15), "s aprox");
