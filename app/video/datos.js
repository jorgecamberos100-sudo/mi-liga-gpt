// Qué entra en el video: solo lo que la liga ya tiene publicado en su página. Nada se inventa:
// si un dato no está (no hay goleo, no hay tabla, no hay próximos), esa escena no sale.
// Es puro (no toca la pantalla): lo prueba tests/unit/test_video.mjs.
import { amistoso, oficiales } from "../reforma/oficiales.js";
const jugado = (p) => p.estado === "played" || (p.gl != null && p.gv != null);
const cuando = (p) => { const f = p.fecha || p.pub; return f ? new Date(f).getTime() : 0; };
export const ULTIMA = "_ultima"; // "lo más reciente de cada torneo"

// A qué se le puede hacer video: toda la liga o cada categoría (cada torneo publicado).
export function alcances(Ts) {
  return [{ id: "liga", nombre: "Toda la liga" }, ...Ts.filter((T) => !amistoso(T) || T.partidos.some(jugado)).map((T) => ({ id: T.id, nombre: T.nombre }))];
}
const enAlcance = (Ts, a) => (a === "liga" ? oficiales(Ts) : Ts.filter((T) => T.id === a));

// Las jornadas que ya tienen partidos jugados, de la más reciente a la más vieja.
export function jornadas(Ts, alcance) {
  const m = new Map();
  enAlcance(Ts, alcance).forEach((T) => T.partidos.filter((p) => jugado(p) && p.jornada).forEach((p) => { const x = m.get(p.jornada) || { id: p.jornada, nombre: p.jornada, t: 0, n: 0 }; x.t = Math.max(x.t, cuando(p)); x.n++; m.set(p.jornada, x); }));
  const js = [...m.values()].sort((a, b) => b.t - a.t || b.n - a.n);
  return alcance === "liga" && Ts.length > 1 ? [{ id: ULTIMA, nombre: "Lo más reciente de cada torneo" }, ...js] : js;
}

// La última jornada jugada de un torneo (sin contar la consolación si hay otra).
const ultimaDe = (T) => { const js = jornadas([T], T.id), n = js.find((j) => !/consolaci/i.test(j.nombre)) || js[0]; return n ? n.id : null; };

// Todo lo que el video necesita, ya ordenado.
export function armar({ L, Ts, alcance = "liga", jornada = ULTIMA, ahora = Date.now() }) {
  const lista = enAlcance(Ts.filter(Boolean), alcance), una = alcance !== "liga" || lista.length === 1;
  const bloques = lista.map((T) => {
    const j = jornada === ULTIMA ? ultimaDe(T) : jornada;
    let ps = T.partidos.filter((p) => jugado(p) && p.jornada === j);
    if (!ps.length) return null;
    ps = ps.slice().sort((a, b) => (a.llave ?? 99) - (b.llave ?? 99) || cuando(a) - cuando(b));
    return { T, jornada: j, partidos: ps.map((p) => ({ local: p.local, visita: p.visita, gl: p.gl, gv: p.gv, pl: p.pl ?? null, pv: p.pv ?? null, global: p.global || null, llave: p.llave ?? null, fecha: p.fecha || null, sede: p.sede || "" })) };
  }).filter(Boolean);
  const conDatos = bloques.map((b) => b.T);
  const fila0 = (T) => T.tabla && T.tabla.filas && T.tabla.filas[0];
  const goleo = conDatos.filter((T) => T.goleo && T.goleo[0] && T.goleo[0].jugador).map((T) => ({ T, ...T.goleo[0], empatados: T.goleo.filter((g) => g.goles === T.goleo[0].goles).length }));
  const lideres = conDatos.filter(fila0).map((T) => ({ T, ...fila0(T), final: /final/i.test(T.tabla.titulo || "") || !!T.eliminatoria || T.partidos.some((p) => p.llave != null) }));
  let ultimo = null;
  if (una && conDatos[0] && conDatos[0].tabla && conDatos[0].tabla.filas.length > 3) {
    const T = conDatos[0], f = T.tabla.filas, u = f[f.length - 1], sigue = T.partidos.some((p) => p.llave != null && (p.local === u.equipo || p.visita === u.equipo));
    if (!sigue) ultimo = { T, ...u, lugar: u.lugar || f.length, total: f.length, final: lideres[0] && lideres[0].final }; // si todavía juega la liguilla, no es «el último»
  }
  const prox = conDatos.flatMap((T) => T.partidos.filter((p) => !jugado(p) && p.estado !== "canceled" && p.fecha && new Date(p.fecha).getTime() > ahora).map((p) => ({ T, local: p.local, visita: p.visita, fecha: p.fecha, sede: p.sede || L.sede || "", jornada: p.jornada || "" })))
    .sort((a, b) => cuando(a) - cuando(b)).slice(0, 5);
  const nombreJ = jornada === ULTIMA ? (new Set(bloques.map((b) => b.jornada)).size === 1 ? bloques[0].jornada : "La jornada") : jornada;
  return {
    liga: { nombre: L.nombre || "", lema: L.lema || "", temporada: L.temporada || "", facebook: L.facebook || "", sede: L.sede || "", calendario: String(L.calendario || "").replace(/^Amistosos:[^.]*\.\s*(?=\S)/i, "") },
    alcance, una, categoria: una && conDatos[0] ? conDatos[0].nombre : "Toda la liga", jornada: nombreJ, bloques, goleo, lideres, ultimo, proximos: prox,
    hay: bloques.length > 0,
  };
}
