// La mesa del partido lee el código de la credencial venga como venga: el enlace del QR o el código escrito a mano.
import { deCodigo } from "../../app/funciones/mesa.js";
let bien = 0, mal = 0; const ok = (n, c) => { if (c) { bien++; console.log("  ok  ", n); } else { mal++; console.log("  FALLA", n); } };
ok("del enlace del QR saca el código", deCodigo("https://liga.mx/app/#/v/Ab12cd34ef56gh78ij90") === "ab12cd34ef56gh78ij90");
ok("escrito a mano, con espacios y guiones, también", deCodigo(" ab12-cd34 ef56 ") === "ab12cd34ef56");
ok("vacío no manda nada", deCodigo("") === "" && deCodigo(null) === "");
ok("no deja pasar más de 60 letras", deCodigo("a".repeat(90)).length === 60);
console.log(`\n${bien} pruebas pasaron, ${mal} fallaron`); process.exit(mal ? 1 : 0);
