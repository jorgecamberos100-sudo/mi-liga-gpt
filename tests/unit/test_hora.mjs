// Las horas se ven y se capturan en la hora de la cancha, esté como esté el teléfono.
import assert from "node:assert";
import { aCampo, deCampo } from "../../app/hora.js";
import { whenText, daysLeft } from "../../app/matches.js";
import { dtime, dshort } from "../../app/ui.js";
const n = (s) => s.replace(/[\u202f\u00a0]/g, " ");
assert.equal(n(whenText("2026-10-04T20:00:00-07:00")), "Domingo, 4 de octubre · 8:00 p.m.");
assert.equal(n(whenText("2027-01-10T18:00:00-08:00")), "Domingo, 10 de enero · 6:00 p.m.");
assert.match(n(dtime("2026-12-13T08:00:00-08:00")), /13 dic.*8:00 a\.m\./);
assert.match(dshort("2026-12-20"), /^20 dic/);
for (const v of ["2026-12-20T16:10", "2026-07-05T23:30", "2026-03-08T03:30", "2026-11-01T12:00"]) assert.equal(aCampo(deCampo(v).toISOString()), v);
assert.equal(deCampo("2026-12-20T16:10").toISOString(), "2026-12-21T00:10:00.000Z");
assert.equal(deCampo(""), null); assert.equal(aCampo(null), "");
assert.equal(daysLeft(new Date().toISOString()), "Hoy"); assert.equal(daysLeft(new Date(Date.now() + 864e5).toISOString()), "Mañana");
console.log("hora OK");
