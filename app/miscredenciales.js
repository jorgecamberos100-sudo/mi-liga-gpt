// Las credenciales dentro del equipo: cada jugador encuentra la suya, y el administrador la del equipo y las de todos.
import { esc } from "./util.js";
import { api, friendly } from "./cloud.js";
import { toast } from "./ui.js";
import { estilos } from "./credencial.js";
import { abrir, mini } from "./vitrina.js";
import { calma, despues } from "./reforma/escena.js";
import { prefijo, folio } from "./funciones/credencial.js";

// Desde la pantalla de Entrar se va bajando lo que la tarjeta necesita.
export const alistar = () => estilos();

export async function tarjeta(root, ctx, view) {
  const l = await api.teamCredentials(ctx.clubId, ctx.team.id).catch(() => []); if (!l.length || !root.isConnected || root.querySelector(".mis-cr")) return;
  const L = ctx.live, yo = L.member.player_id, crest = ctx.crest && !/escudo-generico/.test(ctx.crest) ? ctx.crest : "";
  const eq = (x) => ({ tipo: "equipo", id: x.id, team: x.team, crest, tournament: x.tournament, season: x.season, players: x.count, brand: x.brand, league: x.league });
  // La foto que tomó la liga solo la ve la liga; la que subió el jugador es la misma de su tarjeta del equipo.
  const ju = (x, p) => { const f = ["player", "review"].includes(p.photo) && p.member_player && (ctx.playersById[p.member_player] || {}).photo; return { ...eq(x), tipo: "jugador", id: p.id, name: p.name, number: p.number, role: p.role, folio: p.folio, card_v: p.card_v || 1, prefix: x.prefix, photo: f ? ctx.asset(f) : "", nota: p.photo === "league" ? "La impresa lleva la foto que tiene la liga." : p.photo === "review" ? "La liga está por revisar la foto nueva." : p.photo === "none" ? "Todavía no tiene foto." : "" }; };
  const mia = l.flatMap((x) => x.players.filter((p) => p.member_player && p.member_player === yo).map((p) => ju(x, p))), todas = L.admin ? l.flatMap((x) => [eq(x), ...x.players.map((p) => ju(x, p))]) : [];
  const ver = L.admin ? todas : [...mia, ...l.map(eq)], cara = mia[0] || eq(l[0]); await estilos(); await calma(); if (!root.isConnected || root.querySelector(".mis-cr")) return;
  const h = `<section class="s cl-card mis-cr espera"><h2>${mia.length ? "Tu credencial" : L.admin ? "Credenciales" : "Credencial de tu equipo"}</h2><div class="mis-g"><button type="button" class="mis-m" data-cr="${mia.length ? "mia" : "todas"}" aria-label="Ver la credencial">${mini(cara, 2.3)}</button><div>
    <p>${mia.length ? `La que te da ${esc(cara.league)}.${cara.photo ? "" : cara.nota ? " " + esc(cara.nota) : ""} Tócala para verla en grande, por los dos lados.` : L.admin ? `Las que da ${esc(cara.league)}: la del equipo y las de tus jugadores.` : "Para ver la tuya, entra a Mi foto y posiciones y une tu registro de la liga."}</p>
    <div class="row-acts">${mia.length ? '<button type="button" class="btn" data-cr="mia">Verla en grande</button>' : ""}${L.admin ? `<button type="button" class="btn${mia.length ? " ghost" : ""}" data-cr="todas">Las de mi equipo</button><button type="button" class="btn ghost" data-cr="hoja">Imprimir la hoja del equipo</button>` : mia.length ? "" : '<button type="button" class="btn ghost" data-cr="todas">Ver la del equipo</button>'}</div>${L.admin ? `<p class="hint">La hoja lleva a tus jugadores registrados y aprobados, con su foto chica, para que la liga los palomee en la mesa. Imprimirla es opcional.</p>` : ""}</div></div></section>`;
  const tras = root.querySelector(view === "inicio" ? ".cl-card" : ".con-liga, .cl-card"); if (tras) tras.insertAdjacentHTML("afterend", h); else root.insertAdjacentHTML("afterbegin", h);
  // La credencial lleva mucho dibujo: su lugar queda apartado y se pinta cuando la bandera ya pasó.
  const n = root.querySelector(".mis-cr"); despues().then(() => n.classList.remove("espera"));
  n.addEventListener("click", (e) => { const b = e.target.closest("[data-cr]"); if (!b) return;
    if (b.dataset.cr === "hoja") return hoja(l, ctx, ju).catch((x) => toast(friendly(x), true));
    const i = b.dataset.cr === "mia" ? Math.max(0, ver.findIndex((c) => c.id === mia[0].id)) : 0; abrir(ver, { titulo: "Credenciales", i }).catch((x) => toast(friendly(x), true)); });
}

// La hoja del equipo, con un botón: una por torneo en que juega, con sus jugadores aprobados.
async function hoja(l, ctx, ju) {
  const { printDoc, hojaEquipo } = await import("./league/printout.js");
  const body = l.map((x) => `<section class="rep-page">${hojaEquipo(x.team, [x.tournament, x.season].filter(Boolean).join(" · "), x.players.map((p) => { const c = ju(x, p); return { name: p.name, number: p.number, folio: folio(prefijo(x.league, x.prefix), p.folio), photo: c.photo }; }))}</section>`).join("");
  await printDoc({ league: l[0].league, title: "Hoja del equipo", sub: ctx.team.name || l[0].team, logo: l[0].brand && l[0].brand.logo, body });
}
