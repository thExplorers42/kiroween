import { useEffect, useRef } from 'react';

interface Props {
  onDemo: () => void;
  onReal: () => void;
  onClose?: () => void;
}

export function Intro({ onDemo, onReal, onClose }: Props) {
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => first.current?.focus(), []);
  return (
    <div className="intro" role="dialog" aria-modal="true" aria-labelledby="intro-title">
      <div className="intro-inner">
        <p className="eyebrow mono">A walking tracker</p>
        <h1 id="intro-title" className="intro-title">
          Something walks every route you've ever walked.
          <span>Slowly. It never stops.</span>
          <span className="accent">Your steps are your lead.</span>
        </h1>
        <ol className="intro-steps">
          <li><b className="mono">01</b>Record your walks. They stay on this device.</li>
          <li><b className="mono">02</b>It follows the same streets, in the same order, at 3.5 km a day. Even while the app is closed.</li>
          <li><b className="mono">03</b>Walk to stay ahead. Rest, and it closes in. If it catches you, one 1 km walk shakes it off.</li>
        </ol>
        <div className="intro-actions">
          <button ref={first} className="walk-btn" onClick={onDemo}>See a week in Edinburgh</button>
          <button className="btn-secondary" onClick={onReal}>Start with my own walks</button>
          {onClose && <button className="link" onClick={onClose}>Close</button>}
        </div>
        <p className="tile-sub">Calm mode in Settings keeps the chase and drops the horror.</p>
      </div>
    </div>
  );
}
