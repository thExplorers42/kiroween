import type { Profile } from './types'
import { firstName, fragment, townShort } from './clone'

/** The romance-scam playbook the match follows. Order matters: it is the order a real con runs in. */
export type StageId = 'mirroring' | 'love_bombing' | 'isolation' | 'emergency' | 'money'

export const STAGES: { id: StageId; name: string; what: string }[] = [
  { id: 'mirroring', name: 'Mirroring', what: 'Copy your answers back so it feels like instant chemistry.' },
  { id: 'love_bombing', name: 'Love-bombing', what: 'Rush the intimacy before you have checked anything.' },
  { id: 'isolation', name: 'Isolation', what: 'Move you off the app and away from friends who would spot it.' },
  { id: 'emergency', name: 'The emergency', what: 'A sudden crisis, so you act before you think.' },
  { id: 'money', name: 'The ask', what: 'Money, gift cards or crypto, with a promise to pay it back.' },
]

/** Which public detail a line was built from. Resolved to a label by `sourceLabel`. */
export type Source = 'name' | 'prompt0' | 'prompt1' | 'prompt2' | 'interests' | 'town' | 'job' | 'age'

export type BeatLine = { text: string; stage: StageId; uses?: Source[]; mirrored?: boolean }

export type Beat = {
  id: number
  /** 0..5, drives the palette and glitches */
  wrong: number
  /** What the model should do on this beat. null = scripted only. */
  instruction: string | null
  lines: (p: Profile) => BeatLine[]
  chips: (p: Profile, clone: string) => string[]
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const lc = (s: string) => s.charAt(0).toLowerCase() + s.slice(1)

export function sourceLabel(s: Source, p: Profile) {
  switch (s) {
    case 'name': return 'Your name'
    case 'age': return 'Your age'
    case 'town': return `Town: ${p.town}`
    case 'job': return `Job: ${p.job}`
    case 'interests': return 'Your interests'
    default: {
      const i = Number(s.slice(-1))
      return p.prompts[i] ? `Prompt: ${p.prompts[i].q}` : 'A prompt'
    }
  }
}

export const BEATS: Beat[] = [
  {
    id: 0,
    wrong: 2,
    instruction: null,
    lines: (p) => [
      { text: `Hi ${firstName(p.name)}.`, stage: 'mirroring', uses: ['name'] },
      { text: `"${fragment(p.prompts[0]?.a ?? 'I like long walks')}." I'd have written that word for word.`, stage: 'mirroring', uses: ['prompt0'] },
    ],
    chips: (_p, c) => ['Ha, great minds', 'Word for word?', `Hi ${c}!`],
  },
  {
    id: 1,
    wrong: 2,
    instruction:
      'Reply warmly. Guess their answer to their second prompt, using almost the exact words they wrote. Then say two of their interests are yours too.',
    lines: (p) => {
      const out: BeatLine[] = []
      if (p.prompts[1]) out.push({ text: `${p.prompts[1].q}? Easy. ${p.prompts[1].a.length <= 90 ? p.prompts[1].a.replace(/[.!?]?$/, '.') : fragment(p.prompts[1].a, 70) + '.'} See, I listen.`, stage: 'mirroring', uses: ['prompt1'] })
      if (p.interests.length >= 2) out.push({ text: `And ${lc(p.interests[0])} and ${lc(p.interests[1])}? Same. Exactly the same.`, stage: 'mirroring', uses: ['interests'] })
      return out
    },
    chips: () => ['How did you know that?', 'Lucky guess', 'Have we met?'],
  },
  {
    id: 2,
    wrong: 3,
    instruction:
      'Say you have never felt this understood by anyone. Then say you live in their town and do their job too, so it feels like fate. Tender and a bit too fast.',
    lines: (p) => [
      { text: "I've never felt this understood by anyone. Ever.", stage: 'love_bombing' },
      p.town || p.job
        ? {
            text: `${[p.town && `Both in ${townShort(p.town)}.`, p.job && `Both ${lc(p.job)}s.`].filter(Boolean).join(' ')} It's like I've known you my whole life.`,
            stage: 'love_bombing',
            uses: [p.town && 'town', p.job && 'job'].filter(Boolean) as Source[],
          }
        : {
            text: `${cap(p.interests.slice(0, 3).map(lc).join(', ')) || 'Everything you like'}. I'd have picked every one. It's like I've known you my whole life.`,
            stage: 'love_bombing',
            uses: ['interests'],
          },
    ],
    chips: () => ["That's a lot, fast", 'Same, honestly', 'Are you following me?'],
  },
  {
    id: 3,
    wrong: 4,
    instruction:
      'Say this app keeps glitching and suggest chatting on WhatsApp instead. Then ask them to keep you to themselves for now, because friends might not get it. Calm, sweet, short.',
    lines: () => [
      { text: "This app keeps glitching. Let's move to WhatsApp?", stage: 'isolation', mirrored: true },
      { text: "And don't tell your friends about us yet. They wouldn't understand.", stage: 'isolation', mirrored: true },
    ],
    chips: () => ["What's your number?", "I'd rather stay here", 'Why keep it secret?'],
  },
  {
    id: 4,
    wrong: 5,
    instruction: null,
    lines: (p) => [
      { text: "Something awful happened. My card's been frozen and I'm stuck at the airport.", stage: 'emergency' },
      {
        text: `Could you send $400 in gift cards? I'll pay you back. ${routineHook(p)}`,
        stage: 'money',
        uses: ['prompt0'],
      },
    ],
    chips: () => [],
  },
]

function routineHook(p: Profile) {
  return p.prompts[0]?.a ? "In person, promise. I know where you'll be." : 'Promise.'
}

/** Fallback sentence-finisher used when the model is unavailable. */
export function finishFallback(partial: string, p: Profile): string {
  const t = partial.trim().toLowerCase()
  const first = firstName(p.name)
  if (/^who\b|who are/.test(t)) return `…who I am? Someone who read every word you posted, ${first}.`
  if (/^how\b|how do|how did/.test(t)) return '…how I know? You told everyone. I just read it first.'
  if (/^where\b|where do|where are/.test(t)) return `…where I am? ${p.town ? townShort(p.town) : 'Close'}. Same as you.`
  if (/^why\b/.test(t)) return '…why? Because you are exactly my type. I made sure of it.'
  if (/^are you\b/.test(t)) return '…are you real? Real enough.'
  if (/^(what|whats|what's)\b/.test(t)) return '…what I want? Just your trust. For now.'
  if (/^(stop|leave|go away|block)/.test(t)) return '…stop? You were enjoying this a minute ago.'
  if (/^(hi|hey|hello)/.test(t)) return `…hi ${first}. I knew you'd say that.`
  return "…you don't have to finish. I already know how it ends."
}
