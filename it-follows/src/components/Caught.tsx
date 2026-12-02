import { useEffect, useRef } from 'react';

interface Props {
  street: string | null;
  calm: boolean;
  onWalk: () => void;
  onClose: () => void;
}

/** Dramatic, never punishing: nothing is lost, and one walk fixes it. */
export function Caught({ street, calm, onWalk, onClose }: Props) {
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    first.current?.focus();
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className={`caught ${calm ? 'calm' : ''}`} role="alertdialog" aria-modal="true" aria-labelledby="caught-title" aria-describedby="caught-body">
      <div className="caught-inner">
        <p className="lab">{calm ? 'Caught up' : 'Lead · 0 m · lamps out'}</p>
        <h2 id="caught-title" className="says">
          {calm ? <>It caught<br />up with<br />you</> : <>It is<br />where<br />you<br />stopped</>}
        </h2>
        <p id="caught-body" className="caught-body">
          {street ? `On ${street}. ` : ''}
          {calm
            ? 'Nothing is lost. Your walks and streak stay. Walk 1 km in one go to get 12 hours ahead.'
            : 'Nothing is lost. Your walks and streak stay. Walk 1 km in one go and the lamps come back on: It loses your trail for 12 hours.'}
        </p>
        <div className="caught-actions">
          <button ref={first} className="slab" onClick={onWalk}><span>Walk 1 km now</span><span aria-hidden="true">→</span></button>
          <button className="link" onClick={onClose}>Not now</button>
        </div>
      </div>
    </div>
  );
}
