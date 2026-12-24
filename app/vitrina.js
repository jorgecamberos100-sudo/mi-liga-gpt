// La vitrina: la credencial en grande sobre la cancha, como objeto. Se gira con el dedo, se voltea con un toque y la luz corre por su holograma.
// Desde aquí la liga también las imprime. La abren la liga, el administrador del equipo y cada jugador (ver app/league/credenciales.js y app/miscredenciales.js).
import { esc } from "./util.js";
import { frente, vuelta, estilos } from "./credencial.js";
import { imprimir } from "./league/credentials.js";

const quieto = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const X = '<svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5L5 19"/></svg>', FL = (d) => `<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`;
let V = null;
const DESC = -11;   // descansa un poco de lado, para que se note que es un objeto

// items: [{ ...credencial, brand, league }]. titulo: arriba, de quién son. i: por cuál empieza.
// Imprimir es solo de la liga: es la que las entrega. El equipo y el jugador la ven.
export async function abrir(items, { titulo = "", i = 0, papel = false } = {}) {
  if (!items.length) return; await estilos(); cerrar();
  const n = document.createElement("div"), antes = document.activeElement, muchas = items.length > 1; n.className = "vt"; n.id = "vitrina"; n.setAttribute("role", "dialog"); n.setAttribute("aria-modal", "true"); n.setAttribute("aria-label", titulo || "Credencial");
  n.style.setProperty("--vt-f", `url("${new URL("../img/entrada/" + (document.documentElement.classList.contains("dia") ? "dia/" : "") + "pasto.webp", import.meta.url).href}")`);
  n.innerHTML = `<div class="vt-f"></div><div class="vt-h"><div><h2></h2><p aria-live="polite"></p></div><button type="button" class="vt-x" data-vt="x" aria-label="Cerrar">${X}</button></div>
    <div class="vt-z" tabindex="0" role="button" aria-label="Voltear la credencial"><div class="vt-so"></div><div class="vt-fl"><div class="vt-g"></div></div>
      ${muchas ? `<button type="button" class="vt-s" data-vt="ir" data-v="-1" aria-label="Anterior">${FL("M15 4l-8 8 8 8")}</button><button type="button" class="vt-s" data-vt="ir" data-v="1" aria-label="Siguiente">${FL("M9 4l8 8-8 8")}</button>` : ""}</div>
    <div class="vt-b"><p></p><button type="button" data-vt="voltear">Voltear</button>${papel ? '<button type="button" class="p" data-vt="una">Imprimir</button>' : ""}${papel && muchas ? `<button type="button" data-vt="todas">Imprimir las ${items.length}</button>` : ""}</div>`;
  document.body.append(n); document.body.classList.add("con-vt");
  const q = (s) => n.querySelector(s), g = q(".vt-g"), z = q(".vt-z");
  const E = { ry: -205, rx: 16, s: .55, ty: 0, vy: 0, vx: 0, vs: 0, ay: DESC, ax: 5, tilt: [0, 0], cambio: null, raf: 0, t: 0 };
  const mide = () => { const h = z.clientHeight, w = z.clientWidth; n.style.setProperty("--u", Math.max(2.6, Math.min((h - 34) / 88, (w - (w < 600 && muchas ? 84 : 44)) / 54, 8.6)).toFixed(3) + "px"); };
  const pinta = () => {
    const a = E.ry + E.tilt[0], b = E.rx + E.tilt[1], r = (((a % 360) + 540) % 360) - 180, cara = Math.abs(r) > 90 ? r - Math.sign(r) * 180 : r; // cuánto se aparta de estar de frente
    g.style.transform = `scale(${E.s.toFixed(3)}) rotateX(${b.toFixed(2)}deg) rotateY(${a.toFixed(2)}deg)`;
    g.style.setProperty("--hx", (.5 + cara / 62).toFixed(3)); g.style.setProperty("--hy", (.26 - b / 60).toFixed(3)); g.style.setProperty("--ho", Math.min(.8, .2 + Math.max(0, Math.abs(cara) - 6) / 40 + Math.abs(b) / 110).toFixed(3));
    n.style.setProperty("--so", Math.max(.12, Math.abs(Math.cos(a * Math.PI / 180))).toFixed(3));
  };
  // Resorte: va a donde debe quedar y se detiene solo; quieta no gasta batería.
  const paso = (t) => {
    const d = Math.min(.034, (t - (E.t || t)) / 1000 || .016); E.t = t;
    if (!E.dedo) {
      const K = 62, C = 11.5; E.vy += ((E.ay - E.ry) * K - E.vy * C) * d; E.ry += E.vy * d; E.vx += ((E.ax - E.rx) * K - E.vx * C) * d; E.rx += E.vx * d; E.vs += ((1 - E.s) * 70 - E.vs * 13) * d; E.s += E.vs * d;
      if (E.cambio && E.cambio.pasa()) { const f = E.cambio.fn; E.cambio = null; f(); }
    }
    pinta();
    if (E.dedo || E.cambio || Math.abs(E.vy) > .4 || Math.abs(E.ay - E.ry) > .08 || Math.abs(E.vx) > .4 || Math.abs(E.ax - E.rx) > .08 || Math.abs(1 - E.s) > .002) E.raf = requestAnimationFrame(paso); else { E.raf = 0; E.t = 0; }
  };
  const anda = () => { if (quieto() && !E.dedo) { if (E.cambio) { const f = E.cambio.fn; E.cambio = null; f(); } Object.assign(E, { ry: E.ay, rx: E.ax, s: 1, vy: 0, vx: 0, vs: 0 }); return pinta(); } if (!E.raf) E.raf = requestAnimationFrame(paso); };
  const pon = () => {
    const c = items[i]; g.innerHTML = frente(c, c.brand, c.league) + [-.3, -.15, 0, .15, .3].map((k) => `<i style="--k:${k}"></i>`).join("") + vuelta(c, c.brand, c.league);
    q("h2").textContent = c.tipo === "equipo" ? c.team : c.name; q(".vt-h p").textContent = [c.tipo === "equipo" ? "Credencial del equipo" : c.team, muchas ? `${i + 1} de ${items.length}` : ""].filter(Boolean).join(" · ");
    q(".vt-b p").textContent = c.nota || "Gírala con el dedo. Con un toque se voltea.";
    n.querySelectorAll(".vt-s").forEach((b) => { b.disabled = !items[i + +b.dataset.v]; });
  };
  const voltear = () => { E.ay = Math.round((E.ay - DESC) / 180) * 180 + 180 + DESC; anda(); };
  // Cambia de credencial al quedar de canto, para que parezca que al girar aparece la que sigue.
  const ir = (v) => { if (!items[i + v] || E.cambio) return; i += v; const m = Math.round((E.ay - DESC) / 360) * 360; E.ay = m + 100 * -v; E.cambio = { pasa: () => Math.abs(E.ry - m) > 84, fn: () => { pon(); E.ry = m + 90 * v; E.vy *= .6; E.ay = m + DESC; } }; anda(); };
  z.addEventListener("pointerdown", (e) => { if (e.target.closest("button.vt-s")) return; E.dedo = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: e.timeStamp, id: e.pointerId }; try { z.setPointerCapture(e.pointerId); } catch (err) { /* nada */ } anda(); });
  z.addEventListener("pointermove", (e) => { const d = E.dedo; if (!d || d.id !== e.pointerId) return; const dx = e.clientX - d.x, dy = e.clientY - d.y, dt = Math.max(8, e.timeStamp - (d.u || d.t)); E.ry += dx * .52; E.rx = Math.max(-26, Math.min(26, E.rx - dy * .2)); E.vy = E.vy * .5 + (dx * .52 / dt * 1000) * .5; d.x = e.clientX; d.y = e.clientY; d.u = e.timeStamp; });
  const suelta = (e) => { const d = E.dedo; if (!d || (e.pointerId != null && d.id !== e.pointerId)) return; E.dedo = null; E.t = 0; const toque = Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 8 && e.timeStamp - d.t < 400; E.ax = 5; if (toque && e.type === "pointerup") { E.vy = 0; return voltear(); } if (e.timeStamp - (d.u || 0) > 90) E.vy = 0; E.ay = Math.round((E.ry + E.vy * .16) / 180) * 180 + DESC; anda(); };
  z.addEventListener("pointerup", suelta); z.addEventListener("pointercancel", suelta);
  n.addEventListener("click", (e) => { const b = e.target.closest("[data-vt]"); if (!b) return; const a = b.dataset.vt; if (a === "x") cerrar(); else if (a === "voltear") voltear(); else if (a === "ir") ir(+b.dataset.v); else imprimir(a === "una" ? [items[i]] : items); });
  const tecla = (e) => { if (e.key === "Escape") cerrar(); else if (e.key === "ArrowRight") ir(1); else if (e.key === "ArrowLeft") ir(-1); else if ((e.key === " " || e.key === "Enter") && e.target === z) { e.preventDefault(); voltear(); }
    else if (e.key === "Tab") { const f = [...n.querySelectorAll("button:not(:disabled), .vt-z")], k = f.indexOf(document.activeElement); if (e.shiftKey ? k <= 0 : k === f.length - 1) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); } } };
  // Con el celular en la mano, se inclina con él. Solo donde no hace falta pedir permiso.
  let b0 = null; const giro = (e) => { if (e.beta == null) return; if (!b0) b0 = [e.gamma, e.beta]; b0[0] += (e.gamma - b0[0]) * .02; b0[1] += (e.beta - b0[1]) * .02; E.tilt = [Math.max(-13, Math.min(13, (e.gamma - b0[0]) * .55)), Math.max(-10, Math.min(10, -(e.beta - b0[1]) * .4))]; if (!E.raf) pinta(); };
  const conGiro = typeof DeviceOrientationEvent !== "undefined" && !DeviceOrientationEvent.requestPermission && matchMedia("(pointer: coarse)").matches && !quieto(); if (conGiro) addEventListener("deviceorientation", giro);
  addEventListener("resize", mide); document.addEventListener("keydown", tecla); addEventListener("hashchange", cerrar);
  V = { n, fin() { cancelAnimationFrame(E.raf); removeEventListener("resize", mide); document.removeEventListener("keydown", tecla); removeEventListener("hashchange", cerrar); removeEventListener("deviceorientation", giro); if (antes && antes.isConnected) antes.focus({ preventScroll: true }); } };
  mide(); pon(); pinta(); await Promise.all([...g.querySelectorAll("img")].map((x) => (x.decode ? x.decode().catch(() => {}) : 0))); if (V && V.n === n) { z.focus({ preventScroll: true }); anda(); }
}
export function cerrar() { if (!V) return; V.fin(); V.n.remove(); V = null; document.body.classList.remove("con-vt"); }
// La credencial en chico, para tocarla y abrir la vitrina.
export const mini = (c, u = 2.4) => `<span class="cr-mini" style="--u:${u}px" aria-hidden="true">${frente(c, c.brand, c.league)}</span>`;
