// El que contesta, por escrito y en la llamada. Trabaja solo con lo que la página de la liga ya publica:
// torneos, partidos, tablas, goleo, equipos, cancha y los datos de contacto que la liga puso en su panel.
// No inventa: si no tiene el dato, lo dice y ofrece el teléfono, el WhatsApp o el Facebook de la liga.
// Es puro (no toca la pantalla): lo prueba tests/unit/test_asistente.mjs.
import { amistoso, oficiales } from "../reforma/oficiales.js"; import { corto } from "../video/estudio/momento.js";
import { ZONA } from "../config.js";

// ---------- texto ----------
export const plano = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
  .replace(/\b1(ra|era|a|er)\b/g, "primera").replace(/\b2(da|a)\b/g, "segunda").replace(/\b3(ra|era|a)\b/g, "tercera").replace(/\b4(ta|a)\b/g, "cuarta")
  .replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
// Cómo suena: la voz de un celular confunde b/v, s/z/c, ll/y, la h muda… Se comparan nombres ya "sonados".
const suena = (w) => w.replace(/h/g, "").replace(/qu/g, "k").replace(/c(?=[ei])/g, "s").replace(/z/g, "s").replace(/c/g, "k").replace(/v/g, "b").replace(/ll/g, "y").replace(/x/g, "ks").replace(/w/g, "u").replace(/(.)\1+/g, "$1");
const RELLENO = new Set(["fc", "f", "c", "club", "deportivo", "dep", "el", "la", "los", "las", "de", "del", "team", "equipo", "futbol", "soccer", "atletico", "real", "cf", "sc", "ac", "y"]);
const tokens = (s) => plano(s).split(" ").filter(Boolean);
// Las iniciales sueltas ("Farmacia D.L.A.") no cuentan si el nombre tiene una palabra de verdad: la gente dice «la Farmacia».
const nucleo = (s) => { let t = tokens(s).filter((w) => !RELLENO.has(w)); if (t.some((w) => w.length > 2)) t = t.filter((w) => w.length > 1); return t.length ? t : tokens(s); };
function lev(a, b) {
  if (a === b) return 0; const m = a.length, n = b.length; if (!m || !n) return m || n;
  let p = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) { const c = [i]; for (let j = 1; j <= n; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; }
  return p[n];
}
const pareja = (a, b) => { if (a === b) return 1; const x = suena(a), y = suena(b); if (x === y) return .96; const L = Math.max(x.length, y.length), c = Math.min(x.length, y.length); if (c >= 5 && c / L >= .6 && (x.startsWith(y) || y.startsWith(x))) return .85; /* «Barcelona» por Barcel */ return L < 4 ? 0 : 1 - lev(x, y) / L; };
const tiene = (n, ...ws) => ws.some((w) => new RegExp("(^| )" + w).test(n));

// Qué tan bien una pregunta nombra a un equipo (0 a 1). Aguanta nombres mal dichos o mal escuchados: "barsel", "el nasional", "cañoneros".
export function parecido(q, nombre) {
  const Q = tokens(q), N = nucleo(nombre); if (!Q.length || !N.length) return 0;
  const completo = plano(nombre); if (completo.length > 3 && (" " + plano(q) + " ").includes(" " + completo + " ")) return 1.01 + tokens(nombre).length * .001;
  let suma = 0;
  for (const w of N) { let mejor = 0; for (const x of Q) { if (x.length < 3 && w.length > 3) continue; mejor = Math.max(mejor, pareja(w, x)); } suma += mejor; }
  // a igual parecido, gana el nombre que cubre más de lo que se dijo ("mav retro" es MAV Retro, no Deportivo MAV)
  const cubre = tokens(nombre).filter((w) => Q.some((x) => pareja(w, x) >= .8)).length * .001;
  // nombres de dos palabras dichos juntos ("barcelfc", "mavretro")
  const pegado = N.join(""); for (const x of Q) if (x.length >= 6) suma = Math.max(suma, pareja(pegado, x) * N.length);
  return Math.min(1, suma / N.length) + cubre;
}

// ---------- fechas, en la hora de la cancha ----------
const fmt = (iso, o) => new Date(iso).toLocaleString("es-MX", { timeZone: ZONA, ...o });
const conHora = (iso) => /T\d\d:\d\d/.test(iso || "");
export function cuandoTexto(p) {
  if (p.fecha) { const d = fmt(p.fecha, { weekday: "long", day: "numeric", month: "long" }); return conHora(p.fecha) ? `${d}, ${fmt(p.fecha, { hour: "numeric", minute: "2-digit" })}` : d; }
  return p.cuando || "";
}
// Para la voz: "el domingo 20 de diciembre a las 6:30 de la tarde".
export function cuandoVoz(p) {
  if (!p.fecha) return p.cuando ? "del " + p.cuando : "";
  const d = fmt(p.fecha, { weekday: "long", day: "numeric", month: "long" }).replace(",", "");
  if (!conHora(p.fecha)) return "el " + d;
  const [h, m] = fmt(p.fecha, { hour: "numeric", minute: "2-digit", hourCycle: "h23" }).split(":").map(Number), h12 = h % 12 || 12;
  const parte = h < 12 ? "de la mañana" : h < 19 ? "de la tarde" : "de la noche";
  return `el ${d} a la${h12 === 1 ? "" : "s"} ${h12}${m ? ":" + String(m).padStart(2, "0") : ""} ${parte}`;
}
const jugado = (p) => p.estado === "played" || (p.gl != null && p.gv != null);
const cuando = (p) => { const f = p.fecha || p.pub; return f ? new Date(f).toISOString() : "9999"; };
const vivo = (p, ahora) => !jugado(p) && p.estado !== "canceled" && (!(p.fecha || p.pub) || new Date(p.fecha || p.pub).getTime() > ahora - 2 * 3600e3);
const marcador = (p) => `${p.local} ${p.gl} a ${p.gv} ${p.visita}${p.pl != null ? ` (${p.pl} a ${p.pv} en penales)` : ""}`;
const lista = (xs) => (xs.length < 2 ? xs.join("") : xs.slice(0, -1).join(", ") + " y " + xs[xs.length - 1]);
const pts = (n) => `${n} punto${n === 1 ? "" : "s"}`, de = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
const digitos = (t) => { const d = String(t || "").replace(/\D/g, ""); return d.length === 10 ? "52" + d : d; };
const telVoz = (t) => String(t).replace(/\D/g, "").replace(/(\d{3})(\d{3})(\d{4})$/, "$1 $2 $3").split("").join(" ").replace(/ {3}/g, ", ");

// ---------- contacto que la liga publicó ----------
function contacto(L) {
  const p = L.pag || {}, A = [];
  if (p.phone) A.push({ tipo: "tel", etiqueta: "Llamar a la liga", href: "tel:+" + digitos(p.phone) });
  if (p.phone && p.whatsapp) A.push({ tipo: "wa", etiqueta: "WhatsApp de la liga", href: "https://wa.me/" + digitos(p.phone) });
  if (L.facebook) A.push({ tipo: "fb", etiqueta: "Facebook de la liga", href: L.facebook });
  return A;
}
const mapa = (L) => (L.mapa ? [{ tipo: "mapa", etiqueta: "Cómo llegar", href: L.mapa }] : []);
function pidaA(L, para = "Para eso") {
  const p = L.pag || {};
  if (p.phone) return { texto: `${para}, habla con la liga al ${p.phone}${p.whatsapp ? ", también por WhatsApp" : ""}.`, voz: `${para}, habla con la liga al ${telVoz(p.phone)}${p.whatsapp ? ", también por WhatsApp" : ""}.` };
  return { texto: `${para}, escríbele a la liga en su Facebook.`, voz: `${para}, escríbele a la liga en su Facebook.` };
}

export const SUGERENCIAS = ["¿Quién va primero?", "¿Cuándo juega mi equipo?", "¿Cómo quedaron los últimos partidos?", "¿Quién es el goleador?", "¿Cómo me inscribo?", "¿Dónde está la cancha?"];

// ---------- el motor ----------
// L: el archivo de la liga con su panel (L.pag). Ts: los torneos ya armados (como los usa la página).
export function crearMotor({ L, Ts, ahora = () => Date.now() }) {
  L = L || {}; Ts = (Ts || []).filter(Boolean);
  const nombreLiga = L.nombre || "la liga";
  const cats = oficiales(Ts), equipos = cats.flatMap((T) => T.equipos.map((e) => ({ T, nombre: e.nombre, e })));

  function equipoEn(q) {
    const c = equipos.map((x) => ({ ...x, s: parecido(q, x.nombre) })).filter((x) => x.s >= .8).sort((a, b) => b.s - a.s);
    if (!c.length) return [];
    return c.filter((x) => plano(x.nombre) === plano(c[0].nombre)); // el mismo equipo puede jugar en dos categorías
  }
  function torneoEn(n) {
    const pal = (T) => nucleo(T.nombre.replace(/fuerza/i, "")).filter((w) => w.length > 3);
    return Ts.find((T) => pal(T).some((w) => tiene(n, w + "\\b"))) || null;
  }
  const limpio = (t) => String(t).replace(/\.\.+/g, ".");
  const r = (texto, extra = {}) => ({ texto: limpio(texto), voz: limpio(extra.voz || texto), entendio: extra.entendio !== false, acciones: extra.acciones || [], sugerencias: extra.sugerencias || [] });
  const noSe = (q) => { const c = pidaA(L); return r(`No tengo ese dato en la página. ${c.texto}`, { voz: `No tengo ese dato. ${c.voz}`, entendio: false, acciones: contacto(L), sugerencias: SUGERENCIAS.slice(0, 4) }); };

  const prox = (T, nombre) => T.partidos.filter((p) => vivo(p, ahora()) && (!nombre || p.local === nombre || p.visita === nombre)).sort((a, b) => cuando(a).localeCompare(cuando(b)));
  const ult = (T, nombre) => T.partidos.filter((p) => jugado(p) && (!nombre || p.local === nombre || p.visita === nombre)).sort((a, b) => cuando(b).localeCompare(cuando(a)));
  const fila = (T, nombre) => { const f = T.tabla && T.tabla.filas; if (!f) return null; const i = f.findIndex((x) => x.equipo === nombre); return i < 0 ? null : { ...f[i], lugar: f[i].lugar || i + 1 }; };
  // los amistosos de un equipo: ahí la liga a veces escribe el nombre más corto («Tonaya» por «Deportivo Tonaya»)
  const amis = (n) => Ts.filter((T) => amistoso(T) && !cats.includes(T)).flatMap((T) => prox(T).filter((p) => corto(p.local) === corto(n) || corto(p.visita) === corto(n)).map((p) => ({ ...p, T, local: corto(p.local) === corto(n) ? n : p.local, visita: corto(p.visita) === corto(n) ? n : p.visita })))[0];
  const rival = (p, n) => (p.local === n ? p.visita : p.local);
  const sede = (p) => p.sede || L.sede || "";

  function proximoDe(x) {
    const p0 = prox(x.T, x.nombre)[0], pa = amis(x.nombre), p = pa && (!p0 || cuando(pa) < cuando(p0)) ? pa : p0, T = (p && p.T) || x.T;
    if (!p) {
      const pend = x.T.partidos.filter((q) => !jugado(q) && q.estado !== "canceled" && (q.local === x.nombre || q.visita === x.nombre) && !vivo(q, ahora())).sort((a, b) => cuando(b).localeCompare(cuando(a)))[0];
      if (pend) { const w = cuandoTexto(pend); return r(`${x.nombre} jugó contra ${rival(pend, x.nombre)}${w ? " (" + w + ")" : ""}, pero la liga todavía no publica el resultado.${L.calendario ? " Lo que sigue en la liga: " + L.calendario : ""}`, { voz: `${x.nombre} jugó contra ${rival(pend, x.nombre)} ${cuandoVoz(pend)}, pero la liga todavía no publica el resultado.` }); }
      const u = ult(x.T, x.nombre)[0];
      const txt = `${x.nombre} no tiene partido pendiente en el calendario de ${x.T.nombre}.` + (u ? ` Su último partido: ${marcador(u)}.` : "") + (L.calendario ? ` Lo que sigue en la liga: ${L.calendario}` : "");
      return r(txt, { voz: txt.replace(/(\d+) - (\d+)/g, "$1 a $2") });
    }
    const w = cuandoTexto(p), wv = cuandoVoz(p), s = sede(p);
    return r(`${x.nombre} juega contra ${rival(p, x.nombre)}${w ? ", " + w : ""}${s ? ", en " + s : ""} (${/amistos/i.test(p.jornada || "") ? p.jornada : T.nombre + (p.jornada ? ", " + p.jornada : "")}).${p.global ? ` El global de ida va ${p.global}.` : ""}`,
      { voz: `${x.nombre} juega contra ${rival(p, x.nombre)} ${wv}${s ? ", en " + s : ""}.${p.global ? ` El global de ida va ${p.global.replace(/ - /, " a ")}.` : ""}`, acciones: mapa(L) });
  }
  function ultimoDe(x) {
    const u = ult(x.T, x.nombre)[0];
    if (!u) { // la página no trae sus marcadores, pero la tabla sí dice cuántos lleva: no decir que no ha jugado
      const f = fila(x.T, x.nombre);
      if (f && f.pj) return r(`La liga no ha publicado en la página el marcador del último partido de ${x.nombre}. En la tabla de ${x.T.nombre} lleva ${de(f.pj, "jugado")}: ${de(f.g, "ganado")}, ${de(f.e, "empatado")} y ${de(f.p, "perdido")}.`);
      return r(`${x.nombre} todavía no tiene partidos jugados en ${x.T.nombre}.`);
    }
    const gano = (u.local === x.nombre ? u.gl - u.gv : u.gv - u.gl) || (u.pl != null ? (u.local === x.nombre ? u.pl - u.pv : u.pv - u.pl) : 0);
    const como = gano > 0 ? "ganó" : gano < 0 ? "perdió" : "empató";
    return r(`${x.nombre} ${como} su último partido: ${marcador(u)}${u.jornada ? " (" + u.jornada + ")" : ""}.`);
  }
  function lugarDe(x) {
    const f = fila(x.T, x.nombre); if (!f) return r(`Todavía no está publicada la tabla de ${x.T.nombre}.`);
    const t = `${x.nombre} va en el lugar ${f.lugar} de ${x.T.nombre} con ${pts(f.pts)}` + (f.pj != null ? `: ${de(f.pj, "jugado")}, ${de(f.g, "ganado")}, ${de(f.e, "empatado")} y ${de(f.p, "perdido")}.` : ".");
    return r(t);
  }
  function resumenDe(x) {
    const f = fila(x.T, x.nombre), p = prox(x.T, x.nombre)[0], u = ult(x.T, x.nombre)[0], partes = [`${x.nombre} juega en ${x.T.nombre}.`];
    if (f) partes.push(`Va en el lugar ${f.lugar} con ${pts(f.pts)}.`);
    if (u) partes.push(`Último partido: ${marcador(u)}.`);
    if (p) partes.push(`Próximo: contra ${rival(p, x.nombre)}${cuandoTexto(p) ? ", " + cuandoTexto(p) : ""}.`);
    return r(partes.join(" "), { voz: partes.join(" ").replace(/Próximo: contra (.+?), .*\.$/, (m, a) => `Su próximo partido es contra ${a} ${cuandoVoz(p)}.`), sugerencias: [`¿A qué hora juega ${x.nombre}?`, `¿Cómo le fue a ${x.nombre}?`] });
  }

  // Si no entendió, prueba otra vez con las palabras de siempre que suenen parecido a lo que oyó («boneador» por goleador).
  const CLAVES = ["goleador", "goleo", "inscribo", "inscripcion", "tabla", "cancha", "resultados", "partidos", "primero", "lider", "horario", "telefono", "ubicacion", "categorias", "jornada"];
  function responder(q0) {
    const a = contesta(q0); if (a.entendio) return a;
    let cambio = false; const q = tokens(q0).map((w) => { if (w.length < 5 || CLAVES.includes(w)) return w; const [c, v] = CLAVES.map((x) => [x, pareja(x, w)]).sort((m, n) => n[1] - m[1])[0]; if (v < (c === "goleador" && /dor$/.test(w) && !/^(gana|juga|entrena|patrocina|administra|organiza)dor$/.test(w) ? .6 : .7)) return w; cambio = true; return c; }).join(" ");
    const b = cambio ? contesta(q) : a; return b.entendio ? b : a;
  }
  function contesta(q0) {
    const n = plano(q0).slice(0, 300);
    if (!n) return r("Dime tu pregunta.", { entendio: false, sugerencias: SUGERENCIAS });
    if (/^(hola|buen[oa]s?|que tal|buenas tardes|buenos dias|buenas noches|hey|ola)( [a-z]+){0,3}$/.test(n)) return r(`¡Hola! Soy el asistente de ${nombreLiga}. Pregúntame por la tabla, los partidos, el goleo, tu equipo o cómo inscribirte.`, { sugerencias: SUGERENCIAS.slice(0, 4) });
    if (/^(gracias|muchas gracias|ok|okey|vale|perfecto|listo|bye|adios|hasta luego|nos vemos)( [a-z]+){0,3}$/.test(n)) return r("Con gusto. Aquí estoy si necesitas algo más.");
    if (tiene(n, "eres (un )?(robot|humano|persona|maquina|ia\\b)", "con quien hablo", "quien eres", "que eres")) return r(`Soy un asistente automático de ${nombreLiga}: contesto con lo que la liga tiene publicado en su página. No grabo ni guardo lo que dices.`);

    const eqs = equipoEn(n), x = eqs[0];
    const T = torneoEn(n);

    // con equipo: lo suyo
    if (x) {
      if (eqs.length > 1 && eqs[1].T !== x.T && !T) return r(`Hay un ${x.nombre} en ${lista([...new Set(eqs.map((e) => e.T.nombre))])}. ¿De cuál categoría me preguntas?`, { sugerencias: [...new Set(eqs.map((e) => `${e.nombre} de ${e.T.nombre}`))] });
      const y = (T && eqs.find((e) => e.T === T)) || x;
      if (tiene(n, "hora", "cuando", "proxim", "siguiente", "juega", "toca", "dia", "fecha", "rival", "contra quien", "donde juega", "cancha", "en que campo", "horario")) return proximoDe(y);
      if (tiene(n, "como (le )?(fue|quedo|salio)", "gano", "perdio", "empato", "ultimo", "resultado", "marcador", "quedaron")) return ultimoDe(y);
      if (tiene(n, "lugar", "posicion", "puntos", "tabla", "como va", "va en", "clasific", "liguilla")) return lugarDe(y);
      if (tiene(n, "goleador", "goles", "goleo", "anota")) {
        const g = y.T.goleo.filter((s) => s.equipo === y.nombre);
        return g.length ? r(`El goleador de ${y.nombre} es ${g[0].jugador}, con ${g[0].goles} goles en ${y.T.nombre}.`) : r(`No tengo goleadores publicados de ${y.nombre}.`);
      }
      return resumenDe(y);
    }
    // «mi equipo» sin decir cuál: se le pregunta el nombre, con unos de ejemplo para tocar.
    if (tiene(n, "mi equipo", "nuestro equipo", "mi team") && !tiene(n, "inscrib", "inscripc", "registr", "meter", "unir", "apuntar", "nuevo") && equipos.length) {
      const ej = [...new Set(equipos.map((e) => e.nombre))].slice(0, 3);
      return r(`¿Cómo se llama tu equipo? Dime su nombre y te digo cuándo y dónde juega, cómo va en la tabla y su último resultado.`, { voz: "¿Cómo se llama tu equipo? Dime su nombre y te digo cuándo juega.", sugerencias: ej.map((e) => `¿Cuándo juega ${e}?`) });
    }

    if (tiene(n, "cuanto cuesta", "cuanto sale", "cuanto cobran", "costo", "precio", "cuota", "arbitraje", "pagar", "pago", "mensualidad")) {
      const k = [L.costos, (L.inscripciones || {}).costo, (L.pag || {}).fees].filter(Boolean);
      if (k.length) return r(`Lo que publicó la liga: ${k.join(" ")}`);
      const c = pidaA(L); return r(`La liga no ha publicado costos en la página. ${c.texto}`, { voz: `La liga no ha publicado los costos. ${c.voz}`, acciones: contacto(L) });
    }
    if (tiene(n, "inscrib", "inscripc", "registr", "meter (a )?mi equipo", "entrar (a|en) la liga", "unirme", "nuevo equipo", "apuntar")) {
      const i = L.inscripciones || {}, c = pidaA(L, "Para inscribirte"), acc = i.enlace ? [{ tipo: "link", etiqueta: "Inscribir a mi equipo", href: i.enlace }, ...contacto(L)] : contacto(L);
      const base = i.texto || "La liga da los lugares, fechas y requisitos del siguiente torneo.";
      return r(`${base}${L.calendario ? " El torneo de ahora: " + L.calendario : ""} ${i.enlace ? "Puedes inscribirte con el botón de abajo." : c.texto}`.trim(), { voz: `${base} ${i.enlace ? "Te dejo en pantalla el botón para inscribirte." : c.voz}`, acciones: acc });
    }
    if (tiene(n, "donde (es|esta|queda|se juega|juegan)", "ubicacion", "direccion", "como llego", "llegar", "mapa", "en que cancha", "cancha", "campo")) {
      if (!L.sede) return noSe(n);
      return r(`Se juega en ${L.sede}, en Tijuana, Baja California. Te dejo el mapa para llegar.`, { voz: `Se juega en ${L.sede}, en Tijuana. Te dejo en pantalla el mapa para llegar.`, acciones: mapa(L) });
    }
    if (tiene(n, "telefono", "numero", "whatsapp", "contacto", "hablar con", "comunicar", "encargado", "presidente", "oficina", "facebook")) {
      const p = L.pag || {};
      if (p.phone) return r(`El teléfono de la liga es ${p.phone}${p.whatsapp ? ", también con WhatsApp" : ""}.${p.office ? " " + p.office : ""}`, { voz: `El teléfono de la liga es ${telVoz(p.phone)}${p.whatsapp ? ", también con WhatsApp" : ""}.`, acciones: contacto(L) });
      return r("La liga atiende por su página de Facebook. Te dejo el botón.", { acciones: contacto(L) });
    }

    // por categoría o de toda la liga
    const lugar = T ? [T] : Ts;
    if (tiene(n, "categoria", "categorias", "torneos", "divisiones", "fuerzas", "que hay")) {
      return r(`${nombreLiga} tiene ${cats.length} categorías: ${lista(cats.map((t) => `${t.nombre} (${Math.max(t.total || 0, t.equipos.length)} equipos)`))}.`);
    }
    if (/^(los )?equipos$/.test(n)) return r(`${nombreLiga} tiene ${cats.length} categorías: ${lista(cats.map((t) => `${t.nombre} con ${t.equipos.length} equipos`))}. ¿De cuál te digo los equipos?`, { sugerencias: cats.map((t) => `Equipos de ${t.nombre}`) });
    if (tiene(n, "que equipos", "cuales equipos", "cuantos equipos", "equipos hay", "lista de equipos", "equipos de", "equipos en", "equipos juegan")) {
      if (!T) return r(`Hay ${cats.length} categorías: ${lista(cats.map((t) => `${t.nombre} con ${t.equipos.length} equipos`))}. ¿De cuál te digo los equipos?`, { sugerencias: cats.map((t) => `Equipos de ${t.nombre}`) });
      return r(`En ${T.nombre} juegan ${T.equipos.length} equipos: ${lista(T.equipos.map((e) => e.nombre))}.`, { voz: `En ${T.nombre} juegan ${T.equipos.length} equipos. Te los dejo en pantalla.` });
    }
    if (tiene(n, "goleador", "goleo", "mas goles", "pichichi", "anotador", "romper redes")) {
      const g = lugar.filter((t) => t.goleo[0]); if (!g.length) return r("Todavía no hay goleo publicado.");
      return r(g.map((t) => `${t.nombre}: ${t.goleo[0].jugador}, de ${t.goleo[0].equipo}, con ${t.goleo[0].goles} goles`).join(". ") + ".");
    }
    if (L.calendario && tiene(n, "semifinal", "final\\b", "liguilla", "cuando (empieza|inicia|termina|acaba)", "siguiente torneo", "proximo torneo")) return r(L.calendario);
    if (tiene(n, "proxim", "siguiente", "cuando (es|son|hay|toca|juegan|empieza|sigue)", "calendario", "rol de juego", "que partidos", "semifinal", "final", "jornada que sigue")) {
      const ps = lugar.flatMap((t) => prox(t).map((p) => ({ ...p, t }))).sort((a, b) => cuando(a).localeCompare(cuando(b))).slice(0, 3);
      if (!ps.length) return r(L.calendario ? `Todavía no están los partidos en el calendario. ${L.calendario}` : "Todavía no están cargados los próximos partidos.");
      return r("Próximos partidos: " + ps.map((p) => `${p.local} contra ${p.visita}${cuandoTexto(p) ? ", " + cuandoTexto(p) : ""} (${p.t.nombre})`).join("; ") + ".",
        { voz: "Los próximos partidos son: " + ps.map((p) => `${p.local} contra ${p.visita}, ${cuandoVoz(p)}`).join("; ") + "." });
    }
    if (tiene(n, "resultado", "marcador", "como quedaron", "ultimos partidos", "ultimo partido", "como quedo")) {
      const ps = lugar.map((t) => ({ t, p: ult(t)[0] })).filter((x) => x.p);
      if (!ps.length) return r("Todavía no hay resultados publicados.");
      return r("Últimos resultados: " + ps.map(({ t, p }) => `${t.nombre}, ${marcador(p)}`).join("; ") + ".");
    }
    if (tiene(n, "lider", "primer lugar", "quien va (primero|arriba|en primer)", "primero", "punta", "tabla", "posiciones", "quien va ganando", "superlider")) {
      const ls = lugar.filter((t) => t.tabla && t.tabla.filas[0]); if (!ls.length) return r("Todavía no hay tabla publicada.");
      return r(ls.map((t) => `${t.nombre}: ${t.tabla.filas[0].equipo} con ${pts(t.tabla.filas[0].pts)}`).join(". ") + ".");
    }
    if (tiene(n, "a que hora", "horario", "dias de juego", "que dias", "cuando se juega", "a que horas")) {
      const p = (L.pag || {}).play; if (p) return r(`Días y horas de juego: ${p}`);
      return noSe(n);
    }
    if (tiene(n, "reglamento", "reglas", "puntos por", "desempate")) return noSe(n);
    if (T) { const f = T.tabla && T.tabla.filas[0], u = ult(T)[0]; return r(`${T.nombre}: ${T.fase || T.temporada || ""}.${f ? ` Va arriba ${f.equipo} con ${pts(f.pts)}.` : ""}${u ? ` Último partido: ${marcador(u)}.` : ""}`, { sugerencias: [`¿Quién es el goleador de ${T.nombre}?`, `Equipos de ${T.nombre}`] }); }
    return noSe(n);
  }

  // Lo que ve un motor externo (CHAT.server): solo lo público, recortado.
  function contexto() {
    const c = { liga: nombreLiga, sede: L.sede || "", calendario: L.calendario || "", torneos: Ts.map((T) => ({ nombre: T.nombre, fase: T.fase, equipos: T.equipos.map((e) => e.nombre),
      tabla: (T.tabla ? T.tabla.filas : []).slice(0, 10).map((f) => ({ equipo: f.equipo, pts: f.pts })), goleo: T.goleo.slice(0, 3), proximos: prox(T).slice(0, 6).map((p) => ({ local: p.local, visita: p.visita, cuando: cuandoTexto(p), sede: sede(p) })),
      ultimos: ult(T).slice(0, 6).map((p) => ({ local: p.local, visita: p.visita, goles: [p.gl, p.gv] })) })) };
    return JSON.stringify(c).slice(0, 6000);
  }
  return { responder, contexto, nombreLiga, contacto: () => contacto(L) };
}
