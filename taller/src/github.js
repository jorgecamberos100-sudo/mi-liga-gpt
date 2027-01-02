// El permiso de GitHub del Taller: una app propia de Metra, que solo entra al repositorio que él marque y solo puede leer y guardar código.
// Su llave se guarda cifrada en el Taller (SELLO) y nunca sale: con ella se piden pases que duran una hora.
const te = new TextEncoder(), b64u = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""), de64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const llaveSello = async (s) => crypto.subtle.importKey("raw", await crypto.subtle.digest("SHA-256", te.encode(s)), "AES-GCM", false, ["encrypt", "decrypt"]);
export async function sella(sello, texto) { const iv = crypto.getRandomValues(new Uint8Array(12)); return b64u(iv) + "." + b64u(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await llaveSello(sello), te.encode(texto))); }
export async function abre(sello, s) { const [a, b] = s.split(".").map((x) => de64(x.replace(/-/g, "+").replace(/_/g, "/"))); return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: a }, await llaveSello(sello), b)); }
// GitHub entrega la llave en formato PKCS#1; el navegador y Cloudflare piden PKCS#8: se envuelve.
const largo = (n) => (n < 128 ? [n] : n < 256 ? [0x81, n] : [0x82, n >> 8, n & 255]);
function pkcs8(pem) { const d = de64(pem.replace(/-----[^-]+-----|\s/g, "")); if (!/RSA PRIVATE/.test(pem)) return d; const dentro = [2, 1, 0, 48, 13, 6, 9, 42, 134, 72, 134, 247, 13, 1, 1, 1, 5, 0, 4, ...largo(d.length)]; return new Uint8Array([48, ...largo(dentro.length + d.length), ...dentro, ...d]); }
export async function firma(id, pem) {
  const k = await crypto.subtle.importKey("pkcs8", pkcs8(pem), { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]), s = Math.floor(Date.now() / 1000);
  const c = b64u(te.encode('{"alg":"RS256","typ":"JWT"}')) + "." + b64u(te.encode(JSON.stringify({ iat: s - 60, exp: s + 540, iss: String(id) }))); return c + "." + b64u(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", k, te.encode(c)));
}
export const huellaGit = async (t) => { const b = te.encode(t), h = te.encode(`blob ${b.length}\0`), x = new Uint8Array(h.length + b.length); x.set(h); x.set(b, h.length); return [...new Uint8Array(await crypto.subtle.digest("SHA-1", x))].map((y) => y.toString(16).padStart(2, "0")).join(""); };
export const manifiesto = (aca) => ({ name: "Taller de Metra " + crypto.randomUUID().slice(0, 5), url: aca, description: "Guarda en mi repositorio los cambios que pido a mis IA.", public: false, redirect_url: aca + "/github/vuelta", setup_url: aca + "/github/instalada", setup_on_update: true, hook_attributes: { url: aca + "/nada", active: false }, default_permissions: { contents: "write", checks: "read", metadata: "read" }, default_events: [] });

export class GitHub {
  constructor(base = "https://api.github.com") { this.base = base; }
  async pide(pase, ruta, o = {}) {
    const r = await fetch(this.base + ruta, { method: o.m || (o.d ? "POST" : "GET"), headers: { accept: "application/vnd.github+json", "user-agent": "taller-liga", "x-github-api-version": "2022-11-28", ...(pase && { authorization: "Bearer " + pase }), ...(o.d && { "content-type": "application/json" }) }, body: o.d && JSON.stringify(o.d) });
    const x = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(x.message || "GitHub contestó " + r.status), { estado: r.status }); return x;
  }
  canjea(codigo) { return this.pide("", `/app-manifests/${encodeURIComponent(codigo)}/conversions`, { m: "POST" }); }
  async pase(id, pem, instalacion) { const j = await firma(id, pem); return this.pide(j, `/app/installations/${instalacion}/access_tokens`, { m: "POST" }); }
  async cabeza(p, repo, rama) { const r = await this.pide(p, `/repos/${repo}/git/ref/heads/${rama}`), c = await this.pide(p, `/repos/${repo}/git/commits/${r.object.sha}`); return { commit: r.object.sha, arbol: c.tree.sha }; }
  async arbol(p, repo, sha) { const t = await this.pide(p, `/repos/${repo}/git/trees/${sha}?recursive=1`); if (t.truncated) throw new Error("árbol incompleto"); return t.tree.filter((x) => x.type === "blob" && x.mode !== "120000"); }
  // Muchos archivos de una vez: el plan gratis de Cloudflare deja 50 pedidos por vuelta
  async textos(p, repo, shas) {
    const [o, n] = repo.split("/"), sale = {};
    for (let i = 0; i < shas.length; i += 40) { const l = shas.slice(i, i + 40), d = await this.pide(p, "/graphql", { d: { query: `query($o:String!,$n:String!){repository(owner:$o,name:$n){${l.map((s, k) => `a${k}:object(oid:"${s}"){...on Blob{text isTruncated}}`).join(" ")}}}`, variables: { o, n } } }); if (!d.data?.repository) throw new Error("GitHub no entregó los archivos"); l.forEach((s, k) => { const b = d.data.repository["a" + k]; if (b && b.text != null && !b.isTruncated) sale[s] = b.text; }); }
    return sale;
  }
  async guarda(p, repo, rama, base, lista, mensaje, quien) {
    const t = await this.pide(p, `/repos/${repo}/git/trees`, { d: { base_tree: base.arbol, tree: lista.map((x) => (x.texto == null ? { path: x.ruta, mode: "100644", type: "blob", sha: x.sha || null } : { path: x.ruta, mode: "100644", type: "blob", content: x.texto })) } });
    const c = await this.pide(p, `/repos/${repo}/git/commits`, { d: { message: mensaje, tree: t.sha, parents: [base.commit], author: { name: quien, email: "taller@users.noreply.github.com", date: new Date().toISOString() } } });
    await this.pide(p, `/repos/${repo}/git/refs/heads/${rama}`, { m: "PATCH", d: { sha: c.sha, force: false } }); return c.sha;
  }
  async lleva(p, repo, commit, publicado) { if (commit === publicado) return true; try { const x = await this.pide(p, `/repos/${repo}/compare/${commit}...${publicado}?per_page=1`); return x.status === "ahead" || x.status === "identical"; } catch { return false; } } // ¿lo publicado ya trae ese cambio?
  async privado(p, repo) { return (await this.pide(p, `/repos/${repo}`)).private === true; }
  async armado(p, repo, commit) {
    const l = (await this.pide(p, `/repos/${repo}/commits/${commit}/check-runs?per_page=100`)).check_runs.filter((x) => /^Workers Builds/i.test(x.name) || x.app?.slug === "cloudflare-workers-and-pages");
    if (!l.length) return null; const x = l.find((y) => /liga-reforma/.test(y.name)) || l[0]; return x.status !== "completed" ? "armando" : ["success", "neutral"].includes(x.conclusion) ? "armado" : x.conclusion === "cancelled" || x.conclusion === "skipped" ? "saltado" : "fallo";
  }
}
