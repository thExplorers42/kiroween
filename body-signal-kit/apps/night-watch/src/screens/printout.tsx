import { useEffect, useMemo } from 'preact/hooks';
import { SleepLabReport } from '../report/SleepLabReport';
import { loadScreening } from '../screening';
import { BackLink, type Go, type Tape } from '../ui';

/** Day mode: the tape becomes a sleep-lab printout. Only the sheet prints. */
export function Printout({ tape, flip, go }: { tape: Tape; flip?: boolean; go: Go }) {
  const screening = useMemo(loadScreening, []);
  const generatedAt = useMemo(() => Date.now(), []);
  useEffect(() => {
    document.documentElement.style.colorScheme = 'light';
    return () => { document.documentElement.style.colorScheme = ''; };
  }, []);
  return (
    <main class={`desk ${flip ? 'desk--enter' : ''}`}>
      <div class="desk__bar" data-print="hide">
        <BackLink onClick={() => go({ name: 'tape', tape })}>Back to the tape</BackLink>
        <button class="btn btn--primary" onClick={() => window.print()}>Print or save as PDF</button>
      </div>
      <p class="desk__note" data-print="hide">
        One A4 or Letter page for your doctor. Name and date of birth are left blank on purpose: write them in by hand. Audio clips stay on this phone.
      </p>
      <div class="desk__sheet">
        <SleepLabReport tape={tape} screening={screening} generatedAt={generatedAt} />
      </div>
      <div class="desk__bar" data-print="hide">
        <button class="btn" onClick={() => go({ name: 'screening', back: { name: 'printout', tape } })}>Add STOP-Bang score or signs</button>
      </div>
    </main>
  );
}
