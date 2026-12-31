// Que ningún video se parezca al anterior: cada cosa (plantilla, escudo que entra, escudo que sale, música, cada jugador) se va turnando,
// y no se repite hasta que ya salieron todas las demás. Es puro (no toca la pantalla): lo prueba tests/unit/test_estudio.mjs.
export const semilla = (t) => [...String(t)].reduce((s, c) => Math.imul(s ^ c.codePointAt(0), 16777619) >>> 0, 2166136261);
export const azar = (s) => { let a = s >>> 0 || 1; return () => { a ^= a << 13; a >>>= 0; a ^= a >>> 17; a ^= a << 5; a >>>= 0; return a / 4294967296; }; };
// opciones: lo que se puede usar hoy. usados: lo que ya salió, del más viejo al más nuevo. evita: lo que no puede ir en este video.
export function toca(opciones, usados = [], R = Math.random, evita = []) {
  let O = opciones.filter((o) => !evita.includes(o)); if (!O.length) O = opciones.slice(); if (!O.length) return null;
  const nuevos = O.filter((o) => !usados.includes(o)); if (nuevos.length) return nuevos[Math.floor(R() * nuevos.length)];
  const v = O.slice().sort((a, b) => usados.lastIndexOf(a) - usados.lastIndexOf(b)), k = Math.max(1, Math.floor(v.length / 3)); return v[Math.floor(R() * k)]; // de las que hace más que no salen
}
export const anota = (usados = [], x, tope = 60) => (x == null ? usados : [...usados.filter((u) => u !== x), x].slice(-tope));

// Arma la receta de un video. H: historial { n, plantilla, entra, cierre, pista, intro, pre, fuera, par, j: { papel: [...] } }. Devuelve { receta, H } con el historial ya anotado.
// El escudo entra y sale con el mismo clip, completo; el que no trae salida usa la de otro. El cierre siempre es un clip distinto.
// H.s: la semilla de este aparato. Sin ella, dos celulares nuevos empezarían con el mismo escudo y el mismo estilo.
// intros, pres, fueras: los clips del noticiero (la entrada oficial, la presentación del top 10 y la salida), que también se turnan.
export function receta({ tipo, clave, plantillas, clips, salidas, pistas, papeles, intros = [], pres = [], fueras = [] }, H = {}) {
  const n = H.n || 0, R = azar(semilla(`${H.s ? H.s + "|" : ""}${tipo}|${clave}|${n}`)); for (let i = 0; i < 5; i++) R();
  const plantilla = tipo === "noticias" ? "n3" : toca(plantillas, H.plantilla, R), entra = clips.length ? toca(clips, H.entra, R, H.cierre ? H.cierre.slice(-1) : []) : null, sale = salidas.includes(entra) ? entra : salidas.length ? toca(salidas, H.sale, R) : null, cierre = clips.length ? toca(clips, H.cierre, R, [entra, sale, ...(H.entra || []).slice(-1)]) : null, NO = tipo === "noticias", intro = NO ? toca(intros, H.intro, R) : null, pre = NO ? toca(pres, H.pre, R) : null, fuera = NO ? toca(fueras, H.fuera, R) : null, par = H.par || 0, pista = tipo === "noticias" ? "n" : toca(pistas, H.pista, R);
  const reparto = {}, j = { ...(H.j || {}) }; for (const [p, L] of Object.entries(papeles)) { reparto[p] = toca(L, j[p], R); j[p] = anota(j[p], reparto[p], 12); }
  return { receta: { tipo, plantilla, entra, sale, cierre, intro, pre, fuera, par, pista, reparto, balance: n % 2, giro: n % 7, n }, H: { ...(H.s ? { s: H.s } : {}), n: n + 1, plantilla: tipo === "noticias" ? H.plantilla || [] : anota(H.plantilla, plantilla), entra: anota(H.entra, entra), sale: anota(H.sale, sale), cierre: anota(H.cierre, cierre), intro: NO ? anota(H.intro, intro) : H.intro || [], pre: NO ? anota(H.pre, pre) : H.pre || [], fuera: NO ? anota(H.fuera, fuera) : H.fuera || [], par: par + (NO ? 1 : 0), pista: tipo === "noticias" ? H.pista || [] : anota(H.pista, pista), j } };
}
