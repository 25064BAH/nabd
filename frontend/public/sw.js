self.addEventListener('push', (event) => {
  const data = event.data?.json() ?? {};
  event.waitUntil(
    self.registration.showNotification(data.title ?? 'NABD', {
      body: data.body ?? '',
      icon: '/logo/logo-192.png',
      badge: '/logo/logo-192.png',
      data: { url: data.url ?? '/notifications' },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if (c.url.includes(self.location.origin)) {
          c.focus();
          c.navigate(event.notification.data?.url ?? '/notifications');
          return;
        }
      }
      return clients.openWindow(event.notification.data?.url ?? '/notifications');
    })
  );
});