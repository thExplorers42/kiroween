import { useSyncExternalStore } from 'react'

export type Haunt = 'full' | 'calm' | 'off'
export const HAUNT_ORDER: readonly Haunt[] = ['full', 'calm', 'off']
export const HAUNT_KEY = 'unmatch.haunt'

type Env = { reducedMotion: boolean; moreContrast: boolean; cores: number | undefined; webgl: boolean }

/** Default tier from the device: accessibility first, then power, else full. */
export function pickDefault({ reducedMotion, moreContrast, cores, webgl }: Env): Haunt {
  if (reducedMotion || moreContrast) return 'off'
  if (!webgl || (typeof cores === 'number' && cores <= 4)) return 'calm'
  return 'full'
}

const isHaunt = (v: unknown): v is Haunt => v === 'full' || v === 'calm' || v === 'off'

function matches(q: string): boolean {
  try {
    return typeof window !== 'undefined' && window.matchMedia(q).matches
  } catch {
    return false
  }
}

function hasWebGL(): boolean {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl') || c.getContext('experimental-webgl'))
  } catch {
    return false
  }
}

function readStored(): Haunt | null {
  try {
    const v = localStorage.getItem(HAUNT_KEY)
    return isHaunt(v) ? v : null
  } catch {
    return null
  }
}

let current: Haunt | null = null
const listeners = new Set<() => void>()

function get(): Haunt {
  if (current === null) {
    current =
      readStored() ??
      pickDefault({
        reducedMotion: matches('(prefers-reduced-motion: reduce)'),
        moreContrast: matches('(prefers-contrast: more)'),
        cores: typeof navigator !== 'undefined' ? navigator.hardwareConcurrency : undefined,
        webgl: hasWebGL(),
      })
  }
  return current
}

function set(next: Haunt) {
  if (next === current) return
  current = next
  try {
    localStorage.setItem(HAUNT_KEY, next)
  } catch {
    /* storage unavailable: the choice lasts for this session */
  }
  listeners.forEach((l) => l())
}

function subscribe(l: () => void) {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}

export function useHaunt(): [Haunt, (h: Haunt) => void] {
  const haunt = useSyncExternalStore(subscribe, get, () => 'off' as Haunt)
  return [haunt, set]
}

export const nextHaunt = (h: Haunt): Haunt => HAUNT_ORDER[(HAUNT_ORDER.indexOf(h) + 1) % HAUNT_ORDER.length]
