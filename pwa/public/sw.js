/* Service Worker de "Mi Cartera".
 * - Precarga la app para que abra sin conexión (modo avión).
 * - Navegación: red primero, con respaldo en caché.
 * - Archivos estáticos de Next (/_next/static): caché primero (son inmutables).
 * - Recibe mensajes de la página y dispara notificaciones nativas del sistema.
 */
const VERSION = "v4";
const CACHE = `cartera-${VERSION}`;
const PRECARGA = [
  "/",
  "/manifest.webmanifest",
  "/logo.svg",
  "/icon-192x192.png",
  "/icon-512x512.png",
  "/icon-maskable-512x512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECARGA))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((claves) =>
        Promise.all(claves.filter((c) => c !== CACHE).map((c) => caches.delete(c)))
      )
      .then(() => self.clients.claim())
  );
});

async function guardar(request, response) {
  if (response && response.ok && response.type === "basic") {
    const cache = await caches.open(CACHE);
    await cache.put(request, response.clone());
  }
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Páginas: red primero; sin conexión, la versión en caché de la app.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((r) => guardar(request, r))
        .catch(async () => (await caches.match(request)) || caches.match("/"))
    );
    return;
  }

  // Estáticos con hash: caché primero.
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      caches.match(request).then((c) => c || fetch(request).then((r) => guardar(request, r)))
    );
    return;
  }

  // Resto: responde de caché y actualiza en segundo plano.
  event.respondWith(
    caches.match(request).then((c) => {
      const red = fetch(request)
        .then((r) => guardar(request, r))
        .catch(() => c);
      return c || red;
    })
  );
});

self.addEventListener("message", (event) => {
  const datos = event.data || {};

  // La página envía los recursos que ya cargó (JS/CSS de la primera visita)
  // para que también queden disponibles sin conexión.
  if (datos.tipo === "CACHEAR_URLS" && Array.isArray(datos.urls)) {
    event.waitUntil(
      caches.open(CACHE).then((cache) =>
        Promise.all(
          datos.urls.map((u) =>
            cache.match(u).then((c) => c || cache.add(u).catch(() => undefined))
          )
        )
      )
    );
    return;
  }

  if (datos.tipo === "ALERTA_PRESUPUESTO") {
    event.waitUntil(
      self.registration.showNotification(datos.titulo || "Mi Cartera", {
        body: datos.cuerpo || "",
        icon: "/icon-192x192.png",
        badge: "/icon-192x192.png",
        tag: "alerta-presupuesto",
        renotify: true,
        vibrate: [200, 100, 200],
        data: { url: "/" },
      })
    );
  }
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((ventanas) => {
      for (const v of ventanas) {
        if ("focus" in v) return v.focus();
      }
      return self.clients.openWindow("/");
    })
  );
});
