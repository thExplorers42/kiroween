import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ChatMsg, MatchId, Persona, PersonaId, Profile, Thread, ThreadMsg } from '../lib/types'
import type { Clone } from '../lib/clone'
import { cloneSlot, decideMatches, deckOrder } from '../lib/matching'
import { addMessage, hasFreshGhost, isUnread, markRead, openingFor } from '../lib/threads'
import { classify, offlineReplies, replyFor } from '../lib/replies'
import { closerFor } from '../lib/endings'
import { VOICES } from '../data/voices'
import { askClone, askPersona } from '../lib/chatApi'
import {
  INITIAL_ARC, afterSend, afterUnmatch, levelInstruction, openerLines,
  type CloneState,
} from '../lib/arc'
import { bringTo, offerSelfCard } from '../lib/outside'
import { announces, answerFor, nightReady } from '../lib/talk'
import type { Ending } from '../lib/types'

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
const uid = () => Math.random().toString(36).slice(2, 10)
const tidy = (s: string) => {
  const t = s.replace(/\s*[—–]\s*/g, ', ').replace(/…\.+|\.{4,}/g, '…').replace(/^["']|["']$/g, '').trim()
  return (t.charAt(0).toUpperCase() + t.slice(1)).replace(/\bi\b(?=['’ ])/g, 'I').replace(/([.!?] )([a-z])/g, (_, a, c) => a + c.toUpperCase())
}
const typingTime = (text: string) => Math.min(2400, 650 + text.length * 22)

/** A card in the deck: a persona, the clone, or (late in the arc) the user's own profile. */
export type CardId = PersonaId | 'clone' | 'you'
export type Viewing = { screen: string; chatWith: MatchId | null }

export type Matches = ReturnType<typeof useMatches>

/**
 * Every match and every conversation lives here, not in a screen, so a reply that arrives
 * after the user has left the chat still lands in the right thread and lights the unread dot.
 */
export function useMatches(profile: Profile, personas: Persona[], clone: Clone, cloneGen: number, setCloneGen: (n: number) => void, viewing: () => Viewing) {
  const byId = useMemo(() => Object.fromEntries(personas.map((p) => [p.id, p])) as Record<PersonaId, Persona>, [personas])
  const liked = useMemo(() => decideMatches(profile, personas), [profile, personas])
  const freshDeck = useCallback((): CardId[] => deckOrder(personas.map((p) => p.id), cloneSlot(profile, personas.length)) as CardId[], [personas, profile])

  const [deck, setDeck] = useState<CardId[]>(freshDeck)
  const [deckIndex, setDeckIndex] = useState(0)
  const [passed, setPassed] = useState<CardId[]>([])
  const [matched, setMatched] = useState<PersonaId[]>([])
  const [unmatched, setUnmatched] = useState<PersonaId[]>([])
  const [threads, setThreads] = useState<Partial<Record<PersonaId, Thread>>>({})
  const [typing, setTyping] = useState<Partial<Record<MatchId, boolean>>>({})
  const [cloneMatched, setCloneMatched] = useState(false)
  const [cloneMatchedAt, setCloneMatchedAt] = useState(0)
  const [cloneChat, setCloneChat] = useState<ChatMsg[]>([])
  const [cloneSeen, setCloneSeen] = useState(0)
  const [clonePassed, setClonePassed] = useState(false)
  const [arc, setArc] = useState<CloneState>(INITIAL_ARC)
  /** The conversation has gone on long enough that the deck can offer his card. */
  const [night, setNight] = useState(false)
  /** Done. The copy is gone, and it does not come back. */
  const [nightOver, setNightOver] = useState(false)
  /** Date line on a card that came back because they asked to meet. */
  const [meetups, setMeetups] = useState<Partial<Record<PersonaId, string>>>({})

  // Refs so async replies always read the latest state.
  const R = useRef({ threads, unmatched, matched, arc, cloneChat, cloneMatched, profile, cloneGen, clone, deck, deckIndex, night, nightOver })
  R.current = { threads, unmatched, matched, arc, cloneChat, cloneMatched, profile, cloneGen, clone, deck, deckIndex, night, nightOver }
  const queues = useRef<Partial<Record<MatchId, Promise<void>>>>({})
  const epoch = useRef(0)

  const reset = useCallback(() => {
    epoch.current++
    setDeck(freshDeck())
    setDeckIndex(0)
    setPassed([])
    setMatched([])
    setUnmatched([])
    setThreads({})
    setTyping({})
    setCloneMatched(false)
    setCloneMatchedAt(0)
    setCloneChat([])
    setCloneSeen(0)
    setClonePassed(false)
    setArc(INITIAL_ARC)
    setNight(false)
    setNightOver(false)
    setMeetups({})
    queues.current = {}
  }, [freshDeck])

  // A new profile is a new person: start everything over.
  const lastProfile = useRef(profile)
  useEffect(() => {
    if (lastProfile.current !== profile) {
      lastProfile.current = profile
      reset()
    }
  }, [profile, reset])

  const setTyp = (id: MatchId, on: boolean) => setTyping((t) => ({ ...t, [id]: on }))

  const putThread = (id: PersonaId, m: ThreadMsg) => {
    setThreads((ts) => {
      const t = ts[id]
      if (!t) return ts
      const v = viewing()
      let next = addMessage(t, m)
      if (v.screen === 'chat' && v.chatWith === id) next = markRead(next, Date.now() + 1)
      return { ...ts, [id]: next }
    })
  }

  const pushClone = (m: Omit<ChatMsg, 'id'>) => setCloneChat((c) => [...c, { ...m, id: uid() }])

  // ---------- personas ----------
  const meTail = (id: PersonaId) => {
    const t = R.current.threads[id]
    if (!t) return null
    let k = t.messages.length
    while (k > 0 && t.messages[k - 1].from === 'me') k--
    return t.messages.slice(k)
  }
  const sameTail = (a: string[] | null, b: string[] | null) => !!a && !!b && a.length === b.length && a.every((x, i) => x === b[i])

  const showCard = (id: CardId) => {
    const { deck: next, index } = bringTo(R.current.deck, R.current.deckIndex, id)
    R.current.deck = next
    R.current.deckIndex = index
    setDeck(next)
    setDeckIndex(index)
  }

  const respondPersona = (id: PersonaId) => {
    const my = epoch.current
    const run = async () => {
      await wait(500 + Math.random() * 900)
      // A second question often lands while the first reply is still being written. Re-read the
      // unanswered tail before sending, so both get an answer instead of the later one being buried.
      for (let attempt = 0; attempt < 4; attempt++) {
        if (my !== epoch.current || R.current.unmatched.includes(id)) return
        const thread = R.current.threads[id]
        if (!thread || thread.closed) return
        const tail = meTail(id)
        if (!tail?.length) return
        const pending = tail.map((m) => m.text)
        const persona = byId[id]
        const voice = VOICES[id]
        const previous = thread.messages.filter((m) => m.from === 'them').slice(-3).map((m) => m.text)
        const human = tail.filter((m) => !m.ghost)
        const userSent = thread.messages.filter((m) => m.from === 'me' && !m.ghost).length
        const lastHuman = [...thread.messages].reverse().find((m) => m.from === 'me' && !m.ghost)
        const closer = human.length && lastHuman
          ? closerFor({ id, intent: classify(lastHuman.text, voice), userSent, message: lastHuman.text, persona, user: R.current.profile, previous })
          : null
        setTyp(id, true)
        // Empty tail means our own reply is already the last message. A different non-empty tail means
        // they sent something else while this answer was being written.
        const interrupted = () => {
          const now = meTail(id)?.map((m) => m.text) ?? null
          return now === null || (now.length > 0 && !sameTail(now, pending))
        }
        let lines: string[]
        if (closer) lines = closer.lines
        else {
          const [ai] = await Promise.all([
            askPersona({ persona, voice: voice.description, profile: R.current.profile, history: thread.messages }),
            wait(900 + Math.random() * 600),
          ])
          if (interrupted()) continue
          lines = ai ? ai.map(tidy) : offlineReplies(pending, pending.join(' '), (message, prev) => replyFor({ voice, persona, user: R.current.profile, message, previous: prev }), previous)
        }
        let buried = false
        for (let i = 0; i < lines.length; i++) {
          await wait(i === 0 ? 300 : typingTime(lines[i]))
          if (my !== epoch.current || R.current.unmatched.includes(id) || R.current.threads[id]?.closed) return
          if (interrupted()) { buried = true; break }
          putThread(id, { id: uid(), from: 'them', text: lines[i], ts: Date.now() })
        }
        if (buried) continue
        if (closer) closeThread(id, closer.kind, closer.bringCard ? closer.lines[0] : undefined)
        setTyp(id, false)
        return
      }
      setTyp(id, false)
    }
    const q = (queues.current[id] ?? Promise.resolve()).then(run, run)
    queues.current[id] = q
    return q
  }

  const closeThread = (id: PersonaId, kind: Ending, meetup?: string) => {
    setThreads((ts) => {
      const th = ts[id]
      if (!th || th.closed) return ts
      const next = { ...th, closed: kind }
      R.current.threads = { ...R.current.threads, [id]: next }
      return { ...ts, [id]: next }
    })
    if (meetup) {
      setMeetups((s) => ({ ...s, [id]: meetup }))
      showCard(id)
    }
  }

  const sendToPersona = (id: PersonaId, text: string, ghost = false) => {
    const t = text.trim()
    const th = R.current.threads[id]
    if (!t || !th) return
    if (th.closed && !ghost) return
    const m: ThreadMsg & { ghost?: boolean } = { id: uid(), from: 'me', text: t.slice(0, 300), ts: Date.now(), ...(ghost ? { ghost: true } : {}) }
    setThreads((ts) => {
      const cur = ts[id]
      if (!cur) return ts
      const next = addMessage(cur, m)
      R.current.threads = { ...R.current.threads, [id]: next }
      return { ...ts, [id]: next }
    })
    if (!th.closed) respondPersona(id)
  }

  const matchPersona = (id: PersonaId) => {
    const now = Date.now()
    const persona = byId[id]
    const opener = openingFor(VOICES[id], persona, profile)
    const t: Thread = { matchId: id, matchedAt: now, messages: [], readAt: 0 }
    setThreads((ts) => (ts[id] ? ts : { ...ts, [id]: t }))
    setMatched((xs) => (xs.includes(id) ? xs : [...xs, id]))
    if (opener) {
      const my = epoch.current
      // They message first, a little after the match, the way people do.
      setTimeout(async () => {
        if (my !== epoch.current || R.current.unmatched.includes(id)) return
        setTyp(id, true)
        await wait(typingTime(opener))
        setTyp(id, false)
        if (my !== epoch.current || R.current.unmatched.includes(id)) return
        const th = R.current.threads[id]
        if (th && th.messages.length > 0) return
        putThread(id, { id: uid(), from: 'them', text: opener, ts: Date.now() })
      }, 2500 + Math.random() * 4000)
    }
  }

  // ---------- clone ----------
  const matchClone = () => {
    if (R.current.cloneMatched) return
    setCloneMatched(true)
    setCloneMatchedAt(Date.now())
    const my = epoch.current
    const lines = openerLines(R.current.profile, R.current.cloneGen)
    ;(async () => {
      await wait(1200)
      for (let i = 0; i < lines.length; i++) {
        if (my !== epoch.current || !R.current.cloneMatched) return
        setTyp('clone', true)
        await wait(i === 0 ? 700 : typingTime(lines[i]))
        if (my !== epoch.current || !R.current.cloneMatched) return
        pushClone({ from: 'them', text: lines[i], ts: Date.now() })
      }
      setTyp('clone', false)
    })()
  }

  const offerSelf = () => {
    if (R.current.nightOver) return
    const placed = offerSelfCard(R.current.deck, R.current.deckIndex)
    R.current.deck = placed.deck
    R.current.deckIndex = placed.index
    setDeck(placed.deck)
    setDeckIndex(placed.index)
    setPassed((xs) => xs.filter((id) => id !== 'you'))
  }

  const endNight = () => {
    const d = R.current.deck
    const idx = R.current.deckIndex
    const next = d.filter((id) => id !== 'you' && id !== 'clone')
    const removedBefore = d.slice(0, idx).filter((id) => id === 'you' || id === 'clone').length
    const at = Math.max(0, Math.min(next.length, idx - removedBefore))
    R.current.deck = next
    R.current.deckIndex = at
    R.current.night = false
    R.current.nightOver = true
    R.current.cloneMatched = false
    R.current.arc = INITIAL_ARC
    setDeck(next)
    setDeckIndex(at)
    setPassed((xs) => xs.filter((id) => id !== 'you' && id !== 'clone'))
    setNight(false)
    setNightOver(true)
    setCloneMatched(false)
    setCloneMatchedAt(0)
    setCloneChat([])
    setCloneSeen(0)
    setTyp('clone', false)
    setArc(INITIAL_ARC)
    setCloneGen(0)
  }

  const sendToClone = (text: string, _typed: boolean) => {
    const t = text.trim()
    if (!t || !R.current.cloneMatched || R.current.nightOver) return
    const now = Date.now()
    const my = epoch.current
    const sentNow = R.current.cloneChat.filter((x) => x.from === 'me').length + 1
    pushClone({ from: 'me', text: t.slice(0, 300), ts: now })
    const next = afterSend(R.current.arc)
    setArc(next)
    R.current.arc = next
    if (nightReady(sentNow)) {
      setNight(true)
      R.current.night = true
      offerSelf()
    }

    const run = async () => {
      if (my !== epoch.current || !R.current.cloneMatched) return
      const previous = R.current.cloneChat.filter((x) => x.from === 'them').map((x) => x.text)
      const said = new Set(previous.map((x) => x.trim().toLowerCase()))
      setTyp('clone', true)
      const history = [...R.current.cloneChat, { id: 'x', from: 'me' as const, text: t, ts: now }]
      const [ai] = await Promise.all([
        askClone({
          mode: 'reply',
          profile: R.current.profile,
          cloneName: R.current.clone.name,
          instruction: levelInstruction(R.current.arc.level, R.current.profile),
          history,
        }),
        wait(700),
      ])
      const local = answerFor(t, R.current.profile, previous)
      let lines = (ai ?? []).map(tidy).filter((l) => l && !announces(l) && !said.has(l.trim().toLowerCase()))
      if (!lines.length) lines = [local]
      lines = lines.slice(0, 2)
      const prior = R.current.cloneChat.filter((x) => x.ts < now).reduce((mx, x) => Math.max(mx, x.ts), 0)
      let earlyTs = now - 15_000
      if (prior > 0) earlyTs = Math.max(earlyTs, prior + 400)
      if (earlyTs >= now) earlyTs = prior + Math.max(1, Math.floor((now - prior) / 2))
      const early = sentNow === 2
      for (let i = 0; i < lines.length; i++) {
        await wait(i === 0 ? 300 : Math.min(1300, 450 + lines[i].length * 4))
        if (my !== epoch.current || !R.current.cloneMatched) break
        pushClone({ from: 'them', text: lines[i], ts: early && i === 0 ? earlyTs : Date.now() })
      }
      setTyp('clone', false)
    }
    const q = (queues.current.clone ?? Promise.resolve()).then(run, run)
    queues.current.clone = q
  }

  const finishLine = (text: string) => pushClone({ from: 'them', text, ts: Date.now() - 70_000, kind: 'finish' })

  // ---------- deck ----------
  /** 'night' opens the last card. 'match' is a mutual like. */
  const swipe = (dir: 1 | -1): 'match' | 'night' | 'none' => {
    const id = deck[deckIndex]
    if (!id) return 'none'
    if (id === 'you' && dir === 1 && night && !nightOver) return 'night'
    setDeckIndex((i) => i + 1)
    if (dir === -1) {
      if (id === 'clone') setClonePassed(true)
      if (id !== 'you') setPassed((xs) => (xs.includes(id) ? xs : [...xs, id]))
      return 'none'
    }
    if (id === 'you') return 'none'
    if (id === 'clone') {
      if (R.current.cloneMatched) return 'none'
      matchClone()
      return 'match'
    }
    if (liked.has(id)) {
      // Their card came back after they asked to meet. Looking at it is the point. It does not open another chat.
      if (R.current.threads[id]) return 'none'
      matchPersona(id)
      return 'match'
    }
    return 'none'
  }

  const seePassed = () => {
    const order = freshDeck()
    const again = order.filter((id) => passed.includes(id))
    setDeck(again)
    setDeckIndex(0)
    setPassed([])
  }

  const unmatch = (id: MatchId) => {
    if (id === 'clone') {
      // It never really leaves. It comes back later in the deck, a step closer to you.
      const next = afterUnmatch(R.current.arc)
      setArc(next)
      R.current.arc = next
      setCloneMatched(false)
      R.current.cloneMatched = false
      setCloneChat([])
      setCloneSeen(0)
      setTyp('clone', false)
      setCloneGen(R.current.cloneGen + 1)
      setNight(false)
      R.current.night = false
      setDeck((d) => {
        const rest = d.slice(deckIndex).filter((x) => x !== 'clone' && x !== 'you')
        const at = Math.min(rest.length, 2)
        return [...d.slice(0, deckIndex), ...rest.slice(0, at), 'clone', ...rest.slice(at)]
      })
      return
    }
    setUnmatched((xs) => (xs.includes(id) ? xs : [...xs, id]))
    R.current.unmatched = [...R.current.unmatched, id]
    setMatched((xs) => xs.filter((x) => x !== id))
    setThreads((ts) => {
      const n = { ...ts }
      delete n[id]
      return n
    })
    setTyp(id, false)
  }

  const markLeft = (id: PersonaId) => {
    setThreads((ts) => (ts[id] ? { ...ts, [id]: { ...ts[id]!, left: true } } : ts))
  }

  const openChat = (id: MatchId) => {
    if (id === 'clone') setCloneSeen(R.current.cloneChat.length)
    else setThreads((ts) => (ts[id] ? { ...ts, [id]: markRead(ts[id]!, Date.now() + 1) } : ts))
  }

  // Keep the open chat read while new lines arrive.
  useEffect(() => {
    const v = viewing()
    if (v.screen === 'chat' && v.chatWith === 'clone') setCloneSeen(cloneChat.length)
  }, [cloneChat.length, viewing])

  const cloneUnread = cloneMatched && cloneChat.length > cloneSeen && cloneChat[cloneChat.length - 1]?.from === 'them'
  const anyUnread = cloneUnread || matched.some((id) => threads[id] && (isUnread(threads[id]!) || hasFreshGhost(threads[id]!)))

  return {
    deck, deckIndex, passed, matched, unmatched, threads, typing, liked, meetups,
    cloneMatched, cloneMatchedAt, cloneChat, cloneUnread, clonePassed, arc, anyUnread, night,
    swipe, seePassed, unmatch, openChat, sendToPersona, sendToClone, finishLine, reset,
    setArc, matchClone, matchPersona, markLeft, byId, offerSelf, endNight,
  }
}
