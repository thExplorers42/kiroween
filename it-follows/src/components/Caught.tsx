import { useEffect, useRef } from 'react';
import { SHAKE_OFF_M } from '../lib/follower';
import { fmtShort } from './Ribbon';

interface Props {
  street: string | null;
  /** "this morning", "on Tuesday": when you walked the stretch It caught you on. */
  when: string | null;
  calm: boolean;
  onWalk: () => void;
  onClose: () => void;
}

/** The scare: sudden, then easy. Nothing is lost and one walk fixes it. */
export function Caught({ street, when, calm, onWalk, onClose }: Props) {
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    first.current?.focus({ preventScroll: true });
    const active = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive;
    if (!calm && active) navigator.vibrate?.([90, 70, 220]);
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose, calm]);
  return (
    <div className={`caught-screen ${calm ? 'calm' : ''}`} role="alertdialog" aria-modal="true" aria-labelledby="caught-title" aria-describedby="caught-body">
      <div className="caught-photo" aria-hidden="true"><img src="/night.jpg" alt="" /></div>
      <div className="caught-inner">
        <span className="logo d">It <em>Follows</em></span>
        <h2 id="caught-title" className="d">
          {calm ? 'It caught up' : 'It caught you'}
          {street ? <> on <em>{street}</em>.</> : '.'}
        </h2>
        <p id="caught-body">
          Right where you stopped{when ? ` ${when}` : ''}. Walk {fmtShort(SHAKE_OFF_M)} in one go and it loses your trail. Nothing is lost.
        </p>
        <button ref={first} className="cta" onClick={onWalk}>Walk {fmtShort(SHAKE_OFF_M)} to escape</button>
        <button className="link quiet" onClick={onClose}>Not now</button>
      </div>
    </div>
  );
}
