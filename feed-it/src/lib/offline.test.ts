import { afterEach, describe, expect, it, vi } from 'vitest'
import fc from 'fast-check'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import vm from 'node:vm'

const rt = vi.hoisted(() => ({
  slots: [] as unknown[], idx: 0, effects: [] as { run: () => void | (() => void); cleanup?: void | (() => void) }[], effIdx: 0, dirty: false,
}))
vi.mock('react', () => ({
  useState: (init: unknown) => {
    const i = rt.idx++
    if (!(i in rt.slots)) rt.slots[i] = typeof init === 'function' ? (init as () => unknown)() : init
    return [rt.slots[i], (v: unknown) => { if (rt.slots[i] !== v) { rt.slots[i] = v; rt.dirty = true } }]
  },
  useEffect: (run: () => void | (() => void)) => {
    const i = rt.effIdx++
    if (!rt.effects[i]) rt.effects[i] = { run } // deps are [] in the module: run once
  },
}))

import { cacheStrategy, registerOffline, useOnline } from './offline'
import type { Strategy } from './offline'

const ORIGIN = 'https://feed.example'
const SW_SOURCE = readFileSync(join(process.cwd(), 'public/sw.js'), 'utf8')
const u = (path: string) => ORIGIN + path

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs() })

describe('cacheStrategy', () => {
  const nav = { mode: 'navigate' }
  it.each<[string, { url: string; method?: string; mode?: string }, Strategy]>([
    ['navigation', { url: u('/'), ...nav }, 'network-first'],
    ['navigation deep link', { url: u('/larder'), ...nav }, 'network-first'],
    ['hashed asset', { url: u('/assets/index-abc123.js') }, 'cache-first'],
    ['morsel art', { url: u('/morsel/open.webp') }, 'cache-first'],
    ['sample plate', { url: u('/samples/dal.jpg') }, 'cache-first'],
    ['icon svg (retired)', { url: u('/icon.svg') }, 'bypass'],
    ['icon png', { url: u('/icon-192.png') }, 'cache-first'],
    ['manifest', { url: u('/manifest.webmanifest') }, 'cache-first'],
    ['font css', { url: 'https://fonts.googleapis.com/css2?family=Fraunces' }, 'stale-while-revalidate'],
    ['font file', { url: 'https://fonts.gstatic.com/s/x.woff2' }, 'stale-while-revalidate'],
    ['api', { url: u('/api/analyze') }, 'bypass'],
    ['api POST', { url: u('/api/analyze'), method: 'POST' }, 'bypass'],
    ['api navigation', { url: u('/api/analyze'), ...nav }, 'bypass'],
    ['asset POST', { url: u('/assets/a.js'), method: 'POST' }, 'bypass'],
    ['font POST', { url: 'https://fonts.gstatic.com/x', method: 'POST' }, 'bypass'],
    ['other origin', { url: 'https://example.com/assets/a.js' }, 'bypass'],
    ['other origin navigation', { url: 'https://example.com/', ...nav }, 'bypass'],
    ['unknown same-origin path', { url: u('/random.json') }, 'bypass'],
    ['lowercase method', { url: u('/assets/a.js'), method: 'get' }, 'cache-first'],
    ['garbage url', { url: 'http://[' }, 'bypass'],
  ])('%s', (_n, req, want) => {
    expect(cacheStrategy(req, ORIGIN)).toBe(want)
  })

  it('never handles /api/ or non-GET, whatever the mode', () => {
    fc.assert(fc.property(fc.webPath(), fc.constantFrom('navigate', 'cors', 'no-cors', undefined), (p, mode) => {
      expect(cacheStrategy({ url: u('/api/' + p.replace(/^\//, '')), mode }, ORIGIN)).toBe('bypass')
    }))
    fc.assert(fc.property(fc.webPath(), fc.constantFrom('POST', 'PUT', 'DELETE', 'PATCH', 'HEAD'), (p, method) => {
      expect(cacheStrategy({ url: u(p), method, mode: 'navigate' }, ORIGIN)).toBe('bypass')
    }))
  })
})

describe('registerOffline', () => {
  function env(opts: { prod: boolean; sw?: boolean; ready?: string; register?: () => Promise<unknown> }) {
    vi.stubEnv('PROD', opts.prod)
    const register = vi.fn(opts.register ?? (() => Promise.resolve({})))
    const nav: Record<string, unknown> = {}
    if (opts.sw !== false) nav.serviceWorker = { register }
    const handlers: Record<string, () => void> = {}
    vi.stubGlobal('navigator', nav)
    vi.stubGlobal('document', { readyState: opts.ready ?? 'loading' })
    vi.stubGlobal('window', { addEventListener: (t: string, f: () => void) => { handlers[t] = f } })
    return { register, handlers }
  }
  it('does nothing outside production', () => {
    const { register, handlers } = env({ prod: false })
    registerOffline()
    expect(handlers.load).toBeUndefined(); expect(register).not.toHaveBeenCalled()
  })
  it('does nothing without serviceWorker', () => {
    const { handlers } = env({ prod: true, sw: false })
    registerOffline()
    expect(handlers.load).toBeUndefined()
  })
  it('registers /sw.js after load', () => {
    const { register, handlers } = env({ prod: true })
    registerOffline()
    expect(register).not.toHaveBeenCalled()
    handlers.load()
    expect(register).toHaveBeenCalledWith('/sw.js')
  })
  it('registers at once when the page already loaded', () => {
    const { register } = env({ prod: true, ready: 'complete' })
    registerOffline()
    expect(register).toHaveBeenCalledWith('/sw.js')
  })
  it('swallows rejections and throws', async () => {
    const a = env({ prod: true, register: () => Promise.reject(new Error('nope')) })
    registerOffline(); a.handlers.load(); await Promise.resolve()
    const b = env({ prod: true, register: () => { throw new Error('sync') } })
    registerOffline()
    expect(() => b.handlers.load()).not.toThrow()
  })
})

describe('useOnline', () => {
  function mount(onLine: boolean) {
    rt.slots = []; rt.idx = 0; rt.effects = []; rt.effIdx = 0
    const nav = { onLine }
    const handlers: Record<string, () => void> = {}
    vi.stubGlobal('navigator', nav)
    vi.stubGlobal('window', {
      addEventListener: (t: string, f: () => void) => { handlers[t] = f },
      removeEventListener: (t: string, f: () => void) => { if (handlers[t] === f) delete handlers[t] },
    })
    let value = true
    const render = () => {
      do {
        rt.dirty = false; rt.idx = 0; rt.effIdx = 0
        value = useOnline()
        for (const e of rt.effects) if (!('ran' in e)) { (e as { ran?: boolean }).ran = true; e.cleanup = e.run() }
      } while (rt.dirty)
    }
    render()
    return { nav, handlers, get: () => value, render, unmount: () => { for (const e of rt.effects) if (typeof e.cleanup === 'function') e.cleanup() } }
  }
  it('starts from navigator.onLine', () => {
    expect(mount(true).get()).toBe(true)
    expect(mount(false).get()).toBe(false)
  })
  it('follows online and offline events', () => {
    const h = mount(true)
    h.nav.onLine = false; h.handlers.offline(); h.render()
    expect(h.get()).toBe(false)
    h.nav.onLine = true; h.handlers.online(); h.render()
    expect(h.get()).toBe(true)
  })
  it('removes its listeners on unmount', () => {
    const h = mount(true)
    expect(Object.keys(h.handlers).sort()).toEqual(['offline', 'online'])
    h.unmount()
    expect(Object.keys(h.handlers)).toEqual([])
  })
})

describe('public/sw.js', () => {
  function load() {
    const listeners: Record<string, (e: unknown) => void> = {}
    const store = new Map<string, Map<string, unknown>>()
    const fetched: string[] = []
    const self = {
      location: { origin: ORIGIN },
      addEventListener: (t: string, f: (e: unknown) => void) => { listeners[t] = f },
      skipWaiting: vi.fn().mockResolvedValue(undefined),
      registration: { showNotification: vi.fn().mockResolvedValue(undefined) },
      clients: {
        claim: vi.fn().mockResolvedValue(undefined),
        matchAll: vi.fn().mockResolvedValue([]),
        openWindow: vi.fn().mockResolvedValue(undefined),
      },
    }
    const key = (k: unknown) => {
      const raw = typeof k === 'string' ? k : (k as { url: string }).url
      return raw.startsWith(ORIGIN) ? raw.slice(ORIGIN.length) || '/' : raw
    }
    const cacheObj = (name: string) => {
      if (!store.has(name)) store.set(name, new Map())
      const m = store.get(name)!
      return {
        addAll: async (urls: string[]) => { urls.forEach((x) => m.set(x, 'precached')) },
        add: async (x: string) => { m.set(x, 'precached') },
        put: async (k: unknown, v: unknown) => { m.set(key(k), v) },
        match: async (k: unknown) => m.get(key(k)),
      }
    }
    const caches = {
      open: async (n: string) => cacheObj(n),
      keys: async () => [...store.keys()],
      delete: async (n: string) => store.delete(n),
      match: async (k: unknown) => { for (const m of store.values()) { const v = m.get(key(k)); if (v) return v } return undefined },
    }
    const ctx = vm.createContext({
      self, caches, URL, console,
      Response: { error: () => 'error-response' },
      fetch: async (r: unknown) => { fetched.push(typeof r === 'string' ? r : (r as { url: string }).url); return { ok: true, clone() { return this }, text: async () => '<script src="/assets/index-1.js"></script><link href="/assets/index-1.css">' } },
    })
    vm.runInContext(SW_SOURCE, ctx)
    return { ctx, listeners, store, self, fetched }
  }
  const run = async (fn: (e: unknown) => void) => {
    let p: Promise<unknown> = Promise.resolve()
    fn({ waitUntil: (x: Promise<unknown>) => { p = x } })
    await p
  }

  it('has a versioned cache name', () => {
    const { ctx } = load()
    expect(vm.runInContext('CACHE', ctx)).toMatch(/^feed-it-v\d+$/)
  })

  it('precaches the shell, Morsel art and sample plates, then skips waiting', async () => {
    const { listeners, store, self } = load()
    await run(listeners.install)
    const cache = [...store.values()][0]
    const want = ['/', ...['content', 'open', 'chewing', 'hungry', 'sleepy', 'peckish', 'kind', 'pleased', 'wary', 'proud', 'glad'].map((n) => `/morsel/${n}.webp`),
      ...['breakfast', 'lunch', 'snack', 'dinner', 'latenight', 'dal'].map((n) => `/samples/${n}.jpg`)]
    for (const w of want) expect(cache.has(w), w).toBe(true)
    expect(cache.has('/assets/index-1.js')).toBe(true)
    expect(cache.has('/assets/index-1.css')).toBe(true)
    expect(self.skipWaiting).toHaveBeenCalled()
  })

  it('precache list points at files that exist', async () => {
    const { listeners, store } = load()
    await run(listeners.install)
    const { existsSync } = await import('node:fs')
    for (const k of [...store.values()][0].keys()) {
      if (k === '/' || k.startsWith('/assets/')) continue
      expect(existsSync(join(process.cwd(), 'public', k)), k).toBe(true)
    }
  })

  it('deletes old feed-it caches on activate, keeps others, and claims', async () => {
    const { listeners, store, self, ctx } = load()
    const current = vm.runInContext('CACHE', ctx) as string
    for (const k of ['feed-it-v0', current, 'other-app']) store.set(k, new Map())
    await run(listeners.activate)
    expect([...store.keys()].sort()).toEqual([current, 'other-app'].sort())
    expect(self.clients.claim).toHaveBeenCalled()
  })

  it('strategyFor agrees with cacheStrategy', () => {
    const { ctx } = load()
    const sw = (r: object) => vm.runInContext('strategyFor', ctx)(r, ORIGIN) as Strategy
    const urls = ['/', '/larder', '/assets/a.js', '/morsel/open.webp', '/samples/dal.jpg', '/icon.svg', '/icon-512.png',
      '/manifest.webmanifest', '/api/analyze', '/api/', '/x.json', '/sw.js',
      'https://fonts.googleapis.com/css2', 'https://fonts.gstatic.com/a', 'https://evil.example/assets/a.js']
    for (const url of urls) for (const method of ['GET', 'POST']) for (const mode of ['navigate', 'cors'])
      expect(sw({ url, method, mode }), `${method} ${mode} ${url}`).toBe(cacheStrategy({ url, method, mode }, ORIGIN))
    fc.assert(fc.property(fc.webPath(), fc.constantFrom('GET', 'POST', 'HEAD'), fc.constantFrom('navigate', 'cors'),
      fc.constantFrom('', '/api', '/assets', '/morsel', '/samples'),
      (p, method, mode, prefix) => {
        const r = { url: u(prefix + p), method, mode }
        return sw(r) === cacheStrategy(r, ORIGIN)
      }))
  })

  const fetchEvent = (url: string, method = 'GET', mode = 'cors') => {
    const respondWith = vi.fn()
    return { event: { request: { url, method, mode }, respondWith }, respondWith }
  }

  it('never answers /api/ or non-GET requests', () => {
    const { listeners } = load()
    for (const [url, method, mode] of [[u('/api/analyze'), 'POST', 'cors'], [u('/api/analyze'), 'GET', 'cors'], [u('/assets/a.js'), 'POST', 'cors'], [u('/'), 'POST', 'navigate']]) {
      const { event, respondWith } = fetchEvent(url, method, mode)
      listeners.fetch(event)
      expect(respondWith, `${method} ${url}`).not.toHaveBeenCalled()
    }
  })

  it('never writes /api/ responses to a cache', async () => {
    const { listeners, store } = load()
    await run(listeners.install)
    const before = JSON.stringify([...store.values()].map((m) => [...m.keys()]))
    listeners.fetch(fetchEvent(u('/api/analyze')).event)
    expect(JSON.stringify([...store.values()].map((m) => [...m.keys()]))).toBe(before)
  })

  it('falls back to the cached / when a navigation fails offline', async () => {
    const { listeners, ctx, store } = load()
    await run(listeners.install)
    ;(ctx as { fetch: unknown }).fetch = async () => { throw new TypeError('offline') }
    const { event, respondWith } = fetchEvent(u('/'), 'GET', 'navigate')
    listeners.fetch(event)
    expect(respondWith).toHaveBeenCalledTimes(1)
    expect(await respondWith.mock.calls[0][0]).toBe([...store.values()][0].get('/'))
  })

  it('shows a local whisper from the page and opens the app when it is tapped', async () => {
    const { listeners, self } = load()
    await run((e) => listeners.message({ ...e as object, data: { type: 'feed-it-notify', title: 'Midnight is close', body: 'A plate is still waiting.', tag: 'feed-it-midnight' } }))
    expect(self.registration.showNotification).toHaveBeenCalledWith('Midnight is close', expect.objectContaining({ tag: 'feed-it-midnight', body: 'A plate is still waiting.' }))
    listeners.message({ data: { type: 'other' }, waitUntil: () => {} })
    expect(self.registration.showNotification).toHaveBeenCalledTimes(1)

    const focus = vi.fn()
    self.clients.matchAll.mockResolvedValueOnce([{ focus, navigate: vi.fn() }])
    await run((e) => listeners.notificationclick({ ...e as object, notification: { close: vi.fn(), data: { url: '/' } } }))
    expect(focus).toHaveBeenCalled()
  })

  it('serves cache-first assets without touching the network', async () => {
    const { listeners, ctx } = load()
    await run(listeners.install)
    let hits = 0
    ;(ctx as { fetch: unknown }).fetch = async () => { hits++; throw new TypeError('offline') }
    const { event, respondWith } = fetchEvent(u('/morsel/open.webp'))
    listeners.fetch(event)
    expect(await respondWith.mock.calls[0][0]).toBe('precached')
    expect(hits).toBe(0)
  })
})
