// Solicitud de inscripción: lo que se revisa antes de mandarla.
import { errores } from "../../app/funciones/inscripcion.js";
let ok = 0, mal = 0; const check = (n, c, i = "") => { c ? ok++ : mal++; if (!c) console.log("  FALLA " + n + " -> " + JSON.stringify(i)); };
const b = { team: "Los Nuevos", name: "Rosa Prueba", phone: "(664) 000-0001", note: "", wants: "", accept: true };
check("completa pasa", errores(b) === "");
for (const [k, v] of [["team", " x "], ["team", "a".repeat(61)], ["name", "yo"], ["phone", "664"], ["phone", "seis seis cuatro"], ["note", "mira https://x.com"], ["note", "<b>"], ["note", "a".repeat(301)], ["accept", false]]) check(`no pasa ${k}: ${String(v).slice(0, 12)}`, errores({ ...b, [k]: v }) !== "");
console.log(`${ok} pruebas pasaron, ${mal} fallaron`); process.exit(mal ? 1 : 0);
