# Detalles que se notan sin saber por qué: letra que cuesta leer, botones difíciles de atinar, renglones que empiezan con un punto, cosas que se salen.
import asyncio, os, sys
from lib import *

MIRA = r"""(() => {
  const out = new Set(), W = document.documentElement.clientWidth, cs = getComputedStyle;
  const rgb = (c) => { const m = (c.replace(/^color\(\S+/, "").match(/[\d.]+/g) || []).map(Number); if (c.startsWith("color(")) for (let i = 0; i < 3; i++) m[i] *= 255; return m.length < 3 ? null : [m[0], m[1], m[2], m[3] ?? 1]; };
  const lum = (c) => { const f = (v) => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]); };
  const mezcla = (a, b) => [0, 1, 2].map((i) => a[i] * a[3] + b[i] * (1 - a[3])).concat(1);
  const quien = (n) => (n.closest("[class]") === n ? "" : (n.parentElement.closest("[class]") || {}).className + " > ") + n.tagName.toLowerCase() + (n.className && n.className.baseVal === undefined ? "." + String(n.className).trim().replace(/\s+/g, ".") : "");
  // Lo que va directo sobre la cancha: se mide el pedazo de foto que le toca atrás, ya oscurecido como lo deja .esc-luz.
  const E = document.getElementById("escena"), punto = E && E.dataset.punto, B = cs(document.body), velo = B.getPropertyValue("--velo").split(",").map(Number), H = innerHeight;
  const im = E && E.querySelector(punto === "balon" ? ".esc-foto img" : punto === "aerea" ? ".esc-alto img" : ".esc-dron"), G = E ? E.querySelector(".esc-g").offsetTop : 0, alto = (() => { const d = document.createElement("i"); d.style.cssText = "position:absolute;height:var(--alto)"; document.body.append(d); const h = d.offsetHeight; d.remove(); return h; })();
  const lz = document.createElement("canvas"), cx = lz.getContext("2d", { willReadFrequently: true }); lz.width = lz.height = 8; const medidas = {};
  const foto = (n) => {
    if (W >= 1024 && n.closest(".ban") || !n.isConnected) return [...velo, 1]; // en computadora, las opciones del inicio van sobre la banda lisa de .ban::before
    if (!im || !im.naturalWidth) return [...velo, 1]; const r = n.getBoundingClientRect(), R = im.getBoundingClientRect(), fuera = r.bottom > H - 60, y = fuera ? G : r.top, h = fuera ? Math.max(40, alto) : Math.max(8, r.height), x = Math.max(0, r.left), k = [Math.round(x / 8), Math.round(y / 8), Math.round(r.width / 8), Math.round(h / 8)].join();
    if (!medidas[k]) { const e = im.naturalWidth / R.width; cx.drawImage(im, (x - R.left) * e, (y - R.top) * e, Math.max(8, r.width) * e, h * e, 0, 0, 8, 8); const d = cx.getImageData(0, 0, 8, 8).data, p = []; for (let i = 0; i < 256; i += 4) p.push([d[i], d[i + 1], d[i + 2]]); p.sort((a, b) => a[0] + a[1] + a[2] - b[0] - b[1] - b[2]); medidas[k] = (B.getPropertyValue("--claro") ? p[12] : p[51]); }
    const tramo = (y, a) => { for (let i = 1; i < a.length; i++) if (y <= a[i][0]) return a[i - 1][1] + (a[i][1] - a[i - 1][1]) * (y - a[i - 1][0]) / (a[i][0] - a[i - 1][0]); return a[a.length - 1][1]; };
    let v = punto === "aerea" ? (document.documentElement.classList.contains("dia") ? .78 : .66) : fuera ? .56 : punto === "balon" ? tramo(y + h / 2, [[0, .5], [G - 20, .12], [G, 0], [G + alto - 34, 0], [G + alto + 60, .48]]) : tramo((y + h / 2) / H, [[0, .3], [.38, 0], [.52, .5], [.72, .7]]);
    if (W >= 1024 && punto === "balon" && !fuera && document.body.matches(".sitio.modo-web")) v = 1 - (1 - v) * (1 - Math.max(0, .62 * (1 - (r.left + Math.min(r.width, 200) / 2) / (W * .46))));
    return mezcla([...velo, v], [...medidas[k], 1]);
  };
  const fondo = (n) => { const capas = []; for (let x = n; x; x = x.parentElement) { const s = cs(x); if (s.backgroundImage !== "none") return null; if (x === document.body) return capas.reduceRight((b, a) => mezcla(a, b), foto(n)); const c = rgb(s.backgroundColor); if (c && c[3] > 0) { capas.push(c); if (c[3] > .98) return capas.reduceRight((b, a) => mezcla(a, b), [0, 0, 0, 1]); } } return null; };
  const fondoLiso = (n) => { for (let x = n; x && x !== document.body; x = x.parentElement) { const c = rgb(cs(x).backgroundColor); if (c && c[3] > .5) return true; } return false; };
  const ve = (n) => { const r = n.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return false; for (let x = n; x; x = x.parentElement) { const s = cs(x); if (s.visibility === "hidden" || s.display === "none" || +s.opacity < .05 || x.hidden) return false; } return true; };
  const w = document.createTreeWalker(document.getElementById("app"), NodeFilter.SHOW_TEXT);
  while (w.nextNode()) {
    const t = w.currentNode, n = t.parentElement; if (!t.data.trim() || /^(SCRIPT|STYLE|OPTION)$/.test(n.tagName) || !ve(n)) continue;
    const s = cs(n), px = parseFloat(s.fontSize), gr = px >= 24 || (px >= 18.6 && +s.fontWeight >= 700), f = fondo(n), q = quien(n) + " «" + t.data.trim().slice(0, 24) + "»";
    if (!n.children.length && n.clientWidth && n.scrollWidth > n.clientWidth + 1 && s.overflowX === "visible") out.add("texto que se sale de su caja: " + q);
    if (px < (n.closest(".tk") ? 9 : 11) && !n.closest(".fc, .es, .cr-mini")) out.add("letra de " + px + "px: " + q);
    if (f && !n.closest("[disabled], .tk, .fc")) { let c = rgb(s.color), op = 1; for (let x = n; x; x = x.parentElement) op *= +cs(x).opacity; c[3] *= op; c = mezcla(c, f); const a = lum(c), b = lum(f), k = (Math.max(a, b) + .05) / (Math.min(a, b) + .05); if (k < (gr || (cs(n).textShadow !== "none" && !fondoLiso(n)) ? 3 : 4.5)) out.add("contraste " + k.toFixed(1) + ": " + q); }
    const g = document.createRange(); for (let i = t.data.indexOf("·"); i >= 0; i = t.data.indexOf("·", i + 1)) { let j = i - 1; while (j >= 0 && /\s/.test(t.data[j])) j--; if (j < 0) continue; g.setStart(t, i); g.setEnd(t, i + 1); const a = g.getBoundingClientRect(); g.setStart(t, j); g.setEnd(t, j + 1); const b = g.getBoundingClientRect(); if (a.top > b.top + 4) out.add("renglón que empieza con punto: " + q); }
  }
  document.querySelectorAll("#app a[href], #app button, #app select, #app input:not([type=hidden]), #app summary").forEach((n) => {
    if (!ve(n) || cs(n).display === "inline") return; const r = n.getBoundingClientRect(); if (r.right < 0 || r.left > W) return;
    if (r.height < 32 && !n.closest("label")) out.add("botón chico " + Math.round(r.width) + "x" + Math.round(r.height) + ": " + quien(n) + " «" + (n.textContent || n.getAttribute("aria-label") || "").trim().slice(0, 24) + "»");
  });
  if (document.documentElement.scrollWidth > W + 1) out.add("la pantalla se mueve de lado: " + document.documentElement.scrollWidth + " en " + W);
  const h = [...document.querySelectorAll("#app h1, #app h2, #app h3")].filter(ve).map((x) => +(x.getAttribute("aria-level") || x.tagName[1])); h.forEach((x, i) => { if (i && x > h[i - 1] + 1) out.add("título que se salta un nivel: h" + h[i - 1] + " a h" + x); });
  return [...out];
})()"""

TEMAS = os.environ.get("TEMAS", "oscura clara").split()
async def main():
    p, br, pg = await browser()
    L = "liga/liga-reforma-tijuana/"
    PAG = ["w/inicio", "w/torneos", "w/info", "w/entrar", "w/inscripciones", "w/patrocinios"] + ["w/t/primera/" + s for s in ("resumen", "liga", "resultados", "goleo", "equipos", "sancionados", "equipo/sinpot/resumen", "equipo/sinpot/plantilla", "equipo/sinpot/calendario")] + ["v/muestra0000000000101"]
    J = "00000000-0000-4000-8000-000000000"
    PAN = {"admin": ["muestra/principal/" + s for s in ("inicio", "partidos", "plantel", "alineacion", "finanzas")] + ["cuenta"], "jugador": ["muestra/principal/inicio", "muestra/principal/alineacion", "mi-historial/muestra/principal"], "liga": [L + s for s in ("inicio", "torneos", "equipos", "jugadores", "credenciales", "sanciones", "finanzas", "ajustes")] + [L + "jugadores/" + J + n for n in ("101", "105", "106")] + ["v/muestra0000000000" + n for n in ("101", "106", "111")]}
    if os.environ.get("SOLO"): PAG, PAN = [r for r in PAG if os.environ["SOLO"] in r], {k: [r for r in v if os.environ["SOLO"] in r] for k, v in PAN.items()}   # SOLO=jugadores revisa nada más esas pantallas
    visto = {}
    async def ver(modo, ruta, rol=""):
        await pg.evaluate(f"location.hash = '#/{ruta}'"); await pg.wait_for_timeout(1700)
        for x in await pg.evaluate(MIRA): visto.setdefault(x, []).append(f"{tema} {modo} {ancho} {rol} {ruta}".replace("  ", " "))
    for modo, ancho, tema in [(m, a, t) for t in TEMAS for m, a in (("web", 390), ("app", 390), ("web", 1440), ("app", 1440))]:
        await pg.set_viewport_size({"width": ancho, "height": 844 if ancho < 1000 else 900})
        await pg.goto(R + f"?modo={modo}&tema={tema}#/w/inicio"); await pg.wait_for_selector(".web, .ap"); await pg.wait_for_timeout(1500)
        for r in PAG: await ver(modo, r)
        for rol, rs in PAN.items():
            await pg.evaluate("location.hash = '#/w/entrar'"); await pg.wait_for_selector(f"[data-rol={rol}]"); await pg.wait_for_timeout(1500); await pg.click(f"[data-rol={rol}]"); await pg.wait_for_selector(".top h1")
            for r in rs: await ver(modo, r, rol)
    for x, d in sorted(visto.items()): print("   ", x, "|", d[0], f"(+{len(d) - 1})" if len(d) > 1 else "")
    check("ningún detalle por corregir", not visto, len(visto))
    ok = summary(pg); await br.close(); await p.stop(); sys.exit(0 if ok else 1)
asyncio.run(main())
