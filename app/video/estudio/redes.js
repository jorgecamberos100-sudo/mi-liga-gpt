// Publicar solas en Facebook, Instagram y TikTok. PREPARADO Y APAGADO: cada red pide revisar y aprobar la plataforma antes de dejarla publicar por una liga.
// Pasos para encenderlo y textos de la solicitud: docs/REDES-AUTOMATICO.md. El servidor es cloudflare/publicador.js (guarda el video, espera la hora y lo publica).
// Las llaves de las cuentas viven SOLO en el servidor, cifradas; aquí nada más se sabe cuáles están conectadas.
export const ENCENDIDO = false;
const BASE = "/api/redes/", PEDAZO = 8 * 1024 * 1024;
let con = null;
export const conectadas = () => { try { return ENCENDIDO ? (con ||= JSON.parse(localStorage.getItem("redes-conectadas") || "[]")) : []; } catch (e) { return []; } };
const pide = async (ruta, o = {}) => { const r = await fetch(BASE + ruta, { credentials: "include", ...o }); if (!r.ok) throw new Error(((await r.json().catch(() => ({}))).error) || `El servidor contestó ${r.status}`); return r.json(); };
export async function revisa() { if (!ENCENDIDO) return []; con = (await pide("estado")).conectadas; localStorage.setItem("redes-conectadas", JSON.stringify(con)); return con; }
export function conectar(red) { if (ENCENDIDO) location.href = BASE + "conectar/" + red; } // abre la pantalla de permiso de la propia red
// p: una publicación de la semana ya armada. La manda en pedazos y queda en espera de su hora.
export async function enviar(p) {
  if (!ENCENDIDO) return { hecho: false, motivo: "apagado" };
  const redes = (p.redes || []).filter((r) => conectadas().includes(r)); if (!redes.length) return { hecho: false, motivo: "sin redes conectadas" };
  const { id } = await pide("nueva", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ redes, cuando: p.cuando, texto: p.texto || "", titulo: p.titulo || "", tipo: p.blob.type, peso: p.blob.size, ancho: !!p.ancho }) });
  for (let i = 0; i * PEDAZO < p.blob.size; i++) await pide(`pedazo/${id}/${i}`, { method: "PUT", body: p.blob.slice(i * PEDAZO, (i + 1) * PEDAZO) });
  return { hecho: true, id, ...(await pide(`lista/${id}`, { method: "POST" })) };
}
