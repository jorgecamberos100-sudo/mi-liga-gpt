// Lo que la liga suma al panel del equipo, encima de lo que el equipo captura a mano, que no se toca. Cada función entra en sus renglones.
// panel del equipo
import * as oficial from "./oficial.js";
// semáforo
// resultado confirmado
// no se presenta

export async function monta(root, ctx, view) {
  let l = [];   // lo oficial, por torneo; sin él, lo demás no tiene dónde ir
  // panel del equipo
  l = await oficial.monta(root, ctx, view);
  if (!l.length || !root.isConnected) return;
  // semáforo
  // resultado confirmado
  // no se presenta
}
