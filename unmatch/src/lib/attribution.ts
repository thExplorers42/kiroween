import type { Profile } from './types'
import type { Source } from './beats'

const STOP = new Set('about after again also always another because before being between could every first friends going just know like little looking maybe might never other people really should since still their there these thing things think those through under until where which while would your yours with from that this then than have what when they them were will been into over some very much more most such only same even ever'.split(' '))

/** Distinctive words of a text: proper nouns and long words, minus filler. */
function keywords(text: string): Set<string> {
  const out = new Set<string>()
  for (const raw of text.split(/[^\p{L}\p{N}'-]+/u)) {
    const w = raw.replace(/^'+|'+$/g, '')
    if (!w) continue
    const lower = w.toLocaleLowerCase()
    if (STOP.has(lower)) continue
    if (/^\p{Lu}/u.test(w) && w.length >= 3) out.add(lower)
    else if (w.length >= 5) out.add(lower)
    else if (/\d/.test(w)) out.add(lower)
  }
  return out
}

/**
 * Which public profile details a line actually quotes, worked out from its text.
 * Model-written lines can use details the script didn't plan for (a pet's name, a coffee order),
 * so the wall and the report attribute from what was said, not what was intended.
 */
export function inferUses(text: string, p: Profile): Source[] {
  const t = text.toLocaleLowerCase()
  const words = keywords(text)
  const out = new Set<Source>()
  const first = p.name.trim().split(/\s+/)[0]?.toLocaleLowerCase()
  if (first && first.length >= 2 && new RegExp(`\\b${first.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'u').test(t)) out.add('name')
  const town = p.town.split(',')[0].trim().toLocaleLowerCase()
  if (town.length >= 3 && t.includes(town)) out.add('town')
  const job = p.job.trim().toLocaleLowerCase()
  if (job.length >= 3 && t.includes(job.replace(/s$/, ''))) out.add('job')
  if (p.interests.some((i) => i.length >= 3 && t.includes(i.toLocaleLowerCase()))) out.add('interests')
  p.prompts.forEach((pr, i) => {
    const k = keywords(pr.a)
    let hits = 0
    k.forEach((w) => words.has(w) && hits++)
    // one proper noun (Biscuit, Veracruz) or two distinctive words is enough
    const proper = [...k].some((w) => words.has(w) && /^\p{Lu}/u.test(pr.a.split(/\s+/).find((x) => x.toLocaleLowerCase().startsWith(w)) ?? ''))
    if (proper || hits >= 2) out.add(`prompt${i}` as Source)
  })
  return [...out]
}

export function mergeUses(a: Source[] | undefined, b: Source[]): Source[] {
  return [...new Set([...(a ?? []), ...b])]
}
