import type { ChatMsg, Profile } from './types'

/** Only text leaves the device. The photo field is never sent. */
function publicProfile(p: Profile) {
  return { name: p.name, age: p.age, town: p.town, job: p.job, prompts: p.prompts, interests: p.interests }
}

type Req = {
  mode: 'reply' | 'finish'
  profile: Profile
  cloneName: string
  instruction: string
  history: ChatMsg[]
  partial?: string
}

export async function askClone(req: Req, timeoutMs = 4500): Promise<string[] | null> {
  const ctl = new AbortController()
  const timer = setTimeout(() => ctl.abort(), timeoutMs)
  try {
    const r = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      signal: ctl.signal,
      body: JSON.stringify({
        mode: req.mode,
        profile: publicProfile(req.profile),
        cloneName: req.cloneName,
        instruction: req.instruction,
        history: req.history.slice(-10).map((m) => ({ from: m.from, text: m.text })),
        partial: req.partial,
      }),
    })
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
