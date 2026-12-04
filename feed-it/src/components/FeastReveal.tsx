import { useEffect, useRef } from 'react'
import { useStore } from '../lib/store'
import { jarFor, cravingFor } from '../lib/feast'
import { clock, dayKey, mealKcal, shiftDay } from '../lib/day'
import { SMALL_HONEST_KCAL } from '../lib/alive'
import { Jar, strongest } from './Jar'
import { Morsel } from './Morsel'
import { copy } from '../copy'

function weekday(day: string) {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'long' })
}

/**
 * The morning after. The first open after midnight shows yesterday's jar being sealed (or left
 * open for a plate still waiting), one line about what Morsel tasted, and tonight's craving.
 * One tap and it's gone; it never comes back for the same day.
 */
export function FeastReveal({ day, onDone, onFeed }: { day: string; onDone: () => void; onFeed: (photoId: string) => void }) {
  const s = useStore()
  const jar = jarFor(day, s.photos, s.meals)
  const today = dayKey(s.now)
  const craving = cravingFor(today, s.meals)
  const waiting = jar.photos.filter((p) => !p.mealId)
  const best = strongest(jar)
  const dayKcal = jar.meals.reduce((sum, m) => sum + mealKcal(m), 0)
  const pose = !jar.sealed ? 'open' : dayKcal > 0 && dayKcal < SMALL_HONEST_KCAL ? 'kind' : 'proud'
  const btn = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    btn.current?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onDone()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onDone])

  return (
    <div className="feast" role="dialog" aria-modal="true" aria-labelledby="feast-title">
      <div className="feast-card">
        <p className="feast-eyebrow">{day === shiftDay(today, -1) ? copy.feast.eyebrow : copy.feast.eyebrowAway}</p>
        <h2 id="feast-title">{copy.feast.title(weekday(day))}</h2>
        <div className={`feast-stage${jar.sealed ? ' is-sealed' : ' is-open'}`}>
          <div className="feast-jar">
            <Jar jar={jar} size={132} eyes label={`${weekday(day)}'s jar, ${jar.sealed ? copy.jar.sealed : copy.jar.open}`} />
          </div>
          <div className="feast-morsel" aria-hidden="true">
            <Morsel pose={pose} mood="content" size={120} />
          </div>
        </div>
        <p className="feast-line">
          {jar.sealed
            ? copy.feast.sealed(jar.fed)
            : waiting.length === 1
              ? copy.feast.open(clock(waiting[0].takenAt))
              : copy.feast.openMany(waiting.length)}{' '}
          {copy.feast.tasted[best]}
          {jar.cravingMet ? ` ${copy.feast.cravingWas}` : ''}
        </p>
        <p className="feast-craving">
          <span>{copy.feast.today}</span> <strong>{copy.craving[craving]}</strong>
        </p>
        <div className="feast-actions">
          {waiting.length > 0 && (
            <button className="btn primary big" onClick={() => onFeed(waiting[0].id)}>
              {copy.feast.feedLate(clock(waiting[0].takenAt))}
            </button>
          )}
          <button ref={btn} className={`btn big${waiting.length ? '' : ' primary'}`} onClick={onDone}>
            {copy.feast.go}
          </button>
        </div>
      </div>
    </div>
  )
}
