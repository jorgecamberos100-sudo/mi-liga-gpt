// Las jornadas de muestra caen en domingos que se mueven con el calendario: la 4 fue el domingo pasado y la 5 es el próximo.
// Las usan el calendario del equipo de muestra (data.js) y el torneo de muestra de la liga (semilla-historial.js),
// para que las dos pantallas digan el mismo día y la misma hora, y la muestra nunca se quede con fechas viejas.
import { deCampo, diaDe } from "../hora.js";
const HORA = { 5: "18:00", 6: "18:00" }; // las que ya se jugaron, a las 8 p.m.
// El domingo pasado, contado en días de la liga (el día 0, 1 de enero de 1970, fue jueves).
export const semana = (ahora = Date.now()) => { const hoy = diaDe(ahora); return hoy - ((hoy + 4) % 7 || 7); };
export function jornada(n, ahora = Date.now()) {
  const d = new Date((semana(ahora) + (n - 4) * 7) * 864e5).toISOString().slice(0, 10);
  return deCampo(`${d}T${HORA[n] || "20:00"}`).toISOString();
}
