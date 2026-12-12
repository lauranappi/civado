// Service worker di Ci Vado: app disponibile offline, eventi sempre aggiornati quando c'è rete.
const VERSIONE = "civado-v2";
const GUSCIO = ["./", "index.html", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png", "icons/logo.svg"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSIONE).then((c) => c.addAll(GUSCIO)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((k) => Promise.all(k.filter((n) => n !== VERSIONE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

// Prima la rete, poi la copia salvata: vale per la pagina e per eventi.json.
async function primaRete(req) {
  const cache = await caches.open(VERSIONE);
  try {
    const r = await fetch(req);
    if (r.ok) cache.put(req, r.clone());
    return r;
  } catch (err) {
    const c = await cache.match(req, { ignoreSearch: true });
    if (c) return c;
    if (req.mode === "navigate") return cache.match("index.html");
    throw err;
  }
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    if (req.mode === "navigate" || url.pathname.endsWith("eventi.json") || url.pathname.endsWith("index.html")) {
      e.respondWith(primaRete(req));
    } else {
      e.respondWith(caches.match(req).then((c) => c || primaRete(req)));
    }
  } else if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    e.respondWith(
      caches.open(VERSIONE).then((cache) =>
        cache.match(req).then((c) => c || fetch(req).then((r) => { cache.put(req, r.clone()); return r; }))
      )
    );
  }
});
