import { useState } from 'react'
import { useStore } from '../lib/store'
import { CareNote } from '../components/CareNote'
import { DeviceAsk } from '../components/DeviceAsk'
import { copy } from '../copy'
import type { WhisperUi } from '../lib/whisper'
import { stripNumbers } from '../components/ItemEditor'

const DEBUG = typeof location !== 'undefined' && new URLSearchParams(location.search).has('debug')

export function Settings({ whispers }: { whispers: WhisperUi }) {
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
              <small id="target-hint">{copy.targetHint} Between 1,200 and 5,000.</small>
            </span>
            <span className="with-unit">
              <input
                type="number"
                inputMode="numeric"
                min={1200}
                max={5000}
                step={50}
                defaultValue={st.targetKcal}
                aria-describedby="target-hint"
                onBlur={(e) => {
                  const v = Math.max(1200, Math.min(5000, Number(e.target.value) || st.targetKcal))
                  e.target.value = String(v)
                  s.updateSettings({ targetKcal: v })
                }}
              />
              kcal
            </span>
          </label>
        )}
        <fieldset className="haunt-picker">
          <legend>
            <strong>Motion</strong>
            <small>How lively Morsel is when it eats. Your device’s reduce-motion setting caps this at Calm.</small>
          </legend>
          <div className="seg" role="radiogroup">
            {(['full', 'calm', 'off'] as const).map((h) => (
              <label key={h} className={(st.haunt ?? 'full') === h ? 'on' : ''}>
                <input type="radio" name="haunt" value={h} checked={(st.haunt ?? 'full') === h} onChange={() => s.updateSettings({ haunt: h })} />
                {h === 'full' ? 'Full' : h === 'calm' ? 'Calm' : 'Off'}
              </label>
            ))}
          </div>
        </fieldset>
      </section>

      <DeviceAsk w={whispers} persistent />

      <section className="card">
        <h3>{copy.careTitle}</h3>
        <p className="muted">{copy.careBody}</p>
        <ul className="care-links">
          {copy.care.links.map((l) => (
            <li key={l.href}>
              <a href={l.href} target="_blank" rel="noreferrer">
                {l.label}
              </a>
            </li>
          ))}
        </ul>
        {preview ? <CareNote preview onClose={() => setPreview(false)} /> : <button className="btn small" onClick={() => setPreview(true)}>{copy.carePreview}</button>}
      </section>

      <section className="card">
        <h3>Remembered corrections</h3>
        {corrections.length === 0 ? (
          <p className="muted">When you fix an item Morsel got wrong, Morsel remembers your version for next time. Nothing yet.</p>
        ) : (
          <ul className="corrections">
            {corrections.map((c) => (
              <li key={c.key}>
                <span className="corr-text">
                  <span>
                    When Morsel sees “{c.key}”, it writes <strong>{c.name}</strong>
                  </span>
                  <span className="muted">{st.hideNumbers ? stripNumbers(plainPortion(c.portion)) : `${plainPortion(c.portion)}, ${c.kcal} kcal`}</span>
                </span>
                <button className="link muted" onClick={() => s.forgetCorrection(c.key)} aria-label={`Forget ${c.name}`}>
                  Forget
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card">
        <h3>{copy.privacyTitle}</h3>
        <p className="muted">{copy.privacyBody}</p>
      </section>

      {DEBUG && (
      <section className="card">
        <h3>Example days</h3>
        <p className="muted">{copy.demoLoadHint}</p>
        <button
          className="btn small"
          onClick={() => {
            s.loadDemo()
            setDone('Added. Check on Morsel.')
          }}
        >
          {copy.demoLoad}
        </button>
        {done && <p className="ok" role="status">{done}</p>}
      </section>
      )}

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

const MULT_WORDS: Record<string, string> = { '0.5': 'half', '1.5': 'one and a half times', '2': 'double' }
/** "2 slices × 0.5" reads as "2 slices, half" instead of a formula. */
function plainPortion(p: string): string {
  return p.replace(/\s*×\s*([\d.]+)/g, (_, m: string) => `, ${MULT_WORDS[m] ?? `${m} times`}`)
}
