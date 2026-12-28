// Las tres voces de los videos: se turnan solas, una por video, y la que no tenga el guion grabado se salta.
import { LOCUTORES, siguiente, orden, nombre } from "../../app/video/locutores.js";
let ok = 0, mal = 0; const check = (n, c, i = "") => { c ? ok++ : mal++; if (!c) console.log("  FALLA " + n + " -> " + JSON.stringify(i)); };
check("son tres, con nombre", LOCUTORES.length === 3 && LOCUTORES.map((l) => l.nombre).join() === "Rodrigo,Mauricio,Emiliano");
check("la primera vez toca Rodrigo", siguiente("") === "estadio");
check("después de Rodrigo, Mauricio", siguiente("estadio") === "cabina");
check("después de Mauricio, Emiliano", siguiente("cabina") === "cancha");
check("después de Emiliano, otra vez Rodrigo", siguiente("cancha") === "estadio");
check("si falta la que toca, sigue el turno", orden("cabina").join() === "cancha,estadio,cabina", orden("cabina"));
check("nombre para mostrar", nombre("cancha") === "Emiliano");
console.log(`${ok} de ${ok + mal} pruebas pasaron`); if (mal) process.exit(1);
