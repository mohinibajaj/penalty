// Only the public static game shell is cached. Room API requests are never intercepted.
const CACHE = __PENALTY_CACHE__
const ASSETS = __PENALTY_ASSETS__
const assetPaths = new Set(ASSETS)
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE)
    await cache.addAll(ASSETS.map(path => new Request(path, {cache:'reload'})))
    await self.skipWaiting()
  })())
})
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    await Promise.all((await caches.keys())
      .filter(key => key.startsWith('penalty-shell-') && key !== CACHE)
      .map(key => caches.delete(key)))
    await self.clients.claim()
  })())
})
self.addEventListener('fetch', event => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return
  if (request.mode === 'navigate' && (url.pathname === '/' || url.pathname === '/index.html')) {
    // Cache-first keeps the HTML and hashed assets from the same build together.
    // The browser separately checks for a new worker whenever the app is opened.
    event.respondWith((async () => (await (await caches.open(CACHE)).match('/')) || fetch(request))())
    return
  }
  if (assetPaths.has(url.pathname)) {
    event.respondWith((async () => (await (await caches.open(CACHE)).match(url.pathname)) || fetch(request))())
  }
})
