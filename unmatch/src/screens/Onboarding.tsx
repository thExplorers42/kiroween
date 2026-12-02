import { useState } from 'react'
import { useStore } from '../app/App'
import { Icon } from '../components/Icon'
import { PhotoCrop, TEMPLATE_EYES } from '../components/PhotoCrop'
import { INTEREST_CHOICES, PROMPT_CHOICES, SAMPLE_PROFILE } from '../data/sample'
import type { Eyes, Profile, Prompt } from '../lib/types'

const STEPS = ['Photo', 'About you', 'Prompts', 'Interests'] as const

const PLACEHOLDERS: Record<string, string> = {
  'My Sunday ritual': 'Market first thing, then a long walk with the dog.',
  'The way to win me over': 'Remember the small things, like how I take my tea.',
  "I'm weirdly attached to": 'My first bike. It still lives in the hallway.',
  'A perfect first date': 'Street food, then a walk with no plan.',
  'My most irrational fear': 'Geese. Every single one.',
  "I'll fall for you if": 'You laugh at your own jokes.',
  'Typical weeknight': 'Climbing on Tuesdays, cooking for friends on Thursdays.',
  'My love language is': 'Snacks, delivered without asking.',
  'Green flags I look for': 'Kind to waiters. Texts back.',
  'The key to my heart is': 'A good playlist and a better question.',
}

export function Onboarding() {
  const { go, startOver, profile } = useStore()
  const [step, setStep] = useState(0)
  const [raw, setRaw] = useState<string | null>(null)
  const [photo, setPhoto] = useState<{ url: string; eyes: Eyes } | null>(null)
  const [name, setName] = useState('')
  const [age, setAge] = useState('')
  const [town, setTown] = useState('')
  const [job, setJob] = useState('')
  const [prompts, setPrompts] = useState<Prompt[]>([
    { q: PROMPT_CHOICES[0], a: '' },
    { q: PROMPT_CHOICES[1], a: '' },
    { q: PROMPT_CHOICES[2], a: '' },
  ])
  const [interests, setInterests] = useState<string[]>([])
  const [touched, setTouched] = useState(false)

  const ageN = Number(age)
  const valid = [
    !!photo,
    name.trim().length >= 2 && ageN >= 18 && ageN <= 99 && town.trim().length >= 2,
    prompts.every((p) => p.a.trim().length >= 6),
    interests.length >= 3,
  ]

  const next = () => {
    setTouched(true)
    if (!valid[step]) return
    setTouched(false)
    if (step < STEPS.length - 1) return setStep(step + 1)
    const p: Profile = {
      name: name.trim().split(/\s+/)[0],
      age: ageN,
      town: town.trim(),
      job: job.trim(),
      photo: photo!.url,
      eyes: photo!.eyes,
      prompts: prompts.map((x) => ({ q: x.q, a: x.a.trim() })),
      interests,
      isSample: false,
    }
    startOver(p)
  }

  const back = () => {
    if (raw && !photo) {
      URL.revokeObjectURL(raw)
      setRaw(null)
      return
    }
    if (step === 0) return go(profile.isSample ? 'discover' : 'profile')
    setStep(step - 1)
  }

  return (
    <section className="screen" aria-label="Make your own profile">
      <header className="ob-head">
        <button className="iconbtn" aria-label={step === 0 ? 'Close' : 'Back'} onClick={back}>
          <Icon name={step === 0 ? 'x' : 'back'} />
        </button>
        <div className="ob-progress" role="progressbar" aria-valuemin={1} aria-valuemax={4} aria-valuenow={step + 1} aria-label={`Step ${step + 1} of 4`}>
          <i style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
        </div>
      </header>

      <div className="scroll">
        <div className="ob-body">
          {step === 0 && (
            <>
              <h1 className="ob-title">Add your best photo</h1>
              <div className="privacy">
                <Icon name="lock" size={18} />
                <span>Your photo stays on this device. It's cropped and processed in this tab and is never uploaded or saved.</span>
              </div>
              {photo ? (
                <div style={{ display: 'grid', gap: 12 }}>
                  <img src={photo.url} alt="Your chosen photo" style={{ borderRadius: 22, aspectRatio: '3 / 4', objectFit: 'cover', width: '100%' }} />
                  <button
                    className="btn ghost"
                    onClick={() => {
                      if (photo.url.startsWith('blob:') && photo.url !== profile.photo) URL.revokeObjectURL(photo.url)
                      setPhoto(null)
                      setRaw(null)
                    }}
                  >
                    Change photo
                  </button>
                </div>
              ) : raw ? (
                <PhotoCrop
                  src={raw}
                  onDone={(url) => {
                    URL.revokeObjectURL(raw)
                    setRaw(null)
                    setPhoto({ url, eyes: TEMPLATE_EYES })
                  }}
                  onCancel={() => {
                    URL.revokeObjectURL(raw)
                    setRaw(null)
                  }}
                />
              ) : (
                <>
                  <label className="upload-tile">
                    <Icon name="camera" size={34} stroke={1.7} />
                    <b>Take or choose a photo</b>
                    <span className="small muted">A clear, front-facing photo works best.</span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="user"
                      className="sr"
                      onChange={(e) => {
                        const f = e.target.files?.[0]
                        if (f) setRaw(URL.createObjectURL(f))
                        e.target.value = ''
                      }}
                    />
                  </label>
                  <button className="btn ghost" onClick={() => setPhoto({ url: SAMPLE_PROFILE.photo, eyes: SAMPLE_PROFILE.eyes })}>
                    Use the demo photo instead
                  </button>
                </>
              )}
              {touched && !valid[0] && <p className="err small" style={{ color: 'var(--danger)', margin: 0 }}>Add a photo, or use the demo photo.</p>}
            </>
          )}

          {step === 1 && (
            <>
              <h1 className="ob-title">About you</h1>
              <div className="field">
                <label htmlFor="ob-name">First name</label>
                <input id="ob-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" placeholder="Alex" maxLength={24} />
                {touched && name.trim().length < 2 && <span className="err">Add your first name.</span>}
              </div>
              <div className="grid2">
                <div className="field">
                  <label htmlFor="ob-age">Age</label>
                  <input id="ob-age" value={age} onChange={(e) => setAge(e.target.value.replace(/\D/g, '').slice(0, 2))} inputMode="numeric" placeholder="34" />
                  {touched && !(ageN >= 18 && ageN <= 99) && <span className="err">18 or over.</span>}
                </div>
                <div className="field">
                  <label htmlFor="ob-town">Town</label>
                  <input id="ob-town" value={town} onChange={(e) => setTown(e.target.value)} placeholder="Leeds" maxLength={40} />
                  {touched && town.trim().length < 2 && <span className="err">Add a town.</span>}
                </div>
              </div>
              <div className="field">
                <label htmlFor="ob-job">Job</label>
                <input id="ob-job" value={job} onChange={(e) => setJob(e.target.value)} placeholder="Primary school teacher" maxLength={40} />
              </div>
              <p className="small muted" style={{ margin: 0 }}>Fill it in the way you would on a real dating app. That's the point.</p>
            </>
          )}

          {step === 2 && (
            <>
              <h1 className="ob-title">Answer three prompts</h1>
              {prompts.map((p, i) => (
                <div key={i} className="field">
                  <label htmlFor={`ob-q${i}`} className="sr">
                    Prompt {i + 1}
                  </label>
                  <select
                    id={`ob-q${i}`}
                    value={p.q}
                    onChange={(e) => setPrompts((ps) => ps.map((x, j) => (j === i ? { ...x, q: e.target.value } : x)))}
                  >
                    {PROMPT_CHOICES.filter((c) => c === p.q || !prompts.some((x) => x.q === c)).map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                  <textarea
                    aria-label={`Your answer to: ${p.q}`}
                    value={p.a}
                    maxLength={150}
                    placeholder={PLACEHOLDERS[p.q]}
                    onChange={(e) => setPrompts((ps) => ps.map((x, j) => (j === i ? { ...x, a: e.target.value } : x)))}
                  />
                  {touched && p.a.trim().length < 6 && <span className="err">Write a short answer.</span>}
                </div>
              ))}
              <div className="privacy">
                <Icon name="lock" size={18} />
                <span>Your answers are sent to our server only to write your match's replies. They're not stored.</span>
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <h1 className="ob-title">Pick a few interests</h1>
              <p className="muted small" style={{ margin: 0 }}>Choose 3 to 6.</p>
              <div className="chips" role="group" aria-label="Interests">
                {INTEREST_CHOICES.map((i) => {
                  const on = interests.includes(i)
                  return (
                    <button
                      key={i}
                      className="pick"
                      aria-pressed={on}
                      onClick={() => setInterests((xs) => (on ? xs.filter((x) => x !== i) : xs.length >= 6 ? xs : [...xs, i]))}
                    >
                      {i}
                    </button>
                  )
                })}
              </div>
              {touched && interests.length < 3 && <span className="err small" style={{ color: 'var(--danger)' }}>Pick at least 3.</span>}
            </>
          )}
        </div>
      </div>

      <div className="ob-foot">
        <button className="btn block" onClick={next}>
          {step === STEPS.length - 1 ? 'Start swiping' : 'Continue'}
        </button>
      </div>
    </section>
  )
}
