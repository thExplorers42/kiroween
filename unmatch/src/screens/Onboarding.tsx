import { useEffect, useState } from 'react'
import SelfieCamera from '../components/SelfieCamera'
import { useStore } from '../app/App'
import { Icon } from '../components/Icon'
import { PhotoCrop, TEMPLATE_EYES } from '../components/PhotoCrop'
import { ANSWER_IDEAS, INTEREST_CHOICES, PROMPT_CHOICES, SAMPLE_PROFILE } from '../data/sample'
import type { Eyes, Profile, Prompt } from '../lib/types'

const STEPS = ['Photo', 'About you', 'Prompts'] as const

export function Onboarding() {
  const { go, startOver, profile, started } = useStore()
  const [step, setStep] = useState(0)
  const [raw, setRaw] = useState<string | null>(null)
  const [photo, setPhoto] = useState<{ url: string; eyes: Eyes } | null>(null)
  const [name, setName] = useState('')
  const [age, setAge] = useState('')
  const [town, setTown] = useState('')
  const [cam, setCam] = useState<'off' | 'on'>('off')
  const [camNote, setCamNote] = useState('')
  const canCam = typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia
  const [prompts, setPrompts] = useState<Prompt[]>([
    { q: PROMPT_CHOICES[0], a: '' },
    { q: PROMPT_CHOICES[1], a: '' },
  ])
  const [interests, setInterests] = useState<string[]>([])
  const [touched, setTouched] = useState(false)

  // Each step gets a history entry, so the phone's Back button goes to the previous step.
  useEffect(() => {
    const onPop = () => {
      const m = location.hash.match(/^#\/create\/(\d)$/)
      setStep(m ? Math.max(0, Math.min(STEPS.length - 1, Number(m[1]) - 1)) : 0)
      setCam('off')
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])
  useEffect(() => {
    if (location.hash !== '#/create') history.replaceState(null, '', '#/create')
  }, [])
  const toStep = (n: number) => {
    setStep(n)
    const hash = n === 0 ? '#/create' : `#/create/${n + 1}`
    if (location.hash !== hash) history.pushState(null, '', hash)
  }

  const ageN = Number(age)
  const valid = [
    !!photo,
    name.trim().length >= 2 && ageN >= 18 && ageN <= 99 && interests.length >= 3,
    prompts.every((p) => p.a.trim().length >= 6),
  ]

  const next = () => {
    setTouched(true)
    if (!valid[step]) return
    setTouched(false)
    if (step < STEPS.length - 1) return toStep(step + 1)
    const p: Profile = {
      name: name.trim().split(/\s+/)[0],
      age: ageN,
      town: town.trim(),
      job: '',
      photo: photo!.url,
      eyes: photo!.eyes,
      prompts: prompts.map((x) => ({ q: x.q, a: x.a.trim() })),
      interests,
      isSample: false,
    }
    startOver(p)
  }

  const back = () => {
    if (cam === 'on') return setCam('off')
    if (raw && !photo) {
      URL.revokeObjectURL(raw)
      setRaw(null)
      return
    }
    if (step === 0) return go(started ? 'profile' : 'welcome')
    history.back()
  }

  return (
    <section className="screen" aria-label="Make your own profile">
      <header className="ob-head">
        <button className="iconbtn" aria-label={step === 0 ? 'Close' : 'Back'} onClick={back}>
          <Icon name={step === 0 ? 'x' : 'back'} />
        </button>
        <div className="ob-progress" role="progressbar" aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={step + 1} aria-label={`Step ${step + 1} of ${STEPS.length}`}>
          <i style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
        </div>
      </header>

      <div className="scroll">
        <div className="ob-body">
          {step === 0 && (
            <>
              <h1 className="ob-title">Add a selfie</h1>
              {photo ? (
                <div style={{ display: 'grid', gap: 12 }}>
                  <img src={photo.url} alt="Your chosen photo" className="ob-photo" />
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
              ) : cam === 'on' ? (
                <div className="cam-wrap">
                  <SelfieCamera
                    onCapture={(url) => {
                      setCam('off')
                      setPhoto({ url, eyes: TEMPLATE_EYES })
                    }}
                    onUnavailable={(r) => {
                      setCam('off')
                      setCamNote(r === 'denied' ? 'Camera is off. Choose a photo instead.' : 'No camera found. Choose a photo instead.')
                    }}
                    onCancel={() => setCam('off')}
                  />
                </div>
              ) : null}
              {!photo && cam === 'on' && (
                <div className="ob-alt">
                  <label className="linkbtn">
                    Choose a photo instead
                    <input
                      type="file"
                      accept="image/*"
                      className="sr"
                      onChange={(e) => {
                        const f = e.target.files?.[0]
                        if (f) {
                          setCam('off')
                          setRaw(URL.createObjectURL(f))
                        }
                        e.target.value = ''
                      }}
                    />
                  </label>
                  <button className="linkbtn" onClick={() => { setCam('off'); setPhoto({ url: SAMPLE_PROFILE.photo, eyes: SAMPLE_PROFILE.eyes }) }}>
                    Use a sample photo
                  </button>
                </div>
              )}
              {photo || cam === 'on' ? null : raw ? (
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
                  <div className="ob-photo-empty">
                    <img src={SAMPLE_PROFILE.photo} alt="" />
                    <span>Your match will be built from this photo</span>
                  </div>
                  {camNote && (
                    <p className="ob-note" role="status">
                      {camNote}
                    </p>
                  )}
                  <div className="ob-photo-actions">
                    {canCam && !camNote && (
                      <button className="btn accent block" onClick={() => setCam('on')}>
                        <Icon name="camera" size={22} /> Take a selfie
                      </button>
                    )}
                    <label className={`btn block ${canCam && !camNote ? 'ghost' : 'accent'}`}>
                      <Icon name="image" size={22} /> Choose a photo
                      <input
                        type="file"
                        accept="image/*"
                        className="sr"
                        onChange={(e) => {
                          const f = e.target.files?.[0]
                          if (f) setRaw(URL.createObjectURL(f))
                          e.target.value = ''
                        }}
                      />
                    </label>
                    <button className="linkbtn" onClick={() => setPhoto({ url: SAMPLE_PROFILE.photo, eyes: SAMPLE_PROFILE.eyes })}>
                      Use a sample photo
                    </button>
                  </div>
                  <p className="ob-fine">
                    <Icon name="lock" size={16} /> Stays on this device.
                  </p>
                </>
              )}
              {touched && !valid[0] && <p className="err small" style={{ color: 'var(--danger)', margin: 0 }}>Add a selfie, or use the sample photo.</p>}
            </>
          )}

          {step === 1 && (
            <>
              <h1 className="ob-title">About you</h1>
              <div className="grid2 name-age">
                <div className="field">
                  <label htmlFor="ob-name">First name</label>
                  <input id="ob-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" placeholder="Alex" maxLength={24} />
                  {touched && name.trim().length < 2 && <span className="err">Add your first name.</span>}
                </div>
                <div className="field">
                  <label htmlFor="ob-age">Age</label>
                  <input id="ob-age" value={age} onChange={(e) => setAge(e.target.value.replace(/\D/g, '').slice(0, 2))} inputMode="numeric" placeholder="30" />
                  {touched && !(ageN >= 18 && ageN <= 99) && <span className="err">18 or over.</span>}
                </div>
              </div>
              <div className="field">
                <label htmlFor="ob-town">Town (optional)</label>
                <input id="ob-town" value={town} onChange={(e) => setTown(e.target.value)} placeholder="Leeds" maxLength={40} autoComplete="address-level2" />
              </div>
              <div className="field">
                <span className="label" id="ob-int">You're into (pick 3 to 5)</span>
                <div className="chips" role="group" aria-labelledby="ob-int">
                  {INTEREST_CHOICES.slice(0, 15).map((i) => {
                    const on = interests.includes(i)
                    return (
                      <button
                        key={i}
                        className="pick"
                        aria-pressed={on}
                        onClick={() => setInterests((xs) => (on ? xs.filter((x) => x !== i) : xs.length >= 5 ? xs : [...xs, i]))}
                      >
                        {i}
                      </button>
                    )
                  })}
                </div>
                {touched && interests.length < 3 && <span className="err">Pick at least 3.</span>}
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <h1 className="ob-title">Answer two prompts</h1>
              {prompts.map((p, i) => (
                <div key={i} className="field prompt-field">
                  <label htmlFor={`ob-q${i}`} className="sr">
                    Prompt {i + 1}
                  </label>
                  <select
                    id={`ob-q${i}`}
                    value={p.q}
                    onChange={(e) => setPrompts((ps) => ps.map((x, j) => (j === i ? { q: e.target.value, a: '' } : x)))}
                  >
                    {PROMPT_CHOICES.filter((c) => c === p.q || !prompts.some((x) => x.q === c)).map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                  <textarea
                    aria-label={`Your answer to: ${p.q}`}
                    value={p.a}
                    maxLength={150}
                    rows={2}
                    placeholder="Write your own, or tap one below"
                    onChange={(e) => setPrompts((ps) => ps.map((x, j) => (j === i ? { ...x, a: e.target.value } : x)))}
                  />
                  <div className="ideas" role="group" aria-label={`Ideas for ${p.q}`}>
                    {(ANSWER_IDEAS[p.q] ?? []).filter((idea) => idea !== p.a).map((idea) => (
                      <button key={idea} type="button" className="idea" aria-pressed={p.a === idea} onClick={() => setPrompts((ps) => ps.map((x, j) => (j === i ? { ...x, a: idea } : x)))}>
                        {idea}
                      </button>
                    ))}
                  </div>
                  {touched && p.a.trim().length < 6 && <span className="err">Write a short answer, or tap one.</span>}
                </div>
              ))}
            </>
          )}
        </div>
      </div>

      {!(step === 0 && !photo) && (
        <div className="ob-foot">
          <button className="btn accent block" onClick={next}>
            {step === STEPS.length - 1 ? 'Start swiping' : 'Continue'}
          </button>
        </div>
      )}
    </section>
  )
}
