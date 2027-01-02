// Un clic, un video: mira qué sigue en la liga (o qué pasó en la última jornada), escoge lo que toca en el turno, le pone voz, música y efectos, y lo entrega en MP4.
// Todo en el aparato, sin costo. Solo dice y escribe lo que la liga ya tiene publicado.
import { oficiales } from "../../reforma/oficiales.js";
import { PLANTILLAS, NOTICIERO, PAREJAS, VOCES, dupla, armar, enTurno, datos, tiempos, tiemposNoticiero } from "./guion.js";
import { noticiero, dias } from "./redaccion.js";
import { dicho, letra } from "./momento.js";
import { receta, toca, anota, azar, semilla } from "./rueda.js";
import { preparar, trae, guardado, PAPELES, FOTOS } from "./estudio.js";
import { voz, cubren, mezcla, olvida } from "./sonido.js";
import { MARCAS } from "./marca.js";
import { crear, Cancelado, puede } from "../codificar.js";

// cada aparato trae su propia semilla: aunque nunca haya hecho un video, no empieza con el mismo escudo ni el mismo estilo que otro
const conSemilla = (h) => (h.s ? h : { ...h, s: Math.floor(Math.random() * 4294967295 + 1).toString(36) });
const K = (L) => "estudio-turnos-" + (L.id || "liga"), leer = (k) => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } }, guarda = (k, h) => { try { localStorage.setItem(k, JSON.stringify(h)); } catch (e) { /* sin almacenamiento: el turno sale al azar */ } };
// La liga que no trae marca propia usa el nombre, el color y el escudo que ya tiene en la plataforma
const marcaDe = (L) => MARCAS[L.id] || (L.color ? { colores: { principal: L.color, segundo: L.color2 || "#ff6a00" } } : {});
const debil = () => (navigator.deviceMemory && navigator.deviceMemory <= 3) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency < 4);

const deDiv = (Ts, division) => (division ? Ts.filter((t) => t.id === division) : oficiales(Ts));
// Qué se puede hacer hoy con lo que la liga tiene publicado: { promo, noticias, dias: [{ clave, n, titulo }] (los días de la última jornada, para un noticiero por día), estilos: [[clave, nombre]] }
export function que(L, Ts, { division = null, ahora = Date.now() } = {}) { const Tq = deDiv(Ts, division), D = datos(L, Tq, ahora, marcaDe(L), division ? Tq[0] : null), N = noticiero(L, Ts, ahora, { torneo: division }); return { promo: D ? D.M : null, noticias: N, dias: N ? dias(L, Tq) : [], estilos: D ? estilosDe(D) : [] }; }
// Los estilos que hoy entran al turno. Nadie los escoge: van cambiando solos
const estilosDe = (D) => enTurno(D).filter((k) => (!PLANTILLAS[k].tresD || hay3D())).map((k) => [k, PLANTILLAS[k].nombre]);

const T1 = (s) => String(s || "").toLowerCase().replace(/(^|[\s(-])\p{L}/gu, (c) => c.toUpperCase());
// Lo dicho en voz alta, otra vez como se escribe: «erre be efe ce, con veintiocho» → «R.B.F.C., con 28»
export function escrito(s, Ts) {
  const E = [...new Set(Ts.flatMap((t) => [t.nombre, ...t.equipos.map((e) => e.nombre || e)]))].map((n) => [dicho(n), n]).filter(([d, n]) => d && d !== n).sort((a, b) => b[0].length - a[0].length); for (const [d, n] of E) s = s.replace(new RegExp(`(^|[^\\p{L}])${d.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}])`, "giu"), (_, x) => x + n);
  for (let k = 99; k >= 10; k--) s = s.replace(new RegExp(`(^|[^\\p{L}])${letra(k).replace(/ún$|uno$/, "(?:ún|uno|un)")}(?![\\p{L}])`, "giu"), (_, x) => x + k); return s.replace(/\.{2,}/g, ".");
}
// Lo que se pega en la publicación
export function texto(tipo, D, N, Ts = []) {
  const liga = D.liga, ciudad = D.ciudadVoz && D.ciudad ? ` ${D.ciudadVoz}` : "", div = D.division ? ` · ${T1(D.division.nombre)}` : ""; if (tipo !== "noticias") { const m = D.M, p = m.lista.slice(0, 12).map((x) => `${x.dia[0] + x.dia.slice(1).toLowerCase()}, ${x.hora}: ${x.an} vs. ${x.bn} (${x.catn})`); return `¡Se viene lo bueno en la ${liga}${ciudad}${div}! ${m.titv[0].toUpperCase() + m.titv.slice(1)}, ${m.dias === 1 ? `el ${m.da.toLowerCase()} ${m.a}` : `del ${m.a} al ${m.b}`} de ${m.mes.toLowerCase()}${D.sede !== "TU CANCHA" ? `, en ${D.sedeVoz}` : ""}.${p.length ? "\n\n" + p.join("\n") : ""}\n\nHorarios, tabla y goleadores en la página de la liga.`; }
  const r = (n) => `${n.num}. ` + (n.a && n.b && n.x != null ? `${n.a.n} ${n.x}-${n.y} ${n.b.n} (${T1(n.cat)})` : escrito(n.v[0].ent, Ts));
  return `${N.lista.length >= 10 ? "Top 10" : "Lo mejor"} ${N.dia ? "del " + N.dia.titulo.toLowerCase() : "de " + (N.jornada.num ? "la jornada " + N.jornada.num : N.jornada.voz)} · ${liga}${ciudad}${div}\n\n${N.lista.map(r).join("\n")}\n\nTodo en la página de la liga.`;
}

// ¿El aparato trae gráficos 3D? El estilo de metal los necesita; los demás salen igual sin ellos.
let tres = null; const hay3D = () => { if (tres === null) { try { const g = document.createElement("canvas").getContext("webgl2"), e = g && g.getExtension("WEBGL_lose_context"); tres = !!g; if (e) e.loseContext(); } catch (e) { tres = false; } } return tres; };

export const TAMANOS = { vertical: [[1080, 1920], [720, 1280]], horizontal: [[1920, 1080], [1280, 720]] };
const INTROS = { vertical: ["i9", "i10", "i11", "i12"], horizontal: ["i3", "i4", "i8"] }, PRES = ["p2", "p6", "p7"], FUERAS = { vertical: ["s1v", "s5v", "s7v"], horizontal: ["s1h", "s5h", "s7h"] };
// El conteo del noticiero: cada familia es un juego completo de números (10 al 1) y nunca se mezclan en un mismo video. Se escoge la que combina con la entrada que tocó («aire» en data/estudio/indice.json) y se van turnando.
// Para agregar otra familia: sus clips en data/estudio/noticiero (los hace servidor/comerciales/herramientas/conteo.py) y su renglón en «conteos» del índice.
export const numeros = (ix, familia, n, giro = 0) => { const L = ((ix.conteos || {})[familia] || { letra: [] }).letra.map((l) => l + n).filter((k) => ix.noticiero[k]); return L.length ? L[(giro + n) % L.length] : null; };
export function conteos(ix, intro, nums, giro = 0, hay = () => true) { const aire = (ix.noticiero[intro] || {}).aire, T = Object.keys(ix.conteos || {}).filter((f) => nums.every((n) => { const k = numeros(ix, f, n, giro); return k && hay(k); })), C = T.filter((f) => !aire || ix.conteos[f].aire.includes(aire)); return C.length ? C : T; }
// De qué día es el noticiero que toca. Lo decide la plataforma: primero toda la jornada y luego un noticiero por cada día de partidos que traiga suficiente que contar (cinco notas o más), y vuelve a empezar.
export function diaQueToca(L, Ts, N, division, h, ahora) { const D = dias(L, deDiv(Ts, division)), S = D.length > 1 ? D.filter((d) => { const q = noticiero(L, Ts, ahora, { torneo: division, dia: d.clave }); return q && q.lista.length >= 5; }).map((d) => d.clave) : [], O = ["", ...S], de = N.clave + (division || ""), ya = (h.dia || {})[de]; return O[ya == null ? 0 : (O.indexOf(ya) + 1) % O.length] || null; }

// tipo: "promo" (lo que sigue) o "noticias" (el top 10 de la última jornada). formato: "vertical" u "horizontal". division: el torneo, o null = toda la liga. dia: solo lo de ese día (noticiero); null = toda la jornada; sin decirlo, el que toca.
// estilo: una plantilla en especial (la usan «Mi semana» y las pruebas), o null = la que toca. escudo: el de la liga, si no trae marca propia.
export async function hacer({ L, Ts, tipo = "promo", formato = "vertical", division = null, dia, estilo = null, ahora = Date.now(), forzar = null, avance = () => {}, senal, escudo = null, tam = null, prueba = false, equipo = null }) {
  if (!puede().alguno) throw new Error("Este navegador no puede crear videos."); const ojo = () => { if (senal && senal.aborted) throw new Cancelado(); };
  const NO = tipo === "noticias", HO = formato === "horizontal", marca = marcaDe(L), Tq = deDiv(Ts, division), dv = division ? Tq[0] : null, D = datos(L, Tq, ahora, marca, dv) || (NO ? datos({ ...L, calendario: `Final: ${new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "long", timeZone: "America/Tijuana" }).format(ahora)} de ${new Date(ahora).getFullYear()}` }, Tq, ahora, marca, dv) : null), h = conSemilla(leer(K(L))), auto = NO && dia === undefined, N0 = NO ? noticiero(L, Ts, ahora, { torneo: division, dia: auto ? null : dia }) : null; if (auto) dia = N0 ? diaQueToca(L, Ts, N0, division, h, ahora) : null; const N = auto && dia ? noticiero(L, Ts, ahora, { torneo: division, dia }) : N0;
  if (!D) throw new Error("SIN_PARTIDOS"); if (NO && !(N && N.lista.length)) throw new Error("SIN_RESULTADOS"); D.N = N;
  avance("Escogiendo lo que toca", .02); olvida();
  const ix = await trae("data/estudio/indice.json", "json", true); let clips = marca.clips ? Object.keys(ix.escudos).filter((k) => !HO || ix.escudos[k].ancho).map(Number) : []; // acostado: solo los clips donde el escudo cabe entero a lo ancho
  // sin internet, solo se turna lo que ya está guardado en el aparato
  const hay = async (L, f) => { if (typeof navigator === "undefined" || navigator.onLine !== false) return L; const g = await Promise.all(L.map((x) => guardado(f(x)))); return L.filter((_, i) => g[i]); }, deN = (n) => `data/estudio/noticiero/${n}.bin`;
  clips = await hay(clips, (k) => `data/estudio/escudos/${k}.bin`); const pistas = await hay(["1", "2", "3", "4", "5", "6"], (n) => `data/musica/comercial-${n}.m4a`), papeles = {}; for (const [p, G] of Object.entries(PAPELES)) { const g = await hay(G, (n) => `data/estudio/jugadores/j${String(n).padStart(2, "0")}.webp`); papeles[p] = g.length ? g : G; }
  const [intros, pres, fueras] = marca.clips && NO ? await Promise.all([hay(INTROS[HO ? "horizontal" : "vertical"], deN), hay(PRES, deN), hay(FUERAS[HO ? "horizontal" : "vertical"], deN)]) : [[], [], []], plantillas = estilosDe(D).map((x) => x[0]), clave = NO ? N.clave + (dia || "") + (division || "") : D.M.titulo + D.M.clave + (division || ""), q = receta({ tipo, clave, plantillas: estilo && plantillas.includes(estilo) ? [estilo] : plantillas, clips, salidas: clips.filter((k) => ix.escudos[k].s), pistas, papeles, intros, pres, fueras }, h), R = { ...q.receta, ...(forzar || {}) };
  D.giro = R.giro; D.formato = formato; const P = NO ? NOTICIERO : armar(R.plantilla, D), lineas = P.lineas(D, D.M); D.actos = P.actos || [];
  // las voces también se turnan: una por comercial, y dos por noticiero
  const turno = NO ? "otra" : "voz", RV = azar(semilla(`voz|${q.H.s || ""}|${tipo}|${h.n || 0}`)); for (let i = 0; i < 5; i++) RV(); const suya = (forzar && forzar.voz) || toca(await cubren(NO ? PAREJAS : VOCES, lineas, NO ? (v) => P.voces(N, v) : undefined), h[turno], RV), voces = NO ? P.voces(N, suya) : lineas.map(() => suya); R.voz = suya; q.H[turno] = anota(h[turno], suya); for (const k of ["voz", "otra", "conteo"]) if (k !== turno && h[k]) q.H[k] = h[k];
  // los números: la familia que combina con la entrada, turnándose
  if (NO && marca.clips) { const nums = N.lista.map((n) => n.num), ya = new Set(await hay(nums.flatMap((n) => Object.keys(ix.conteos || {}).map((f) => numeros(ix, f, n, R.giro)).filter(Boolean)), deN)); R.conteo = (forzar && forzar.conteo) || toca(conteos(ix, R.intro, nums, R.giro, (k) => ya.has(k)), h.conteo, RV); q.H.conteo = anota(h.conteo, R.conteo); }
  const noti = !NO ? null : Object.fromEntries([["intro", R.intro], ["pre", R.pre], ["fuera", R.fuera], ...(R.conteo ? N.lista.map((n) => ["n" + n.num, numeros(ix, R.conteo, n.num, R.giro)]) : [])].filter((x) => x[1])), nn = NO ? ix.noticiero || {} : {}, segundos = (k, o) => (nn[k] ? { toca: nn[k].toca || 0, dura: nn[k].n / (nn[k].fps || 24) } : o);
  ojo(); const V = await voz(lineas, voces, NO ? dupla(suya) : []), du = V.map((v) => v && v.dur), T = NO ? tiemposNoticiero(D, lineas, du, V.map((v) => (v && v.eco ? v.eco[0] : null)), segundos(R.intro, { toca: 1.2, dura: 3.4 }), segundos(R.fuera, { toca: .3, dura: 2.6 })) : tiempos(P, lineas, du, R.cierre ? (ix.escudos[R.cierre].e[1] - ix.escudos[R.cierre].e[0]) / (ix.escudos[R.cierre].fps || 24) : .6); D.T = T.T;
  avance("Vistiendo a los jugadores", .05); const [ancho, alto] = tam || TAMANOS[HO ? "horizontal" : "vertical"][debil() ? 1 : 0]; D.ligero = tam ? false : debil();
  const S = await preparar({ plantilla: R.plantilla, datos: D, reparto: R.reparto, entra: NO ? null : R.entra, sale: NO ? null : R.sale, cierre: R.cierre, noti, cinta: T.cinta, escudo: marca.escudo || escudo, circulo: marca.circulo || null, ancho, alto, balance: R.balance }); let r, seguro = null;
  try {
    // Cada movimiento arranca de donde estaba lo anterior la primera vez que pasa: si varias páginas arman partes distintas, todas tienen que pasar antes por los mismos segundos y en el mismo orden
    const tp = NO ? T.T.n0 - .6 : Math.max(.1, S.dura - .5), CALIENTA = [.2, .45, .7], asoma = async () => { await S.dibujar(tp); return S.lienzo.toDataURL("image/jpeg", .82); }, recorre = () => { for (let t = S.dura * .7; t < S.dura; t += 1 / 30) S.pasa(t); };
    if (equipo && equipo.ayuda) { await S.dibujar(tp); for (const k of CALIENTA) await S.dibujar(S.dura * k); recorre(); await equipo.ayuda({ S, dura: S.dura, receta: JSON.stringify(R) }); return null; } // esta página solo ayuda a otra con una parte del video
    ojo(); avance("Mezclando voces y música", .1); const dura = S.dura, audio = await mezcla({ dura, lineas: V.map((v, i) => ({ v, desde: T.ini[i] + S.ini, firma: NO && (i === 0 || i === V.length - 1) })), son: S.son, pista: R.pista });
    try { seguro = navigator.wakeLock && (await navigator.wakeLock.request("screen")); } catch (e) { /* la pantalla se puede apagar */ }
    ojo(); avance("Preparando los cuadros", .13);
    // la portada para la vista previa y, de paso, qué tan rápido va este aparato (para ponerle más o menos suavidad al movimiento)
    const poster = await asoma(), a = performance.now(); for (const k of CALIENTA) await S.dibujar(dura * k); const ms = (performance.now() - a) / 3; if (equipo) recorre(); S.tomas = ms < 22 ? 3 : ms < 60 ? 2 : 1; if (equipo) equipo.meta = { tomas: S.tomas, receta: JSON.stringify(R) };
    const t0 = performance.now(); r = await crear({ equipo, lienzo: S.lienzo, dibujar: (t) => S.dibujar(t), dura, audio, senal, respira: 3, avance: (p) => { const s = (performance.now() - t0) / 1000, f = p > .06 ? (s / p) * (1 - p) : null; avance(`Armando el video: ${Math.round(p * 100)}%`, .15 + p * .85, f); } });
    if (!prueba) guarda(K(L), { ...q.H, dia: NO && auto ? { [N.clave + (division || "")]: dia || "" } : h.dia || {} }); // se anota hasta que el video salió bien
    return { ...r, dura, poster, texto: texto(tipo, D, N, Tq), nombre: P.nombre, receta: R, formato, titulo: NO ? (N.dia ? N.dia.titulo : N.jornada.titulo) : D.M.titulo, ancho, alto, tomas: S.tomas, ms, sinVoz: V.filter((v) => !v).length, voces: V.map((v, i) => (v ? { que: v.que, voz: v.voz, texto: v.texto, desde: T.ini[i] + S.ini, dur: v.dur } : { falta: lineas[i].ent, voz: voces[i] })), ...(prueba ? { audioCrudo: audio } : {}) };
  } finally { if (seguro) seguro.release().catch(() => {}); S.limpia(); }
}
async function piezas() {
  const ix = await trae("data/estudio/indice.json", "json", true), vo = await trae("data/estudio/voces/indice.json", "json", true).catch(() => ({})), d2 = (n) => String(n).padStart(2, "0"), F = ["data/estudio/musica.json", "data/estudio/trofeo.webp", "data/estudio/escudo-reforma.webp", "data/estudio/circulo-reforma.webp", ...Object.values(FOTOS), "data/estudio/letras/titular.woff2", "data/estudio/letras/texto.woff2", "data/estudio/letras/titular.ttf", ..."barrido entra golpe boom tic raya pelota sube".split(" ").map((e) => `data/estudio/efectos/${e}.wav`), ...Object.entries(ix.jugadores).flatMap(([n, j]) => [`data/estudio/jugadores/j${d2(n)}.webp`, ...(j.zona ? [`data/estudio/jugadores/m${d2(n)}.webp`] : [])]), "data/musica/noticiero.m4a", ...[1, 2, 3, 4, 5, 6].map((n) => `data/musica/comercial-${n}.m4a`), ...Object.entries(vo).filter(([v]) => VOCES.includes(v)).flatMap(([v, m]) => Object.keys(m).map((k) => `data/estudio/voces/${v}/${k}.m4a`)), ...Object.keys(ix.escudos).map((k) => `data/estudio/escudos/${k}.bin`), ...Object.keys(ix.noticiero || {}).map((k) => `data/estudio/noticiero/${k}.bin`)];
  return F;
}
// Deja en el aparato todo lo necesario para hacerlos sin internet
export async function guardaTodo(avance = () => {}) {
  const F = await piezas(); let i = 0; for (const f of F) { if (!(await guardado(f))) await trae(f); avance(++i / F.length); } return F.length;
}
export async function completo() { for (const f of await piezas()) if (!(await guardado(f))) return false; return true; }
