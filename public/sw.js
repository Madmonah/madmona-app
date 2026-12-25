// النسخة القديمة من التطبيق كانت مسجّلة service worker بيخزّن صفحات اتمسحت.
// الملف ده بيمسح الكاش القديم ويلغي نفسه عند كل زائر قديم.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys()
    await Promise.all(keys.map((k) => caches.delete(k)))
    await self.registration.unregister()
    const clients = await self.clients.matchAll({ type: 'window' })
    clients.forEach((c) => c.navigate(c.url))
  })())
})
