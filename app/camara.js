// Foto tomada en el momento, de frente y con guía para la cara. Si el aparato no deja usar la cámara aquí, se abre la del celular o se elige un archivo.
import { esc } from "./util.js";
import { toast } from "./ui.js";

const PUEDE = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
let lado = "environment", flujo = null;
const apaga = () => { if (flujo) flujo.getTracks().forEach((t) => t.stop()); flujo = null; };

// Pone «Tomar la foto ahora» junto al campo de foto de un formulario, y enseña la que quedó elegida.
export function pon(f) {
  const i = f && f.querySelector("input[type=file][name=photo]"); if (!i || i.dataset.cam) return; i.dataset.cam = 1;
  const n = document.createElement("div"); n.className = "cam-p"; n.innerHTML = `<span class="cara" hidden></span><div>${PUEDE() ? `<button type="button" class="btn">Tomar la foto ahora</button>` : ""}<p class="hint">Tómala tú, con el jugador enfrente. No aceptes fotos de otra foto ni de un documento.</p></div>`;
  i.closest("label").before(n); let u = null;
  const ve = () => { if (u) URL.revokeObjectURL(u); u = i.files[0] ? URL.createObjectURL(i.files[0]) : null; const c = n.querySelector(".cara"); c.hidden = !u; c.innerHTML = u ? `<img src="${esc(u)}" alt="La foto que se va a guardar">` : ""; };
  i.addEventListener("change", ve); const b = n.querySelector("button"); if (!b) return;
  b.onclick = async () => { const x = await toma(); b.focus(); if (x === "sin") return i.click(); if (!x) return; try { const d = new DataTransfer(); d.items.add(x); i.files = d.files; ve(); b.textContent = "Tomar otra"; } catch (e) { i.click(); } };
}

// Devuelve la foto, null si se canceló, o "sin" si no se pudo abrir la cámara.
export function toma() {
  const c = document.createElement("div"); c.className = "cam"; c.setAttribute("role", "dialog"); c.setAttribute("aria-modal", "true"); c.setAttribute("aria-label", "Tomar foto");
  c.innerHTML = `<div class="cam-v"><video autoplay playsinline muted></video><canvas hidden></canvas><i class="cam-o" aria-hidden="true"></i><p class="cam-t">De frente, sin gorra ni lentes oscuros, con la cara dentro del óvalo.</p></div>
    <div class="cam-b" data-e="1"><button type="button" class="btn ghost" data-cam="no">Cancelar</button><button type="button" class="cam-d" data-cam="si" aria-label="Tomar la foto" disabled></button><button type="button" class="btn ghost" data-cam="gira">Girar</button></div>
    <div class="cam-b" data-e="2" hidden><button type="button" class="btn ghost" data-cam="otra">Repetir</button><button type="button" class="btn" data-cam="usa">Usar esta foto</button></div>`;
  document.body.append(c); const v = c.querySelector("video"), k = c.querySelector("canvas"), d = c.querySelector('[data-cam="si"]'), paso = (e) => { c.querySelectorAll(".cam-b").forEach((x) => { x.hidden = x.dataset.e !== e; }); v.hidden = e === "2"; k.hidden = e !== "2"; c.querySelector(".cam-o").hidden = e === "2"; };
  return new Promise((res) => {
    const fin = (x) => { apaga(); document.removeEventListener("keydown", tecla, true); c.remove(); res(x); }, tecla = (e) => { if (e.key === "Escape") { e.stopPropagation(); fin(null); } };
    document.addEventListener("keydown", tecla, true);
    const abre = async () => {
      d.disabled = true; apaga();
      try { const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: lado, width: { ideal: 1280 }, height: { ideal: 1600 } } }); if (!c.isConnected) return s.getTracks().forEach((t) => t.stop()); flujo = s; v.srcObject = s; v.classList.toggle("espejo", lado === "user"); await v.play().catch(() => {}); d.disabled = false; d.focus(); }
      catch (e) { toast("No se pudo abrir la cámara aquí. Usa la de tu celular o elige la foto.", true); fin("sin"); }
    };
    c.onclick = (e) => {
      const a = (e.target.closest("[data-cam]") || { dataset: {} }).dataset.cam;
      if (a === "no") fin(null); if (a === "gira") { lado = lado === "user" ? "environment" : "user"; abre(); } if (a === "otra") paso("1");
      if (a === "si") { const W = v.videoWidth, A = v.videoHeight; if (!W) return; const w = Math.min(W, A * 0.8), h = w / 0.8; k.width = 720; k.height = 900; k.getContext("2d").drawImage(v, (W - w) / 2, (A - h) / 2, w, h, 0, 0, 720, 900); paso("2"); c.querySelector('[data-cam="usa"]').focus(); }
      if (a === "usa") k.toBlob((b) => fin(b ? new File([b], "foto.jpg", { type: "image/jpeg" }) : null), "image/jpeg", 0.9);
    };
    abre();
  });
}
