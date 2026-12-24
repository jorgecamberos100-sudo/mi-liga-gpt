// Suspensión por tarjetas y partidos cumplidos.
import { disparos, cumplidos, motivo } from "../../app/league/tarjetas.js";
let ok = 0, mal = 0; const check = (n, c, i = "") => { c ? ok++ : mal++; if (!c) console.log("  FALLA " + n + " -> " + JSON.stringify(i)); };
const M = [1, 2, 3, 4, 5].map((n) => ({ id: "m" + n, tournament_id: "t", home_id: "a", away_id: "b", status: "played", starts_at: `2026-01-0${n}T18:00:00Z`, stage: n > 3 ? "knockout" : "league" }));
const e = (m, kind, player, n = 1, player_id = null) => ({ match_id: "m" + m, team_id: "a", kind, player, n, player_id }), D = (conf, ev, ms = M) => disparos({ id: "t", conf }, ms, ev);
const A = { yellow_every: 2, yellow_games: 1 };
check("sin reglas nada suspende", D({}, [e(1, "red", "X"), e(1, "yellow", "Y", 2)]).length === 0);
check("la segunda amarilla suspende, y la cuarta otra vez", D(A, [1, 2, 3, 4].map((m) => e(m, "yellow", "X"))).map((x) => x.match_id).join() === "m2,m4");
check("mismo nombre con otros acentos es la misma persona", D(A, [e(1, "yellow", "José Pérez"), e(2, "yellow", "jose perez")]).length === 1);
check("registros distintos no se suman", D(A, [e(1, "yellow", "Juan", 1, "p1"), e(2, "yellow", "Juan", 1, "p2")]).length === 0);
check("borrón al empezar la liguilla", D({ ...A, yellow_reset: true }, [e(3, "yellow", "X"), e(4, "yellow", "X")]).length === 0 && D(A, [e(3, "yellow", "X"), e(4, "yellow", "X")]).length === 1);
check("doble amarilla cuenta como roja y no suma", JSON.stringify(D({ ...A, red_games: 2, double_yellow: true }, [e(1, "yellow", "X", 2), e(2, "yellow", "X")]).map((x) => [x.origin, x.games])) === '[["red",2]]');
check("un partido sin jugar no cuenta", D({ red_games: 1 }, [e(1, "red", "X")], M.map((m) => ({ ...m, status: "scheduled" }))).length === 0);
const s = { tournament_id: "t", team_id: "a", match_id: "m2", player_id: "p1" }, dia = (v) => v.slice(0, 10);
check("cuenta los partidos de después", cumplidos(s, M, [], dia) === 3);
check("el partido que sí jugó no se le descuenta", cumplidos(s, M, [{ match_id: "m3", player_id: "p1" }], dia) === 2);
check("a mano, desde su fecha", cumplidos({ ...s, match_id: null, starts_on: "2026-01-04" }, M, [], dia) === 2);
check("motivo en palabras", motivo({ origin: "yellow", total: 5 }, "Jornada 3") === "Acumuló 5 amarillas, Jornada 3" && motivo({ origin: "red" }) === "Tarjeta roja");
console.log(`${ok} pruebas pasaron, ${mal} fallaron`); process.exit(mal ? 1 : 0);
