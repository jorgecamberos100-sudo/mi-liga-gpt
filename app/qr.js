// Código cuadrado (QR) hecho aquí mismo, sin pedirle nada a otro servicio. Texto de hasta 213 letras, corrección M (aguanta que se raye un 15 %).
// Se comprueba en tests/unit/test_qr.mjs.
const EXP = [], LOG = []; for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 285; } for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
//        versión: [bytes de corrección por bloque, bloques cortos, datos en cada uno, bloques largos, datos en cada uno]
const M = [0, [10, 1, 16], [16, 1, 28], [26, 1, 44], [18, 2, 32], [24, 2, 43], [16, 4, 27], [18, 4, 31], [22, 2, 38, 2, 39], [22, 3, 36, 2, 37], [26, 4, 43, 1, 44]];
const GUIAS = [0, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
export function correccion(datos, n) {
  let g = [1]; for (let i = 0; i < n; i++) { const h = Array(g.length + 1).fill(0); g.forEach((c, j) => { h[j] ^= c; if (c) h[j + 1] ^= EXP[LOG[c] + i]; }); g = h; }
  const r = datos.concat(Array(n).fill(0)); for (let i = 0; i < datos.length; i++) { const c = r[i]; if (c) g.forEach((x, j) => { if (x) r[i + j] ^= EXP[LOG[x] + LOG[c]]; }); } return r.slice(datos.length);
}
const MASC = [(r, c) => (r + c) % 2, (r) => r % 2, (r, c) => c % 3, (r, c) => (r + c) % 3, (r, c) => ((r >> 1) + Math.floor(c / 3)) % 2, (r, c) => ((r * c) % 2) + ((r * c) % 3), (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2, (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2];
const bch = (v, n, g, k) => { let d = v << k; for (let i = n - 1; i >= 0; i--) if (d & (1 << (i + k))) d ^= g << i; return (v << k) | d; };

export function matriz(texto) {
  const B = [...new TextEncoder().encode(texto)], cabe = (v) => { const [, a, b, c = 0, d = 0] = M[v]; return a * b + c * d; }, v = M.findIndex((x, i) => i && cabe(i) - (i > 9 ? 3 : 2) >= B.length); if (v < 1) throw new Error("Texto demasiado largo");
  // datos: modo, largo, letras y relleno
  const bits = []; const pon = (x, n) => { for (let i = n - 1; i >= 0; i--) bits.push((x >> i) & 1); }; pon(4, 4); pon(B.length, v > 9 ? 16 : 8); B.forEach((x) => pon(x, 8)); const T = cabe(v) * 8; pon(0, Math.min(4, T - bits.length)); while (bits.length % 8) bits.push(0);
  const D = []; for (let i = 0; i < bits.length; i += 8) D.push(parseInt(bits.slice(i, i + 8).join(""), 2)); for (let i = 0; D.length < cabe(v); i++) D.push(i % 2 ? 17 : 236);
  const [ec, a, b, c = 0, d = 0] = M[v], bl = []; let k = 0; for (let i = 0; i < a + c; i++) { const n = i < a ? b : d; bl.push(D.slice(k, k + n)); k += n; } const E = bl.map((x) => correccion(x, ec)), F = [];
  for (let i = 0; i < Math.max(b, d); i++) bl.forEach((x) => i < x.length && F.push(x[i])); for (let i = 0; i < ec; i++) E.forEach((x) => F.push(x[i]));
  // dibujo fijo: esquinas, guías, líneas y espacios reservados
  const N = 17 + v * 4, m = Array.from({ length: N }, () => Array(N).fill(null)), fijo = Array.from({ length: N }, () => Array(N).fill(false)), set = (r, q, x) => { if (r >= 0 && q >= 0 && r < N && q < N) { m[r][q] = x ? 1 : 0; fijo[r][q] = true; } };
  [[0, 0], [0, N - 7], [N - 7, 0]].forEach(([r, q]) => { for (let i = -1; i < 8; i++) for (let j = -1; j < 8; j++) { const e = Math.max(Math.abs(i - 3), Math.abs(j - 3)); set(r + i, q + j, e !== 2 && e < 4); } });
  for (let i = 8; i < N - 8; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  GUIAS[v].forEach((r) => GUIAS[v].forEach((q) => { if (fijo[r][q] && !(r === 6 || q === 6)) return; if ((r < 9 && q < 9) || (r < 9 && q > N - 10) || (r > N - 10 && q < 9)) return; for (let i = -2; i < 3; i++) for (let j = -2; j < 3; j++) set(r + i, q + j, Math.max(Math.abs(i), Math.abs(j)) !== 1); }));
  const forma = (x) => { for (let i = 0; i < 15; i++) { const y = (x >> i) & 1; if (i < 6) set(i, 8, y); else if (i < 8) set(i + 1, 8, y); else set(N - 15 + i, 8, y); if (i < 8) set(8, N - 1 - i, y); else if (i < 9) set(8, 7, y); else set(8, 14 - i, y); } set(N - 8, 8, 1); }; forma(0);
  if (v > 6) { const x = bch(v, 6, 7973, 12); for (let i = 0; i < 18; i++) { const y = (x >> i) & 1, r = Math.floor(i / 3), q = (i % 3) + N - 11; set(r, q, y); set(q, r, y); } }
  // letras en zigzag desde abajo a la derecha
  let i = 0; for (let q = N - 1, sube = true; q > 0; q -= 2, sube = !sube) { if (q === 6) q--; for (let z = 0; z < N; z++) { const r = sube ? N - 1 - z : z; for (const p of [q, q - 1]) if (!fijo[r][p]) { m[r][p] = i < F.length * 8 ? (F[i >> 3] >> (7 - (i & 7))) & 1 : 0; i++; } } }
  // de los ocho disfraces, el que se lee mejor
  let mejor = null; MASC.forEach((f, n) => {
    forma(bch(n, 5, 1335, 10) ^ 21522); const x = m.map((l, r) => l.map((y, q) => (fijo[r][q] ? y : y ^ (f(r, q) === 0 ? 1 : 0)))), p = pena(x, N); if (!mejor || p < mejor.p) mejor = { p, x };
  });
  return mejor.x;
}
function pena(x, N) {
  let p = 0; const lin = (g) => { for (let r = 0; r < N; r++) { let c = 1, s = ""; for (let q = 0; q < N; q++) { s += g(r, q); if (q && g(r, q) === g(r, q - 1)) { c++; if (c === 5) p += 3; else if (c > 5) p++; } else c = 1; } for (let q = s.indexOf("1011101"); q >= 0; q = s.indexOf("1011101", q + 1)) if (s.slice(Math.max(0, q - 4), q).padStart(4, "0") === "0000" || s.slice(q + 7, q + 11).padEnd(4, "0") === "0000") p += 40; } };
  lin((r, q) => x[r][q]); lin((r, q) => x[q][r]); let n = 0; for (let r = 0; r < N; r++) for (let q = 0; q < N; q++) { n += x[r][q]; if (r && q && x[r][q] === x[r - 1][q] && x[r][q] === x[r][q - 1] && x[r][q] === x[r - 1][q - 1]) p += 3; }
  return p + Math.floor(Math.abs((n * 20) / (N * N) - 10)) * 10;
}
// Dibujo listo para pegar en cualquier tamaño: negro sobre blanco, con su orilla blanca, que es lo que mejor leen las cámaras.
export function dibujo(texto, nombre = "Código de la credencial") {
  const x = matriz(texto), N = x.length + 8; let d = ""; x.forEach((l, r) => { for (let q = 0; q < l.length; q++) if (l[q]) { let n = 1; while (l[q + n]) n++; d += `M${q + 4} ${r + 4}h${n}v1h-${n}z`; q += n; } });
  return `<svg class="qr" viewBox="0 0 ${N} ${N}" shape-rendering="crispEdges" role="img" aria-label="${nombre}"><path fill="#fff" d="M0 0h${N}v${N}H0z"/><path fill="#000" d="${d}"/></svg>`;
}
