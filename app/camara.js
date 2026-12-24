// Foto tomada en el momento, de frente y con guía para la cara. Si el aparato no deja usar la cámara aquí, se abre la del celular o se elige un archivo.
import { esc } from "./util.js";
import { toast } from "./ui.js";
import { caraEn, juzga } from "./encuadre.js";

const PUEDE = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
let lado = "environment", flujo = null;
const apaga = () => { if (flujo) flujo.getTracks().forEach((t) => t.stop()); flujo = null; };

// Pone «Tomar la foto ahora» junto al campo de foto de un formulario, y enseña la que quedó elegida.
// o.soloCamara: la foto solo se puede tomar en el momento, no elegirla de la galería. o.color: color de la liga para el fondo.
export function pon(f, o = {}) {
  const i = f && f.querySelector("input[type=file][name=photo]"); if (!i || i.dataset.cam) return; i.dataset.cam = 1;
  const n = document.createElement("div"); n.className = "cam-p"; n.innerHTML = `<span class="cara" hidden></span><div>${PUEDE() ? `<button type="button" class="btn">Tomar la foto ahora</button>` : ""}<p class="hint">Tómala tú, con el jugador enfrente. No aceptes fotos de otra foto ni de un documento.</p></div>`;
  const lb = i.closest("label"); lb.before(n); let u = null;
  if (o.soloCamara) { lb.hidden = true; lb.style.display = "none";   // el estilo de los campos le gana a hidden: así de veras no se ve el botón de elegir archivo
    if (i.required) { i.required = false; i.dataset.falta = 1; } if (!PUEDE()) n.querySelector(".hint").textContent = "Para tomar la foto en el momento, abre esto desde el celular y deja usar la cámara."; }
  const ve = () => { if (u) URL.revokeObjectURL(u); u = i.files[0] ? URL.createObjectURL(i.files[0]) : null; const c = n.querySelector(".cara"); c.hidden = !u; c.innerHTML = u ? `<img src="${esc(u)}" alt="La foto que se va a guardar">` : ""; };
  i.addEventListener("change", () => { i._orig = null; ve(); }); const b = n.querySelector("button"); if (!b) return;
  b.onclick = async () => { const x = await toma(o); b.focus(); if (x === "sin") return o.soloCamara ? toast("Sin cámara aquí no se puede tomar la foto. Ábrelo desde el celular.", true) : i.click(); if (!x) return; try { const d = new DataTransfer(); d.items.add(x); i.files = d.files; i._orig = x.original || null; ve(); b.textContent = "Tomar otra"; } catch (e) { if (!o.soloCamara) i.click(); } };
}
// La foto tal como se tomó, si la de este formulario salió de la cámara con el fondo quitado.
export const originalDe = (f) => { const i = f && f.querySelector("input[type=file][name=photo]"); return (i && i._orig) || null; };

// Qué tan iluminado está todo el cuadro (0 a 255).
function luzDe(k, x0, y0, w, h) {
  const c = document.createElement("canvas"); c.width = 16; c.height = 20; const x = c.getContext("2d", { willReadFrequently: true });
  try { x.drawImage(k, x0, y0, w, h, 0, 0, 16, 20); const d = x.getImageData(0, 0, 16, 20).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += .299 * d[i] + .587 * d[i + 1] + .114 * d[i + 2]; return s / 320; } catch (e) { return null; }
}

// Devuelve la foto, null si se canceló, o "sin" si no se pudo abrir la cámara. La foto ya va con el fondo quitado y los colores
// de la liga detrás (si se pudo); la tal como se tomó viaja en foto.original para guardarla también.
// o.color: el color de la liga; si no, el de la página.
export function toma(o = {}) {
  const c = document.createElement("div"); c.className = "cam"; c.setAttribute("role", "dialog"); c.setAttribute("aria-modal", "true"); c.setAttribute("aria-label", "Tomar foto");
  c.innerHTML = `<div class="cam-v"><video autoplay playsinline muted></video><canvas hidden></canvas><i class="cam-o" aria-hidden="true"></i><svg class="cam-s" viewBox="0 0 400 500" aria-hidden="true"><path d="M156 414C126 438 44 446 8 500M244 414C274 438 356 446 392 500"/></svg><p class="cam-t" role="status" aria-live="polite">De frente, sin gorra ni lentes oscuros, con la cara dentro del óvalo.</p><p class="cam-q" hidden><i></i>Quitando el fondo…</p></div>
    <div class="cam-b" data-e="1"><button type="button" class="btn ghost" data-cam="no">Cancelar</button><button type="button" class="cam-d" data-cam="si" aria-label="Tomar la foto" disabled></button><button type="button" class="btn ghost" data-cam="gira">Girar</button></div>
    <div class="cam-b" data-e="2" hidden><button type="button" class="btn ghost" data-cam="otra">Repetir</button><button type="button" class="btn" data-cam="usa" disabled>Usar esta foto</button></div>`;
  document.body.append(c); const v = c.querySelector("video"), k = c.querySelector("canvas"), d = c.querySelector('[data-cam="si"]'), t = c.querySelector(".cam-t"), q = c.querySelector(".cam-q"), usa = c.querySelector('[data-cam="usa"]');
  const dice = (j) => { t.textContent = j.t; t.classList.toggle("ok", !!j.ok); t.classList.toggle("mal", !j.ok); };
  const paso = (e) => { c.querySelectorAll(".cam-b").forEach((x) => { x.hidden = x.dataset.e !== e; }); v.hidden = e === "2"; k.hidden = e !== "2"; c.querySelectorAll(".cam-o,.cam-s").forEach((x) => x.toggleAttribute("hidden", e === "2")); if (e === "2") q.hidden = true; };
  let mira = 0, vuelta = 0, original = null, lista = null;
  import("./fondo.js").then((m) => m.prepara()).catch(() => {});   // que se vaya bajando mientras se acomoda la foto
  return new Promise((res) => {
    const fin = (x) => { clearInterval(mira); apaga(); document.removeEventListener("keydown", tecla, true); c.remove(); res(x); }, tecla = (e) => { if (e.key === "Escape") { e.stopPropagation(); fin(null); } };
    document.addEventListener("keydown", tecla, true);
    const corte = () => { const W = v.videoWidth, A = v.videoHeight, w = Math.min(W, A * 0.8), h = w / 0.8; return [(W - w) / 2, (A - h) / 2, w, h]; };
    const revisa = async () => { if (!v.videoWidth || v.hidden) return; const [x0, y0, w, h] = corte(); try { const f = caraEn(v, v.videoWidth, v.videoHeight, x0, y0, w, h); dice(juzga(f, luzDe(v, x0, y0, w, h))); } catch (e) {} };
    const abre = async () => {
      d.disabled = true; apaga(); clearInterval(mira);
      try { const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: lado, width: { ideal: 1280 }, height: { ideal: 1600 } } }); if (!c.isConnected) return s.getTracks().forEach((x) => x.stop()); flujo = s; v.srcObject = s; v.classList.toggle("espejo", lado === "user"); await v.play().catch(() => {}); d.disabled = false; d.focus(); mira = setInterval(revisa, 450); }
      catch (e) { toast("No se pudo abrir la cámara aquí. Usa la de tu celular o elige la foto.", true); fin("sin"); }
    };
    // Después de tomarla: revisa cómo salió, quita el fondo y enseña cómo va a quedar.
    const procesa = async (n) => {
      usa.disabled = true; q.hidden = false; lista = null;
      const j = juzga(caraEn(k, k.width, k.height), luzDe(k, 0, 0, k.width, k.height));
      original = await new Promise((ok) => k.toBlob(ok, "image/jpeg", 0.9));
      let hecha = null;
      try { const m = await import("./fondo.js"); hecha = await Promise.race([m.quitaFondo(k, o.color), new Promise((ok) => setTimeout(() => ok(null), 20000))]); } catch (e) { hecha = null; }
      if (n !== vuelta) return;   // ya la repitieron
      if (hecha) k.getContext("2d").drawImage(hecha, 0, 0);
      lista = !!hecha; q.hidden = true; usa.disabled = false;
      dice(!j.ok ? { ok: false, t: j.t.replace(/\.$/, "") + ". Mejor repítela." } : hecha ? { ok: true, t: "Listo: fondo quitado. También se guarda la original." } : { ok: true, t: "No se pudo quitar el fondo ahora (sin internet o el celular no pudo). Se guarda tal como se tomó." });
      if (j.ok) usa.focus(); else c.querySelector('[data-cam="otra"]').focus();
    };
    c.onclick = (e) => {
      const a = (e.target.closest("[data-cam]") || { dataset: {} }).dataset.cam;
      if (a === "no") fin(null); if (a === "gira") { lado = lado === "user" ? "environment" : "user"; abre(); } if (a === "otra") { vuelta++; paso("1"); revisa(); }
      if (a === "si") { const W = v.videoWidth; if (!W) return; const [x0, y0, w, h] = corte(); k.width = 720; k.height = 900; k.getContext("2d").drawImage(v, x0, y0, w, h, 0, 0, 720, 900); paso("2"); q.hidden = false; procesa(++vuelta); }
      if (a === "usa" && !usa.disabled) k.toBlob((b) => { if (!b) return fin(null); const f = new File([b], "foto.jpg", { type: "image/jpeg" }); if (lista && original) f.original = new File([original], "foto-original.jpg", { type: "image/jpeg" }); fin(f); }, "image/jpeg", 0.9);
    };
    abre();
  });
}
