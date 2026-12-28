// Copia de toda la liga en un archivo, para que nada se pierda. La baja el encargado cuando quiera; cómo se vuelve a poner está en docs/RESPALDO.md.
import { api } from "../cloud.js";
import { card, btn, dtime, toast, saveFile } from "../ui.js";
import { cuantos } from "./persona.js";

export function tarjeta(ctx) {
  const u = ((ctx.l || {}).settings || {}).backup_at, viejo = !u || Date.now() - new Date(u) > 8 * 864e5;
  return card("Respaldo de la liga", `<p>Baja una copia de todo: jugadores, historial, torneos, partidos, sanciones y finanzas. Guárdala en tu celular o en tu Drive.</p>
    <p class="${viejo ? "msg warn" : "hint"}">${u ? `Tu última copia es del ${dtime(u)}.${viejo ? " Ya toca otra: lo mejor es una por semana." : ""}` : "Todavía no has bajado ninguna. Lo mejor es una por semana, después de capturar la jornada."}</p>
    <div class="row-acts">${btn("Descargar respaldo", 'data-la="respaldo"')}</div>
    <p class="hint">Trae datos personales de los jugadores: no la mandes a nadie. Las fotos no vienen en la copia; siguen guardadas en la liga.</p>`);
}
export async function descargar(ctx) {
  const x = await api.exportLeague(ctx.id), n = (x.tables.league_players || []).length;
  saveFile(`respaldo-${ctx.id}-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(x), "application/json"); toast(`Copia lista, con ${cuantos(n, "jugador", "jugadores")}`); ctx.reload();
}
