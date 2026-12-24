// La credencial de la liga: cómo se ve, por los dos lados, la del jugador y la del equipo. La usan la vitrina de la pantalla y la hoja de imprimir.
// Mide como una tarjeta de banco, de pie (54 × 85.6 mm). Todo va en milímetros de tarjeta (--u), así que en papel y en pantalla es exactamente la misma.
// Solo lleva lo necesario: nombre, número, equipo, torneo, temporada, foto y folio. NUNCA documento ni fecha de nacimiento.
//
// Las tres franjas que la cruzan son las del escudo: salen de él con su misma inclinación y su mismo grueso, y dan la vuelta por atrás.
// Para otra liga cambian solos los colores y el escudo (brand: { color, color2, logo }; sin logo propio, el escudo oficial de la carpeta de la liga).
//
// EL CÓDIGO PARA ESCANEAR: si la credencial trae c.codigo (el dibujo del código como <svg> propio o imagen https/data), se pinta en su lugar,
// sobre blanco y a 21 mm.
//
// LA FOTO va en su recuadro (.cr-fw) y app/encuadre.js la acomoda sola: la cara completa, centrada, a la izquierda del escudo y arriba de las franjas. Mientras no lo traiga, ahí va el escudo grabado y el folio: nunca un código de adorno que parezca servir.
import { esc } from "./util.js";
import { LIGA, MARCA } from "./config.js";
import { escudoDe } from "./reforma/escudos.js";
import { prefijo, folio, cargoTexto } from "./funciones/credencial.js";
import { encuadraTodo } from "./encuadre.js";
export { encuadraTodo };
// En grande y en papel van las fotos de muestra a su versión nítida (el mismo nombre con -hd); en las miniaturas, la ligera.
export const nitidas = (root) => root.querySelectorAll("img.cr-fo").forEach((im) => { const u = im.getAttribute("src") || "", h = u.replace(/(\/data\/clubs\/[\w-]+\/fotos\/[\w]+)\.webp$/, "$1-hd.webp"); if (h !== u) im.src = h; });

const U = (f) => new URL(f, import.meta.url).href;
export const ESCUDO = LIGA.carpeta ? LIGA.carpeta + "img/escudo.png" : U("../img/marca/escudo.png");
const CANCHA = U("../img/entrada/aerea.webp");
export const credId = (rid) => { const h = String(rid).replace(/[^0-9a-f]/gi, "").slice(0, 8).toUpperCase().padEnd(8, "0"); return h.slice(0, 4) + "-" + h.slice(4); };

const color = (c, si) => (/^#[0-9a-fA-F]{6}$/.test(c || "") ? c : si);
export const img = (u) => (/^(https?:\/\/|blob:|data:image\/(jpeg|png|webp|svg\+xml);)/.test(u || "") ? u : "");
const esOficial = (b) => !(b && b.logo) || /\/escudo\.(png|webp)(\?|$)/.test(b.logo);   // el original: sus medidas ya se conocen y las franjas empatan exactas
const mez = (a, b, k) => "#" + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * k + parseInt(b.slice(i, i + 2), 16) * (1 - k)).toString(16).padStart(2, "0")).join("");
const claro = (c) => [1, 3, 5].reduce((s, i, n) => s + parseInt(c.slice(i, i + 2), 16) * [.299, .587, .114][n], 0) > 120; // desde ahí la letra oscura se lee mejor que la blanca

// ---------- Las franjas: medidas sobre el escudo oficial ----------
const PEND = .817, CX = 414, CY = 318, ESC = 238;                   // inclinación; por dónde pasan (el centro del escudo) y ancho del escudo, en décimas de mm
const FR = [[-92, 85, "N"], [-72, -36, "B"], [-14, 14, "W"], [35, 63, "V"]].map(([a, b, k]) => [a * ESC / 1231, b * ESC / 1231, k]);
const alt = (x, x0 = CX, y0 = CY) => y0 - PEND * (x - x0);
const banda = (a, b, c, x0, y0) => `<path fill="${c}" d="M-20 ${(alt(-20, x0, y0) + a).toFixed(1)}L560 ${(alt(560, x0, y0) + a).toFixed(1)}V${(alt(560, x0, y0) + b).toFixed(1)}L-20 ${(alt(-20, x0, y0) + b).toFixed(1)}Z"/>`;
const franjas = (t, x0, y0) => FR.map(([a, b, k]) => banda(a, b, { N: "#050506", B: t.b, W: "#fff", V: t.viva }[k], x0, y0)).join("");
// Trama fina de seguridad, como la de los billetes: ondas que se cruzan.
const trama = (() => { let s = ""; for (let k = 0; k < 24; k++) { const d = []; for (let x = -20; x <= 580; x += 30) d.push(x + " " + (300 + k * 26 + 26 * Math.sin(x / 62 + k * .42) + 9 * Math.sin(x / 29 - k * .3)).toFixed(0)); s += `<path d="M${d[0]}Q${d[1]} ${d[2]}T${d.slice(3).join(" ")}"/>`; } return s; })();
let serie = 0;
// Los estilos bajan solo cuando hace falta ver una credencial.
let hoja = null;
export const estilos = () => (hoja = hoja || new Promise((ok) => { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = U("../styles/credencial.css"); l.onload = l.onerror = ok; document.head.append(l); }));

function tonos(brand) {
  const css = typeof document === "undefined" ? null : getComputedStyle(document.documentElement), v = (n, si) => color(css && css.getPropertyValue(n).trim(), si);
  const P = MARCA.colores.principal, N = MARCA.colores.acento; // los colores de la liga puesta
  const propia = !brand || !brand.color || brand.color.toLowerCase() === v("--azul", P).toLowerCase();
  const a = propia ? v("--azul", P) : color(brand.color, P), b = color(brand && brand.color2, propia ? v("--naranja", N) : mez(a, "#ffffff", .35));
  return { a, b, viva: mez(a, "#ffffff", .84), hondo: mez(a, "#02030d", .34), noche: mez(a, "#02030d", .12), sb: claro(b) ? "#0a0a0a" : "#fff" };
}
const estilo = (t) => `--ca:${t.a};--cb:${t.b};--cv:${t.viva};--ch:${t.hondo};--cn:${t.noche};--cs:${t.sb}`;
// El nombre en dos renglones: arriba el de pila, abajo los apellidos, en grande. La letra baja lo necesario para que siempre quepa entero.
function nombre(n, entero) {
  const w = String(n || "").trim().split(/\s+/), k = entero || w.length < 2 ? 0 : w.length < 4 ? 1 : 2, a = w.slice(0, k).join(" "), b = w.slice(k), t = b.join(" "), larga = Math.max(...b.map((x) => x.length)), r = t.length <= 11 ? 1 : t.length > 34 ? 3 : 2;
  return `<div class="cr-nm">${a ? `<span style="--n:${a.length}">${esc(a)}</span>` : ""}<b style="--n:${Math.max(r === 1 ? t.length : Math.max(larga, Math.ceil(t.length / r) + (r > 1 ? 2 : 0)), 5)}">${esc(t)}</b></div>`;
}
const parche = (equipo, foto, c = "") => { const e = escudoDe(null, equipo), f = img(foto); return f ? `<img class="cr-pe ${c}" src="${esc(f)}" alt="">` : `<span class="cr-pe cr-in ${c}" style="--pf:${e.fondo};color:${e.letra}"><i>${esc(e.iniciales)}</i></span>`; };
const micro = (liga, c) => { const s = [liga, c.season].filter(Boolean).join(" · ").toUpperCase() + " · "; return esc(s.repeat(Math.ceil(230 / s.length))); };

// c: { tipo: "jugador" | "equipo", id, name, number, role (player, captain o coach: la franja de arriba dice Jugador, Capitán o DT), team, crest, tournament, season, photo, position, players, codigo, status, folio, card_v, prefix }
// folio: el del jugador en la liga, de por vida (se escribe con el prefijo de la liga: LR-00012); card_v: la versión de esta credencial. El equipo no lleva folio: va su clave.
export function frente(c, brand, league) {
  const t = tonos(brand), id = "cr" + ++serie, eq = c.tipo === "equipo", foto = img(c.photo), oficial = esOficial(brand), logo = oficial ? ESCUDO : img(brand.logo) || ESCUDO;
  const L = oficial ? ESC : 196, X = CX - L * (oficial ? .4976 : .5), Y = CY - L * (oficial ? .3265 : .46), y0 = alt(0), y1 = alt(540);
  return `<div class="cr cr-f${eq ? " cr-eq" : ""}" style="${estilo(t)}">
    ${eq ? `<img class="cr-ca" src="${CANCHA}" alt="">` : foto ? `<span class="cr-fw"><img class="cr-fo" src="${esc(foto)}" alt=""></span>` : `<span class="cr-sf" title="Sin foto"><svg viewBox="0 0 540 660"><defs><linearGradient id="${id}s" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".62"/><stop offset=".55" stop-color="#fff" stop-opacity=".2"/><stop offset="1" stop-color="#fff" stop-opacity=".06"/></linearGradient></defs><path fill="url(#${id}s)" transform="translate(-36 -16)" d="M206 128c62 0 104 46 104 112 0 46-18 90-46 116v30c14 18 48 26 92 42 62 24 96 70 104 232H-62c8-162 44-208 106-232 44-16 86-24 100-42v-30c-28-26-44-70-44-116 0-66 44-112 106-112z"/></svg></span>`}
    <i class="cr-v1"></i>
    <svg class="cr-tz" viewBox="0 0 540 856" aria-hidden="true"><defs>
      <linearGradient id="${id}p" x1="0" y1="0" x2=".35" y2="1"><stop offset="0" stop-color="${t.a}"/><stop offset=".62" stop-color="${t.hondo}"/><stop offset="1" stop-color="${t.noche}"/></linearGradient>
      <clipPath id="${id}c"><path d="M0 ${y0}L540 ${y1}V856H0Z"/></clipPath><path id="${id}m" d="M-6 ${alt(-6) - 20.5}L560 ${alt(560) - 20.5}"/></defs>
      <path fill="url(#${id}p)" d="M0 ${y0}L540 ${y1}V856H0Z"/>
      <g clip-path="url(#${id}c)" fill="none" stroke="#fff" stroke-opacity=".13" stroke-width=".9">${trama}</g>
      ${franjas(t)}
      <text class="cr-mi" fill="#fff" fill-opacity=".8"><textPath href="#${id}m">${micro(league, c)}</textPath></text></svg>
    ${eq ? parche(c.team, c.crest, "cr-gr") : ""}
    <img class="cr-es" src="${esc(logo)}" alt="" style="left:calc(var(--u)*${X / 10});top:calc(var(--u)*${Y / 10});width:calc(var(--u)*${L / 10});${oficial ? "" : `height:calc(var(--u)*${L / 10});object-fit:contain`}">
    <span class="cr-et">${eq ? "Equipo" : cargoTexto(c.role)}</span><span class="cr-te">${esc(c.season || "")}</span>
    ${!eq && c.number != null && c.number !== "" ? `<em class="cr-nu">${esc(c.number)}</em>` : ""}
    <div class="cr-pi">${eq ? nombre(c.team, true) : nombre(c.name)}
      <div class="cr-li"><span><b style="--n:${String(eq ? c.tournament || league : c.team || "").length}">${esc(eq ? c.tournament || league : c.team)}</b><small>${esc(eq ? league : c.tournament || "")}</small></span>${eq ? "" : parche(c.team, c.crest)}</div></div>
    <i class="cr-br"></i></div>`;
}

export function vuelta(c, brand, league) {
  const t = tonos(brand), id = "cr" + ++serie, eq = c.tipo === "equipo", logo = esOficial(brand) ? ESCUDO : img(brand.logo) || ESCUDO;
  const y0 = alt(540), y1 = alt(0);   // siguen donde terminaron al frente: la orilla derecha de adelante es la izquierda de atrás
  const dato = (k, v) => (v == null || v === "" ? "" : `<div><dt>${esc(k)}</dt><dd style="--n:${String(v).length}">${esc(v)}</dd></div>`);
  return `<div class="cr cr-t" style="${estilo(t)}">
    <img class="cr-ca" src="${CANCHA}" alt=""><i class="cr-v2"></i>
    <svg class="cr-tz" viewBox="0 0 540 856" aria-hidden="true"><defs><linearGradient id="${id}p" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="${t.a}"/><stop offset="1" stop-color="${t.viva}"/></linearGradient></defs>
      <g fill="none" stroke="#fff" stroke-opacity=".1" stroke-width=".9" transform="translate(0 -290) scale(1 1.25)">${trama}</g>
      <path fill="url(#${id}p)" d="M0 0H${y0 / PEND}L0 ${y0}Z"/><path fill="url(#${id}p)" d="M540 856V${y1}L${540 - (856 - y1) / PEND} 856Z"/>
      ${franjas(t, 0, y0)}${franjas(t, 540, y1)}</svg>
    <header><b>${esc(league)}</b><small>${esc(c.tournament || "")}</small><small>${esc(c.season || "")}</small></header>
    <div class="cr-co${c.codigo ? " si" : ""}">${c.codigo ? codigo(c.codigo) : `<img src="${esc(logo)}" alt="">`}</div>
    <p class="cr-id"><small>${c.folio ? `Folio · Versión ${esc(c.card_v || 1)}` : "Folio"}</small><b>${esc(c.folio ? folio(prefijo(league, c.prefix), c.folio) : credId(c.id))}</b></p>
    <dl>${eq ? dato("Equipo", c.team) + dato("Jugadores registrados", c.players) : dato("Jugador", c.name) + dato("Equipo", c.team) + dato("Número", c.number)}</dl>
    <p class="cr-av">${eq ? "Acredita al equipo como participante del torneo." : "Personal e intransferible."} Si la encuentras, entrégala a la liga.</p>
    <i class="cr-br"></i></div>`;
}
// Solo se acepta un <svg> sencillo hecho por la app (cuadros y trazos) o una imagen.
const codigo = (k) => (/^<svg[\s>]/.test(k) && !/<(script|foreignObject|image|use|a)\b|\son\w+=|href/i.test(k) ? k : img(k) ? `<img src="${esc(k)}" alt="Código para escanear">` : "");
