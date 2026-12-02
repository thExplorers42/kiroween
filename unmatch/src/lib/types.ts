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
  mirrored?: boolean
  /** Which public profile details this line was built from (for the backstage view). */
  uses?: import('./beats').Source[]
  /** Which scam playbook stage this line belongs to. */
  stage?: import('./beats').StageId
}
