// SITEPULSE service worker: opens offline, stays fresh when online.
const CACHE = 'sitepulse-v15' // bump this if you ever need to force a reset
const SHELL = ['/', '/manifest.json', '/favicon.svg', '/icons/icon-192.png', '/icons/icon-512.png']

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE)
      await cache.addAll(SHELL).catch(() => {})
      try {
        // Read the live page and save every built file it uses
        const response = await fetch('/', { cache: 'no-store' })
        const html = await response.text()
        const assets = Array.from(html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)).map(
          (match) => match[1],
        )
        await Promise.all(assets.map((url) => cache.add(url).catch(() => {})))
      } catch {
        // Offline during install; the page will be saved on a later visit.
      }
    })(),
  )
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

function networkFirst(request, fallbackUrl, timeoutMs = 10000) {
  return new Promise((resolve) => {
    const timer = setTimeout(async () => {
      const cached = (await caches.match(request)) || (fallbackUrl && (await caches.match(fallbackUrl)))
      if (cached) resolve(cached)
    }, timeoutMs)

    fetch(request)
      .then((response) => {
        clearTimeout(timer)
        if (response.ok) {
          const copy = response.clone()
          caches.open(CACHE).then((cache) => cache.put(request, copy))
        }
        resolve(response)
      })
      .catch(async () => {
        clearTimeout(timer)
        const cached = (await caches.match(request)) || (fallbackUrl && (await caches.match(fallbackUrl)))
        resolve(cached || Response.error())
      })
  })
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return // leave Supabase etc. alone
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/downloads/') || url.pathname.startsWith('/.well-known/')) return

  // Page loads: network first, fall back to the saved app shell
  if (request.mode === 'navigate') {
    // Files opened directly (images, PDFs) must never fall back to the app page.
    const isFile = /\.[a-z0-9]+$/i.test(url.pathname)
    event.respondWith(networkFirst(request, isFile ? undefined : '/', isFile ? 10000 : 3000))
    return
  }

  // Hashed build files: cache first (they never change under the same name)
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            if (response.ok) {
              const copy = response.clone()
              caches.open(CACHE).then((cache) => cache.put(request, copy))
            }
            return response
          }),
      ),
    )
    return
  }

  // Everything else on your site (images, icons): network first
  event.respondWith(networkFirst(request))
})