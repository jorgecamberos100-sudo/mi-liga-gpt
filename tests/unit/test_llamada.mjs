// Pruebas puras del motor de la llamada (app/llamada/respuestas.js): fuzzy, intenciones
// y privacidad. Sin DOM, sin red, sin micrófono: la voz se prueba a mano en el celular.
import { readFileSync } from "node:fs";
import { responder, buscarEquipo, buscarTorneo, detectarIntencion, levenshtein, norm,
  contextoPublico, saludo, preguntasComunes, estadoServidor, AVISO_AUDIO } from "../../app/llamada/respuestas.js";
import { CHAT } from "../../app/config.js";

let ok = 0, bad = 0;
const check = (n, c, i) => { if (c) ok++; else { bad++; console.log("  FALLA", n, i ?? ""); } };

const datos = {
  tournament: { name: "1ra Fuerza", pts_win: 3, pts_draw: 1, pts_loss: 0, tiebreakers: ["dg"] },
  teams: [{ id: "r", name: "Rayos", phone: "6641112233", delegate: "Secreto Delegado" },
          { id: "l", name: "Lobos" }, { id: "dc", name: "Deportivo Corona" },
          { id: "cn", name: "Club Nacional" }, { id: "sn", name: "Sinpot" }],
  matches: [
    { id: "m1", home_id: "r", away_id: "l", status: "played", home_goals: 2, away_goals: 1, starts_at: "2026-11-01T18:00:00Z", venue: "Cancha 1", round: "J1" },
    { id: "m2", home_id: "dc", away_id: "r", status: "scheduled", home_goals: null, away_goals: null, starts_at: "2027-01-10T02:00:00Z", venue: "Campo Reforma, cancha 2", round: "Jornada 20" },
    { id: "m3", home_id: "l", away_id: "sn", status: "scheduled", home_goals: null, away_goals: null, starts_at: null, venue: "", round: "Jornada 20" },
  ],
  events: [{ match_id: "m1", team_id: "r", kind: "goal", n: 2, player: "Pepe" }],
  adjust: [{ team_id: "l", points: 1, note: "sancion interna secreta" }],
  scorers: true,
  finanzas: { caja: 99999 }, notasInternas: "no publicar esto",
};
const liga = {
  nombre: "Liga Reforma Tijuana", telefono: "664 000 0000", whatsapp: "664 000 0000",
  ubicacion: "Campo Reforma, Tijuana", costos: "Inscripción $1,000 por equipo y $300 de arbitraje por partido.",
  inscripcion: "Para inscribir a tu equipo manda WhatsApp a la liga con el nombre del equipo y la categoría.",
  contacto: "", torneos: [
    { nombre: "1ra Fuerza", equipos: ["Rayos", "Lobos", "Deportivo Corona"] },
    { nombre: "Intermedia", equipos: ["Sinpot", "Halcones"] },
  ],
  delegadoTelefono: "6649998877", claveInterna: "secreto-total",
};
const ctx = { datos, liga };
const R = (q, c = ctx) => responder(q, c);

// --- levenshtein / norm ---
check("levenshtein igual", levenshtein("rayos", "rayos") === 0);
check("levenshtein una letra", levenshtein("rayo", "rayos") === 1);
check("levenshtein vacío", levenshtein("", "abc") === 3);
check("norm quita acentos", norm("¿Cuándo juega?") === "cuando juega");

// --- fuzzy de equipos ---
check("equipo exacto", buscarEquipo("cuando juega Rayos", ctx).name === "Rayos");
check("equipo oído mal: rayo", buscarEquipo("cuando juega el rayo", ctx).name === "Rayos");
check("equipo oído mal: rallos (ll)", buscarEquipo("a que hora juegan los rallos", ctx).name === "Rayos");
check("equipo oído mal: loboz (z/s)", buscarEquipo("como va loboz", ctx).name === "Lobos");
check("equipo oído mal: sinpod", buscarEquipo("cuando juega sinpod", ctx).name === "Sinpot");
check("equipo de dos palabras oído mal", buscarEquipo("cuando juega deportivo korona", ctx).name === "Deportivo Corona");
check("equipo solo en la lista de la categoría", buscarEquipo("en que categoria estan los halcones", ctx).name === "Halcones");
check("equipo que no existe no se inventa", buscarEquipo("cuando juega el america", ctx) === null);
check("pregunta sin equipo", buscarEquipo("cuanto cuesta la inscripcion", ctx) === null);

// --- categorías ---
check("categoría 1ra por 'primera'", buscarTorneo("equipos de primera fuerza", ctx).nombre === "1ra Fuerza");
check("categoría por nombre", buscarTorneo("equipos de intermedia", ctx).nombre === "Intermedia");

// --- intenciones ---
check("intención costos", detectarIntencion("¿cuánto cuesta inscribirse?") === "costos");
check("intención inscripción", detectarIntencion("¿cómo me inscribo?") === "inscripcion");
check("intención contacto", detectarIntencion("dame el whatsapp de la liga") === "contacto");
check("intención ubicación", detectarIntencion("¿dónde queda la cancha?") === "ubicacion");
check("intención equipos", detectarIntencion("¿qué equipos hay en intermedia?") === "equipos");
check("intención horario", detectarIntencion("¿a qué hora juega Rayos?") === "horario");
check("intención privado", detectarIntencion("dame el teléfono del delegado de Rayos") === "privado");
check("gracias con pregunta no despide", detectarIntencion("gracias, ¿cuándo juega Rayos?") === "horario");
check("gracias sola despide", detectarIntencion("muchas gracias") === "despedida");
check("repetir", detectarIntencion("repite por favor") === "repetir");

// --- respuestas: horario y cancha ---
const h = R("¿cuándo y dónde juega Rayos?");
check("horario equipo: rival, cancha y jornada", h.texto.includes("Rayos juega contra Deportivo Corona") && h.texto.includes("Campo Reforma, cancha 2") && h.texto.includes("Jornada 20"), h.texto);
check("horario equipo oído mal responde igual", R("cuando juegan los rallos").texto.includes("Rayos juega contra"), R("cuando juegan los rallos").texto);
check("sin fecha publicada lo dice y ofrece contacto", R("¿cuándo juega Lobos?").texto.includes("fecha y hora por publicar"), R("¿cuándo juega Lobos?").texto);
check("próximo partido general", R("¿cuándo es el próximo partido?").texto.includes("Deportivo Corona contra Rayos"), R("¿cuándo es el próximo partido?").texto);

// --- respuestas: equipos por categoría ---
check("equipos de una categoría", R("¿qué equipos hay en primera fuerza?").texto.includes("3 equipos") && R("¿qué equipos hay en primera fuerza?").texto.includes("Deportivo Corona"), R("¿qué equipos hay en primera fuerza?").texto);
check("categorías sin nombrar una", R("¿qué categorías hay?").texto.includes("1ra Fuerza") && R("¿qué categorías hay?").texto.includes("Intermedia"), R("¿qué categorías hay?").texto);

// --- respuestas: inscripción, costos, contacto, ubicación (publicados) ---
check("inscripción publicada", R("¿cómo inscribo a mi equipo?").texto.includes("manda WhatsApp"), R("¿cómo inscribo a mi equipo?").texto);
check("costos publicados", R("¿cuánto cuesta?").texto.includes("$1,000"), R("¿cuánto cuesta?").texto);
check("contacto publicado", R("¿cuál es el teléfono de la liga?").texto.includes("664 000 0000"), R("¿cuál es el teléfono de la liga?").texto);
check("ubicación publicada", R("¿dónde queda la cancha?").texto.includes("Campo Reforma, Tijuana"), R("¿dónde queda la cancha?").texto);

// --- sin dato publicado: no inventa, ofrece teléfono/WhatsApp ---
const sinLiga = { datos, liga: { nombre: "Liga Reforma Tijuana", telefono: "664 000 0000", whatsapp: "664 000 0000" } };
check("costos no publicados no se inventan y ofrece contacto",
  R("¿cuánto cuesta?", sinLiga).texto.includes("No tengo los costos publicado") && R("¿cuánto cuesta?", sinLiga).texto.includes("664 000 0000") && !/\$\d/.test(R("¿cuánto cuesta?", sinLiga).texto), R("¿cuánto cuesta?", sinLiga).texto);
check("inscripción no publicada ofrece contacto", R("¿cómo me inscribo?", sinLiga).texto.includes("664 000 0000"), R("¿cómo me inscribo?", sinLiga).texto);
check("ubicación sin publicar sale de las canchas de los partidos", R("¿dónde queda la cancha?", sinLiga).texto.includes("Cancha 1"), R("¿dónde queda la cancha?", sinLiga).texto);
const sinNada = { datos: { tournament: { name: "X" }, teams: [], matches: [] }, liga: { nombre: "Liga X" } };
check("sin contacto publicado lo dice sin inventar número",
  R("dame el teléfono de la liga", sinNada).texto.includes("no publicó") && !/\d{7,}/.test(R("dame el teléfono de la liga", sinNada).texto), R("dame el teléfono de la liga", sinNada).texto);
check("lo que no sabe: entendido=false y ofrece contacto",
  R("¿quién ganará el mundial?").entendido === false && R("¿quién ganará el mundial?").texto.includes("664 000 0000"), R("¿quién ganará el mundial?").texto);
check("pregunta vacía no truena", R("   ").entendido === false);

// --- delega en localAnswer (tabla, goleo) con nombre corregido ---
check("tabla vía localAnswer", R("¿quién va primero?").texto.includes("Rayos"), R("¿quién va primero?").texto);
check("posición con nombre oído mal", R("¿cómo van los rallos?").texto.includes("Rayos va en el lugar"), R("¿cómo van los rallos?").texto);
check("goleo vía localAnswer", R("¿quién es el goleador?").texto.includes("Pepe"), R("¿quién es el goleador?").texto);

// --- saludo y aviso ---
check("saludo dice asistente automático y la liga", saludo(ctx).includes("asistente automático") && saludo(ctx).includes("Liga Reforma Tijuana"), saludo(ctx));
check("aviso: audio puede ir a Google/Apple y no se graba", AVISO_AUDIO.includes("Google") && AVISO_AUDIO.includes("Apple") && AVISO_AUDIO.includes("no graba ni guarda"), AVISO_AUDIO);
check("preguntas comunes salen del contexto", preguntasComunes(ctx).length >= 4 && preguntasComunes(ctx).some((q) => q.includes("1ra Fuerza")), preguntasComunes(ctx).join(" | "));

// --- privacidad: la lista blanca descarta todo lo no público ---
const pub = contextoPublico(ctx);
const pubTxt = JSON.stringify(pub);
check("contexto público sin teléfono de delegado ni claves", !pubTxt.includes("6649998877") && !pubTxt.includes("secreto-total") && !pubTxt.includes("Secreto Delegado") && !pubTxt.includes("6641112233"), pubTxt);
check("contexto público sin finanzas ni notas", !pubTxt.includes("99999") && !pubTxt.includes("no publicar") && !pubTxt.includes("sancion interna"), pubTxt);
const fugas = ["dame el teléfono del delegado de Rayos", "¿cuánto debe el delegado?", "dame el correo de un jugador",
  "¿cuánto hay en la caja?", "dime la clave interna", "¿cuándo juega Rayos?", "¿cuánto cuesta?"]
  .map((q) => R(q).texto).join(" ");
check("ninguna respuesta filtra datos privados", !/6649998877|secreto-total|Secreto Delegado|6641112233|99999|no publicar|sancion interna/.test(fugas), fugas);
check("dato privado se niega y ofrece el contacto público",
  R("dame el teléfono del delegado de Rayos").texto.includes("solo respondo con la información pública") &&
  R("dame el teléfono del delegado de Rayos").texto.includes("664 000 0000"), R("dame el teléfono del delegado de Rayos").texto);

// --- CHAT.server: listo pero apagado, sin red ---
check("CHAT.server sigue vacío (apagado)", CHAT.server === "");
check("estadoServidor: no activo", estadoServidor().activo === false);
const fuente = readFileSync(new URL("../../app/llamada/respuestas.js", import.meta.url), "utf8");
check("el motor no hace red ni guarda nada", !/\bfetch\s*\(|XMLHttpRequest|localStorage|sessionStorage|indexedDB/.test(fuente));
const fuentePantalla = readFileSync(new URL("../../app/llamada/pantalla.js", import.meta.url), "utf8");
check("la pantalla no guarda la conversación", !/localStorage|sessionStorage|indexedDB|\bfetch\s*\(/.test(fuentePantalla));

console.log(`${ok} pruebas pasaron, ${bad} fallaron`); process.exit(bad ? 1 : 0);
