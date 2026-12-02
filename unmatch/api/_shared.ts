import type { VercelRequest } from '@vercel/node'

/**
 * Best-effort limits. Per-IP sliding window plus a per-instance hourly cap.
 * Serverless instances are short-lived, so this is a cost brake, not a guarantee;
 * the client always has an offline fallback.
 */
const hits = new Map<string, number[]>()
let hourStart = Date.now()
let hourCount = 0

export const LIMITS = { perIp: 40, windowMs: 10 * 60_000, perHour: 600 }

export function ipOf(req: VercelRequest) {
  const fwd = String(req.headers['x-forwarded-for'] || '')
  return fwd.split(',')[0].trim() || String(req.headers['x-real-ip'] || 'unknown')
}

export function allow(ip: string): boolean {
  const now = Date.now()
  if (now - hourStart > 3_600_000) {
    hourStart = now
    hourCount = 0
  }
  if (hourCount >= LIMITS.perHour) return false
  const list = (hits.get(ip) || []).filter((t) => now - t < LIMITS.windowMs)
  if (list.length >= LIMITS.perIp) {
    hits.set(ip, list)
    return false
  }
  list.push(now)
  hits.set(ip, list)
  hourCount++
  if (hits.size > 5000) hits.clear()
  return true
}

export function clip(v: unknown, n: number): string {
  return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : ''
}

export async function chatJSON(messages: { role: 'system' | 'user' | 'assistant'; content: string }[], maxTokens = 900): Promise<unknown | null> {
  const base = process.env.AZURE_FOUNDRY_OPENAI_V1
  const key = process.env.AZURE_FOUNDRY_KEY
  if (!base || !key) return null
  const deadline = Date.now() + 8000
  // Primary model, then a second deployment when the first is out of capacity or erroring.
  for (const model of [process.env.CHAT_MODEL || 'gpt-5-mini', 'gpt-5.4-mini']) {
    const left = deadline - Date.now()
    if (left < 1500) break
    const ctl = new AbortController()
    const timer = setTimeout(() => ctl.abort(), left)
    try {
      const r = await fetch(`${base.replace(/\/?$/, '/')}chat/completions`, {
        method: 'POST',
        signal: ctl.signal,
        headers: { 'api-key': key, 'content-type': 'application/json' },
        body: JSON.stringify({
          model,
          messages,
          reasoning_effort: 'minimal',
          max_completion_tokens: maxTokens,
          response_format: { type: 'json_object' },
        }),
      })
      if (r.status === 429 || r.status >= 500) continue
      if (!r.ok) {
        // e.g. a content filter: log the category only, never the text
        console.warn('model refused', r.status)
        return null
      }
      const j = (await r.json()) as { choices?: { message?: { content?: string } }[] }
      const content = j.choices?.[0]?.message?.content
      if (!content) return null
      return JSON.parse(content)
    } catch {
      continue
    } finally {
      clearTimeout(timer)
    }
  }
  return null
}
