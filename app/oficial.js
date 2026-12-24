// Lo oficial de la liga dentro del panel del equipo: próximo partido, calendario, suspendidos y cuenta con la liga. Se suma a lo que el equipo captura a mano, que no se toca.
import { esc } from "./util.js";
import { api } from "./cloud.js";
import { dshort, dtime } from "./ui.js";
import { enCorto } from "./league/reglas.js";
// semáforo
import * as semaforo from "./semaforo.js";
// resultado confirmado
import * as confirma from "./confirma.js";
// no se presenta
import * as ausente from "./league/ausente.js";

const pesos = (n) => "$" + Math.abs(+n || 0).toLocaleString("es-MX", { maximumFractionDigits: 2 });
const jug = (m) => m.status === "played", vivo = (m) => !jug(m) && m.status !== "canceled", yaPaso = (m) => m.starts_at && new Date(m.starts_at).getTime() < Date.now() - 3 * 36e5;
const cuando = (m) => (m.starts_at ? dtime(m.starts_at) : "Fecha por confirmar");
const res = (m) => (m.gf > m.gc || (m.gf === m.gc && m.pf > m.pc) ? ["g", "Ganado"] : m.gf < m.gc || (m.gf === m.gc && m.pc > m.pf) ? ["p", "Perdido"] : ["e", "Empatado"]);
const caja = (t, sub, cuerpo, cls = "", o = null) => `<section class="s cl-card ofi ${cls}"${o ? ` data-of="${esc(o.tournament.id)}"` : ""}><header><h2>${esc(t)}</h2><small>${esc(sub)}</small></header>${cuerpo}</section>`;
const deQue = (x) => (x.origin === "red" ? "Por tarjeta roja" : x.origin === "yellow" ? "Por acumular amarillas" : "Sanción de la liga");
const cuantoFalta = (x) => (x.left ? `${x.left} ${x.left === 1 ? "partido" : "partidos"}` : x.until ? "Hasta el " + dshort(x.until) : x.kind === "expulsion" ? "Expulsado" : "Suspendido");
const suspendidos = (o) => o.sanctions.filter((x) => x.kind !== "puntos");
const listaS = (o) => { const s = suspendidos(o), p = o.sanctions.filter((x) => x.kind === "puntos"); return s.length || p.length ? `<h3>No pueden jugar</h3><ul class="ofi-l">${s.map((x) => `<li><span><b>${esc(x.player || "Todo el equipo")}</b><small>${deQue(x)}</small></span><strong class="due">${esc(cuantoFalta(x))}</strong></li>`).join("")}${p.map((x) => `<li><span><b>Descuento de puntos</b><small>Sanción de la liga</small></span><strong class="due">-${esc(x.points)}</strong></li>`).join("")}</ul>` : ""; };
const partido = (m) => { const [k, t] = jug(m) ? res(m) : ["", ""]; return `<li data-m="${esc(m.id)}"${m.status === "canceled" ? ' class="no"' : ""}><span><b>${m.home ? "vs" : "en casa de"} ${esc(m.rival)}</b><small>${esc([m.round, cuando(m), m.venue].filter(Boolean).join(" · "))}</small></span>${jug(m) ? `<strong class="r-${k}" title="${t}">${m.gf} - ${m.gc}${m.pf != null ? `<small>${m.pf}-${m.pc} pen.</small>` : ""}</strong>` : m.status === "canceled" ? "<strong>Cancelado</strong>" : m.status === "postponed" ? '<strong class="due">Pospuesto</strong>' : yaPaso(m) ? "<strong>Falta resultado</strong>" : ""}</li>`; };
const enlaces = (o) => (o.tournament.open ? `<div class="row-acts"><a class="btn ghost" href="#/w/t/${encodeURIComponent(o.tournament.id.replace(/^sr-/, ""))}/liga">Ver la tabla</a></div>` : "");
const varios = (l, o) => (l.length > 1 ? `${o.league.name} · ${o.tournament.name}` : o.league.name + " · " + o.tournament.name);

function inicio(l, link, fin) {   // fin: el equipo tiene sección de finanzas; si no, su cuenta con la liga va aquí mismo
  return l.filter((o) => o.tournament.status !== "finished").map((o) => {
    const n = o.matches.find((m) => vivo(m) && !yaPaso(m) && m.starts_at) || o.matches.find((m) => vivo(m) && !yaPaso(m)), s = suspendidos(o); if (!n && !s.length && !(o.balance > 0)) return "";
    return caja("Tu liga", varios(l, o), `${n ? `<p class="ofi-n"><small>${esc(n.round || "Próximo partido")}</small><b>${esc(o.team.name)} <i>vs</i> ${esc(n.rival)}</b><span>${esc([cuando(n), n.venue].filter(Boolean).join(" · "))}</span></p>` : ""}
      ${s.length ? `<p class="ofi-a"><b>${s.length === 1 ? "No puede jugar" : "No pueden jugar"}:</b> ${s.map((x) => `${esc(x.player || "todo el equipo")} (${esc(cuantoFalta(x).toLowerCase())})`).join(", ")}</p>` : ""}
      ${o.balance > 0 ? `<p class="ofi-a"><b>Debes a la liga:</b> ${pesos(o.balance)}</p>` : ""}
      <div class="row-acts"><a class="btn" href="${link("partidos")}">Calendario y resultados</a>${o.balance > 0 && fin ? `<a class="btn ghost" href="${link("finanzas")}">Ver mi cuenta</a>` : ""}</div>`, "", o);
  }).join("") + (fin ? "" : cuenta(l));
}
function calendario(l) {
  return l.map((o) => {
    const p = o.matches.filter((m) => vivo(m) && !yaPaso(m)), h = o.matches.filter((m) => !p.includes(m)).reverse(), r = enCorto(o.tournament);
    return caja("Calendario oficial", varios(l, o), `${p.length ? `<h3>Por jugar</h3><ul class="ofi-l">${p.map(partido).join("")}</ul>` : `<p class="hint">${h.length ? "No hay partidos por jugar." : "La liga todavía no publica tus partidos."}</p>`}${listaS(o)}
      ${h.length ? `<h3>Jugados</h3><ul class="ofi-l">${h.slice(0, 5).map(partido).join("")}</ul>${h.length > 5 ? `<details class="cl-list"><summary>Ver los ${h.length - 5} anteriores</summary><ul class="ofi-l">${h.slice(5).map(partido).join("")}</ul></details>` : ""}` : ""}
      ${r.length ? `<details class="cl-list"><summary>Reglas de este torneo</summary><dl class="rg">${r.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join("")}</dl></details>` : ""}${enlaces(o)}`, "", o);
  }).join("");
}
function cuenta(l) {
  return l.filter((o) => o.charges && (o.charges.length || o.payments.length)).map((o) => caja("Tu cuenta con la liga", varios(l, o), `<p class="ofi-s ${o.balance > 0 ? "due" : ""}"><small>${o.balance > 0 ? "Debes" : o.balance < 0 ? "A tu favor" : "Vas al corriente"}</small><b>${pesos(o.balance)}</b></p>
    ${o.charges.length ? `<h3>Lo que te cobra la liga</h3><ul class="ofi-l">${o.charges.map((x) => `<li><span><b>${esc(x.concept)}</b><small>${x.due_on ? "Para el " + dshort(x.due_on) : dshort(x.created_at)}</small></span><strong>${pesos(x.amount)}</strong></li>`).join("")}</ul>` : ""}
    ${o.payments.length ? `<h3>Lo que ya pagaste</h3><ul class="ofi-l">${o.payments.map((x) => `<li><span><b>${esc(x.concept)}</b><small>${dshort(x.paid_on)}</small></span><strong class="ok">${pesos(x.amount)}</strong></li>`).join("")}</ul>` : ""}
    <p class="hint">Es lo que tiene anotado la liga. Solo lo ve quien administra el equipo. Si algo no cuadra, háblalo con la liga.</p>`)).join("");
}
export async function monta(root, ctx, view) {
  if (!ctx.live || !ctx.live.approved || !["inicio", "partidos", "finanzas"].includes(view)) return;
  const l = await api.teamOfficial(ctx.clubId, ctx.team.id).catch(() => []); if (!l.length || !root.isConnected) return;
  const h = view === "inicio" ? inicio(l, (v) => `#/${ctx.clubId}/${ctx.team.id}/${v}`, !!ctx.team.finance) : view === "partidos" ? calendario(l) : cuenta(l); if (!h) return;
  const hero = view === "inicio" && root.querySelector(".hero-match"); if (hero) hero.insertAdjacentHTML("afterend", h); else root.insertAdjacentHTML("afterbegin", h);
  // semáforo
  semaforo.monta(root, ctx, l, view);
  // resultado confirmado
  confirma.monta(root, ctx, l, view);
  // no se presenta
  ausente.monta(root, ctx, view);
}
