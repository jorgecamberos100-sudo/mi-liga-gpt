import { parseActa } from "../../app/ocr/parse.js";
import { readServer, readBrowser } from "../../app/ocr/engines.js";
let ok = 0, bad = 0;
const check = (n, c, i) => { if (c) ok++; else { bad++; console.log("  FALLA", n, i ?? ""); } };
const H = { id: "h", name: "Rayos" }, A = { id: "a", name: "Lobos FC" };
const P = (t) => parseActa(t, H, A);

let r = P("Marcador: 2 - 1\nGol: Pepe Pérez (Rayos)\nGol: Pepe Pérez (Rayos)\nGol: Tito - Lobos FC\nAmarilla: Beto (Lobos FC)\nRoja: Luis Rayos");
check("marcador", r.hg === 2 && r.ag === 1, r);
check("goles de un jugador (dos filas)", r.events.filter((e) => e.player === "Pepe Pérez" && e.kind === "goal" && e.team === "h").length === 2, r.events);
check("equipo con guion y sin paréntesis", r.events.some((e) => e.player === "Tito" && e.team === "a"), r.events);
check("tarjetas con equipo", r.events.some((e) => e.kind === "yellow" && e.player === "Beto" && e.team === "a") && r.events.some((e) => e.kind === "red" && e.player === "Luis" && e.team === "h"), r.events);
check("sin advertencias cuando todo cuadra", r.warnings.length === 0, r.warnings);

r = P("Rayos 3 - 0 Lobos FC");
check("marcador en la línea de los equipos", r.hg === 3 && r.ag === 0, r);
r = P("Lobos FC 1 - 2 Rayos");
check("si el visitante va primero se acomoda y avisa", r.hg === 2 && r.ag === 1 && r.warnings.length === 1, r);
r = P("Hora 10:30\nCancha 2\nJornada 3");
check("una hora no se confunde con el marcador", r.hg === null && r.warnings.some((w) => w.includes("marcador")), r);
r = P("Marcador: 1 - 0\nRayos:\nGol: Ana x2\nLobos FC:\nGol: Rita");
check("la sección fija el equipo y x2 repite", r.events.filter((e) => e.player === "Ana").length === 2 && r.events.find((e) => e.player === "Rita").team === "a", r.events);
check("goles que superan el marcador avisan", r.warnings.some((w) => w.includes("superan")), r.warnings);
r = P("Marcador 1-0\nAutogol: Memo (Lobos FC)");
check("autogol se cuenta para el rival", r.events[0].kind === "own_goal" && !r.warnings.some((w) => w.includes("superan")), r);
r = P("Marcador 1-0\nGol: Pedro");
check("sin equipo conocido se pone el local y se avisa", r.events[0].team === "h" && r.warnings.length === 1, r);
r = P("Gol:\nAmarilla: -");
check("líneas sin jugador se descartan con aviso", r.events.length === 0 && r.warnings.length >= 2, r);
r = P("");
check("texto vacío no revienta", r.hg === null && r.events.length === 0);
r = P("Marcador: 99 - 100");
check("marcadores absurdos se ignoran", r.hg === null, r);
r = P("Marcador: 1 - 1\n" + Array.from({ length: 150 }, (_, i) => `Amarilla: J${i} (Rayos)`).join("\n"));
check("tope de eventos", r.events.length <= 100, r.events.length);

// adaptadores con simulacros
let seen;
const fake = (resp, status = 200) => async (url, o) => { seen = { url, o }; return { ok: status < 400, status, json: async () => resp }; };
const blob = new Blob(["x"], { type: "image/jpeg" });
check("servidor: envía qué acta y el token, devuelve texto", (await readServer("https://x/ocr", "ID", "TOK", fake({ text: "Marcador 1-0" }))) === "Marcador 1-0" && seen.o.headers.Authorization === "Bearer TOK" && seen.o.method === "POST" && seen.o.body === '{"acta":"ID"}');
let err = null; try { await readServer("https://x/ocr", blob, "T", fake({}, 500)); } catch (e) { err = e.message; }
check("servidor: error legible", err && err.includes("500"), err);
err = null; try { await readServer("https://x/ocr", blob, "T", fake({ nope: 1 })); } catch (e) { err = e.message; }
check("servidor: respuesta rara se rechaza", err && err.includes("inesperado"), err);
err = null; try { await readServer("https://x/ocr", "ID", "T", fake({ error: "lleno" }, 503)); } catch (e) { err = e.message; }
check("servidor lleno: lo dice y ofrece el celular y la captura a mano", /lleno/.test(err) && /con el celular/.test(err) && /a mano/.test(err) && /ya quedó guardada/.test(err), err);
err = null; try { await readServer("https://x/ocr", "ID", "T", async () => { throw new TypeError("red"); }); } catch (e) { err = e.message; }
check("sin red hacia el servicio: también queda la captura a mano", /a mano/.test(err || ""), err);
let terminated = false;
const txt = await readBrowser(blob, async () => ({ createWorker: async () => ({ recognize: async () => ({ data: { text: "Gol: Pepe" } }), terminate: async () => { terminated = true; } }) }));
check("navegador: lee y libera el motor", txt === "Gol: Pepe" && terminated);
terminated = false; err = null;
try { await readBrowser(blob, async () => ({ createWorker: async () => ({ recognize: async () => { throw new Error("boom"); }, terminate: async () => { terminated = true; } }) })); } catch (e) { err = e.message; }
check("navegador: libera el motor aun si falla", err === "boom" && terminated);
// Sin equipo escrito: el plantel decide (y si el nombre está en los dos, o en ninguno, se queda como antes, con aviso)
{ const H = { id: "h", name: "Rayos", players: ["Andrés Salinas", "Beto Ruiz"] }, A = { id: "a", name: "Lobos", players: ["Kike Acosta", "Beto Ruiz"] };
  const r = parseActa("Marcador: 2-1\nGol: Andrés Salinas\nGol: Salinas\nGol: Kike Acosta ()\nAmarilla: Kike Acosta", H, A);
  check("plantel: cada gol a su equipo", r.events.map((e) => e.team).join("") === "hhaa" && !r.warnings.length, JSON.stringify(r));
  const r2 = parseActa("Marcador: 2-0\nGol: Beto Ruiz\nGol: Nadie Conocido", H, A);
  check("plantel: nombre en los dos o en ninguno sigue con aviso", r2.events.every((e) => e.team === "h") && r2.warnings.length === 2, JSON.stringify(r2));
  const r3 = parseActa("Marcador: 1-0\nGol: Kike Acosta (Rayos)", H, A);
  check("plantel: lo escrito en la hoja manda", r3.events[0].team === "h", JSON.stringify(r3)); }
// Texto que salió de una foto, con letras mal leídas
{ const H = { id: "h", name: "Rayos", players: ["Andrés Salinas", "Memo Torres", "Luis Ángel Peña", "Óscar Medina", "Iván Robles"] }, A = { id: "a", name: "Lobos", players: ["Kike Acosta", "Beto Ruiz", "Luis Ángel Pérez", "Marco Salas"] }, F = (t) => parseActa(t, H, A, { foto: true });
  let r = F("Rayos vs Lobos\nMarcad0r: 2 — l\n6ol: Andres Sa1inas\nGo1: Mem0 Tortes\nGol. Kike Acosta\nAmanilla: Beto Ruiz\n");
  check("foto: marcador con letras cambiadas", r.hg === 2 && r.ag === 1, r);
  check("foto: nombres acomodados con el plantel", r.events.map((e) => e.kind + e.team + e.player).join() === "goalhAndrés Salinas,goalhMemo Torres,goalaKike Acosta,yellowaBeto Ruiz", JSON.stringify(r.events));
  check("foto: avisa lo que acomodó", r.warnings.some((w) => w.includes("Memo Torres")) && !r.warnings.some((w) => w.includes("Kike")), r.warnings);
  r = F("Marcador: 1 - 0\nGol: Luis Angel P");
  check("foto: si dos se parecen no escoge por su cuenta", !["Luis Ángel Peña", "Luis Ángel Pérez"].includes(r.events[0].player), JSON.stringify(r.events));
  r = F("Marcador: 1 - 0\nGol: Ramiro Quintanar (Lobos)");
  check("foto: un nombre que no está se queda como se leyó", r.events[0].player === "Ramiro Quintanar" && r.events[0].team === "a", JSON.stringify(r.events));
  r = F("Marcador: 3 - 1\nGol: Medina x2\nGol: 10 Robles\nGol: Beto Ruiz (Lob0s)");
  check("foto: apellido solo, número de playera, x2 y equipo", r.events.map((e) => e.player).join() === "Óscar Medina,Óscar Medina,Iván Robles,Beto Ruiz" && r.events[3].team === "a", JSON.stringify(r.events));
  r = F("Marcador: 7 borroso\nHora 10:30"); check("foto: si el marcador no se ve claro, queda vacío", r.hg === null, r);
  r = F("Hora 10:30\nCancha 2\nGracias a todos\nMarca Nike 1 - 0"); check("foto: no inventa", r.events.length === 0, r);
  r = F("Marcador: 0-3 — E\nGol:KikeAcosta —__ E\n6: Beto Ruiz E >>\n60): BetoRuz\nRon: Memo Torres — E"); check("foto: basura al final, palabras pegadas y «Gol» a medias", r.hg === 0 && r.ag === 3 && r.events.map((e) => e.kind + " " + e.player).join() === "goal Kike Acosta,goal Beto Ruiz,goal Beto Ruiz,red Memo Torres", JSON.stringify(r));
  r = F("| Marcador: 2-1 1\n| l 601: Memo Torres\n1 Gol Kike Acosta |\n' Gol: Andrés Salinas"); check("foto: la orilla de la hoja no estorba", r.hg === 2 && r.ag === 1 && r.events.length === 3 && r.events[0].player === "Memo Torres", JSON.stringify(r));
  r = F("Marcador: 2 - 4\nGol: Memo Torres\nGol: Kike Acosta"); check("foto: avisa si el marcador y los goles no cuadran", r.warnings.some((w) => w.includes("suma 6")), r.warnings);
  check("a mano sigue igual", parseActa("6ol: Andres Sa1inas", H, A).events.length === 0); }
console.log(`${ok} pruebas pasaron, ${bad} fallaron`); process.exit(bad ? 1 : 0);
