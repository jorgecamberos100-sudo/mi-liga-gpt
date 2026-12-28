// Las tres voces de los videos: se turnan solas, una por video, y la que no tenga el guion grabado se salta.
import { LOCUTORES, siguiente, orden, nombre } from "../../app/video/locutores.js";
let ok = 0, mal = 0; const check = (n, c, i = "") => { c ? ok++ : mal++; if (!c) console.log("  FALLA " + n + " -> " + JSON.stringify(i)); };
check("son tres, con nombre", LOCUTORES.length === 3 && LOCUTORES.map((l) => l.nombre).join() === "Estadio,Cabina,Cancha");
check("la primera vez toca Estadio", siguiente("") === "estadio");
check("después de Estadio, Cabina", siguiente("estadio") === "cabina");
check("después de Cabina, Cancha", siguiente("cabina") === "cancha");
check("después de Cancha, otra vez Estadio", siguiente("cancha") === "estadio");
check("si falta la que toca, sigue el turno", orden("cabina").join() === "cancha,estadio,cabina", orden("cabina"));
check("nombre para mostrar", nombre("cancha") === "Cancha");
console.log(`${ok} de ${ok + mal} pruebas pasaron`); if (mal) process.exit(1);
