import { useRef, type KeyboardEvent } from 'react';
import type { AutoReason, HauntTier } from '../lib/tier';

const HAUNT: { tier: HauntTier; label: string; note: string }[] = [
  { tier: 'full', label: 'Full', note: 'Footage from the street It is on, a buzz when It catches you, and the map darkening on Its side.' },
  { tier: 'calm', label: 'Calm', note: 'The same chase in softer words. No glow, sound, footage or dark map edge.' },
  { tier: 'off', label: 'Off', note: 'Calm with no motion at all.' },
];

/** The Haunt control: a radio group with a roving tabindex and arrow keys. */
export function HauntControl({ tier, autoReason, onTier }: { tier: HauntTier; autoReason: AutoReason | null; onTier: (t: HauntTier) => void }) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const move = (e: KeyboardEvent, i: number) => {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const n = (i + step + HAUNT.length) % HAUNT.length;
    onTier(HAUNT[n].tier);
    refs.current[n]?.focus();
  };
  const current = HAUNT.find((h) => h.tier === tier) ?? HAUNT[0];
  return (
    <>
      <div className="row haunt-head"><span className="row-text"><strong id="set-haunt">Haunt</strong></span></div>
      <div className="seg" role="radiogroup" aria-labelledby="set-haunt">
        {HAUNT.map((h, i) => (
          <button
            key={h.tier}
            ref={(el) => { refs.current[i] = el; }}
            type="button"
            role="radio"
            aria-checked={tier === h.tier}
            tabIndex={tier === h.tier ? 0 : -1}
            onClick={() => onTier(h.tier)}
            onKeyDown={(e) => move(e, i)}
          >
            {h.label}
          </button>
        ))}
      </div>
      <p className="seg-note">{current.note}</p>
      {autoReason === 'signal' && <p className="seg-note">Off was picked for your device. You can change it.</p>}
    </>
  );
}
