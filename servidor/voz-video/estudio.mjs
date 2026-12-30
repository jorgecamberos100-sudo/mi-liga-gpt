// Lista todo lo que las voces tienen que grabar para los comerciales y el noticiero de un clic (app/video/estudio), con los datos de hoy.
// uso: node estudio.mjs salida.json [data/estudio/voces/indice.json] (con el segundo dato deja fuera lo que ya está grabado)     salida: [{ voz, t, clase: 'linea', k: clave }], primero lo más urgente
//   Siempre frases enteras: armadas con pedazos suenan cortadas.
import fs from "fs"; import path from "path";
const R = path.join(import.meta.dirname, "../.."), { ultima, noticias, dicho, letra, rondas } = await import(path.join(R, "app/video/estudio/momento.js")), G = await import(path.join(R, "app/video/estudio/guion.js")), { MARCAS } = await import(path.join(R, "app/video/estudio/marca.js"));
const { clave } = await import(path.join(R, "app/asistente/clon.js"));
const L = JSON.parse(fs.readFileSync(path.join(R, "data/liga/reforma.json"))), Ts = L.torneos, marca = MARCAS[L.id] || {}, ahora = process.env.HOY ? +new Date(process.env.HOY + "T12:00:00-08:00") : Date.now(), out = [], ya = new Set();
const pon = (voz, t, clase) => { if (!t) return; const k = voz + "|" + t; if (!ya.has(k)) { ya.add(k); out.push({ voz, t, clase, k: clave(t) }); } };
const fechas = [ahora, ...rondas(L, Ts.length).map((r) => r.a.d * 864e5 - 2 * 864e5 + 72e6).filter((x) => x > ahora)];
const D0 = G.datos(L, Ts, ahora, marca), N = noticias(L, Ts, ahora);
// 1. el noticiero de hoy y los comerciales de lo que sigue
if (N && D0) { pon("metra", G.entrada(N.jornada, D0).ent, "linea"); pon("metra", G.entrada(N.jornada, D0).sin, "linea"); pon("metra", G.salida(D0).ent, "linea"); N.lista.forEach((n, i) => pon(G.vozNoticia(N, i), n.v.ent, "linea")); }
for (const h of fechas) { const D = G.datos(L, Ts, h, marca); if (!D) continue; for (const P of Object.values(G.PLANTILLAS)) if (!P.pide || P.pide(D)) P.lineas(D, D.M).forEach((l) => pon(P.voz, l.ent, "linea")); }
// 2. las frases fijas y las de repuesto (también las del otro modo: con partidos ya programados)
const falso = JSON.parse(JSON.stringify(Ts)); falso.forEach((t) => t.partidos.push({ local: t.equipos[0].nombre || t.equipos[0], visita: t.equipos[1].nombre || t.equipos[1], jornada: "Jornada 5", fecha: new Date(ahora + 2 * 864e5).toISOString() }));
for (const [T, m] of [[Ts, L], [falso, { ...L, calendario: "" }], [falso, L]]) { const D = G.datos(m, T, ahora, marca); if (!D) continue; for (const P of Object.values(G.PLANTILLAS)) if (!P.pide || P.pide(D)) P.lineas(D, D.M).forEach((l) => { pon(P.voz, l.sin, "linea"); if (!l.sin && !l.pz) pon(P.voz, l.ent, "linea"); }); }
for (let j = 1; j <= 26; j++) pon("metra", G.entrada({ voz: "la jornada " + letra(j) }, D0).ent, "linea"); ["los octavos de final", "los cuartos de final", "las semifinales", "la gran final"].forEach((v) => pon("metra", G.entrada({ voz: v }, D0).ent, "linea"));
// 3. las noticias que vienen, con frases enteras: las fijas, y quién ganó (los equipos que siguen vivos; sin liguilla, todos)
const cat = Ts.map((t) => dicho(t.nombre)), LIG = /cuartos|octavos|semi|final/i, ultimos = Ts.flatMap((t) => { const u = ultima(t), P = u && LIG.test(u.j) ? u.L : t.partidos; return P.flatMap((p) => [dicho(p.local), dicho(p.visita)]); }), nombres = [...new Set(ultimos)].filter(Boolean);
const fijas = ["Hubo goleada, y esta fue la más grande.", "Este fue el triunfo más claro.", "Este fue el partido más cerrado.", "Y este se fue al empate.", "Y este también se fue al empate.", "Otro resultado que movió la jornada.", "Y prepárate, porque ya viene la siguiente.", ...cat.flatMap((c) => [`En ${c}, la serie sigue en disputa.`, `Estos son los tres primeros de ${c}.`, `Este es el goleador de ${c}.`])];
for (const L1 of [fijas, nombres.map((n) => `Victoria para ${n}.`), nombres.map((n) => `Goleada de ${n}.`)]) for (const v of G.AMIGOS) L1.forEach((t) => pon(v, t, "linea"));
if (process.argv[3] && fs.existsSync(process.argv[3])) { const ix = JSON.parse(fs.readFileSync(process.argv[3])); out.splice(0, out.length, ...out.filter((x) => !(ix[x.voz] || {})[x.k])); }
fs.writeFileSync(process.argv[2] || "estudio.json", JSON.stringify(out, null, 1)); const c = {}; out.forEach((x) => (c[x.voz + " " + x.clase] = (c[x.voz + " " + x.clase] || 0) + 1)); console.log(out.length, JSON.stringify(c), Math.round(out.reduce((s, x) => s + x.t.length, 0) / 15), "s aprox");
