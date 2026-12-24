// Credenciales: folio de por vida de cada jugador y versión de cada credencial (supabase/schema.sql, «9. Credenciales»).
// El folio es del jugador, no del equipo: si cambia de equipo o regresa otra temporada, conserva el suyo. Se escribe con el prefijo de la liga: LR-00012.
// Cada vez que se repone una credencial sube su versión y la anterior deja de servir (su código cambia).

// El prefijo: el que puso la liga o, si no, las iniciales de su nombre sin «Liga», «de», «la»… (Liga Reforma Tijuana → LR).
export function prefijo(nombre, propio) {
  const p = String(propio || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4); if (p) return p;
  const w = String(nombre || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().split(/[^A-Z0-9]+/).filter((x) => x && !["DE", "DEL", "LA", "LAS", "LOS", "EL", "Y", "FUTBOL", "FC"].includes(x));
  const k = w[0] === "LIGA" ? ["L", ...(w.slice(1).map((x) => x[0]))] : w.map((x) => x[0]);
  return k.slice(0, 2).join("") || "J";
}
// El cargo de cada uno en su equipo: sale en la franja de arriba de su credencial, para que en la mesa se vea quién es quién.
export const CARGOS = { player: "Jugador", captain: "Capitán", coach: "DT" };
export const cargo = (r) => (r && CARGOS[r] ? r : "player");
export const cargoTexto = (r) => CARGOS[cargo(r)];
export const opcionesCargo = (sel) => Object.entries(CARGOS).map(([k, v]) => `<option value="${k}"${cargo(sel) === k ? " selected" : ""}>${k === "coach" ? "DT (director técnico)" : v}</option>`).join("");
export const folio = (pre, n) => (n == null || n === "" ? "" : `${pre}-${String(n).padStart(5, "0")}`);

export const real = ({ sb, ok }) => ({
  async cardPrefix(l) { return ok(await sb.rpc("card_prefix", { l })) || null; },
  async setCardPrefix(l, p) { ok(await sb.rpc("set_card_prefix", { l, p })); },
  async markPrinted(l, ids) { return ok(await sb.rpc("mark_printed", { l, ids })); },
  async setRegRole(l, rid, role) { ok(await sb.rpc("set_registration_role", { l, rid, p_role: cargo(role) })); },
});
// Por imprimir: nunca impresa, o se repuso después de imprimirla.
export const porImprimir = (r) => !r.printed_v || r.printed_v < (r.card_v || 1);

// En la muestra: los mismos folios, dados en el orden en que entró cada jugador a la liga.
export function ponFolios(d, l) {
  const L = d.lplayers.filter((x) => x.league_id === l); let n = Math.max(0, ...L.map((x) => x.folio || 0)), cambio = false;
  L.filter((x) => !x.folio).sort((a, b) => String(a.created_at || "").localeCompare(String(b.created_at || "")) || String(a.id).localeCompare(String(b.id))).forEach((x) => { x.folio = ++n; cambio = true; });
  return cambio;
}
export const prefijoGuardado = (d, l) => (((d.leagues.find((x) => x.id === l) || {}).settings || {}).card || {}).prefix || null;

export const prueba = ({ db, save, ensure, isLeagueAdmin, log }) => ({
  async cardPrefix(l) { const d = db(); ensure(isLeagueAdmin(d, l)); return prefijoGuardado(d, l); },
  async setCardPrefix(l, p) {
    const d = db(); ensure(isLeagueAdmin(d, l, "settings"), "Sin permiso"); const x = String(p || "").toUpperCase().replace(/[^A-Z0-9]/g, ""); ensure(x.length <= 4, "El prefijo lleva de 1 a 4 letras o números");
    const lg = d.leagues.find((y) => y.id === l); lg.settings = { ...(lg.settings || {}), card: { ...((lg.settings || {}).card || {}), prefix: x || null } }; log(d, l, "card.prefix", { prefix: x || null }); save(d);
  },
  async markPrinted(l, ids) {
    const d = db(); ensure(isLeagueAdmin(d, l, "registration"), "Sin permiso"); ensure(Array.isArray(ids) && ids.length <= 500, "Datos no válidos"); const ya = new Date().toISOString(); let n = 0;
    d.lregs.filter((r) => r.league_id === l && r.status === "active" && ids.includes(r.id)).forEach((r) => { r.printed_v = r.card_v || 1; r.printed_at = ya; n++; }); log(d, l, "card.print", { count: n }); save(d); return n;
  },
  async setRegRole(l, rid, role) {
    const d = db(); ensure(isLeagueAdmin(d, l, "registration"), "Sin permiso"); const r = d.lregs.find((x) => x.id === rid && x.league_id === l && ["pending", "active"].includes(x.status)); ensure(r, "Registro no encontrado");
    r.role = cargo(role); log(d, l, "player.role", { registration: rid, role: r.role }); save(d);
  },
});
