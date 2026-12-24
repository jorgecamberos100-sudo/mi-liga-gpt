// Los torneos de la Liga Reforma (data/liga/reforma.json) armados como los usa la página, para las pruebas del asistente y del video.
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const R = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const L = JSON.parse(fs.readFileSync(R + "/data/liga/reforma.json", "utf8"));
export const Ts = L.torneos.map((t) => ({ id: t.id, nombre: t.nombre, temporada: L.temporada, fase: t.fase || "", total: t.total || 0, tabla: t.tabla || null, goleo: t.goleo || [], sancionados: [],
  equipos: (t.equipos || []).map((e) => (typeof e === "string" ? { nombre: e } : e)),
  partidos: t.partidos.map((p, i) => ({ id: t.id + i, ...p, gl: p.gl ?? null, gv: p.gv ?? null, estado: p.gl != null ? "played" : "scheduled" })) }));
