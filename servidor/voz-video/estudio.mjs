// Lista todo lo que las voces tienen que grabar para los comerciales y el noticiero de un clic (app/video/estudio), con los datos de hoy.
// uso: node estudio.mjs salida.json [marca.json]     salida: [{ voz, t, clase: 'linea' | 'pieza', k: clave }], primero lo más urgente
//   linea: la frase entera, para la ronda que sigue (y las que ya están en el calendario).   pieza: nombres, números y frases fijas para armar lo que todavía no se graba.
import fs from "fs"; import path from "path";
const R = path.join(import.meta.dirname, "../.."), { momento, noticias, dicho, letra, rondas } = await import(path.join(R, "app/video/estudio/momento.js")), G = await import(path.join(R, "app/video/estudio/guion.js")), { MARCAS } = await import(path.join(R, "app/video/estudio/marca.js"));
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
for (const [T, m] of [[Ts, L], [falso, { ...L, calendario: "" }], [falso, L]]) { const D = G.datos(m, T, ahora, marca); if (!D) continue; for (const P of Object.values(G.PLANTILLAS)) if (!P.pide || P.pide(D)) P.lineas(D, D.M).forEach((l) => { pon(P.voz, l.sin, "linea"); if (!l.sin && !l.pz) pon(P.voz, l.ent, "linea"); (l.pz || []).forEach((x, i) => i === 0 && pon(P.voz, x, "pieza")); }); }
for (let j = 1; j <= 26; j++) pon("metra", G.entrada({ voz: "la jornada " + letra(j) }, D0).ent, "linea"); ["los octavos de final", "los cuartos de final", "las semifinales", "la gran final"].forEach((v) => pon("metra", G.entrada({ voz: v }, D0).ent, "linea"));
// 3. piezas para las tres voces
const cat = Ts.map((t) => dicho(t.nombre)), nombres = [...new Set(Ts.flatMap((t) => t.equipos.map((e) => dicho(e.nombre || e)).concat(t.partidos.flatMap((p) => [dicho(p.local), dicho(p.visita)]))))].filter(Boolean), jug = [...new Set(Ts.flatMap((t) => (t.goleo || []).slice(0, 3).map((g) => g.jugador)))].filter(Boolean);
const fijas = ["contra", "Hay empate:", "Sigue la pelea:", "goleó a", "le ganó a", "Lo que viene:", "Hubo goleada, y esta fue la más grande.", "Este fue el triunfo más claro.", "Este fue el partido más cerrado.", "Y este se fue al empate.", "Y este también se fue al empate.", "Otro resultado que movió la jornada.", "Y prepárate, porque ya viene la siguiente.", ...cat.flatMap((c) => [`En ${c}, el primer lugar es`, `El goleador de ${c} es`, `En ${c}, la serie sigue en disputa.`, `Estos son los tres primeros de ${c}.`, `Este es el goleador de ${c}.`])];
const momentos = ["las semifinales", "las semifinales de vuelta", "la gran final", "los cuartos de final", "los cuartos de final de vuelta", "los octavos de final", "los octavos de final de vuelta", "la jornada", ...[...Array(26)].map((_, i) => "la jornada " + letra(i + 1))];
const marcadores = []; for (let a = 1; a <= 8; a++) for (let b = 0; b < a; b++) marcadores.push(`${letra(a)} a ${letra(b)}`);
for (const L1 of [fijas, nombres, jug, momentos, marcadores, [...Array(40)].map((_, i) => `con ${letra(i + 1, true)} ${i ? "goles" : "gol"}`)]) for (const v of G.AMIGOS) L1.forEach((t) => pon(v, t, "pieza"));
fs.writeFileSync(process.argv[2] || "estudio.json", JSON.stringify(out, null, 1)); const c = {}; out.forEach((x) => (c[x.voz + " " + x.clase] = (c[x.voz + " " + x.clase] || 0) + 1)); console.log(out.length, JSON.stringify(c), Math.round(out.reduce((s, x) => s + x.t.length, 0) / 15), "s aprox");
