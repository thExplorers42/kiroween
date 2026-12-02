import { useEffect, useRef, useState } from 'react'
import { StoreProvider, useStore } from './lib/store'
import { Today } from './screens/Today'
import { Larder } from './screens/Larder'
import { History } from './screens/History'
import { Settings } from './screens/Settings'
import { Review } from './screens/Review'
import { Onboarding } from './screens/Onboarding'
import { FeedSheet } from './components/FeedSheet'
import type { FeedingEvent } from './components/EatAnimation'
import { getBlob } from './lib/db'
import { cachedObjectURL } from './lib/image'
import { copy } from './copy'
import { useHaunt } from './lib/haunt'

type Tab = 'today' | 'larder' | 'history' | 'settings'

const TABS: { id: Tab; label: string; icon: JSX.Element }[] = [
  {
    id: 'today',
    label: 'Morsel',
    icon: <path d="M12 4c4.4 0 7 3.2 7 7.4 0 4.6-3 7.6-7 7.6s-7-3-7-7.6C5 7.2 7.6 4 12 4zM9.5 11h.01M14.5 11h.01M9.5 15c1.5 1 3.5 1 5 0" />,
  },
  {
    id: 'larder',
    label: 'Larder',
    icon: <path d="M4 5h7v7H4zM13 5h7v7h-7zM4 14h7v5H4zM13 14h7v5h-7z" />,
  },
  {
    id: 'history',
    label: 'History',
    icon: <path d="M12 7v5l3 2M4.5 12a7.5 7.5 0 1 0 2.2-5.3L4.5 9M4.5 5v4h4" />,
  },
  {
    id: 'settings',
    label: 'Settings',
    icon: <path d="M5 7h14M5 12h14M5 17h14M9 5v4M15 10v4M8 15v4" />,
  },
]

function useWide() {
  const q = '(min-width: 980px)'
  const [wide, setWide] = useState(() => window.matchMedia?.(q).matches ?? false)
  useEffect(() => {
    const mq = window.matchMedia?.(q)
    const f = () => setWide(mq.matches)
    mq?.addEventListener('change', f)
    return () => mq?.removeEventListener('change', f)
  }, [])
  return wide
}

function Shell() {
  const s = useStore()
  const [tab, setTab] = useState<Tab>('today')
  const [review, setReview] = useState<{ photoId?: string; mealId?: string; browsing?: boolean } | null>(null)
  const [sheet, setSheet] = useState(false)
  const [feeding, setFeeding] = useState<FeedingEvent | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [spitting, setSpitting] = useState(false)
  const haunt = useHaunt()
  const reduced = haunt !== 'full'
  const wide = useWide()
  const prevLevel = useRef(s.hunger.level)

  useEffect(() => {
    document.documentElement.classList.toggle('reduce-motion', reduced)
    document.documentElement.dataset.haunt = haunt
  }, [reduced, haunt])

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [tab])

  // Healing: when hunger drops, Morsel spits the photos back out.
  useEffect(() => {
    if (s.hunger.level < prevLevel.current && s.ready) {
      setSpitting(true)
      setToast(copy.healed)
      window.setTimeout(() => setSpitting(false), 1400)
      window.setTimeout(() => setToast(null), 3200)
    }
    prevLevel.current = s.hunger.level
  }, [s.hunger.level, s.ready])

  if (!s.ready) {
    return (
      <div className="boot" aria-busy="true">
        <span className="wordmark">Feed&nbsp;It</span>
      </div>
    )
  }

  if (!s.settings.onboarded) return <Onboarding />

  const openPhoto = (photoId: string) => {
    const p = s.photos.find((x) => x.id === photoId)
    setReview(p?.mealId ? { photoId, mealId: p.mealId } : { photoId })
  }

  return (
    <div className={`app${wide ? ' wide' : ''}`}>
      {!s.storageOk && (
        <p className="storage-warn" role="alert">
          {copy.errors.storage}
        </p>
      )}
      <div className="view" hidden={!!review}>
        {tab === 'today' && (
          <Today
            feeding={feeding}
            onFed={() => setFeeding(null)}
            onOpenPhoto={openPhoto}
            onOpenMeal={(mealId) => setReview({ mealId })}
            onFeed={() => setSheet(true)}
            reduced={reduced}
            spitting={spitting}
          />
        )}
        {tab === 'today' && wide && (
          <aside className="side-larder" aria-label="Larder">
            <Larder onOpenPhoto={openPhoto} embedded />
          </aside>
        )}
        {tab === 'larder' && <Larder onOpenPhoto={openPhoto} />}
        {tab === 'history' && <History onOpenMeal={(mealId) => setReview({ mealId })} />}
        {tab === 'settings' && <Settings />}

        <nav className="tabbar" aria-label="Main">
          {TABS.slice(0, 2).map((t) => (
            <TabButton key={t.id} t={t} active={tab === t.id} onClick={() => setTab(t.id)} badge={t.id === 'larder' ? Object.keys(s.hunger.bites).length : 0} />
          ))}
          <button className="fab" onClick={() => setSheet(true)} aria-label={copy.feed}>
            <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
              <path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h1.6l1.3-2h5.2l1.3 2h1.6A2.5 2.5 0 0 1 20 8.5v8A2.5 2.5 0 0 1 17.5 19h-11A2.5 2.5 0 0 1 4 16.5z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
              <circle cx="12" cy="12.5" r="3.4" fill="none" stroke="currentColor" strokeWidth="1.8" />
            </svg>
            <span>{copy.feed}</span>
          </button>
          {TABS.slice(2).map((t) => (
            <TabButton key={t.id} t={t} active={tab === t.id} onClick={() => setTab(t.id)} />
          ))}
        </nav>
      </div>

      {sheet && (
        <FeedSheet
          onClose={() => setSheet(false)}
          onPhoto={(photoId, sample) => {
            setSheet(false)
            setReview({ photoId, browsing: sample })
          }}
        />
      )}

      {review && (
        <Review
          key={`${review.photoId}-${review.mealId}`}
          photoId={review.photoId}
          mealId={review.mealId}
          browsingSample={!!review.browsing}
          onClose={() => setReview(null)}
          onLogged={async (meal) => {
            setReview(null)
            setTab('today')
            const p = s.photos.find((x) => x.id === meal.photoId)
            let src = p?.src
            if (p && !src) {
              const b = await getBlob(p.id)
              if (b) src = cachedObjectURL(p.id, b)
            }
            setFeeding({ key: meal.id + Date.now(), src, aspect: p?.aspect ?? 1, items: meal.items })
            window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' })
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
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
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
