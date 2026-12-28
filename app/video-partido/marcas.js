// Lo que se marca durante el partido (gol, tiro, tarjeta…) y lo que sale de ahí: reloj, marcador, estadísticas y mapa. Puras cuentas, sin pantalla.
// Una marca: { id, tipo, equipo: "l" | "v" | null, jugador, jid, x, y, en (hora en milisegundos), min, tiempo }
// x va de 0 a 1 hacia la portería que ataca ese equipo; y de 0 a 1 de izquierda a derecha.
export const TIPOS = {
  gol: { n: "Gol", ns: "Goles", clip: 1, antes: 12, despues: 9, peso: 10 },
  atajada: { n: "Atajada", ns: "Atajadas", clip: 1, antes: 9, despues: 5, peso: 7 },
  tiro: { n: "Tiro a gol", ns: "Tiros a gol", clip: 1, antes: 8, despues: 5, peso: 6 },
  fuera: { n: "Tiro desviado", ns: "Tiros desviados", clip: 0, antes: 8, despues: 4, peso: 3 },
  jugada: { n: "Jugadón", ns: "Jugadones", clip: 1, antes: 12, despues: 5, peso: 8 },
  corner: { n: "Tiro de esquina", ns: "Tiros de esquina", clip: 0, antes: 3, despues: 10, peso: 2 },
  falta: { n: "Falta", ns: "Faltas", clip: 0, antes: 7, despues: 5, peso: 1 },
  amarilla: { n: "Tarjeta amarilla", ns: "Amarillas", clip: 1, antes: 10, despues: 8, peso: 4 },
  roja: { n: "Tarjeta roja", ns: "Rojas", clip: 1, antes: 12, despues: 10, peso: 9 },
};
// Del reloj, no son jugadas: «balon» dice de quién es la pelota (posesión).
export const RELOJ = ["inicia", "descanso", "segundo", "termina", "balon"];
export const esJugada = (m) => !!TIPOS[m.tipo];

const orden = (ms) => ms.slice().sort((a, b) => a.en - b.en);
const cuando = (ms, tipo) => (orden(ms).find((m) => m.tipo === tipo) || {}).en;
// En qué va el partido: { fase: "antes" | "1T" | "descanso" | "2T" | "final", seg }. La mitad (minutos) se usa para el reloj del segundo tiempo.
export function reloj(ms, ahora = Date.now(), mitad = 45) {
  const a = cuando(ms, "inicia"), d = cuando(ms, "descanso"), s = cuando(ms, "segundo"), f = cuando(ms, "termina"), t = (x, y) => Math.max(0, Math.floor((y - x) / 1000));
  if (!a) return { fase: "antes", seg: 0 };
  if (f && ahora >= f) return { fase: "final", seg: s ? mitad * 60 + t(s, f) : t(a, f) };
  if (s && ahora >= s) return { fase: "2T", seg: mitad * 60 + t(s, ahora) };
  if (d && ahora >= d) return { fase: "descanso", seg: t(a, d) };
  return { fase: "1T", seg: t(a, ahora) };
}
export const mmss = (s) => String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(Math.floor(s % 60)).padStart(2, "0");
export const minuto = (ms, en, mitad = 45) => Math.floor(reloj(ms, en, mitad).seg / 60) + 1;
export const marcador = (ms) => ({ l: ms.filter((m) => m.tipo === "gol" && m.equipo === "l").length, v: ms.filter((m) => m.tipo === "gol" && m.equipo === "v").length });

// Posesión: se toca de quién es la pelota y se suma el tiempo de cada uno, sin contar el descanso. null si nadie la llevó.
export function posesion(ms, ahora = Date.now()) {
  const o = orden(ms); let de = null, desde = 0, corre = false; const s = { l: 0, v: 0 }, cierra = (t) => { if (corre && de) s[de] += t - desde; desde = t; };
  for (const m of o) { if (m.tipo === "balon") { cierra(m.en); de = m.equipo; } else if (m.tipo === "inicia" || m.tipo === "segundo") { cierra(m.en); corre = true; } else if (m.tipo === "descanso" || m.tipo === "termina") { cierra(m.en); corre = false; } }
  cierra(ahora); const t = s.l + s.v; return t < 20000 ? null : { l: Math.round(s.l / t * 100), v: 100 - Math.round(s.l / t * 100) };
}

// Las estadísticas del partido, renglón por renglón: [clave, nombre, local, visita].
export function estadisticas(ms, ahora) {
  const n = (t, e) => ms.filter((m) => m.tipo === t && m.equipo === e).length, p = posesion(ms, ahora), F = [];
  if (p) F.push(["posesion", "Posesión", p.l, p.v, "%"]);
  F.push(["gol", "Goles", n("gol", "l"), n("gol", "v")]);
  const tiros = (e) => n("gol", e) + n("tiro", e) + n("fuera", e), aPuerta = (e) => n("gol", e) + n("tiro", e);
  F.push(["tiros", "Tiros", tiros("l"), tiros("v")], ["puerta", "Tiros a gol", aPuerta("l"), aPuerta("v")]);
  F.push(["punteria", "Puntería", tiros("l") ? Math.round(aPuerta("l") / tiros("l") * 100) : 0, tiros("v") ? Math.round(aPuerta("v") / tiros("v") * 100) : 0, "%"]);
  for (const t of ["atajada", "corner", "falta", "amarilla", "roja"]) F.push([t, TIPOS[t].ns, n(t, "l"), n(t, "v")]);
  return F.filter(([k, , a, b]) => a || b || ["gol", "tiros"].includes(k));
}
// Lo de un jugador en una lista de marcas (de uno o de muchos partidos).
export function deJugador(ms) { const n = (t) => ms.filter((m) => m.tipo === t).length; return { goles: n("gol"), tiros: n("gol") + n("tiro") + n("fuera"), puerta: n("gol") + n("tiro"), atajadas: n("atajada"), jugadas: n("jugada"), amarillas: n("amarilla"), rojas: n("roja") }; }
// Minuto a minuto: cuánto apretó cada equipo en cada tramo (para la gráfica del partido).
export function empuje(ms, tramo = 5, mitad = 45) {
  const js = ms.filter(esJugada), fin = Math.max(mitad * 2, ...js.map((m) => m.min || 0)), n = Math.ceil(fin / tramo), out = Array.from({ length: n }, (_, i) => ({ desde: i * tramo, l: 0, v: 0 }));
  js.forEach((m) => { const c = out[Math.min(n - 1, Math.floor(((m.min || 1) - 1) / tramo))], p = { gol: 5, tiro: 3, fuera: 2, corner: 2, jugada: 3 }[m.tipo]; if (c && p && m.equipo) c[m.equipo] += p; });
  return out;
}
// De una lista de marcas, cuáles valen para el resumen del partido, de la más importante a la menos, y luego en orden de tiempo.
export const mejores = (ms, max = 8) => orden(ms.filter((m) => esJugada(m) && TIPOS[m.tipo].clip)).map((m, i) => [m, TIPOS[m.tipo].peso + i / 1000]).sort((a, b) => b[1] - a[1]).slice(0, max).map(([m]) => m).sort((a, b) => a.en - b.en);
// La ventana de video de una marca, en hora del reloj.
export const ventana = (m) => { const t = TIPOS[m.tipo] || TIPOS.jugada; return [m.en - t.antes * 1000, m.en + t.despues * 1000]; };
