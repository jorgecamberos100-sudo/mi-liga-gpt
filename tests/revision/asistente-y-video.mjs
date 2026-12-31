// Revisión mirando: capturas del asistente (escribir y llamar) y el video de ejemplo, en un Chromium sin pantalla.
// Uso (con playwright de npm y el servidor de pruebas en el puerto 4000): node tests/revision/asistente-y-video.mjs [ui|video] [torneo] [liga] [sinvoz]
import { chromium } from "playwright";
import fs from "fs";
const B = process.env.BASE || "http://localhost:4000/", O = process.env.SALIDA || "/tmp/revision/"; fs.mkdirSync(O, { recursive: true });
const solo = process.argv[2] || "todo";
const br = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required", "--enable-features=SharedArrayBuffer"] });
const log = [];
async function pagina(w, h, tema, movil = true) {
  const c = await br.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: movil ? 2 : 1, colorScheme: tema === "clara" ? "light" : "dark", isMobile: movil, hasTouch: movil, locale: "es-MX", timezoneId: "America/Tijuana" });
  const p = await c.newPage(); p.on("pageerror", (e) => log.push("ERR " + e.message)); p.on("console", (m) => { if (m.type() === "error" || /voz|Mediabunny/.test(m.text())) log.push(m.type() + " " + m.text().slice(0, 300)); });
  return p;
}
const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));
const teclado = async (p) => { if (!(await p.locator(".lla-f input").isVisible())) { await p.click('[data-ll="teclado"]'); await espera(400); } };
const foto = async (p, n) => { await p.screenshot({ path: O + n + ".png" }); log.push("foto " + n); };

if (solo === "todo" || solo === "ui") for (const tema of ["oscura", "clara"]) {
  // celular, página web
  let p = await pagina(390, 844, tema);
  await p.goto(B + `?modo=web&tema=${tema}#/w/inicio`); await p.waitForSelector(".as-fab"); await espera(2500);
  await foto(p, `${tema}-01-web-inicio`);
  await p.locator(".as-portada").scrollIntoViewIfNeeded(); await espera(700); await foto(p, `${tema}-02-web-tarjeta`);
  await p.click(".as-fab"); await espera(500); await foto(p, `${tema}-03-web-menu`);
  await p.click('[data-op="escribir"]'); await espera(900);
  await p.fill(".as-p input[name=q]", "a que hora juega barsel"); await p.press(".as-p input[name=q]", "Enter"); await espera(1600);
  await p.fill(".as-p input[name=q]", "como me inscribo"); await p.press(".as-p input[name=q]", "Enter"); await espera(1600);
  await foto(p, `${tema}-04-web-chat`);
  await p.click('.as-p [data-ap="llamar"]'); await espera(2500); await foto(p, `${tema}-05-llamada-saludo`); await teclado(p);
  await p.fill(".lla-f input", "quien va primero en intermedia"); await p.press(".lla-f input", "Enter"); await espera(900); await foto(p, `${tema}-06-llamada-respuesta`);
  await p.fill(".lla-f input", "cuanto cuesta el arbitraje"); await p.press(".lla-f input", "Enter"); await espera(600);
  await p.fill(".lla-f input", "quien gano el mundial"); await p.press(".lla-f input", "Enter"); await espera(900); await foto(p, `${tema}-07-llamada-no-entiende`);
  await p.click('[data-ll="colgar"]'); await espera(500);
  await p.goto(B + `?modo=web&tema=${tema}#/w/ayuda`); await espera(2500); await foto(p, `${tema}-08-web-ayuda`);
  await p.context().close();
  // celular, app instalada
  p = await pagina(390, 844, tema);
  await p.goto(B + `?modo=app&tema=${tema}#/w/inicio`); await p.waitForSelector(".as-fab"); await espera(2500); await foto(p, `${tema}-09-app-inicio`);
  await p.evaluate(() => scrollTo(0, document.body.scrollHeight)); await espera(800); await foto(p, `${tema}-10-app-abajo`);
  await p.goto(B + `?modo=app&tema=${tema}#/w/ayuda`); await espera(2500); await foto(p, `${tema}-11-app-ayuda`);
  await p.goto(B + `?modo=app&tema=${tema}#/muestra/principal/inicio`); await espera(3000); await foto(p, `${tema}-12-app-panel-equipo`);
  await p.context().close();
  // computadora
  p = await pagina(1440, 900, tema, false);
  await p.goto(B + `?modo=web&tema=${tema}#/w/inicio`); await p.waitForSelector(".as-fab"); await espera(2500);
  await p.click(".as-fab"); await espera(400); await p.click('[data-op="escribir"]'); await espera(800);
  await p.fill(".as-p input[name=q]", "que equipos hay en primera"); await p.press(".as-p input[name=q]", "Enter"); await espera(1500); await foto(p, `${tema}-13-pc-chat`);
  await p.click('.as-p [data-ap="llamar"]'); await espera(2000); await teclado(p); await p.fill(".lla-f input", "donde esta la cancha"); await p.press(".lla-f input", "Enter"); await espera(1000); await foto(p, `${tema}-14-pc-llamada`);
  await p.context().close();
}

if (solo === "todo" || solo === "video") {
  const TV = process.env.TEMA || "oscura", p = await pagina(390, 844, TV);
  await p.goto(B + "?modo=web&tema=oscura#/w/entrar"); await p.waitForSelector('[data-rol="liga"]'); await p.click('[data-rol="liga"]'); await espera(3000);
  await p.goto(B + "?modo=web&tema=" + TV + "#/w/t/" + (process.argv[3] || "primera") + "/resultados"); await p.waitForSelector("[data-estudio]"); await espera(1500);
  await p.click("[data-estudio]"); await p.waitForSelector('#sheet [data-gj="resumen"]'); await p.click('#sheet [data-gj="resumen"]'); await p.waitForSelector('#sheet [data-vj="guion"]'); await espera(800); await foto(p, "v-01-elegir");
  if (process.argv[4] === "liga") { await p.click('#sheet [data-v="liga"]'); await espera(400); }
  if (process.argv[5] === "sinvoz") await p.click('#sheet [data-vj="voz"]');
  await p.click('#sheet [data-vj="guion"]'); await espera(600); await foto(p, "v-02-guion");
  const t0 = Date.now(); await p.click('#sheet [data-vj="crear"]'); await espera(4000); await foto(p, "v-03-creando");
  await p.waitForSelector("#sheet .vr-ok video, #sheet .vr-paso p:has-text('No se pudo')", { timeout: 600000 });
  log.push("video listo en " + ((Date.now() - t0) / 1000).toFixed(1) + " s"); await espera(1500); await foto(p, "v-04-listo");
  log.push(await p.textContent("#sheet .vr").catch(() => ""));
  const b64 = await p.evaluate(async () => { const v = document.querySelector("#sheet video"); if (!v) return ""; const b = await (await fetch(v.src)).blob(); return await new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result.split(",")[1]); r.readAsDataURL(b); }); });
  if (b64) { fs.writeFileSync(O + "resumen-ejemplo.mp4", Buffer.from(b64, "base64")); log.push("mp4 " + Buffer.from(b64, "base64").length + " bytes"); }
  await p.context().close();
}
fs.writeFileSync(O + "log.txt", log.join("\n")); console.log(log.join("\n")); await br.close();
