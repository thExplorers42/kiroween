import { useEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../app/App'
import { UncannyFace, STRANGER } from '../components/UncannyFace'
import { Icon } from '../components/Icon'
import { FLAGS } from '../lib/redflags'
import { getDetailCount, getPrecognition, getSourceChips, getStageTimeline, formatBuildTime } from '../lib/backstage'
import {
  CITATIONS, FACE_EXPLANATION, PRECOGNITION_COPY, STAGE_FLAG_IDS, STAT_LABELS, UI,
  finishedCount, getScriptedClaim, stampedBefore,
} from '../data/backstage'
import type { Citation } from '../data/backstage'
import { EvidenceWall } from '../components/EvidenceWall'
import { useHaunt } from '../lib/haunt'
import '../styles/wall.css'

const flagOf = (id: string) => FLAGS.find((f) => f.id === id)

function CitationLink({ c }: { c: Citation }) {
  return (
    <p className="bs-cite">
      {c.authors} ({c.year}). {c.title}. <i>{c.journal}</i>
      {c.volume ? `, ${c.volume}` : ''}
      {c.pages ? `:${c.pages}` : ''}.{' '}
      <a href={c.url} target="_blank" rel="noopener noreferrer">
        Read the source <Icon name="external" size={16} />
      </a>{' '}
      <span className="sr">{UI.leavesSite}</span>
    </p>
  )
}

export function Backstage() {
  const { profile, clone, chat, beat, buildMs, go } = useStore()
  const [haunt] = useHaunt()
  const [mode, setMode] = useState<'wall' | 'list'>('wall')
  const [hint, setHint] = useState(true)
  const h1 = useRef<HTMLHeadingElement>(null)
  const [photoFailed, setPhotoFailed] = useState(false)

  useEffect(() => { h1.current?.focus() }, [mode])
  useEffect(() => {
    const t = setTimeout(() => setHint(false), 4200)
    return () => clearTimeout(t)
  }, [])

  const timeline = useMemo(() => getStageTimeline(profile, chat, beat), [profile, chat, beat])
  const precog = useMemo(() => getPrecognition(chat), [chat])
  const details = useMemo(() => getDetailCount(timeline), [timeline])
  const built = useMemo(() => formatBuildTime(buildMs), [buildMs])
  const claim = getScriptedClaim()
  const closing = flagOf(PRECOGNITION_COPY.closingFlagId)
  const cite = (id: Citation['id']) => CITATIONS.find((c) => c.id === id)
  const c2002 = cite('debruine2002')
  const c2005 = cite('debruine2005')

  if (mode === 'wall') {
    return (
      <div className="wall-mode wall-enter">
        <header className="wall-head">
          <h1 ref={h1} tabIndex={-1}>
            {UI.title}
            <small>Every red string is a detail you posted.</small>
          </h1>
          <button className="wall-toggle" onClick={() => setMode('list')}>
            Read as a list
          </button>
        </header>
        <EvidenceWall
          profile={profile}
          cloneName={clone.name}
          timeline={timeline}
          stats={{ built, details, early: precog.precognitive, finished: precog.finished }}
          haunt={haunt}
        />
        {hint && <div className="wall-hint" aria-hidden="true">Drag to look around. Tap any card.</div>}
        <div className="wall-bar">
          <button className="btn block" onClick={() => go('report')}>{UI.primary}</button>
          <button className="linkbtn" onClick={() => go('reveal')}>{UI.back}</button>
        </div>
      </div>
    )
  }

  return (
    <div className="backstage">
      <div className="bs-scroll">
        <header>
          <h1 ref={h1} tabIndex={-1}>{UI.title}</h1>
          <p>{UI.intro}</p>
          <button className="btn sm" style={{ marginTop: 8, background: 'var(--bs-cool)', color: 'var(--bs-cool-ink)' }} onClick={() => setMode('wall')}>Back to the wall</button>
        </header>

        <section aria-labelledby="bs-stats-h" className="bs-sec">
          <h2 id="bs-stats-h">{UI.headings.stats}</h2>
          <dl className="bs-stats">
            <div>
              <dt>{STAT_LABELS.builtIn}</dt>
              <dd>{built}</dd>
              {built !== UI.underOneSecond && <p className="bs-note">{STAT_LABELS.measuredOn}</p>}
            </div>
            <div>
              <dt>{STAT_LABELS.detailsUsed}</dt>
              <dd>{details}</dd>
            </div>
            <div>
              <dt>{STAT_LABELS.photosUploaded}</dt>
              <dd>0</dd>
              <p className="bs-note">{STAT_LABELS.photoNeverLeft}</p>
            </div>
          </dl>
        </section>

        <section aria-labelledby="bs-face-h" className="bs-sec">
          <h2 id="bs-face-h">{UI.headings.face}</h2>
          <div className="bs-faces">
            <figure>
              <img src={STRANGER.src} alt={UI.alts.stranger} />
              <figcaption>{UI.captions.stranger}</figcaption>
            </figure>
            <figure>
              <UncannyFace src={profile.photo} eyes={profile.eyes} self={0.45} intensity={0.4} alt={UI.alts.blend} />
              <figcaption>{UI.captions.blend}</figcaption>
            </figure>
            <figure>
              {photoFailed ? (
                <div className="bs-missing">{UI.youMissing}</div>
              ) : (
                <img src={profile.photo} alt={UI.alts.you} onError={() => setPhotoFailed(true)} />
              )}
              <figcaption>{UI.captions.you}</figcaption>
            </figure>
          </div>
          <p>{FACE_EXPLANATION.madeOnDevice}</p>
          <p>{FACE_EXPLANATION.lead}</p>
          {c2002 && (
            <>
              <p>In {c2002.year}: {FACE_EXPLANATION.findings.debruine2002}</p>
              <CitationLink c={c2002} />
            </>
          )}
          {c2005 && (
            <>
              <p>In {c2005.year}: {FACE_EXPLANATION.findings.debruine2005}</p>
              <CitationLink c={c2005} />
            </>
          )}
          <p>{FACE_EXPLANATION.readingLine}</p>
          <p className="bs-note">{FACE_EXPLANATION.scopeNote}</p>
        </section>

        <section aria-labelledby="bs-timeline-h" className="bs-sec">
          <h2 id="bs-timeline-h">{UI.headings.timeline}</h2>
          <ol className="bs-stages">
            {timeline.map((e) => (
              <li key={e.stage} aria-current={e.reached === 'reached' ? 'step' : undefined} className={`bs-stage ${e.reached}`}>
                <h3>{e.name}</h3>
                <p>{e.what}</p>
                {e.reached === 'reached' && <p className="bs-state"><Icon name="check" size={16} /> {UI.reached}</p>}
                {e.reached === 'not_reached' && <p className="bs-state">{UI.notReached}</p>}
                <p className="bs-label">{e.source === 'actual' ? UI.sentToYou : UI.scriptLine}</p>
                <ul className="bs-lines">
                  {e.lines.map((l, i) => {
                    const chips = getSourceChips(l, profile)
                    return (
                      <li key={i}>
                        <p className="bs-quote">{l.text}</p>
                        {chips.length ? (
                          <ul className="bs-chips">
                            {chips.map((c, j) => (
                              <li key={j}><Icon name="pin" size={14} /> {c}</li>
                            ))}
                          </ul>
                        ) : (
                          <p className="bs-note">{UI.scriptOnly}</p>
                        )}
                      </li>
                    )
                  })}
                </ul>
                <ul className="bs-flags" aria-label={UI.flagsLabel}>
                  {STAGE_FLAG_IDS[e.stage].map((id) => {
                    const f = flagOf(id)
                    return f ? (
                      <li key={id}>
                        <strong>{f.name}</strong>
                        <span>{UI.whatToDo}: {f.todo}</span>
                      </li>
                    ) : null
                  })}
                </ul>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="bs-precog-h" className="bs-sec">
          <h2 id="bs-precog-h">{UI.headings.precog}</h2>
          {precog.precognitive === 0 ? (
            <p>{UI.skippedChat}</p>
          ) : (
            <>
              <p>{stampedBefore(precog.precognitive)}</p>
              <p>{finishedCount(precog.finished)}</p>
            </>
          )}
          <p>{PRECOGNITION_COPY.explainStaged}</p>
          <p>{PRECOGNITION_COPY.explainPlanned}</p>
          {claim && (
            <>
              <p>{claim.text}</p>
              <CitationLink c={claim.citation} />
            </>
          )}
          {closing && (
            <p className="bs-flags-one">
              <strong>{closing.name}</strong> {UI.whatToDo}: {closing.todo}
            </p>
          )}
        </section>
      </div>

      <div className="bs-bar">
        <button className="btn block" onClick={() => go('report')}>{UI.primary}</button>
        <button className="linkbtn" onClick={() => go('reveal')}>{UI.back}</button>
      </div>
    </div>
  )
}
