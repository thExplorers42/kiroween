import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Analysis, Correction, FoodItem, HungerState, Meal, Photo, Settings } from './types'
import { DEFAULT_SETTINGS } from './types'
import { delBlob, getBlob, loadAll, putBlob, save, storageReadable, type Snapshot } from './db'
import { computeHunger } from './hunger'
import { dayKey, mealLabelFor, uid } from './day'
import { downscale, cachedObjectURL } from './image'
import { isMeaningfulEdit, normName, toCorrection } from './corrections'
import { buildDemo } from '../data/samples'
import { msToMidnight } from './feast'

interface Api extends Snapshot {
  ready: boolean
  now: number
  hunger: HungerState
  storageOk: boolean
  addPhotoFromFile(file: Blob): Promise<Photo>
  addSamplePhoto(src: string, analysis: Analysis): Photo
  setAnalysis(photoId: string, a: Analysis): void
  logMeal(args: { photoId?: string; mealId?: string; items: FoodItem[]; original?: FoodItem[]; estimateKcal?: number }): Meal
  releasePhoto(photoId: string): void
  deleteMeal(mealId: string): void
  deletePhoto(photoId: string): void
  updateSettings(patch: Partial<Settings>): void
  forgetCorrection(key: string): void
  /** The morning-after reveal for `day` has been seen. */
  markFeastSeen(day: string): void
  loadDemo(): void
  wipe(): void
}

const Ctx = createContext<Api | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [snap, setSnap] = useState<Snapshot>({ photos: [], meals: [], settings: { ...DEFAULT_SETTINGS }, corrections: {} })
  const [ready, setReady] = useState(false)
  const [storageOk, setStorageOk] = useState(true)
  const [now, setNow] = useState(Date.now())
  const snapRef = useRef(snap)
  snapRef.current = snap

  useEffect(() => {
    loadAll().then((s) => {
      setSnap(s)
      setStorageOk(storageReadable())
      setReady(true)
    })
    const t = setInterval(() => setNow(Date.now()), 30_000)
    // The day turns over at local midnight: one timer, reset on every rollover and on wake.
    let midnight = 0
    const arm = () => {
      clearTimeout(midnight)
      midnight = window.setTimeout(() => {
        setNow(Date.now())
        arm()
      }, msToMidnight(Date.now()) + 500)
    }
    arm()
    const vis = () => {
      if (document.visibilityState !== 'visible') return
      setNow(Date.now())
      arm()
    }
    document.addEventListener('visibilitychange', vis)
    return () => {
      clearInterval(t)
      clearTimeout(midnight)
      document.removeEventListener('visibilitychange', vis)
    }
  }, [])

  const commit = useCallback(<K extends keyof Snapshot>(key: K, value: Snapshot[K]) => {
    setSnap((s) => ({ ...s, [key]: value }))
    snapRef.current = { ...snapRef.current, [key]: value }
    save(key, value)
    setNow(Date.now())
  }, [])

  const hunger = useMemo(() => computeHunger(snap.photos, snap.meals, now), [snap.photos, snap.meals, now])

  const api: Api = {
    ...snap,
    ready,
    now,
    hunger,
    storageOk,
    async addPhotoFromFile(file) {
      const blob = await downscale(file, 1280, 0.85)
      const bmp = await createImageBitmap(blob)
      const aspect = bmp.width / bmp.height
      bmp.close?.()
      const t = Date.now()
      const p: Photo = { id: uid(), takenAt: t, day: dayKey(t), aspect }
      await putBlob(p.id, blob)
      cachedObjectURL(p.id, blob)
      commit('photos', [...snapRef.current.photos, p])
      return p
    },
    addSamplePhoto(src, analysis) {
      const t = Date.now()
      const p: Photo = { id: uid(), takenAt: t, day: dayKey(t), src, aspect: 1, analysis }
      commit('photos', [...snapRef.current.photos, p])
      return p
    },
    setAnalysis(photoId, a) {
      commit(
        'photos',
        snapRef.current.photos.map((p) => (p.id === photoId ? { ...p, analysis: a } : p)),
      )
    },
    logMeal({ photoId, mealId, items, original, estimateKcal }) {
      const s = snapRef.current
      const existing = s.meals.find((m) => m.id === mealId)
      const photo = s.photos.find((p) => p.id === (photoId ?? existing?.photoId))
      const t = existing?.loggedAt ?? Date.now()
      const when = photo?.takenAt ?? t
      const meal: Meal = {
        id: existing?.id ?? uid(),
        photoId: photo?.id ?? existing?.photoId,
        loggedAt: t,
        eatenAt: photo?.takenAt ?? existing?.eatenAt,
        day: photo?.day ?? existing?.day ?? dayKey(when),
        label: existing?.label ?? mealLabelFor(when),
        items,
        estimateKcal: (estimateKcal ?? photo?.analysis?.estimateKcal ?? existing?.estimateKcal) || undefined,
      }
      const meals = existing ? s.meals.map((m) => (m.id === meal.id ? meal : m)) : [...s.meals, meal]
      commit('meals', meals)
      if (photo && !photo.mealId) {
        commit(
          'photos',
          s.photos.map((p) => (p.id === photo.id ? { ...p, mealId: meal.id, released: false } : p)),
        )
      }
      // remember corrections against what the model originally said
      if (original?.length) {
        const mem: Record<string, Correction> = { ...s.corrections }
        let changed = false
        for (const it of items) {
          const o = original.find((x) => x.id === it.id)
          // Only learn from items the model actually saw; placeholders teach nothing.
          if (!o || !it.seenAs || o.seenKcal == null) continue
          if (isMeaningfulEdit(o, it)) {
            const key = normName(it.seenAs)
            mem[key] = toCorrection(it.seenAs, it, mem[key])
            changed = true
          }
        }
        if (changed) commit('corrections', mem)
      }
      return meal
    },
    releasePhoto(photoId) {
      commit(
        'photos',
        snapRef.current.photos.map((p) => (p.id === photoId ? { ...p, released: true } : p)),
      )
    },
    deleteMeal(mealId) {
      const s = snapRef.current
      commit('meals', s.meals.filter((m) => m.id !== mealId))
      commit(
        'photos',
        s.photos.map((p) => (p.mealId === mealId ? { ...p, mealId: undefined, released: true } : p)),
      )
    },
    deletePhoto(photoId) {
      const s = snapRef.current
      commit('photos', s.photos.filter((p) => p.id !== photoId))
      commit('meals', s.meals.map((m) => (m.photoId === photoId ? { ...m, photoId: undefined } : m)))
      delBlob(photoId)
    },
    forgetCorrection(key) {
      const mem = { ...snapRef.current.corrections }
      delete mem[key]
      commit('corrections', mem)
    },
    markFeastSeen(day) {
      const cur = snapRef.current.settings.lastFeastSeen
      if (cur && cur >= day) return
      commit('settings', { ...snapRef.current.settings, lastFeastSeen: day })
    },
    updateSettings(patch) {
      commit('settings', { ...snapRef.current.settings, ...patch })
    },
    loadDemo() {
      const { photos, meals } = buildDemo()
      const s = snapRef.current
      commit('photos', [...s.photos.filter((p) => !p.src?.startsWith('/samples/')), ...photos])
      commit('meals', [...s.meals.filter((m) => !s.photos.find((p) => p.id === m.photoId && p.src?.startsWith('/samples/'))), ...meals])
      commit('settings', { ...snapRef.current.settings, onboarded: true })
    },
    wipe() {
      for (const p of snapRef.current.photos) if (!p.src) delBlob(p.id)
      commit('photos', [])
      commit('meals', [])
      commit('corrections', {})
      commit('settings', { ...DEFAULT_SETTINGS, onboarded: true })
    },
  }

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>
}

export function useStore() {
  const v = useContext(Ctx)
  if (!v) throw new Error('StoreProvider missing')
  return v
}

/** Resolve a photo to a displayable URL (bundled sample or on-device blob). */
export function usePhotoURL(p?: Photo): string | undefined {
  const [url, setUrl] = useState<string | undefined>(p?.src)
  useEffect(() => {
    if (!p) return setUrl(undefined)
    if (p.src) return setUrl(p.src)
    let live = true
    getBlob(p.id).then((b) => live && b && setUrl(cachedObjectURL(p.id, b)))
    return () => {
      live = false
    }
  }, [p?.id, p?.src])
  return url
}
