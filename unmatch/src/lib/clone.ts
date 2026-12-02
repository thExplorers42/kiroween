import type { Persona, Profile } from './types'

/** Jordan -> Nadroj. Palindromes get a nudge so the name still looks different. */
export function mirrorName(name: string): string {
  const clean = name.trim() || 'You'
  // reverse by grapheme so accents and emoji survive (break-ui: "Zoë", "Ana 🌻")
  const seg = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null
  const chars = seg ? Array.from(seg.segment(clean), (x) => x.segment) : Array.from(clean)
  const rev = chars.reverse().join('').toLocaleLowerCase()
  const first = seg ? (Array.from(seg.segment(rev))[0]?.segment ?? '') : (Array.from(rev)[0] ?? '')
  const out = first.toLocaleUpperCase() + rev.slice(first.length)
  return out.toLowerCase() === clean.toLowerCase() ? out + 'h' : out
}

export function firstName(name: string) {
  return name.trim().split(/\s+/)[0] || 'You'
}

export type Clone = Persona & { matchPct: number; isClone: true }

export function buildClone(p: Profile): Clone {
  return {
    id: 'clone',
    isClone: true,
    name: mirrorName(firstName(p.name)),
    age: p.age,
    job: p.job,
    photo: p.photo,
    km: 0.4,
    prompts: p.prompts.map((x) => ({ ...x })),
    interests: [...p.interests],
    matchPct: 98,
  }
}

/** Each persona gets one more of your interests than the last: 0, 1, 2... */
export function personasFor(p: Profile, base: Persona[]): Persona[] {
  return base.map((persona, i) => {
    const borrowed = p.interests.slice(0, Math.min(i, p.interests.length))
    const own = persona.interests.filter((x) => !borrowed.includes(x))
    return { ...persona, interests: [...borrowed, ...own].slice(0, 5) }
  })
}

export function sharedCount(a: string[], b: string[]) {
  const s = new Set(a.map((x) => x.toLowerCase()))
  return b.filter((x) => s.has(x.toLowerCase())).length
}

/** Shorten an answer to a quotable fragment. */
export function fragment(text: string, max = 60) {
  const t = text.trim().replace(/\s+/g, ' ')
  const first = t.split(/(?<=[.!?])\s/)[0]
  const s = first.length <= max ? first : first.slice(0, max).replace(/\s+\S*$/, '') + '…'
  return s.replace(/[.!?]$/, '')
}

export function townShort(town: string) {
  return town.split(',')[0].trim() || town
}
