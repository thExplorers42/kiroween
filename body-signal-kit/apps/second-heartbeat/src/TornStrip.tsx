import { useEffect, useRef } from 'preact/hooks';
import type { StoredSession } from '@bsk/engine';
import type { HeartSummary } from './app';
import { drawStrip, footerLine, renderStripImage } from './strip';
import './torn-strip.css';

const dash = (n: number | null) => (typeof n === 'number' && Number.isFinite(n) ? String(Math.round(n)) : '—');

function keepStrip(session: StoredSession<HeartSummary>): void {
  renderStripImage(session).toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `second-heartbeat-${new Date(session.startedAt).toISOString().slice(0, 16).replace(/[:T]/g, '-')}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, 'image/png');
}

export function TornStrip({ session }: { session: StoredSession<HeartSummary> }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const s = session.summary;
  const when = new Date(session.startedAt).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const demo = session.mode === 'demo';
  const kind = s.placement === 'face' ? 'Face, beta' : 'Fingertip';
  const footer = footerLine(s);

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const draw = () => drawStrip(el, session.summary);
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(el);
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', draw);
    return () => { ro.disconnect(); mq.removeEventListener('change', draw); };
  }, [session]);

  return (
    <article class="torn" aria-label={`Session strip, ${when}. Before ${dash(s.before)}, after ${dash(s.after)}. ${footer}`}>
      <div class="torn__paper">
        <header class="torn__head">
          <span class="torn__when">{when}</span>
          {demo ? <span class="torn__demo">Demo</span> : <span class="torn__kind">{kind}</span>}
        </header>
        {!demo && s.placement === 'face' && <p class="torn__beta">Beta, less accurate than a fingertip</p>}
        <div class="torn__nums">
          <div class="torn__num">
            <span class="torn__label">Before</span>
            <span class={`torn__value${typeof s.before === 'number' ? '' : ' torn__value--none'}`}>{dash(s.before)}</span>
            <span class="torn__unit">bpm</span>
          </div>
          <div class="torn__num">
            <span class="torn__label">After</span>
            <span class={`torn__value${typeof s.after === 'number' ? '' : ' torn__value--none'}`}>{dash(s.after)}</span>
            <span class="torn__unit">bpm</span>
          </div>
        </div>
        <canvas ref={canvas} class="torn__canvas" aria-hidden="true" />
        <p class="torn__foot">{footer}</p>
        <p class="torn__note">Camera pulse readings are estimates. Movement, light leaking around your finger and cold hands make them less reliable.</p>
        <button type="button" class="key key--small torn__keep" onClick={() => keepStrip(session)}>Keep this strip</button>
      </div>
    </article>
  );
}
