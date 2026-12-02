import { useEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { sharedCount } from '../lib/clone'
import { useStore } from '../app/App'
import { BEATS, finishFallback, type BeatLine } from '../lib/beats'
import { askClone } from '../lib/chatApi'
import { clock } from '../lib/time'
import { firstName } from '../lib/clone'
import type { ChatMsg } from '../lib/types'
import { inferUses, mergeUses } from '../lib/attribution'
import { useHaunt } from '../lib/haunt'
import { Icon } from '../components/Icon'
import { UncannyFace } from '../components/UncannyFace'

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
const uid = () => Math.random().toString(36).slice(2, 10)
const tidy = (s: string) => {
  const t = s.replace(/\s*[—–]\s*/g, ', ').replace(/…\.+|\.{4,}/g, '…').replace(/^["']|["']$/g, '').trim()
  return t.charAt(0).toUpperCase() + t.slice(1)
}

/** Never ask the model to claim a shared town or job the profile doesn't have. */
function instructionFor(beat: number, base: string, p: { town: string; job: string; interests: string[] }) {
  if (beat !== 2) return base
  const has = [p.town && `you live in ${p.town} too`, p.job && `you are a ${p.job} too`].filter(Boolean)
  const fate = has.length ? `Then say ${has.join(' and ')}, so it feels like fate.` : `Then say you would have picked exactly their interests (${p.interests.slice(0, 3).join(', ')}), so it feels like fate. Do not mention a town or a job.`
  return `Say you have never felt this understood by anyone. ${fate} Tender and a bit too fast.`
}


export function Chat() {
  const { profile, clone, chat, setChat, beat, setBeat, go, revealed } = useStore()
  const [haunt] = useHaunt()
  const [botTyping, setBotTyping] = useState(false)
  const [focused, setFocused] = useState(false)
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const finishedBeat = useRef(-1)
  const started = useRef(false)
  const threadRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const mounted = useRef(true)
  const chatRef = useRef(chat)
  chatRef.current = chat

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  const push = (m: Omit<ChatMsg, 'id'>) => {
    if (!mounted.current) return
    setChat((c) => [...c, { ...m, id: uid() }])
  }

  /** Deliver lines one at a time, each stamped a little before the user's last message. */
  const deliver = async (lines: BeatLine[], anchor: number) => {
    for (let i = 0; i < lines.length; i++) {
      setBotTyping(true)
      await wait(i === 0 ? 300 : Math.min(1300, 450 + lines[i].text.length * 4))
      if (!mounted.current) return
      push({ from: 'them', text: lines[i].text, ts: anchor - (50 - i * 6) * 1000, mirrored: lines[i].mirrored, uses: mergeUses(lines[i].uses, inferUses(lines[i].text, profile)), stage: lines[i].stage })
    }
    setBotTyping(false)
  }

  // Beat 0 opens the chat.
  useEffect(() => {
    if (started.current || chat.length > 0) return
    started.current = true
    ;(async () => {
      setBusy(true)
      setBotTyping(true)
      await wait(1100)
      await deliver(BEATS[0].lines(profile), Date.now())
      setBusy(false)
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const el = threadRef.current
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  }, [chat.length, botTyping, focused])

  const send = async (text: string) => {
    const t = text.trim()
    if (!t || busy || beat >= 4) return
    setDraft('')
    setBusy(true)
    const now = Date.now()
    push({ from: 'me', text: t, ts: now })
    const nextBeat = beat + 1
    const def = BEATS[nextBeat]
    setBotTyping(true)
    let lines: BeatLine[] = def.lines(profile)
    if (def.instruction) {
      const history = [...chatRef.current, { id: 'x', from: 'me' as const, text: t, ts: now }]
      const [ai] = await Promise.all([
        askClone({ mode: 'reply', profile, cloneName: clone.name, instruction: instructionFor(nextBeat, def.instruction, profile), history }),
        wait(500),
      ])
      if (ai) {
        const fb = def.lines(profile)
        // Attribution for model lines comes only from what the text actually quotes (inferUses in deliver),
        // so the Clone Report never pins a detail on a line that didn't use it.
        lines = ai.map((x, i) => ({ text: tidy(x), mirrored: nextBeat === 3, stage: fb[i]?.stage ?? fb[0].stage }))
      }
    } else {
      await wait(800)
    }
    if (!mounted.current) return
    await deliver(lines, now)
    if (nextBeat === 4) {
      setBotTyping(true)
      await wait(900)
      push({ from: 'them', text: 'Photo', kind: 'photo', ts: now - 30_000 })
      setBotTyping(false)
    }
    setBeat(nextBeat)
    setBusy(false)
  }

  // It finishes your sentence before you send it.
  useEffect(() => {
    if (beat < 1 || beat > 3 || busy || finishedBeat.current === beat) return
    const t = draft.trim()
    if (t.length < 6) return
    const timer = setTimeout(async () => {
      if (finishedBeat.current === beat) return
      finishedBeat.current = beat
      const ai = await askClone({ mode: 'finish', profile, cloneName: clone.name, instruction: '', history: chatRef.current, partial: t }, 3000)
      const text = ai ? tidy(ai[0]) : finishFallback(t, profile)
      push({ from: 'them', text: text.startsWith('…') || text.startsWith('...') ? text : `…${text}`, ts: Date.now() - 70_000, kind: 'finish' })
    }, 1000)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft, beat, busy])

  const chips = !busy && beat < 4 ? BEATS[Math.min(beat, 3)].chips(profile, clone.name) : []
  const showTypingBubble = !revealed && (botTyping || (focused && beat < 4))
  const status = showTypingBubble ? 'typing…' : 'Online now'

  return (
    <section className="screen" aria-label={`Chat with ${clone.name}`}>
      <header className="chat-head">
        <button className="iconbtn" aria-label="Back to matches" onClick={() => go('chats')}>
          <Icon name="back" />
        </button>
        <div className="avatar">
          <UncannyFace src={clone.photo} eyes={profile.eyes} self={revealed ? 1 : 0.45 + beat * 0.04} intensity={revealed ? 0 : 0.5 + beat * 0.1} mirror={!revealed} glitch={beat >= 3} alt={clone.name} />
        </div>
        <div className="who">
          <b>
            <span className="flicker" data-alt={haunt === 'full' && beat >= 3 && !revealed ? firstName(profile.name) : undefined}>
              {clone.name}
            </span>
          </b>
          <span className={`status${showTypingBubble ? ' is-typing' : ''}`}>{status}</span>
        </div>
      </header>

      <div className="scroll" ref={threadRef}>
        <div className="thread" aria-live="polite">
          <div className="matched">
            <div className="pair">
              <img src={profile.photo} alt={`You, ${profile.name}`} />
              <div className="pair-them">
                <UncannyFace src={clone.photo} eyes={profile.eyes} self={revealed ? 1 : Math.min(0.85, 0.45 + beat * 0.1)} intensity={revealed ? 0 : 0.45 + beat * 0.1} alt={`${clone.name}, looking more like you`} />
              </div>
            </div>
            <b>You matched with {clone.name}</b>
            <span>You have {sharedCount(profile.interests, clone.interests) + profile.prompts.length} things in common</span>
          </div>
          {chat.map((m, i) => {
            const prev = chat[i - 1]
            const early = m.from === 'them' && prev?.from === 'me' && m.ts < prev.ts
            return (
              <motion.div
                key={m.id}
                className={`bubble-row ${m.from}`}
                initial={{ opacity: 0, y: 8, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ type: 'spring', duration: 0.35, bounce: 0.15 }}
              >
                {m.kind === 'photo' ? (
                  <div className="bubble-photo">
                    <UncannyFace src={clone.photo} eyes={profile.eyes} self={0.62} intensity={1} glitch alt={`Photo from ${clone.name}`} />
                  </div>
                ) : (
                  <div className={`bubble${m.kind === 'finish' ? ' finish' : ''}`}>
                    <span>{m.text}</span>
                  </div>
                )}
                <div className="meta">
                  <span>{clock(m.ts)}</span>
                  {m.kind === 'finish' && <span className="early">before you finished typing</span>}
                  {m.kind !== 'finish' && early && <span className="early">before you said it</span>}
                </div>
              </motion.div>
            )
          })}
          {showTypingBubble && (
            <div className="bubble-row them">
              <div className="typing" aria-label={`${clone.name} is typing`}>
                <i />
                <i />
                <i />
              </div>
              {!botTyping && focused && draft.length === 0 && <div className="typing-note">Started typing before you did</div>}
            </div>
          )}
        </div>

        {beat >= 4 && !busy && (
          <motion.div className="cta-card" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
            {revealed ? (
              <>
                <b>This match was built from your profile.</b>
                <button className="btn light block" onClick={() => go('report')}>
                  See what a scammer could copy
                </button>
              </>
            ) : (
              <>
                <b>Before you answer, look at the photo again.</b>
                <span className="small" style={{ opacity: 0.8 }}>
                  Whose face is that?
                </span>
                <button className="btn light block" onClick={() => go('reveal')} autoFocus>
                  Look closer
                </button>
              </>
            )}
          </motion.div>
        )}
      </div>

      {chips.length > 0 && (
        <div className="suggest" role="group" aria-label="Suggested replies">
          {chips.map((c) => (
            <button key={c} onClick={() => send(c)}>
              {c}
            </button>
          ))}
        </div>
      )}
      <form
        className="composer"
        onSubmit={(e) => {
          e.preventDefault()
          send(draft)
        }}
      >
        <input
          ref={inputRef}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder={beat >= 4 ? `${clone.name} is waiting` : `Message ${clone.name}`}
          aria-label={`Message ${clone.name}`}
          disabled={beat >= 4}
          maxLength={200}
          enterKeyHint="send"
        />
        <button className="send" type="submit" aria-label="Send" disabled={!draft.trim() || busy || beat >= 4}>
          <Icon name="send" size={20} stroke={2.4} />
        </button>
      </form>
    </section>
  )
}
