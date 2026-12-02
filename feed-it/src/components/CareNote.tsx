import { useStore } from '../lib/store'
import { copy } from '../copy'
import { dayKey, shiftDay } from '../lib/day'

export function CareNote({ preview, onClose }: { preview?: boolean; onClose?: () => void }) {
  const s = useStore()
  const hideWeek = () => {
    if (!preview) s.updateSettings({ careDismissedUntil: shiftDay(dayKey(s.now), 6) })
    onClose?.()
  }
  return (
    <aside className="card care" role="note" aria-label="A note from Morsel">
      <h3>{copy.care.title}</h3>
      <p>{copy.care.body}</p>
      <ul className="care-links">
        {copy.care.links.map((l) => (
          <li key={l.href}>
            <a href={l.href} target="_blank" rel="noreferrer">
              {l.label}
            </a>
          </li>
        ))}
      </ul>
      <div className="care-actions">
        {!s.settings.hideNumbers && (
          <button className="btn small" onClick={() => s.updateSettings({ hideNumbers: true })}>
            {copy.care.numbersOff}
          </button>
        )}
        <button className="link" onClick={hideWeek}>
          {preview ? 'Close preview' : copy.care.hide}
        </button>
      </div>
    </aside>
  )
}
