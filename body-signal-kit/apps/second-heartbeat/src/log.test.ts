import { describe, expect, it } from 'vitest';
import type { StoredSession } from '@bsk/engine';
import type { HeartSummary } from './app';
import { changeText, dayKey, groupForList, ritual, toEntry } from './log';

// Thursday 3 Dec 2026, 21:00 local
const NOW = new Date(2026, 11, 3, 21, 0).getTime();
const at = (daysAgo: number, h = 9) => new Date(2026, 11, 3 - daysAgo, h, 0).getTime();
let n = 0;
function mk(startedAt: number, s: Partial<HeartSummary> = {}): StoredSession<HeartSummary> {
  return {
    id: `s${n++}`, app: 'second-heartbeat', startedAt, endedAt: startedAt + 160000, mode: 'live',
    summary: { before: 80, after: 72, timeInStep: 0, steps: 0, placement: 'finger', ...s },
  };
}

describe('toEntry', () => {
  it('flattens a camera session', () => {
    const e = toEntry(mk(NOW, { phantomEnd: 66, breaths: 12, breathingS: 120 }));
    expect(e).toMatchObject({ kind: 'camera', before: 80, after: 72, change: -8, phantomEnd: 66, breaths: 12, minutes: 2 });
  });
  it('handles nulls and minutes', () => {
    const e = toEntry(mk(NOW, { before: null, breathingS: 20 }));
    expect(e.change).toBeNull();
    expect(e.minutes).toBe(1);
    expect(e.phantomEnd).toBeNull();
    expect(e.breaths).toBe(0);
    expect(toEntry(mk(NOW)).minutes).toBe(0);
  });
});

describe('ritual', () => {
  it('empty list', () => {
    const r = ritual([], NOW);
    expect(r).toMatchObject({ total: 0, daysThisWeek: 0, streak: 0, last: null, otherStartsAt: null, headline: 'Your first session', line: null });
    expect(r.week).toHaveLength(7);
  });
  it('one session today', () => {
    const r = ritual([mk(at(0))], NOW);
    expect(r).toMatchObject({ total: 1, daysThisWeek: 1, streak: 1, headline: '1 day this week', line: 'Last time 80 → 72 bpm.' });
  });
  it('counts days, not sessions', () => {
    const r = ritual([mk(at(0)), mk(at(2, 8)), mk(at(2, 20)), mk(at(5))], NOW);
    expect(r.total).toBe(4);
    expect(r.daysThisWeek).toBe(3);
    expect(r.headline).toBe('3 days this week');
  });
  it('two days this week', () => {
    expect(ritual([mk(at(0)), mk(at(3))], NOW).headline).toBe('2 days this week');
  });
  it('8 days ago does not count; welcome back', () => {
    const r = ritual([mk(at(8))], NOW);
    expect(r.daysThisWeek).toBe(0);
    expect(r.headline).toBe('Welcome back');
    expect(r.line).toBe('Last time 80 → 72 bpm.');
    expect(ritual([mk(at(6))], NOW).daysThisWeek).toBe(1);
  });
  it('streak through yesterday and breaks on a missed day', () => {
    expect(ritual([mk(at(1)), mk(at(2)), mk(at(3))], NOW).streak).toBe(3);
    expect(ritual([mk(at(0)), mk(at(1)), mk(at(3))], NOW).streak).toBe(2);
    expect(ritual([mk(at(2)), mk(at(3))], NOW).streak).toBe(0);
  });
  it('week has 7 entries ending today', () => {
    const r = ritual([mk(at(0)), mk(at(2))], NOW);
    expect(r.week.map((w) => w.letter).join('')).toBe('FSSMTWT');
    expect(r.week.map((w) => w.done)).toEqual([false, false, false, false, true, false, true]);
    expect(r.week.map((w) => w.today)).toEqual([false, false, false, false, false, false, true]);
    expect(r.week[6].key).toBe('2026-12-03');
    expect(r.week[0].key).toBe('2026-11-27');
  });
  it('otherStartsAt: newest camera with phantomEnd, skips breathe', () => {
    const r = ritual([
      mk(at(5), { phantomEnd: 60 }), mk(at(2), { phantomEnd: 64 }),
      mk(at(0), { kind: 'breathe' }), mk(at(1), { phantomEnd: null }),
    ], NOW);
    expect(r.otherStartsAt).toBe(64);
  });
  it('otherStartsAt null when older than 14 days', () => {
    expect(ritual([mk(at(15), { phantomEnd: 60 })], NOW).otherStartsAt).toBeNull();
    expect(ritual([mk(at(13), { phantomEnd: 60 })], NOW).otherStartsAt).toBe(60);
  });
  it('records without kind count as camera', () => {
    const s = mk(at(1), { phantomEnd: 61 });
    delete s.summary.kind;
    const r = ritual([s], NOW);
    expect(r.otherStartsAt).toBe(61);
    expect(r.last?.kind).toBe('camera');
  });
  it('ignores future sessions', () => {
    const r = ritual([mk(NOW + 3600_000), mk(at(1))], NOW);
    expect(r.total).toBe(1);
    expect(r.last?.startedAt).toBe(at(1));
    expect(ritual([mk(NOW + 1000)], NOW).headline).toBe('Your first session');
  });
  it('line wording', () => {
    expect(ritual([mk(at(0), { after: null })], NOW).line).toBe('Last time the reading was unclear.');
    expect(ritual([mk(at(0), { kind: 'breathe', breaths: 14 })], NOW).line).toBe('Last time you breathed along for 1 min.');
    expect(ritual([mk(at(0)), mk(at(1)), mk(at(2))], NOW).line).toBe('Last time 80 → 72 bpm. 3 days in a row.');
    expect(ritual([mk(at(1), { kind: 'breathe', breaths: 6 }), mk(at(2))], NOW).line).toBe('Last time you breathed along for 1 min. 2 days in a row.');
  });
  it('takes any order', () => {
    const r = ritual([mk(at(3), { before: 90 }), mk(at(0), { before: 70 }), mk(at(1))], NOW);
    expect(r.last?.before).toBe(70);
  });
});

describe('groupForList', () => {
  it('groups newest first and omits empty groups', () => {
    const a = mk(at(0, 8)), b = mk(at(0, 20)), c = mk(at(1)), d = mk(at(2)), e = mk(at(6)), f = mk(at(7)), g = mk(at(40));
    const groups = groupForList([g, a, f, c, e, b, d], NOW);
    expect(groups.map((x) => x.title)).toEqual(['Today', 'Yesterday', 'This week', 'Earlier']);
    expect(groups[0].entries.map((x) => x.id)).toEqual([b.id, a.id]);
    expect(groups[2].entries.map((x) => x.id)).toEqual([d.id, e.id]);
    expect(groups[3].entries.map((x) => x.id)).toEqual([f.id, g.id]);
    expect(groupForList([a], NOW).map((x) => x.title)).toEqual(['Today']);
    expect(groupForList([], NOW)).toEqual([]);
  });
  it('handles 1000 sessions quickly', () => {
    const list = Array.from({ length: 1000 }, (_, i) => mk(NOW - i * 3 * 3600_000));
    const t0 = Date.now();
    const groups = groupForList(list, NOW);
    expect(Date.now() - t0).toBeLessThan(500);
    expect(groups.reduce((s, x) => s + x.entries.length, 0)).toBe(1000);
    for (const g of groups) for (let i = 1; i < g.entries.length; i++) expect(g.entries[i - 1].startedAt).toBeGreaterThan(g.entries[i].startedAt);
  });
});

describe('changeText', () => {
  it('words for each case', () => {
    expect(changeText(toEntry(mk(NOW)))).toBe('8 bpm lower');
    expect(changeText(toEntry(mk(NOW, { after: 85 })))).toBe('5 bpm higher');
    expect(changeText(toEntry(mk(NOW, { after: 80 })))).toBe('No change');
    expect(changeText(toEntry(mk(NOW, { after: null })))).toBe('Reading unclear');
    expect(changeText(toEntry(mk(NOW, { kind: 'breathe', breaths: 9 })))).toBe('9 slow breaths');
  });
});

describe('dayKey', () => {
  it('uses the local day across midnight', () => {
    expect(dayKey(new Date(2026, 11, 3, 23, 59).getTime())).toBe('2026-12-03');
    expect(dayKey(new Date(2026, 11, 4, 0, 1).getTime())).toBe('2026-12-04');
    expect(dayKey(new Date(2026, 0, 5, 12, 0).getTime())).toBe('2026-01-05');
  });
});
