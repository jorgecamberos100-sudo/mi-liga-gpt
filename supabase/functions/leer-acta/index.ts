// Función "leer-acta" (Supabase Edge Function). PREPARADA, SIN ACTIVAR: no hace nada mientras no exista el secreto ZAI_API_KEY.
// Se publica exigiendo sesión (verify_jwt = true, lo normal). Qué hace y cómo se activa: docs/ACTAS.md.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import { atender } from "./lectura.js";

Deno.serve((req) => atender(req, {
  db: createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("authorization") ?? "" } }, auth: { persistSession: false, autoRefreshToken: false } }),
  llave: Deno.env.get("ZAI_API_KEY"), modelo: Deno.env.get("ZAI_MODEL") || undefined,
}));
