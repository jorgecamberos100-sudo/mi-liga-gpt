// Cambia dos cosas al cargar la app en las pruebas: la conexión (como si ya hubiera base real) y la biblioteca de Supabase (por la de mentiras).
export async function resolve(s, ctx, sig) { return /supabase-js/.test(s) ? { url: new URL("./supabase_falso.mjs", import.meta.url).href, shortCircuit: true } : sig(s, ctx); }
export async function load(u, ctx, sig) {
  const r = await sig(u, ctx.format ? ctx : { ...ctx, format: /\/app\/.*\.js$/.test(u) ? "module" : ctx.format });
  return u.endsWith("/app/liga.js") ? { ...r, source: String(r.source).replace(/"conexion": \{[^}]*\}/, '"conexion": {"url":"https://x.supabase.co","key":"sb_publishable_prueba","alta":true,"google":false}') } : r;
}
