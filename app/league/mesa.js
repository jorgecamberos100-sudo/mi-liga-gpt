// Mesa del día de partido: el encargado de la liga (los árbitros no escanean) escanea en la mesa la credencial de cada jugador.
// Enseña la foto que tiene la liga y, en grande, si puede jugar ese partido. Si puede, queda presente: la asistencia se guarda sola
// y al capturar el resultado ya salen marcados en «¿Quién jugó?». Rojo (suspendido, sin aprobar, de otro equipo) nunca queda presente.
// Sin señal, el código se guarda en el celular y se revisa en cuanto vuelve.
// Quien llega sin credencial: hasta la fecha límite del torneo (el «Último día para dar de alta» de sus reglas) juega enseñando su INE:
// se busca en la lista de su equipo, sale en amarillo y el encargado confirma que la vio. Un jugador nuevo, aún sin registro, se anota con su nombre.
// Después de esa fecha, sin credencial no juega.
import { esc } from "../util.js";
import { api, friendly } from "../cloud.js";
import { card, btn, toast, dtime, dshort } from "../ui.js";
import * as sheet from "../sheet.js";
import { cara } from "./persona.js";
import { LETRERO, motivos } from "../semaforo.js";
import { prefijo, folio, cargoTexto } from "../funciones/credencial.js";
import { deCodigo } from "../funciones/mesa.js";

export const JSQR = "https://cdn.jsdelivr.net/npm/jsqr@1.4.0/+esm";   // lector libre (Apache 2.0) para celulares sin lector propio
const COLA = (mid) => "mesa-cola:" + mid;
const cola = (mid) => { try { return JSON.parse(localStorage.getItem(COLA(mid)) || "[]"); } catch (e) { return []; } };
const guarda = (mid, l) => { try { localStorage.setItem(COLA(mid), JSON.stringify(l.slice(-200))); } catch (e) {} };

export const tarjeta = () => card("Mesa del partido", `<p>El día del partido, en la mesa, escanea la credencial de cada jugador. Sale su foto de la liga y si puede jugar; los que pueden quedan como presentes, y al capturar el resultado ya salen marcados.</p><div class="row-acts">${btn("Abrir la mesa", 'data-la="mesa"')}</div>`);

let M = null;   // { ctx, m, vistos }
export async function elegir(ctx) {
  const ms = await api.gateMatches(ctx.id);
  if (!ms.length) return sheet.open("Mesa del partido", "", `<p>No hay partidos por jugar. Ponle fecha y hora al partido en Torneos, Calendario, y aquí sale.</p>`);
  sheet.open("¿Qué partido es?", "Mesa del partido", (ms[0].soon ? `<p class="hint">Hoy no hay partidos con hora puesta. Estos son los próximos.</p>` : "") + ms.map((m) => `<button type="button" class="cl-row" data-mj="abre" data-id="${esc(m.id)}"><span><b>${esc(m.home)} vs ${esc(m.away)}</b><small>${esc([dtime(m.starts_at), m.venue, m.tournament].filter(Boolean).join(" · "))}${m.checked ? ` · ${m.checked} ya en la mesa` : ""}</small></span></button>`).join(""));
  M = { ctx, ms };
}
sheet.wireNs("m", (k, el) => { if (k === "abre") { const m = M.ms.find((x) => x.id === el.dataset.id); sheet.close(); abre(M.ctx, m); } });

const cuenta = (lista, t) => lista.filter((x) => x.team_id === t).length;
function abre(ctx, m) {
  const c = document.createElement("div"); c.className = "ms"; c.setAttribute("role", "dialog"); c.setAttribute("aria-modal", "true"); c.setAttribute("aria-label", "Mesa del partido");
  c.innerHTML = `<header class="ms-h"><div><b>${esc(m.home)} vs ${esc(m.away)}</b><small aria-live="polite" data-ms="cuenta"></small></div><button type="button" class="btn ghost sm" data-ms="fin">Terminar</button></header>
    <div class="ms-v"><video autoplay playsinline muted></video><i class="ms-o" aria-hidden="true"></i><p class="ms-t" role="status">Pon el código de la credencial dentro del cuadro.</p></div>
    <div class="ms-r" hidden aria-live="assertive"></div>
    <form class="ms-a" data-ms="mano"><input name="cod" autocomplete="off" inputmode="text" maxlength="80" placeholder="O escribe el código" aria-label="Código de la credencial"><button class="btn ghost sm">Revisar</button></form>
    <div class="ms-b"><button type="button" class="btn ghost sm" data-ms="sin">Llegó sin credencial</button></div>
    <details class="ms-l"><summary>Presentes</summary><div data-ms="lista"></div></details>`;
  document.body.append(c);
  const v = c.querySelector("video"), r = c.querySelector(".ms-r"), t = c.querySelector(".ms-t");
  let flujo = null, vivo = true, ocupado = false, ultimo = { k: "", at: 0 }, lector = null, presentes = [], timer = 0, nuevos = [], ro = null;
  const pinta = () => {
    c.querySelector('[data-ms="cuenta"]').textContent = `Presentes: ${m.home} ${cuenta(presentes, m.home_id) + cuenta(nuevos, m.home_id)} · ${m.away} ${cuenta(presentes, m.away_id) + cuenta(nuevos, m.away_id)}` + (cola(m.id).length ? ` · ${cola(m.id).length} por revisar sin señal` : "");
    c.querySelector('[data-ms="lista"]').innerHTML = [[m.home_id, m.home], [m.away_id, m.away]].map(([id, nm]) => `<h4>${esc(nm)}</h4>${presentes.filter((x) => x.team_id === id).map((x) => `<div class="cl-row static"><span><b>${esc(x.name)}</b><small>${esc([x.can === "ine" ? "Con INE" : "", dtime(x.at)].filter(Boolean).join(" · "))}</small></span><button type="button" class="btn ghost sm" data-ms="quita" data-id="${esc(x.player_id)}">Quitar</button></div>`).join("") + nuevos.filter((g) => g.team_id === id).map((g) => `<div class="cl-row static"><span><b>${esc(g.name)}</b><small>Nuevo, con INE y sin registro · ${esc(dtime(g.at))}</small></span><button type="button" class="btn ghost sm" data-ms="quitan" data-id="${esc(g.id)}">Quitar</button></div>`).join("") || `<p class="hint">Nadie todavía.</p>`}`).join("");
  };
  const lista = async () => { const [p, x] = await Promise.all([api.matchCheckins(ctx.id, m.id).catch(() => presentes), api.gateRoster(ctx.id, m.id).catch(() => ro)]); presentes = p; ro = x || ro; nuevos = (ro && ro.guests) || nuevos; pinta(); };
  // Sin credencial: la lista de los dos equipos para buscarlo, y el jugador nuevo que todavía no está registrado.
  const fecha = (f) => dshort(f + "T12:00:00");
  async function sin() {
    clearTimeout(timer); ocupado = true; ro = await api.gateRoster(ctx.id, m.id).catch((e) => { toast(friendly(e), true); return null; }); if (!ro) { ocupado = false; return; }
    const aviso = ro.ine ? (ro.deadline ? `Hasta el ${fecha(ro.deadline)} se juega enseñando la INE u otra identificación oficial. Después, sin credencial no se juega.` : "La liga no ha puesto fecha límite para tener credencial: por ahora se juega enseñando la INE u otra identificación oficial.")
      : `Ya pasó la fecha límite (${fecha(ro.deadline)}): sin credencial no se juega.`;
    r.innerHTML = `<section class="ms-s"><h2>Llegó sin credencial</h2><p class="${ro.ine ? "" : "ms-x"}">${esc(aviso)}</p>
      <input type="search" data-ms="busca" placeholder="Busca su nombre o número" aria-label="Buscar jugador" autocomplete="off">
      ${ro.teams.map((t) => `<h3>${esc(t.team)}</h3><div class="ms-p">${t.players.map((p) => `<button type="button" class="cl-row" data-ms="uno" data-id="${esc(p.id)}" data-q="${esc((p.name + " " + (p.number ?? "")).toLowerCase())}"><span><b>${p.number != null ? `<em>#${esc(p.number)}</em> ` : ""}${esc(p.name)}</b><small>${esc([p.role && p.role !== "player" ? cargoTexto(p.role) : "", p.status === "pending" ? "Registro sin aprobar" : "", p.present ? "Ya está presente" : ""].filter(Boolean).join(" · "))}</small></span></button>`).join("") || `<p class="hint">No tiene jugadores registrados.</p>`}</div>`).join("")}
      ${ro.ine ? `<h3>¿Es nuevo y no sale en la lista?</h3><form class="fld ms-n" data-ms="nuevo"><label>Equipo<select name="team">${ro.teams.map((t) => `<option value="${esc(t.team_id)}">${esc(t.team)}</option>`).join("")}</select></label><label>Su nombre, como viene en su INE<input name="name" required minlength="2" maxlength="80" autocomplete="off"></label><button class="btn">Vi su INE: anotarlo</button><p class="hint">Queda anotado en este partido. Su equipo tiene hasta la fecha límite para registrarlo.</p></form>` : ""}
      <div class="dec">${btn("Volver a escanear", 'data-ms="sig"', "ghost")}</div></section>`;
    r.hidden = false; r.scrollTop = 0;
    const b = r.querySelector('[data-ms="busca"]'); b.oninput = () => { const q = b.value.trim().toLowerCase(); r.querySelectorAll('[data-ms="uno"]').forEach((x) => { x.hidden = !!q && !x.dataset.q.includes(q); }); };
    r.querySelector('[data-ms="nuevo"]') && (r.querySelector('[data-ms="nuevo"]').onsubmit = (e) => { e.preventDefault(); const f = e.target; sheet.guard(async () => { const x = await api.gateGuest(ctx.id, m.id, f.team.value, f.name.value); if (x.can !== "ine") return toast(POR_TARDE(x), true); toast(`${x.name} quedó anotado con su INE`); await lista(); sigue(); }); });
  }
  const POR_TARDE = (x) => `Ya pasó la fecha límite (${fecha(x.deadline)}): sin credencial no se juega.`;
  async function uno(rid, confirma) {
    let x; try { x = await api.gateIne(ctx.id, m.id, rid, confirma); } catch (e) { return toast(friendly(e), true); }
    if (x.error) return muestra(x);
    await muestra(x);
    if (x.can === "ine" && !x.present) { const d = r.querySelector(".dec"); d.innerHTML = btn("Vi su INE: queda presente", `data-ms="vi" data-id="${esc(rid)}"`) + btn("Cancelar", 'data-ms="sig"', "ghost"); d.querySelector("button").focus({ preventScroll: true }); }
  }
  const fin = () => { vivo = false; clearTimeout(timer); if (flujo) flujo.getTracks().forEach((x) => x.stop()); c.remove(); document.removeEventListener("keydown", tecla, true); };
  const tecla = (e) => { if (e.key === "Escape") { e.stopPropagation(); fin(); } };
  document.addEventListener("keydown", tecla, true);
  const sigue = () => { r.hidden = true; ocupado = false; t.textContent = "Pon el código de la credencial dentro del cuadro."; };
  // Lo que sale al escanear: grande, con la foto de la liga, y el color siempre con texto.
  async function muestra(x) {
    clearTimeout(timer);
    if (x.error) {
      const txt = x.error === "invalid" ? ["no", "Credencial no válida", ["Este código no es de la liga, o la credencial se repuso y esta ya no sirve. Pide una identificación y avisa a la liga."]] : x.error === "rate" ? ["check", "Espera un momento", ["Se revisaron muchas seguidas. Intenta en un minuto."]] : ["check", "Sin señal", [...(x.quien ? [`Es la credencial de ${x.quien.name}${x.quien.number != null ? `, #${x.quien.number}` : ""}${x.quien.team ? `, de ${x.quien.team}` : ""}.`, ...(x.quien.deaqui ? x.quien.activo ? [] : ["Su registro está por aprobar."] : ["No sale en ninguno de estos dos equipos."])] : []), "Se guardó el código en este celular y se revisa solo en cuanto vuelva la señal. Mientras, pide una identificación."]];
      r.innerHTML = `<section class="vz ${txt[0]}"><h2 class="vz-l"><i aria-hidden="true"></i>${esc(txt[1])}</h2><ul class="vz-w">${txt[2].map((w) => `<li>${esc(w)}</li>`).join("")}</ul>${x.quien ? `<div class="vz-f">${cara(x.quien.photo, x.quien.name)}<div class="vz-d"><b class="vz-n">${esc(x.quien.name)}</b><small>Compara esta foto con la cara de la persona.</small></div></div>` : ""}<div class="dec">${btn("Siguiente", 'data-ms="sig"')}</div></section>`;
    } else {
      const url = await api.playerPhotoUrl(x.photo_path).catch(() => null), why = motivos(x);
      r.innerHTML = `<section class="vz ${x.can}"><h2 class="vz-l"><i aria-hidden="true"></i>${LETRERO[x.can]}</h2>${why.length ? `<ul class="vz-w">${why.map((w) => `<li>${esc(w)}</li>`).join("")}</ul>` : ""}
        <div class="vz-f">${cara(url, x.name)}<div class="vz-d"><b class="vz-n">${esc(x.name)}</b><span class="vz-e">${x.number != null ? `<em>#${esc(x.number)}</em>` : ""}${esc(x.team || "")}</span>${x.folio ? `<small>Folio ${esc(folio(prefijo(x.league, x.prefix), x.folio))}${x.sin_credencial ? "" : ` · Versión ${esc(x.card_v || 1)}`}</small>` : ""}${x.role && x.role !== "player" ? `<small>${esc(cargoTexto(x.role))}</small>` : ""}
        <small>${x.present ? (x.again ? "Ya estaba presente" : "Quedó presente") + (x.can === "ine" ? " con su INE" : "") : x.can === "ine" ? "Revisa su INE: que el nombre y la cara sean los de esta persona" : "No quedó presente"}</small></div></div>
        <p class="vz-c">${x.sin_credencial && x.can === "no" ? ((x.why || []).includes("sin_credencial") && x.deadline ? esc(`La fecha límite fue el ${fecha(x.deadline)}.`) : "Aunque enseñe su INE, hoy no puede jugar.") : url ? (x.sin_credencial ? "Compara esta foto y la de su INE con la cara de la persona." : "Compara esta foto con la cara de la persona, no con la de la tarjeta.") : x.sin_credencial ? "La liga no tiene su foto: compara la de su INE con su cara." : "No hay foto para comparar."}</p><div class="dec">${btn("Siguiente", 'data-ms="sig"')}</div></section>`;
      if (x.present) { await lista(); if (x.can === "yes" && url) timer = setTimeout(sigue, 4000); }   // verde con foto sigue solo; sin foto, rojo o por revisar esperan a que lo toquen
    }
    r.hidden = false; r.scrollTop = 0; r.querySelector('[data-ms="sig"]').focus({ preventScroll: true });   // que se vea primero si puede jugar
  }
  async function revisa(texto) {
    const k = deCodigo(texto); if (!k || ocupado) return; if (k === ultimo.k && Date.now() - ultimo.at < 6000) return; ultimo = { k, at: Date.now() }; ocupado = true;
    if (navigator.vibrate) navigator.vibrate(60);
    let x; try { x = await api.gateCheckin(ctx.id, m.id, k); } catch (e) { x = /fetch|network|red|conexi/i.test(String(e && e.message)) || !navigator.onLine ? { error: "red" } : { error: "otro", m: friendly(e) }; }
    if (x.error === "red") { x.quien = await (async () => api.deQuien(ctx.id, m, k))().catch(() => null); const q = cola(m.id); if (!q.includes(k)) q.push(k); guarda(m.id, q); }
    if (x.error === "otro") { toast(x.m, true); ocupado = false; return; }
    pinta(); await muestra(x);
  }
  // Al volver la señal, revisa los que se guardaron.
  async function manda() {
    const q = cola(m.id); if (!q.length || !navigator.onLine) return; const quedan = [], rojos = [];
    for (const k of q) { try { const x = await api.gateCheckin(ctx.id, m.id, k); if (x.error === "invalid" || (!x.error && x.can === "no")) rojos.push(x.name || "Una credencial no válida"); } catch (e) { quedan.push(k); } }
    guarda(m.id, quedan); await lista(); if (rojos.length) toast(`Revisados al volver la señal. No pueden jugar: ${rojos.join(", ")}`, true); else if (q.length > quedan.length) toast("Se revisaron los que se escanearon sin señal");
  }
  window.addEventListener("online", manda);
  c.onclick = (e) => {
    const a = (e.target.closest("[data-ms]") || { dataset: {} }).dataset.ms;
    if (a === "fin") { window.removeEventListener("online", manda); fin(); }
    if (a === "sig") sigue();
    if (a === "sin") sin();
    if (a === "uno") uno(e.target.closest("[data-ms]").dataset.id, false);
    if (a === "vi") sheet.guard(async () => { await uno(e.target.closest("[data-ms]").dataset.id, true); });
    if (a === "quitan") sheet.guard(async () => { await api.gateGuestUndo(ctx.id, e.target.closest("[data-ms]").dataset.id); await lista(); toast("Ya no está anotado"); });
    if (a === "quita") sheet.guard(async () => { await api.gateUndo(ctx.id, m.id, e.target.closest("[data-ms]").dataset.id); await lista(); toast("Ya no está presente"); });
  };
  c.querySelector('[data-ms="mano"]').onsubmit = (e) => { e.preventDefault(); const i = e.target.cod; revisa(i.value); i.value = ""; };
  // La cámara y el lector: el del celular si lo trae; si no, jsQR.
  (async () => {
    try { flujo = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } } }); if (!vivo) return flujo.getTracks().forEach((x) => x.stop()); v.srcObject = flujo; await v.play().catch(() => {}); }
    catch (err) { t.textContent = "No se pudo abrir la cámara aquí. Escribe el código de la credencial abajo."; return; }
    if ("BarcodeDetector" in window) { try { const d = new window.BarcodeDetector({ formats: ["qr_code"] }); lector = async () => { const x = await d.detect(v); return x[0] && x[0].rawValue; }; } catch (e) { lector = null; } }
    if (!lector) { try { const jsQR = (await import(JSQR)).default, k = document.createElement("canvas"), g = k.getContext("2d", { willReadFrequently: true }); lector = async () => { const w = Math.min(640, v.videoWidth), h = Math.round(w * v.videoHeight / v.videoWidth); if (!w) return null; k.width = w; k.height = h; g.drawImage(v, 0, 0, w, h); const q = jsQR(g.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: "dontInvert" }); return q && q.data; }; } catch (e) { t.textContent = "Este celular no puede leer el código aquí. Escribe el código de la credencial abajo."; return; } }
    const vuelta = async () => { if (!vivo) return; if (!ocupado && v.readyState >= 2) { try { const s = await lector(); if (s) await revisa(s); } catch (e) {} } setTimeout(vuelta, 250); };
    vuelta();
  })();
  lista(); manda();
}
