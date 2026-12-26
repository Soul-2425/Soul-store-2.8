/* Soul Store v2.8 — Service Worker v2 para Notificaciones Push (Bandeja del Teléfono y PC) */

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  let payload = {
    title: "Soul Store",
    body: "Tienes una nueva notificación.",
    url: "/notificaciones",
    tag: "soul-store-" + Date.now(),
  };

  try {
    if (event.data) {
      const parsed = event.data.json();
      payload = { ...payload, ...parsed };
    }
  } catch {
    if (event.data) {
      payload.body = event.data.text();
    }
  }

  const options = {
    body: payload.body,
    icon: "/icon-soul.svg",
    badge: "/icon-soul.svg",
    vibrate: [200, 100, 200],
    tag: payload.tag || "soul-store-" + Date.now(),
    renotify: true,
    requireInteraction: true,
    timestamp: Date.now(),
    data: {
      url: payload.url || "/notificaciones",
    },
  };

  event.waitUntil(self.registration.showNotification(payload.title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || "/notificaciones";

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ("focus" in client) {
          client.navigate(targetUrl).catch(() => {});
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
