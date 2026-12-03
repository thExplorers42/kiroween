import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useStore, usePhotoURL } from '../lib/store'
import { dayKey, dayTotals, mealKcal, clock, mealTime, shiftDay } from '../lib/day'
import { computeBalance, nextCraving } from '../lib/balance'
import { fullnessWord, shouldShowCare } from '../lib/care'
import { GRACE_MS } from '../lib/hunger'
import { useCamera, cameraSupported, type CameraStatus } from '../lib/camera'
import { useOnline } from '../lib/offline'
import { SAMPLES, sampleAnalysis } from '../data/samples'
import { Morsel } from '../components/Morsel'
import { BittenThumb } from '../components/BittenThumb'
import { EatAnimation, type FeedingEvent } from '../components/EatAnimation'
import { CareNote } from '../components/CareNote'
import { copy } from '../copy'
import { cravingFor, cravingMet, msToMidnight } from '../lib/feast'
import type { Mood, Photo } from '../lib/types'

interface Props {
  feeding: FeedingEvent | null
  onFed: () => void
  onOpenPhoto: (photoId: string) => void
  onOpenMeal: (mealId: string) => void
  onNewPhoto: (photoId: string, sample?: boolean) => void
  /** The review sheet is open on top: let go of the camera. */
  paused: boolean
  reduced: boolean
  spitting: boolean
  wide: boolean
}

const BORROW = ['snack', 'dal', 'breakfast']

export function Home({ feeding, onFed, onOpenPhoto, onOpenMeal, onNewPhoto, paused, reduced, spitting, wide }: Props) {
  const s = useStore()
  const online = useOnline()
  const cam = useCamera({ autoStart: true })
  const status: CameraStatus = cam.status === 'idle' && !cameraSupported() ? 'unavailable' : cam.status
  const file = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [flash, setFlash] = useState(0)
  const [err, setErr] = useState<string | null>(null)

  // Let go of the camera while the review sheet is up, and pick it back up after.
  const wasLive = useRef(false)
  useEffect(() => {
    if (paused) {
      wasLive.current = cam.status === 'live' || cam.status === 'starting'
      if (wasLive.current) cam.stop()
    } else if (wasLive.current) {
      wasLive.current = false
      cam.start()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paused])

  const today = dayKey(s.now)
  const yesterday = shiftDay(today, -1)
  const meals = s.meals.filter((m) => m.day === today).sort((a, b) => mealTime(a) - mealTime(b))
  const todays = s.photos.filter((p) => p.day === today && !p.released).sort((a, b) => a.takenAt - b.takenAt)
  const yesterdays = s.photos.filter((p) => p.day === yesterday && !p.released).sort((a, b) => a.takenAt - b.takenAt)
  const showingYesterday = todays.length === 0 && yesterdays.length > 0
  const linePhotos = showingYesterday ? yesterdays : todays
  const fedToday = todays.filter((p) => p.mealId).length

  const [bites, setBites] = useState(0)
  const shownItems = useMemo(() => {
    const all = meals.flatMap((m) => m.items)
    if (!feeding) return all
    const pending = new Set(feeding.items.slice(bites).map((i) => i.id))
    return all.filter((i) => !pending.has(i.id))
  }, [meals, feeding, bites])
  const balance = computeBalance(shownItems)
  const totals = dayTotals(meals, today)
  const craving = nextCraving(balance)
  const showCare = shouldShowCare(s.meals, s.settings, s.now)
  const offences = s.hunger.offences
  const hide = s.settings.hideNumbers
  const firstRun = s.meals.length === 0 && s.photos.length === 0
  const mood: Mood = firstRun && s.hunger.mood === 'peckish' ? 'content' : s.hunger.mood

  // A plate snapped but not fed yet, still inside its grace period.
  const waiting = s.photos
    .filter((p) => !p.mealId && !p.released && s.now - p.takenAt <= GRACE_MS && p.takenAt <= s.now)
    .sort((a, b) => a.takenAt - b.takenAt)[0]
  const bitten = Object.keys(s.hunger.bites).length
  const missed = offences.find((o) => o.kind === 'unlogged')
  const missedPhoto = missed && s.photos.find((p) => p.id === missed.photoId)

  const offence = offences[0]
  const offencePhoto = offence && s.photos.find((p) => p.id === offence.photoId)
  const lightsOut = !!offencePhoto && !feeding
  const loWhen = offencePhoto ? `${offencePhoto.day !== today ? 'yesterday’s' : 'the'} ${clock(offencePhoto.takenAt)}` : ''
  const crave = cravingFor(today, s.meals)
  const craved = cravingMet(crave, today, s.meals)

  const said = speech({ firstRun, feeding: !!feeding, mood, bitten, missedPhoto, waiting, showingYesterday, yesterdays, today })

  // ---- eating: the plate drops in and each item flies into Morsel's mouth ----
  const stage = useRef<HTMLDivElement>(null)
  const morselEl = useRef<HTMLDivElement>(null)
  const [geo, setGeo] = useState({ w: 390, h: 800, mouth: { x: 80, y: 500 } })
  useLayoutEffect(() => {
    const el = stage.current
    if (!el) return
    const measure = () => {
      const r = el.getBoundingClientRect()
      const m = morselEl.current?.getBoundingClientRect()
      setGeo({
        w: r.width,
        h: r.height,
        mouth: m ? { x: m.left - r.left + m.width / 2, y: m.top - r.top + m.height * 0.44 } : { x: r.width / 2, y: r.height / 2 },
      })
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [feeding, wide])
  const chewing = !!feeding && bites > 0
  const say = lightsOut && bitten > 0 ? copy.lightsOut.bubble : said
  const plateAt = { x: Math.min(geo.w - 170, Math.max(12, geo.mouth.x + (wide ? -60 : 30))), y: Math.max(12, geo.mouth.y - (wide ? 300 : 250)) }

  // ---- taking a photo ----
  const pickFile = () => file.current?.click()
  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    await addBlob(f)
  }
  const addBlob = async (b: Blob) => {
    setBusy(true)
    setErr(null)
    try {
      const p = await s.addPhotoFromFile(b)
      onNewPhoto(p.id)
    } catch {
      setErr(copy.errors.photoRead)
    } finally {
      setBusy(false)
    }
  }
  const shutter = async () => {
    if (busy) return
    if (status === 'live') {
      setFlash((n) => n + 1)
      const b = await cam.capture()
      if (b) return addBlob(b)
      return pickFile()
    }
    if (status === 'idle') return cam.start()
    if (status === 'starting') return
    pickFile()
  }
  const borrow = (key: string) => {
    const p = s.addSamplePhoto(`/samples/${key}.jpg`, sampleAnalysis(key))
    onNewPhoto(p.id, true)
  }
  const shutterLabel = status === 'live' ? 'Take the photo' : status === 'idle' ? 'Turn on the camera' : 'Choose a photo'

  const lastPhoto = [...s.photos].filter((p) => !p.released).sort((a, b) => b.takenAt - a.takenAt)[0]

  return (
    <main className={`screen home${feeding ? ' is-feeding' : ''}${lightsOut ? ' lights-out' : ''}`} ref={stage}>
      <div className="candle" aria-hidden="true" />
      <section className={`vf vf-${status}`} aria-label="Camera">
        <video ref={cam.videoRef} className="vf-video" muted playsInline aria-hidden="true" hidden={status !== 'live'} />
        {status === 'live' && (
          <>
            <span className="corner tl" aria-hidden="true" />
            <span className="corner tr" aria-hidden="true" />
            <span className="corner bl" aria-hidden="true" />
            <span className="corner br" aria-hidden="true" />
            {lightsOut ? (
              <div className="vf-lo-banner" role="status">
                <p>{offence.kind === 'unlogged' ? copy.lightsOut.unlogged(loWhen) : copy.lightsOut.underlogged}</p>
                <button className="btn small primary" onClick={() => onOpenPhoto(offencePhoto.id)}>
                  {offence.kind === 'unlogged' ? copy.lightsOut.feed(loWhen) : copy.lightsOut.check}
                </button>
              </div>
            ) : (
              <p className="vf-hint">Point at your plate</p>
            )}
          </>
        )}
        {flash > 0 && <span key={flash} className="vf-flash" aria-hidden="true" />}
        <header className="vf-top">
          <h1 className="wordmark">
            Feed <i>It</i>
          </h1>
          <StatusPill online={online} bitten={bitten} waiting={waiting} mood={firstRun ? 'content' : mood} now={s.now} hasToday={todays.length > 0} />
        </header>

        {status !== 'live' && <div className="vf-backdrop" aria-hidden="true" />}
        {status !== 'live' && (
          <div className="vf-panel">
            {status === 'starting' ? (
              <p className="vf-big">Opening the camera…</p>
            ) : lightsOut ? (
              <div className="lo-panel" role="status">
                <p className="vf-big">{offence.kind === 'unlogged' ? copy.lightsOut.unlogged(loWhen) : copy.lightsOut.underlogged}</p>
                <p className="vf-small">{copy.lightsOut.sub}</p>
                <div className="vf-actions">
                  <button className="btn primary" onClick={() => onOpenPhoto(offencePhoto.id)}>
                    {offence.kind === 'unlogged' ? copy.lightsOut.feed(loWhen) : copy.lightsOut.check}
                  </button>
                  <button className="btn on-dark" onClick={status === 'idle' ? () => cam.start() : pickFile} disabled={busy}>
                    {status === 'idle' ? 'Snap a new plate' : 'Choose a photo'}
                  </button>
                </div>
              </div>
            ) : (
              <>
                <p className="vf-big">
                  {status === 'idle' ? 'Show it your plate.' : status === 'denied' ? 'The camera is blocked.' : 'No camera here.'}
                </p>
                <p className="vf-small">
                  {status === 'idle'
                    ? 'It eats exactly what you log. Feed it before midnight.'
                    : status === 'denied'
                      ? 'Choose a photo instead, or allow the camera in your browser’s site settings.'
                      : 'Choose a photo of your meal instead.'}
                </p>
                <div className="vf-actions">
                  {status === 'idle' ? (
                    <>
                      <button className="btn primary" onClick={() => cam.start()}>
                        Turn on camera
                      </button>
                      <button className="btn on-dark" onClick={pickFile} disabled={busy}>
                        Choose a photo
                      </button>
                    </>
                  ) : (
                    <>
                      <button className="btn primary" onClick={pickFile} disabled={busy}>
                        Choose a photo
                      </button>
                      {status === 'denied' && (
                        <button className="btn on-dark" onClick={() => cam.start()}>
                          Try again
                        </button>
                      )}
                    </>
                  )}
                </div>
                {(s.photos.length === 0 || status !== 'idle') && (
                <div className="borrow">
                  <p>No plate handy? Borrow one:</p>
                  <ul>
                    {BORROW.map((k) => {
                      const sm = SAMPLES.find((x) => x.key === k)
                      if (!sm) return null
                      return (
                        <li key={k}>
                          <button onClick={() => borrow(k)} aria-label={`Borrow a plate: ${sm.title}`}>
                            <img src={sm.src} alt="" />
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                </div>
                )}
              </>
            )}
          </div>
        )}
      </section>

      <section className="side">
        <div className="side-head">
          <h2>{showingYesterday ? 'Good to see you' : 'Today'}</h2>
          <p className="nudge" aria-live="polite">
            {say}
          </p>
        </div>

        <ClothesLine photos={linePhotos} yesterday={showingYesterday} bites={s.hunger.bites} offending={new Set(offences.map((o) => o.photoId))} onOpen={onOpenPhoto} wide={wide} fed={fedToday} total={todays.length} />

        {!firstRun && (
          <p className={`craving-row${craved ? ' is-fed' : ''}`}>
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
              {craved ? (
                <path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.3 6-5.4-3.1-5.4 3.1 1.3-6L3.4 9.3l6-.7z" fill="currentColor" />
              ) : (
                <path d="M12 2c1.5 3 4 4.5 4 8a4 4 0 0 1-8 0c0-2 1-3 1.5-4 .5 1.5 1.5 2 2.5 2-.5-2-.5-4 0-6zM9 16h6v6H9z" fill="currentColor" />
              )}
            </svg>
            <span>
              {craved ? copy.cravingFedLead : copy.cravingLead} <strong>{copy.craving[crave]}</strong>
            </span>
          </p>
        )}

        <div className={`perch${spitting ? ' spitting' : ''}`}>
          <div className="bubble" aria-hidden="true">
            {say}
          </div>
          <div ref={morselEl} className="perch-morsel">
            <Morsel mood={feeding ? 'full' : mood} chewing={chewing} mouthOpen={(!!feeding && !chewing) || (!feeding && (firstRun || (!!waiting && bitten === 0)))} size={wide ? 230 : 150} look={offences.length ? 0.6 : 0} />
          </div>
        </div>

        <div className="controls">
          <button className="lib" onClick={pickFile} disabled={busy} aria-label="Choose a photo from your library">
            {lastPhoto ? <LastThumb photo={lastPhoto} /> : <GalleryIcon />}
          </button>
          <button className={`shutter shutter-${status}`} onClick={shutter} disabled={busy} aria-label={shutterLabel}>
            <span />
          </button>
          <p className="fed-count">
            {todays.length === 0 ? (
              <>
                Nothing
                <br />
                yet today
              </>
            ) : (
              <>
                {fedToday} of {todays.length}
                <br />
                fed today
              </>
            )}
          </p>
          <input ref={file} type="file" accept="image/*" hidden onChange={onFile} data-testid="photo-input" />
        </div>
        {err && (
          <p className="error" role="alert">
            {err}
          </p>
        )}

        <div className="details">
          {showCare && <CareNote />}

          {offences.length > 0 && !feeding && (
            <section className="card offences" aria-label="Plates Morsel noticed">
              <h3>{offences.length === 1 ? 'One plate didn’t reach Morsel' : `${offences.length} plates didn’t reach Morsel`}</h3>
              <ul>
                {offences.map((o) => {
                  const p = s.photos.find((x) => x.id === o.photoId)
                  if (!p) return null
                  return (
                    <li key={o.photoId} className="offence">
                      <BittenThumb photo={p} onClick={() => onOpenPhoto(p.id)} label="Open this photo" />
                      <div>
                        <p>{copy.offence[o.kind]}</p>
                        <span className="muted">
                          {clock(p.takenAt)}
                          {p.day !== today ? ', yesterday' : ''}
                        </span>
                      </div>
                      <button className="btn small primary" onClick={() => onOpenPhoto(p.id)}>
                        {o.kind === 'unlogged' ? 'Feed it' : copy.fixUnderlogged}
                      </button>
                    </li>
                  )
                })}
              </ul>
            </section>
          )}

          {meals.length > 0 && (
            <>
              <section className="card fuel">
                <div className="fuel-head">
                  <h3>{copy.targetLabel}</h3>
                  <span>{hide ? fullnessWord(totals.kcal, s.settings.targetKcal) : `${totals.kcal.toLocaleString()} / ~${s.settings.targetKcal.toLocaleString()} kcal`}</span>
                </div>
                {!hide && (
                  <div className="fuel-bar" role="img" aria-label={fullnessWord(totals.kcal, s.settings.targetKcal)}>
                    <i style={{ width: `${Math.min(100, (totals.kcal / s.settings.targetKcal) * 100)}%` }} />
                  </div>
                )}
                {!hide && (
                  <p className="macros-line">
                    Protein {totals.protein}g · Carbs {totals.carbs}g · Fat {totals.fat}g
                  </p>
                )}
                <div className="meters">
                  {(['veg', 'protein', 'fibre', 'variety'] as const).map((k) => (
                    <div className="meter" key={k}>
                      <span>{copy.balanceAxes[k]}</span>
                      <div className="meter-track" role="progressbar" aria-label={copy.balanceAxes[k]} aria-valuenow={Math.round(balance[k] * 100)} aria-valuemin={0} aria-valuemax={100}>
                        <i className={`m-${k}`} style={{ width: `${Math.round(balance[k] * 100)}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
                {craving && (
                  <p className="craving">
                    <span>{copy.wantsNext}</span> {craving}
                  </p>
                )}
              </section>

              <section className="card meals">
                <h3>{copy.todayMeals}</h3>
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
            </>
          )}
        </div>
      </section>

      {feeding && (
        <EatAnimation
          event={feeding}
          width={geo.w}
          height={geo.h}
          mouth={geo.mouth}
          plateAt={plateAt}
          reduced={reduced}
          onBite={(i) => setBites(i + 1)}
          onDone={() => {
            setBites(0)
            onFed()
          }}
        />
      )}
    </main>
  )
}

function speech(a: {
  firstRun: boolean
  feeding: boolean
  mood: Mood
  bitten: number
  missedPhoto?: Photo
  waiting?: Photo
  showingYesterday: boolean
  yesterdays: Photo[]
  today: string
}): string {
  if (a.feeding) return 'Mmmph. Crunch.'
  if (a.firstRun) return 'Show me a plate. I eat exactly what you eat.'
  if (a.missedPhoto) {
    const when = `${a.missedPhoto.day !== a.today ? 'yesterday’s ' : 'the '}${clock(a.missedPhoto.takenAt)}`
    return a.bitten > 0 ? `You never fed me ${when} plate. So I’m eating your photos.` : `You never fed me ${when} plate. I can smell it.`
  }
  if (a.mood === 'hungry' || a.mood === 'ravenous') return 'That plate looked bigger than the log. I’m chewing your photos.'
  if (a.waiting) return `Is that for me? Feed me by ${clock(a.waiting.takenAt + GRACE_MS)}, or I start on your photos.`
  if (a.showingYesterday) {
    const all = a.yesterdays.every((p) => p.mealId)
    return all ? 'Yesterday’s in the jar. What’s first today?' : 'Yesterday’s jar won’t close. A plate is still on the line.'
  }
  if (a.mood === 'full') return 'Still chewing.'
  if (a.mood === 'sleepy') return 'One eye open. Snap whenever you eat.'
  if (a.mood === 'peckish') return 'Prowling. Show me whatever you eat next.'
  return 'All fed. Show me the next one.'
}

function StatusPill({ online, bitten, waiting, mood, now, hasToday }: { online: boolean; bitten: number; waiting?: Photo; mood: Mood; now: number; hasToday: boolean }) {
  if (!online)
    return (
      <span className="pill">
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
          <path d="M3 9a14 14 0 0 1 18 0M6.5 12.5a9 9 0 0 1 11 0M10 16a4 4 0 0 1 4 0M4 4l16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
        Offline
      </span>
    )
  if (bitten > 0)
    return (
      <span className="pill pill-bite">
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
          <path d="M4 4h16v16H4z M20 9a3 3 0 0 1-3-3 3 3 0 0 1-3-2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
        </svg>
        Eating {bitten} {bitten === 1 ? "photo" : "photos"}
      </span>
    )
  if (waiting)
    return (
      <span className="pill">
        <Moon /> Hungry at {clock(waiting.takenAt + GRACE_MS)}
      </span>
    )
  // Evenings only: the day turns over at midnight and goes in a jar. Neutral, tied to the day.
  const left = msToMidnight(now)
  if (hasToday && left <= 4 * 3_600_000 && new Date(now).getHours() >= 18) {
    const mins = Math.max(1, Math.round(left / 60_000))
    return (
      <span className="pill">
        <Moon /> {copy.midnight(Math.floor(mins / 60), mins % 60)}
      </span>
    )
  }
  if (mood === 'sleepy')
    return (
      <span className="pill">
        <Moon /> Dozing
      </span>
    )
  return null
}

function Moon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
      <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" fill="#ffd36b" />
    </svg>
  )
}

function GalleryIcon() {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
      <rect x="3.5" y="5" width="17" height="14" rx="3" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="9" cy="10" r="1.6" fill="currentColor" />
      <path d="M4 17l5-4.5 4 3.5 3-2.5 4 3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  )
}

function LastThumb({ photo }: { photo: Photo }) {
  const url = usePhotoURL(photo)
  return url ? <img src={url} alt="" /> : <GalleryIcon />
}

/** Today's photos, pegged to a sagging string. Unfed ones say so; bitten ones show it. */
function ClothesLine({
  photos,
  yesterday,
  bites,
  offending,
  onOpen,
  wide,
  fed,
  total,
}: {
  photos: Photo[]
  yesterday: boolean
  bites: Record<string, 1 | 2 | 3>
  offending: Set<string>
  onOpen: (id: string) => void
  wide: boolean
  fed: number
  total: number
}) {
  const shown = photos.slice(-(wide ? 4 : 3))
  const hiddenCount = photos.length - shown.length
  return (
    <section className={`line${yesterday ? ' is-yesterday' : ''}`} aria-label={yesterday ? 'Yesterday’s photos' : 'Today’s photos'}>
      <div className="line-head">
        <b>{yesterday ? 'Yesterday' : 'On the line'}</b>
        <span>{yesterday ? `${photos.filter((p) => p.mealId).length} of ${photos.length} fed` : total ? `${fed} of ${total} fed` : ''}</span>
      </div>
      <svg className="string" viewBox="0 0 100 20" preserveAspectRatio="none" aria-hidden="true">
        <path d="M-2 3 Q50 22 102 3" fill="none" stroke="#7a6a58" strokeWidth="0.6" vectorEffect="non-scaling-stroke" />
      </svg>
      {shown.length === 0 ? (
        <ul className="pols">
          {[0, 1, 2].map((i) => (
            <li key={i} className="pol pol-empty" style={{ ['--r' as string]: `${[-5, 3, 6][i]}deg`, ['--drop' as string]: `${[2, 12, 4][i]}px` }} aria-hidden="true">
              <span className="peg" />
              <span className="ph" />
              <span className="cap">{['breakfast?', 'lunch?', 'dinner?'][i]}</span>
            </li>
          ))}
        </ul>
      ) : (
        <ul className="pols">
          {shown.map((p, i) => {
            const n = shown.length
            const drop = Math.round(Math.sin((Math.PI * (i + 0.5)) / n) * (wide ? 18 : 12))
            const r = [-6, 3, 7, -3][i % 4]
            const stage = bites[p.id] ?? 0
            const unfed = !p.mealId
            return (
              <li key={p.id} className={`pol${unfed ? ' unfed' : ''}${offending.has(p.id) ? ' offending' : ''}`} style={{ ['--r' as string]: `${r}deg`, ['--drop' as string]: `${drop}px` }}>
                <span className="peg" aria-hidden="true" />
                <BittenThumb
                  photo={p}
                  stage={stage}
                  onClick={() => onOpen(p.id)}
                  label={`${clock(p.takenAt)} photo, ${unfed ? 'not fed yet' : 'fed to Morsel'}${stage ? ', bitten by Morsel' : ''}. Open.`}
                />
                <span className="cap" aria-hidden="true">
                  {clock(p.takenAt).replace(':00', '')}
                </span>
                {unfed && <span className="tag">Not fed</span>}
              </li>
            )
          })}
          {hiddenCount > 0 && <li className="more">+{hiddenCount}</li>}
        </ul>
      )}
    </section>
  )
}
