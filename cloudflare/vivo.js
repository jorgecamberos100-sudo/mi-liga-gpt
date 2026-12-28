// El servidor de la transmisión en vivo (Cloudflare Realtime, 1,000 GB gratis al mes). PREPARADO Y APAGADO: sin VIVO_APP y VIVO_SECRETO contesta «apagado».
// Hace una sola cosa: preguntarle a la base si quien llama puede transmitir o ver ESE partido, y solo entonces hablar con Cloudflare. El secreto nunca sale de aquí.
//   POST /api/vivo/publicar  { partido, sdp, pistas }  -> { sdp }
//   POST /api/vivo/ver       { partido }               -> { sdp, boleto, de }
//   PUT  /api/vivo/contestar { boleto, sdp }           -> { ok }
const RTC = "https://rtc.live.cloudflare.com/v1/apps/";
const di = (d, status = 200) => new Response(JSON.stringify(d), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, SES = /^[\w-]{8,128}$/;
const b64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
// El boleto amarra la sesión de quien ve a su cuenta: nadie puede contestar por la de otro.
async function firma(texto, secreto) { const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(secreto), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]); return b64(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(texto))); }
const igual = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };

export async function vivo(request, env, { fetch: pedir = fetch } = {}) {
  const u = new URL(request.url), que = request.method + " " + u.pathname.replace("/api/vivo/", "");
  if (!env.VIVO_APP || !env.VIVO_SECRETO || !env.BASE) return di({ error: "apagado" }, 503);
  if (!["POST publicar", "POST ver", "PUT contestar"].includes(que)) return di({ error: "no_existe" }, 404);
  const origen = request.headers.get("origin"); if (origen && origen !== u.origin) return di({ error: "origen" }, 403);
  const llave = request.headers.get("authorization") || ""; if (!/^Bearer [\w.-]{20,4096}$/.test(llave)) return di({ error: "entra" }, 401);
  let d; try { const t = await request.text(); if (t.length > 60000) return di({ error: "grande" }, 413); d = JSON.parse(t); } catch (e) { return di({ error: "datos" }, 400); }
  let base; try { base = JSON.parse(env.BASE); } catch (e) { return di({ error: "apagado" }, 503); }
  const rpc = async (f, a) => { const r = await pedir(`${base.url}/rest/v1/rpc/${f}`, { method: "POST", headers: { "content-type": "application/json", apikey: base.key, authorization: llave }, body: JSON.stringify(a) }); if (!r.ok) throw Object.assign(new Error("base"), { estado: r.status }); return r.json(); };
  const rtc = async (ruta, cuerpo, method = "POST") => { const r = await pedir(RTC + env.VIVO_APP + ruta, { method, headers: { authorization: "Bearer " + env.VIVO_SECRETO, ...(cuerpo ? { "content-type": "application/json" } : {}) }, ...(cuerpo ? { body: JSON.stringify(cuerpo) } : {}) }), x = await r.json().catch(() => ({})); if (!r.ok || x.errorCode || (x.tracks || []).some((t) => t.errorCode)) throw Object.assign(new Error("rtc"), { detalle: x.errorCode || r.status }); return x; };
  try {
    if (que === "PUT contestar") {
      const [ses, sello] = String(d.boleto || "").split("."); if (!SES.test(ses || "") || !igual(sello || "", await firma(ses + "|" + llave.split(".")[1], env.VIVO_SECRETO)) || typeof d.sdp !== "string") return di({ error: "boleto" }, 403);
      await rtc(`/sessions/${ses}/renegotiate`, { sessionDescription: { type: "answer", sdp: d.sdp } }, "PUT"); return di({ ok: true });
    }
    if (!UUID.test(d.partido || "")) return di({ error: "datos" }, 400);
    if (que === "POST publicar") {
      const p = (Array.isArray(d.pistas) ? d.pistas : []).slice(0, 2).filter((x) => x && /^[\w-]{1,16}$/.test(x.mid) && ["video", "audio"].includes(x.nombre)); if (!p.length || typeof d.sdp !== "string") return di({ error: "datos" }, 400);
      if (!(await rpc("video_puede_emitir", { m: d.partido }))) return di({ error: "sin_permiso" }, 403);
      const s = await rtc("/sessions/new"), r = await rtc(`/sessions/${s.sessionId}/tracks/new`, { sessionDescription: { type: "offer", sdp: d.sdp }, tracks: p.map((x) => ({ location: "local", mid: x.mid, trackName: x.nombre })) });
      await rpc("video_abrir", { m: d.partido, ses: s.sessionId, pistas: p.map((x) => x.nombre) }); return di({ sdp: r.sessionDescription.sdp });
    }
    const v = await rpc("video_entrar", { m: d.partido }); if (v.error) return di({ error: v.error }, v.error === "no_hay" ? 404 : 403);
    const s = await rtc("/sessions/new"), r = await rtc(`/sessions/${s.sessionId}/tracks/new`, { tracks: v.pistas.map((n) => ({ location: "remote", sessionId: v.sesion, trackName: n })) });
    return di({ sdp: r.sessionDescription.sdp, boleto: s.sessionId + "." + (await firma(s.sessionId + "|" + llave.split(".")[1], env.VIVO_SECRETO)), de: v.de });
  } catch (e) { return di({ error: e.message === "base" ? (e.estado === 401 ? "entra" : "base") : "transmision" }, e.estado === 401 ? 401 : 502); }
}
