// Solo para la prueba: una copia de la liga puesta con otro nombre (prueba-nube), conectada a la misma base.
import { cpSync, readFileSync, writeFileSync } from "node:fs"; import { execSync } from "node:child_process";
const de = "ligas/liga-reforma-tijuana", a = "ligas/prueba-nube"; cpSync(de, a, { recursive: true });
const L = JSON.parse(readFileSync(a + "/liga.json", "utf8")); L.id = "prueba-nube"; L.nombre = "Liga de Prueba"; writeFileSync(a + "/liga.json", JSON.stringify(L, null, 1));
execSync("node herramientas/poner-liga.mjs prueba-nube", { stdio: "inherit" });
