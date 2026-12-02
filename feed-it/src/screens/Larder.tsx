import { useStore } from '../lib/store'
import { prettyDay, dayKey } from '../lib/day'
import { BittenThumb } from '../components/BittenThumb'
import { Morsel } from '../components/Morsel'
import { copy } from '../copy'

/** The gallery. Where Morsel snacks when it's hungry. */
export function Larder({ onOpenPhoto }: { onOpenPhoto: (photoId: string) => void }) {
  const s = useStore()
  const today = dayKey(s.now)
  const photos = [...s.photos].sort((a, b) => b.takenAt - a.takenAt)
  const offending = new Set(s.hunger.offences.map((o) => o.photoId))
  const bitten = Object.keys(s.hunger.bites).length
  const byDay = new Map<string, typeof photos>()
  for (const p of photos) byDay.set(p.day, [...(byDay.get(p.day) ?? []), p])

  return (
    <main className="screen larder">
      <header className="top">
        <div>
          <h1>{copy.larderTitle}</h1>
          <p className="muted">{copy.larderSub}</p>
        </div>
      </header>

      {bitten > 0 && (
        <section className={`card raid level-${s.hunger.level}`} role="status">
          <div className="raid-morsel" aria-hidden="true">
            <Morsel mood={s.hunger.mood} balance={{ veg: 0, protein: 0, fibre: 0, variety: 0, groups: [] }} size={74} look={-0.6} chewing />
          </div>
          <div>
            <h3>
              Morsel is chewing on {bitten} photo{bitten === 1 ? '' : 's'}.
            </h3>
            <p className="muted">
              {s.hunger.offences.length === 1 ? 'One plate it saw never reached the log.' : `${s.hunger.offences.length} plates never reached the log, or were logged much smaller.`} Log honestly and it spits them back out.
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
                const status = offending.has(p.id) ? 'Not logged yet' : p.released ? 'Let go' : p.mealId ? 'Fed to Morsel' : 'Waiting to be logged'
                return (
                  <li key={p.id} className={`${offending.has(p.id) ? 'is-offence' : ''}${p.released ? ' is-released' : ''}`}>
                    <BittenThumb
                      photo={p}
                      stage={stage}
                      eyed={offending.has(p.id)}
                      onClick={() => onOpenPhoto(p.id)}
                      label={`${status}${stage ? `, bitten (${stage === 3 ? 'eaten' : `${stage} bite${stage > 1 ? 's' : ''}`})` : ''}. Open.`}
                    />
                    {offending.has(p.id) && <span className="tag">Unfed</span>}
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
