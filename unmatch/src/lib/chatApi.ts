import type { ChatMsg, Persona, Profile } from './types'

/** Only text leaves the device. The photo field is never sent: every field is picked by name. */
function publicProfile(p: Profile) {
  return { name: p.name, age: p.age, town: p.town, job: p.job, prompts: p.prompts.map((x) => ({ q: x.q, a: x.a })), interests: [...p.interests] }
}

const offline = () => typeof location !== 'undefined' && new URLSearchParams(location.search).get('offline') === '1'

async function post(body: unknown, timeoutMs: number): Promise<string[] | null> {
  if (offline()) return null
  const ctl = new AbortController()
  const timer = setTimeout(() => ctl.abort(), timeoutMs)
  try {
    const r = await fetch('/api/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, signal: ctl.signal, body: JSON.stringify(body) })
    if (!r.ok) return null
    const j = (await r.json()) as { messages?: unknown }
    if (!Array.isArray(j.messages)) return null
    const msgs = j.messages.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).slice(0, 2)
    return msgs.length ? msgs.map((x) => x.trim().slice(0, 220)) : null
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

const turns = (h: { from: string; text: string }[]) => h.slice(-10).map((m) => ({ from: m.from === 'me' ? 'me' : 'them', text: m.text.slice(0, 240) }))

type CloneReq = {
  mode: 'reply' | 'finish'
  profile: Profile
  cloneName: string
  instruction: string
  history: ChatMsg[]
  partial?: string
}

export function askClone(req: CloneReq, timeoutMs = 6500): Promise<string[] | null> {
  return post({ mode: req.mode, profile: publicProfile(req.profile), cloneName: req.cloneName, instruction: req.instruction, history: turns(req.history), partial: req.partial }, timeoutMs)
}

export function askPersona(req: { persona: Persona; voice: string; profile: Profile; history: { from: string; text: string }[] }, timeoutMs = 6500): Promise<string[] | null> {
  const p = req.persona
  return post(
    {
      mode: 'persona',
      persona: { id: p.id, name: p.name, age: p.age, job: p.job, voice: req.voice.slice(0, 300), prompts: p.prompts.map((x) => ({ q: x.q, a: x.a })), interests: [...p.interests] },
      profile: publicProfile(req.profile),
      history: turns(req.history),
    },
    timeoutMs,
  )
}
