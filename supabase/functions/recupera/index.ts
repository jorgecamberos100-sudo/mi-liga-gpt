// Función "recupera" (Supabase Edge Function): «Olvidé mi contraseña». Manda un código de 6 números al correo de la cuenta y, con ese código, pone la contraseña nueva.
// Por qué existe: el correo que trae Supabase solo llega a la gente del propio proyecto. Este sale de un Gmail de la liga, gratis (unos 500 correos al día).
// Lo único que hay que poner: el secreto CORREO, con el Gmail y su contraseña de aplicación separados por un espacio. Sin él, contesta "correo_apagado".
// El código dura 15 minutos, sirve una vez y se quema a los 5 intentos (supabase/schema.sql: recover_start y recover_finish). Al cambiar la contraseña se cierran
// las sesiones abiertas en otros aparatos. Quien tiene verificación en dos pasos la sigue necesitando para administrar.
// Se publica sin exigir sesión (verify_jwt = false). La clave secreta de Supabase nunca sale de aquí.
import { createClient } from "npm:@supabase/supabase-js@2.50.0";
import { arma, manda } from "./correo.js";

const PRUEBA = false;   // solo en la copia de pruebas: a las cuentas inventadas prueba-…@example.com les contesta el código en vez de mandarlo
const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "content-type, apikey, authorization, x-client-info", "access-control-allow-methods": "POST, OPTIONS" };
const di = (estado: number, cuerpo: unknown) => new Response(JSON.stringify(cuerpo), { status: estado, headers: { ...CORS, "content-type": "application/json" } });
const sinSesion = { auth: { persistSession: false, autoRefreshToken: false } };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return di(405, { error: "recupera" });
  const d = await req.json().catch(() => null), email = String(d?.email ?? "").trim().toLowerCase();
  if (email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return di(400, { error: "Unable to validate email" });
  const url = Deno.env.get("SUPABASE_URL")!, db = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, sinSesion);
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim();

  if (d?.code === undefined) {   // 1) mandar el código
    const inventada = /^prueba-[a-z0-9-]+@example\.com$/.test(email), secreto = (Deno.env.get("CORREO") ?? "").trim();
    if (!secreto && !(PRUEBA && inventada)) return di(503, { error: "correo_apagado" });
    const { data, error } = await db.rpc("recover_start", { ip, mail: email, l: String(d?.liga ?? "").slice(0, 80) });
    if (error) return di(500, { error: "recupera" });
    if (data.limit) return di(429, { error: "Demasiados intentos" });
    if (!data.code) return di(200, { ok: true });   // sin cuenta con ese correo: se contesta lo mismo
    if (inventada) return di(200, PRUEBA ? { ok: true, prueba: data.code } : { ok: true });
    try { await manda(secreto, arma({ para: email, liga: data.league || "Tu liga", codigo: data.code })); } catch (e) { console.error("correo:", String((e as Error)?.message ?? e).slice(0, 200)); return di(502, { error: "correo_fallo" }); }
    return di(200, { ok: true });
  }

  // 2) cambiar la contraseña con el código
  const password = String(d?.password ?? ""), code = String(d.code).replace(/\D/g, "");
  if (password.length < 8 || password.length > 72) return di(400, { error: "Password should be at least 8" });
  const { data: uid, error } = await db.rpc("recover_finish", { ip, mail: email, code });
  if (error) return di(500, { error: "recupera" });
  if (uid === "limit") return di(429, { error: "Demasiados intentos" });
  if (!uid) return di(400, { error: "codigo_malo" });
  const r = await db.auth.admin.updateUserById(uid, { password, email_confirm: true });
  if (r.error) return di(400, { error: "recupera" });
  // Cierra lo que haya quedado abierto en otros aparatos.
  const c = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, sinSesion), s = await c.auth.signInWithPassword({ email, password });
  if (s.data?.session) await c.auth.signOut({ scope: "global" }).catch(() => null);
  return di(200, { ok: true });
});
