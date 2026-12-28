// Saca de un aviso de WhatsApp (webhook) lo que nos importa: llamadas que entran o cuelgan, y mensajes de texto.
// Cada liga es un número: phone_number_id dice de qué liga es.
export function leerAviso(j) {
  const out = [];
  for (const e of (j && j.entry) || []) for (const c of e.changes || []) {
    const v = c.value || {}, numero = (v.metadata || {}).phone_number_id || "";
    if (c.field === "calls") for (const k of v.calls || []) out.push({ tipo: "llamada", evento: k.event, id: k.id, de: k.from, numero, sdp: k.session && k.session.sdp_type === "offer" ? k.session.sdp : null });
    if (c.field === "messages") for (const m of v.messages || []) if (m.type === "text") out.push({ tipo: "mensaje", id: m.id, de: m.from, numero, texto: String((m.text || {}).body || "").slice(0, 300) });
  }
  return out;
}
