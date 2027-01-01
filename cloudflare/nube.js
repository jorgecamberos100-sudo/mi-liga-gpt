// Videos armados fuera del celular: el encargado toca el botón, puede cerrar la página o apagar la pantalla, y le llega un aviso al terminar.
// Cómo: la misma página de la liga se abre en un navegador de Cloudflare (Browser Run), arma ahí el video con el mismo código que usa el celular y lo deja guardado aquí, unos días.
// Costo cero: usa lo gratis de la cuenta (10 minutos de navegador al día). Si ya se acabaron o algo falla, contesta que no y el celular lo arma como siempre.
// Las llaves de los avisos se crean solas la primera vez y nunca salen de aquí: no están en la página ni en el repositorio.
import { DurableObject } from "cloudflare:workers";
const MIN = 6e4, DIA = 864e5, TOPE = 10 * MIN, VIDA = 7 * DIA, PEDAZO = 1.95e6, MAXIMO = 90e6, PAGINAS = 3; // páginas a la vez por video: cada una arma una parte
const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const b64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""), txt = (s) => new TextEncoder().encode(s);
const AVISA = /^https:\/\/(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[\w-]+\.push\.apple\.com|[\w.-]+\.notify\.windows\.com)\//; // los únicos que entregan avisos
const hoy = (t = Date.now()) => new Date(t).toISOString().slice(0, 10);

export const esNube = (u) => u.pathname === "/nube.html" || u.pathname.startsWith("/api/videos") || u.pathname.startsWith("/api/avisos");
export const nube = (request, env) => env.VIDEOS.get(env.VIDEOS.idFromName("liga")).fetch(request);

export class Videos extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.q = ctx.storage.sql;
    this.q.exec(`CREATE TABLE IF NOT EXISTS trabajos(id TEXT PRIMARY KEY, creado INTEGER, empezo INTEGER, acabo INTEGER, estado TEXT, avance REAL, texto TEXT, ficha TEXT, sesion TEXT, origen TEXT, datos TEXT, info TEXT, tam INTEGER);
      CREATE TABLE IF NOT EXISTS partes(id TEXT, n INTEGER, b BLOB, PRIMARY KEY(id, n)); CREATE TABLE IF NOT EXISTS avisos(punto TEXT PRIMARY KEY, desde INTEGER); CREATE TABLE IF NOT EXISTS llaves(k TEXT PRIMARY KEY, v TEXT);`);
  }
  uno(s, ...a) { return this.q.exec(s, ...a).toArray()[0] || null; }
  // lo que ve la página: nunca la ficha ni la sesión
  ve(t) { return t && { id: t.id, creado: t.creado, empezo: t.empezo, acabo: t.acabo, estado: t.estado, avance: t.avance, texto: t.texto, tam: t.tam, info: t.info ? JSON.parse(t.info) : null }; }
  usado() { const d = Date.parse(hoy()); return this.q.exec("SELECT empezo, acabo FROM trabajos WHERE empezo >= ?", d).toArray().reduce((s, t) => s + ((t.acabo || Date.now()) - t.empezo), 0); }

  async fetch(r) {
    const u = new URL(r.url), P = u.pathname.split("/").filter(Boolean), M = r.method;
    try {
      if (P[1] === "avisos") return await this.avisos(r, M);
      const id = P[2], ficha = r.headers.get("x-ficha");
      if (!id) { if (M === "POST") return await this.crea(r, u); return J({ hay: !!this.env.BROWSER, usado: this.usado(), tope: TOPE, videos: this.q.exec("SELECT * FROM trabajos ORDER BY creado DESC LIMIT 12").toArray().map((t) => this.ve(t)) }); }
      const t = this.uno("SELECT * FROM trabajos WHERE id = ?", id); if (!t) return J({ error: "no está" }, 404);
      if (ficha !== null) { if (ficha !== t.ficha) return J({ error: "ficha" }, 403); return await this.obra(t, P[3], r, M); } // lo que manda el navegador que lo está armando
      if (P[3] === "video") return this.video(t, r);
      if (M === "DELETE") { await this.cierra(t); this.q.exec("DELETE FROM partes WHERE id = ?", id); this.q.exec("DELETE FROM trabajos WHERE id = ?", id); await this.sigue(); return J({ ok: 1 }); }
      return J(this.ve(t));
    } catch (e) { console.error(e.stack || e); return J({ error: "no se pudo" }, 500); }
  }
  async crea(r, u) {
    if (!this.env.BROWSER) return J({ error: "apagado" }, 503); const s = await r.text(); if (s.length > 1.8e6) return J({ error: "muy grande" }, 413); const d = JSON.parse(s); if (!d.L || !d.Ts) return J({ error: "sin datos" }, 400);
    const cola = this.q.exec("SELECT COUNT(*) AS n FROM trabajos WHERE estado IN ('fila','armando')").toArray()[0].n; if (this.usado() > TOPE - 2 * MIN || cola > 3) return J({ error: "sin tiempo", usado: this.usado() }, 429);
    const id = crypto.randomUUID().slice(0, 13), ficha = b64(crypto.getRandomValues(new Uint8Array(24)));
    this.q.exec("INSERT INTO trabajos(id, creado, estado, avance, texto, ficha, origen, datos, info) VALUES(?,?,?,?,?,?,?,?,?)", id, Date.now(), "fila", 0, "En la fila", ficha, u.origin, s, JSON.stringify({ tipo: d.tipo, formato: d.formato, division: d.division || null, publica: d.publica || null, liga: String(d.L.id || "") }));
    await this.sigue(id); const t = this.uno("SELECT * FROM trabajos WHERE id = ?", id); return t.estado === "fallo" ? J({ error: t.texto, usado: this.usado() }, 503) : J(this.ve(t), 201);
  }
  // De uno en uno: empieza el que sigue en la fila
  async sigue(recien) { // recien: el que se acaba de pedir; si ese no abre, no hay aviso: el celular lo arma en ese momento
    if (this.uno("SELECT id FROM trabajos WHERE estado = 'armando'")) return this.reloj(); const t = this.uno("SELECT * FROM trabajos WHERE estado = 'fila' ORDER BY creado LIMIT 1"); if (!t) return this.reloj();
    this.q.exec("UPDATE trabajos SET estado = 'armando', empezo = ?, texto = 'Empezando' WHERE id = ?", Date.now(), t.id);
    try { const s = await this.lanza(`${t.origen}/nube.html?id=${t.id}&ficha=${t.ficha}`); this.q.exec("UPDATE trabajos SET sesion = ? WHERE id = ?", s, t.id); }
    catch (e) { console.error("no abrió el navegador", e.message); await this.falla(t.id, "No se pudo armar en la nube", t.id !== recien); }
    return this.reloj();
  }
  reloj() { const t = this.uno("SELECT empezo FROM trabajos WHERE estado = 'armando'"); return this.ctx.storage.setAlarm(t ? Math.min(Date.now() + 2 * MIN, t.empezo + TOPE) : Date.now() + DIA); }
  async alarm() {
    const t = this.uno("SELECT * FROM trabajos WHERE estado = 'armando'"), ya = Date.now(); if (t && ya - t.empezo > TOPE - 5e3) { await this.cierra(t); await this.falla(t.id, "Tardó demasiado"); }
    for (const v of this.q.exec("SELECT id FROM trabajos WHERE creado < ?", ya - VIDA).toArray()) { this.q.exec("DELETE FROM partes WHERE id = ?", v.id); this.q.exec("DELETE FROM trabajos WHERE id = ?", v.id); } return this.sigue();
  }
  async falla(id, por, avisar = true) { this.q.exec("UPDATE trabajos SET estado = 'fallo', acabo = ?, texto = ?, datos = NULL WHERE id = ?", Date.now(), por, id); this.q.exec("DELETE FROM partes WHERE id = ?", id); if (avisar) await this.manda(); }

  // ---------- el navegador de Cloudflare ----------
  async cdp(s, pasos) {
    const r = await this.env.BROWSER.fetch(`https://x/v1/devtools/browser/${s}`, { headers: { Upgrade: "websocket" } }), w = r.webSocket; if (!w) throw new Error("sin conexión " + r.status); w.accept(); let n = 0; const E = new Map();
    w.addEventListener("message", (e) => { const m = JSON.parse(e.data), f = E.get(m.id); if (f) { E.delete(m.id); m.error ? f[1](new Error(m.error.message)) : f[0](m.result); } });
    const manda = (method, params = {}, sessionId) => new Promise((ok, no) => { const id = ++n; E.set(id, [ok, no]); w.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) })); setTimeout(() => E.delete(id) && no(new Error("sin respuesta a " + method)), 2e4); });
    try { return await pasos(manda); } finally { w.close(); }
  }
  async lanza(url) {
    const r = await this.env.BROWSER.fetch(`https://x/v1/devtools/browser?keep_alive=${TOPE}`, { method: "POST" }), q = await r.text(); if (!r.ok) throw new Error(`${r.status} ${q.slice(0, 200)}`); const s = JSON.parse(q).sessionId;
    try { await this.cdp(s, async (m) => { await m("Target.createTarget", { url }); for (let k = 1; k < PAGINAS; k++) await m("Target.createTarget", { url: `${url}&k=${k}` }).catch((e) => console.warn("sin ayudante", e.message)); }); } catch (e) { await this.cierra({ sesion: s }); throw e; } return s; // la página trabaja sola: aquí ya no hay que esperar
  }
  async cierra(t) { if (t.sesion) await this.cdp(t.sesion, (m) => m("Browser.close")).catch(() => 0); }

  // ---------- lo que manda la página que lo arma ----------
  async obra(t, que, r, M) {
    if (t.estado !== "armando") return J({ error: "ya no" }, 409);
    if (que === "datos") { // si otro video salió después de pedir este, sus turnos van adelante: así no se repiten escudo, estilo ni voz
      const d = JSON.parse(t.datos), n = (x) => { try { return JSON.parse(x).n || 0; } catch (e) { return -1; } }; for (const v of this.q.exec("SELECT info FROM trabajos WHERE estado = 'listo' ORDER BY acabo DESC LIMIT 3").toArray()) { const i = JSON.parse(v.info); if (i.turnos && (i.liga || "") === String(d.L.id || "") && n(i.turnos) > n(d.turnos)) d.turnos = i.turnos; } if (!d.turnos) d.turnos = JSON.stringify({ s: t.id, n: 0 }); return J(d); } // todas las páginas parten de lo mismo
    if (que === "avance" && M === "POST") { const a = await r.json(); this.q.exec("UPDATE trabajos SET avance = ?, texto = ? WHERE id = ?", Math.min(1, Math.max(0, +a.p || 0)), String(a.t || "").slice(0, 90), t.id); return J({ ok: 1 }); }
    if (que === "parte" && M === "POST") { const n = +r.headers.get("x-parte"), b = await r.arrayBuffer(); if (!(n >= 0 && n * PEDAZO < MAXIMO) || b.byteLength > PEDAZO) return J({ error: "parte" }, 400); this.q.exec("INSERT OR REPLACE INTO partes VALUES(?,?,?)", t.id, n, b); return J({ ok: 1 }); }
    if (que === "listo" && M === "POST") {
      const s = await r.text(), d = JSON.parse(s), c = this.uno("SELECT COUNT(*) AS n, SUM(LENGTH(b)) AS t FROM partes WHERE id = ?", t.id); if (c.n !== d.partes || c.t !== d.tam) return J({ error: "incompleto" }, 400);
      this.q.exec("UPDATE trabajos SET estado = 'listo', avance = 1, acabo = ?, texto = '', datos = NULL, tam = ?, info = ? WHERE id = ?", Date.now(), d.tam, JSON.stringify({ ...JSON.parse(t.info), ...d.info }), t.id);
      this.ctx.waitUntil((async () => { await this.manda(); await this.cierra(t); await this.sigue(); })()); return J({ ok: 1 });
    }
    if (que === "fallo" && M === "POST") { console.error("falló allá", (await r.text()).slice(0, 600)); await this.falla(t.id, "No se pudo armar en la nube"); this.ctx.waitUntil((async () => { await this.cierra(t); await this.sigue(); })()); return J({ ok: 1 }); }
    return J({ error: "qué" }, 404);
  }
  // El video, entero o por tramos (para adelantar y para iPhone)
  video(t, r) {
    if (t.estado !== "listo") return J({ error: "todavía no" }, 409); const i = JSON.parse(t.info), T = t.tam, g = /^bytes=(\d*)-(\d*)$/.exec(r.headers.get("range") || ""); let a = 0, z = T - 1; if (g) { if (g[1]) { a = +g[1]; if (g[2]) z = Math.min(z, +g[2]); } else a = Math.max(0, T - +g[2]); if (a > z || a >= T) return new Response(null, { status: 416, headers: { "content-range": `bytes */${T}` } }); }
    // se manda pedazo por pedazo, esperando a que cada uno salga: así no se junta todo en memoria
    const q = this.q, id = t.id, { readable: cuerpo, writable } = typeof FixedLengthStream === "undefined" ? new TransformStream() : new FixedLengthStream(z - a + 1), manda = async () => {
      const w = writable.getWriter();
      try { for (let n = Math.floor(a / PEDAZO); n * PEDAZO <= z; n++) { const f = q.exec("SELECT b FROM partes WHERE id = ? AND n = ?", id, n).toArray()[0]; if (!f) throw new Error("falta una parte"); const b = new Uint8Array(f.b), o = n * PEDAZO; await w.write(b.slice(Math.max(0, a - o), Math.min(b.length, z - o + 1))); } await w.close(); } catch (e) { await w.abort(e).catch(() => 0); } // quien veía el video lo cerró, o falta una parte
    };
    if (r.method === "HEAD") return new Response(null, { headers: { "content-type": i.mime || "video/mp4", "content-length": String(T), "accept-ranges": "bytes" } });
    this.ctx.waitUntil(manda());
    return new Response(cuerpo, { status: g ? 206 : 200, headers: { "content-type": i.mime || "video/mp4", "content-length": String(z - a + 1), "accept-ranges": "bytes", "cache-control": "private, max-age=86400", ...(g ? { "content-range": `bytes ${a}-${z}/${T}` } : {}) } });
  }

  // ---------- avisos al celular ----------
  async llave() {
    const v = this.uno("SELECT v FROM llaves WHERE k = 'avisos'"); if (v) return JSON.parse(v.v); const k = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]), o = { p: b64(await crypto.subtle.exportKey("raw", k.publicKey)), s: await crypto.subtle.exportKey("jwk", k.privateKey) };
    this.q.exec("INSERT INTO llaves VALUES('avisos', ?)", JSON.stringify(o)); return o;
  }
  async avisos(r, M) {
    if (M === "GET") return J({ llave: (await this.llave()).p }); const { punto } = await r.json(); if (typeof punto !== "string" || punto.length > 900 || !AVISA.test(punto)) return J({ error: "punto" }, 400);
    if (M === "DELETE") { this.q.exec("DELETE FROM avisos WHERE punto = ?", punto); return J({ ok: 1 }); } this.q.exec("INSERT OR REPLACE INTO avisos VALUES(?, ?)", punto, Date.now()); this.q.exec("DELETE FROM avisos WHERE punto NOT IN (SELECT punto FROM avisos ORDER BY desde DESC LIMIT 10)"); return J({ ok: 1 });
  }
  // El aviso va vacío (por él no pasa ningún dato): el celular despierta y pregunta aquí qué video quedó
  async manda() {
    const L = this.q.exec("SELECT punto FROM avisos").toArray(); if (!L.length) return; const o = await this.llave(), k = await crypto.subtle.importKey("jwk", o.s, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
    await Promise.all(L.map(async ({ punto }) => { try {
      const c = b64(txt(JSON.stringify({ typ: "JWT", alg: "ES256" }))) + "." + b64(txt(JSON.stringify({ aud: new URL(punto).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: "https://liga-reforma.ligas-tijuana.workers.dev" }))), f = b64(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, k, txt(c)));
      const r = await fetch(punto, { method: "POST", headers: { TTL: "86400", Urgency: "high", Authorization: `vapid t=${c}.${f}, k=${o.p}` } }); console.log("aviso", r.status); if (r.status === 404 || r.status === 410) this.q.exec("DELETE FROM avisos WHERE punto = ?", punto);
    } catch (e) { console.error("aviso", e.message); } }));
  }
}
