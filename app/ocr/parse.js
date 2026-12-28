// Interpreta el TEXTO de un acta (escrito a mano en el formulario o leído por OCR) y propone un borrador.
// Es una ayuda, no una autoridad: el resultado siempre pasa por la revisión y confirmación de una persona.
//
// Formato que entiende (una cosa por línea; mayúsculas, acentos y signos no importan):
//   Marcador: 2 - 1                  (también «Resultado» o «Final»; o una línea «Rayos 2 - 1 Lobos»)
//   Gol: Pepe Pérez (Rayos)          (o «Gol: Pepe x2», «Gol - Pepe 2 goles»)
//   Autogol: Luis (Lobos)
//   Amarilla: Tito - Lobos
//   Roja: Beto
//   Rayos:                           (una línea con solo el nombre de un equipo fija el equipo de las líneas siguientes)
//
// Con { foto: true } (texto que salió de una foto) además tolera letras mal leídas: «6ol: Andres Sa1inas» se acomoda como «Gol: Andrés Salinas» si ese nombre está en el plantel
// y no hay otro parecido. Cada nombre acomodado se avisa. Sin esa opción todo es igual que siempre.
import { arregla } from "./foto.js";

const norm = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
const KINDS = [[/\bautogol(es)?\b/, "own_goal"], [/\b(amarilla|amonestacion|amonestado)\b/, "yellow"], [/\b(roja|expulsion|expulsado)\b/, "red"], [/\bgol(es)?\b/, "goal"]];

export function parseActa(text, home, away, { foto = false } = {}) {
  const hTeam = home || { id: "home", name: "Local" };
  const aTeam = away || { id: "away", name: "Visitante" };
  const out = { hg: null, ag: null, events: [], note: "", warnings: [] };
  const lines = (foto ? arregla(text, hTeam, aTeam, out.warnings) : String(text || "")).split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(0, 200);
  const nh = norm(hTeam.name), na = norm(aTeam.name);
  const teamIn = (n) => (nh && n.includes(nh) ? hTeam : na && n.includes(na) ? aTeam : null);
  let section = null;
  // home.players / away.players (opcional): nombres del plantel de cada equipo. Un nombre que coincide con un solo equipo decide el equipo.
  const P = (t) => (t.players || []).map(norm).filter(Boolean);
  const ph = P(hTeam), pa = P(aTeam);
  const esta = (lista, n) => lista.some((x) => x === n || (n.length > 3 && (x.startsWith(n + " ") || x.endsWith(" " + n))));
  const porPlantel = (nombre) => { const n = norm(nombre); if (!n) return null; const h = esta(ph, n), a = esta(pa, n); return h && !a ? hTeam : a && !h ? aTeam : null; };

  for (const raw of lines) {
    const n = norm(raw);
    // 1) marcador
    if (out.hg === null) {
      const hasWord = /\b(marcador|resultado|final)\b/.test(n);
      const m = raw.match(hasWord ? /(?<!\d)(\d{1,2})\s*(?:-|–|—|:|x|a)\s*(\d{1,2})(?!\d)/i : /(?<!\d)(\d{1,2})\s*(?:-|–|—|x)\s*(\d{1,2})(?!\d)/i);
      if (m && (hasWord || (nh && na && n.includes(nh) && n.includes(na)))) {
        const a = +m[1], b = +m[2];
        if (a <= 99 && b <= 99) {
          // «Lobos 1 - 2 Rayos»: si el visitante aparece primero, se invierte
          const pi = nh ? n.indexOf(nh) : -1, pj = na ? n.indexOf(na) : -1;
          if (pi >= 0 && pj >= 0 && pj < pi) { out.hg = b; out.ag = a; out.warnings.push("El visitante aparece primero en la línea del marcador; se acomodó por equipo. Revísalo."); } else { out.hg = a; out.ag = b; }
          continue;
        }
      }
    }
    // 2) línea que solo nombra a un equipo = sección
    const bare = n.replace(/\b(equipo|local|visitante)\b/g, "").trim();
    if (bare === nh || bare === na) { section = bare === nh ? hTeam : aTeam; continue; }
    // 3) evento
    const kind = (KINDS.find(([re]) => re.test(n)) || [])[1];
    if (!kind) continue;
    let rest = raw.replace(/^[^:\-–—]*?(autogol(es)?|gol(es)?|amarilla|amonestaci[oó]n|roja|expulsi[oó]n)[^:\-–—]*[:\-–—]?\s*/i, "");
    if (rest === raw) rest = raw.replace(/^\s*(tarjeta\s+)?\w+\s*/i, "");
    let count = 1;
    const cm = rest.match(/(?:\bx\s*|\(\s*)(\d)\s*\)?\s*$/i) || rest.match(/\b(\d)\s+goles?\b/i);
    if (cm) { count = Math.min(9, +cm[1] || 1); rest = rest.replace(cm[0], " "); }
    let team = null;
    const pm = rest.match(/\(([^)]+)\)/) || rest.match(/[-–—]\s*([^-–—]+)$/);
    if (pm && teamIn(norm(pm[1]))) { team = teamIn(norm(pm[1])); rest = rest.replace(pm[0], " "); }
    else if (teamIn(norm(rest)) && norm(rest) !== norm(rest).replace(nh, "").replace(na, "")) {
      team = teamIn(norm(rest)); rest = rest.replace(new RegExp(team.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"), " ");
    }
    const player = rest.replace(/^[#\s\d.]+(?=[A-Za-zÁÉÍÓÚÑáéíóúñ])/, "").replace(/[()\-–—:;,]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
    if (player.length < 2) { out.warnings.push(`Línea sin nombre de jugador: «${raw.slice(0, 40)}»`); continue; }
    if (!team) team = porPlantel(player); // la hoja no dice el equipo: si el nombre está en el plantel de uno solo, es de ese
    if (!team) {
      team = section;
      if (!team) { team = hTeam; out.warnings.push(`No se supo de qué equipo es ${player}; se puso ${hTeam.name}. Revísalo.`); }
    }
    const rows = kind === "goal" || kind === "own_goal" ? count : 1;
    for (let i = 0; i < rows && out.events.length < 100; i++) out.events.push({ team: team.id, player, kind });
  }

  if (out.hg === null) out.warnings.push("No se encontró el marcador: escríbelo a mano.");
  else {
    const g = { [hTeam.id]: 0, [aTeam.id]: 0 };
    out.events.forEach((e) => { if (e.kind === "goal") g[e.team]++; else if (e.kind === "own_goal") g[e.team === hTeam.id ? aTeam.id : hTeam.id]++; });
    if (g[hTeam.id] > out.hg || g[aTeam.id] > out.ag) out.warnings.push("Los goles de los jugadores superan el marcador. Corrige uno de los dos.");
    else if (foto && out.events.length && g[hTeam.id] + g[aTeam.id] < out.hg + out.ag) out.warnings.push(`El marcador leído suma ${out.hg + out.ag} goles y en la hoja se leyeron ${g[hTeam.id] + g[aTeam.id]}. Compáralo con la foto.`);
  }
  return out;
}
