// Lo que le decimos a WhatsApp (Graph API). fetch se puede cambiar en las pruebas.
const VERSION = "v23.0";
export function crearMeta({ token, fetch: f = fetch, base = "https://graph.facebook.com" }) {
  const post = async (numero, ruta, cuerpo) => {
    const r = await f(`${base}/${VERSION}/${numero}/${ruta}`, { method: "POST", headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) });
    const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error("WhatsApp: " + ((j.error || {}).message || r.status)); return j;
  };
  return {
    preAceptar: (numero, id, sdp) => post(numero, "calls", { messaging_product: "whatsapp", call_id: id, action: "pre_accept", session: { sdp_type: "answer", sdp } }),
    aceptar: (numero, id, sdp) => post(numero, "calls", { messaging_product: "whatsapp", call_id: id, action: "accept", session: { sdp_type: "answer", sdp } }),
    rechazar: (numero, id) => post(numero, "calls", { messaging_product: "whatsapp", call_id: id, action: "reject" }),
    colgar: (numero, id) => post(numero, "calls", { messaging_product: "whatsapp", call_id: id, action: "terminate" }),
    // Respuesta por escrito: gratis porque contesta dentro de las 24 h en que la persona escribió.
    escribir: (numero, a, texto) => post(numero, "messages", { messaging_product: "whatsapp", to: a, type: "text", text: { body: String(texto).slice(0, 1500) } }),
  };
}
