// Topes por liga para que un abuso no gaste de más: llamadas por día, llamadas a la vez y minutos por llamada.
// Con todo gratis no hay cobro, pero sí se cuida el servidor. Se guarda en un archivo por día (sobrevive a reinicios).
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
export function crearTope({ carpeta, porDia = 150, aLaVez = 3, minutos = 4, porNumeroDia = 5, hoy = () => new Date().toISOString().slice(0, 10) }) {
  mkdirSync(carpeta, { recursive: true });
  const archivo = () => join(carpeta, "tope-" + hoy() + ".json");
  const leer = () => { try { return JSON.parse(readFileSync(archivo(), "utf8")); } catch { return {}; } };
  const vivas = new Map();
  return {
    minutos,
    // ¿Se contesta? Si no, dice por qué (para avisar por escrito).
    entrar(liga, quien) {
      const d = leer(), L = d[liga] || (d[liga] = { n: 0, por: {} });
      if ((vivas.get(liga) || 0) >= aLaVez) return { ok: false, por: "ocupado" };
      if (L.n >= porDia) return { ok: false, por: "dia" };
      if ((L.por[quien] || 0) >= porNumeroDia) return { ok: false, por: "persona" };
      L.n++; L.por[quien] = (L.por[quien] || 0) + 1; writeFileSync(archivo(), JSON.stringify(d));
      vivas.set(liga, (vivas.get(liga) || 0) + 1); return { ok: true, quedan: porDia - L.n };
    },
    salir(liga) { vivas.set(liga, Math.max(0, (vivas.get(liga) || 0) - 1)); },
  };
}
