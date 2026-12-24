// Quién puede jugar y por qué. La misma regla para el semáforo antes del partido y para la credencial en la cancha (app/verificar.js): nunca dicen cosas distintas.
// Función pura; en la base es player_status (supabase/schema.sql).
// x: { reg, equipo, torneo (sus estados), foto, susp, porUnir, liguilla: null | { min, n, marcado } }
export function puede(x) {
  const why = []; let can = "yes"; const no = (w, c = "no") => { if (can !== "no") can = c; why.push(w); }, k = x.liguilla;
  if (["removed", "rejected"].includes(x.reg)) no("baja"); else if (x.reg === "pending") no("pendiente");
  if (x.susp) no("suspendido"); if (x.equipo !== "active") no("retirado"); if (x.torneo === "finished") no("terminado");
  if (k && !k.marcado) no("sin_cuenta", "check"); else if (k && k.n < k.min) no("minimo");
  if (!x.foto) no("sin_foto", "check"); if (!x.susp && x.porUnir) no("por_unir", "check");
  return { can, why, susp: x.susp || null, games: k ? k.n : null, min: k ? k.min : null };
}
