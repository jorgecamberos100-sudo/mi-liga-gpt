// Actas desde foto. Flujo: subir la foto (se guarda el original) → leer o capturar → revisar → CONFIRMAR.
// Un borrador no cambia nada oficial. Solo «Confirmar y registrar» registra el resultado, con las mismas reglas que la captura manual.
import { esc } from "../util.js";
import { api } from "../cloud.js";
import { btn, chip, dtime, toast } from "../ui.js";
import { shrinkImage } from "../ui.js";
import * as sheet from "../sheet.js";
import * as jugo from "./jugaron.js";
import * as rapida from "./rapida.js"; // captura rápida mirando la foto: un toque por gol (lo que se toca ya lo vio quien lo toca)
import { parseActa } from "../ocr/parse.js";
import { ENGINES, available, faltaAviso, read, SinLectura } from "../ocr/engines.js";

// Lo que salió de una lectura automática o de interpretar un texto se revisa punto por punto: cada dato lleva su casilla y sin todas no se confirma.
const visto = (t) => (M.auto ? `<label class="opt rev"><input type="checkbox" name="visto"><span>${t}</span></label>` : "");
let M = null;   // { ctx, match, home:{id,name}, away:{id,name}, acta, photo }
const STATE = { pending: chip("Pendiente", "due"), confirmed: chip("Confirmada", "ok"), discarded: chip("Descartada", "na") };

const evRow = (e = {}) => `<div class="ev"><select name="ev_team" aria-label="Equipo">${[M.home, M.away].map((t) => `<option value="${esc(t.id)}"${e.team === t.id ? " selected" : ""}>${esc(t.name)}</option>`).join("")}</select>
  ${jugo.campo(e.team || M.home.id, e)}
  <select name="ev_kind" aria-label="Tipo">${[["goal", "Gol"], ["own_goal", "Autogol"], ["yellow", "Amarilla"], ["red", "Roja"]].map(([v, l]) => `<option value="${v}"${v === (e.kind || "goal") ? " selected" : ""}>${l}</option>`).join("")}</select>${visto("Revisado")}</div>`;

export async function openActas(ctx, match, home, away) {
  M = { ctx, match, home, away, acta: null, photo: null };
  const list = await api.actaList(ctx.id, match.id);
  sheet.open("Acta del partido", `${home.name} vs ${away.name}`, `<p>Sube la foto del acta. Se guarda tal cual como evidencia; el resultado solo cambia cuando tú lo confirmas.</p>
    <form data-kform="upload" class="fld"><label>Foto del acta<input type="file" name="photo" accept="image/*" capture="environment" required></label><button class="btn" type="submit">Subir foto</button></form>
    ${list.length ? `<h3>Actas de este partido</h3>${list.map((a) => `<div class="cl-row static"><span><b>${esc(dtime(a.created_at))}</b><small>${a.discard_reason ? esc(a.discard_reason) : a.engine ? esc(ENGINES[a.engine].label) : "Sin borrador"}</small></span><span class="acts">${STATE[a.status]}${a.status === "pending" ? btn("Revisar", `data-kj="review" data-id="${esc(a.id)}"`) : btn("Ver foto", `data-kj="view" data-id="${esc(a.id)}"`, "ghost")}</span></div>`).join("")}` : ""}`);
  M.list = list;
}

async function review(a) {
  M.acta = a; M.photo = await api.actaUrl(a.path); await jugo.cargar(M.ctx.id, M.match.id);
  const acepta = !!(await api.privacyState(M.ctx.id).catch(() => ({}))).reader, d = a.draft || {}, engines = available(acepta); M.auto = !!a.draft && (a.engine !== "manual" || !!(a.ocr_text || "").trim());
  sheet.open("Revisar acta", `${M.home.name} vs ${M.away.name}`, `${M.photo ? `<a href="${esc(M.photo)}" target="_blank" rel="noopener"><img class="acta-img" src="${esc(M.photo)}" alt="Foto del acta"></a>` : `<p class="hint">No se pudo cargar la foto.</p>`}
    <div class="row-acts">${engines.filter((x) => x !== "manual").map((x) => btn(ENGINES[x].label, `data-kj="read" data-v="${x}"`, "ghost")).join("")}</div>
    <p class="hint" id="eng-note">Puedes capturar mirando la foto${engines.length > 1 ? " o intentar la lectura automática (siempre revísala)" : ""}.${faltaAviso(acepta) ? " Para usar el lector con servicio, la liga lo acepta primero en Ajustes, en Privacidad." : ""}</p>
    <div class="fld"><label>Texto del acta (opcional: pégalo o escríbelo, o aparece al leer la foto)<textarea name="text" form="actaform" rows="4" maxlength="8000" placeholder="Marcador: 2 - 1&#10;Gol: Pepe (${esc(M.home.name)})&#10;Amarilla: Tito (${esc(M.away.name)})">${esc(a.ocr_text || "")}</textarea></label></div>
    <div class="row-acts">${btn("Llenar con este texto", 'data-kj="parse"', "ghost")}</div>
    <p class="msg warn" id="warns" hidden></p>
    <form id="actaform" data-kform="draft" class="fld"><div class="two"><label>${esc(M.home.name)}<input name="hg" type="number" min="0" max="99" required value="${esc(d.hg ?? "")}"></label><label>${esc(M.away.name)}<input name="ag" type="number" min="0" max="99" required value="${esc(d.ag ?? "")}"></label></div>
      ${M.match.stage === "knockout" ? `<div class="two"><label>Penales ${esc(M.home.name)}<input name="hp" type="number" min="0" max="99" value="${esc(d.hp ?? "")}"></label><label>Penales ${esc(M.away.name)}<input name="ap" type="number" min="0" max="99" value="${esc(d.ap ?? "")}"></label></div><p class="hint">Eliminatoria: si empatan, escribe los penales.</p>` : ""}
      <div id="vmar">${visto("El marcador es el de la foto")}</div>
      ${rapida.bloque(M.match, (id) => (id === M.home.id ? M.home.name : M.away.name), (m, e) => { const a = M.auto; M.auto = false; const h = evRow({ team: e.team_id, player_id: e.player_id, player: e.player, kind: e.kind }); M.auto = a; return h; })}
      <h3>Goles y tarjetas</h3><div id="evs">${(d.events || []).map(evRow).join("")}</div><button type="button" class="btn sm ghost" data-kj="evadd">+ Agregar gol o tarjeta</button>
      ${jugo.lista([M.home, M.away], d.played)}
      <label>Nota<input name="notes" maxlength="500" value="${esc(d.note || "")}"></label>
      <p class="hint">Lo que ves aquí es un borrador. Al confirmar se registra como resultado oficial y queda en la bitácora con la foto de respaldo.</p>
      <button class="btn" type="submit">Guardar borrador</button><button class="btn" type="button" data-kj="confirm">Confirmar y registrar resultado</button><button class="btn ghost" type="button" data-kj="discard">Descartar acta</button></form>`);
  M.engine = a.engine || "manual"; jugo.contar(document.getElementById("sheet"));
}

function draftFrom(f) {
  const fd = new FormData(f), rows = [...f.querySelectorAll(".ev")].map((r) => ({ team: r.querySelector("[name=ev_team]").value, ...jugo.leer(r), kind: r.querySelector("[name=ev_kind]").value })).filter((x) => x.player);
  const n = (k) => (fd.get(k) === null || fd.get(k) === "" ? null : +fd.get(k));
  return { draft: { hg: n("hg"), ag: n("ag"), hp: n("hp"), ap: n("ap"), events: rows, note: (fd.get("notes") || "").trim(), ...(f.querySelector(".jgs") ? { played: jugo.jugaron(f) } : {}) }, text: (document.querySelector("#sheet [name=text]") || {}).value || "" };
}

const form = () => document.getElementById("actaform");
// Falta palomear: avisa qué, y lleva ahí.
function falta() {
  const c = [...form().querySelectorAll("[name=visto]")].filter((x) => !x.checked); if (!c.length) return false;
  const n = c.filter((x) => x.closest(".ev")).length, m = c.length - n;
  toast(`Antes de registrar, compara con la foto y marca ${[m ? "el marcador" : "", n ? (n === 1 ? "el renglón que falta" : `los ${n} renglones que faltan`) : ""].filter(Boolean).join(" y ")}.`, true);
  c[0].closest(".rev").scrollIntoView({ block: "center", behavior: "smooth" }); return true;
}
async function saveDraft() {
  const { draft, text } = draftFrom(form());
  if (draft.hg === null || draft.ag === null) throw new Error("Falta el marcador en el borrador");
  await api.saveActaDraft(M.ctx.id, M.acta.id, draft, M.engine, text); return draft;
}

sheet.wireNs("k", (k, el) => {
  sheet.guard(async () => {
    if (k === "review") return review(M.list.find((a) => a.id === el.dataset.id));
    if (k === "view") { const u = await api.actaUrl(M.list.find((a) => a.id === el.dataset.id).path); if (u) window.open(u, "_blank", "noopener"); return; }
    if (k === "evadd") { document.querySelector("#sheet #evs").insertAdjacentHTML("beforeend", (() => { const a = M.auto; M.auto = false; const h = evRow(); M.auto = a; return h; })()); return; }   // lo que se escribe a mano ya lo vio quien lo escribe
    if (k === "parse") {
      const t = document.querySelector("#sheet [name=text]").value, conPlantel = (x) => ({ ...x, players: jugo.delEquipo(x.id).map((j) => j.name) }), r = parseActa(t, conPlantel(M.home), conPlantel(M.away), { foto: M.engine === "browser" || M.engine === "server" }), f = form(); // con el plantel, un gol sin equipo escrito va al equipo del jugador
      M.auto = r.hg !== null || r.events.length > 0;
      if (r.hg !== null) { f.hg.value = r.hg; f.ag.value = r.ag; }
      document.getElementById("vmar").innerHTML = visto("El marcador es el de la foto");
      f.querySelector("#evs").innerHTML = r.events.map(evRow).join(""); M.engine = M.engine === "manual" && !t.trim() ? "manual" : M.engine;
      const w = document.getElementById("warns"); w.hidden = !r.warnings.length; w.textContent = r.warnings.join(" ");
      toast(r.hg === null ? "No se encontró el marcador" : "Listo: compáralo con la foto antes de confirmar", r.hg === null); return;
    }
    if (k === "read") {
      const eng = el.dataset.v, note = document.getElementById("eng-note"); note.textContent = ENGINES[eng].note + " Leyendo…";
      let text; try { text = await read(eng, eng === "browser" ? await (await fetch(M.photo)).blob() : null, await api.accessToken(), M.acta.id); }
      catch (e) { if (!(e instanceof SinLectura)) { note.textContent = "No se pudo leer. Puedes capturarla a mano; la foto ya quedó guardada."; throw e; } note.textContent = e.message; toast("No se pudo leer la foto", true); return; }
      document.querySelector("#sheet [name=text]").value = text; M.engine = eng; note.textContent = ENGINES[eng].note;
      document.querySelector("#sheet [data-kj=parse]").click(); return;
    }
    if (k === "confirm") {
      if (falta() || !jugo.completos(form())) return;
      if (!confirm(`¿Confirmar el acta? ${M.home.name} ${form().hg.value} - ${form().ag.value} ${M.away.name} pasa a ser el resultado oficial.`)) return;
      await saveDraft(); await api.confirmActa(M.ctx.id, M.acta.id); sheet.close(); toast("Resultado registrado desde el acta"); M.ctx.reload(); return;
    }
    if (k === "discard") {
      const why = prompt("¿Por qué se descarta? (opcional)") ; if (why === null) return;
      await api.discardActa(M.ctx.id, M.acta.id, why); sheet.close(); toast("Acta descartada; la foto se conserva"); M.ctx.reload(); return;
    }
  });
}, (k, f, fd) => {
  sheet.guard(async () => {
    if (k === "upload") {
      const file = fd.get("photo"); if (!file || !file.size) throw new Error("Datos no válidos");
      const blob = await shrinkImage(file, 1600, 0.85, "image/jpeg"), id = await api.uploadActa(M.ctx.id, M.match.id, blob);
      const a = (await api.actaList(M.ctx.id, M.match.id)).find((x) => x.id === id); await review(a); toast("Foto guardada"); return;
    }
    if (k === "draft") { if (!jugo.completos(form())) return; await saveDraft(); toast("Borrador guardado; el resultado todavía no es oficial"); }
  });
});
