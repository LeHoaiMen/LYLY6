/* Ly Ly 6 — service worker tối thiểu cho Web Push */
const DEFAULT_TITLE = "Ly Ly Shop";
const DEFAULT_BODY = "Ting ting! Bạn có đơn hàng mới từ Ly Ly Shop! Vui lòng kiểm tra đơn hàng nhé!";

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  let payload = {};
  if (event.data) {
    try {
      payload = event.data.json();
    } catch {
      payload = {};
    }
  }
  const title = payload.title || DEFAULT_TITLE;
  const options = {
    body: payload.body || DEFAULT_BODY,
    icon: payload.icon || "/brand/lyly6-logo.jpg",
    badge: payload.badge || "/brand/lyly6-logo.jpg",
    data: { url: payload.data?.url || "/admin/orders" },
    vibrate: Array.isArray(payload.vibrate) ? payload.vibrate : [200, 100, 200],
    tag: "lyly6-new-order",
    renotify: true,
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(
    event.notification.data?.url || "/admin/orders",
    self.location.origin
  ).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      const existing = clients.find((client) => client.url === target);
      if (existing) return existing.focus();
      return self.clients.openWindow(target);
    })
  );
});
