// De qué hablan los videos: lo que la liga ya tiene publicado, sin inventar nada. Es puro (no toca la pantalla): lo prueba tests/unit/test_estudio.mjs.
// momento(): lo siguiente que se juega.   noticias(): el top 10 de la última jornada jugada.
import { oficiales } from "../../reforma/oficiales.js";
export const DIAS = "DOMINGO LUNES MARTES MIÉRCOLES JUEVES VIERNES SÁBADO".split(" "), MES = "ENERO FEBRERO MARZO ABRIL MAYO JUNIO JULIO AGOSTO SEPTIEMBRE OCTUBRE NOVIEMBRE DICIEMBRE".split(" ");
const U = "cero uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciséis diecisiete dieciocho diecinueve veinte veintiuno veintidós veintitrés veinticuatro veinticinco veintiséis veintisiete veintiocho veintinueve".split(" "), DZ = "x x x treinta cuarenta cincuenta sesenta setenta ochenta noventa".split(" ");
export function letra(k, eq = false) { k = Math.trunc(+k); if (k >= 2000) return "dos mil" + (k > 2000 ? " " + letra(k - 2000) : ""); if (k >= 100) return k === 100 ? "cien" : k < 200 ? "ciento " + letra(k - 100, eq) : String(k); const r = k < 30 ? U[k] : DZ[Math.floor(k / 10)] + (k % 10 ? " y " + U[k % 10] : ""); return eq ? r.replace(/uno$/, r.startsWith("veinti") ? "ún" : "un") : r; }
const SIGLA = Object.fromEntries([..."ABCDEFGHIJKLMNÑOPQRSTUVWXYZ"].map((c, i) => [c, "a be ce de e efe ge hache i jota ka ele eme ene eñe o pe cu erre ese te u ve doblevé equis ye zeta".split(" ")[i]]));
const FON = { Barcel: "Barsél", Sinpot: "Sinpót", XI: "Once", "1ra": "Primera", "2da": "Segunda", "3ra": "Tercera", "4ta": "Cuarta" };
// El nombre como se dice en voz alta: sin «F.C.» y con las siglas deletreadas
export function dicho(n) { n = String(n || ""); if (!/^([A-ZÑ]\.)+$/.test(n)) n = n.replace(/\s*\bF\.?\s?C\.?$/, ""); n = n.replace(/(?:[A-ZÑ]\.){2,}/g, (m) => [...m].filter((c) => c !== ".").map((c) => SIGLA[c] || c).join(" ") + " "); return n.replace(/[\p{L}\d]+/gu, (m) => FON[m] || m).replace(/ +/g, " ").trim(); }
export const corto = (e) => String(e || "").replace(/^(Deportivo|Dep\.?|Club|Atlético)\s+/, "").replace(/\s*\bF\.?\s?C\.?$/, "").trim().toUpperCase();
// La división, como cabe en un letrero: «Amistosos de fin de año» se lee «AMISTOSOS»
export const rama = (n) => (/^amistosos?\b/i.test(n) ? "AMISTOSOS" : String(n || "").toUpperCase());
export const junta = (L) => L.slice(0, -1).join(", ") + (L.length > 1 ? (/^h?i(?!e)/i.test(L[L.length - 1]) ? " e " : " y ") : "") + L[L.length - 1];
export const may = (s) => s.slice(0, 1).toUpperCase() + s.slice(1);

const ZONA = "America/Tijuana", FMT = new Intl.DateTimeFormat("en-CA", { timeZone: ZONA, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
// Una fecha en la hora de la liga: { d: día absoluto (para restar), y, m, n, w, h, mi }
export function local(f) { const p = Object.fromEntries(FMT.formatToParts(new Date(f)).map((x) => [x.type, x.value])), d = Date.UTC(+p.year, p.month - 1, +p.day) / 864e5; return { d, y: +p.year, m: p.month - 1, n: +p.day, w: (d + 4) % 7, h: +p.hour, mi: +p.minute }; }
const dia = (y, m, n) => { const d = Date.UTC(y, m, n) / 864e5; return { d, y, m, n, w: (d + 4) % 7 }; };
const hora = (f) => `${f.h % 12 || 12}:${String(f.mi).padStart(2, "0")} ${f.h < 12 ? "AM" : "PM"}`;
// «Ángel e Iván», «Botafogo e Italia»: la «y» se vuelve «e» antes de i
export const suave = (t) => t.replace(/ y (?=[Hh]?[iíIÍ](?!e))/g, " e ");
const horaVoz = (f) => { const h = f.h % 12 || 12; return (h === 1 ? "a la una" : "a las " + letra(h)) + (f.mi ? (f.mi === 30 ? " y media" : f.mi === 15 ? " y cuarto" : " " + (f.mi < 30 ? "y " : "") + letra(f.mi)) : "") + (f.h < 12 ? " de la mañana" : f.h < 19 ? " de la tarde" : " de la noche"); };
export const jugado = (p) => p.estado === "played" || (p.gl != null && p.gv != null);
const cons = (p) => /consolaci/i.test(p.jornada || ""), filas = (t) => (t.tabla && t.tabla.filas) || [], glob = (p) => (String(p.global || "").match(/\d+/g) || []).map(Number);

// Cómo se nombra una jornada: en grande, corto y dicha
export function nombreJornada(j, vuelta = true) {
  const m = /^(?:jornada|j)\s*(\d+)/i.exec(j || ""); if (m) return { titulo: "JORNADA " + m[1], corto: "JORNADA", voz: "la jornada " + letra(m[1]), num: m[1], vuelta: "" };
  const [base, v = ""] = String(j || "Jornada").split(/,\s*/), b = base.toLowerCase(), vz = vuelta && v ? " de " + v.toLowerCase() : "";
  const voz = /^amistos/.test(b) ? "los amistosos" : /^cuartos/.test(b) ? "los cuartos de final" : /^octavos/.test(b) ? "los octavos de final" : /^semi/.test(b) ? "las semifinales" : /final/.test(b) ? "la gran final" : /^jornada|^eliminatoria/.test(b) || !b ? "la jornada" : "la jornada";
  return { titulo: (base + (v ? " · " + v : "")).toUpperCase(), corto: /^semi/.test(b) ? "SEMIS" : base.split(" ")[0].toUpperCase(), voz: voz + (/^amistos/.test(b) ? "" : vz), num: "", vuelta: v.toUpperCase() };
}
// Las fechas grandes que la liga escribe en su calendario («Semifinales: ida del 8 al 11 de enero…»)
export function rondas(L, k = 1) {
  const c = L.calendario || "", y = +(/de (\d{4})/.exec(c) || [])[1]; if (!y) return []; const R = [], m = /ida (?:del|el(?: \p{L}+)?) (\d+)(?: al (\d+))?(?: de (\p{L}+))?, vuelta (?:del|el(?: \p{L}+)?) (\d+)(?: al (\d+))?(?: de (\p{L}+))?/u.exec(c), f = /[Ff]inal: (?:\w+ )?(\d+) de (\w+)/.exec(c), M = (s) => MES.indexOf((s || "").toUpperCase());
  if (m) { const i = M(m[3] || m[6]), j = M(m[6] || m[3]); if (i >= 0) R.push({ t: "SEMIFINALES", corto: "SEMIS", v: "IDA", a: dia(y, i, +m[1]), b: dia(y, i, +(m[2] || m[1])), n: 2 * k }, { t: "SEMIFINALES", corto: "SEMIS", v: "VUELTA", a: dia(y, j, +m[4]), b: dia(y, j, +(m[5] || m[4])), n: 2 * k }); }
  if (f && M(f[2]) >= 0) { const x = dia(y, M(f[2]), +f[1]); R.push({ t: "GRAN FINAL", corto: "FINAL", v: "", a: x, b: x, n: k }); } return R;
}
const base = (a, b, hoy) => ({ a: a.n, b: b.n, da: DIAS[a.w], db: DIAS[b.w], mes: MES[b.m], mes_a: MES[a.m], faltan: a.d - hoy.d, dias: b.d - a.d + 1, clave: `${a.y}-${a.m + 1}-${a.n}` });
const goleadores = (Ts) => Ts.flatMap((t) => (t.goleo || []).filter((g) => g.jugador).map((g) => ({ j: g.jugador.toUpperCase(), voz: g.jugador, goles: +g.goles, cat: rama(t.nombre), catv: dicho(t.nombre), eq: corto(g.equipo), eqv: dicho(g.equipo) }))).sort((a, b) => b.goles - a.goles);
const lideres = (Ts) => (Ts.length === 1 ? filas(Ts[0]).slice(0, 3).map((f, i) => ({ eq: corto(f.equipo), voz: dicho(f.equipo), cat: ["PRIMER LUGAR", "SEGUNDO LUGAR", "TERCER LUGAR"][i], catv: ["primer lugar", "segundo lugar", "tercer lugar"][i], pts: f.pts, gf: f.gf, g: f.g })) : Ts.filter((t) => filas(t)[0]).map((t) => { const f = filas(t)[0]; return { eq: corto(f.equipo), voz: dicho(f.equipo), cat: rama(t.nombre), catv: dicho(t.nombre), pts: f.pts, gf: f.gf, g: f.g }; }));
export const partidosTexto = (m) => m.modo === "partidos";

// Sin cruces publicados no hay partido que anunciar: el mano a mano es por el goleo, y siempre entre dos de la misma división, que sí se pelean lo mismo. Nunca lleva fecha ni fase.
export function dueloDeGoleo(g) {
  const div = {}; g.forEach((x) => (div[x.cat] = div[x.cat] || []).push(x)); const L = Object.values(div).filter((d) => d.length > 1).sort((p, q) => q[0].goles + q[1].goles - p[0].goles - p[1].goles)[0]; if (!L) return null;
  const lado = (x) => ({ eq: x.j, voz: x.voz, num: x.goles, de: x.eq, dev: x.eqv, cat: x.cat }); return { tipo: "goleo", a: lado(L[0]), b: lado(L[1]), cat: L[0].cat, catv: L[0].catv, sigue: L.slice(2), L, glob: `${L[0].goles}-${L[1].goles}` };
}

export function momento(L, Ts, ahora = Date.now()) {
  Ts = oficiales(Ts);
  const hoy = local(ahora), pos = new Map(); Ts.forEach((t) => filas(t).forEach((f, i) => pos.set(t.nombre + "|" + f.equipo, [i + 1, f])));
  const P = Ts.flatMap((t) => (t.partidos || []).filter((p) => !jugado(p) && p.estado !== "canceled" && p.fecha && p.local && p.visita).map((p) => ({ f: local(p.fecha), ms: +new Date(p.fecha), t, p }))).filter((x) => x.f.d >= hoy.d && x.f.d <= hoy.d + 9 && x.ms > ahora - 36e5).sort((a, b) => a.ms - b.ms);
  const comun = { lideres: lideres(Ts), goleo: goleadores(Ts), rondas: rondas(L, Ts.length).filter((r) => r.b.d >= hoy.d).map((r) => ({ t: r.t + (r.v ? " " + r.v : ""), a: r.a.n, b: r.b.n, mes: MES[r.b.m], dia: DIAS[r.a.w] })) }; const fin = rondas(L, Ts.length).find((r) => r.corto === "FINAL" && r.b.d >= hoy.d); comun.final = fin ? { n: String(fin.a.n), dia: DIAS[fin.a.w], mes: MES[fin.a.m] } : null;
  if (P.length) {
    const p0 = P.filter((x) => !cons(x.p)).length ? P.filter((x) => !cons(x.p)) : P, nom = {}; p0.forEach(({ p }) => (nom[p.jornada] = (nom[p.jornada] || 0) + 1)); const j = nombreJornada(Object.keys(nom).sort((a, b) => nom[b] - nom[a])[0]), a = p0[0].f, b = p0[p0.length - 1].f;
    // el partido estelar: si es vuelta, el global más cerrado; si no, los rivales mejor colocados
    const peso = ({ t, p }) => { const q = [p.local, p.visita].map((e) => (pos.get(t.nombre + "|" + e) || [99, { pts: 0 }])[1].pts || 0), g = glob(p); return (g.length === 2 ? Math.abs(g[0] - g[1]) : Math.abs(q[0] - q[1]) / 6) * 1000 - (q[0] + q[1]); };
    const { f, t, p } = p0.slice().sort((x, y) => peso(x) - peso(y))[0], g = glob(p), lado = (e) => { const [i, r] = pos.get(t.nombre + "|" + e) || [0, {}]; return { eq: corto(e), voz: dicho(e), pts: r.pts, pos: i, gf: r.gf }; };
    return { modo: "partidos", titulo: j.titulo, corto: j.corto, gigante: j.corto, titv: j.voz, num: j.num, vuelta: j.vuelta, ...base(a, b, hoy), n: p0.length, vivos: new Set(p0.flatMap((x) => [x.t.nombre + x.p.local, x.t.nombre + x.p.visita])).size,
      lista: p0.map((x) => ({ a: corto(x.p.local), b: corto(x.p.visita), an: x.p.local, bn: x.p.visita, catn: x.t.nombre, dia: DIAS[x.f.w].slice(0, 3) + " " + x.f.n, hora: hora(x.f), cat: rama(x.t.nombre), glob: glob(x.p).join("-") })),
      estelar: { tipo: "partido", a: lado(p.local), b: lado(p.visita), dia: DIAS[f.w], n: f.n, mes: MES[f.m], hora: hora(f), cat: rama(t.nombre), catv: dicho(t.nombre), glob: g.length === 2 ? g.join("-") : "", cuando: `${DIAS[f.w].toLowerCase()} ${letra(f.n)}, ${horaVoz(f)}` }, ...comun };
  }
  const R = rondas(L, Ts.length).find((r) => r.b.d >= hoy.d); if (!R) return null; const g = comun.goleo;
  return { modo: "fase", titulo: R.t + (R.v ? " · " + R.v : ""), corto: R.corto, gigante: R.corto, vuelta: R.v, titv: R.corto === "FINAL" ? "la gran final" : "las semifinales" + (R.v === "VUELTA" ? " de vuelta" : ""), num: "", ...base(R.a, R.b, hoy), n: R.n, vivos: R.n * (R.corto === "FINAL" ? 2 : 2), lista: [],
    estelar: dueloDeGoleo(g), ...comun };
}

// La última jornada ya jugada de cada categoría (sin la consolación, si hay otra)
export function ultima(t) { const m = new Map(); (t.partidos || []).filter((p) => jugado(p) && p.jornada).forEach((p) => { const x = m.get(p.jornada) || { j: p.jornada, t: 0, o: 0, L: [] }; x.t = Math.max(x.t, +new Date(p.fecha || p.pub || 0)); x.o = Math.max(x.o, t.partidos.indexOf(p)); x.L.push(p); m.set(p.jornada, x); }); const js = [...m.values()].sort((a, b) => b.t - a.t || b.o - a.o); return js.find((x) => !cons({ jornada: x.j })) || js[0] || null; }

export const fechasVoz = (m) => (m.dias === 1 ? `el ${m.da.toLowerCase()} ${letra(m.a)} de ${m.mes.toLowerCase()}` : `del ${letra(m.a)}${m.mes_a !== m.mes ? " de " + m.mes_a.toLowerCase() : ""} al ${letra(m.b)} de ${m.mes.toLowerCase()}`);
