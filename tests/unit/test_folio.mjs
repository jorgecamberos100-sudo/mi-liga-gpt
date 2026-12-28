// El folio de por vida de cada jugador: las letras de la liga y el número con ceros. node tests/unit/test_folio.mjs
import { prefijo, folio, ponFolios } from "../../app/funciones/credencial.js";
let ok = 0, mal = 0; const check = (n, c) => { if (c) ok++; else { mal++; console.log("  FALLA " + n); } };
check("Liga Reforma Tijuana → LR", prefijo("Liga Reforma Tijuana") === "LR");
check("sin «Liga»: las dos primeras iniciales", prefijo("Torneo Municipal de Futbol") === "TM");
check("con acentos", prefijo("Árbol Óptimo") === "AO");
check("el que puso la liga manda, limpio y en mayúsculas", prefijo("Liga Reforma", "r-f") === "RF" && prefijo("x", "abcdef") === "ABCD");
check("número con cinco cifras", folio("LR", 12) === "LR-00012" && folio("LR", 123456) === "LR-123456");
check("sin folio no se inventa", folio("LR", null) === "" && folio("LR", "") === "");
const d = { lplayers: [{ id: "b", league_id: "l", created_at: "2025-02-01" }, { id: "a", league_id: "l", created_at: "2025-01-01" }, { id: "c", league_id: "l", folio: 7, created_at: "2024-01-01" }, { id: "z", league_id: "otra", created_at: "2020-01-01" }] };
check("los que no tienen folio lo reciben en el orden en que entraron, después del más alto", ponFolios(d, "l") && d.lplayers.find((x) => x.id === "a").folio === 8 && d.lplayers.find((x) => x.id === "b").folio === 9);
check("otra liga no se toca y una segunda vez no cambia nada", !d.lplayers.find((x) => x.id === "z").folio && !ponFolios(d, "l"));
console.log(`\n${ok} de ${ok + mal} pruebas pasaron`); process.exit(mal ? 1 : 0);
