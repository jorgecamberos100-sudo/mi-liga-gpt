// Reglas que cada liga ajusta por torneo (columna tournaments.conf). Funciones puras: se prueban sin navegador.
// Lo que la liga no define queda fuera del objeto: no se aplica y la página no lo enseña. Las mismas reglas de validez están en clean_conf (supabase/schema.sql).
export const NUM = { yellow_every: [1, 20], yellow_games: [1, 20], red_games: [1, 20], min_games: [1, 60] };            // número entero dentro de un rango
export const ELIGE = { ko_teams: [2, 4, 8, 16], ko_legs: [1, 2], ko_final_legs: [1, 2], ko_tie: ["pens", "seed"] };     // una de estas opciones
export const SINO = ["double_yellow", "yellow_reset", "manual_serve", "ko_reseed", "show_tb", "show_costs", "hide_sanctions", "private"];
// protestas
NUM.protest_days = [1, 30];     // días que tiene un equipo para protestar un marcador; vacío, sin límite
// equipo que no se presenta
NUM.noshow_goals = [1, 20]; SINO.push("noshow_serve");     // goles para el que sí llegó; y si ese partido también descuenta suspensiones
const mal = () => { throw new Error("Datos no válidos"); };

export function limpia(c) {
  if (!c || typeof c !== "object" || Array.isArray(c)) mal();
  const o = {}, vacio = (v) => v == null || v === "";
  for (const [k, [a, b]] of Object.entries(NUM)) if (!vacio(c[k])) { const n = +c[k]; if (!Number.isInteger(n) || n < a || n > b) mal(); o[k] = n; }
  for (const [k, l] of Object.entries(ELIGE)) if (!vacio(c[k])) { const v = typeof l[0] === "number" ? +c[k] : String(c[k]); if (!l.includes(v)) mal(); o[k] = v; }
  for (const k of SINO) if (c[k] === true) o[k] = true; else if (!vacio(c[k]) && c[k] !== false) mal();
  if (!vacio(c.reg_close)) { if (!/^\d{4}-\d\d-\d\d$/.test(c.reg_close) || isNaN(Date.parse(c.reg_close))) mal(); o.reg_close = c.reg_close; }
  if (!vacio(c.costs)) {
    if (!Array.isArray(c.costs) || c.costs.length > 8) mal();
    const l = c.costs.map((x) => { const n = String((x && x.c) || "").trim(), a = +(x && x.a); if (n.length < 2 || n.length > 60 || /[<>]/.test(n) || !(a > 0) || a > 100000) mal(); return { c: n, a: Math.round(a * 100) / 100 }; });
    if (l.length) o.costs = l;
  }
  if (!!o.yellow_every !== !!o.yellow_games) throw new Error("Faltan datos de las amarillas");
  return o;
}
// Lo que puede ver cualquiera (public_conf en la base): sin lo que es del panel, y los costos solo si la liga quiso enseñarlos.
export function publica(c = {}, fee = null, nota = null) {
  const { manual_serve, hide_sanctions, private: _p, show_costs, costs, ...o } = c;
  if (show_costs) { const l = [...(fee > 0 ? [{ c: "Inscripción", a: +fee, ...(nota ? { n: nota } : {}) }] : []), ...(costs || [])]; if (l.length) o.costs = l; }
  return o;
}
