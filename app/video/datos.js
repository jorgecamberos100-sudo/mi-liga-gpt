// Video resumen — datos puros (sin DOM, sin red). Todo sale de lo que la liga ya
// publicó/capturó: si un dato no existe, la escena se salta. Nunca se inventa.
// Torneo T: {id,nombre,temporada,equipos,partidos,tabla:{filas},goleo,raw}
// Liga L:   {nombre,color,torneos,telefono?,whatsapp?,reglas?,permiteMenoresPublicos?}

export const jugado = (p) => !!p && p.estado === "played" && p.gl != null && p.gv != null;
const fechaDe = (p) => { const f = p && (p.fecha || p.pub); const t = f ? Date.parse(f) : NaN; return Number.isFinite(t) ? t : null; };

// --- Privacidad de menores -------------------------------------------------
// Nombre: solo si la liga permite menores públicos O el jugador no consta menor.
// Foto: además exige fotoPublica === true siempre (más estricto que el mínimo).
export const puedeNombrar = (liga, j) => !!j && (!!liga && liga.permiteMenoresPublicos === true || j.menor !== true);
export const puedeFoto = (liga, j) => puedeNombrar(liga, j) && !!j && j.fotoPublica === true && !!(j.foto || j.fotoUrl);

// Goleador listo para pantalla: sin permiso se conserva equipo+goles, sin nombre ni foto.
export function goleadorPublico(liga, g) {
  if (!g || !g.equipo || g.goles == null) return null;
  const nombrar = puedeNombrar(liga, g);
  return { jugador: nombrar ? (g.jugador || null) : null, equipo: g.equipo, goles: g.goles,
           foto: puedeFoto(liga, g) ? (g.foto || g.fotoUrl) : null, oculto: !nombrar };
}

export const jornadasDe = (T) => [...new Set(((T && T.partidos) || []).map((p) => p.jornada).filter(Boolean))];

// Última jornada con resultados (por fecha del partido más reciente jugado).
export function ultimaJornadaJugada(T) {
  let mejor = null, cuando = -Infinity;
  for (const p of (T && T.partidos) || []) if (jugado(p) && p.jornada) {
    const t = fechaDe(p) ?? 0; if (t >= cuando) { cuando = t; mejor = p.jornada; }
  }
  return mejor;
}

const ordenFecha = (a, b) => (fechaDe(a) ?? Infinity) - (fechaDe(b) ?? Infinity);

// Resumen de UN torneo para un alcance. jornada=null => la última jugada.
export function resumenTorneo(liga, T, jornada = null, ahora = Date.now()) {
  if (!T) return null;
  const partidos = T.partidos || [], filas = (T.tabla && T.tabla.filas) || [];
  const jor = jornada || ultimaJornadaJugada(T);
  const resultados = partidos.filter((p) => jugado(p) && (!jor || p.jornada === jor)).slice(0, 6);
  const proximos = partidos
    .filter((p) => !jugado(p) && p.local && p.visita && (p.fecha || p.cuando))
    .filter((p) => { const t = fechaDe(p); return t == null || t > ahora - 2 * 3600e3; })
    .sort(ordenFecha).slice(0, 4);
  const goleo = (T.goleo || []).filter((g) => g && g.goles != null).slice().sort((a, b) => b.goles - a.goles);
  return {
    torneo: T, jornada: jor || "",
    resultados,
    goleador: goleo.length ? goleadorPublico(liga, goleo[0]) : null,
    lider: filas.length ? filas[0] : null,
    ultimo: filas.length > 1 ? filas[filas.length - 1] : null, // "último, con respeto"
    proximos,
  };
}

// Alcance: {tipo:"liga"|"division"|"categoria"|"jornada", torneoId?, jornada?}
// division/categoria = un torneo de la lista (así se llaman en cada liga).
export function resumenAlcance({ liga, torneos, alcance, ahora = Date.now() }) {
  const lista = (torneos || []).filter(Boolean);
  const nombreLiga = (liga && liga.nombre) || "La liga";
  if (!alcance || alcance.tipo === "liga") {
    const porTorneo = lista.map((T) => resumenTorneo(liga, T, null, ahora)).filter(Boolean);
    const conDatos = porTorneo.filter((r) => r.resultados.length || r.lider || r.goleador || r.proximos.length);
    return { alcance: "liga", titulo: nombreLiga, subtitulo: (liga && liga.temporada) || "",
             porTorneo: conDatos, principal: conDatos[0] || null,
             resultados: conDatos.flatMap((r) => r.resultados.slice(0, 2)).slice(0, 6),
             goleador: (conDatos.find((r) => r.goleador) || {}).goleador || null,
             lider: null, ultimo: null,
             proximos: conDatos.flatMap((r) => r.proximos.slice(0, 2)).slice(0, 4) };
  }
  const T = lista.find((t) => t.id === alcance.torneoId) || lista[0] || null;
  const r = resumenTorneo(liga, T, alcance.tipo === "jornada" ? alcance.jornada : null, ahora);
  if (!r) return { alcance: alcance.tipo, titulo: nombreLiga, subtitulo: "", porTorneo: [], principal: null,
                   resultados: [], goleador: null, lider: null, ultimo: null, proximos: [] };
  return { alcance: alcance.tipo, titulo: T.nombre || nombreLiga,
           subtitulo: [T.temporada, alcance.tipo === "jornada" ? r.jornada : ""].filter(Boolean).join(" · "),
           porTorneo: [r], principal: r, resultados: r.resultados, goleador: r.goleador,
           lider: r.lider, ultimo: r.ultimo, proximos: r.proximos };
}

// --- Plan de escenas y duración (30–60 s) ----------------------------------
// Base por escena; si hay voz, cada escena dura lo que su línea (con mínimo).
export const BASE = { portada: 4, resultados: 8, goleador: 6, lider: 6, ultimo: 5, proximos: 7, cierre: 4 };
export function planEscenas(resumen, duracionesVoz = {}) {
  const ids = ["portada"];
  if (resumen.resultados.length) ids.push("resultados");
  if (resumen.goleador) ids.push("goleador");
  if (resumen.lider || (resumen.alcance === "liga" && resumen.porTorneo.some((r) => r.lider))) ids.push("lider");
  if (resumen.ultimo) ids.push("ultimo");
  if (resumen.proximos.length) ids.push("proximos");
  ids.push("cierre");
  let plan = ids.map((id) => ({ id, duracion: Math.max(BASE[id], (duracionesVoz[id] || 0) + 0.6) }));
  const total = plan.reduce((s, e) => s + e.duracion, 0);
  if (total < 30) { const k = 30 / total; plan = plan.map((e) => ({ ...e, duracion: e.duracion * k })); }
  if (total > 60) { const k = 60 / total; plan = plan.map((e) => ({ ...e, duracion: Math.max(2.5, e.duracion * k) })); }
  let t = 0; for (const e of plan) { e.inicio = t; t += e.duracion; }
  return { escenas: plan, total: t };
}
export const escenaEn = (plan, t) => plan.escenas.find((e) => t < e.inicio + e.duracion) || plan.escenas[plan.escenas.length - 1];
