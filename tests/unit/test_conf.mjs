// Reglas que ajusta la liga: nada viene puesto, lo raro se rechaza y la página solo recibe lo público.
import { limpia, publica } from "../../app/league/conf.js";
let ok = 0, mal = 0; const check = (n, c, i = "") => { c ? ok++ : mal++; if (!c) console.log("  FALLA " + n + " -> " + JSON.stringify(i)); };
const truena = (c) => { try { limpia(c); return false; } catch (e) { return true; } }, J = JSON.stringify;
check("vacío se queda vacío", J(limpia({})) === "{}" && J(limpia({ yellow_every: "", ko_tie: "", private: false, costs: [] })) === "{}");
check("lo bueno pasa", J(limpia({ yellow_every: 5, yellow_games: 1, ko_teams: 8, ko_tie: "seed", private: true })) === J({ yellow_every: 5, yellow_games: 1, ko_teams: 8, ko_tie: "seed", private: true }));
for (const c of [null, [], { yellow_every: 0, yellow_games: 1 }, { red_games: 1.5 }, { red_games: 21 }, { ko_teams: 6 }, { ko_tie: "volado" }, { private: "si" }, { reg_close: "2026-13-40" }, { costs: [{ c: "A", a: 5 }] }, { costs: [{ c: "Arbitraje", a: 0 }] }, { costs: [{ c: "<b>x</b>", a: 5 }] }, { costs: Array(9).fill({ c: "Uno", a: 1 }) }]) check("se rechaza " + J(c), truena(c));
check("amarillas a medias se rechazan", truena({ yellow_every: 5 }) && truena({ yellow_games: 1 }));
const c = limpia({ red_games: 2, manual_serve: true, private: true, hide_sanctions: true, costs: [{ c: "Arbitraje", a: 350 }] });
check("los costos no salen si la liga no quiso", J(publica(c, 1500)) === J({ red_games: 2 }), publica(c, 1500));
check("con permiso salen, con la inscripción primero", J(publica({ ...c, show_costs: true }, 1500, "Incluye balón")) === J({ red_games: 2, costs: [{ c: "Inscripción", a: 1500, n: "Incluye balón" }, { c: "Arbitraje", a: 350 }] }), publica({ ...c, show_costs: true }, 1500));
check("sin ningún costo no hay hueco", !("costs" in publica({ show_costs: true })));
console.log(`${ok} pruebas pasaron, ${mal} fallaron`); process.exit(mal ? 1 : 0);
