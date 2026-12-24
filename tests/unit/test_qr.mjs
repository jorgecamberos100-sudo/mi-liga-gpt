// El código cuadrado de la credencial: que traiga lo que dice y con su corrección bien hecha. (Leído además con jsQR en las versiones 1 a 10.)
import { matriz, correccion, dibujo } from "../../app/qr.js";
let ok = 0, mal = 0; const t = (n, c, i = "") => { c ? ok++ : mal++; if (!c) console.log("  FALLA " + n + " " + i); };
// Lector mínimo: quita el disfraz, recorre el zigzag y devuelve las letras (versiones de un solo bloque y las de dos iguales).
const M = { 21: [16, 10, 1], 25: [28, 16, 1], 29: [44, 26, 1], 33: [32, 18, 2], 37: [43, 24, 2] }, F = [(r, c) => (r + c) % 2, (r) => r % 2, (r, c) => c % 3, (r, c) => (r + c) % 3, (r, c) => ((r >> 1) + Math.floor(c / 3)) % 2, (r, c) => ((r * c) % 2) + ((r * c) % 3), (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2, (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2];
function lee(m) {
  const N = m.length, [n, ec, b] = M[N]; let f = 0; [0, 1, 2, 3, 4, 5, 7, 8].forEach((r, i) => { f |= m[r][8] << i; }); f |= m[8][7] << 8; for (let i = 9; i < 15; i++) f |= m[8][14 - i] << i; f ^= 21522; const d = F[(f >> 10) & 7], fijo = (r, c) => (r < 9 && (c < 9 || c > N - 9)) || (r > N - 9 && c < 9) || r === 6 || c === 6 || (N > 21 && Math.abs(r - (N - 7)) < 3 && Math.abs(c - (N - 7)) < 3), bits = [];
  for (let q = N - 1, s = true; q > 0; q -= 2, s = !s) { if (q === 6) q--; for (let z = 0; z < N; z++) { const r = s ? N - 1 - z : z; for (const c of [q, q - 1]) if (!fijo(r, c)) bits.push(m[r][c] ^ (d(r, c) === 0 ? 1 : 0)); } }
  const B = []; for (let i = 0; i < (n + ec) * b; i++) B.push(parseInt(bits.slice(i * 8, i * 8 + 8).join(""), 2)); const bl = Array.from({ length: b }, (_, j) => [B.slice(0, n * b).filter((_, i) => i % b === j), B.slice(n * b).filter((_, i) => i % b === j)]);
  const D = bl.flatMap((x) => x[0]).map((x) => x.toString(2).padStart(8, "0")).join(""), L = parseInt(D.slice(4, 12), 2); return { bien: (f >> 13) === 0 && bl.every(([x, e]) => correccion(x, ec).join() === e.join()), txt: new TextDecoder().decode(new Uint8Array(Array.from({ length: L }, (_, i) => parseInt(D.slice(12 + i * 8, 20 + i * 8), 2)))) };
}
for (const x of ["A", "https://liga.mx/#/v/abc", "https://liga-reforma-tijuana.vercel.app/#/v/0123456789abcdef0123", "Ñandú y café: ¿sí?", "x".repeat(84)]) { const r = lee(matriz(x)); t("se lee: " + x.slice(0, 30), r.txt === x && r.bien, JSON.stringify(r)); }
t("la dirección de la credencial cabe en un código chico (37 por lado)", matriz("https://liga-reforma-tijuana.vercel.app/#/v/0123456789abcdef0123").length === 37);
t("un texto enorme se rechaza", (() => { try { matriz("x".repeat(400)); return false; } catch (e) { return true; } })());
t("el dibujo lleva su orilla blanca", /viewBox="0 0 45 45"/.test(dibujo("https://liga-reforma-tijuana.vercel.app/#/v/0123456789abcdef0123")));
console.log(`\n${ok} pruebas pasaron, ${mal} fallaron`); process.exit(mal ? 1 : 0);
