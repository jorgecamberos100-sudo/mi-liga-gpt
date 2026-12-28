// Publicar el video de la jornada en la página de Facebook de la liga SIN ningún toque. PREPARADO Y APAGADO.
// Por qué apagado: Facebook solo deja publicar en una página desde otra app si Meta revisa y aprueba esa app
// (permiso pages_manage_posts) y la liga le da su permiso una vez. Mientras eso no pase, el encargado comparte con un botón (auto.js).
// Cuando Meta apruebe (pasos en docs/FACEBOOK-AUTOMATICO.md):
//   1) La llave de la página vive SOLO en el servidor (secreto de Cloudflare), nunca en la página ni en el repositorio.
//   2) Se pone ENCENDIDO = true y la dirección del servidor en PUNTO.
// El servidor recibe el video y el texto y los sube a la página con la API de Facebook (videos de la página).
export const ENCENDIDO = false;
export const PUNTO = "/api/facebook/video"; // la ruta del servidor propio (Cloudflare Worker), todavía no existe

export async function publicar(v) {
  if (!ENCENDIDO || !v || !v.blob) return { hecho: false, motivo: "apagado" };
  const f = new FormData(); f.append("video", new File([v.blob], v.nombre, { type: v.blob.type })); f.append("texto", v.texto || ""); f.append("clave", v.clave);
  const r = await fetch(PUNTO, { method: "POST", body: f, credentials: "include" });
  if (!r.ok) throw new Error("El servidor no pudo publicar (" + r.status + ")");
  return { hecho: true, ...(await r.json().catch(() => ({}))) };
}
