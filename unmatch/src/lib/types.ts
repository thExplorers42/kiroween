export type Prompt = { q: string; a: string }

/** Eye centres in normalised image coordinates (0..1, origin top-left). */
export type Eyes = { l: [number, number]; r: [number, number] }

export type Profile = {
  name: string
  age: number
  town: string
  job: string
  /** Object URL or same-origin path. Never uploaded. */
  photo: string
  eyes: Eyes
  prompts: Prompt[]
  interests: string[]
  isSample: boolean
}

export type Persona = {
  id: string
  name: string
  age: number
  job: string
  photo: string
  km: number
  prompts: Prompt[]
  interests: string[]
}

export type ChatMsg = {
  id: string
  from: 'me' | 'them'
  text: string
  ts: number
  kind?: 'text' | 'photo' | 'finish'
}

// ---- Multi-match chat ----

export type PersonaId = 'sam' | 'lena' | 'arjun' | 'maya' | 'theo' | 'rosa'
export type MatchId = PersonaId | 'clone'

export type Intent =
  | 'greeting' | 'how_are_you' | 'what_do_you_do' | 'where_are_you' | 'age'
  | 'interests' | 'weekend' | 'food_drink' | 'about_prompt' | 'date_suggestion'
  | 'compliment' | 'is_real' | 'rude' | 'question' | 'statement'

export const INTENTS: readonly Intent[] = [
  'greeting', 'how_are_you', 'what_do_you_do', 'where_are_you', 'age', 'interests', 'weekend',
  'food_drink', 'about_prompt', 'date_suggestion', 'compliment', 'is_real', 'rude', 'question', 'statement',
] as const

/** Banks keyed by Intent. Every bank has at least 4 variants. Tokens: {user} {town} {interest} {job} {prompt}. */
export type PhraseBank = Record<Intent, readonly string[]>

export type PersonaVoice = {
  id: PersonaId | 'clone'
  /** Sent to the model. At most 300 characters. */
  description: string
  opensChat: boolean
  /** Lower-case words that make a question count as about_prompt. */
  promptKeywords: readonly string[]
  /** Date ideas, all public places before 6 pm. */
  dateIdeas: readonly string[]
  bank: PhraseBank
  /** Asked after a statement, and as the second line of a two-line reply. */
  questionBack: readonly string[]
}

export type ThreadMsg = {
  id: string
  from: 'me' | 'them'
  text: string
  /** Real Date.now(). Persona threads never skew time. */
  ts: number
  /** sent by the uncanny match in the user's name */
  ghost?: boolean
}

/** How an ordinary conversation stops. A meet puts their card back on the deck. */
export type Ending = 'busy' | 'asleep' | 'meet'

export type Thread = {
  matchId: PersonaId
  matchedAt: number
  messages: ThreadMsg[]
  /** Time the user last opened the thread. 0 = never. */
  readAt: number
  /** Set once they have said goodbye. The composer closes with it. */
  closed?: Ending
  /** The goodbye already returned the user to the deck, so opening the thread later does not redirect again. */
  left?: boolean
}

export type MatchState = {
  /** Personas the user liked and who matched. Insertion order is match order. */
  matched: PersonaId[]
  threads: Partial<Record<PersonaId, Thread>>
  /** Personas swiped left and not yet shown again. Deck order, no duplicates. */
  passed: PersonaId[]
}

export type ReplyInput = {
  voice: PersonaVoice
  persona: Persona
  user: Profile
  message: string
  /** The Persona's most recent lines, newest last. Excluded from the result. */
  previous?: readonly string[]
}

export type PersonaChatRequest = {
  mode: 'persona'
  persona: { id: string; name: string; age: number; job: string; voice: string; prompts: Prompt[]; interests: string[] }
  profile: { name: string; age: number; town: string; job: string; prompts: Prompt[]; interests: string[] }
  history: { from: 'me' | 'them'; text: string }[]
  message: string
}

export type PersonaChatResponse = { messages: string[] | null; source: 'ai' | 'fallback' | 'limited' }
