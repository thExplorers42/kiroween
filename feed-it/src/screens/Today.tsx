import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../lib/store'
import { dayKey, dayTotals, mealKcal, clock, mealTime } from '../lib/day'
import { computeBalance, nextCraving } from '../lib/balance'
import { fullnessWord, shouldShowCare } from '../lib/care'
import { Morsel } from '../components/Morsel'
import { BittenThumb } from '../components/BittenThumb'
import { EatAnimation, type FeedingEvent } from '../components/EatAnimation'
import { CareNote } from '../components/CareNote'
import { copy, moodLine } from '../copy'
import type { Mood } from '../lib/types'

interface Props {
  feeding: FeedingEvent | null
  onFed: () => void
  onOpenPhoto: (photoId: string) => void
  onOpenMeal: (mealId: string) => void
  onFeed: () => void
  reduced: boolean
  spitting: boolean
}

export function Today({ feeding, onFed, onOpenPhoto, onOpenMeal, onFeed, reduced, spitting }: Props) {
  const s = useStore()
  const today = dayKey(s.now)
  const meals = s.meals.filter((m) => m.day === today).sort((a, b) => mealTime(a) - mealTime(b))
  const hide = s.settings.hideNumbers
  const [bites, setBites] = useState(0)
  // While eating, Morsel's balance grows bite by bite.
  const shownItems = useMemo(() => {
    const all = meals.flatMap((m) => m.items)
    if (!feeding) return all
    const pending = new Set(feeding.items.slice(bites).map((i) => i.id))
    return all.filter((i) => !pending.has(i.id))
  }, [meals, feeding, bites])
  const balance = computeBalance(shownItems)
  const totals = dayTotals(meals, today)
  const craving = nextCraving(balance)
  const showCare = shouldShowCare(s.meals, s.settings, s.now)
  const offences = s.hunger.offences
  // Before the first plate there is nothing to be peckish about.
  const mood = feeding ? 'full' : firstRunMood(s.hunger.mood, s.meals.length + s.photos.length)
  const firstRun = s.meals.length === 0 && s.photos.length === 0
  const [title, sub] = firstRun && !feeding ? [copy.firstRunTitle, copy.firstRunBody] : moodLine(
    mood,
    offences.filter((o) => o.kind === 'unlogged').length,
    offences.filter((o) => o.kind === 'underlogged').length,
  )

  const hero = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState({ w: 360, h: 330 })
  useLayoutEffect(() => {
    const el = hero.current
    if (!el) return
    const ro = new ResizeObserver(() => setBox({ w: el.clientWidth, h: el.clientHeight }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const morselSize = Math.min(230, box.w * 0.62)
  const mouth = { x: box.w / 2, y: box.h - morselSize + morselSize * 0.7 }
  const chewing = !!feeding && bites > 0

  return (
    <main className="screen today">
      <header className="top">
        <div>
          <p className="eyebrow">{new Date(s.now).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</p>
          <h1 className="wordmark">Feed&nbsp;It</h1>
        </div>
      </header>

      {showCare && <CareNote />}

      <section className={`hero mood-${mood}${spitting ? ' spitting' : ''}`} ref={hero} aria-live="polite">
        <div className="hero-candle" aria-hidden="true" />
        <div className="hero-creature" style={{ width: morselSize, height: morselSize }}>
          <Morsel
            mood={mood}
            balance={balance}
            chewing={chewing}
            mouthOpen={!!feeding}
            size={morselSize}
            look={offences.length ? 0.8 : 0}
          />
        </div>
        {feeding && (
          <EatAnimation
            event={feeding}
            width={box.w}
            height={box.h}
            mouth={mouth}
            reduced={reduced}
            onBite={(i) => setBites(i + 1)}
            onDone={() => {
              setBites(0)
              onFed()
            }}
          />
        )}
      </section>

      <div className="mood-line">
        <h2>{feeding ? 'Nom.' : title}</h2>
        <p>{feeding ? `Morsel is eating your ${feeding.items.length === 1 ? 'plate' : `${feeding.items.length} items`}.` : sub}</p>
      </div>

      {offences.length > 0 && !feeding && (
        <section className="card offences" aria-label="Meals Morsel noticed">
          <h3>It noticed {offences.length === 1 ? 'a plate' : `${offences.length} plates`}</h3>
          <ul>
            {offences.map((o) => {
              const p = s.photos.find((x) => x.id === o.photoId)
              if (!p) return null
              return (
                <li key={o.photoId} className="offence">
                  <BittenThumb photo={p} eyed onClick={() => onOpenPhoto(p.id)} label="Open this photo" />
                  <div>
                    <p>{copy.offence[o.kind]}</p>
                    <span className="muted">{clock(p.takenAt)}{p.day !== today ? ', yesterday' : ''}</span>
                  </div>
                  <button className="btn small" onClick={() => onOpenPhoto(p.id)}>
                    {o.kind === 'unlogged' ? copy.fixUnlogged : copy.fixUnderlogged}
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      {meals.length === 0 && !feeding ? (
        <section className="card empty">
          <h3>{copy.todayEmptyTitle}</h3>
          <p>{copy.todayEmptyBody}</p>
          <button className="btn primary" onClick={onFeed}>
            {copy.feedSheetTitle}
          </button>
        </section>
      ) : (
        <>
          <section className="card fuel">
            <div className="fuel-head">
              <h3>{copy.targetLabel}</h3>
              <span>{hide ? fullnessWord(totals.kcal, s.settings.targetKcal) : `${totals.kcal.toLocaleString()} / ~${s.settings.targetKcal.toLocaleString()} kcal`}</span>
            </div>
            {!hide && (
              <div className="fuel-bar" role="img" aria-label={fullnessWord(totals.kcal, s.settings.targetKcal)}>
                <i style={{ width: `${Math.min(100, (totals.kcal / s.settings.targetKcal) * 100)}%` }} />
              </div>
            )}
            {!hide && (
              <p className="macros-line">
                Protein {totals.protein}g · Carbs {totals.carbs}g · Fat {totals.fat}g
              </p>
            )}
          </section>

          <section className="card balance">
            <h3>{copy.balanceTitle}</h3>
            <div className="meters">
              {(['veg', 'protein', 'fibre', 'variety'] as const).map((k) => (
                <div className="meter" key={k}>
                  <span>{copy.balanceAxes[k]}</span>
                  <div className="meter-track" role="progressbar" aria-label={copy.balanceAxes[k]} aria-valuenow={Math.round(balance[k] * 100)} aria-valuemin={0} aria-valuemax={100}>
                    <i className={`m-${k}`} style={{ width: `${Math.round(balance[k] * 100)}%` }} />
                  </div>
                </div>
              ))}
            </div>
            {craving && (
              <p className="craving">
                <span>{copy.wantsNext}</span> {craving}
              </p>
            )}
          </section>

          <section className="card meals">
            <h3>{copy.todayMeals}</h3>
            <ul>
              {meals.map((m) => {
                const p = s.photos.find((x) => x.id === m.photoId)
                return (
                  <li key={m.id}>
                    <button className="meal-row" onClick={() => onOpenMeal(m.id)}>
                      {p ? <BittenThumb photo={p} stage={s.hunger.bites[p.id] ?? 0} /> : <span className="thumb nophoto" aria-hidden="true">✶</span>}
                      <span className="meal-text">
                        <strong>{m.label}</strong>
                        <span className="muted">
                          {clock(mealTime(m))} · {m.items.map((i) => i.name.replace(/\s*\(.*?\)/g, '')).slice(0, 3).join(', ')}
                        </span>
                      </span>
                      {!hide && <span className="meal-kcal">{mealKcal(m)}</span>}
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        </>
      )}
    </main>
  )
}

function firstRunMood(mood: Mood, seen: number): Mood {
  return seen === 0 && mood === 'peckish' ? 'content' : mood
}
