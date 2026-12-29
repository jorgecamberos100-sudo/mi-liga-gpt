// Los videos de un clic: que solo cuenten lo publicado, que nunca se repitan seguido y que aguanten cualquier momento de la temporada.
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
import { momento, noticias, letra, dicho, nombreJornada, rondas, ultima } from "../../app/video/estudio/momento.js";
import { PLANTILLAS, NOTICIERO, datos, tiempos, vozNoticia, AMIGOS } from "../../app/video/estudio/guion.js";
import { receta, toca } from "../../app/video/estudio/rueda.js";
import { MARCAS } from "../../app/video/estudio/marca.js";
const R = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../.."), lee = (f) => JSON.parse(fs.readFileSync(path.join(R, f)));
const liga = () => lee("data/liga/reforma.json"), L = liga(), Ts = L.torneos, marca = MARCAS[L.id]; let ok = 0, mal = 0; const check = (n, c, i = "") => { c ? ok++ : mal++; if (!c) console.log("  FALLA " + n + " -> " + JSON.stringify(i)); };
const dia = (s) => Date.parse(s + "T12:00:00-08:00"), hoy = dia("2026-12-29"), txt = (D, P) => P.lineas(D, D.M).map((l) => l.ent).join(" ");

// ---- qué sigue
const M = momento(L, Ts, hoy); check("hoy lo que sigue son las semifinales, del 8 al 11 de enero", M.corto === "SEMIS" && M.a === 8 && M.b === 11 && M.mes === "ENERO", M);
check("antes de la vuelta de cuartos salen sus partidos con fecha", (() => { const m = momento(L, Ts, dia("2026-12-16")); return m.modo === "partidos" && m.corto === "CUARTOS" && m.lista.length > 0; })());
check("pasada la ida de semis sigue la vuelta", momento(L, Ts, dia("2027-01-13")).vuelta === "VUELTA"); check("y luego la gran final", momento(L, Ts, dia("2027-01-20")).corto === "FINAL"); check("terminada la temporada no inventa nada", momento(L, Ts, dia("2027-02-20")) === null);
check("sin datos no hay comercial ni noticiero", datos({ nombre: "Liga X" }, [], hoy) === null && noticias({ nombre: "Liga X" }, [], hoy) === null);

// ---- el noticiero
const N = noticias(L, Ts, hoy); check("salen diez noticias", N.lista.length === 10, N.lista.map((n) => n.tipo)); check("la última es lo que viene", N.lista[9].tipo === "viene"); check("no hay dos seguidas del mismo tipo", N.lista.every((n, i) => !i || n.tipo !== N.lista[i - 1].tipo || n.tipo === "resultado"), N.lista.map((n) => n.tipo));
const partido = (n) => Ts.some((t) => t.partidos.some((p) => [p.gl, p.gv].sort().join() === [n.x, n.y].sort().join())); check("cada marcador del noticiero existe en lo publicado", N.lista.filter((n) => ["goleada", "cerrado", "empate", "resultado"].includes(n.tipo)).every(partido));
check("cada goleador trae sus goles publicados", N.lista.filter((n) => n.tipo === "goleo").every((n) => Ts.some((t) => t.goleo.some((g) => g.jugador.toUpperCase() === n.j && +g.goles === n.goles)))); check("los tres primeros son los de la tabla", N.lista.filter((n) => n.tipo === "top3").every((n) => Ts.some((t) => t.nombre.toUpperCase() === n.cat && t.tabla.filas.slice(0, 3).every((f, i) => f.pts === n.filas[i].pts))));
check("una serie cuya fecha ya pasó no «sigue en disputa»", !N.lista.some((n) => n.tipo === "serie")); check("con la vuelta por jugarse sí", noticias(L, Ts, dia("2026-12-16")).lista[0].tipo === "serie");
const D = datos(L, Ts, hoy, marca); D.N = N; const V = NOTICIERO.voces(N); check("abre y cierra la voz de la liga y las noticias brincan entre las otras tres", V[0] === "metra" && V[V.length - 1] === "metra" && V.slice(1, -1).every((v, i, a) => AMIGOS.includes(v) && (!i || v !== a[i - 1])), V);
check("la entrada y la salida dicen lo que pidió Metra", /^Esto es el top ten de .+ de la Liga Reforma\.$/.test(NOTICIERO.lineas(D)[0].ent) && NOTICIERO.lineas(D).at(-1).ent === "Esto fue el top ten de la Liga Reforma.", NOTICIERO.lineas(D)[0].ent);
check("Alex, la voz del asistente, nunca sale en un video", !V.includes("alex") && Object.values(PLANTILLAS).every((P) => AMIGOS.includes(P.voz)));

// ---- las plantillas en cualquier momento de la temporada
const con = (j, n = 6) => { const X = liga(); X.calendario = ""; X.torneos.forEach((t) => { for (let i = 0; i < n; i += 2) t.partidos.push({ local: t.equipos[i].nombre || t.equipos[i], visita: t.equipos[i + 1].nombre || t.equipos[i + 1], jornada: j, fecha: new Date(hoy + (1 + i / 2) * 864e5).toISOString() }); }); return X; };
const casos = [["semis", L, hoy], ["cuartos", L, dia("2026-12-16")], ["vuelta", L, dia("2027-01-13")], ["final", L, dia("2027-01-20")], ["jornada 7", con("Jornada 7"), hoy], ["un solo partido", con("Jornada 12", 2), hoy], ["octavos", con("Octavos, ida"), hoy]];
for (const [n, X, h] of casos) { const d = datos(X, X.torneos, h, marca); check(n + ": hay datos", !!d); const U = Object.entries(PLANTILLAS).filter(([, P]) => !P.pide || P.pide(d)); check(n + ": hay al menos seis estilos para turnar", U.length >= 6, U.map((u) => u[0]));
  for (const [k, P] of U) { const s = txt(d, P), l = P.lineas(d, d.M), T = tiempos(P, l); check(`${n} ${k}: el guion no trae huecos`, !/undefined|null|NaN|\bde \.|  /.test(s), s); check(`${n} ${k}: nunca dice «en vivo» ni «este domingo»`, !/en vivo|este domingo a/i.test(s)); check(`${n} ${k}: dura lo de un comercial`, T.T.fin > 12 && T.T.fin < 34, T.T.fin); check(`${n} ${k}: los tiempos van en orden`, Object.values(T.T).every((x) => Number.isFinite(x) && x >= 0 && x <= T.T.fin)); } }
check("la final no se anuncia si la liga no publicó su fecha", datos(con("Jornada 7"), con("Jornada 7").torneos, hoy, marca).final === null);
const otra = con("Jornada 3"); otra.id = "otra"; otra.nombre = "Liga Pacífico"; const dO = datos(otra, otra.torneos, hoy, {}); check("otra liga sale con su nombre y sin nada de la Reforma", Object.values(PLANTILLAS).filter((P) => !P.pide || P.pide(dO)).every((P) => !/Reforma/.test(txt(dO, P).replace(otra.sede, ""))));

// ---- que no se repitan
{ const o = { tipo: "promo", clave: "x", plantillas: Object.keys(PLANTILLAS), clips: [1, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18], salidas: [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 15, 16, 17, 18], pistas: ["1", "2", "3", "4", "5", "6"], papeles: { tiro: [2, 26] } }; let H = {}; const S = []; for (let i = 0; i < 60; i++) { const q = receta(o, H); H = q.H; S.push(q.receta); }
  check("ocho seguidos: ocho estilos distintos", new Set(S.slice(0, 8).map((s) => s.plantilla)).size === 8); check("diecisiete seguidos: diecisiete entradas del escudo", new Set(S.slice(0, 17).map((s) => s.entra)).size >= 16, S.slice(0, 17).map((s) => s.entra)); check("nunca dos iguales seguidos", S.every((s, i) => !i || (s.plantilla !== S[i - 1].plantilla && s.entra !== S[i - 1].entra && s.sale !== S[i - 1].sale && s.pista !== S[i - 1].pista))); check("el escudo que entra no es el mismo que sale", S.every((s) => s.entra !== s.sale)); check("los jugadores se turnan", S[0].reparto.tiro !== S[1].reparto.tiro);
  const a = receta({ ...o, clave: "jornada 5" }).receta, b = receta({ ...o, clave: "jornada 6" }).receta; check("dos jornadas distintas, dos recetas distintas", JSON.stringify(a) !== JSON.stringify(b)); check("el noticiero siempre lleva su pista", receta({ ...o, tipo: "noticias" }).receta.pista === "n"); check("con una sola opción no se traba", toca([4], [4]) === 4 && toca([], []) === null); }

// ---- las piezas están completas
const ix = lee("data/estudio/indice.json"); check("el clip que repite LIGA no se usa", !ix.escudos[2]); check("están todos los clips", Object.keys(ix.escudos).length === 17 && Object.keys(ix.escudos).every((k) => fs.existsSync(path.join(R, `data/estudio/escudos/${k}.bin`)))); for (const k of Object.keys(ix.escudos)) check(`el clip ${k} cabe en Cloudflare`, fs.statSync(path.join(R, `data/estudio/escudos/${k}.bin`)).size < 25e6);
check("están todos los jugadores", Object.entries(ix.jugadores).every(([n, j]) => fs.existsSync(path.join(R, `data/estudio/jugadores/j${n.padStart(2, "0")}.webp`)) && (!j.zona || fs.existsSync(path.join(R, `data/estudio/jugadores/m${n.padStart(2, "0")}.webp`)))));
const vo = lee("data/estudio/voces/indice.json"); check("cada voz del índice tiene su archivo", Object.entries(vo).every(([v, m]) => Object.keys(m).every((k) => fs.existsSync(path.join(R, `data/estudio/voces/${v}/${k}.m4a`))))); check("solo las cuatro voces permitidas", Object.keys(vo).every((v) => ["metra", ...AMIGOS].includes(v)), Object.keys(vo));
check("números y nombres dichos como se oyen", letra(28, true) === "veintiocho" && letra(21, true) === "veintiún" && dicho("Cañoneros F.C.") === "Cañoneros" && nombreJornada("Jornada 7").voz === "la jornada siete");
console.log(`${ok} de ${ok + mal} pruebas pasaron`); if (mal) process.exit(1);
