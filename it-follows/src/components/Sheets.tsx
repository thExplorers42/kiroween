import { useEffect, useRef, type ReactNode } from 'react';
import type { RecProblem } from '../hooks/useRecorder';

function Sheet({ label, children, onClose }: { label: string; children: ReactNode; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    box.current?.querySelector<HTMLElement>('button')?.focus({ preventScroll: true });
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="scrim" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={box} className="sheet" role="dialog" aria-modal="true" aria-label={label}>
        {children}
      </div>
    </div>
  );
}

/** Location (or the step sensor) is not available: three ways to carry on. */
export function NoLocationSheet({ problem, canCountSteps, onSteps, onSample, onByHand, onClose }: {
  problem: RecProblem;
  canCountSteps: boolean;
  onSteps: () => void;
  onSample: () => void;
  onByHand: () => void;
  onClose: () => void;
}) {
  const noSensor = problem === 'nosensor';
  return (
    <Sheet label="Location is off" onClose={onClose}>
      <h2 className="d">{noSensor ? 'No step sensor here' : problem === 'unsupported' ? 'No location on this browser' : 'Location is off'}</h2>
      <p>
        {noSensor
          ? 'This device does not report steps. Try it on your phone, or watch a sample walk.'
          : 'It follows the streets you walk, so it needs your location. Allow it for this site in your browser settings, then tap Walk again.'}
      </p>
      <div className="sheet-actions">
        {canCountSteps && !noSensor && <button className="cta" onClick={onSteps}>Count my steps instead</button>}
        <button className={canCountSteps && !noSensor ? 'btn2' : 'cta'} onClick={onSample}>Watch a sample walk</button>
        <button className="btn2" onClick={onByHand}>Add steps by hand</button>
      </div>
    </Sheet>
  );
}

/** After a walk: what it bought you. */
export function SavedSheet({ gained, lead, shookOff, calm, until, onClose }: {
  gained: string;
  lead: string;
  shookOff: boolean;
  calm: boolean;
  until: string | null;
  onClose: () => void;
}) {
  return (
    <Sheet label="Walk saved" onClose={onClose}>
      <p className="sheet-big d num">+{gained}</p>
      <h2 className="d">{shookOff ? (calm ? 'You got ahead again.' : 'You lost it.') : `You are ${lead} ahead of it.`}</h2>
      <p>{shookOff ? `It stands still until ${until}. Then it picks up your trail again.` : 'Walk saved. It has to walk every metre of it too.'}</p>
      <div className="sheet-actions">
        <button className="cta" onClick={onClose}>Done</button>
      </div>
    </Sheet>
  );
}
