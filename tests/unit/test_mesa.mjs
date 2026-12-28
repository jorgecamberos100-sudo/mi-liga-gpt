// La mesa del partido lee el código de la credencial venga como venga: el enlace del QR o el código escrito a mano.
import { deCodigo, ineOk } from "../../app/funciones/mesa.js";
let bien = 0, mal = 0; const ok = (n, c) => { if (c) { bien++; console.log("  ok  ", n); } else { mal++; console.log("  FALLA", n); } };
ok("del enlace del QR saca el código", deCodigo("https://liga.mx/app/#/v/Ab12cd34ef56gh78ij90") === "ab12cd34ef56gh78ij90");
ok("escrito a mano, con espacios y guiones, también", deCodigo(" ab12-cd34 ef56 ") === "ab12cd34ef56");
ok("vacío no manda nada", deCodigo("") === "" && deCodigo(null) === "");
ok("no deja pasar más de 60 letras", deCodigo("a".repeat(90)).length === 60);
ok("antes de la fecha límite se juega con INE", ineOk("2026-12-31", "2026-12-24") && ineOk("2026-12-24", "2026-12-24"));
ok("después de la fecha, ya no", !ineOk("2026-12-20", "2026-12-24"));
ok("sin fecha puesta, se juega con INE", ineOk(null, "2026-12-24") && ineOk("", "2026-12-24"));
console.log(`\n${bien} pruebas pasaron, ${mal} fallaron`); process.exit(mal ? 1 : 0);
