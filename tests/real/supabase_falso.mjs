// Cliente de Supabase de mentiras para las pruebas: la app habla con él como con el de verdad y él ejecuta en el PostgreSQL temporal
// con el rol y la cuenta de quien "entró", así que los permisos que se prueban son los de la base.
import { spawnSync } from "node:child_process";
const PUERTO = process.env.PUERTO_PRUEBA || "5435", lit = (v) => (v === null || v === undefined ? "null" : typeof v === "number" || typeof v === "boolean" ? String(v) : "'" + (typeof v === "string" ? v : JSON.stringify(v)).replace(/'/g, "''") + "'");
const arr = (v) => (v.length ? "array[" + v.map(lit).join(",") + "]::text[]" : "'{}'::text[]");
export const sesion = { uid: null, emails: new Map() };
export function psql(sql, duenio) {
  const pre = duenio ? "" : sesion.uid ? `set role authenticated; set request.uid='${sesion.uid}';` : "set role anon;";
  const r = spawnSync("psql", ["-h", "/var/tmp", "-p", PUERTO, "-U", "postgres", "-d", "t", "-v", "ON_ERROR_STOP=1", "-q", "-t", "-A"], { input: pre + "\n" + sql, encoding: "utf8" });
  return r.status === 0 ? { out: r.stdout.trim() } : { err: r.stderr.trim() };
}
const res = (r) => (r.err ? { data: null, error: { message: r.err } } : { data: r.out ? JSON.parse(r.out) : null, error: null });
let firmas = null;
function tipos(fn) { // argumentos de cada función, como los conoce la base
  firmas = firmas || JSON.parse(psql("select json_agg(json_build_object('f', proname, 'a', proargnames[1:pronargs], 't', (select array_agg(format_type(x, null) order by o) from unnest(proargtypes) with ordinality z(x, o)), 's', proretset, 'v', prorettype = 'void'::regtype, 'r', format_type(prorettype, null))) from pg_proc where pronamespace = 'public'::regnamespace", true).out);
  return firmas.filter((x) => x.f === fn);
}
class Q {
  constructor(t) { this.t = t; this.w = []; this.o = []; this.op = "select"; this.c = "*"; }
  select(c) { if (this.op === "select") this.c = c || "*"; return this; }
  eq(k, v) { this.w.push(`${k} = ${lit(v)}`); return this; } neq(k, v) { this.w.push(`${k} <> ${lit(v)}`); return this; }
  in(k, v) { this.w.push(v.length ? `${k} in (${v.map(lit)})` : "false"); return this; }
  order(k, { ascending = true, nullsFirst } = {}) { this.o.push(`${k} ${ascending ? "asc" : "desc"}${nullsFirst === false ? " nulls last" : ""}`); return this; }
  limit(n) { this.l = n; return this; } maybeSingle() { this.uno = true; return this; }
  insert(r) { this.op = "insert"; this.r = [].concat(r); return this; } upsert(r, { onConflict }) { this.op = "insert"; this.r = [].concat(r); this.k = onConflict; return this; }
  update(r) { this.op = "update"; this.r = r; return this; } delete() { this.op = "delete"; return this; }
  then(ok, no) {
    const w = this.w.length ? " where " + this.w.join(" and ") : "", T = "public." + this.t, val = (v) => (Array.isArray(v) ? arr(v) : lit(v)); let s;
    if (this.op === "select") s = `select coalesce(json_agg(x), '[]') from (select ${this.c} from ${T}${w}${this.o.length ? " order by " + this.o : ""}${this.l ? " limit " + this.l : ""}) x`;
    else if (this.op === "insert") { const k = Object.keys(this.r[0]); s = `insert into ${T} (${k}) values ${this.r.map((r) => "(" + k.map((c) => val(r[c])) + ")")}${this.k ? ` on conflict (${this.k}) do update set ${k.map((c) => `${c} = excluded.${c}`)}` : ""}`; }
    else if (this.op === "update") s = `update ${T} set ${Object.entries(this.r).map(([c, v]) => `${c} = ${val(v)}`)}${w}`;
    else s = `delete from ${T}${w}`;
    const r = res(psql(s)); if (this.uno && r.data) r.data = r.data[0] || null; return Promise.resolve(r).then(ok, no);
  }
}
export const createClient = () => ({
  from: (t) => new Q(t),
  async rpc(f, a = {}) {
    const c = tipos(f).find((x) => Object.keys(a).every((k) => (x.a || []).includes(k))); if (!c) return { data: null, error: { message: `la base no tiene ${f}(${Object.keys(a)})` } };
    const args = Object.entries(a).map(([k, v]) => { const t = c.t[c.a.indexOf(k)]; return `${k} => ${v === null || v === undefined ? "null" : t.endsWith("[]") ? arr(v) : lit(v)}::${t}`; });
    const s = `public.${f}(${args})`; return res(psql(c.v ? `do $x$ begin perform ${s}; end $x$` : c.s ? `select coalesce(json_agg(x), '[]') from ${s} x` : `select to_json(${s})`));
  },
  auth: {
    async getSession() { return { data: { session: sesion.uid ? { user: { id: sesion.uid, email: sesion.emails.get(sesion.uid) } } : null } }; },
    async signInWithPassword({ email }) { const u = [...sesion.emails].find(([, e]) => e === email); if (!u) return { data: null, error: { message: "Invalid login credentials" } }; sesion.uid = u[0]; return { data: {}, error: null }; },
    async signOut() { sesion.uid = null; }, onAuthStateChange() { return { data: { subscription: { unsubscribe() {} } } }; },
    mfa: { async getAuthenticatorAssuranceLevel() { return { data: { currentLevel: "aal1", nextLevel: "aal1" }, error: null }; }, async listFactors() { return { data: { all: [], totp: [] }, error: null }; } },
  },
  storage: { from: (b) => ({ getPublicUrl: (p) => ({ data: { publicUrl: "https://x.supabase.co/storage/v1/object/public/" + b + "/" + p } }), async upload(p) { return res(psql(`insert into storage.objects (bucket_id, name) values (${lit(b)}, ${lit(p)})`)); } }) },
});
