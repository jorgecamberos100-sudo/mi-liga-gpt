// ¿Dos registros son la misma persona? Las mismas reglas que person_level y player_match en supabase/schema.sql. Funciones puras (tests/unit/test_personas.mjs).
export const normName = (x) => String(x || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
// El número completo no se guarda: la base real deja una huella con su secreto; en la muestra (datos inventados, en este aparato) queda el número junto a la misma vista.
export const docHint = (x) => { const k = docKey(x); return k ? "•••" + (k.length >= 8 ? k.slice(-3) : "") : null; };
export const docKey = (x) => String(x || "").replace(/[^A-Za-z0-9]/g, "").toUpperCase() || null;

// De la más segura a la menos: sure = mismo documento · doc = mismo documento y nada más coincide · exact = mismo nombre y nacimiento · twin = igual, con documentos distintos
// birth = misma fecha y un nombre dentro del otro · name = mismo nombre, otra fecha.
export const NIVELES = ["sure", "doc", "exact", "twin", "birth", "name"];
export const SERIAS = ["sure", "doc", "exact", "twin"];   // con estas no se aprueba a nadie sin que el encargado decida
const dentro = (a, b) => a.every((x) => b.includes(x));
export function nivel(a, b) {
  const A = (a.norm || "").split(" "), B = (b.norm || "").split(" "), fecha = !!a.birth_date && a.birth_date === b.birth_date, nombre = a.norm === b.norm;
  if (a.doc && a.doc === b.doc) return nombre || fecha || A[0] === B[0] ? "sure" : "doc";
  if (nombre && fecha) return a.doc && b.doc ? "twin" : "exact";
  if (nombre) return "name";
  return fecha && Math.min(A.length, B.length) >= 2 && (dentro(A, B) || dentro(B, A)) ? "birth" : null;
}
const datos = (p) => ({ norm: p.norm, birth_date: p.birth_date, doc: p.doc_norm || (p.doc_dup ? p.doc_try : null) });

// A quién se parece «quien» ({norm, birth_date, doc}) entre los registros. Los ya unidos llevan a su registro vigente.
export function parecidos(players, quien, menos) {
  const por = new Map();
  for (const p of players) {
    if (String(p.norm).startsWith("eliminado-")) continue;
    const id = p.merged_into || p.id, n = nivel(quien, datos(p)); if (!n || id === menos) continue;
    if (!por.has(id) || NIVELES.indexOf(n) < NIVELES.indexOf(por.get(id))) por.set(id, n);
  }
  return [...por].map(([player_id, level]) => ({ player_id, level })).sort((a, b) => NIVELES.indexOf(a.level) - NIVELES.indexOf(b.level));
}
export const pareja = (a, b) => (a < b ? a + "|" + b : b + "|" + a);

// Parejas que podrían ser la misma persona y nadie ha decidido. a = el registro más nuevo.
export function dudas(players, distintos) {
  const fuera = new Set(distintos), out = [], orden = new Map(players.map((p, i) => [p.id, [p.created_at || "", i]])), nuevo = (a, b) => { const x = orden.get(a), y = orden.get(b); return x[0] === y[0] ? x[1] > y[1] : x[0] > y[0]; };
  for (const p of players) {
    if (p.status === "merged" || String(p.norm).startsWith("eliminado-")) continue;
    for (const m of parecidos(players, datos(p), p.id)) if (nuevo(p.id, m.player_id) && !fuera.has(pareja(p.id, m.player_id))) out.push({ a: p.id, b: m.player_id, level: m.level });
  }
  return out.sort((x, y) => NIVELES.indexOf(x.level) - NIVELES.indexOf(y.level));
}
export const dudosa = (players, distintos, p) => parecidos(players, datos(p), p.id).some((m) => SERIAS.includes(m.level) && !distintos.includes(pareja(p.id, m.player_id)));

// Lo que se le explica al encargado, sin palabras técnicas.
export const POR_QUE = {
  sure: "Tienen el mismo documento.", doc: "Mandó un documento que ya es de este jugador, pero no coincide ni el nombre ni la fecha.", exact: "Mismo nombre y misma fecha de nacimiento.",
  twin: "Mismo nombre y misma fecha, pero sus documentos son distintos.", birth: "Nacieron el mismo día y sus nombres se parecen.", name: "Se llaman igual, pero nacieron en fechas distintas.",
};
