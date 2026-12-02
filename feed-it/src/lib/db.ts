import { createStore, del, get, set } from 'idb-keyval'
import type { Correction, Meal, Photo, Settings } from './types'
import { DEFAULT_SETTINGS } from './types'

// Everything stays on this device. Photos are stored as Blobs, keyed by photo id.
const store = createStore('feed-it', 'kv')

let loadedOk = false

export interface Snapshot {
  photos: Photo[]
  meals: Meal[]
  settings: Settings
  corrections: Record<string, Correction>
}

export async function loadAll(): Promise<Snapshot> {
  try {
    const [photos, meals, settings, corrections] = await Promise.all([
      get<Photo[]>('photos', store),
      get<Meal[]>('meals', store),
      get<Settings>('settings', store),
      get<Record<string, Correction>>('corrections', store),
    ])
    loadedOk = true
    return {
      photos: photos ?? [],
      meals: meals ?? [],
      settings: { ...DEFAULT_SETTINGS, ...(settings ?? {}) },
      corrections: corrections ?? {},
    }
  } catch {
    return { photos: [], meals: [], settings: { ...DEFAULT_SETTINGS }, corrections: {} }
  }
}

export const storageReadable = () => loadedOk

export async function save<K extends keyof Snapshot>(key: K, value: Snapshot[K]) {
  // If the first read failed we don't know what's stored; never overwrite it with an empty state.
  if (!loadedOk) return
  try {
    await set(key, value, store)
  } catch (e) {
    console.warn('Could not save', key, e)
  }
}

export const putBlob = (id: string, blob: Blob) => set(`blob:${id}`, blob, store).catch(() => undefined)
export const getBlob = (id: string) => get<Blob>(`blob:${id}`, store).catch(() => undefined)
export const delBlob = (id: string) => del(`blob:${id}`, store).catch(() => undefined)
