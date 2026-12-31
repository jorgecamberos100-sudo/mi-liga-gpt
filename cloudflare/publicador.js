// El publicador: guarda los videos que manda el panel, espera su hora y los sube a Facebook, Instagram y TikTok con el permiso que dio la liga.
// PREPARADO Y APAGADO: no está publicado ni conectado a nada. Cómo se enciende: docs/REDES-AUTOMATICO.md.
// Corre en el plan gratis de Cloudflare: los videos van en pedazos de 8 MB en KV (se borran solos a los 14 días) y un reloj lo despierta cada minuto.
// Necesita: KV «REDES»; secretos LLAVE (cifra los permisos guardados), META_ID, META_SECRETO, TIKTOK_ID, TIKTOK_SECRETO; ORIGEN (https://la-pagina). Nada de esto va en el repositorio.
// Se une a cloudflare/proteger.js con: en fetch, después de revisar la clave, `if (url.pathname.startsWith("/api/redes/")) return publicador.ruta(request, env)`; y `scheduled: (e, env, c) => c.waitUntil(publicador.reloj(env))`.
// OJO: antes de encenderlo, `esEncargado` tiene que revisar la sesión real de la liga (cuentas reales). Mientras no exista, contesta que no.
const G = "https://graph.facebook.com/v26.0", SUBE = "https://rupload.facebook.com", T = "https://open.tiktokapis.com/v2", PEDAZO = 8 * 1024 * 1024, VIVE = 14 * 86400, REDES = ["facebook", "instagram", "tiktok"];
const json = (x, s = 200) => new Response(JSON.stringify(x), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store" } }), azar = () => [...crypto.getRandomValues(new Uint8Array(18))].map((b) => b.toString(16).padStart(2, "0")).join("");
const b64 = (u) => btoa(String.fromCharCode(...new Uint8Array(u))), de64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function llave(env) { return crypto.subtle.importKey("raw", await crypto.subtle.digest("SHA-256", new TextEncoder().encode(env.LLAVE)), "AES-GCM", false, ["encrypt", "decrypt"]); }
export async function guardaPermiso(env, red, x) { const iv = crypto.getRandomValues(new Uint8Array(12)), c = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await llave(env), new TextEncoder().encode(JSON.stringify(x))); await env.REDES.put("permiso:" + red, b64(iv) + "." + b64(c)); }
export async function permiso(env, red) { const s = await env.REDES.get("permiso:" + red); if (!s) return null; const [iv, c] = s.split("."); return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: de64(iv) }, await llave(env), de64(c)))); }
const api = async (u, o = {}) => { const r = await fetch(u, o), x = await r.json().catch(() => ({})), e = x.error; if (!r.ok || (e && e.code && e.code !== "ok")) throw Object.assign(new Error((e && (e.message || e.code)) || `contestó ${r.status}`), { estado: r.status }); return x; };
const forma = (o) => ({ method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(o).toString() });

// ---------- lo que llama el panel ----------
export const esEncargado = async (request, env) => (typeof env.ES_ENCARGADO === "function" ? env.ES_ENCARGADO(request) : false);
export async function ruta(request, env) {
  const u = new URL(request.url), [que, a, b] = u.pathname.replace(/^\/api\/redes\//, "").split("/"), M = request.method; if (!env.REDES || !env.LLAVE) return json({ error: "La publicación automática está apagada." }, 404);
  if (!(await esEncargado(request, env))) return json({ error: "Solo el encargado de la liga puede publicar." }, 403); if (M !== "GET" && (request.headers.get("origin") || env.ORIGEN) !== env.ORIGEN) return json({ error: "Origen no permitido." }, 403);
  if (que === "estado") return json({ conectadas: (await Promise.all(REDES.map(async (r) => ((await env.REDES.get("permiso:" + r)) ? r : null)))).filter(Boolean) });
  if (que === "conectar") return conectar(env, a); if (que === "vuelta") return vuelta(env, a, u.searchParams);
  if (que === "desconectar" && M === "POST") { await env.REDES.delete("permiso:" + a); return json({ hecho: true }); }
  if (que === "nueva" && M === "POST") {
    const p = await request.json(), redes = (p.redes || []).filter((r) => REDES.includes(r)), peso = +p.peso; if (!redes.length || !(peso > 0 && peso < 2e8) || !/^(video\/mp4|image\/jpeg)$/.test(p.tipo) || !(+p.cuando > 0)) return json({ error: "Faltan datos de la publicación." }, 400);
    const id = azar(); await env.REDES.put("pub:" + id, JSON.stringify({ id, redes, cuando: +p.cuando, texto: String(p.texto || "").slice(0, 2200), titulo: String(p.titulo || "").slice(0, 120), tipo: p.tipo, peso, estado: "subiendo", hecho: {} }), { expirationTtl: VIVE }); return json({ id });
  }
  const P = a && /^[0-9a-f]{36}$/.test(a) ? await env.REDES.get("pub:" + a, "json") : null; if (!P) return json({ error: "No existe esa publicación." }, 404);
  if (que === "pedazo" && M === "PUT") { const i = +b, n = Math.ceil(P.peso / PEDAZO); if (P.estado !== "subiendo" || !(i >= 0 && i < n)) return json({ error: "Ese pedazo no toca." }, 400); const x = await request.arrayBuffer(); if (x.byteLength !== (i === n - 1 ? P.peso - i * PEDAZO : PEDAZO)) return json({ error: "Ese pedazo llegó incompleto." }, 400); await env.REDES.put(`dato:${a}:${i}`, x, { expirationTtl: VIVE }); return json({ hecho: true }); }
  if (que === "lista" && M === "POST") { P.estado = "espera"; await env.REDES.put("pub:" + a, JSON.stringify(P), { expirationTtl: VIVE, metadata: { cuando: P.cuando, espera: 1 } }); return json({ cuando: P.cuando }); }
  if (que === "quitar" && M === "POST") { await borra(env, P); return json({ hecho: true }); }
  return json({ error: "No existe." }, 404);
}
async function borra(env, P) { await env.REDES.delete("pub:" + P.id); for (let i = 0; i * PEDAZO < P.peso; i++) await env.REDES.delete(`dato:${P.id}:${i}`); }

// ---------- dar el permiso una sola vez, en la pantalla de la propia red ----------
const vueltaDe = (env, red) => `${env.ORIGEN}/api/redes/vuelta/${red === "tiktok" ? "tiktok" : "facebook"}`;
async function conectar(env, red) {
  const estado = azar(); await env.REDES.put("estado:" + estado, red, { expirationTtl: 600 });
  const u = red === "tiktok" ? "https://www.tiktok.com/v2/auth/authorize/?" + new URLSearchParams({ client_key: env.TIKTOK_ID, response_type: "code", scope: "user.info.basic,video.publish", redirect_uri: vueltaDe(env, red), state: estado }) : "https://www.facebook.com/v26.0/dialog/oauth?" + new URLSearchParams({ client_id: env.META_ID, response_type: "code", scope: "pages_show_list,pages_read_engagement,pages_manage_posts,instagram_basic,instagram_content_publish", redirect_uri: vueltaDe(env, red), state: estado });
  return new Response(null, { status: 302, headers: { location: u, "cache-control": "no-store" } });
}
async function vuelta(env, red, q) {
  const fin = (m) => new Response(null, { status: 302, headers: { location: `${env.ORIGEN}/?redes=${m}`, "cache-control": "no-store" } }), e = q.get("state") || ""; if (!/^[0-9a-f]{36}$/.test(e) || !(await env.REDES.get("estado:" + e)) || !q.get("code")) return fin("no"); await env.REDES.delete("estado:" + e);
  if (red === "tiktok") { const x = await api(T + "/oauth/token/", forma({ client_key: env.TIKTOK_ID, client_secret: env.TIKTOK_SECRETO, code: q.get("code"), grant_type: "authorization_code", redirect_uri: vueltaDe(env, red) })); await guardaPermiso(env, "tiktok", { llave: x.access_token, renueva: x.refresh_token, vence: Date.now() + x.expires_in * 1000 }); return fin("tiktok"); }
  const c = await api(`${G}/oauth/access_token?` + new URLSearchParams({ client_id: env.META_ID, client_secret: env.META_SECRETO, redirect_uri: vueltaDe(env, red), code: q.get("code") })), l = await api(`${G}/oauth/access_token?` + new URLSearchParams({ grant_type: "fb_exchange_token", client_id: env.META_ID, client_secret: env.META_SECRETO, fb_exchange_token: c.access_token }));
  const pg = (await api(`${G}/me/accounts?fields=id,name,access_token,instagram_business_account&access_token=${encodeURIComponent(l.access_token)}`)).data || []; if (pg.length !== 1) return fin(pg.length ? "varias" : "sin-pagina"); // en la pantalla de Facebook se marca solo la página de la liga
  await guardaPermiso(env, "facebook", { pagina: pg[0].id, nombre: pg[0].name, llave: pg[0].access_token }); if (pg[0].instagram_business_account) await guardaPermiso(env, "instagram", { cuenta: pg[0].instagram_business_account.id, llave: pg[0].access_token }); return fin("facebook");
}
async function tiktok(env) { let p = await permiso(env, "tiktok"); if (p && p.vence < Date.now() + 3e5) { const x = await api(T + "/oauth/token/", forma({ client_key: env.TIKTOK_ID, client_secret: env.TIKTOK_SECRETO, grant_type: "refresh_token", refresh_token: p.renueva })); p = { llave: x.access_token, renueva: x.refresh_token || p.renueva, vence: Date.now() + x.expires_in * 1000 }; await guardaPermiso(env, "tiktok", p); } return p; }

// ---------- el reloj: cada minuto mira cuáles ya tocan ----------
export async function reloj(env, ahora = Date.now()) {
  if (!env.REDES || !env.LLAVE) return []; const S = [], L = await env.REDES.list({ prefix: "pub:" }); // una red a la vez por minuto: cabe en el plan gratis
  for (const k of L.keys) { if (!k.metadata || !k.metadata.espera || k.metadata.cuando > ahora) continue; const P = await env.REDES.get(k.name, "json"); if (!P) continue; const red = P.redes.find((r) => !(P.hecho[r] && P.hecho[r].fin)); if (!red) continue; const h = (P.hecho[red] ||= { veces: 0 });
    try { await PUBLICA[red](env, P, h); } catch (e) { h.error = String(e.message).slice(0, 200); if (++h.veces >= 3) h.fin = "falló"; }
    const listo = P.redes.every((r) => P.hecho[r] && P.hecho[r].fin); P.estado = listo ? "publicada" : "espera"; await env.REDES.put(k.name, JSON.stringify(P), { expirationTtl: VIVE, metadata: { cuando: P.cuando, espera: listo ? 0 : 1 } }); if (listo) for (let i = 0; i * PEDAZO < P.peso; i++) await env.REDES.delete(`dato:${P.id}:${i}`);
    S.push({ id: P.id, red, ...h }); break; }
  return S;
}
// El video como un chorro, pedazo por pedazo, para no cargarlo entero en memoria. de/a: solo una parte (en pedazos)
export function chorro(env, P, de = 0, a = Math.ceil(P.peso / PEDAZO)) { let i = de; return new ReadableStream({ async pull(c) { if (i >= a) return c.close(); const x = await env.REDES.get(`dato:${P.id}:${i++}`, "arrayBuffer"); if (!x) return c.error(new Error("falta un pedazo del video")); c.enqueue(new Uint8Array(x)); } }); }
const cuerpo = (s) => ({ body: s, duplex: "half" });
const PUBLICA = {
  // Facebook: reel si es vertical (tres pasos: abrir, subir, publicar). La imagen va directa.
  async facebook(env, P, h) {
    const p = await permiso(env, "facebook"); if (!p) throw new Error("Facebook no está conectado"); if (P.tipo.startsWith("image")) { const f = new FormData(); f.append("source", new Blob([await new Response(chorro(env, P)).arrayBuffer()], { type: P.tipo }), "tabla.jpg"); f.append("caption", P.texto); f.append("access_token", p.llave); h.fin = (await api(`${G}/${p.pagina}/photos`, { method: "POST", body: f })).id; return; }
    if (!h.video) { const x = await api(`${G}/${p.pagina}/video_reels`, forma({ upload_phase: "start", access_token: p.llave })); h.video = x.video_id; await api(`${SUBE}/video-upload/v26.0/${h.video}`, { method: "POST", headers: { authorization: "OAuth " + p.llave, offset: "0", file_size: String(P.peso) }, ...cuerpo(chorro(env, P)) }); }
    await api(`${G}/${p.pagina}/video_reels`, forma({ upload_phase: "finish", video_id: h.video, video_state: "PUBLISHED", description: P.texto, title: P.titulo, access_token: p.llave })); h.fin = h.video;
  },
  // Instagram: se abre, se sube y, cuando Instagram termina de revisarlo (otra vuelta del reloj), se publica.
  async instagram(env, P, h) {
    const p = await permiso(env, "instagram"); if (!p) throw new Error("Instagram no está conectado"); if (P.tipo.startsWith("image")) throw new Error("Instagram pide la imagen en una dirección pública; se comparte a mano");
    if (!h.caja) { const x = await api(`${G}/${p.cuenta}/media`, forma({ media_type: "REELS", upload_type: "resumable", caption: P.texto, access_token: p.llave })); await api(x.uri || `${SUBE}/ig-api-upload/v26.0/${x.id}`, { method: "POST", headers: { authorization: "OAuth " + p.llave, offset: "0", file_size: String(P.peso) }, ...cuerpo(chorro(env, P)) }); h.caja = x.id; return; }
    const s = (await api(`${G}/${h.caja}?fields=status_code&access_token=${encodeURIComponent(p.llave)}`)).status_code; if (s === "IN_PROGRESS") { h.espera = (h.espera || 0) + 1; if (h.espera > 30) throw new Error("Instagram tardó demasiado"); return; } if (s !== "FINISHED") throw new Error("Instagram no aceptó el video: " + s);
    h.fin = (await api(`${G}/${p.cuenta}/media_publish`, forma({ creation_id: h.caja, access_token: p.llave }))).id;
  },
  // TikTok: mientras su revisión no se apruebe, TikTok solo lo deja publicar como privado.
  async tiktok(env, P, h) {
    const p = await tiktok(env); if (!p) throw new Error("TikTok no está conectado"); if (P.tipo.startsWith("image")) throw new Error("TikTok pide las fotos en una dirección pública; se comparte a mano"); const A = { authorization: "Bearer " + p.llave, "content-type": "application/json; charset=UTF-8" };
    if (!h.pub) {
      const c = (await api(`${T}/post/publish/creator_info/query/`, { method: "POST", headers: A })).data, n = Math.max(1, Math.floor(P.peso / PEDAZO)), una = P.peso < PEDAZO ? P.peso : PEDAZO, quien = env.TIKTOK_APROBADO === "si" && c.privacy_level_options.includes("PUBLIC_TO_EVERYONE") ? "PUBLIC_TO_EVERYONE" : "SELF_ONLY";
      const x = (await api(`${T}/post/publish/video/init/`, { method: "POST", headers: A, body: JSON.stringify({ post_info: { title: P.texto.slice(0, 2200), privacy_level: quien, disable_comment: !!c.comment_disabled, disable_duet: !!c.duet_disabled, disable_stitch: !!c.stitch_disabled }, source_info: { source: "FILE_UPLOAD", video_size: P.peso, chunk_size: una, total_chunk_count: n } }) })).data, todos = Math.ceil(P.peso / PEDAZO);
      for (let i = 0; i < n; i++) { const a = i === n - 1 ? todos : i + 1, de = i * PEDAZO, hasta = i === n - 1 ? P.peso : a * PEDAZO, r = await fetch(x.upload_url, { method: "PUT", headers: { "content-type": P.tipo, "content-length": String(hasta - de), "content-range": `bytes ${de}-${hasta - 1}/${P.peso}` }, ...cuerpo(chorro(env, P, i, a)) }); if (!r.ok) throw new Error("TikTok no recibió el video: " + r.status); }
      h.pub = x.publish_id; h.quien = quien; return;
    }
    const s = (await api(`${T}/post/publish/status/fetch/`, { method: "POST", headers: A, body: JSON.stringify({ publish_id: h.pub }) })).data.status; if (s === "FAILED") throw new Error("TikTok no aceptó el video"); if (s === "PUBLISH_COMPLETE") h.fin = h.pub; else if ((h.espera = (h.espera || 0) + 1) > 30) throw new Error("TikTok tardó demasiado");
  },
};
