import { useState } from 'react'
import type { FoodGroup, FoodItem } from '../lib/types'
import { copy } from '../copy'
import { FoodCrop } from './FoodCrop'

export interface Row {
  item: FoodItem
  base: FoodItem
  mult: number
}

const MULTS = [0.5, 1, 1.5, 2]
const GROUPS: { id: FoodGroup; label: string }[] = [
  { id: 'veg', label: 'Veg' },
  { id: 'fruit', label: 'Fruit' },
  { id: 'protein', label: 'Protein' },
  { id: 'grain', label: 'Grain' },
  { id: 'dairy', label: 'Dairy' },
  { id: 'fat', label: 'Fats & oils' },
  { id: 'treat', label: 'Sweets' },
  { id: 'drink', label: 'Drink' },
  { id: 'other', label: 'Other' },
]

/** With numbers hidden, portions keep their words ("1 bowl") but lose grams and ml. */
export function stripNumbers(portion: string): string {
  const s = portion
    .replace(/[,;]?\s*[~≈]?\s*\d+(\.\d+)?\s*(g|kg|ml|l|kcal|cal|oz)\b/gi, '')
    .replace(/\s*×\s*[\d.]+/g, '')
    .replace(/\(\s*\)/g, '')
    .replace(/\s+,/g, ',')
    .replace(/\s{2,}/g, ' ')
    .replace(/[,\s]+$/, '')
    .trim()
  return s || 'a portion'
}

/**
 * Portion chips are relative to what Morsel saw on the plate, not to whatever number is in
 * the box: "×0.5" always means half of the seen portion, even if a remembered correction or
 * a typed number changed the item first.
 */
export function scaleItem(base: FoodItem, mult: number, keep: FoodItem): FoodItem {
  const seen = base.seenKcal != null && base.seenKcal > 0 ? base.seenKcal : base.kcal
  const k = base.kcal > 0 ? (seen / base.kcal) * mult : mult
  const r = (n: number) => Math.round(n * k)
  return {
    ...keep,
    kcal: Math.round(seen * mult),
    protein: r(base.protein),
    carbs: r(base.carbs),
    fat: r(base.fat),
    fibre: r(base.fibre),
    grams: r(base.grams),
    portion: mult === 1 ? base.portion : `${base.portion} × ${mult}`,
    seenKcal: base.seenKcal == null ? undefined : Math.round(base.seenKcal * mult),
    edited: true,
  }
}

interface Props {
  row: Row
  src?: string
  aspect: number
  hideNumbers: boolean
  onChange: (r: Row) => void
  onRemove: () => void
}

export function ItemEditor({ row, src, aspect, hideNumbers, onChange, onRemove }: Props) {
  const [open, setOpen] = useState(false)
  const { item } = row
  const set = (patch: Partial<FoodItem>) => onChange({ ...row, item: { ...item, ...patch, edited: true } })
  const num = (k: keyof FoodItem) => (e: React.ChangeEvent<HTMLInputElement>) => set({ [k]: Math.min(2000, Math.max(0, Math.round(Number(e.target.value) || 0))) } as Partial<FoodItem>)
  // Typing calories is a custom amount: no portion chip stays highlighted, and macros follow
  // the same ratio so the plate's totals stay believable.
  const typeKcal = (e: React.ChangeEvent<HTMLInputElement>) => {
    // One item tops out at 5,000 kcal: enough for any real plate, and it stops typos running away.
    const kcal = Math.min(5000, Math.max(0, Math.round(Number(e.target.value) || 0)))
    const b = row.base
    const r = b.kcal > 0 ? kcal / b.kcal : 0
    const sc = (n: number) => (b.kcal > 0 ? Math.round(n * r) : 0)
    onChange({ ...row, mult: 0, item: { ...item, kcal, protein: sc(b.protein), carbs: sc(b.carbs), fat: sc(b.fat), fibre: sc(b.fibre), grams: b.grams ? sc(b.grams) : item.grams, edited: true } })
  }
  const conf = copy.confidence(item.confidence)
  const confClass = item.confidence >= 0.8 ? 'hi' : item.confidence >= 0.55 ? 'mid' : 'lo'

  return (
    <li className="item">
      <div className="item-main">
        <FoodCrop src={src} bbox={item.bbox} aspect={aspect} size={52} />
        <div className="item-fields">
          <input
            className="item-name"
            value={item.name}
            onChange={(e) => set({ name: e.target.value })}
            aria-label="Item name"
            placeholder="What is it?"
          />
          <div className="item-meta">
            {item.remembered ? (
              <span
                className="chip chip-mem"
                title={item.remembered === 'name-only' ? copy.rememberedNameOnlyHint : copy.rememberedHint}
                aria-label={item.remembered === 'name-only' ? `${copy.rememberedNameOnly}. ${copy.rememberedNameOnlyHint}` : undefined}
              >
                {item.remembered === 'name-only' ? copy.rememberedNameOnly : copy.remembered}
              </span>
            ) : item.confidence <= 0 || (item.edited && !item.seenAs) ? null : (
              <span className={`chip chip-conf ${confClass}`} title="How sure Morsel is about this item and its portion">
                {conf}
                {item.confidence > 0 && <i style={{ width: `${Math.round(item.confidence * 100)}%` }} />}
              </span>
            )}
            <span className="item-portion">{hideNumbers ? stripNumbers(item.portion) : item.portion}</span>
          </div>
        </div>
        <div className="item-kcal">
          {hideNumbers ? null : (
            <label>
              <input type="number" inputMode="numeric" min={0} max={5000} value={item.kcal} onChange={typeKcal} aria-label={`${item.name || 'Item'} calories`} />
              <span>kcal</span>
            </label>
          )}
        </div>
      </div>
      <div className="item-mults" role="group" aria-label="Portion size">
        {MULTS.map((m) => (
          <button
            key={m}
            type="button"
            className={row.mult === m ? 'on' : ''}
            aria-pressed={row.mult === m}
            onClick={() => onChange({ ...row, mult: m, item: scaleItem(row.base, m, item) })}
          >
            {m === 1 ? (item.seenAs ? 'As seen' : '×1') : `×${m}`}
          </button>
        ))}
        <button type="button" className="item-more" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? 'Less' : 'Details'}
        </button>
      </div>
      {open && (
        <div className="item-details">
          {!hideNumbers && (
            <label className="field">
              <span>Portion</span>
              <input value={item.portion} onChange={(e) => set({ portion: e.target.value })} />
            </label>
          )}
          <label className="field">
            <span>Food group</span>
            <select value={item.group} onChange={(e) => set({ group: e.target.value as FoodGroup })}>
              {GROUPS.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.label}
                </option>
              ))}
            </select>
          </label>
          {!hideNumbers && (
            <div className="macro-grid">
              {(
                [
                  ['protein', 'Protein g'],
                  ['carbs', 'Carbs g'],
                  ['fat', 'Fat g'],
                  ['fibre', 'Fibre g'],
                ] as const
              ).map(([k, l]) => (
                <label key={k} className="field">
                  <span>{l}</span>
                  <input type="number" inputMode="numeric" min={0} value={item[k]} onChange={num(k)} />
                </label>
              ))}
            </div>
          )}
          <button type="button" className="link danger" onClick={onRemove}>
            {copy.removeItem} {item.name || 'item'}
          </button>
        </div>
      )}
    </li>
  )
}
