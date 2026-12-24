// Capa de datos. Hoy lee archivos JSON del propio sitio; cuando exista la base de
// datos solo se reemplazan estas funciones y las vistas siguen igual.
//
// Modelo:
//   clubs.json                      -> lista de clubes
//   clubs/<club>/club.json          -> marca del club: nombre, escudo, colores, contacto
//   clubs/<club>/players.json       -> jugadores del club (un jugador puede estar en varios equipos)
//   clubs/<club>/teams/<team>.json  -> equipo: plantel con dorsales, finanzas y alineaciones

import { on, init, api } from "./cloud.js";
import { MARCA } from "./config.js";
import { jornada } from "./reforma/jornadas-muestra.js";

// Un equipo creado en la app lleva la estética de su liga hasta que elige sus propios colores.
const K = MARCA.colores, DE_LIGA = { bg: "#050506", panel: "#0e0e11", raise: "#18181d", line: "#2c2c34", text: "#ffffff", muted: "#b6b6c0", primary: K.acento, primarySoft: K.acentoClaro, onPrimary: K.sobreAcento };
const vestir = (c) => ({ ...c, theme: { card: "escudo", pattern: "franjas", ...c.theme, colors: { ...DE_LIGA, ...((c.theme || {}).colors || {}) } } });

const BASE = new URL("../data/", import.meta.url);
// Equipos creados en la app: si el archivo no existe, se leen de la base de datos.
async function viaDB(fn, ...a) { if (!on) return null; await init(); return api[fn](...a); }

async function getJSON(path) {
  const url = new URL(path, BASE);
  url.searchParams.set("t", Date.now());
  const r = await fetch(url, { cache: "no-store" });
  if (!r.ok) throw new Error("No se pudo cargar " + path);
  return r.json();
}

export const assetURL = (clubId, file) => (file ? new URL(`clubs/${clubId}/${file}`, BASE).href : "");

export async function loadClubs() {
  return (await getJSON("clubs.json")).clubs;
}

// Índice de los clubes que viven en archivos; todo lo demás se busca directo en la base de datos (sin pedir archivos que no existen).
let fileIds;
const isFile = async (clubId) => { if (!fileIds) fileIds = loadClubs().then((l) => l.map((c) => c.id)).catch(() => null); const ids = await fileIds; return !ids || ids.includes(clubId) || !on; };

export async function loadClub(clubId) {
  if (!(await isFile(clubId))) { const r = await viaDB("dbClub", clubId); if (r) return { club: vestir(r.club), players: r.players }; }
  try {
    const [club, players] = await Promise.all([getJSON(`clubs/${clubId}/club.json`), getJSON(`clubs/${clubId}/players.json`)]);
    return { club, players: players.players };
  } catch (e) {
    const r = await viaDB("dbClub", clubId);
    if (!r) throw e;
    return { club: vestir(r.club), players: r.players };
  }
}

export async function loadTeam(clubId, teamId) {
  if (!(await isFile(clubId))) { const t = await viaDB("dbTeam", clubId, teamId); if (t) return { ...t, db: true }; }
  try {
    const t = await getJSON(`clubs/${clubId}/teams/${teamId}.json`);
    // El equipo de muestra juega las mismas jornadas que su torneo de muestra en la liga, con fechas que se mueven con el calendario.
    if (clubId === "muestra" && teamId === "principal") (t.matches || []).forEach((m) => { const n = +String(m.jornada || "").replace(/\D/g, ""); if (n) m.date = jornada(n); });
    return t;
  } catch (e) {
    const t = await viaDB("dbTeam", clubId, teamId);
    if (!t) throw e;
    return { ...t, db: true };
  }
}
