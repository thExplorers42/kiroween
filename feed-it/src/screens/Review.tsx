import { useEffect, useMemo, useRef, useState } from 'react'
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
import { portionWord } from '../lib/care'

interface Props {
  photoId?: string
  mealId?: string
  onClose: () => void
  onLogged: (meal: Meal) => void
}

const toRows = (items: FoodItem[]): Row[] => items.map((i) => ({ item: i, base: i, mult: 1 }))

export function Review({ photoId, mealId, onClose, onLogged }: Props) {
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
    const clean = items.filter((i) => i.name.trim() || i.kcal > 0).map((i) => ({ ...i, name: i.name.trim() || 'Something' }))
    const m = store.logMeal({ photoId: photo?.id, mealId: meal?.id, items: clean, original: original.current, estimateKcal: estimate })
    onLogged(m)
  }

  const isNew = !meal
  const when = photo?.takenAt ?? meal?.loggedAt ?? Date.now()

  return (
    <div className="review" role="dialog" aria-modal="true" aria-label="Review meal">
      <header className="review-top">
        <button className="icon-btn" onClick={onClose} aria-label="Close">
          <svg viewBox="0 0 24 24" width="22" height="22"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
        </button>
        <div className="review-title">
          <strong>{meal?.label ?? mealLabelFor(when)}</strong>
          <span>{clock(when)}</span>
        </div>
        <span className="icon-btn-spacer" />
      </header>

      <div className={`review-photo${rows ? '' : ' scanning'}`} style={{ aspectRatio: String(photo?.aspect ?? 1) }}>
        {url ? <img src={url} alt="Your meal" /> : <div className="review-nophoto">No photo</div>}
        {!rows && (
          <div className="sniff">
            <Morsel mood="peckish" balance={{ veg: 0, protein: 0, fibre: 0, variety: 0, groups: [] }} size={96} look={-0.4} label="Morsel sniffing the plate" />
            <p aria-live="polite">{copy.analyzing[phase]}</p>
          </div>
        )}
      </div>

      {rows && (
        <section className="review-body">
          <div className="review-head">
            <h2>{copy.itemsTitle}</h2>
            {sourceLabel && <span className={`source source-${analysis?.source}`}>{sourceLabel}</span>}
          </div>
          {analysis?.note && <p className="review-note">{analysis.note}</p>}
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


          <div className="review-total">
            {hide ? (
              <span>Altogether: {portionWord(total.kcal)}</span>
            ) : (
              <>
                <span className="big">{total.kcal}</span> kcal
                <span className="macros">
                  P {total.protein}g · C {total.carbs}g · F {total.fat}g
                </span>
              </>
            )}
          </div>
        </section>
      )}

      <footer className="review-actions">
        {underlogged && (
            <div className="hint" role="status">
              <Morsel mood="peckish" balance={{ veg: 0, protein: 0, fibre: 0, variety: 0, groups: [] }} size={48} label="Morsel, curious" />
              <div>
                <p>{copy.underlogHint}</p>
                <button className="link" onClick={restore}>
                  {copy.restoreEstimate}
                  {!hide && ` (${estimate} kcal)`}
                </button>
              </div>
            </div>
          )}
        {placeholdersUntouched && <p className="review-gate">Name the items and set rough amounts first, so Morsel eats what you ate.</p>}
        <button className="btn primary" disabled={!rows || placeholdersUntouched} onClick={feed}>
          {isNew ? copy.feedMorsel : 'Save changes'}
        </button>
        {isNew && photo && (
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
    </div>
  )
}
