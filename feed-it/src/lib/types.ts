export type BBox = [number, number, number, number] // x, y, w, h, normalized 0-1

export type FoodGroup = 'veg' | 'fruit' | 'protein' | 'grain' | 'dairy' | 'treat' | 'drink' | 'fat' | 'other'

export interface FoodItem {
  id: string
  name: string
  portion: string
  grams: number
  kcal: number
  protein: number
  carbs: number
  fat: number
  fibre: number
  group: FoodGroup
  /** 0-1, from the model. 0 for placeholders. 1 once the user has set it themselves. */
  confidence: number
  bbox: BBox | null
  /**
   * Honesty reference: the kcal the model saw for this item, times any portion you declared
   * with the chips. Typing a number far below it is what makes Morsel curious.
   */
  seenKcal?: number
  /** The name the model originally used, kept so corrections can be remembered. */
  seenAs?: string
  /** `true`: the whole remembered correction was applied. `'name-only'`: only name, portion and group, because the remembered kcal sat below the honesty band. */
  remembered?: true | 'name-only'
  edited?: boolean
}

export interface Correction {
  key: string // normalised model name
  name: string
  portion: string
  grams: number
  kcal: number
  protein: number
  carbs: number
  fat: number
  fibre: number
  group: FoodGroup
  uses: number
  updatedAt: number
}

export type AnalysisSource = 'model' | 'offline' | 'sample'

export interface Analysis {
  source: AnalysisSource
  items: FoodItem[]
  /** The model's own total for the plate. Used for the honesty check. */
  estimateKcal: number
  note?: string
}

export interface Photo {
  id: string
  takenAt: number
  day: string // YYYY-MM-DD, local
  /** Bundled sample URL. Real photos live as blobs in IndexedDB under `blob:<id>`. */
  src?: string
  /** width / height */
  aspect: number
  analysis?: Analysis
  mealId?: string
  /** User said they didn't eat it. Morsel lets it go. */
  released?: boolean
}

export interface Meal {
  id: string
  photoId?: string
  loggedAt: number
  /** When the food was eaten (the photo time), if known. */
  eatenAt?: number
  day: string
  label: string
  items: FoodItem[]
  /** Model estimate for the plate at the time of logging, if there was one. */
  estimateKcal?: number
}

export interface Settings {
  targetKcal: number
  hideNumbers: boolean
  careDismissedUntil?: string // day key
  onboarded: boolean
  reducedMotion: boolean
  /** Haunt tier: how much the felt boils and moves. */
  haunt?: 'full' | 'calm' | 'off'
  /** The last day whose jar the morning-after reveal has shown (YYYY-MM-DD). Missing: nothing seen yet. */
  lastFeastSeen?: string
}

export const DEFAULT_SETTINGS: Settings = {
  targetKcal: 2000,
  hideNumbers: false,
  onboarded: false,
  reducedMotion: false,
}

export type Mood = 'content' | 'full' | 'peckish' | 'hungry' | 'ravenous' | 'sleepy'

export interface Offence {
  kind: 'unlogged' | 'underlogged'
  photoId: string
  since: number
}

export interface Balance {
  veg: number // 0-1 share of a satisfying day
  protein: number
  fibre: number
  variety: number
  groups: FoodGroup[]
}

export interface HungerState {
  level: 0 | 1 | 2 | 3
  mood: Mood
  offences: Offence[]
  /** photoId -> bite stage 1..3 */
  bites: Record<string, 1 | 2 | 3>
}
