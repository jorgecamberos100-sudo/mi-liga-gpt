// Motor de respuestas de la llamada al asistente. Puro: sin DOM, sin red, sin guardar nada.
// Amplía localAnswer (app/chatbot.js) con lo que se pregunta por teléfono: horario y cancha
// de un equipo, equipos de una categoría, inscripción, costos, contacto y ubicación.
// REGLA (la misma del chat): solo conoce lo público. Del contexto se toma una lista blanca
// de campos; cualquier otro dato que venga en el objeto (teléfonos de delegados, finanzas,
// notas) se descarta aquí y nunca puede salir en una respuesta.
// CHAT.server se lee pero NO se usa: esta parte no hace ninguna llamada de red. Con la
// configuración vacía (como está) todo responde en local; si algún día se llena, la llamada
// seguirá respondiendo en local hasta que se implemente el servicio a propósito.
import { localAnswer, view } from "../chatbot.js";
import { CHAT } from "../config.js";

export const AVISO_AUDIO =
  "Tu voz puede enviarse a Google o a Apple, según tu navegador, para convertirla en texto. " +
  "Esta página no graba ni guarda la llamada ni la conversación.";

export function estadoServidor() {
  return { configurado: !!(CHAT && CHAT.server), activo: false };
}

// ---------- texto ----------
export const norm = (s) =>
  String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();

// Como suena, para perdonar lo que el reconocimiento oyó mal: b/v, c/s/z, y/i, qu/k, h muda.
const fonetica = (s) => norm(s).replace(/h/g, "").replace(/qu/g, "k").replace(/c(?=[ei])/g, "s")
  .replace(/z/g, "s").replace(/v/g, "b").replace(/y/g, "i").replace(/ll/g, "i")
  .replace(/(.)\1+/g, "$1");

export function levenshtein(a, b) {
  a = String(a || ""); b = String(b || "");
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++)
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}

const tokens = (s) => norm(s).split(" ").filter(Boolean);
const RELLENO = new Set(["fc", "club", "de", "del", "la", "el", "los", "las", "un", "una", "y", "a", "en"]);
const utiles = (s) => tokens(s).filter((t) => t.length >= 3 && !RELLENO.has(t));

// Parecido 0..1 entre una palabra oída y una del nombre. 1 = igual.
function parecido(oida, real) {
  const a = fonetica(oida), b = fonetica(real);
  if (!a || !b) return 0;
  if (a === b) return 1;
  if (a.length >= 4 && (b.startsWith(a) || a.startsWith(b))) return 0.9;
  const d = levenshtein(a, b), tope = Math.max(a.length, b.length) >= 6 ? 2 : 1;
  return d <= tope ? 1 - d / (Math.max(a.length, b.length) + 1) : 0;
}

// ---------- contexto público (lista blanca) ----------
const txt = (v, max = 400) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : "");
const listaTxt = (v, max = 60) => (Array.isArray(v) ? v.map((x) => txt(typeof x === "string" ? x : x && x.nombre, 80)).filter(Boolean).slice(0, max) : []);

// ctx = { datos: d, liga: { nombre, telefono, whatsapp, ubicacion, costos, inscripcion,
//         contacto, torneos: [{ nombre, equipos }] } }
// También se acepta la liga suelta (sin envolver) y datos como ctx.d. Todo lo demás se ignora:
// la liga solo debe pasar lo que ya publicó; si no publicó un campo, se deja fuera.
export function contextoPublico(ctx) {
  const c = ctx && typeof ctx === "object" ? ctx : {};
  const d0 = c.datos || c.d || c.publico || {};
  const l0 = c.liga && typeof c.liga === "object" ? c.liga : c;
  const t = d0.tournament || {};
  const datos = {
    tournament: { name: txt(t.name, 80), format: txt(t.format, 30), season: txt(t.season, 40),
      pts_win: t.pts_win, pts_draw: t.pts_draw, pts_loss: t.pts_loss,
      groups: Array.isArray(t.groups) ? t.groups.slice(0, 12) : undefined,
      tiebreakers: Array.isArray(t.tiebreakers) ? t.tiebreakers.slice(0, 8).map((x) => txt(x, 30)).filter(Boolean) : [] },
    teams: (Array.isArray(d0.teams) ? d0.teams : []).filter((x) => x && x.id != null && txt(x.name, 80))
      .map((x) => ({ id: x.id, name: txt(x.name, 80) })),
    matches: (Array.isArray(d0.matches) ? d0.matches : []).filter((m) => m && typeof m === "object").map((m) => ({
      id: m.id ?? null, home_id: m.home_id ?? null, away_id: m.away_id ?? null, status: txt(m.status, 20),
      home_goals: m.home_goals ?? null, away_goals: m.away_goals ?? null,
      starts_at: txt(m.starts_at, 40) || null, venue: txt(m.venue, 120), round: txt(m.round, 60),
      stage: txt(m.stage, 20) || undefined, ko_slot: m.ko_slot ?? undefined,
      home_pens: m.home_pens ?? undefined, away_pens: m.away_pens ?? undefined })),
    events: (Array.isArray(d0.events) ? d0.events : []).filter((e) => e && typeof e === "object")
      .map((e) => ({ match_id: e.match_id, team_id: e.team_id, kind: txt(e.kind, 20), n: e.n, player: txt(e.player, 80) })),
    adjust: (Array.isArray(d0.adjust) ? d0.adjust : []).filter((a) => a && a.team_id != null)
      .map((a) => ({ team_id: a.team_id, points: +a.points || 0 })),
    scorers: !!d0.scorers,
    goleo: Array.isArray(d0.goleo) ? d0.goleo.slice(0, 30).map((g) => ({ jugador: txt(g && g.jugador, 80), equipo: txt(g && g.equipo, 80), goles: +((g && g.goles) || 0) })) : undefined,
  };
  const liga = {
    nombre: txt(l0.nombre, 80) || datos.tournament.name,
    telefono: txt(l0.telefono, 40), whatsapp: txt(l0.whatsapp, 40),
    ubicacion: txt(l0.ubicacion, 300), costos: txt(l0.costos, 600),
    inscripcion: txt(l0.inscripcion, 600), contacto: txt(l0.contacto, 300),
    torneos: (Array.isArray(l0.torneos) ? l0.torneos : []).filter((x) => x && txt(x.nombre, 80)).slice(0, 12)
      .map((x) => ({ nombre: txt(x.nombre, 80), equipos: listaTxt(x.equipos) })),
  };
  return { datos, liga };
}

export function saludo(ctx) {
  const { liga } = contextoPublico(ctx);
  return `Hola, soy el asistente automático${liga.nombre ? " de " + liga.nombre : " de la liga"}. ` +
    "Pregúntame por horarios y canchas, equipos de cada categoría, inscripciones, costos o contacto.";
}

export function preguntasComunes(ctx) {
  const { datos, liga } = contextoPublico(ctx);
  const q = ["¿Cuándo es el próximo partido?"];
  if (datos.teams.length) q.push(`¿Cuándo juega ${datos.teams[0].name}?`);
  if (liga.torneos.length) q.push(`¿Qué equipos hay en ${liga.torneos[0].nombre}?`);
  q.push("¿Cómo me inscribo?");
  if (liga.costos) q.push("¿Cuánto cuesta?");
  q.push("¿Dónde queda la cancha?");
  return q.slice(0, 5);
}

// ---------- buscar equipo / categoría aunque se oiga mal ----------
function candidatos(ctx) {
  const { datos, liga } = contextoPublico(ctx);
  const out = datos.teams.map((t) => ({ id: t.id, name: t.name }));
  const vistos = new Set(out.map((t) => norm(t.name)));
  for (const tor of liga.torneos) for (const e of tor.equipos)
    if (!vistos.has(norm(e))) { vistos.add(norm(e)); out.push({ id: null, name: e, torneo: tor.nombre }); }
  return out;
}

// Devuelve { id, name, torneo, puntaje, exacto } o null. Si dos empatan arriba, { ambiguo: [...] }.
export function buscarEquipo(pregunta, ctx) {
  const n = norm(pregunta), oidas = tokens(pregunta);
  if (!n) return null;
  const scored = candidatos(ctx).map((t) => {
    const nombre = norm(t.name);
    if (nombre && n.includes(nombre)) return { ...t, puntaje: 1 + nombre.length / 100, exacto: true };
    const partes = utiles(t.name);
    if (!partes.length) return { ...t, puntaje: 0, exacto: false };
    // Cada palabra útil del nombre debe oírse parecida en la pregunta; manda la peor.
    const puntaje = Math.min(...partes.map((p) => Math.max(0, ...oidas.map((o) => parecido(o, p)))));
    return { ...t, puntaje, exacto: false };
  }).filter((t) => t.puntaje >= 0.72).sort((a, b) => b.puntaje - a.puntaje);
  if (!scored.length) return null;
  if (scored.length > 1 && !scored[0].exacto && scored[0].puntaje - scored[1].puntaje < 0.05 &&
      norm(scored[0].name) !== norm(scored[1].name))
    return { ambiguo: scored.slice(0, 3).map((t) => t.name) };
  return scored[0];
}

const ordinal = (s) => norm(s).replace(/\b1ra\b|\bprimera\b/g, "1").replace(/\b2da\b|\bsegunda\b/g, "2")
  .replace(/\b3ra\b|\btercera\b/g, "3").replace(/\bfuerza\b|\bcategoria\b|\btorneo\b/g, " ").replace(/\s+/g, " ").trim();

export function buscarTorneo(pregunta, ctx) {
  const { liga } = contextoPublico(ctx);
  const n = ordinal(pregunta);
  let mejor = null;
  for (const tor of liga.torneos) {
    const clave = ordinal(tor.nombre);
    const p = clave && n.includes(clave) ? 1
      : Math.max(0, ...utiles(tor.nombre).map((x) => Math.max(0, ...tokens(pregunta).map((o) => parecido(o, x)))));
    if (p >= 0.72 && (!mejor || p > mejor.p)) mejor = { ...tor, p };
  }
  return mejor;
}

// ---------- intención ----------
const tiene = (n, ...ws) => ws.some((w) => new RegExp("\\b" + w).test(n));

export function detectarIntencion(pregunta) {
  const n = norm(pregunta);
  if (!n) return "vacia";
  if (tiene(n, "repite", "repetir", "otra vez", "no te escuche", "no escuche", "que dijiste")) return "repetir";
  if (tiene(n, "adios", "hasta luego", "eso es todo", "ya es todo", "nada mas") ||
      (/^(gracias|muchas gracias|ok gracias|sale gracias)\b/.test(n) && n.split(" ").length <= 3)) return "despedida";
  if (/^(hola|buenas|buenos dias|buenas tardes|buenas noches|que tal)\b/.test(n) && n.split(" ").length <= 4) return "saludo";
  // Datos de personas: nunca, aunque vengan en el contexto (la lista blanca ya los quitó).
  if (tiene(n, "delegado", "jugador", "jugadores", "entrenador", "arbitro", "capitan") &&
      tiene(n, "telefono", "celular", "correo", "email", "direccion", "whatsapp", "numero", "documento", "curp", "foto", "edad", "sancion", "deuda", "debe", "cuenta"))
    return "privado";
  if (tiene(n, "cuanto cuesta", "cuanto cobran", "cuanto sale", "costo", "costos", "precio", "precios", "cuota", "cuotas", "tarifa", "arbitraje", "fianza")) return "costos";
  if (tiene(n, "inscrib", "inscripcion", "inscripciones", "registrarme", "registrarnos", "registrar un equipo", "registrar equipo", "unirme", "unirnos", "entrar a la liga", "meter un equipo", "meter equipo", "requisitos", "hay lugar", "hay lugares", "cupo")) return "inscripcion";
  if (tiene(n, "telefono", "whatsapp", "contacto", "contactar", "hablar con", "numero de la liga", "correo de la liga")) return "contacto";
  if (tiene(n, "que equipos", "cuales equipos", "equipos hay", "equipos de", "equipos en", "categorias", "que categorias", "que torneos", "torneos hay")) return "equipos";
  if (tiene(n, "donde queda", "ubicacion", "direccion", "como llegar", "donde esta la cancha", "donde es la cancha", "sede")) return "ubicacion";
  if (tiene(n, "cuando juega", "a que hora", "horario", "donde juega", "en que cancha", "que cancha", "proximo partido", "siguiente partido")) return "horario";
  return "general";
}

// ---------- piezas de respuesta ----------
const contactoTxt = (liga) => {
  const partes = [];
  if (liga.telefono) partes.push("al teléfono " + liga.telefono);
  if (liga.whatsapp && liga.whatsapp !== liga.telefono) partes.push("por WhatsApp al " + liga.whatsapp);
  else if (liga.whatsapp) partes.push("también por WhatsApp a ese número");
  if (liga.contacto) partes.push(liga.contacto);
  return partes.length ? "Puedes preguntar directamente a la liga " + partes.join(", ") + "." : "";
};
const sinDato = (liga, que) =>
  `No tengo ${que} publicado. ` + (contactoTxt(liga) || "La liga no publicó un teléfono ni WhatsApp en su página.");

const ZONA = "America/Tijuana";
function cuandoTxt(iso, ahora = new Date()) {
  if (!iso) return "";
  const soloFecha = /^\d{4}-\d{2}-\d{2}$/.test(iso);
  const f = new Date(soloFecha ? iso + "T12:00:00" : iso);
  if (isNaN(f.getTime())) return "";
  const dia = new Intl.DateTimeFormat("es-MX", { timeZone: ZONA, weekday: "long", day: "numeric", month: "long" }).format(f);
  const hoy = new Intl.DateTimeFormat("es-MX", { timeZone: ZONA, day: "numeric", month: "long" });
  const rel = hoy.format(f) === hoy.format(ahora) ? "hoy, "
    : hoy.format(f) === hoy.format(new Date(ahora.getTime() + 864e5)) ? "mañana, " : "";
  if (soloFecha) return rel + dia + " (hora por publicar)";
  const hora = new Intl.DateTimeFormat("es-MX", { timeZone: ZONA, hour: "numeric", minute: "2-digit" }).format(f);
  return `${rel}${dia} a las ${hora}`;
}

function partidoTxt(v, m, equipo) {
  const local = v.name.get(m.home_id) || "Por definir", visita = v.name.get(m.away_id) || "Por definir";
  const rival = equipo ? (m.home_id === equipo.id ? visita : local) : null;
  const base = equipo ? `${equipo.name} juega contra ${rival}` : `${local} contra ${visita}`;
  const cuando = cuandoTxt(m.starts_at);
  return base + (cuando ? ", " + cuando : ", con fecha y hora por publicar") +
    (m.venue ? ", en " + m.venue : "") + (m.round ? " (" + m.round + ")" : "") + ".";
}

// ---------- motor ----------
// responder(pregunta, ctx) -> { texto, intencion, entendido, equipo? }
// entendido=false solo cuando no supo qué contestar (la pantalla cuenta esos para ofrecer botones).
export function responder(pregunta, ctx) {
  const { datos, liga } = contextoPublico(ctx);
  const q = String(pregunta || "").slice(0, 300);
  const n = norm(q);
  const intencion = detectarIntencion(q);
  const ok = (texto, extra = {}) => ({ texto, intencion, entendido: true, ...extra });
  if (!n) return { texto: "No te escuché. Pregúntame otra vez, por favor.", intencion, entendido: false };
  if (intencion === "repetir") return ok("", { repetir: true });
  if (intencion === "saludo") return ok(saludo(ctx));
  if (intencion === "despedida") return ok("Con gusto. Gracias por llamar" + (liga.nombre ? " a " + liga.nombre : "") + ". Hasta luego.", { despedida: true });
  if (intencion === "privado")
    return ok("Eso no lo puedo dar: solo respondo con la información pública de la liga, sin datos de jugadores ni delegados. " + contactoTxt(liga));
  if (intencion === "costos")
    return ok(liga.costos ? "Costos publicados por la liga: " + liga.costos : sinDato(liga, "los costos"));
  if (intencion === "inscripcion")
    return ok(liga.inscripcion ? liga.inscripcion
      : "La liga no publicó aquí cómo inscribirse. " + (contactoTxt(liga) || "La liga no publicó un teléfono ni WhatsApp en su página."));
  if (intencion === "contacto")
    return ok(contactoTxt(liga) || "La liga no publicó un teléfono ni WhatsApp en su página.");
  if (intencion === "ubicacion" && !(buscarEquipo(q, ctx) && tiene(n, "tabla", "posicion", "lugar"))) {
    if (liga.ubicacion) return ok("La cancha está en " + liga.ubicacion + ".");
    const canchas = [...new Set(datos.matches.map((m) => m.venue).filter(Boolean))];
    return ok(canchas.length ? "Los partidos se juegan en " + canchas.slice(0, 3).join(", ") + ". " + contactoTxt(liga)
      : sinDato(liga, "la ubicación de la cancha"));
  }
  if (intencion === "equipos") {
    const tor = buscarTorneo(q, ctx);
    if (tor) return ok(tor.equipos.length
      ? `En ${tor.nombre} juegan ${tor.equipos.length} equipos: ${tor.equipos.join(", ")}.`
      : `La liga no publicó la lista de equipos de ${tor.nombre}. ` + contactoTxt(liga));
    if (liga.torneos.length)
      return ok("Las categorías son: " + liga.torneos.map((t) => t.nombre + (t.equipos.length ? ` (${t.equipos.length} equipos)` : "")).join(", ") + ". Pregúntame por una categoría y te digo sus equipos.");
    if (datos.teams.length)
      return ok(`En ${datos.tournament.name || "este torneo"} juegan ${datos.teams.length} equipos: ${datos.teams.map((t) => t.name).join(", ")}.`);
    return { texto: sinDato(liga, "la lista de equipos"), intencion, entendido: false };
  }

  const equipo = buscarEquipo(q, ctx);
  if (equipo && equipo.ambiguo)
    return ok("¿De cuál equipo? Oí algo parecido a " + equipo.ambiguo.join(", o ") + ". Dime el nombre otra vez.", { intencion: "aclarar" });

  const v = view(datos);
  if (intencion === "horario" || (equipo && tiene(n, "juega", "partido", "cancha", "hora"))) {
    const proximos = equipo && equipo.id != null
      ? v.next.filter((m) => m.home_id === equipo.id || m.away_id === equipo.id) : v.next;
    if (proximos.length) return ok(partidoTxt(v, proximos[0], equipo && equipo.id != null ? equipo : null),
      equipo ? { equipo: equipo.name } : {});
    if (equipo) return ok(`${equipo.name} no tiene partidos pendientes en el calendario publicado. ` + contactoTxt(liga), { equipo: equipo.name });
    return ok("No hay partidos pendientes en el calendario publicado. " + contactoTxt(liga));
  }
  if (equipo && tiene(n, "donde", "cancha", "sede") && liga.ubicacion)
    return ok("Se juega en " + liga.ubicacion + ".", { equipo: equipo.name });

  // Tabla, resultados, goleo y demás: el motor del chat, pero con el nombre ya corregido
  // si se oyó mal (localAnswer solo reconoce el nombre exacto).
  const q2 = equipo && !equipo.exacto ? q + " " + equipo.name : q;
  const texto = localAnswer(q2, datos);
  if (texto.startsWith("No tengo ese dato"))
    return { texto: "No entendí bien o no tengo ese dato publicado. Puedo decirte horarios y canchas, equipos por categoría, inscripción, costos y contacto. " + contactoTxt(liga),
      intencion: "sin-dato", entendido: false, ...(equipo ? { equipo: equipo.name } : {}) };
  return ok(texto, equipo ? { equipo: equipo.name } : {});
}
