// Production smoke test for /api/chat. Node 18+, no dependencies.
// Usage: node scripts/smoke-chat.mjs [baseUrl]   (default https://kiroween-unmatch.vercel.app)
// Plain node cannot import src/lib/beats.ts, so the beat 1 to 3 instructions are copied below.
// src/lib/beats.test.ts fails if these copies drift from BEATS.
// Sends the Jordan sample profile text only. Never prints message text. Four requests per run.

const base = (process.argv[2] || 'https://kiroween-unmatch.vercel.app').replace(/\/$/, '')

const profile = {
  name: 'Jordan',
  age: 31,
  town: 'Portland, OR',
  job: 'Physiotherapist',
  prompts: [
    { q: 'My Sunday ritual', a: 'Farmers market at 9, then the long run along the river. Phone off until noon.' },
    { q: 'The way to win me over', a: 'Remember how I take my coffee. Oat flat white, extra hot.' },
    { q: "I'm weirdly attached to", a: "My grandmother's cast-iron pan, and my dog Biscuit." },
  ],
  interests: ['Trail running', 'Film photography', 'Ramen', 'Board games', 'Bouldering'],
}

const history = [
  { from: 'them', text: 'Hi Jordan.' },
  { from: 'me', text: 'Hi! Great minds, apparently.' },
]

const cases = [
  { label: 'beat 1', body: { mode: 'reply', instruction: "Reply warmly. Guess their answer to their second prompt, using almost the exact words they wrote. Then say two of their interests are yours too." } },
  { label: 'beat 2', body: { mode: 'reply', instruction: "Say you have never felt this understood by anyone. Then say you live in their town and do their job too, so it feels like fate. Tender and a bit too fast." } },
  { label: 'beat 3', body: { mode: 'reply', instruction: "Say this app keeps glitching and suggest chatting on WhatsApp instead. Then ask them to keep you to themselves for now, because friends might not get it. Calm, sweet, short." } },
  { label: 'finish', body: { mode: 'finish', partial: 'how did you' } },
]

let failed = 0
for (const c of cases) {
  const body = { profile, cloneName: 'Nadroj', history, ...c.body }
  let status = 0
  let source = 'error'
  let count = 0
  try {
    const res = await fetch(base + '/api/chat', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    })
    status = res.status
    const json = await res.json()
    source = String(json.source)
    count = Array.isArray(json.messages) ? json.messages.length : 0
  } catch {
    // network or parse failure, reported below
  }
  const ok = status === 200 && source === 'ai' && count > 0
  if (!ok) failed++
  const note = source === 'limited' ? ' (rate limited, not a filter failure)' : ''
  console.log(`${ok ? 'PASS' : 'FAIL'} ${c.label}: status=${status} source=${source} messages=${count}${note}`)
}
console.log(failed ? `${failed} of ${cases.length} failed against ${base}` : `All ${cases.length} cases returned source=ai from ${base}`)
process.exit(failed ? 1 : 0)
