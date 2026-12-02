import type { VercelRequest, VercelResponse } from '@vercel/node'

/**
 * POST /api/analyze  { image: "data:image/jpeg;base64,..." }
 * Sends one downscaled meal photo to a vision model and returns editable food items.
 * The photo is not stored anywhere. Falls back to an editable placeholder when the model
 * is unavailable, rate-limited, or the daily cap is hit.
 */

const MODEL = process.env.FEED_IT_MODEL || 'gpt-5-mini'
const PER_MINUTE = 8
const PER_IP_DAY = 60
const INSTANCE_DAY_CAP = Number(process.env.FEED_IT_DAILY_CAP || 400)
const MAX_IMAGE_CHARS = 2_000_000 // ~1.5 MB of JPEG; the app sends ~100 KB
const MODEL_TIMEOUT_MS = 25_000
const IMAGE_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/

const GROUPS = ['veg', 'fruit', 'protein', 'grain', 'dairy', 'treat', 'drink', 'fat', 'other']
const hits = new Map<string, number[]>()
const dayCount = { day: '', n: 0 }

const PROMPT = `You are the food-recognition step of a calorie tracker. Look at the meal photo and list each distinct food or drink item you can see.
Return JSON only, shaped exactly:
{"items":[{"name":string,"portion":string,"grams":number,"kcal":number,"protein":number,"carbs":number,"fat":number,"fibre":number,"group":string,"confidence":number,"bbox":[x,y,w,h]}],"note":string}
Rules:
- name: short everyday name ("Spaghetti bolognese", "Red wine").
- portion: a household estimate ("1 plate, ~350 g", "1 glass, 150 ml").
- grams: estimated edible weight (or ml for drinks).
- kcal and macros/fibre (grams) are your best realistic estimate for the visible portion. Do not lowball; include oils, dressings and sauces.
- group: one of veg, fruit, protein, grain, dairy, treat, drink, fat, other (the item's main food group).
- confidence: 0-1, how sure you are of the identity AND portion (hidden oil, unclear size, ambiguous drink = lower).
- bbox: the item's location as fractions of the image width/height (0-1), top-left origin. Tight around the item.
- Max 8 items. Ignore cutlery, napkins, tables.
- If there is no food, return {"items":[],"note":"no food found"}.
- note: one short plain sentence about anything uncertain (or "").`

function clientIp(req: VercelRequest): string {
  const f = req.headers['x-forwarded-for']
  return (Array.isArray(f) ? f[0] : f)?.split(',')[0].trim() || 'unknown'
}

function limited(ip: string): string | null {
  const now = Date.now()
  const today = new Date().toISOString().slice(0, 10)
  if (dayCount.day !== today) {
    dayCount.day = today
    dayCount.n = 0
    hits.clear()
  }
  if (dayCount.n >= INSTANCE_DAY_CAP) return 'daily-cap'
  const list = (hits.get(ip) ?? []).filter((t) => now - t < 86_400_000)
  if (list.length >= PER_IP_DAY) return 'ip-day'
  if (list.filter((t) => now - t < 60_000).length >= PER_MINUTE) return 'ip-minute'
  list.push(now)
  hits.set(ip, list)
  dayCount.n++
  return null
}

function num(v: unknown, max: number): number {
  const n = typeof v === 'number' ? v : parseFloat(String(v))
  return Number.isFinite(n) ? Math.max(0, Math.min(max, Math.round(n))) : 0
}

function clampBox(b: unknown): [number, number, number, number] | null {
  if (!Array.isArray(b) || b.length !== 4) return null
  let [x, y, w, h] = b.map((v) => (typeof v === 'number' ? v : parseFloat(String(v))))
  if (![x, y, w, h].every(Number.isFinite)) return null
  // tolerate 0-100 or 0-1000 scales
  const scale = Math.max(x + w, y + h) > 100 ? 1000 : Math.max(x + w, y + h) > 1.5 ? 100 : 1
  ;[x, y, w, h] = [x, y, w, h].map((v) => v / scale)
  x = Math.max(0, Math.min(1, x))
  y = Math.max(0, Math.min(1, y))
  w = Math.max(0.04, Math.min(1 - x, w))
  h = Math.max(0.04, Math.min(1 - y, h))
  return [x, y, w, h].map((v) => Math.round(v * 1000) / 1000) as [number, number, number, number]
}

export function normalize(raw: unknown) {
  const r = (raw ?? {}) as { items?: unknown[]; note?: unknown }
  const items = (Array.isArray(r.items) ? r.items : []).slice(0, 8).map((it, i) => {
    const o = (it ?? {}) as Record<string, unknown>
    return {
      id: `m${i}`,
      name: String(o.name ?? 'Something').slice(0, 60),
      portion: String(o.portion ?? '1 serving').slice(0, 60),
      kcal: num(o.kcal, 4000),
      protein: num(o.protein, 400),
      carbs: num(o.carbs, 800),
      fat: num(o.fat, 400),
      fibre: num(o.fibre, 150),
      grams: num(o.grams, 5000),
      group: GROUPS.includes(String(o.group) as never) ? String(o.group) : 'other',
      confidence: Number.isFinite(Number(o.confidence)) ? Math.max(0, Math.min(1, Math.round(Number(o.confidence) * 100) / 100)) : 0.5,
      bbox: clampBox(o.bbox),
    }
  })
  return {
    source: 'model' as const,
    items,
    estimateKcal: items.reduce((a, i) => a + i.kcal, 0),
    note: typeof r.note === 'string' ? r.note.slice(0, 200) : '',
  }
}

export function offline(reason: string) {
  return {
    source: 'offline' as const,
    items: [
      { id: 'o0', name: 'Main dish', portion: '1 plate', grams: 350, kcal: 450, protein: 20, carbs: 50, fat: 18, fibre: 4, group: 'other', confidence: 0, bbox: null },
      { id: 'o1', name: 'Side or drink', portion: '1 serving', grams: 150, kcal: 150, protein: 3, carbs: 20, fat: 6, fibre: 1, group: 'other', confidence: 0, bbox: null },
    ],
    estimateKcal: 0, // no real estimate, so no honesty check on this plate
    note:
      reason === 'no-key'
        ? 'Morsel can’t see clearly right now. These are placeholders: rename them and set the numbers.'
        : reason === 'model-error'
          ? 'Morsel couldn’t make out this plate just now. These are placeholders: edit them, or try the photo again.'
          : 'Morsel’s eyes are tired (lots of photos today). These are placeholders: edit them to match your plate.',
    reason,
  }
}

export async function analyzeImage(image: string, base: string, key: string) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), MODEL_TIMEOUT_MS)
  const res = await fetch(`${base}chat/completions`, {
    signal: ctrl.signal,
    method: 'POST',
    headers: { 'api-key': key, 'content-type': 'application/json' },
    body: JSON.stringify({
      model: MODEL,
      reasoning_effort: 'low',
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: PROMPT },
        { role: 'user', content: [{ type: 'image_url', image_url: { url: image } }] },
      ],
    }),
  })
  clearTimeout(timer)
  if (!res.ok) throw new Error(`model ${res.status}`)
  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] }
  const text = data.choices?.[0]?.message?.content ?? '{}'
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new Error('model returned non-JSON')
  }
  return normalize(parsed)
}

/** Only this app's own pages may use the endpoint (a browser always sends Origin on POST). */
function allowedOrigin(req: VercelRequest): boolean {
  const origin = req.headers.origin
  if (!origin) return false
  try {
    const host = new URL(origin).hostname
    return host === req.headers.host?.split(':')[0] || host === 'localhost' || /^kiroween-feed-[a-z0-9-]+\.vercel\.app$/.test(host)
  } catch {
    return false
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('cache-control', 'no-store')
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' })
  if (!allowedOrigin(req)) return res.status(403).json({ error: 'Same-origin requests only' })
  const image = (req.body as { image?: unknown } | undefined)?.image
  if (typeof image !== 'string' || image.length > MAX_IMAGE_CHARS || !IMAGE_RE.test(image)) {
    return res.status(400).json({ error: 'Send { image } as a JPEG, PNG or WebP data URL under ~1.5 MB' })
  }
  const base = process.env.AZURE_FOUNDRY_OPENAI_V1
  const key = process.env.AZURE_FOUNDRY_KEY
  if (!base || !key) return res.status(200).json(offline('no-key'))
  const block = limited(clientIp(req))
  if (block) return res.status(200).json(offline(block))
  try {
    return res.status(200).json(await analyzeImage(image, base, key))
  } catch (e) {
    const msg = (e as Error).message
    // Log only the failure class, never model output or request content.
    console.error('analyze failed:', /^model \d+$/.test(msg) ? msg : (e as Error).name === 'AbortError' ? 'timeout' : 'parse-or-network')
    return res.status(200).json(offline('model-error'))
  }
}
