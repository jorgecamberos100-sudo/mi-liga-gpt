// Arranque y navegación. Rutas: #/<club>/<equipo>/<vista>
import { esc, icon, store } from "./util.js";
import { loadClubs, loadClub, loadTeam, assetURL } from "./data.js";
import { applyTheme } from "./theme.js";
import { computeRatings } from "./rating.js";
import * as inicio from "./views/inicio.js";
import * as partidos from "./views/partidos.js";
import * as plantel from "./views/plantel.js";
import * as alineacion from "./views/alineacion.js";
import * as finanzas from "./views/cuentas.js";
import { enrich } from "./live.js";
import { mount, wireSheet } from "./cloudui.js";
import { restoreRoute, on, mode } from "./cloud.js";
import { MUESTRA } from "./config.js";
// Lo que no usa quien solo visita la página baja después, cuando ya se ve; al entrar a un panel ya está listo.
const PLATAFORMA = () => import("./platform.js"), PUBLICA = () => import("./public.js"), ENTRENA = () => import("./views/entrenamiento.js");
import { mountChat } from "./chatbot.js";
import { renderSitio } from "./reforma/sitio.js";
import { sembrar, miPanel } from "./reforma/semilla.js";
import { esApp } from "./reforma/modo.js";
import { LIGA, MARCA } from "./config.js";
import { ir, quitar, retratar, previa } from "./reforma/escena.js";

// Los colores de la liga mandan en toda la estética (styles/reforma.css los usa por nombre).
Object.entries({ "--azul": MARCA.colores.principal, "--azul-3": MARCA.colores.principalClaro, "--naranja": MARCA.colores.acento,
  "--flecha": `url("${URL.createObjectURL(new Blob([`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='${MARCA.colores.acento}' stroke-width='3.4' stroke-linecap='round' stroke-linejoin='round'><path d='M9 5l7 7-7 7'/></svg>`], { type: "image/svg+xml" }))}")` }).forEach(([k, v]) => document.documentElement.style.setProperty(k, v));

// Orden de la barra inferior. Finanzas va al final: lo primero es el juego.
const VIEWS = {
  inicio: { m: inicio, label: "Inicio" },
  partidos: { m: partidos, label: "Partidos" },
  plantel: { m: plantel, label: "Plantel" },
  alineacion: { m: alineacion, label: "Alineación" },
  finanzas: { m: finanzas, label: "Finanzas", needs: "finance" },
};
const ABS = /^(https?:|data:)/;
const GENERIC = new URL("../icons/escudo-generico.svg", import.meta.url).href;
const app = document.getElementById("app");
const cache = {};
let installEvt = null;
let current = null;
window.__ctx = () => current;
window.__limpia = () => Object.keys(cache).forEach((k) => delete cache[k]);
window.__reload = () => { Object.keys(cache).forEach((k) => delete cache[k]); return route(); };

window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installEvt = e; const b = document.getElementById("install-go"); if (b) b.hidden = false; });

function parse() {
  const [club, team, view] = location.hash.replace(/^#\/?/, "").split("/");
  return { club, team, view: VIEWS[view] ? view : view === "cuentas" ? "finanzas" : "inicio" };
}

function installHint() {
  if (esApp() || store("install:closed")) return "";
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const txt = ios ? "Instálala en tu iPhone: toca Compartir y luego «Agregar a inicio»." : "Instálala en tu celular para abrirla como app.";
  return `<div class="install"><span>${txt}</span>${ios ? "" : `<button type="button" class="btn" id="install-go"${installEvt ? "" : " hidden"}>Instalar</button>`}<button type="button" class="x sm" id="install-x" aria-label="Cerrar aviso">${icon.close}</button></div>`;
}

// Con la pantalla de Entrar a la vista se va adelantando lo del panel (código, estilos, escudos y, en la presentación, los datos del equipo):
// al tocar ya está todo y la bandera no compite con las descargas. Lo adelantado se usa una vez y solo si es reciente.
let previo = null; const guarda = [];
const pide = (c, t) => Promise.all([loadClub(c), loadTeam(c, t)]);
function adelantar() {
  if ((navigator.connection || {}).saveData) return;
  (window.requestIdleCallback || ((f) => setTimeout(f, 900)))(() => {
    PLATAFORMA().catch(() => {});
    import("./miscredenciales.js").then((m) => m.alistar()).catch(() => {});
    if (!guarda.length) for (const u of [LIGA.carpeta + "img/escudo-borde.webp", GENERIC]) { const i = new Image(); i.src = u; guarda.push(i); } // a la mano, para que no se vuelvan a pedir
    if (mode === "demo" && MUESTRA) { const p = pide("muestra", "principal"); p.catch(() => {}); previo = { k: "muestra/principal", t: Date.now(), p }; }
  }, { timeout: 2500 });
}

async function getCtx(clubId, teamId) {
  const k = clubId + "/" + teamId;
  if (!cache[k]) {
    const q = previo && previo.k === k && Date.now() - previo.t < 120000 ? previo.p : null; previo = null;
    const [base, team0] = await (q ? q.catch(() => pide(clubId, teamId)) : pide(clubId, teamId));
    const { team, players: ps0, live } = await enrich(clubId, team0, base.players);
    // Posiciones propias del equipo (p. ej. fut 7 con otras posiciones que el fut 11): las del plantel mandan.
    const own = Object.fromEntries((team.roster || []).filter((r) => Array.isArray(r.positions)).map((r) => [r.player, r.positions]));
    const players = ps0.map((p) => (own[p.id] ? { ...p, positions: own[p.id] } : p));
    // Escudo que el equipo subió desde este celular (equipos que no viven en la base).
    const propio = !team.db && store("app:" + k + ":crest"), club = propio ? { ...base.club, crest: propio } : base.club;
    if (live && live.approved && live.member.player_id) store("app:" + k + ":mine", live.member.player_id);
    cache[k] = {
      clubId, club, team, players, live,
      ratings: computeRatings(team, players, club.rating),
      playersById: Object.fromEntries(players.map((p) => [p.id, p])),
      crest: club.crest ? (ABS.test(club.crest) ? club.crest : assetURL(clubId, club.crest)) : GENERIC,
      watermark: club.watermark || club.crest ? (ABS.test(club.watermark || club.crest) ? (club.watermark || club.crest) : assetURL(clubId, club.watermark || club.crest)) : GENERIC,
      asset: (f) => (/^(https?:|data:)/.test(f) ? f : assetURL(clubId, f)),
      escudoPropio: !!(propio || (team.db && club.crest)),
      key: "app:" + k,
    };
  }
  return cache[k];
}

// Deja a la vista la pestaña en la que se está, aunque la fila sea más ancha que la pantalla.
const centrar = () => document.querySelectorAll(".tabbar, .sts, .tts, .seg-tabs").forEach((n) => { const a = n.querySelector("[aria-current], [aria-selected=true]"); if (a && n.scrollWidth > n.clientWidth) {
  const meta = a.offsetLeft - n.offsetLeft - (n.clientWidth - a.offsetWidth) / 2, L = [...n.querySelectorAll("a, [role=tab]")].map((x) => (x.offsetParent === a.offsetParent ? x.offsetLeft : a.offsetLeft) - n.offsetLeft);
  const i = L.findIndex((x) => x >= meta); n.scrollLeft = meta <= 6 || i < 1 ? meta : L[i] - 34; // la primera que se ve queda completa, junto a la flecha
} });
// En las filas que se deslizan de lado, una flecha en cada orilla avisa que hay más hacia allá.
const FILAS = ".tabbar, .sts, .tts, .tor ul, .seg-tabs, .mrc, nav.jump";
const orilla = (n) => { n.classList.toggle("sigue", n.scrollWidth - n.clientWidth - n.scrollLeft > 6); n.classList.toggle("antes", n.scrollLeft > 6); };
const flechas = () => document.querySelectorAll(FILAS).forEach((n) => { if (!n.dataset.fl) { n.dataset.fl = 1; n.addEventListener("scroll", () => orilla(n), { passive: true }); } orilla(n); });
addEventListener("resize", flechas); if (document.fonts) document.fonts.ready.then(flechas);
const route = () => dibujar().then(centrar).then(flechas).then(() => { try { sessionStorage.removeItem("reintento"); } catch (e) { /* sin almacenamiento */ } });
// ¿Está metida dentro de una página de otro sitio? (Dentro de una página propia, como las de revisión, sí se deja.)
const ajena = () => { if (window.top === window.self) return false; try { return window.top.location.origin !== location.origin; } catch (e) { return true; } };
// Con la base de verdad cada pantalla espera a la red. Si la persona ya tocó otra sección, la que venía en camino ya no se pinta encima:
// escribe en un lienzo suelto que nadie ve.
let vez = 0;
const lienzo = (n) => { const yo = vez, suelto = document.createElement("div"), q = () => (yo === vez ? n : suelto);
  return new Proxy({}, { get: (_, k) => { if (k === "vigente") return yo === vez; const o = q(), v = o[k]; return typeof v === "function" ? v.bind(o) : v; }, set: (_, k, v) => { q()[k] = v; return true; } }); };
async function dibujar() {
  const yo = ++vez;
  let { club, team, view } = parse(), abre = null, listas = null; // abre: quita las franjas cuando la pantalla nueva ya está puesta
  // Seguridad: otra página no puede meter la app dentro de la suya (para engañar con clics), salvo la tabla para incrustar (#/embed).
  if (club !== "embed" && ajena()) { app.innerHTML = `<div class="error"><h1>Ábrela en su página</h1><p>Esta sección solo se abre en la página de la liga.</p><a class="btn" href="${esc(location.href)}" target="_top" rel="noopener">Abrir la página</a></div>`; return; }
  retratar(); // cómo estaba la pantalla, para la bandera entre secciones
  document.body.classList.remove("sitio", "fijo", "aerea");
  document.body.classList.toggle("modo-app", esApp()); document.body.classList.toggle("modo-web", !esApp());
  try {
    // La portada pública no espera a nada: la cancha se pone ya, y los accesos de presentación se siembran cuando la página ya se ve
    // (los necesita Entrar y los paneles, que sí esperan; mientras, la página lee lo publicado en el archivo de la liga).
    const publica = !club || club === "w";
    if (publica && /^#?\/?(w\/?(inicio)?)?$/.test(location.hash)) previa();
    if (publica && !/^#\/w\/entrar/.test(location.hash)) (window.requestIdleCallback || ((f) => setTimeout(f, 1500)))(() => sembrar().catch(() => {}), { timeout: 4000 });
    else await sembrar();
    // Página de la liga: es lo primero que ve la gente. Los equipos y paneles siguen en sus rutas de siempre.
    if (!club || club === "w") {
      current = null;
      const s = location.hash.replace(/^#\/?/, "").split("/"); await renderSitio(app, s); if (s[1] === "entrar") adelantar();
      return;
    }
    // Los paneles también van sobre la cancha: la cámara baja al entrar y sube al volver al inicio. La alineación va sobre la toma aérea.
    const partes = location.hash.replace(/^#\/?/, "").split("/"), alta = view === "alineacion" && !["cuenta", "registro", "liga", "v", "p", "embed", "mi-entrenamiento", "mi-historial"].includes(club);
    document.body.classList.toggle("aerea", alta); document.body.classList.remove("con-tm", "en-ini");
    if (club !== "embed") abre = await ir(alta ? "aerea" : "panel"); else quitar();
    // Mi cuenta y panel de liga: rutas propias, fuera de los equipos.
    const hoja = lienzo(app);
    if (club === "mi-entrenamiento") {
      current = null;
      await (await ENTRENA()).renderEntrenamiento(hoja, location.hash.replace(/^#\/?/, "").split("/"));
      window.scrollTo(0, 0);
      return;
    }
    if (club === "p" || club === "embed") {
      current = null;
      await (await PUBLICA()).renderPublic(hoja, location.hash.replace(/^#\/?/, "").split("/"), { chatMount: mountChat });
      window.scrollTo(0, 0);
      return;
    }
    document.body.classList.remove("embed");
    if (club === "cuenta" || club === "v" || club === "liga" || club === "registro" || club === "mi-historial") {
      current = null;
      await (await PLATAFORMA()).renderPlatform(hoja, location.hash.replace(/^#\/?/, "").split("/"));
      wireSheet(() => current);
      window.scrollTo(0, 0);
      return;
    }
    if (!club || !team) {
      const clubs = await loadClubs();
      const c = clubs.find((x) => x.id === club) || clubs[0];
      location.replace(`#/${c.id}/${team || c.teams[0]}/${view}`);
      return;
    }
    // Cada quien ve lo suyo: en la versión de presentación el panel de un equipo solo lo abre quien entró como su administrador o su jugador.
    // Quien no ha entrado (o ya salió) va a Entrar; el encargado de la liga, a su panel.
    if (mode === "demo" && MUESTRA) { const mio = miPanel(); if (!mio.startsWith(`#/${club}/${team}/`)) { location.replace(mio || "#/w/entrar"); return; } }
    const ctx = await getCtx(club, team);
    if (yo !== vez) return;
    if (ctx.live && ctx.live.approved) store("mi-panel", `#/${club}/${team}/inicio`);
    applyTheme(ctx.club, ctx.crest);
    const tabs = Object.entries(VIEWS).filter(([, v]) => !v.needs || ctx.team[v.needs]);
    if (!tabs.some(([k]) => k === view)) { location.replace(`#/${club}/${team}/inicio`); return; }
    const V = VIEWS[view].m;
    app.innerHTML = `<header class="top">
        <img class="top-cr" src="${esc(ctx.crest)}" alt="Escudo de ${esc(ctx.club.name)}">
        <div class="top-t"><h1>${esc(ctx.club.name)}</h1>
        <p>${esc(ctx.team.name)} · ${esc(ctx.team.competition || "")}</p></div>
        <span class="top-ac"><a class="top-acc liga" href="#/w/inicio" aria-label="Página de la liga"><img src="${LIGA.carpeta}img/escudo-borde.webp" alt=""></a>${on ? `<a class="top-acc" href="#/cuenta" aria-label="Mi cuenta">${icon.cuenta}</a>` : ""}</span>
      </header>
      ${view === "inicio" ? installHint() : ""}
      <div id="view" class="view">${V.render(ctx)}</div>
      <nav class="tabbar" style="--n:${tabs.length}" aria-label="Secciones">${tabs.map(([k, v]) => `<a href="#/${club}/${team}/${k}"${k === view ? ' aria-current="page"' : ""}>${icon[k]}<span>${v.label}</span></a>`).join("")}</nav>`;
    current = ctx;
    V.bind(document.getElementById("view"), ctx);
    listas = mount(document.getElementById("view"), ctx, view);
    wireSheet(() => current);
    const ix = document.getElementById("install-x");
    if (ix) ix.onclick = () => { store("install:closed", 1); ix.parentElement.remove(); };
    const ig = document.getElementById("install-go");
    if (ig) ig.onclick = async () => { if (installEvt) { installEvt.prompt(); installEvt = null; ig.parentElement.remove(); } };
    window.scrollTo(0, 0);
  } catch (err) {
    if (yo !== vez) return;
    app.innerHTML = `<div class="error"><h1>No se pudo abrir</h1><p>Revisa tu conexión a internet y vuelve a abrir la app.</p><button type="button" class="btn" onclick="location.reload()">Intentar de nuevo</button></div>`;
    console.error(err);
  } finally { if (abre) abre(listas); }
}

window.addEventListener("hashchange", () => { document.getElementById("sheet").hidden = true; route(); });
// Al volver de entrar con Google, regresa a la sección donde estaba.
const back = restoreRoute();
if (back && back.back && !location.hash) history.replaceState(null, "", location.pathname + location.search + back.back);
// La app instalada abre en el panel de quien ya entró.
if (esApp() && !location.hash && miPanel()) history.replaceState(null, "", location.pathname + location.search + miPanel());
route().then(() => (window.requestIdleCallback || ((f) => setTimeout(f, 1500)))(() => { PLATAFORMA().catch(() => {}); }, { timeout: 6000 }));
// El botón del asistente (escribir o llamar), en todas las pantallas. Baja cuando la página ya se ve.
setTimeout(() => import("./asistente/flotante.js").then((m) => m.montarFlotante()).catch((e) => console.error(e)), 400);

// Se instala cuando la página ya se ve, para no quitarle velocidad a la primera carga.
const guardarParaSinSenal = () => navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).catch(() => {});
if ("serviceWorker" in navigator) { if (document.readyState === "complete") guardarParaSinSenal(); else addEventListener("load", guardarParaSinSenal, { once: true }); }
// Aviso en lo que por fuerza necesita internet (app/red.js).
const sinInternet = () => { import("./red.js").then((m) => m.vigila()).catch(() => {}); };
if (document.readyState === "complete") setTimeout(sinInternet, 1500); else addEventListener("load", () => setTimeout(sinInternet, 1500), { once: true });
// Todo guardado en el aparato, para que funcione completo sin internet (app/sinred.js).
// El video de la jornada que se arma solo en el celular del encargado (app/video/auto.js).
setTimeout(() => import("./video/auto.js").then((m) => m.iniciar()).catch((e) => console.error(e)), 2500);
const guardarTodo = () => { import("./sinred.js").then((m) => m.montar()).catch(() => {}); };
if (document.readyState === "complete") setTimeout(guardarTodo, 1500); else addEventListener("load", () => setTimeout(guardarTodo, 1500), { once: true });
