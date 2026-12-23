# Tocar mientras la cámara se mueve abre lo que se tocó; y un equipo recién creado guarda colores y finanzas sin que nada le hable de planes.
import asyncio, sys
from lib import *

async def main():
    p, br, pg = await browser()
    viaja = 'document.body.classList.contains("viajando")'
    async def inicio(modo):
        await pg.goto(R + f"?modo={modo}#/w/inicio"); await pg.wait_for_selector(".web .ops a, .ap-n a"); await pg.wait_for_timeout(2500)
    await inicio("web")
    # Todo en el mismo instante, para que el segundo toque caiga de verdad a medio recorrido.
    r = await pg.evaluate(f"""(async () => {{ const e = (ms) => new Promise((o) => setTimeout(o, ms)); document.querySelector(".ops a").click(); await e(350); const v = {viaja}; document.querySelectorAll(".tor li > a")[1].click(); await e(2500); return [v, location.hash, document.querySelector(".por-t h1").textContent, {viaja}]; }})()""")
    check("página: tocar un torneo a medio recorrido lo abre", r[0] and r[1].startswith("#/w/t/") and "termedia" in r[2] and not r[3], r)
    await inicio("app")
    r = await pg.evaluate(f"""(async () => {{ const e = (ms) => new Promise((o) => setTimeout(o, ms)); const n = [...document.querySelectorAll(".ap-n a")]; n[1].click(); await e(350); const v = {viaja}, b = [...document.querySelectorAll(".ap-n a")][3]; b.click(); await e(2500); return [v, b.getAttribute("href"), location.hash, {viaja}]; }})()""")
    check("app: tocar otra sección a medio recorrido la abre", r[0] and r[1] == r[2] and not r[3], r)
    await inicio("web")
    r = await pg.evaluate(f"""(async () => {{ const e = (ms) => new Promise((o) => setTimeout(o, ms)); const a = document.querySelector(".ops a"), h = a.getAttribute("href"); a.click(); await e(350); const v = {viaja}; document.getElementById("app").click(); await e(60); return [v, {viaja}, h, location.hash]; }})()""")
    check("tocar fuera de un botón solo adelanta la cámara", r[0] and not r[1] and r[2] == r[3], r)
    r = await pg.evaluate("""(async () => { const c = await import(new URL("app/cloud.js", location.href).href); await c.init(); const a = c.api; await a.signUp("nuevo@prueba.mx", "secreto1").catch(() => {}); await a.signIn("nuevo@prueba.mx", "secreto1").catch(() => {});
      const t = await a.createTeam("Los Nuevos", 7), m = []; for (const [n, f] of [["colores", () => a.setTheme(t.club, t.team, { colors: { primary: "#1f9d61" }, card: "recta", pattern: "liso" })], ["finanzas", () => a.saveFinance(t.club, t.team, { cuota: 350, liga: [{ label: "Inscripción", costo: 2500 }], gastos: [] })]]) try { await f(); } catch (e) { m.push(n + ": " + e.message); } return m; })()""")
    check("un equipo recién creado guarda colores y finanzas", r == [], r)
    await pg.evaluate("""(() => { const d = JSON.parse(localStorage.getItem("demo-db")); d.leagues = []; d.session = "sr-u-liga"; localStorage.setItem("demo-db", JSON.stringify(d)); })()""")
    r = await pg.evaluate("""(async () => { const s = await import(new URL("app/reforma/semilla.js", location.href).href); return s.miPanel(); })()""")
    check("sin ligas guardadas, abrir la app no truena", r == "", r)
    ok = summary(pg); await br.close(); await p.stop(); sys.exit(0 if ok else 1)
asyncio.run(main())
