self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  let payload = {
    title: "Trapped Into Architecture",
    body: "Tap to view today's update on TI2A",
    url: "/quizzes/quick-daily?quick=1",
    tag: "ti2a-push",
    actions: [
      { action: "open", title: "Open Now →" },
      { action: "settings", title: "Settings" },
    ],
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = { ...payload, ...parsed };
    } catch {
      payload.body = event.data.text() || payload.body;
    }
  }

  const tag = payload.tag || "ti2a-push";
  const shouldKeepOpen =
    typeof payload.requireInteraction === "boolean"
      ? payload.requireInteraction
      : !tag.startsWith("ti2a-ceo-");

  const autoCloseMs =
    typeof payload.autoCloseMs === "number"
      ? payload.autoCloseMs
      : tag === "ti2a-daily-jobs"
      ? 20000
      : 0;

  event.waitUntil(
    (async () => {
      await self.registration.showNotification(payload.title, {
        body: payload.body || "New update on Trapped Into Architecture",
        icon: "/icon-192.png",
        badge: "/icon-192.png",
        ...(payload.image ? { image: payload.image } : {}),
        tag,
        renotify: Boolean(payload.renotify),
        silent: Boolean(payload.silent),
        requireInteraction: shouldKeepOpen,
        data: {
          url: payload.url || "/quizzes/quick-daily?quick=1",
          settingsUrl: payload.settingsUrl || "/quizzes/quick-daily?notif=settings",
        },
        actions: tag.startsWith("ti2a-ceo-")
          ? [{ action: "open", title: "Open Admin →" }]
          : payload.actions || [],
      });

      if (autoCloseMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, autoCloseMs));
        const list = await self.registration.getNotifications({ tag });
        list.forEach((n) => n.close());
      }
    })()
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const data = event.notification.data || {};
  const targetPath =
    event.action === "settings"
      ? data.settingsUrl || "/quizzes/quick-daily?notif=settings"
      : data.url || "/quizzes/quick-daily?quick=1";

  const fullUrl = new URL(targetPath, self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientsList) => {
      for (const client of clientsList) {
        if ("focus" in client) {
          client.navigate(fullUrl);
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(fullUrl);
      }
    })
  );
});
