// Saca, de la página misma, las respuestas que el asistente da a las preguntas más comunes (con los datos de hoy).
// Uso: node preguntas.mjs http://localhost:4000/ respuestas.json   (necesita playwright y la página servida)
// Escribe [{ q, voz, dice, clave, prioridad }]: lo que dice la voz de cada respuesta y el nombre de su grabación.
import { chromium } from "playwright";
import fs from "fs";
const [B = "http://localhost:4000/", OUT = "respuestas.json"] = process.argv.slice(2);
const br = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), p = await br.newPage();
await p.goto(B + "?modo=web#/w/inicio"); await p.waitForTimeout(1500);
const rs = await p.evaluate(async () => {
  const { motor } = await import("/app/asistente/datos.js"), { SUGERENCIAS } = await import("/app/asistente/motor.js"), { clave, paraClon, SIN_GRABAR } = await import("/app/asistente/clon.js");
  const { torneos, torneo } = await import("/app/reforma/datos.js"), Ts = (await Promise.all((await torneos()).map((t) => torneo(t.id).catch(() => null)))).filter(Boolean), m = await motor();
  const qs = [[SIN_GRABAR, 0, SIN_GRABAR], [`Hola, soy el asistente de ${m.nombreLiga}. Pregúntame por tu equipo, la tabla, los partidos, el goleo o cómo inscribirte.`, 0, "(saludo)"]];
  // las frases fijas de la llamada (app/asistente/llamada.js)
  [`Hola, gracias por llamar a ${m.nombreLiga}. Te atiende el asistente automático de la liga: contesto con lo que la liga tiene publicado y no grabo nada. ¿En qué te ayudo?`, "¿Sigues ahí? Pregúntame lo que quieras de la liga.", "Gracias por llamar. ¡Que tengas buen día!", "Perdón, no te entendí bien. ¿Me lo repites con otras palabras? Por ejemplo: ¿a qué hora juega mi equipo?"].forEach((t) => qs.push([t, 0, "(llamada) " + t.slice(0, 30)]));
  SUGERENCIAS.forEach((q) => qs.push([null, 1, q]));
  ["¿Cuánto cuesta?", "¿Cuál es el teléfono?", "¿Qué días se juega?", "¿Qué categorías hay?", "¿Cuándo es la final?", "¿Quién eres?", "Gracias", "Hola"].forEach((q) => qs.push([null, 2, q]));
  Ts.forEach((T) => ["Tabla de", "Goleador de", "Próximos partidos de", "Resultados de", "Equipos de"].forEach((a) => qs.push([null, 3, `${a} ${T.nombre}`])));
  Ts.forEach((T) => T.equipos.forEach((e) => ["¿Cuándo juega", "¿Cómo le fue a", "¿En qué lugar va"].forEach((a) => qs.push([null, 4, `${a} ${e.nombre} de ${T.nombre}?`]))));
  const vistos = new Set(), out = [];
  for (const [fija, prioridad, q] of qs) { const voz = fija || m.responder(q).voz, k = clave(voz); if (vistos.has(k)) continue; vistos.add(k); out.push({ q, voz, dice: paraClon(voz), clave: k, prioridad }); }
  return out;
});
fs.writeFileSync(OUT, JSON.stringify(rs, null, 1)); console.log(rs.length + " respuestas distintas →", OUT); await br.close();
