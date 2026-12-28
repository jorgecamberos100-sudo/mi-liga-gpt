// Lo que sale de leer una FOTO de la hoja trae letras cambiadas («6ol», «Marcad0r», «Sa1inas»). Aquí se comparan las palabras con lo que la liga ya sabe
// (las palabras de la hoja, los dos equipos y los dos planteles) y se acomoda solo lo que se parece mucho a UNA cosa. Es para el borrador: la persona lo compara con la foto y lo confirma.
const llano = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
// letras y números que un lector confunde: se comparan como si fueran la misma
const igualado = (s) => llano(s).replace(/[0]/g, "o").replace(/[1|!íì]/g, "l").replace(/[69]/g, "g").replace(/5/g, "s").replace(/8/g, "b").replace(/i/g, "l").replace(/[^a-zñ ]+/g, "").replace(/\s+/g, " ").trim();

function pasos(a, b) { // cuántas letras hay que cambiar para ir de una a otra
  let f = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const g = [i]; for (let j = 1; j <= b.length; j++) g[j] = Math.min(f[j] + 1, g[j - 1] + 1, f[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); f = g; }
  return f[b.length];
}
export const parecido = (a, b) => { const x = igualado(a), y = igualado(b), n = Math.max(x.length, y.length); return n ? 1 - pasos(x, y) / n : 0; };

const CLAVES = [["Marcador", "marcador"], ["Resultado", "resultado"], ["Autogol", "autogol"], ["Amarilla", "amarilla"], ["Roja", "roja"], ["Goles", "goles"], ["Gol", "gol"]];
function clave(palabra) { // la palabra con la que empieza el renglón
  const p = igualado(palabra); if (p.length < 2) return null;
  let mejor = null, n = 0;
  for (const [bien, k] of CLAVES) { const q = parecido(palabra, k), min = k.length <= 4 ? .66 : .6; if (q >= min && q > n) { mejor = bien; n = q; } }
  return mejor;
}
function elMas(texto, lista, min, ventaja) { // el más parecido, solo si no hay otro casi igual de parecido
  const o = lista.map((x) => [parecido(texto, x), x]).sort((a, b) => b[0] - a[0]);
  return o.length && o[0][0] >= min && (o.length < 2 || o[0][0] - o[1][0] >= ventaja) ? o[0] : null;
}
// El nombre suele venir con basura al final (la orilla de la hoja, una sombra): «Andrés Salinas Ea», «BetoRuz — E». Se prueba con las primeras palabras y con todo junto.
function jugador(texto, nombres) {
  const w = texto.replace(/[^\p{L}\d' ]+/gu, " ").trim().split(/\s+/).filter(Boolean), casos = new Set([w.join(" ")]); for (let i = 1; i <= Math.min(4, w.length); i++) casos.add(w.slice(0, i).join(" "));
  const o = nombres.map((n) => [Math.max(0, ...[...casos].map((c) => Math.max(parecido(c, n), c.includes(" ") ? 0 : parecido(c, n.replace(/\s+/g, ""))))), n]).sort((a, b) => b[0] - a[0]);
  return o.length && o[0][0] >= .6 && (o.length < 2 || o[0][0] - o[1][0] >= .12) ? o[0] : soloUno(w.slice(0, 2).join(" "), nombres);
}
const cifra = (s) => s.replace(/[lI|!íi]/g, "1").replace(/[oOQD]/g, "0").replace(/[zZ]/g, "2");

export function arregla(text, home, away, avisos = []) {
  const equipos = [home.name, away.name].filter(Boolean), nombres = [...new Set([...(home.players || []), ...(away.players || [])].filter(Boolean))];
  return String(text || "").split(/\r?\n/).map((raw) => {
    const l = raw.replace(/^[\s\-–—_.,:;*|~«»"'=]+/, "").replace(/^(?:[Iil1$|'‘’.]\s+)+(?=\S{2})/, "").trim(); // la orilla de la hoja sale como una rayita: «| Gol», «l Gol» if (!l) return "";
    const m = l.match(/^(\S+?)\s*([:;.,\-–—=)|]+|\s)\s*(.*)$/); let k = m && clave(m[1]);
    // de «Gol» a veces quedan una o dos letras («6:», «Go», «60)»): vale solo si lo que sigue es un jugador de los planteles
    if (!k && m && m[1].length <= 4 && nombres.length) { const c = igualado(m[1])[0], j = jugador(m[3], nombres); if (j && j[0] >= .65) k = /^[gcoq]/.test(c || "") ? "Gol" : c === "r" ? "Roja" : null; }
    if (!k && m && /^[nm]?m?ar/i.test(m[1]) && m[1].length >= 5 && jugador(m[3], nombres)) k = "Amarilla";
    if (!k) { const e = elMas(l.replace(/[:.\s]+$/, ""), equipos, .75, .15); return e ? e[1] : raw; }
    let resto = m[3].replace(/^[\s:;.,\-–—=]+/, "").trim();
    if (k === "Marcador" || k === "Resultado") {
      // «2 — 1», «2 ~ 1», «2 . l»: dos cifras sueltas con algo en medio. Si no se ven dos cifras claras se deja como vino.
      const c = resto.match(/^([\dlI|!oOQDzZ]{1,2})\s*[-–—~=_.:,xX]*\s*([\dlI|!oOQDzZ]{1,2})\s*(?:[.,|—–-]*|[—–_.,\s|-]*\s[A-ZÉe](?:\s*[A-Z])?)$/); return c && (/\s|[-–—~=_.:,xX]/.test(resto) || /^\d\d$/.test(resto) === false) ? `${k}: ${cifra(c[1])} - ${cifra(c[2])}` : `${k}: ${resto}`;
    }
    const cuantos = (resto.match(/\s*(?:\bx\s*\d|\(\s*\d\s*\)|\b\d\s+goles?)\s*$/i) || [""])[0]; if (cuantos) resto = resto.slice(0, -cuantos.length);
    let cola = ""; const eq = resto.match(/^(.*?)\s*(?:\(([^)]+)\)?|[-–—]\s*([^-–—]+))$/);
    if (eq) { const e = elMas(eq[2] || eq[3], equipos, .6, .15); if (e) { cola = ` (${e[1]})`; resto = eq[1]; } }
    const limpio = resto.replace(/^[#\s\d.]+(?=[^\d\s.])/, (q) => (/^[#\s]*\d{1,3}[\s.]+$/.test(q) ? "" : q)).trim();
    const j = jugador(limpio, nombres);
    if (j) { if (llano(j[1]) !== llano(limpio)) avisos.push(`Se leyó «${limpio.slice(0, 40)}» y se acomodó como ${j[1]}.`); resto = j[1]; }
    return `${k}: ${resto}${cola}${cuantos}`;
  }).join("\n");
}
// La hoja muchas veces trae solo el apellido o el nombre: vale si nada más un jugador lo tiene
function soloUno(t, nombres) {
  if (igualado(t).length < 4) return null;
  const o = nombres.map((n) => [Math.max(0, ...n.split(/\s+/).filter((p) => p.length > 3).map((p) => parecido(t, p))), n]).sort((a, b) => b[0] - a[0]);
  return o.length && o[0][0] >= .75 && (o.length < 2 || o[0][0] - o[1][0] >= .15) ? o[0] : null;
}
