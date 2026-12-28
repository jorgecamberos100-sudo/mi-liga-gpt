// Servidor del bot de WhatsApp de Mi Liga. Corre en cualquier máquina con Node 20+ (primer lugar sugerido: Oracle Always Free).
// APAGADO: sin ENCENDIDO=1 no contesta llamadas; sin las claves no arranca la parte de WhatsApp.
// Claves y ajustes van en variables de entorno del servidor, NUNCA en el repositorio (es público). Ver LEEME.md.
import { createServer } from "node:http";
import { firmaValida, verificarAlta } from "./lib/firma.js";
import { leerAviso } from "./lib/avisos.js";
import { crearMeta } from "./lib/meta.js";
import { crearTope } from "./lib/tope.js";
import { crearDatos } from "./lib/datos.js";
import { crearConversacion, AVISOS, textoEscrito } from "./lib/guion.js";
import { crearVoz } from "./lib/voz.js";

const E = process.env;
export function crearApp({ env = E, meta, voz, contestar, log = console.log } = {}) {
  const encendido = env.ENCENDIDO === "1";
  const ligas = JSON.parse(env.LIGAS || "{}"); // { "<phone_number_id>": { "nombre": "Liga Reforma Tijuana", "datos": "https://.../liga.json" } }
  meta = meta || crearMeta({ token: env.WA_TOKEN });
  const tope = crearTope({ carpeta: env.CARPETA || "./estado", porDia: +(env.TOPE_DIA || 150), aLaVez: +(env.TOPE_A_LA_VEZ || 3), minutos: +(env.TOPE_MINUTOS || 4), porNumeroDia: +(env.TOPE_PERSONA || 5) });
  const motores = new Map(), motor = (n) => { if (!motores.has(n)) motores.set(n, crearDatos(ligas[n].datos)); return motores.get(n); };

  async function atender(a) {
    const L = ligas[a.numero]; if (!L) return log("número sin liga", a.numero);
    if (a.tipo === "mensaje") { const r = (await motor(a.numero)()).responder(a.texto); return meta.escribir(a.numero, a.de, textoEscrito(r)); }
    if (a.tipo === "llamada" && a.evento === "connect" && a.sdp) {
      if (!encendido || !voz) { await meta.rechazar(a.numero, a.id).catch(() => {}); return meta.escribir(a.numero, a.de, AVISOS.apagado); }
      const t = tope.entrar(a.numero, a.de);
      if (!t.ok) { await meta.rechazar(a.numero, a.id).catch(() => {}); return meta.escribir(a.numero, a.de, AVISOS[t.por]); }
      const conversacion = crearConversacion({ motor: motor(a.numero), nombreLiga: L.nombre || "la liga" });
      try { await contestar({ oferta: a.sdp, meta, numero: a.numero, id: a.id, voz, conversacion, minutos: tope.minutos, alTerminar: () => tope.salir(a.numero), log }); }
      catch (e) { tope.salir(a.numero); log("no se pudo contestar", e.message); await meta.rechazar(a.numero, a.id).catch(() => {}); }
    }
  }
  return async function manejar(req, res) {
    const u = new URL(req.url, "http://x");
    if (u.pathname !== "/whatsapp") { res.writeHead(404); return res.end(); }
    if (req.method === "GET") { const c = verificarAlta(u.searchParams, env.WA_VERIFY); res.writeHead(c == null ? 403 : 200); return res.end(c || ""); }
    const trozos = []; for await (const t of req) { trozos.push(t); if (trozos.reduce((a, b) => a + b.length, 0) > 1e6) { res.writeHead(413); return res.end(); } }
    const cuerpo = Buffer.concat(trozos);
    if (!firmaValida(cuerpo, req.headers["x-hub-signature-256"], env.WA_APP_SECRET)) { res.writeHead(401); return res.end(); }
    res.writeHead(200); res.end(); // Meta quiere respuesta rápida; lo demás sigue aparte
    let j; try { j = JSON.parse(cuerpo); } catch { return; }
    for (const a of leerAviso(j)) atender(a).catch((e) => log("error", e.message));
  };
}

if (import.meta.url === "file://" + process.argv[1]) {
  if (!E.WA_TOKEN || !E.WA_APP_SECRET || !E.WA_VERIFY) { console.log("Apagado: faltan WA_TOKEN, WA_APP_SECRET y WA_VERIFY. Ver LEEME.md."); process.exit(0); }
  const voz = E.SHERPA_BIN ? crearVoz({ bin: E.SHERPA_BIN, lib: E.SHERPA_LIB, hablaModelo: E.VOZ_MODELO, hablaTokens: E.VOZ_TOKENS, hablaDatos: E.VOZ_DATOS, oirEncoder: E.OIR_ENCODER, oirDecoder: E.OIR_DECODER, oirTokens: E.OIR_TOKENS }) : null;
  const { contestarLlamada } = await import("./lib/llamada.js");
  createServer(crearApp({ voz, contestar: contestarLlamada })).listen(+(E.PUERTO || 8080), () => console.log("Bot de WhatsApp escuchando. Llamadas:", E.ENCENDIDO === "1" ? "encendidas" : "apagadas"));
}
