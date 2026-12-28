// Lo que ve cualquiera (la liga y sus torneos publicados) lo reparte la misma página (cloudflare/proteger.js) en vez de que cada celular se lo pida a la base:
// así, aunque entre muchísima gente de golpe, la base contesta una vez cada pocos segundos. Quien entró con su cuenta siempre pregunta directo, y si la página
// no reparte (otro servidor, sin señal, una falla) también se pregunta directo: nunca es un paso obligado.
const PUBLICAS = new Set(["public_league", "public_tournament"]), LECTURAS = new Set(["public_league", "public_tournament", "my_teams", "team_doc", "team_availability", "team_links"]); let apagado = false;
let otra = 0, veces = 0;
const repinta = (f) => { if (otra || veces > 3) return; veces++; otra = setTimeout(() => { otra = 0; f(); }, 5000); };   // le tocó una copia vieja: se vuelve a pedir sola, a lo más cuatro veces
export const reparte = (cfg, conCuenta, pide = (...a) => fetch(...a), pausa = (ms) => new Promise((si) => setTimeout(si, ms)), recarga = () => {}) => async (entrada, init = {}) => {
  const f = /\/rest\/v1\/rpc\/(\w+)$/.exec(String((entrada && entrada.url) || entrada).split("?")[0]);
  if (!apagado && f && PUBLICAS.has(f[1]) && typeof init.body === "string" && typeof location !== "undefined" && /^http/.test(location.protocol) && !conCuenta()) {
    try {
      const d = JSON.parse(init.body), u = new URL("_d", location.origin + "/"); u.searchParams.set("viva", "1"); u.searchParams.set("f", f[1]); u.searchParams.set("l", d.l); if (d.tid) u.searchParams.set("tid", d.tid);
      let r = await pide(u.href, { cache: "no-store", credentials: "same-origin", signal: init.signal });
      if (r.status === 503) { await pausa(600 + Math.random() * 900); r = await pide(u.href, { cache: "no-store", credentials: "same-origin", signal: init.signal }); }   // la base va lenta: no irse todos encima de ella
      if (r.ok && r.headers.get("x-reparto") === "1") { if (r.headers.get("x-viejo")) repinta(recarga); else veces = 0; } if (r.ok && r.headers.get("x-reparto") === "1") return new Response(await r.text(), { status: 200, headers: { "content-type": "application/json" } });
      if (r.status !== 503) apagado = true;   // aquí nadie reparte: no volver a preguntar
    } catch (e) { if (init.signal && init.signal.aborted) throw e; /* se pregunta directo */ }
  }
  // Base saturada (muchos entrando en el mismo momento): lo que solo se lee se vuelve a pedir solo, hasta dos veces y a destiempo. Lo que guarda algo nunca se repite.
  const lee = !init.method || init.method === "GET" || (f && LECTURAS.has(f[1])); let r = await pide(entrada, init);
  for (let i = 1; lee && i < 3 && (r.status === 503 || r.status === 504) && !(init.signal && init.signal.aborted); i++) { await pausa(i * 900 + Math.random() * 1200); r = await pide(entrada, init); }
  return r;
};
export const reinicia = () => { apagado = false; };
