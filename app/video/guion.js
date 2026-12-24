// Guion editable generado SOLO con datos reales del resumen. Puro, sin DOM.
// Una línea por escena; el encargado la edita antes de generar. Nada se afirma
// que no esté en los datos (sin "goleada histórica", sin fechas inventadas).

const marcador = (p) => `${p.local} ${p.gl}, ${p.visita} ${p.gv}`;
export const cuandoTexto = (p) => {
  if (p.cuando) return p.cuando;
  if (!p.fecha) return "";
  const d = new Date(p.fecha); if (isNaN(d)) return "";
  try { return new Intl.DateTimeFormat("es-MX", { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit", timeZone: "America/Tijuana" }).format(d); }
  catch { return d.toLocaleString("es-MX"); }
};

// Devuelve {portada, resultados?, goleador?, lider?, ultimo?, proximos?, cierre}
export function guionDesde(liga, resumen) {
  const nombreLiga = (liga && liga.nombre) || "la liga", g = {};
  g.portada = resumen.alcance === "liga"
    ? `Resumen de la jornada en ${nombreLiga}.`
    : `Resumen de ${resumen.titulo}${resumen.subtitulo ? ", " + resumen.subtitulo : ""}, en ${nombreLiga}.`;
  if (resumen.resultados.length)
    g.resultados = "Resultados: " + resumen.resultados.map(marcador).join(". ") + ".";
  if (resumen.goleador) {
    const x = resumen.goleador;
    g.goleador = x.jugador
      ? `El goleador es ${x.jugador}, de ${x.equipo}, con ${x.goles} ${x.goles === 1 ? "gol" : "goles"}.`
      : `El goleo lo encabeza un jugador de ${x.equipo}, con ${x.goles} ${x.goles === 1 ? "gol" : "goles"}.`;
  }
  if (resumen.alcance === "liga") {
    const lideres = resumen.porTorneo.filter((r) => r.lider)
      .map((r) => `${r.torneo.nombre}: ${r.lider.equipo}, ${r.lider.pts} puntos`);
    if (lideres.length) g.lider = "Así van los líderes. " + lideres.join(". ") + ".";
  } else if (resumen.lider) {
    const l = resumen.lider;
    g.lider = `Líder de la tabla: ${l.equipo}, con ${l.pts} puntos${l.pj != null ? ` en ${l.pj} partidos` : ""}.`;
  }
  if (resumen.ultimo) {
    const u = resumen.ultimo;
    g.ultimo = `Y con respeto para ${u.equipo}, que cierra la tabla con ${u.pts} puntos. A seguir trabajando.`;
  }
  if (resumen.proximos.length)
    g.proximos = "Lo que viene: " + resumen.proximos.map((p) =>
      `${p.local} contra ${p.visita}${cuandoTexto(p) ? ", " + cuandoTexto(p) : ""}${p.sede ? ", en " + p.sede : ""}`).join(". ") + ".";
  const contacto = (liga && (liga.whatsapp || liga.telefono)) || "";
  g.cierre = `${nombreLiga}.${liga && liga.lema ? " " + liga.lema + "." : ""}${contacto ? " Informes al " + contacto + "." : ""}`;
  return g;
}

export const ORDEN = ["portada", "resultados", "goleador", "lider", "ultimo", "proximos", "cierre"];
export const guionATexto = (g) => ORDEN.filter((id) => g[id]).map((id) => g[id]).join("\n");
// El texto editado se reparte en el mismo orden de escenas presentes.
export function textoAGuion(texto, idsPresentes) {
  const lineas = String(texto || "").split(/\n+/).map((s) => s.trim()).filter(Boolean), g = {};
  idsPresentes.forEach((id, i) => { g[id] = lineas[i] || ""; });
  if (lineas.length > idsPresentes.length && idsPresentes.length)
    g[idsPresentes[idsPresentes.length - 1]] += " " + lineas.slice(idsPresentes.length).join(" ");
  return g;
}
// ~2.4 palabras/segundo en español narrado; solo para estimar antes de sintetizar.
export const estimarSegundos = (texto) => {
  const n = String(texto || "").trim().split(/\s+/).filter(Boolean).length;
  return n ? Math.max(1.5, n / 2.4) : 0;
};
export const estimaciones = (g) => Object.fromEntries(Object.entries(g).map(([k, v]) => [k, estimarSegundos(v)]));

// Texto para pegar en Facebook/WhatsApp. El encargado lo edita; nada se publica solo.
export function textoCompartir(liga, resumen, guion) {
  const lineas = ORDEN.filter((id) => guion[id]).map((id) => guion[id]);
  return lineas.join("\n") + ((liga && liga.facebook) ? `\n${liga.facebook}` : "");
}
