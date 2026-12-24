// Junta lo que la página ya publica (los mismos datos que se ven en pantalla) y se lo da al motor.
// Si la liga conecta un servicio propio (config.js, CHAT.server), primero se le pregunta a él; si falla, contesta el motor de aquí.
import { CHAT, LIGA } from "../config.js";
import { archivo, pagina, torneos, torneo } from "../reforma/datos.js";
import { crearMotor } from "./motor.js";

let M = null, cuando = 0;
export async function motor() {
  if (!M || Date.now() - cuando > 90e3) { // los resultados cambian: se vuelve a leer cada minuto y medio
    const L = { ...(await archivo()), pag: await pagina().catch(() => ({})) }, TS = await torneos();
    const Ts = (await Promise.all(TS.map((t) => torneo(t.id).catch(() => null)))).filter(Boolean);
    M = crearMotor({ L, Ts }); cuando = Date.now();
  }
  return M;
}
export async function preguntar(q) {
  const m = await motor(), local = m.responder(q);
  if (!(CHAT && CHAT.server)) return local;
  try {
    const r = await fetch(CHAT.server, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ league: LIGA.id, question: String(q).slice(0, 300), context: m.contexto() }) });
    if (!r.ok) return local;
    const j = await r.json(); if (!j || typeof j.answer !== "string") return local;
    return { ...local, texto: j.answer.slice(0, 1200), voz: j.answer.slice(0, 1200), entendio: true };
  } catch (e) { return local; }
}
