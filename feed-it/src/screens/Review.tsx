import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { Analysis, FoodItem, Meal } from '../lib/types'
import { usePhotoURL, useStore } from '../lib/store'
import { analyzePhoto } from '../lib/analyze'
import { getBlob } from '../lib/db'
import { applyCorrections } from '../lib/corrections'
import { sumItems, uid, clock, mealLabelFor } from '../lib/day'
import { looksUnderlogged, seenEstimate } from '../lib/hunger'
import { ItemEditor, type Row } from '../components/ItemEditor'
import { Morsel } from '../components/Morsel'
import { copy } from '../copy'

interface Props {
  photoId?: string
  mealId?: string
  /** A sample plate just picked from the Feed sheet: closing it puts it back. */
  browsingSample?: boolean
  onClose: () => void
  onLogged: (meal: Meal) => void
}

const toRows = (items: FoodItem[]): Row[] => items.map((i) => ({ item: i, base: i, mult: 1 }))

export function Review({ photoId, mealId, browsingSample, onClose, onLogged }: Props) {
  const store = useStore()
  const byId = store.meals.find((m) => m.id === mealId)
  const photo = store.photos.find((p) => p.id === (photoId ?? byId?.photoId))
  const meal = byId ?? store.meals.find((m) => m.id === photo?.mealId)
  const url = usePhotoURL(photo)
  const hide = store.settings.hideNumbers
  const [rows, setRows] = useState<Row[] | null>(meal ? toRows(meal.items) : null)
  const [analysis, setAnalysis] = useState<Analysis | undefined>(photo?.analysis)
  const [phase, setPhase] = useState(0)
  const [attempt, setAttempt] = useState(0)
  const original = useRef<FoodItem[]>(meal?.items ?? [])

  // Run (or reuse) the analysis. Safe to run twice (StrictMode): the first request is aborted.
  useEffect(() => {
    if (meal) return
    const ready = (a: Analysis) => {
      const seen = a.source === 'offline' ? a.items : a.items.map((i) => ({ ...i, seenKcal: i.seenKcal ?? i.kcal }))
      const items = applyCorrections(seen, store.corrections)
      original.current = items
      setAnalysis(a)
      setRows(toRows(items))
    }
    if (photo?.analysis && attempt === 0) return ready(photo.analysis)
    if (!photo) return
    const ctrl = new AbortController()
    getBlob(photo.id).then(async (b) => {
      if (!b) return
      const a = await analyzePhoto(b, ctrl.signal).catch(() => undefined)
      if (!a) return
      // Placeholders are not worth keeping: reopening the photo should try the model again.
      if (a.source !== 'offline') store.setAnalysis(photo.id, a)
      ready(a)
    })
    return () => ctrl.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt])

  const retry = () => {
    setRows(null)
    setAnalysis(undefined)
    setAttempt((n) => n + 1)
  }
  const placeholdersUntouched = analysis?.source === 'offline' && !!rows && !rows.some((r) => r.item.edited)

  useEffect(() => {
    if (rows) return
    const t = setInterval(() => setPhase((p) => (p + 1) % copy.analyzing.length), 1800)
    return () => clearInterval(t)
  }, [rows])

  const items = rows?.map((r) => r.item) ?? []
  const total = sumItems(items)
  // The honesty reference: what the model saw for each remaining item, scaled by the portions
  // you declared with the chips. Removing an item or choosing ×0.5 is an honest statement;
  // only numbers typed far below what was seen count as under-logging.
  const estimate = seenEstimate(items)
  const underlogged = looksUnderlogged(items)
  const sourceLabel = useMemo(() => {
    const s = analysis?.source
    return s === 'sample' ? copy.analysisSample : s === 'model' ? copy.analysisModel : s === 'offline' ? copy.analysisOffline : ''
  }, [analysis])

  const restore = () =>
    setRows((rs) =>
      rs!.map((r) => {
        const seen = r.item.seenKcal
        if (seen == null || r.item.kcal >= seen) return r
        const k = r.item.kcal > 0 ? seen / r.item.kcal : 1
        const sc = (n: number) => Math.round(n * k)
        return { ...r, item: { ...r.item, kcal: seen, protein: sc(r.item.protein), carbs: sc(r.item.carbs), fat: sc(r.item.fat), fibre: sc(r.item.fibre) } }
      }),
    )
  const update = (i: number, r: Row) => setRows((rs) => rs!.map((x, j) => (j === i ? r : x)))
  const remove = (i: number) => setRows((rs) => rs!.filter((_, j) => j !== i))
  const add = () =>
    setRows((rs) => {
      const it: FoodItem = { id: uid(), name: '', portion: '1 serving', grams: 100, kcal: 100, protein: 0, carbs: 0, fat: 0, fibre: 0, group: 'other', confidence: 1, bbox: null, edited: true }
      return [...(rs ?? []), { item: it, base: it, mult: 1 }]
    })

  const feed = () => {
    if (!rows) return
    // Only what you named goes in: unnamed rows and untouched fill-in rows are dropped, never logged as "Something".
    const clean = items.filter((i) => i.name.trim() && !(analysis?.source === 'offline' && !i.edited)).map((i) => ({ ...i, name: i.name.trim() }))
    const m = store.logMeal({ photoId: photo?.id, mealId: meal?.id, items: clean, original: original.current, estimateKcal: estimate })
    onLogged(m)
  }

  const isNew = !meal
  // A sample plate you only looked at is discarded on close, so browsing samples never leaves
  // an unlogged photo behind for Morsel to notice later. Only a sample picked just now from the
  // Feed sheet: a sample-day plate Morsel already noticed stays put, like any other photo.
  const isSample = !!browsingSample && !!photo?.src?.startsWith('/samples/')
  const close = () => {
    if (isNew && isSample && photo && !photo.mealId) store.deletePhoto(photo.id)
    onClose()
  }
  const closeRef = useRef(close)
  closeRef.current = close
  const dialog = useRef<HTMLDivElement>(null)
  useEffect(() => {
    dialog.current?.querySelector<HTMLElement>('.review-top .icon-btn')?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRef.current()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  const when = photo?.takenAt ?? meal?.loggedAt ?? Date.now()

  // Where the photo actually sits inside its (cover-fitted) frame, so item boxes line up.
  const shot = useRef<HTMLDivElement>(null)
  const [cover, setCover] = useState({ W: 0, H: 0, w: 0, h: 0, ox: 0, oy: 0 })
  useLayoutEffect(() => {
    const el = shot.current
    if (!el) return
    const a = photo?.aspect ?? 1
    const measure = () => {
      const W = el.clientWidth
      const H = el.clientHeight
      const wide = W / H > a
      const w = wide ? W : H * a
      const h = wide ? W / a : H
      setCover({ W, H, w, h, ox: (W - w) / 2, oy: (H - h) / 2 })
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [photo?.aspect])

  return (
    <div className="review" role="dialog" aria-modal="true" aria-label="Check your meal" ref={dialog}>
      <div className={`review-shot${rows ? '' : ' scanning'}`} ref={shot}>
        {url ? <img src={url} alt="Your meal" /> : <div className="review-nophoto">No photo</div>}
        {rows && url && (
          <div className="boxes" aria-hidden="true">
            {rows.map((r, i) => {
              const b = r.item.bbox
              if (!b) return null
              const [x, y, w, h] = b
              const left = cover.ox + x * cover.w
              const top = cover.oy + y * cover.h
              const bw = w * cover.w
              const bh = h * cover.h
              if (left + bw < 8 || top + bh < 8 || left > cover.W - 8 || top > cover.H - 8) return null
              return (
                <span key={r.item.id} className="box" style={{ left, top, width: bw, height: bh, ['--i' as string]: i }}>
                  <b style={{ ['--r' as string]: `${[-3, 2, -1, 3][i % 4]}deg` }} className={top < 84 ? (top + bh > 120 ? 'below' : 'hide') : ''}>
                    {(r.item.name || 'Something').replace(/\s*\(.*?\)/g, '')}
                  </b>
                </span>
              )
            })}
          </div>
        )}
        <header className="review-top">
          <button className="icon-btn" onClick={close} aria-label={isNew && isSample ? 'Close and put the plate back' : 'Close'}>
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
              <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <div className="review-title">
            <strong>{meal?.label ?? mealLabelFor(when)}</strong>
            <span>{clock(when)}</span>
          </div>
        </header>
        {!rows && (
          <div className="sniff">
            <Morsel mood="peckish" size={110} label="Morsel sniffing the plate" />
            <p aria-live="polite">{copy.analyzing[phase]}</p>
          </div>
        )}
      </div>

      <section className="review-sheet">
        <div className="review-peek" aria-hidden="true">
          <Morsel mood="content" mouthOpen={!!rows && !underlogged} size={140} className={underlogged ? 'pose-wary' : undefined} />
        </div>
        {rows ? (
          <>
            <div className="review-head">
              <h2>{copy.itemsTitle}</h2>
              <span className="review-sum">{hide ? (rows.length === 1 ? 'One item' : `${rows.length} items`) : `${total.kcal} kcal`}</span>
              {sourceLabel && <span className={`source source-${analysis?.source}`}>{sourceLabel}</span>}
            </div>
            {analysis?.note && analysis.source !== 'sample' && <p className="review-note">{analysis.note}</p>}
            {placeholdersUntouched && <p className="review-gate">Name what you ate and set rough amounts, then feed it.</p>}
            {analysis?.source === 'offline' && photo && !photo.src && (
              <button className="btn small" onClick={retry}>
                Try the photo again
              </button>
            )}
            {rows.length === 0 && <p className="review-note">{copy.noFood}</p>}
            <ul className="items">
              {rows.map((r, i) => (
                <ItemEditor key={r.item.id} row={r} src={url} aspect={photo?.aspect ?? 1} hideNumbers={hide} onChange={(nr) => update(i, nr)} onRemove={() => remove(i)} />
              ))}
            </ul>
            <button className="btn ghost add" onClick={add}>
              + {copy.addItem}
            </button>
            {!hide && (
              <p className="review-macros">
                Protein {total.protein}g · Carbs {total.carbs}g · Fat {total.fat}g
              </p>
            )}
          </>
        ) : (
          <div className="review-wait" aria-hidden="true">
            <i />
            <i />
            <i />
          </div>
        )}

        <footer className="review-actions">
          {underlogged && (
            <div className="hint" role="status">
              <p>{copy.underlogHint}</p>
              <button className="link" onClick={restore}>
                {copy.restoreEstimate}
                {!hide && ` (${estimate} kcal)`}
              </button>
            </div>
          )}
          <button className="btn primary big" disabled={!rows || placeholdersUntouched || (rows.length > 0 && !items.some((i) => i.name.trim()))} onClick={feed}>
            {isNew ? copy.feedMorsel : 'Save changes'}
          </button>
          {isNew && isSample && (
            <div className="review-secondary">
              <button className="link muted" onClick={close}>
                {copy.sampleBack}
              </button>
            </div>
          )}
          {isNew && photo && !isSample && (
            <div className="review-secondary">
              <button className="link" onClick={onClose}>
                {copy.logLater}
              </button>
              <button
                className="link muted"
                onClick={() => {
                  store.releasePhoto(photo.id)
                  onClose()
                }}
              >
                {copy.releaseIt}
              </button>
            </div>
          )}
          {!isNew && meal && (
            <div className="review-secondary">
              <button
                className="link muted"
                onClick={() => {
                  store.deleteMeal(meal.id)
                  onClose()
                }}
              >
                Remove from log
              </button>
            </div>
          )}
        </footer>
      </section>
    </div>
  )
}
