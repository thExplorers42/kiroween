import { useStore } from '../lib/store'
import { prettyDay, dayKey, clock } from '../lib/day'
import { BittenThumb } from '../components/BittenThumb'
import { Morsel } from '../components/Morsel'
import { copy } from '../copy'
import type { FoodItem, Offence } from '../lib/types'

/** The gallery. Where Morsel snacks when it's hungry. */
export function Larder({ onOpenPhoto, embedded }: { onOpenPhoto: (photoId: string) => void; embedded?: boolean }) {
  const s = useStore()
  const today = dayKey(s.now)
  const photos = [...s.photos].sort((a, b) => b.takenAt - a.takenAt)
  const offending = new Set(s.hunger.offences.map((o) => o.photoId))
  const bitten = Object.keys(s.hunger.bites).length
  const byDay = new Map<string, typeof photos>()
  for (const p of photos) byDay.set(p.day, [...(byDay.get(p.day) ?? []), p])

  return (
    <main className={`screen larder${embedded ? ' embedded' : ''}`}>
      <header className="top">
        <div>
          <h1>{copy.larderTitle}</h1>
          <p className="muted">{copy.larderSub}</p>
        </div>
      </header>

      {bitten > 0 && (
        <section className={`card raid level-${s.hunger.level}`} role="status">
          <div className="raid-morsel" aria-hidden="true">
            <Morsel mood={s.hunger.mood} balance={{ veg: 0, protein: 0, fibre: 0, variety: 0, groups: [] }} size={96} look={-0.6} />
          </div>
          <div>
            <h3>
              Morsel is chewing on {bitten} photo{bitten === 1 ? '' : 's'}.
            </h3>
            <p className="muted">
              {raidLine(s.hunger.offences.map((o) => o.kind))} Feed it that plate and it hands them back.
            </p>
            <button className="btn small" onClick={() => onOpenPhoto(s.hunger.offences[0].photoId)}>
              Show me the plate
            </button>
          </div>
        </section>
      )}

      {photos.length === 0 ? (
        <section className="card empty">
          <p>{copy.larderEmpty}</p>
        </section>
      ) : (
        [...byDay.entries()].map(([day, list]) => (
          <section key={day} className="larder-day">
            <h2 className="eyebrow">{prettyDay(day, today)}</h2>
            <ul className="grid">
              {list.map((p) => {
                const stage = s.hunger.bites[p.id] ?? 0
                const meal = s.meals.find((m) => m.id === p.mealId)
                const what = meal ? `${meal.label}, ${meal.items.slice(0, 2).map((i) => i.name.replace(/\s*\(.*?\)/g, '')).join(' and ')}` : 'Photo'
                const offence = s.hunger.offences.find((o) => o.photoId === p.id)
                const declared = !offence && !!meal && declaredLess(p.analysis?.source === 'offline' ? undefined : p.analysis?.items, meal.estimateKcal)
                const status = offence ? (offence.kind === 'unlogged' ? 'not logged yet' : 'logged much smaller than it looked') : p.released ? 'let go' : p.mealId ? (declared ? 'fed to Morsel, you said you ate less than the photo showed' : 'fed to Morsel') : 'waiting to be logged'
                return (
                  <li key={p.id} className={`${offending.has(p.id) ? 'is-offence' : ''}${p.released ? ' is-released' : ''}`}>
                    <BittenThumb
                      photo={p}
                      stage={stage}
                      eyed={offending.has(p.id)}
                      onClick={() => onOpenPhoto(p.id)}
                      label={`${what} at ${clock(p.takenAt)}, ${status}${stage ? `, ${stage === 3 ? 'eaten by Morsel' : 'bitten by Morsel'}` : ''}. Open.`}
                    />
                    {offence ? (
                      <span className="tag">{offence.kind === 'unlogged' ? 'Not fed' : 'Saw more'}</span>
                    ) : p.released ? (
                      <span className="tag declared">Let go</span>
                    ) : !p.mealId ? (
                      <span className="tag declared">Not fed yet</span>
                    ) : (
                      meal &&
                      declaredLess(p.analysis?.source === 'offline' ? undefined : p.analysis?.items, meal.estimateKcal) && (
                        <span className="tag declared" title={copy.declaredHint}>
                          {copy.declaredTag}
                        </span>
                      )
                    )}
                  </li>
                )
              })}
            </ul>
          </section>
        ))
      )}
    </main>
  )
}

function raidLine(kinds: Offence['kind'][]): string {
  const un = kinds.filter((k) => k === 'unlogged').length
  const under = kinds.length - un
  const parts: string[] = []
  if (un) parts.push(un === 1 ? 'one plate it saw never reached the log' : `${un} plates it saw never reached the log`)
  if (under) parts.push(under === 1 ? 'one was logged much smaller than it looked' : `${under} were logged much smaller than they looked`)
  const t = parts.join(', and ')
  return `${t.charAt(0).toUpperCase()}${t.slice(1)}.`
}

/** The person declared a smaller portion (chips or removed items) than the model saw. Honest, and visible. */
function declaredLess(seen: FoodItem[] | undefined, declared: number | undefined): boolean {
  if (!seen?.length || declared == null) return false
  const total = seen.reduce((a, i) => a + (i.kcal || 0), 0)
  return total >= 150 && declared < total * 0.9
}
