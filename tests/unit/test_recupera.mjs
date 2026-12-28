// «Olvidé mi contraseña»: el correo del código y la plática con Gmail (supabase/functions/recupera/correo.js). Sin red: el Gmail es de mentira.
import { arma, manda, mensaje, parte } from "../../supabase/functions/recupera/correo.js"; import { readFileSync } from "node:fs";
let bien = 0, mal = 0; const di = (n, ok, i) => { ok ? bien++ : mal++; console.log(ok ? "  ok  " : "  FALLA", n, ok ? "" : i); };
const D = new TextDecoder(), des = (t) => D.decode(Uint8Array.from(atob(t.replace(/\s/g, "")), (c) => c.charCodeAt(0)));
function gmail(guion = {}) {   // contesta como Gmail, a pedazos para que se note si se lee mal
  const oido = []; let sale = "220 smtp.gmail.com ESMTP\r\n", datos = false, junto = "", cerrado = false;
  return { oido, get cerrado() { return cerrado; }, async read(b) { if (!sale) return null; const p = new TextEncoder().encode(sale.slice(0, 7)); sale = sale.slice(7); b.set(p); return p.length; }, close() { cerrado = true; },
    async write(b) { junto += D.decode(b); for (;;) { const f = datos ? junto.indexOf("\r\n.\r\n") : junto.indexOf("\r\n"); if (f < 0) break; const l = junto.slice(0, f); junto = junto.slice(f + (datos ? 5 : 2)); oido.push(l); if (datos) { datos = false; sale += "250 2.0.0 OK\r\n"; continue; } const c = l.split(" ")[0]; sale += guion[c] || { EHLO: "250-smtp.gmail.com at your service\r\n250-SIZE 35882577\r\n250 SMTPUTF8\r\n", AUTH: "235 2.7.0 Accepted\r\n", DATA: "354 Go ahead\r\n", QUIT: "221 bye\r\n" }[c] || "250 OK\r\n"; if (c === "DATA" && !guion.DATA) datos = true; } return b.length; } };
}
const c = arma({ para: "marisol@example.com", liga: "Liga Reforma Tijuana", codigo: "042917" });
di("el secreto: correo y clave, con los espacios que pone Google", JSON.stringify(parte(" liga@gmail.com abcd efgh ijkl mnop ")) === '{"usuario":"liga@gmail.com","clave":"abcdefghijklmnop"}' && parte("solo-la-clave") === null);
const g = gmail(); await manda("liga@gmail.com abcd efgh ijkl mnop", c, async () => g);
di("entra con su clave y lo manda a quien es", des(g.oido[1].slice(11)) === "\0liga@gmail.com\0abcdefghijklmnop" && g.oido[2] === "MAIL FROM:<liga@gmail.com>" && g.oido[3] === "RCPT TO:<marisol@example.com>" && g.cerrado, g.oido);
const m = g.oido[5], [cab, txt, html] = [m.split("\r\n\r\n")[0], des(m.split("\r\n\r\n")[2].split("\r\n--")[0]), des(m.split("\r\n\r\n")[3].split("\r\n--")[0])];
di("asunto y remitente con la liga y el código", des(/Subject: =\?UTF-8\?B\?([^?]+)/.exec(cab)[1]) === "042917 es tu código de Liga Reforma Tijuana" && des(/From: =\?UTF-8\?B\?([^?]+)/.exec(cab)[1]) === "Liga Reforma Tijuana", cab);
di("el texto trae el código, cuánto dura y qué hacer si no lo pidió", [txt, html].every((t) => t.includes("042917") && t.includes("15 minutos") && t.includes("no lo pediste")));
di("sin enlaces y sin «Mi Liga»", ![txt, html, cab].some((t) => /https?:|mi liga/i.test(t)));
di("ningún renglón pasa de lo que acepta el correo", m.split("\r\n").every((l) => l.length <= 200), Math.max(...m.split("\r\n").map((l) => l.length)));
const raro = mensaje(arma({ para: "x@example.com\r\nBcc: otro@example.com", liga: 'Liga\r\nBcc: "z" <z@example.com>', codigo: "111111" }), "liga@gmail.com"); di("nadie cuela otro destinatario por el nombre o el correo", !/^Bcc:/m.test(raro), raro.slice(0, 300));
for (const [n, h, r] of [["clave mala de Gmail", { AUTH: "535-5.7.8 Username and Password not accepted\r\n535 5.7.8 x\r\n" }, /clave: 535/], ["correo que Gmail no acepta", { RCPT: "550 5.1.1 no existe\r\n" }, /para: 550/]]) { const x = gmail(h); let e = ""; try { await manda("liga@gmail.com abcdabcdabcdabcd", c, async () => x); } catch (q) { e = q.message; } di(n + ": lo dice y cierra", r.test(e) && x.cerrado && !e.includes("abcdabcd"), e); }
const src = readFileSync(new URL("../../supabase/functions/recupera/index.ts", import.meta.url), "utf8"); di("en el repositorio, la contestación de prueba está apagada", src.includes("const PRUEBA = false;"));
console.log(`\n${bien} pruebas pasaron, ${mal} fallaron`); process.exit(mal ? 1 : 0);
