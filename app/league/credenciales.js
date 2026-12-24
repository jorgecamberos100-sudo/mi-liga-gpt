// Sección Credenciales del panel de la liga: la de cada equipo a la vista; al tocarla se abre la vitrina con la del equipo y las de sus jugadores.
import { esc } from "../util.js";
import { api } from "../cloud.js";
import { card, btn, empty, toast } from "../ui.js";
import { loadClub, assetURL } from "../data.js";
import { estilos } from "../credencial.js";
import { abrir, mini } from "../vitrina.js";
import { imprimir } from "./credentials.js";
import { codigo } from "../verificar.js";
import * as mesa from "./mesa.js";

let S = null, tid = null;
const activos = (t) => S.regs.filter((r) => r.status === "active" && r.team_id === t.id).sort((a, b) => (a.number ?? 999) - (b.number ?? 999));
const deEquipo = (t) => { const x = S.tours.find((y) => y.id === t.tournament_id) || {}; return { tipo: "equipo", id: t.id, team: t.name, crest: S.escudos.get(t.link_id), tournament: x.name, season: x.season, players: activos(t).length, brand: S.brand, league: S.ctx.l.name }; };
async function deJugadores(t) {
  const e = deEquipo(t);
  return Promise.all(activos(t).map(async (r) => { const p = S.players.find((x) => x.id === r.player_id) || {}; return { ...e, tipo: "jugador", id: r.id, name: p.name, number: r.number, codigo: codigo(r.token), folio: p.folio, card_v: r.card_v || 1, prefix: S.prefix, photo: p.photo_path ? await api.playerPhotoUrl(p.photo_path).catch(() => null) : null }; }));
}
// El escudo que cada equipo vinculado tiene en su página.
async function escudos(l, teams) {
  const M = new Map(), hay = new Set(teams.map((t) => t.link_id).filter(Boolean)); if (!hay.size) return M;
  const links = (await api.leagueLinks(l).catch(() => [])).filter((x) => hay.has(x.id));
  await Promise.all(links.map(async (x) => { const c = await loadClub(x.club_id).catch(() => null), f = c && c.club && c.club.crest; if (f) M.set(x.id, /^(https?:|data:)/.test(f) ? f : assetURL(x.club_id, f)); }));
  return M;
}

export async function render(ctx) {
  const conMesa = ctx.can("gate") ? mesa.tarjeta() : "";
  if (!ctx.can("registration")) return conMesa || card("Credenciales", empty("Tu cuenta no tiene permiso para ver las credenciales."));
  const [reg, teams, tours, brand, , prefix] = await Promise.all([api.registry(ctx.id), api.leagueTeams(ctx.id), api.tournaments(ctx.id), api.leagueBrand(ctx.id), estilos(), api.cardPrefix(ctx.id).catch(() => null)]);
  S = { ctx, ...reg, teams, tours, brand, prefix, escudos: await escudos(ctx.id, teams) };
  if (!tours.length) return card("Credenciales", empty("Aún no hay torneos. Crea uno con sus equipos y aquí salen sus credenciales."));
  // Empieza por un torneo que ya tenga jugadores registrados.
  if (!tours.some((t) => t.id === tid)) tid = (tours.find((t) => reg.regs.some((r) => r.status === "active" && r.tournament_id === t.id)) || tours[0]).id;
  const inT = teams.filter((t) => t.tournament_id === tid), n = inT.reduce((s, t) => s + activos(t).length, 0);
  return conMesa + card("Credenciales", `<p>Toca un equipo para ver su credencial y las de sus jugadores, por los dos lados. Ahí mismo las imprimes.</p>
    <label class="fld-inline">Torneo<select data-la-change="ctour">${tours.map((t) => `<option value="${esc(t.id)}"${t.id === tid ? " selected" : ""}>${esc(t.name)}</option>`).join("")}</select></label>
    ${inT.length ? `<div class="crs">${inT.map((t) => { const k = activos(t).length; return `<button type="button" data-la="ver" data-id="${esc(t.id)}">${mini(deEquipo(t), 2.55)}<b>${esc(t.name)}</b><small>${k ? k + (k === 1 ? " jugador" : " jugadores") : "Sin jugadores todavía"}</small></button>`; }).join("")}</div>` : empty("Este torneo todavía no tiene equipos.")}
    ${n ? `<div class="row-acts">${btn(`${n === 1 ? "Imprimir la credencial" : `Imprimir las ${n} credenciales`}`, 'data-la="todas"')}</div><p class="hint">Salen cuatro por hoja, con el frente y la vuelta juntos: se recortan, se doblan por la raya y se enmican.</p>` : ""}`);
}
export const actions = {
  async mesa(ctx) { await mesa.elegir(ctx); },
  async ver(ctx, el) { const t = S.teams.find((x) => x.id === el.dataset.id); await abrir([deEquipo(t), ...(await deJugadores(t))], { titulo: "Credenciales de " + t.name, papel: true }); },
  async todas() { const l = (await Promise.all(S.teams.filter((t) => t.tournament_id === tid).map(deJugadores))).flat(); if (!l.length) return toast("No hay jugadores activos para imprimir.", true); await imprimir(l); },
};
export const forms = {};
document.addEventListener("change", (e) => { const t = e.target.closest("[data-la-change=ctour]"); if (t && S) { tid = t.value; S.ctx.reload(); } });
