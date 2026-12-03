import { useEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { sharedCount, firstName } from '../lib/clone'
import { useStore } from '../app/App'
import { finishFallback } from '../lib/beats'
import { shownSelf } from '../lib/outside'
import { askClone } from '../lib/chatApi'
import { clock } from '../lib/time'
import { useHaunt } from '../lib/haunt'
import { Icon } from '../components/Icon'
import { UncannyFace } from '../components/UncannyFace'
import { ChatMenu } from '../components/ChatMenu'

const tidy = (s: string) => {
  const t = s.replace(/\s*[—–]\s*/g, ', ').replace(/…\.+|\.{4,}/g, '…').replace(/^["']|["']$/g, '').trim()
  return (t.charAt(0).toUpperCase() + t.slice(1)).replace(/\bi\b(?=['’ ])/g, 'I').replace(/([.!?] )([a-z])/g, (_, a, c) => a + c.toUpperCase())
}

/** Suggested replies are only a nudge. Anything typed works. */
function chipsFor(level: number, name: string): string[] {
  if (level === 0) return [`Hi ${name}!`, 'Word for word?', 'Ha, great minds']
  if (level === 1) return ['How did you know that?', 'Lucky guess', 'Have we met?']
  if (level === 2) return ["That's a lot, fast", 'Same, honestly', 'Are you following me?']
  if (level === 3) return ['That sounds like me', 'Who are you?', 'Stop copying me']
  if (level === 4) return ['Who else are you talking to?', 'You are not me', 'What do you want?']
  return ['Who am I, then?', 'Give it back', 'Tell me about yourself']
}

/** The uncanny match. Same app, same bubbles; it just knows a little too much, and more the longer you talk. */
export function Chat() {
  const { profile, clone, cloneGen, m, go } = useStore()
  const [haunt] = useHaunt()
  const [focused, setFocused] = useState(false)
  const [draft, setDraft] = useState('')
  const finishedAt = useRef(-1)
  const threadRef = useRef<HTMLDivElement>(null)
  // Ordered by time, like any chat app. From level 1 its replies are stamped before your message, so they land above it.
  const chat = [...m.cloneChat].sort((a, b) => a.ts - b.ts)
  const level = m.arc.level
  const botTyping = !!m.typing.clone
  const chatRef = useRef(chat)
  chatRef.current = chat

  useEffect(() => {
    const el = threadRef.current
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  }, [chat.length, botTyping, focused])

  const send = (text: string, typed: boolean) => {
    if (!text.trim()) return
    setDraft('')
    m.sendToClone(text, typed)
  }

  // From level 1 to 3 it finishes your sentence before you send it, once per level.
  useEffect(() => {
    if (level < 1 || level > 3 || botTyping || finishedAt.current === level) return
    const t = draft.trim()
    if (t.length < 6) return
    const timer = setTimeout(async () => {
      if (finishedAt.current === level) return
      finishedAt.current = level
      const ai = await askClone({ mode: 'finish', profile, cloneName: clone.name, instruction: '', history: chatRef.current, partial: t }, 3000)
      const text = ai ? tidy(ai[0]) : finishFallback(t, profile)
      m.finishLine(text.startsWith('…') || text.startsWith('...') ? text : `…${text}`)
    }, 1000)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft, level, botTyping])

  const chips = !botTyping ? chipsFor(level, clone.name) : []
  const showTypingBubble = botTyping || (focused && level >= 1 && draft.length === 0)
  const status = showTypingBubble ? 'typing…' : 'Online now'
  const self = shownSelf(level, cloneGen, m.arc.sent)
  // At the top of the arc its name in the header is sometimes yours.
  const altName = haunt === 'full' && level >= 3 ? firstName(profile.name) : undefined

  return (
    <section className="screen" aria-label={`Chat with ${clone.name}`}>
      <header className="chat-head">
        <button className="iconbtn" aria-label="Back to matches" onClick={() => go('chats')}>
          <Icon name="back" />
        </button>
        <div className="avatar">
          <UncannyFace src={clone.photo} eyes={profile.eyes} self={self} intensity={0.4 + level * 0.1} mirror glitch={level >= 3} alt={clone.name} />
        </div>
        <div className="who">
          <b>
            <span className="flicker" data-alt={altName}>
              {clone.name}
            </span>
          </b>
          <span className={`status${showTypingBubble ? ' is-typing' : ''}`}>{status}</span>
        </div>
        <ChatMenu name={clone.name} onUnmatch={() => { m.unmatch('clone'); go('chats') }} />
      </header>

      <div className="scroll" ref={threadRef}>
        <div className="thread" role="log" aria-live="polite">
          <div className="matched">
            <div className="pair">
              <img src={profile.photo} alt={`You, ${profile.name}`} />
              <div className="pair-them">
                <UncannyFace src={clone.photo} eyes={profile.eyes} self={Math.min(0.9, self + 0.05)} intensity={0.35 + level * 0.1} alt={clone.name} />
              </div>
            </div>
            <b>You matched with {clone.name}</b>
            <span>You have {sharedCount(profile.interests, clone.interests) + profile.prompts.length} things in common</span>
          </div>
          {chat.map((msg, i) => {
            const prev = chat[i - 1]
            const early = msg.from === 'them' && i < chat.length - 1 && chat.slice(i + 1).some((x) => x.from === 'me' && x.ts - msg.ts < 90_000) && prev?.from !== 'me'
            return (
              <motion.div key={msg.id} className={`bubble-row ${msg.from}`} initial={{ opacity: 0, y: 8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: 'spring', duration: 0.35, bounce: 0.15 }}>
                <div className={`bubble${msg.kind === 'finish' ? ' finish' : ''}`}>
                  <span>{msg.text}</span>
                </div>
                <div className="meta">
                  <span>{clock(msg.ts)}</span>
                </div>
                {(early || msg.kind === 'finish') && <span className="sr">Sent before your message</span>}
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
            </div>
          )}
        </div>
      </div>

      {chips.length > 0 && (
        <div className="suggest" role="group" aria-label="Suggested replies">
          {chips.map((c) => (
            <button key={c} onClick={() => send(c, false)}>
              {c}
            </button>
          ))}
        </div>
      )}
      <form className="composer" onSubmit={(e) => { e.preventDefault(); send(draft, true) }}>
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder={`Message ${clone.name}`}
          aria-label={`Message ${clone.name}`}
          maxLength={300}
          enterKeyHint="send"
        />
        <button className="send" type="submit" aria-label="Send" disabled={!draft.trim()}>
          <Icon name="send" size={20} stroke={2.4} />
        </button>
      </form>
    </section>
  )
}
