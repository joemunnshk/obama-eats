// Network first for pages. Keep the last working shell and immutable assets
// available when a reader loses signal. Never cache third-party requests.
const cacheName = 'oe-__BUILD__'
self.addEventListener('install', event => event.waitUntil(
  caches.open(cacheName).then(cache => cache.addAll(['/', ...self.assets]))
))
self.addEventListener('activate', event => event.waitUntil(
  caches.keys().then(names => Promise.all(names.filter(n => n.startsWith('oe-') && n !== cacheName).map(n=>caches.delete(n))))
    .then(()=>self.clients.claim())
))
self.addEventListener('fetch', event => {
  const req = event.request
  const url = new URL(req.url)
  if (req.method !== 'GET' || url.origin !== self.location.origin || url.search && req.mode !== 'navigate') return
  if (req.mode !== 'navigate' && !/^\/(assets|thumbs|records|photos)\//.test(url.pathname)) return
  event.respondWith((async () => {
    const cache = await caches.open(cacheName)
    const key = req.mode === 'navigate' ? url.pathname : req
    const cached = await cache.match(key)
    if (cached && url.pathname.startsWith('/assets/')) return cached
    try {
      const res = await fetch(req)
      if (res.status >= 500) {
        const fallback = cached || (req.mode === 'navigate' && await cache.match('/'))
        if (fallback) return fallback
      }
      if (res.ok && !res.redirected) {
        try {
          await cache.put(key,res.clone())
          if (url.pathname.startsWith('/photos/')) {
            const photos = (await cache.keys()).filter(r=>new URL(r.url).pathname.startsWith('/photos/'))
            for (const photo of photos.slice(0,-30)) await cache.delete(photo)
          }
        } catch { /* A full cache must not prevent a page loading. */ }
      }
      return res
    } catch {
      return cached || (req.mode === 'navigate' && await cache.match('/')) || Response.error()
    }
  })())
})
