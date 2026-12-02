import { useMemo, useRef, useState } from 'react'
import { useStore } from '../app/App'
import { Icon } from '../components/Icon'
import { FLAGS, NORMAL_EXAMPLE, SCAM_EXAMPLE, analyse, type Analysis, type FlagId } from '../lib/redflags'
import { redact } from '../lib/redact'
import { REGIONS, RESOURCES, guessRegion, type Region } from '../data/awareness'

const MAX_CHARS = 20000
const AI_TEXT_CAP = 4000

const LEVEL_COPY: Record<Analysis['level'], { title: string; line: string }> = {
  high: { title: 'High risk', line: 'Several warning signs. Pause before you reply.' },
  elevated: { title: 'Some warning signs', line: 'Keep your guard up.' },
  low: { title: 'No common warning signs', line: 'Trust your gut too.' },
}

type AiFlag = { id: FlagId; quote: string; note: string }
type AiResult = { summary: string; flags: AiFlag[] }
type AiState = { status: 'idle' | 'loading' } | { status: 'done'; result: AiResult } | { status: 'failed' }

const FLAG_IDS = new Set<string>(FLAGS.map((f) => f.id))
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '')

function parseAi(data: unknown): AiResult | null {
  if (!data || typeof data !== 'object') return null
  const r = (data as { result?: unknown }).result
  if (!r || typeof r !== 'object') return null
  const o = r as { summary?: unknown; flags?: unknown }
  const flags: AiFlag[] = []
  if (Array.isArray(o.flags)) {
    for (const f of o.flags) {
      if (!f || typeof f !== 'object') continue
      const x = f as { id?: unknown; quote?: unknown; note?: unknown }
      if (typeof x.id === 'string' && FLAG_IDS.has(x.id)) {
        flags.push({ id: x.id as FlagId, quote: str(x.quote, 200), note: str(x.note, 240) })
      }
    }
  }
  const summary = str(o.summary, 400)
  if (!summary && flags.length === 0) return null
  return { summary, flags }
}

function nameOf(id: FlagId): string {
  return FLAGS.find((f) => f.id === id)?.name ?? id
}

export function Check() {
  const { go, revealed } = useStore()
  const [text, setText] = useState('')
  const [analysis, setAnalysis] = useState<Analysis | null>(null)
  const riskRef = useRef<HTMLDivElement>(null)
  const [region, setRegion] = useState<Region>(guessRegion)
  const [ai, setAi] = useState<AiState>({ status: 'idle' })
  const [note, setNote] = useState('')
  const areaRef = useRef<HTMLTextAreaElement>(null)
  const markedRef = useRef<HTMLDivElement>(null)
  const helpRef = useRef<HTMLDivElement>(null)

  const trimmed = text.trim()

  const change = (v: string) => {
    setText(v.slice(0, MAX_CHARS))
    setAnalysis(null)
    setAi({ status: 'idle' })
    setNote('')
  }

  const check = () => {
    if (!trimmed) return
    setAnalysis(analyse(text))
    requestAnimationFrame(() => requestAnimationFrame(() => {
      riskRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' })
      riskRef.current?.focus({ preventScroll: true })
    }))
    setAi({ status: 'idle' })
    setNote('')
  }

  const clear = () => {
    change('')
    areaRef.current?.focus()
  }

  const paste = async () => {
    try {
      const t = await navigator.clipboard.readText()
      if (t) change(t)
    } catch {
      setNote('Long-press the box to paste.')
      areaRef.current?.focus()
    }
  }

  const jumpTo = (id: FlagId) => {
    const el = markedRef.current?.querySelector<HTMLElement>(`mark[data-flag="${id}"]`)
    el?.scrollIntoView({ block: 'center' })
    el?.focus()
  }

  const secondOpinion = async () => {
    setAi({ status: 'loading' })
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), 8000)
    try {
      const r = await fetch('/api/check', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ text: redact(text).slice(0, AI_TEXT_CAP) }),
        signal: ctrl.signal,
      })
      const result = r.ok ? parseAi(await r.json()) : null
      setAi(result ? { status: 'done', result } : { status: 'failed' })
    } catch {
      setAi({ status: 'failed' })
    } finally {
      clearTimeout(timer)
    }
  }

  const copySummary = async () => {
    if (!analysis) return
    const names = analysis.byFlag.map((x) => x.def.name).join(', ')
    const msg = `I checked messages from someone I met online. Warning signs found: ${names || 'none'}. Can we talk about it?`
    try {
      await navigator.clipboard.writeText(msg)
      setNote('Summary copied. The messages themselves were not copied.')
    } catch {
      setNote("Couldn't copy. Select and copy this instead: " + msg)
    }
  }

  const segments = useMemo(() => {
    if (!analysis) return []
    const out: { s: string; hit?: Analysis['hits'][number] }[] = []
    let i = 0
    for (const h of analysis.hits) {
      if (h.start > i) out.push({ s: text.slice(i, h.start) })
      out.push({ s: text.slice(h.start, h.end), hit: h })
      i = h.end
    }
    if (i < text.length) out.push({ s: text.slice(i) })
    return out
  }, [analysis, text])

  const weightOf = (id: FlagId) => FLAGS.find((f) => f.id === id)?.weight ?? 1
  const showHelp = analysis && analysis.level !== 'low'
  const lvl = analysis ? LEVEL_COPY[analysis.level] : null

  return (
    <section className="screen" aria-label="Scam check">
      <div className="scroll">
        <div className="pad" style={{ paddingTop: 'max(14px, env(safe-area-inset-top))', paddingBottom: 0, display: 'grid', gap: 12 }}>
          <h1 className="h1">Scam check</h1>
          <p style={{ margin: 0 }}>Paste messages from someone you met online and see the warning signs.</p>
          <p className="privacy">
            <Icon name="lock" size={18} />
            <span>Analysed on this device. Nothing is sent unless you ask for a second opinion.</span>
          </p>

          <label htmlFor="check-text" style={{ fontWeight: 600 }}>
            Paste their messages
          </label>
          <textarea
            id="check-text"
            ref={areaRef}
            className="check-area"
            value={text}
            maxLength={MAX_CHARS}
            onChange={(e) => change(e.target.value)}
            placeholder="Paste the chat here"
          />
          <div className="chips">
            <button className="btn ghost sm" style={{ minHeight: 48 }} onClick={paste}>Paste</button>
            <button className="btn ghost sm" style={{ minHeight: 48 }} onClick={() => change(SCAM_EXAMPLE)}>Try a scam example</button>
            <button className="btn ghost sm" style={{ minHeight: 48 }} onClick={() => change(NORMAL_EXAMPLE)}>Try a normal chat</button>
            <button className="btn ghost sm" style={{ minHeight: 48 }} onClick={clear} disabled={!text}>Clear</button>
          </div>
          {text.length >= MAX_CHARS && <p className="small muted" style={{ margin: 0 }}>Checked the first 20,000 characters.</p>}
          {note && <p className="small muted" role="status" style={{ margin: 0 }}>{note}</p>}

          {analysis ? (
            <button className="btn ghost" onClick={check} disabled={!trimmed}>Check messages</button>
          ) : (
            <button className="btn accent" onClick={check} disabled={!trimmed}>Check messages</button>
          )}
          {!trimmed && !analysis && <p className="tiny muted" style={{ margin: 0 }}>Paste at least one message.</p>}
        </div>

        {analysis && lvl && (
          <div className="pad" style={{ display: 'grid', gap: 12, paddingBottom: 0 }} aria-live="polite">
            <div className={`risk ${analysis.level}`} ref={riskRef} tabIndex={-1}>
              <b>{lvl.title}</b>
              <span>{lvl.line} This check looks for patterns. It can't say who someone is.</span>
            </div>
            {showHelp && (
              <button className="btn accent" onClick={() => helpRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' })}>
                See what to do
              </button>
            )}

            <div className="marked" ref={markedRef}>
              {segments.map((g, i) =>
                g.hit ? (
                  <mark
                    key={i}
                    data-w={weightOf(g.hit.id)}
                    data-flag={g.hit.id}
                    tabIndex={-1}
                    aria-label={`${nameOf(g.hit.id)}: ${g.s}`}
                    title={nameOf(g.hit.id)}
                  >
                    {g.s}
                  </mark>
                ) : (
                  <span key={i}>{g.s}</span>
                ),
              )}
            </div>

            {analysis.byFlag.length === 0 && <p style={{ margin: 0 }}>Nothing matched. Keep an eye out for the signs below as the chat goes on.</p>}

            {analysis.byFlag.map(({ def, hits }) => (
              <div className="flagcard" key={def.id}>
                <b>{def.name}</b>
                <div className="q">
                  {[...new Set(hits.map((h) => h.text.trim()))].slice(0, 4).map((t) => `"${t}"`).join('  ')}
                </div>
                <div>{def.why}</div>
                <div><b>What to do: </b>{def.todo}</div>
                <button className="btn ghost sm" onClick={() => jumpTo(def.id)} style={{ minHeight: 48, justifySelf: 'start' }}>Show in text</button>
              </div>
            ))}

            {analysis.level === 'low' && (
              <div style={{ display: 'grid', gap: 8 }}>
                <b>Watch for these</b>
                {FLAGS.filter((f) => ['money_request', 'off_platform', 'no_video'].includes(f.id)).map((f) => (
                  <div className="flagcard" key={f.id}>
                    <b>{f.name}</b>
                    <div>{f.todo}</div>
                  </div>
                ))}
              </div>
            )}

            <div style={{ display: 'grid', gap: 8 }}>
              <button className="btn ghost" onClick={secondOpinion} disabled={ai.status === 'loading'}>
                {ai.status === 'loading' ? 'Asking…' : 'Get an AI second opinion'}
              </button>
              <p className="tiny muted" style={{ margin: 0 }}>
                This sends the text to our server for one check. Emails, phone numbers, links, @handles and long digit runs are replaced with placeholders first. It is not stored.
              </p>
              {ai.status === 'failed' && (
                <p className="risk low" style={{ margin: 0 }} role="status">
                  The second opinion is unavailable right now. The on-device check above still applies.
                </p>
              )}
              {ai.status === 'done' && (
                <div style={{ display: 'grid', gap: 8 }}>
                  <b>Second opinion</b>
                  {ai.result.summary && <p style={{ margin: 0 }}>{ai.result.summary}</p>}
                  {ai.result.flags.map((f, i) => (
                    <div className="flagcard" key={i}>
                      <span className="tiny muted">Found by AI</span>
                      <b>{nameOf(f.id)}</b>
                      {f.quote && <div className="q">"{f.quote}"</div>}
                      {f.note && <div>{f.note}</div>}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {!showHelp && <button className="btn accent" onClick={clear}>Check another chat</button>}
          </div>
        )}

        {showHelp && (
          <div className="pad" ref={helpRef} style={{ display: 'grid', gap: 8, paddingBottom: 0 }}>
            <h2 style={{ margin: 0, fontSize: 20 }}>Where to report</h2>
            <div className="seg" role="group" aria-label="Country">
              {REGIONS.map((r) => (
                <button key={r.id} aria-pressed={region === r.id} onClick={() => setRegion(r.id)}>{r.label}</button>
              ))}
            </div>
            {RESOURCES[region].map((r) => (
              <a key={r.name} className="res" href={r.url} target="_blank" rel="noopener noreferrer">
                <b>{r.name}</b>
                <span>{r.what}</span>
                {r.phone && <em>{r.phone}</em>}
              </a>
            ))}
            <p style={{ margin: '8px 0 0' }}>Report the profile in the app too. If you sent money, call your bank now.</p>
            <p style={{ margin: 0 }}>Talk to someone you trust.</p>
            <button className="btn ghost sm" onClick={copySummary} style={{ minHeight: 48, justifySelf: 'start' }}>Copy a summary</button>
          </div>
        )}

        {revealed && (
          <div className="pad" style={{ paddingBottom: 0 }}>
            <button className="btn ghost sm" style={{ minHeight: 48 }} onClick={() => go('report')}>Back to what a scammer could copy</button>
          </div>
        )}
        <div style={{ height: 16 }} />
      </div>
    </section>
  )
}
