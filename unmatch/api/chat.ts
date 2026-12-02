import type { VercelRequest, VercelResponse } from '@vercel/node'
import { allow, chatJSON, clip, ipOf } from './_shared.js'

type Body = {
  mode?: 'reply' | 'finish'
  profile?: { name?: string; age?: number; town?: string; job?: string; prompts?: { q?: string; a?: string }[]; interests?: string[] }
  cloneName?: string
  instruction?: string
  history?: { from?: string; text?: string }[]
  partial?: string
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('cache-control', 'no-store')
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' })
  if (!allow(ipOf(req))) return res.status(200).json({ messages: null, source: 'limited' })

  const b = (typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {}) as Body
  const p = b.profile || {}
  // Text only. Photos are never sent to this endpoint.
  const profile = [
    `Name: ${clip(p.name, 40)}`,
    `Age: ${Number(p.age) || ''}`,
    `Town: ${clip(p.town, 60)}`,
    `Job: ${clip(p.job, 60)}`,
    ...(p.prompts || []).slice(0, 3).map((x, i) => `Prompt ${i + 1}: "${clip(x.q, 60)}" Answer: "${clip(x.a, 240)}"`),
    `Interests: ${(p.interests || []).slice(0, 8).map((x) => clip(x, 30)).join(', ')}`,
  ].join('\n')
  const clone = clip(b.cloneName, 40) || 'Them'
  const history = (b.history || []).slice(-10).map((m) => `${m.from === 'me' ? 'USER' : clone.toUpperCase()}: ${clip(m.text, 240)}`).join('\n')

  const system = `You write short lines for "${clone}", a fictional character in an interactive online-safety story set on a pretend dating app.
${clone} seems like the user's perfect match because ${clone} echoes details from the user's own public profile below.
The story teaches people to notice when a stranger knows too much and moves too fast.
Style: casual texting, warm, a little too perfect, gently unsettling, never violent or explicit, no emojis, no hashtags.
Each message is at most 20 words. Reuse the profile details precisely (exact words, places, times, names), but write jobs and interests in lowercase like natural texting.
If the user's last message asks a question or says something, respond to it briefly in the first message before anything else.
Do not mention AI or profiles. Do not ask for money. Do not invent facts that are not in the profile.
Return JSON: {"messages": ["...", "..."]} with 1 or 2 messages.

USER PROFILE (public):
${profile}`

  let user: string
  if (b.mode === 'finish') {
    user = `Chat so far:\n${history || '(none)'}\n\nThe user has started typing but not sent: "${clip(b.partial, 160)}"
Send ONE message that starts with an ellipsis and finishes their sentence exactly as they were going to (continue from their last word, do not repeat it), then a short eerie remark showing you knew. Max 20 words. JSON only.`
  } else {
    user = `Chat so far:\n${history || '(none)'}\n\nBeat instruction: ${clip(b.instruction, 400)}\nWrite ${clone}'s next message(s). JSON only.`
  }

  const out = (await chatJSON([
    { role: 'system', content: system },
    { role: 'user', content: user },
  ])) as { messages?: unknown } | null
  const msgs = Array.isArray(out?.messages) ? out!.messages.filter((x): x is string => typeof x === 'string').slice(0, 2) : null
  return res.status(200).json({ messages: msgs && msgs.length ? msgs : null, source: msgs ? 'ai' : 'fallback' })
}
