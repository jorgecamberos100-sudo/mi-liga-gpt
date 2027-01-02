// El Taller de Mi Liga: una página privada, solo para Metra. Escoge una IA, le pide un cambio y el cambio llega a la página de la liga.
// No se menciona ni se enlaza en la página ni en la app de la liga.
import { DurableObject } from "cloudflare:workers";
import { parse } from "acorn";
import pagina from "./pagina.html";
import { APP, TOPE, puedeCambiar, puedeLeer } from "./app.js";
import { Aviso, armaMas, armaPedido, elige, lee, pon } from "./texto.js";
import { GitHub, abre, huellaGit, manifiesto, sella } from "./github.js";
import { Accesos, json, leeCliente, puerta, revisa } from "./puerta.js";

const GALLETA = "__Host-taller", igual = (a, b) => { if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
const ABIERTA = /^\/(mcp|token|registro|autorizar|v1\/\w{1,40}|\.well-known\/[\w-]+(\/mcp)?)\/?$/;
const SEGURA = { "strict-transport-security": "max-age=63072000", "x-content-type-options": "nosniff", "referrer-policy": "strict-origin-when-cross-origin", "x-robots-tag": "noindex, nofollow", "x-frame-options": "DENY", "permissions-policy": "camera=(), microphone=(), geolocation=()", "cross-origin-opener-policy": "same-origin" };
const con = (r, h = {}) => { const s = new Response(r.body, r); for (const [k, v] of Object.entries({ ...SEGURA, ...h })) s.headers.set(k, v); return s; };
const CERRADO = `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Privado</title><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#060b2b;color:#fff;font:18px system-ui;text-align:center;padding:24px"><p>Esta página es privada. Ábrela con tu enlace completo.</p>`;
const ICONO = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#0018d6"/><path d="M0 352 256 236l256 116v160H0z" fill="#0a2fff"/><path d="M256 236v276M40 512l216-276 216 276" stroke="#fff" stroke-opacity=".28" stroke-width="8" fill="none"/><path d="M330 120a86 86 0 0 0-112 108L108 338a38 38 0 0 0 54 54l110-110a86 86 0 0 0 108-112l-54 54-44-12-12-44z" fill="#fff"/><circle cx="135" cy="365" r="13" fill="#ff6a00"/></svg>`;

export default {
  async fetch(req, env) {
    const u = new URL(req.url), T = env.TALLER.get(env.TALLER.idFromName("metra"));
    if (ABIERTA.test(u.pathname)) return con(await T.fetch(req));
    if (u.pathname === "/icono.svg") return con(new Response(ICONO, { headers: { "content-type": "image/svg+xml", "cache-control": "public, max-age=86400" } }));
    if (!env.CLAVE) return con(new Response(CERRADO, { status: 503, headers: { "content-type": "text/html; charset=utf-8" } }));
    const dada = u.searchParams.get("clave");
    if (dada !== null) { if (!igual(dada, env.CLAVE)) return con(new Response(CERRADO, { status: 401, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } })); return con(new Response(null, { status: 302, headers: { location: "/", "cache-control": "no-store", "set-cookie": `${GALLETA}=${env.CLAVE}; Path=/; Max-Age=31536000; Secure; HttpOnly; SameSite=Lax` } })); }
    const g = (req.headers.get("cookie") || "").split(/;\s*/).find((c) => c.startsWith(GALLETA + "=")); if (!g || !igual(g.slice(GALLETA.length + 1), env.CLAVE)) return con(new Response(CERRADO, { status: 401, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } }));
    if (u.pathname === "/app.webmanifest") return con(json({ name: "Taller de Mi Liga", short_name: "Taller", start_url: "/", display: "standalone", background_color: "#060b2b", theme_color: "#060b2b", lang: "es-MX", icons: [{ src: "/icono.svg", sizes: "any", type: "image/svg+xml", purpose: "any maskable" }] }, 200, { "content-type": "application/manifest+json" }));
    if (u.pathname.startsWith("/api/") || u.pathname.startsWith("/github/")) { const de = req.headers.get("origin"); if (req.method !== "GET" && (de === null ? req.headers.get("sec-fetch-site") !== "same-origin" : de !== u.origin)) return json({ error: "No permitido" }, 403); return con(await T.fetch(req)); }
    if (u.pathname !== "/") return con(new Response("No existe", { status: 404 }));
    const n = crypto.randomUUID().replace(/-/g, "");
    return con(new Response(pagina.replaceAll("NONCE", n), { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } }), { "content-security-policy": `default-src 'none'; script-src 'nonce-${n}'; style-src 'nonce-${n}'; img-src 'self' data:; connect-src 'self'; manifest-src 'self'; form-action https://github.com; base-uri 'none'; frame-ancestors 'none'` });
  },
};

const SECRETO = /sb_secret_[\w-]{8,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|\bsk-[A-Za-z0-9]{32,}|AIza[\w-]{35}|gh[pousr]_[A-Za-z0-9]{30,}|eyJ[\w-]{10,}\.eyJ[\w-]{10,}\./;
export class Taller extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.s = ctx.storage; this.q = ctx.storage.sql; this.gh = new GitHub(env.GITHUB_API); this.accesos = new Accesos(this.s); this.fila = Promise.resolve();
    this.q.exec("CREATE TABLE IF NOT EXISTS textos(sha TEXT PRIMARY KEY, t TEXT); CREATE TABLE IF NOT EXISTS cambios(id TEXT PRIMARY KEY, t INTEGER, quien TEXT, via TEXT, resumen TEXT, commit_ TEXT, archivos TEXT, estado TEXT, deshizo TEXT)");
  }
  turno(f) { const p = this.fila.then(f, f); this.fila = p.catch(() => {}); return p; } // los cambios, de uno en uno
  async pase() {
    if (this.p && this.p.vence > Date.now() + 12e4) return this.p.k; const g = await this.s.get("github"); if (!g?.instalacion) throw new Aviso("Falta conectar tu GitHub. Está en Conexiones.");
    try { const r = await this.gh.pase(g.id, await abre(this.env.SELLO, g.llave), g.instalacion); this.p = { k: r.token, vence: Date.parse(r.expires_at) || Date.now() + 3e6 }; return this.p.k; } catch (e) { if ([401, 403, 404].includes(e.estado)) throw new Aviso("GitHub ya no deja entrar al Taller. Vuelve a conectarlo en Conexiones."); throw e; }
  }
  async trae() { // el código de hoy: Map ruta -> texto. Solo baja lo que cambió.
    const p = await this.pase(), h = await this.gh.cabeza(p, APP.repo, APP.rama); if (this.hoy?.commit === h.commit) return this.hoy;
    const l = (await this.gh.arbol(p, APP.repo, h.arbol)).filter((x) => puedeLeer(x.path) && x.size < TOPE), tengo = new Set(this.q.exec("SELECT sha FROM textos").toArray().map((x) => x.sha)), faltan = [...new Set(l.map((x) => x.sha))].filter((x) => !tengo.has(x));
    for (const [s, t] of Object.entries(await this.gh.textos(p, APP.repo, faltan))) this.q.exec("INSERT OR REPLACE INTO textos VALUES(?,?)", s, t);
    const m = new Map(), shas = new Map(); for (const x of l) { const f = this.q.exec("SELECT t FROM textos WHERE sha=?", x.sha).toArray()[0]; if (f) { m.set(x.path, f.t); shas.set(x.path, x.sha); } } return (this.hoy = { ...h, m, shas });
  }
  async archivos() { return (await this.trae()).m; }
  revisa(ruta, t) {
    if (t.length > TOPE) throw new Aviso(`${ruta} quedaría demasiado grande.`); if (SECRETO.test(t)) throw new Aviso(`En ${ruta} viene algo que parece una clave. No se guarda.`);
    if (/\.js$/.test(ruta)) { try { parse(t, { ecmaVersion: "latest", sourceType: "module" }); } catch (e) { const r = e.pos ?? 0; throw new Aviso(`${ruta} quedaría con un error: ${String(e.message).replace(/\s*\(\d+:\d+\)$/, "")}, cerca de «${t.slice(Math.max(0, r - 60), r + 40).replace(/\s+/g, " ")}».`); } }
    if (/\.css$/.test(ruta)) { const x = t.replace(/\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, ""); if ((x.match(/{/g) || []).length !== (x.match(/}/g) || []).length) throw new Aviso(`En ${ruta} falta o sobra una llave { }.`); } if (/\.webmanifest$/.test(ruta)) { try { JSON.parse(t); } catch { throw new Aviso(`${ruta} quedaría con un error.`); } }
  }
  // Arma el resultado sin guardar nada: [{ ruta, texto, antes, tam }]
  async prepara(cambios) {
    if (!cambios?.length) throw new Aviso("No viene ningún cambio."); if (cambios.length > 40) throw new Aviso("Son demasiados pedazos de una vez."); const h = await this.trae(), nuevo = new Map();
    for (const c of cambios) {
      const r = String(c.archivo || "").trim(); if (!puedeCambiar(r)) throw new Aviso(`${r || "Ese archivo"} no se puede cambiar desde aquí.`); const hay = nuevo.get(r) ?? h.m.get(r);
      if (c.contenido != null) { if (hay != null) throw new Aviso(`${r} ya existe. Hay que cambiarlo por pedazos, no escribirlo entero.`); nuevo.set(r, c.contenido); } else { if (hay == null) throw new Aviso(`${r} no existe.`); nuevo.set(r, pon(hay, c.buscar, c.poner ?? "", r)); }
    }
    const l = []; for (const [ruta, texto] of nuevo) { const a = h.m.get(ruta); if (a === texto) continue; if (a && a.length > 1500 && texto.length < a.length * 0.6) throw new Aviso(`El cambio le quita casi la mitad a ${ruta}. Eso no se guarda: pide que cambie solo lo necesario.`); this.revisa(ruta, texto); l.push({ ruta, texto, antes: h.shas.get(ruta) || null, tam: texto.length - (a?.length || 0) }); }
    if (!l.length) throw new Aviso("Ese cambio ya estaba hecho: no hay nada que guardar."); return { h, l };
  }
  aplica({ quien, via, resumen, cambios }) {
    return this.turno(async () => {
      const { h, l } = await this.prepara(cambios), r = String(resumen || "").replace(/\s+/g, " ").trim().slice(0, 200) || "Cambio sin descripción"; let commit;
      try { commit = await this.gh.guarda(await this.pase(), APP.repo, APP.rama, h, l, `${r}\n\nPedido por Metra a ${quien}, desde el Taller.`, `${quien} (Taller)`); } catch (e) { this.hoy = null; if (e.estado === 422) throw new Aviso("Alguien más guardó un cambio al mismo tiempo. Inténtalo otra vez."); throw e; }
      return this.anota({ quien, via, resumen: r, commit, archivos: await Promise.all(l.map(async (x) => ({ ruta: x.ruta, antes: x.antes, despues: await huellaGit(x.texto) }))) });
    });
  }
  async anota(c) { this.hoy = null; const id = "t" + Date.now().toString(36); this.q.exec("INSERT INTO cambios VALUES(?,?,?,?,?,?,?,?,?)", id, Date.now(), c.quien, c.via, c.resumen, c.commit, JSON.stringify(c.archivos), "espera", c.deshizo || null); return { id, ...c }; }
  deshaz(id, quien, solo) {
    return this.turno(async () => {
      const c = this.q.exec("SELECT * FROM cambios WHERE id=?", String(id)).toArray()[0]; if (!c) throw new Aviso("No encontré ese cambio."); if (c.estado === "deshecho") throw new Aviso("Ese cambio ya estaba deshecho."); if (solo && c.quien !== solo) throw new Aviso("Ese cambio lo hizo alguien más: solo el dueño lo puede deshacer.");
      const h = await this.trae(), l = JSON.parse(c.archivos); for (const x of l) if ((h.shas.get(x.ruta) || null) !== x.despues) throw new Aviso(`Después de ese cambio, otro tocó lo mismo (${x.ruta}). Deshaz primero el más nuevo.`);
      const commit = await this.gh.guarda(await this.pase(), APP.repo, APP.rama, h, l.map((x) => ({ ruta: x.ruta, sha: x.antes })), `Deshacer: ${c.resumen}\n\nDesde el Taller. Regresa lo del cambio ${c.commit_.slice(0, 7)}.`, `${quien} (Taller)`);
      this.q.exec("UPDATE cambios SET estado='deshecho' WHERE id=?", c.id); return this.anota({ quien, via: "deshacer", resumen: `Deshacer: ${c.resumen}`, commit, archivos: l.map((x) => ({ ruta: x.ruta, antes: x.despues, despues: x.antes })), deshizo: c.id });
    });
  }
  async historia(n = 30) {
    const l = this.q.exec("SELECT * FROM cambios ORDER BY t DESC LIMIT ?", n).toArray(); let viva;
    for (const c of l.slice(0, 6)) if (["espera", "armando", "sin"].includes(c.estado) && Date.now() - c.t < 3 * 864e5) { try { const p = await this.pase(); viva ??= await this.publicada(); let x; if (viva && (await this.gh.lleva(p, APP.repo, c.commit_, viva))) { x = "listo"; await this.s.put("publica", true); } else { const e = await this.gh.armado(p, APP.repo, c.commit_); x = e === "fallo" ? "fallo" : e === "armando" || (e === "armado" && Date.now() - c.t < 9e5) ? "armando" : Date.now() - c.t > 6e5 ? "sin" : "espera"; } if (x !== c.estado) { this.q.exec("UPDATE cambios SET estado=? WHERE id=?", x, c.id); c.estado = x; } } catch { /* se intenta en la otra vuelta */ } }
    // si uno más nuevo ya salió, los de antes también
    const k = l.findIndex((c) => c.estado === "listo"); if (k >= 0) for (const c of l.slice(k + 1)) if (["espera", "armando", "sin", "fallo"].includes(c.estado)) { c.estado = "listo"; this.q.exec("UPDATE cambios SET estado='listo' WHERE id=?", c.id); }
    return l.map((c) => ({ id: c.id, t: c.t, quien: c.quien, via: c.via, resumen: c.resumen, estado: c.estado, archivos: JSON.parse(c.archivos), esDeshacer: !!c.deshizo }));
  }

  async cerrado(ya) { if (!ya) return false; if (this.cierre?.si || (this.cierre && Date.now() - this.cierre.t < 5e3)) return this.cierre.si; try { this.cierre = { si: await this.gh.privado(await this.pase(), APP.repo), t: Date.now() }; } catch { this.cierre = { si: false, t: Date.now() }; } return this.cierre.si; }
  async publicada() { try { const r = await fetch((this.env.PAGINA || APP.pagina) + "version.json?" + Date.now(), { cf: { cacheTtl: 0 } }), x = r.ok ? await r.json() : {}; return /^[0-9a-f]{40}$/.test(x.cambio) ? x.cambio : ""; } catch { return ""; } }
  async fetch(req) {
    const u = new URL(req.url), P = u.pathname;
    try {
      if (P === "/github/vuelta") return await this.vuelta(u); if (P === "/github/instalada") { const g = await this.s.get("github"), i = u.searchParams.get("installation_id"); if (g && /^\d+$/.test(i || "")) { await this.s.put("github", { ...g, instalacion: i }); this.p = this.hoy = null; } return ve("/?github=listo"); }
      if (!P.startsWith("/api/")) return await puerta(req, u, this);
      const d = req.method === "POST" ? await req.json() : {}, que = P.slice(5); if (!Object.hasOwn(API, que) || (API[que].m || "POST") !== req.method) return json({ error: "No existe" }, 404); return json(await API[que].f(this, d, u));
    } catch (e) { if (e instanceof Aviso) return json({ error: e.message }, 400); console.error("taller", e?.estado, e?.message); return json({ error: "No se pudo en este momento. Inténtalo otra vez." }, 502); }
  }
  async vuelta(u) {
    const e = await this.s.get("estado"); if (!e || e.vence < Date.now() || u.searchParams.get("state") !== e.k) return ve("/?github=vencido"); await this.s.delete("estado"); const r = await this.gh.canjea(u.searchParams.get("code") || "");
    await this.s.put("github", { id: r.id, nombre: r.name, slug: r.slug, llave: await sella(this.env.SELLO, r.pem), instalacion: null }); return ve(`https://github.com/apps/${encodeURIComponent(r.slug)}/installations/new`);
  }
}
const ve = (a) => new Response(null, { status: 302, headers: { location: a, "cache-control": "no-store" } });
const nom = (s) => String(s || "").replace(/[\u0000-\u001f<>@]/g, " ").replace(/\s+/g, " ").trim().slice(0, 40);
const API = {
  hola: { m: "GET", f: async (T, d, u) => { const g = await T.s.get("github"); if (g?.instalacion) T.ctx.waitUntil(T.trae().catch(() => {})); return { app: APP.corto, pagina: APP.pagina, repo: APP.repo, puerta: u.origin + "/mcp", github: !!g?.instalacion, publica: !!(await T.s.get("publica")), cerrado: await T.cerrado(!!g?.instalacion), ias: (await T.s.get("ias")) || [], ultima: (await T.s.get("ultima")) || "", agentes: await T.accesos.lista() }; } },
  historia: { m: "GET", f: async (T) => ({ cambios: await T.historia() }) },
  ia: { f: async (T, d) => { const n = nom(d.nombre), l = ((await T.s.get("ias")) || []).filter((x) => x.toLowerCase() !== n.toLowerCase()); if (!n) throw new Aviso("Escribe cómo se llama."); if (!d.quitar) l.push(n); await T.s.put("ias", l.slice(-20)); return { ias: l.slice(-20) }; } },
  pedido: { f: async (T, d) => { const p = String(d.pedido || "").trim().slice(0, 4000); if (p.length < 6) throw new Aviso("Escribe qué quieres cambiar."); await T.s.put("ultima", nom(d.ia)); const A = new Map([...(await T.archivos())].filter(([r]) => puedeCambiar(r))), rutas = elige(p, A); return { texto: armaPedido({ app: APP, pedido: p, archivos: A, rutas }), rutas }; } },
  lee: { f: async (T, d) => { const r = lee(String(d.texto || "").slice(0, 1e6)); if (r.pide.length && !r.cambios.length) return { mas: armaMas({ pide: r.pide, archivos: await T.archivos() }), pide: r.pide.length }; if (r.mal.length) throw new Aviso(r.mal.join(" ")); if (!r.cambios.length) return { nada: true }; const { l } = await T.prepara(r.cambios); return { resumen: r.resumen || "Cambio sin descripción", archivos: l.map((x) => ({ ruta: x.ruta, nuevo: !x.antes, tam: x.tam })) }; } },
  publica: { f: async (T, d) => { const r = lee(String(d.texto || "").slice(0, 1e6)); if (r.mal.length) throw new Aviso(r.mal.join(" ")); const c = await T.aplica({ quien: nom(d.ia) || "Otra IA", via: "pegar", resumen: r.resumen, cambios: r.cambios }); return { id: c.id, resumen: c.resumen }; } },
  // Un cambio que no se ve (un renglón en docs/), para comprobar el camino completo hasta la página
  prueba: { f: async (T) => { const r = "docs/PRUEBA-DE-PUBLICACION.md", n = `Última prueba de que un cambio llega solo a la página: ${new Date().toISOString()}\n`, A = await T.archivos(), c = await T.aplica({ quien: "Metra", via: "prueba", resumen: "Prueba de publicación", cambios: [A.has(r) ? { archivo: r, buscar: A.get(r), poner: n } : { archivo: r, contenido: n }] }); return { id: c.id }; } },
  deshaz: { f: async (T, d) => { const c = await T.deshaz(d.id, "Metra"); return { id: c.id }; } },
  agente: { f: async (T, d) => { if (["prender", "apagar", "quitar"].includes(d.que)) await T.accesos.mueve(String(d.id), d.que); return { agentes: await T.accesos.lista() }; } },
  llave: { f: async (T, d) => ({ llave: await T.accesos.llave(d.nombre), agentes: await T.accesos.lista() }) },
  permiso: { f: async (T, d) => { const mal = revisa(d.p || {}); if (mal) throw new Aviso(mal); return { dice: leeCliente(d.p.client_id).n, sitio: new URL(d.p.redirect_uri).hostname }; } },
  permitir: { f: async (T, d, u) => ({ ir: d.si ? await T.accesos.permitir(d.p, d.nombre, u.origin) : T.accesos.regresa(d.p, u.origin, "error", "access_denied") }) },
  github: { f: async (T, d, u) => { const k = crypto.randomUUID(); await T.s.put("estado", { k, vence: Date.now() + 9e5 }); return { a: "https://github.com/settings/apps/new?state=" + k, manifiesto: JSON.stringify(manifiesto(u.origin)) }; } },
};
