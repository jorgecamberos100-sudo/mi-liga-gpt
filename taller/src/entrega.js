// La entrega: GitHub arma la página en cada cambio y la trae aquí; de aquí pasa al KV que lee la página de la liga (cloudflare/publicado.js).
// Sin llaves guardadas en ningún lado: cada trabajo de GitHub trae una identidad firmada por GitHub que dura minutos (OIDC).
// Solo se acepta si la firmó GitHub, para esta dirección, desde este repositorio, esta rama y este archivo de trabajo.
import { APP } from "./app.js";
import { Aviso } from "./texto.js";
const EMISOR = "https://token.actions.githubusercontent.com", TRABAJO = ".github/workflows/cloudflare.yml", MAX = 25 * 1024 * 1024, VIVE = 30 * 60e3, H32 = /^[0-9a-f]{32}$/;
const de64 = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)), lee64 = (s) => JSON.parse(new TextDecoder().decode(de64(s))), te = new TextEncoder();
const json = (x, s = 200) => new Response(JSON.stringify(x), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store" } });
// Piezas de armado/ con su huella en el nombre: las de versiones pasadas se siguen sirviendo, para quien tiene la página abierta de antes
const CON_HUELLA = /^armado\/.+-[A-Z0-9]{8}\.js$/;
export const huella = async (b) => { const c = te.encode(`blob ${b.byteLength}\0`), x = new Uint8Array(c.length + b.byteLength); x.set(c); x.set(new Uint8Array(b), c.length); return [...new Uint8Array(await crypto.subtle.digest("SHA-1", x))].map((y) => y.toString(16).padStart(2, "0")).join("").slice(0, 32); };
let llaves = null, pedidas = 0;
async function llave(emisor, kid) { if (!llaves?.[kid] && Date.now() - pedidas > 3e4) { pedidas = Date.now(); const r = await fetch(emisor + "/.well-known/jwks"); if (r.ok) llaves = Object.fromEntries((await r.json()).keys.map((k) => [k.kid, k])); } return llaves?.[kid]; }
export async function identidad(req, aca, emisor = EMISOR) {
  const t = (req.headers.get("authorization") || "").replace(/^Bearer /, "").split("."); if (t.length !== 3) return null;
  try {
    const c = lee64(t[0]), d = lee64(t[1]), s = Date.now() / 1000; if (c.alg !== "RS256" || typeof c.kid !== "string") return null; const j = await llave(emisor, c.kid); if (!j || j.kty !== "RSA") return null;
    const k = await crypto.subtle.importKey("jwk", { kty: j.kty, n: j.n, e: j.e }, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]); if (!(await crypto.subtle.verify("RSASSA-PKCS1-v1_5", k, de64(t[2]), te.encode(t[0] + "." + t[1])))) return null;
    const rama = "refs/heads/" + APP.rama;
    return d.iss === emisor && d.aud === aca + "/entrega" && d.exp > s && !(d.nbf > s + 60) && String(d.repository_id) === APP.repoId && String(d.repository_owner_id) === APP.duenoId && d.ref === rama && d.workflow_ref === `${APP.repo}/${TRABAJO}@${rama}` && ["push", "workflow_dispatch"].includes(d.event_name) && d.runner_environment === "github-hosted" && /^[0-9a-f]{40}$/.test(d.sha) ? { commit: d.sha, vuelta: +d.run_number } : null;
  } catch { return null; }
}
const sirve = (x) => Array.isArray(x) && x.length === 3 && typeof x[0] === "string" && x[0].length < 400 && !/^\/|\.\.|\\|[\u0000-\u001f]/.test(x[0]) && H32.test(x[1]) && Number.isInteger(x[2]) && x[2] >= 0 && x[2] <= MAX;

export class Entrega {
  constructor(s, kv) { this.s = s; this.q = s.sql; this.kv = kv; this.q.exec("CREATE TABLE IF NOT EXISTS piezas(h TEXT PRIMARY KEY, t INTEGER); CREATE TABLE IF NOT EXISTS entregas(commit_ TEXT PRIMARY KEY, estado TEXT, t INTEGER, vuelta INTEGER, usa TEXT)"); }
  marca(c, estado, usa = "[]") { this.q.exec("INSERT INTO entregas VALUES(?,?,?,?,?) ON CONFLICT(commit_) DO UPDATE SET estado=excluded.estado, t=excluded.t, vuelta=excluded.vuelta, usa=CASE WHEN excluded.usa='[]' THEN usa ELSE excluded.usa END", c.commit, estado, Date.now(), c.vuelta, usa); }
  estado(commit) { return this.q.exec("SELECT estado FROM entregas WHERE commit_=?", commit).toArray()[0]?.estado || null; }
  ultima() { return this.q.exec("SELECT commit_ c, vuelta v FROM entregas WHERE estado='listo' ORDER BY vuelta DESC LIMIT 1").toArray()[0]; }
  async atiende(req, u, emisor) {
    const que = u.pathname.slice("/entrega/".length); if (req.method !== "POST") return json({ error: "No existe" }, 404);
    if (que.startsWith("pieza/")) return this.pieza(req, que.slice(6)); if (que === "termina") return this.termina(req);
    const c = await identidad(req, u.origin, emisor); if (!c) return json({ error: "No permitido" }, 403);
    if (que === "avisa") { if (this.estado(c.commit) !== "listo") this.marca(c, "armando"); return json({}); } if (que === "falla") { if (this.estado(c.commit) !== "listo") this.marca(c, "fallo"); return json({}); }
    // Las dos piezas de servidor (la que protege la página y este Taller) solo se dejan guardadas: instalarlas es aparte y a mano
    const sv = /^servidor\/(liga-reforma|taller-liga)$/.exec(que)?.[1]; if (sv) { const b = await req.text(); if (b.length < 500 || b.length > 3e6) throw new Aviso("Esa pieza no sirve."); const v = await huella(te.encode(b)), ya = await this.s.get("srv:" + sv); if (ya !== v) { await this.kv.put("srv:" + sv, b, { metadata: { commit: c.commit, huella: v } }); await this.s.put("srv:" + sv, v); } return json({ huella: v }); }
    if (que !== "empieza") return json({ error: "No existe" }, 404);
    const a = (await req.json()).arbol; if (!Array.isArray(a) || a.length > 6000 || !a.every(sirve)) throw new Aviso("La lista de archivos no sirve."); const r = new Map(a.map((x) => [x[0], x[1]])), base = await this.base();
    for (const f of ["index.html", "sw.js", "version.json"]) if (!r.has(f)) throw new Aviso("Falta " + f + ": no se publica."); let quita = Object.keys(base).filter((f) => !r.has(f)); if (quita.length > Object.keys(base).length * 0.3) throw new Aviso("Faltan demasiados archivos: no se publica.");
    if (r.get("version.json") !== (await huella(te.encode(JSON.stringify({ cambio: c.commit }))))) throw new Aviso("version.json no es de este cambio.");
    quita = quita.filter((f) => !CON_HUELLA.test(f)); const antes = (await this.kv.get("hoy", "json"))?.cambia || {};
    const cambia = Object.fromEntries([...r].filter(([f, h]) => base[f] !== h)), tengo = new Set(this.q.exec("SELECT h FROM piezas").toArray().map((x) => x.h)), faltan = [...new Set(Object.values(cambia))].filter((h) => !tengo.has(h));
    for (const [f, h] of Object.entries(antes).filter(([f, h]) => CON_HUELLA.test(f) && !r.has(f) && tengo.has(h)).slice(0, 150)) cambia[f] = h;
    const boleto = crypto.randomUUID() + crypto.randomUUID(); await this.s.put("entrega", { boleto, ...c, cambia, quita, vence: Date.now() + VIVE }); this.marca(c, "armando"); return json({ boleto, faltan, cambian: Object.keys(cambia).length, quita: quita.length });
  }
  async base() { return (await this.kv.get("base", "json")) || {}; }
  async abierta(req) { const e = await this.s.get("entrega"), b = req.headers.get("x-boleto") || ""; return e && e.vence > Date.now() && b.length === e.boleto.length && b === e.boleto ? e : null; }
  async pieza(req, h) {
    const e = await this.abierta(req); if (!e || !H32.test(h) || !Object.values(e.cambia).includes(h)) return json({ error: "No permitido" }, 403);
    const b = await req.arrayBuffer(); if (b.byteLength > MAX || (await huella(b)) !== h) throw new Aviso("Ese archivo llegó incompleto."); await this.kv.put("b:" + h, b); this.q.exec("INSERT OR REPLACE INTO piezas VALUES(?,?)", h, Date.now()); return json({});
  }
  async termina(req) {
    const e = await this.abierta(req); if (!e) return json({ error: "No permitido" }, 403); const tengo = new Set(this.q.exec("SELECT h FROM piezas").toArray().map((x) => x.h)), usa = [...new Set(Object.values(e.cambia))]; if (usa.some((h) => !tengo.has(h))) throw new Aviso("Faltan archivos por llegar.");
    if ((this.ultima()?.v || 0) > e.vuelta) { await this.s.delete("entrega"); return json({ viejo: true }); } // ya salió uno más nuevo
    await this.kv.put("hoy", JSON.stringify({ commit: e.commit, t: Date.now(), cambia: e.cambia, quita: e.quita })); this.marca(e, "listo", JSON.stringify(usa)); await this.s.delete("entrega"); await this.limpia(); return json({ listo: true });
  }
  // Se guardan las piezas de las últimas 10 entregas; lo demás se borra, para no llenar el espacio gratis
  async limpia() { const vivas = new Set(this.q.exec("SELECT usa FROM entregas WHERE estado='listo' ORDER BY vuelta DESC LIMIT 10").toArray().flatMap((x) => JSON.parse(x.usa))); for (const { h } of this.q.exec("SELECT h FROM piezas WHERE t < ?", Date.now() - 864e5).toArray().filter((x) => !vivas.has(x.h)).slice(0, 200)) { await this.kv.delete("b:" + h); this.q.exec("DELETE FROM piezas WHERE h=?", h); } }
}
