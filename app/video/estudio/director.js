// Un clic, un video: mira qué sigue en la liga (o qué pasó en la última jornada), escoge lo que toca en el turno, le pone voz, música y efectos, y lo entrega en MP4.
// Todo en el aparato, sin costo. Solo dice y escribe lo que la liga ya tiene publicado.
import { PLANTILLAS, NOTICIERO, datos, tiempos } from "./guion.js";
import { noticias, fechasVoz } from "./momento.js";
import { receta } from "./rueda.js";
import { preparar, trae, guardado, PAPELES } from "./estudio.js";
import { voz, mezcla, olvida } from "./sonido.js";
import { MARCAS } from "./marca.js";
import { crear, Cancelado, puede } from "../codificar.js";

const K = (L) => "estudio-turnos-" + (L.id || "liga"), leer = (k) => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } }, guarda = (k, h) => { try { localStorage.setItem(k, JSON.stringify(h)); } catch (e) { /* sin almacenamiento: el turno sale al azar */ } };
// La liga que no trae marca propia usa el nombre, el color y el escudo que ya tiene en la plataforma
const marcaDe = (L) => MARCAS[L.id] || (L.color ? { colores: { principal: L.color, segundo: L.color2 || "#ff6a00" } } : {});
const debil = () => (navigator.deviceMemory && navigator.deviceMemory <= 3) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency < 4);

// Qué se puede hacer hoy con lo que la liga tiene publicado: { promo: "semifinales…" | null, noticias: "cuartos de final" | null }
export function que(L, Ts, ahora = Date.now()) { const D = datos(L, Ts, ahora, marcaDe(L)), N = noticias(L, Ts, ahora); return { promo: D ? D.M : null, noticias: N && N.lista.length >= 4 ? N : null }; }

const T1 = (s) => String(s || "").toLowerCase().replace(/(^|[\s(-])\p{L}/gu, (c) => c.toUpperCase());
// Lo que se pega en la publicación
export function texto(tipo, D, N) {
  const liga = D.liga, ciudad = D.ciudadVoz && D.ciudad ? ` ${D.ciudadVoz}` : ""; if (tipo !== "noticias") { const m = D.M, p = m.lista.slice(0, 12).map((x) => `${x.dia[0] + x.dia.slice(1).toLowerCase()}, ${x.hora}: ${x.an} vs. ${x.bn} (${x.catn})`); return `¡Se viene lo bueno en la ${liga}${ciudad}! ${m.titv[0].toUpperCase() + m.titv.slice(1)}, ${fechasVoz(m).replace(/\b(uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|trece|catorce|quince|diecis\S+|diecisiete|dieciocho|diecinueve|veint\S*|treinta( y uno)?)\b/g, "#").replace("#", m.a).replace("#", m.b)}${D.sede !== "TU CANCHA" ? `, en ${D.sedeVoz}` : ""}.${p.length ? "\n\n" + p.join("\n") : ""}\n\nHorarios, tabla y goleadores en la página de la liga.`; }
  const r = (n, i) => `${i + 1}. ` + ({ serie: () => `Sigue en disputa: ${n.a.n} ${n.x}-${n.y} ${n.b.n} en el global (${T1(n.cat)})`, top3: () => `${T1(n.cat)}: ${n.filas.map((f, k) => `${k + 1}° ${f.n} (${f.pts})`).join(", ")}`, goleo: () => `Goleador de ${T1(n.cat)}: ${n.n}, ${n.goles} ${n.goles === 1 ? "gol" : "goles"} (${n.den})`, viene: () => `Lo que viene: ${T1(n.m.titulo.toLowerCase().replace(" · ", " de ")).replace(/ De /g, " de ")}, ${n.m.dias === 1 ? n.m.a : `${n.m.a} al ${n.m.b}`} de ${n.m.mes.toLowerCase()}` }[n.tipo] || (() => `${n.a.n} ${n.x}-${n.y} ${n.b.n} (${T1(n.cat)})`))();
  return `Top ${N.lista.length} de ${N.jornada.voz} de la ${liga}${ciudad}\n\n${N.lista.map(r).join("\n")}\n\nTodo en la página de la liga.`;
}

// ¿El aparato trae gráficos 3D? El estilo de metal los necesita; los demás salen igual sin ellos.
let tres = null; const hay3D = () => { if (tres === null) { try { const g = document.createElement("canvas").getContext("webgl2"), e = g && g.getExtension("WEBGL_lose_context"); tres = !!g; if (e) e.loseContext(); } catch (e) { tres = false; } } return tres; };

// tipo: "promo" (lo que sigue) o "noticias" (el top 10 de la última jornada). escudo: el de la liga, si no trae marca propia.
export async function hacer({ L, Ts, tipo = "promo", ahora = Date.now(), forzar = null, avance = () => {}, senal, escudo = null, tam = null, prueba = false }) {
  if (!puede().alguno) throw new Error("Este navegador no puede crear videos."); const ojo = () => { if (senal && senal.aborted) throw new Cancelado(); };
  const marca = marcaDe(L), D = datos(L, Ts, ahora, marca) || (tipo === "noticias" ? datos({ ...L, calendario: `Final: ${new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "long", timeZone: "America/Tijuana" }).format(ahora)} de ${new Date(ahora).getFullYear()}` }, Ts, ahora, marca) : null), N = tipo === "noticias" ? noticias(L, Ts, ahora) : null;
  if (!D) throw new Error("SIN_PARTIDOS"); if (tipo === "noticias" && !(N && N.lista.length)) throw new Error("SIN_RESULTADOS"); D.N = N;
  avance("Escogiendo lo que toca", .02); olvida();
  const ix = await trae("data/estudio/indice.json", "json", true); let clips = marca.clips ? Object.keys(ix.escudos).map(Number) : [];
  // sin internet, solo se turna lo que ya está guardado en el aparato
  const hay = async (L, f) => { if (typeof navigator === "undefined" || navigator.onLine !== false) return L; const g = await Promise.all(L.map((x) => guardado(f(x)))); return L.filter((_, i) => g[i]); };
  clips = await hay(clips, (k) => `data/estudio/escudos/${k}.bin`); const pistas = await hay(["1", "2", "3", "4", "5", "6"], (n) => `data/musica/comercial-${n}.m4a`), papeles = {}; for (const [p, G] of Object.entries(PAPELES)) { const g = await hay(G, (n) => `data/estudio/jugadores/j${String(n).padStart(2, "0")}.webp`); papeles[p] = g.length ? g : G; }
  const plantillas = Object.keys(PLANTILLAS).filter((k) => (!PLANTILLAS[k].pide || PLANTILLAS[k].pide(D)) && (!PLANTILLAS[k].tresD || hay3D())), clave = tipo === "noticias" ? N.clave : D.M.titulo + D.M.clave, h = leer(K(L)), q = receta({ tipo, clave, plantillas, clips, salidas: clips.filter((k) => ix.escudos[k].s), pistas, papeles }, h), R = { ...q.receta, ...(forzar || {}) };
  D.giro = R.giro; const P = tipo === "noticias" ? NOTICIERO : PLANTILLAS[R.plantilla], lineas = P.lineas(D, D.M), voces = tipo === "noticias" ? P.voces(N) : lineas.map(() => P.voz);
  ojo(); const V = await voz(lineas, voces), T = tiempos(P, lineas, V.map((v) => v && v.dur)); D.T = T.T;
  avance("Vistiendo a los jugadores", .05); const [ancho, alto] = tam || (debil() ? [720, 1280] : [1080, 1920]); D.ligero = debil();
  const S = await preparar({ plantilla: R.plantilla, datos: D, reparto: R.reparto, entra: R.entra, sale: R.sale, escudo: marca.escudo || escudo, ancho, alto, balance: R.balance }); let r, seguro = null;
  try {
    ojo(); avance("Mezclando voces y música", .1); const dura = S.dura, audio = await mezcla({ dura, lineas: V.map((v, i) => ({ v, desde: T.ini[i] + S.ini })), son: S.son, pista: R.pista });
    try { seguro = navigator.wakeLock && (await navigator.wakeLock.request("screen")); } catch (e) { /* la pantalla se puede apagar */ }
    ojo(); avance("Preparando los cuadros", .13);
    // la portada para la vista previa y, de paso, qué tan rápido va este aparato (para ponerle más o menos suavidad al movimiento)
    const tp = tipo === "noticias" ? T.T.n0 - .15 : Math.max(.1, dura - .5); await S.dibujar(tp); const poster = S.lienzo.toDataURL("image/jpeg", .82); const a = performance.now(); for (const k of [.2, .45, .7]) await S.dibujar(dura * k); const ms = (performance.now() - a) / 3; S.tomas = ms < 22 ? 3 : ms < 60 ? 2 : 1;
    const t0 = performance.now(); r = await crear({ lienzo: S.lienzo, dibujar: (t) => S.dibujar(t), dura, audio, senal, respira: 3, avance: (p) => { const s = (performance.now() - t0) / 1000, f = p > .06 ? (s / p) * (1 - p) : null; avance(`Armando el video: ${Math.round(p * 100)}%`, .15 + p * .85, f); } });
    if (!prueba) guarda(K(L), q.H); // se anota hasta que el video salió bien
    return { ...r, dura, poster, texto: texto(tipo, D, N), nombre: P.nombre, receta: R, titulo: tipo === "noticias" ? N.jornada.titulo : D.M.titulo, ancho, alto, tomas: S.tomas, ms, sinVoz: V.filter((v) => !v).length, voces: V.map((v, i) => (v ? { que: v.que, voz: v.voz, texto: v.texto, desde: T.ini[i] + S.ini, dur: v.dur } : { falta: lineas[i].ent, voz: voces[i] })), ...(prueba ? { audioCrudo: audio } : {}) };
  } finally { if (seguro) seguro.release().catch(() => {}); S.limpia(); }
}
async function piezas() {
  const ix = await trae("data/estudio/indice.json", "json", true), vo = await trae("data/estudio/voces/indice.json", "json", true).catch(() => ({})), d2 = (n) => String(n).padStart(2, "0"), F = ["data/estudio/musica.json", "data/estudio/trofeo.webp", "data/estudio/escudo-reforma.webp", "data/estudio/letras/titular.woff2", "data/estudio/letras/texto.woff2", "data/estudio/letras/titular.ttf", ..."barrido entra golpe boom tic raya pelota sube".split(" ").map((e) => `data/estudio/efectos/${e}.wav`), ...Object.entries(ix.jugadores).flatMap(([n, j]) => [`data/estudio/jugadores/j${d2(n)}.webp`, ...(j.zona ? [`data/estudio/jugadores/m${d2(n)}.webp`] : [])]), "data/musica/noticiero.m4a", ...[1, 2, 3, 4, 5, 6].map((n) => `data/musica/comercial-${n}.m4a`), ...Object.entries(vo).flatMap(([v, m]) => Object.keys(m).map((k) => `data/estudio/voces/${v}/${k}.m4a`)), ...Object.keys(ix.escudos).map((k) => `data/estudio/escudos/${k}.bin`)];
  return F;
}
// Deja en el aparato todo lo necesario para hacerlos sin internet
export async function guardaTodo(avance = () => {}) {
  const F = await piezas(); let i = 0; for (const f of F) { if (!(await guardado(f))) await trae(f); avance(++i / F.length); } return F.length;
}
export async function completo() { for (const f of await piezas()) if (!(await guardado(f))) return false; return true; }
