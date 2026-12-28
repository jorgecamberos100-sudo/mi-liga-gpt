import { Buffer } from "node:buffer";
// Pieza temporal: sube a Cloudflare los archivos ya armados de Mi Liga, tomándolos de la rama publicar/cloudflare de GitHub. Se borra al terminar.
const REPO = "jorgecamberos100-sudo/mi-liga-gpt";
const TIPOS = { js: "text/javascript; charset=utf-8", mjs: "text/javascript; charset=utf-8", cjs: "text/javascript; charset=utf-8", html: "text/html; charset=utf-8", css: "text/css; charset=utf-8", json: "application/json", webmanifest: "application/manifest+json", webp: "image/webp", avif: "image/avif", png: "image/png", jpg: "image/jpeg", svg: "image/svg+xml", mp4: "video/mp4", bin: "application/octet-stream", xml: "application/xml", txt: "text/plain", md: "text/markdown", py: "text/x-python", sh: "application/x-sh", sql: "application/sql", gitignore: "text/plain" };
const raw = (sha, rel) => fetch("https://raw.githubusercontent.com/" + REPO + "/" + sha + rel);
export default {
  async scheduled(ev, env, ctx) {
    const st = (await env.KV.get("progreso", "json")) || { i: 0 };
    if (st.fin || st.error) return;
    try {
      if (!st.mapaListo) {
        // PARTES: [[commit, carpeta], …]. Lo normal es [[SHA, ""]]; con otra parte se sube una versión aparte dentro de una carpeta, para probarla antes de cambiar la buena.
        const mapa = {}, manifest = {};
        for (const [sha, carpeta] of JSON.parse(env.PARTES || JSON.stringify([[env.SHA, ""]]))) {
          const t = await fetch(`https://api.github.com/repos/${REPO}/git/trees/${sha}?recursive=1`, { headers: { "user-agent": "mi-liga-subida", accept: "application/vnd.github+json" } });
          const j = await t.json();
          if (!t.ok || j.truncated) throw new Error("arbol " + t.status);
          for (const f of j.tree) {
            if (f.type !== "blob") continue;
            const rel = "/" + f.path;
            if (rel === "/_headers") { if (!carpeta) { const r = await raw(sha, rel); await env.KV.put("headers", await r.text()); } continue; }
            const ext = f.path.includes(".") ? f.path.split(".").pop() : "", h = f.sha.slice(0, 32);
            mapa[h] = [rel, TIPOS[ext] || "application/octet-stream", f.size, sha];
            manifest[carpeta + rel] = { hash: h, size: f.size };
          }
        }
        await env.KV.put("mapa", JSON.stringify(mapa));
        await env.KV.put("manifest", JSON.stringify(manifest));
        st.mapaListo = true;
      } else {
        const cola = await env.KV.get("cola", "json");
        if (!cola) return;
        const mapa = await env.KV.get("mapa", "json");
        const form = new FormData();
        for (const h of cola[st.i]) {
          const [rel, tipo, tam, sha] = mapa[h];
          const r = await raw(sha, rel);
          if (!r.ok) throw new Error("GitHub " + r.status + " " + rel);
          const b = await r.arrayBuffer();
          if (b.byteLength !== tam) throw new Error("tamano distinto " + rel);
          form.append(h, new File([Buffer.from(b).toString("base64")], h, { type: tipo }));
        }
        const up = await fetch(`https://api.cloudflare.com/client/v4/accounts/${env.CUENTA}/workers/assets/upload?base64=true`, { method: "POST", headers: { Authorization: "Bearer " + env.JWT }, body: form });
        const j = await up.json();
        if (!j.success) throw new Error("subida " + up.status + " " + JSON.stringify(j.errors));
        if (j.result && j.result.jwt) await env.KV.put("completo", j.result.jwt);
        st.i++;
        if (st.i >= cola.length) st.fin = true;
      }
      st.intentos = 0;
    } catch (e) {
      st.intentos = (st.intentos || 0) + 1;
      st.ultimo = String(e).slice(0, 500);
      if (st.intentos > 5) st.error = st.ultimo;
    }
    st.tick = (st.tick || 0) + 1;
    await env.KV.put("progreso", JSON.stringify(st));
  },
  async fetch() { return new Response("", { status: 404 }); },
};
