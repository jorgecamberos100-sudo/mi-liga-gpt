// Revisa que un aviso de WhatsApp de verdad venga de Meta: la cabecera X-Hub-Signature-256 es un HMAC-SHA256 del cuerpo con el secreto de la app.
import { createHmac, timingSafeEqual } from "node:crypto";
export function firmaValida(cuerpo, cabecera, secreto) {
  if (!secreto || !cabecera || !String(cabecera).startsWith("sha256=")) return false;
  const esperada = Buffer.from("sha256=" + createHmac("sha256", secreto).update(cuerpo).digest("hex"));
  const llega = Buffer.from(String(cabecera));
  return esperada.length === llega.length && timingSafeEqual(esperada, llega);
}
// El paso de alta que pide Meta (GET con hub.challenge). Solo contesta si la palabra coincide.
export function verificarAlta(params, palabra) {
  if (palabra && params.get("hub.mode") === "subscribe" && params.get("hub.verify_token") === palabra) return params.get("hub.challenge") || "";
  return null;
}
