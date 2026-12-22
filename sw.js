// Mi Liga — service worker: red primero, copia guardada sin señal.
// Así la app abre en la cancha aunque no haya datos, después de la primera visita.
// La pieza 3D de la portada carga Three.js desde CDN de forma diferida; la
// primera visita necesita señal para bajarlo y después queda en esta caché.
// Sin señal en la primera visita, la portada muestra el escudo SVG completo.
const CACHE = "mi-liga-fase1-v2";
const CORE = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "styles/fonts.css",
  "styles/app.css",
  "app/config.js",
  "app/fase1/app.js",
  "app/fase1/hero3d.js",
  "app/fase1/data.js",
  "app/league/categories.js",
  "icons/icon-192.png",
  "icons/icon-512.png",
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
