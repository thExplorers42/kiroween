/* Feed It service worker. Plain JS, no build step.
   Keep strategyFor in step with cacheStrategy in src/lib/offline.ts (a test compares them).
   Bump the version suffix when PRECACHE changes. */
const CACHE_PREFIX = 'feed-it-'
const CACHE = CACHE_PREFIX + 'v4'

const PRECACHE = [
  '/',
  '/manifest.webmanifest',
  '/icon-192.png',
  '/icon-512.png',
  '/morsel/content.webp',
  '/morsel/open.webp',
  '/morsel/chewing.webp',
  '/morsel/hungry.webp',
  '/morsel/sleepy.webp',
  '/morsel/peckish.webp',
  '/morsel/kind.webp',
  '/morsel/pleased.webp',
  '/morsel/wary.webp',
  '/morsel/proud.webp',
  '/morsel/glad.webp',
  '/samples/breakfast.jpg',
  '/samples/lunch.jpg',
  '/samples/snack.jpg',
  '/samples/dinner.jpg',
  '/samples/latenight.jpg',
  '/samples/dal.jpg',
]

const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com']
const STATIC_PREFIXES = ['/assets/', '/morsel/', '/samples/']
const STATIC_FILES = ['/icon-192.png', '/icon-512.png', '/manifest.webmanifest']

function strategyFor(req, origin) {
  if ((req.method || 'GET').toUpperCase() !== 'GET') return 'bypass'
  let url
  try {
    url = new URL(req.url, origin)
  } catch (e) {
    return 'bypass'
  }
  if (FONT_HOSTS.indexOf(url.hostname) !== -1) return 'stale-while-revalidate'
  if (url.origin !== origin) return 'bypass'
  const path = url.pathname
  if (path.indexOf('/api/') === 0) return 'bypass'
  if (req.mode === 'navigate') return 'network-first'
  if (STATIC_PREFIXES.some(function (p) { return path.indexOf(p) === 0 }) || STATIC_FILES.indexOf(path) !== -1) {
    return 'cache-first'
  }
  return 'bypass'
}

self.addEventListener('install', function (event) {
  event.waitUntil(
    (async function () {
      const cache = await caches.open(CACHE)
      await cache.addAll(PRECACHE)
      // Hashed JS and CSS of the first visit load before this worker controls the page, so read them from the HTML.
      try {
        const res = await fetch('/', { cache: 'no-store' })
        const html = await res.text()
        const urls = []
        const re = /(?:src|href)="(\/assets\/[^"]+)"/g
        let m
        while ((m = re.exec(html))) urls.push(m[1])
        await Promise.all(urls.map(function (u) { return cache.add(u).catch(function () {}) }))
      } catch (e) {
        // Offline support is a bonus; install still succeeds.
      }
      await self.skipWaiting()
    })()
  )
})

self.addEventListener('activate', function (event) {
  event.waitUntil(
    (async function () {
      const keys = await caches.keys()
      await Promise.all(
        keys
          .filter(function (k) { return k.indexOf(CACHE_PREFIX) === 0 && k !== CACHE })
          .map(function (k) { return caches.delete(k) })
      )
      await self.clients.claim()
    })()
  )
})

async function networkFirst(request) {
  try {
    const res = await fetch(request)
    if (res && res.ok) {
      const copy = res.clone()
      caches.open(CACHE).then(function (c) { return c.put('/', copy) }).catch(function () {})
    }
    return res
  } catch (e) {
    const cached = await caches.match('/')
    if (cached) return cached
    throw e
  }
}

async function cacheFirst(request) {
  const cached = await caches.match(request)
  if (cached) return cached
  const res = await fetch(request)
  if (res && res.ok) {
    const copy = res.clone()
    caches.open(CACHE).then(function (c) { return c.put(request, copy) }).catch(function () {})
  }
  return res
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(CACHE)
  const cached = await cache.match(request)
  const refresh = fetch(request)
    .then(function (res) {
      if (res && (res.ok || res.type === 'opaque')) cache.put(request, res.clone()).catch(function () {})
      return res
    })
    .catch(function () { return undefined })
  if (cached) return cached
  const res = await refresh
  return res || Response.error()
}

/* Local whispers only. The page posts { type: 'feed-it-notify' } while it is open.
   Web Push (a closed phone) is not implemented: it needs a VAPID key and a server. */
self.addEventListener('message', function (event) {
  var data = event.data || {}
  if (data.type !== 'feed-it-notify' || !data.title) return
  if (!self.registration || typeof self.registration.showNotification !== 'function') return
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body || '',
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      tag: data.tag || 'feed-it',
      data: { url: '/' },
    })
  )
})

self.addEventListener('notificationclick', function (event) {
  event.notification.close()
  var target = (event.notification.data && event.notification.data.url) || '/'
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
      for (var i = 0; i < list.length; i++) {
        var client = list[i]
        if (client && 'focus' in client) {
          if (typeof client.navigate === 'function') client.navigate(target)
          return client.focus()
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(target)
    })
  )
})

self.addEventListener('fetch', function (event) {
  const request = event.request
  const strategy = strategyFor(request, self.location.origin)
  if (strategy === 'bypass') return
  if (strategy === 'network-first') event.respondWith(networkFirst(request))
  else if (strategy === 'cache-first') event.respondWith(cacheFirst(request))
  else event.respondWith(staleWhileRevalidate(request))
})
