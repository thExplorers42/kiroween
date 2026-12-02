import type { VercelRequest, VercelResponse } from '@vercel/node'
import { allow, chatJSON, clip, ipOf } from './_shared.js'

const IDS = ['money_request', 'gift_cards', 'crypto_investment', 'off_platform', 'love_bombing', 'emergency', 'overseas_story', 'no_video', 'secrecy', 'mirroring']

/** Opt-in AI second opinion for Check a match. The on-device rule engine is always the baseline. */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('cache-control', 'no-store')
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' })
  if (!allow(ipOf(req))) return res.status(200).json({ result: null, source: 'limited' })
  const b = (typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {}) as { text?: string }
  const text = clip(b.text, 4000)
  if (text.length < 10) return res.status(400).json({ error: 'Paste a few messages first.' })

  const out = (await chatJSON([
    {
      role: 'system',
      content: `You review messages a person received from someone they met on a dating app and look for signs of a romance scam.
Categories (use these ids only): ${IDS.join(', ')}.
Be calm and specific. Do not accuse; describe what you see. If nothing looks wrong, say so.
Return JSON: {"level":"low"|"elevated"|"high","summary":"one or two plain sentences","flags":[{"id":"<category id>","quote":"exact short quote from the text","note":"why it matters, max 20 words"}]}`,
    },
    { role: 'user', content: `Messages:\n"""${text}"""` },
  ], 1200)) as { level?: string; summary?: string; flags?: { id?: string; quote?: string; note?: string }[] } | null

  if (!out) return res.status(200).json({ result: null, source: 'fallback' })
  const level = ['low', 'elevated', 'high'].includes(String(out.level)) ? out.level : 'elevated'
  const flags = (out.flags || [])
    .filter((f) => IDS.includes(String(f.id)))
    .slice(0, 10)
    .map((f) => ({ id: f.id, quote: clip(f.quote, 160), note: clip(f.note, 160) }))
  return res.status(200).json({ result: { level, summary: clip(out.summary, 400), flags }, source: 'ai' })
}
