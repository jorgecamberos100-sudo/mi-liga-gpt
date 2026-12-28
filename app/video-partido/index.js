// Video de los partidos: transmisión en vivo que la liga vende a sus equipos, grabación, jugadas, estadísticas y video de cada jugador.
// PREPARADO Y APAGADO. El interruptor es FUNCIONES.videoPartidos en app/config.js; apagado, esta carpeta ni siquiera se baja.
// Todo entra por aquí: main.js abre las pantallas de #/video/... y, después de pintar cualquier otra, llama a alPintar() para poner los accesos.
import { esc } from "../util.js";
import { api, init } from "../cloud.js";
import { render as pinta, salir, IC } from "./pantallas.js";
import { base, quien, porJugar, partidos } from "./datos.js";

const CSS = new URL("../../styles/video-partido.css", import.meta.url).href;
const estilo = () => new Promise((ok) => { if (document.getElementById("vp-css")) return ok(); const l = document.createElement("link"); l.id = "vp-css"; l.rel = "stylesheet"; l.href = CSS; l.onload = l.onerror = ok; document.head.append(l); });
export async function render(app, partes) { await estilo(); await pinta(app, partes); }

export async function alPintar(partes) {
  const [a, b, c] = partes; if (a !== "video") salir();
  const V = document.getElementById("view"); if (!V) return;
  if (a === "liga" && (!c || c === "inicio")) { await estilo(); const t = V.querySelector(".tls"); if (t && !t.querySelector(".vp-tl")) t.insertAdjacentHTML("afterbegin", `<a class="tl vp-tl" href="#/video/liga/partidos">${IC.vivo}<b>Video en vivo</b><small>Transmite los partidos, saca los goles en video y véndelo a tus equipos.</small></a>`); return; }
  if (!b || ["w", "liga", "cuenta", "registro", "v", "p", "embed", "video", "mi-entrenamiento", "mi-historial"].includes(a) || !["inicio", "partidos", undefined].includes(c)) return;
  await init(); if (!(await api.user().catch(() => null))) return; const y = await quien(true); if (!y.equipos.length || !V.isConnected) return; await estilo(); const [ps, vivos] = await Promise.all([partidos(y), base.enVivo().catch(() => [])]), va = ps.find((p) => vivos.includes(p.id)), s = porJugar(ps)[0]; if (!V.isConnected || V.querySelector(".vp-ac")) return;
  const h = `<a class="vp-ac${va ? " va" : ""}" href="${va ? "#/video/partido/" + esc(va.id) : "#/video/equipo"}">${IC.vivo}<span><b>${va ? "Tu partido está en vivo" : "Video de tus partidos"}</b><small>${va ? `${esc(va.local)} contra ${esc(va.visita)}` : s ? "En vivo, goles y estadísticas" : "Goles y estadísticas"}</small></span><em>${va ? "Ver" : "Abrir"}</em></a>`, hero = V.querySelector(".hero-match"); if (hero) hero.insertAdjacentHTML("afterend", h); else V.insertAdjacentHTML("afterbegin", h);
}
