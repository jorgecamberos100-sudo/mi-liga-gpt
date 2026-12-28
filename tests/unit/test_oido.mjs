// El oído propio de la llamada: que corte por frases, que no se vaya con un golpe ni con silencio, y que no invente.
import { cortador, a16k, limpia } from "../../app/asistente/oido.js";
let ok = 0, mal = 0; const check = (n, c, i = "") => { c ? ok++ : mal++; if (!c) console.log("  FALLA " + n + " -> " + JSON.stringify(i)); };
let semilla = 7; const azar = () => ((semilla = (semilla * 16807) % 2147483647) / 2147483647) * 2 - 1;
const V = (amp) => Float32Array.from({ length: 1024 }, (_, i) => azar() * .002 + amp * Math.sin(i / 6));
const corre = (plan, o) => { const c = cortador(o), r = []; let k = 0; for (const [n, amp] of plan) for (let i = 0; i < n; i++, k++) { const x = c(V(amp)); if (x) { r.push({ k, ...x }); if (x.que !== "empieza") return r; } } return r; };
let r = corre([[12, 0], [25, .15], [30, 0]]);
check("una frase: empieza y termina", r.map((x) => x.que).join() === "empieza,frase", r.map((x) => x.que));
check("trae la frase entera, con un poco de antes", r[1] && r[1].audio.length >= 1024 * 27 && r[1].audio.length < 1024 * 50, r[1] && r[1].audio.length / 1024);
r = corre([[8, 0], [10, .15], [8, 0], [10, .15], [30, 0]]); check("una pausa corta no parte la frase", r.filter((x) => x.que === "frase").length === 1 && r[1].audio.length > 1024 * 30, r.length);
r = corre([[10, 0], [2, .3], [150, 0]]); check("un golpe no es una frase", !r.some((x) => x.que === "frase"), r.map((x) => x.que));
r = corre([[200, 0]]); check("puro silencio: nada", r.length === 1 && r[0].que === "nada", r);
r = corre([[8, 0], [400, .15]]); check("si no para de hablar, corta solo", r[1] && r[1].que === "frase" && r[1].k < 230, r[1] && r[1].k);
r = corre([[40, .02], [20, .2], [30, .02]]); check("con ruido parejo de fondo también termina", r.some((x) => x.que === "frase"), r.map((x) => x.que));
check("de 48 mil a 16 mil", a16k(new Float32Array(4800).fill(.5), 48000).length === 1600 && Math.abs(a16k(new Float32Array(4800).fill(.5), 48000)[9] - .5) < 1e-6);
check("de 44.1 mil a 16 mil", Math.abs(a16k(new Float32Array(44100), 44100).length - 16000) <= 1);
check("no inventa con silencio", limpia(" [Música] ") === "" && limpia("Subtítulos realizados por la comunidad de Amara.org") === "" && limpia("¡Gracias por ver el video!") === "" && limpia(".") === "");
check("deja lo que sí se dijo", limpia(" ¿Quién va primero? ") === "¿Quién va primero?");
console.log(`${ok} de ${ok + mal} pruebas pasaron`); process.exit(mal ? 1 : 0);
