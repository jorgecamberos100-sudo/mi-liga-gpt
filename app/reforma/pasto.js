// Prepara el escudo que subió el equipo para verse pintado en el pasto: le quita el fondo liso (blanco o de un color)
// solo por fuera del dibujo y lo recorta a su tamaño real. El escudo guardado del equipo no se toca.
const hechos = {};
export function pintable(src) {
  return hechos[src] || (hechos[src] = new Promise((ok) => {
    const img = new Image(); if (/^https?:/.test(src)) img.crossOrigin = "anonymous";
    img.onerror = () => ok(src);
    img.onload = () => {
      try {
        const k = Math.min(1, 420 / Math.max(img.naturalWidth || 420, img.naturalHeight || 420)), w = Math.max(1, Math.round((img.naturalWidth || 420) * k)), h = Math.max(1, Math.round((img.naturalHeight || 420) * k));
        const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(img, 0, 0, w, h);
        const im = g.getImageData(0, 0, w, h), d = im.data, esq = [0, w - 1, (h - 1) * w, h * w - 1].map((p) => [...d.subarray(p * 4, p * 4 + 4)]);
        const cerca = (p, q, t) => Math.abs(d[p * 4] - q[0]) + Math.abs(d[p * 4 + 1] - q[1]) + Math.abs(d[p * 4 + 2] - q[2]) < t;
        // Fondo liso: las cuatro esquinas son del mismo color y no son transparentes.
        const q = esq[0]; if (esq.every((e) => e[3] > 240 && Math.abs(e[0] - q[0]) + Math.abs(e[1] - q[1]) + Math.abs(e[2] - q[2]) < 40)) {
          const visto = new Uint8Array(w * h), pila = []; for (let x = 0; x < w; x++) pila.push(x, (h - 1) * w + x); for (let y = 0; y < h; y++) pila.push(y * w, y * w + w - 1);
          while (pila.length) { const p = pila.pop(); if (visto[p] || !cerca(p, q, 70)) continue; visto[p] = 1; const x = p % w; if (x) pila.push(p - 1); if (x < w - 1) pila.push(p + 1); if (p >= w) pila.push(p - w); if (p < w * (h - 1)) pila.push(p + w); }
          for (let p = 0; p < w * h; p++) if (visto[p]) d[p * 4 + 3] = 0; else if ((p % w && visto[p - 1]) || (p % w < w - 1 && visto[p + 1]) || visto[p - w] || visto[p + w]) d[p * 4 + 3] = 130;
        }
        let x0 = w, y0 = h, x1 = -1, y1 = -1; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        if (x1 < x0) return ok(src);
        // Se entrega en un cuadro cuyo círculo interior toca el punto más salido del dibujo: así cualquier forma cabe completa en el círculo de la cancha.
        const mx = (x0 + x1) / 2, my = (y0 + y1) / 2; let R = 1; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (d[(y * w + x) * 4 + 3] > 24) R = Math.max(R, Math.hypot(x - mx, y - my));
        R += 0.5; g.putImageData(im, 0, 0); const r = document.createElement("canvas"); r.width = r.height = Math.ceil(2 * R); r.getContext("2d").drawImage(c, R - mx - 0.5, R - my - 0.5); ok(r.toDataURL("image/png"));
      } catch (e) { ok(src); } // imagen de otro sitio que no deja leerse: se usa tal cual
    };
    img.src = src;
  }));
}
