// Mi Liga en Cloudflare: sirve la página armada (publicar/) y, mientras no se apruebe abrirla a todos,
// solo deja entrar a quien abra el enlace con la clave (?clave=...). La clave NO está aquí: vive en Cloudflare
// como secreto (CLAVE). Si CLAVE está vacía, la página queda abierta para todos.
// También pone las mismas cabeceras de seguridad que vercel.json.
import { esNube, nube, Videos } from "./nube.js";
import { saca } from "./publicado.js"; // los archivos de la página: los de base y los que llegaron después
export { Videos };
const CABECERAS = {
  "Strict-Transport-Security": "max-age=63072000; includeSubDomains; preload",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(self), microphone=(self), geolocation=(), payment=(), usb=(), serial=(), bluetooth=(), interest-cohort=()",
  "Cross-Origin-Opener-Policy": "same-origin-allow-popups",
  "X-Permitted-Cross-Domain-Policies": "none",
  "Content-Security-Policy": "default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob: https://cdn.jsdelivr.net https://esm.sh https://cdnjs.cloudflare.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' data: https://fonts.gstatic.com; img-src 'self' data: blob: https://*.supabase.co; media-src 'self' data: blob:; connect-src 'self' data: blob: https://*.supabase.co wss://*.supabase.co https://cdn.jsdelivr.net https://esm.sh https://cdnjs.cloudflare.com https://storage.googleapis.com https://huggingface.co https://*.huggingface.co https://*.hf.co https://fonts.googleapis.com https://fonts.gstatic.com; worker-src 'self' blob: https://cdn.jsdelivr.net https://cdnjs.cloudflare.com; frame-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; manifest-src 'self'; upgrade-insecure-requests",
};
const GALLETA = "mi_liga_clave";
const igual = (a, b) => { if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
const conCabeceras = (r) => { const h = new Headers(r.headers); for (const [k, v] of Object.entries(CABECERAS)) h.set(k, v); return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h }); };
const PRIVADA = `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Página privada</title><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#0b1640;color:#fff;font:18px system-ui,sans-serif;text-align:center;padding:24px"><div><h1 style="font-size:22px">Esta página todavía es privada</h1><p>Ábrela con el enlace completo que te compartieron.</p></div></body></html>`;

export default {
  async fetch(request, env) {
    const clave = env.CLAVE || "", aca = new URL(request.url), deNube = !!env.VIDEOS && esNube(aca);
    // El navegador que arma los videos en la nube entra con la ficha de su trabajo (una por video, al azar)
    if (deNube && (request.headers.get("x-ficha") || aca.pathname === "/nube.html")) {
      if (aca.pathname !== "/nube.html") return conCabeceras(await nube(request, env)); const v = await nube(new Request(`${aca.origin}/api/videos/${encodeURIComponent(aca.searchParams.get("id") || "x")}/hola`, { headers: { "x-ficha": aca.searchParams.get("ficha") || "x" } }), env); if (v.status !== 404 || (await v.json()).error !== "qué") return conCabeceras(new Response(PRIVADA, { status: 401, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } }));
      const h = conCabeceras(await saca(request, env)); if (clave) h.headers.set("set-cookie", `${GALLETA}=${clave}; Path=/; Max-Age=3600; Secure; HttpOnly; SameSite=Lax`); return h;
    }
    // Qué cambio está publicado (solo una clave de versión, nada de la liga): lo pregunta el Taller.
    if (aca.pathname === "/version.json") { const r = conCabeceras(await saca(request, env)); r.headers.set("cache-control", "no-store"); return r; }
    if (clave) {
      const url = new URL(request.url);
      const dada = url.searchParams.get("clave");
      if (dada !== null) {
        if (!igual(dada, clave)) return conCabeceras(new Response(PRIVADA, { status: 401, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } }));
        url.searchParams.delete("clave");
        return conCabeceras(new Response(null, { status: 302, headers: { location: url.pathname + url.search + url.hash, "cache-control": "no-store", "set-cookie": `${GALLETA}=${clave}; Path=/; Max-Age=31536000; Secure; HttpOnly; SameSite=Lax` } }));
      }
      const galleta = (request.headers.get("cookie") || "").split(/;\s*/).find((c) => c.startsWith(GALLETA + "="));
      if (!galleta || !igual(galleta.slice(GALLETA.length + 1), clave)) {
        return conCabeceras(new Response(PRIVADA, { status: 401, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex" } }));
      }
    }
    if (deNube) { const o = request.headers.get("origin"); if (request.method !== "GET" && o && o !== aca.origin) return new Response(null, { status: 403 }); return conCabeceras(await nube(request, env)); }
    // Como en Vercel: una dirección que termina en "/" abre su index.html (sin cambiar la dirección).
    let pedido = request;
    const u = new URL(request.url);
    if (u.pathname.endsWith("/")) { u.pathname += "index.html"; pedido = new Request(u, request); }
    const r = await saca(pedido, env);
    const s = conCabeceras(r);
    if (clave) s.headers.set("x-robots-tag", "noindex");
    return s;
  },
};
