// Mi Liga en Cloudflare: sirve la página armada (publicar/) y, mientras no se apruebe abrirla a todos,
// solo deja entrar a quien abra el enlace con la clave (?clave=...). La clave NO está aquí: vive en Cloudflare
// como secreto (CLAVE). Si CLAVE está vacía, la página queda abierta para todos.
// También pone las mismas cabeceras de seguridad que vercel.json.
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

// Lo público de la liga (lo mismo que cualquiera puede pedirle a la base) se guarda aquí unos segundos y se reparte a todos: si entra mucha gente de golpe,
// a la base le llega una sola pregunta. Solo la liga de esta página, solo estas dos preguntas; nada de cuentas. app/reparto.js es quien lo pide.
// Si la base se tarda más de PACIENCIA, se entrega la última copia (hasta de una hora); va marcada con x-viejo, y el celular
// la vuelve a pedir a los pocos segundos para enseñar lo nuevo.
const FRESCO = 3000, PASABLE = 5000, VIEJA = 3600e3, PACIENCIA = 2500, MEM = new Map(), YENDO = new Map();
const json = (t, estado = 200, mas = {}) => new Response(t, { status: estado, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-reparto": "1", ...mas } });
const pausa = (ms) => new Promise((si) => setTimeout(si, ms)), yendo = (k) => Date.now() - (YENDO.get(k) || 0) < 12000;
async function trae(b, k, f, d) {
  const mio = Date.now(); YENDO.set(k, mio);
  try {
    const r = await fetch(b.url + "/rest/v1/rpc/" + f, { method: "POST", headers: { "content-type": "application/json", apikey: b.key }, body: JSON.stringify(d) }), t = await r.text();
    if (!r.ok || t.length < 80 && t.includes('"rate"')) return null;
    if (MEM.size > 200) MEM.clear(); MEM.set(k, { t, at: Date.now() }); return t;
  } catch (e) { return null; } finally { if (YENDO.get(k) === mio) YENDO.delete(k); }
}
async function reparte(request, env, ctx) {
  const b = JSON.parse(env.BASE || "null"), q = new URL(request.url).searchParams, f = q.get("f"), l = q.get("l"), tid = q.get("tid");
  if (!b || request.method !== "GET" || l !== b.liga || !(f === "public_league" || (f === "public_tournament" && /^[0-9a-f-]{36}$/.test(tid || "")))) return json('{"error":"no"}', 404);
  const d = f === "public_league" ? { l } : { l, tid }, k = f + "|" + (tid || ""), edad = () => { const g = MEM.get(k); return g ? Date.now() - g.at : Infinity; };
  if (edad() < FRESCO) return json(MEM.get(k).t);
  if (edad() < PASABLE) { if (!yendo(k)) ctx.waitUntil(trae(b, k, f, d)); return json(MEM.get(k).t); }   // uno lo renueva; los demás no esperan
  // Copia vieja o ninguna: pregunta uno solo y los demás esperan esa misma respuesta.
  if (!yendo(k)) { const va = trae(b, k, f, d); ctx.waitUntil(va); await Promise.race([va, pausa(PACIENCIA)]); }
  else for (let i = 0; i < PACIENCIA / 100 && yendo(k) && edad() >= PASABLE; i++) await pausa(100);
  return edad() < PASABLE ? json(MEM.get(k).t) : edad() < VIEJA ? json(MEM.get(k).t, 200, { "x-viejo": "1" }) : json('{"error":"base"}', 503);   // 503: que vuelva a preguntar en un momento
}

export default {
  async fetch(request, env, ctx) {
    const clave = env.CLAVE || "";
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
    if (new URL(request.url).pathname === "/_d") return conCabeceras(await reparte(request, env, ctx));
    // Como en Vercel: una dirección que termina en "/" abre su index.html (sin cambiar la dirección).
    let pedido = request;
    const u = new URL(request.url);
    if (u.pathname.endsWith("/")) { u.pathname += "index.html"; pedido = new Request(u, request); }
    const r = await env.ASSETS.fetch(pedido);
    const s = conCabeceras(r);
    if (clave) s.headers.set("x-robots-tag", "noindex");
    return s;
  },
  // Supabase pausa los proyectos gratis que pasan una semana sin que nadie los use. Con el horario puesto en Cloudflare (dos veces al día, gratis), la página
  // le pregunta a la base por la liga, igual que cualquier visitante, y así no se pausa. BASE = { url, key, liga }: datos públicos, los mismos de liga.json.
  async scheduled(_, env, ctx) {
    const b = JSON.parse(env.BASE || "null"); if (!b) return;
    ctx.waitUntil(fetch(b.url + "/rest/v1/rpc/public_league", { method: "POST", headers: { "content-type": "application/json", apikey: b.key }, body: JSON.stringify({ l: b.liga }) }).then((r) => console.log("base: " + r.status), (e) => console.log("base: " + e)));
  },
};
