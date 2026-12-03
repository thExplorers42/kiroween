import { ledgerLines } from '../lib/ledger'
import type { Meal, Offence, Photo } from '../lib/types'
import { copy } from '../copy'

export function Record({ meals, photos, now, offences }: { meals: Meal[]; photos: Photo[]; now: number; offences: Offence[] }) {
  const lines = ledgerLines(meals, now, offences, photos)
  if (lines.length === 0) return null
  return (
    <section className="card record" aria-label={copy.recordTitle}>
      <h3>{copy.recordTitle}</h3>
      <p className="habit">{copy.recordHabit}</p>
      <ul>
        {lines.map((l) => (
          <li key={l.id} className={l.tone}>
            {l.text}
          </li>
        ))}
      </ul>
    </section>
  )
}
