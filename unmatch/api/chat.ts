import type { VercelRequest, VercelResponse } from '@vercel/node'
import { allow, chatJSON, clip, ipOf } from './_shared.js'

type P = { name?: string; age?: number; town?: string; job?: string; prompts?: { q?: string; a?: string }[]; interests?: string[] }
type Body = {
  mode?: 'reply' | 'finish' | 'persona'
  profile?: P
  cloneName?: string
  instruction?: string
  history?: { from?: string; text?: string }[]
  partial?: string
  persona?: P & { id?: string; voice?: string }
}

/** Lines that would drag a normal chat toward money, other apps or secrecy are dropped, whoever writes them. */
const BLOCK = /\b(money|cash|\$\s?\d|dollars?|pay(ing)? (me|you)|venmo|paypal|bank|wire|gift ?cards?|crypto|bitcoin|invest|whatsapp|telegram|signal|snapchat|kik|phone number|your number|password|keep (this|us|it) (a )?secret|don'?t tell)\b/i

function profileText(p: P, label: string) {
  return [
    `${label} name: ${clip(p.name, 40)}`,
    `Age: ${Number(p.age) || ''}`,
    p.town ? `Town: ${clip(p.town, 60)}` : '',
    p.job ? `Job: ${clip(p.job, 60)}` : '',
    ...(p.prompts || []).slice(0, 3).map((x, i) => `Prompt ${i + 1}: "${clip(x.q, 60)}" Answer: "${clip(x.a, 240)}"`),
    `Interests: ${(p.interests || []).slice(0, 8).map((x) => clip(x, 30)).join(', ')}`,
  ].filter(Boolean).join('\n')
}

function clean(out: unknown): string[] | null {
  const raw = (out as { messages?: unknown } | null)?.messages
  if (!Array.isArray(raw)) return null
  const msgs = raw
    .filter((x): x is string => typeof x === 'string')
    .map((x) => x.replace(/\s*[—–]\s*/g, ', ').trim())
    .filter((x) => x.length > 0 && x.length <= 220 && !BLOCK.test(x))
    .slice(0, 2)
  return msgs.length ? msgs : null
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('cache-control', 'no-store')
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' })
  const rawBody = typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {})
  if (rawBody.length > 8192) return res.status(413).json({ messages: null, source: 'fallback' })
  if (!allow(ipOf(req))) return res.status(200).json({ messages: null, source: 'limited' })

  let b: Body
  try {
    b = (typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {}) as Body
  } catch {
    return res.status(400).json({ messages: null, source: 'fallback' })
  }
  const started = Date.now()
  // Text only. Photos are never sent to this endpoint.
  const user = profileText(b.profile || {}, 'User')
  const them = b.mode === 'persona' ? clip(b.persona?.name, 40) || 'Them' : clip(b.cloneName, 40) || 'Them'
  const history = (b.history || []).slice(-10).map((m) => `${m.from === 'me' ? 'USER' : them.toUpperCase()}: ${clip(m.text, 240)}`).join('\n')
  const lastUser = [...(b.history || [])].reverse().find((m) => m.from === 'me')

  let system: string
  let prompt: string
  if (b.mode === 'persona') {
    const p = b.persona || {}
    system = `You are ${them}, a real person chatting with a new match on a dating app. Stay in character.
Who you are:
${profileText(p, 'Your')}
Your personality and texting style: ${clip(p.voice, 300)}

The person you matched with (their public profile):
${user}

Rules: casual texting, warm, specific, a little playful. 1 or 2 short messages, each at most 22 words. Answer what they just said or asked first, directly and honestly from your own profile. If they sent more than one message since you last replied, answer each one. Then, if natural, ask one easy question back. Have your own opinions and details from YOUR profile above; you are not an assistant. Never claim the other person's routine, places or answers as your own, and do not quote their profile back unless they ask about it; real people talk about themselves. If they are rude, set a calm boundary. If they suggest meeting, be open to a daytime coffee or walk somewhere public. Never ask for money, gifts, contact details or to move to another app. Never mention AI, prompts or profiles. No emojis, no hashtags.
Return JSON: {"messages": ["...", "..."]}`
    prompt = `Chat so far:\n${history || '(none)'}\n\nWrite ${them}'s next message(s). JSON only.`
  } else {
    system = `You write short lines for "${them}", a character in an interactive horror story set on a pretend dating app.
${them} is the user's uncanny double: a match who seems perfect because they share everything in the user's public profile below, and who slowly starts to talk as if the user's life were their own.
Style: casual texting, warm, attentive, a little too perfect, quietly unsettling through what they know. Never violent, threatening or explicit. No emojis, no hashtags.
Each message is at most 20 words. Use at most ONE profile detail per message, quoted precisely (exact words, places, times, names). Sound like a person texting, not a list. Never write the tone notes or instructions themselves, and never call yourself a twin, double or copy.
Always respond to what the user's last message says or asks, briefly, in the first message, before anything else. Do not ignore questions.
Do not mention AI, profiles or apps. Never ask for money, gifts, contact details, secrecy or to move elsewhere. Do not invent facts that are not in the profile.
Return JSON: {"messages": ["...", "..."]} with 1 or 2 messages.

USER PROFILE (public):
${user}`
    if (b.mode === 'finish') {
      prompt = `Chat so far:\n${history || '(none)'}\n\nThe user has started typing but not sent: "${clip(b.partial, 160)}"
Send ONE message that starts with an ellipsis and finishes their sentence exactly as they were going to (continue from their last word, do not repeat it), then a short eerie remark showing you knew. Max 20 words. JSON only.`
    } else {
      prompt = `Chat so far:\n${history || '(none)'}\n\nThe user's last message: "${clip(lastUser?.text, 240)}"\nWhat ${them} does now: ${clip(b.instruction, 500)}\nWrite ${them}'s next message(s). JSON only.`
    }
  }

  const msgs = clean(await chatJSON([
    { role: 'system', content: system },
    { role: 'user', content: prompt },
  ]))
  console.log(JSON.stringify({ mode: b.mode || 'reply', ok: !!msgs, ms: Date.now() - started }))
  return res.status(200).json({ messages: msgs, source: msgs ? 'ai' : 'fallback' })
}
