import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import fc from 'fast-check'

// A tiny hook runtime: vitest runs in node and the repo has no React renderer.
const rt = vi.hoisted(() => {
  const r = {
    slots: [] as unknown[],
    idx: 0,
    effects: [] as { deps: unknown[] | undefined; run: () => void | (() => void); cleanup?: void | (() => void) }[],
    effIdx: 0,
    dirty: false,
  }
  return r
})

vi.mock('react', () => ({
  useState: (init: unknown) => {
    const i = rt.idx++
    if (!(i in rt.slots)) rt.slots[i] = typeof init === 'function' ? (init as () => unknown)() : init
    return [rt.slots[i], (v: unknown) => { if (rt.slots[i] !== v) { rt.slots[i] = v; rt.dirty = true } }]
  },
  useRef: (init: unknown) => {
    const i = rt.idx++
    if (!(i in rt.slots)) rt.slots[i] = { current: init }
    return rt.slots[i]
  },
  useCallback: (fn: unknown, deps: unknown[]) => {
    const i = rt.idx++
    const prev = rt.slots[i] as { fn: unknown; deps: unknown[] } | undefined
    if (prev && deps.length === prev.deps.length && deps.every((d, k) => d === prev.deps[k])) return prev.fn
    rt.slots[i] = { fn, deps }
    return fn
  },
  useEffect: (run: () => void | (() => void), deps?: unknown[]) => {
    const i = rt.effIdx++
    const prev = rt.effects[i]
    const changed = !prev || !deps || !prev.deps || deps.some((d, k) => d !== prev.deps![k])
    if (changed) rt.effects[i] = { deps, run, cleanup: prev?.cleanup }
    else rt.effects[i].deps = deps
    if (changed) (rt.effects[i] as { pending?: boolean }).pending = true
  },
}))

import { classifyCameraError, cameraSupported, useCamera } from './camera'
import type { CameraStatus } from './camera'

type Hook = ReturnType<typeof useCamera>

function mount(opts?: { autoStart?: boolean }) {
  rt.slots = []; rt.idx = 0; rt.effects = []; rt.effIdx = 0; rt.dirty = false
  let result!: Hook
  const render = () => {
    do {
      rt.dirty = false
      rt.idx = 0; rt.effIdx = 0
      result = useCamera(opts)
      for (const e of rt.effects as { pending?: boolean; cleanup?: void | (() => void); run: () => void | (() => void) }[]) {
        if (e.pending) {
          e.pending = false
          if (typeof e.cleanup === 'function') e.cleanup()
          e.cleanup = e.run()
        }
      }
    } while (rt.dirty)
  }
  render()
  return {
    get: () => result,
    rerender: render,
    unmount: () => { for (const e of rt.effects as { cleanup?: void | (() => void) }[]) if (typeof e.cleanup === 'function') e.cleanup() },
    // Re-run mount effects, as StrictMode does after its fake unmount.
    remountEffects: () => { for (const e of rt.effects as { pending?: boolean }[]) e.pending = true; render() },
  }
}

const flush = async () => { for (let i = 0; i < 10; i++) await Promise.resolve() }

function fakeStream() {
  const tracks = [{ stop: vi.fn() }, { stop: vi.fn() }]
  return { stream: { getTracks: () => tracks } as unknown as MediaStream, tracks }
}

let gum: ReturnType<typeof vi.fn>
let listeners: Record<string, (() => void)[]>
let doc: { visibilityState: string; createElement: ReturnType<typeof vi.fn> }
let permQuery: ReturnType<typeof vi.fn> | undefined

function setHidden(hidden: boolean) {
  doc.visibilityState = hidden ? 'hidden' : 'visible'
  ;(listeners.visibilitychange ?? []).slice().forEach((f) => f())
}

function fakeVideo(w = 640, h = 480) {
  return { muted: false, playsInline: false, srcObject: null as unknown, play: vi.fn().mockResolvedValue(undefined), videoWidth: w, videoHeight: h }
}

function setup(opts: { secure?: boolean; mediaDevices?: boolean } = {}) {
  gum = vi.fn()
  listeners = {}
  doc = { visibilityState: 'visible', createElement: vi.fn() }
  permQuery = vi.fn()
  vi.stubGlobal('window', { isSecureContext: opts.secure ?? true })
  vi.stubGlobal('navigator', {
    mediaDevices: opts.mediaDevices === false ? undefined : { getUserMedia: gum },
    permissions: { query: permQuery },
  })
  vi.stubGlobal('document', Object.assign(doc, {
    addEventListener: (t: string, f: () => void) => { (listeners[t] ||= []).push(f) },
    removeEventListener: (t: string, f: () => void) => { listeners[t] = (listeners[t] || []).filter((x) => x !== f) },
  }))
}

beforeEach(() => setup())
afterEach(() => vi.unstubAllGlobals())

describe('classifyCameraError', () => {
  it.each([
    ['NotAllowedError', 'denied'], ['SecurityError', 'denied'], ['PermissionDeniedError', 'denied'],
    ['NotFoundError', 'unavailable'], ['DevicesNotFoundError', 'unavailable'], ['OverconstrainedError', 'unavailable'],
    ['NotReadableError', 'unavailable'], ['AbortError', 'unavailable'], ['TypeError', 'unavailable'], ['Whatever', 'unavailable'],
  ])('%s -> %s', (name, want) => {
    expect(classifyCameraError({ name })).toBe(want)
    expect(classifyCameraError(Object.assign(new Error('x'), { name }))).toBe(want)
  })
  it('handles non-errors', () => {
    for (const v of [null, undefined, 'NotAllowedError', 42, {}, { name: 5 }, []]) expect(classifyCameraError(v)).toBe('unavailable')
  })
  it('never throws and only returns denied or unavailable', () => {
    fc.assert(fc.property(fc.anything(), (v) => ['denied', 'unavailable'].includes(classifyCameraError(v))))
    const hostile = { get name(): string { throw new Error('boom') } }
    expect(classifyCameraError(hostile)).toBe('unavailable')
  })
})

describe('cameraSupported', () => {
  it('needs a secure context and getUserMedia', () => {
    expect(cameraSupported()).toBe(true)
    setup({ secure: false }); expect(cameraSupported()).toBe(false)
    setup({ mediaDevices: false }); expect(cameraSupported()).toBe(false)
    vi.stubGlobal('navigator', { mediaDevices: {} }); expect(cameraSupported()).toBe(false)
  })
  it('is false without window', () => {
    vi.unstubAllGlobals()
    expect(cameraSupported()).toBe(false)
  })
})

describe('useCamera start', () => {
  it('requests the rear camera, attaches the stream and goes live', async () => {
    const { stream } = fakeStream()
    gum.mockResolvedValue(stream)
    const h = mount()
    const video = fakeVideo()
    ;(h.get().videoRef as { current: unknown }).current = video
    expect(h.get().status).toBe('idle')
    const p = h.get().start()
    h.rerender()
    expect(h.get().status).toBe('starting')
    await p; h.rerender()
    expect(gum).toHaveBeenCalledWith({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false })
    expect(video.srcObject).toBe(stream)
    expect(video.muted).toBe(true)
    expect(video.playsInline).toBe(true)
    expect(video.play).toHaveBeenCalled()
    expect(h.get().status).toBe('live')
  })

  it('does not call getUserMedia when unsupported', async () => {
    for (const o of [{ secure: false }, { mediaDevices: false }]) {
      setup(o)
      const h = mount()
      await h.get().start(); h.rerender()
      expect(h.get().status).toBe('unavailable')
      expect(gum).not.toHaveBeenCalled()
    }
  })

  it.each([['NotAllowedError', 'denied'], ['NotFoundError', 'unavailable'], ['NotReadableError', 'unavailable']])(
    'maps %s to %s', async (name, want) => {
      gum.mockRejectedValue(Object.assign(new Error('x'), { name }))
      const h = mount()
      await h.get().start(); h.rerender()
      expect(h.get().status).toBe(want as CameraStatus)
    })

  it('can retry after denied', async () => {
    gum.mockRejectedValueOnce({ name: 'NotAllowedError' })
    const h = mount()
    await h.get().start(); h.rerender()
    expect(h.get().status).toBe('denied')
    gum.mockResolvedValueOnce(fakeStream().stream)
    await h.get().start(); h.rerender()
    expect(gum).toHaveBeenCalledTimes(2)
    expect(h.get().status).toBe('live')
  })

  it('asks once for a double start', async () => {
    gum.mockResolvedValue(fakeStream().stream)
    const h = mount()
    const a = h.get().start(); const b = h.get().start()
    await Promise.all([a, b]); h.rerender()
    expect(gum).toHaveBeenCalledTimes(1)
    await h.get().start()
    expect(gum).toHaveBeenCalledTimes(1)
  })

  it('stop() stops every track', async () => {
    const { stream, tracks } = fakeStream()
    gum.mockResolvedValue(stream)
    const h = mount()
    await h.get().start(); h.rerender()
    h.get().stop(); h.rerender()
    tracks.forEach((t) => expect(t.stop).toHaveBeenCalled())
    expect(h.get().status).toBe('idle')
  })
})

describe('useCamera autoStart', () => {
  it('starts only when permission is granted', async () => {
    permQuery!.mockResolvedValue({ state: 'granted' })
    gum.mockResolvedValue(fakeStream().stream)
    const h = mount({ autoStart: true })
    await flush(); h.rerender()
    expect(permQuery).toHaveBeenCalledWith({ name: 'camera' })
    expect(h.get().status).toBe('live')
  })
  it.each([['prompt'], ['denied']])('stays idle on %s', async (state) => {
    permQuery!.mockResolvedValue({ state })
    const h = mount({ autoStart: true })
    await flush(); h.rerender()
    expect(gum).not.toHaveBeenCalled()
    expect(h.get().status).toBe('idle')
  })
  it('stays idle when query throws, rejects or is missing', async () => {
    permQuery!.mockImplementation(() => { throw new TypeError('no camera permission name') })
    let h = mount({ autoStart: true }); await flush(); h.rerender()
    expect(h.get().status).toBe('idle')
    permQuery!.mockRejectedValue(new TypeError('x'))
    h = mount({ autoStart: true }); await flush(); h.rerender()
    expect(h.get().status).toBe('idle')
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: gum } })
    h = mount({ autoStart: true }); await flush(); h.rerender()
    expect(h.get().status).toBe('idle')
    expect(gum).not.toHaveBeenCalled()
  })
  it('does nothing without autoStart', async () => {
    mount(); await flush()
    expect(permQuery).not.toHaveBeenCalled()
  })
})

describe('useCamera background', () => {
  it('releases when hidden and restarts when visible', async () => {
    const a = fakeStream(); const b = fakeStream()
    gum.mockResolvedValueOnce(a.stream).mockResolvedValueOnce(b.stream)
    const h = mount()
    await h.get().start(); h.rerender()
    setHidden(true); h.rerender()
    a.tracks.forEach((t) => expect(t.stop).toHaveBeenCalled())
    expect(h.get().status).toBe('idle')
    setHidden(false); await flush(); h.rerender()
    expect(gum).toHaveBeenCalledTimes(2)
    expect(h.get().status).toBe('live')
  })
  it('does not start on visible if the camera was never live', async () => {
    mount()
    setHidden(true); setHidden(false); await flush()
    expect(gum).not.toHaveBeenCalled()
  })
  it('does not resume after an explicit stop()', async () => {
    gum.mockResolvedValue(fakeStream().stream)
    const h = mount()
    await h.get().start(); h.rerender()
    h.get().stop(); h.rerender()
    setHidden(true); setHidden(false); await flush()
    expect(gum).toHaveBeenCalledTimes(1)
  })
  it('discards a stream that arrives while hidden, then resumes', async () => {
    const a = fakeStream(); const b = fakeStream()
    let release!: (s: MediaStream) => void
    gum.mockReturnValueOnce(new Promise<MediaStream>((r) => { release = r })).mockResolvedValueOnce(b.stream)
    const h = mount()
    const p = h.get().start()
    setHidden(true)
    release(a.stream); await p
    a.tracks.forEach((t) => expect(t.stop).toHaveBeenCalled())
    setHidden(false); await flush(); h.rerender()
    expect(h.get().status).toBe('live')
  })
})

describe('useCamera races', () => {
  it('stops tracks on unmount and removes the listener', async () => {
    const { stream, tracks } = fakeStream()
    gum.mockResolvedValue(stream)
    const h = mount()
    await h.get().start(); h.rerender()
    h.unmount()
    tracks.forEach((t) => expect(t.stop).toHaveBeenCalled())
    expect(listeners.visibilitychange ?? []).toHaveLength(0)
  })
  it('stops a stream that arrives after unmount', async () => {
    const { stream, tracks } = fakeStream()
    let release!: (s: MediaStream) => void
    gum.mockReturnValue(new Promise<MediaStream>((r) => { release = r }))
    const h = mount()
    const p = h.get().start()
    h.unmount()
    release(stream); await p
    tracks.forEach((t) => expect(t.stop).toHaveBeenCalled())
  })
  it('stops a stream that arrives after stop()', async () => {
    const { stream, tracks } = fakeStream()
    let release!: (s: MediaStream) => void
    gum.mockReturnValue(new Promise<MediaStream>((r) => { release = r }))
    const h = mount()
    const p = h.get().start()
    h.get().stop()
    release(stream); await p; h.rerender()
    tracks.forEach((t) => expect(t.stop).toHaveBeenCalled())
    expect(h.get().status).toBe('idle')
  })
  it('survives a StrictMode double mount with one stream', async () => {
    permQuery!.mockResolvedValue({ state: 'granted' })
    gum.mockImplementation(async () => fakeStream().stream)
    const h = mount({ autoStart: true })
    h.unmount(); h.remountEffects()
    await flush(); h.rerender()
    expect(gum).toHaveBeenCalledTimes(1)
    expect(h.get().status).toBe('live')
    expect((listeners.visibilitychange ?? []).length).toBe(1)
  })
})

describe('useCamera capture', () => {
  async function live(video = fakeVideo()) {
    gum.mockResolvedValue(fakeStream().stream)
    const h = mount()
    ;(h.get().videoRef as { current: unknown }).current = video
    await h.get().start(); h.rerender()
    return h
  }
  function canvas(opts: { ctx?: boolean; blob?: Blob | null } = {}) {
    const ctx = { drawImage: vi.fn() }
    const c = {
      width: 0, height: 0,
      getContext: vi.fn(() => (opts.ctx === false ? null : ctx)),
      toBlob: vi.fn((cb: (b: Blob | null) => void) => cb(opts.blob === undefined ? new Blob(['x'], { type: 'image/jpeg' }) : opts.blob)),
    }
    doc.createElement.mockReturnValue(c)
    return { c, ctx }
  }

  it('draws at native size and returns a JPEG blob at 0.9', async () => {
    const video = fakeVideo(1280, 960)
    const h = await live(video)
    const { c, ctx } = canvas()
    const blob = await h.get().capture()
    expect(blob).toBeInstanceOf(Blob)
    expect([c.width, c.height]).toEqual([1280, 960])
    expect(ctx.drawImage).toHaveBeenCalledWith(video, 0, 0, 1280, 960)
    expect(c.toBlob).toHaveBeenCalledWith(expect.any(Function), 'image/jpeg', 0.9)
  })
  it('is null when not live', async () => {
    const h = mount(); canvas()
    ;(h.get().videoRef as { current: unknown }).current = fakeVideo()
    expect(await h.get().capture()).toBeNull()
  })
  it('is null for an empty frame', async () => {
    const h = await live(fakeVideo(0, 0)); canvas()
    expect(await h.get().capture()).toBeNull()
    const v = h.get().videoRef as unknown as { current: ReturnType<typeof fakeVideo> }
    v.current.videoHeight = 0
    v.current.videoWidth = 10
    expect(await h.get().capture()).toBeNull()
  })
  it('is null without a 2d context or a blob', async () => {
    const h = await live()
    canvas({ ctx: false }); expect(await h.get().capture()).toBeNull()
    canvas({ blob: null }); expect(await h.get().capture()).toBeNull()
  })
})
