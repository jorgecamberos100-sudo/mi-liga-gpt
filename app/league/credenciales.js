// Sección Credenciales del panel de la liga: la de cada equipo a la vista; al tocarla se abre la vitrina con la del equipo y las de sus jugadores.
import { esc } from "../util.js";
import { api } from "../cloud.js";
import { card, btn, empty, toast, chip, dshort } from "../ui.js";
import * as sheet from "../sheet.js";
import { loadClub, assetURL } from "../data.js";
import { estilos } from "../credencial.js";
import { abrir, mini } from "../vitrina.js";
import { imprimir, POR_HOJA } from "./credentials.js";
import { porImprimir } from "../funciones/credencial.js";
import { codigo } from "../verificar.js";
import * as mesa from "./mesa.js";

let S = null, tid = null;
const activos = (t) => S.regs.filter((r) => r.status === "active" && r.team_id === t.id).sort((a, b) => (a.number ?? 999) - (b.number ?? 999));
const deEquipo = (t) => { const x = S.tours.find((y) => y.id === t.tournament_id) || {}; return { tipo: "equipo", id: t.id, team: t.name, crest: S.escudos.get(t.link_id), tournament: x.name, season: x.season, players: activos(t).length, brand: S.brand, league: S.ctx.l.name }; };
async function deJugadores(t, solo) {
  const e = deEquipo(t);
  return Promise.all((solo || activos(t)).map(async (r) => { const p = S.players.find((x) => x.id === r.player_id) || {}; return { ...e, tipo: "jugador", id: r.id, name: p.name, number: r.number, role: r.role, codigo: codigo(r.token), folio: p.folio, card_v: r.card_v || 1, prefix: S.prefix, photo: p.photo_path ? await api.playerPhotoUrl(p.photo_path).catch(() => null) : null }; }));
}
// Una credencial de jugador a partir de su registro, lista para imprimir.
async function deReg(r) { const t = S.teams.find((x) => x.id === r.team_id); const [c] = await deJugadores(t, [r]); return c; }
// Las que se pueden imprimir: las aprobadas (activas) de los torneos que no han terminado.
const vivas = () => S.regs.filter((r) => r.status === "active" && (S.tours.find((t) => t.id === r.tournament_id) || {}).status !== "finished");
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
    ${n ? `<div class="row-acts">${btn(`${n === 1 ? "Imprimir la credencial" : `Imprimir las ${n} credenciales`}`, 'data-la="todas"')}</div><p class="hint">Salen cuatro por hoja, con el frente y la vuelta juntos: se recortan, se doblan por la raya y se enmican.</p>` : ""}`)
    + (vivas().length ? card("Elegir cuáles imprimir", `<p>Elige las que quieras, de uno o de varios equipos, y salen juntas en la misma hoja. La plataforma las acomoda sola para gastar menos papel. ${(() => { const f = vivas().filter(porImprimir).length; return f ? `Faltan por imprimir <b>${f}</b>.` : "Ya están impresas todas."; })()}</p><div class="row-acts">${btn("Elegir e imprimir", 'data-la="elige"')}</div>`) : "");
}
export const actions = {
  async mesa(ctx) { await mesa.elegir(ctx); },
  async ver(ctx, el) { const t = S.teams.find((x) => x.id === el.dataset.id); await abrir([deEquipo(t), ...(await deJugadores(t))], { titulo: "Credenciales de " + t.name, papel: true }); },
  async todas() { const l = (await Promise.all(S.teams.filter((t) => t.tournament_id === tid).map((t) => deJugadores(t)))).flat(); if (!l.length) return toast("No hay jugadores activos para imprimir.", true); await imprimir(l); },
  async elige() {
    const V = vivas(), tn = (r) => (S.teams.find((x) => x.id === r.team_id) || {}).name || "", pl = (r) => S.players.find((x) => x.id === r.player_id) || {}, to = (i) => (S.tours.find((x) => x.id === i) || {}).name || "";
    const eqs = [...new Map(V.map((r) => [r.team_id, [tn(r), r.tournament_id]]))].sort((a, b) => a[1][0].localeCompare(b[1][0], "es")), tos = [...new Set(V.map((r) => r.tournament_id))], t0 = tos.includes(tid) ? tid : tos[0];
    const L = V.slice().sort((a, b) => tn(a).localeCompare(tn(b), "es") || (a.number ?? 999) - (b.number ?? 999));
    sheet.open("Imprimir credenciales", "Elige cuáles", `<form data-prform="imp" class="fld pr-f">
      <div class="two">${tos.length > 1 ? `<label>Torneo<select name="to">${tos.map((i) => `<option value="${esc(i)}"${i === t0 ? " selected" : ""}>${esc(to(i))}</option>`).join("")}</select></label>` : `<input type="hidden" name="to" value="${esc(t0 || "")}">`}
      <label>Equipo<select name="eq"><option value="">Todos los equipos</option>${eqs.map(([id, [n, t]]) => `<option value="${esc(id)}" data-to="${esc(t)}">${esc(n)}</option>`).join("")}</select></label></div>
      <label class="chk"><input type="checkbox" name="faltan" checked> Solo las que faltan por imprimir</label>
      <div class="row-acts"><button type="button" class="btn ghost sm" data-prj="todas">Elegir todas las que se ven</button><button type="button" class="btn ghost sm" data-prj="nada">Quitar todas</button></div>
      <div class="pr-l">${L.map((r) => { const f = porImprimir(r), p = pl(r); return `<label class="cl-row pr-r" data-eq="${esc(r.team_id)}" data-to="${esc(r.tournament_id)}" data-falta="${f ? 1 : 0}"><input type="checkbox" name="r" value="${esc(r.id)}"><span><b>${esc(p.name || "")}</b><small>${esc([r.number != null ? "#" + r.number : "", tn(r)].filter(Boolean).join(" · "))}</small></span>${f ? chip(r.printed_v ? "Repuesta: por imprimir" : "Por imprimir", "due") : chip(`Impresa${r.printed_at ? " el " + dshort(r.printed_at) : ""}`, "ok")}</label>`; }).join("")}<p class="hint pr-0" hidden>No hay credenciales con este filtro.</p></div>
      <fieldset class="pr-m"><legend>Cómo imprimirlas</legend><label class="chk"><input type="radio" name="modo" value="doblar" checked> Frente y vuelta juntos, para recortar, doblar y enmicar (4 por hoja)</label><label class="chk"><input type="radio" name="modo" value="duplex"> En impresora de los dos lados (9 por hoja: frentes y luego vueltas)</label></fieldset>
      <p class="hint" data-pr="n" aria-live="polite">Elige al menos una.</p><button class="btn" type="submit">Imprimir</button></form>`);
    filtra();
  },
};
// La lista del cuadro de impresión: lo que se ve según el filtro, y cuántas van y en cuántas hojas.
function filtra() {
  const f = document.querySelector('#sheet form[data-prform="imp"]'); if (!f) return; const to = f.to.value, faltan = f.faltan.checked; let n = 0;
  f.eq.querySelectorAll("option[data-to]").forEach((o) => { o.hidden = o.disabled = !!to && o.dataset.to !== to; }); if (f.eq.selectedOptions[0] && f.eq.selectedOptions[0].disabled) f.eq.value = ""; const eq = f.eq.value;
  f.querySelectorAll(".pr-r").forEach((r) => { r.hidden = (to && r.dataset.to !== to) || (eq && r.dataset.eq !== eq) || (faltan && r.dataset.falta !== "1"); if (!r.hidden) n++; });
  f.querySelector(".pr-0").hidden = n > 0; cuenta(f);
}
function cuenta(f) {
  const k = f.querySelectorAll("input[name=r]:checked").length, h = Math.ceil(k / POR_HOJA[f.modo.value]) * (f.modo.value === "duplex" ? 2 : 1);
  f.querySelector('[data-pr="n"]').textContent = k ? `${k === 1 ? "1 elegida" : k + " elegidas"}, en ${h === 1 ? "1 hoja" : h + " hojas"}${f.modo.value === "duplex" ? " (por los dos lados)" : ""}.` : "Elige al menos una.";
  f.querySelector("button[type=submit]").textContent = k ? `Imprimir ${k === 1 ? "1 credencial" : k + " credenciales"}` : "Imprimir";
}
let porMarcar = [];
sheet.wireNs("pr", async (k) => {
  const f = document.querySelector('#sheet form[data-prform="imp"]');
  if (k === "todas" || k === "nada") { f.querySelectorAll(".pr-r").forEach((r) => { if (!r.hidden || k === "nada") r.querySelector("input").checked = k === "todas"; }); cuenta(f); }
  if (k === "marca") sheet.guard(async () => { await api.markPrinted(S.ctx.id, porMarcar); toast(porMarcar.length === 1 ? "Quedó marcada como impresa" : `Quedaron ${porMarcar.length} marcadas como impresas`); porMarcar = []; sheet.close(); S.ctx.reload(); });
  if (k === "no") { sheet.close(); toast("No se marcó nada. Puedes volver a imprimirlas cuando quieras."); }
}, (k, f, fd) => sheet.guard(async () => {
  const ids = fd.getAll("r"); if (!ids.length) return toast("Elige al menos una credencial.", true);
  const regs = ids.map((i) => S.regs.find((r) => r.id === i)).filter(Boolean), items = await Promise.all(regs.map(deReg));
  await imprimir(items, { modo: fd.get("modo") }); porMarcar = ids;
  sheet.open("¿Se imprimieron bien?", `${ids.length === 1 ? "1 credencial" : ids.length + " credenciales"}`, `<p>Si salieron bien, márcalas como impresas para que ya no salgan en «faltan por imprimir». Si no, no pasa nada: vuelve a imprimirlas.</p><div class="dec"><button type="button" class="btn" data-prj="marca">Sí, marcarlas como impresas</button><button type="button" class="btn ghost" data-prj="no">No salieron bien</button></div>`);
}));
document.addEventListener("change", (e) => { const f = e.target.closest('form[data-prform="imp"]'); if (!f) return; if (["to", "eq", "faltan"].includes(e.target.name)) filtra(); else cuenta(f); });
export const forms = {};
document.addEventListener("change", (e) => { const t = e.target.closest("[data-la-change=ctour]"); if (t && S) { tid = t.value; S.ctx.reload(); } });
