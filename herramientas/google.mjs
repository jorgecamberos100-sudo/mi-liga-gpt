// Prepara la página para Google y para que se vea bien al mandarla por WhatsApp o Facebook. No avisa ni registra nada en ningún lado: solo escribe archivos.
//   node herramientas/google.mjs            escribe index.html, las páginas de entrada, robots.txt y sitemap.xml
//   node herramientas/google.mjs --revisar  solo comprueba que estén al día (lo usan las pruebas)
// Todo sale del archivo de la liga. "dominio" es la dirección pública: al cambiarla, se vuelve a correr y listo.
import { readFileSync, writeFileSync, existsSync, readdirSync, unlinkSync } from "node:fs";
import { pathToFileURL } from "node:url";
const R = new URL("../", import.meta.url), lee = (p) => readFileSync(new URL(p, R), "utf8");
const h = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
const slug = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const lista = (a) => (a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + (/^h?i/i.test(a.at(-1)) ? " e " : " y ") + a.at(-1));

// Google no lee lo que va después del #. Por eso cada torneo tiene su propia dirección, que abre la misma página ya en su lugar.
export function paginas(L) {
  const lugar = L.lugar || "Tijuana", ts = L.torneos || [], nom = L.nombre;
  return [
    { f: "index.html", url: "", t: `${nom} | Tablas, resultados y goleo`, d: `Tablas, resultados, goleo y equipos de la ${nom}: ${lista(ts.map((t) => t.nombre))}. Se juega en ${L.sede}.` },
    ...ts.map((t) => ({ f: slug(t.nombre) + ".html", t: `${t.nombre} | ${nom}`, d: `Tabla general, resultados, goleo y equipos de ${t.nombre} de la ${nom}, ${t.temporada || L.temporada}.`, r: `#/w/t/${encodeURIComponent(t.id)}/resumen` })),
    { f: "inscripciones.html", t: `Inscribe a tu equipo | ${nom}`, d: `Trae a tu equipo a la ${nom}. Categorías: ${lista(ts.map((t) => t.nombre))}. Pregunta por lugares, fechas y requisitos.`, r: "#/w/inscripciones" },
    { f: "informacion.html", t: `Cancha y contacto | ${nom}`, d: `Dónde juega la ${nom} en ${lugar}, cómo llegar a ${L.sede}, fechas y contacto.`, r: "#/w/info" },
  ];
}
// Los datos de la liga como los entiende un buscador. Solo lo que la liga ya publica.
const ficha = (L, dom, escudo) => ({ "@context": "https://schema.org", "@graph": [
  { "@type": "WebSite", name: L.nombre, url: dom + "/", inLanguage: "es-MX" },
  { "@type": "SportsOrganization", name: L.nombre, sport: "Fútbol", url: dom + "/", logo: `${dom}/${escudo}`, sameAs: [L.facebook].filter(Boolean), location: { "@type": "Place", name: L.sede, address: { "@type": "PostalAddress", addressLocality: L.lugar || "Tijuana", addressRegion: L.estado || (L.ciudad || "").split(", ")[1] || "Baja California", addressCountry: "MX" }, hasMap: L.mapa } }] });

export function cabeza(base, L, p, { escudo, imagen }) {
  const dom = L.dominio.replace(/\/$/, ""), url = `${dom}/${p.url ?? p.f}`;
  const B = [`<link rel="canonical" href="${h(url)}">`, `<meta property="og:type" content="website">`, `<meta property="og:locale" content="es_MX">`, `<meta property="og:site_name" content="${h(L.nombre)}">`,
    `<meta property="og:title" content="${h(p.t)}">`, `<meta property="og:description" content="${h(p.d)}">`, `<meta property="og:url" content="${h(url)}">`,
    `<meta property="og:image" content="${dom}/${imagen}">`, ...(/compartir\.jpg$/.test(imagen) ? [`<meta property="og:image:width" content="1200">`, `<meta property="og:image:height" content="630">`] : []), `<meta property="og:image:alt" content="${h(`Escudo de la ${L.nombre} sobre la cancha`)}">`, `<meta name="twitter:card" content="summary_large_image">`, `<meta name="twitter:title" content="${h(p.t)}">`, `<meta name="twitter:description" content="${h(p.d)}">`, `<meta name="twitter:image" content="${dom}/${imagen}">`, `<meta name="twitter:image:alt" content="${h(`Escudo de la ${L.nombre} sobre la cancha`)}">`,
    p.r ? `<script>if (!location.hash) history.replaceState(null, "", location.pathname + location.search + ${JSON.stringify(p.r)});</script>` : `<script type="application/ld+json">${JSON.stringify(ficha(L, dom, escudo)).replace(/</g, "\\u003c")}</script>`];
  let x = base.replace(/\n<!-- google[\s\S]*?<!-- \/google -->/, "").replace(/(<title>)[^<]*(<\/title>)/, (_, a, b) => a + h(p.t) + b).replace(/(<meta name="description" content=")[^"]*(">)/, (_, a, b) => a + h(p.d) + b);
  x = x.replace(/(<meta name="description"[^>]*>)/, `$1\n<!-- google: lo escribe herramientas/google.mjs -->\n${B.join("\n")}\n<!-- /google -->`);
  // Título, descripción y etiquetas para compartir van al principio, justo después de charset y viewport: WhatsApp lee solo el comienzo de la página.
  const m = /<title>[\s\S]*?<!-- \/google -->\n/.exec(x); if (m) x = x.replace(m[0], "").replace(/(<meta name="viewport"[^>]*>\n)/, (v) => v + m[0]);
  return x;
}
export function armar(base, L, marca) {
  if (!/^https:\/\/[a-z0-9.-]+\/?$/i.test(L.dominio || "")) throw new Error('Falta "dominio" en el archivo de la liga (https://…)');
  const dom = L.dominio.replace(/\/$/, ""), P = paginas(L), sale = {};
  for (const p of P) sale[p.f] = cabeza(base, L, p, marca);
  sale["robots.txt"] = `User-agent: *\nDisallow: /tests/\nDisallow: /herramientas/\nDisallow: /supabase/\nDisallow: /docs/\n\nSitemap: ${dom}/sitemap.xml\n`;
  sale["sitemap.xml"] = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${P.map((p) => `  <url><loc>${dom}/${p.url ?? p.f}</loc></url>`).join("\n")}\n</urlset>\n`;
  return sale;
}

// Páginas de entrada que ya no tocan (otra liga, un torneo que cambió de nombre).
export const sobras = (sale) => readdirSync(R).filter((f) => f.endsWith(".html") && !(f in sale) && lee(f).includes("<!-- google: lo escribe"));
export const quitar = (l) => l.forEach((f) => unlinkSync(new URL(f, R)));

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const L = JSON.parse(lee("data/liga/reforma.json")), sale = armar(lee("index.html"), L, { escudo: "img/marca/escudo.png", imagen: "img/marca/compartir.jpg" });
  if (process.argv[2] === "--revisar") { const mal = Object.keys(sale).filter((f) => !existsSync(new URL(f, R)) || lee(f) !== sale[f]).concat(sobras(sale)); if (mal.length) { console.error("Volver a correr google.mjs: " + mal.join(", ")); process.exit(1); } console.log("Buscadores al día"); }
  else { quitar(sobras(sale)); for (const f in sale) writeFileSync(new URL(f, R), sale[f]); console.log("Escritos: " + Object.keys(sale).join(", ")); }
}
