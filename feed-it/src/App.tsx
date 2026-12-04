import { useCallback, useEffect, useRef, useState } from 'react'
import { StoreProvider, useStore } from './lib/store'
import { Home } from './screens/Home'
import { Larder } from './screens/Larder'
import { History } from './screens/History'
import { Settings } from './screens/Settings'
import { Review } from './screens/Review'
import type { FeedingEvent } from './components/EatAnimation'
import { getBlob } from './lib/db'
import { cachedObjectURL } from './lib/image'
import { copy } from './copy'
import { useHaunt } from './lib/haunt'
import { FeastReveal } from './components/FeastReveal'
import { cravingFor, cravingMet, pendingFeast } from './lib/feast'
import { dayKey } from './lib/day'
import { useWhispers } from './lib/whisper'

type Tab = 'today' | 'larder' | 'history' | 'settings'

const TABS: { id: Tab; label: string; icon: JSX.Element }[] = [
  {
    id: 'today',
    label: 'Camera',
    icon: (
      <>
        <path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h1.6l1.3-2h5.2l1.3 2h1.6A2.5 2.5 0 0 1 20 8.5v8A2.5 2.5 0 0 1 17.5 19h-11A2.5 2.5 0 0 1 4 16.5z" />
        <circle cx="12" cy="12.5" r="3.4" />
      </>
    ),
  },
  {
    id: 'larder',
    label: 'Photos',
    icon: <path d="M4 5h7v7H4zM13 5h7v7h-7zM4 14h7v5H4zM13 14h7v5h-7z" />,
  },
  {
    id: 'history',
    label: 'Cellar',
    icon: (
      <>
        <path d="M7 6h10M8 6v2.2C6.2 9 5.5 10.4 5.5 12.5V18a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-5.5c0-2.1-.7-3.5-2.5-4.3V6" />
        <path d="M5.5 13.5h13" />
      </>
    ),
  },
  {
    id: 'settings',
    label: 'Settings',
    icon: <path d="M5 7h14M5 12h14M5 17h14M9 5v4M15 10v4M8 15v4" />,
  },
]

function useWide() {
  const q = '(min-width: 1000px)'
  const [wide, setWide] = useState(() => window.matchMedia?.(q).matches ?? false)
  useEffect(() => {
    const mq = window.matchMedia?.(q)
    const f = () => setWide(mq.matches)
    mq?.addEventListener('change', f)
    return () => mq?.removeEventListener('change', f)
  }, [])
  return wide
}

interface ReviewState {
  photoId?: string
  mealId?: string
  browsing?: boolean
}

function Shell() {
  const s = useStore()
  const [tab, setTabState] = useState<Tab>('today')
  const [review, setReview] = useState<ReviewState | null>(null)
  const [feeding, setFeeding] = useState<FeedingEvent | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [spitting, setSpitting] = useState(false)
  const whispers = useWhispers(s.ready, s.photos, s.meals)
  const haunt = useHaunt()
  const reduced = haunt !== 'full'
  const wide = useWide()
  const viewRef = useRef<HTMLDivElement>(null)
  const prevLevel = useRef(s.hunger.level)
  const reviewRef = useRef(review)
  reviewRef.current = review
  const storeRef = useRef(s)
  storeRef.current = s

  useEffect(() => {
    document.documentElement.classList.toggle('reduce-motion', reduced)
    document.documentElement.dataset.haunt = haunt
  }, [reduced, haunt])

  useEffect(() => {
    viewRef.current?.scrollTo(0, 0)
  }, [tab])

  // The phone's back button closes the review sheet instead of leaving the app.
  useEffect(() => {
    // A refresh drops the open sheet; start from a clean entry for the camera tab.
    if (history.state?.feedit !== 'tab') history.replaceState({ feedit: 'tab', tab: 'today' }, '')
    else setTabState(history.state.tab as Tab)
    const onPop = (e: PopStateEvent) => {
      const r = reviewRef.current
      if (!r) {
        if (landOnToday.current) {
          // Just fed from another tab: show Morsel eating on the camera tab.
          landOnToday.current = false
          history.replaceState({ feedit: 'tab', tab: 'today' }, '')
          setTabState('today')
          return
        }
        // Back between tabs, so the phone's back gesture never drops you out of the app.
        setTabState((e.state?.feedit === 'tab' ? e.state.tab : 'today') as Tab)
        return
      }
      // A borrowed plate you backed out of goes back, so it never sits unfed.
      const p = storeRef.current.photos.find((x) => x.id === r.photoId)
      if (r.browsing && p && !p.mealId) storeRef.current.deletePhoto(p.id)
      setReview(null)
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])
  const tabRef = useRef(tab)
  tabRef.current = tab
  const landOnToday = useRef(false)
  const setTab = useCallback((t: Tab) => {
    if (tabRef.current === t) return
    history.pushState({ feedit: 'tab', tab: t }, '')
    tabRef.current = t
    setTabState(t)
  }, [])
  const openReview = useCallback((r: ReviewState) => {
    if (history.state?.feedit !== 'review') history.pushState({ feedit: 'review' }, '')
    setReview(r)
  }, [])
  const closeReview = useCallback(() => {
    reviewRef.current = null
    setReview(null)
    if (history.state?.feedit === 'review') history.back()
  }, [])

  // Healing: when hunger drops, Morsel hands the photos back.
  useEffect(() => {
    if (s.hunger.level < prevLevel.current && s.ready) {
      setSpitting(true)
      setToast(copy.healed)
      window.setTimeout(() => setSpitting(false), 1400)
      window.setTimeout(() => setToast(null), 3200)
    }
    prevLevel.current = s.hunger.level
  }, [s.hunger.level, s.ready])

  // A craving answered: one toast, once, when today's craving flips to fed.
  const today = dayKey(s.now)
  const craved = s.ready && cravingMet(cravingFor(today, s.meals), today, s.meals)
  const prevCraved = useRef<{ day: string; met: boolean } | null>(null)
  useEffect(() => {
    if (!s.ready) return
    const p = prevCraved.current
    const justLogged = s.meals.some((m) => m.day === today && s.now - m.loggedAt < 90_000)
    prevCraved.current = { day: today, met: craved }
    if (!(p && p.day === today && !p.met && craved && justLogged)) return
    const show = window.setTimeout(() => setToast(copy.cravingFedToast), 2600)
    const hide = window.setTimeout(() => setToast((t) => (t === copy.cravingFedToast ? null : t)), 6200)
    return () => {
      clearTimeout(show)
      clearTimeout(hide)
    }
  }, [craved, today, s.ready])

  if (!s.ready) {
    return (
      <div className="boot" aria-busy="true">
        <span className="wordmark">
          Feed <i>It</i>
        </span>
      </div>
    )
  }

  const openPhoto = (photoId: string) => {
    const p = s.photos.find((x) => x.id === photoId)
    openReview(p?.mealId ? { photoId, mealId: p.mealId } : { photoId })
  }
  const bitten = Object.keys(s.hunger.bites).length
  const pending = pendingFeast(s.settings.lastFeastSeen, today, s.photos, s.meals)

  return (
    <div className={`app${wide ? ' wide' : ''} tab-${tab}`}>
      {!s.storageOk && (
        <p className="storage-warn" role="alert">
          {copy.errors.storage}
        </p>
      )}
      <div className="view" hidden={!!review} ref={viewRef}>
        {tab === 'today' && (
          <Home
            feeding={feeding}
            onFed={() => setFeeding(null)}
            onOpenPhoto={openPhoto}
            onOpenMeal={(mealId) => openReview({ mealId })}
            onNewPhoto={(photoId, sample) => openReview({ photoId, browsing: sample })}
            paused={!!review}
            reduced={reduced}
            spitting={spitting}
            wide={wide}
            whispers={whispers}
          />
        )}
        {tab === 'larder' && <Larder onOpenPhoto={openPhoto} />}
        {tab === 'history' && <History onOpenMeal={(mealId) => openReview({ mealId })} />}
        {tab === 'settings' && <Settings whispers={whispers} />}

        <nav className="tabbar" aria-label="Main">
          {TABS.map((t) => (
            <TabButton key={t.id} t={t} active={tab === t.id} onClick={() => setTab(t.id)} badge={t.id === 'larder' ? bitten : 0} />
          ))}
        </nav>
      </div>

      {review && (
        <Review
          key={`${review.photoId}-${review.mealId}`}
          photoId={review.photoId}
          mealId={review.mealId}
          browsingSample={!!review.browsing}
          onClose={closeReview}
          onLogged={async (meal) => {
            const viaBack = history.state?.feedit === 'review'
            closeReview()
            if (tabRef.current !== 'today') {
              if (viaBack) landOnToday.current = true
              else history.replaceState({ feedit: 'tab', tab: 'today' }, '')
              setTabState('today')
            }
            const p = s.photos.find((x) => x.id === meal.photoId)
            let src = p?.src
            if (p && !src) {
              const b = await getBlob(p.id)
              if (b) src = cachedObjectURL(p.id, b)
            }
            setFeeding({ key: meal.id + Date.now(), src, aspect: p?.aspect ?? 1, items: meal.items })
            requestAnimationFrame(() => viewRef.current?.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' }))
          }}
        />
      )}

      {!review && !feeding && pending && (
        <FeastReveal
          day={pending}
          onDone={() => s.markFeastSeen(pending)}
          onFeed={(photoId) => {
            s.markFeastSeen(pending)
            openPhoto(photoId)
          }}
        />
      )}

      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  )
}

function TabButton({ t, active, onClick, badge = 0 }: { t: (typeof TABS)[number]; active: boolean; onClick: () => void; badge?: number }) {
  return (
    <button className={`tab${active ? ' on' : ''}`} onClick={onClick} aria-current={active ? 'page' : undefined}>
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        {t.icon}
      </svg>
      <span>{t.label}</span>
      {badge > 0 && (
        <b className="badge" aria-label={`${badge} ${badge === 1 ? 'photo' : 'photos'} bitten`}>
          {badge}
        </b>
      )}
    </button>
  )
}

export default function App() {
  return (
    <StoreProvider>
      <Shell />
    </StoreProvider>
  )
}
