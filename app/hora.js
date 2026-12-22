// Hora de la liga. Todas las fechas se muestran y se capturan en la hora de la cancha (config.js, ZONA), sin importar cómo esté puesto el teléfono.
import { ZONA } from "./config.js";

const SOLO_DIA = /^\d{4}-\d\d-\d\d$/;
// Opciones para toLocale…: una fecha sin hora ("2026-12-20") se deja en su día; lo demás va en la hora de la liga.
export const enZona = (v, o) => ({ ...o, timeZone: SOLO_DIA.test(v) ? "UTC" : ZONA });

const F = new Intl.DateTimeFormat("en-CA", { timeZone: ZONA, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const partes = (d) => { const p = {}; F.formatToParts(d).forEach((x) => { p[x.type] = x.value; }); return p; };

// Para los campos de fecha y hora: de la base al campo, y del campo a la base.
export function aCampo(iso) {
  const d = new Date(iso); if (!iso || isNaN(d)) return "";
  const p = partes(d); return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}
export function deCampo(v) {
  if (!v) return null;
  const meta = Date.parse(v + (v.length === 16 ? ":00Z" : "Z")); if (isNaN(meta)) return new Date(NaN);
  let t = meta; for (let i = 0; i < 2; i++) t += meta - Date.parse(aCampo(new Date(t).toISOString()) + ":00Z");
  return new Date(t);
}
// Número de día en la liga, para contar cuántos faltan.
export const diaDe = (v) => { const p = partes(new Date(v)); return Date.UTC(+p.year, +p.month - 1, +p.day) / 864e5; };
