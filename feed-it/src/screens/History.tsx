import { useMemo } from 'react'
import { useStore } from '../lib/store'
import { dayKey, dayTotals, mealKcal, clock, prettyDay, shiftDay, mealTime } from '../lib/day'
import { computeBalance } from '../lib/balance'
import { fullnessWord } from '../lib/care'
import { BittenThumb } from '../components/BittenThumb'
import { copy } from '../copy'
import './History.css'

const AXES = ['veg', 'protein', 'fibre', 'variety'] as const

function initial(key: string) {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'narrow' })
}

export function History({ onOpenMeal }: { onOpenMeal: (mealId: string) => void }) {
  const s = useStore()
  const today = dayKey(s.now)
  const hide = s.settings.hideNumbers
  const target = s.settings.targetKcal

  const week = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => shiftDay(today, i - 6)).map((day) => {
        const meals = s.meals.filter((m) => m.day === day)
        return {
          day,
          count: meals.length,
          kcal: dayTotals(s.meals, day).kcal,
          balance: computeBalance(meals.flatMap((m) => m.items)),
        }
      }),
    [s.meals, today],
  )

  const days = useMemo(() => {
    const keys = [...new Set(s.meals.map((m) => m.day))].sort().reverse()
    return keys.map((day) => ({
      day,
      meals: s.meals.filter((m) => m.day === day).sort((a, b) => mealTime(a) - mealTime(b)),
    }))
  }, [s.meals])

  return (
    <main className="screen history">
      <header className="top">
        <h1>{copy.historyTitle}</h1>
      </header>

      {days.length === 0 ? (
        <section className="card empty">
          <p>{copy.historyEmpty}</p>
        </section>
      ) : (
        <>
          <section className="card week">
            <ul className="week-cols" aria-label="Last 7 days">
              {week.map((w) => {
                // The target sits at 80% of the track; a bigger day just fills to the top.
                const h = Math.min(100, (w.kcal / target) * 80)
                const summary = !w.count
                  ? 'nothing logged'
                  : hide
                    ? fullnessWord(w.kcal, target)
                    : `${w.kcal.toLocaleString()} kcal`
                const filled = AXES.filter((k) => w.balance[k] >= 0.5)
                const label = `${prettyDay(w.day, today)}: ${summary}${
                  w.count ? `, ${filled.length} of 4 balance dots filled` : ''
                }`
                const jump = () => document.getElementById(`day-${w.day}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                return (
                  <li key={w.day} className={`week-col${w.day === today ? ' today' : ''}${hide ? ' no-bar' : ''}`}>
                    <button type="button" className="week-hit" aria-label={label} disabled={!w.count} onClick={jump} />
                    {!hide && (
                      <div className="week-track" aria-hidden="true">
                        <i style={{ height: `${h}%` }} />
                        <span className="week-line" />
                      </div>
                    )}
                    <div className="week-dots" aria-hidden="true">
                      {AXES.map((k) => (
                        <span key={k} className={w.balance[k] >= 0.5 ? 'on' : ''} />
                      ))}
                    </div>
                    <span className="week-initial" aria-hidden="true">{initial(w.day)}</span>
                  </li>
                )
              })}
            </ul>
            <p className="week-legend" aria-hidden="true">
              Four dots per day, reading across: {AXES.map((k) => copy.balanceAxes[k].toLowerCase()).join(', ')}. Filled means plenty that day.
            </p>
          </section>

          {days.map(({ day, meals }) => {
            const total = dayTotals(meals, day).kcal
            return (
              <section className="card day" key={day} id={`day-${day}`}>
                <div className="day-head">
                  <h3>{prettyDay(day, today)}</h3>
                  <span className="day-total">{hide ? fullnessWord(total, target) : `${total.toLocaleString()} kcal`}</span>
                </div>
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
            )
          })}
        </>
      )}
    </main>
  )
}
