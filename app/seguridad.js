// Seguridad de la cuenta, del lado de la app:
//   1) Límite de intentos al entrar: con 5 contraseñas equivocadas en un minuto, ese correo espera un minuto en este aparato.
//      (La base real además pone su propio tope por conexión; ver docs/SEGURIDAD.md.)
//   2) Verificación en dos pasos para quien administra (liga o equipo): un código de 6 números de una app como
//      Google Authenticator. Quien la activa, cada vez que entra escribe su código; sin él la base no le deja administrar.
import { esc } from "./util.js";

// ---------- 1) Intentos ----------
const K = "entrar:intentos", MAX = 5, VENTANA = 60e3;
const leer = () => { try { return JSON.parse(localStorage.getItem(K) || "{}"); } catch (e) { return {}; } };
const guardar = (o) => { try { localStorage.setItem(K, JSON.stringify(o)); } catch (e) { /* sin almacenamiento */ } };
const clave = (email) => String(email || "").trim().toLowerCase();
export function espera(email, ahora = Date.now()) {
  const v = (leer()[clave(email)] || []).filter((t) => ahora - t < VENTANA);
  return v.length >= MAX ? Math.ceil((VENTANA - (ahora - v[0])) / 1000) : 0;   // segundos que faltan, o 0
}
export function antes(email) { const s = espera(email); if (s) throw new Error(`Demasiados intentos (${s} s)`); }
export function fallo(email, ahora = Date.now()) { const o = leer(), k = clave(email); o[k] = [...(o[k] || []).filter((t) => ahora - t < VENTANA), ahora].slice(-MAX); guardar(o); }
export function bien(email) { const o = leer(); delete o[clave(email)]; guardar(o); }

// ---------- 2) Dos pasos ----------
// La base (B) trae: mfaEstado() -> {activa, falta, factor}, mfaEmpezar() -> {id, qr, secreto}, mfaConfirmar(id, código), mfaEntrar(código), mfaQuitar(id).
const sh = () => import("./sheet.js");
const codigoForm = (txt, boton) => `<form data-dpform="codigo" class="fld"><p>${esc(txt)}</p>
  <label>Código de 6 números<input name="codigo" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required placeholder="123456"></label>
  <button class="btn" type="submit">${esc(boton)}</button><p class="msg dp-msg" role="alert" hidden></p></form>`;
let pide = null;   // una sola ventana a la vez
// Pide el código y lo comprueba. Devuelve true si quedó verificado; false si la persona cerró la ventana.
export function pedirCodigo(B, txt = "Abre tu app de códigos (por ejemplo Google Authenticator) y escribe el de tu liga.") {
  if (pide) return pide;
  pide = (async () => {
    const S = await sh();
    return new Promise((ok) => {
      S.open("Verificación en dos pasos", "Tu cuenta administra: confirma que eres tú.", codigoForm(txt, "Entrar"));
      const hoja = document.getElementById("sheet");
      const cerrar = new MutationObserver(() => { if (hoja.hidden || !hoja.querySelector("[data-dpform]")) { cerrar.disconnect(); ok(false); } });
      cerrar.observe(hoja, { attributes: true, childList: true, subtree: false });
      hoja.addEventListener("submit", async function envio(e) {
        const f = e.target.closest("form[data-dpform=codigo]"); if (!f) return; e.preventDefault();
        const b = f.querySelector("button"), m = f.querySelector(".dp-msg"); b.disabled = true; m.hidden = true;
        try { await B.mfaEntrar(String(new FormData(f).get("codigo")).trim()); cerrar.disconnect(); hoja.removeEventListener("submit", envio); S.close(); ok(true); }
        catch (err) { m.textContent = /tiempo|intentos|rate/i.test(String(err && err.message)) ? "Demasiados intentos. Espera un momento." : "Ese código no es. Revisa que sea el de tu liga y que no haya cambiado."; m.hidden = false; b.disabled = false; }
      });
    });
  })().finally(() => { pide = null; });
  return pide;
}
// Después de la contraseña, o al abrir la app con una sesión que aún no puso su código.
export async function dosPasos(B) {
  if (!B.mfaEstado) return true;
  const e = await B.mfaEstado().catch(() => null);
  if (!e || !e.falta) return true;
  return pedirCodigo(B);
}

// Tarjeta para «Mi cuenta»: activar, ver que está activa o quitarla.
export async function tarjeta(B) {
  if (!B.mfaEstado) return "";
  const e = await B.mfaEstado().catch(() => null); if (!e) return "";
  const cuerpo = e.activa
    ? `<p><span class="chip ok">Activada</span> Cada vez que entres te pide el código de tu app. Si alguien sabe tu contraseña, sin tu celular no puede administrar nada.</p>
       <div class="row-acts"><button type="button" class="btn ghost" data-dp="quitar" data-id="${esc(e.factor || "")}">Quitar la verificación</button></div>`
    : `<p>Protege tu cuenta: además de tu contraseña, se pide un código de 6 números que cambia cada 30 segundos en tu celular. Así nadie más puede administrar tu liga o tu equipo aunque sepa tu contraseña.</p>
       <p class="hint">Necesitas una app de códigos gratis, como Google Authenticator o Microsoft Authenticator.</p>
       <div class="row-acts"><button type="button" class="btn" data-dp="activar">Activar verificación en dos pasos</button></div>`;
  return `<section class="s cl-card dos-pasos" data-dos-pasos><h2>Verificación en dos pasos</h2>${cuerpo}</section>`;
}
let atado = false;
export function atar(B, recargar) {
  if (atado || typeof document === "undefined") return; atado = true;
  document.addEventListener("click", async (ev) => {
    const t = ev.target.closest("[data-dp]"); if (!t) return;
    const S = await sh();
    if (t.dataset.dp === "activar") {
      t.disabled = true;
      try {
        const n = await B.mfaEmpezar();
        S.open("Activar dos pasos", "Paso 1 de 2: agrega esta cuenta a tu app de códigos.", `<div class="dp-qr">${n.qr}</div>
          <p class="hint">En tu app toca «Agregar» y escanea este cuadro. Si lo estás viendo en el mismo celular, copia esta clave en la app:</p>
          <p class="dp-clave"><code>${esc(n.secreto)}</code> <button type="button" class="btn sm ghost" data-dp="copiar" data-c="${esc(n.secreto)}">Copiar</button></p>
          ${codigoForm("Paso 2 de 2: escribe el código que te muestra la app.", "Activar").replace('data-dpform="codigo"', `data-dpform="confirmar" data-id="${esc(n.id)}"`)}`);
      } catch (err) { (await import("./ui.js")).toast("No se pudo empezar. Revisa tu conexión e inténtalo de nuevo.", true); }
      finally { t.disabled = false; }
    } else if (t.dataset.dp === "copiar") {
      const ok = await (await import("./ui.js")).copyText(t.dataset.c); t.textContent = ok ? "Copiada" : "Cópiala a mano";
    } else if (t.dataset.dp === "quitar") {
      if (!confirm("¿Quitar la verificación en dos pasos? Tu cuenta quedará protegida solo con la contraseña.")) return;
      t.disabled = true;
      try { await B.mfaQuitar(t.dataset.id); (await import("./ui.js")).toast("Verificación quitada"); recargar(); }
      catch (err) { t.disabled = false; (await import("./ui.js")).toast("No se pudo quitar. Sal y vuelve a entrar con tu código, y luego inténtalo.", true); }
    }
  });
  document.addEventListener("submit", async (ev) => {
    const f = ev.target.closest("form[data-dpform=confirmar]"); if (!f) return; ev.preventDefault();
    const b = f.querySelector("button[type=submit]"), m = f.querySelector(".dp-msg"); b.disabled = true; m.hidden = true;
    try { await B.mfaConfirmar(f.dataset.id, String(new FormData(f).get("codigo")).trim()); (await sh()).close(); (await import("./ui.js")).toast("Listo: verificación en dos pasos activada"); recargar(); }
    catch (err) { m.textContent = "Ese código no es. Espera a que cambie y escribe el nuevo."; m.hidden = false; b.disabled = false; }
  });
}

// ---------- Códigos de 6 números (TOTP, RFC 6238) para la muestra sin servidor ----------
// En la base real los genera y revisa Supabase; aquí solo se usan en el modo de prueba, que vive en el navegador.
const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export function secretoNuevo() { const b = crypto.getRandomValues(new Uint8Array(20)); let bits = "", s = ""; b.forEach((x) => { bits += x.toString(2).padStart(8, "0"); }); for (let i = 0; i + 5 <= bits.length; i += 5) s += B32[parseInt(bits.slice(i, i + 5), 2)]; return s; }
function deB32(s) { let bits = ""; for (const c of s.replace(/=+$/, "").toUpperCase()) { const v = B32.indexOf(c); if (v < 0) continue; bits += v.toString(2).padStart(5, "0"); } const o = new Uint8Array(Math.floor(bits.length / 8)); for (let i = 0; i < o.length; i++) o[i] = parseInt(bits.slice(i * 8, i * 8 + 8), 2); return o; }
export async function codigoDe(secreto, t = Date.now()) {
  const paso = Math.floor(t / 30000), msg = new Uint8Array(8); let x = paso; for (let i = 7; i >= 0; i--) { msg[i] = x & 255; x = Math.floor(x / 256); }
  const k = await crypto.subtle.importKey("raw", deB32(secreto), { name: "HMAC", hash: "SHA-1" }, false, ["sign"]);
  const h = new Uint8Array(await crypto.subtle.sign("HMAC", k, msg)), o = h[19] & 15;
  return String((((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3]) % 1e6).padStart(6, "0");
}
// Acepta el código de ahora, el de antes y el de después (por si el reloj del celular va un poco movido).
export async function codigoBueno(secreto, codigo, t = Date.now()) { for (const d of [0, -30000, 30000]) if ((await codigoDe(secreto, t + d)) === String(codigo)) return true; return false; }
