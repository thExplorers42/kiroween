import type { Profile } from './types'
import { fragment, townShort } from './clone'

export type DetailKind =
  | 'photo_background'
  | 'photo_reuse'
  | 'name_age'
  | 'job'
  | 'town'
  | 'routine'
  | 'pet_name'
  | 'family'
  | 'preference'
  | 'interests'

export type Detail = {
  kind: DetailKind
  label: string
  value: string
  source: string
  weight: number
  why: string
  /** null = nothing to fix, just know it */
  fix: null | { label: string; done: string; kind: 'edit' | 'tip' }
}

const TIME = /\b(at\s+)?\d{1,2}(:\d{2})?\s*(am|pm|a\.m\.|p\.m\.)|\bat\s+\d{1,2}\b|\b(until|till|by|before|after)\s+(noon|midnight|\d{1,2}(:\d{2})?)\b/gi
const DAYS = /\b(every\s+)?(mondays?|tuesdays?|wednesdays?|thursdays?|fridays?|saturdays?|sundays?|weekday mornings?|weekends?)\b/gi
const ROUTINE_HINT = /\b(every|always|usually|ritual|routine|morning|mornings|evening|weeknight|commute|gym|run|class)\b/i
const PET = /\bmy (dog|cat|puppy|pup|kitten|rabbit|bunny|parrot|horse|hamster)\s+([A-Z][a-z]+)/
const FAMILY = /\b(grandmother|grandma|grandfather|grandpa|nan|nana|mother|mom|mum|father|dad|maiden|hometown|grew up in|born in|high school|first car)\b/i
const PREFERENCE = /\b(coffee|flat white|latte|tea|order|drink|how i take|favou?rite (food|drink|meal))\b/i

/** Test a global regex without its lastIndex state leaking between calls. */
const hit = (re: RegExp, s: string) => new RegExp(re.source, re.flags.replace('g', '')).test(s)
const routineIdx = (p: Profile) =>
  p.prompts.findIndex((x) => (hit(TIME, x.a) || hit(DAYS, x.a) || /\b(ritual|routine)\b/i.test(x.q)) && ROUTINE_HINT.test(x.q + ' ' + x.a))

export function detectDetails(p: Profile): Detail[] {
  const out: Detail[] = []
  out.push({
    kind: 'photo_background', label: 'Where your photo was taken', value: 'Background visible in your main photo',
    source: 'Photo 1', weight: 14,
    why: 'Shop signs, landmarks and markets in the background narrow down where you live and spend time.',
    fix: { label: 'Crop to your face', done: 'Background cropped out', kind: 'edit' },
  })
  out.push({
    kind: 'photo_reuse', label: 'Your face', value: 'Your photo can be copied in one tap',
    source: 'Photo 1', weight: 10,
    why: 'Stolen photos are the base of most fake profiles. Using photos that also sit on Instagram or LinkedIn makes them easy to find and reuse.',
    fix: { label: 'Show me how to check', done: 'You know how to run a reverse image search', kind: 'tip' },
  })
  out.push({
    kind: 'name_age', label: 'Name and age', value: `${p.name}, ${p.age}`,
    source: 'Profile basics', weight: 6,
    why: 'Needed for dating, and fine to share. Together with a job and town it is enough to find most people online.',
    fix: null,
  })
  if (p.job.trim()) out.push({
    kind: 'job', label: 'Job', value: p.job,
    source: 'Profile basics', weight: 12,
    why: 'A precise job title hints at income and gives a scammer a ready-made "small world" story. It also leads straight to a LinkedIn page.',
    fix: { label: 'Make it general', done: `Now shows "${generalJob(p.job)}"`, kind: 'edit' },
  })
  if (p.town.trim()) out.push({
    kind: 'town', label: 'Town', value: p.town,
    source: 'Profile basics', weight: 12,
    why: 'Lets a scammer claim to live nearby, and narrows down where to find you in person.',
    fix: { label: 'Hide exact town', done: 'Now shows "Nearby"', kind: 'edit' },
  })
  const ri = routineIdx(p)
  if (ri >= 0) out.push({
    kind: 'routine', label: 'Your routine', value: `"${fragment(p.prompts[ri].a, 70)}"`,
    source: `Prompt: ${p.prompts[ri].q}`, weight: 18,
    why: 'Times and places tell a stranger where you will be and when. A scammer also uses them to sound like they already know you.',
    fix: { label: 'Remove times and places', done: 'Times and places removed', kind: 'edit' },
  })
  const pi = p.prompts.findIndex((x) => PET.test(x.a))
  if (pi >= 0) {
    const m = p.prompts[pi].a.match(PET)!
    out.push({
      kind: 'pet_name', label: "Your pet's name", value: m[2],
      source: `Prompt: ${p.prompts[pi].q}`, weight: 12,
      why: '"First pet\'s name" is still a common security question for banks and email accounts.',
      fix: { label: 'Drop the name', done: `"${m[2]}" removed`, kind: 'edit' },
    })
  }
  const fi = p.prompts.findIndex((x) => FAMILY.test(x.a))
  if (fi >= 0) {
    const m = p.prompts[fi].a.match(FAMILY)!
    out.push({
      kind: 'family', label: 'Family detail', value: m[0],
      source: `Prompt: ${p.prompts[fi].q}`, weight: 6,
      why: 'Family names and places answer security questions and make a fake "we have so much in common" story easy.',
      fix: { label: 'Keep it vague', done: 'Family detail softened', kind: 'edit' },
    })
  }
  const pri = p.prompts.findIndex((x, i) => i !== ri && PREFERENCE.test(x.a))
  if (pri >= 0) out.push({
    kind: 'preference', label: 'A personal detail to quote back', value: `"${p.prompts[pri].a.length <= 80 ? p.prompts[pri].a.replace(/[.!?]$/, '') : fragment(p.prompts[pri].a, 60)}"`,
    source: `Prompt: ${p.prompts[pri].q}`, weight: 6,
    why: 'Small specifics like a coffee order are what a scammer quotes back to feel like the one who really listens.',
    fix: { label: 'Keep it vague', done: 'Detail softened', kind: 'edit' },
  })
  if (p.interests.length) out.push({
    kind: 'interests', label: 'Interests', value: p.interests.slice(0, 4).join(', '),
    source: 'Interests', weight: 4,
    why: 'Fine to share. Scammers copy all of them to fake chemistry, so be wary of anyone who matches every single one.',
    fix: null,
  })
  return out
}

export function exposureScore(details: Detail[], fixed: Set<DetailKind>) {
  return details.reduce((s, d) => s + (fixed.has(d.kind) ? 0 : d.weight), 0)
}

export function scoreLabel(score: number) {
  if (score >= 60) return { label: 'High exposure', tone: 'high' as const }
  if (score >= 30) return { label: 'Some exposure', tone: 'mid' as const }
  return { label: 'Low exposure', tone: 'low' as const }
}

export function generalJob(job: string) {
  const j = job.toLowerCase()
  if (/physio|therap|nurse|doctor|medic|dentist|pharm|health|surgeon|paramedic|care/.test(j)) return 'Healthcare'
  if (/engineer|developer|software|data|it |tech|designer|product/.test(j)) return 'Tech'
  if (/teach|lecturer|professor|tutor|school/.test(j)) return 'Education'
  if (/lawyer|solicitor|attorney|legal/.test(j)) return 'Law'
  if (/bank|finance|account|analyst|trader/.test(j)) return 'Finance'
  if (/chef|cook|bar|restaurant|hospitality/.test(j)) return 'Hospitality'
  if (/artist|writer|music|photo|film/.test(j)) return 'Creative work'
  return 'Ask me'
}

const CURATED: Record<string, string> = {
  'Farmers market at 9, then the long run along the river. Phone off until noon.': 'Slow mornings, a long run, and my phone switched off for a while.',
  "My grandmother's cast-iron pan, and my dog Biscuit.": 'An old cast-iron pan, and my dog.',
  'Remember how I take my coffee. Oat flat white, extra hot.': 'Remember the small things. Coffee is a good place to start.',
}

function scrub(text: string, kinds: Set<DetailKind>) {
  let t = text
  if (kinds.has('routine')) t = t.replace(TIME, '').replace(DAYS, '')
  if (kinds.has('pet_name')) t = t.replace(PET, 'my $1')
  if (kinds.has('family')) t = t.replace(/\bmy (grandmother|grandma|grandfather|grandpa|nan|nana|mother|mom|mum|father|dad)'?s?\b/gi, 'an old family')
  return t.replace(/\s+([,.!?])/g, '$1').replace(/,\s*,/g, ',').replace(/\s{2,}/g, ' ').replace(/^[,\s]+/, '').trim()
}

/** Apply the chosen fixes to a copy of the profile. */
export function harden(p: Profile, fixed: Set<DetailKind>): Profile {
  const details = detectDetails(p)
  const ri = details.find((d) => d.kind === 'routine')
  return {
    ...p,
    job: fixed.has('job') ? generalJob(p.job) : p.job,
    town: fixed.has('town') ? 'Nearby' : p.town,
    prompts: p.prompts.map((x) => {
      const touches =
        (fixed.has('routine') && ri && ri.source.endsWith(x.q)) ||
        (fixed.has('pet_name') && PET.test(x.a)) ||
        (fixed.has('family') && FAMILY.test(x.a)) ||
        (fixed.has('preference') && PREFERENCE.test(x.a))
      if (!touches) return x
      if (CURATED[x.a]) {
        // only use the curated rewrite when every detail it removes is fixed
        const needs: DetailKind[] = []
        if (PET.test(x.a)) needs.push('pet_name')
        if (FAMILY.test(x.a)) needs.push('family')
        if (hit(TIME, x.a)) needs.push('routine')
        if (PREFERENCE.test(x.a) && !needs.length) needs.push('preference')
        if (needs.every((k) => fixed.has(k))) return { ...x, a: CURATED[x.a] }
      }
      return { ...x, a: scrub(x.a, fixed) || 'Ask me in person.' }
    }),
  }
}

/** What a clone built from this profile could still open with. */
export function cloneLines(p: Profile, fixed: Set<DetailKind>): string[] {
  const h = harden(p, fixed)
  const lines: string[] = []
  const d = detectDetails(p)
  const has = (k: DetailKind) => d.some((x) => x.kind === k) && !fixed.has(k)
  if (has('town')) lines.push(`I'm in ${townShort(h.town)} too. Small world.`)
  if (has('job')) lines.push(`Another ${h.job.toLowerCase()}? We'd have so much to talk about.`)
  if (has('routine')) {
    const r = d.find((x) => x.kind === 'routine')!
    lines.push(`I'll find you there: ${r.value.replace(/^"|"$/g, '').toLowerCase()}.`)
  }
  if (has('pet_name')) lines.push(`Give ${d.find((x) => x.kind === 'pet_name')!.value} a scratch from me.`)
  if (has('preference')) {
    const v = d.find((x) => x.kind === 'preference')!.value.replace(/^"|"$/g, '')
    const last = v.split(/(?<=[.!?])\s+/).pop()!.replace(/[.!?]$/, '')
    lines.push(`${last}, right? See, I remembered.`)
  }
  if (has('photo_background')) lines.push('I know that spot in your photo. I go there too.')
  if (!lines.length && p.interests[0]) lines.push(`You like ${p.interests[0].toLowerCase()}? Me too.`)
  if (!lines.length) lines.push('Hi.')
  return lines
}
