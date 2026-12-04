import { useMemo } from 'react'
import { useStore } from '../lib/store'
import { dayKey, dayTotals, mealKcal, clock, prettyDay, mealTime } from '../lib/day'
import { cellar } from '../lib/feast'
import { ledgerLines } from '../lib/ledger'
import { Jar } from '../components/Jar'
import { Morsel } from '../components/Morsel'
import { aliveState } from '../lib/alive'
import { fullnessWord } from '../lib/care'
import { BittenThumb } from '../components/BittenThumb'
import { copy } from '../copy'
import './History.css'

function tilt(day: string) {
  let h = 0
  for (const c of day) h = (h * 33 + c.charCodeAt(0)) >>> 0
  return ((h % 5) - 2) * 1.6
}

function initial(key: string) {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'narrow' })
}

export function History({ onOpenMeal }: { onOpenMeal: (mealId: string) => void }) {
  const s = useStore()
  const today = dayKey(s.now)
  const hide = s.settings.hideNumbers
  const target = s.settings.targetKcal

  const shelves = useMemo(() => {
    const jars = cellar(today, s.photos, s.meals, 28)
    return [0, 1, 2, 3].map((i) => jars.slice(i * 7, i * 7 + 7))
  }, [s.photos, s.meals, today])

  const alive = aliveState({ now: s.now, photos: s.photos, meals: s.meals, offences: s.hunger.offences })

  const note = useMemo(() => {
    const lines = ledgerLines(s.meals, s.now, s.hunger.offences, s.photos)
    return lines.find((l) => l.tone === 'blank') ?? lines.find((l) => l.id === 'return') ?? lines.find((l) => l.id === 'when') ?? null
  }, [s.meals, s.now, s.hunger.offences, s.photos])

  const days = useMemo(() => {
    const keys = [...new Set(s.meals.map((m) => m.day))].sort().reverse()
    return keys.map((day) => ({
      day,
      meals: s.meals.filter((m) => m.day === day).sort((a, b) => mealTime(a) - mealTime(b)),
    }))
  }, [s.meals])

  return (
    <main className="screen history">
      <header className="top cellar-top">
        <div>
          <h1>{copy.historyTitle}</h1>
          <p className="muted">{copy.historySub}</p>
          {alive.next && <p className="cellar-next">{alive.next}</p>}
          {alive.insight && <p className="cellar-note">{alive.insight}</p>}
          {note && <p className={`cellar-note${note.tone === 'blank' ? ' blank' : ''}`}>{note.text}</p>}
        </div>
        <Morsel pose={alive.pose} mood={s.hunger.mood} size={96} />
      </header>

      {days.length === 0 ? (
        <section className="card empty">
          <p>{copy.historyEmpty}</p>
        </section>
      ) : (
        <>
          <section className="cellar" aria-label="Jars for the last four weeks">
            {shelves.map((row, ri) => (
              <ul className="shelf" key={ri}>
                {row.map((j) => {
                  const state = j.empty ? copy.jar.empty : j.sealed ? copy.jar.sealed : copy.jar.open
                  const label = `${prettyDay(j.day, today)}: ${state}${j.cravingMet && !j.empty ? `, ${copy.jar.craving}` : ''}`
                  const jump = () => document.getElementById(`day-${j.day}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                  return (
                    <li key={j.day} className={`shelf-slot${j.day === today ? ' today' : ''}`}>
                      <button type="button" className="shelf-jar" aria-label={label} disabled={j.meals.length === 0} onClick={jump} style={j.empty ? undefined : { rotate: `${tilt(j.day)}deg` }}>
                        <Jar jar={j} size={40} />
                      </button>
                      <span className="shelf-date" aria-hidden="true">
                        {initial(j.day)}
                        <b>{Number(j.day.slice(8))}</b>
                      </span>
                    </li>
                  )
                })}
              </ul>
            ))}
            <p className="cellar-legend">
              <span><i className="lg lg-sealed" />Sealed: every plate fed</span>
              <span><i className="lg lg-open" />Open: a plate is waiting</span>
              <span><i className="lg lg-star" />Craving fed</span>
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
