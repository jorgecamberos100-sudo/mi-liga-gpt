import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { fileURLToPath } from "node:url";
import { firmaValida, verificarAlta } from "../lib/firma.js";
import { leerAviso } from "../lib/avisos.js";
import { remuestrear, crearOido, aWav, deWav, cuadros48 } from "../lib/audio.js";
import { crearConversacion, paraVoz, textoEscrito } from "../lib/guion.js";
import { crearDatos } from "../lib/datos.js";
import { crearTope } from "../lib/tope.js";
import { crearApp } from "../index.js";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const LIGA = fileURLToPath(new URL("../../../ligas/liga-reforma-tijuana/liga.json", import.meta.url));
const tono = (seg, tasa = 16000, amp = 8000) => Int16Array.from({ length: seg * tasa }, (_, i) => Math.round(amp * Math.sin(2 * Math.PI * 220 * i / tasa)));

test("firma de Meta", () => {
  const c = Buffer.from('{"a":1}'), s = "sha256=" + createHmac("sha256", "secreto").update(c).digest("hex");
  assert.equal(firmaValida(c, s, "secreto"), true);
  assert.equal(firmaValida(c, s, "otro"), false);
  assert.equal(firmaValida(c, undefined, "secreto"), false);
  assert.equal(firmaValida(c, s, ""), false);
  const p = new URLSearchParams({ "hub.mode": "subscribe", "hub.verify_token": "x", "hub.challenge": "123" });
  assert.equal(verificarAlta(p, "x"), "123"); assert.equal(verificarAlta(p, "y"), null); assert.equal(verificarAlta(p, ""), null);
});

test("aviso de llamada y de mensaje", () => {
  const j = { entry: [{ changes: [
    { field: "calls", value: { metadata: { phone_number_id: "111" }, calls: [{ id: "c1", from: "526641234567", event: "connect", session: { sdp_type: "offer", sdp: "v=0..." } }] } },
    { field: "messages", value: { metadata: { phone_number_id: "111" }, messages: [{ id: "m1", from: "526641234567", type: "text", text: { body: "¿quién va primero?" } }, { id: "m2", type: "image" }] } },
  ] }] };
  const a = leerAviso(j);
  assert.equal(a.length, 2); assert.equal(a[0].sdp, "v=0..."); assert.equal(a[1].texto, "¿quién va primero?");
  assert.deepEqual(leerAviso({}), []);
});

test("audio: remuestreo, oído, wav", () => {
  assert.equal(remuestrear(new Int16Array(48000), 48000, 16000).length, 16000);
  const x = new Int16Array(16000 * 3); x.set(tono(1), 8000); // medio segundo callado, 1 s de voz, 1.5 s callado
  const o = crearOido(), t = o.meter(x);
  assert.equal(t.length, 1); assert.ok(t[0].length > 16000 * 0.9 && t[0].length < 16000 * 1.9);
  assert.equal(crearOido().meter(new Int16Array(16000 * 2)).length, 0, "el silencio no cuenta");
  assert.equal(crearOido().meter(Int16Array.from({ length: 16000 * 2 }, () => (Math.random() - .5) * 400)).length, 0, "el ruido bajo no cuenta");
  const w = deWav(aWav(tono(.5), 16000)); assert.equal(w.tasa, 16000); assert.equal(w.pcm.length, 8000);
  assert.equal(cuadros48(tono(1, 22050), 22050).length, 50);
});

test("conversación: dice que es automático, contesta con datos públicos, se despide", async () => {
  const c = crearConversacion({ motor: crearDatos(LIGA), nombreLiga: "Liga Reforma Tijuana" });
  assert.match(c.saludo(), /asistente automático de Liga Reforma Tijuana/);
  const r = await c.responder("quién va primero en primera fuerza"); assert.match(r.voz, /punto/); assert.equal(r.colgar, false);
  assert.equal((await c.responder("adiós")).colgar, true);
  assert.match((await c.responder("")).voz, /repites/);
  const p = await c.responder("dame el teléfono del jugador Carlos Villaman y su credencial");
  assert.doesNotMatch(p.voz, /\b\d{10}\b/, "no da teléfonos de nadie");
  assert.equal(paraVoz("Barcel F.C. contra MAV Retro"), "Barcel efe ce contra Mav Retro");
  assert.equal(paraVoz("1ra Fuerza: Corona"), "Primera Fuerza: Corona");
  assert.match((await c.responder("quién es el colador")).voz, /goles/);
});

test("escrito por WhatsApp: texto y enlaces https", async () => {
  const m = await crearDatos(LIGA)(); const r = m.responder("dónde está la cancha");
  assert.match(textoEscrito(r), /Campo Reforma/);
});

test("topes por liga", () => {
  const t = crearTope({ carpeta: mkdtempSync(join(tmpdir(), "tope-")), porDia: 3, aLaVez: 2, porNumeroDia: 2 });
  assert.equal(t.entrar("L", "a").ok, true); assert.equal(t.entrar("L", "b").ok, true);
  assert.equal(t.entrar("L", "c").por, "ocupado"); t.salir("L"); t.salir("L");
  assert.equal(t.entrar("L", "a").ok, true); assert.equal(t.entrar("L", "a").por, "dia");
  const u = crearTope({ carpeta: mkdtempSync(join(tmpdir(), "tope-")), porNumeroDia: 1 });
  u.entrar("L", "a"); u.salir("L"); assert.equal(u.entrar("L", "a").por, "persona");
});

function pedido(cuerpo, secreto = "s") {
  const b = Buffer.from(JSON.stringify(cuerpo));
  const req = (async function* () { yield b; })(); req.method = "POST"; req.url = "/whatsapp";
  req.headers = { "x-hub-signature-256": "sha256=" + createHmac("sha256", secreto).update(b).digest("hex") };
  const res = { code: 0, writeHead(c) { this.code = c; }, end() {} }; return [req, res];
}
const esperar = () => new Promise((r) => setTimeout(r, 300));
test("servidor: firma, mensajes, llamada apagada, topes", async () => {
  const hechos = [], meta = { escribir: async (n, a, t) => hechos.push(["escribir", t]), rechazar: async () => hechos.push(["rechazar"]) };
  const env = { WA_APP_SECRET: "s", LIGAS: JSON.stringify({ 111: { nombre: "Liga Reforma Tijuana", datos: LIGA } }), CARPETA: mkdtempSync(join(tmpdir(), "e-")), TOPE_DIA: "1" };
  let app = crearApp({ env, meta, log: () => {} });
  let [req, res] = pedido({ a: 1 }, "otro"); await app(req, res); assert.equal(res.code, 401, "sin firma de Meta no entra");
  [req, res] = pedido({ entry: [{ changes: [{ field: "messages", value: { metadata: { phone_number_id: "111" }, messages: [{ id: "m", from: "52", type: "text", text: { body: "quién es el goleador" } }] } }] }] });
  await app(req, res); await esperar(); assert.equal(res.code, 200); assert.match(hechos.pop()[1], /goles/);
  const llamada = { entry: [{ changes: [{ field: "calls", value: { metadata: { phone_number_id: "111" }, calls: [{ id: "c", from: "52", event: "connect", session: { sdp_type: "offer", sdp: "v=0" } }] } }] }] };
  [req, res] = pedido(llamada); await app(req, res); await esperar();
  assert.deepEqual(hechos.splice(0).map((h) => h[0]), ["rechazar", "escribir"], "apagado: no contesta y avisa por escrito");
  let contestadas = 0; app = crearApp({ env: { ...env, ENCENDIDO: "1" }, meta, voz: {}, contestar: async ({ alTerminar }) => { contestadas++; alTerminar(); }, log: () => {} });
  [req, res] = pedido(llamada); await app(req, res); await esperar(); [req, res] = pedido(llamada); await app(req, res); await esperar();
  assert.equal(contestadas, 1, "tope del día"); assert.match(hechos.pop()[1], /Por hoy/);
});
