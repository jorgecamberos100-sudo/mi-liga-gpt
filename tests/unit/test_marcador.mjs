// El marcador va en el mismo orden que los nombres; ganar o perder se cuenta siempre para el equipo propio.
import assert from "node:assert";
import { versus, result, goles } from "../../app/matches.js";
const p = (home, f, a) => ({ rival: "Atlas Barrio", home, score: { for: f, against: a } }), yo = "Equipo de muestra";
const casos = [
  [p(false, 4, 0), "Atlas Barrio vs Equipo de muestra", "0 - 4", "win", "Ganamos"],
  [p(false, 1, 2), "Atlas Barrio vs Equipo de muestra", "2 - 1", "loss", "Perdimos"],
  [p(true, 3, 1), "Equipo de muestra vs Atlas Barrio", "3 - 1", "win", "Ganamos"],
  [p(true, 1, 2), "Equipo de muestra vs Atlas Barrio", "1 - 2", "loss", "Perdimos"],
  [p(false, 2, 2), "Atlas Barrio vs Equipo de muestra", "2 - 2", "draw", "Empate"],
  [p(undefined, 3, 0), "vs Atlas Barrio", "3 - 0", "win", "Ganamos"],
];
for (const [m, titulo, texto, kind, label] of casos) { assert.equal(versus(m, yo), titulo); assert.deepEqual(result(m), { text: texto, kind, label }); }
assert.deepEqual(goles(p(false, 4, 0)), [0, 4]); assert.equal(result({ rival: "X" }), null);
console.log("marcador OK");
