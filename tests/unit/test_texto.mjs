// El reglamento escrito por la liga: títulos, párrafos y listas, siempre escapado.
import { partes, html } from "../../app/reforma/texto.js";
let ok = 0, mal = 0; const check = (n, c, i = "") => { c ? ok++ : mal++; if (!c) console.log("  FALLA " + n + " -> " + JSON.stringify(i)); };
const p = partes("Bienvenidos a la liga.\n\nCAPÍTULO PRIMERO\nArtículo 1. Los partidos\nSe juegan dos tiempos.\n- Balón del cinco\n- Uniforme completo\n\nArtículo 2. Todo equipo debe presentarse a tiempo a la cancha asignada por la liga, con su capitán.\n# Avisos\nHola");
check("se reconocen los títulos", p.map((x) => x.titulo).join("|") === "|CAPÍTULO PRIMERO|Artículo 1. Los partidos|Avisos", p.map((x) => x.titulo));
check("la lista se junta", p[2].b[1].lista.length === 2, p[2]);
check("un artículo largo es párrafo con su número en negritas", p[2].b[2].fuerte === "Artículo 2.", p[2].b[2]);
check("nada de código se cuela", !/<script|<img/.test(html(partes("<script>x</script>\n- <img onerror=1>")[0].b)));
check("vacío no da nada", partes("").length === 0 && partes(null).length === 0);
check("un renglón corto en mayúsculas de siglas no es título", partes("CDI vs FMF es ejemplo").length === 1 && partes("CDI vs FMF es ejemplo")[0].titulo === "");
console.log(`${ok} pruebas pasaron, ${mal} fallaron`); process.exit(mal ? 1 : 0);
