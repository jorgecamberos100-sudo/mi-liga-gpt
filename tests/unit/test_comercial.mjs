// Los comerciales de la liga: cada frase sale de lo publicado y nunca promete lo que no está en el calendario.
import { disponibles, proximos } from "../../app/video/comercial.js";
import { L, Ts } from "./_liga.mjs";
let ok = 0, mal = 0; const check = (n, c, i = "") => { c ? ok++ : mal++; if (!c) console.log("  FALLA " + n + " -> " + JSON.stringify(i)); };
const hoy = Date.parse("2026-12-29T12:00:00-08:00"), C = disponibles(L, Ts, hoy), ids = C.map((c) => c.id), todo = (c) => c.escenas.map((e) => e.texto).join(" ");
check("hoy salen temporada, jornada y goleo", ["temporada", "jornada", "goleo"].every((i) => ids.includes(i)), ids);
check("sin partido con fecha por venir no hay previa", !ids.includes("previa") && proximos(Ts, hoy).length === 0);
check("cuenta los equipos de verdad (40)", /\b40 equipos/.test(todo(C.find((c) => c.id === "temporada"))), todo(C.find((c) => c.id === "temporada")));
check("las fechas salen del calendario de la liga", /del 8 al 11 de enero/.test(todo(C.find((c) => c.id === "temporada"))) && /domingo 24 de enero/.test(todo(C.find((c) => c.id === "temporada"))));
check("marcadores reales: Cañoneros 3 a 0 a Diablos", /Cañoneros F\.C\. goleó 3 a 0 a Diablos/.test(todo(C.find((c) => c.id === "jornada"))));
check("el goleador real", /Adán García, de Barcel F\.C\., ya suma 28 goles/.test(todo(C.find((c) => c.id === "goleo"))));
check("ningún comercial dice «en vivo» ni «este domingo»", C.every((c) => !/en vivo|este domingo/i.test(todo(c))));
check("todos cierran con el lema de la liga", C.every((c) => c.escenas[c.escenas.length - 1].tipo === "cierre" && c.escenas[c.escenas.length - 1].texto.includes(L.lema.replace(/\.$/, ""))));
const antes = Date.parse("2026-12-17T12:00:00-08:00"), P = disponibles(L, Ts, antes).find((c) => c.id === "previa");
check("con un partido por venir sí hay previa, con su día y hora", P && /Pegaso recibe a MAV Retro este viernes, a las 7 de la noche, en Campo Reforma/.test(todo(P)), P && todo(P));
const lejos = Date.parse("2026-12-12T12:00:00-08:00"), P2 = disponibles(L, Ts, lejos).find((c) => c.id === "previa");
check("si falta más de una semana no dice «este», dice la fecha", P2 && /el \w+ \d+ de diciembre/.test(todo(P2)) && !/ este /.test(todo(P2)), P2 && todo(P2));
check("sin datos no inventa", disponibles({ nombre: "Liga X" }, [], hoy).length === 0);
console.log(`${ok} de ${ok + mal} pruebas pasaron`); if (mal) process.exit(1);
