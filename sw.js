// Mi Liga — service worker: red primero, copia guardada sin señal.
// Así la app abre en la cancha aunque no haya datos, después de la primera visita.
const CACHE = "mi-liga-fase1-v1";
const CORE = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "styles/fonts.css",
  "styles/app.css",
  "app/config.js",
  "app/fase1/app.js",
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
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || caches.match("index.html")))
  );
});
