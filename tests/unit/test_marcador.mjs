// El marcador va en el mismo orden que los nombres; ganar o perder se cuenta siempre para el equipo propio.
import assert from "node:assert";
import { versus, result, goles } from "../../app/matches.js";
const p = (home, f, a) => ({ rival: "Atlas Barrio", home, score: { for: f, against: a } }), yo = "Atlético Laureles";
const casos = [
  [p(false, 4, 0), "Atlas Barrio vs Atlético Laureles", "0 - 4", "win", "Ganamos"],
  [p(false, 1, 2), "Atlas Barrio vs Atlético Laureles", "2 - 1", "loss", "Perdimos"],
  [p(true, 3, 1), "Atlético Laureles vs Atlas Barrio", "3 - 1", "win", "Ganamos"],
  [p(true, 1, 2), "Atlético Laureles vs Atlas Barrio", "1 - 2", "loss", "Perdimos"],
  [p(false, 2, 2), "Atlas Barrio vs Atlético Laureles", "2 - 2", "draw", "Empate"],
  [p(undefined, 3, 0), "vs Atlas Barrio", "3 - 0", "win", "Ganamos"],
];
for (const [m, titulo, texto, kind, label] of casos) { assert.equal(versus(m, yo), titulo); assert.deepEqual(result(m), { text: texto, kind, label }); }
assert.deepEqual(goles(p(false, 4, 0)), [0, 4]); assert.equal(result({ rival: "X" }), null);
console.log("marcador OK");
