// Quién puede jugar: la regla que comparten el semáforo y la credencial.
import { puede } from "../../app/league/puede.js";
let ok = 0, mal = 0; const check = (n, c, x = "") => { c ? ok++ : mal++; console.log(c ? "  ok  " : "  FALLA", n, c ? "" : JSON.stringify(x)); };
const B = { reg: "active", equipo: "active", torneo: "published", foto: true, susp: null, porUnir: false, liguilla: null }, r = (o) => puede({ ...B, ...o });
check("todo en orden: puede", r({}).can === "yes" && !r({}).why.length);
check("suspendido: no puede", r({ susp: { matches: 2 } }).can === "no" && r({ susp: { matches: 2 } }).why[0] === "suspendido");
check("registro por aprobar o dado de baja: no puede", r({ reg: "pending" }).can === "no" && r({ reg: "removed" }).why[0] === "baja" && r({ reg: "rejected" }).can === "no");
check("equipo retirado o torneo terminado: no puede", r({ equipo: "withdrawn" }).can === "no" && r({ torneo: "finished" }).can === "no");
check("sin foto: se revisa", r({ foto: false }).can === "check");
check("un «no» no baja a «revisar»", r({ foto: false, susp: {} }).can === "no" && r({ foto: false, susp: {} }).why.join() === "suspendido,sin_foto");
check("suspensión con su mismo nombre sin dueño: se revisa", r({ porUnir: true }).can === "check" && r({ porUnir: true, susp: {} }).why.join() === "suspendido");
check("liguilla: con sus partidos, puede", r({ liguilla: { min: 3, n: 3, marcado: true } }).can === "yes");
const f = r({ liguilla: { min: 3, n: 2, marcado: true } }); check("liguilla: le faltan partidos, no puede y dice cuántos", f.can === "no" && f.games === 2 && f.min === 3, f);
check("liguilla sin lista de quién jugó: se revisa, no se adivina", r({ liguilla: { min: 3, n: 0, marcado: false } }).can === "check");
console.log(`\n${ok} pruebas pasaron, ${mal} fallaron`); process.exit(mal ? 1 : 0);
