/* Service worker de Doshi Admin: notificaciones push y página sin conexión. No guarda datos de la tienda en caché. */
const OFFLINE = "/offline.html";
const CACHE = "doshi-admin-v5";

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll([OFFLINE, "/icons/icon-192.png", "/icons/badge-96.png"])).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

// Solo para páginas: si no hay internet se muestra un aviso en vez de la pantalla de error
self.addEventListener("fetch", (e) => {
  if (e.request.mode === "navigate") {
    e.respondWith(fetch(e.request).catch(() => caches.match(OFFLINE)));
    return;
  }
  // Íconos de la app: si no hay internet se usan los guardados (evita errores en la consola sin conexión)
  const url = new URL(e.request.url);
  if (url.origin === location.origin && url.pathname.startsWith("/icons/")) {
    e.respondWith(fetch(e.request).catch(() => caches.match(e.request).then((r) => r || Response.error())));
  }
});

self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { title: "Doshi Admin", body: e.data && e.data.text() }; }
  const ack = (extra) => self.registration.pushManager.getSubscription().then((s) => s && fetch("/api/push", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "ack", endpoint: s.endpoint, ...extra }),
  })).catch(() => {});
  // Número en el ícono de la app (barra de tareas de Windows / celular)
  const badge = typeof d.badge === "number" && self.navigator.setAppBadge
    ? (d.badge > 0 ? self.navigator.setAppBadge(d.badge) : self.navigator.clearAppBadge()).catch(() => {})
    : Promise.resolve();
  e.waitUntil(Promise.all([badge,
    self.registration.showNotification(d.title || "Doshi Admin", {
      body: d.body || "",
      icon: "/icons/icon-192.png",
      badge: "/icons/badge-96.png",
      tag: d.tag,
      renotify: Boolean(d.tag),
      data: { url: d.url || "/admin" },
      vibrate: [120, 60, 120],
      requireInteraction: true,
    })
      // Confirma al servidor que el aviso se mostró (o por qué no)
      .then(() => ack({ shown: true }))
      .catch((err) => ack({ shown: false, error: String(err && err.message || err) })),
  ]));
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || "/admin", self.location.origin).href;
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const win = all.find((c) => c.url.startsWith(self.location.origin));
    if (win) { await win.focus(); return win.navigate(url); }
    return self.clients.openWindow(url);
  })());
});
