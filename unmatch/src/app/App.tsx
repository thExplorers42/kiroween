import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { MatchId, Profile } from '../lib/types'
import { PERSONAS, SAMPLE_PROFILE } from '../data/sample'
import { buildClone, personasFor, type Clone } from '../lib/clone'
import { cloneNameFor, levelFor, type CloneLevel } from '../lib/arc'
import { useHaunt } from '../lib/haunt'
import { useMatches, type Matches } from './useMatches'
import { TabBar } from '../components/TabBar'
import { Discover } from '../screens/Discover'
import { Chats } from '../screens/Chats'
import { Chat } from '../screens/Chat'
import { PersonaChat } from '../screens/PersonaChat'
import { Check } from '../screens/Check'
import { ProfileScreen } from '../screens/Profile'
import { Onboarding } from '../screens/Onboarding'
import { Landing } from '../screens/Landing'
import { SidePanel } from '../components/SidePanel'

export type Screen = 'welcome' | 'discover' | 'chats' | 'safety' | 'profile' | 'onboarding' | 'chat'
const TAB_SCREENS: Screen[] = ['discover', 'chats', 'safety', 'profile']

type Store = {
  profile: Profile
  clone: Clone
  cloneGen: number
  screen: Screen
  go: (s: Screen) => void
  /** open one conversation */
  openChat: (id: MatchId) => void
  chatWith: MatchId | null
  m: Matches
  startOver: (p?: Profile) => void
  trySample: () => void
  started: boolean
  forgotten: boolean
}

const Ctx = createContext<Store | null>(null)
export const useStore = () => {
  const s = useContext(Ctx)
  if (!s) throw new Error('store')
  return s
}

/** Screens that only make sense once there is a profile. */
const NEEDS_PROFILE: Screen[] = ['discover', 'chats', 'profile', 'chat']
const ALL_SCREENS: Screen[] = ['welcome', 'discover', 'chats', 'safety', 'profile', 'onboarding', 'chat']
function screenFromHash(): Screen | null {
  const h = location.hash.replace(/^#\/?/, '')
  if (h === '') return 'welcome'
  if (h === 'safety' || h === 'check') return 'safety'
  if (h === 'create' || h.startsWith('create/')) return 'onboarding'
  return (ALL_SCREENS as string[]).includes(h) ? (h as Screen) : null
}
function initialScreen(): Screen {
  const h = location.hash.replace(/^#\/?/, '')
  if (h === 'safety' || h === 'check') return 'safety'
  if (h === 'create' || h.startsWith('create/')) return 'onboarding'
  if (h !== '') history.replaceState(null, '', '#/')
  return 'welcome'
}
const hashFor = (s: Screen) => (s === 'welcome' ? '#/' : s === 'onboarding' ? '#/create' : `#/${s}`)
/** Only a yes/no flag is kept, never the profile or photo (see .kiro/steering/privacy.md). */
const OWN_FLAG = 'unmatch.ownProfile'
function hadOwnProfile() {
  try { return sessionStorage.getItem(OWN_FLAG) === '1' } catch { return false }
}

export function App() {
  const [haunt] = useHaunt()
  const [profile, setProfile] = useState<Profile>(SAMPLE_PROFILE)
  const [screen, setScreen] = useState<Screen>(initialScreen)
  const [chatWith, setChatWith] = useState<MatchId | null>(null)
  const [started, setStarted] = useState(false)
  const [cloneGen, setCloneGen] = useState(0)
  const startedRef = useRef(false)
  startedRef.current = started
  const screenRef = useRef<Screen>('welcome')
  const chatWithRef = useRef<MatchId | null>(null)
  chatWithRef.current = chatWith

  const personas = useMemo(() => personasFor(profile, PERSONAS), [profile])
  const clone = useMemo(() => ({ ...buildClone(profile), name: cloneNameFor(profile.name, cloneGen) }), [profile, cloneGen])
  const viewing = useCallback(() => ({ screen: screenRef.current as string, chatWith: chatWithRef.current }), [])
  const m = useMatches(profile, personas, clone, cloneGen, setCloneGen, viewing)

  const go = useCallback((s: Screen) => {
    setScreen(s)
    screenRef.current = s
    const hash = hashFor(s)
    // A history entry per screen, so the phone's Back button stays inside the app.
    if (location.hash !== hash) history.pushState(null, '', hash)
  }, [])

  const openChat = useCallback((id: MatchId) => {
    setChatWith(id)
    chatWithRef.current = id
    m.openChat(id)
    go('chat')
  }, [m, go])

  // Back and Forward move between screens instead of leaving the app.
  useEffect(() => {
    const onPop = () => {
      let s = screenFromHash()
      // Back from the deck must not reopen an empty profile form.
      if (s === 'onboarding' && startedRef.current && screenRef.current !== 'onboarding') {
        s = 'welcome'
        history.replaceState(null, '', '#/')
      }
      if (s) setScreen(s)
      window.scrollTo(0, 0)
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  // A reload forgets the user's own profile and photo on purpose.
  const [forgotten] = useState(hadOwnProfile)
  useEffect(() => {
    try { sessionStorage.removeItem(OWN_FLAG) } catch { /* ignore */ }
  }, [])

  const startOver = useCallback((p?: Profile) => {
    setProfile((old) => {
      if (old.photo !== p?.photo && old.photo.startsWith('blob:')) URL.revokeObjectURL(old.photo)
      return p ?? SAMPLE_PROFILE
    })
    setCloneGen(0)
    setChatWith(null)
    setStarted(!!p)
    const next: Screen = p ? 'discover' : 'welcome'
    setScreen(next)
    // Replace the form's history entry, so Back from the deck doesn't reopen an empty form.
    if (p && location.hash.startsWith('#/create')) history.replaceState(null, '', hashFor(next))
    else history.pushState(null, '', hashFor(next))
    try {
      if (p && !p.isSample) sessionStorage.setItem(OWN_FLAG, '1')
      else sessionStorage.removeItem(OWN_FLAG)
    } catch { /* storage blocked: nothing to remember */ }
  }, [])

  const trySample = useCallback(() => startOver(SAMPLE_PROFILE), [startOver])

  // Demo shortcuts for judges and tests: ?skip=chat opens the uncanny match's chat with the sample profile;
  // add &level=0..5 to start further along.
  const skipDone = useRef(false)
  useEffect(() => {
    if (skipDone.current) return
    const q = new URLSearchParams(location.search)
    if (q.get('skip') !== 'chat') return
    skipDone.current = true
    setStarted(true)
    const level = Math.max(0, Math.min(5, Number(q.get('level')) || 0)) as CloneLevel
    if (level > 0) m.setArc((a) => ({ ...a, sent: level * 2, level: levelFor(level * 2, 0) }))
    m.matchClone()
    setChatWith('clone')
    chatWithRef.current = 'clone'
    setScreen('chat')
    screenRef.current = 'chat'
    history.replaceState(null, '', location.pathname + location.search + hashFor('chat'))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // The palette drains a little as the uncanny match gets closer, only around it.
  let wrong = 0
  if (screen === 'chat' && chatWith === 'clone') wrong = m.arc.level
  else if (screen === 'discover' || screen === 'chats') wrong = m.arc.level >= 4 ? 2 : m.arc.level >= 2 ? 1 : 0

  screenRef.current = screen
  // A refresh or a shared link lands mid-flow with no profile: start at the front door.
  let view: Screen = !started && NEEDS_PROFILE.includes(screen) ? 'welcome' : screen
  if (view === 'chat' && (!chatWith || (chatWith === 'clone' ? !m.cloneMatched : !m.threads[chatWith]))) view = started ? 'chats' : 'welcome'
  useEffect(() => {
    if (view !== screen) {
      setScreen(view)
      history.replaceState(null, '', hashFor(view))
    }
  }, [view, screen])

  const store: Store = { profile, clone, cloneGen, screen: view, go, openChat, chatWith, m, startOver, trySample, started, forgotten }

  const showTabs = TAB_SCREENS.includes(view)

  if (view === 'welcome') {
    return (
      <Ctx.Provider value={store}>
        <Landing />
      </Ctx.Provider>
    )
  }

  return (
    <Ctx.Provider value={store}>
      <div className="stage">
        <SidePanel />
        <main className="device" data-wrong={wrong} data-haunt={haunt} data-screen={view} data-sent={m.arc.sent}>
          {view === 'discover' && <Discover />}
          {view === 'chats' && <Chats />}
          {view === 'safety' && <Check />}
          {view === 'profile' && <ProfileScreen />}
          {view === 'onboarding' && <Onboarding />}
          {view === 'chat' && chatWith === 'clone' && <Chat />}
          {view === 'chat' && chatWith && chatWith !== 'clone' && <PersonaChat key={chatWith} id={chatWith} />}
          {showTabs && <TabBar current={view} onGo={go} unread={m.anyUnread} />}
        </main>
      </div>
    </Ctx.Provider>
  )
}
