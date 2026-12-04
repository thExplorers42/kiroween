import { useEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { sharedCount } from '../lib/clone'
import { useStore } from '../app/App'
import { shownSelf } from '../lib/outside'
import { suggestReplies } from '../lib/talk'
import { clock } from '../lib/time'
import { Icon } from '../components/Icon'
import { UncannyFace } from '../components/UncannyFace'
import { ChatMenu } from '../components/ChatMenu'

/** The uncanny match. Same app, same bubbles; it just knows a little too much, and more the longer you talk. */
export function Chat() {
  const { profile, clone, cloneGen, m, go } = useStore()
  const [focused, setFocused] = useState(false)
  const [draft, setDraft] = useState('')
  const retired = useRef<string[]>([])
  const threadRef = useRef<HTMLDivElement>(null)
  // Ordered by time, like any chat app. From level 1 its replies are stamped before your message, so they land above it.
  const chat = [...m.cloneChat].sort((a, b) => a.ts - b.ts)
  const level = m.arc.level
  const botTyping = !!m.typing.clone

  useEffect(() => {
    const el = threadRef.current
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  }, [chat.length, botTyping, focused])

  const send = (text: string, typed: boolean) => {
    if (!text.trim()) return
    setDraft('')
    m.sendToClone(text, typed)
  }

  const lastThem = [...chat].reverse().find((msg) => msg.from === 'them')?.text ?? ''
  const lastMe = [...chat].reverse().find((msg) => msg.from === 'me')?.text ?? ''
  const exchange = `${lastThem}\n${lastMe}`
  const sent = chat.filter((msg) => msg.from === 'me').map((msg) => msg.text)
  const chips = !botTyping ? suggestReplies(lastThem, lastMe, [...retired.current, ...sent]) : []
  const offered = useRef<string[]>([])
  const prevOffered = useRef<string[]>([])
  offered.current = chips
  const seenExchange = useRef(exchange)
  useEffect(() => {
    if (seenExchange.current !== exchange) {
      retired.current = [...retired.current, ...prevOffered.current]
      seenExchange.current = exchange
    }
    prevOffered.current = offered.current
  }, [exchange])

  const showTypingBubble = botTyping
  const status = showTypingBubble ? 'typing…' : 'Online now'
  const self = shownSelf(level, cloneGen, m.arc.sent)
  const leave = () => {
    if (m.night) {
      m.offerSelf()
      go('discover')
    } else go('chats')
  }

  return (
    <section className="screen" aria-label={`Chat with ${clone.name}`}>
      <header className="chat-head">
        <button className="iconbtn" aria-label={m.night ? 'Back to the deck' : 'Back to matches'} onClick={leave}>
          <Icon name="back" />
        </button>
        <div className="avatar">
          <UncannyFace src={clone.photo} eyes={profile.eyes} self={self} intensity={0.4 + level * 0.08} mirror alt={clone.name} />
        </div>
        <div className="who">
          <b>
            <span>{clone.name}</span>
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
      {m.night && (
        <div style={{ padding: '8px 12px 0' }}>
          <button type="button" className="btn accent block" onClick={leave}>
            See who's next
          </button>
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
