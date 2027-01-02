// Un GitHub de mentiras sobre una copia local del repositorio, para probar el Taller completo sin tocar el de verdad.
import http from "node:http"; import { execFileSync } from "node:child_process"; import { generateKeyPairSync, createVerify } from "node:crypto";
const [, , G, PUERTO = "4200"] = process.argv, git = (a, i) => execFileSync("git", ["-C", G, ...a], { input: i, maxBuffer: 1e9 }), g = (...a) => git(a).toString().trim();
const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 }), pem = privateKey.export({ type: "pkcs1", format: "pem" }); const guardados = {}; for (const l of git(["ls-tree", "-r", "-l", "claude/cloudflare"]).toString().split("\n")) { const m = l.match(/blob (\w+) +(\d+)\t((app|styles|piezas|docs)\/|[\w-]+\.(html|md))/); if (m && +m[2] < 260000) guardados[m[1]] = git(["cat-file", "blob", m[1]]).toString(); }
let salida = "success", visto = 0, cerrado = 0; const viva = g("rev-parse", "claude/cloudflare");
http.createServer(async (q, r) => {
  let c = ""; for await (const x of q) c += x; const u = new URL(q.url, "http://x"), P = u.pathname, d = c ? JSON.parse(c) : {}, da = (o, s = 200) => { r.writeHead(s, { "content-type": "application/json" }); r.end(JSON.stringify(o)); }, R = "/repos/jorgecamberos100-sudo/mi-liga-gpt", A = (q.headers.authorization || "").replace("Bearer ", ""); visto++;
  try {
    if (P === "/_salida") { salida = u.searchParams.get("s"); return da({}); } if (P === "/_visto") { const v = visto; visto = 0; return da({ v }); }
    if (/^\/app-manifests\//.test(P)) return da({ id: 77, slug: "taller-prueba", name: "Taller", pem }, 201);
    if (/access_tokens$/.test(P)) { const [a, b, s] = A.split("."), v = createVerify("RSA-SHA256"); v.update(a + "." + b); if (!v.verify(publicKey, Buffer.from(s, "base64url"))) return da({ message: "firma" }, 401); return da({ token: "pase", expires_at: new Date(Date.now() + 36e5).toISOString() }, 201); }
    if (P === "/version.json") return da({ cambio: salida === "success" ? g("rev-parse", "claude/cloudflare") : viva }); if (P === "/_cierra") { cerrado = 1; return da({}); }
    if (A !== "pase") return da({ message: "sin pase" }, 401); if (P === R) return da({ private: !!cerrado });
    if (P.startsWith(R + "/git/ref/heads/")) return da({ object: { sha: g("rev-parse", P.slice((R + "/git/ref/").length)) } });
    if (q.method === "PATCH") { const rama = P.slice((R + "/git/refs/heads/").length); if (g("rev-parse", d.sha + "^") !== g("rev-parse", "heads/" + rama)) return da({ message: "no ff" }, 422); g("update-ref", "refs/heads/" + rama, d.sha); return da({}); }
    if (q.method === "POST" && P === R + "/git/commits") return da({ sha: git(["-c", "user.name=" + d.author.name, "-c", "user.email=" + d.author.email, "commit-tree", d.tree, "-p", d.parents[0], "-F", "-"], d.message).toString().trim() }, 201);
    if (P.startsWith(R + "/git/commits/")) { const s = P.split("/").pop(); return da({ tree: { sha: g("rev-parse", s + "^{tree}") } }); }
    if (q.method === "POST" && P === R + "/git/trees") { const env = { ...process.env, GIT_INDEX_FILE: "/tmp/ix" + process.pid }, x = (a, i) => execFileSync("git", ["-C", G, ...a], { input: i, env }).toString().trim(); x(["read-tree", d.base_tree]); for (const t of d.tree) { if (t.sha === null) x(["update-index", "--index-info"], `0 ${"0".repeat(40)}\t${t.path}\n`); else x(["update-index", "--add", "--cacheinfo", `100644,${t.sha || x(["hash-object", "-w", "--stdin"], t.content)},${t.path}`]); } return da({ sha: x(["write-tree"]) }, 201); }
    if (P.startsWith(R + "/git/trees/")) return da({ tree: git(["ls-tree", "-r", "-l", "-z", P.split("/").pop()]).toString().split("\0").filter(Boolean).map((l) => { const [m, p] = l.split("\t"), [mode, type, sha, size] = m.split(/\s+/); return { path: p, mode, type, sha, size: +size }; }) });
    if (P === "/graphql") { const o = {}; for (const [, k, s] of d.query.matchAll(/(a\d+):object\(oid:"(\w+)"\)/g)) o[k] = { text: (guardados[s] ??= git(["cat-file", "blob", s]).toString()), isTruncated: false }; return da({ data: { repository: o } }); }
    if (P.startsWith(R + "/compare/")) { const [a, b] = P.split("/").pop().split("..."); let s = "behind"; try { g("merge-base", "--is-ancestor", a, b); s = "ahead"; } catch {} return da({ status: s }); }
    if (/check-runs$/.test(P)) return da({ check_runs: salida === "nada" ? [] : [{ name: "Workers Builds: liga-reforma", status: salida === "va" ? "in_progress" : "completed", conclusion: salida, app: { slug: "cloudflare-workers-and-pages" } }] });
    da({ message: "no sé " + q.method + " " + P }, 404);
  } catch (e) { console.error(e.message); da({ message: String(e.message) }, 500); }
}).listen(+PUERTO, () => console.log("github falso en " + PUERTO));
