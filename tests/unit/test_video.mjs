// Video resumen: datos, guion, privacidad de menores y duración. Puro, sin red.
import assert from "node:assert";
import { resumenAlcance, resumenTorneo, planEscenas, puedeNombrar, puedeFoto, goleadorPublico, jornadasDe }
  from "../../app/video/datos.js";
import { guionDesde, guionATexto, textoAGuion, estimarSegundos, textoCompartir } from "../../app/video/guion.js";

const liga = { nombre: "Liga Reforma Tijuana", lema: "La pasión nos une", temporada: "Clausura 2026",
               color: "#0018d6", whatsapp: "664 000 0000" };
const T = { id: "primera", nombre: "1ra Fuerza", temporada: "Clausura 2026",
  equipos: [{ nombre: "Corona" }, { nombre: "Nacional" }, { nombre: "Pegaso" }],
  partidos: [
    { local: "Corona", visita: "Nacional", jornada: "Jornada 1", estado: "played", gl: 2, gv: 1, fecha: "2026-12-01T20:00:00-08:00" },
    { local: "Pegaso", visita: "Corona", jornada: "Jornada 2", estado: "played", gl: 0, gv: 3, fecha: "2026-12-08T20:00:00-08:00" },
    { local: "Nacional", visita: "Pegaso", jornada: "Jornada 2", estado: "played", gl: 1, gv: 1, fecha: "2026-12-08T21:00:00-08:00", sede: "Campo Reforma" },
    { local: "Corona", visita: "Pegaso", jornada: "Jornada 3", estado: "scheduled", gl: null, gv: null, cuando: "domingo 14", sede: "Campo Reforma" },
    { local: "Viejo", visita: "Pasado", jornada: "Jornada 0", estado: "scheduled", gl: null, gv: null, fecha: "2020-01-01T20:00:00-08:00" },
  ],
  tabla: { filas: [
    { equipo: "Corona", pj: 2, g: 2, e: 0, p: 0, gf: 5, gc: 1, dg: 4, pts: 6 },
    { equipo: "Nacional", pj: 2, g: 0, e: 1, p: 1, gf: 2, gc: 3, dg: -1, pts: 1 },
    { equipo: "Pegaso", pj: 2, g: 0, e: 1, p: 1, gf: 1, gc: 4, dg: -3, pts: 1 },
  ] },
  goleo: [{ jugador: "Carlos Villaman", equipo: "Corona", goles: 5 },
          { jugador: "Otro", equipo: "Pegaso", goles: 2 }],
};
const AHORA = Date.parse("2026-12-10T12:00:00-08:00");

// --- datos / alcance ---
assert.deepEqual(jornadasDe(T), ["Jornada 1", "Jornada 2", "Jornada 3", "Jornada 0"]);
const div = resumenAlcance({ liga, torneos: [T], alcance: { tipo: "division", torneoId: "primera" }, ahora: AHORA });
assert.equal(div.resultados.length, 2);                    // última jornada jugada (la 2)
assert.equal(div.resultados[0].local, "Pegaso");
assert.equal(div.lider.equipo, "Corona"); assert.equal(div.ultimo.equipo, "Pegaso");
assert.equal(div.proximos.length, 1);                      // el partido viejo programado no entra
assert.equal(div.goleador.jugador, "Carlos Villaman");
const jor1 = resumenAlcance({ liga, torneos: [T], alcance: { tipo: "jornada", torneoId: "primera", jornada: "Jornada 1" }, ahora: AHORA });
assert.equal(jor1.resultados.length, 1); assert.equal(jor1.subtitulo, "Clausura 2026 · Jornada 1");
const toda = resumenAlcance({ liga, torneos: [T], alcance: { tipo: "liga" }, ahora: AHORA });
assert.equal(toda.alcance, "liga"); assert.equal(toda.porTorneo.length, 1); assert.equal(toda.lider, null);
const vacio = resumenTorneo(liga, { id: "x", nombre: "X", partidos: [], tabla: null, goleo: [] }, null, AHORA);
assert.deepEqual([vacio.resultados.length, vacio.goleador, vacio.lider, vacio.ultimo, vacio.proximos.length], [0, null, null, null, 0]);

// --- guion: solo datos reales, editable ida y vuelta ---
const g = guionDesde(liga, div);
assert.match(g.resultados, /Pegaso 0, Corona 3/); assert.match(g.resultados, /Nacional 1, Pegaso 1/);
assert.doesNotMatch(g.resultados, /Jornada 1|Corona 2/);   // no mezcla jornadas
assert.match(g.goleador, /Carlos Villaman, de Corona, con 5 goles/);
assert.match(g.lider, /Corona, con 6 puntos en 2 partidos/);
assert.match(g.ultimo, /con respeto para Pegaso/);
assert.match(g.proximos, /Corona contra Pegaso, domingo 14, en Campo Reforma/);
assert.match(g.cierre, /664 000 0000/);
const ids = Object.keys(g);
assert.deepEqual(textoAGuion(guionATexto(g), ids), g);
assert.match(textoCompartir(liga, div, g), /Resumen de 1ra Fuerza/);
const gLiga = guionDesde(liga, toda);
assert.match(gLiga.lider, /1ra Fuerza: Corona, 6 puntos/);
const gVacio = guionDesde(liga, resumenAlcance({ liga, torneos: [{ id: "x", nombre: "X", partidos: [], goleo: [] }], alcance: { tipo: "liga" }, ahora: AHORA }));
assert.deepEqual(Object.keys(gVacio).sort(), ["cierre", "portada"]); // sin datos, sin escenas inventadas

// --- privacidad de menores ---
const menor = { jugador: "Niño Ejemplo", equipo: "Corona", goles: 9, menor: true, foto: "n.jpg", fotoPublica: true };
assert.equal(puedeNombrar(liga, menor), false);
assert.equal(puedeFoto(liga, menor), false);
assert.equal(goleadorPublico(liga, menor).jugador, null);
assert.equal(goleadorPublico(liga, menor).foto, null);
assert.equal(goleadorPublico(liga, menor).equipo, "Corona"); // equipo y goles sí
const ligaPermite = { ...liga, permiteMenoresPublicos: true };
assert.equal(puedeNombrar(ligaPermite, menor), true);
assert.equal(puedeFoto(ligaPermite, menor), true);
const adultoSinFotoPublica = { jugador: "Adulto", equipo: "Corona", goles: 3, foto: "a.jpg" };
assert.equal(puedeNombrar(liga, adultoSinFotoPublica), true);
assert.equal(puedeFoto(liga, adultoSinFotoPublica), false);  // foto exige fotoPublica
assert.equal(puedeFoto(liga, { ...adultoSinFotoPublica, fotoPublica: true }), true);
const Tmenor = { ...T, goleo: [menor] };
const gMenor = guionDesde(liga, resumenAlcance({ liga, torneos: [Tmenor], alcance: { tipo: "division", torneoId: "primera" }, ahora: AHORA }));
assert.doesNotMatch(gMenor.goleador, /Niño Ejemplo/);
assert.match(gMenor.goleador, /un jugador de Corona, con 9 goles/);

// --- duración: siempre 30–60 s, escenas faltantes se saltan ---
for (const r of [div, toda, jor1]) {
  const plan = planEscenas(r);
  assert.ok(plan.total >= 29.9 && plan.total <= 60.1, `total ${plan.total}`);
  assert.equal(plan.escenas[0].id, "portada"); assert.equal(plan.escenas.at(-1).id, "cierre");
  let t = 0; for (const e of plan.escenas) { assert.equal(e.inicio, t); t += e.duracion; }
}
const planVacio = planEscenas(resumenAlcance({ liga, torneos: [{ id: "x", nombre: "X", partidos: [], goleo: [] }], alcance: { tipo: "liga" }, ahora: AHORA }));
assert.deepEqual(planVacio.escenas.map((e) => e.id), ["portada", "cierre"]);
assert.ok(planVacio.total >= 29.9);
const planVozLarga = planEscenas(div, { portada: 20, resultados: 20, goleador: 20, lider: 20, ultimo: 20, proximos: 20, cierre: 20 });
assert.ok(planVozLarga.total <= 60.1);
assert.ok(estimarSegundos("uno dos tres cuatro cinco seis siete ocho nueve diez") > 3);
assert.equal(estimarSegundos(""), 0);

// --- cámara sobre vistas reales: zoom hacia el foco, resaltado en pantalla ---
import { encuadre, focoEnPantalla } from "../../app/video/captura.js";
const foco = { x: .05, y: .8, w: .9, h: .08 };
const e0 = encuadre(720, 1280, 720, 1100, foco, 0, 1.6);
const e1 = encuadre(720, 1280, 720, 1100, foco, 1, 1.6);
assert.ok(e1.w > e0.w && e1.h > e0.h, "el zoom acerca");
assert.ok(e0.w >= 720 && e0.h >= 1280, "siempre llena el lienzo");
const f1 = focoEnPantalla(e1, 720, 1100, foco);
const f0 = focoEnPantalla(e0, 720, 1100, foco);
assert.ok(Math.abs((f1.y + f1.h / 2) - 640) < Math.abs((f0.y + f0.h / 2) - 640), "la cámara se acerca al foco");
assert.ok(f1.y > 0 && f1.y + f1.h < 1280, "el foco queda visible completo");
assert.ok(Math.abs((f1.x + f1.w / 2) - 360) < 60, "el foco queda centrado a lo ancho");
assert.equal(focoEnPantalla(e1, 800, 600, null), null);
console.log("video OK");
