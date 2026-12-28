// Compartir en Facebook: arma la imagen de la tabla o del goleo con el escudo de la liga, y abre Facebook para que el encargado la publique.
// Nada se publica solo. Facebook no deja que una página escriba por la persona (y pide no hacerlo), así que el texto va copiado, listo para pegar.
import { sinSenal, haySenal } from "./red.js";
import { esc } from "./util.js";
import { LIGA } from "./config.js";
import { archivo } from "./reforma/datos.js";
import { escudoDe, pasaLiguilla } from "./reforma/escudos.js";
import { toast, copyText } from "./ui.js";
import * as sheet from "./sheet.js";

const W = 1080, M = 64, U = (f) => new URL(f, import.meta.url).href, ESCUDO = LIGA.carpeta ? LIGA.carpeta + "img/escudo.png" : U("../img/marca/escudo.png");
const LETRA = (kg, px, ancho = "", it = "") => `${it} ${kg} ${ancho} ${px}px Archivo, Arial, sans-serif`.trim();
const imagen = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
// Mezcla dos colores (#rrggbb), para que la imagen salga con los tonos de la liga que sea.
const mez = (a, b, k) => "#" + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * k + parseInt(b.slice(i, i + 2), 16) * (1 - k)).toString(16).padStart(2, "0")).join("");
const num = (v) => (v == null ? "" : String(v)), dg = (v) => (v == null ? "" : (v > 0 ? "+" : "") + v);

// Escribe un texto que cabe siempre completo: primero baja de tamaño y, si aun así no cabe, se parte en dos renglones. Nunca se corta con puntos.
function cabe(x, t, ax, y, ancho, px, fuente, al = "left") {
  t = String(t); x.textAlign = al; let p = px; const mide = (s, q) => { x.font = fuente(q); return x.measureText(s).width; };
  while (p > px * .68 && mide(t, p) > ancho) p -= 1;
  if (mide(t, p) <= ancho || !/\s/.test(t)) { while (p > 9 && mide(t, p) > ancho) p -= 1; x.fillText(t, ax, y); return; }
  const w = t.split(/\s+/); let mejor = 1, dif = 1e9; for (let i = 1; i < w.length; i++) { const d = Math.max(mide(w.slice(0, i).join(" "), p), mide(w.slice(i).join(" "), p)); if (d < dif) { dif = d; mejor = i; } }
  const a = w.slice(0, mejor).join(" "), b = w.slice(mejor).join(" "); while (p > 9 && Math.max(mide(a, p), mide(b, p)) > ancho) p -= 1;
  x.font = fuente(p); x.fillText(a, ax, y - p * .52); x.fillText(b, ax, y + p * .56);
}
const franja = (x, x0, y0, w, h, t, c) => { x.fillStyle = c; x.beginPath(); x.moveTo(x0 + t, y0); x.lineTo(x0 + t + w, y0); x.lineTo(x0 + w, y0 + h); x.lineTo(x0, y0 + h); x.fill(); };
function parche(x, T, nombre, cx, cy, h, fotos) {
  const e = escudoDe(T, nombre), w = h * .86;
  if (fotos.get(nombre)) { const f = fotos.get(nombre), k = Math.min(w / f.width, h / f.height); return x.drawImage(f, cx - f.width * k / 2, cy - f.height * k / 2, f.width * k, f.height * k); }
  const l = cx - w / 2, t = cy - h / 2; x.fillStyle = e.fondo; x.beginPath(); x.moveTo(l, t + h * .12); x.lineTo(cx, t); x.lineTo(l + w, t + h * .12); x.lineTo(l + w, t + h * .62); x.quadraticCurveTo(l + w * .92, t + h * .84, cx, t + h); x.quadraticCurveTo(l + w * .08, t + h * .84, l, t + h * .62); x.closePath(); x.fill();
  x.fillStyle = e.letra; x.textAlign = "center"; x.font = LETRA(900, h * .36, "", "italic"); x.fillText(e.iniciales, cx, cy - h * .02);
}
function parrafo(x, t, ancho) { const r = [""]; String(t).split(/\s+/).forEach((w) => { const s = (r[r.length - 1] + " " + w).trim(); if (x.measureText(s).width > ancho && r[r.length - 1]) r.push(w); else r[r.length - 1] = s; }); return r; }

// tipo: "tabla" | "goleo". Devuelve el lienzo ya pintado.
export async function pintar(tipo, T) {
  const L = await archivo(), css = getComputedStyle(document.documentElement), azul = css.getPropertyValue("--azul").trim() || L.color, nar = css.getPropertyValue("--naranja").trim() || "#ff7800", vivo = mez(azul, "#ffffff", .87), claro = mez(nar, "#ffffff", .72), hondo = mez(azul, "#04061a", .22), OSC = "#04061a";
  const filas = tipo === "tabla" ? T.tabla.filas : T.goleo.slice(0, 10), n = filas.length;
  const [fondo, esc0, ...ims] = await Promise.all([imagen(U("../img/entrada/aerea.webp")), imagen(ESCUDO), ...[...new Set(filas.map((f) => f.equipo))].map(async (e) => { const u = escudoDe(T, e).foto; return [e, u ? await imagen(u) : null]; })]);
  if (document.fonts && document.fonts.load) await Promise.all([LETRA(900, 60, "expanded", "italic"), LETRA(900, 40, "", "italic"), LETRA(700, 30), LETRA(500, 26)].map((f) => document.fonts.load(f, "ÁÑ09").catch(() => 0)));
  const alto = tipo === "tabla" ? (n <= 8 ? 88 : n <= 12 ? 70 : n <= 15 ? 62 : n <= 18 ? 52 : 47) : n <= 3 ? 198 : n <= 4 ? 158 : n <= 6 ? 118 : 86, ARR = 322, CAB = 46;
  const c = document.createElement("canvas"), x = c.getContext("2d"); x.font = LETRA(500, 24);
  const nota = tipo === "tabla" ? [T.tabla.nota || ""].filter(Boolean).flatMap((t) => parrafo(x, t, W - M * 2)) : [], hay = tipo === "tabla" && T.partidos.some((p) => p.llave != null), marca = hay ? ["En naranja, los que pasaron a la liguilla."] : [], pies = [...marca, ...nota];
  const PIE = 116 + pies.length * 32 + (pies.length ? 14 : 0), H = Math.max(W, ARR + CAB + alto * n + PIE); c.width = W; c.height = H; x.textBaseline = "middle";
  // fondo: la cancha desde arriba, teñida con el azul de la liga
  x.fillStyle = "#04061a"; x.fillRect(0, 0, W, H);
  if (fondo) { const k = Math.max(W / fondo.width, H / fondo.height) * 1.32; x.globalAlpha = .6; x.drawImage(fondo, (W - fondo.width * k) / 2, (H - fondo.height * k) / 2, fondo.width * k, fondo.height * k); x.globalAlpha = 1; }
  let g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, azul); g.addColorStop(.34, hondo); g.addColorStop(1, "#04061a"); x.globalAlpha = .86; x.fillStyle = g; x.fillRect(0, 0, W, H); x.globalAlpha = 1;
  // franjas del escudo, en la esquina
  const t = 120; franja(x, W - 176, 0, 58, ARR - 44, t, nar); franja(x, W - 102, 0, 40, ARR - 44, t, "#fff"); franja(x, W - 46, 0, 170, ARR - 44, t, vivo);
  if (esc0) { const h = 196, w = h * esc0.width / esc0.height; x.drawImage(esc0, M - 10, 46, w, h); }
  // encabezado
  const X = M + 214, ANCHO = W - X - 178; x.fillStyle = nar; x.font = LETRA(900, 30, "expanded", "italic"); const et = T.nombre.toUpperCase(), wE = Math.min(ANCHO, x.measureText(et).width + 44); x.beginPath(); x.moveTo(X + 12, 56); x.lineTo(X + wE + 12, 56); x.lineTo(X + wE, 104); x.lineTo(X, 104); x.fill();
  x.fillStyle = "#0a0a0a"; cabe(x, et, X + 28, 81, wE - 40, 30, (p) => LETRA(900, p, "expanded", "italic"));
  x.fillStyle = "#fff"; cabe(x, tipo === "tabla" ? "TABLA GENERAL" : "GOLEADORES", X, 150, ANCHO, 74, (p) => LETRA(900, p, "expanded", "italic"));
  x.fillStyle = "rgba(255,255,255,.86)"; cabe(x, [T.temporada, tipo === "tabla" ? "" : T.fase].filter(Boolean).join(" · "), X, 200, ANCHO, 28, (p) => LETRA(700, p));
  if (tipo === "tabla" && T.tabla.titulo) { x.fillStyle = "rgba(255,255,255,.72)"; cabe(x, T.tabla.titulo, X, 234, ANCHO, 24, (p) => LETRA(500, p)); }
  // renglones
  const y0 = ARR - 20, hay2 = tipo === "tabla" && filas.some((f) => f.pj != null), conDG = tipo === "tabla" && filas.some((f) => f.dg != null);
  const cols = tipo !== "tabla" ? [["GOLES", (f) => num(f.goles), 150]] : [...(hay2 ? [["PJ", (f) => num(f.pj), 66], ["G", (f) => num(f.g), 66], ["E", (f) => num(f.e), 60], ["P", (f) => num(f.p), 60]] : []), ...(conDG ? [["DG", (f) => dg(f.dg), 86]] : []), ["PTS", (f) => num(f.pts), 104]];
  const R = W - M + 20; let cx = R - cols.reduce((s, k) => s + k[2], 0); const xs = cols.map((k) => { const a = cx + k[2] / 2; cx += k[2]; return a; }), hastaN = R - cols.reduce((s, k) => s + k[2], 0) - 14;
  x.fillStyle = "rgba(255,255,255,.8)"; x.font = LETRA(700, 22); x.textAlign = "left"; x.fillText(tipo === "tabla" ? "EQUIPO" : "JUGADOR", M + 74, y0 + CAB / 2); x.textAlign = "center"; cols.forEach((k, i) => x.fillText(k[0], xs[i], y0 + CAB / 2));
  filas.forEach((f, i) => {
    const y = y0 + CAB + i * alto, m = y + alto / 2, pasa = tipo === "tabla" ? pasaLiguilla(T, f.equipo, i) : i === 0, s = Math.min(1, alto / 62);
    x.fillStyle = i % 2 ? OSC : mez(azul, OSC, .42); x.globalAlpha = i % 2 ? .62 : .72; x.fillRect(M - 20, y, R - M + 20, alto - 4); x.globalAlpha = 1; x.fillStyle = pasa ? nar : "rgba(255,255,255,.22)"; x.fillRect(M - 20, y, 8, alto - 4);
    x.fillStyle = "#fff"; x.textAlign = "center"; x.font = LETRA(900, 28 * s + (alto > 100 ? 14 : 0), "", "italic"); x.fillText(num(f.lugar || i + 1), M + 14, m);
    const hE = Math.min(alto * .74, alto > 160 ? 112 : 84); parche(x, T, f.equipo, M + 38 + hE * .5, m - 1, hE, new Map(ims)); const xN = M + 38 + hE + 16; x.fillStyle = "#fff";
    if (tipo === "tabla") cabe(x, f.equipo, xN, m, hastaN - xN, Math.round(31 * s + (alto > 80 ? 5 : 0)), (p) => LETRA(700, p));
    else { const G = alto > 160 ? 52 : alto > 100 ? 42 : 32; cabe(x, f.jugador, xN, m - G * .46, hastaN - xN, G, (p) => LETRA(800, p)); x.fillStyle = "rgba(255,255,255,.76)"; cabe(x, f.equipo, xN, m + G * .56, hastaN - xN, G * .68, (p) => LETRA(500, p)); }
    cols.forEach((k, q) => { const fuerte = q === cols.length - 1; x.textAlign = "center"; x.fillStyle = fuerte ? (tipo === "goleo" || pasa ? claro : "#fff") : "rgba(255,255,255,.88)"; x.font = fuerte ? LETRA(900, tipo === "goleo" ? (alto > 160 ? 92 : alto > 100 ? 72 : 46) : 36 * s + (alto > 80 ? 4 : 0), "", "italic") : LETRA(500, 28 * s); x.fillText(k[1](f), xs[q], m + 1); });
  });
  // pie
  let y = y0 + CAB + alto * n + 26; x.textAlign = "left"; x.font = LETRA(500, 24); x.fillStyle = "rgba(255,255,255,.78)"; pies.forEach((p, i) => x.fillText(p, M - 20, y + i * 32));
  x.fillStyle = "#fff"; cabe(x, L.nombre.toUpperCase(), M - 20, H - 58, 560, 30, (p) => LETRA(900, p, "expanded", "italic")); x.fillStyle = "rgba(255,255,255,.8)"; if (L.lema) cabe(x, L.lema, W - M + 20, H - 58, 380, 22, (p) => LETRA(500, p), "right");
  x.fillStyle = nar; x.fillRect(0, H - 18, W * .4, 18); x.fillStyle = "#fff"; x.fillRect(W * .4, H - 18, W * .08, 18); x.fillStyle = vivo; x.fillRect(W * .48, H - 18, W, 18);
  return c;
}

// Un texto sencillo, con los mismos datos de la imagen. El encargado lo puede cambiar.
export function texto(tipo, T, L) {
  const de = `${T.nombre}, ${T.temporada}`, pie = L.nombre;
  if (tipo === "tabla") { const [a, b] = T.tabla.filas; return `Tabla general de ${de}. ${a.equipo} termina arriba con ${a.pts} puntos${b ? `, seguido de ${b.equipo} con ${b.pts}` : ""}. ${pie}`.replace("termina arriba", /final/i.test(T.tabla.titulo || "") ? "terminó arriba" : "va arriba"); }
  const top = T.goleo[0].goles, van = T.goleo.filter((g) => g.goles === top); return `Goleo de ${de}. ${van.length > 1 ? `Empatados arriba con ${top} goles: ${van.map((g) => `${g.jugador} (${g.equipo})`).join(", ")}` : `Va primero ${van[0].jugador}, de ${van[0].equipo}, con ${top} goles`}. ${pie}`;
}

let S = null;
export const hayDatos = (tipo, T) => !!T && (tipo === "tabla" ? !!(T.tabla && T.tabla.filas.length) : T.goleo.length > 0);
export async function abrir(tipo, T) {
  if (!hayDatos(tipo, T)) return toast(tipo === "tabla" ? "Este torneo todavía no tiene tabla para compartir." : "Este torneo todavía no tiene goleo para compartir.", true);
  const L = await archivo(), nombre = `${tipo}-${T.id}.jpg`; S = null;
  sheet.open("Compartir", `${tipo === "tabla" ? "Tabla" : "Goleo"} · ${T.nombre}`, `<div class="fbk"><div class="fbk-v"><p class="hint">Armando la imagen…</p></div></div>`);
  const c = await pintar(tipo, T), blob = await new Promise((ok) => c.toBlob(ok, "image/jpeg", .93)), file = new File([blob], nombre, { type: "image/jpeg" }), url = URL.createObjectURL(blob);
  // En el celular se abre el menú de compartir con la imagen puesta. Donde ese menú no existe (casi toda computadora) se guarda la imagen y se abre la página de la liga.
  let menu = false; try { menu = matchMedia("(pointer: coarse)").matches && !!navigator.canShare && navigator.canShare({ files: [file] }); } catch (e) { /* sin menú */ }
  S = { L, file, url, nombre, menu }; const caja = document.querySelector("#sheet .fbk"); if (!caja) return URL.revokeObjectURL(url);
  caja.innerHTML = `<div class="fbk-v"><img src="${url}" alt="${esc(texto(tipo, T, L))}"></div>
    <div class="fbk-d"><label class="fld-t">Texto de la publicación<textarea name="fbtexto" rows="3" maxlength="600">${esc(texto(tipo, T, L))}</textarea></label>
    <button type="button" class="btn" data-xj="publicar">${menu ? "Compartir en Facebook" : "Guardar imagen y abrir Facebook"}</button>
    <ol class="fbk-p">${menu ? `<li>Elige <b>Facebook</b> en el menú que se abre.</li><li>Deja el dedo donde se escribe y toca <b>Pegar</b>: el texto ya va copiado.</li><li>Toca <b>Publicar</b>.</li>` : `<li>Se guarda la imagen y se abre el Facebook de la liga.</li><li>Agrega la foto y pega el texto, que ya va copiado.</li><li>Toca <b>Publicar</b>.</li>`}</ol>
    <p class="hint">Para que salga en la página de la liga y no en tu perfil, cambia a la página dentro de Facebook antes de publicar. Nada se publica sin que tú lo toques.</p>
    <div class="row-acts"><button type="button" class="btn ghost" data-xj="guardar">Guardar imagen</button><button type="button" class="btn ghost" data-xj="copiar">Copiar texto</button><a class="btn ghost" href="${esc(L.facebook)}" target="_blank" rel="noopener">Facebook de la liga</a></div></div>`;
}
const guardar = () => { const a = document.createElement("a"); a.href = S.url; a.download = S.nombre; document.body.append(a); a.click(); a.remove(); };
const eltexto = () => (document.querySelector("#sheet [name=fbtexto]") || {}).value || "";
sheet.wireNs("x", async (k) => {
  if (!S) return;
  if (k === "copiar") return toast((await copyText(eltexto())) ? "Texto copiado" : "No se pudo copiar; selecciónalo y cópialo a mano.");
  if (k === "guardar") { guardar(); return toast("Imagen guardada"); }
  if (k !== "publicar") return;
  const copia = copyText(eltexto());
  if (sinSenal()) { guardar(); haySenal(); return toast(`Sin internet Facebook no abre. La imagen quedó guardada${(await copia) ? " y el texto copiado" : ""}: publícala cuando tengas señal.`); }
  if (S.menu) { try { await navigator.share({ files: [S.file] }); } catch (e) { if (e && e.name !== "AbortError") { guardar(); toast("Tu celular no abrió el menú. La imagen quedó guardada: súbela desde Facebook."); } } await copia; return; }
  window.open(S.L.facebook, "_blank", "noopener"); guardar(); toast((await copia) ? "Imagen guardada y texto copiado" : "Imagen guardada. Copia el texto a mano.");
}, () => {});
