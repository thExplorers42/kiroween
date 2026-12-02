import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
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

export type Screen = 'discover' | 'chats' | 'safety' | 'profile' | 'onboarding' | 'chat' | 'reveal' | 'backstage' | 'report'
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
  introSeen: boolean
  setIntroSeen: (b: boolean) => void
}

const Ctx = createContext<Store | null>(null)
export const useStore = () => {
  const s = useContext(Ctx)
  if (!s) throw new Error('store')
  return s
}

function initialScreen(): Screen {
  const h = location.hash.replace(/^#\/?/, '')
  if (h === 'check') return 'safety'
  if (h === 'create') return 'onboarding'
  return 'discover'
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
  const [introSeen, setIntroSeen] = useState(false)
  const [clone, buildMs] = useMemo(() => {
    const t0 = performance.now()
    const c = buildClone(profile)
    detectDetails(profile)
    return [c, performance.now() - t0] as const
  }, [profile])
  const fixed = useMemo(() => new Set(fixedArr), [fixedArr])

  const go = useCallback((s: Screen) => {
    setScreen(s)
    const hash = s === 'safety' ? '#/check' : s === 'discover' ? '#/' : `#/${s}`
    if (location.hash !== hash) history.replaceState(null, '', hash)
  }, [])

  const toggleFix = useCallback((k: DetailKind) => {
    setFixedArr((a) => (a.includes(k) ? a.filter((x) => x !== k) : [...a, k]))
  }, [])

  const startOver = useCallback((p?: Profile) => {
    setProfile((old) => {
      if (p && old.photo !== p.photo && old.photo.startsWith('blob:')) URL.revokeObjectURL(old.photo)
      return p ?? SAMPLE_PROFILE
    })
    setDeckIndex(0)
    setMatched(false)
    setChat([])
    setBeat(0)
    setRevealed(false)
    setFixedArr([])
    setScreen('discover')
    history.replaceState(null, '', '#/')
  }, [])

  // Demo shortcuts for judges and tests: ?skip=chat | reveal | report
  useEffect(() => {
    const hash = location.hash.replace(/^#\/?/, '')
    const skip = new URLSearchParams(location.search).get('skip') || (['chat', 'reveal', 'backstage', 'report'].includes(hash) ? hash : null)
    if (!skip) return
    setIntroSeen(true)
    setDeckIndex(99)
    setMatched(true)
    if (skip === 'chat') go('chat')
    if (skip === 'reveal' || skip === 'report' || skip === 'backstage') {
      setBeat(4)
      setRevealed(true)
      go(skip)
    }
  }, [go])

  let wrong = 0
  if (screen === 'discover') wrong = deckIndex >= 6 ? 2 : deckIndex >= 4 ? 1 : 0
  if (screen === 'chat' || screen === 'chats') wrong = revealed ? 0 : matched ? BEATS[Math.min(beat, BEATS.length - 1)].wrong : 0
  if (screen === 'reveal') wrong = 5

  const store: Store = {
    profile, clone, buildMs, screen, go, deckIndex, setDeckIndex, matched, setMatched, chat, setChat,
    beat, setBeat, revealed, setRevealed, fixed, toggleFix, startOver, introSeen, setIntroSeen,
  }

  const showTabs = TAB_SCREENS.includes(screen)
  const unread = matched && !revealed && chat.length === 0

  return (
    <Ctx.Provider value={store}>
      <div className="stage">
        <aside className="aside">
          <h1>Unmatch</h1>
          <p>Romance scammers build the perfect match out of what you post. Swipe as usual, and meet the one they would build for you.</p>
          <p className="small">A Kiroween 2026 entry for anyone dating online, and the people who worry about them. Best on a phone. Your photo never leaves this device.</p>
        </aside>
        <main className={`device${screen === 'report' ? ' paper' : ''}${screen === 'backstage' ? ' console' : ''}`} data-wrong={wrong} data-haunt={haunt}>
          {screen === 'discover' && <Discover />}
          {screen === 'chats' && <Chats />}
          {screen === 'safety' && <Check />}
          {screen === 'profile' && <ProfileScreen />}
          {screen === 'onboarding' && <Onboarding />}
          {screen === 'chat' && <Chat />}
          {screen === 'reveal' && <Reveal />}
          {screen === 'backstage' && <Backstage />}
          {screen === 'report' && <Report />}
          {showTabs && <TabBar current={screen} onGo={go} unread={unread} />}
        </main>
      </div>
    </Ctx.Provider>
  )
}
