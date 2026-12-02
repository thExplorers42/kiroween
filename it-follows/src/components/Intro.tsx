import { useEffect, useRef } from 'react';

interface Props {
  onDemo: () => void;
  onReal: () => void;
  onClose?: () => void;
}

export function Intro({ onDemo, onReal, onClose }: Props) {
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    first.current?.focus({ focusVisible: false } as FocusOptions);
    if (!onClose) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="intro" role="dialog" aria-modal="true" aria-labelledby="intro-title">
      <div className="intro-inner">
        <p className="lab">A walking tracker</p>
        <h1 id="intro-title" className="display intro-title">
          <span>Something walks every route you’ve ever walked.</span>
          <span className="dim">Slowly. It never stops.</span>
        </h1>
        <ul className="intro-steps">
          <li>Record your walks. They stay on this device.</li>
          <li>It follows the same streets, in the same order, a few kilometres a day. You set the pace. It keeps walking while the app is closed.</li>
          <li>Your steps are your lead. Rest, and It closes in. If It catches you, one 1 km walk shakes It off.</li>
        </ul>
        <div className="intro-actions">
          <button ref={first} className="slab" onClick={onDemo}><span>See a week in Edinburgh</span><span aria-hidden="true">→</span></button>
          <button className="btn-secondary" onClick={onReal}>Track my own walks</button>
          {onClose && <button className="link" onClick={onClose}>Close</button>}
        </div>
        <p className="sub">The Haunt setting in Settings turns the effects down or off.</p>
      </div>
    </div>
  );
}
