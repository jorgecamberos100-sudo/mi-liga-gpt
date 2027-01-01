// Qué conviene publicar y qué día: arma la semana de la liga con lo que ya tiene publicado (la última jornada jugada y lo que sigue). Es puro: no toca la pantalla ni publica nada. Lo prueba tests/unit/test_plan.mjs.
// La idea: resultados cuando están frescos, tablas a media semana, y comerciales cuando se acerca el partido.
import { oficiales, amistoso } from "../../reforma/oficiales.js";
import { momento, ultima, local, DIAS, MES } from "./momento.js";
import { noticiero } from "./redaccion.js";

const ZONA = "America/Tijuana", DIA = 864e5;
// El momento exacto (ms) de un día absoluto a cierta hora en Tijuana, también con el cambio de horario
export function hora(d, h, mi = 0) { const pide = d * DIA + (h * 60 + mi) * 6e4; let t = pide + 8 * 36e5; for (let i = 0; i < 2; i++) { const l = local(t); t += pide - (l.d * DIA + (l.h * 60 + l.mi) * 6e4); } return t; }
export const nombreDia = (ms) => { const l = local(ms); return `${DIAS[l.w][0] + DIAS[l.w].slice(1).toLowerCase()} ${l.n} de ${MES[l.m].toLowerCase()}`; };
export const nombreHora = (ms) => { const l = local(ms); return `${l.h % 12 || 12}:${String(l.mi).padStart(2, "0")} ${l.h < 12 ? "a. m." : "p. m."}`; };
export const RITMOS = [[3, "Tranquilo: 3 a la semana"], [5, "Parejo: 5 a la semana"], [8, "Con todo: 8 a la semana"]], REDES = [["facebook", "Facebook"], ["instagram", "Instagram"], ["tiktok", "TikTok"]];

// { L, Ts, ahora, cuantos, estilos: claves de los comerciales disponibles } → [{ id, tipo, formato, division, dia, estilo, cuando, titulo, porque, espera, redes }]
//   espera: texto de lo que falta para poder armarlo (un noticiero de partidos que todavía no se juegan), o null si ya se puede.
export function semana({ L, Ts, ahora = Date.now(), cuantos = 5, estilos = [] }) {
  const am = Ts.find((t) => amistoso(t)), A = am && Ts.length > 1 ? momento(L, [am], ahora) : null; Ts = oficiales(Ts);
  const hoy = local(ahora), C = [], M = momento(L, Ts, ahora), N = noticiero(L, Ts, ahora, {}), con = Ts.filter((t) => ultima(t)), nd = (d) => DIAS[(d + 4) % 7].toLowerCase(), pon = (peso, d, h, o) => { let k = Math.max(d, hoy.d); if (hora(k, h) < ahora + 18e5) k++; if (k <= hoy.d + 6) C.push({ peso, d: k, h, formato: "vertical", division: null, dia: null, estilo: null, espera: null, redes: ["facebook", "instagram", "tiktok"], ...o }); };
  const ini = M ? hoy.d + M.faltan : null, fin = M ? ini + M.dias - 1 : null, lejos = ini === null || ini - hoy.d > 3;
  // Un solo noticiero por división a la semana, para no repetir las mismas noticias: el de su última jornada, o el de la que viene si se juega esta semana y los resultados que hay ya no son nuevos.
  // (Los noticieros de toda la liga y los de un solo día se siguen pudiendo hacer; nada más no se recomiendan.)
  const unico = con.length < 2 && Ts.length < 2, cierra = (t) => { const m = momento(L, [t], ahora); return m ? hoy.d + m.faltan + m.dias - 1 : Infinity; }, edad = (t) => { const u = ultima(t); return u && u.t ? hoy.d - local(u.t).d : 99; };
  (N ? Ts : Ts.filter((t) => cierra(t) < Infinity)).forEach((t, i) => {
    const f = cierra(t), hay = con.includes(t) && !!(noticiero(L, [t], ahora, { torneo: t.id }) || { lista: [] }).lista.length, de = unico ? "" : ` de ${t.nombre}`, o = { tipo: "noticias", division: unico ? null : t.id };
    if (f + 1 + (i >> 1) <= hoy.d + 6 && !(hay && edad(t) <= 3)) pon(1 + i * .5, f + 1 + (i >> 1), i % 2 ? 12 : 19, { ...o, titulo: `Noticiero${de} de la jornada que viene`, porque: "Al día siguiente es cuando todos buscan cómo quedaron.", espera: `Se arma cuando captures los resultados del ${nd(f)}.` });
    else if (hay) pon(1 + i * .9, hoy.d + i * (lejos ? 2 : 1), 19, { ...o, titulo: `Noticiero Top 10${de}`, porque: i ? `Solo habla de ${t.nombre}: a esos equipos les toca más tiempo en pantalla.` : "Los resultados interesan más mientras están frescos: es lo primero que conviene subir." });
  });
  con.forEach((t, i) => { if (t.tabla && t.tabla.filas && t.tabla.filas.length) pon(3.4 + i, hoy.d + 2 + i, 13, { tipo: "tabla", division: t.id, formato: "imagen", redes: ["facebook", "instagram"], titulo: `Tabla de ${t.nombre}`, porque: "La tabla mantiene la plática entre una jornada y otra." }); if ((t.goleo || []).length) pon(5 + i, hoy.d + 3 + i, 13, { tipo: "goleo", division: t.id, formato: "imagen", redes: ["facebook", "instagram"], titulo: `Goleadores de ${t.nombre}`, porque: "Los goleadores y sus amigos la comparten." }); });
  if (A && A.modo === "partidos") pon(1.3, hoy.d + A.faltan - 1, 12, { tipo: "promo", division: am.id, titulo: `Comercial: ${A.titulo.toLowerCase().replace(/^\p{L}/u, (c) => c.toUpperCase())}`, porque: "Un día antes, para que todos lleguen a su partido." });
  if (M) {
    const duelo = estilos.find((k) => ["c10", "c11", "c12", "c13", "c14"].includes(k)) || null, que = M.titulo.toLowerCase().replace(/^\p{L}/u, (c) => c.toUpperCase());
    pon(lejos ? 2 : 1.2, lejos ? hoy.d + 2 : ini - 2, 18, { tipo: "promo", titulo: `Comercial: ${que}`, porque: lejos ? `Avisa con tiempo: para entonces faltan ${M.faltan - 2} días.` : "Dos días antes la gente todavía puede apartar el día." });
    pon(1.6, ini - 1, 12, { tipo: "promo", estilo: duelo, titulo: "Comercial de enfrentamientos", porque: "Un día antes: quién contra quién y a qué hora." });
    if (Ts.length > 1) Ts.forEach((t, i) => momento(L, [t], ahora) && pon(4.2 + i, ini - 3 + i, 19, { tipo: "promo", division: t.id, titulo: `Comercial de ${t.nombre}`, porque: "Uno por división, para que todas tengan el suyo." }));
  }
  // los de más peso, sin pasar de dos por día (de uno, si son pocas y no es noticiero) y sin dos a la misma hora
  const S = [], dia = {}; for (const c of C.sort((a, b) => a.peso - b.peso || a.d - b.d)) { if (S.length >= cuantos) break; let k = c.d; while (k <= hoy.d + 6 && (dia[k] || []).length >= (cuantos > 7 || c.tipo === "noticias" ? 2 : 1)) k++; if (k > hoy.d + 6 || (c.espera === null && c.tipo === "promo" && ini !== null && k > fin)) continue; let h = c.h; if ((dia[k] || []).includes(h)) h = h >= 18 ? 12 : 19; (dia[k] ||= []).push(h); S.push({ ...c, d: k, h }); }
  return S.map(({ peso, d, h, ...c }) => ({ ...c, cuando: hora(d, h), id: [c.tipo, c.division || "liga", c.dia || "", c.estilo || "", d].join("|"), estado: "nueva" })).sort((a, b) => a.cuando - b.cuando);
}

// El recordatorio para el calendario del celular (archivo .ics): avisa 10 minutos antes de cada publicación
export function calendario(P, liga, url) {
  const f = (ms) => new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, ""), x = (s) => String(s).replace(/([\\;,])/g, "\\$1").replace(/\n/g, "\\n");
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Mi Liga//Publicaciones//ES", ...P.flatMap((p) => ["BEGIN:VEVENT", `UID:${encodeURIComponent(p.id)}@mi-liga`, `DTSTAMP:${f(p.cuando)}`, `DTSTART:${f(p.cuando)}`, `DTEND:${f(p.cuando + 9e5)}`, `SUMMARY:${x(`Publicar: ${p.titulo}`)}`, `DESCRIPTION:${x(`${liga}. ${(p.redes || []).map((r) => (REDES.find((y) => y[0] === r) || [])[1]).filter(Boolean).join(", ")}${url ? "\n" + url : ""}`)}`, "BEGIN:VALARM", "ACTION:DISPLAY", "TRIGGER:-PT10M", `DESCRIPTION:${x(p.titulo)}`, "END:VALARM", "END:VEVENT"]), "END:VCALENDAR"].join("\r\n");
}
