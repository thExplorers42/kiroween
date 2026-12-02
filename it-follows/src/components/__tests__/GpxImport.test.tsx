// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GpxImport } from '../GpxImport';
import { DEFAULT_SETTINGS } from '../../lib/types';
import type { Settings, Walk } from '../../lib/types';
import { buildTrail, originAfterImport, simulate, type FollowerState } from '../../lib/follower';
import { importImpactLines } from '../../lib/copy';
import { fmtDist } from '../../lib/stats';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const T0 = Date.UTC(2026, 9, 20, 9, 0, 0);
const NOW = T0 + 3 * 86_400_000;

function track(name: string, n: number, stepM: number, dtS: number, t0: number) {
  const pts = Array.from({ length: n }, (_, i) =>
    `<trkpt lat="${55.95 + (i * stepM) / 111_195}" lon="-3.19"><time>${new Date(t0 + i * dtS * 1000).toISOString()}</time></trkpt>`).join('');
  return `<trk><name>${name}</name><trkseg>${pts}</trkseg></trk>`;
}
const gpx = (...t: string[]) => `<gpx version="1.1">${t.join('')}</gpx>`;
const GOOD = track('Canal walk', 41, 50, 40, T0);
const SECOND = track('Hill walk', 41, 50, 40, T0 + 86_400_000);
const RUN = track('Fast one', 41, 50, 10, T0 + 2 * 86_400_000);

let host: HTMLDivElement;
let root: Root;
let imported: Walk[][];

function mount(over: { settings?: Settings; now?: number; existing?: Walk[] } = {}) {
  act(() => {
    root.render(
      <GpxImport
        existingWalks={over.existing ?? []}
        settings={over.settings ?? DEFAULT_SETTINGS}
        now={over.now ?? NOW}
        stalls={[]}
        onImport={(w) => imported.push(w)}
      />,
    );
  });
}
const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 30)); });
const button = (text: string) => Array.from(host.querySelectorAll('button')).find((b) => b.textContent?.startsWith(text)) as HTMLButtonElement;

async function pick(...files: { name: string; text: string }[]) {
  const input = host.querySelector('input[type="file"]') as HTMLInputElement;
  const list = files.map((f) => new File([f.text], f.name, { type: 'application/gpx+xml' }));
  Object.defineProperty(input, 'files', { value: list, configurable: true });
  await act(async () => { input.dispatchEvent(new Event('change', { bubbles: true })); });
  await flush();
}
async function openAndPick(...files: { name: string; text: string }[]) {
  await act(async () => { button('Import GPX').click(); });
  await pick(...files);
}
const boxes = () => Array.from(host.querySelectorAll<HTMLInputElement>('input[type="checkbox"]'));

beforeEach(() => {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  imported = [];
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
});

describe('GpxImport', () => {
  it('starts collapsed and shows the privacy line once opened', async () => {
    mount();
    expect(button('Import GPX').getAttribute('aria-expanded')).toBe('false');
    await act(async () => { button('Import GPX').click(); });
    expect(button('Import GPX').getAttribute('aria-expanded')).toBe('true');
    expect(host.textContent).toContain('Walks only. Everything stays on this device.');
  });

  it('selects ready walks by default and has no checkbox for skipped ones', async () => {
    mount();
    await openAndPick({ name: 'a.gpx', text: gpx(GOOD, SECOND, RUN) });
    expect(boxes()).toHaveLength(2);
    expect(boxes().every((b) => b.checked)).toBe(true);
    expect(host.textContent).toContain('Skipped: this looks like a run or a ride (average 18.0 km/h).');
    expect(host.querySelector('[role="status"]')?.textContent).toContain('2 ready');
    expect(boxes().every((b) => (b.closest('label')?.textContent ?? '').includes('walk'))).toBe(true);
  });

  it('select none disables the confirm button and select all brings it back', async () => {
    mount();
    await openAndPick({ name: 'a.gpx', text: gpx(GOOD, SECOND) });
    await act(async () => { button('Select none').click(); });
    expect(boxes().every((b) => !b.checked)).toBe(true);
    expect(button('Add walks').disabled).toBe(true);
    await act(async () => { button('Select all').click(); });
    expect(button('Add 2 walks').disabled).toBe(false);
  });

  it('hands the selected walks to onImport and closes', async () => {
    mount();
    await openAndPick({ name: 'a.gpx', text: gpx(GOOD, SECOND) });
    await act(async () => { boxes()[0].click(); });
    await act(async () => { button('Add 1 walk').click(); });
    expect(imported).toHaveLength(1);
    expect(imported[0]).toHaveLength(1);
    expect(imported[0][0].id.startsWith('g-')).toBe(true);
    expect(host.querySelector('.gpx')).toBeNull();
  });

  it('cancel leaves nothing imported', async () => {
    mount();
    await openAndPick({ name: 'a.gpx', text: gpx(GOOD) });
    await act(async () => { button('Cancel').click(); });
    expect(imported).toHaveLength(0);
    expect(host.querySelector('.gpx')).toBeNull();
  });

  it('shows a bad file in a role=alert and keeps going with the others', async () => {
    mount();
    await openAndPick({ name: 'bad.gpx', text: '<gpx><trk>' }, { name: 'ok.gpx', text: gpx(GOOD) });
    const alert = host.querySelector('[role="alert"]');
    expect(alert?.textContent).toContain('bad.gpx');
    expect(alert?.textContent).toContain('This file is not a valid GPX file.');
    expect(boxes()).toHaveLength(1);
    expect(host.textContent).toContain('ok.gpx');
  });

  it('says so when no file has timestamps and offers no confirm', async () => {
    mount();
    const noTime = '<gpx><trk><trkseg><trkpt lat="55.95" lon="-3.19"/><trkpt lat="55.96" lon="-3.19"/></trkseg></trk></gpx>';
    await openAndPick({ name: 'n.gpx', text: noTime });
    expect(host.textContent).toContain('None of these files have timestamps, so nothing can be imported.');
    expect(boxes()).toHaveLength(0);
    expect(Array.from(host.querySelectorAll('button')).some((b) => b.textContent?.startsWith('Add'))).toBe(false);
  });

  it('shows the start of the trail when there is no history', async () => {
    mount();
    await openAndPick({ name: 'a.gpx', text: gpx(GOOD) });
    expect(host.textContent).toContain('This is the start of your trail.');
    expect(host.textContent).toContain('0 m');
  });

  const history: Walk = { id: 'old', start: T0 - 20 * 86_400_000, end: T0 - 20 * 86_400_000, points: [], distance: 500, steps: 600, stepSource: 'manual' };

  const caughtState: FollowerState = {
    itDist: 500, youDist: 500, lead: 0, caught: true, caughtSince: T0,
    catches: 1, eta: 0, stalledUntil: null, speed: 3500 / 86_400_000,
  };

  it('is kind when the state is caught (copy.ts caught branch)', () => {
    const text = importImpactLines({ after: caughtState, hadTrail: true, now: NOW, calm: false }).join(' ');
    expect(text).toContain('It has caught up with this history. Walk 1 km in one go and it loses your trail.');
    expect(text).toContain('No walk, streak or score is lost.');
  });

  it('uses neutral wording for a caught state in calm mode', () => {
    const text = importImpactLines({ after: caughtState, hadTrail: true, now: NOW, calm: true }).join(' ');
    expect(text).toContain('the follower is at your last recorded step');
    expect(text).not.toMatch(/It has caught up|loses your trail/);
  });

  describe('importing a walk from before the first walk', () => {
    const later = T0 + 21 * 86_400_000;
    const recent: Walk = { id: 'recent', start: later - 2 * 3_600_000, end: later - 2 * 3_600_000, points: [], distance: 500, steps: 600, stepSource: 'manual' };
    const leadText = () => host.querySelector('.gpx-lead')?.textContent ?? '';

    it('shows a non-zero lead after and no caught message', async () => {
      mount({ existing: [recent], now: later });
      await openAndPick({ name: 'a.gpx', text: gpx(GOOD) });
      expect(leadText()).not.toMatch(/→ 0 m$/);
      expect(host.textContent).toMatch(/It will be .* behind you\./);
      expect(host.textContent).not.toMatch(/caught up|last recorded step/);
    });

    it('shows the lead App gets after confirm', async () => {
      mount({ existing: [recent], now: later });
      await openAndPick({ name: 'a.gpx', text: gpx(GOOD) });
      const shown = leadText();
      await act(async () => { button('Add 1 walk').click(); });
      const walks = imported[0];
      const origin = originAfterImport({ walksBefore: [recent], imported: walks, stalls: [], pace: DEFAULT_SETTINGS.paceMPerDay, now: later });
      const lead = simulate(buildTrail([recent, ...walks]), [], DEFAULT_SETTINGS.paceMPerDay, later, origin).lead;
      expect(shown.endsWith(`→ ${fmtDist(lead)}`)).toBe(true);
      expect(lead).toBeGreaterThan(0);
    });

    it('keeps calm wording neutral', async () => {
      mount({ existing: [recent], now: later, settings: { ...DEFAULT_SETTINGS, calm: true } });
      await openAndPick({ name: 'a.gpx', text: gpx(GOOD) });
      expect(host.textContent).toContain('Your lead will be');
      expect(host.textContent).not.toMatch(/It has caught up|loses your trail|It will be/);
    });
  });

  it('shows the lead behind you and an ETA when It is not caught', async () => {
    mount({ existing: [history], now: T0 + 3 * 3_600_000 });
    await openAndPick({ name: 'a.gpx', text: gpx(GOOD) });
    expect(host.textContent).toMatch(/It will be .* behind you\./);
    expect(host.textContent).toContain('If you rest, It reaches you');
  });
});
