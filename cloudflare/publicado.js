// Lo publicado: la página base va dentro de Cloudflare (ASSETS) y lo que cambió después llega solo desde GitHub y vive en el KV PUBLICADO.
// Quién lo entrega: .github/workflows/cloudflare.yml → taller/src/entrega.js. Aquí solo se lee: «hoy» = { commit, cambia: { ruta: huella }, quita: [rutas] } y «b:huella» = cada archivo.
// Si el KV no contesta, sale lo último que se leyó; si nunca se leyó, la base.
const TIPOS = { html: "text/html; charset=utf-8", js: "text/javascript; charset=utf-8", mjs: "text/javascript; charset=utf-8", css: "text/css; charset=utf-8", json: "application/json", webmanifest: "application/manifest+json", svg: "image/svg+xml", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", avif: "image/avif", gif: "image/gif", ico: "image/x-icon", mp4: "video/mp4", webm: "video/webm", mp3: "audio/mpeg", m4a: "audio/mp4", ogg: "audio/ogg", opus: "audio/ogg", wav: "audio/wav", woff2: "font/woff2", woff: "font/woff", ttf: "font/ttf", wasm: "application/wasm", pdf: "application/pdf", txt: "text/plain; charset=utf-8", xml: "application/xml", gz: "application/gzip" };
let hoy = null, visto = 0, leido = false; const cerca = new Map(); let peso = 0; // piezas chicas ya leídas, hasta 12 MB
const lee = (env) => env.PUBLICADO.get("hoy", { type: "json", cacheTtl: 30 });
async function lista(env) {
  if (leido && Date.now() - visto < 5000) return hoy; if (leido) visto = Date.now(); // mientras uno pregunta, los demás siguen con lo último
  // Recién despierto, cada pedido espera su respuesta: contestar con la base mientras tanto mezclaría dos versiones
  try { const v = await lee(env).catch(() => lee(env)); hoy = v; leido = true; visto = Date.now(); } catch { /* se queda lo último */ } return hoy;
}
async function pieza(env, h) {
  if (cerca.has(h)) return cerca.get(h); const trae = () => env.PUBLICADO.get("b:" + h, { type: "arrayBuffer", cacheTtl: 86400 }); let b = await trae().catch(() => null); if (!b) { await new Promise((s) => setTimeout(s, 400)); b = await trae(); }
  if (b && b.byteLength < 2e6) { cerca.set(h, b); peso += b.byteLength; while (peso > 12e6) { const [k, v] = cerca.entries().next().value; cerca.delete(k); peso -= v.byteLength; } } return b;
}
export async function saca(request, env) {
  const x = env.PUBLICADO ? await lista(env) : null; if (!x) return env.ASSETS.fetch(request);
  let ruta; try { ruta = decodeURIComponent(new URL(request.url).pathname.slice(1)); } catch { return new Response(null, { status: 400 }); }
  if (x.quita.includes(ruta)) return new Response(null, { status: 404 }); if (!Object.hasOwn(x.cambia, ruta)) return env.ASSETS.fetch(request);
  if (request.method !== "GET" && request.method !== "HEAD") return new Response(null, { status: 405, headers: { allow: "GET, HEAD" } });
  const h = x.cambia[ruta], c = { etag: `"${h}"`, "cache-control": "public, max-age=0, must-revalidate", "content-type": TIPOS[ruta.split(".").pop().toLowerCase()] || "application/octet-stream" };
  if ((request.headers.get("if-none-match") || "").split(",").some((e) => e.trim().replace(/^W\//, "") === c.etag)) return new Response(null, { status: 304, headers: { etag: c.etag, "cache-control": c["cache-control"] } });
  let b; try { b = await pieza(env, h); } catch { b = null; } if (!b) return new Response(null, { status: 503, headers: { "retry-after": "5", "cache-control": "no-store" } });
  // Los videos se piden por pedazos
  const r = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get("range") || ""); c["accept-ranges"] = "bytes";
  if (r && (r[1] || r[2])) { const n = b.byteLength, de = r[1] ? +r[1] : Math.max(0, n - +r[2]), a = Math.min(n - 1, r[1] && r[2] ? +r[2] : n - 1); if (de >= n || de > a) return new Response(null, { status: 416, headers: { "content-range": `bytes */${n}` } }); return new Response(request.method === "HEAD" ? null : b.slice(de, a + 1), { status: 206, headers: { ...c, "content-range": `bytes ${de}-${a}/${n}`, "content-length": String(a - de + 1) } }); }
  return new Response(request.method === "HEAD" ? null : b, { headers: c });
}
