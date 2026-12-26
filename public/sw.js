// Service worker for Madmona Sharm: shows order notifications sent by /api/push and opens the right dashboard
// when one is tapped. It does not cache pages. On first activation it also clears the caches left by the old app.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys()
    await Promise.all(keys.map((k) => caches.delete(k)))
    await self.clients.claim()
    if (keys.length) {
      const clients = await self.clients.matchAll({ type: 'window' })
      clients.forEach((c) => c.navigate(c.url))
    }
  })())
})

self.addEventListener('push', (event) => {
  let d = {}
  try { d = event.data ? event.data.json() : {} } catch {}
  event.waitUntil(self.registration.showNotification(d.title || 'Madmona', {
    body: d.body || '', icon: '/madmona-logo.png', badge: '/madmona-logo.png', dir: 'rtl', lang: 'ar',
    tag: d.tag || d.url || 'madmona', renotify: true, requireInteraction: !!d.sticky, vibrate: d.sticky ? [300, 120, 300, 120, 500] : [200, 100, 200], data: { url: d.url || '/' },
  }))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = (event.notification.data && event.notification.data.url) || '/'
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    for (const c of all) if (new URL(c.url).pathname === url) return c.focus()
    return self.clients.openWindow(url)
  })())
})
