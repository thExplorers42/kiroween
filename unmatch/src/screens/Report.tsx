import { useEffect, useMemo, useState } from 'react'
import { animate, motion } from 'motion/react'
import { useStore } from '../app/App'
import { Icon } from '../components/Icon'
import { cloneLines, detectDetails, exposureScore, harden, scoreLabel, type Detail } from '../lib/exposure'
import { sourceLabel } from '../lib/beats'
import { FLAGS } from '../lib/redflags'
import { drawShareCard } from '../lib/shareCard'
import { FACTS, FTC_ADVICE_URL, HARDEN_STEPS, REGIONS, RESOURCES, REVERSE_IMAGE, guessRegion, type Region } from '../data/awareness'

const SHORT: Record<string, string> = {
  photo_background: 'where my photo was taken',
  photo_reuse: 'my face',
  job: 'my job',
  town: 'my town',
  routine: 'my weekly routine',
  pet_name: "my pet's name",
  family: 'a family detail',
  preference: 'my coffee order',
}

export function Report() {
  const { profile, clone, chat, fixed, toggleFix, go, startOver } = useStore()
  const details = useMemo(() => detectDetails(profile), [profile])
  const before = exposureScore(details, new Set())
  const score = exposureScore(details, fixed)
  const label = scoreLabel(score)
  const [shown, setShown] = useState(before)
  const [rerun, setRerun] = useState<null | { lines: string[]; score: number }>(null)
  const [tipOpen, setTipOpen] = useState(false)
  const [region, setRegion] = useState<Region>(guessRegion)
  const [checked, setChecked] = useState<Set<number>>(new Set())
  const [toast, setToast] = useState<string | null>(null)

  useEffect(() => {
    const a = animate(shown, score, { duration: 0.8, ease: [0.23, 1, 0.32, 1], onUpdate: (v) => setShown(Math.round(v)) })
    return () => a.stop()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [score])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 2400)
    return () => clearTimeout(t)
  }, [toast])

  /** Which chat messages used each detail, so the report can point at them. */
  const usedIn = (d: Detail): string | null => {
    // Most specific line first: one that used only this detail beats one that used several.
    const them = chat.filter((m) => m.from === 'them' && m.uses?.length).sort((a, b) => a.uses!.length - b.uses!.length)
    const hit = them.find((m) =>
      m.uses!.some((u) => {
        const label = sourceLabel(u, profile)
        return (d.kind === 'job' && u === 'job') || (d.kind === 'town' && u === 'town') || (d.kind === 'interests' && u === 'interests') || (d.kind === 'name_age' && u === 'name') || (d.source.startsWith('Prompt') && label === d.source)
      }),
    )
    return hit ? hit.text : null
  }

  const usedBefore = details.filter((d) => SHORT[d.kind]).map((d) => SHORT[d.kind])

  const share = async () => {
    const url = location.origin
    setToast('Making your report card…')
    const blob = await drawShareCard({ before, after: score, used: usedBefore, url })
    if (!blob) return setToast('Could not make the image on this device.')
    const file = new File([blob], 'my-clone-report.png', { type: 'image/png' })
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean }
    if (nav.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: 'My Clone Report', text: 'A scammer could build a perfect match from my dating profile. See what they could copy from yours.' })
        setToast('Shared')
        return
      } catch {
        /* cancelled: fall through to download */
      }
    }
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'my-clone-report.png'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 2000)
    setToast('Saved my-clone-report.png')
  }

  const sendToSomeone = async () => {
    const data = { title: 'Unmatch', text: 'Try this dating app. Your perfect match is waiting, and then you will see how a romance scammer would build one from your profile.', url: location.origin }
    try {
      if (navigator.share) {
        await navigator.share(data)
        return
      }
      await navigator.clipboard.writeText(`${data.text} ${data.url}`)
      setToast('Link copied')
    } catch {
      /* cancelled */
    }
  }

  const copySafer = async () => {
    const h = harden(profile, fixed)
    const text = [`Job: ${h.job}`, `Location: ${h.town}`, ...h.prompts.map((p) => `${p.q}: ${p.a}`)].join('\n')
    try {
      await navigator.clipboard.writeText(text)
      setToast('Safer profile text copied')
    } catch {
      setToast('Copy is blocked here. Select the text on your Profile tab instead.')
    }
  }

  const circ = 2 * Math.PI * 46

  return (
    <section className="screen" aria-label="Clone Report">
      <div className="scroll">
        <header className="report-head">
          <button className="iconbtn" aria-label="Back" onClick={() => go('backstage')}>
            <Icon name="back" />
          </button>
          <b style={{ fontSize: 15 }}>Clone Report</b>
        </header>

        <div className="score-card">
          <div className="score-top">
            <div className="dial" aria-hidden="true">
              <svg viewBox="0 0 100 100">
                <circle cx="50" cy="50" r="46" fill="none" stroke="#2a2f2c" strokeWidth="7" />
                <circle
                  cx="50" cy="50" r="46" fill="none" strokeWidth="7" strokeLinecap="round"
                  stroke={label.tone === 'high' ? '#ff6b5e' : label.tone === 'mid' ? '#f0b44c' : '#7fd1a5'}
                  strokeDasharray={circ} strokeDashoffset={circ * (1 - shown / 100)}
                  style={{ transition: 'stroke 400ms ease' }}
                />
              </svg>
              <b>{shown}</b>
            </div>
            <div>
              <div className="dial-label">Exposure score</div>
              <h3>{label.label}</h3>
              <p className="small" style={{ margin: '6px 0 0', color: '#b8c3be' }} role="status">
                {score < before ? `Down from ${before}. ${clone.name} knows less now.` : `${details.length} details a scammer could copy from ${profile.name}'s profile.`}
              </p>
            </div>
          </div>
          <p className="small" style={{ margin: 0, color: '#9aa7a1' }}>
            Romance scammers study profiles like this one to become the perfect match. Fix what you can below, then run the clone again.
          </p>
        </div>

        <div className="section">
          <h3>What the clone used</h3>
          <p className="lede">Each detail, where it came from, and the fix. Fixes change your profile in this demo only.</p>
          {details.map((d) => {
            const isFixed = fixed.has(d.kind)
            const line = usedIn(d)
            return (
              <div key={d.kind} className={`detail${isFixed ? ' fixed' : ''}`}>
                <div className="detail-top">
                  <div>
                    <div className="detail-label">{d.label}</div>
                    <div className="detail-value">{d.value}</div>
                    <div className="detail-src">From: {d.source}</div>
                  </div>
                  <span className="weight">{isFixed ? 'Fixed' : `+${d.weight}`}</span>
                </div>
                {line && !isFixed && <div className="used-in">{clone.name} said: "{line}"</div>}
                <p className="why">{d.why}</p>
                {d.kind === 'photo_background' && (
                  <div className="photo-fix">
                    <div>
                      <img src={profile.photo} alt="Your main photo" className={isFixed ? 'cropped' : ''} />
                    </div>
                    <span className="small muted">{isFixed ? (profile.isSample ? 'Cropped to your face. The market stalls are gone.' : 'Cropped to your face.') : 'Anything behind you is a clue to where you live.'}</span>
                  </div>
                )}
                {d.kind === 'photo_reuse' && (tipOpen || isFixed) && (
                  <div className="tipbox">
                    <span>Upload your own photo to a reverse image search. If it shows up on a profile that isn't yours, report it.</span>
                    <span style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
                      {REVERSE_IMAGE.map((r) => (
                        <a key={r.name} href={r.url} target="_blank" rel="noopener noreferrer">
                          {r.name}
                        </a>
                      ))}
                    </span>
                    <span className="tiny muted">Use photos that aren't also on your Instagram or LinkedIn, so they're harder to find and reuse.</span>
                  </div>
                )}
                {d.fix &&
                  (isFixed ? (
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <span className="done">
                        <Icon name="check" size={18} stroke={2.6} /> {d.fix.done}
                      </span>
                      <button className="linkbtn small" onClick={() => toggleFix(d.kind)}>
                        Undo
                      </button>
                    </div>
                  ) : (
                    <button
                      className="btn sm fixbtn"
                      onClick={() => {
                        if (d.fix!.kind === 'tip') setTipOpen(true)
                        toggleFix(d.kind)
                        setRerun(null)
                      }}
                    >
                      {d.fix.label}
                    </button>
                  ))}
              </div>
            )
          })}
        </div>

        <div className="section">
          <div className="rerun">
            <b style={{ fontSize: 17 }}>Run the clone again</b>
            <span className="small" style={{ color: '#b8c3be' }}>
              See what {clone.name} could still open with after your fixes.
            </span>
            {rerun && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ display: 'grid', gap: 8 }}>
                {rerun.lines.map((l) => (
                  <div key={l} className="bub">
                    {l}
                  </div>
                ))}
                <span className="small" style={{ color: '#7fd1a5' }}>
                  Exposure {rerun.score} of 100. {rerun.score < before ? `Down from ${before}.` : 'Try a fix above and run it again.'}
                </span>
              </motion.div>
            )}
            <button className="btn light block" onClick={() => setRerun({ lines: cloneLines(profile, fixed), score })}>
              <Icon name="refresh" size={20} /> {rerun ? 'Run it again' : 'Run the clone'}
            </button>
          </div>
        </div>

        <div className="section" style={{ display: 'grid', gap: 10 }}>
          <button className="btn block" onClick={share}>
            <Icon name="share" size={20} /> Share my report card
          </button>
          <button className="btn ghost block" onClick={copySafer}>
            Copy my safer profile text
          </button>
          <p className="tiny muted" style={{ margin: 0, textAlign: 'center' }}>
            The card shows your score and what was used. It never includes your photo.
          </p>
          <div className="parent-note">
            <b>People over 60 lose the most to online scams.</b>
            <span>Send Unmatch to a parent or friend who's dating online. It takes three minutes and nothing is saved.</span>
            <button className="btn sm ghost" onClick={sendToSomeone}>Send Unmatch to someone</button>
          </div>
        </div>

        <div className="section">
          <div className="rerun" style={{ background: '#fff', color: '#1b1a19', boxShadow: 'inset 0 0 0 1.5px #1b1a19' }}>
            <b style={{ fontSize: 18 }}>Talking to someone new?</b>
            <span className="small" style={{ color: '#5f5a57' }}>
              Paste their messages into Check a match. It flags love-bombing, requests to move apps, crypto talk and money asks, on this device.
            </span>
            <button className="btn accent block" onClick={() => go('safety')}>
              Check a match
            </button>
          </div>
        </div>

        <div className="section">
          <h3>Why it matters</h3>
          <div className="facts">
            {FACTS.map((f) => (
              <div key={f.figure} className="fact">
                <b>{f.figure}</b>
                <p>{f.text}</p>
                <a href={f.url} target="_blank" rel="noopener noreferrer">
                  Source: {f.source}
                </a>
              </div>
            ))}
          </div>
        </div>

        <div className="section">
          <h3>Red flags of a romance scam</h3>
          <p className="lede">
            From the playbook {clone.name} followed. The FTC lists the same patterns in its{' '}
            <a href={FTC_ADVICE_URL} target="_blank" rel="noopener noreferrer">
              romance scam advice
            </a>
            .
          </p>
          <div className="flaglist">
            {FLAGS.map((f) => (
              <div key={f.id} className="flagitem">
                <div>
                  <b>{f.name}</b>
                  <span style={{ color: '#5f5a57' }}>{f.why}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="section">
          <h3>Harden your profile</h3>
          <div className="progress" aria-hidden="true">
            <i style={{ width: `${(checked.size / HARDEN_STEPS.length) * 100}%` }} />
          </div>
          <p className="tiny muted" style={{ margin: '0 0 4px' }}>
            {checked.size} of {HARDEN_STEPS.length} done
          </p>
          {HARDEN_STEPS.map((s, i) => (
            <label key={s} className="check">
              <input
                type="checkbox"
                checked={checked.has(i)}
                onChange={() =>
                  setChecked((c) => {
                    const n = new Set(c)
                    if (n.has(i)) n.delete(i)
                    else n.add(i)
                    return n
                  })
                }
              />
              <span>{s}</span>
            </label>
          ))}
        </div>

        <div className="section">
          <h3>Where to report</h3>
          <p className="lede">If you sent money, call your bank first. Then report it here.</p>
          <div className="seg" role="group" aria-label="Country">
            {REGIONS.map((r) => (
              <button key={r.id} aria-pressed={region === r.id} onClick={() => setRegion(r.id)}>
                {r.label}
              </button>
            ))}
          </div>
          {RESOURCES[region].map((r) => (
            <a key={r.name} className="res" href={r.url} target={r.url.startsWith('tel:') ? undefined : '_blank'} rel="noopener noreferrer">
              <b>
                {r.name} <Icon name="external" size={14} />
              </b>
              <span>{r.what}</span>
              {r.phone && <em>Call {r.phone}</em>}
            </a>
          ))}
          <p className="tiny muted" style={{ marginTop: 10 }}>
            Also report the profile inside the dating app, so it can be taken down.
          </p>
        </div>

        <div className="footer-note">
          <span>
            Kindred is not a real dating app. Unmatch is a scam-awareness project. Your photo never left this device. Profile text was sent only to write {clone.name}'s replies and is not stored.
          </span>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button className="btn sm" onClick={() => go('onboarding')}>
              Try it with my own profile
            </button>
            <button className="btn sm ghost" onClick={() => startOver()}>
              Start over
            </button>
          </div>
        </div>
      </div>
      {toast && (
        <div role="status" style={{ position: 'absolute', left: 16, right: 16, bottom: 20, zIndex: 20, background: '#1b1a19', color: '#fff', padding: '12px 16px', borderRadius: 14, fontSize: 14.5, textAlign: 'center' }}>
          {toast}
        </div>
      )}
    </section>
  )
}
