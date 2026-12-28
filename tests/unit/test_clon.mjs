// Lo que dice la voz grabada del asistente y el nombre de cada grabación (app/asistente/clon.js).
import { paraClon, clave } from "../../app/asistente/clon.js";
let ok = 0, n = 0; const es = (a, b, m) => { n++; if (a === b) ok++; else console.log("FALLA", m, JSON.stringify(a), "≠", JSON.stringify(b)); };
es(paraClon("Oasis F.C. juega el domingo"), "Oasis juega el domingo.", "quita F.C.");
es(paraClon("Barcel F.C. y Sinpot"), "Barsél y Sinpót.", "nombres dichos como se pronuncian");
es(paraClon("Deportivo MAV"), "Deportivo eme, a, ve.", "deletrea siglas");
es(paraClon("Farmacia D.L.A. ganó"), "Farmacia de, ele, a ganó.", "siglas con punto");
es(paraClon("1ra Fuerza: Corona; Intermedia: Fieras"), "Primera Fuerza: Corona. Intermedia: Fieras.", "ordinal y pausa");
es(paraClon("Primera Fuerza (8 equipos), Intermedia"), "Primera Fuerza, 8 equipos, Intermedia.", "paréntesis sin comas dobles");
es(paraClon("¿Te ayudo con algo más?"), "¿Te ayudo con algo más?", "pregunta igual");
es(clave("Hola"), clave("Hola."), "misma grabación con o sin punto final");
es(clave("Hola") === clave("Adiós"), false, "textos distintos, grabaciones distintas");
console.log(`${ok} de ${n} pruebas pasaron`); if (ok !== n) process.exit(1);
