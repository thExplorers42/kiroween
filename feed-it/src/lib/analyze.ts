import type { Analysis, FoodItem } from './types'
import { blobToDataURL, downscale } from './image'
import { uid } from './day'

export function placeholderAnalysis(note: string): Analysis {
  const base = { bbox: null, confidence: 0, fibre: 0 }
  return {
    source: 'offline',
    estimateKcal: 0,
    note,
    items: [
      { ...base, id: uid(), name: 'Main dish', portion: '1 plate', grams: 350, kcal: 450, protein: 20, carbs: 50, fat: 18, fibre: 4, group: 'other' },
      { ...base, id: uid(), name: 'Side or drink', portion: '1 serving', grams: 150, kcal: 150, protein: 3, carbs: 20, fat: 6, fibre: 1, group: 'other' },
    ],
  }
}

/** Send one downscaled photo for analysis. Never throws: falls back to editable placeholders. */
export async function analyzePhoto(blob: Blob, signal?: AbortSignal): Promise<Analysis> {
  try {
    const small = await downscale(blob, 768, 0.78)
    const image = await blobToDataURL(small)
    const res = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ image }),
      signal,
    })
    if (!res.ok) throw new Error(String(res.status))
    const a = (await res.json()) as Analysis
    return { ...a, items: a.items.map((i: FoodItem) => ({ ...i, id: uid(), seenAs: i.name })) }
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e
    const offline = typeof navigator !== 'undefined' && navigator.onLine === false
    return placeholderAnalysis(
      offline
        ? 'No connection, so Morsel couldn’t look closely. Fill in what was on the plate and it’ll eat that.'
        : 'Morsel couldn’t get a good look this time. Fill in what was on the plate, or try the photo again.',
    )
  }
}
