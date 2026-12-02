import { UNDERLOG_RATIO } from './hunger'
import type { Correction, FoodItem } from './types'

export function normName(s: string): string {
  const latin = s
    .toLowerCase()
    .replace(/\(.*?\)/g, ' ')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\b(a|an|the|of|with|and|slice|slices|bowl|plate|cup|glass)\b/g, ' ')
    .replace(/s\b/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  // Names in other scripts (e.g. 'ダル', 'दाल') would normalise to '' and collide; keep them as typed.
  return latin || s.toLowerCase().replace(/\s+/g, ' ').trim()
}

/** Did the person change something worth remembering about this item? */
export function isMeaningfulEdit(original: FoodItem, edited: FoodItem): boolean {
  if (normName(original.name) !== normName(edited.name)) return true
  if (original.portion.trim() !== edited.portion.trim()) return true
  const k = Math.max(1, original.kcal)
  return Math.abs(edited.kcal - original.kcal) / k > 0.1
}

export function toCorrection(seenAs: string, item: FoodItem, prev?: Correction): Correction {
  return {
    key: normName(seenAs),
    name: item.name,
    portion: item.portion,
    grams: item.grams,
    kcal: item.kcal,
    protein: item.protein,
    carbs: item.carbs,
    fat: item.fat,
    fibre: item.fibre,
    group: item.group,
    uses: (prev?.uses ?? 0) + 1,
    updatedAt: Date.now(),
  }
}

/** Apply remembered corrections to fresh model items. The model's bbox stays. */
export function applyCorrections(items: FoodItem[], memory: Record<string, Correction>): FoodItem[] {
  return items.map((it) => {
    const c = memory[normName(it.seenAs ?? it.name)]
    if (!c) return { ...it, seenAs: it.seenAs ?? it.name }
    const seenAs = it.seenAs ?? it.name
    // A remembered kcal far below the model's own estimate would read as under-logging.
    // Keep the person's name and group; portion and numbers stay the model's, since this plate looks bigger.
    const belowBand = it.kcal > 0 && c.kcal < it.kcal * UNDERLOG_RATIO
    if (belowBand) {
      return { ...it, seenAs, name: c.name, group: c.group, confidence: Math.max(it.confidence, 0.9), remembered: 'name-only' }
    }
    return {
      ...it,
      seenAs,
      name: c.name,
      portion: c.portion,
      grams: c.grams,
      kcal: c.kcal,
      protein: c.protein,
      carbs: c.carbs,
      fat: c.fat,
      fibre: c.fibre,
      group: c.group,
      confidence: Math.max(it.confidence, 0.9),
      remembered: true,
    }
  })
}
