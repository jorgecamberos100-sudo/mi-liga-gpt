// Lo público de cada liga, tal como la página lo publica en ligas/<liga>/liga.json. Nada privado: ni jugadores, ni teléfonos, ni finanzas.
// Lo que la liga captura en su panel (cuando se encienda la base) se puede sumar después con las funciones públicas public_league y public_tournament.
import { readFile } from "node:fs/promises";
import { crearMotor } from "../../../app/asistente/motor.js";

const slug = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export function torneosDe(L) {
  return (L.torneos || []).map((t) => ({
    id: t.id, nombre: t.nombre, temporada: t.temporada || L.temporada || "", fase: t.fase || "", total: t.total || 0,
    equipos: (t.equipos || []).map((e) => (typeof e === "string" ? { id: slug(e), nombre: e } : { id: slug(e.nombre), ...e })),
    partidos: (t.partidos || []).map((p, i) => ({ id: t.id + "-" + i, ...p, gl: p.gl ?? null, gv: p.gv ?? null, estado: p.gl != null ? "played" : p.estado || "scheduled" })),
    tabla: t.tabla || null, goleo: t.goleo || [],
  }));
}
// fuente: dirección https del liga.json publicado, o ruta de archivo. Se vuelve a leer cada minuto y medio.
export function crearDatos(fuente, { fetch: f = fetch, cada = 90e3 } = {}) {
  let M = null, cuando = 0;
  return async function motor() {
    if (!M || Date.now() - cuando > cada) {
      const L = /^https:\/\//.test(fuente) ? await (await f(fuente, { cache: "no-store" })).json() : JSON.parse(await readFile(fuente, "utf8"));
      M = crearMotor({ L: { ...L, pag: {} }, Ts: torneosDe(L) }); cuando = Date.now();
    }
    return M;
  };
}
