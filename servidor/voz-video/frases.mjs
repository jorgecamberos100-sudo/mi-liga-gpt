// Saca, de la página misma, las frases del guion de los videos que la liga va a necesitar con los datos de hoy:
// la jornada que el video automático arma de cada categoría y la que el botón manual propone de entrada (cada categoría y toda la liga).
// Uso: node frases.mjs http://localhost:4000/ frases.json   (necesita playwright y la página servida)
// También las frases de los comerciales de la liga.
// Escribe [{ q, dice, clave, prioridad }] en el mismo formato que servidor/voz-respuestas, para grabarlas con grabar.py.
import { chromium } from "playwright";
import fs from "fs";
const [B = "http://localhost:4000/", OUT = "frases.json"] = process.argv.slice(2);
const br = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), p = await br.newPage();
await p.goto(B + "?modo=web#/w/inicio"); await p.waitForTimeout(1500);
const rs = await p.evaluate(async () => {
  const { archivo, pagina, torneos, torneo } = await import("/app/reforma/datos.js"), { alcances, jornadas, armar } = await import("/app/video/datos.js");
  const { escribir, paraVoz } = await import("/app/video/guion.js"), { pendientes } = await import("/app/video/auto.js"), { clave, paraClon } = await import("/app/asistente/clon.js");
  const L = { ...(await archivo()), pag: await pagina().catch(() => ({})) }, Ts = (await Promise.all((await torneos()).map((t) => torneo(t.id).catch(() => null)))).filter(Boolean);
  const pedidos = pendientes(Ts).map((j) => [0, j.alcance, j.jornada]);
  alcances(Ts).forEach((a) => { const j = jornadas(Ts, a.id)[0]; if (j) pedidos.push([1, a.id, j.id]); });
  const vistos = new Set(), out = [];
  for (const [prioridad, alcance, jornada] of pedidos) {
    const R = armar({ L, Ts, alcance, jornada }); if (!R.hay) continue;
    for (const e of escribir(R, 0)) { if (!e.texto) continue; const k = clave(e.texto); if (vistos.has(k)) continue; vistos.add(k); out.push({ q: `${alcance} ${jornada} ${e.tipo}`, dice: paraVoz(paraClon(e.texto)), clave: k, prioridad }); }
  }
  // los comerciales (app/video/comercial.js): cada plantilla que la liga puede hacer hoy
  const { disponibles } = await import("/app/video/comercial.js");
  for (const P of disponibles(L, Ts)) for (const e of P.escenas) { const k = clave(e.texto); if (vistos.has(k)) continue; vistos.add(k); out.push({ q: `comercial ${P.id} ${e.tipo}`, dice: paraVoz(paraClon(e.texto)), clave: k, prioridad: 2 }); }
  return out;
});
fs.writeFileSync(OUT, JSON.stringify(rs, null, 1)); console.log(rs.length + " frases distintas →", OUT); await br.close();
