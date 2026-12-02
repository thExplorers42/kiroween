import { useEffect, useState } from 'preact/hooks';
import type { LocalStore } from '@bsk/engine';
import type { TapeSummary } from '../app';
import { COPY } from '../copy';
import { IrPanel } from '../footage/IrPanel';
import { clock, duration, nightOf, vhsDate } from '../tape';
import { BackLink, Bar, Mark, plural, useClock, type Go, type Tape } from '../ui';

const EMPTY = new Float32Array(1);
const quiet = () => EMPTY;

export function useTapes(store: LocalStore | null): [Tape[] | null, () => void] {
  const [tapes, setTapes] = useState<Tape[] | null>(null);
  const load = () => { if (store) void store.listSessions<TapeSummary>('night-watch').then(setTapes).catch(() => setTapes([])); };
  useEffect(load, [store]);
  return [tapes, load];
}

export function Home({ store, go }: { store: LocalStore | null; go: Go }) {
  const [tapes] = useTapes(store);
  const now = useClock();
  const recent = tapes?.slice(0, 3) ?? [];
  return (
    <main class="screen">
      <Bar
        left={<span class="brand"><Mark />Night Watch</span>}
        right={<button class="link" onClick={() => go({ name: 'about' })}>About</button>}
      />
      <div class="split">
        <div class="stack sticky">
          <IrPanel energy={quiet} live noise={0.22}>
            <div class="osd" aria-hidden="true">
              <div class="osd__row"><span class="rec rec--stby"><i />STBY</span><span>MIC 01 &nbsp;IR</span></div>
              <div class="osd__mid"><span>NO SOUND · SENSOR NOISE ONLY</span></div>
              <div class="osd__burn" />
              <div class="osd__row"><span>{vhsDate(now).replace('. ', '.')} &nbsp;{clock(now)}</span><span>SP 00:00:00</span></div>
            </div>
          </IrPanel>
        </div>
        <div class="stack">
          <p class="kicker">Overnight sound log</p>
          <h1 class="h1">{COPY.tagline}</h1>
          <p class="lede">{COPY.pitch}</p>
          <div class="actions">
            <button class="btn btn--primary" onClick={() => go({ name: 'setup' })}><span class="btn__dot" aria-hidden="true" />Start tonight's recording</button>
            <button class="btn" onClick={() => go({ name: 'watch', mode: 'demo' })}>Play a sample night · 30 s</button>
          </div>
          <p class="muted small">{COPY.wellness}</p>

          <section class="stack" aria-labelledby="tapes-h" style={{ marginTop: '12px' }}>
            <div class="live-now">
              <h2 id="tapes-h" class="h2">Your tapes</h2>
              {!!tapes && tapes.length > 3 && <button class="link" onClick={() => go({ name: 'history' })}>All {tapes.length} tapes</button>}
            </div>
            {tapes === null && <p class="muted">Loading tapes…</p>}
            {tapes?.length === 0 && <p class="muted">No tapes yet. Your first night will appear here. Play the sample night to see what a tape looks like.</p>}
            {recent.length > 0 && <TapeList tapes={recent} total={tapes!.length} go={go} />}
          </section>

          <button class="rowlink" onClick={() => go({ name: 'screening', back: { name: 'home' } })}>
            <span><span class="rowlink__k">Before you see a doctor</span><span class="rowlink__t">Signs of sleep apnea and the STOP-Bang screening</span></span>
            <span class="rowlink__go" aria-hidden="true">→</span>
          </button>

          <footer class="fineprint">
            <p>{COPY.privacy}</p>
            <p>{COPY.notMedical}</p>
          </footer>
        </div>
      </div>
    </main>
  );
}

export function TapeList({ tapes, total, go, grid }: { tapes: Tape[]; total: number; go: Go; grid?: boolean }) {
  return (
    <ul class={`tapes ${grid ? 'tapes--grid' : ''}`}>
      {tapes.map((t, i) => {
        const s = t.summary;
        return (
          <li key={t.id}>
            <button class="rowlink" onClick={() => go({ name: 'tape', tape: t })}>
              <span>
                <span class="rowlink__k">Tape {String(total - i).padStart(2, '0')}{t.mode === 'demo' ? ' · sample' : ''}</span>
                <span class="rowlink__t">{nightOf(s)}</span>
                <span class="rowlink__s">
                  {duration(s.duration)} · {s.snoreMinutes} snore min · <span class={s.pauses ? 'amber' : ''}>{plural(s.pauses, 'possible pause', 'possible pauses')}</span>
                </span>
              </span>
              <span class="rowlink__go" aria-hidden="true">→</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export function History({ store, go }: { store: LocalStore | null; go: Go }) {
  const [tapes] = useTapes(store);
  return (
    <main class="screen">
      <Bar left={<BackLink onClick={() => go({ name: 'home' })} />} title="Tape shelf" />
      <h1 class="h1">All tapes</h1>
      <p class="muted">{COPY.savedHere} Delete a tape from its page, or everything from About.</p>
      {tapes === null && <p class="muted">Loading tapes…</p>}
      {tapes?.length === 0 && <p class="muted">No tapes yet.</p>}
      {!!tapes?.length && <TapeList tapes={tapes} total={tapes.length} go={go} grid />}
    </main>
  );
}
