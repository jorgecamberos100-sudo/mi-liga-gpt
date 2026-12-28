// La cámara que sigue la jugada, sin aparato: el celular graba la cancha abierta y aquí se decide qué pedazo enseñar.
// Compara cada cuadro (en chiquito) con el anterior, busca la ventana donde hay más movimiento y mueve el encuadre suave, como un camarógrafo.
// Todo son cuentas sobre arreglos: no usa la pantalla, no sale nada del celular y se prueba sin navegador (tests/unit/test_video_partido.mjs).
export const CHICO = { w: 96, h: 54 };

// De cuadros RGBA a brillo (un número por punto).
export function gris(rgba, n = rgba.length / 4) { const g = new Uint8Array(n); for (let i = 0, j = 0; i < n; i++, j += 4) g[i] = (rgba[j] * 77 + rgba[j + 1] * 150 + rgba[j + 2] * 29) >> 8; return g; }

// Dónde está la acción: centro (0 a 1) de la ventana de ancho «parte» con más movimiento. null si no se mueve nada o si se movió toda la imagen (temblor, cambio de luz).
export function busca(antes, ahora, { w, h } = CHICO, parte = .6, umbral = 22) {
  const col = new Float32Array(w), ren = new Float32Array(h); let n = 0;
  for (let y = Math.floor(h * .12); y < h; y++) for (let x = 0, i = y * w; x < w; x++, i++) { // la orilla de arriba (cielo, público, árboles) no cuenta
    const d = Math.abs(ahora[i] - antes[i]); if (d < umbral) continue; n++; const v = Math.min(d, 90); col[x] += v; ren[y] += v;
  }
  if (n < 3 || n > w * h * .3) return null;
  const mejor = (a, L) => { const k = Math.max(1, Math.round(L * parte)); let s = 0; for (let i = 0; i < k; i++) s += a[i]; let m = s, d = 0, h2 = 0; for (let i = k; i < L; i++) { s += a[i] - a[i - k]; if (s > m + 1e-3) { m = s; d = i - k + 1; h2 = d; } else if (s > m - 1e-3) h2 = i - k + 1; }
    const a0 = (d + h2) / 2, desde = Math.floor(a0); let p = 0, q = 0; for (let i = desde; i < Math.min(L, desde + k); i++) { p += a[i] * (i + .5); q += a[i]; } return { c: q ? p / q / L : .5, m }; }; // dentro de la ventana, el centro de la bola de jugadores
  const X = mejor(col, w), Y = mejor(ren, h);
  return { x: X.c, y: Y.c, fuerza: n / (w * h) };
}

// Mueve el encuadre hacia la acción: no reacciona a cambios chicos, no brinca y nunca se sale de la foto. e: { x, y, z } (z: cuánto se acerca; 1 = todo).
export class Encuadre {
  constructor(z = 1.6) { this.x = .5; this.y = .55; this.z = 1; this.meta = { x: .5, y: .55, z }; this.vx = this.vy = 0; this.sin = 0; }
  apunta(p, dt = .2) {
    if (!p) { this.sin += dt; if (this.sin > 6) this.meta = { ...this.meta, x: .5, y: .55 }; return; } // rato sin movimiento (descanso): regresa al centro
    this.sin = 0; const libre = .07;
    if (Math.abs(p.x - this.meta.x) > libre) this.meta.x += (p.x - this.meta.x) * .5;
    if (Math.abs(p.y - this.meta.y) > libre) this.meta.y += (p.y - this.meta.y) * .3;
  }
  avanza(dt, rapido = 1) {
    dt = Math.min(dt, .1); const k = 3.2 * rapido, f = 2 * Math.sqrt(k), tope = .38 * rapido; // resorte sin rebote, con velocidad máxima (parte de la imagen por segundo)
    for (const [p, v] of [["x", "vx"], ["y", "vy"]]) { this[v] += ((this.meta[p] - this[p]) * k - this[v] * f) * dt; this[v] = Math.max(-tope, Math.min(tope, this[v])); this[p] += this[v] * dt; }
    this.z += (this.meta.z - this.z) * Math.min(1, dt * 1.6 * rapido);
    return this.caja();
  }
  // El pedazo de la imagen que se enseña, en partes de 0 a 1.
  caja() { const a = 1 / Math.max(1, this.z), x = Math.max(0, Math.min(1 - a, this.x - a / 2)), y = Math.max(0, Math.min(1 - a, this.y - a / 2)); return { x, y, w: a, h: a }; }
}
