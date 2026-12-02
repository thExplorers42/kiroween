// PreToolUse guard (.kiro/hooks/copy-guard.json). Before Kiro writes any UI file, scan the
// text it is about to write for framing that .kiro/steering/tone.md and safety.md ban.
// A non-zero exit blocks the write and hands the reason back to the agent.
import { appendFileSync, readFileSync } from 'node:fs'

let event = {}
try {
  event = JSON.parse(readFileSync(0, 'utf8') || '{}')
} catch {}
const ti = event.tool_input ?? {}
const file = String(ti.path ?? ti.file_path ?? ti.paths?.[0] ?? '')
if (!/src\/(copy\.ts|screens\/.*\.tsx|components\/.*\.tsx)$/.test(file)) process.exit(0)
const text = JSON.stringify(ti)

const BANNED = [
  [/\bcheat(ed|ing)?\b(?! ?sheet)/i, 'diet "cheating" framing'],
  [/\bguilt(y|-free)?\b/i, 'guilt framing'],
  [/\bburn (it|that|them) off\b/i, 'compensation advice'],
  [/\b(bad|junk|naughty|sinful) food\b/i, 'moralising food'],
  [/\bstreak\b/i, 'streak pressure'],
  [/\b(great|good|nice|well done|perfect)[^."]{0,40}\b(under|below|less than)\b[^."]{0,20}\b(target|goal|limit)\b/i, 'praise for eating under target'],
  [/\bover (your )?(limit|budget)\b/i, '"over limit" framing (the target is a guide, not a limit)'],
  [/\bstarv(e|ing|ation)\b/i, 'starvation language'],
]
const hits = BANNED.filter(([re]) => re.test(text)).map(([, why]) => why)
if (!hits.length) process.exit(0)
appendFileSync('docs/kiro-logs/hook-events.log', `${new Date().toISOString()} PreToolUse copy-guard ${file} -> BLOCKED (${hits.join(', ')})\n`)
console.error(
  `Blocked by the copy-guard hook: this write to ${file} contains ${hits.join(', ')}. ` +
    'Feed It must never shame, moralise food, push streaks or reward eating less (.kiro/steering/tone.md, safety.md). Rewrite the line warmly and try again.',
)
process.exit(2)
