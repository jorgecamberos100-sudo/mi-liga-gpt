// Sección Jugadores: padrón central de la liga, registro (oficina, delegado, enlace), aprobaciones, baja y credenciales.
import { esc } from "../util.js";
import * as camara from "../camara.js";
import * as ine from "../ine.js";
import { marca } from "./identificacion.js";
import { api } from "../cloud.js";
import * as dup from "./duplicados.js";
import { nacio } from "./persona.js";
import { can as hasFeature } from "../plans.js";
import { card, chip, row, btn, empty, dshort, toast, copyText, waLink, appURL, shrinkImage } from "../ui.js";
import * as sheet from "../sheet.js";
import { codigo } from "../verificar.js";
import { printCredentials, credId } from "./credentials.js";
import { prefijo, folio, opcionesCargo } from "../funciones/credencial.js";
import { consentFields, consentFrom } from "../consent.js";
// El historial de cada quien es su propia pantalla.
import * as historial from "./historial.js";
import { printDoc, rosterSheet } from "./printout.js";

const VIA = { office: "Oficina", delegate: "Delegado", link: "Enlace" };
const ST = { pending: ["due", "Pendiente"], active: ["ok", "Activo"], inactive: ["na", "Inactivo"], rejected: ["na", "Rechazado"], removed: ["na", "Baja"] };
const LEVEL = { off: "No se pide", optional: "Opcional", required: "Obligatoria" };
let S = null, tid = null, find = "";

const age = (bd) => { if (!bd) return null; const d = new Date(bd), n = new Date(); let a = n.getFullYear() - d.getFullYear(); if (n < new Date(n.getFullYear(), d.getMonth(), d.getDate())) a--; return a; };
const tname = (id) => (S.teams.find((t) => t.id === id) || {}).name || "";
const tour = (id) => S.tours.find((t) => t.id === id) || {};

export async function render(ctx) {
  if (!ctx.can("registration")) return card("Jugadores", empty("Tu cuenta no tiene permiso para ver el registro de jugadores."));
  if (ctx.parte) return historial.deLaLiga(ctx, ctx.parte);
  const [reg, teams, tours, rules, brand, links, priv, pre] = await Promise.all([api.registry(ctx.id), api.leagueTeams(ctx.id), api.tournaments(ctx.id), api.registrationRules(ctx.id), api.leagueBrand(ctx.id), api.regLinks(ctx.id), api.privacyState(ctx.id), api.cardPrefix(ctx.id).catch(() => null)]);
  const privacy = priv && priv.notice ? { notice: priv.notice, contact: priv.contact, version: priv.version } : null;
  if (!tours.some((t) => t.id === tid)) tid = (tours[0] || {}).id || null;
  S = { ctx, ...reg, teams, tours, rules, brand, links, privacy, prefix: pre }; const pf = prefijo(ctx.l.name, pre), fo = (p) => folio(pf, p.folio);
  const enabled = hasFeature(ctx.ent, "registration"), canSet = ctx.can("settings");
  const byP = new Map(reg.players.map((p) => [p.id, p])), cur = (pid) => reg.regs.find((r) => r.player_id === pid && ["pending", "active"].includes(r.status));
  const photos = new Map(await Promise.all(reg.players.filter((p) => p.photo_path).slice(0, 80).map(async (p) => [p.id, await api.playerPhotoUrl(p.photo_path).catch(() => null)])));
  const pend = reg.regs.filter((r) => r.status === "pending");
  // Fotos que mandaron los jugadores desde su perfil cuando su credencial ya tenía una: la liga ve las dos y decide.
  const nuevas = await Promise.all(reg.players.filter((p) => p.photo_new).slice(0, 30).map(async (p) => [p, await api.playerPhotoUrl(p.photo_new).catch(() => null)])), cara = (u) => `<span class="pl-ph">${u ? `<img src="${esc(u)}" alt="">` : "·"}</span>`;
  const newCard = nuevas.length ? card("Fotos nuevas de jugadores", `<p class="hint">A la izquierda, la de su credencial. A la derecha, la que mandó desde su perfil del equipo.</p>` + nuevas.map(([p, u]) => `<div class="cl-row static pl ph2">${cara(photos.get(p.id))}<i aria-hidden="true">→</i>${cara(u)}<span><b>${esc(p.name)}</b><small>${esc((cur(p.id) && tname(cur(p.id).team_id)) || "")}</small></span>
    <span class="acts">${btn("Usar la nueva", `data-la="phnew" data-id="${esc(p.id)}"`)}${btn("Dejar la actual", `data-la="phold" data-id="${esc(p.id)}"`, "ghost")}</span></div>`).join("")) : "";
  const needs = (p) => [S.rules.photo === "required" && !p.photo_path && "foto", S.rules.doc === "required" && !p.doc_norm && "documento"].filter(Boolean);

  const dupCard = await dup.tarjeta(ctx, S), veces = {}; reg.players.forEach((p) => { veces[p.norm] = (veces[p.norm] || 0) + 1; });   // los que se llaman igual llevan su fecha a la vista
  const pendCard = dupCard + (pend.length ? card("Por revisar", `<p class="hint">Compara la foto con su identificación y aprueba con un toque. Hasta que la apruebes, su credencial no vale ni se puede imprimir.</p>` + pend.map((r) => { const p = byP.get(r.player_id) || {}; const miss = needs(p);
    // Con su foto en grande y la revisión de su identificación a la mano: se aprueba o se rechaza con un toque. Solo la aprobada vale y se imprime.
    const ph = photos.get(p.id);
    return `<div class="cl-row static pl pend"><span class="pl-ph gr">${ph ? `<img src="${esc(ph)}" alt="Foto de ${esc(p.name)}">` : "·"}</span><span><b>${esc(p.name)}</b><small>${esc([fo(p), tname(r.team_id), VIA[r.via], dshort(r.created_at)].filter(Boolean).join(" · "))}${r.consent && r.consent.minor ? " · Menor, autoriza: " + esc(r.consent.guardian_name || "tutor") : ""}${miss.length ? " · Falta: " + esc(miss.join(" y ")) : ""}</small></span>
      <span class="acts">${ph ? "" : chip("Sin foto", "due")}${marca(p)}${dup.aviso(r.player_id)}${btn("Aprobar", `data-la="approve" data-id="${esc(r.id)}"`)}${btn("Rechazar", `data-la="reject" data-id="${esc(r.id)}"`, "ghost")}</span></div>`; }).join("")) : "");

  const act = new Set(reg.regs.filter((r) => r.status === "active").map((r) => r.player_id)).size;
  const top = card("Registro de jugadores", `<p><b>${reg.players.length}</b> en el padrón, cada uno con su folio de por vida · <b>${act}</b> activos en equipos${pend.length ? ` · <b>${pend.length}</b> por revisar` : ""}</p>
    <div class="row-acts">${enabled && teams.length ? btn("Registrar jugador", 'data-la="reg"') : ""}</div>
    ${enabled ? "" : '<p class="hint">Tu plan no incluye el registro de jugadores.</p>'}${enabled && !teams.length ? '<p class="hint">Primero inscribe equipos en un torneo.</p>' : ""}
    ${privacy ? "" : `<p class="msg" role="alert">Antes de registrar jugadores publica el aviso de privacidad de tu liga en Ajustes${canSet ? "" : " (lo hace quien tiene permiso de ajustes)"}.</p>${canSet ? `<div class="row-acts"><a class="btn sm" href="#/liga/${esc(ctx.id)}/ajustes/privacidad">Publicar el aviso</a></div>` : ""}`}
    <p class="hint">Cada jugador tiene un solo registro para siempre: si se va y regresa, conserva el suyo. Si alguien se parece a otro, te preguntamos si es la misma persona. Solo puede estar en un equipo por torneo.</p>`);

  const list = reg.players.map((p) => { const r = cur(p.id), a = age(p.birth_date), ph = photos.get(p.id), st = ST[p.status] || ["na", p.status || "—"];
    return `<div class="cl-row static pl" data-n="${esc(p.norm)}"><span class="pl-ph">${ph ? `<img src="${esc(ph)}" alt="">` : "·"}</span><span><b>${esc(p.name)}</b><small>${esc([fo(p), a != null && a + " años", veces[p.norm] > 1 && "nació el " + nacio(p.birth_date), r && tname(r.team_id) + (r.number != null ? " #" + r.number : ""), r && r.status === "pending" && "Pendiente", p.photo_path && p.photo_src === "player" && "Foto del jugador"].filter(Boolean).join("\u00a0· "))}</small></span>
      <span class="acts">${a != null && a < 18 ? chip("Menor", "due") : ""}${chip(st[1], st[0])}
      ${marca(p)}
      <a class="btn sm" href="#/liga/${esc(ctx.id)}/jugadores/${esc(p.id)}">Historial</a>
      ${btn("Editar", `data-la="edit" data-id="${esc(p.id)}"`, "ghost")}${btn("Plan", `data-la="plan" data-id="${esc(p.id)}"`, "ghost")}
      ${r && r.status === "active" ? btn("Credencial", `data-la="cred1" data-id="${esc(r.id)}"`, "ghost") : ""}${r ? btn("Baja", `data-la="rm" data-id="${esc(r.id)}"`, "ghost") : ""}</span></div>`; }).join("");
  const padron = card("Padrón de la liga", reg.players.length ? `<label class="fld-inline">Buscar<input type="search" data-search placeholder="Nombre del jugador" value="${esc(find)}"></label><div id="pl-list">${list}</div>` : empty("Todavía no hay jugadores."));

  const live = links.filter((l) => l.active && new Date(l.expires_at) > new Date() && l.uses < l.max_uses);
  const linkCard = card("Enlaces de registro", `<p>Mándalo al delegado o a los jugadores de un equipo: capturan sus datos sin cuenta y tú apruebas cada uno.</p>
    ${enabled && teams.length ? `<form data-lf="mklink" class="fld"><label>Equipo<select name="team">${teams.map((t) => `<option value="${esc(t.id)}">${esc(t.name)} · ${esc(tour(t.tournament_id).name || "")}</option>`).join("")}</select></label>
    <div class="two"><label>Usos máximos<input name="max" type="number" min="1" max="200" value="30"></label><label>Vigencia en días<input name="days" type="number" min="1" max="90" value="14"></label></div><button class="btn" type="submit">Crear enlace</button></form>` : ""}
    ${live.map((l) => { const url = appURL() + "#/registro/" + l.code, msg = `Registra a los jugadores de ${tname(l.team_id)} en ${ctx.l.name}: ${url}`;
      return `<div class="cl-row static inv"><span><b class="code">${esc(l.code)}</b><small>${esc(tname(l.team_id))} · ${l.uses}/${l.max_uses} usos · vence ${esc(dshort(l.expires_at))}</small></span><span class="acts">${btn("Copiar", `data-la="copy" data-v="${esc(url)}"`, "ghost")}<a class="btn sm ghost" href="${esc(waLink(msg))}" target="_blank" rel="noopener">WhatsApp</a>${btn("Anular", `data-la="rlink" data-v="${esc(l.code)}"`, "ghost")}</span></div>`; }).join("")}`);

  const inT = teams.filter((t) => t.tournament_id === tid);
  const credCard = card("Credenciales", tours.length ? `<label class="fld-inline">Torneo<select data-la-change="jtour">${tours.map((t) => `<option value="${esc(t.id)}"${t.id === tid ? " selected" : ""}>${esc(t.name)}</option>`).join("")}</select></label>
    <p class="hint">Se imprimen con los colores y el logo de tu liga (en Ajustes). Llevan nombre, número, equipo, torneo, foto y un código; no llevan documento ni fecha de nacimiento. La foto que el jugador sube en su equipo sale también aquí; puedes cambiarla en Editar.</p>
    <div class="row-acts">${inT.map((t) => btn("Hoja: " + t.name, `data-la="credTeam" data-id="${esc(t.id)}"`, "ghost")).join("")}${inT.length ? btn("Todo el torneo", 'data-la="credAll"') + btn("Planillas para el partido (PDF)", 'data-la="rosters"', "ghost") : ""}</div>` : empty("Aún no hay torneos."));

  const rulesCard = card("Reglas de registro", canSet ? `<form data-lf="rules" class="fld"><div class="two"><label>Foto<select name="photo">${Object.entries(LEVEL).map(([k, v]) => `<option value="${k}"${k === rules.photo ? " selected" : ""}>${v}</option>`).join("")}</select></label>
    <label>Documento de identidad<select name="doc">${Object.entries(LEVEL).map(([k, v]) => `<option value="${k}"${k === rules.doc ? " selected" : ""}>${v}</option>`).join("")}</select></label></div>
    <p class="hint">Todo lo que mandan los delegados y los enlaces espera tu aprobación antes de entrar a un equipo.</p><button class="btn" type="submit">Guardar reglas</button></form>
    <p class="hint">Si pides foto o documento, no se puede activar a un jugador que no lo tenga.</p>`
    : `<p>Foto: ${LEVEL[rules.photo]} · Documento: ${LEVEL[rules.doc]}</p>`);
  const sueltos = await historial.sinDueno(ctx, reg.players);
  return top + pendCard + newCard + padron + sueltos + linkCard + credCard + rulesCard;
}

const done = (ctx) => (ctx.reload(), undefined);
const NO_NUM = "El número no se guarda: solo una huella para reconocerlo y sus últimos tres caracteres.";
const photoInput = (rule) => (rule === "off" ? "" : `<label>Foto${rule === "required" ? " (obligatoria)" : " (opcional)"}<input type="file" name="photo" accept="image/*" capture="environment"${rule === "required" ? " required" : ""}></label>`);

export const actions = {
  async copy(ctx, el) { toast((await copyText(el.dataset.v)) ? "Enlace copiado" : "No se pudo copiar; selecciónalo y cópialo a mano.", false); },
  async plan(ctx, el) { location.hash = `#/mi-entrenamiento/${ctx.id}/${el.dataset.id}`; },
  async rlink(ctx, el) { await api.revokeRegLink(ctx.id, el.dataset.v); toast("Enlace revocado"); done(ctx); },
  async reg() {
    const r = S.rules;
    sheet.open("Registrar jugador", "Registro en oficina: queda activo de inmediato", `<form data-jform="reg" class="fld">
      <label>Equipo<select name="team" required>${S.teams.map((t) => `<option value="${esc(t.id)}"${t.tournament_id === tid ? " selected" : ""}>${esc(t.name)} · ${esc(tour(t.tournament_id).name || "")}</option>`).join("")}</select></label>
      <label>Nombre completo<input name="name" required minlength="2" maxlength="80"></label>
      <div class="two"><label>Fecha de nacimiento<input name="birth" type="date" required max="${new Date().toISOString().slice(0, 10)}"></label><label>Número<input name="number" type="number" min="0" max="99"></label></div>
      <label>Cargo en el equipo<select name="role">${opcionesCargo()}</select></label>
      ${r.doc === "off" ? "" : `<label>Documento de identidad${r.doc === "required" ? " (obligatorio)" : " (opcional)"}<input name="doc" maxlength="30"${r.doc === "required" ? " required" : ""}></label>`}
      ${photoInput(r.photo)}<p class="hint">Si ya hay alguien parecido en la liga, te lo mostramos para que digas si es la misma persona.</p>
      ${consentFields(S.privacy, "attest")}<button class="btn" type="submit"${S.privacy ? "" : " disabled"}>Registrar</button></form>`);
    camara.pon(document.querySelector("#sheet form"), { color: S.brand && S.brand.color }); ine.pon(document.querySelector("#sheet form"), { revisa: true });
  },
  async edit(ctx, el) {
    const p = S.players.find((x) => x.id === el.dataset.id), r = S.rules;
    const suyos = S.regs.filter((x) => x.player_id === p.id && ["active", "pending"].includes(x.status)).sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || "")));
    const vig = suyos.find((x) => x.tournament_id === tid) || suyos.find((x) => tour(x.tournament_id).status !== "finished") || suyos[0];   // su registro vigente (el del torneo elegido, si no el más nuevo): ahí se cambia el cargo
    sheet.open("Editar jugador", p.name, `<form data-jform="edit" class="fld"><input type="hidden" name="id" value="${esc(p.id)}">${vig ? `<input type="hidden" name="reg" value="${esc(vig.id)}">` : ""}
      <label>Nombre completo<input name="name" required minlength="2" maxlength="80" value="${esc(p.name)}"></label>
      <label>Fecha de nacimiento<input name="birth" type="date" value="${esc(p.birth_date || "")}"></label>
      ${vig ? `<label>Cargo en ${esc(tname(vig.team_id))}<select name="role">${opcionesCargo(vig.role)}</select></label>` : ""}
      ${r.doc === "off" ? "" : `<label>Documento de identidad<input name="doc" maxlength="30" autocomplete="off"${p.doc_norm ? ` placeholder="${esc(p.doc_id || "Guardado")}"` : ""}></label>
      ${p.doc_norm ? `<label class="opt"><input type="checkbox" name="sindoc"><span>Quitar el documento guardado</span></label><p class="hint">Ya tiene uno guardado. Escríbelo solo si cambió. ${NO_NUM}</p>` : `<p class="hint">${NO_NUM}</p>`}`}
      ${r.photo === "off" ? "" : `<label>${p.photo_path ? "Cambiar foto" : "Agregar foto"}<input type="file" name="photo" accept="image/*" capture="environment"></label>`}
      <button class="btn" type="submit">Guardar</button></form>
      <details class="danger"><summary>Borrar sus datos personales</summary><p class="hint">Si el jugador (o su tutor) lo pide: se borran nombre, fecha de nacimiento, documento y foto, y se le da de baja. Queda un registro anónimo para no romper el historial. Los nombres escritos en actas y goles no se tocan. No se puede deshacer.</p>
      <button class="btn ghost" type="button" data-jj="forget" data-id="${esc(p.id)}">Borrar datos de ${esc(p.name)}</button></details>`);
    camara.pon(document.querySelector("#sheet form"), { color: S.brand && S.brand.color });
  },
  async approve(ctx, el) {
    if (dup.frena((S.regs.find((x) => x.id === el.dataset.id) || {}).player_id)) return;
    const reg = S.regs.find((x) => x.id === el.dataset.id), p = S.players.find((x) => x.id === reg.player_id), [ph, po] = await Promise.all([p.photo_path, p.photo_orig].map((x) => x && api.playerPhotoUrl(x).catch(() => null)));
    sheet.open("Aprobar registro", `${p.name} · ${tname(reg.team_id)}`, `<form data-jform="approve" class="fld"><input type="hidden" name="id" value="${esc(reg.id)}"><input type="hidden" name="player" value="${esc(p.id)}">
      <div class="two"><label>Número de camiseta (opcional)<input name="number" type="number" min="0" max="99"></label><label>Cargo en el equipo<select name="role">${opcionesCargo(reg.role)}</select></label></div>
      ${ph ? `<div class="cl-row static pl"><span class="pl-ph gr"><img src="${esc(ph)}" alt=""></span><span><b>Foto de su credencial</b><small>${p.photo_src === "player" ? "La subió el jugador" : "La puso la liga"}${po ? " · con el fondo quitado" : ""}</small></span></div>` : ""}
      ${ph && po ? `<div class="cl-row static pl"><span class="pl-ph gr"><img src="${esc(po)}" alt=""></span><span><b>La original, tal como se tomó</b><small>Si el fondo no quedó bien quitado, usa esta.</small></span><button type="button" class="btn ghost sm" data-jj="orig" data-id="${esc(p.id)}">Usar la original</button></div>` : ""}
      ${S.rules.photo === "off" ? "" : `<label>${p.photo_path ? "Cambiar foto (opcional)" : "Foto" + (S.rules.photo === "required" ? " (obligatoria)" : " (opcional)")}<input type="file" name="photo" accept="image/*" capture="environment"${S.rules.photo === "required" && !p.photo_path ? " required" : ""}></label>`}
      ${S.rules.doc === "required" && !p.doc_norm ? `<label>Documento (obligatorio)<input name="doc" required maxlength="30"></label>` : ""}
      <button class="btn" type="submit">Aprobar y activar</button></form>`);
    camara.pon(document.querySelector("#sheet form"), { color: S.brand && S.brand.color });
  },
  async phnew(ctx, el) { await api.decidePlayerPhoto(ctx.id, el.dataset.id, true); toast("Foto cambiada en su credencial"); done(ctx); },
  async phold(ctx, el) { await api.decidePlayerPhoto(ctx.id, el.dataset.id, false, (S.players.find((x) => x.id === el.dataset.id) || {}).photo_new); toast("Se queda la foto actual"); done(ctx); },
  async reject(ctx, el) { const why = prompt("Motivo (opcional, queda en el historial):"); if (why === null) return; await api.decideRegistration(ctx.id, el.dataset.id, false, null, why); toast("Registro rechazado"); done(ctx); },
  async rm(ctx, el) { const why = prompt("Motivo de la baja (queda en el historial):"); if (why === null) return; await api.removeRegistration(ctx.id, el.dataset.id, why); toast("Baja registrada"); done(ctx); },
  async cred1(ctx, el) { await printSel([S.regs.find((x) => x.id === el.dataset.id)]); },
  async credTeam(ctx, el) { await printSel(S.regs.filter((r) => r.status === "active" && r.team_id === el.dataset.id)); },
  async credAll() { await printSel(S.regs.filter((r) => r.status === "active" && r.tournament_id === tid)); },
  async rosters(ctx) {
    const t = tour(tid), ts = S.teams.filter((x) => x.tournament_id === tid);
    await printDoc({ league: ctx.l.name, title: "Planillas de equipos", sub: t.name || "", logo: S.brand && S.brand.logo, body: ts.map((x) => `<section class="rep-page">${rosterSheet(x, S.players, S.regs)}</section>`).join("") });
  },
};

async function printSel(regs) {
  regs = regs.filter(Boolean); if (!regs.length) return toast("No hay jugadores activos para imprimir.", true);
  const cards = await Promise.all(regs.map(async (r) => { const p = S.players.find((x) => x.id === r.player_id), t = tour(r.tournament_id);
    return { id: r.id, name: p.name, number: r.number, role: r.role, team: tname(r.team_id), tournament: t.name, season: t.season, codigo: codigo(r.token), folio: p.folio, card_v: r.card_v || 1, prefix: S.prefix, photo: await api.playerPhotoUrl(p.photo_path).catch(() => null) }; }));
  await printCredentials(cards, S.brand, S.ctx.l.name);
}

export const forms = {
  async rules(ctx, f, fd) { await api.setRegistrationRules(ctx.id, { photo: fd.get("photo"), doc: fd.get("doc"), delegate_approval: true }); toast("Reglas guardadas"); done(ctx); },
  async mklink(ctx, f, fd) { const c = await api.createRegLink(ctx.id, fd.get("team"), +fd.get("max") || 30, +fd.get("days") || 14); toast("Enlace creado: " + c); done(ctx); },
};

// 1000 px por lado: nítida en la credencial impresa (la foto mide 4 cm de ancho) y por debajo del límite de 1 MB.
// Si la foto salió de la cámara con el fondo quitado, se sube también la original, en la misma carpeta, y se guarda junto a ella.
let original = null;
async function upload(ctx, file, f) { const o = camara.originalDe(f), path = await api.uploadPlayerPhoto(ctx.id, await shrinkImage(file, 1000, 0.86), o && await shrinkImage(o, 1000, 0.86).catch(() => null)); original = o ? path : null; return path; }
const guardaOriginal = async (ctx) => { if (original) await api.keepPhotoOrig(ctx.id, original).catch(() => {}); original = null; };
sheet.wireNs("j", (k, el) => {
  if (k === "orig") return sheet.guard(async () => { const p = S.players.find((x) => x.id === el.dataset.id); await api.updateLeaguePlayer(S.ctx.id, p.id, { photo_path: p.photo_orig }); toast("Ahora su credencial lleva la original"); sheet.close(); S.ctx.reload(); });
  if (k !== "forget") return;
  sheet.guard(async () => {
    if (!confirm("¿Borrar los datos personales de este jugador? No se puede deshacer.")) return;
    await api.forgetPlayer(S.ctx.id, el.dataset.id); sheet.close(); toast("Datos borrados"); S.ctx.reload();
  });
}, (k, f, fd) => {
  const ctx = S.ctx;
  sheet.guard(async () => {
    const file = fd.get("photo"), has = file && file.size > 0;
    if (k === "reg") {
      const p = { name: fd.get("name").trim(), birth_date: fd.get("birth") || null, doc_id: (fd.get("doc") || "").trim() || null, number: fd.get("number") === "" ? null : +fd.get("number"), role: fd.get("role") || "player", consent: consentFrom(fd) }; if (fd.get("ine_vista")) p.id_kind = "ine";   // «INE revisada», con fecha y quién; la INE misma no se guarda
      const same = await dup.quienEs(ctx, p); if (same === null) return; if (same) p.same = same;
      if (has) p.photo_path = await upload(ctx, file, f);
      await api.officeRegister(ctx.id, fd.get("team"), p); await guardaOriginal(ctx);
    } else if (k === "edit") {
      const p = { name: fd.get("name").trim(), birth_date: fd.get("birth") || null }; if (fd.get("sindoc")) p.doc_id = ""; else if ((fd.get("doc") || "").trim()) p.doc_id = fd.get("doc").trim(); if (has) p.photo_path = await upload(ctx, file, f);
      await api.updateLeaguePlayer(ctx.id, fd.get("id"), p); await guardaOriginal(ctx);
      if (fd.get("reg") && fd.get("role") && fd.get("role") !== ((S.regs.find((x) => x.id === fd.get("reg")) || {}).role || "player")) await api.setRegRole(ctx.id, fd.get("reg"), fd.get("role"));
    } else if (k === "approve") {
      const upd = {}; if (has) upd.photo_path = await upload(ctx, file, f); if (fd.get("doc")) upd.doc_id = fd.get("doc").trim();
      if (Object.keys(upd).length) { await api.updateLeaguePlayer(ctx.id, fd.get("player"), upd); await guardaOriginal(ctx); }
      await api.decideRegistration(ctx.id, fd.get("id"), true, fd.get("number") === "" ? null : +fd.get("number"));
      if (fd.get("role") && fd.get("role") !== ((S.regs.find((x) => x.id === fd.get("id")) || {}).role || "player")) await api.setRegRole(ctx.id, fd.get("id"), fd.get("role"));
    }
    sheet.close(); toast("Guardado"); ctx.reload();
  });
});
// Controles que viven en la vista (no en una hoja): búsqueda y torneo.
document.addEventListener("input", (e) => { const t = e.target.closest("[data-search]"); if (!t) return; find = t.value; const q = find.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]+/g, "").trim();
  document.querySelectorAll("#pl-list .pl").forEach((r) => { r.hidden = q && !r.dataset.n.includes(q); }); });
document.addEventListener("change", (e) => { const t = e.target.closest("[data-la-change=jtour]"); if (t && S) { tid = t.value; S.ctx.reload(); } });
export { credId };
