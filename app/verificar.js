// Revisión en la cancha: lo que abre el código de la credencial.   #/v/<código>
// Enseña en grande la foto que tiene la liga (no la impresa), el nombre, el número, el equipo y si puede jugar. Nunca fecha de nacimiento, documento ni contacto.
// Solo la ven con su cuenta el encargado y a quien él le dio el permiso «Cancha». Quien se encuentre la credencial no ve nada del jugador: puede ser un menor.
import { esc } from "./util.js";
import { api, mode, friendly } from "./cloud.js";
import { MUESTRA } from "./config.js";
import { googleBtn } from "./cloudui.js";
import { card, btn, chip, appURL, toast } from "./ui.js";
import * as sheet from "./sheet.js";
import { cara } from "./league/persona.js";
import { suspendido, MAS } from "./league/historial.js";
import { dibujo } from "./qr.js";

export const enlace = (token) => `${appURL()}#/v/${token}`;
// Lo que se imprime en la credencial (ver docs/CREDENCIAL-CODIGO.md).
export const codigo = (token) => (token ? dibujo(enlace(token)) : "");

const POR = {
  baja: "Ya no está en este equipo: se le dio de baja.", pendiente: "La liga todavía no aprueba su registro.", retirado: "Su equipo ya no está en el torneo.", terminado: "Este torneo ya terminó.",
  sin_foto: "La liga no tiene su foto. Pídele una identificación.", por_unir: "Hay una suspensión con su mismo nombre y nadie ha dicho si es suya. Pregunta en la liga.",
};
const LETRERO = { yes: "Puede jugar", no: "No puede jugar", check: "Revísalo antes" };

export async function render(token, user) {
  if (!user) return card("Credencial de la liga", `<p>Solo la liga y sus árbitros pueden ver de quién es. Si te la encontraste, entrégala en la liga.</p>${googleBtn()}<button type="button" class="link" data-cl="auth-in">Entrar con correo</button>${mode === "demo" && MUESTRA ? `<div class="row-acts">${btn("Ver la muestra como encargado", "data-vz", "ghost")}</div>` : ""}`);
  const r = await api.checkCard(token || "").catch((e) => ({ error: "red", m: friendly(e) }));
  if (r.error) return fallo(r);
  const url = await api.playerPhotoUrl(r.photo_path).catch(() => null), why = r.why.map((w) => (w === "suspendido" ? suspendido(r.susp) + "." : POR[w])).filter(Boolean);
  return `<section class="vz ${r.can}"><h2 class="vz-l"><i aria-hidden="true"></i>${LETRERO[r.can]}</h2>${why.length ? `<ul class="vz-w">${why.map((w) => `<li>${esc(w)}</li>`).join("")}</ul>` : ""}
    <div class="vz-f">${cara(url, r.name)}<div class="vz-d"><b class="vz-n">${esc(r.name)}</b><span class="vz-e">${r.number != null ? `<em>#${esc(r.number)}</em>` : ""}${esc(r.team)}</span><small>${esc([r.tournament, r.season].filter(Boolean).join(" · "))}</small>${r.checked ? chip("La liga ya revisó su identificación", "ok") : chip("Identificación sin revisar", "na")}</div></div>
    <p class="vz-c">Compara esta foto con la cara de la persona, no con la de la tarjeta. Si no es la misma, no la dejes jugar y avisa a la liga.</p></section>`;
}
function fallo(r) {
  if (r.error === "invalid") return `<section class="vz no"><h2 class="vz-l"><i aria-hidden="true"></i>Credencial no válida</h2><ul class="vz-w"><li>Este código no es de la liga, o la credencial se repuso y esta ya no sirve.</li></ul><p class="vz-c">Pide la credencial nueva o una identificación, y avisa a la liga.</p></section>`;
  if (r.error === "rate") return card("Espera un momento", `<p>Se revisaron muchas credenciales seguidas. Vuelve a intentar en unos minutos.</p>`);
  if (r.error === "perm") return card("Tu cuenta no puede verla", `<p>Solo el encargado de la liga y a quien él le dio el permiso «Cancha» pueden ver de quién es una credencial. Pídeselo en Ajustes, Administradores.</p>`);
  return card("No se pudo revisar", `<p>${esc(r.m || "Revisa tu conexión e intenta otra vez.")}</p><div class="row-acts">${btn("Intentar otra vez", 'onclick="location.reload()"')}</div>`);
}
document.addEventListener("click", async (e) => { if (e.target.closest("[data-vz]")) { await (await import("./reforma/semilla.js")).entrarSinMoverse("liga"); window.__reload(); } });

// En el historial: ver el código, probarlo o reponer la credencial si se perdió.
let C = null;
MAS.push((h, ctx) => { C = { ctx, pid: h.player.id, name: h.player.name }; return { acto: h.rows.some((r) => r.status === "active" && r.open) ? btn("Código de su credencial", 'data-cz="ver"') : "" }; });
document.addEventListener("click", (e) => {
  const t = e.target.closest("[data-cz]"); if (!t || !C) return; const { ctx } = C;
  sheet.guard(async () => {
    if (t.dataset.cz === "ver") {
      const [r, T] = await Promise.all([api.registry(ctx.id), api.leagueTeams(ctx.id)]), x = r.regs.find((y) => y.player_id === C.pid && y.status === "active"); if (!x) return;
      sheet.open("Código de su credencial", `${C.name} · ${(T.find((y) => y.id === x.team_id) || {}).name || ""}`, `<div class="qr-c">${codigo(x.token)}</div><p>En la cancha se escanea con la cámara de cualquier celular. Abre su foto y dice si puede jugar.</p>
        <div class="dec"><a class="btn" href="#/v/${esc(x.token)}">Ver lo que sale al escanearlo</a><button type="button" class="btn ghost" data-cz="repone" data-id="${esc(x.id)}">La perdió: reponer credencial</button></div><p class="hint">Al reponerla se hace un código nuevo y la tarjeta anterior deja de servir. Después imprime la nueva.</p>`);
    } else if (confirm("¿Reponer su credencial? La tarjeta que tiene ahora deja de servir en la cancha.")) { await api.renewCard(ctx.id, t.dataset.id); sheet.close(); toast("Código nuevo listo. Ya puedes imprimir su credencial."); }
  });
});
