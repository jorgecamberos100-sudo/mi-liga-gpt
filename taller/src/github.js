// El permiso de GitHub del Taller: una llave que Metra crea una vez, que solo entra a este repositorio y solo puede leer y guardar código.
// Se guarda cifrada en el Taller (SELLO) y nunca regresa a la pantalla.
const te = new TextEncoder(), b64u = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""), de64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const llaveSello = async (s) => crypto.subtle.importKey("raw", await crypto.subtle.digest("SHA-256", te.encode(s)), "AES-GCM", false, ["encrypt", "decrypt"]);
export async function sella(sello, texto) { const iv = crypto.getRandomValues(new Uint8Array(12)); return b64u(iv) + "." + b64u(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await llaveSello(sello), te.encode(texto))); }
export async function abre(sello, s) { const [a, b] = s.split(".").map((x) => de64(x.replace(/-/g, "+").replace(/_/g, "/"))); return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: a }, await llaveSello(sello), b)); }
export const huellaGit = async (t) => { const b = te.encode(t), h = te.encode(`blob ${b.length}\0`), x = new Uint8Array(h.length + b.length); x.set(h); x.set(b, h.length); return [...new Uint8Array(await crypto.subtle.digest("SHA-1", x))].map((y) => y.toString(16).padStart(2, "0")).join(""); };
// La página de GitHub para crear la llave, ya llenada: falta escoger el repositorio y tocar Generate token.
export const creaLlave = (repo) => "https://github.com/settings/personal-access-tokens/new?" + new URLSearchParams({ name: "Taller Liga Reforma", description: "Guarda los cambios que pido en mi Taller.", target_name: repo.split("/")[0], expires_in: "none", contents: "write" });

export class GitHub {
  constructor(base = "https://api.github.com") { this.base = base; }
  async pide(pase, ruta, o = {}) {
    const r = await fetch(this.base + ruta, { method: o.m || (o.d ? "POST" : "GET"), headers: { accept: "application/vnd.github+json", "user-agent": "taller-liga", "x-github-api-version": "2022-11-28", ...(pase && { authorization: "Bearer " + pase }), ...(o.d && { "content-type": "application/json" }) }, body: o.d && JSON.stringify(o.d) });
    const x = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(x.message || "GitHub contestó " + r.status), { estado: r.status }); return x;
  }
  // ¿La llave sirve, y solo para lo que debe? Guardar un pedacito suelto comprueba que puede escribir, sin tocar ninguna rama.
  async prueba(p, repo) {
    try { await this.pide(p, `/repos/${repo}/git/ref/heads/claude/cloudflare`); } catch (e) { if (e.estado === 401) return "GitHub no reconoce esa llave. Cópiala otra vez, completa."; if ([403, 404].includes(e.estado)) return "Esa llave no entra a mi-liga-gpt. Crea otra y escoge ese repositorio."; throw e; }
    try { await this.pide(p, `/repos/${repo}/git/blobs`, { d: { content: "hola", encoding: "utf-8" } }); } catch (e) { if ([403, 404].includes(e.estado)) return "Esa llave no entra a mi-liga-gpt para guardar. Crea otra y escoge solo ese repositorio."; throw e; }
    const l = await this.pide(p, "/user/repos?visibility=private&per_page=100").catch(() => []); return Array.isArray(l) && l.some((x) => x.full_name?.toLowerCase() !== repo.toLowerCase()) ? "Esa llave entra a más repositorios. Crea otra y escoge solo mi-liga-gpt." : "";
  }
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
  async escondido(repo) { try { await this.pide("", `/repos/${repo}`); return false; } catch (e) { return e.estado === 404; } } // sin llave: si nadie lo ve, está cerrado
  async privado(p, repo) { return (await this.pide(p, `/repos/${repo}`)).private === true; }
}
