import { useState } from 'react'
import { useStore } from '../lib/store'
import { CareNote } from '../components/CareNote'
import { copy } from '../copy'

export function Settings() {
  const s = useStore()
  const st = s.settings
  const [preview, setPreview] = useState(false)
  const [done, setDone] = useState<string | null>(null)
  const corrections = Object.values(s.corrections).sort((a, b) => b.updatedAt - a.updatedAt)

  return (
    <main className="screen settings">
      <header className="top">
        <h1>{copy.settingsTitle}</h1>
      </header>

      <section className="card">
        <Toggle label={copy.hideNumbers} hint={copy.hideNumbersHint} on={st.hideNumbers} onChange={(v) => s.updateSettings({ hideNumbers: v })} />
        {!st.hideNumbers && (
          <label className="field row">
            <span>
              <strong>{copy.targetLabel}</strong>
              <small>{copy.targetHint}</small>
            </span>
            <span className="with-unit">
              <input
                type="number"
                inputMode="numeric"
                min={1200}
                max={5000}
                step={50}
                value={st.targetKcal}
                onChange={(e) => s.updateSettings({ targetKcal: Math.max(1200, Math.min(5000, Number(e.target.value) || 2000)) })}
              />
              kcal
            </span>
          </label>
        )}
        <Toggle label={copy.reducedMotion} hint={copy.reducedMotionHint} on={st.reducedMotion} onChange={(v) => s.updateSettings({ reducedMotion: v })} />
      </section>

      <section className="card">
        <h3>{copy.careTitle}</h3>
        <p className="muted">{copy.careBody}</p>
        {preview ? <CareNote preview onClose={() => setPreview(false)} /> : <button className="btn small" onClick={() => setPreview(true)}>{copy.carePreview}</button>}
      </section>

      <section className="card">
        <h3>Remembered corrections</h3>
        {corrections.length === 0 ? (
          <p className="muted">When you fix an item the model got wrong, Morsel remembers your version for next time. Nothing yet.</p>
        ) : (
          <ul className="corrections">
            {corrections.map((c) => (
              <li key={c.key}>
                <span>
                  <em>{c.key}</em> → <strong>{c.name}</strong>
                </span>
                <span className="muted">{st.hideNumbers ? c.portion : `${c.portion}, ${c.kcal} kcal`}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card">
        <h3>{copy.privacyTitle}</h3>
        <p className="muted">{copy.privacyBody}</p>
      </section>

      <section className="card">
        <h3>Demo</h3>
        <p className="muted">{copy.demoLoadHint}</p>
        <button
          className="btn small"
          onClick={() => {
            s.loadDemo()
            setDone('Sample day loaded. Check on Morsel.')
          }}
        >
          {copy.demoLoad}
        </button>
        {done && <p className="ok" role="status">{done}</p>}
      </section>

      <section className="card danger-zone">
        <button
          className="link danger"
          onClick={() => {
            if (window.confirm(copy.wipeConfirm)) s.wipe()
          }}
        >
          {copy.wipe}
        </button>
      </section>

      <p className="colophon">
        Feed It · made for Kiroween 2026 · <a href="https://github.com/saurabh4269/feed-it" target="_blank" rel="noreferrer">source</a>
      </p>
    </main>
  )
}

function Toggle({ label, hint, on, onChange }: { label: string; hint: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="toggle">
      <span>
        <strong>{label}</strong>
        <small>{hint}</small>
      </span>
      <input type="checkbox" role="switch" checked={on} onChange={(e) => onChange(e.target.checked)} />
      <i aria-hidden="true" />
    </label>
  )
}
