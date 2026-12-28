// Registro con INE: el celular lee la credencial para votar y llena solos el nombre y la fecha de nacimiento, para que quien registra los confirme.
// Todo pasa en el teléfono, con Tesseract (el mismo lector de las actas, app/ocr/engines.js). Ningún servicio de fuera ve la INE.
// No se guarda la foto de la INE, ni su número, ni la CURP, ni la clave de elector, ni el domicilio: de lo leído solo salen el nombre y la fecha.
// Si no se lee bien, se escriben a mano.
import { readBrowser } from "./ocr/engines.js";

const MESES = ["ENE", "FEB", "MAR", "ABR", "MAY", "JUN", "JUL", "AGO", "SEP", "OCT", "NOV", "DIC"];
const NO_NOMBRE = /^(NOMBRE|DOMICILIO|SEXO|FECHA|CLAVE|CURP|ESTADO|MUNICIPIO|SECCI[OÓ]N|LOCALIDAD|EMISI[OÓ]N|VIGENCIA|A[NÑ]O|REGISTRO|INSTITUTO|NACIONAL|ELECTORAL|MEXICO|MÉXICO|CREDENCIAL|PARA|VOTAR|COL|C\.?P\.?)\b/;
const MINUS = new Set(["de", "del", "la", "las", "los", "y", "van", "von"]);

// "PÉREZ LÓPEZ JUAN CARLOS" → "Juan Carlos Pérez López": en la INE van primero los apellidos.
const bonito = (s) => s.toLowerCase().split(/\s+/).filter(Boolean).map((w, i) => (i && MINUS.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1))).join(" ");
const limpia = (s) => String(s || "").replace(/\bSEXO\s*[HMX]?\b.*$/i, "").replace(/[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ' ]+/g, " ").replace(/\s+/g, " ").trim();
const valida = (y, m, d) => { const f = new Date(Date.UTC(y, m - 1, d)); const hoy = new Date(); return f.getUTCMonth() === m - 1 && f.getUTCDate() === d && y >= 1930 && f <= hoy ? `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}` : null; };

// Del texto que leyó el celular, solo el nombre y la fecha de nacimiento. Devuelve { nombre, nacimiento } (cualquiera puede venir vacío).
export function leeINE(texto) {
  const t = String(texto || "").replace(/\r/g, ""), L = t.split("\n").map((x) => x.trim()).filter(Boolean), U = L.map((x) => x.toUpperCase());
  let nombre = "", nacimiento = null;
  const i = U.findIndex((x) => /\bNOMBRE\b/.test(x));
  if (i >= 0) {
    const partes = [], resto = limpia(L[i].replace(/^.*\bNOMBRE\b/i, ""));
    if (resto.length >= 2) partes.push(resto);
    for (let k = i + 1; k < L.length && partes.length < 3; k++) {
      const x = limpia(L[k]); if (NO_NOMBRE.test(U[k]) || /\d{2,}/.test(L[k])) break; if (x.replace(/\s/g, "").length >= 2) partes.push(x);
    }
    if (partes.length >= 2) nombre = bonito([...partes.slice(2), partes[0], partes[1]].join(" "));   // apellido paterno, materno y nombres
    else if (partes.length === 1) nombre = bonito(partes[0]);
  }
  // La fecha: la que viene junto a «FECHA DE NACIMIENTO» o, si no, la primera dd/mm/aaaa que sea una fecha de nacimiento posible.
  const f = U.join("\n"), cerca = /NACIMIENTO[^\d]{0,30}(\d{1,2})\s*[/.-]\s*(\d{1,2})\s*[/.-]\s*(\d{4})/.exec(f) || /(\d{1,2})\s*[/.-]\s*(\d{1,2})\s*[/.-]\s*((?:19|20)\d{2})/.exec(f);
  if (cerca) nacimiento = valida(+cerca[3], +cerca[2], +cerca[1]);
  if (!nacimiento) {   // de la CURP (sus letras 5 a 10 son la fecha); la CURP misma no se guarda
    const c = /\b[A-Z]{4}(\d{2})(\d{2})(\d{2})[HMX][A-Z]{5}([0-9A-Z])\d\b/.exec(f.replace(/\s+/g, " "));
    if (c) { const siglo = /[A-Z]/.test(c[4]) ? 2000 : 1900; nacimiento = valida(siglo + +c[1], +c[2], +c[3]); }   // la letra 17: número si nació antes de 2000, letra si después
  }
  if (!nacimiento) { const m = /(\d{1,2})\s*(ENE|FEB|MAR|ABR|MAY|JUN|JUL|AGO|SEP|OCT|NOV|DIC)[A-Z]*\s*(\d{4})/.exec(f); if (m) nacimiento = valida(+m[3], MESES.indexOf(m[2]) + 1, +m[1]); }
  return { nombre: nombre.length >= 5 && nombre.split(" ").length >= 2 ? nombre.slice(0, 80) : "", nacimiento };
}

// La foto de la INE, más clara para leerla: en grises, con más contraste y a un tamaño que el lector maneja bien. Solo vive en memoria.
async function aclara(file) {
  const b = await createImageBitmap(file), s = Math.min(1, 1800 / Math.max(b.width, b.height)), k = document.createElement("canvas"); k.width = Math.round(b.width * s); k.height = Math.round(b.height * s);
  const g = k.getContext("2d", { willReadFrequently: true }); g.filter = "grayscale(1) contrast(1.35) brightness(1.05)"; g.drawImage(b, 0, 0, k.width, k.height); b.close && b.close();
  return new Promise((ok) => k.toBlob((x) => { k.width = k.height = 0; ok(x); }, "image/png"));
}
export async function leeFoto(file, leer = readBrowser) { let x = await aclara(file).catch(() => file); try { return leeINE(await leer(x)); } finally { x = null; } }

// Pone en un formulario de registro el botón «Leer su INE». o.revisa: además deja palomeado «Revisé su INE» (en la oficina de la liga).
export function pon(f, o = {}) {
  const nm = f && f.querySelector("input[name=name]"); if (!nm || f.dataset.ine) return; f.dataset.ine = "1";
  const n = document.createElement("div"); n.className = "ine-p";
  n.innerHTML = `<label class="btn ghost ine-b">Leer su INE<input type="file" accept="image/*" capture="environment" hidden></label>
    <p class="hint" role="status">Toma la foto del frente de su INE y se llenan solos su nombre y su fecha de nacimiento. Se lee en este celular y no se guarda: ni la foto, ni su número, ni la CURP, ni el domicilio.</p>
    ${o.revisa ? `<label class="chk"><input type="checkbox" name="ine_vista"> Revisé su INE y es la misma persona</label>` : ""}`;
  nm.closest("label").before(n);
  const i = n.querySelector("input[type=file]"), st = n.querySelector(".hint"), b = n.querySelector(".ine-b");
  i.onchange = async () => {
    const file = i.files && i.files[0]; if (!file) return; b.classList.add("ocupado"); st.textContent = "Leyendo la INE… la primera vez tarda un poco más.";
    try {
      const x = await leeFoto(file), bd = f.querySelector("input[name=birth]");
      if (x.nombre) nm.value = x.nombre;
      if (x.nacimiento && bd) bd.value = x.nacimiento;
      st.textContent = x.nombre && x.nacimiento ? "Listo: revisa que el nombre y la fecha estén bien antes de mandar." : x.nombre || x.nacimiento ? `Se leyó ${x.nombre ? "el nombre" : "la fecha"}. Escribe ${x.nombre ? "la fecha" : "el nombre"} a mano y revisa todo.` : "No se pudo leer bien. Escribe el nombre y la fecha a mano, o toma otra foto con más luz y sin reflejos.";
      const v = f.querySelector("input[name=ine_vista]"); if (v && (x.nombre || x.nacimiento)) v.checked = true;
    } catch (e) { st.textContent = "No se pudo leer aquí. Escribe el nombre y la fecha a mano."; }
    finally { i.value = ""; b.classList.remove("ocupado"); }   // la foto no se queda en el formulario
  };
  return n;
}
