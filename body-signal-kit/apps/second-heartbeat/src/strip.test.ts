import { describe, expect, it } from 'vitest';
import type { StripExcerpt } from './paper';
import { footerLine, stripLayout } from './strip';

const ex = (over: Partial<StripExcerpt> = {}): StripExcerpt => ({
  fs: 30,
  before: [0.1, 0.2, 0.3],
  paced: [0.1, null, null, 0.4, 0.5, null, 0.7],
  pacedOther: [0.35, 0.4],
  after: [0.1, 0.2],
  ...over,
});

describe('stripLayout', () => {
  it('fits three panels inside the width without overlap', () => {
    const p = stripLayout(ex(), 330);
    expect(p.map((q) => q.label)).toEqual(['BEFORE', 'PACED 6/MIN', 'AFTER']);
    expect(p[0].x).toBe(0);
    for (let i = 1; i < 3; i++) expect(p[i].x - (p[i - 1].x + p[i - 1].w)).toBeCloseTo(10);
    const last = p[2];
    expect(last.x + last.w).toBeLessThanOrEqual(330 + 1e-9);
  });

  it('splits runs at nulls', () => {
    const p = stripLayout(ex(), 330);
    expect(p[1].runs).toEqual([[0, 0], [3, 4], [6, 6]]);
    expect(p[0].runs).toEqual([[0, 2]]);
    expect(p[1].empty).toBe(false);
  });

  it('marks all-null and zero-length panels empty', () => {
    const p = stripLayout(ex({ before: [null, null], paced: [] }), 330);
    expect(p[0].empty).toBe(true);
    expect(p[0].runs).toEqual([]);
    expect(p[1].empty).toBe(true);
    expect(p[2].empty).toBe(false);
  });

  it('gives three empty panels for an old record without an excerpt', () => {
    const p = stripLayout(undefined, 330);
    expect(p).toHaveLength(3);
    expect(p.every((q) => q.empty && q.runs.length === 0)).toBe(true);
  });
});

describe('footerLine', () => {
  const base = { before: 74, after: 65, timeInStep: 86, steps: 2, placement: 'finger' as const };
  it('describes the change in plain words', () => {
    expect(footerLine({ ...base, phantomStart: 66, phantomEnd: 62 })).toBe('9 bpm lower · in step 86 of 120 s · pen 2 slowed 66 → 62');
    expect(footerLine({ ...base, after: 77 })).toContain('3 bpm higher');
    expect(footerLine({ ...base, after: 74 })).toContain('No change');
  });
  it('does not compare when a number is missing and omits pen 2 on old records', () => {
    const f = footerLine({ ...base, after: null });
    expect(f.startsWith('Not enough clean signal to compare')).toBe(true);
    expect(f).not.toContain('pen 2');
  });
});
