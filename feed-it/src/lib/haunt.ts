import { useEffect, useState } from 'react'
import { useStore } from './store'

/**
 * Haunt tiers (haunted-ui skill):
 * - full: felt boil at 12 fps, stepped puppet motion, eating animation
 * - calm: static felt texture, no boil, fades instead of movement
 * - off:  flat colours, no ambient motion
 * The system's reduced-motion or more-contrast preference caps the tier at calm / off.
 */
export type Haunt = 'full' | 'calm' | 'off'

function systemCap(): Haunt {
  if (typeof window === 'undefined' || !window.matchMedia) return 'full'
  if (window.matchMedia('(prefers-contrast: more)').matches) return 'off'
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return 'calm'
  return 'full'
}

const ORDER: Haunt[] = ['off', 'calm', 'full']
const min = (a: Haunt, b: Haunt) => (ORDER.indexOf(a) < ORDER.indexOf(b) ? a : b)

export function useHaunt(): Haunt {
  const { settings } = useStore()
  const [cap, setCap] = useState<Haunt>(systemCap)
  useEffect(() => {
    const qs = ['(prefers-reduced-motion: reduce)', '(prefers-contrast: more)'].map((q) => window.matchMedia?.(q))
    const f = () => setCap(systemCap())
    qs.forEach((q) => q?.addEventListener('change', f))
    return () => qs.forEach((q) => q?.removeEventListener('change', f))
  }, [])
  return min(settings.haunt ?? 'full', cap)
}
