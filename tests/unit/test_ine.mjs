// Registro con INE: de lo que lee el celular solo salen el nombre y la fecha de nacimiento.
import { leeINE } from "../../app/ine.js";
let bien = 0, mal = 0; const ok = (n, c, x) => { if (c) { bien++; console.log("  ok  ", n); } else { mal++; console.log("  FALLA", n, x === undefined ? "" : JSON.stringify(x)); } };
const A = `INSTITUTO NACIONAL ELECTORAL
MÉXICO CREDENCIAL PARA VOTAR
NOMBRE
PÉREZ
LÓPEZ
JUAN CARLOS
DOMICILIO
C SIEMPRE VIVA 123
COL CENTRO 22000
TIJUANA, B.C.
CLAVE DE ELECTOR PRLPJN95031002H700
CURP PELJ950310HBCRPN09
FECHA DE NACIMIENTO 10/03/1995
SECCIÓN 0123 VIGENCIA 2030`;
const a = leeINE(A);
ok("lee el nombre con los apellidos al final", a.nombre === "Juan Carlos Pérez López", a);
ok("lee la fecha de nacimiento", a.nacimiento === "1995-03-10", a);
ok("no saca nada más (ni CURP, ni clave, ni domicilio)", Object.keys(a).sort().join() === "nacimiento,nombre" && !JSON.stringify(a).includes("PELJ") && !JSON.stringify(a).includes("VIVA"));
const B = `NOMBRE SEXO H\nGARCÍA\nDE LA CRUZ\nMARÍA JOSÉ\nDOMICILIO\nCURP GACM010203MBCRRRA4`;
const b = leeINE(B);
ok("con «SEXO H» en el renglón y apellidos compuestos", b.nombre === "María José García de la Cruz", b);
ok("sin fecha escrita la saca de la CURP (nacida en 2001)", b.nacimiento === "2001-02-03", b);
ok("un texto que no es INE no llena nada", JSON.stringify(leeINE("hola mundo\nesto no es una credencial")) === JSON.stringify({ nombre: "", nacimiento: null }));
ok("una fecha imposible no se acepta", leeINE("FECHA DE NACIMIENTO 31/02/1990").nacimiento === null && leeINE("FECHA DE NACIMIENTO 01/01/2090").nacimiento === null);
ok("vacío no truena", leeINE("").nombre === "" && leeINE(null).nacimiento === null);
console.log(`\n${bien} pruebas pasaron, ${mal} fallaron`); process.exit(mal ? 1 : 0);
