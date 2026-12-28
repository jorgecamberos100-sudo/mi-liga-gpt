// El correo del código y cómo se entrega a Gmail (puerto 465, el que Supabase sí deja usar). Sin librerías. Prueba: tests/unit/test_recupera.mjs.
const b64 = (t) => { let s = ""; for (const b of new TextEncoder().encode(t)) s += String.fromCharCode(b); return btoa(s); };
const limpia = (t) => String(t).replace(/[\r\n<>"]/g, " ").trim(), titulo = (t) => `=?UTF-8?B?${b64(limpia(t).slice(0, 60))}?=`, renglones = (t) => b64(t).replace(/.{76}/g, "$&\r\n");
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export const parte = (secreto) => { const m = /^(\S+@\S+)\s+(.+)$/s.exec(String(secreto).trim()); return m ? { usuario: m[1], clave: m[2].replace(/\s+/g, "") } : null; };
export function arma({ para, liga, codigo }) {
  const txt = `Tu código es ${codigo}\n\nEscríbelo en la página de ${liga} para poner tu contraseña nueva. Dura 15 minutos y sirve una sola vez.\n\nSi tú no lo pediste, no hagas nada: tu contraseña sigue igual. Nadie de la liga te va a pedir este código.`;
  const html = `<div style="font-family:Arial,sans-serif;max-width:460px;margin:0 auto;padding:24px;color:#14161c"><p style="font-size:18px;font-weight:bold;margin:0 0 16px">${esc(liga)}</p><p style="margin:0 0 8px">Tu código para poner una contraseña nueva:</p><p style="font-size:34px;font-weight:bold;letter-spacing:6px;margin:0 0 16px">${esc(codigo)}</p><p style="margin:0 0 12px">Dura 15 minutos y sirve una sola vez.</p><p style="margin:0;color:#5b606b;font-size:14px">Si tú no lo pediste, no hagas nada: tu contraseña sigue igual. Nadie de la liga te va a pedir este código.</p></div>`;
  return { para: limpia(para), liga, asunto: `${codigo} es tu código de ${liga}`, txt, html };
}
export function mensaje(c, de, ahora = new Date(), id = crypto.randomUUID()) {
  const f = "f" + id.replace(/-/g, "");
  return [`From: ${titulo(c.liga)} <${de}>`, `To: <${c.para}>`, `Subject: ${titulo(c.asunto)}`, `Date: ${ahora.toUTCString().replace("GMT", "+0000")}`, `Message-ID: <${id}@${de.split("@")[1]}>`, "Auto-Submitted: auto-generated", "MIME-Version: 1.0", `Content-Type: multipart/alternative; boundary="${f}"`, "",
    `--${f}`, "Content-Type: text/plain; charset=utf-8", "Content-Transfer-Encoding: base64", "", renglones(c.txt), `--${f}`, "Content-Type: text/html; charset=utf-8", "Content-Transfer-Encoding: base64", "", renglones(c.html), `--${f}--`, ""].join("\r\n");
}
// abre: cómo se conecta (en las pruebas, un Gmail de mentira).
export async function manda(secreto, c, abre = () => Deno.connectTls({ hostname: "smtp.gmail.com", port: 465 })) {
  const q = parte(secreto); if (!q) throw new Error("el secreto CORREO no trae correo y clave");
  const con = await abre(), dec = new TextDecoder(), enc = new TextEncoder(); let resto = "";
  const corta = setTimeout(() => { try { con.close(); } catch (e) { /* ya cerrada */ } }, 20000);
  const lee = async () => { for (;;) { const m = /^(?:\d{3}-[^\n]*\n)*(\d{3})(?![-\d])[^\n]*\n/.exec(resto); if (m) { resto = resto.slice(m[0].length); return { n: +m[1], t: m[0].trim() }; } const b = new Uint8Array(4096), k = await con.read(b); if (k === null) throw new Error("Gmail colgó"); resto += dec.decode(b.subarray(0, k)); } };
  const escribe = async (t) => { let b = enc.encode(t); while (b.length) b = b.subarray(await con.write(b)); };
  const paso = async (t, bien, que) => { if (t !== null) await escribe(t + "\r\n"); const r = await lee(); if (r.n !== bien) throw new Error(`${que}: ${r.t.slice(0, 120)}`); };
  try {
    await paso(null, 220, "saludo"); await paso("EHLO recupera", 250, "ehlo"); await paso("AUTH PLAIN " + b64(`\0${q.usuario}\0${q.clave}`), 235, "clave");
    await paso(`MAIL FROM:<${q.usuario}>`, 250, "de"); await paso(`RCPT TO:<${c.para}>`, 250, "para"); await paso("DATA", 354, "data"); await paso(mensaje(c, q.usuario) + "\r\n.", 250, "envío"); await escribe("QUIT\r\n").catch(() => {});
  } finally { clearTimeout(corta); try { con.close(); } catch (e) { /* ya cerrada */ } }
}
