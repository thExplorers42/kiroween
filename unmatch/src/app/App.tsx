import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ChatMsg, Profile } from '../lib/types'
import { detectDetails, type DetailKind } from '../lib/exposure'
import { SAMPLE_PROFILE } from '../data/sample'
import { BEATS } from '../lib/beats'
import { buildClone, type Clone } from '../lib/clone'
import { useHaunt } from '../lib/haunt'
import { TabBar } from '../components/TabBar'
import { Discover } from '../screens/Discover'
import { Chats } from '../screens/Chats'
import { Chat } from '../screens/Chat'
import { Reveal } from '../screens/Reveal'
import { Report } from '../screens/Report'
import { Backstage } from '../screens/Backstage'
import { Check } from '../screens/Check'
import { ProfileScreen } from '../screens/Profile'
import { Onboarding } from '../screens/Onboarding'
import { Landing } from '../screens/Landing'
import { SidePanel } from '../components/SidePanel'

export type Screen = 'welcome' | 'discover' | 'chats' | 'safety' | 'profile' | 'onboarding' | 'chat' | 'reveal' | 'backstage' | 'report'
const TAB_SCREENS: Screen[] = ['discover', 'chats', 'safety', 'profile', 'report']

type Store = {
  profile: Profile
  clone: Clone
  /** measured time to derive the clone and its details on this device */
  buildMs: number
  screen: Screen
  go: (s: Screen) => void
  deckIndex: number
  setDeckIndex: (n: number) => void
  matched: boolean
  setMatched: (b: boolean) => void
  chat: ChatMsg[]
  setChat: React.Dispatch<React.SetStateAction<ChatMsg[]>>
  beat: number
  setBeat: (n: number) => void
  revealed: boolean
  setRevealed: (b: boolean) => void
  fixed: Set<DetailKind>
  toggleFix: (k: DetailKind) => void
  startOver: (p?: Profile) => void
  /** start the deck with the sample profile */
  trySample: () => void
  /** the user has made (or picked) a profile in this tab */
  started: boolean
  introSeen: boolean
  setIntroSeen: (b: boolean) => void
  /** this tab had the user's own profile before a reload */
  forgotten: boolean
}

const Ctx = createContext<Store | null>(null)
export const useStore = () => {
  const s = useContext(Ctx)
  if (!s) throw new Error('store')
  return s
}

/** Screens that only make sense once there is a profile to clone. */
const NEEDS_PROFILE: Screen[] = ['discover', 'chats', 'profile', 'chat', 'reveal', 'backstage', 'report']
const ALL_SCREENS: Screen[] = ['welcome', 'discover', 'chats', 'safety', 'profile', 'onboarding', 'chat', 'reveal', 'backstage', 'report']
function screenFromHash(): Screen | null {
  const h = location.hash.replace(/^#\/?/, '')
  if (h === '') return 'welcome'
  if (h === 'check') return 'safety'
  if (h === 'create' || h.startsWith('create/')) return 'onboarding'
  return (ALL_SCREENS as string[]).includes(h) ? (h as Screen) : null
}
function initialScreen(): Screen {
  const h = location.hash.replace(/^#\/?/, '')
  if (h === 'check') return 'safety'
  if (h === 'create' || h.startsWith('create/')) return 'onboarding'
  if (h !== '') history.replaceState(null, '', '#/')
  return 'welcome'
}
const hashFor = (s: Screen) => (s === 'safety' ? '#/check' : s === 'welcome' ? '#/' : s === 'onboarding' ? '#/create' : `#/${s}`)
/** Only a yes/no flag is kept, never the profile or photo (see .kiro/steering/privacy.md). */
const OWN_FLAG = 'unmatch.ownProfile'
function hadOwnProfile() {
  try { return sessionStorage.getItem(OWN_FLAG) === '1' } catch { return false }
}

export function App() {
  const [haunt] = useHaunt()
  const [profile, setProfile] = useState<Profile>(SAMPLE_PROFILE)
  const [screen, setScreen] = useState<Screen>(initialScreen)
  const [deckIndex, setDeckIndex] = useState(0)
  const [matched, setMatched] = useState(false)
  const [chat, setChat] = useState<ChatMsg[]>([])
  const [beat, setBeat] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const [fixedArr, setFixedArr] = useState<DetailKind[]>([])
  const [introSeen, setIntroSeen] = useState(true)
  const [started, setStarted] = useState(false)
  const startedRef = useRef(false)
  startedRef.current = started
  const screenRef = useRef<Screen>('welcome')
  const [clone, buildMs] = useMemo(() => {
    const t0 = performance.now()
    const c = buildClone(profile)
    detectDetails(profile)
    return [c, performance.now() - t0] as const
  }, [profile])
  const fixed = useMemo(() => new Set(fixedArr), [fixedArr])

  const go = useCallback((s: Screen) => {
    setScreen(s)
    const hash = hashFor(s)
    // A history entry per screen, so the phone's Back button stays inside the app.
    if (location.hash !== hash) history.pushState(null, '', hash)
  }, [])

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

  // A reload forgets the user's own profile and photo on purpose. Say so instead of
  // silently dropping them into the demo profile's chat.
  const [forgotten] = useState(hadOwnProfile)
  useEffect(() => {
    try { sessionStorage.removeItem(OWN_FLAG) } catch { /* ignore */ }
  }, [])

  const toggleFix = useCallback((k: DetailKind) => {
    setFixedArr((a) => (a.includes(k) ? a.filter((x) => x !== k) : [...a, k]))
  }, [])

  const startOver = useCallback((p?: Profile) => {
    setProfile((old) => {
      if (old.photo !== p?.photo && old.photo.startsWith('blob:')) URL.revokeObjectURL(old.photo)
      return p ?? SAMPLE_PROFILE
    })
    setDeckIndex(0)
    setMatched(false)
    setChat([])
    setBeat(0)
    setRevealed(false)
    setFixedArr([])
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

  // Demo shortcuts for judges and tests: ?skip=chat | reveal | report
  useEffect(() => {
    const hash = location.hash.replace(/^#\/?/, '')
    const skip = new URLSearchParams(location.search).get('skip') || (['chat', 'reveal', 'backstage', 'report'].includes(hash) ? hash : null)
    if (!skip) return
    if (!new URLSearchParams(location.search).get('skip')) {
      history.replaceState(null, '', '#/')
      setScreen('welcome')
      return
    }
    setStarted(true)
    setIntroSeen(true)
    setDeckIndex(99)
    setMatched(true)
    if (skip === 'chat') setScreen('chat')
    if (skip === 'reveal' || skip === 'report' || skip === 'backstage') {
      setBeat(4)
      setRevealed(true)
      setScreen(skip)
    }
    history.replaceState(null, '', hashFor(skip as Screen))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  let wrong = 0
  if (screen === 'discover') wrong = deckIndex >= 6 ? 2 : deckIndex >= 4 ? 1 : 0
  if (screen === 'chat' || screen === 'chats') wrong = revealed ? 0 : matched ? BEATS[Math.min(beat, BEATS.length - 1)].wrong : 0
  if (screen === 'reveal') wrong = 5

  screenRef.current = screen
  // A refresh or a shared link lands mid-flow with no profile: start at the front door.
  const view: Screen = !started && NEEDS_PROFILE.includes(screen) ? 'welcome' : screen
  useEffect(() => {
    if (view !== screen) {
      setScreen(view)
      history.replaceState(null, '', hashFor(view))
    }
  }, [view, screen])

  const store: Store = {
    profile, clone, buildMs, screen: view, go, deckIndex, setDeckIndex, matched, setMatched, chat, setChat,
    beat, setBeat, revealed, setRevealed, fixed, toggleFix, startOver, trySample, started, introSeen, setIntroSeen, forgotten,
  }

  const showTabs = TAB_SCREENS.includes(view)
  const unread = matched && !revealed && chat.length === 0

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
        <main className={`device${view === 'report' ? ' paper' : ''}${view === 'backstage' ? ' console' : ''}`} data-wrong={wrong} data-haunt={haunt} data-screen={view}>
          {view === 'discover' && <Discover />}
          {view === 'chats' && <Chats />}
          {view === 'safety' && <Check />}
          {view === 'profile' && <ProfileScreen />}
          {view === 'onboarding' && <Onboarding />}
          {view === 'chat' && <Chat />}
          {view === 'reveal' && <Reveal />}
          {view === 'backstage' && <Backstage />}
          {view === 'report' && <Report />}
          {showTabs && <TabBar current={view} onGo={go} unread={unread} />}
        </main>
      </div>
    </Ctx.Provider>
  )
}
