// Mi Liga — service worker: red primero, copia guardada sin señal.
// Así la app abre en la cancha aunque no haya datos, después de la primera visita.
// La escena 3D y Three.js viven en el mismo sitio: no dependen de nadie más y
// también abren sin señal después de la primera visita.
const CACHE = "mi-liga-v12";
const CORE = [
  "./", "index.html", "manifest.webmanifest", "styles/fonts.css", "styles/app.css",
  "app/config.js", "app/fase1/app.js", "app/fase1/data.js", "app/fase1/escudos.js", "app/fase1/entrada.js", "app/fase1/escena3d.js",
  "app/league/categories.js", "vendor/three.module.min.js",
  "img/aerea.webp", "img/tierra.webp", "img/pasto.webp", "icons/icon-192.png", "icons/icon-512.png",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const sameOrigin = new URL(e.request.url).origin === self.location.origin;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy));
        }
        return res;
      })
      .catch(async () => {
        const hit = await caches.match(e.request, { ignoreSearch: true });
        if (hit) return hit;
        // Solo la navegación propia cae al index; un módulo externo que
        // falla debe fallar limpio (la portada conserva su escudo SVG),
        // nunca recibir HTML con tipo MIME equivocado.
        if (sameOrigin && e.request.mode === "navigate") return caches.match("index.html");
        throw new Error("Sin señal y sin copia guardada");
      })
  );
});
