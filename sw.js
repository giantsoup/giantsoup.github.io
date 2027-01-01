const prefix = 'giantsoup-directory-'
const cacheName = prefix + BUILD_ID
const files = new Set(DIRECTORY_FILES)

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName)
    await cache.addAll([...files].map(path => new Request(path, {cache:'reload'})))
    await self.skipWaiting()
  })())
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== cacheName) await caches.delete(key)
    }
  })())
})

// All the project sites share this origin. Only handle the directory's own URLs.
self.addEventListener('fetch', event => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== location.origin) return
  const path = url.pathname === '/index.html' ? '/' : url.pathname
  if (!files.has(path)) return
  event.respondWith((async () => {
    try {
      const response = await fetch(request, {cache:'no-cache'})
      if (response.status < 500) return response
      return await caches.match(path, {cacheName}) || response
    } catch (error) {
      const cached = await caches.match(path, {cacheName})
      if (cached) return cached
      throw error
    }
  })())
})
