import { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { useStore } from '../app/App'
import { VOICES } from '../data/voices'
import { clock } from '../lib/time'
import { sharedCount } from '../lib/clone'
import type { PersonaId } from '../lib/types'
import { Icon } from '../components/Icon'
import { ChatMenu } from '../components/ChatMenu'

const fill = (s: string, vars: Record<string, string>) => s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '')

/** An ordinary conversation with an ordinary person. Nothing in here is haunted, which is the point. */
export function PersonaChat({ id }: { id: PersonaId }) {
  const { profile, m, go } = useStore()
  const persona = m.byId[id]
  const thread = m.threads[id]
  const typing = !!m.typing[id]
  const [draft, setDraft] = useState('')
  const threadRef = useRef<HTMLDivElement>(null)
  const markLeft = useRef(m.markLeft)
  markLeft.current = m.markLeft
  const msgs = thread?.messages ?? []

  useEffect(() => {
    const el = threadRef.current
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  }, [msgs.length, typing])

  // Their last line is the end. Give it a moment, then the deck is the next place.
  // markLeft is a ref so a typing update does not postpone the return.
  useEffect(() => {
    if (!thread?.closed || thread.left) return
    const t = setTimeout(() => {
      markLeft.current(id)
      go('discover')
    }, 1600)
    return () => clearTimeout(t)
  }, [thread?.closed, thread?.left, id, go])

  // Openers for an empty chat, from this person's own voice.
  const chips = useMemo(() => {
    if (!persona || msgs.some((x) => x.from === 'me')) return []
    const v = VOICES[id]
    const shared = persona.interests.find((i) => profile.interests.some((y) => y.toLowerCase() === i.toLowerCase())) ?? persona.interests[0] ?? ''
    const prompt = persona.prompts[0]
    const ideas = [
      `Hi ${persona.name}!`,
      prompt ? `Okay, I need to know more about "${prompt.q.toLowerCase()}"` : '',
      shared ? `You're into ${shared.toLowerCase()} too?` : '',
      v ? fill(v.questionBack[0] ?? '', { user: profile.name, interest: shared.toLowerCase(), job: persona.job.toLowerCase(), town: profile.town }) : '',
    ].filter((x) => x && !/[{}]/.test(x))
    return ideas.slice(0, 3)
  }, [persona, msgs, id, profile])

  if (!persona || !thread) return null
  const send = (text: string) => {
    if (!text.trim() || thread.closed) return
    setDraft('')
    m.sendToPersona(id, text)
  }
  const both = sharedCount(profile.interests, persona.interests)

  const leave = () => {
    if (thread.closed && !thread.left) {
      m.markLeft(id)
      go('discover')
      return
    }
    go('chats')
  }

  return (
    <section className="screen" aria-label={`Chat with ${persona.name}`}>
      <header className="chat-head">
        <button className="iconbtn" aria-label={thread.closed && !thread.left ? 'Back to the deck' : 'Back to matches'} onClick={leave}>
          <Icon name="back" />
        </button>
        <div className="avatar">
          <img src={persona.photo} alt="" />
        </div>
        <div className="who">
          <b>{persona.name}</b>
          <span className={`status${typing ? ' is-typing' : ''}`}>{typing ? 'typing…' : `${persona.job} · ${persona.km} km away`}</span>
        </div>
        <ChatMenu name={persona.name} onUnmatch={() => { m.unmatch(id); go('chats') }} />
      </header>

      <div className="scroll" ref={threadRef}>
        <div className="thread" role="log" aria-live="polite">
          <div className="matched">
            <div className="pair">
              <img src={profile.photo} alt={`You, ${profile.name}`} />
              <img className="pair-them" src={persona.photo} alt={persona.name} />
            </div>
            <b>You matched with {persona.name}</b>
            <span>{both > 0 ? `You both like ${persona.interests.filter((i) => profile.interests.some((y) => y.toLowerCase() === i.toLowerCase())).slice(0, 2).join(' and ').toLowerCase()}` : persona.prompts[0]?.a}</span>
          </div>
          {msgs.map((msg) => (
            <motion.div key={msg.id} className={`bubble-row ${msg.from}`} initial={{ opacity: 0, y: 8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: 'spring', duration: 0.35, bounce: 0.15 }}>
              <div className="bubble">
                <span>{msg.text}</span>
              </div>
              <div className="meta">
                <span>{clock(msg.ts)}</span>
              </div>
            </motion.div>
          ))}
          {typing && (
            <div className="bubble-row them">
              <div className="typing" aria-label={`${persona.name} is typing`}>
                <i />
                <i />
                <i />
              </div>
            </div>
          )}
        </div>
      </div>

      {!thread.closed && chips.length > 0 && (
        <div className="suggest" role="group" aria-label="Ideas to start">
          {chips.map((c) => (
            <button key={c} onClick={() => send(c)}>
              {c}
            </button>
          ))}
        </div>
      )}
      {!thread.closed && <form className="composer" onSubmit={(e) => { e.preventDefault(); send(draft) }}>
        <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={`Message ${persona.name}`} aria-label={`Message ${persona.name}`} maxLength={300} enterKeyHint="send" />
        <button className="send" type="submit" aria-label="Send" disabled={!draft.trim()}>
          <Icon name="send" size={20} stroke={2.4} />
        </button>
      </form>}
    </section>
  )
}
