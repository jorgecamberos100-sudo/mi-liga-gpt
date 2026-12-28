// Función "alta" (Supabase Edge Function): crea la cuenta con correo y contraseña, lista para entrar.
// Por qué existe: el correo de confirmación que trae Supabase solo llega a la gente del propio proyecto, así que los jugadores
// nunca lo recibirían. Tener cuenta no da acceso a nada: a la liga se entra con código y a un equipo, cuando su administrador aprueba.
// Se publica sin exigir sesión (verify_jwt = false). Usa la clave secreta que Supabase pone sola en el servidor: nunca sale de aquí.
import { createClient } from "npm:@supabase/supabase-js@2.50.0";

const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "content-type, apikey, authorization, x-client-info", "access-control-allow-methods": "POST, OPTIONS" };
const di = (estado: number, cuerpo: unknown) => new Response(JSON.stringify(cuerpo), { status: estado, headers: { ...CORS, "content-type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return di(405, { error: "alta" });
  const d = await req.json().catch(() => null), email = String(d?.email ?? "").trim().toLowerCase(), password = String(d?.password ?? "");
  if (email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return di(400, { error: "Unable to validate email" });
  if (password.length < 8 || password.length > 72) return di(400, { error: "Password should be at least 8" });
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });
  // Aquí sí sirve X-Forwarded-For: a la función le llega puesta por Supabase, y una inventada no pasa (comprobado en la base real el 28-dic-2026).
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim();
  const paso = await db.rpc("signup_take", { ip });
  if (paso.error) return di(500, { error: "alta" });
  if (!paso.data) return di(429, { error: "Demasiados intentos" });
  const { error } = await db.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) return /already|exists|registered/i.test(error.message) ? di(409, { error: "User already registered" }) : di(400, { error: /password/i.test(error.message) ? "Password should be at least 8" : "alta" });
  return di(200, { ok: true });
});
