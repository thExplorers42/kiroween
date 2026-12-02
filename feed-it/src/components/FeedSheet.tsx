import { useEffect, useRef, useState } from 'react'
import { useStore } from '../lib/store'
import { SAMPLES, sampleAnalysis } from '../data/samples'
import { copy } from '../copy'

export function FeedSheet({ onClose, onPhoto }: { onClose: () => void; onPhoto: (photoId: string, sample?: boolean) => void }) {
  const s = useStore()
  const cam = useRef<HTMLInputElement>(null)
  const lib = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const sheet = useRef<HTMLDivElement>(null)
  useEffect(() => {
    sheet.current?.querySelector<HTMLElement>('button')?.focus()
  }, [])
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])

  const pick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    setBusy(true)
    setErr(null)
    try {
      const p = await s.addPhotoFromFile(f)
      onPhoto(p.id)
    } catch {
      setErr(copy.errors.photoRead)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" ref={sheet} role="dialog" aria-modal="true" aria-label={copy.feedSheetTitle} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grip" aria-hidden="true" />
        <h2>{copy.feedSheetTitle}</h2>
        <div className="sheet-actions">
          <button className="btn primary" disabled={busy} onClick={() => cam.current?.click()}>
            {copy.takePhoto}
          </button>
          <button className="btn" disabled={busy} onClick={() => lib.current?.click()}>
            {copy.choosePhoto}
          </button>
        </div>
        <input ref={cam} type="file" accept="image/*" capture="environment" hidden onChange={pick} />
        <input ref={lib} type="file" accept="image/*" hidden onChange={pick} data-testid="photo-input" />
        {err && <p className="error">{err}</p>}

        <h3 className="sheet-sub">{copy.samples}</h3>
        <ul className="samples">
          {SAMPLES.map((x) => (
            <li key={x.key}>
              <button
                onClick={() => {
                  const p = s.addSamplePhoto(x.src, sampleAnalysis(x.key))
                  onPhoto(p.id, true)
                }}
              >
                <img src={x.src} alt="" loading="lazy" />
                <span>{x.title}</span>
              </button>
            </li>
          ))}
        </ul>
        <p className="muted small">{copy.sampleNote}</p>
      </div>
    </div>
  )
}
