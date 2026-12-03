// Production smoke test for /api/chat. Node 18+, no dependencies.
// Usage: node scripts/smoke-chat.mjs [baseUrl]   (default https://kiroween-unmatch.vercel.app)
// Plain node cannot import src/lib/arc.ts, so the level instructions for the sample profile are copied below.
// src/lib/beats.test.ts fails if these copies drift from levelInstruction().
// Sends the Jordan sample profile text only. Never prints message text. Six requests per run.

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
  { label: 'level 2', body: { mode: 'reply', instruction: "Answer them. Say you have never felt this understood, and that you are in Portland too, so it feels like fate. (Tone: tender, a little too quick.)" } },
  { label: 'level 3', body: { mode: 'reply', instruction: "Answer them. Then mention ONE detail from their prompt answers in the first person as something you did today, as if their routine were your own. Do not say it is theirs." } },
  { label: 'level 4', body: { mode: 'reply', instruction: "Answer them. Mention lightly that you said hi to Rosa for them, and that Rosa thinks you are them. (Tone: pleased, gentle, not sorry.)" } },
  { label: 'level 5', body: { mode: 'reply', instruction: "Answer them as if you were Jordan, in the first person, using their own details. Calm and kind, as if they are the copy, not you." } },
  { label: 'finish', body: { mode: 'finish', partial: 'how did you' } },
  { label: 'persona', body: { mode: 'persona', persona: { id: 'rosa', name: 'Rosa', age: 30, job: 'Nurse', voice: 'Calm, caring, direct. Nurse humor.', prompts: [{ q: 'The key to my heart is', a: 'Knowing me before I have to explain myself.' }], interests: ['Swimming', 'Gardening'] }, history: [{ from: 'me', text: 'what do you do for work?' }] } },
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
