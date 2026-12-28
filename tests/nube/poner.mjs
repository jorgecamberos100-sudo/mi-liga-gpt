// Solo para la prueba: una copia de la liga puesta con otro nombre (prueba-nube), conectada a la misma base.
import { cpSync, readFileSync, writeFileSync } from "node:fs"; import { execSync } from "node:child_process";
const id = process.env.LIGA || "prueba-nube", de = "ligas/liga-reforma-tijuana", a = "ligas/" + id; cpSync(de, a, { recursive: true });
const L = JSON.parse(readFileSync(a + "/liga.json", "utf8")); L.id = id; L.nombre = "Liga de Prueba"; writeFileSync(a + "/liga.json", JSON.stringify(L, null, 1));
execSync("node herramientas/poner-liga.mjs " + id, { stdio: "inherit" });
