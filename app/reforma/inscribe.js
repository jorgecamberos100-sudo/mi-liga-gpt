// Solicitud de inscripción en la página: pocos datos, sin contraseña. Lo que se manda le llega a la liga en su panel.
import { esc } from "../util.js";
import { api, mode } from "../cloud.js";
import { noticeHTML } from "../consent.js";
import { errores } from "../funciones/inscripcion.js";

let abrio = 0;
const fecha = (d) => new Date(d + "T12:00:00").toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" });
export function forma(L, Ts) {
  const s = L.pag.signup; abrio = Date.now();
  return `<section class="tj sol" id="solicitud"><header class="tj-h"><h2>Solicitud de inscripción</h2></header>
    ${s.note || s.until ? `<div class="sol-n">${s.note ? s.note.split(/\n+/).map((x) => `<p>${esc(x)}</p>`).join("") : ""}${s.until ? `<p><b>Se reciben hasta el ${esc(fecha(s.until))}.</b></p>` : ""}</div>` : ""}
    <form data-solicita novalidate><label>Nombre del equipo<input name="team" maxlength="60" autocomplete="organization" required></label>
      <label>Categoría<select name="wants"><option value="">Que la liga me diga</option>${[...new Set(Ts.map((t) => t.nombre))].map((n) => `<option>${esc(n)}</option>`).join("")}</select></label>
      <label>Tu nombre<input name="name" maxlength="80" autocomplete="name" required></label>
      <label>Tu teléfono<input name="phone" type="tel" inputmode="tel" maxlength="20" autocomplete="tel" placeholder="10 dígitos, con lada" required></label>
      <label class="sol-m">Mensaje para la liga (opcional)<textarea name="note" rows="3" maxlength="300"></textarea></label>
      <label class="sol-x" aria-hidden="true">No llenes esto<input name="sitio" tabindex="-1" autocomplete="off"></label>
      <div class="sol-p">${noticeHTML(s.privacy)}<label class="opt"><input type="checkbox" name="accept" required><span>Leí y acepto el aviso de privacidad</span></label></div>
      <p class="sol-e" role="alert" hidden></p><button class="btn" type="submit">Enviar solicitud</button>
      <p class="sol-f">Enviarla no aparta lugar ni tiene costo. La liga la revisa y te llama.${mode === "demo" ? " En esta versión de presentación, la solicitud llega solo al panel de este aparato." : ""}</p></form></section>`;
}
export async function envia(f, L) {
  const fd = new FormData(f), g = (n) => String(fd.get(n) || "").trim(), b = f.querySelector("button[type=submit]"), e = f.querySelector(".sol-e");
  const x = { team: g("team"), wants: g("wants"), name: g("name"), phone: g("phone"), note: g("note"), accept: !!fd.get("accept"), version: L.pag.signup.privacy.version, sitio: g("sitio"), secs: Math.round((Date.now() - abrio) / 1000) }, di = (m) => { e.textContent = m; e.hidden = false; e.scrollIntoView({ block: "center" }); };
  e.hidden = true; const m = errores(x); if (m) { const c = /equipo/.test(m) ? "team" : /nombre/.test(m) ? "name" : /tel/.test(m) ? "phone" : /aviso/.test(m) ? "accept" : "note"; di(m); f.elements[c].focus({ preventScroll: true }); return; }
  b.disabled = true; let r; try { r = await api.requestTeam(L.id, x); } catch (err) { r = { message: "No se pudo enviar. Revisa tu conexión y vuelve a intentar." }; } b.disabled = false; if (!r.ok) return di(r.message || "No se pudo enviar. Vuelve a intentar.");
  const s = f.closest(".sol"); s.innerHTML = `<div class="sol-ok" tabindex="-1"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M8 25l11 11 21-24"/></svg><h2>Solicitud enviada</h2><p>La liga ya tiene los datos de <b>${esc(x.team)}</b>. Te van a contactar al ${esc(x.phone)}.</p></div>`; s.firstChild.focus({ preventScroll: true }); s.scrollIntoView({ block: "center" });
}
