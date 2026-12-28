// La vitrina: la credencial en grande sobre la cancha, tal como sale impresa. Sin giros ni efectos: si cabe, el frente y la vuelta van lado a lado;
// si no, se ve una cara y el botón «Ver vuelta» enseña la otra al instante. Desde aquí la liga también las imprime.
// La abren la liga, el administrador del equipo y cada jugador (ver app/league/credenciales.js y app/miscredenciales.js).
import { frente, vuelta, estilos, nitidas } from "./credencial.js";
import { imprimir } from "./league/credentials.js";

const X = '<svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5L5 19"/></svg>', FL = (d) => `<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`;
let V = null;

// items: [{ ...credencial, brand, league }]. titulo: arriba, de quién son. i: por cuál empieza.
// Imprimir es solo de la liga: es la que las entrega. El equipo y el jugador la ven.
export async function abrir(items, { titulo = "", i = 0, papel = false } = {}) {
  if (!items.length) return; await estilos(); cerrar();
  const n = document.createElement("div"), antes = document.activeElement, muchas = items.length > 1; n.className = "vt"; n.id = "vitrina"; n.setAttribute("role", "dialog"); n.setAttribute("aria-modal", "true"); n.setAttribute("aria-label", titulo || "Credencial");
  n.style.setProperty("--vt-f", `url("${new URL("../img/entrada/" + (document.documentElement.classList.contains("dia") ? "dia/" : "") + "pasto.webp", import.meta.url).href}")`);
  n.innerHTML = `<div class="vt-f"></div><div class="vt-h"><div><h2></h2><p aria-live="polite"></p></div><button type="button" class="vt-x" data-vt="x" aria-label="Cerrar">${X}</button></div>
    <div class="vt-z"><div class="vt-g" data-cara="frente"></div>
      ${muchas ? `<button type="button" class="vt-s" data-vt="ir" data-v="-1" aria-label="Anterior">${FL("M15 4l-8 8 8 8")}</button><button type="button" class="vt-s" data-vt="ir" data-v="1" aria-label="Siguiente">${FL("M9 4l8 8-8 8")}</button>` : ""}</div>
    <div class="vt-b"><p></p><button type="button" data-vt="voltear">Ver vuelta</button>${papel ? '<button type="button" class="p" data-vt="una">Imprimir</button>' : ""}${papel && muchas ? `<button type="button" data-vt="todas">Imprimir las ${items.length}</button>` : ""}</div>`;
  document.body.append(n); document.body.classList.add("con-vt");
  const q = (s) => n.querySelector(s), g = q(".vt-g"), z = q(".vt-z"), vo = q("[data-vt=voltear]");
  let cara = "frente", juntas = false;
  // Si el frente y la vuelta caben lado a lado a buen tamaño, van juntas; si no, una y el botón.
  const mide = () => {
    const h = z.clientHeight - 30, lados = muchas ? 120 : 40, dos = Math.min(h / 92, (z.clientWidth - lados - 18) / 108, 8.6), una = Math.min(h / 92, (z.clientWidth - (z.clientWidth < 600 && muchas ? 84 : 40)) / 54, 8.6);
    juntas = dos >= 4.4; n.style.setProperty("--u", Math.max(2.6, juntas ? dos : una).toFixed(3) + "px"); muestra();
  };
  const muestra = () => { g.dataset.cara = juntas ? "ambos" : cara; vo.hidden = juntas; vo.textContent = cara === "frente" ? "Ver vuelta" : "Ver frente"; };
  const pon = () => {
    const c = items[i]; g.innerHTML = `<figure class="vt-c">${frente(c, c.brand, c.league)}<figcaption>Frente</figcaption></figure><figure class="vt-c">${vuelta(c, c.brand, c.league)}<figcaption>Vuelta</figcaption></figure>`; nitidas(g);
    q("h2").textContent = c.tipo === "equipo" ? c.team : c.name; q(".vt-h p").textContent = [c.tipo === "equipo" ? "Credencial del equipo" : c.team, muchas ? `${i + 1} de ${items.length}` : ""].filter(Boolean).join(" · ");
    q(".vt-b p").textContent = c.nota || "Así sale impresa, a su tamaño real de credencial.";
    n.querySelectorAll(".vt-s").forEach((b) => { b.disabled = !items[i + +b.dataset.v]; });
  };
  const voltear = () => { cara = cara === "frente" ? "vuelta" : "frente"; muestra(); };
  const ir = (v) => { if (!items[i + v]) return; i += v; cara = "frente"; pon(); muestra(); };
  // Un toque en la credencial también enseña la otra cara, cuando se ve una sola.
  g.addEventListener("click", () => { if (!juntas) voltear(); });
  n.addEventListener("click", (e) => { const b = e.target.closest("[data-vt]"); if (!b) return; const a = b.dataset.vt; if (a === "x") cerrar(); else if (a === "voltear") voltear(); else if (a === "ir") ir(+b.dataset.v); else imprimir(a === "una" ? [items[i]] : items); });
  const tecla = (e) => { if (e.key === "Escape") cerrar(); else if (e.key === "ArrowRight") ir(1); else if (e.key === "ArrowLeft") ir(-1);
    else if (e.key === "Tab") { const f = [...n.querySelectorAll("button:not(:disabled):not([hidden])")], k = f.indexOf(document.activeElement); if (e.shiftKey ? k <= 0 : k === f.length - 1) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); } } };
  addEventListener("resize", mide); document.addEventListener("keydown", tecla); addEventListener("hashchange", cerrar);
  V = { n, fin() { removeEventListener("resize", mide); document.removeEventListener("keydown", tecla); removeEventListener("hashchange", cerrar); if (antes && antes.isConnected) antes.focus({ preventScroll: true }); } };
  pon(); mide(); (vo.hidden ? q(".vt-x") : vo).focus({ preventScroll: true });
}
export function cerrar() { if (!V) return; V.fin(); V.n.remove(); V = null; document.body.classList.remove("con-vt"); }
// La credencial en chico, para tocarla y abrir la vitrina.
export const mini = (c, u = 2.4) => `<span class="cr-mini" style="--u:${u}px" aria-hidden="true">${frente(c, c.brand, c.league)}</span>`;
