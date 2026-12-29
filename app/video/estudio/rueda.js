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

// Arma la receta de un video. H: historial { n, plantilla, entra, sale, pista, voz, j: { papel: [...] } }. Devuelve { receta, H } con el historial ya anotado.
export function receta({ tipo, clave, plantillas, clips, salidas, pistas, papeles }, H = {}) {
  const n = H.n || 0, R = azar(semilla(`${tipo}|${clave}|${n}`)); for (let i = 0; i < 5; i++) R();
  const plantilla = tipo === "noticias" ? "n1" : toca(plantillas, H.plantilla, R), entra = clips.length ? toca(clips, H.entra, R, H.sale ? H.sale.slice(-1) : []) : null, sale = salidas.length ? toca(salidas, H.sale, R, entra ? [entra, ...(H.entra || []).slice(-1)] : []) : null, pista = tipo === "noticias" ? "n" : toca(pistas, H.pista, R);
  const reparto = {}, j = { ...(H.j || {}) }; for (const [p, L] of Object.entries(papeles)) { reparto[p] = toca(L, j[p], R); j[p] = anota(j[p], reparto[p], 12); }
  return { receta: { tipo, plantilla, entra, sale, pista, reparto, balance: n % 2, giro: n % 7, n }, H: { n: n + 1, plantilla: tipo === "noticias" ? H.plantilla || [] : anota(H.plantilla, plantilla), entra: anota(H.entra, entra), sale: anota(H.sale, sale), pista: tipo === "noticias" ? H.pista || [] : anota(H.pista, pista), j } };
}
