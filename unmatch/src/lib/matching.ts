import type { Persona, Profile } from './types'
import { sharedCount } from './clone'

/** FNV-1a, 32-bit. Small, stable across browsers, good enough to seed choices. */
export function hash32(s: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

const profileKey = (p: Profile) => [p.name.trim().toLowerCase(), p.age, ...p.interests.map((x) => x.toLowerCase()).sort(), ...p.prompts.map((x) => x.a.trim().toLowerCase())].join('|')

/**
 * Which personas like the user back. Deterministic per (profile, persona), so a reload with the
 * same answers gives the same matches. Between 2 and 4 of them, favouring shared interests,
 * so it feels like a real app: not every like is a match, but you are not left with nobody.
 */
export function decideMatches(p: Profile, personas: Persona[]): Set<string> {
  if (personas.length === 0) return new Set()
  const key = profileKey(p)
  const scored = personas
    .map((x) => ({ id: x.id, score: hash32(`${key}#${x.id}`) / 0xffffffff + 0.12 * Math.min(3, sharedCount(p.interests, x.interests)) }))
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))
  const lo = Math.min(2, personas.length)
  const hi = Math.min(4, personas.length)
  const k = lo + (hash32(key) % (hi - lo + 1))
  return new Set(scored.slice(0, k).map((x) => x.id))
}

/** Where the clone sits in the deck: among the others at index 3, 4 or 5, seeded by name and age. */
export function cloneSlot(p: Pick<Profile, 'name' | 'age'>, personaCount: number): number {
  const at = 3 + (hash32(`${p.name.trim().toLowerCase()}|${p.age}`) % 3)
  return Math.min(personaCount, at)
}

export function deckOrder(personaIds: string[], at: number, cloneId = 'clone'): string[] {
  return [...personaIds.slice(0, at), cloneId, ...personaIds.slice(at)]
}
