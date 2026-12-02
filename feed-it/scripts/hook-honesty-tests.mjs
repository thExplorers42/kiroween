// Run by Kiro hooks (.kiro/hooks/honesty-tests.json, session-context.json).
// Exit 0 passes stdout to the agent; exit 1 passes stderr. SessionStart always exits 0, so its failure text goes to stdout.
// Kiro passes the hook event as JSON on stdin; we log it, run the honesty test suite,
// and append a one-line record to docs/kiro-logs/hook-events.log.
import { execSync } from 'node:child_process'
import { appendFileSync, readFileSync } from 'node:fs'

let event = {}
try {
  event = JSON.parse(readFileSync(0, 'utf8') || '{}')
} catch {}
const kind = process.argv.includes('--session') ? 'SessionStart' : event.hook_event_name ?? 'PostFileSave'
const ti = event.tool_input ?? {}
const file = String(event.file_path ?? event.path ?? ti.path ?? ti.file_path ?? ti.paths?.[0] ?? ti.ops?.[0]?.path ?? '')
// PostToolUse fires for every write; only honesty/care logic and its tests matter here.
if (kind !== 'SessionStart' && file && !/src\/lib\/(hunger|balance|care|corrections)(\.test)?\.ts$/.test(file)) process.exit(0)
let out = ''
let ok = true
try {
  out = execSync('npx vitest run --reporter=dot', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
} catch (e) {
  ok = false
  out = `${e.stdout ?? ''}${e.stderr ?? ''}`
}
const summary = (out.match(/Tests\s+[^\n]+/) ?? ['Tests: no summary'])[0].replace(/\x1b\[[0-9;]*m/g, '').trim()
appendFileSync('docs/kiro-logs/hook-events.log', `${new Date().toISOString()} ${kind} ${file} -> ${ok ? 'PASS' : 'FAIL'} ${summary}\n`)
if (ok) {
  console.log(`Honesty suite green (${summary}). Morsel's rules hold: hunger only from honesty, looks only from balance.`)
  process.exit(0)
}
const failure = `Honesty suite FAILED ${kind === 'SessionStart' ? 'at session start' : 'after this edit'} (${summary}). Fix the code against .kiro/steering/creature-rules.md and safety.md; never weaken an assertion.\n${out.slice(-2500)}`
if (kind === 'SessionStart') {
  // On exit 0 only stdout reaches the agent, so the session-start failure goes there.
  console.log(failure)
  process.exit(0)
}
console.error(failure)
process.exit(1)
