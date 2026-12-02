import { useEffect, useState } from 'react'

export type Strategy = 'network-first' | 'cache-first' | 'stale-while-revalidate' | 'bypass'

const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com']
const STATIC_PREFIXES = ['/assets/', '/morsel/', '/samples/']
const STATIC_FILES = ['/icon.svg', '/icon-192.png', '/icon-512.png', '/manifest.webmanifest']

/** Which caching strategy a request gets. Mirrored by `strategyFor` in public/sw.js. */
export function cacheStrategy(req: { url: string; method?: string; mode?: string }, origin: string): Strategy {
  if ((req.method ?? 'GET').toUpperCase() !== 'GET') return 'bypass'
  let url: URL
  try {
    url = new URL(req.url, origin)
  } catch {
    return 'bypass'
  }
  if (FONT_HOSTS.includes(url.hostname)) return 'stale-while-revalidate'
  if (url.origin !== origin) return 'bypass'
  const path = url.pathname
  if (path.startsWith('/api/')) return 'bypass'
  if (req.mode === 'navigate') return 'network-first'
  if (STATIC_PREFIXES.some((p) => path.startsWith(p)) || STATIC_FILES.includes(path)) return 'cache-first'
  return 'bypass'
}

export function registerOffline(): void {
  try {
    if (!import.meta.env.PROD) return
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return
    const register = () => {
      try {
        navigator.serviceWorker.register('/sw.js').catch(() => {})
      } catch {
        // Offline support is a bonus; never break the app.
      }
    }
    if (document.readyState === 'complete') register()
    else window.addEventListener('load', register, { once: true })
  } catch {
    // swallow
  }
}

export function useOnline(): boolean {
  const read = () => (typeof navigator === 'undefined' ? true : navigator.onLine)
  const [online, setOnline] = useState(read)
  useEffect(() => {
    const update = () => setOnline(read())
    update()
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])
  return online
}
